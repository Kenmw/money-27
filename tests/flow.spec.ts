import { test, expect, chromium, webkit } from "@playwright/test";
import { verifyMobile } from "./mobile.ts";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
const origin = process.env.ORIGIN!;
test("fresh disposable database through first expense", async ({ request }) => {
  test.setTimeout(160000);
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
    p.setDefaultTimeout(9000);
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
      // Simulate a saved limit from an older device. Named planning has its own browser test.
      expect(
        (
          await p.request.post(origin + "/save", {
            headers,
            data: {
              action: "budget",
              id: randomUUID(),
              category: "Groceries",
              planned: "100",
            },
          })
        ).ok(),
      ).toBeTruthy();
      await p.reload();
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
    await click("Reports");
    await expect(
      p.getByRole("img", {
        name: "Share of monthly planned spending by category",
      }),
    ).toBeVisible();
    await click("Overview");
    const phone = await browser.newPage({
      viewport: { width: 360, height: 760 },
      isMobile: true,
      hasTouch: true,
      storageState: await p.context().storageState(),
    });
    await phone.goto(origin);
    await expect(
      phone.getByRole("dialog", { name: "Add expense" }),
    ).toBeVisible();
    await phone.getByRole("button", { name: "Close", exact: true }).click();
    await expect(phone.getByText("Monthly budget")).toBeVisible();
    await p.setViewportSize({ width: 390, height: 844 });
    await click("Add expense");
    await click("2");
    await click("0");
    await click("Decimal point");
    await click("0");
    await click("5");
    await expect(p.locator("[name=cost]")).toHaveValue("20.05");
    const saveButton = p.getByRole("button", { name: "Save expense" });
    await expect(saveButton).toBeInViewport({ ratio: 1 });
    await click("Save expense");
    if (engine === webkit) {
      await visible("Similar expense");
      await click("Save as separate purchase");
    }
    await visible("Expense saved");
    // Foregrounding the second device must fetch changes even with no local queue.
    await phone.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      phone
        .getByText(engine === chromium ? "79.95" : "59.90", { exact: true })
        .first(),
    ).toBeVisible();
    expect(
      await phone.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
    await phone.close();
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      390,
    );
    await p.screenshot({
      path: "test-results/" + engine.name() + "-phone.png",
      fullPage: true,
    });
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.reload();
    await visible(engine === chromium ? "MWK 480.05" : "MWK 460");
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
      await visible("Monthly budget");
      await click("Reports");
      await expect(
        p.getByRole("img", {
          name: "Share of monthly planned spending by category",
        }),
      ).toBeVisible();
      await click("Overview");
    }
    if (engine === webkit) {
      await p.context().setOffline(true);
      await click("Add expense");
      await fill("cost", "1");
      await click("Queue expense");
      await visible("Saved on device · pending sync");
      await p.context().setOffline(false);
      await visible("Synchronized");
      await visible("MWK 459");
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
    reserve: destination,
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

  const report = await request.get(origin + "/report/csv");
  expect(report.ok()).toBeTruthy();
  expect(await report.text()).not.toContain("[object Object]");
  const { start, rows } = await state();
  type Row = { name: string; planned: string | null; fixed: boolean };
  const edit = (name: string, planned: string) => {
    const r = rows.find((v: Row) => v.name === name);
    return {
      name,
      planned,
      fixed: false,
      wasFixed: r.fixed,
      before: r.planned ?? "",
    };
  };
  const batch = {
    id: randomUUID(),
    action: "editLimits",
    start,
    changes: JSON.stringify([
      edit("Transport", "120.10"),
      edit("Utilities", "50.25"),
    ]),
  };
  const balancesBefore = (await state()).accounts;
  expect((await post(batch)).status()).toBe(200);
  expect((await post(batch)).status()).toBe(200);
  expect((await post({ ...batch, id: randomUUID() })).status()).toBe(409);
  const move = {
    id: randomUUID(),
    action: "moveBudget",
    start,
    source: "Transport",
    target: "Utilities",
    beforeSource: "120.10",
    beforeTarget: "50.25",
    cost: "20.05",
  };
  expect(
    (await post({ ...move, id: randomUUID(), cost: "121" })).status(),
  ).toBe(409);
  const attempts = await Promise.all([post(move), post(move)]);
  expect(attempts.map((r) => r.status())).toEqual([200, 200]);
  expect((await post({ ...move, cost: "1" })).status()).toBe(409);
  expect((await post({ ...move, id: randomUUID() })).status()).toBe(409);
  const changed = await state();
  expect(changed.rows.find((v: Row) => v.name === "Transport").planned).toBe(
    "100.05",
  );
  expect(changed.rows.find((v: Row) => v.name === "Utilities").planned).toBe(
    "70.30",
  );
  expect(changed.accounts).toEqual(balancesBefore);
  expect(changed.goals[0].reserve).toBe(destination);
  const otherReserve = randomUUID();
  await write({
    action: "account",
    name: "Second reserve",
    id: otherReserve,
    kind: "Savings",
    opening: "0",
  });
  expect(
    (
      await post({
        ...data,
        action: "transfer",
        goal: "Emergency",
        destination: otherReserve,
        id: randomUUID(),
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await post({
        ...data,
        action: "goal",
        name: "Invalid",
        due: "2030-01-01",
        target: "100",
        monthly: "10",
        reserve: data.account,
        id: randomUUID(),
      })
    ).status(),
  ).toBe(400);
  await verifyMobile(request, photo, password);
});
