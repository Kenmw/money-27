import { Quick } from "./Quick.tsx";
import { Budget } from "./Budget.tsx";
import { money, type State } from "./model.ts";
import type { Item } from "../../packages/domain/items.ts";
import { Offline, type Options } from "./Offline.tsx";
import { get, set as store, del } from "idb-keyval";
if ("serviceWorker" in navigator)
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
import { Debt } from "./Debt.tsx";
import {
  sync,
  pending,
  queue,
  deliver,
  resolve,
  type Pending,
} from "./queue.ts";
import { Ledger } from "./Ledger.tsx";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
function App() {
  const [waiting, list] = useState<Pending[]>([]);
  const [items, updateItems] = useState<Item[]>([]);
  const [hidden, mask] = useState(false);
  const [offline, options] = useState<Options>();
  const [s, set] = useState<State>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [panel, show] = useState("");
  const ids = useRef(new Map<string, string>());
  async function refresh() {
    const r = await fetch("/api");
    if (!r.ok) throw Error();
    const data: State = await r.json();
    set(data);
    if (data.owner) list((await pending().catch(() => [])).map(([, v]) => v));
    else list([]);
    if (data.owner?.step === 4)
      await store("choices", {
        accounts: data.accounts.map(({ name, id }) => ({ name, id })),
        categories: data.rows
          .filter((r) => !r.archived)
          .map(({ name, label }) => ({ name, label })),
      }).catch(() => {});
    else await del("choices").catch(() => {});
  }
  useEffect(() => {
    refresh().catch(async () => {
      say("Unable to connect. Reload to retry.");
      options(await get("choices"));
    });
  }, []);
  useEffect(() => {
    if (!s?.owner) return;
    async function retry() {
      try {
        if (!(await pending()).length) return;
        const count = await sync();
        say(
          count
            ? count + " pending or failed. Sign in and check connectivity."
            : "Synchronized",
        );
        await refresh();
      } catch {
        say("Offline · sync pending");
      }
    }
    void retry();
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
    };
  }, [!!s?.owner]);
  function form(action: string, children: ReactNode, label: string) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = e.currentTarget;
          const data = Object.fromEntries(new FormData(f));
          const photo = data.photo as File | undefined;
          delete data.photo;
          if (
            action === "logout" &&
            (await pending()).length &&
            !confirm("Unsynced entries remain on this device. Sign out?")
          )
            return;
          const k = JSON.stringify([action, data, photo?.name]);
          const id = ids.current.get(k) ?? crypto.randomUUID();
          wait(true);
          say("");
          try {
            if (action === "expense") {
              const item: Pending = {
                id,
                body: JSON.stringify({ ...data, action, id }),
                photo,
              };
              let response;
              try {
                response = await deliver(item);
              } catch {
                await queue(item);
                say("Saved on device · pending sync");
                updateItems([]);
                f.reset();
                return;
              }
              if (item.photoFailed) {
                updateItems([]);
                f.reset();
                say(
                  "Expense posted. Photo upload failed. Review pending uploads.",
                );
                await refresh();
                return;
              }
              if (!response.ok) {
                ids.current.set(k, id);
                say(
                  response.status === 401
                    ? "Sign in again"
                    : "Check expense or photo. Verify activity before retrying.",
                );
                await refresh();
                return;
              }
            } else {
              const r = await fetch(action === "auth" ? "/auth" : "/save", {
                method: "POST",
                headers: { "Content-Type": "application/json", "X-Fin": "1" },
                body: JSON.stringify({ ...data, action, id }),
              });
              if (!r.ok) {
                say(
                  r.status === 429
                    ? "Too many attempts. Try again in one minute."
                    : action === "auth"
                      ? "Check your password or setup code."
                      : "Check your entries and try again.",
                );
                if (r.status === 401) await refresh();
                return;
              }
            }
            await refresh();
            ids.current.delete(k);
            updateItems([]);
            f.reset();
            show("");
            say(
              (
                {
                  expense: "Expense saved",
                  budget: "Budget updated",
                  account: "Account created",
                  plan: "Annual plan saved",
                } as Record<string, string>
              )[action] ?? "",
            );
          } catch {
            if (action !== "auth" && action !== "provider")
              ids.current.set(k, id);
            say("Connection lost. Retry the same entry to confirm.");
          } finally {
            wait(false);
          }
        }}
      >
        {children}
        <button disabled={busy}>{label}</button>
      </form>
    );
  }
  const field = (name: string, label: string, value = "") => (
    <label>
      {label}
      <input
        required
        name={name}
        inputMode="decimal"
        defaultValue={value}
        placeholder="0.00"
      />
    </label>
  );
  const category = (
    <label>
      Category
      <select name="category" defaultValue="Groceries">
        {s?.rows
          ?.filter((r) => !r.archived)
          .map((r) => (
            <option value={r.name} key={r.name}>
              {r.parent ? r.parent + " / " : ""}
              {r.label}
            </option>
          ))}
      </select>
    </label>
  );
  const account = form(
    "account",
    <>
      <label>
        Account name
        <input required name="name" maxLength={60} placeholder="Wallet" />
      </label>
      <label>
        Type
        <select name="kind">
          {["Cash", "Bank", "Mobile money", "Savings"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {field("opening", "Opening balance · MWK", "0")}
    </>,
    "Create account",
  );
  const o = s?.owner;
  const plan = form(
    "plan",
    field("annual", "Annual spending target · MWK", o?.annual ?? ""),
    "Save annual plan",
  );
  function content() {
    if (!s && offline) return <Offline choices={offline} />;
    if (!s) return <p>{msg ? "Offline" : "Loading Fin…"}</p>;
    if (!o)
      return (
        <section className="wizard">
          <small>PERSONAL FINANCE</small>
          <h1>{s.setup ? "Set up Fin" : "Welcome back"}</h1>
          {s.setup && <p>✓ Storage and PostgreSQL ready</p>}
          {form(
            "auth",
            <>
              {s.setup && (
                <label>
                  One-time setup code
                  <input name="code" required autoComplete="off" />
                </label>
              )}
              <label>
                Password
                <input
                  type="password"
                  minLength={12}
                  maxLength={256}
                  name="password"
                  required
                  placeholder="At least 12 characters"
                  autoComplete={s.setup ? "new-password" : "current-password"}
                />
              </label>
            </>,
            s.setup ? "Create owner" : "Sign in",
          )}
        </section>
      );
    const balances = s.accounts.map((a) => (
      <p className="line" key={a.id}>
        {a.name}
        <strong>MWK {money(a.balance)}</strong>
      </p>
    ));
    if (o.step < 4)
      return (
        <section className="wizard">
          <small>SETUP · {o.step + 1} OF 4</small>
          <h1>
            {
              [
                "Local settings",
                "Review categories",
                "Your cash accounts",
                "Plan for FY " + s.year,
              ][o.step]
            }
          </h1>
          {
            [
              <p>
                Malawian kwacha (MWK) · Africa/Blantyre
                <br />
                Your month starts on the 25th.
              </p>,
              <p>{s.rows.map((r) => r.name).join(" · ")}</p>,
              <>
                {balances}
                {account}
              </>,
              o.annual === null ? plan : null,
            ][o.step]
          }
          {o.step < 3 &&
            (o.step !== 2 || balances.length > 0) &&
            form(
              "next",
              <input type="hidden" name="step" value={o.step} />,
              "Continue",
            )}
          {o.step === 3 &&
            o.annual !== null &&
            form(
              "finish",
              <>
                <p>
                  Optional services are pending. Select reminders for later
                  setup.
                </p>
                {["AI", "Email", "Backups"].map((x) => (
                  <label key={x}>
                    <input type="checkbox" name={x} />
                    {x}
                  </label>
                ))}
              </>,
              "Open dashboard",
            )}
        </section>
      );
    return (
      <>
        {waiting.map((item) => (
          <section key={item.id}>
            <h2>
              {item.photoFailed
                ? "Photo upload failed"
                : item.previous
                  ? "Conflicting entry"
                  : "Pending expense"}
            </h2>
            {item.previous != null && (
              <p>Server · {JSON.stringify(item.previous)}</p>
            )}
            <p>Device · {item.body}</p>
            <button
              onClick={async () => {
                await sync();
                await refresh();
              }}
            >
              Retry
            </button>
            {item.previous != null && (
              <button
                onClick={async () => {
                  await resolve(item, true);
                  await sync();
                  await refresh();
                }}
              >
                Post device copy separately
              </button>
            )}
            <button
              onClick={async () => {
                if (
                  confirm(
                    "Remove this local pending copy and any queued photo?",
                  )
                ) {
                  await resolve(item, false);
                  await refresh();
                }
              }}
            >
              Discard local copy
            </button>
          </section>
        ))}
        <small>OVERVIEW · MWK</small>
        <h1>
          {new Date(s.end).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </h1>
        <div className="grid">
          <Quick
            {...{ s, form, category, field, items, updateItems, wait, say }}
          />{" "}
          <div>
            <section className="dark">
              <h2>Cash balances</h2>
              {balances}
              <button
                onClick={() => show(panel === "account" ? "" : "account")}
              >
                + Add account
              </button>
              {panel === "account" && account}
            </section>
            <Budget {...{ s, form, category, field, panel, show }} />{" "}
            <Debt
              accounts={s.accounts}
              loans={s.loans}
              worth={s.worth}
              form={form}
            />
            <Ledger s={s} form={form} category={category} />
            <section>
              <h2>
                FY {o.fy} target · MWK {money(o.annual)}
              </h2>
              <button onClick={() => show(panel === "plan" ? "" : "plan")}>
                Edit FY {s.year}
              </button>
              {panel === "plan" && plan}
              <h2>Recovery</h2>
              <p className="red">{s.health.warning}</p>
              <p>
                Disk {s.health.usage}% used · Last backup{" "}
                {s.health.success || "pending"} · Restore verified{" "}
                {s.health.verified || "pending"}
              </p>
              <p>
                Last failure {s.health.failed || "none recorded"} · Weekly
                schedule when enabled · Monday 03:00
              </p>
              <p>
                AI {s.provider || s.vision ? "configured" : "pending"} · Email
                pending
              </p>
              <details>
                <summary>AI provider</summary>
                {!s.allowedHost ? (
                  <p>
                    Set VISION_HOST on the server to enable an approved HTTPS
                    destination.
                  </p>
                ) : (
                  <>
                    <p>Approved host · {s.allowedHost}</p>
                    {s.provider && (
                      <p>
                        {s.provider.name} · {s.provider.model} ·{" "}
                        {s.provider.requests} requests
                      </p>
                    )}
                    {form(
                      "provider",
                      <>
                        {Object.entries({
                          name: "Provider",
                          url: "Chat completions URL",
                          model: "Vision model",
                          key: "API key",
                        }).map(([name, label]) => (
                          <label key={name}>
                            {label}
                            <input
                              required
                              type={name === "key" ? "password" : "text"}
                              name={name}
                              autoComplete="off"
                            />
                          </label>
                        ))}
                      </>,
                      "Save encrypted configuration",
                    )}
                    <button
                      onClick={async () => {
                        try {
                          const r = await fetch("/test-provider", {
                            method: "POST",
                            headers: {
                              "X-Fin": "1",
                              "Content-Type": "application/json",
                            },
                            body: "{}",
                          });
                          say(
                            r.ok ? "Provider connected" : "Connection failed",
                          );
                          await refresh();
                        } catch {
                          say("Connection failed");
                        }
                      }}
                    >
                      Test with a short prompt
                    </button>
                    {s.provider &&
                      form("clearProvider", null, "Remove saved provider")}
                  </>
                )}
              </details>
              {o.preferences.length > 0 && (
                <p>Reminders · {o.preferences.join(", ")}</p>
              )}
            </section>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <header>
        <b>◩ Fin</b>
        {o && (
          <button onClick={() => mask(!hidden)}>
            {hidden ? "Show" : "Hide"} figures
          </button>
        )}
        {o && form("logout", null, "Sign out")}
      </header>
      <main>
        <output role="status">{busy ? "Saving…" : msg}</output>
        {hidden && o ? (
          <section>Financial information hidden</section>
        ) : (
          content()
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
