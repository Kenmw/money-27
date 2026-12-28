import { useState } from "react";
import { Decimal as D } from "decimal.js";
import { period } from "../../packages/domain/index.ts";
import { distribute, allocationPlan } from "../../packages/domain/budget.ts";
import type { Category, Editor, State, Save } from "./model.ts";
import {
  full,
  money,
  totals,
  percent,
  tone,
  status,
  shortDate,
  datePlus,
  sum,
  monthName,
  journals,
  related,
} from "./finance.ts";
import { IncomeCard } from "./IncomeCard.tsx";
import { Ring } from "./Analysis.tsx";
import { ranked } from "./Overview.tsx";
import { Transactions } from "./Ledger.tsx";
import { Icon } from "./icons.tsx";
import {
  go,
  back,
  Heading,
  Meter,
  Pair,
  Link,
  Blank,
  Dialog,
  CategoryField,
  Amount,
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

const valid = (v: string) => /^\d{1,14}(\.\d{1,2})?$/.test(v);
function room(r: Category) {
  return D.max(0, D.min(r.remaining, r.childBalance));
}
function Move({ s, target, save }: { s: State; target: Category; save: Save }) {
  const [base] = useState({ s, target });
  const to = base.target;
  const choices = base.s.rows
    .filter(
      (r) =>
        r.name !== to.name &&
        !r.archived &&
        r.parent === to.parent &&
        room(r).gt(0),
    )
    .sort((a, b) => room(b).cmp(room(a)));
  const [name, pick] = useState(choices[0]?.name);
  const from = choices.find((r) => r.name === name);
  const [cost, setCost] = useState(
    D.max(0, new D(to.remaining).neg()).toFixed(2),
  );
  const ok = from && valid(cost) && new D(cost).gt(0) && room(from).gte(cost);
  return (
    <Dialog title="Move budget" close={() => back("budget")}>
      <label className="fields">
        Destination
        <select
          value={to.id}
          onChange={(e) => go("budget/move/" + e.target.value, true)}
        >
          {base.s.rows
            .filter((r) => !r.archived)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} · {status(r)}
              </option>
            ))}
        </select>
      </label>
      {!from ? (
        <Blank>
          No other category at this level has spare funds.{" "}
          <Link to="budget/edit">Edit limits</Link>
        </Blank>
      ) : (
        <form
          className="fields"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              ok &&
              (await save(
                {
                  action: "moveBudget",
                  start: base.s.start,
                  source: from.name,
                  target: to.name,
                  beforeSource: from.planned ?? "",
                  beforeTarget: to.planned ?? "",
                  cost,
                },
                "Budget moved",
              ))
            )
              go("budget", true);
          }}
        >
          <label>
            From
            <select value={name} onChange={(e) => pick(e.target.value)}>
              {choices.map((r) => (
                <option value={r.name} key={r.id}>
                  {r.label} · {money(room(r))} left
                </option>
              ))}
            </select>
          </label>
          <label>
            Move to {to.label} · MWK
            <input
              name="move"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              inputMode="decimal"
              required
            />
          </label>
          {ok ? (
            <div className="highlight">
              <Pair
                name={from.label + " limit"}
                value={full(new D(from.planned!).minus(cost))}
              />
              <Pair
                name={to.label + " limit"}
                value={full(new D(to.planned || 0).plus(cost))}
              />
            </div>
          ) : (
            <p className="negative">
              Enter a positive amount up to {full(room(from))}.
            </p>
          )}
          <p>
            Only category limits change. The monthly total and account balances
            stay the same.
          </p>
          <button className="primary" disabled={!ok}>
            Move budget
          </button>
        </form>
      )}
    </Dialog>
  );
}
function LimitsEditor({ s, save }: { s: State; save: Save }) {
  const [base] = useState(s);
  const [draft, edit] = useState(() =>
    base.rows
      .filter((r) => !r.archived)
      .map((r) => ({ r, value: r.planned ?? "", fixed: r.fixed })),
  );
  const invalid = draft.some((d) => d.value !== "" && !valid(d.value));
  const changes = draft
    .filter((d) => d.value !== (d.r.planned ?? "") || d.fixed !== d.r.fixed)
    .map(({ r, value, fixed }) => ({
      name: r.name,
      planned: value || "0",
      fixed,
      before: r.planned ?? "",
      wasFixed: r.fixed,
    }));
  const planned = sum(
    draft.filter((d) => !d.r.parent && valid(d.value)).map((d) => d.value),
  ).plus(
    sum(
      s.rows.filter((r) => r.archived && !r.parent).map((r) => r.planned || 0),
    ),
  );
  return (
    <section className="card">
      <Heading title="Edit limits">
        <button
          className="button"
          onClick={() => {
            if (!changes.length || confirm("Discard your limit changes?"))
              go("budget", true);
          }}
        >
          Cancel
        </button>
      </Heading>
      <p className="explanation">
        Edit the current month. A blank limit clears the allocation. Fixed
        obligations stay out of the weekly budget.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            !invalid &&
            changes.length &&
            (await save(
              {
                action: "editLimits",
                start: base.start,
                changes: JSON.stringify(changes),
              },
              "Budget updated",
            ))
          )
            go("budget", true);
        }}
      >
        {draft.map((d, i) => {
          const subs = draft.filter(
            (x) => x.r.parent === d.r.name && valid(x.value),
          );
          const excess = sum(subs.map((x) => x.value)).minus(
            valid(d.value) ? d.value : 0,
          );
          return (
            <div key={d.r.id} className="limit-edit">
              <label>
                {d.r.parent && <small>{d.r.parent} / </small>}
                {d.r.label}
                <input
                  aria-label={d.r.label + " limit in MWK"}
                  placeholder="0.00"
                  inputMode="decimal"
                  value={d.value}
                  aria-invalid={!!d.value && !valid(d.value)}
                  onChange={(e) =>
                    edit(draft.with(i, { ...d, value: e.target.value }))
                  }
                />
              </label>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={d.fixed}
                  disabled={!!d.r.parent}
                  onChange={(e) =>
                    edit(draft.with(i, { ...d, fixed: e.target.checked }))
                  }
                />{" "}
                Fixed
              </label>
              {excess.gt(0) && (
                <p className="negative">
                  Children exceed this limit by {full(excess)}
                </p>
              )}
            </div>
          );
        })}
        <div className="actions">
          <b>Planned · {full(planned)}</b>
          <button className="primary" disabled={!changes.length || invalid}>
            Save limits
          </button>
        </div>
      </form>
    </section>
  );
}
function Annual({
  s,
  form,
  quarter,
}: {
  s: State;
  form: Editor["form"];
  quarter: boolean;
}) {
  const annual = s.owner?.fy === Number(s.year) ? s.owner.annual : "0";
  const unassigned = new D(annual || 0).minus(
    sum(
      s.allocations
        .filter(
          (a) =>
            a.n === 1 && !s.rows.find((r) => r.name === a.category)?.parent,
        )
        .map((a) => a.amount),
    ),
  );
  const [total, setTotal] = useState("");
  const defaultCategory =
    s.rows.find((r) => !r.archived && r.name === "Groceries")?.name ??
    s.rows.find((r) => !r.archived)?.name ??
    "";
  const [category, pick] = useState(defaultCategory);
  const defaults = distribute(valid(total) ? total : "0", [1, 1, 1, 1]);
  const [q, setQ] = useState(["", "", "", ""]);
  const amounts = q.map((v, i) => (valid(v) ? v : defaults[i]));
  const preview = allocationPlan(
    s,
    amounts,
    s.limits.filter((l) => l.category === category),
  );
  const excess = sum(amounts).minus(valid(total) ? total : 0);
  return (
    <div
      className="grid"
      onReset={() => {
        setTotal("");
        setQ(["", "", "", ""]);
        pick(defaultCategory);
      }}
    >
      <section className="card">
        <Heading title={quarter ? "Quarterly plan" : "Annual plan"} />
        <Pair name={"FY " + s.year + " target"} value={full(annual || 0)} />
        <Pair
          name={unassigned.lt(0) ? "Over target" : "Unallocated"}
          value={full(unassigned.abs())}
        />
        {!quarter &&
          form(
            "plan",
            <Amount
              label="Annual spending target · MWK"
              name="annual"
              value={annual || ""}
            />,
            "Save annual plan",
          )}
        <h3 className="subheading">Allocate a category</h3>
        <p className="explanation">
          Blank quarters get one quarter of the annual amount. Fin keeps past
          months and explicit overrides, then divides the remainder between
          available months.
        </p>
        {form(
          "allocate",
          <>
            <CategoryField s={s} value={category} onChange={pick} />
            <label>
              Annual category amount
              <input
                required
                name="total"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                inputMode="decimal"
              />
            </label>
            <div className="two">
              {q.map((v, i) => (
                <label key={i}>
                  Q{i + 1}
                  <input
                    name={"q" + i}
                    inputMode="decimal"
                    value={v}
                    onChange={(e) => setQ(q.with(i, e.target.value))}
                    placeholder={defaults[i]}
                  />
                </label>
              ))}
            </div>
            {valid(total) &&
              q.every((v) => !v || valid(v)) &&
              preview.map((x, i) => (
                <details
                  key={i}
                  open={quarter && x.months.some((m) => m.start === s.start)}
                >
                  <summary>
                    Q{i + 1} · {full(x.quarter)}
                  </summary>
                  {x.months.map((m) => (
                    <Pair
                      key={m.start}
                      name={
                        monthName(datePlus(m.start, 10), true) +
                        " · " +
                        m.reason
                      }
                      value={full(m.planned)}
                    />
                  ))}
                  {!new D(x.room).isZero() && (
                    <p className={new D(x.room).lt(0) ? "negative" : "muted"}>
                      {new D(x.room).lt(0) ? "Over by " : "Unallocated "}
                      {full(new D(x.room).abs())}
                    </p>
                  )}
                </details>
              ))}
            {excess.gt(0) && (
              <p className="negative">
                Quarters exceed this amount by {full(excess)}
              </p>
            )}
            <label className="tick">
              <input type="checkbox" name="fixed" />
              Fixed obligation
            </label>
          </>,
          "Apply allocation",
        )}
      </section>
      <section className="card">
        <Heading title="Quarterly headroom" />
        {s.allocations.length ? (
          s.allocations.map((a) => (
            <div key={a.n + a.category}>
              <Pair
                name={a.category + " · Q" + a.n}
                value={money(a.assigned) + " / " + money(a.quarters[a.n - 1])}
              />
              <small className={new D(a.room).lt(0) ? "negative" : "muted"}>
                {new D(a.room).lt(0) ? "Over by " : "Unallocated "}
                {full(new D(a.room).abs())}
              </small>
            </div>
          ))
        ) : (
          <Blank>
            Allocate a category to see the monthly totals assigned to each
            quarter.
          </Blank>
        )}
      </section>
    </div>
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
}: Editor & { closed: boolean; current: State }) {
  const page = route[1] || "month";
  const [filter, setFilter] = useState("All");
  const rows = ranked(s);
  const over = rows.filter((r) => tone(r) === "over");
  const filters: Record<string, Category[]> = {
    All: rows,
    "Over budget": over,
    "Near limit": rows.filter((r) => tone(r) === "near"),
  };
  const target =
    rows.find((r) => r.id === route[2] && !r.archived) ??
    (!route[2] ? rows.find((r) => !r.archived) : undefined);
  const { saved, spent, planned, left } = totals(s);
  const first = over[0];
  const selected = rows.find((r) => r.id === route[2]);
  const [name, pick] = useState("Groceries");
  const [month, setMonth] = useState(s.end.slice(0, 7));
  const setRow =
    selected ||
    s.rows.find((r) => r.name === name && !r.archived) ||
    rows.find((r) => !r.archived);
  const setting = month
    ? s.limits.find(
        (l) =>
          l.category === setRow?.name &&
          l.start === period(month + "-01").start,
      )
    : undefined;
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
      {page === "year" || page === "quarter" ? (
        <Annual s={current} form={form} quarter={page === "quarter"} />
      ) : page === "history" ? (
        <Versions s={current} form={form} />
      ) : page === "week" ? (
        <section className="card">
          <Heading title="Weekly flexible limits" />
          <p className="explanation">
            Monday to Sunday, clipped at the financial month. Fixed obligations
            are excluded. Extra tambala are distributed across the weeks.
          </p>
          {s.stats.weeks.map((w) => (
            <Pair
              key={w.start}
              name={
                shortDate(w.start) +
                " – " +
                shortDate(datePlus(w.start, w.days - 1)) +
                " · " +
                w.days +
                " days"
              }
              value={full(w.limit)}
            />
          ))}
        </section>
      ) : page === "edit" && !closed ? (
        <LimitsEditor s={s} save={save} />
      ) : (
        <div className="plan-layout">
          <section className="card budget-table">
            <Heading title="Category limits">
              {!closed ? (
                <button
                  className="button compact"
                  onClick={() => go("budget/edit")}
                >
                  <Icon name="Pencil" size={15} />
                  Edit limits
                </button>
              ) : (
                <span className="tag">Closed</span>
              )}
            </Heading>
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
              {!closed && <Link to="budget/set">Set monthly limit</Link>}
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
                    {first ? first.label + " is over budget" : "Within budget"}
                  </h3>
                  <p>
                    {first
                      ? full(new D(first.remaining).abs()) +
                        " above the monthly limit."
                      : "No categories above their limits."}
                  </p>
                </div>
              </div>
              {first && !closed && (
                <button
                  className="button"
                  onClick={() => go("budget/move/" + first.id)}
                >
                  <Icon name="ArrowLeftRight" size={17} />
                  Move budget
                </button>
              )}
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
      )}
      {page === "move" && target && !closed && (
        <Move key={target.id} s={s} target={target} save={save} />
      )}
      {page === "set" && !closed && setRow && (
        <Dialog title="Set monthly limit" close={() => back("budget")}>
          {form(
            "budget",
            <>
              <label>
                Category
                <select
                  name="category"
                  value={setRow.name}
                  onChange={(e) => pick(e.target.value)}
                  disabled={!!selected}
                >
                  {rows
                    .filter((r) => !r.archived)
                    .map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.label}
                      </option>
                    ))}
                </select>
              </label>
              {selected && (
                <input name="category" value={selected.name} type="hidden" />
              )}
              <label>
                Financial month
                <input
                  name="month"
                  type="month"
                  min={s.end.slice(0, 7)}
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  required
                />
              </label>
              <div key={setRow.id + month} className="fields">
                <Amount
                  name="planned"
                  label="Monthly limit · MWK"
                  value={setting?.planned || ""}
                />
                <label className="tick">
                  <input
                    type="checkbox"
                    name="fixed"
                    defaultChecked={setting?.fixed}
                  />
                  Fixed obligation
                </label>
              </div>
            </>,
            "Save budget",
          )}
        </Dialog>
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
          {!closed && !selected.archived && (
            <div className="actions">
              <Link to={"budget/set/" + selected.id}>Edit limit</Link>
              <Link to={"budget/move/" + selected.id}>Move budget</Link>
            </div>
          )}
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
