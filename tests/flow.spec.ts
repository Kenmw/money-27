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
      p
        .locator('[name="' + name + '"]')
        .first()
        .fill(value);
    const visible = (s: string) =>
      expect(
        p.getByText(s, { exact: true }).filter({ visible: true }).first(),
      ).toBeVisible({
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
    await p.getByText("Budget shares & cash flow", { exact: true }).click();
    await expect(
      p.getByRole("img", {
        name: "Share of monthly planned spending by category",
      }),
    ).toBeVisible();
    await p.getByText("Budget shares & cash flow", { exact: true }).click();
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
    if (engine === chromium) {
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await p.context().setOffline(true);
      await p.reload();
      await visible("Offline expense");
      await p.context().setOffline(false);
      await click("Reconnect");
      await visible("Monthly budget");
      await p.getByText("Budget shares & cash flow", { exact: true }).click();
      await expect(
        p.getByRole("img", {
          name: "Share of monthly planned spending by category",
        }),
      ).toBeVisible();
      await p.getByText("Budget shares & cash flow", { exact: true }).click();
    }
    if (engine === webkit) {
      await p.context().setOffline(true);
      await fill("cost", "1");
      await click("Save expense");
      await visible("Saved on device · pending sync");
      await p.context().setOffline(false);
      await visible("Synchronized");
      await visible("MWK 459.00");
    }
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
  expect((await post({ ...data, cost: "100" })).status()).toBe(409);
  expect((await state()).accounts[0].balance).toBe("458.99");
  const destination = randomUUID();
  async function write(body: object) {
    expect((await post({ ...data, id: randomUUID(), ...body })).status()).toBe(
      200,
    );
  }
  await write({
    action: "account",
    name: "Reserve",
    kind: "Savings",
    opening: "0",
    id: destination,
  });
  await write({
    action: "goal",
    name: "Emergency",
    target: "500",
    monthly: "20",
    due: "2030-01-01",
  });
  const deposit = randomUUID();
  await write({
    id: deposit,
    action: "transfer",
    destination,
    cost: "100",
    fee: "2",
    goal: "Emergency",
  });
  expect(
    (await state()).accounts.map((a: { balance: string }) => a.balance),
  ).toEqual(["100.00", "356.99"]);
  expect((await state()).goals[0].saved).toBe("100.00");
  await write({ action: "card", name: "Debit", account: data.account });
  expect((await state()).cards[0].account).toBe(data.account);
  await write({ action: "forecast", line: "Salary", expected: "120" });
  await write({ action: "income", line: "Salary", cost: "110" });
  expect((await state()).income[0].received).toBe("110.00");
  await write({ action: "refund", cost: "1" });
  const entry = randomUUID();
  await write({
    cost: "2",
    currency: "USD",
    rate: "5.125",
    split: "4",
    second: "Housing",
    id: entry,
  });
  expect((await state()).accounts[1].balance).toBe("457.74");
  await write({ action: "reverse", entry });
  expect((await state()).accounts[1].balance).toBe("467.99");
  await write({ action: "allocate", total: "2400" });
  expect((await state()).allocations.length).toBe(4);
  expect((await state()).rows[0].planned).toBe("100.00");
  expect(
    (await post({ ...data, id: randomUUID(), date: "2001-01-05" })).status(),
  ).toBe(400);
  await write({
    action: "reopen",
    date: "2001-01-05",
    reason: "test correction",
  });
  await write({ date: "2001-01-05" });
  expect((await state()).alerts.length).toBeGreaterThan(0);
  for (const fmt of ["csv", "xlsx"])
    expect((await request.get(origin + "/report/" + fmt)).status()).toBe(200);
  const photo = await (
    await import("sharp")
  )
    .default({
      create: { width: 10, height: 10, channels: 3, background: "white" },
    })
    .png()
    .toBuffer();
  const url = origin + "/receipt/" + data.id;
  const upload = (data: Buffer) =>
    request.post(url, {
      headers: { ...headers, "Content-Type": "application/octet-stream" },
      data,
    });
  expect((await upload(Buffer.from("invalid"))).status()).toBe(400);
  expect((await upload(photo)).status()).toBe(200);
  expect(await (await request.get(url)).body()).toEqual(photo);
  await write({
    action: "loan",
    lender: "Test",
    principal: "100",
    proceeds: "100",
    outstanding: "50",
    terms: "",
    disbursed: "2025-01-01",
    schedule: "2026-01-01 110",
  });
  expect((await state()).loans[0].effective).toBe("10.0000");
  await write({ action: "category", name: "Produce", parent: "Groceries" });
  const before = (await state()).stats.spent;
  await write({ category: "Produce", cost: "2" });
  await write({
    action: "editCategory",
    category: "Produce",
    label: "Fruit",
    position: "3",
    archived: "on",
  });
  expect(
    (await state()).rows.find((r: { name: string }) => r.name === "Produce")
      .archived,
  ).toBeTruthy();
  await write({ action: "refund", category: "Produce", cost: "2" });
  expect((await state()).stats.spent).toEqual(before);
  expect((await state()).trends).toHaveLength(13);
  const { closeReports } = await import("../apps/api/close.ts");
  await closeReports();
  await closeReports();
  expect(
    (await request.get(origin + "/archive/2000-12-25.xlsx")).status(),
  ).toBe(200);
  await (await import("../apps/api/db.ts")).sql.end();
  const template = randomUUID();
  await write({
    action: "recurring",
    line: "Allowances",
    cost: "10",
    id: template,
  });
  expect((await state()).recurring[0].confirmed).toBeFalsy();
  const receipt = randomUUID();
  await write({
    id: receipt,
    action: "income",
    template,
    line: "Allowances",
    cost: "10",
  });
  expect((await state()).recurring[0].confirmed).toBeTruthy();
  expect(
    (
      await post({
        ...data,
        action: "income",
        template,
        line: "Allowances",
        id: randomUUID(),
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await post({
        action: "provider",
        name: "Example",
        url: "http://localhost",
        model: "example",
        key: randomUUID(),
      })
    ).status(),
  ).toBe(400);
  const loan = (await state()).loans[0].id;
  const payment = randomUUID();
  const previous = (await state()).worth;
  await write({
    action: "repayment",
    loan,
    principal: "20",
    interest: "3",
    charges: "2",
    id: payment,
  });
  expect((await state()).loans[0].outstanding).toBe("30.00");
  await write({ action: "reverse", entry: payment });
  expect((await state()).worth).toBe(previous);
  const items = JSON.stringify([
    {
      name: "fixture",
      quantity: "2",
      price: "4",
      total: "8",
      category: "Housing",
    },
  ]);
  expect(
    (await post({ ...data, id: randomUUID(), items, cost: "7" })).status(),
  ).toBe(400);
  await write({ items, cost: "8" });

  await write({ action: "reverse", entry: receipt });
  expect((await state()).recurring[0].confirmed).toBeFalsy();
  const replacement = {
    action: "income",
    template,
    line: "Allowances",
    cost: "12",
  };
  expect(
    (
      await post({ ...data, ...replacement, id: randomUUID(), line: "Salary" })
    ).status(),
  ).toBe(400);
  await write(replacement);
  expect((await state()).income[1].received).toBe("12.00");
  await write({ action: "pause", template });
  await write({
    action: "transfer",
    account: destination,
    destination: data.account,
    cost: "20",
    goal: "Emergency",
    withdraw: "on",
  });
  expect(
    (
      await post({
        ...data,
        id: randomUUID(),
        action: "reverse",
        entry: deposit,
      })
    ).status(),
  ).toBe(400);
  expect((await state()).goals[0].saved).toBe("80.00");
  expect((await state()).accounts[0].balance).toBe("80.00");
});
