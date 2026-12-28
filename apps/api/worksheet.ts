import type postgres from "postgres";
import { Decimal as D } from "decimal.js";
import { period, today, amount } from "../../packages/domain/index.ts";
import {
  occurrences,
  shiftMonth,
  type PlanItem,
} from "../../packages/domain/worksheet.ts";
import { StalePlan } from "./planning.ts";
type Tx = postgres.TransactionSql;
type Row = Record<string, string>;
const validDate = (iso: string) =>
  /^\d{4}-\d\d-\d\d$/.test(iso) &&
  new Date(iso).toISOString().slice(0, 10) === iso;
const month = () => period(today()).start;
function fields(row: Row, start: string) {
  const { title, kind, due, rule } = row;
  if (
    !title?.trim() ||
    title.length > 160 ||
    !["fixed", "flexible", "income", "saving"].includes(kind)
  )
    throw Error();
  if (due && (!validDate(due) || period(due).start !== start)) throw Error();
  if ((rule === "weekly" || rule === "fortnightly") && !due) throw Error();
  return {
    title: title.trim(),
    kind,
    category: ["fixed", "flexible"].includes(kind) ? row.category : null,
    line: kind === "income" ? row.line : null,
    goal: kind === "saving" ? row.goal : null,
    planned: amount(row.planned, true),
    due: due || null,
    confirmed: kind === "saving" && row.confirmed === "yes",
  };
}
async function expand(t: Tx, end: string) {
  for (const series of await t`select id,anchor::text,rule,details,generated_to::text from plan_templates where until_start is null and (generated_to is null or generated_to<${end}) for update`) {
    const dates = occurrences(
      series.anchor,
      series.rule,
      series.generated_to || series.anchor,
      end,
    );
    if (dates.length)
      await t`insert into plan_items ${t(dates.map((date) => ({ ...series.details, start: period(date).start, template: series.id, occurrence: date, due: series.details.due ? date : null, confirmed: date === series.anchor && series.details.confirmed })))} on conflict(template,occurrence) do nothing`;
    await t`update plan_templates set generated_to=${end} where id=${series.id}`;
  }
}
export async function rollForward(sql: postgres.Sql) {
  const end = shiftMonth(month(), 25);
  if (
    !(
      await sql`select 1 from plan_templates where until_start is null and generated_to<${end} limit 1`
    ).length
  )
    return;
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27002)`;
    await expand(t, end);
  });
}
export async function allocatePost(
  t: Tx,
  entry: string,
  item: string,
  settle = false,
  part?: string,
) {
  await t`select pg_advisory_xact_lock(hashtextextended(${entry},27005))`;
  const [j] =
    await t`select kind,attributed::text from journal where id=${entry} and reversal is null`;
  const [i] =
    await t`select *,start::text as first from plan_items where id=${item} and not skipped for update`;
  if (
    !i ||
    !j ||
    j.kind === "Opening" ||
    i.first > month() ||
    (i.kind === "saving" && !i.confirmed) ||
    (await t`select 1 from journal where reversal=${entry}`).length
  )
    throw Error();
  if (
    i.first !== period(j.attributed).start &&
    !(i.kind === "fixed" && i.first < period(j.attributed).start)
  )
    throw Error();
  const [match] =
    await t`select coalesce(sum(case when line is not null then -value else value end),0) total from postings where entry=${entry} and (category=${i.category} or line=${i.line} or goal=${i.goal})`;
  const [used] =
    await t`select coalesce(sum(a.value),0) total from plan_allocations a join plan_items p on p.id=a.item where a.entry=${entry} and (p.category=${i.category} or p.line=${i.line} or p.goal=${i.goal})`;
  const left = new D(match.total).minus(used.total);
  const v = part
    ? new D(amount(part, true)).mul(left.isNegative() ? -1 : 1)
    : left;
  if (v.isZero() || v.abs().gt(left.abs()) || (v.lt(0) && settle))
    throw Error();
  await t`insert into plan_allocations(item,entry,value,settled) values(${item},${entry},${v.toFixed(2)},${settle})`;
}
export async function worksheet(sql: postgres.Sql, b: Row) {
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27002)`;
    if (
      !(
        await t`insert into plan_requests values(${b.id},${t.json(b)}) on conflict do nothing returning id`
      ).length
    ) {
      if (
        !(
          await t`select from plan_requests where id=${b.id} and payload=${t.json(b)}`
        ).length
      )
        throw new StalePlan();
      return;
    }
    if (b.action === "linkPlan") {
      await allocatePost(t, b.entry, b.item, b.settle === "yes", b.part);
      return;
    }
    const start = b.start;
    if (
      !validDate(start) ||
      period(start).start !== start ||
      start > shiftMonth(month(), 23)
    )
      throw Error();
    const rows: Row[] = JSON.parse(b.changes);
    if (!Array.isArray(rows) || !rows.length || rows.length > 100)
      throw Error();
    for (const row of rows) {
      if (!row || Object.values(row).some((x) => typeof x !== "string"))
        throw Error();
      const [old] = row.id
        ? await t`select *,start::text as first from plan_items where id=${row.id} and not skipped for update`
        : [];
      if (
        row.id &&
        (!old || old.first !== start || String(old.version) !== row.version)
      )
        throw new StalePlan();
      if (
        start < month() &&
        !(
          (row.remove === "yes" || row.reschedule) &&
          old?.kind === "fixed" &&
          !old.legacy &&
          !old.waived &&
          row.scope !== "future"
        )
      )
        throw Error();
      if (start < month()) {
        const [bill] =
          await t`select settled,planned>actual as outstanding from item_status where id=${old.id}`;
        if (!bill.outstanding || bill.settled) throw new StalePlan();
        if (row.reschedule) {
          if (
            row.remove === "yes" ||
            !validDate(row.reschedule) ||
            row.reschedule < today() ||
            row.reschedule >= shiftMonth(month(), 24)
          )
            throw Error();
          await t`update plan_items set rescheduled=${row.reschedule},version=version+1 where id=${old.id}`;
          continue;
        }
        await t`update plan_items set waived=true,version=version+1 where id=${old.id}`;
        continue;
      }
      const remove = row.remove === "yes";
      if (old) {
        const linked = (
          await t`select from plan_allocations where item=${old.id}`
        ).length;
        if (
          linked &&
          (remove ||
            row.scope === "future" ||
            row.kind !== old.kind ||
            row.category !== (old.category ?? "") ||
            row.line !== (old.line ?? "") ||
            row.goal !== (old.goal ?? "") ||
            (old.kind === "saving" && row.confirmed !== "yes"))
        )
          throw Error();
        if (old.template && row.scope === "future") {
          if (
            (
              await t`select from plan_items p join plan_allocations a on a.item=p.id where p.template=${old.template} and p.occurrence>=${old.occurrence} limit 1`
            ).length
          )
            throw new StalePlan();
          await t`update plan_templates set until_start=${start} where id=${old.template}`;
          await t`update plan_items set skipped=true,version=version+1 where template=${old.template} and occurrence>=${old.occurrence}`;
          if (remove) continue;
        } else if (remove) {
          await t`update plan_items set skipped=true,legacy=false,version=version+1 where id=${old.id}`;
          continue;
        } else if (old.template || !row.rule) {
          const values = fields(row, start);
          await t`update plan_items set ${t(values)},legacy=false,version=version+1 where id=${old.id}`;
          continue;
        } else {
          if (linked) throw Error();
          await t`update plan_items set skipped=true,legacy=false,version=version+1 where id=${old.id}`;
        }
      } else if (remove) throw Error();
      const values = fields(row, start);
      if (
        values.category &&
        !(
          await t`select from categories where name=${values.category} and not archived`
        ).length
      )
        throw Error();
      if (row.rule) {
        await t`insert into plan_templates(id,anchor,rule,details) values(gen_random_uuid(),${row.due || start},${row.rule},${t.json(values)})`;
      } else await t`insert into plan_items ${t({ ...values, start })}`;
    }
    await expand(t, shiftMonth(month(), 25));
  });
}
export async function readItems(sql: postgres.Sql) {
  const rows = await sql<
    PlanItem[]
  >`select id,start::text,title,kind,category,line,goal,planned,due::text,template,rule,legacy,confirmed,version,actual,(select rescheduled::text from plan_items where id=item_status.id) rescheduled,(settled or exists(select from plan_items where id=item_status.id and waived)) settled from item_status where not skipped order by start,due nulls last,title,id`;
  // Unmatched historic postings only consume legacy envelopes, never a named bill.
  const legacy = rows.filter((r) => r.legacy);
  if (legacy.length) {
    const unmatched =
      await sql`select (date_trunc('month',attributed-24)::date+24)::text as start,category,line,sum(case when line is null then value else -value end) actual from movements where category is not null or line is not null group by 1,2,3`;
    for (const i of legacy) {
      const same = (x: {
        category: string | null;
        line: string | null;
        start: string;
      }) =>
        x.start === i.start && x.category === i.category && x.line === i.line;
      const actual = unmatched.find((x) => same(x as PlanItem))?.actual ?? 0;
      const allocated = D.sum(
        0,
        ...rows.filter((x) => !x.legacy && same(x)).map((x) => x.actual),
      );
      i.actual = new D(actual).minus(allocated).toFixed(2);
    }
  }
  return rows;
}
