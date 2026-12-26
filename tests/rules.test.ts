import test from "node:test";
import assert from "node:assert/strict";
import { amount, today, period } from "../packages/domain/index.ts";
test("local midnight, leap day and fiscal year", () => {
  assert.equal(today(new Date("2026-12-24T21:59:59Z")), "2026-12-24");
  assert.deepEqual(period(today(new Date("2026-12-24T22:00Z"))), {
    start: "2026-12-25",
    end: "2027-01-25",
    year: "2027",
  });
  assert.equal(period("2028-02-29").end, "2028-03-25");
});
test("exact decimal inputs", () => {
  assert.equal(amount("99999999999999.99"), "99999999999999.99");
  for (const x of ["0", "-1", "NaN", "1.001", "1e2"])
    assert.throws(() => amount(x, true));
});
