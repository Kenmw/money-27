import { entries, set, del, get } from "idb-keyval";
import { protect, unpack, type Envelope } from "./privateStore.ts";
export type Pending = {
  id: string;
  body: string;
  photo?: File;
  previous?: Record<string, string>;
  photoFailed?: boolean;
  posted?: boolean;
  failure?: string;
};
export const headers = { "X-Fin": "1", "Content-Type": "application/json" };
export const pending = async () =>
  Promise.all(
    (await entries<string, Pending | Envelope>())
      .filter(([k]) => typeof k === "string" && k.startsWith("fin:"))
      .map(async ([k, v]) => {
        if (k !== "fin:" + v.id) throw Error("Unexpected pending id");
        return unpack(v);
      }),
  );
export async function queue(item: Pending) {
  await set("fin:" + item.id, await protect(item));
}

export async function resolve(item: Pending, keepBoth = false) {
  if (keepBoth) {
    if (!item.previous || item.posted || item.photoFailed) throw Error();
    const id = crypto.randomUUID();
    await queue({
      id,
      body: JSON.stringify({ ...JSON.parse(item.body), id }),
      photo: item.photo,
    });
  }
  await del("fin:" + item.id);
}

async function deliver(item: Pending) {
  if (item.previous) return;
  if (!item.posted && !item.photoFailed) {
    const r = await fetch("/save", {
      method: "POST",
      headers,
      body: item.body,
    });
    if (r.status === 401) return 401;
    if (!r.ok) {
      if (r.status === 409) item.previous = (await r.json()).previous;
      item.failure =
        r.status === 400
          ? "Check the date, category, amounts and month lock."
          : "Posting failed. Check Activity before retrying.";
      await queue(item);
      return r.status;
    }
    if (item.photo?.size) {
      item.posted = true;
      item.failure = undefined;
      await queue(item);
    }
  }
  if (item.photo?.size) {
    const r = await fetch("/receipt/" + item.id, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/octet-stream" },
      body: item.photo,
    });
    if (!r.ok) {
      item.photoFailed = true;
      item.failure =
        r.status === 409
          ? "Another receipt is already attached."
          : r.status === 400 || r.status === 413
            ? "Check the format and size. Try JPEG."
            : "Upload interrupted.";
      await queue(item);
      return r.status;
    }
  }
  await del("fin:" + item.id);
  return 200;
}
// Avoid racing the foreground, online, retry and submit handlers. Web Locks
// also serialize delivery across tabs. The journal ID remains the server guard.
let tail: Promise<unknown> = Promise.resolve();
export function sync(id?: string) {
  const run = async () => {
    let status = 200;
    for (const candidate of await pending()) {
      if (id && id !== candidate.id) continue;
      const stored = await get<Pending | Envelope>("fin:" + candidate.id);
      if (!stored) continue;
      const item = await unpack(stored);
      const code = await deliver(item);
      if (code && code !== 200) status = code;
      if (code === 401) break;
    }
    return status;
  };
  const task = tail.then(() =>
    navigator.locks ? navigator.locks.request("fin-delivery", run) : run(),
  );
  tail = task.catch(() => {});
  return task;
}
