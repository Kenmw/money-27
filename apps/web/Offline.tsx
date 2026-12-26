import { useState } from "react";
import { queue } from "./queue.ts";
import { amount, today } from "../../packages/domain/index.ts";
export type Options = {
  accounts: { name: string; id: string }[];
  categories: { name: string; label: string }[];
};
export function Offline({ choices }: { choices: Options }) {
  const [msg, say] = useState("");
  return (
    <section>
      <h1>Offline expense</h1>
      <p>
        Entries stay on this device until you reconnect and authenticate.
        Browser storage may be cleared by iOS.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const data = new FormData(f);
          const id = crypto.randomUUID();
          try {
            await queue({
              id,
              body: JSON.stringify({
                id,
                action: "expense",
                date: data.get("date"),
                cost: amount(String(data.get("cost")), true),
                category: data.get("category"),
                account: data.get("account"),
              }),
              photo: data.get("photo") as File,
            });
            f.reset();
            say("Saved on device · pending sync");
          } catch {
            say("Unable to queue. Check amount and device storage.");
          }
        }}
      >
        <label>
          Amount · MWK
          <input required inputMode="decimal" name="cost" />
        </label>
        <label>
          Category
          <select name="category">
            {choices.categories.map((c) => (
              <option value={c.name} key={c.name}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Pay from
          <select name="account">
            {choices.accounts.map((a) => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            name="date"
            required
            type="date"
            defaultValue={today()}
            max={today()}
          />
        </label>
        <label>
          Receipt
          <input type="file" name="photo" accept="image/*" />
        </label>
        <button>Queue expense</button>
      </form>
      <p role="status">{msg}</p>
      <button onClick={() => location.reload()}>Reconnect</button>
    </section>
  );
}
