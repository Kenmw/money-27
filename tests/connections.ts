import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { TOTP } from "otpauth";
import { candidate, provider, proof } from "../apps/api/provider.ts";
import { enroll, finishRecovery, resetLink } from "../apps/api/recovery.ts";
import postgres from "postgres";
import { testReceipt } from "../apps/api/provider.ts";
import { processImage } from "../apps/api/vision.ts";
export async function verifyConnections(password: string) {
  const url = process.env.DATABASE_URL!;
  if (
    !/^postgres:\/\/fin_app:[a-f0-9]{64}@127\.0\.0\.1(:5438)?\/(finrc|postgres)$/.test(
      url,
    ) ||
    !process.env.FIN_ROOT?.startsWith("/tmp/fin-rc-")
  )
    throw Error("Synthetic release DB only");
  const sql = postgres(url, { max: 2 });
  try {
    const [perms] =
      await sql`select rolsuper,has_table_privilege(current_user,'journal','UPDATE') can_modify from pg_roles where rolname=current_user`;
    assert(!perms.rolsuper && !perms.can_modify);
    const models = async () => ({
      data: ["first", "second"].map((id) => ({
        id,
        architecture: {
          input_modalities: ["image"],
          output_modalities: ["text"],
        },
      })),
    });
    const first = {
      action: "activate",
      key: randomUUID(),
      name: "OpenRouter",
      model: "first",
      loan: "second",
    };
    await candidate(sql, first, models, async () => {});
    const stored = async () =>
      (await sql`select secret from providers`)[0].secret;
    const encrypted = await stored();
    assert(encrypted !== first.key);
    await candidate(
      sql,
      { ...first, key: "", model: "second" },
      models,
      async () => {},
    );
    assert.equal(await stored(), encrypted);
    await assert.rejects(
      candidate(sql, { ...first, key: randomUUID() }, models, async () => {
        throw Error();
      }),
    );
    assert.equal((await provider(sql)).model, "second");
    assert((await provider(sql)).key === first.key);
    let sawImage = false;
    await assert.rejects(
      proof(
        "https://example.invalid",
        first.key,
        "second",
        async (_url, _key, body) => {
          sawImage = JSON.stringify(body).includes("data:image/png;base64,");
          return { choices: [{ message: { content: "wrong" } }] };
        },
      ),
    );
    assert(sawImage);
    const model = "gpt-6-luna";
    const mock = async (_url: string, _key: string, body?: object) => {
      if (!body) return { data: [{ id: model }] };
      if ("max_tokens" in body) throw Error("legacy limit");
      const b = body as Record<string, unknown>;
      assert.equal(b.store, false);
      assert.equal(b.reasoning_effort, "low");
      const image = JSON.stringify(b.messages);
      const activation = image.includes("data:image/png;base64,");
      assert.equal(b.max_completion_tokens, activation ? 2048 : 8192);
      if (!activation) assert(image.includes("data:image/jpeg;base64,"));
      const content = activation
        ? "12345"
        : JSON.stringify(
            image.includes("loan values")
              ? {
                  currency: "MWK",
                  lender: "Demo",
                  principal: "10000",
                  proceeds: "10000",
                  terms: "One year",
                  disbursed: "2026-01-01",
                  schedule: "2027-01-01 11000",
                }
              : {
                  currency: "MWK",
                  merchant: "Demo",
                  date: "2026-12-28",
                  total: "12345",
                  items: [],
                },
          );
      return { choices: [{ message: { content } }] };
    };
    const count = async () => (await sql`select count(*) n from journal`)[0].n;
    const before = await count();
    await candidate(
      sql,
      { ...first, name: "OpenAI", model, loan: model },
      mock,
      (u, k, m, s) => proof(u, k, m, s, "12345"),
    );
    const fixture = await testReceipt("12345");
    assert.equal(
      ((await processImage(sql, fixture, false, mock)) as { merchant: string })
        .merchant,
      "Demo",
    );
    assert.equal(
      ((await processImage(sql, fixture, true, mock)) as { lender: string })
        .lender,
      "Demo",
    );
    assert.equal(await count(), before);
    console.log(
      "OpenAI activation, receipt and loan schemas passed without a ledger write",
    );
    let mail = "";
    const send = async (
      _recipient: string,
      message: string,
      sender?: string,
    ) => {
      assert.equal(sender, "abcdefghijklmnop");
      mail = message;
    };
    const [session] = await sql`select token from sessions limit 1`;
    const params = {
      email: "fictional.fin.test@gmail.com",
      password,
      gmail: "abcd efgh ijkl mnop",
    };
    await assert.rejects(
      enroll(
        sql,
        { ...params, email: "owner@example.invalid" },
        session.token,
        send,
      ),
    );
    await assert.rejects(
      enroll(sql, params, session.token, async () => {
        throw Error();
      }),
    );
    assert.equal((await sql`select from recovery_challenges`).length, 0);
    await assert.rejects(
      enroll(sql, { ...params, password: randomUUID() }, session.token, send),
    );
    const setup = await enroll(sql, params, session.token, send);
    const otp = new TOTP({ secret: setup.manual });
    const timestamp = Date.now();
    const pin = mail.match(/\d{8}/)![0];
    const b = {
      action: "verify",
      challenge: setup.challenge,
      pin,
      otp: otp.generate({ timestamp }),
    };
    assert(!(await finishRecovery(sql, b, "wrong session")));
    assert(await finishRecovery(sql, b, session.token));
    assert((await sql`select secret from recovery`)[0].secret !== setup.manual);
    const [saved] = await sql`select sender_secret from recovery`;
    assert(
      saved.sender_secret && !saved.sender_secret.includes("abcdefghijklmnop"),
    );
    await resetLink(sql, send);
    const challenge = () => mail.split("#reset=")[1].slice(0, 64);
    const reset = {
      action: "reset",
      password: randomUUID(),
      challenge: challenge(),
      otp: b.otp,
    };
    assert(!(await finishRecovery(sql, reset, "")));
    await sql`update recovery_challenges set expires=now()-interval '1 second'`;
    reset.otp = otp.generate({ timestamp: timestamp + 30000 });
    assert(!(await finishRecovery(sql, reset, "")));
    await resetLink(sql, send);
    reset.challenge = challenge();
    const result = await Promise.all([
      finishRecovery(sql, reset, ""),
      finishRecovery(sql, reset, ""),
    ]);
    assert.equal(result.filter(Boolean).length, 1);
    assert.equal((await sql`select from sessions`).length, 0);
    console.log(
      "Restricted grants, encrypted credential reuse, rejected model, synthetic email, TOTP replay, expiry, concurrent reset and revocation passed",
    );
  } finally {
    await sql.end();
  }
}
