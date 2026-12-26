import { Decimal } from "decimal.js";
import { amount } from "./index.ts";
const D = Decimal.clone({ precision: 38 });
export function analyze(
  proceeds: string,
  principal: string,
  start: string,
  schedule: string,
) {
  const net = new D(amount(proceeds, true)),
    face = new D(amount(principal, true));
  if (net.gt(face) || !valid(start)) throw Error("Invalid proceeds or start");
  const rows = schedule.trim().split("\n");
  if (rows.length > 600) throw Error("Too many payments");
  const flows = rows.map((row) => {
    const [date, v, ...extra] = row.trim().split(/\s+/);
    if (extra.length || !valid(date) || date <= start)
      throw Error("Repayments must follow disbursement");
    return {
      date,
      value: amount(v, true),
      years: new D(Date.parse(date) - Date.parse(start)).div(31536000000),
    };
  });
  const pv = (factor: Decimal) =>
    flows.reduce(
      (total, f) => total.plus(new D(f.value).div(factor.pow(f.years))),
      new D(0),
    );
  let lo = new D("0.000001"),
    hi = new D("1000000");
  if (pv(lo).lt(net) || pv(hi).gt(net)) throw Error("Unsolvable rate");
  for (let i = 0; i < 72; i++) {
    const mid = lo.plus(hi).div(2);
    if (pv(mid).gt(net)) lo = mid;
    else hi = mid;
  }
  const total = pv(new D(1));
  return {
    effective: hi.minus(1).times(100).toFixed(4),
    total: total.toFixed(2),
    withheld: face.minus(net).toFixed(2),
    cost: total.minus(net).toFixed(2),
  };
}
function valid(date: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}
