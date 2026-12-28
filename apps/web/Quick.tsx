import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Decimal as D } from "decimal.js";
import { amount, today, period } from "../../packages/domain/index.ts";
import { type Item, review } from "../../packages/domain/items.ts";
import { Items } from "./Items.tsx";
import { Dialog, Choice, Tool, CategoryIcon, Notice, back, go } from "./ui.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { full, shortDate, money, periodView } from "./finance.ts";
import type { State } from "./model.ts";
import type { Pending } from "./queue.ts";
export type Options = {
  accounts: { id: string; name: string; kind?: string }[];
  categories: { name: string; label: string }[];
  cards?: State["cards"];
};
export function choices(s: State): Options {
  return {
    accounts: s.accounts.map(({ id, name, kind }) => ({ id, name, kind })),
    categories: s.rows
      .filter((r) => !r.archived)
      .map(({ name, label, parent }) => ({
        name,
        label: parent
          ? (s.rows.find((p) => p.name === parent)?.label || parent) +
            " / " +
            label
          : label,
      })),
    cards: s.cards,
  };
}
export type Draft = {
  cost: string;
  category: string;
  account: string;
  date: string;
  memo: string;
  planItem?: string;
  settle?: string;
  currency: string;
  rate: string;
  second: string;
  split: string;
  items: Item[];
  photo?: File;
  card?: string;
  verified?: boolean;
};
export function newDraft(o: Options): Draft {
  return {
    cost: "",
    category:
      o.categories.find((c) => c.name === "Groceries")?.name ||
      o.categories[0]?.name ||
      "",
    account:
      o.accounts.find((a) => a.kind === "Cash")?.id || o.accounts[0]?.id || "",
    date: today(),
    memo: "",
    currency: "MWK",
    rate: "",
    second: "",
    split: "",
    items: [],
  };
}
export function dirty(d?: Draft) {
  return (
    !!d && (!!d.cost || !!d.photo || !!d.memo || !!d.split || !!d.items.length)
  );
}
export function receiptIssue(d: Draft) {
  if (!d.items.length) return "";
  try {
    const result = review(d.items, d.cost);
    if (result.uncertain)
      return "Check quantities and prices against the line totals.";
    if (result.difference !== "0.00")
      return "Receipt difference · " + full(result.difference);
    if (!d.verified) return "Confirm that you checked the items and totals.";
  } catch {
    return "Check item prices, quantities and totals.";
  }
  return "";
}
function validCost(v: string) {
  try {
    amount(v, true);
    return true;
  } catch {
    return false;
  }
}
function Preview({ photo }: { photo: File }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return (
    <>
      {src && (
        <img
          className="receipt-preview"
          src={src}
          alt="Receipt preview"
          onError={() => setSrc("")}
        />
      )}
      <p>
        {photo.name} · {Math.ceil(photo.size / 1024)} KB
      </p>
    </>
  );
}
type EntryProps = {
  s?: State;
  o: Options;
  d: Draft;
  set: Dispatch<SetStateAction<Draft | undefined>>;
  route: string[];
  submit: (item: Pending) => Promise<boolean>;
  pendingCount: number;
  offline: boolean;
  reconnect: () => void;
  exit: () => void;
};
export function Quick({
  s,
  o,
  d,
  set,
  route,
  submit,
  pendingCount,
  offline,
  reconnect,
  exit,
}: EntryProps) {
  const mode = route[1] || "";
  const [error, say] = useState(""),
    [busy, wait] = useState(false);
  const [calc, calculate] = useState("");
  const [typing, type] = useState(false);
  const display = typing
    ? d.cost
    : d.cost.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const [previous, remember] = useState<Draft>();
  const [reviewMessage, describe] = useState("");
  const [match, allow] = useState("");
  const update = (patch: Partial<Draft>) => {
    set({
      ...d,
      ...patch,
      ...(patch.category && patch.category !== d.category
        ? { planItem: "", settle: "" }
        : {}),
    });
    say("");
  };
  const names = o.categories.map((c) => c.name);
  const cats = new Map(o.categories.map((c) => [c.name, c.label]));
  const start = d.date ? period(d.date).start : "";
  const periodData = s?.trends.some((t) => t.start === start)
    ? periodView(s, start)
    : undefined;
  const category = periodData?.rows.find((r) => r.name === d.category);
  const payment = o.accounts.find((a) => a.id === d.account);
  const recent = Array.from(
    new Set([
      ...(s?.history || [])
        .filter((h) => h.kind === "expense")
        .map((h) => h.tags || ""),
      "Groceries",
      "Transport",
      "Utilities",
      "Housing",
      ...names,
    ]),
  )
    .filter((c) => cats.has(c))
    .slice(0, 4);
  if (!recent.includes(d.category) && cats.has(d.category))
    recent.splice(3, 1, d.category);
  const open = (part: string) => {
    say("");
    go("expense/" + part);
  };
  const close = () => {
    say("");
    back("expense");
  };
  const show = (patch: Partial<Draft>) => {
    update(patch);
    close();
  };
  const row = (
    label: string,
    value: string,
    icon: IconName,
    part: string,
    cls = "",
  ) => (
    <button className={"field-line " + cls} onClick={() => open(part)}>
      <Icon name={icon} size={18} />
      {label}
      <b>{value}</b>
      <Icon name="ChevronRight" size={16} />
    </button>
  );
  const valid = validCost(d.cost);
  const remaining =
    category && d.currency === "MWK" && !d.split && !d.items.length
      ? new D(category.remaining).minus(valid ? d.cost : 0)
      : undefined;
  const signature = JSON.stringify([d.date, d.cost, d.account, d.currency]);
  const duplicate = s?.history.find(
    (h) =>
      h.kind === "expense" &&
      h.reversible &&
      h.day === d.date &&
      h.currency === d.currency &&
      valid &&
      new D(h.original).eq(d.cost),
  );
  function press(key: string) {
    const raw =
      key === "delete"
        ? d.cost.slice(0, -1)
        : key === "." && !d.cost
          ? "0."
          : d.cost + key;
    if (/^\d{0,14}(\.\d{0,2})?$/.test(raw))
      update({ cost: raw.replace(/^0+(?=\d)/, "") });
  }
  async function post(separate = false) {
    if (busy) return;
    if (!valid) return say("Enter an amount greater than zero.");
    if (!payment || !cats.has(d.category))
      return say("Choose an active category and account.");
    if (!d.date || d.date > today())
      return say("Choose today or an earlier purchase date.");
    if (
      !/^[A-Z]{3}$/.test(d.currency) ||
      (d.currency !== "MWK" &&
        (!/^\d{1,12}(\.\d{1,8})?$/.test(d.rate) || new D(d.rate).lte(0)))
    )
      return say("Check the currency and exchange rate in Details.");
    if (
      d.split &&
      (!d.second ||
        d.second === d.category ||
        !validCost(d.split) ||
        new D(d.split).gte(
          new D(d.cost).times(d.currency === "MWK" ? 1 : d.rate).toFixed(2),
        ))
    )
      return say("Check the second category and split amount.");
    if (
      d.items.length &&
      (receiptIssue(d) ||
        d.currency !== "MWK" ||
        d.split ||
        d.items.some((i) => !cats.has(i.category)))
    )
      return say(
        receiptIssue(d) || "Review the receipt and remove any manual split.",
      );
    if (duplicate && !separate && match !== signature) {
      open("duplicate");
      return;
    }
    if (separate) allow(signature);
    const id = crypto.randomUUID();
    const { photo, items, verified: _verified, card: _card, ...values } = d;
    const body = JSON.stringify({
      ...values,
      action: "expense",
      id,
      ...(items.length ? { items: JSON.stringify(items) } : {}),
    });
    wait(true);
    try {
      if (await submit({ id, body, photo })) {
        set(undefined);
        exit();
      } else
        say(
          "Could not save locally. Keep this form open, check storage or remove the photo and retry.",
        );
    } finally {
      wait(false);
    }
  }
  async function processReceipt() {
    if (
      !d.photo ||
      !confirm(
        "Send a resized copy of this receipt to the configured AI provider?",
      )
    )
      return;
    wait(true);
    say("");
    try {
      const r = await fetch("/receipt/process", {
        method: "POST",
        headers: { "X-Fin": "1", "Content-Type": "application/octet-stream" },
        body: d.photo,
      });
      if (!r.ok) throw Error();
      const v = await r.json();
      remember(d);
      describe(
        v.uncertain || v.difference !== "0.00"
          ? "Check the suggested lines and amounts carefully."
          : "Verify the suggestions against the receipt.",
      );
      update({
        cost: v.total,
        currency: "MWK",
        rate: "",
        split: "",
        second: "",
        memo: d.memo || v.merchant,
        date: v.date,
        items: v.items,
        verified: false,
      });
      go("expense/review", true);
    } catch {
      say(
        "Processing unavailable. Keep the attachment and enter the purchase manually.",
      );
    } finally {
      wait(false);
    }
  }
  const sub = (title: string, children: React.ReactNode) => (
    <Dialog
      title={title}
      previous
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="fields">
        <Notice value={error} />
        {children}
      </div>
    </Dialog>
  );
  if (mode === "category")
    return sub(
      "Category",
      o.categories.map((c) => (
        <Choice
          name={c.label}
          key={c.name}
          current={d.category === c.name}
          onClick={() => show({ category: c.name })}
        >
          <CategoryIcon name={c.name} />
        </Choice>
      )),
    );
  if (mode === "account")
    return sub(
      "Pay from",
      <>
        {o.accounts.map((a) => (
          <Choice
            key={a.id}
            name={a.name}
            detail={a.kind}
            current={!d.card && a.id === d.account}
            onClick={() => show({ account: a.id, card: undefined })}
          >
            <CategoryIcon name={a.kind || "Cash"} />
          </Choice>
        ))}
        {o.cards?.map((c) => (
          <Choice
            key={c.name}
            name={c.name}
            detail={
              "Linked to " + o.accounts.find((a) => a.id === c.account)?.name
            }
            current={c.name === d.card}
            onClick={() => show({ account: c.account, card: c.name })}
          />
        ))}
      </>,
    );
  if (mode === "date")
    return sub(
      "Purchase date",
      <>
        <label>
          Date
          <input
            type="date"
            name="date"
            max={today()}
            value={d.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </label>
        <button
          className="primary"
          disabled={!d.date || d.date > today()}
          onClick={close}
        >
          Use date
        </button>
      </>,
    );
  if (mode === "calculator")
    return sub(
      "Calculator",
      <>
        <label>
          Add amounts
          <input
            value={calc}
            onChange={(e) => calculate(e.target.value)}
            placeholder="100 + 25.50"
          />
        </label>
        <button
          className="primary"
          onClick={() => {
            try {
              const parts = calc.split("+").map((v) => amount(v.trim()));
              const value = D.sum(...parts).toFixed(2);
              show({ cost: amount(value, true) });
              calculate("");
            } catch {
              say("Use positive amounts separated by +.");
            }
          }}
        >
          Use total
        </button>
      </>,
    );
  if (mode === "details")
    return sub(
      "Expense details",
      <>
        <label>
          Merchant or note
          <input
            name="memo"
            maxLength={240}
            value={d.memo}
            onChange={(e) => update({ memo: e.target.value })}
          />
        </label>
        {!d.items.length && (
          <>
            <label>
              Currency
              <input
                value={d.currency}
                maxLength={3}
                onChange={(e) =>
                  update({ currency: e.target.value.toUpperCase() })
                }
              />
            </label>
            {d.currency !== "MWK" && (
              <label>
                MWK per unit
                <input
                  inputMode="decimal"
                  value={d.rate}
                  onChange={(e) => update({ rate: e.target.value })}
                />
              </label>
            )}
            <label>
              Second category
              <select
                value={d.second}
                onChange={(e) =>
                  update({
                    second: e.target.value,
                    ...(!e.target.value ? { split: "" } : {}),
                  })
                }
              >
                <option value="">No split</option>
                {o.categories
                  .filter((c) => c.name !== d.category)
                  .map((c) => (
                    <option value={c.name} key={c.name}>
                      {c.label}
                    </option>
                  ))}
              </select>
            </label>
            {d.second && (
              <label>
                Second amount · MWK
                <input
                  value={d.split}
                  inputMode="decimal"
                  onChange={(e) => update({ split: e.target.value })}
                />
              </label>
            )}
          </>
        )}
        <button className="primary" onClick={close}>
          Done
        </button>
      </>,
    );
  if (mode === "receipt")
    return sub(
      "Add receipt",
      <>
        <p>
          Choose the camera or an existing image. Up to 12 MB and 50 megapixels.
          Try JPEG if HEIC fails.
        </p>
        {d.photo && <Preview photo={d.photo} />}
        <label>
          Camera or gallery
          <input
            name="photo"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!file.size || file.size > 12000000) {
                say("Use a photo of up to 12 MB.");
                e.target.value = "";
                return;
              }
              update({ photo: file, items: [], verified: false });
              remember(undefined);
            }}
          />
        </label>
        {d.photo && (
          <>
            <button className="primary" disabled={busy} onClick={close}>
              Attach without processing
            </button>
            {d.items.length ? (
              <button
                className="button"
                onClick={() => go("expense/review", true)}
              >
                Review items
              </button>
            ) : !offline && (s?.vision || s?.provider) ? (
              <button
                className="button"
                disabled={busy}
                onClick={processReceipt}
              >
                {busy ? "Processing…" : "Process with AI"}
              </button>
            ) : (
              <p>
                {offline
                  ? "Save the photo offline and sync when connected."
                  : "Set up an AI provider in Settings to process receipts."}
              </p>
            )}
            <button
              className="text-link"
              disabled={busy}
              onClick={() =>
                show({ photo: undefined, items: [], verified: false })
              }
            >
              Remove receipt
            </button>
          </>
        )}
      </>,
    );
  if (mode === "review")
    return sub(
      "Review receipt",
      <>
        {d.photo && <Preview photo={d.photo} />}
        <p>{reviewMessage}</p>
        <label>
          Merchant
          <input
            value={d.memo}
            onChange={(e) => update({ memo: e.target.value })}
          />
        </label>
        <label>
          Date
          <input
            type="date"
            value={d.date}
            max={today()}
            onChange={(e) => update({ date: e.target.value })}
          />
        </label>
        <label>
          Total · MWK
          <input
            inputMode="decimal"
            value={d.cost}
            onChange={(e) => update({ cost: e.target.value, verified: false })}
          />
        </label>
        <Items
          items={d.items}
          update={(items) => update({ items, verified: false })}
          categories={names}
        />
        {d.items.length > 0 && (
          <label className="tick">
            <input
              type="checkbox"
              checked={!!d.verified}
              onChange={(e) => update({ verified: e.target.checked })}
            />
            I verified the items and allocation
          </label>
        )}
        <p>{receiptIssue(d)}</p>
        <button
          className="primary"
          disabled={!!receiptIssue(d)}
          onClick={close}
        >
          Use these details
        </button>
        {previous && (
          <button className="button" onClick={() => show(previous)}>
            Restore manual draft
          </button>
        )}
      </>,
    );
  if (mode === "duplicate" && duplicate)
    return sub(
      "Similar expense",
      <>
        <p>
          An expense for this amount and date already exists. Check before
          recording a second purchase.
        </p>
        <div className="two">
          {[
            ["Posted", duplicate.memo || duplicate.tags, duplicate.name],
            ["Draft", d.memo || d.category, payment?.name],
          ].map(([label, memo, account]) => (
            <div key={label} className="highlight">
              <b>{label}</b>
              <p>{memo}</p>
              <p>{account}</p>
              <p>
                {d.currency} {money(d.cost)}
              </p>
              <p>{shortDate(d.date, true)}</p>
            </div>
          ))}
        </div>
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            set(undefined);
            go("activity/" + duplicate.id, true);
          }}
        >
          Keep existing purchase
        </button>
        <button className="button" disabled={busy} onClick={() => post(true)}>
          Save as separate purchase
        </button>
      </>,
    );
  const title = offline ? "Offline expense" : "Add expense";
  return (
    <Dialog
      cls="expense"
      title={title}
      close={() => {
        if (
          !busy &&
          (!dirty(d) || confirm("Discard this unfinished expense?"))
        ) {
          set(undefined);
          exit();
        }
      }}
      right={
        <Tool
          label="Calculator"
          name="Calculator"
          onClick={() => open("calculator")}
        />
      }
    >
      <div className="entry-amount">
        <div
          className={
            "number-line " +
            (display.length > 15
              ? "full-length"
              : display.length > 10
                ? "extra-long"
                : display.length > 7
                  ? "long"
                  : "")
          }
        >
          <span>{d.currency}</span>
          <input
            className="cost-input"
            name="cost"
            aria-label="Amount"
            inputMode="none"
            placeholder="0"
            value={display}
            onFocus={() => type(true)}
            onBlur={() => type(false)}
            style={{
              width:
                Math.max(
                  1,
                  display.length - (display.match(/[.,]/g)?.length ?? 0) * 0.54,
                ) +
                0.1 +
                "ch",
            }}
            onChange={(e) => {
              const v = e.target.value.replaceAll(",", "");
              if (/^\d{0,14}(\.\d{0,2})?$/.test(v)) update({ cost: v });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") void post();
            }}
          />
          <i />
        </div>
        <p
          id="after"
          className={error || remaining?.lt(0) ? "negative" : "positive"}
          role="status"
        >
          {error ||
            (offline
              ? "On this device · " + pendingCount + " pending"
              : remaining
                ? full(remaining.abs()) +
                  (remaining.lt(0) ? " over" : " left") +
                  " in " +
                  category?.label
                : "Review the details before saving.")}
        </p>
      </div>
      <div className="quick-categories">
        <div className="row">
          <h3>Category</h3>
          <button className="text-link" onClick={() => open("category")}>
            View all
            <Icon name="ChevronRight" size={15} />
          </button>
        </div>
        <div className="shortcuts">
          {recent.map((c) => (
            <button
              key={c}
              className="quick-cat"
              aria-label={cats.get(c)}
              title={cats.get(c)}
              aria-pressed={c === d.category}
              onClick={() => update({ category: c })}
            >
              <CategoryIcon name={c} />
              <span>
                {cats.get(c) === "Entertainment"
                  ? "Leisure"
                  : cats.get(c) === "Subscriptions"
                    ? "Subs."
                    : cats.get(c)}
              </span>
              {c === d.category && (
                <i>
                  <Icon name="Check" size={11} />
                </i>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="entry-fields">
        {row(
          "Category",
          cats.get(d.category) || "Choose",
          "Tag",
          "category",
          "short-category",
        )}
        {row(
          "Pay from",
          d.card || payment?.name || "Choose",
          "Wallet",
          "account",
        )}
        {row(
          "Date",
          d.date
            ? (d.date === today() ? "Today, " : "") + shortDate(d.date)
            : "Choose",
          "CalendarDays",
          "date",
        )}
        {s &&
          (d.planItem ||
            s.items.some(
              (i) =>
                i.category === d.category && i.start === start && !i.legacy,
            )) && (
            <select
              aria-label="Planned expense"
              className="quick-description"
              value={d.planItem || ""}
              onChange={(e) => update({ planItem: e.target.value, settle: "" })}
            >
              <option value="">Choose planned item (optional)</option>
              {s.items
                .filter(
                  (i) =>
                    i.category === d.category &&
                    (i.start === start || i.id === d.planItem),
                )
                .map((i) => (
                  <option value={i.id} key={i.id}>
                    {i.title} · {money(i.planned)}
                  </option>
                ))}
            </select>
          )}
        {d.planItem && (
          <label className="tick">
            <input
              type="checkbox"
              checked={d.settle === "yes"}
              onChange={(e) =>
                update({ settle: e.target.checked ? "yes" : "" })
              }
            />
            Mark fully paid
          </label>
        )}
        <input
          className="quick-description"
          name="memo"
          placeholder="Description (optional)"
          aria-label="Description (optional)"
          maxLength={240}
          value={d.memo}
          onChange={(e) => update({ memo: e.target.value })}
        />
      </div>
      <div className="attachments">
        <button
          className={"button " + (d.photo ? "chosen" : "")}
          onClick={() => open("receipt")}
        >
          <Icon name={d.photo ? "CircleCheck" : "Camera"} size={18} />
          {d.photo ? "Receipt added" : "Add receipt"}
        </button>
        <button className="button" onClick={() => open("details")}>
          <Icon name="PenLine" size={18} />
          {d.memo || d.split ? "Edit details" : "Note / split"}
        </button>
      </div>
      <div className="pad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "delete"].map(
          (k) => (
            <button
              key={k}
              onClick={() => press(k)}
              aria-label={
                k === "delete"
                  ? "Backspace"
                  : k === "."
                    ? "Decimal point"
                    : undefined
              }
            >
              {k === "delete" ? <Icon name="Delete" size={23} /> : k}
            </button>
          ),
        )}
      </div>
      <button
        disabled={busy || !valid}
        className="primary wide save-expense"
        onClick={() => post()}
      >
        <Icon name="Check" size={20} />
        {busy ? "Saving…" : offline ? "Queue expense" : "Save expense"}
      </button>
      {offline && (
        <button className="text-link" onClick={reconnect}>
          Reconnect
        </button>
      )}
    </Dialog>
  );
}
