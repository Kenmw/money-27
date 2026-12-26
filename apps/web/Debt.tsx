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
  accounts,
}: {
  form: Form;
  loans: Loan[];
  worth: string;
  accounts: { id: string; name: string }[];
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
            "repayment",
            <>
              <input type="hidden" name="loan" value={l.id} />
              <label>
                Pay from
                <select name="account">
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              {["principal", "interest", "charges"].map((n) => (
                <label key={n}>
                  {n}
                  <input
                    required
                    name={n}
                    defaultValue="0"
                    inputMode="decimal"
                  />
                </label>
              ))}
            </>,
            "Record payment today",
          )}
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
            <label>
              Optional loan image
              <input type="file" accept="image/*" data-document="loan" />
            </label>
            <button
              type="button"
              onClick={async (e) => {
                const f = e.currentTarget.form!;
                const file =
                  f.querySelector<HTMLInputElement>("[data-document]")
                    ?.files?.[0];
                if (
                  !file ||
                  !confirm(
                    "Send a resized document image to your AI provider and replace the draft with extracted fields?",
                  )
                )
                  return;
                try {
                  const r = await fetch("/receipt/loan", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/octet-stream",
                      "X-Fin": "1",
                    },
                    body: file,
                  });
                  if (!r.ok) throw Error();
                  const result = await r.json();
                  for (const name of [
                    "lender",
                    "principal",
                    "proceeds",
                    "disbursed",
                    "schedule",
                    "terms",
                  ])
                    (f.elements.namedItem(name) as HTMLInputElement).value =
                      result[name];
                  alert(
                    "Verify all terms and payments against your loan document before saving.",
                  );
                } catch {
                  alert(
                    "Incomplete terms or unavailable provider. Enter the schedule manually.",
                  );
                }
              }}
            >
              Process loan image
            </button>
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
