import { Decimal as D } from "decimal.js";
import { period } from "./index.ts";
export type PlanItem = {
  id: string;
  start: string;
  title: string;
  kind: "fixed" | "flexible" | "income" | "saving";
  category: string | null;
  line: string | null;
  goal: string | null;
  planned: string;
  due: string | null;
  template: string | null;
  rule: string | null;
  legacy: boolean;
  confirmed: boolean;
  version: number;
  actual: string;
  settled: boolean;
  rescheduled?: string | null;
};
const day = 86400000;
export function shiftMonth(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(last, d)))
    .toISOString()
    .slice(0, 10);
}
export function occurrences(
  anchor: string,
  rule: string,
  from: string,
  end: string,
) {
  const dates: string[] = [];
  const months =
    rule === "monthly"
      ? 1
      : rule === "quarterly"
        ? 3
        : rule === "yearly"
          ? 12
          : 0;
  if (!months && rule !== "weekly" && rule !== "fortnightly") throw Error();
  for (let n = 0; n < 10000; n++) {
    const iso = months
      ? shiftMonth(anchor, n * months)
      : new Date(Date.parse(anchor) + n * day * (rule === "weekly" ? 7 : 14))
          .toISOString()
          .slice(0, 10);
    if (iso >= end) return dates;
    if (iso >= from) dates.push(iso);
  }
  throw Error();
}
export function owed(i: PlanItem) {
  return i.settled || (i.kind === "saving" && !i.confirmed)
    ? new D(0)
    : D.max(0, new D(i.planned).minus(i.actual));
}
export function commitmentMetrics(
  date: string,
  items: PlanItem[],
  cash: string,
  spent: string,
  saved: string,
) {
  const start = period(date).start;
  const sum = (values: D.Value[]) => D.sum(0, ...values);
  const thisMonth = items.filter((i) => i.start === start);
  const fixed = items.filter(
    (i) =>
      i.kind === "fixed" &&
      (!i.rescheduled || period(i.rescheduled).start <= start) &&
      (i.start === start || (!i.legacy && i.start < start)),
  );
  const fixedDue = sum(fixed.map(owed));
  const savingDue = sum(thisMonth.filter((i) => i.kind === "saving").map(owed));
  const total = sum(thisMonth.filter((i) => i.category).map((i) => i.planned));
  const flexible = sum(
    thisMonth.filter((i) => i.kind === "flexible").map((i) => i.planned),
  );
  // Unmatched expenses reduce flexible capacity. A settled bill cannot release more than its plan.
  const linked = sum(
    thisMonth
      .filter((i) => i.kind === "fixed")
      .map((i) => D.min(i.planned, i.actual)),
  );
  const flex = flexible.minus(new D(spent).minus(linked));
  const available = new D(cash).minus(fixedDue).minus(savingDue);
  const days = (Date.parse(period(date).end) - Date.parse(date)) / day;
  return {
    reserve: fixedDue.toFixed(2),
    savingsDue: savingDue.toFixed(2),
    flex: flex.toFixed(2),
    available: available.toFixed(2),
    daily: D.max(0, D.min(flex, available)).div(days).toFixed(2, D.ROUND_DOWN),
    left: total.minus(spent).toFixed(2),
    netSaved: saved,
    flexible: flexible.toFixed(2),
  };
}
