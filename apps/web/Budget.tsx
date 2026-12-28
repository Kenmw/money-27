import { useState } from "react";
import { Decimal as D } from "decimal.js";
import { Worksheet, Derived, type ExpenseAction } from "./Worksheet.tsx";
import type { Category, Editor, State } from "./model.ts";
import {
  full,
  money,
  totals,
  percent,
  tone,
  status,
  shortDate,
  datePlus,
  monthName,
  journals,
  related,
} from "./finance.ts";
import { IncomeCard } from "./IncomeCard.tsx";
import { Ring } from "./Analysis.tsx";
import { ranked } from "./Overview.tsx";
import { Transactions } from "./Ledger.tsx";

import {
  go,
  back,
  Heading,
  Meter,
  Pair,
  Link,
  Blank,
  Dialog,
  Input,
  CategoryIcon,
  SymbolIcon,
  Choice,
} from "./ui.tsx";

function LimitRow({ row: r }: { row: Category }) {
  return (
    <button
      className="plan-row main-row"
      onClick={() => go("budget/category/" + r.id)}
    >
      <span className="cat-label">
        <CategoryIcon name={r.name} />
        <span>
          {r.label}
          {(r.parent || r.fixed || r.archived) && (
            <small>
              {[r.parent, r.fixed ? "Fixed" : "", r.archived ? "Archived" : ""]
                .filter(Boolean)
                .join(" · ")}
            </small>
          )}
        </span>
      </span>
      <span className="plan-limit">{r.planned ? money(r.planned) : "—"}</span>
      <span className="plan-actual">{money(r.actual)}</span>
      <span className={"plan-left " + (tone(r) === "over" ? "negative" : "")}>
        {money(r.remaining)}
      </span>
      <span className="percent-bar">
        <Meter value={r.actual} max={r.planned || 0} tone={tone(r)} />
        <span>
          {new D(r.planned || 0).gt(0)
            ? percent(r.actual, r.planned!) + "%"
            : "—"}
        </span>
      </span>
      <span className="phone-line">
        {money(r.actual)} of {money(r.planned)}
      </span>
      <span className={"phone-line status " + tone(r)}>{status(r)}</span>
    </button>
  );
}

