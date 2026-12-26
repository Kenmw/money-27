import { useState, type ReactNode } from "react";
export type LedgerData = {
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
      {input("memo", "Source or note", "text", false)}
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
      {box("New category", "category", input("name", "Category name"))}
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
