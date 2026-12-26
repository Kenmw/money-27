import type { Form } from "./Ledger.tsx";
export type Loan = {
  id: string;
  lender: string;
  principal: string;
  proceeds: string;
  terms: string;
  schedule: string;
  outstanding: string;
  total: string;
  cost: string;
  withheld: string;
  effective: string;
};
export function Debt({
  form,
  loans,
  worth,
}: {
  form: Form;
  loans: Loan[];
  worth: string;
}) {
  return (
    <section>
      <h2>Loans & offers</h2>
      <p>Net worth · MWK {worth}</p>
      <p>
        Assets less outstanding principal. Enter zero outstanding for a
        comparison only. Borrowed funds and repayments are not posted
        automatically.
      </p>
      {loans.map((l) => (
        <details key={l.id}>
          <summary>
            {l.lender} · {l.effective}% effective annual cost
          </summary>
          <p>
            Principal {l.principal} · Received {l.proceeds} · Withheld{" "}
            {l.withheld} · Repayments {l.total} · Cost {l.cost}
          </p>
          <p>{l.terms}</p>
          <pre>{l.schedule}</pre>
          {form(
            "outstanding",
            <>
              <input type="hidden" name="loan" value={l.id} />
              <label>
                Outstanding principal
                <input
                  required
                  name="outstanding"
                  defaultValue={l.outstanding}
                />
              </label>
            </>,
            "Update outstanding",
          )}
        </details>
      ))}
      <details>
        <summary>Compare a loan</summary>
        <p>
          Actual/365 XIRR uses one net deposit and all dated payments including
          charges. Deduct withheld fees only from proceeds.
        </p>
        {form(
          "loan",
          <>
            {Object.entries({
              lender: "Lender",
              principal: "Principal",
              proceeds: "Net proceeds",
              disbursed: "Disbursement date",
              outstanding: "Outstanding principal",
            }).map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={name === "disbursed" ? "date" : "text"}
                  required
                />
              </label>
            ))}
            <label>
              Fees, insurance, rate, frequency and settlement terms
              <textarea name="terms" />
            </label>
            <label>
              Payments · YYYY-MM-DD amount, one per line
              <textarea required name="schedule" />
            </label>
          </>,
          "Calculate and save",
        )}
      </details>
    </section>
  );
}
