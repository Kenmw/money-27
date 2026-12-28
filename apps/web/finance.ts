import { Decimal as D } from "decimal.js";
import { commitmentMetrics } from "../../packages/domain/worksheet.ts";
import { metrics } from "../../packages/domain/budget.ts";
import type { State, Entry, Category } from "./model.ts";

export const sum = (values: D.Value[]) =>
  values.reduce<D>((a, v) => a.plus(v), new D(0));
export const money = (v: D.Value | null | undefined = 0) => {
  const [whole, frac] = new D(v ?? 0).toFixed(2).split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (frac === "00" ? "" : "." + frac)
  );
};
export const full = (v: D.Value) => "MWK " + money(v);
export const percent = (n: D.Value, d: D.Value) =>
  new D(d).gt(0) ? new D(n).times(100).div(d).round().toNumber() : 0;
export const datePlus = (iso: string, n: number) =>
  new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
export const shortDate = (iso: string, year = false) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
export const monthName = (end: string, short = false) =>
  new Date(end).toLocaleDateString("en-GB", {
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
    timeZone: "UTC",
  });
export const periodName = (start: string, end: string) =>
  shortDate(start, true) + " – " + shortDate(datePlus(end, -1), true);
export const status = (r: Category) =>
  new D(r.remaining).lt(0)
    ? money(new D(r.remaining).abs()) +
      (new D(r.planned || 0).eq(0) ? " unbudgeted" : " over")
    : !r.planned || new D(r.planned).eq(0)
      ? "No limit"
      : new D(r.remaining).eq(0)
        ? "At limit"
        : money(r.remaining) + " left";
export const tone = (r: Category) =>
  new D(r.remaining).lt(0)
    ? "over"
    : new D(r.remaining).eq(0) && new D(r.actual).gt(0)
      ? "full"
      : new D(r.planned || 0).gt(0) &&
          new D(r.actual).gte(new D(r.planned!).times(0.9))
        ? "near"
        : "normal";
export const group = (h: Entry) => h.parts.find((p) => p.goal)?.goal;
export const related = (h: Entry, r: Category, rows: Category[]) =>
  h.parts.some(
    (p) =>
      p.category === r.name ||
      rows.some(
        (child) => child.parent === r.name && child.name === p.category,
      ),
  );
// History includes both legs of transfers and a separate fee leg. Count each
// journal entry once when aggregating the counterpart postings.
export function journals(history: Entry[]) {
  const byId = new Map<string, Entry>();
  for (const h of history) {
    const old = byId.get(h.id);
    if (!old || new D(h.value).lt(old.value)) byId.set(h.id, h);
  }
  return [...byId.values()];
}
export function periodView(s: State, start: string): State {
  const m = s.trends.find((t) => t.start === start);
  if (!m || start === s.start) return s;
  const end = m.ending,
    date = datePlus(end, -1);
  const entries = journals(s.history).filter(
    (h) => h.attributed >= start && h.attributed < end,
  );
  const parts = entries.flatMap((h) => h.parts);
  const limits = s.limits.filter((b) => b.start === start);
  const rows = s.rows.map((r) => {
    const limit = limits.find((b) => b.category === r.name);
    const included = new Set([
      r.name,
      ...s.rows.filter((v) => v.parent === r.name).map((v) => v.name),
    ]);
    const actual = sum(
      parts
        .filter((p) => p.category && included.has(p.category))
        .map((p) => p.value),
    );
    const children = sum(
      limits
        .filter((v) => v.category !== r.name && included.has(v.category))
        .map((v) => v.planned),
    );
    const planned = limit?.planned ?? null;
    return {
      ...r,
      planned,
      fixed: limit?.fixed ?? false,
      actual: actual.toFixed(2),
      remaining: new D(planned || 0).minus(actual).toFixed(2),
      childBalance: new D(planned || 0).minus(children).toFixed(2),
    };
  });
  const income = s.income.map((r) => ({
    ...r,
    expected:
      s.forecasts.find((f) => f.start === start && f.line === r.line)
        ?.expected ?? "0",
    received: sum(parts.filter((p) => p.line === r.line).map((p) => p.value))
      .neg()
      .toFixed(2),
  }));
  const goals = s.goals.map((g) => ({
    ...g,
    net: sum(
      parts.filter((p) => p.goal === g.name).map((p) => p.value),
    ).toFixed(2),
    saved: sum(
      s.history
        .filter((h) => h.goal === g.name && h.day < end)
        .map((h) => h.value),
    ).toFixed(2),
  }));
  const accounts = s.accounts.map((a) => ({
    ...a,
    balance: sum(
      s.history
        .filter((h) => h.account === a.id && h.day < end)
        .map((h) => h.value),
    ).toFixed(2),
  }));
  const stats = metrics(
    date,
    rows.filter((r) => !r.parent),
    sum(
      accounts.filter((a) => a.kind !== "Savings").map((a) => a.balance),
    ).toFixed(2),
    m.income,
    sum(goals.map((g) => g.net)).toFixed(2),
  );
  if (s.items.some((i) => !i.legacy && i.start === start)) {
    Object.assign(
      stats,
      commitmentMetrics(
        date,
        s.items,
        sum(
          accounts.filter((a) => a.kind !== "Savings").map((a) => a.balance),
        ).toFixed(2),
        stats.spent,
        sum(goals.map((g) => g.net)).toFixed(2),
      ),
    );
  }
  return {
    ...s,
    accounts,
    income,
    goals,
    rows,
    start,
    end,
    date,
    stats,
    worth: m.worth,
    alerts: [],
  };
}
export function totals(s: State) {
  const rows = s.rows.filter((r) => !r.parent);
  const planned = sum(rows.map((r) => r.planned || 0));
  const saved = sum(s.goals.map((g) => g.net)),
    spent = new D(s.stats.spent),
    left = new D(s.stats.left);
  const received = sum(s.income.map((i) => i.received)),
    expected = sum(s.income.map((i) => i.expected));
  const cash = sum(
    s.accounts.filter((a) => a.kind !== "Savings").map((a) => a.balance),
  );
  const flexible = rows.filter((r) => !r.fixed);
  const flex = s.stats.flex
    ? new D(s.stats.flex)
    : sum(flexible.map((r) => r.planned || 0))
        .minus(sum(flexible.map((r) => r.actual)))
        .minus(saved);
  const used = s.stats.flex ? spent : spent.plus(saved);
  return { planned, saved, spent, left, received, expected, cash, flex, used };
}
export function series(s: State, flexible: boolean) {
  const fixed = new Set(
    s.rows.filter((r) => r.fixed && !r.parent).map((r) => r.name),
  );
  const values = new Map<string, D>();
  for (const h of journals(s.history)) {
    if (h.attributed < s.start || h.attributed > s.date) continue;
    const cost = sum(
      h.parts
        .filter(
          (p) =>
            p.category &&
            (!flexible ||
              !fixed.has(
                s.rows.find((r) => r.name === p.category)?.parent || p.category,
              )),
        )
        .map((p) => p.value),
    );
    values.set(h.attributed, (values.get(h.attributed) || new D(0)).plus(cost));
  }
  let total = new D(0);
  return Array.from(
    { length: 1 + (Date.parse(s.date) - Date.parse(s.start)) / 86400000 },
    (_, i) => {
      total = total.plus(values.get(datePlus(s.start, i)) || 0);
      return total;
    },
  );
}
