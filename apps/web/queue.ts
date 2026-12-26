import { entries, set, del } from "idb-keyval";
type Pending = { id: string; body: string; photo?: File };
export async function deliver(item: Pending) {
  const headers = { "X-Fin": "1", "Content-Type": "application/json" };
  const r = await fetch("/save", { method: "POST", headers, body: item.body });
  if (!r.ok) return r;
  if (item.photo?.size)
    return fetch("/receipt/" + item.id, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/octet-stream" },
      body: item.photo,
    });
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
  }
  return (await pending()).length;
}
