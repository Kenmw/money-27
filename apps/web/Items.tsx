import type { Item } from "../../packages/domain/items.ts";
export function Items({
  items,
  update,
  categories,
}: {
  items: Item[];
  update: (items: Item[]) => void;
  categories: string[];
}) {
  if (!items.length) return null;
  return (
    <>
      <p>
        Check each item. Item totals replace the category split and must add up
        to the MWK receipt total.
      </p>
      <input name="items" type="hidden" value={JSON.stringify(items)} />
      {items.map((item, index) => {
        function edit(key: keyof Item, value: string) {
          update(
            items.map((v, i) => (i === index ? { ...v, [key]: value } : v)),
          );
        }
        return (
          <fieldset key={index}>
            {(["name", "quantity", "price", "total"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  required
                  value={item[k]}
                  onChange={(e) => edit(k, e.target.value)}
                />
              </label>
            ))}
            <label>
              Category
              <select
                required
                value={categories.includes(item.category) ? item.category : ""}
                onChange={(e) => edit("category", e.target.value)}
              >
                <option value="">Choose category</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => update(items.filter((_, i) => i !== index))}
            >
              Remove item
            </button>
          </fieldset>
        );
      })}
      <label>
        <input required type="checkbox" />I verified the receipt and allocation
      </label>
      <button type="button" onClick={() => update([])}>
        Use manual entry
      </button>
    </>
  );
}
