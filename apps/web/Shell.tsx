import { useState, type ReactNode } from "react";
import type { State } from "./model.ts";
import {
  Brand,
  Choice,
  SymbolIcon,
  Tool,
  Dialog,
  go,
  pages,
  back,
  Link,
} from "./ui.tsx";
import { Icon } from "./icons.tsx";
import { full, periodName, monthName } from "./finance.ts";
const primary = ["overview", "activity", "budget", "goals", "reports"];
const mobile = ["overview", "activity", "expense", "budget", "more"];
export function Shell({
  page,
  s,
  children,
  mask,
  theme,
  dark,
  signOut,
  waiting,
  offline,
  period,
  closed,
  reset,
  hasDraft,
}: {
  page: string;
  s: State;
  children: ReactNode;
  mask: () => void;
  theme: () => void;
  dark: boolean;
  signOut: () => void;
  waiting: number;
  offline: boolean;
  period: () => void;
  closed: boolean;
  reset: () => void;
  hasDraft: boolean;
}) {
  const [mini, compact] = useState(false);
  function nav(key: string, tab = false) {
    const [icon, label] = pages[key];
    const on = page === key || (key === "more" && !mobile.includes(page));
    return (
      <button
        key={key}
        aria-label={label}
        title={label}
        onClick={() => go(key)}
        className={tab ? "tab" : "nav-item"}
        aria-current={on ? "page" : undefined}
      >
        <Icon name={icon} size={tab ? 21 : 20} />
        <span>{label}</span>
      </button>
    );
  }
  const controls = (
    <>
      <Tool label="Hide figures" name="Eye" cls="quiet" onClick={mask} />
      <Tool
        label={dark ? "Light mode" : "Dark mode"}
        name={dark ? "Sun" : "Moon"}
        cls="quiet"
        onClick={theme}
      />
      <button
        className={
          "icon-btn sync-button " + (offline || waiting ? "warning" : "")
        }
        title="Sync on this device"
        aria-label={"Sync on this device · " + waiting + " pending"}
        onClick={() => go("sync")}
      >
        <Icon name="RotateCcw" size={18} />
        {!!waiting && <small>{waiting}</small>}
      </button>
    </>
  );
  return (
    <div className={mini ? "is-compact" : ""}>
      <aside className="sidebar">
        <div className="brand-row">
          <Brand />
          <Tool
            name={mini ? "PanelLeftOpen" : "PanelLeftClose"}
            label={mini ? "Expand sidebar" : "Collapse sidebar"}
            cls="dim"
            size={17}
            onClick={() => compact(!mini)}
          />
        </div>
        <nav aria-label="Workspace">{primary.map((k) => nav(k))}</nav>
        <div className="side-group">
          <button
            className="side-label row"
            onClick={() => go("accounts")}
            aria-label="View accounts"
          >
            <span>Accounts</span>
            <Icon name="ArrowUpRight" size={16} />
          </button>
          {s.accounts.slice(0, 5).map((a) => (
            <button
              key={a.id}
              className="side-account"
              title={a.name}
              onClick={() => go("accounts/" + a.id)}
            >
              <SymbolIcon
                name={
                  a.kind === "Savings"
                    ? "PiggyBank"
                    : a.kind === "Bank"
                      ? "Landmark"
                      : a.kind === "Mobile money"
                        ? "Smartphone"
                        : "Wallet"
                }
                tone={
                  a.kind === "Savings"
                    ? "purple"
                    : a.kind === "Bank"
                      ? "blue"
                      : a.kind === "Mobile money"
                        ? "red"
                        : "green"
                }
                size={17}
              />
              <span>
                {a.name}
                <small>{full(a.balance)}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="side-tools">
          {nav("accounts")}
          {nav("income")}
          {nav("loans")}
        </div>
        <div className="side-bottom">
          {nav("settings")}
          <button
            className="nav-item sign-out"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <Icon name="LockKeyhole" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="workspace">
        <main>
          <header className="page-header">
            <div className="small-row">
              <Brand />
              <div className="controls">
                {controls}
                <Tool
                  name="Settings"
                  label="Settings"
                  onClick={() => go("settings")}
                />
              </div>
            </div>
            <div className="head-main row">
              <div className="page-title">
                <h1>{pages[page][1]}</h1>
                <span className="period-dates">
                  {periodName(s.start, s.end)}
                </span>
              </div>
              <div className="controls">
                <div className="display-controls">{controls}</div>
                {[
                  "overview",
                  "budget",
                  "activity",
                  "reports",
                  "accounts",
                  "goals",
                  "income",
                ].includes(page) && (
                  <button className="month button" onClick={period}>
                    <Icon name="CalendarDays" size={17} />
                    {monthName(s.end)}
                    <Icon name="ChevronDown" size={15} />
                  </button>
                )}
                <button
                  className="primary add-expense"
                  onClick={() => go("expense")}
                >
                  <Icon name="Plus" />
                  {hasDraft ? "Resume expense" : "Add expense"}
                </button>
              </div>
            </div>
          </header>
          {(waiting > 0 || offline) && (
            <div className="banner">
              <span>
                {offline
                  ? "Offline · Figures may be out of date"
                  : waiting + " pending on this device"}
              </span>
              <Link to="sync">Check sync</Link>
            </div>
          )}
          {closed && (
            <div className="banner">
              <span>Reviewing {monthName(s.end)} · Historical figures</span>
              <button className="text-link" onClick={reset}>
                Current month
              </button>
            </div>
          )}
          {children}
          {page === "overview" && s.health.warning && (
            <div className="banner health">
              <span>{s.health.warning}</span>
              <Link to="settings/storage">Recovery</Link>
            </div>
          )}
        </main>
      </div>
      <nav className="bottom-bar" aria-label="Primary">
        {mobile.map((k) =>
          k === "expense" ? (
            <Tool
              key={k}
              label={hasDraft ? "Resume expense" : "Add expense"}
              name="Plus"
              size={26}
              cls="fab"
              onClick={() => go("expense")}
            />
          ) : (
            nav(k, true)
          ),
        )}
      </nav>
      {page === "more" && (
        <Dialog title="More" close={() => back()}>
          {[
            "accounts",
            "income",
            "goals",
            "loans",
            "reports",
            "sync",
            "settings",
          ].map((k) => (
            <Choice
              key={k}
              name={pages[k][1]}
              detail={
                k === "sync" ? waiting + " pending on this device" : undefined
              }
              onClick={() => go(k, true)}
            >
              <SymbolIcon name={pages[k][0]} />
            </Choice>
          ))}
          <button className="button wide" onClick={signOut}>
            Sign out
          </button>
        </Dialog>
      )}
    </div>
  );
}
