import type { ReactNode } from "react";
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
    id: string;
    fixed: boolean;
    position: number;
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
    tags: string | null;
    account: string;
    attributed: string;
    goal: string | null;
    reversal: string | null;
    parts: {
      account: string | null;
      category: string | null;
      line: string | null;
      goal: string | null;
      value: string;
    }[];
    items: import("../../packages/domain/items.ts").Item[] | null;
    photo: boolean;
    reversible: boolean;
    currency: string;
    original: string;
    rate: string;
  }[];
  income: { line: string; expected: string; received: string }[];
  goals: {
    id: string;
    reserve: string | null;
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
import { useState } from "react";
import { Decimal as D } from "decimal.js";
import type { State, Entry } from "./model.ts";
import {
  CategoryIcon,
  SymbolIcon,
  Choice,
  Heading,
  Blank,
  Dialog,
  Pair,
  AccountField,
  Amount,
  Input,
  CategoryField,
  Link,
  go,
  back,
} from "./ui.tsx";
import {
  totals,
  shortDate,
  full,
  money,
  journals,
  group,
  related,
  sum,
} from "./finance.ts";
import { Icon } from "./icons.tsx";

function nameOf(h: Entry) {
  return (
    h.memo ||
    group(h) ||
    h.tags ||
    (h.kind === "Opening"
      ? "Opening balance"
      : h.kind[0].toUpperCase() + h.kind.slice(1))
  );
}
function labelOf(h: Entry) {
  return h.kind === "transfer"
    ? "Transfer"
    : h.kind === "reverse"
      ? "Reversal"
      : h.tags || h.kind;
}
export function Transactions({
  s,
  entries,
  extended = false,
  onSelect,
}: {
  s: State;
  entries: Entry[];
  extended?: boolean;
  onSelect?: (entry: Entry) => void;
}) {
  if (!entries.length) return <Blank>No matching activity yet.</Blank>;
  return (
    <div className="transaction-list">
      {entries.map((h) => {
        const transfer = h.kind === "transfer";
        const target = transfer
          ? s.accounts.find(
              (a) =>
                a.id ===
                h.parts.find((p) => p.account && new D(p.value).gt(0))?.account,
            )?.name
          : "";
        const amount = transfer ? h.original : h.value;
        return (
          <button
            type="button"
            key={h.id}
            className={"transaction" + (extended ? " extended" : "")}
            onClick={() => (onSelect ? onSelect(h) : go("activity/" + h.id))}
          >
            <CategoryIcon
              name={group(h) ? "Savings" : h.tags?.split(", ")[0] || h.kind}
            />
            <span className="transaction-name">
              <b>
                {nameOf(h)}
                {h.photo && <Icon name="Paperclip" size={13} />}
              </b>
              <small>
                {labelOf(h)}
                <span className="phone-detail"> · {shortDate(h.day)}</span>
              </small>
            </span>
            <span className="desktop-info">
              {h.name}
              {target ? " → " + target : ""}
            </span>
            <span className="desktop-info">{shortDate(h.day)}</span>
            <span
              className={
                "amount " + (!transfer && new D(amount).gt(0) ? "positive" : "")
              }
            >
              {transfer ? "↔ " : new D(amount).gt(0) ? "+" : ""}
              {money(amount)}
            </span>
            {extended && <Icon name="ChevronRight" size={16} />}
          </button>
        );
      })}
    </div>
  );
}
export function Refund({ s, form, h }: { s: State; form: Form; h?: Entry }) {
  return (
    <Dialog title="Record refund" close={() => back("activity")}>
      {form(
        "refund",
        <>
          <AccountField s={s} value={h?.account} />
          <Amount
            name="cost"
            label="Refund amount · MWK"
            value={h ? new D(h.value).abs().toFixed(2) : ""}
          />
          <CategoryField
            s={s}
            value={h?.parts.find((p) => p.category)?.category || undefined}
            all
          />
          <Input
            type="date"
            label="Cash received"
            name="date"
            value={s.date}
            max={s.date}
          />
          <Input
            type="date"
            label="Original purchase date for correction (optional)"
            name="attribution"
            optional
            max={s.date}
          />
          <Input label="Note" name="memo" optional value={h?.memo} />
          <p>
            Leave the original date blank to credit this month. A locked period
            needs reopening first.
          </p>
        </>,
        "Save refund",
      )}
    </Dialog>
  );
}
export function TransactionDetail({
  s,
  h,
  form,
  mode,
}: {
  s: State;
  h: Entry;
  form: Form;
  mode?: string;
}) {
  if (mode === "refund") return <Refund {...{ s, h, form }} />;
  const refund = h.kind === "expense" && h.reversible;
  return (
    <Dialog
      title={mode === "correct" ? "Reverse transaction" : "Transaction details"}
      close={() => back("activity")}
    >
      <h3>{nameOf(h)}</h3>
      <Pair name={labelOf(h)} value={shortDate(h.day, true)} />
      {h.day !== h.attributed && (
        <Pair name="Budget date" value={shortDate(h.attributed, true)} />
      )}
      {h.parts.map((p, i) => (
        <Pair
          key={i}
          name={
            p.account
              ? s.accounts.find((a) => a.id === p.account)?.name || "Account"
              : p.category || p.line || "Balancing entry"
          }
          value={full(p.line ? new D(p.value).neg() : p.value)}
        />
      ))}
      {group(h) && <Pair name="Goal" value={group(h)} />}
      {h.currency && h.currency !== "MWK" && (
        <Pair
          name={"Original · " + h.currency}
          value={money(h.original) + " × " + new D(h.rate).toString()}
        />
      )}
      {h.items?.map((v, i) => (
        <Pair
          key={i}
          name={v.name + " · " + v.quantity + " × " + money(v.price)}
          value={full(v.total)}
        />
      ))}
      {h.photo && (
        <a className="button wide" href={"/receipt/" + h.id}>
          <Icon name="Paperclip" /> Download receipt
        </a>
      )}
      {h.reversal && (
        <Link to={"activity/" + h.reversal}>Original transaction</Link>
      )}
      {mode === "correct" && h.reversible ? (
        <>
          <p className="explanation">
            This posts the opposite of every movement above, including fees. The
            original stays in Activity. Enter any replacement separately after
            the reversal.
          </p>
          {form(
            "reverse",
            <input type="hidden" name="entry" value={h.id} />,
            "Reverse entire transaction",
          )}
        </>
      ) : (
        <div className="stack">
          {refund && (
            <Link to={"activity/" + h.id + "/refund"}>Record refund</Link>
          )}
          {h.reversible ? (
            <Link to={"activity/" + h.id + "/correct"}>Correct or reverse</Link>
          ) : (
            h.kind !== "Opening" && !h.reversal && <p>Already reversed</p>
          )}
          {s.rows
            .filter((r) => h.parts.some((p) => p.category === r.name))
            .map((r) => (
              <Link key={r.id} to={"budget/category/" + r.id}>
                View {r.label}
              </Link>
            ))}
        </div>
      )}
    </Dialog>
  );
}
export function Ledger({
  s,
  current,
  route,
  form,
}: {
  s: State;
  current: State;
  route: string[];
  form: Form;
}) {
  const { received, spent, saved } = totals(s);
  const [q, search] = useState(""),
    [type, setType] = useState("All"),
    [account, pick] = useState(""),
    [category, setCategory] = useState(""),
    [index, page] = useState(0),
    [all, setAll] = useState(false);
  const receipts = route[1] === "receipts";
  const filter = receipts ? "Receipts" : type;
  const entries = journals(s.history);
  const chosen = entries.find((h) => h.id === route[1]);
  const row = s.rows.find((r) => r.id === category);
  const data = entries.filter(
    (h) =>
      (all || (h.day >= s.start && h.day < s.end)) &&
      (!account || h.parts.some((p) => p.account === account)) &&
      (!row || related(h, row, s.rows)) &&
      (filter === "All" ||
        (filter === "Receipts" && h.photo) ||
        (filter === "Savings" && group(h)) ||
        (filter === "Expenses" && h.kind === "expense") ||
        (filter === "Income" && h.kind === "income") ||
        (filter === "Transfers" && h.kind === "transfer") ||
        (filter === "Refunds" && h.kind === "refund")) &&
      [
        h.memo,
        h.tags,
        h.kind,
        h.day,
        h.name,
        h.original,
        group(h),
        ...h.parts.map((p) => s.accounts.find((a) => a.id === p.account)?.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  const last = Math.max(0, Math.ceil(data.length / 8) - 1),
    pos = Math.min(index, last);
  function choose(t: string) {
    setType(t);
    page(0);
    if (receipts && t !== "Receipts") go("activity", true);
  }
  return (
    <div className="stack">
      <div className="card metrics">
        {(
          [
            ["ArrowDownLeft", "green", "Income", received],
            ["ArrowUpRight", "blue", "Expenses", spent],
            ["PiggyBank", "purple", "Savings", saved],
          ] as const
        ).map(([icon, color, name, v]) => (
          <button
            key={name}
            className={"stat " + (filter === name ? "is-selected" : "")}
            onClick={() => choose(name)}
          >
            <SymbolIcon name={icon} tone={color} />
            <span>
              <small>{name === "Savings" ? "Saved" : name}</small>
              <strong>
                <span>MWK </span>
                {money(v)}
              </strong>
            </span>
          </button>
        ))}
      </div>
      <section className="card ledger">
        <Heading title={receipts ? "Receipt library" : "Transactions"}>
          <Link to="activity/refund">Refund</Link>
        </Heading>
        <div className="actions filter-fields">
          <select
            className="button"
            aria-label="Filter account"
            value={account}
            onChange={(e) => {
              pick(e.target.value);
              page(0);
            }}
          >
            <option value="">All accounts</option>
            {s.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            className="button"
            aria-label="Filter category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              page(0);
            }}
          >
            <option value="">All categories</option>
            {s.rows.map((r) => (
              <option value={r.id} key={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            className="button"
            onClick={() => {
              setAll(!all);
              page(0);
            }}
            aria-pressed={all}
          >
            {all ? "All dates" : "Selected month"}
          </button>
        </div>
        <div className="toolbar row">
          <div className="pills">
            {[
              "All",
              "Expenses",
              "Income",
              "Savings",
              "Transfers",
              "Refunds",
              "Receipts",
            ].map((key) => (
              <button
                key={key}
                onClick={() => choose(key)}
                aria-pressed={filter === key}
              >
                {key}
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="Search" size={17} />
            <input
              type="search"
              aria-label="Search activity"
              placeholder="Search activity"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                page(0);
              }}
            />
          </label>
        </div>
        <div className="transaction extended columns">
          <span>Transaction</span>
          <span>Account</span>
          <span>Date</span>
          <span>Amount (MWK)</span>
        </div>
        <Transactions
          s={s}
          entries={data.slice(pos * 8, pos * 8 + 8)}
          extended
        />
        <div className="row pagination">
          <span>
            {data.length
              ? pos * 8 +
                1 +
                "–" +
                Math.min(data.length, pos * 8 + 8) +
                " of " +
                data.length
              : "No results"}
          </span>
          <div className="buttons">
            <button
              onClick={() => {
                setAll(false);
                search("");
                choose("All");
                pick("");
                setCategory("");
              }}
            >
              Clear filters
            </button>
            <button
              disabled={!pos}
              aria-label="Previous page"
              onClick={() => page(pos - 1)}
            >
              <Icon name="ChevronLeft" />
            </button>
            <span>
              {pos + 1} / {last + 1}
            </span>
            <button
              disabled={pos === last}
              aria-label="Next page"
              onClick={() => page(pos + 1)}
            >
              <Icon name="ChevronRight" />
            </button>
          </div>
        </div>
        <p className="explanation">
          The totals above use the selected financial month and budget dates.
          Activity uses cash dates. Open a transfer to see both accounts and any
          fee.
        </p>
      </section>
      {chosen ? (
        <TransactionDetail s={current} h={chosen} form={form} mode={route[2]} />
      ) : route[1] === "refund" ? (
        <Refund s={current} form={form} />
      ) : route[1] && !receipts ? (
        <Blank>
          Transaction unavailable. <Link to="activity">All activity</Link>
        </Blank>
      ) : null}
    </div>
  );
}
export function Accounts({
  s,
  route,
  form,
  accountForm,
  closed,
}: {
  s: State;
  route: string[];
  form: Form;
  accountForm: ReactNode;
  closed: boolean;
}) {
  const selected = s.accounts.find((a) => a.id === route[1]);
  const byAccount = selected
    ? s.history.filter(
        (h) => h.account === selected.id && h.day >= s.start && h.day < s.end,
      )
    : [];
  const ids = new Set<string>();
  const entries = byAccount
    .filter((h) => {
      if (ids.has(h.id)) return false;
      ids.add(h.id);
      return true;
    })
    .map((h) => ({
      ...h,
      value: sum(
        byAccount.filter((r) => r.id === h.id).map((r) => r.value),
      ).toFixed(2),
    }));
  return (
    <div className="stack">
      <section className="card">
        <Heading title={closed ? "Balances at close" : "Account balances"}>
          {!closed && <Link to="accounts/new">Add account</Link>}
        </Heading>
        {s.accounts.map((a) => (
          <Choice
            key={a.id}
            name={a.name}
            detail={a.kind + " · " + full(a.balance)}
            onClick={() => go("accounts/" + a.id)}
          >
            <CategoryIcon name={a.kind} />
          </Choice>
        ))}
        <Pair
          name="Total assets"
          value={full(sum(s.accounts.map((a) => a.balance)))}
          cls="total"
        />
        <div className="actions">
          {!closed && (
            <>
              <button
                className="primary"
                onClick={() => go("accounts/transfer")}
              >
                Transfer money
              </button>
              <Link to="accounts/card">Link debit card</Link>
            </>
          )}
          <Link to="reports/net-worth">Net worth</Link>
        </div>
      </section>
      {s.cards.length > 0 && (
        <section className="card">
          <h2>Linked debit cards</h2>
          {s.cards.map((c) => (
            <Pair
              key={c.name}
              name={c.name}
              value={s.accounts.find((a) => a.id === c.account)?.name}
            />
          ))}
        </section>
      )}
      {selected && (
        <section className="card">
          <Heading title={selected.name}>
            <Link to="accounts">All accounts</Link>
          </Heading>
          <Pair
            name="Balance at start"
            value={full(
              new D(selected.balance).minus(sum(byAccount.map((h) => h.value))),
            )}
          />
          <Pair
            name="Movements"
            value={full(sum(byAccount.map((h) => h.value)))}
          />
          <Pair name="Balance" value={full(selected.balance)} cls="total" />
          <Transactions entries={entries} s={s} />
        </section>
      )}
      {!closed && route[1] === "new" && (
        <Dialog title="Add account" close={() => back("accounts")}>
          {accountForm}
        </Dialog>
      )}
      {!closed && route[1] === "card" && (
        <Dialog title="Link debit card" close={() => back("accounts")}>
          {form(
            "card",
            <>
              <Input name="name" label="Card nickname only" />
              <AccountField s={s} label="Linked account" />
            </>,
            "Link card",
          )}
        </Dialog>
      )}
      {!closed && route[1] === "transfer" && <Transfer s={s} form={form} />}
    </div>
  );
}
export function Transfer({
  s,
  form,
  goal = "",
}: {
  s: State;
  form: Form;
  goal?: string;
}) {
  const [withdraw, setWithdraw] = useState(false),
    [value, setValue] = useState(""),
    [fee, setFee] = useState("0");
  const [choice, setChoice] = useState(goal);
  const linked = s.goals.find((g) => g.name === choice)?.reserve;
  const reserves = s.accounts.filter(
    (a) => a.kind === "Savings" && (!linked || a.id === linked),
  );

  const destinations = choice && !withdraw ? reserves : s.accounts;
  const sources = (choice && withdraw ? reserves : s.accounts).filter((a) =>
    destinations.some((d) => d.id !== a.id),
  );
  const [payer, payFrom] = useState(""),
    [recipient, payTo] = useState("");
  const from =
    sources.find((a) => a.id === payer) ??
    sources.find((a) => a.kind !== "Savings") ??
    sources[0];
  const options = destinations.filter((a) => a.id !== from?.id);
  const to =
    options.find((a) => a.id === recipient) ??
    options.find((a) => a.kind !== "Savings") ??
    options[0];
  const valid =
    [value, fee || "0"].every((v) => /^\d{1,14}(\.\d{1,2})?$/.test(v)) &&
    new D(value).gt(0);
  const available =
    choice && withdraw && from
      ? sum(
          s.history
            .filter((h) => h.goal === choice && h.account === from.id)
            .map((h) => h.value),
        )
      : undefined;
  function resetAccounts() {
    payFrom("");
    payTo("");
  }
  return (
    <Dialog
      title={goal ? "Move savings" : "Transfer money"}
      close={() => back(goal ? "goals" : "accounts")}
    >
      {s.accounts.length < 2 || (choice && !reserves.length) ? (
        <Blank>
          {choice
            ? "Add a Savings account first."
            : "Set up a second account to transfer funds."}
          <Link to="accounts/new">Add account</Link>
          {choice && !goal && (
            <button className="button" onClick={() => setChoice("")}>
              Clear goal
            </button>
          )}
        </Blank>
      ) : (
        form(
          "transfer",
          <>
            <label>
              Savings goal
              <select
                name="goal"
                value={choice}
                onChange={(e) => {
                  setChoice(e.target.value);
                  setWithdraw(false);
                  resetAccounts();
                }}
              >
                <option value="">None</option>
                {s.goals.map((g) => (
                  <option key={g.name}>{g.name}</option>
                ))}
              </select>
            </label>
            {choice && (
              <label className="tick">
                <input
                  type="checkbox"
                  name="withdraw"
                  checked={withdraw}
                  onChange={(e) => {
                    setWithdraw(e.target.checked);
                    resetAccounts();
                  }}
                />
                Withdraw from this goal
              </label>
            )}
            <div className="fields">
              <label>
                From
                <select
                  required
                  name="account"
                  value={from?.id || ""}
                  onChange={(e) => {
                    payFrom(e.target.value);
                    payTo("");
                  }}
                >
                  {sources.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {money(a.balance)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                To
                <select
                  required
                  name="destination"
                  value={to?.id || ""}
                  onChange={(e) => payTo(e.target.value)}
                >
                  {options.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {money(a.balance)}
                    </option>
                  ))}
                </select>
              </label>
              {available && (
                <Pair name="Held for this goal" value={full(available)} />
              )}
            </div>
            <label>
              Amount · MWK
              <input
                required
                name="cost"
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label>
              Bank fee · MWK
              <input
                name="fee"
                inputMode="decimal"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            </label>
            {valid && from && to && (
              <div className="highlight">
                <Pair
                  name={from.name + " after transfer"}
                  value={full(new D(from.balance).minus(value).minus(fee || 0))}
                />
                <Pair
                  name={to.name + " after transfer"}
                  value={full(new D(to.balance).plus(value))}
                />
                <p>Only the fee of {full(fee || 0)} counts as spending.</p>
                {available?.lt(value) && (
                  <p className="negative">
                    This exceeds the funds held for this goal.
                  </p>
                )}
              </div>
            )}
            <Input
              name="date"
              type="date"
              label="Transfer date"
              value={s.date}
              max={s.date}
            />
            <Input name="memo" label="Note" optional />
          </>,
          "Transfer funds",
        )
      )}
    </Dialog>
  );
}
