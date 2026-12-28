import test from "node:test";
import assert from "node:assert/strict";
import { TOTP } from "otpauth";
import { step } from "../apps/api/recovery.ts";
import { publicIP, endpoints, exchange } from "../apps/api/transport.ts";
import { supported } from "../apps/api/provider.ts";
import { chat, providerFailure } from "../apps/api/transport.ts";
test("Provider parameters, safe rejection and narrow effort fallback", async () => {
  const raw = JSON.stringify({
    error: {
      param: "reasoning_effort",
      code: "unsupported_value",
      message: "PRIVATE",
    },
  });
  assert.doesNotMatch(providerFailure(400, raw).message, /PRIVATE/);
  let calls = 0;
  await chat(
    endpoints("OpenAI").chat,
    "fixture",
    "gpt-6-luna",
    [],
    true,
    async (_u, _k, b) => {
      calls++;
      assert(b && !("max_tokens" in b));
      if ("reasoning_effort" in b) throw providerFailure(400, raw);
      assert.equal((b as { store: boolean }).store, false);
    },
  );
  assert.equal(calls, 2);
  await chat(
    endpoints("OpenRouter").chat,
    "fixture",
    "model",
    [],
    false,
    async (_u, _k, b) =>
      assert.deepEqual(b, { model: "model", messages: [], max_tokens: 4096 }),
  );
});
test("Current OTP only once and never after the accepted window", () => {
  const otp = new TOTP(),
    time = Date.now(),
    token = otp.generate({ timestamp: time });
  const accepted = step(otp.secret.base32, token, -1, time);
  assert(accepted);
  assert.equal(step(otp.secret.base32, token, accepted, time), null);
  assert.equal(step(otp.secret.base32, token, -1, time + 90000), null);
});
test("Models are account scoped, use only trusted routes and require image input", async () => {
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "10.2.3.4",
    "192.168.1.1",
    "172.31.0.1",
  ])
    assert.equal(publicIP(ip), false);
  assert.equal(
    endpoints("OpenRouter").models,
    "https://openrouter.ai/api/v1/models/user",
  );
  assert.throws(() => endpoints("Custom"));
  await assert.rejects(
    exchange("https://openrouter.ai/elsewhere", "synthetic"),
  );
  assert.deepEqual(
    supported("OpenRouter", {
      data: [
        { id: "text" },
        {
          id: "with-image",
          architecture: {
            input_modalities: ["image"],
            output_modalities: ["text"],
          },
        },
      ],
    }),
    ["with-image"],
  );
});
