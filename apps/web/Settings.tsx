import { useState } from "react";
import type { Editor, State } from "./model.ts";
import type { Form } from "./Ledger.tsx";
import {
  Brand,
  Input,
  Amount,
  Link,
  Choice,
  SymbolIcon,
  Heading,
  CategoryIcon,
  Pair,
  go,
  Dialog,
  back,
} from "./ui.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { full } from "./finance.ts";
import { headers } from "./queue.ts";

export function AccountForm({ form }: { form: Form }) {
  return form(
    "account",
    <>
      <label>
        Account name
        <input name="name" required maxLength={60} placeholder="Wallet" />
      </label>
      <label>
        Type
        <select name="kind">
          {["Cash", "Bank", "Mobile money", "Savings"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <Amount name="opening" label="Opening balance · MWK" value="0" />
    </>,
    "Create account",
  );
}
export function Welcome({
  s,
  form,
  route,
}: {
  s: State;
  form: Form;
  route: string[];
}) {
  const owner = s.owner;
  return (
    <main className="access">
      <div className="intro">
        <Brand />
        <div>
          <h1>
            Make a plan.
            <br />
            Know what’s left.
          </h1>
          <p>Follow your budget from one payday to the next.</p>
        </div>
      </div>
      <section className="welcome">
        {!owner ? (
          <>
            <span className="eyebrow">Personal finance</span>
            <h1>{s.setup ? "Set up Fin" : "Welcome back"}</h1>
            <p className="muted">
              {s.setup
                ? "Storage and database ready. Create your private owner account."
                : "Sign in to review your budget or record a purchase."}
            </p>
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
                    name="password"
                    minLength={s.setup ? 15 : undefined}
                    maxLength={256}
                    required
                    placeholder={
                      s.setup ? "Use 15 or more characters" : undefined
                    }
                    autoComplete={s.setup ? "new-password" : "current-password"}
                  />
                </label>
              </>,
              s.setup ? "Create owner" : "Sign in",
            )}
            {!s.setup && <Link to="login/help">Forgot your password?</Link>}
            {route[0] === "login" && route[1] === "help" && (
              <Dialog title="Password help" close={() => back("login")}>
                <p className="explanation">
                  Fin has one owner. Ask the server administrator to run the
                  private password recovery procedure in the installation guide.
                  A reset ends every session. Keep this device’s storage intact,
                  then sign in again to send pending purchases.
                </p>
              </Dialog>
            )}
          </>
        ) : (
          <>
            <span className="eyebrow">Setup · {owner.step + 1} of 4</span>
            <h1>
              {
                [
                  "Local settings",
                  "Review categories",
                  "Your cash accounts",
                  "Plan for FY " + s.year,
                ][owner.step]
              }
            </h1>
            {owner.step === 0 && (
              <>
                <Pair name="Currency" value="Malawian kwacha · MWK" />
                <Pair name="Time zone" value="Africa/Blantyre" />
                <Pair name="Financial month" value="25th to 24th" />
              </>
            )}
            {owner.step === 1 && (
              <>
                <p>
                  Start with these categories. Rename, archive or add more in
                  Settings.
                </p>
                <div className="category-chips">
                  {s.rows.map((r) => (
                    <span key={r.id}>
                      <CategoryIcon name={r.name} />
                      {r.label}
                    </span>
                  ))}
                </div>
              </>
            )}
            {owner.step === 2 && (
              <>
                {s.accounts.map((a) => (
                  <Pair key={a.id} name={a.name} value={full(a.balance)} />
                ))}
                <AccountForm form={form} />
              </>
            )}
            {owner.step < 3 &&
              (owner.step !== 2 || s.accounts.length > 0) &&
              form(
                "next",
                <input type="hidden" name="step" value={owner.step} />,
                "Continue",
              )}
            {owner.step === 3 &&
              (owner.annual === null
                ? form(
                    "plan",
                    <>
                      <p>
                        Your annual target covers the financial year from 25
                        December. Set category limits after setup.
                      </p>
                      <Amount
                        name="annual"
                        label="Annual spending target · MWK"
                      />
                    </>,
                    "Save annual plan",
                  )
                : form(
                    "finish",
                    <>
                      <p>
                        Choose optional setup reminders. You can start entering
                        purchases without these services.
                      </p>
                      {["AI", "Email", "Backups"].map((x) => (
                        <label key={x} className="tick">
                          <input type="checkbox" name={x} />
                          {x}
                        </label>
                      ))}
                    </>,
                    "Open dashboard",
                  ))}
            {form("logout", null, "Sign out")}
          </>
        )}
      </section>
    </main>
  );
}
function Categories({ s, form }: { s: State; form: Form }) {
  const [id, pick] = useState(s.rows[0]?.id);
  const selected = s.rows.find((r) => r.id === id);
  return (
    <>
      <Heading title="Expense categories" />
      <p className="explanation">
        Archived categories remain available in history. Set fixed bills in
        Budget.
      </p>
      <details open>
        <summary>New category</summary>
        {form(
          "category",
          <>
            <Input name="name" label="Category name" />
            <label>
              Parent
              <select name="parent">
                <option value="">Top level</option>
                {s.rows
                  .filter((r) => !r.parent && !r.archived)
                  .map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.label}
                    </option>
                  ))}
              </select>
            </label>
          </>,
          "Add category",
        )}
      </details>
      <details open>
        <summary>Edit category</summary>
        {selected &&
          form(
            "editCategory",
            <>
              <label>
                Category
                <select
                  name="category"
                  value={selected.name}
                  onChange={(e) =>
                    pick(s.rows.find((r) => r.name === e.target.value)!.id)
                  }
                >
                  {s.rows.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.label}
                      {r.archived ? " (archived)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div className="fields" key={selected.id}>
                <Input
                  name="label"
                  label="Display name"
                  value={selected.label}
                />
                <Input
                  type="number"
                  name="position"
                  label="Display order"
                  value={String(selected.position)}
                />
                <label className="tick">
                  <input
                    type="checkbox"
                    name="archived"
                    defaultChecked={selected.archived}
                  />
                  Archive
                </label>
              </div>
            </>,
            "Update category",
          )}
      </details>
    </>
  );
}
export function Settings({
  s,
  route,
  form,
  notify,
  mode,
  change,
  mask,
  refresh,
}: Editor & {
  mode: string;
  change: (choice: string) => void;
  mask: () => void;
  refresh: () => Promise<void>;
}) {
  const page = route[1] || "general";
  const sections: [string, string, IconName][] = [
    ["general", "Preferences", "Settings"],
    ["categories", "Expense categories", "Tag"],
    ["security", "Security and privacy", "ShieldCheck"],
    ["ai", "AI provider", "ScanText"],
    ["storage", "Storage and recovery", "Wallet"],
    ["alerts", "Notifications", "Info"],
  ];
  const time = (v: string) =>
    v
      ? new Date(v).toLocaleString("en-GB", { timeZone: "Africa/Blantyre" })
      : "Pending";
  return (
    <div
      className={"grid settings-pages" + (route[1] ? " viewing-setting" : "")}
    >
      <section className="card">
        {sections.map(([key, label, icon]) => (
          <Choice
            key={key}
            name={label}
            current={key === page}
            onClick={() => go("settings/" + key)}
          >
            <SymbolIcon name={icon} />
          </Choice>
        ))}
        <Link to="sync/install">Install on a phone</Link>
        {form("logout", null, "Sign out")}
      </section>
      <section className="card selected-settings">
        <button
          className="text-link settings-back"
          onClick={() => go("settings", true)}
        >
          <Icon name="ArrowLeft" size={17} />
          All settings
        </button>
        {page === "categories" ? (
          <Categories s={s} form={form} />
        ) : page === "security" ? (
          <>
            <Heading title="Security and privacy" />
            <p className="explanation">
              Hide figures before sharing your screen. Lock your device when you
              step away. Sessions expire after 12 hours. Password recovery is
              handled by the server administrator.
            </p>
            <button className="button" onClick={mask}>
              <Icon name="EyeOff" />
              Hide figures
            </button>
            <p className="explanation">
              Signing out clears saved choices. Queued entries and photos remain
              in this browser until sent or discarded.
            </p>
            <Link to="sync">Check pending work</Link>
          </>
        ) : page === "ai" ? (
          <>
            <Heading title="AI provider" />
            <p className="explanation">
              Processing is optional. Only an explicit request sends a document
              copy. Check all suggestions before posting.
            </p>
            {s.provider && (
              <>
                <Pair name="Provider" value={s.provider.name} />
                <Pair name="Model" value={s.provider.model} />
                <Pair name="Requests" value={s.provider.requests} />
              </>
            )}
            {!s.allowedHost ? (
              <p>
                Ask the administrator to set VISION_HOST to an approved HTTPS
                host.
              </p>
            ) : (
              <>
                <Pair name="Approved host" value={s.allowedHost} />
                {form(
                  "provider",
                  <>
                    <Input name="name" label="Provider" />
                    <Input name="url" label="Chat completions URL" type="url" />
                    <Input name="model" label="Vision model" />
                    <label>
                      API key
                      <input
                        type="password"
                        name="key"
                        autoComplete="off"
                        required
                      />
                    </label>
                  </>,
                  "Save encrypted configuration",
                )}
                <button
                  className="button"
                  onClick={async () => {
                    if (
                      !confirm(
                        "Send a short test prompt? Provider fees may apply.",
                      )
                    )
                      return;
                    try {
                      const r = await fetch("/test-provider", {
                        method: "POST",
                        headers,
                        body: "{}",
                      });
                      notify(r.ok ? "Provider connected" : "Connection failed");
                      await refresh();
                    } catch {
                      notify("Connection failed");
                    }
                  }}
                >
                  Test connection
                </button>
                {s.provider &&
                  form("clearProvider", null, "Remove saved provider")}
              </>
            )}
          </>
        ) : page === "storage" ? (
          <>
            <Heading title="Storage and recovery" />
            <p className="explanation">
              {s.health.warning || "No current warnings"}
            </p>
            <Pair name="Disk use" value={s.health.usage + "%"} />
            <Pair name="Last backup" value={time(s.health.success)} />
            <Pair name="Restore verified" value={time(s.health.verified)} />
            <Pair
              name="Last failure"
              value={s.health.failed ? time(s.health.failed) : "None recorded"}
            />
            <p className="explanation">
              The optional host schedule runs Mondays at 03:00 Blantyre time.
              The first day of each month is reserved for a separate restore
              drill at 05:00. Check timer status on the server. Unsent entries
              stay on the device.
            </p>
            <Link to="sync">Check this device</Link>
          </>
        ) : page === "alerts" ? (
          <>
            <Heading title="Notifications" />
            <p className="explanation">
              Fin records category alerts as you reach 75%, 90% and 100% of a
              limit. Unbudgeted expenses are flagged separately.
            </p>
            <Link to="overview/alerts">Budget alerts</Link>
            <p className="explanation">
              Backup failure email is optional and configured on the server.
              Check delivery with your administrator.
            </p>
            <Link to="settings/storage">Recovery status</Link>
          </>
        ) : (
          <>
            <Heading title="Preferences" />
            <Pair name="Currency" value="MWK" />
            <Pair name="Time zone" value="Africa/Blantyre" />
            <Pair name="Financial month" value="25th to 24th" />
            <label className="fields">
              Appearance
              <select value={mode} onChange={(e) => change(e.target.value)}>
                <option value="system">Follow device</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            {s.owner?.preferences?.length ? (
              <p className="explanation">
                Setup reminders · {s.owner.preferences.join(", ")}
              </p>
            ) : null}
            <Link to="budget/year">Annual spending target</Link>
          </>
        )}
      </section>
    </div>
  );
}
