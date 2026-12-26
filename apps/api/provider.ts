import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import fs from "node:fs";
import type postgres from "postgres";
const masterFile = process.env.FIN_ROOT + "/config/vision.key";
function master(create = false) {
  if (create && !fs.existsSync(masterFile))
    fs.writeFileSync(masterFile, randomBytes(32), { mode: 0o600, flag: "wx" });
  return fs.readFileSync(masterFile);
}
export function allowed(url: string) {
  const endpoint = new URL(url);
  if (
    !process.env.VISION_HOST ||
    endpoint.origin !== "https://" + process.env.VISION_HOST ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  )
    throw Error();
  return endpoint.href;
}
export async function configure(sql: postgres.Sql, b: Record<string, string>) {
  const url = allowed(b.url);
  if (!b.name || !b.key || !b.model) throw Error();
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", master(true), iv);
  cipher.setAAD(Buffer.from(url));
  const secret = Buffer.concat([
    iv,
    cipher.update(b.key),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
  await sql`insert into providers(name,endpoint,model,secret) values(${b.name},${url},${b.model},${secret}) on conflict(id) do update set name=excluded.name,endpoint=excluded.endpoint,model=excluded.model,secret=excluded.secret`;
}
export async function provider(sql: postgres.Sql) {
  const [p] = await sql`select * from providers`;
  if (!p)
    return {
      url: allowed(process.env.VISION_URL!),
      model: process.env.VISION_MODEL,
      key: process.env.VISION_KEY,
    };
  const raw = Buffer.from(p.secret, "base64"),
    url = allowed(p.endpoint);
  const cipher = createDecipheriv("aes-256-gcm", master(), raw.subarray(0, 12));
  cipher.setAAD(Buffer.from(url));
  cipher.setAuthTag(raw.subarray(-16));
  const key = Buffer.concat([
    cipher.update(raw.subarray(12, -16)),
    cipher.final(),
  ]).toString();
  return { url, model: p.model, key };
}
