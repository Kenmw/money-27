import test from "node:test";
import assert from "node:assert/strict";
import {
  commitmentMetrics,
  owed,
  occurrences,
  type PlanItem,
} from "../packages/domain/worksheet.ts";
const day = "2027-01-15";
function bill(title: string, planned: string, actual = "0"): PlanItem {
  return {
    id: title,
    title,
    start: "2026-12-25",
    kind: "fixed",
    category: "Subscriptions",
    planned,
    actual,
    settled: false,
    confirmed: false,
    legacy: false,
    version: 1,
    line: null,
    goal: null,
    due: null,
    template: null,
    rule: null,
  };
}
test("Only the paid subscription releases its reserve", () => {
  const netflix = bill("Netflix", "12000", "14000"),
    other = bill("Other", "8000");
  assert.equal(owed(netflix).toString(), "0");
  assert.equal(
    commitmentMetrics(day, [netflix, other], "50000", "14000", "0").reserve,
    "8000.00",
  );
  assert.equal(owed({ ...netflix, actual: "5000" }).toString(), "7000");
  assert.equal(
    owed({ ...netflix, actual: "5000", settled: true }).toString(),
    "0",
  );
});
test("confirmed goal transfer releases the remaining reserve exactly once", () => {
  const flex: PlanItem = { ...bill("Groceries", "320000"), kind: "flexible" };
  const saving: PlanItem = {
    ...bill("Reserve", "100000"),
    category: null,
    kind: "saving",
    goal: "Reserve",
    confirmed: true,
  };
  for (const [cash, actual] of [
    ["500000", "0"],
    ["460000", "40000"],
    ["400000", "100000"],
  ]) {
    const result = commitmentMetrics(
      day,
      [flex, bill("Rent", "120000"), { ...saving, actual }],
      cash,
      "0",
      actual,
    );
    assert.equal(result.available, "280000.00");
    assert.equal(result.daily, "28000.00");
  }
  assert.equal(
    commitmentMetrics(day, [{ ...saving, confirmed: false }], "1", "0", "0")
      .savingsDue,
    "0.00",
  );
});
test("month-end and fortnightly recurrence retain the original anchor", () => {
  assert.deepEqual(
    occurrences("2028-01-31", "monthly", "2028-01-25", "2028-04-25"),
    ["2028-01-31", "2028-02-29", "2028-03-31"],
  );
  assert.deepEqual(
    occurrences("2026-12-25", "fortnightly", "2026-12-25", "2027-01-25"),
    ["2026-12-25", "2027-01-08", "2027-01-22"],
  );
});
test("A late partial bill is reserved once, from its rescheduled financial month", () => {
  const late = { ...bill("Internet", "12000", "5000"), start: "2026-11-25" };
  const reserve = (date: string, item: PlanItem) =>
    commitmentMetrics(date, [item], "50000", "0", "0").reserve;
  assert.equal(reserve(day, late), "7000.00");
  const next = { ...late, rescheduled: "2027-02-01" };
  assert.equal(reserve(day, next), "0.00");
  assert.equal(reserve("2027-01-25", next), "7000.00");
  assert.equal(reserve("2027-02-10", { ...next, settled: true }), "0.00");
});
