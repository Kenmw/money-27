import test from "node:test";
import assert from "node:assert/strict";
import { allocationPlan, metrics } from "../packages/domain/budget.ts";
import { period } from "../packages/domain/index.ts";
import { money, datePlus, periodName } from "../apps/web/finance.ts";

test("the allowance and receipt reconcile with the design example", () => {
  const before = metrics(
    "2027-01-13",
    [
      { planned: "1060000", actual: "400600", fixed: false },
      { planned: "440000", actual: "380000", fixed: true },
    ],
    "1000000",
    "1500000",
    "270000",
  );
  assert.equal(before.left, "449400.00");
  assert.equal(before.daily, "32450.00");
  assert.equal(before.days, 12);
  assert.equal(before.reserve, "60000.00");
  const after = metrics(
    "2027-01-13",
    [
      { planned: "1060000", actual: "413100", fixed: false },
      { planned: "440000", actual: "380000", fixed: true },
    ],
    "987500",
    "1500000",
    "270000",
  );
  assert.equal(after.left, "436900.00");
  assert.equal(after.daily, "31408.33");
  assert.equal(after.rate, "18.0%");
});
test("only the fraction not already assigned goes to the remaining months", () => {
  const current = period("2027-02-01");
  const plan = allocationPlan(
    current,
    ["100", "100", "100", "100"],
    [
      { start: "2026-12-25", planned: "42.23", override_limit: false },
      { start: "2027-02-25", planned: "47.76", override_limit: true },
      { start: "2027-03-25", planned: "25.01", override_limit: true },
      { start: "2027-06-25", planned: "130.00", override_limit: true },
    ],
  );
  assert.deepEqual(
    plan[0].months.map((m) => m.planned),
    ["42.23", "10.01", "47.76"],
  );
  assert.deepEqual(
    plan[0].months.map((m) => m.reason),
    ["Past", "Planned", "Override"],
  );
  assert.deepEqual(
    plan[1].months.map((m) => m.planned),
    ["25.01", "37.49", "37.50"],
  );
  assert.deepEqual(
    plan[2].months.map((m) => m.planned),
    ["130.00", "0.00", "0.00"],
  );
  assert.deepEqual(
    plan.map((q) => q.room),
    ["0.00", "0.00", "-30.00", "0.00"],
  );
  assert.equal(plan[3].months[2].start, "2027-11-25");
});
test("past and overridden periods keep their headroom", () => {
  const plan = allocationPlan(
    period("2027-07-01"),
    ["49", "49", "49", "49"],
    [{ start: "2027-02-25", planned: "30.00", override_limit: true }],
  );
  assert.equal(plan[0].room, "19.00");
  assert.equal(plan[1].room, "49.00");
  assert.equal(plan[2].room, "0.00");
});
test("screen amounts preserve tambala and exact period ends", () => {
  assert.equal(money("99999999999999.99"), "99,999,999,999,999.99");
  assert.equal(money("-0.10"), "-0.10");
  assert.equal(money("31408.33"), "31,408.33");
  assert.equal(money("1500000"), "1,500,000");
  assert.equal(datePlus("2028-02-28", 1), "2028-02-29");
  assert.equal(
    periodName("2026-12-25", "2027-01-25"),
    "25 Dec 2026 – 24 Jan 2027",
  );
});
