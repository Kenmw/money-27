import { Decimal as D } from "decimal.js";
import type { LedgerData } from "./Ledger.tsx";
import type { metrics } from "../../packages/domain/budget.ts";
export function Analysis({
  s,
}: {
  s: LedgerData & { date: string; stats: ReturnType<typeof metrics> };
}) {
  const rows = s.rows.filter(
    (r) => !r.parent && r.planned && new D(r.planned).gt(0),
  );
  const total = D.sum(0, ...rows.map((r) => r.planned!));
  const colors = ["#07776e", "#e2a04a", "#3d72a2", "#9b5399", "#587e40"];
  let offset = new D(0);
  const days =
    (Date.parse(s.trends[0].ending) - Date.parse(s.trends[0].start)) / 86400000;
  const elapsed = days - s.stats.days + 1;
  const projected = new D(s.stats.spent).times(days).div(elapsed).toFixed(2);
  const received = D.sum(0, ...s.income.map((i) => i.received));
  const max = D.max(1, ...s.income.flatMap((i) => [i.received, i.expected]));
  const width = (v: string) =>
    D.max(0, new D(v).div(max).times(230)).toNumber();
  return (
    <details>
      <summary>Budget shares & cash flow</summary>
      {rows.length > 0 && (
        <svg
          viewBox="0 0 200 136"
          width="100%"
          height="164"
          role="img"
          aria-label="Share of monthly planned spending by category"
        >
          {rows.map((r, i) => {
            const portion = new D(r.planned!).div(total).times(100);
            const start = offset;
            offset = offset.plus(portion);
            return (
              <circle
                key={r.name}
                cx="100"
                cy="68"
                r="52"
                fill="none"
                pathLength="100"
                stroke={colors[i % colors.length]}
                strokeWidth="21"
                strokeDasharray={portion + " " + new D(100).minus(portion)}
                strokeDashoffset={start.negated().toString()}
                transform="rotate(-90 100 68)"
              />
            );
          })}
          <text
            x="100"
            y="60"
            fill="currentColor"
            textAnchor="middle"
            fontSize="10"
          >
            {s.stats.left.startsWith("-") ? "Over plan" : "Remaining"}
          </text>
          <text
            x="100"
            y="78"
            fill="currentColor"
            textAnchor="middle"
            fontSize="10"
          >
            {new D(s.stats.left).abs().toFixed(2)}
          </text>
        </svg>
      )}
      {rows.map((r, i) => (
        <p key={r.name}>
          <svg width="14" height="14" aria-hidden="true">
            <circle cx="7" cy="7" r="6" fill={colors[i % colors.length]} />
          </svg>{" "}
          {r.label} · {new D(r.planned!).times(100).div(total).toFixed(1)}%
        </p>
      ))}
      <p>
        Confirmed income less expenses ·{" "}
        {received.minus(s.stats.spent).toFixed(2)}
      </p>
      <p>
        Projected expenses · {projected} at the average over {elapsed} elapsed
        days.
      </p>
      {s.income.map((i) => (
        <div key={i.line}>
          {i.line} · Expected {i.expected} / Received {i.received} ·{" "}
          {received.gt(0)
            ? new D(i.received).times(100).div(received).toFixed(1) + "%"
            : "No income"}
          <svg viewBox="0 0 230 16" width="100%" height="25" aria-hidden="true">
            <rect width={width(i.expected)} height="6" fill="#86aac6" />
            <rect width={width(i.received)} y="9" height="6" fill="#0e917a" />
          </svg>
        </div>
      ))}
    </details>
  );
}
