import { Decimal as D } from "decimal.js";
import { period } from "./index.ts";
D.set({ precision: 48 });
export function distribute(value: string, weights: number[]) {
  const cents = new D(value).times(100),
    total = weights.reduce((a, b) => a + b, 0);
  let used = new D(0),
    days = 0;
  return weights.map((w) => {
    days += w;
    const cumulative = cents.times(days).div(total).floor();
    const out = cumulative.minus(used);
    used = cumulative;
    return out.div(100).toFixed(2);
  });
}
export function weeks(day: string, value: string) {
  const { start, end } = period(day);
  const parts: { start: string; days: number }[] = [];
  for (let t = Date.parse(start); t < Date.parse(end); t += 86400000) {
    const d = new Date(t);
    if (!parts.length || d.getUTCDay() === 1)
      parts.push({ start: d.toISOString().slice(0, 10), days: 0 });
    parts.at(-1)!.days++;
  }
  const limits = distribute(
    value,
    parts.map((x) => x.days),
  );
  return parts.map((p, i) => ({ ...p, limit: limits[i] }));
}
type Item = { planned: string | null; actual: string; fixed: boolean };
export function metrics(
  date: string,
  rows: Item[],
  cash: string,
  income: string,
  saved: string,
) {
  const sum = (items: Item[], key: "actual" | "planned") =>
    items.reduce((a, x) => a.plus(x[key] || 0), new D(0));
  const flexible = rows.filter((r) => !r.fixed);
  const reserve = rows
    .filter((r) => r.fixed)
    .reduce(
      (a, r) => a.plus(D.max(0, new D(r.planned || 0).minus(r.actual))),
      new D(0),
    );
  const left = sum(flexible, "planned")
    .minus(sum(flexible, "actual"))
    .minus(saved);
  const days = (Date.parse(period(date).end) - Date.parse(date)) / 86400000;
  const daily = D.max(0, D.min(left, new D(cash).minus(reserve)))
    .div(days)
    .toFixed(2, D.ROUND_DOWN);
  return {
    daily,
    days,
    reserve: reserve.toFixed(2),
    spent: sum(rows, "actual").toFixed(2),
    left: sum(rows, "planned")
      .minus(sum(rows, "actual"))
      .minus(saved)
      .toFixed(2),
    rate: new D(income).isZero()
      ? "Unavailable"
      : new D(saved).times(100).div(income).toFixed(1) + "%",
    weeks: weeks(date, sum(flexible, "planned").toFixed(2)),
  };
}
