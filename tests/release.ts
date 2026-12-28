// Disposable, loopback-only release exercise. Never accept an existing installation.
import { verifyConnections } from "./connections.ts";
import { chromium, expect, request } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import type { State } from "../apps/web/model.ts";
const origin = process.env.ORIGIN!,
  root = process.env.FIN_ROOT!;
if (
  !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
  !root.startsWith("/tmp/fin-rc-")
)
  throw Error("isolated test only");
const headers = { Origin: origin, "X-Fin": "1" };
const client = await request.newContext({
  baseURL: origin,
  extraHTTPHeaders: headers,
});
for (const url of [
  "/report/csv",
  "/report/xlsx",
  "/archive/2027-01-25.csv",
  "/receipt/" + randomUUID(),
])
  expect((await client.get(url)).status()).toBe(401);
expect((await client.get("/api")).status()).toBe(200);
for (const url of ["/save", "/ai"]) {
  expect((await client.post(url, { data: { action: "test" } })).status()).toBe(
    401,
  );
}
expect(
  (
    await client.post("/save", {
      headers: { Origin: "https://invalid.example" },
      data: { action: "logout" },
    })
  ).status(),
).toBe(403);
const code =
    process.env.FIN_RC_LAB_SETUP ||
    readFileSync(root + "/config/setup", "utf8").trim(),
  password = process.env.FIN_RC_LAB_PASSWORD || randomUUID();
const auth = async (pw: string, c?: string) =>
  client.post("/auth", { data: { password: pw, code: c } });
expect((await auth("12345678901234", code)).status()).toBe(401);
expect((await auth(password, code)).ok()).toBeTruthy();
const state = async (): Promise<State> => (await client.get("/api")).json();
const write = async (
  action: string,
  body: Record<string, string> = {},
  id = randomUUID(),
  expected = 200,
) => {
  const r = await client.post("/save", { data: { action, id, ...body } });
  expect(r.status(), action).toBe(expected);
  return id;
};
const account = await write("account", {
  name: "Checking",
  kind: "Bank",
  opening: "500000",
});
const destination = await write("account", {
  name: "Vault",
  kind: "Savings",
  opening: "0",
});
for (const step of ["0", "1", "2"]) await write("next", { step });
await write("plan", { annual: "6000000" });
await write("finish");
const { start, end, date } = await state();
const goal = "Holiday";
await write("goal", {
  name: goal,
  target: "300000",
  monthly: "100000",
  due: end,
  reserve: destination,
});
const netflix = {
  kind: "fixed",
  title: "Netflix",
  category: "Subscriptions",
  planned: "12000",
  rule: "monthly",
};
const changes = JSON.stringify([
  netflix,
  { ...netflix, title: "Other", planned: "8000", rule: "" },
  { kind: "income", title: "Expected", line: "Salary", planned: "1500000" },
  { kind: "saving", title: goal, goal, planned: "100000", confirmed: "yes" },
  {
    kind: "flexible",
    title: "Market",
    category: "Groceries",
    planned: "320000",
  },
]);
const batch = await write("worksheet", { start, changes });
await write("worksheet", { start, changes }, batch);
const sheet = await state();
expect(sheet.stats.reserve).toBe("20000.00");
expect(sheet.stats.savingsDue).toBe("100000.00");
expect(sheet.accounts.find((a) => a.id === account)?.balance).toBe("500000.00");
const item = (s: State, name: string, at = start) =>
  s.items.find((i) => i.title === name && i.start === at)!;
