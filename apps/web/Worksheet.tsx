import { useState } from "react";
import { Decimal as D } from "decimal.js";
import type { State, Save } from "./model.ts";
import { period, amount } from "../../packages/domain/index.ts";
import { weeks } from "../../packages/domain/budget.ts";
import {
  shiftMonth,
  owed,
  type PlanItem as Item,
} from "../../packages/domain/worksheet.ts";
import {
  full,
  money,
  sum,
  journals,
  shortDate,
  monthName,
  periodName,
  datePlus,
} from "./finance.ts";
import { Dialog, Heading, Pair, Link } from "./ui.tsx";
export type ExpenseAction = (
  category: string,
  title: string,
  cost: string,
  id: string,
) => void;
const kinds = {
  fixed: "Fixed expense",
  flexible: "Flexible expense",
  income: "Income",
  saving: "Savings",
};
type Fields = Record<string, string>;
const fields = (i?: Item): Fields => ({
  id: i?.id || "",
  version: String(i?.version || ""),
  title: i?.title || "",
  kind: i?.kind || "fixed",
  category: i?.category || "",
  line: i?.line || "",
  goal: i?.goal || "",
  planned: i?.planned || "",
  due: i?.due || "",
  confirmed: i?.confirmed ? "yes" : "",
  rule: i?.rule || "",
});
const label = (r: Item, s: State) =>
  s.rows.find((c) => c.name === r.category)?.label || r.line || r.goal;
