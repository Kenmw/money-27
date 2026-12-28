import { test, expect, chromium, webkit, type Page } from "@playwright/test";
import { clock, seedBudget, withPhoneServer } from "./phone-fixture.ts";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function signIn(
  p: Page,
  origin: string,
  password: string,
  mobile: boolean,
) {
  await p.clock.setFixedTime(clock);
  await p.goto(origin);
  await p.locator('input[name="password"]').fill(password);
  await button(p, "Sign in").click();
  if (mobile)
    await expect(p.getByRole("dialog", { name: "Add expense" })).toBeVisible();
  else await expect(p.locator(".hero")).toContainText("32,450");
  const session = (await p.context().cookies()).find((c) => c.name === "fin");
  expect(session).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
  });
  await expect
    .poll(
      () => p.evaluate(() => Boolean(navigator.serviceWorker?.controller)),
      { timeout: 12000 },
    )
    .toBe(true);
}

for (const sender of ["iPhone", "Redmi"]) {
  test(
    "one offline grocery purchase from " +
      sender +
      " across both phones and desktop",
    async ({ playwright }, testInfo) => {
      test.setTimeout(180000);
      await withPhoneServer(
        async ({ origin, code, certificatePin, restart, loseNextReplies }) => {
          // Chromium checks the worker certificate separately from the page.
          // Pin only the ephemeral test certificate to this browser process.
          const chrome = await chromium.launch({
            args: ["--ignore-certificate-errors-spki-list=" + certificatePin],
          });
          const safari = await webkit.launch();
          // Only the local test API and WebKit context use a self-signed certificate.
          const local = { ignoreHTTPSErrors: true };
          const api = await playwright.request.newContext(local);
          try {
            const { password, state } = await seedBudget(api, origin, code);
            const mobile = { isMobile: true, hasTouch: true };
            const iphone = await safari.newPage({
              ...local,
              ...mobile,
              viewport: { width: 390, height: 844 },
            });
            const redmi = await chrome.newPage({
              ...mobile,
              viewport: { width: 360, height: 740 },
            });
            const desktop = await chrome.newPage({
              viewport: { width: 1440, height: 900 },
            });
            const [writer, reader] =
              sender === "iPhone" ? [iphone, redmi] : [redmi, iphone];
            const clients = [writer, reader, desktop];
            const errors: string[] = [];
            for (const p of clients) {
              p.setDefaultTimeout(9000);
              p.on("pageerror", (err) => errors.push(err.message));
            }
            await Promise.all(
              clients.map((p) => signIn(p, origin, password, p !== desktop)),
            );
            await button(reader, "Close").click();
            await expect(reader.locator(".hero")).toContainText("32,450");
            const ids: string[] = [];
            writer.on("request", (r) => {
              if (r.url() === origin + "/save" && r.method() === "POST")
                ids.push(r.postDataJSON().id);
            });
            for (const digit of "12500") await button(writer, digit).click();
            await expect(writer.locator("#after")).toContainText(
              "3,700 left in Groceries",
            );
            await writer.screenshot({
              path: testInfo.outputPath("phone-entry.png"),
            });
            await writer.context().setOffline(true);
            await button(writer, "Queue expense").click();
            await expect(
              writer.getByText("Saved on device · pending sync", {
                exact: true,
              }),
            ).toBeVisible();
            expect((await state()).stats.left).toBe("449400.00");
            await writer.reload();
            await expect(writer.locator("#after")).toContainText("1 pending");
            // The API commits the entry but two successful replies are lost.
            // Retrying from Sync must preserve the original ID across all attempts.
            // Pause the automatic refresh after the failed reply. A user must
            // never be offered a Retry button whose click would be ignored.
            let release!: () => void;
            const held = new Promise<void>((resolve) => {
              release = resolve;
            });
            loseNextReplies(held);
            await writer.context().setOffline(false);
            await writer
              .getByRole("button", { name: /^Sync on this device · 1 pending/ })
              .click();
            await expect(
              writer.getByRole("button", { name: /^Needs attention/ }),
            ).toBeVisible();
            const retry = button(writer, "Retry");
            try {
              await expect(retry).toBeDisabled();
            } finally {
              release();
            }
            await expect(retry).toBeEnabled();
            await retry.click();
            await expect.poll(() => ids.length).toBe(2);
            await expect(retry).toBeEnabled();
            await retry.click();
            await expect(
              writer.getByText("No pending entries on this device."),
            ).toBeVisible();
            expect(ids).toHaveLength(3);
            expect(new Set(ids).size).toBe(1);
            const verify = async () => {
              const s = await state();
              expect(s.stats).toMatchObject({
                daily: "31408.33",
                left: "436900.00",
                spent: "793100.00",
              });
              expect(
                s.rows.find((r) => r.name === "Groceries")?.remaining,
              ).toBe("3700.00");
              expect(s.accounts.find((a) => a.kind === "Cash")?.balance).toBe(
                "61500.00",
              );
              expect(
                s.history
                  .filter(
                    (h) => h.kind === "expense" && h.original === "12500.00",
                  )
                  .map((h) => h.id),
              ).toEqual([ids[0]]);
            };
            await verify();
            for (const p of [reader, desktop]) {
              await p.evaluate(() => window.dispatchEvent(new Event("focus")));
              await expect(p.locator(".hero")).toContainText("31,408.33");
              await expect(p.locator(".watch")).toContainText("3,700 left");
              await expect(p.locator(".summary")).toContainText("436,900");
              await p.screenshot({
                path: testInfo.outputPath(
                  p === desktop ? "desktop.png" : "other-phone.png",
                ),
              });
              await button(p, "Activity").click();
              await expect(
                p.locator(".transaction").filter({ hasText: "12,500" }),
              ).toHaveCount(1);
            }
            await restart();
            await verify();
            for (const p of clients) {
              await p.goto(origin + "/#/overview");
              await p.reload();
              await expect(p.locator(".hero")).toContainText("31,408.33");
            }
            // A controlling worker by itself cannot prove offline readiness.
            await reader.goto(origin + "/#/sync/install");
            const ready = reader.getByText("Ready on this device", {
              exact: true,
            });
            await expect(ready).toBeVisible();
            expect(
              await reader.evaluate(async () => {
                const name = (await caches.keys()).find((k) =>
                  k.startsWith("fin-shell-"),
                )!;
                return (await caches.open(name)).delete("/lake.webp");
              }),
            ).toBe(true);
            await button(reader, "Check again").click();
            await expect(
              reader.getByText("Not ready", { exact: true }),
            ).toBeVisible();
            await button(reader, "Repair offline files").click();
            await expect(ready).toBeVisible();
            expect(
              await reader.evaluate(async () =>
                Boolean(await caches.match("/lake.webp")),
              ),
            ).toBe(true);
            expect(
              await reader.evaluate(async () =>
                Boolean(await caches.match("/api")),
              ),
            ).toBe(false);
            await reader.screenshot({
              path: testInfo.outputPath("phone-install.png"),
            });
            await button(desktop, "Hide figures").click();
            await expect(desktop.locator("body")).not.toContainText(
              "31,408.33",
            );
            await expect(
              desktop.locator(".plot, .side-account, .transaction"),
            ).toHaveCount(0);
            await button(desktop, "Show figures").click();
            await expect(desktop.locator(".hero")).toContainText("31,408.33");
            expect(errors).toEqual([]);
          } finally {
            await Promise.all([api.dispose(), chrome.close(), safari.close()]);
          }
        },
      );
    },
  );
}
