import { test, expect, chromium, webkit } from "@playwright/test";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
const origin = process.env.ORIGIN!;
test("fresh disposable database through first expense", async ({ request }) => {
  test.setTimeout(90000);
  const headers = { Origin: origin, "X-Fin": "1" };
  const post = (data: object) =>
    request.post(origin + "/save", { data, headers });
  expect((await post({})).status()).toBe(401);
  expect((await request.post(origin + "/save", { data: {} })).status()).toBe(
    403,
  );
  const code = fs
    .readFileSync(process.env.FIN_ROOT + "/config/setup", "utf8")
    .trim();
  const password = randomUUID();
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const click = (name: string) =>
      p.getByRole("button", { name, exact: true }).click();
    const fill = (name: string, value: string) =>
      p.locator('[name="' + name + '"]').fill(value);
    const visible = (s: string) =>
      expect(p.getByText(s, { exact: true }).first()).toBeVisible({
        timeout: 4000,
      });
    await p.goto(origin);
    await fill("password", password);
    if (engine === chromium) {
      await fill("code", code);
      await click("Create owner");
      await click("Continue");
      await visible("Review categories");
      await p.reload();
      await click("Continue");
      await fill("name", "Wallet");
      await fill("opening", "500.10");
      await click("Create account");
      await click("Continue");
      await fill("annual", "6000");
      await click("Save annual plan");
      await click("Open dashboard");
      await click("Set monthly limit");
      await fill("planned", "100");
      await click("Save budget");
      await visible("Budget updated");
      expect(
        (
          await request.post(origin + "/auth", {
            headers,
            data: { code, password },
          })
        ).status(),
      ).toBe(401);
    } else await click("Sign in");
    await visible("Monthly budget");
    await p.setViewportSize({ width: 390, height: 844 });
    await fill("cost", "20.05");
    await click("Save expense");
    await visible("Expense saved");
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      390,
    );
    await p.screenshot({
      path: "test-results/" + engine.name() + "-phone.png",
      fullPage: true,
    });
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.reload();
    await visible(engine === chromium ? "MWK 480.05" : "MWK 460.00");
    await visible(engine === chromium ? "79.95" : "59.90");
    await p.screenshot({
      path: "test-results/" + engine.name() + "-desktop.png",
      fullPage: true,
    });
    await click("Sign out");
    await visible("Welcome back");
    await browser.close();
  }
  expect(
    (
      await request.post(origin + "/auth", { headers, data: { password } })
    ).ok(),
  ).toBeTruthy();
  const state = async () => (await request.get(origin + "/api")).json();
  const { accounts, date } = await state();
  const data = {
    action: "expense",
    account: accounts[0].id,
    date,
    category: "Groceries",
    cost: "0.01",
    id: randomUUID(),
  };
  expect((await post({ ...data, cost: "-1" })).status()).toBe(400);
  await Promise.all([post(data), post(data)]);
  expect((await state()).accounts[0].balance).toBe("459.99");
});
