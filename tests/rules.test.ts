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
import { metrics, weeks, distribute } from "../packages/domain/budget.ts";
test("weighted flexible weeks and cash reserve", () => {
  assert.deepEqual(distribute("1200000", [7, 3, 20]), [
    "280000.00",
    "120000.00",
    "800000.00",
  ]);
  assert.deepEqual(distribute("1", [1, 1, 1]), ["0.33", "0.33", "0.34"]);
  assert.equal(
    weeks("2028-02-29", "290").reduce((n, w) => n + w.days, 0),
    29,
  );
  assert.equal(
    metrics(
      "2027-01-24",
      [
        { fixed: false, actual: "0", planned: "50" },
        { fixed: true, actual: "5", planned: "15" },
      ],
      "40",
      "0",
      "0",
    ).daily,
    "30.00",
  );
});
import { csv, workbook } from "../packages/domain/export.ts";
import { unzipSync, strFromU8 } from "fflate";
test("safe spreadsheet strings", () => {
  const rows = [{ name: "=SUM(1)&" }];
  assert.ok(csv(rows).includes("'="));
  assert.match(
    strFromU8(unzipSync(workbook({ rows }))["xl/worksheets/report.xml"]),
    /SUM\(1\)&amp;/,
  );
});
import { suggestion } from "../apps/api/vision.ts";
test("reject malformed AI totals", () => {
  assert.throws(() =>
    suggestion('{"merchant":"X","date":"2027-01-01","total":"-1"}'),
  );
});
import { analyze } from "../packages/domain/debt.ts";
test("365 day XIRR and withheld costs", () => {
  assert.equal(
    analyze("100000", "100000", "2025-01-01", "2026-01-01 110000").effective,
    "10.0000",
  );
  assert.equal(
    analyze("90", "100", "2025-01-01", "2026-01-01 110").cost,
    "20.00",
  );
  assert.throws(() => analyze("90", "100", "2025-01-01", "2025-01-01 110"));
});
import { allowed } from "../apps/api/provider.ts";
test("vision host is an exact HTTPS origin", () => {
  process.env.VISION_HOST = "vision.example.org";
  assert.throws(() => allowed("https://vision.example.org.attacker.invalid/"));
  assert.equal(
    allowed("https://vision.example.org/v1"),
    "https://vision.example.org/v1",
  );
});
import { review } from "../packages/domain/items.ts";
test("reconcile receipt prices independently", () => {
  const item = {
    name: "A",
    category: "Housing",
    quantity: "2",
    price: "3",
    total: "6",
  };
  assert.equal(review([item], "7").difference, "1.00");
  assert.ok(review([{ ...item, quantity: "3" }], "6").uncertain);
  assert.equal(
    suggestion(
      JSON.stringify({
        merchant: "Test",
        total: "6",
        date: "2026-02-01",
        currency: "MWK",
        items: [item],
      }),
    ).difference,
    "0.00",
  );
});
import { loanSuggestion } from "../apps/api/vision.ts";
test("loan extraction validates printed schedule", () => {
  assert.throws(() => loanSuggestion("{}"));
  assert.equal(
    loanSuggestion(
      JSON.stringify({
        currency: "MWK",
        lender: "X",
        principal: "10",
        proceeds: "10",
        terms: "",
        disbursed: "2026-01-01",
        schedule: "2027-01-01 11",
      }),
    ).principal,
    "10",
  );
});
