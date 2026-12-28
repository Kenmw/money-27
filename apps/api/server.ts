import { candidate } from "./provider.ts";
import { ProviderError } from "./transport.ts";
import { enroll, finishRecovery, resetLink, replaceGmail } from "./recovery.ts";
import { rollForward } from "./worksheet.ts";
import { StalePlan } from "./planning.ts";
import { Conflict } from "./ledger.ts";
import { closeReports } from "./close.ts";
import { processImage } from "./vision.ts";
import { upload, receipt } from "./receipts.ts";
import { csv, workbook } from "../../packages/domain/export.ts";
import Fastify from "fastify";
import rate from "@fastify/rate-limit";
import files from "@fastify/static";
import argon from "argon2";
import { randomBytes, createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sql, dashboard, save } from "./db.ts";
const root = process.env.FIN_ROOT!,
  origin = process.env.ORIGIN!;
const secure = new URL(origin).protocol === "https:";
if (!secure && !["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
  throw Error("HTTPS required");
const key = () => randomBytes(32).toString("hex");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = path.join(root, "config/setup");
for (const dir of [
  "config",
  "receipts",
  "loans/documents",
  "reports",
  "logs",
  "tmp",
])
  fs.accessSync(path.join(root, dir), fs.constants.W_OK);
const owner = async () => (await sql`select password from owner`)[0];
if (process.argv.includes("--recover")) {
  const password = fs.readFileSync(0, "utf8").trimEnd();
  if (password.length < 15 || password.length > 256 || !(await owner()))
    throw Error("Owner and 15+ characters required");
  const hash = await argon.hash(password, { type: argon.argon2id });
  await sql.begin(async (tx) => {
    await tx`update owner set password=${hash}`;
    await tx`delete from sessions`;
    await tx`delete from recovery_challenges`;
    if (process.argv.includes("--clear-authenticator"))
      await tx`delete from recovery`;
  });
  await sql.end();
  process.exit();
}
if (!(await owner()) && !fs.existsSync(secret))
  fs.writeFileSync(secret, key() + "\n", { flag: "wx", mode: 0o600 });
const app = Fastify({
  bodyLimit: 65536,
  requestTimeout: 30000,
  trustProxy:
    process.env.TRUST_PROXY === "true" ? (_addr, hop) => hop === 0 : false,
});
await app.register(rate, { global: false });
const workingUploads = new Set<string>();
app.addHook("onRequest", async (req, res) => {
  res
    .header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    .header("Cache-Control", "no-store")
    .header("Referrer-Policy", "no-referrer")
    .header("X-Frame-Options", "DENY")
    .header("X-Content-Type-Options", "nosniff");
  if (
    req.method === "POST" &&
    (req.headers.origin !== origin ||
      req.headers["x-fin"] !== "1" ||
      req.headers["content-type"] !==
        (req.url.startsWith("/receipt/")
          ? "application/octet-stream"
          : "application/json"))
  )
    return res.code(403).send({});
  if (req.url.startsWith("/receipt/")) {
    if (!(await valid(req.headers.cookie))) return res.code(401).send({});
    if (req.method === "POST") {
      if (workingUploads.size >= 2) return res.code(429).send({});
      workingUploads.add(req.id);
      const release = () => workingUploads.delete(req.id);
      res.raw.once("close", release);
      res.raw.once("finish", release);
    }
  }
});
await app.register(files, { root: path.resolve("apps/web/dist") });
const token = (cookie = "") =>
  digest(cookie.match(/(?:^|; )fin=([a-f0-9]{64})/)?.[1] ?? "");
const valid = async (cookie?: string) =>
  !!(
    await sql`select from sessions where token=${token(cookie)} and expires>now()`
  ).length;
const cookie = (value: string) =>
  "fin=" +
  value +
  "; Path=/; HttpOnly; SameSite=Strict" +
  (secure ? "; Secure" : "");
app.get("/api", async (req) =>
  (await valid(req.headers.cookie)) ? dashboard() : { setup: !(await owner()) },
);
app.post(
  "/auth",
  { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
  async (req, res) => {
    const { password, code } = (req.body ?? {}) as Record<string, string>;
    // A single-owner account needs an aggregate limit across client addresses as well.
    const [window] =
      await sql`insert into login_window(since,attempts) values(now(),1) on conflict(id) do update set since=case when login_window.since<=now()-interval '1 minute' then now() else login_window.since end,attempts=case when login_window.since<=now()-interval '1 minute' then 1 else login_window.attempts+1 end returning attempts`;
    if (window.attempts > 30) return res.code(429).send({});
    const found = await owner();
    if (
      typeof password !== "string" ||
      password.length < (found ? 12 : 15) ||
      password.length > 256 ||
      (found
        ? code !== undefined || !(await argon.verify(found.password, password))
        : code !== fs.readFileSync(secret, "utf8").trim())
    )
      return res.code(401).send({});
    if (!found) {
      const hash = await argon.hash(password, { type: argon.argon2id });
      if (
        !(
          await sql`insert into owner(password) values(${hash}) on conflict do nothing returning id`
        ).length
      )
        return res.code(409).send({});
      fs.unlinkSync(secret);
    }
    const id = key();
    await sql`delete from sessions where expires<=now()`;
    const verifiedHash = found?.password ?? (await owner()).password;
    const [session] =
      await sql`insert into sessions select ${digest(id)},now()+interval '12 hours' from owner where password=${verifiedHash} for share returning expires`;
    if (!session) return res.code(401).send({});
    res.header("Set-Cookie", cookie(id));
    return {};
  },
);
app.get("/archive/:file", async (req, res) => {
  if (!(await valid(req.headers.cookie))) return res.code(401).send({});
  const { file } = req.params as { file: string };
  if (!/^\d{4}-\d{2}-25\.(xlsx|csv)$/.test(file)) return res.code(404).send({});
  try {
    return res
      .header("Content-Disposition", "attachment; filename=" + file)
      .send(await fs.promises.readFile(path.join(root, "reports", file)));
  } catch {
    return res.code(404).send({});
  }
});
app.get("/report/:format", async (req, res) => {
  if (!(await valid(req.headers.cookie))) return res.code(401).send({});
  const format = (req.params as { format: string }).format;
  if (!["xlsx", "csv"].includes(format)) return res.code(404).send({});
  const d = await dashboard();
  res.header(
    "Content-Disposition",
    "attachment; filename=Fin-" + d.start + "." + format,
  );
  // Public report columns are stable even when the interactive journal expands.
  const activity = d.history
    .filter((h) => h.day >= d.start && h.day < d.end)
    .map(
      ({
        photo,
        id,
        kind,
        day,
        memo,
        name,
        value,
        currency,
        original,
        rate,
        tags,
        reversible,
      }) => ({
        photo,
        id,
        kind,
        day,
        memo,
        name,
        value,
        currency,
        original,
        rate,
        tags,
        reversible,
      }),
    );
  return format === "csv"
    ? res.type("text/csv").send(csv(activity))
    : res
        .type(
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        .send(
          Buffer.from(
            workbook({
              Budget: d.rows,
              Income: d.income,
              Accounts: d.accounts,
              Goals: d.goals,
              Loans: d.loans,
              NetWorth: [{ MWK: d.worth }],
              Activity: activity,
            }),
          ),
        );
});
app.addContentTypeParser(
  "application/octet-stream",
  { parseAs: "buffer", bodyLimit: 12000000 },
  (_req, data, done) => done(null, data),
);
app.post(
  "/receipt/:entry",
  {
    bodyLimit: 12000000,
    config: { rateLimit: { max: 24, timeWindow: "1 minute" } },
  },
  async (req, res) => {
    if (!(await valid(req.headers.cookie))) return res.code(401).send({});
    try {
      return (await upload(
        (req.params as { entry: string }).entry,
        req.body as Buffer,
      ))
        ? {}
        : res.code(409).send({});
    } catch {
      return res.code(400).send({});
    }
  },
);
app.get("/receipt/:entry", async (req, res) => {
  if (!(await valid(req.headers.cookie))) return res.code(401).send({});
  try {
    const { file, mime } = await receipt(
      (req.params as { entry: string }).entry,
    );
    return res
      .type(mime)
      .header("Content-Disposition", "attachment")
      .send(file);
  } catch {
    return res.code(404).send({});
  }
});
app.post(
  "/receipt/loan",
  {
    bodyLimit: 12000000,
    config: { rateLimit: { max: 6, timeWindow: "1 minute" } },
  },
  async (req, res) => {
    if (!(await valid(req.headers.cookie))) return res.code(401).send({});
    try {
      return await processImage(sql, req.body as Buffer, true);
    } catch (e) {
      return res
        .code(422)
        .send(e instanceof ProviderError ? { error: e.message } : {});
    }
  },
);
app.post(
  "/receipt/process",
  {
    bodyLimit: 12000000,
    config: { rateLimit: { max: 6, timeWindow: "1 minute" } },
  },
  async (req, res) => {
    if (!(await valid(req.headers.cookie))) return res.code(401).send({});
    try {
      return await processImage(sql, req.body as Buffer);
    } catch (e) {
      return res
        .code(422)
        .send(e instanceof ProviderError ? { error: e.message } : {});
    }
  },
);
app.post(
  "/ai",
  { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
  async (req, res) => {
    if (!(await valid(req.headers.cookie))) return res.code(401).send({});
    try {
      const b = req.body as Record<string, string>;
      if (!b || Object.values(b).some((x) => typeof x !== "string"))
        throw Error();
      return await candidate(sql, b);
    } catch (e) {
      return res.code(422).send({
        error:
          e instanceof ProviderError
            ? e.message
            : "Could not verify the provider. Existing settings kept.",
      });
    }
  },
);
app.post(
  "/recovery",
  { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
  async (req, res) => {
    try {
      const b = req.body as Record<string, string>;
      if (!b || Object.values(b).some((x) => typeof x !== "string"))
        throw Error();
      if (b.action === "request") {
        void resetLink(sql).catch(() =>
          console.error("Recovery delivery failed"),
        );
        return {};
      }
      if (
        ["enroll", "verify", "replaceGmail"].includes(b.action) &&
        !(await valid(req.headers.cookie))
      )
        return res.code(401).send({});
      const session = token(req.headers.cookie);
      if (b.action === "replaceGmail") {
        await replaceGmail(sql, b, session);
        return {};
      }
      if (b.action === "enroll") return await enroll(sql, b, session);
      if (
        ["verify", "reset"].includes(b.action) &&
        (await finishRecovery(sql, b, session))
      ) {
        if (b.action === "reset")
          res.header("Set-Cookie", cookie("") + "; Max-Age=0");
        return {};
      }
    } catch {
      /* Keep recovery errors generic. */
    }
    return res.code(400).send({});
  },
);
app.post("/save", async (req, res) => {
  if (!(await valid(req.headers.cookie))) return res.code(401).send({});
  const b = req.body as Record<string, string>;
  if (!b || Array.isArray(b) || typeof b.action !== "string")
    return res.code(400).send({});
  if (b.action === "logout") {
    await sql`delete from sessions where token=${token(req.headers.cookie)}`;
    res.header("Set-Cookie", cookie("") + "; Max-Age=0");
  } else {
    try {
      if (Object.values(b).some((x) => typeof x !== "string")) throw Error();
      await save(b);
    } catch (error) {
      if (error instanceof StalePlan)
        return res.code(409).send({ stale: true });
      if (error instanceof Conflict)
        return res.code(409).send({ previous: error.previous });
      return res.code(400).send({});
    }
  }
  return {};
});
await app.listen({
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(new URL(origin).port || 3000),
});

async function tick() {
  try {
    await rollForward(sql);
    await sql`delete from recovery_challenges where expires<=now()`;
    await closeReports();
  } catch {
    console.error("Monthly report generation failed");
  } finally {
    setTimeout(tick, 3600000).unref();
  }
}
void tick();
