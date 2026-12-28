import { Decimal as D } from "decimal.js";
import { Icon } from "./icons.tsx";
import { Rate, IncomeCard } from "./IncomeCard.tsx";
import { Transfer, Transactions } from "./Ledger.tsx";
import {
  full,
  money,
  totals,
  group,
  journals,
  sum,
  percent,
  shortDate,
  periodName,
  monthName,
} from "./finance.ts";
import type { Editor } from "./model.ts";
import {
  Link,
  go,
  back,
  Heading,
  Amount,
  AccountField,
  Input,
  Meter,
  Dialog,
  Pair,
  SymbolIcon,
  Blank,
} from "./ui.tsx";

export function Goals({
  s,
  route,
  form,
  closed,
}: Editor & { closed: boolean }) {
  const { saved } = totals(s),
    monthly = sum(s.goals.map((g) => g.monthly)),
    target = sum(s.goals.map((g) => g.target)),
    balance = sum(s.goals.map((g) => g.saved));
  const selected = s.goals.find((g) => g.id === route[1]);
  const projection = selected
    ? new Date(
        Date.UTC(
          Number(s.end.slice(0, 4)),
          Number(s.end.slice(5, 7)) - 1 + Number(selected.months),
          1,
        ),
      )
    : undefined;
  const contributions = journals(s.history).filter(
    (h) => group(h) && h.attributed >= s.start && h.attributed < s.end,
  );
  return (
    <div className="stack">
      <div className="grid">
        <section className="hero card">
          <span className="hero-label">Total in goals</span>
          <span className="hero-amount long">
            <span>MWK</span> {money(balance)}
          </span>
          <span className="hero-note">
            <Icon name="Target" size={16} />
            {target.isZero()
              ? "Start with an emergency fund"
              : percent(balance, target) + "% of all goals"}
          </span>
        </section>
        <section className="card goal-stats">
          <Heading title={closed ? "At close" : "This month"}>
            <Rate s={s} />
          </Heading>
          <div>
            <span className="muted">Net contributions</span>
            <h2>{full(saved)}</h2>
          </div>
          <Meter value={saved} max={monthly} />
          <div className="row">
            <span className="muted">Monthly goal</span>
            <b>{full(monthly)}</b>
          </div>
        </section>
      </div>
      {!closed && (
        <div className="actions">
          <button className="primary" onClick={() => go("goals/new")}>
            <Icon name="Plus" />
            New goal
          </button>
          <Link to="accounts/transfer">Transfer money</Link>
        </div>
      )}
      {s.goals.length ? (
        <div className="goal-list">
          {s.goals.map((g, i) => (
            <button
              key={g.id}
              className="card goal"
              onClick={() => go("goals/" + g.id)}
            >
              <span className="row">
                <SymbolIcon
                  name={
                    i % 3 === 0
                      ? "ShieldCheck"
                      : i % 3 === 1
                        ? "Target"
                        : "PiggyBank"
                  }
                  tone={["green", "blue", "purple"][i % 3]}
                />
                <Icon name="ArrowUpRight" size={18} />
              </span>
              <span className="goal-name">{g.name}</span>
              <span className="muted">Target · {shortDate(g.due, true)}</span>
              <span className="row">
                <strong>{full(g.saved)}</strong>
                <b>{percent(g.saved, g.target)}%</b>
              </span>
              <Meter value={g.saved} max={g.target} />
              <span className="muted">
                {new D(g.saved).gte(g.target)
                  ? "Target reached"
                  : full(new D(g.target).minus(g.saved)) + " to go"}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <section className="card">
          <Blank>
            Set a goal, then transfer funds into a Savings account to track it.
          </Blank>
        </section>
      )}
      <div className="grid">
        <section className="card recent">
          <Heading title="Contributions">
            <Link to="activity">Activity</Link>
          </Heading>
          <Transactions entries={contributions.slice(0, 6)} s={s} />
        </section>
        <IncomeCard s={s} />
      </div>
      {!closed && route[1] === "new" && (
        <Dialog title="Create a goal" close={() => back("goals")}>
          {form(
            "goal",
            <>
              <Input
                name="name"
                label="Goal name"
                value={s.goals.length ? "" : "Emergency fund"}
              />
              <Amount name="target" label="Target · MWK" />
              <Amount name="monthly" label="Monthly contribution · MWK" />
              <Input name="due" type="date" label="Due date" />
              <label>
                Savings account
                <select name="reserve" defaultValue="">
                  <option value="">Choose on each transfer</option>
                  {s.accounts
                    .filter((a) => a.kind === "Savings")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </label>
              <p>
                Link an account to keep all contributions and withdrawals for
                this goal in one place.
              </p>
            </>,
            "Create goal",
          )}
        </Dialog>
      )}
      {selected &&
        (route[2] === "move" && !closed ? (
          <Transfer s={s} form={form} goal={selected.name} />
        ) : (
          <Dialog title={selected.name} close={() => back("goals")}>
            <div className="highlight">
              <span>Saved so far</span>
              <h2>{full(selected.saved)}</h2>
              <Meter value={selected.saved} max={selected.target} />
            </div>
            <Pair name="Target" value={full(selected.target)} />
            <Pair name="Due" value={shortDate(selected.due, true)} />
            {selected.reserve && (
              <Pair
                name="Savings account"
                value={s.accounts.find((a) => a.id === selected.reserve)?.name}
              />
            )}
            <Pair name="Monthly contribution" value={full(selected.monthly)} />
            <Pair
              name="Still to save"
              value={full(
                D.max(0, new D(selected.target).minus(selected.saved)),
              )}
              cls="total"
            />
            {!closed && (
              <>
                <p className="explanation">
                  {Number(selected.months) > 0
                    ? selected.months +
                      " monthly contributions left at the planned rate."
                    : "You reached your target."}
                </p>
                {Number(selected.months) > 0 &&
                  projection &&
                  projection.getUTCFullYear() < 10000 && (
                    <Pair
                      name="Projected finish from next month"
                      value={monthName(projection.toISOString())}
                    />
                  )}
                <button
                  className="primary wide"
                  onClick={() => go("goals/" + selected.id + "/move")}
                >
                  Contribute or withdraw
                </button>
              </>
            )}
            <h3 className="subheading">This period</h3>
            <Transactions
              entries={contributions.filter((h) => group(h) === selected.name)}
              s={s}
            />
          </Dialog>
        ))}
    </div>
  );
}

export function Income({
  s,
  route,
  form,
  closed,
}: Editor & { closed: boolean }) {
  const amounts = totals(s);
  const selected = route[1] === "line" ? s.income[Number(route[2])] : undefined;
  const line = (
    <label>
      Income line
      <select name="line">
        <optgroup label="Employment">
          <option>Salary</option>
          <option>Allowances</option>
        </optgroup>
        <option>Hustles</option>
        <option>Other</option>
      </select>
    </label>
  );
  const inputDate = (
    <>
      <Input
        name="date"
        label="Cash received"
        value={s.date}
        max={s.date}
        type="date"
      />
      <Input
        name="attribution"
        label="Budget date for late pay (optional)"
        max={s.date}
        type="date"
        optional
      />
    </>
  );
  const pay = s.recurring.find((r) => r.id === route[2]);
  const max = D.max(1, ...s.income.flatMap((i) => [i.expected, i.received]));
  return (
    <div className="stack">
      {!closed && (
        <div className="actions">
          <button className="primary" onClick={() => go("income/confirm")}>
            Confirm income
          </button>
          <Link to="income/forecast">Update forecast</Link>
          <Link to="income/recurring">Recurring pay</Link>
        </div>
      )}
      <div className="grid">
        <section className="card">
          <Heading title="Expected vs received" />
          <p className="muted">{periodName(s.start, s.end)}</p>
          {s.income.map((i) => (
            <div className="flow-row" key={i.line}>
              <div className="row">
                <b>
                  {["Salary", "Allowances"].includes(i.line)
                    ? "Employment · "
                    : ""}
                  {i.line}
                </b>
                <span>
                  {money(i.expected)} / {money(i.received)}
                </span>
              </div>
              <Meter value={i.expected} max={max} tone="bluebar" />
              <Meter value={i.received} max={max} />
            </div>
          ))}
          <Pair name="Expected" value={full(amounts.expected)} />
          <Pair name="Confirmed" value={full(amounts.received)} cls="total" />
        </section>
        <section className="card">
          <Heading title="Deposits" />
          <Transactions
            entries={journals(s.history).filter(
              (h) =>
                h.parts.some((p) => p.line) &&
                h.attributed >= s.start &&
                h.attributed < s.end,
            )}
            s={s}
          />
        </section>
      </div>
      {!closed && (
        <section className="card">
          <Heading title="Recurring pay" />
          {s.recurring.length ? (
            s.recurring.map((r) => (
              <details key={r.id}>
                <summary>
                  {r.memo} · {r.line} ·{" "}
                  {r.confirmed ? "Confirmed" : "Awaiting confirmation"}
                </summary>
                {!r.confirmed && (
                  <Link to={"income/confirm/" + r.id}>Confirm deposit</Link>
                )}
                {form(
                  "pause",
                  <input type="hidden" name="template" value={r.id} />,
                  "Stop reminders",
                )}
              </details>
            ))
          ) : (
            <p className="explanation">
              Prepare regular deposits here. Only confirmed income increases
              cash.
            </p>
          )}
        </section>
      )}
      {selected && (
        <Dialog title={selected.line} close={() => back("income")}>
          <Pair name="Expected" value={full(selected.expected)} />
          <Pair name="Received" value={full(selected.received)} />
          <h3 className="subheading">Deposits and reversals</h3>
          <Transactions
            s={s}
            entries={journals(s.history).filter(
              (h) =>
                h.parts.some((p) => p.line === selected.line) &&
                h.attributed >= s.start &&
                h.attributed < s.end,
            )}
          />
        </Dialog>
      )}
      {!closed && route[1] === "forecast" && (
        <Dialog title="Update forecast" close={() => back("income")}>
          {form(
            "forecast",
            <>
              {line}
              <Amount name="expected" label="Monthly expectation · MWK" />
            </>,
            "Update forecast",
          )}
        </Dialog>
      )}
      {!closed && route[1] === "recurring" && (
        <Dialog title="Recurring pay" close={() => back("income")}>
          {form(
            "recurring",
            <>
              {line}
              <AccountField s={s} label="Deposit to" />
              <Amount name="cost" label="Usual amount · MWK" />
              <Input name="memo" label="Source" />
            </>,
            "Prepare recurring pay",
          )}
        </Dialog>
      )}
      {!closed && route[1] === "confirm" && (
        <Dialog title="Confirm income" close={() => back("income")}>
          <datalist id="sources">
            {Array.from(
              new Set(
                s.history
                  .filter((h) => h.kind === "income" && h.memo)
                  .map((h) => h.memo),
              ),
            ).map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {form(
            "income",
            <>
              {pay ? (
                <>
                  <b>
                    {pay.memo} · {pay.line}
                  </b>
                  {Object.entries({
                    template: pay.id,
                    line: pay.line,
                    account: pay.account,
                    memo: pay.memo,
                  }).map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                  ))}
                </>
              ) : (
                <>
                  {line}
                  <AccountField s={s} />
                  <label>
                    Source or note
                    <input name="memo" list="sources" />
                  </label>
                </>
              )}
              <Amount
                name="cost"
                label="Received amount · MWK"
                value={pay?.cost}
              />
              {inputDate}
            </>,
            "Confirm deposit",
          )}
        </Dialog>
      )}
    </div>
  );
}
