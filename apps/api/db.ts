import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
import { period, today, amount } from "../../packages/domain/index.ts";
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
export const sql = postgres(process.env.DATABASE_URL, { onnotice: () => {} });
await sql.begin(async (tx) => {
  await tx`select pg_advisory_xact_lock(27001)`;
  await tx`create table if not exists migrations(name text primary key)`;
  for (const name of readdirSync("migrations").sort()) {
    if (!(await tx`select from migrations where name=${name}`).length) {
      await tx.unsafe(readFileSync("migrations/" + name, "utf8"));
      await tx`insert into migrations values(${name})`;
    }
  }
});
export async function dashboard() {
  const date = today(),
    p = period(date);
  const [owner] = await sql`select step,annual,fy,preferences from owner`;
  const accounts =
    await sql`select a.id,a.name,a.opening-coalesce(sum(e.cost),0) balance from accounts a left join expenses e on e.account=a.id group by a.id order by name`;
  const rows =
    await sql`select c.name, b.planned, coalesce(sum(e.cost),0) actual,coalesce(b.planned,0)-coalesce(sum(e.cost),0) remaining from categories c left join budgets b on b.category=c.name and b.start=${p.start} left join expenses e on e.category=c.name and e.purchased>=${p.start} and e.purchased<${p.end} group by c.name,b.planned order by planned desc nulls last,c.name`;
  return { owner, accounts, rows, date, ...p };
}
export async function save(b: Record<string, string>) {
  const date = today(),
    p = period(date);
  switch (b.action) {
    case "account":
      if (!b.name.trim() || b.name.length > 60) throw Error();
      await sql`insert into accounts values(${b.id},${b.name.trim()},${amount(b.opening)}) on conflict(id) do nothing`;
      return;
    case "expense":
      if (!/^\d{4}-\d\d-\d\d$/.test(b.date) || b.date > date) throw Error();
      await sql`insert into expenses(id,account,category,cost,purchased) values(${b.id},${b.account},${b.category},${amount(b.cost, true)},${b.date}) on conflict(id) do nothing`;
      return;
    case "budget":
      await sql`insert into budgets values(${b.category},${p.start},${amount(b.planned)}) on conflict(category,start) do update set planned=excluded.planned`;
      return;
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
      throw Error();
  }
}
