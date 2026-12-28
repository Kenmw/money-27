import { Decimal as D } from "decimal.js";
import type { State, Category } from "./model.ts";
import {
  go,
  Heading,
  Meter,
  Pair,
  Link,
  Dialog,
  Choice,
  CategoryIcon,
  Blank,
  back,
} from "./ui.tsx";
import { Icon } from "./icons.tsx";
import {
  datePlus,
  shortDate,
  money,
  full,
  totals,
  percent,
  tone,
  status,
  periodName,
  monthName,
  journals,
} from "./finance.ts";
import { Trend } from "./Analysis.tsx";
import { Transactions } from "./Ledger.tsx";
import { IncomeCard } from "./IncomeCard.tsx";
export function CategoryLine({ r }: { r: Category }) {
  const pct = percent(r.actual, r.planned || 0);
  return (
    <button
      className="watch-item"
      onClick={() => go("budget/category/" + r.id)}
    >
      <CategoryIcon name={r.name} />
      <span className="grow">
        <span className="row label-line">
          <b>{r.label}</b>
          <span className={"status " + tone(r)}>{status(r)}</span>
        </span>
        <span className="row gauge">
          <Meter value={r.actual} max={r.planned || 0} tone={tone(r)} />
          <span>{new D(r.planned || 0).gt(0) ? pct + "%" : "—"}</span>
        </span>
      </span>
    </button>
  );
}
export function ranked(s: State) {
  return s.rows
    .filter(
      (r) =>
        !r.archived || !new D(r.actual).isZero() || new D(r.planned || 0).gt(0),
    )
    .sort((a, b) => {
      const da = new D(a.remaining),
        db = new D(b.remaining);
      if (da.isNegative() || db.isNegative()) return da.cmp(db);
      return (
        Number(a.fixed) - Number(b.fixed) ||
        percent(b.actual, b.planned || 0) - percent(a.actual, a.planned || 0) ||
        Number(!!b.planned) - Number(!!a.planned) ||
        a.position - b.position
      );
    });
}
export function BudgetSummary({
  s,
  closed = false,
}: {
  s: State;
  closed?: boolean;
}) {
  const { saved, spent, planned, left, used } = totals(s);
  const max = D.max(planned, D.max(0, spent).plus(D.max(0, saved)), 1);
  return (
    <section className="card summary">
      <Heading title="Monthly budget">
        <Link to="budget">View budget</Link>
      </Heading>
      <div className="row budget-label">
        <span>
          <b>{full(planned)}</b> planned
        </span>
        <strong className={left.lt(0) ? "negative" : ""}>
          {planned.gt(0)
            ? percent(used, planned) + "% used"
            : closed
              ? "No plan"
              : "Plan expenses"}
        </strong>
      </div>
      <div className="segments" aria-hidden="true">
        <i
          className="spent"
          style={{
            width: D.max(0, spent).times(100).div(max).toNumber() + "%",
          }}
        />
        <i
          className="saved"
          style={{
            width: D.max(0, saved).times(100).div(max).toNumber() + "%",
          }}
        />
        <i className="left" />
      </div>
      <div className="summary-numbers">
        {[
          ["spent", "Expenses", money(spent)],
          ["saved", "Saved", money(saved)],
          ["left", left.lt(0) ? "Over budget" : "Remaining", money(left.abs())],
        ].map(([cls, label, num]) => (
          <div key={cls}>
            <span>
              <i className={"bullet " + cls} />
              {label}
            </span>
            <b className={cls === "left" && left.lt(0) ? "negative" : ""}>
              {num}
            </b>
          </div>
        ))}
      </div>
    </section>
  );
}
import { useSyncExternalStore } from "react";
import { phoneQuery, isPhone } from "./ui.tsx";
const listen = (notify: () => void) => {
  const q = matchMedia(phoneQuery);
  q.addEventListener("change", notify);
  return () => q.removeEventListener("change", notify);
};
export const useMobileHome = () => useSyncExternalStore(listen, isPhone);
export function Overview({
  s,
  prior,
  closed,
}: {
  s: State;
  prior?: State;
  closed: boolean;
}) {
  const { left } = totals(s);
  const value = money(closed ? left : s.stats.daily);
  const list = ranked(s)
    .filter((r) => r.planned || !new D(r.actual).isZero())
    .slice(0, 4);
  const phone = useMobileHome();
  const recent = journals(s.history)
    .filter((h) => !phone || !h.parts.some((p) => p.line))
    .filter((h) => h.day >= s.start && h.day < s.end && h.kind !== "Opening")
    .slice(0, 4);
  return (
    <div className="overview grid">
      <button className="hero card" onClick={() => go("overview/allowance")}>
        <span className="hero-label">
          {closed ? "Remaining at close" : "Safe to spend today"}
          <Icon name="Info" size={16} />
        </span>
        <span className={"hero-amount " + (value.length > 7 ? "long" : "")}>
          <span>MWK</span> {value}
        </span>
        <span className="hero-note">
          <Icon name="CalendarDays" size={16} />
          {closed
            ? "Closed " + shortDate(datePlus(s.end, -1), true)
            : s.stats.days +
              " " +
              (s.stats.days === 1 ? "day" : "days") +
              " left · Ends " +
              shortDate(datePlus(s.end, -1))}
        </span>
      </button>
      <BudgetSummary s={s} closed={closed} />
      <Trend s={s} prior={prior} />
      <section className="card watch">
        <Heading title="Budget watch">
          <Link to="budget">View all</Link>
        </Heading>
        <div className="category-list">
          {list.map((r) => (
            <CategoryLine r={r} key={r.name} />
          ))}
          {!list.length && (
            <Blank>
              {closed ? (
                "No limits in this period"
              ) : (
                <>
                  <span>Add a planned expense to start tracking.</span>
                  <button className="button" onClick={() => go("budget")}>
                    Plan a monthly item
                  </button>
                </>
              )}
            </Blank>
          )}
        </div>
      </section>
      <section className="card recent">
        <Heading title="Recent activity">
          <Link to="activity">View all</Link>
        </Heading>
        <Transactions s={s} entries={recent} />
      </section>
      {!phone && <IncomeCard s={s} />}
    </div>
  );
}
export function Allowance({ s, closed }: { s: State; closed: boolean }) {
  const { cash, flex, saved, spent, planned, left } = totals(s);
  return (
    <Dialog title={closed ? "Monthly balance" : "Daily allowance"}>
      <div className="highlight">
        <span>{closed ? "Remaining at close" : "Safe to spend today"}</span>
        <h2>{full(closed ? left : s.stats.daily)}</h2>
        {!closed && <p>{s.stats.days} days left, including today</p>}
      </div>
      <Pair name="Monthly plan" value={full(planned)} />
      <Pair name="Expenses" value={full(spent)} />
      <Pair name="Net transfers to goals" value={full(saved)} />
      <Pair name="Remaining" value={full(left)} cls="total" />
      {!closed && (
        <>
          <Pair
            name={
              s.stats.flex
                ? "Flexible budget available"
                : "Flexible limits less spending and savings"
            }
            value={full(flex)}
          />
          <Pair name="Cash outside savings" value={full(cash)} />
          <Pair
            name="Confirmed savings still due"
            value={full(s.stats.savingsDue)}
          />
          <Pair name="Unpaid fixed bills" value={full(s.stats.reserve)} />
          <Pair
            name="Spendable cash"
            value={full(cash.minus(s.stats.reserve).minus(s.stats.savingsDue))}
            cls="total"
          />
          <p className="explanation">
            Fin divides the smaller of flexible funds and spendable cash by the
            remaining days, rounding down to the nearest tambala. The daily
            amount stops at zero. Expected income stays outside cash until you
            confirm it.
          </p>
        </>
      )}
      <Link to="budget">Review budget</Link>{" "}
      <Link to="accounts">Check balances</Link>
    </Dialog>
  );
}
export function PeriodPicker({
  current,
  s,
  choose,
  close,
}: {
  close?: () => void;
  current: State;
  s: State;
  choose: (start: string) => void;
}) {
  return (
    <Dialog title="Financial month" close={close}>
      {current.trends.map((t) => (
        <Choice
          key={t.start}
          name={
            monthName(t.ending) +
            (t.start === current.start ? " · Current" : "")
          }
          detail={periodName(t.start, t.ending)}
          current={t.start === s.start}
          onClick={() => {
            choose(t.start);
            if (!close) back();
          }}
        />
      ))}
    </Dialog>
  );
}
export function Alerts({ s }: { s: State }) {
  return (
    <Dialog title="Budget alerts">
      {s.alerts.length ? (
        s.alerts.map((a) => {
          const row = s.rows.find((r) => r.name === a.category)!;
          return (
            <Choice
              key={a.category}
              name={row.label}
              detail={
                (a.threshold
                  ? a.threshold + "% reached"
                  : "Unbudgeted spending") +
                " · " +
                status(row)
              }
              onClick={() => go("budget/category/" + row.id)}
            >
              <CategoryIcon name={a.category} />
            </Choice>
          );
        })
      ) : (
        <Blank>No categories have crossed a threshold.</Blank>
      )}
      <p className="explanation">
        Fin records 75%, 90% and 100% once per category each financial month.
        The highest level reached is shown even if the plan changes later.
      </p>
    </Dialog>
  );
}
