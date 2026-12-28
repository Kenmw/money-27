import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { del } from "idb-keyval";
import { saveChoices, readChoices } from "./privateStore.ts";
import { type State, type Save } from "./model.ts";
import {
  go,
  leaveExpense,
  pages,
  Feedback,
  useRoute,
  isPhone,
  Brand,
  Blank,
} from "./ui.tsx";
import { type Pending, headers, queue, pending, sync } from "./queue.ts";
import { periodView, monthName } from "./finance.ts";
import { Ledger, Accounts, type Form } from "./Ledger.tsx";
import {
  Quick,
  choices,
  newDraft,
  dirty,
  type Options,
  type Draft,
} from "./Quick.tsx";
import { Offline } from "./Offline.tsx";
import { Welcome, AccountForm, Settings } from "./Settings.tsx";
import { Shell } from "./Shell.tsx";
import { Overview, Allowance, PeriodPicker, Alerts } from "./Overview.tsx";
import { IncomeCard } from "./IncomeCard.tsx";
import { Debt } from "./Debt.tsx";
import { Budget } from "./Budget.tsx";
import { Goals, Income } from "./Goals.tsx";
import { Reports } from "./Analysis.tsx";

async function installShell() {
  try {
    await navigator.serviceWorker?.register("/sw.js");
  } catch {
    // Continue online if storage or worker permissions are unavailable.
    // Sync shows the result of the device's offline readiness check.
  }
}
void installShell();
function themePreference() {
  try {
    return localStorage.getItem("fin-theme") || "system";
  } catch {
    return "system";
  }
}

