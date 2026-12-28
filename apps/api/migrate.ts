import postgres from "postgres";
import { readdirSync, readFileSync } from "node:fs";
if (!process.env.DATABASE_URL) throw Error("Set migration database");
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(27001)`;
    await tx`create table if not exists migrations(name text primary key)`;
    const password = process.env.FIN_APP_PASSWORD;
    if (password) {
      if (!/^[a-f0-9]{64}$/.test(password))
        throw Error("Expected 32 random bytes in hex");
      await tx`set local log_statement = 'none'`;
      await tx`set local log_min_error_statement = 'panic'`;
      if (!(await tx`select from pg_roles where rolname='fin_app'`).length)
        await tx`create role fin_app login nosuperuser nocreatedb nocreaterole noinherit`;
      await tx.unsafe("alter role fin_app password '" + password + "'");
    }
    for (const name of readdirSync("migrations").sort()) {
      if (!(await tx`select from migrations where name=${name}`).length) {
        await tx.unsafe(readFileSync("migrations/" + name, "utf8"));
        await tx`insert into migrations values(${name})`;
      }
    }
    if (password) {
      await tx`grant usage on schema public to fin_app`;
      await tx`grant insert,update on plan_items,plan_templates,login_window to fin_app`;
      await tx`grant insert on plan_requests,plan_revisions,plan_allocations to fin_app`;
      await tx`grant select on all tables in schema public to fin_app`;
      await tx`grant usage on all sequences in schema public to fin_app`;
      await tx`grant insert on journal,postings,request_versions,receipts,receipt_lines,repayments,allocations,budget_requests,reopenings,budget_versions,debts_history,alerts to fin_app`;
      await tx`grant insert,update on accounts,goals,cards,owner,budgets,forecasts,recurring,confirmations,categories,loans to fin_app`;
      await tx`grant insert,update,delete on sessions,providers,recovery,recovery_challenges to fin_app`;
    }
  });
} catch {
  throw Error(
    "Migration failed. Keep the prior image and verify migration and role state.",
  );
} finally {
  await sql.end();
}
