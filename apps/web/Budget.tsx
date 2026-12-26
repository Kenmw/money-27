import { Analysis } from "./Analysis.tsx";
import { Decimal } from "decimal.js";
import { money, type Editor } from "./model.ts";
export function Budget({
  s,
  field,
  category,
  form,
  panel,
  show,
}: Editor & { panel: string; show: (v: string) => void }) {
  const o = s.owner!;
  return (
    <section>
      <h2>Monthly budget</h2>
      <Analysis s={s} />
      {s.alerts.map((a) => (
        <p key={a.category} className="red">
          {a.category} ·{" "}
          {a.threshold ? a.threshold + "% reached" : "Unbudgeted spending"}
        </p>
      ))}
      <details>
        <summary>Category usage & reports</summary>
        {s.rows
          .filter((r) => r.planned || new Decimal(r.actual).gt(0))
          .map((r) => (
            <p key={r.name}>
              {r.name} · {r.actual} of {r.planned || "0"}{" "}
              {r.remaining.startsWith("-") &&
                " · Over by " + r.remaining.slice(1)}
              <br />
              <progress
                aria-label={r.name}
                max="100"
                value={
                  new Decimal(r.planned || 0).gt(0)
                    ? Decimal.max(
                        0,
                        Decimal.min(
                          100,
                          new Decimal(r.actual).times(100).div(r.planned!),
                        ),
                      ).toString()
                    : 0
                }
              />
            </p>
          ))}
        <a href="/report/csv">Transactions CSV</a> ·{" "}
        <a href="/report/xlsx">Excel workbook</a>
        {s.archive.map((file) => (
          <p key={file}>
            <a href={"/archive/" + file}>From {file}</a>
          </p>
        ))}
      </details>
      <div className="figures">
        {Object.entries({
          Today: s.stats.daily,
          Expenses: s.stats.spent,
          Remaining: s.stats.left,
          "Savings rate": s.stats.rate,
        }).map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>How much can I spend?</summary>Daily spending uses the lesser
        of remaining flexible funds after goal contributions and non-savings
        cash after reserving {s.stats.reserve} for fixed bills. Negative amounts
        count as zero. Divide by {s.stats.days} days including today. Savings
        rate uses net contributions divided by confirmed income.
        {s.stats.weeks.map((w) => (
          <p key={w.start}>
            From {w.start} · {w.days} days · {w.limit}
          </p>
        ))}
      </details>
      <details>
        <summary>Allocate an annual category budget</summary>Blank quarters use
        equal shares. Existing monthly overrides stay in place.
        {(() => {
          const room = new Decimal(
            o.fy === Number(s.year) ? o.annual : 0,
          ).minus(
            Decimal.sum(
              0,
              ...s.allocations
                .filter(
                  (a) =>
                    a.n === 1 &&
                    !s.rows.find((r) => r.name === a.category)?.parent,
                )
                .map((a) => a.amount),
            ),
          );
          return (
            <p>
              FY {s.year} · {room.lt(0) ? "Over target" : "Unallocated"}{" "}
              {room.abs().toFixed(2)}
            </p>
          );
        })()}
        {s.allocations.map((a) => (
          <p key={a.category + a.n}>
            {a.category} Q{a.n} · {a.assigned} of {a.quarters[a.n - 1]} ·{" "}
            {a.room.startsWith("-")
              ? "Over by " + a.room.slice(1)
              : "Unallocated " + a.room}
          </p>
        ))}
        {form(
          "allocate",
          <>
            {category}
            {field("total", "Annual category amount")}
            {[0, 1, 2, 3].map((i) => (
              <label key={i}>
                Q{i + 1}
                <input name={"q" + i} />
              </label>
            ))}
            <label>
              <input type="checkbox" name="fixed" />
              Fixed obligation
            </label>
          </>,
          "Apply to current and future months",
        )}
      </details>
      <details>
        <summary>Reopen a locked month</summary>Locks apply three days after
        close. Access lasts one hour.
        {form(
          "reopen",
          <>
            <label>
              Purchase date
              <input required type="date" name="date" />
            </label>
            <label>
              Reason
              <input required name="reason" />
            </label>
          </>,
          "Reopen for corrections",
        )}
      </details>
      <p>25th – 24th · All figures in MWK</p>
      <button onClick={() => show(panel === "budget" ? "" : "budget")}>
        Set monthly limit
      </button>
      {panel === "budget" &&
        form(
          "budget",
          <>
            {category}
            <label>
              Financial month
              <input
                name="month"
                type="month"
                min={s.end.slice(0, 7)}
                defaultValue={s.end.slice(0, 7)}
              />
            </label>
            {field("planned", "Monthly limit")}
            <label>
              <input type="checkbox" name="fixed" />
              Fixed obligation
            </label>
          </>,
          "Save budget",
        )}
      <table>
        <thead>
          <tr>
            {["Category", "Plan", "Actual", "Left"].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r) => (
            <tr key={r.name}>
              <td>
                {r.parent ? "↳ " + r.parent + " / " : ""}
                {r.label}
                {r.archived ? " (archived)" : ""}
                {r.childBalance.startsWith("-") && (
                  <small>
                    {" "}
                    · Child limits exceed plan by {r.childBalance.slice(1)}
                  </small>
                )}
              </td>
              <td>{r.planned ? money(r.planned) : "—"}</td>
              <td>{money(r.actual)}</td>
              <td className={r.remaining.startsWith("-") ? "red" : ""}>
                {money(r.remaining)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
