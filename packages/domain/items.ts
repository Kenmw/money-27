import { Decimal } from "decimal.js";
import { amount } from "./index.ts";
export type Item = {
  name: string;
  category: string;
  quantity: string;
  price: string;
  total: string;
};
export function review(items: Item[], total: string) {
  if (!Array.isArray(items) || items.length > 80) throw Error();
  let uncertain = false;
  const checked = items.map(({ name, category, quantity, price, total }) => {
    if (
      [name, category, quantity, price, total].some(
        (v) => typeof v !== "string" || v.length > 120,
      ) ||
      !/^\d{1,8}(\.\d{1,4})?$/.test(quantity) ||
      new Decimal(quantity).lte(0)
    )
      throw Error();
    if (
      new Decimal(quantity).times(amount(price)).toFixed(2) !==
      new Decimal(amount(total, true)).toFixed(2)
    )
      uncertain = true;
    return { name, category, quantity, price, total };
  });
  const difference = new Decimal(amount(total, true))
    .minus(Decimal.sum(0, ...checked.map((i) => i.total)))
    .toFixed(2);
  return { items: checked, uncertain, difference };
}
