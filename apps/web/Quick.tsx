import { Items } from "./Items.tsx";
import type { Item } from "../../packages/domain/items.ts";
import { Decimal } from "decimal.js";
import type { Editor } from "./model.ts";
export function Quick({
  s,
  field,
  category,
  form,
  items,
  updateItems,
  wait,
  say,
}: Editor & {
  items: Item[];
  updateItems: (v: Item[]) => void;
  wait: (b: boolean) => void;
  say: (v: string) => void;
}) {
  return (
    <aside>
      <section>
        <h2>Quick expense</h2>
        {form(
          "expense",
          <>
            {field("cost", "Amount · MWK")}
            <details>
              <summary>Add amounts</summary>
              <label>
                Amounts separated by +
                <input placeholder="100 + 25.50" data-sum="true" />
              </label>
              <button
                type="button"
                onClick={(e) => {
                  const f = e.currentTarget.form!;
                  const parts = f
                    .querySelector<HTMLInputElement>("[data-sum]")!
                    .value.split("+")
                    .map((x) => x.trim());
                  if (parts.every((x) => /^\d{1,14}(\.\d{1,2})?$/.test(x)))
                    (f.elements.namedItem("cost") as HTMLInputElement).value =
                      Decimal.sum(...parts).toFixed(2);
                  else say("Use positive amounts separated by +");
                }}
              >
                Use total
              </button>
            </details>
            {[
              ...new Set(
                s.history
                  .filter(
                    (h) =>
                      h.kind === "expense" &&
                      s.rows.some((r) => !r.archived && r.name === h.tags),
                  )
                  .map((h) => h.tags),
              ),
            ]
              .slice(0, 3)
              .map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={(e) => {
                    (
                      e.currentTarget.form!.elements.namedItem(
                        "category",
                      ) as HTMLSelectElement
                    ).value = c;
                  }}
                >
                  {c}
                </button>
              ))}
            {category}
            <label>
              Pay from
              <select name="account">
                {s.cards.map((c) => (
                  <option value={c.account} key={c.name}>
                    Card · {c.name}
                  </option>
                ))}
                {s.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Purchase date
              <input
                type="date"
                name="date"
                required
                defaultValue={s.date}
                max={s.date}
              />
            </label>
            <details>
              <summary>Receipt, note, split or foreign currency</summary>
              <label>
                Camera or gallery · up to 12 MB
                <input type="file" accept="image/*" name="photo" />
              </label>
              <button
                type="button"
                onClick={async (e) => {
                  const f = e.currentTarget.form!;
                  const file = new FormData(f).get("photo") as File;
                  if (
                    !file.size ||
                    !confirm(
                      "Send a resized copy of this receipt to your configured AI provider?",
                    )
                  )
                    return;
                  wait(true);
                  try {
                    const r = await fetch("/receipt/process", {
                      method: "POST",
                      headers: {
                        "X-Fin": "1",
                        "Content-Type": "application/octet-stream",
                      },
                      body: file,
                    });
                    if (!r.ok) throw Error();
                    const v = await r.json();
                    updateItems(v.items);
                    const duplicate = s.history.find(
                      (h) =>
                        h.kind === "expense" &&
                        h.day === v.date &&
                        h.original &&
                        new Decimal(h.original).eq(v.total),
                    );
                    if (duplicate)
                      alert(
                        "Possible duplicate. Existing " +
                          duplicate.day +
                          " " +
                          duplicate.memo +
                          " " +
                          duplicate.original +
                          " / Suggested " +
                          v.date +
                          " " +
                          v.merchant +
                          " " +
                          v.total,
                      );
                    if (
                      v.uncertain ||
                      (v.items.length && v.difference !== "0.00")
                    )
                      alert(
                        "Review quantities and prices. Total difference: " +
                          v.difference,
                      );

                    for (const [k, x] of Object.entries({
                      memo: v.merchant,
                      date: v.date,
                      cost: v.total,
                      currency: "MWK",
                    }))
                      (f.elements.namedItem(k) as HTMLInputElement).value = x;
                    say(
                      "Review all suggestions against the original before saving.",
                    );
                  } catch {
                    say("Provider unavailable or uncertain. Enter manually.");
                  } finally {
                    wait(false);
                  }
                }}
              >
                Process with AI
              </button>
              <Items
                items={items}
                update={updateItems}
                categories={s.rows
                  .filter((r) => !r.archived)
                  .map((r) => r.name)}
              />
              <label>
                Note
                <input name="memo" />
              </label>
              <label>
                Currency
                <input name="currency" defaultValue="MWK" />
              </label>
              <label>
                MWK per unit
                <input name="rate" />
              </label>
              <label>
                Second category
                <select name="second">
                  {s.rows
                    .filter((r) => !r.archived)
                    .map((r) => (
                      <option value={r.name} key={r.name}>
                        {r.parent ? r.parent + " / " : ""}
                        {r.label}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Amount assigned to second category (MWK)
                <input name="split" />
              </label>
            </details>
          </>,
          "Save expense",
        )}
      </section>
    </aside>
  );
}
