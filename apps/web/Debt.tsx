import { go, Pair, Heading, Link, Blank } from "./ui.tsx";
import { full } from "./finance.ts";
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
  route,
}: {
  form: Form;
  loans: Loan[];
  worth: string;
  route: string[];
  accounts: { id: string; name: string }[];
}) {
  return (
    <div className="stack">
      <div className="actions">
        {[
          ["", "All loans"],
          ["new", "Enter loan terms"],
          ["import", "Review loan image"],
          ["compare", "Compare offers"],
        ].map(([path, label]) => (
          <button
            key={path}
            className={(route[1] || "") === path ? "primary" : "button"}
            onClick={() => go("loans" + (path ? "/" + path : ""))}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="card">
        <Heading title="Borrowing overview">
          <Link to="reports/net-worth">Net worth</Link>
        </Heading>
        <Pair name="Net worth" value={full(worth)} />
        <p className="explanation">
          Assets less outstanding principal. Enter zero outstanding for a
          comparison only. Borrowed funds and repayments are not posted
          automatically.
        </p>
      </section>
      {route[1] === "compare" && (
        <section className="card">
          <Heading title="Compare offers" />
          {loans.length === 0 ? (
            <Blank>Enter a loan to compare its cost.</Blank>
          ) : (
            loans.map((l) => (
              <button
                key={l.id}
                className="choice"
                onClick={() => go("loans/" + l.id)}
              >
                <span className="grow">
                  {l.lender}
                  <small>
                    Received {full(l.proceeds)} · Total due {full(l.total)} ·
                    Cost {full(l.cost)}
                  </small>
                </span>
                <b>{l.effective}%</b>
              </button>
            ))
          )}
        </section>
      )}
      {!["new", "import", "compare"].includes(route[1]) &&
        ["Active loans", "Offers and settled loans"].map((title, k) => (
          <section key={title} className="card">
            <Heading title={title} />
            {!loans.some((l) => Number(l.outstanding) > 0 === !k) && (
              <p className="explanation">No records yet.</p>
            )}
            {loans
              .filter((l) => Number(l.outstanding) > 0 === !k)
              .map((l) => (
                <details key={l.id} open={route[1] === l.id}>
                  <summary>
                    {l.lender} · {l.effective}% effective annual cost
                  </summary>
                  <Pair
                    name="Outstanding principal"
                    value={full(l.outstanding)}
                  />
                  <p>
                    Principal {l.principal} · Received {l.proceeds} · Withheld{" "}
                    {l.withheld} · Repayments {l.total} · Cost {l.cost}
                  </p>
                  <p>{l.terms}</p>
                  <pre>{l.schedule}</pre>
                  {Number(l.outstanding) > 0 && route[2] !== "pay" && (
                    <Link to={"loans/" + l.id + "/pay"}>Record repayment</Link>
                  )}
                  {Number(l.outstanding) > 0 &&
                    route[2] === "pay" &&
                    route[1] === l.id &&
                    form(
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
          </section>
        ))}
      {["new", "import"].includes(route[1]) && (
        <section className="card">
          <Heading title="Enter loan terms" />
          <p>
            Actual/365 XIRR uses one net deposit and all dated payments
            including charges. Deduct withheld fees only from proceeds.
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
              <div className="two">
                {[
                  "Advertised rate",
                  "Payment frequency",
                  "Processing fees",
                  "Insurance",
                  "Early settlement terms",
                  "Term",
                ].map((n) => (
                  <label key={n}>
                    {n}
                    <input name={"term-" + n} />
                  </label>
                ))}
              </div>
              <label>
                Other terms and notes
                <textarea name="terms" />
              </label>
              <label>
                Payments · YYYY-MM-DD amount, one per line
                <textarea required name="schedule" />
              </label>
            </>,
            "Calculate and save",
          )}
        </section>
      )}
    </div>
  );
}