export function Worksheet({
  s,
  current,
  save,
  expense,
}: {
  s: State;
  current: State;
  save: Save;
  expense: ExpenseAction;
}) {
  const [start, choose] = useState(s.start),
    end = shiftMonth(start, 1);
  const [editor, edit] = useState<Fields>(),
    [posting, pay] = useState<Item>(),
    [pasting, paste] = useState(false),
    [error, warn] = useState("");
  const rows = s.items.filter((i) => i.start === start);
  const overdue =
    start === current.start
      ? s.items.filter(
          (i) =>
            i.start < start && i.kind === "fixed" && !i.legacy && owed(i).gt(0),
        )
      : [];
  const change = (v: Fields) => edit({ ...editor, ...v });
  const locked = start < current.start;
  const range = (key: string) =>
    key === "income"
      ? s.income.map((i) => [i.line, i.line])
      : key === "saving"
        ? s.goals.map((g) => [g.name, g.name])
        : s.rows.filter((c) => !c.archived).map((c) => [c.name, c.label]);
  const which = (key: string) =>
    key === "income" ? "line" : key === "saving" ? "goal" : "category";
  const submit = async (changes: Fields[], at = start) => {
    if (
      await save(
        { action: "worksheet", start: at, changes: JSON.stringify(changes) },
        "Plan saved",
      )
    ) {
      edit(undefined);
      paste(false);
      warn("");
    }
  };
  const options = editor && range(editor.kind);
  const grouped = (items: Item[], kind: string) =>
    sum(
      items
        .filter((i) =>
          kind === "expense"
            ? i.category
            : i.kind === kind && (kind !== "saving" || i.confirmed),
        )
        .map((i) => i.planned),
    );
  const candidates = posting
    ? journals(s.history).filter(
        (h) =>
          h.reversible &&
          h.attributed >= posting.start &&
          h.attributed <
            (posting.kind === "fixed"
              ? current.end
              : shiftMonth(posting.start, 1)) &&
          h.parts.some((p) =>
            posting.category
              ? p.category === posting.category
              : posting.line
                ? p.line === posting.line
                : p.goal === posting.goal,
          ) &&
          !s.links.some((l) => l.item === posting.id && l.entry === h.id),
      )
    : [];
  return (
    <section className="card stack sheet-plan">
      <Heading title="Monthly worksheet">
        <span className="tag">MWK</span>
      </Heading>
      <div className="actions">
        <input
          type="month"
          aria-label="Worksheet month"
          value={end.slice(0, 7)}
          min={s.trends.at(-1)?.ending.slice(0, 7)}
          max={shiftMonth(current.end, 23).slice(0, 7)}
          onChange={(e) => {
            if (e.target.value) choose(period(e.target.value + "-01").start);
          }}
        />
        <span>{periodName(start, end)}</span>
        {!locked && (
          <>
            <button className="primary" onClick={() => edit(fields())}>
              Add item
            </button>
            <button className="button" onClick={() => paste(true)}>
              Paste rows
            </button>
          </>
        )}
      </div>
      {start !== s.start && (
        <p className="muted">
          Worksheet only · The dashboard and category cards below stay on{" "}
          {monthName(s.end)}.
        </p>
      )}
      {rows.some((i) => i.legacy) && (
        <p className="explanation">
          Imported limits include existing plans. Edit an imported row to
          replace it, or reduce it before adding separate items.
        </p>
      )}
      {overdue.length > 0 && (
        <p className="negative">
          Bills carried forward ·{" "}
          {full(
            sum(
              overdue
                .filter((i) => !i.rescheduled || i.rescheduled < current.end)
                .map(owed),
            ),
          )}{" "}
          reserved this month
        </p>
      )}
      <div className="worksheet-rows">
        <div className="worksheet-row worksheet-head">
          <span>Item</span>
          <span>Planned</span>
          <span>Actual</span>
          <span>Outstanding</span>
          <span>Status</span>
          <span />
        </div>
        {[...overdue, ...rows].map((i) => {
          const delta = new D(i.actual).minus(i.planned);
          const reminder = i.kind === "saving" && !i.confirmed;
          const old = i.start < start;
          const status = reminder
            ? "Reminder"
            : i.settled || delta.gte(0)
              ? i.kind === "income"
                ? "Received"
                : i.kind === "saving"
                  ? "Saved"
                  : "Paid"
              : i.rescheduled && i.rescheduled >= current.date
                ? "Rescheduled"
                : new D(i.actual).gt(0)
                  ? "Partial"
                  : old
                    ? "Overdue"
                    : "Open";
          const due = owed(i);
          return (
            <div key={i.id} className="worksheet-row">
              <button
                className="text-link"
                disabled={locked || old}
                onClick={() => edit(fields(i))}
              >
                {i.title}
                <small>
                  {label(i, s)} · {i.legacy ? "Imported" : kinds[i.kind]}
                  {i.due ? " · " + shortDate(i.due, true) : ""}
                  {i.rescheduled
                    ? " · Moved to " + shortDate(i.rescheduled, true)
                    : ""}
                  {i.rule ? " · " + i.rule : ""}
                </small>
              </button>
              <span data-label="Planned">{money(i.planned)}</span>
              <span data-label="Actual">{money(i.actual)}</span>
              <span data-label="Outstanding">{money(due)}</span>
              <span>
                {status}
                <small className={delta.gt(0) && i.category ? "negative" : ""}>
                  {delta.gt(0) ? "+" : ""}
                  {money(delta)} variance
                </small>
              </span>
              <div className="actions">
                {reminder && !locked ? (
                  <button
                    className="button compact"
                    onClick={() => submit([{ ...fields(i), confirmed: "yes" }])}
                  >
                    Confirm
                  </button>
                ) : (
                  start === current.start && (
                    <button className="button compact" onClick={() => pay(i)}>
                      {due.gt(0) ? "Record" : "Details"}
                    </button>
                  )
                )}
                {old && (
                  <button
                    className="text-link"
                    onClick={() => {
                      if (confirm("Waive the remaining commitment?"))
                        void submit([{ ...fields(i), remove: "yes" }], i.start);
                    }}
                  >
                    Waive
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!rows.length && (
        <p className="explanation">
          Plan expenses, income and goal transfers here. Recording a payment is
          a separate step.
        </p>
      )}
      <div className="actions">
        <b>Income {full(grouped(rows, "income"))}</b>
        <b>Expenses {full(grouped(rows, "expense"))}</b>
        <b>Confirmed savings {full(grouped(rows, "saving"))}</b>
      </div>
      {!locked &&
        s.goals
          .filter((g) => !rows.some((r) => r.goal === g.name))
          .map((g) => (
            <Pair
              key={g.name}
              name={g.name + " · " + full(g.monthly)}
              value={
                <button
                  className="text-link"
                  onClick={() =>
                    submit([
                      {
                        ...fields(),
                        kind: "saving",
                        title: g.name,
                        goal: g.name,
                        planned: g.monthly,
                        confirmed: "yes",
                      },
                    ])
                  }
                >
                  Confirm savings
                </button>
              }
            />
          ))}
      {editor && options && (
        <Dialog
          title={editor.id ? "Edit planned item" : "Add planned item"}
          close={() => edit(undefined)}
        >
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              void submit([editor]);
            }}
          >
            <label>
              Description
              <input
                name="title"
                autoFocus
                maxLength={160}
                required
                value={editor.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <label>
              Amount · MWK
              <input
                name="planned"
                inputMode="decimal"
                required
                value={editor.planned}
                onChange={(e) =>
                  change({ planned: e.target.value.replaceAll(",", "") })
                }
              />
            </label>
            <label>
              Type
              <select
                name="kind"
                value={editor.kind}
                onChange={(e) =>
                  change({
                    kind: e.target.value,
                    category: "",
                    goal: "",
                    line: "",
                    confirmed: "",
                  })
                }
              >
                {Object.entries(kinds).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {editor.kind === "saving"
                ? "Goal"
                : editor.kind === "income"
                  ? "Income source"
                  : "Category"}
              <select
                name="category"
                required
                value={editor[which(editor.kind)]}
                onChange={(e) =>
                  change({ [which(editor.kind)]: e.target.value })
                }
              >
                <option value="">Select</option>
                {options.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {editor.kind === "saving" && (
              <label className="tick">
                <input
                  type="checkbox"
                  checked={editor.confirmed === "yes"}
                  onChange={(e) =>
                    change({ confirmed: e.target.checked ? "yes" : "" })
                  }
                />
                Reserve this month
              </label>
            )}
            <label>
              Due date
              <input
                type="date"
                name="due"
                min={start}
                max={datePlus(end, -1)}
                value={editor.due}
                required={["weekly", "fortnightly"].includes(editor.rule)}
                onChange={(e) => change({ due: e.target.value })}
              />
            </label>
            {rows.find((i) => i.id === editor.id)?.template && (
              <label>
                Apply to
                <select
                  value={editor.scope || "once"}
                  onChange={(e) => change({ scope: e.target.value })}
                >
                  <option value="once">This occurrence</option>
                  <option value="future">This and future occurrences</option>
                </select>
              </label>
            )}
            {(!rows.find((i) => i.id === editor.id)?.template ||
              editor.scope === "future") && (
              <label>
                Repeat
                <select
                  name="rule"
                  value={editor.rule}
                  onChange={(e) => change({ rule: e.target.value })}
                >
                  <option value="">Once</option>
                  {[
                    "weekly",
                    "fortnightly",
                    "monthly",
                    "quarterly",
                    "yearly",
                  ].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button className="primary">Save plan</button>
            {editor.id && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  if (confirm("Remove the selected plan occurrence(s)?"))
                    void submit([{ ...editor, remove: "yes" }]);
                }}
              >
                Remove
              </button>
            )}
          </form>
        </Dialog>
      )}
      {pasting && (
        <Dialog title="Paste from Excel" close={() => paste(false)}>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              const raw = String(new FormData(e.currentTarget).get("text"));
              let n = 0;
              try {
                const changes = raw
                  .trim()
                  .split(/\r?\n/)
                  .map((l) => {
                    n++;
                    const [
                      title,
                      planned,
                      name,
                      kind = "flexible",
                      due = "",
                      rule = "",
                    ] = l.split("\t").map((v) => v.trim());
                    const key = range(kind).find(([k, v]) =>
                      [k, v].some(
                        (x) => x.toLowerCase() === name?.toLowerCase(),
                      ),
                    )?.[0];
                    if (
                      !key ||
                      !Object.hasOwn(kinds, kind) ||
                      !title ||
                      (due && period(due).start !== start)
                    )
                      throw Error();
                    return {
                      ...fields(),
                      title,
                      planned: amount(planned.replaceAll(",", ""), true),
                      kind,
                      [which(kind)]: key,
                      due,
                      rule,
                    };
                  });
                void submit(changes);
              } catch {
                warn("Check row " + n + ". No changes saved.");
              }
            }}
          >
            <p>
              Paste up to 100 tab-separated rows. Use description, MWK amount,
              category or source, type (fixed, flexible, income or saving),
              optional YYYY-MM-DD date and repeat rule.
            </p>
            <textarea required rows={7} name="text" />
            <p role="alert">{error}</p>
            <button className="primary">Save rows</button>
          </form>
        </Dialog>
      )}
      {posting && (
        <Dialog title={posting.title} close={() => pay(undefined)}>
          <Pair name="Still due" value={full(owed(posting))} />
          {posting.start < current.start &&
            posting.kind === "fixed" &&
            owed(posting).gt(0) && (
              <form
                className="fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const reschedule = String(
                    new FormData(e.currentTarget).get("reschedule"),
                  );
                  if (
                    await save(
                      {
                        action: "worksheet",
                        start: posting.start,
                        changes: JSON.stringify([
                          {
                            id: posting.id,
                            version: String(posting.version),
                            reschedule,
                          },
                        ]),
                      },
                      "Bill rescheduled",
                    )
                  )
                    pay(undefined);
                }}
              >
                <label>
                  New due date
                  <input
                    name="reschedule"
                    type="date"
                    required
                    min={current.date}
                    max={datePlus(shiftMonth(current.start, 24), -1)}
                  />
                </label>
                <p className="muted">
                  The remaining balance is reserved from the new financial
                  month. Prior payments stay linked.
                </p>
                <button className="button">Reschedule balance</button>
              </form>
            )}
          {s.links
            .filter((a) => a.item === posting.id)
            .map((a) => (
              <Link key={a.entry} to={"activity/" + a.entry}>
                Posted · {full(a.value)}
              </Link>
            ))}
          {posting.category ? (
            <button
              className="primary"
              onClick={() =>
                expense(
                  posting.category!,
                  posting.title,
                  owed(posting).toFixed(2),
                  posting.id,
                )
              }
            >
              Record expense
            </button>
          ) : (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const data = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Fields;
                if (
                  await save(
                    {
                      ...data,
                      action: posting.line ? "income" : "transfer",
                      line: posting.line || "",
                      goal: posting.goal || "",
                      memo: posting.title,
                      planItem: posting.id,
                    },
                    "Posted",
                  )
                )
                  pay(undefined);
              }}
            >
              <label>
                Amount · MWK
                <input
                  required
                  inputMode="decimal"
                  name="cost"
                  defaultValue={owed(posting).toFixed(2)}
                />
              </label>
              <label>
                {posting.line ? "Receive into" : "From"}
                <select required name="account">
                  {s.accounts
                    .filter((a) => a.kind !== "Savings")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </label>
              {posting.goal && (
                <label>
                  To savings
                  <select name="destination" required>
                    {s.accounts
                      .filter(
                        (a) =>
                          a.kind === "Savings" &&
                          (!s.goals.find((g) => g.name === posting.goal)
                            ?.reserve ||
                            s.goals.find((g) => g.name === posting.goal)
                              ?.reserve === a.id),
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label className="tick">
                <input type="checkbox" name="settle" value="yes" />
                Mark complete
              </label>
              <button className="primary">
                {posting.line ? "Confirm deposit" : "Transfer to savings"}
              </button>
            </form>
          )}
          {candidates.length > 0 && (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await save(
                    {
                      ...(Object.fromEntries(
                        new FormData(e.currentTarget),
                      ) as Fields),
                      action: "linkPlan",
                      item: posting.id,
                    },
                    "Linked",
                  )
                )
                  pay(undefined);
              }}
            >
              <label>
                Link an existing transaction
                <select name="entry">
                  {candidates.map((h) => (
                    <option key={h.id} value={h.id}>
                      {shortDate(h.day)} · {h.memo || h.tags} · {money(h.value)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Portion · MWK (blank for full amount)
                <input inputMode="decimal" name="part" />
              </label>
              <label className="tick">
                <input type="checkbox" name="settle" value="yes" />
                Mark fully paid
              </label>
              <button className="button">Link transaction</button>
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}
export function Derived({ s, page }: { s: State; page: string }) {
  const fy = Number(s.year),
    [year, setYear] = useState(fy);
  const months = Array.from({ length: 12 }, (_, n) =>
    shiftMonth(year - 1 + "-12-25", n),
  );
  const weekly = page === "week";
  const periods = weekly
    ? weeks(s.date, "0").map((w) => ({
        start: w.start,
        end: datePlus(w.start, w.days),
        name:
          shortDate(w.start) + " – " + shortDate(datePlus(w.start, w.days - 1)),
      }))
    : page === "quarter"
      ? [0, 3, 6, 9].map((n) => ({
          start: months[n],
          end: shiftMonth(months[n], 3),
          name: "Q" + (1 + n / 3) + " · " + shortDate(months[n]),
        }))
      : months.map((m) => ({
          start: m,
          end: shiftMonth(m, 1),
          name: monthName(shiftMonth(m, 1)),
        }));
  const items = s.items.filter((i) => !weekly || i.start === s.start);
  const entries = journals(s.history);
  return (
    <section className="card stack">
      <Heading
        title={
          weekly
            ? "Weekly plan"
            : page === "year"
              ? "Financial year"
              : "Quarterly plan"
        }
      />
      {!weekly && (
        <select
          aria-label="Financial year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {[fy - 1, fy, fy + 1, fy + 2].map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      )}
      {!weekly && (
        <>
          <Pair
            name="Annual expenses"
            value={full(
              sum(
                items
                  .filter(
                    (i) =>
                      i.category &&
                      i.start >= months[0] &&
                      i.start < shiftMonth(months[0], 12),
                  )
                  .map((i) => i.planned),
              ),
            )}
          />
          <Pair
            name="Annual income"
            value={full(
              sum(
                items
                  .filter(
                    (i) =>
                      i.line &&
                      i.start >= months[0] &&
                      i.start < shiftMonth(months[0], 12),
                  )
                  .map((i) => i.planned),
              ),
            )}
          />
        </>
      )}
      {periods.map((w) => {
        const within = (d: string) => d >= w.start && d < w.end;
        const planned = (kind: string) =>
          sum(
            items
              .filter((i) =>
                kind === "expense"
                  ? i.category
                  : i.kind === kind && (kind !== "saving" || i.confirmed),
              )
              .map((i) =>
                weekly && !i.due && i.kind === "flexible"
                  ? weeks(s.date, i.planned).find((x) => x.start === w.start)!
                      .limit
                  : within(weekly ? i.due || "" : i.start)
                    ? i.planned
                    : "0",
              ),
          );
        const parts = entries
          .filter((e) => within(e.attributed))
          .flatMap((h) => h.parts);
        return (
          <div key={w.start}>
            <h3>{w.name}</h3>
            <Pair
              name="Income · planned / received"
              value={
                money(planned("income")) +
                " / " +
                money(
                  sum(parts.filter((p) => p.line).map((p) => p.value)).neg(),
                )
              }
            />
            <Pair
              name="Expenses · planned / spent"
              value={
                money(planned("expense")) +
                " / " +
                money(sum(parts.filter((p) => p.category).map((p) => p.value)))
              }
            />
            <Pair
              name="Savings · confirmed / net"
              value={
                money(planned("saving")) +
                " / " +
                money(sum(parts.filter((p) => p.goal).map((p) => p.value)))
              }
            />
          </div>
        );
      })}
      {weekly &&
        items
          .filter((i) => !i.due && i.kind !== "flexible")
          .map((i) => (
            <Pair
              key={i.id}
              name={"Undated · " + i.title}
              value={full(i.planned)}
            />
          ))}
      <Link to="budget">Edit monthly worksheet</Link>
    </section>
  );
}
