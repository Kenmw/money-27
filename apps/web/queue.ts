import { entries, set, del } from "idb-keyval";
export type Pending = {
  previous?: unknown;
  photoFailed?: boolean;
  id: string;
  body: string;
  photo?: File;
};
export async function deliver(item: Pending) {
  const headers = { "X-Fin": "1", "Content-Type": "application/json" };
  const r = await fetch("/save", { method: "POST", headers, body: item.body });
  if (!r.ok) return r;
  if (item.photo?.size) {
    const result = await fetch("/receipt/" + item.id, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/octet-stream" },
      body: item.photo,
    });
    if (!result.ok) {
      item.photoFailed = true;
      await queue(item);
    }
    return result;
  }
  return r;
}
export async function pending() {
  return (await entries<string, Pending>()).filter(([k]) =>
    k.startsWith("fin:"),
  );
}
export async function queue(item: Pending) {
  await set("fin:" + item.id, {
    ...item,
    photo: item.photo?.size ? item.photo : undefined,
  });
}
export async function sync() {
  for (const [k, item] of await pending()) {
    const r = await deliver(item);
    if (r.ok) await del(k);
    else if (r.status === 401) break;
    else if (r.status === 409 && !item.photoFailed) {
      item.previous = (await r.json()).previous;
      await queue(item);
    }
  }
  return (await pending()).length;
}

export async function resolve(item: Pending, keepBoth: boolean) {
  if (keepBoth) {
    const id = crypto.randomUUID();
    await queue({
      ...item,
      id,
      previous: undefined,
      body: JSON.stringify({ ...JSON.parse(item.body), id }),
    });
  }
  await del("fin:" + item.id);
}
