import { sql } from "./db.ts";
import { period, today } from "../../packages/domain/index.ts";
import { csv, workbook } from "../../packages/domain/export.ts";
import { rename, writeFile, access } from "node:fs/promises";
import { randomUUID } from "node:crypto";
export async function closeReports() {
  const { start } = period(today());
  const months =
    await sql`select distinct (date_trunc('month',attributed-24)::date+24)::text first from journal where attributed<${start} order by first`;
  for (const { first } of months) {
    const { end } = period(first);
    const path = process.env.FIN_ROOT + "/reports/" + first;
    // Closed reports stay immutable unless a deliberate reopening allows a correction.
    const exists = async (ext: string) =>
      access(path + "." + ext).then(
        () => true,
        () => false,
      );
    if (
      (await exists("csv")) &&
      (await exists("xlsx")) &&
      !(
        await sql`select from reopenings where start=${first} and created>now()-interval '1 hour'`
      ).length &&
      (Date.parse(start) - Date.parse(first) > 32 * 86400000 ||
        Number(today().slice(-2)) >= 28 ||
        Number(today().slice(-2)) < 25)
    )
      continue;
    const data = await sql.begin(
      "isolation level repeatable read read only",
      async (t) => {
        const Activity =
          await t`select m.id,m.day::text,m.attributed::text,m.kind,m.memo,m.currency,m.rate,m.original,a.name,m.value from movements m join accounts a on m.account=a.id where m.day>=${first} and m.day<${end} order by m.day,m.created`;
        const Budget =
          await t`select c.name,c.parent,b.planned,coalesce(sum(m.value),0) actual,coalesce(b.planned,0)-coalesce(sum(m.value),0) remaining from categories c left join worksheet_limits b on b.category=c.name and b.start=${first} left join category_movements m on m.name=c.name and m.attributed>=${first} and m.attributed<${end} group by c.name,b.planned`;
        const Income =
          await t`select l.line,f.expected,coalesce(-sum(value),0) received from unnest(enum_range(null::income_line)) l(line) left join worksheet_income f on f.line=l.line and f.start=${first} left join movements m on m.line=l.line and m.attributed>=${first} and m.attributed<${end} group by l.line,f.expected`;
        const Accounts =
          await t`select a.name,sum(m.value) balance from movements m join accounts a on a.id=m.account where m.day<${end} group by a.name`;
        const Goals =
          await t`select goal,sum(value) saved from movements where goal is not null and day<${end} group by goal`;
        const Debt =
          await t`select distinct on (loan) loan,lender,amount from debts_history join loans on loan=id where changed at time zone 'Africa/Blantyre'<${end} order by loan,changed desc`;
        const NetWorth =
          await t`select coalesce((select sum(value) from movements where account is not null and day<${end}),0)-coalesce((select sum(amount) from (select distinct on (loan) amount from debts_history where changed at time zone 'Africa/Blantyre'<${end} order by loan,changed desc) d),0) mwk`;
        return { Budget, Income, Accounts, Goals, Debt, NetWorth, Activity };
      },
    );
    for (const [ext, body] of Object.entries({
      xlsx: workbook(data),
      csv: csv(data.Activity),
    })) {
      const tmp = path + "." + randomUUID();
      await writeFile(tmp, body, { mode: 0o600 });
      await rename(tmp, path + "." + ext);
    }
  }
}
