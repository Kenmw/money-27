import { chromium, expect, type APIRequestContext } from "@playwright/test";
import type { State } from "../apps/web/model.ts";

/** Exercise the real app and database, failing only the selected response. */
export async function verifyMobile(
  request: APIRequestContext,
  photo: Buffer,
  password: string,
) {
  const origin = process.env.ORIGIN!;
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 360, height: 740 },
      storageState: await request.storageState(),
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(9000);
    const state = async (): Promise<State> =>
      (await request.get(origin + "/api")).json();
    const visible = async (text: string) =>
      expect(
        p.getByText(text, { exact: true }).filter({ visible: true }).first(),
      ).toBeVisible();
    const click = (name: string) =>
      p.getByRole("button", { name, exact: true }).click();
    const issues: string[] = [];
    p.on("pageerror", (err) => issues.push(err.message));
    await p.goto(origin);
    await expect(p.getByRole("dialog", { name: "Add expense" })).toBeVisible();
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const assets = await p.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys())
            .filter((k) => k.startsWith("fin-shell-"))
            .map(async (k) =>
              (await (await caches.open(k)).keys()).map(
                (req) => new URL(req.url).pathname,
              ),
            ),
        )
      ).flat(),
    );
    expect(assets).toContain("/");
    expect(assets).toContain("/manifest.webmanifest");
    expect(
      assets.every(
        (path) =>
          path === "/" ||
          path.startsWith("/assets/") ||
          /^\/[a-z0-9-]+\.(webmanifest|svg|png|webp|woff2)$/.test(path),
      ),
    ).toBeTruthy();
    await click("Calculator");
    await p.locator("dialog input").fill("10 + 2.15");
    await click("Use total");
    await expect(p.locator("[name=cost]")).toHaveValue("12.15");
    await click("Note / split");
    await p.locator("input[name=memo]").fill("Receipt retry");
    await p.goBack();
    await expect(p.locator("[name=cost]")).toHaveValue("12.15");
    await click("Add receipt");
    await p.locator("input[name=photo]").setInputFiles({
      name: "note.png",
      mimeType: "image/png",
      buffer: photo,
    });
    await expect(p.locator("dialog img")).toBeVisible();
    await expect(
      p.getByRole("button", { name: "Process with AI" }),
    ).toHaveCount(0);
    await click("Attach without processing");
    let saves = 0,
      uploads = 0;
    await p.route("**/save", async (r) => {
      saves++;
      await r.continue();
    });
    await p.route("**/receipt/*", async (r) => {
      if (r.request().method() === "POST" && ++uploads === 1)
        await r.fulfill({ status: 503, body: "" });
      else await r.continue();
    });
    await click("Save expense");
    await visible("Expense posted · Photo pending");
    await p.getByRole("button", { name: /^Sync on this device/ }).click();
    await expect(
      p.getByRole("button", { name: /^Photo pending / }),
    ).toBeVisible();
    const initial = (await state()).history.filter(
      (e) => e.memo === "Receipt retry",
    );
    expect(initial).toHaveLength(1);
    expect(initial[0].photo).toBeFalsy();
    await click("Retry");
    await visible("Synchronized");
    expect(saves).toBe(1);
    expect(uploads).toBe(2);
    const posted = (await state()).history.filter(
      (e) => e.memo === "Receipt retry",
    );
    expect(posted).toHaveLength(1);
    expect(posted[0].photo).toBeTruthy();
    expect(
      await (await request.get(origin + "/receipt/" + posted[0].id)).body(),
    ).toEqual(photo);
    // The server commits a purchase but its response never reaches the phone.
    // Retry has to use the identical id, amount and body.
    await p.unroute("**/save");
    const attempts: string[] = [];
    await p.route("**/save", async (r) => {
      attempts.push(r.request().postData()!);
      if (attempts.length === 1) {
        await r.fetch();
        await r.abort("failed");
      } else await r.continue();
    });
    await click("Add expense");
    await p.locator("input[name=cost]").fill("7.23");
    await click("Save expense");
    await visible("Saved on device · pending sync");
    await click("Retry");
    await visible("Synchronized");
    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toBe(attempts[1]);
    expect(
      (await state()).history.filter(
        (e) => e.id === JSON.parse(attempts[0]).id,
      ),
    ).toHaveLength(1);
    await click("Installation help");
    await visible("Redmi 12C · Chrome");
    await visible("iPhone 13 · Safari");
    // Both offline startup and sync must also work after a fresh navigation.
    await p.goto(origin + "/#/overview");
    await visible("Monthly budget");
    await p.context().setOffline(true);
    await p.reload();
    await visible("Offline expense");
    await p.locator("[name=cost]").fill("1.26");
    await click("Queue expense");
    await visible("Saved on device · pending sync");
    await p.reload();
    await visible("Offline");
    await p.context().setOffline(false);
    await visible("Synchronized");
    await visible("No pending entries on this device.");
    expect(
      (await state()).history.filter(
        (e) => e.kind === "expense" && e.original === "1.26",
      ),
    ).toHaveLength(1);
    // A queued photo survives loss of the session. No upload happens until
    // the owner has signed in again.
    await p.unroute("**/save");
    await p.context().setOffline(true);
    await click("Add expense");
    await visible("Offline expense");
    await p.locator("[name=cost]").fill("2.18");
    await click("Add receipt");
    await p.locator("input[name=photo]").setInputFiles({
      name: "offline.png",
      mimeType: "image/png",
      buffer: photo,
    });
    await click("Attach without processing");
    await click("Queue expense");
    await visible("Saved on device · pending sync");
    await p.context().clearCookies();
    await p.context().setOffline(false);
    await visible("Welcome back");
    const findQueued = async () =>
      (await state()).history.filter(
        (e) => e.kind === "expense" && e.original === "2.18",
      );
    expect(await findQueued()).toHaveLength(0);
    await p.locator("[name=password]").fill(password);
    await click("Sign in");
    await visible("Synchronized");
    const attached = await findQueued();
    expect(attached).toHaveLength(1);
    expect(attached[0].photo).toBeTruthy();
    // Simulate browser storage exhaustion without filling the machine.
    await p.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (value, key) {
        if (typeof key === "string" && key.startsWith("fin:")) {
          IDBObjectStore.prototype.put = put;
          throw new DOMException("Storage full", "QuotaExceededError");
        }
        return put.call(this, value, key);
      };
    });
    await click("Add expense");
    await p.locator("[name=cost]").fill("3.45");
    await click("Save expense");
    await expect(p.getByText(/Could not save locally/)).toBeVisible();
    await expect(p.locator("[name=cost]")).toHaveValue("3.45");
    const findLocal = async () =>
      (await state()).history.filter(
        (e) => e.kind === "expense" && e.original === "3.45",
      );
    expect(await findLocal()).toHaveLength(0);
    await click("Save expense");
    await visible("Expense saved");
    expect(await findLocal()).toHaveLength(1);
    // A failed IndexedDB read right after a successful POST is an unknown
    // queue state. It must never produce a false "Synchronized" message.
    await p.context().setOffline(true);
    await click("Add expense");
    await visible("Offline expense");
    await p.locator("[name=cost]").fill("4.56");
    await click("Queue expense");
    await visible("Saved on device · pending sync");
    await p.route(
      "**/save",
      async (route) => {
        const response = await route.fetch();
        await p.evaluate(() => {
          const original = IDBObjectStore.prototype.getAll;
          IDBObjectStore.prototype.getAll = function () {
            IDBObjectStore.prototype.getAll = original;
            throw new DOMException("Read failed", "UnknownError");
          };
        });
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await p.context().setOffline(false);
    await visible("Check storage and Activity to confirm the sync.");
    await expect(p.getByText("Synchronized", { exact: true })).toHaveCount(0);
    expect(
      (await state()).history.filter((e) => e.original === "4.56"),
    ).toHaveLength(1);
    expect(issues).toEqual([]);
  } finally {
    await browser.close();
  }
}
