import type postgres from "postgres";
import { Decimal } from "decimal.js";
import { amount, period, today } from "../../packages/domain/index.ts";
import { distribute } from "../../packages/domain/budget.ts";
export async function allocate(sql: postgres.Sql, b: Record<string, string>) {
  const { start, year } = period(today());
  const total = amount(b.total);
  const quarters = distribute(total, [1, 1, 1, 1]).map((q, i) =>
    b["q" + i] ? amount(b["q" + i]) : q,
  );
  if (Decimal.sum(...quarters).gt(total)) throw Error();
  await sql.begin(async (t) => {
    await t`insert into allocations(fy,category,amount,quarters) values(${year},${b.category},${total},${t.json(quarters)})`;
    const months = quarters.flatMap((q) => distribute(q, [1, 1, 1]));
    for (const [i, v] of months.entries()) {
      const day = new Date(Date.UTC(Number(year), i - 1, 25))
        .toISOString()
        .slice(0, 10);
      if (day >= start)
        await t`insert into budgets values(${b.category},${day},${v},${b.fixed === "on"},false) on conflict(category,start) do update set planned=excluded.planned,fixed=excluded.fixed where not budgets.override_limit`;
    }
  });
}
