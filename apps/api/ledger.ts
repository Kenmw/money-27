import { allocatePost } from "./worksheet.ts";
import { review } from "../../packages/domain/items.ts";
import type postgres from "postgres";
import { Decimal } from "decimal.js";
import { amount, period, today } from "../../packages/domain/index.ts";
Decimal.set({ precision: 48 });
export class Conflict extends Error {
  constructor(publicInput: unknown) {
    super("Request conflict");
    this.previous = publicInput;
  }
  previous: unknown;
}
export async function post(sql: postgres.Sql, b: Record<string, string>) {
  const { action, id, account, category } = b;
  if (
    (b.memo?.length ?? 0) > 240 ||
    (b.attribution &&
      (!/^\d{4}-\d\d-\d\d$/.test(b.attribution) || b.attribution > today()))
  )
    throw Error();
  const day = b.date || today(),
    start = period(today()).start;
  if (day > today() || !/^\d{4}-\d\d-\d\d$/.test(day)) throw Error();
  switch (action) {
    case "recurring":
      await sql`insert into recurring(id,line,account,cost,memo) values(${id},${b.line},${account},${amount(b.cost, true)},${b.memo || ""}) on conflict do nothing`;
      return;
    case "pause":
      await sql`update recurring set active=false where id=${b.template}`;
      return;
    case "goal":
      if (!b.name.trim() || !b.due) throw Error();
      if (
        b.reserve &&
        !(
          await sql`select from accounts where id=${b.reserve} and kind='Savings'`
        ).length
      )
        throw Error();
      await sql`insert into goals(name,target,due,monthly,reserve) values(${b.name.trim()},${amount(b.target, true)},${b.due},${amount(b.monthly, true)},${b.reserve || null})`;
      return;
    case "editCategory":
      if (!b.label.trim() || !/^\d{1,5}$/.test(b.position)) throw Error();
      await sql`update categories set label=${b.label.trim()},position=${b.position},archived=${b.archived === "on"} where name=${category}`;
      return;
    case "category":
      if (
        !b.name.trim() ||
        (b.parent &&
          !(
            await sql`select from categories where name=${b.parent} and parent is null and not archived`
          ).length)
      )
        throw Error();
      await sql`insert into categories(name,parent) values(${b.name.trim()},${b.parent || null})`;
      return;
    case "forecast":
      await sql`insert into forecasts values(${start},${b.line},${amount(b.expected)}) on conflict(start,line) do update set expected=excluded.expected`;
      return;
    case "card":
      await sql`insert into cards values(${b.name.trim()},${account})`;
      return;
  }
  await sql.begin(async (t) => {
    if (
      ![
        "expense",
        "account",
        "income",
        "refund",
        "transfer",
        "reverse",
        "repayment",
      ].includes(action)
    )
      throw Error();
    const payload = t.json(b);
    const created =
      await t`insert into request_versions values(${id},${payload}) on conflict do nothing returning id`;
    if (!created.length) {
      const [prior] =
        await t`select payload,payload=${payload}::jsonb identical from request_versions where id=${id}`;
      if (prior.identical) return;
      throw new Conflict(prior.payload);
    }
    if ((await t`select from journal where id=${id}`).length)
      throw new Conflict({ id });
    if (action === "reverse") {
      await t`select pg_advisory_xact_lock(hashtextextended(${b.entry},27005))`;
      const [orig] =
        await t`select * from journal where id=${b.entry} and reversal is null and kind<>'Opening'`;
      if (!orig) throw Error();
      if (orig.kind === "transfer") {
        // Serialize with deposits and withdrawals on the same savings account.
        await t`select from accounts a join postings p on p.account=a.id
          where p.entry=${b.entry} and p.goal is not null for update of a`;
        const uncovered = await t`select from postings original
          where original.entry=${b.entry} and original.goal is not null and original.value>0
          and original.value>(select sum(p.value) from postings p
            where p.account=original.account and p.goal=original.goal)`;
        if (uncovered.length) throw Error("Reverse the withdrawal first");
      }
      if (orig.kind === "repayment")
        await t`update loans set outstanding=outstanding+r.principal from repayments r where loans.id=r.loan and r.entry=${b.entry}`;
      await t`insert into journal(id,kind,day,attributed,reversal,memo) select ${id},'reverse',${day},attributed,id,memo from journal where id=${b.entry}`;
      await t`insert into postings select ${id},account,category,line,goal,-value from postings where entry=${b.entry}`;
      return;
    }
    const currency = b.currency?.trim().toUpperCase() || "MWK",
      rate = currency === "MWK" ? "1" : b.rate;
    if (
      !/^[A-Z]{3}$/.test(currency) ||
      !/^\d{1,12}(\.\d{1,8})?$/.test(rate) ||
      !new Decimal(rate).isPositive() ||
      new Decimal(rate).isZero()
    )
      throw Error();
    const opening = action === "account";
    if (currency !== "MWK" && action !== "expense") throw Error();
    const original = amount(
      opening
        ? b.opening
        : action === "repayment"
          ? Decimal.sum(
              amount(b.principal),
              amount(b.interest),
              amount(b.charges),
            ).toFixed(2)
          : b.cost,
      !opening,
    );
    const v = new Decimal(original).times(rate).toFixed(2);
    if (!opening && v === "0.00") throw Error();
    const attributed =
      ["income", "refund"].includes(action) && b.attribution
        ? b.attribution
        : day;
    if (
      !(
        await t`insert into journal(id,kind,day,attributed,memo,original,currency,rate) values(${id},${opening ? "Opening" : action},${day},${attributed},${b.memo || ""},${original},${currency},${rate}) on conflict(id) do nothing returning id`
      ).length
    )
      return;
    const cash = (a: string, x: string, g: string | null = null) =>
      t`insert into postings(entry,account,value,goal) values(${id},${a},${x},${g})`;
    const spend = (c: string, x: string) =>
      t`insert into postings(entry,category,value) values(${id},${c},${x})`;
    switch (action) {
      case "account":
        if (!b.name.trim() || b.name.length > 60) throw Error();
        await t`insert into accounts values(${id},${b.name.trim()},${original},${b.kind || "Cash"})`;
        await cash(id, v);
        await t`insert into postings(entry,value) values(${id},${"-" + v})`;
        break;
      case "income":
        if (b.template) {
          const [template] =
            await t`select id from recurring where id=${b.template}
            and account=${account} and line=${b.line} and active for update`;
          if (!template) throw Error("Invalid recurring deposit");
          const confirmed =
            await t`insert into confirmations(template,start,entry)
            values(${template.id},${period(attributed).start},${id})
            on conflict(template,start) do update set entry=excluded.entry
            where exists(select from journal where reversal=confirmations.entry)
            returning entry`;
          if (!confirmed.length) throw Error("Already confirmed");
        }
        await cash(account, v);
        await t`insert into postings(entry,line,value) values(${id},${b.line},${"-" + v})`;
        break;
      case "repayment":
        await t`insert into repayments values(${id},${b.loan},${b.principal},${b.interest},${b.charges})`;
        await t`update loans set outstanding=outstanding-${b.principal} where id=${b.loan}`;
        await cash(account, "-" + v);
        await t`insert into postings(entry,value) values(${id},${b.principal})`;
        if (new Decimal(b.interest).gt(0))
          await spend("Loan interest", b.interest);
        if (new Decimal(b.charges).gt(0))
          await spend("Bank charges", b.charges);
        break;
      case "transfer": {
        if (account === b.destination || (b.withdraw && !b.goal)) throw Error();
        if (b.goal) {
          const reserve = b.withdraw ? account : b.destination;
          if (
            !(
              await t`select from accounts a join goals g on g.name=${b.goal}
                 where a.id=${reserve} and a.kind='Savings' and (g.reserve is null or g.reserve=a.id)
                 for update of a`
            ).length
          )
            throw Error();
          if (b.withdraw) {
            const [held] =
              await t`select coalesce(sum(value),0) total from postings where goal=${b.goal} and account=${account}`;
            if (new Decimal(held.total).lt(v)) throw Error();
          }
        }
        const fee = amount(b.fee || "0");
        const from = b.withdraw ? b.goal : null,
          to = b.withdraw ? null : b.goal || null;
        await cash(account, "-" + v, from);
        await cash(b.destination, v, to);
        if (new Decimal(fee).gt(0)) {
          await cash(account, "-" + fee);
          await spend("Bank charges", fee);
        }
        break;
      }
      case "refund":
        await cash(account, v);
        await spend(category, "-" + v);
        break;
      case "expense": {
        await cash(account, "-" + v);
        if (b.items) {
          const result = review(JSON.parse(b.items), v);
          if (
            currency !== "MWK" ||
            result.uncertain ||
            result.difference !== "0.00"
          )
            throw Error();
          for (const [index, item] of result.items.entries()) {
            await spend(item.category, item.total);
            await t`insert into receipt_lines values(${id},${index},${t.json(item)})`;
          }
        } else if (b.split) {
          const other = amount(b.split, true),
            rest = new Decimal(v).minus(other);
          if (rest.lte(0)) throw Error();
          await spend(b.second, other);
          await spend(category, rest.toFixed(2));
        } else await spend(category, v);
        break;
      }
      default:
        throw Error();
    }
    if (b.planItem) await allocatePost(t, id, b.planItem, b.settle === "yes");
  });
}