const planItem = item(sheet, "Netflix").id;
const body = {
  account,
  category: "Subscriptions",
  planItem,
  cost: "14000",
  date,
};
const id = await write("expense", body);
await write("expense", body, id);
const paid = await state();
expect(paid.stats.spent).toBe("14000.00");
expect(
  Number(item(paid, "Netflix").actual) - Number(item(paid, "Netflix").planned),
).toBe(2000);
expect(paid.stats.reserve).toBe("8000.00");
expect(item(paid, "Netflix").actual).toBe("14000.00");
expect(paid.history.filter((i) => i.id === id)).toHaveLength(1);
const next = item(paid, "Netflix", end);
const change = {
  ...netflix,
  planned: "18000",
  id: next.id,
  version: String(next.version),
};
await write("worksheet", { start: end, changes: JSON.stringify([change]) });
expect(item(await state(), "Netflix").actual).toBe("14000.00");
await write(
  "worksheet",
  { start: end, changes: JSON.stringify([change]) },
  randomUUID(),
  409,
);
await write("reverse", { entry: id });
expect((await state()).stats.reserve).toBe("20000.00");
await write("expense", { ...body, cost: "5000" });
expect((await state()).stats.reserve).toBe("15000.00");
await write("expense", { ...body, cost: "5000", settle: "yes" });
expect((await state()).stats.reserve).toBe("8000.00");
const transfer = { account, destination, goal, planItem: item(sheet, goal).id };
await write("transfer", { ...transfer, cost: "5000", fee: "400" });
expect((await state()).stats.spent).toBe("10400.00");
expect((await state()).stats.savingsDue).toBe("95000.00");
const before = (await state()).stats.daily;
await write("transfer", { ...transfer, cost: "95000" });
expect((await state()).stats.daily).toBe(before);
await write("income", {
  account,
  cost: "1500000",
  line: "Salary",
  planItem: item(sheet, "Expected").id,
});
expect((await state()).income[0].received).toBe("1500000.00");
console.log(
  "Ledger, reservations, reversals, plan versions and access checks passed",
);
const browser = await chromium.launch({
  channel: process.env.FIN_RC_BROWSER,
  args: ["--disable-dev-shm-usage"],
});
try {
  const p = await browser.newPage({
    storageState: await client.storageState(),
  });
  p.setDefaultTimeout(60000);
  await p.goto(origin + "/#/settings/security");
  await expect(
    p.getByLabel("Gmail app password", { exact: true }),
  ).toHaveAttribute("type", "password");
  await expect(p.getByRole("button", { name: "Begin enrollment" })).toBeVisible(
    { timeout: 60000 },
  );
  await p.goto(origin + "/#/settings/ai");
  await expect(
    p.getByRole("combobox", { name: "Provider", exact: true }),
  ).toHaveValue("OpenRouter");
  await p
    .getByRole("combobox", { name: "Provider", exact: true })
    .selectOption({ label: "OpenAI" });
  await p.goto(origin + "/#/budget");
  await p.getByRole("button", { name: "Add item", exact: true }).click();
  await p.locator('dialog input[name="title"]').fill("Stream Plus");
  await p.locator('dialog input[name="planned"]').fill("2500");
  await p.locator("dialog select[name=category]").selectOption("Subscriptions");
  await p.getByRole("button", { name: "Save plan" }).click();
  await expect(
    p.getByText("Stream Plus", { exact: false }).first(),
  ).toBeVisible({ timeout: 60000 });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(origin + "/#/overview");
  await expect(p.locator(".overview")).toBeVisible();
  await expect(p.locator(".overview .income")).toHaveCount(0);
  await expect(p.locator(".overview").getByText("Salary")).toHaveCount(0);
  await p.getByRole("button", { name: "Add expense", exact: true }).click();
  await p.getByLabel("Description (optional)").fill("Offline detail");
  await p.context().setOffline(true);
  await p.locator("input[name=cost]").fill("31");
  await p.getByRole("button", { name: "Queue expense" }).click();
  await expect(
    p.getByText("Saved on device · pending sync", { exact: true }),
  ).toBeVisible();
  expect(
    await p.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((r, j) => {
        const op = indexedDB.open("keyval-store");
        op.onsuccess = () => r(op.result);
        op.onerror = () => j(op.error);
      });
      const request = db.transaction("keyval").objectStore("keyval").getAll();
      return new Promise<boolean>((resolve) => {
        request.onsuccess = () =>
          resolve(
            request.result.some((v) => v?.id && v.encrypted?.data && !v.body),
          );
      });
    }),
  ).toBeTruthy();
  await p.context().setOffline(false);
  await expect
    .poll(
      async () =>
        (await state()).history.filter((e) => e.memo === "Offline detail")
          .length,
      { timeout: 60000 },
    )
    .toBe(1);
  console.log(
    "Worksheet, mobile privacy and offline posted description passed",
  );
} finally {
  await browser.close();
}
await write("logout");
expect((await client.get("/report/csv")).status()).toBe(401);
expect((await auth(password)).ok()).toBeTruthy();
expect(
  (
    await client.post("/receipt/process", {
      headers: { "Content-Type": "application/octet-stream" },
      data: Buffer.from("no image"),
    })
  ).ok(),
).toBeFalsy();
expect(
  (
    await client.post("/save", {
      data: { action: "invalid", memo: "x".repeat(70000) },
    })
  ).status(),
).toBe(413);
const failures = await Promise.all(
  Array.from({ length: 11 }, async (_, n) => {
    const failure = await client.post("/auth", {
      headers: { "X-Forwarded-For": "192.0.2." + (n + 1) },
      data: { password: "invalid" },
    });
    expect([401, 429]).toContain(failure.status());
    return failure.status();
  }),
);
expect(failures).toContain(429);
if (!process.env.FIN_RC_LAB_SETUP) {
  await verifyConnections(password);
  expect((await client.get("/report/csv")).status()).toBe(401);
}
await client.dispose();