import { useMobileHome } from "./Overview.tsx";
function App() {
  const phone = useMobileHome();
  const [live, update] = useState<State>();
  const [cache, keep] = useState<Options>();
  const [draft, edit] = useState<Draft>();
  const [offline, setOffline] = useState(!navigator.onLine);
  const [waiting, list] = useState<Pending[]>([]),
    [storage, healthy] = useState(true);
  const [last, stamp] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [result, outcome] = useState<{ id: string; pending: boolean }>();
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  const [hidden, mask] = useState(false);
  const [mode, change] = useState(themePreference);
  const [systemDark, setDark] = useState(
    () => matchMedia("(prefers-color-scheme:dark)").matches,
  );
  const [selected, select] = useState(""),
    [picker, pick] = useState(false);
  const ids = useRef(new Map<string, string>());
  const sequence = useRef(0),
    working = useRef(false),
    syncing = useRef(false);
  const address = useRoute(),
    key = address[0] || "start";
  const isEntry = key === "expense";
  const route: string[] = isEntry
    ? (history.state?.from ?? "#/overview").slice(2).split("/")
    : address;
  const dark = mode === "system" ? systemDark : mode === "dark";
  const ready = live?.owner?.step === 4;
  const old =
    live?.owner &&
    selected &&
    selected !== live.start &&
    live.trends.some((t) => t.start === selected);
  const active = Object.hasOwn(pages, route[0]) ? route[0] : "overview";
  const onlyOffline = !live && offline && !!cache;
  useEffect(() => {
    if (onlyOffline && dirty(draft) && !isEntry) go("expense", true);
  }, [onlyOffline, draft, isEntry]);
  const past =
    !!old &&
    [
      "overview",
      "budget",
      "reports",
      "accounts",
      "activity",
      "income",
      "goals",
    ].includes(active) &&
    !["year", "quarter", "history"].includes(route[1]);
  const show = live && ready && past ? periodView(live, selected) : live;

  useEffect(() => {
    const p = matchMedia("(prefers-color-scheme:dark)");
    const watch = () => setDark(p.matches);
    p.addEventListener("change", watch);
    return () => p.removeEventListener("change", watch);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("fin-theme", mode);
    } catch {
      /* Private browsing can disable preferences. */
    }
  }, [mode, dark]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => {
      say("");
      outcome(undefined);
    }, 6500);
    return () => clearTimeout(id);
  }, [msg]);
  useEffect(() => {
    const reset = () => {
      pick(false);
      requestAnimationFrame(() =>
        window.scrollTo(0, history.state?.scroll || 0),
      );
    };
    window.addEventListener("hashchange", reset);
    return () => window.removeEventListener("hashchange", reset);
  }, []);
  useEffect(() => {
    if (!dirty(draft)) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [draft]);
  const readQueue = useCallback(async () => {
    try {
      const a = await pending();
      list(a);
      healthy(true);
      return a;
    } catch {
      healthy(false);
      return undefined;
    }
  }, []);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const res = await fetch("/api", { cache: "no-store" });
      if (!res.ok) throw Error();
      const data: State = await res.json();
      if (sequence.current !== request) return;
      update(data);
      setOffline(false);
      stamp(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Africa/Blantyre",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      if (data.owner?.step === 4) {
        const options = choices(data);
        keep(options);
        await readQueue();
        await saveChoices(options).catch(() => healthy(false));
      } else {
        list([]);
        keep(undefined);
        await del("choices").catch(() => {});
      }
    } catch {
      if (sequence.current !== request) return;
      setOffline(true);
      const options = await readChoices<Options>().catch(() => undefined);
      if (options && sequence.current === request) {
        keep(options);
        await readQueue();
      }
    }
  }, [readQueue]);
  const retry = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    setSyncBusy(true);
    try {
      const before = await readQueue();
      if (!before) say("Cannot read local entries. Check browser storage.");
      else if (before.length) {
        const code = await sync();
        if (code === 401) say("Sign in again to send pending purchases.");
        else {
          const after = await readQueue();
          if (!after) say("Check storage and Activity to confirm the sync.");
          else if (!after.length) say("Synchronized");
        }
      }
    } catch {
      setOffline(true);
      say("Offline · sync pending");
    } finally {
      // Even a device with an empty queue needs changes from the other phone.
      try {
        await refresh();
      } finally {
        syncing.current = false;
        setSyncBusy(false);
      }
    }
  }, [refresh, readQueue]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const resume = () => {
      if (!working.current && !document.hidden)
        void (ready ? retry() : refresh());
    };
    const lost = () => setOffline(true);
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("offline", lost);
    document.addEventListener("visibilitychange", resume);
    if (ready) void retry();
    return () => {
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("offline", lost);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [ready, refresh, retry]);
  useEffect(() => {
    if (!ready) return;
    if (
      ["start", "setup", "login"].includes(key) ||
      (!Object.hasOwn(pages, key) && key !== "expense")
    )
      go(isPhone() ? "expense" : "overview", true);
  }, [ready, key]);
  function submitLock(value: boolean) {
    wait(value);
    working.current = value;
  }
  const save: Save = async (data, label) => {
    if (working.current) return false;
    outcome(undefined);
    if (data.action === "logout") {
      const unresolved = await readQueue();
      if (
        (!unresolved || unresolved.length || dirty(draft)) &&
        !confirm(
          "Unsent entries and photos stay on this device. Signing out discards any unfinished form. Continue?",
        )
      )
        return false;
    }
    if (
      data.action === "reverse" &&
      !confirm("Reverse every movement in this transaction?")
    )
      return false;
    if (data.action === "loan") {
      const terms = Object.keys(data)
        .filter((k) => k.startsWith("term-") && data[k])
        .map((k) => k.slice(5) + " · " + data[k]);
      data.terms = [...terms, data.terms].filter(Boolean).join("\n");
    }
    const auth = data.action === "auth";
    const k = auth || data.action === "provider" ? "" : JSON.stringify(data);
    const id = (k && ids.current.get(k)) || crypto.randomUUID();
    submitLock(true);
    say("");
    try {
      const r = await fetch(auth ? "/auth" : "/save", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...data, id }),
      });
      if (!r.ok) {
        if (r.status === 401 && !auth) await refresh();
        if (r.status === 409) await refresh();
        say(
          r.status === 429
            ? "Too many attempts. Try again in one minute."
            : auth
              ? "Check the password or setup code."
              : r.status === 401
                ? "Session expired. Sign in again."
                : r.status === 409
                  ? "Data has changed. Close and reopen the form to see the latest values."
                  : "Check the amounts, account, dates and month lock. Nothing changed.",
        );
        return false;
      }
      if (k) ids.current.delete(k);
      if (data.action === "logout") {
        ids.current.clear();
        edit(undefined);
        mask(false);
        select("");
        keep(undefined);
        list([]);
        update({ setup: false } as State);
        go("login", true);
        await del("choices").catch(() => {});
      }
      await refresh();
      if (label) say(label);
      return true;
    } catch {
      if (k) ids.current.set(k, id);
      say("Connection lost. Retry the same entry to confirm.");
      setOffline(true);
      return false;
    } finally {
      submitLock(false);
    }
  };
  const form: Form = (action, children, label) => (
    <form
      className={"fields " + action}
      key={action}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const data: Record<string, string> = { action };
        for (const [key, value] of new FormData(f))
          if (typeof value === "string") data[key] = value;
        const labels: Record<string, string> = {
          account: "Account created",
          budget: "Budget updated",
          plan: "Annual plan saved",
          auth: "",
          next: "",
          finish: "",
          logout: "",
          reverse: "Transaction reversed",
          income: "Income confirmed",
          goal: "Goal created",
          transfer: "Transfer saved",
          repayment: "Payment saved",
          loan: "Loan saved",
          reopen: "Month reopened for one hour",
        };
        if (!(await save(data, labels[action] ?? "Saved"))) return;
        f.reset();
        const landing: Record<string, string> = {
          card: "accounts",
          income: "income",
          forecast: "income",
          recurring: "income",
          budget: "budget",
          loan: "loans",
          repayment: "loans",
          reverse: "activity",
          refund: "activity",
          goal: "goals",
          transfer: active === "goals" ? "goals" : "accounts",
        };
        if (action === "account" && ready) go("accounts", true);
        else if (landing[action]) go(landing[action], true);
      }}
    >
      {children}
      <button
        disabled={busy}
        className={action === "logout" ? "button wide" : "primary wide"}
      >
        {label}
      </button>
    </form>
  );
  async function submit(item: Pending) {
    if (working.current) return false;
    submitLock(true);
    say("");
    try {
      try {
        await queue(item);
      } catch {
        healthy(false);
        return false;
      }
      let status = 0;
      if (navigator.onLine)
        try {
          status = await sync(item.id);
        } catch {
          setOffline(true);
        }
      const remaining = await readQueue(),
        local = remaining?.find((a) => a.id === item.id);
      if (status) await refresh();
      if (!remaining) {
        outcome(undefined);
        say(
          "Check Activity and local storage before entering this purchase again.",
        );
        return true;
      }
      outcome({ id: item.id, pending: !!local || !status });
      if (status === 401) say("Saved on device · Sign in again to sync");
      else if (local?.posted || local?.photoFailed)
        say("Expense posted · Photo pending");
      else if (local?.previous || local?.failure)
        say("Check this entry in Sync");
      else if (local || !status) say("Saved on device · pending sync");
      else say("Expense saved");
      return true;
    } finally {
      submitLock(false);
    }
  }
  const handleLogout = () => void save({ action: "logout" });
  function content() {
    const options = ready && live ? choices(live) : cache;
    if (hidden && (ready || onlyOffline))
      return (
        <main>
          <section className="card blank privacy">
            <h2>Financial information hidden</h2>
            <button className="primary" onClick={() => mask(false)}>
              Show figures
            </button>
          </section>
        </main>
      );
    if (onlyOffline && key === "sync")
      return (
        <main className="offline-start">
          <Brand />
          <section className="card stack">
            <h1>Offline</h1>
            <p>
              {waiting.length} pending on this device. Reconnect to view your
              accounts and send purchases.
            </p>
            <button className="primary" onClick={() => go("expense")}>
              Add expense
            </button>
            <button className="button" onClick={() => void refresh()}>
              Reconnect
            </button>
          </section>
        </main>
      );
    const entry =
      ((isEntry && ready) || onlyOffline) && options ? (
        <Quick
          o={options}
          s={offline ? undefined : live}
          d={draft || newDraft(options)}
          set={edit}
          route={isEntry ? address : ["expense"]}
          submit={submit}
          pendingCount={waiting.length}
          offline={offline}
          reconnect={() => void refresh()}
          exit={onlyOffline ? () => go("sync", true) : leaveExpense}
        />
      ) : null;
    if (entry && (isPhone() || onlyOffline)) return entry;
    if (!live)
      return (
        <main>
          <Brand />
          <Blank>
            {offline ? (
              <>
                <p>Connect to load your accounts and enable offline entry.</p>
                <button className="primary" onClick={() => void refresh()}>
                  Reconnect
                </button>
              </>
            ) : (
              "Loading Fin…"
            )}
          </Blank>
        </main>
      );
    if (!ready || !show) return <Welcome s={live} route={route} form={form} />;
    const s = show,
      props = { s, form, route, save, notify: say },
      closed = past;
    const index = live.trends.findIndex((t) => t.start === s.start);
    const prev = live.trends[index + 1];
    const prior = prev ? periodView(live, prev.start) : undefined;
    const choose = (start: string) => {
      select(start);
      pick(false);
    };
    const openPeriod = () => pick(true);
    const views: Record<string, ReactNode> = {
      overview: <Overview s={s} prior={prior} closed={closed} />,
      budget: (
        <Budget
          {...props}
          closed={closed}
          current={live}
          expense={(category, title, cost, planItem) => {
            if (dirty(draft) && !confirm("Replace your unfinished expense?"))
              return;
            edit({
              ...newDraft(choices(live)),
              category,
              memo: title,
              cost,
              planItem,
            });
            go("expense");
          }}
        />
      ),
      activity: <Ledger s={s} current={live} form={form} route={route} />,
      goals: <Goals {...props} closed={closed} />,
      income: <Income {...props} closed={closed} />,
      accounts: (
        <Accounts
          s={s}
          route={route}
          form={form}
          closed={closed}
          accountForm={<AccountForm form={form} />}
        />
      ),
      reports: (
        <Reports
          s={s}
          prior={prior}
          closed={closed}
          section={route[1]}
          choose={choose}
        />
      ),
      loans: (
        <Debt
          worth={s.worth}
          accounts={s.accounts}
          loans={s.loans}
          form={form}
          route={route}
        />
      ),
      settings: (
        <Settings
          {...props}
          mode={mode}
          change={change}
          mask={() => mask(true)}
          refresh={refresh}
        />
      ),
      sync: (
        <Offline
          s={live}
          route={route}
          waiting={waiting}
          last={last}
          retry={retry}
          syncBusy={syncBusy}
          refresh={refresh}
          offline={offline}
          storage={storage}
        />
      ),
    };
    return (
      <Shell
        page={active}
        s={s}
        dark={dark}
        theme={() => change(dark ? "light" : "dark")}
        mask={() => mask(true)}
        period={openPeriod}
        signOut={handleLogout}
        offline={offline}
        waiting={waiting.length}
        closed={closed}
        reset={() => select("")}
        hasDraft={dirty(draft)}
      >
        {views[active] || views.overview}
        {entry}
        {closed && (
          <section className="live-summary">
            <h2>Current month · {monthName(live.end)}</h2>
            {!(active === "overview" && phone) && <IncomeCard s={live} />}
            <div className="card">
              <h2>Current category limits</h2>
              {live.rows
                .filter((r) => !r.parent)
                .map((r) => (
                  <p key={r.id}>
                    {r.label} · {r.actual} of {r.planned || 0}
                  </p>
                ))}
              <button className="button" onClick={() => select("")}>
                Return to current month
              </button>
            </div>
          </section>
        )}
        {active === "overview" && route[1] === "allowance" && (
          <Allowance s={s} closed={closed} />
        )}
        {active === "overview" && route[1] === "alerts" && <Alerts s={live} />}
        {(picker || (active === "overview" && route[1] === "period")) && (
          <PeriodPicker
            current={live}
            s={s}
            choose={choose}
            close={picker ? () => pick(false) : undefined}
          />
        )}
      </Shell>
    );
  }
  return (
    <Feedback.Provider value={hidden ? "" : msg}>
      {content()}
      {!hidden && (
        <output
          id="toast"
          className={busy || msg ? "visible" : ""}
          role="status"
        >
          <span>{busy ? "Saving…" : msg}</span>
          {msg &&
            !busy &&
            result &&
            (ready || onlyOffline) &&
            msg !== "Synchronized" && (
              <span className="save-links">
                {ready && (
                  <button
                    onClick={() => {
                      say("");
                      outcome(undefined);
                      go((result.pending ? "sync/" : "activity/") + result.id);
                    }}
                  >
                    {result.pending ? "Sync" : "Activity"}
                  </button>
                )}
                <button
                  onClick={() => {
                    say("");
                    outcome(undefined);
                    go("expense");
                  }}
                >
                  Add another
                </button>
              </span>
            )}
        </output>
      )}
    </Feedback.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
