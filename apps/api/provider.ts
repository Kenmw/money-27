import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import fs from "node:fs";
import type postgres from "postgres";

function master(create = false) {
  const masterFile = process.env.FIN_ROOT + "/config/vision.key";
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
import { randomInt } from "node:crypto";
import sharp from "sharp";
import {
  endpoints,
  chat as complete,
  exchange,
  ProviderError,
  responseText,
} from "./transport.ts";
function encrypt(url: string, key: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", master(true), iv);
  cipher.setAAD(Buffer.from(url));
  return Buffer.concat([
    iv,
    cipher.update(key),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
function decrypt(url: string, secret: string) {
  const raw = Buffer.from(secret, "base64");
  const cipher = createDecipheriv("aes-256-gcm", master(), raw.subarray(0, 12));
  cipher.setAAD(Buffer.from(url));
  cipher.setAuthTag(raw.subarray(-16));
  return Buffer.concat([
    cipher.update(raw.subarray(12, -16)),
    cipher.final(),
  ]).toString();
}
export async function provider(sql: postgres.Sql, loan = false) {
  const [p] = await sql`select * from providers`;
  const url = p?.endpoint || process.env.VISION_URL;
  const who = ["OpenAI", "OpenRouter"].find((name) => {
    try {
      return endpoints(name).chat === url;
    } catch {
      return false;
    }
  });
  if (!who) throw Error();
  return {
    url,
    model: (loan && p?.loan_model) || p?.model || process.env.VISION_MODEL,
    key: p ? decrypt(url, p.secret) : process.env.VISION_KEY,
  };
}
export function supported(name: string, raw: unknown) {
  const rows = (
    raw as {
      data?: {
        id?: unknown;
        architecture?: {
          input_modalities?: string[];
          output_modalities?: string[];
        };
      }[];
    }
  )?.data;
  if (!Array.isArray(rows)) throw new ProviderError("No model list returned.");
  const ids = rows
    .filter((r) =>
      name === "OpenRouter"
        ? r?.architecture?.input_modalities?.includes("image") &&
          r.architecture.output_modalities?.includes("text")
        : typeof r?.id === "string" &&
          /^(gpt-([4-9]|[1-9]\d)|o[3-9])/i.test(r.id) &&
          !/(audio|realtime|transcribe|tts|embedding|moderation|image|search|instruct)/i.test(
            r.id,
          ),
    )
    .map((r) => r.id)
    .filter(
      (id): id is string =>
        typeof id === "string" && /^[\w./:-]{1,200}$/.test(id),
    );
  return [...new Set(ids)].sort().slice(0, 2000);
}
export async function testReceipt(total: string) {
  if (!/^\d{5}$/.test(total)) throw Error();
  return sharp({
    text: {
      text: "FIN TEST RECEIPT\nTOTAL MWK " + total,
      font: "DejaVu Sans 42",
      dpi: 96,
    },
  })
    .flatten({ background: "white" })
    .extend({ top: 30, bottom: 30, left: 30, right: 30, background: "white" })
    .png()
    .toBuffer();
}
export async function proof(
  url: string,
  key: string,
  model: string,
  send = exchange,
  total = String(randomInt(10100, 99999)),
) {
  const image = await testReceipt(total);
  const output = responseText(
    await complete(
      url,
      key,
      model,
      [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Read this fictional receipt. Return just the printed MWK total in digits.",
            },
            {
              type: "image_url",
              image_url: {
                url: "data:image/png;base64," + image.toString("base64"),
              },
            },
          ],
        },
      ],
      true,
      send,
    ),
  );
  if (output !== total)
    throw new ProviderError(
      "The selected model did not read the fictional receipt correctly.",
    );
}
export async function candidate(
  sql: postgres.Sql,
  b: Record<string, string>,
  send = exchange,
  validate = proof,
) {
  const { name, model, loan } = b;
  const { chat, models } = endpoints(name);
  const [old] = await sql`select * from providers`;
  const reuse = !b.key && old?.endpoint === chat;
  const key = reuse ? decrypt(chat, old.secret) : b.key?.trim();
  if (!key) throw new ProviderError("Enter a key for this provider.");
  const available = supported(name, await send(models, key));
  if (!available.length)
    throw new ProviderError("No compatible vision candidates were returned.");
  if (b.action === "list") return { models: available };
  if (
    b.action !== "activate" ||
    !available.includes(model) ||
    !available.includes(loan)
  )
    throw new ProviderError("Reload models and select an available option.");
  const tests = new Set([model, loan]);
  for (const m of tests) await validate(chat, key, m, send);
  const secret = reuse ? old.secret : encrypt(chat, key);
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(27003)`;
    const [current] = await t`select revision from providers for update`;
    if (current?.revision !== old?.revision)
      throw new ProviderError("Provider changed on another device. Reload.");
    await t`insert into providers(name,endpoint,model,loan_model,secret,verified,tests) values(${name},${chat},${model},${loan},${secret},now(),${tests.size}) on conflict(id) do update set name=excluded.name,endpoint=excluded.endpoint,model=excluded.model,loan_model=excluded.loan_model,secret=excluded.secret,verified=now(),tests=providers.tests+excluded.tests,revision=gen_random_uuid()`;
  });
  return { ok: true };
}
