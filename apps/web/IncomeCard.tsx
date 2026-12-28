import type { State } from "./model.ts";
import { go, Heading } from "./ui.tsx";
import { Icon } from "./icons.tsx";
import { totals, money } from "./finance.ts";
export function Rate({ s }: { s: State }) {
  return (
    <button className="rate" onClick={() => go("goals")}>
      <Icon name="PiggyBank" size={16} />
      {s.stats.rate === "Unavailable"
        ? "Savings rate —"
        : s.stats.rate.replace(".0%", "%") + " saved"}
    </button>
  );
}
export function IncomeCard({ s }: { s: State }) {
  const { received, expected } = totals(s);
  return (
    <section className="card income">
      <Heading title="Income">
        <Rate s={s} />
      </Heading>
      <div className="income-rows">
        <div className="income-row small">
          <span>Source</span>
          <span>Expected</span>
          <span>Received</span>
        </div>
        {s.income.map((i, index) => (
          <button
            className="income-row"
            key={i.line}
            onClick={() => go("income/line/" + index)}
          >
            <span>{i.line}</span>
            <span>{money(i.expected)}</span>
            <b>{money(i.received)}</b>
          </button>
        ))}
        <div className="income-row total">
          <span>Total</span>
          <span>{money(expected)}</span>
          <b>{money(received)}</b>
        </div>
      </div>
    </section>
  );
}
