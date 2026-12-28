import type postgres from "postgres";
import { Decimal } from "decimal.js";
import { amount, period, today } from "../../packages/domain/index.ts";
import { distribute, allocationPlan } from "../../packages/domain/budget.ts";
export async function allocate(sql: postgres.Sql, b: Record<string, string>) {
  const { start, year } = period(today());
  const total = amount(b.total);
  const quarters = distribute(total, [1, 1, 1, 1]).map((q, i) =>
    b["q" + i] ? amount(b["q" + i]) : q,
  );
  if (Decimal.sum(...quarters).gt(total)) throw Error();
  await sql.begin(async (t) => {
    await t`lock table budgets in share row exclusive mode`;
    const limits = await t<
      { start: string; planned: string; override_limit: boolean }[]
    >`select start::text,planned,override_limit from budgets where category=${b.category} and start between ${year + "-01-01"}::date-interval '1 month' and ${year + "-12-01"}`;
    const plan = allocationPlan({ start, year }, quarters, limits);
    await t`insert into allocations(fy,category,amount,quarters) values(${year},${b.category},${total},${t.json(quarters)})`;
    for (const q of plan)
      for (const m of q.months) {
        if (m.reason === "Planned")
          await t`insert into budgets(category,start,planned,fixed,override_limit) values(${b.category},${m.start},${m.planned},${b.fixed === "on"},false) on conflict(category,start) do update set planned=excluded.planned,fixed=excluded.fixed where not budgets.override_limit`;
      }
  });
}

/** Atomic month changes from the editor and the two-sided Move budget sheet.
 * Compare the observed limits after locking, then recompute all balances here.
 */
export async function reviseLimits(
  sql: postgres.Sql,
  b: Record<string, string>,
) {
  const { start, end } = period(today());
  if (b.start !== start) throw Error("Month changed");
  await sql.begin(async (t) => {
    const [request] =
      await t`insert into budget_requests(id,payload) values(${b.id},${t.json(b)}) on conflict do nothing returning id`;
    if (!request) {
      const [prior] =
        await t`select payload=${t.json(b)}::jsonb as same from budget_requests where id=${b.id}`;
      if (!prior.same) throw new StalePlan();
      return;
    }
    // Also serialize inserts of limits that have no row yet, and ledger posts.
    await t`lock table budgets in share row exclusive mode`;
    await t`lock table postings in share mode`;
    const rows =
      await t`select c.name,c.parent,b.planned,coalesce(b.fixed,false) fixed,
     coalesce((select sum(m.value) from category_movements m where m.name=c.name and m.attributed>=${start} and m.attributed<${end}),0) actual
     from categories c left join budgets b on c.name=b.category and b.start=${start} where not c.archived`;
    const changes = new Map<string, { planned: string; fixed: boolean }>();
    function check(name: string, expected: string) {
      const row = rows.find((r) => r.name === name);
      if (!row || changes.has(name)) throw Error();
      if ((row.planned ?? "") !== expected) throw new StalePlan();
      return row;
    }
    if (b.action === "moveBudget") {
      const source = check(b.source, b.beforeSource),
        target = check(b.target, b.beforeTarget);
      if (source.name === target.name || source.parent !== target.parent)
        throw Error();
      const delta = amount(b.cost, true);
      const next = new Decimal(source.planned || 0).minus(delta);
      const reserved = Decimal.sum(
        0,
        ...rows.filter((r) => r.parent === b.source).map((r) => r.planned || 0),
      );
      if (next.lt(Decimal.max(reserved, source.actual))) throw new StalePlan();
      changes.set(b.source, { planned: next.toFixed(2), fixed: source.fixed });
      changes.set(b.target, {
        planned: new Decimal(target.planned || 0).plus(delta).toFixed(2),
        fixed: target.fixed,
      });
    } else {
      const edits: unknown = JSON.parse(b.changes);
      if (!Array.isArray(edits) || !edits.length || edits.length > rows.length)
        throw Error();
      for (const edit of edits) {
        const row = check(edit.name, edit.before);
        if (row.fixed !== edit.wasFixed) throw new StalePlan();
        if (typeof edit.planned !== "string" || typeof edit.fixed !== "boolean")
          throw Error();
        changes.set(edit.name, {
          planned: amount(edit.planned),
          fixed: edit.fixed,
        });
      }
    }
    for (const [name, v] of changes) {
      await t`insert into budgets(category,start,planned,fixed,override_limit) values(${name},${start},${v.planned},${v.fixed},true) on conflict(category,start) do update set planned=excluded.planned,fixed=excluded.fixed,override_limit=true`;
    }
  });
}
export class StalePlan extends Error {}
