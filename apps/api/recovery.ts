import type postgres from "postgres";
import { TOTP, Secret } from "otpauth";
import nodemailer from "nodemailer";
import QRCode from "qrcode";
import argon from "argon2";
import fs from "node:fs";
import {
  randomBytes,
  randomInt,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
const digest = (x: string) => createHash("sha256").update(x).digest("hex");
function key(create = false) {
  const path = process.env.FIN_ROOT + "/config/recovery.key";
  if (create && !fs.existsSync(path))
    fs.writeFileSync(path, randomBytes(32), { mode: 0o600, flag: "wx" });
  return fs.readFileSync(path);
}
function seal(secret: string, email: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(true), iv);
  c.setAAD(Buffer.from(email));
  return Buffer.concat([
    iv,
    c.update(secret),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
}
function open(blob: string, email: string) {
  const data = Buffer.from(blob, "base64");
  const c = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  c.setAAD(Buffer.from(email));
  c.setAuthTag(data.subarray(-16));
  return Buffer.concat([
    c.update(data.subarray(12, -16)),
    c.final(),
  ]).toString();
}
export const mailReady = () =>
  !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.SMTP_FROM
  );
function gmailPassword(email: string, input: string) {
  const value = input.replaceAll(" ", "");
  if (
    !/^[a-zA-Z0-9.]+@gmail\.com$/i.test(email) ||
    !/^[a-zA-Z0-9]{16}$/.test(value)
  )
    throw Error();
  return value;
}
async function deliver(email: string, text: string, gmail?: string) {
  if (!gmail && !mailReady()) throw Error();
  const smtp = nodemailer.createTransport({
    host: gmail ? "smtp.gmail.com" : process.env.SMTP_HOST,
    port: 465,
    secure: true,
    connectionTimeout: 7000,
    socketTimeout: 10000,
    auth: gmail
      ? { user: email, pass: gmail }
      : { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await smtp.sendMail({
    from: gmail ? email : process.env.SMTP_FROM,
    to: email,
    subject: "Fin account verification",
    text,
  });
}
export function step(
  secret: string,
  token: string,
  last: number,
  now = Date.now(),
) {
  if (!/^\d{6}$/.test(token)) return null;
  const delta = new TOTP({ secret }).validate({
    token,
    timestamp: now,
    window: 1,
  });
  if (delta === null) return null;
  const current = Math.floor(now / 30000) + delta;
  return current > last ? current : null;
}
type Data = Record<string, string>;
export async function enroll(
  sql: postgres.Sql,
  b: Data,
  session: string,
  send = deliver,
) {
  const email = b.email?.trim();
  if (
    !email ||
    email.length > 254 ||
    !/^[-a-zA-Z0-9._+]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email) ||
    !b.password ||
    b.password.length > 256
  )
    throw Error();
  const [user] = await sql`select password from owner`;
  if (!user || !(await argon.verify(user.password, b.password))) throw Error();
  const gmail = b.gmail ? gmailPassword(email, b.gmail) : undefined;
  if (!gmail && !mailReady() && send === deliver) throw Error();
  const sender = gmail ? seal(gmail, "gmail:" + email) : null;
  const otp = new TOTP({
    issuer: "Fin",
    label: "Owner",
    secret: new Secret({ size: 20 }),
  });
  const pin = String(randomInt(10000000, 100000000));
  const challenge = randomBytes(32).toString("hex");
  const secret = seal(otp.secret.base32, email);
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27004)`;
    if (
      (await t`select from recovery`).length ||
      !(await t`select from sessions where token=${session} and expires>now()`)
        .length
    )
      throw Error();
    await t`insert into recovery_challenges(kind,digest,email,secret,sender_secret,session_id,expires) values('enroll',${digest(challenge + pin)},${email},${secret},${sender},${session},now()+interval '10 minutes') on conflict(kind) do update set digest=excluded.digest,email=excluded.email,secret=excluded.secret,sender_secret=excluded.sender_secret,session_id=excluded.session_id,expires=excluded.expires,attempts=0,created=now()`;
  });
  try {
    await send(
      email,
      "Fin enrollment code " +
        pin +
        ". Expires in 10 minutes. If you did not initiate enrollment, ignore this message.",
      gmail,
    );
  } catch {
    await sql`delete from recovery_challenges where kind='enroll' and digest=${digest(challenge + pin)}`;
    throw Error();
  }
  return {
    challenge,
    qr: await QRCode.toDataURL(otp.toString(), { width: 260 }),
    manual: otp.secret.base32,
  };
}
export async function replaceGmail(
  sql: postgres.Sql,
  b: Data,
  session: string,
  send = deliver,
) {
  const [user] = await sql`select password from owner`;
  if (
    !b.password ||
    b.password.length > 256 ||
    !(await argon.verify(user.password, b.password))
  )
    throw Error();
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27004)`;
    const [r] =
      await t`select * from recovery where sender_secret is not null and (locked_until is null or locked_until<now()) for update`;
    if (
      !r ||
      !(
        await t`select from sessions where token=${session} and expires>now() for share`
      ).length
    )
      throw Error();
    const counter = step(open(r.secret, r.email), b.otp, Number(r.last_step));
    if (counter === null) throw Error();
    const gmail = gmailPassword(r.email, b.gmail);
    await send(
      r.email,
      "Your Fin recovery sender has been verified with a new Gmail app password.",
      gmail,
    );
    await t`update recovery set sender_secret=${seal(gmail, "gmail:" + r.email)},last_step=${counter}`;
  });
}
export async function resetLink(sql: postgres.Sql, send = deliver) {
  const token = randomBytes(32).toString("hex");
  const email = await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27004)`;
    const [r] =
      await t`select email,sender_secret from recovery where locked_until is null or locked_until<now()`;
    if (!r) return;
    const [created] =
      await t`insert into recovery_challenges(kind,digest,expires) values('reset',${digest(token)},now()+interval '10 minutes') on conflict(kind) do update set digest=excluded.digest,expires=excluded.expires,created=now(),attempts=0 where recovery_challenges.expires<=now() returning kind`;
    if (created) return r;
  });
  if (email) {
    try {
      await send(
        email.email,
        "Use this private Fin link within 10 minutes. Your authenticator is also required.\n" +
          process.env.ORIGIN +
          "/#reset=" +
          token +
          "\nIf you did not ask, ignore this message.",
        email.sender_secret
          ? open(email.sender_secret, "gmail:" + email.email)
          : undefined,
      );
    } catch {
      await sql`delete from recovery_challenges where digest=${digest(token)}`;
      throw Error();
    }
  }
}
export async function finishRecovery(
  sql: postgres.Sql,
  b: Data,
  session: string,
) {
  const enroll = b.action === "verify",
    kind = enroll ? "enroll" : "reset";
  if (
    !/^[a-f0-9]{64}$/.test(b.challenge) ||
    (!enroll &&
      (!b.password || b.password.length < 15 || b.password.length > 256))
  )
    return false;
  return sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27004)`;
    const [challenge] =
      await t`select * from recovery_challenges where kind=${kind} and expires>clock_timestamp() and attempts<5 for update`;
    if (!challenge || (enroll && challenge.session_id !== session))
      return false;
    if (challenge.digest !== digest(b.challenge + (enroll ? b.pin : ""))) {
      if (enroll)
        await t`update recovery_challenges set attempts=attempts+1 where kind='enroll'`;
      return false;
    }
    const [record] = enroll
      ? [challenge]
      : await t`select * from recovery where locked_until is null or locked_until<now() for update`;
    if (!record) return false;
    const current = step(
      open(record.secret, record.email),
      b.otp,
      Number(record.last_step ?? -1),
    );
    if (current === null) {
      await t`update recovery_challenges set attempts=attempts+1 where kind=${kind}`;
      if (!enroll)
        await t`update recovery set failures=(failures+1)%5,locked_until=case when failures>=4 then now()+interval '30 minutes' end`;
      return false;
    }
    if (enroll) {
      await t`insert into recovery(email,secret,sender_secret,last_step) values(${record.email},${record.secret},${record.sender_secret},${current})`;
    } else {
      const password = await argon.hash(b.password, { type: argon.argon2id });
      if (
        !(
          await t`select from recovery_challenges where kind='reset' and expires>clock_timestamp()`
        ).length
      )
        return false;
      await t`update owner set password=${password}`;
      await t`delete from sessions`;
      await t`update recovery set last_step=${current},failures=0,locked_until=null`;
    }
    await t`delete from recovery_challenges`;
    return true;
  });
}
