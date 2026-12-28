import { readItems, worksheet } from "./worksheet.ts";
import { commitmentMetrics } from "../../packages/domain/worksheet.ts";
import { weeks } from "../../packages/domain/budget.ts";

import { mailReady } from "./recovery.ts";
import { health } from "./health.ts";
import { analyze } from "../../packages/domain/debt.ts";
import { allocate, reviseLimits } from "./planning.ts";
import { Decimal } from "decimal.js";
import { metrics } from "../../packages/domain/budget.ts";
import { post } from "./ledger.ts";
import postgres from "postgres";
import { readdirSync } from "node:fs";
import { period, today, amount } from "../../packages/domain/index.ts";
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
export const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} });
const schema = await sql`select name from migrations order by name`;
if (
  schema.map((x) => x.name).join() !== readdirSync("migrations").sort().join()
)
  throw Error("An explicit database migration is required");
export async function dashboard() {
  const date = today(),
    p = period(date);
  const [owner] = await sql`select step,annual,fy,preferences from owner`;
  const accounts = await sql`select * from balances order by name`;
  const rows =
    await sql`select c.public_id as id,c.name,c.parent,c.archived,c.position,coalesce(c.label,c.name) label,coalesce(b.fixed,false) fixed, b.planned, coalesce(sum(e.value),0) actual,coalesce(b.planned,0)-coalesce(sum(e.value),0) remaining from categories c left join worksheet_limits b on b.category=c.name and b.start=${p.start} left join category_movements e on e.name=c.name and e.attributed>=${p.start} and e.attributed<${p.end} group by c.name,b.planned,b.fixed order by planned desc nulls last,c.position,c.name`;
  const cards = await sql`select * from cards`;
  const history =
    await sql`select exists(select from receipts where entry=m.id) photo,m.id,m.kind,m.day::text,m.attributed::text,m.account,m.goal,m.reversal,m.memo,
    (select json_agg(json_build_object('category',q.category,'value',q.value::text,'line',q.line::text,'account',q.account,'goal',q.goal)) from postings q where q.entry=m.id) parts,
    (select json_agg(item order by position) from receipt_lines where entry=m.id) items,a.name,m.value,m.currency,m.original,m.rate, (select string_agg(coalesce(category,line::text),', ') from postings where entry=m.id) tags, r.id is null and m.kind not in ('Opening','reverse') reversible from movements m join accounts a on a.id=m.account left join journal r on r.reversal=m.id order by m.day desc,m.created desc`;
  const income =
    await sql`select l.line,coalesce(f.expected,0) expected,coalesce(-sum(m.value),0) received from unnest(enum_range(null::income_line)) l(line) left join worksheet_income f on f.line=l.line and f.start=${p.start} left join movements m on m.line=l.line and m.attributed>=${p.start} and m.attributed<${p.end} group by l.line,f.expected`;
  const goals =
    await sql`select g.public_id as id,g.name,g.reserve,g.target,g.due::text,g.monthly,coalesce(sum(m.value),0) saved,coalesce(sum(m.value) filter(where attributed>=${p.start} and attributed<${p.end}),0) net,greatest(0,ceil((target-coalesce(sum(m.value),0))/monthly)) months from goals g left join movements m on g.name=m.goal group by g.name`;
  const sum = (values: string[]) => Decimal.sum(0, ...values).toFixed(2);
  const stats = metrics(
    date,
    rows
      .filter((r) => !r.parent)
      .map((r) => ({ planned: r.planned, actual: r.actual, fixed: r.fixed })),
    sum(accounts.filter((a) => a.kind !== "Savings").map((a) => a.balance)),
    sum(income.map((i) => i.received)),
    sum(goals.map((g) => g.net)),
  );
  const items = await readItems(sql);
  const links =
    await sql`select a.item,a.entry,a.value from plan_allocations a where not exists(select from journal r where r.reversal=a.entry)`;
  if (
    items.some(
      (i) =>
        !i.legacy &&
        (i.start === p.start ||
          (i.start < p.start && i.kind === "fixed" && !i.settled)),
    )
  ) {
    const calc = commitmentMetrics(
      date,
      items,
      sum(accounts.filter((a) => a.kind !== "Savings").map((a) => a.balance)),
      stats.spent,
      sum(goals.map((g) => g.net)),
    );
    Object.assign(stats, calc, { weeks: weeks(date, calc.flexible) });
  }
  await sql`insert into alerts(start,category,threshold)
select ${p.start},m.name,t from category_movements m left join worksheet_limits b on b.start=${p.start} and b.category=m.name cross join unnest(array[0,75,90,100]) t
where m.name is not null and m.attributed>=${p.start} and m.attributed<${p.end} group by m.name,t,b.planned having sum(m.value)>0 and case when coalesce(b.planned,0)=0 then t=0 else t>0 and sum(m.value)*100>=b.planned*t end on conflict do nothing`;
  const alerts =
    await sql`select category,max(threshold) threshold from alerts where start=${p.start} group by category`;
  const loans = await sql`select * from loans order by effective`;
  const worth = new Decimal(sum(accounts.map((a) => a.balance)))
    .minus(sum(loans.map((l) => l.outstanding)))
    .toFixed(2);
  const trends =
    await sql`with months as (select generate_series(${p.start}::date-interval '12 months',${p.start}::date,interval '1 month')::date as start)
select start::text,(start+interval '1 month')::date::text as ending,
coalesce((select sum(value) from movements where category is not null and attributed>=start and attributed<start+interval '1 month'),0) as expenses,
coalesce((select -sum(value) from movements where line is not null and attributed>=start and attributed<start+interval '1 month'),0) as income,
coalesce((select sum(value) from movements where account is not null and day<start+interval '1 month'),0)-coalesce((select sum(amount) from (select distinct on(loan) amount from debts_history where changed at time zone 'Africa/Blantyre'<start+interval '1 month' order by loan,changed desc) debts),0) as worth
from months order by start desc`;
  const breakdown = rows.map((r) => ({
    ...r,
    childBalance: new Decimal(r.planned || 0)
      .minus(
        sum(
          rows.filter((c) => c.parent === r.name).map((c) => c.planned || "0"),
        ),
      )
      .toFixed(2),
  }));
  return {
    items,
    links,
    limits:
      await sql`select b.start::text,b.category,b.planned,b.fixed,b.override_limit from worksheet_limits b where b.start >= ${p.start}::date-interval '12 months' order by b.start,b.category`,
    forecasts:
      await sql`select start::text,line,expected from worksheet_income where start >= ${p.start}::date-interval '12 months'`,
    revisions:
      await sql`select start::text,category,planned,fixed,changed from budget_versions order by changed desc limit 150`,
    reopened:
      await sql`select start::text,reason,created from reopenings order by created desc limit 30`,
    recurring:
      await sql`select *,exists(select from confirmations c where c.template=r.id and c.start=${p.start} and not exists(select from journal j where j.reversal=c.entry)) confirmed from recurring r where active order by memo`,
    allocations:
      await sql`with current_plan as (select distinct on(category) * from allocations where fy=${p.year} order by category,id desc)
select a.category,a.amount,a.quarters,q.n,coalesce(sum(b.planned),0) assigned,(a.quarters->>(q.n-1))::numeric-coalesce(sum(b.planned),0) room
from current_plan a cross join generate_series(1,4) q(n)
left join worksheet_limits b on b.category=a.category and extract(year from b.start+interval '1 month')=a.fy and extract(quarter from b.start+interval '1 month')=q.n
group by a.category,a.amount,a.quarters,q.n order by a.category,q.n`,
    archive: readdirSync(process.env.FIN_ROOT + "/reports")
      .filter((f) => /^\d{4}-\d{2}-25\.(xlsx|csv)$/.test(f))
      .sort()
      .reverse(),
    trends,
    loans,
    worth,
    health: health(),
    provider: (
      await sql`select name,model,loan_model,requests,tests,verified from providers`
    )[0],
    recoveryEnabled: !!(await sql`select from recovery`).length,
    gmailEnabled: !!(
      await sql`select from recovery where sender_secret is not null`
    ).length,
    mailReady: mailReady(),
    allowedHost: process.env.VISION_HOST,
    vision: !!(
      process.env.VISION_URL &&
      process.env.VISION_HOST &&
      process.env.VISION_KEY &&
      process.env.VISION_MODEL
    ),
    alerts,
    stats,
    history,
    cards,
    income,
    goals,
    owner,
    accounts,
    rows: breakdown,
    date,
    ...p,
  };
}
export async function save(b: Record<string, string>) {
  const date = today(),
    p = period(date);
  switch (b.action) {
    case "worksheet":
    case "linkPlan":
      return worksheet(sql, b);
    case "provider":
      throw Error("Use candidate validation");
    case "clearProvider":
      await sql`delete from providers`;
      return;
    case "loan": {
      const v = analyze(b.proceeds, b.principal, b.disbursed, b.schedule);
      await sql`insert into loans values(${b.id},${b.lender},${b.principal},${b.proceeds},${b.disbursed},${b.schedule},${b.terms},${amount(b.outstanding)},${v.effective},${v.total},${v.cost},${v.withheld}) on conflict(id) do nothing`;
      return;
    }
    case "outstanding":
      await sql`update loans set outstanding=${amount(b.outstanding)} where id=${b.loan}`;
      return;
    case "moveBudget":
    case "editLimits":
      return reviseLimits(sql, b);
    case "allocate":
      return allocate(sql, b);
    case "reopen":
      await sql`insert into reopenings(start,reason) values(${period(b.date).start},${b.reason})`;
      return;
    case "budget": {
      const effective = b.month ? period(b.month + "-01").start : p.start;
      if (effective < p.start || !/^\d{4}-\d{2}-25$/.test(effective))
        throw Error();
      await sql`insert into budgets values(${b.category},${effective},${amount(b.planned)},${b.fixed === "on"},true) on conflict(category,start) do update set planned=excluded.planned,fixed=excluded.fixed,override_limit=true`;
      return;
    }
    case "plan":
      await sql`update owner set annual=${amount(b.annual)},fy=${p.year},step=greatest(step,3)`;
      return;
    case "finish":
      await sql`update owner set step=4,preferences=${sql.json(["AI", "Email", "Backups"].filter((k) => b[k] === "on"))} where step=3`;
      return;
    case "next":
      await sql`update owner set step=step+1 where step=${b.step} and (step<2 or (step=2 and exists(select from accounts)))`;
      return;
    default:
      return post(sql, b);
  }
}