function Versions({ s, form }: { s: State; form: Editor["form"] }) {
  return (
    <div className="grid">
      <section className="card">
        <Heading title="Limit history" />
        <p className="explanation">
          Latest 150 changes, including future allocations. Changes never roll
          unused money into the next month.
        </p>
        {s.revisions.map((v, i) => (
          <Pair
            key={i}
            name={v.category + " · " + monthName(datePlus(v.start, 12))}
            value={
              <>
                {full(v.planned)}
                {v.fixed ? " · Fixed" : ""}
                <small>
                  {" "}
                  ·{" "}
                  {new Date(v.changed).toLocaleString("en-GB", {
                    timeZone: "Africa/Blantyre",
                  })}
                </small>
              </>
            }
          />
        ))}
      </section>
      <section className="card">
        <Heading title="Reopen a locked month" />
        <p className="explanation">
          Periods lock three days after close. Record a reason to allow
          corrections for one hour. Archived reports rebuild hourly.
        </p>
        {form(
          "reopen",
          <>
            <Input
              type="date"
              name="date"
              max={datePlus(s.start, -1)}
              label="Purchase date"
            />
            <Input name="reason" label="Reason" />
          </>,
          "Reopen for corrections",
        )}
        {s.reopened.map((r, i) => (
          <Pair key={i} name={shortDate(r.start, true)} value={r.reason} />
        ))}
      </section>
    </div>
  );
}
export function Budget({
  s,
  current,
  route,
  form,
  save,
  closed,
  expense,
}: Editor & { closed: boolean; current: State; expense: ExpenseAction }) {
  const page = route[1] || "month";
  const [filter, setFilter] = useState("All");
  const rows = ranked(s);
  const over = rows.filter((r) => tone(r) === "over");
  const filters: Record<string, Category[]> = {
    All: rows,
    "Over budget": over,
    "Near limit": rows.filter((r) => tone(r) === "near"),
  };
  const { saved, spent, planned, left } = totals(s);
  const first = over[0];
  const selected = rows.find((r) => r.id === route[2]);
  return (
    <div className="stack">
      <div className="actions">
        {[
          ["year", "Year"],
          ["quarter", "Quarter"],
          ["month", "Month"],
          ["week", "Week"],
          ["history", "History & locks"],
        ].map(([p, label]) => (
          <button
            key={p}
            className={
              p === page ||
              (p === "month" &&
                ["set", "edit", "category", "move"].includes(page))
                ? "primary"
                : "button"
            }
            onClick={() => go(p === "month" ? "budget" : "budget/" + p)}
          >
            {label}
          </button>
        ))}
      </div>
      {page === "history" ? (
        <Versions s={current} form={form} />
      ) : page === "week" || page === "quarter" || page === "year" ? (
        <Derived s={s} page={page} />
      ) : (
        <>
          <Worksheet
            s={s}
            current={current}
            save={save}
            expense={expense}
            key={s.start}
          />
          <div className="plan-layout">
            <section className="card budget-table">
              <Heading title="Category totals" />
              <div className="tabrow">
                {Object.entries(filters).map(([key, v]) => (
                  <button
                    key={key}
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {key}
                    <span>{v.length}</span>
                  </button>
                ))}
              </div>
              <div className="plan-row labels">
                <span>Category</span>
                <span>Planned</span>
                <span>Spent</span>
                <span>Left</span>
                <span>Used</span>
              </div>
              {filters[filter].map((r) => (
                <LimitRow key={r.id} row={r} />
              ))}
              {!filters[filter].length && (
                <Blank>No categories in this group.</Blank>
              )}
              <div className="budget-foot row">
                <span>All amounts in MWK</span>
              </div>
              {s.rows
                .filter((r) => new D(r.childBalance).lt(0))
                .map((r) => (
                  <p key={r.id} className="negative">
                    {r.label} child limits exceed the plan by{" "}
                    {money(new D(r.childBalance).abs())}
                  </p>
                ))}
            </section>
            <div className="budget-side">
              <Ring s={s} />
              <section className="card notice">
                <div className="notice-line">
                  <SymbolIcon
                    name={first ? "TriangleAlert" : "CircleCheck"}
                    tone={first ? "red" : "green"}
                  />
                  <div>
                    <h3>
                      {first
                        ? first.label + " is over budget"
                        : "Within budget"}
                    </h3>
                    <p>
                      {first
                        ? full(new D(first.remaining).abs()) +
                          " above the monthly limit."
                        : "No categories above their limits."}
                    </p>
                  </div>
                </div>
                {!closed && <Link to="overview/alerts">Budget alerts</Link>}
              </section>
              <IncomeCard s={s} />
              <section className="card">
                <h2>Remaining budget</h2>
                <Pair
                  name="Plan after expenses"
                  value={money(planned.minus(spent))}
                />
                <Pair name="Net savings" value={money(saved)} />
                <Pair name="Remaining" value={money(left)} cls="total" />
                <Link to="overview/allowance">View calculation</Link>
              </section>
            </div>
          </div>
        </>
      )}
      {page === "category" && selected && (
        <Dialog title={selected.label} close={() => back("budget")}>
          <Pair
            name="Type"
            value={
              selected.parent
                ? "Part of " + selected.parent
                : selected.fixed
                  ? "Fixed"
                  : "Flexible"
            }
          />
          <Pair name="Planned" value={full(selected.planned || 0)} />
          <Pair name="Spent" value={full(selected.actual)} />
          <Pair name="Status" value={status(selected)} cls="total" />
          {rows
            .filter((r) => r.parent === selected.name)
            .map((r) => (
              <Choice
                name={r.label}
                detail={status(r)}
                key={r.id}
                onClick={() => go("budget/category/" + r.id)}
              />
            ))}
          <h3 className="subheading">Matching transactions</h3>
          <Transactions
            s={s}
            entries={journals(s.history).filter(
              (h) =>
                h.attributed >= s.start &&
                h.attributed < s.end &&
                related(h, selected, s.rows),
            )}
          />
        </Dialog>
      )}
    </div>
  );
}
