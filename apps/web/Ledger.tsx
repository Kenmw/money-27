import { Decimal } from "decimal.js";
import { useState, type ReactNode } from "react";
export type LedgerData = {
  recurring: {
    id: string;
    memo: string;
    line: string;
    cost: string;
    account: string;
    confirmed: boolean;
  }[];
  rows: {
    name: string;
    label: string;
    parent: string | null;
    archived: boolean;
    childBalance: string;
    planned: string | null;
    actual: string;
    remaining: string;
  }[];
  trends: {
    start: string;
    ending: string;
    income: string;
    expenses: string;
    worth: string;
  }[];
  accounts: { id: string; name: string; balance: string; kind: string }[];
  cards: { name: string; account: string }[];
  history: {
    id: string;
    kind: string;
    day: string;
    memo: string;
    name: string;
    value: string;
    tags: string;
    photo: boolean;
    reversible: boolean;
    currency: string;
    original: string;
    rate: string;
  }[];
  income: { line: string; expected: string; received: string }[];
  goals: {
    name: string;
    due: string;
    monthly: string;
    target: string;
    saved: string;
    net: string;
    months: string;
  }[];
};
export type Form = (
  action: string,
  children: ReactNode,
  label: string,
) => ReactNode;
export function Ledger({
  s,
  form,
  category,
}: {
  s: LedgerData & { date: string };
  form: Form;
  category: ReactNode;
}) {
  const [month, selectMonth] = useState(0);
  const metric = s.trends[month];
  const [q, search] = useState("");
  const account = (name: string, label: string) => (
    <label>
      {label}
      <select name={name}>
        {s.accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.kind}
          </option>
        ))}
      </select>
    </label>
  );
  const input = (
    name: string,
    label: string,
    type = "text",
    required = true,
    value = "",
  ) => (
    <label>
      {label}
      <input name={name} type={type} required={required} defaultValue={value} />
    </label>
  );
  const line = (
    <label>
      Income line
      <select name="line">
        {s.income.map((i) => (
          <option key={i.line}>{i.line}</option>
        ))}
      </select>
    </label>
  );
  const base = (
    <>
      {account("account", "Account")}
      {input("cost", "Amount in MWK")}
      {input("date", "Date", "date", true, s.date)}
      <label>
        Source or note
        <input name="memo" list="sources" />
      </label>
    </>
  );
  const box = (title: string, action: string, fields: ReactNode) => (
    <details>
      <summary>{title}</summary>
      {form(action, fields, title)}
    </details>
  );
  return (
    <section>
      <datalist id="sources">
        {[
          ...new Set(
            s.history
              .filter((h) => h.kind === "income" && h.memo)
              .map((h) => h.memo),
          ),
        ].map((n) => (
          <option key={n}>{n}</option>
        ))}
      </datalist>
      <h2>Income & savings</h2>
      <table>
        <thead>
          <tr>
            <th>Income</th>
            <th>Expected</th>
            <th>Received</th>
          </tr>
        </thead>
        <tbody>
          {s.income.map((i) => (
            <tr key={i.line}>
              <td>{i.line}</td>
              <td>{i.expected}</td>
              <td>{i.received}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {box(
        "Confirm income",
        "income",
        <>
          {line}
          {base}
          {input(
            "attribution",
            "Budget date for late pay (optional)",
            "date",
            false,
          )}
        </>,
      )}
      {box(
        "Update forecast",
        "forecast",
        <>
          {line}
          {input("expected", "Monthly expectation")}
        </>,
      )}
      {box(
        "Prepare recurring pay",
        "recurring",
        <>
          {line}
          {account("account", "Deposit to")}
          {input("cost", "Usual amount")}
          {input("memo", "Source")}
        </>,
      )}
      {s.recurring.map((r) => (
        <details key={r.id}>
          <summary>
            {r.memo} · {r.line} ·{" "}
            {r.confirmed ? "Confirmed" : "Awaiting confirmation"}
          </summary>
          {!r.confirmed &&
            form(
              "income",
              <>
                {Object.entries({
                  template: r.id,
                  line: r.line,
                  account: r.account,
                  memo: r.memo,
                }).map(([name, value]) => (
                  <input key={name} type="hidden" name={name} value={value} />
                ))}
                {input("cost", "Received amount", "text", true, r.cost)}
                {input("date", "Received on", "date", true, s.date)}
                {input("attribution", "Budget date", "date", true, s.date)}
              </>,
              "Confirm deposit",
            )}
          {form(
            "pause",
            <input type="hidden" name="template" value={r.id} />,
            "Stop reminders",
          )}
        </details>
      ))}
      {s.goals.map((g) => (
        <p key={g.name}>
          <strong>{g.name}</strong> · {g.saved} of {g.target} · {g.months}{" "}
          months at {g.monthly}/month · due {g.due}
        </p>
      ))}
      {box(
        "Add savings goal",
        "goal",
        <>
          {input("name", "Goal name")}
          {input("target", "Target")}
          {input("monthly", "Monthly contribution")}
          {input("due", "Due date", "date")}
        </>,
      )}
      {box(
        "Transfer funds",
        "transfer",
        <>
          {base}
          {account("destination", "Destination")}
          {input("fee", "Bank fee", "text", false, "0")}
          <label>
            Savings goal
            <select name="goal">
              <option value="">None</option>
              {s.goals.map((g) => (
                <option key={g.name}>{g.name}</option>
              ))}
            </select>
          </label>
          <label>
            <input name="withdraw" type="checkbox" />
            Withdrawal from goal
          </label>
        </>,
      )}
      {box(
        "Record refund",
        "refund",
        <>
          {base}
          {category}
          {input(
            "attribution",
            "Original purchase date for correction (optional)",
            "date",
            false,
          )}
        </>,
      )}
      {box(
        "Link debit card",
        "card",
        <>
          {input("name", "Card nickname only")}
          {account("account", "Linked account")}
        </>,
      )}
      {box(
        "New category",
        "category",
        <>
          {input("name", "Category name")}
          <label>
            Parent
            <select name="parent">
              <option value="">Top level</option>
              {s.rows
                .filter((r) => !r.parent && !r.archived)
                .map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.label}
                  </option>
                ))}
            </select>
          </label>
        </>,
      )}
      {box(
        "Edit category",
        "editCategory",
        <>
          <label>
            Category
            <select name="category">
              {s.rows.map((r) => (
                <option value={r.name} key={r.name}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {input("label", "Display name")}
          {input("position", "Display order", "number", true, "0")}
          <label>
            <input type="checkbox" name="archived" />
            Archive
          </label>
        </>,
      )}
      <h2>Financial history</h2>
      <label>
        Financial month
        <select
          value={month}
          onChange={(e) => selectMonth(Number(e.target.value))}
        >
          {s.trends.map((t, i) => (
            <option value={i} key={t.start}>
              {t.ending.slice(0, 7)}
            </option>
          ))}
        </select>
      </label>
      <p>
        Income {metric.income} · Spending {metric.expenses} · Net worth{" "}
        {metric.worth}
      </p>
      <p>
        Previous month spending {s.trends[month + 1]?.expenses ?? "unavailable"}{" "}
        · Fiscal YTD spending{" "}
        {Decimal.sum(
          0,
          ...s.trends
            .slice(month)
            .filter((t) => t.ending.slice(0, 4) === metric.ending.slice(0, 4))
            .map((t) => t.expenses),
        ).toFixed(2)}
      </p>
      <details>
        <summary>Monthly trend</summary>
        {s.trends.map((t) => (
          <p key={t.start}>
            {t.ending.slice(0, 7)} · {t.expenses}
            <br />
            <progress
              aria-label={t.start}
              max={Decimal.max(
                1,
                ...s.trends.map((t) => t.expenses),
              ).toString()}
              value={Decimal.max(0, t.expenses).toString()}
            />
          </p>
        ))}
      </details>
      <details>
        <summary>Account movements in this month</summary>
        {s.history
          .filter((h) => h.day >= metric.start && h.day < metric.ending)
          .map((h, i) => (
            <p key={i}>
              {h.day} · {h.name} · {h.tags || h.kind} · {h.value}
            </p>
          ))}{" "}
      </details>
      {null}
      <h2>Activity</h2>
      <input
        type="search"
        placeholder="Search activity"
        aria-label="Search activity"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {s.history
        .filter((h) =>
          [h.kind, h.memo, h.day, h.name, h.tags]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
        )
        .map((h, i) => (
          <details key={i}>
            <summary>
              {new Date(h.day).toLocaleDateString("en-GB", {
                timeZone: "UTC",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}{" "}
              · {h.tags || h.kind} · {h.value}
            </summary>
            {h.name} · {h.memo} · {h.original} {h.currency} × {h.rate}
            {h.photo && <a href={"/receipt/" + h.id}> Download receipt</a>}
            {h.reversible &&
              form(
                "reverse",
                <input type="hidden" name="entry" value={h.id} />,
                "Reverse entire transaction",
              )}
          </details>
        ))}
    </section>
  );
}
