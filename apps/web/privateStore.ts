import { get, set, update } from "idb-keyval";
import type { Pending } from "./queue.ts";
const keyName = "fin-local-key-v1";
const bytes = new TextEncoder();
type Box = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };
export type Envelope = { id: string; encrypted: Box; attachment?: Box };
async function deviceKey(create = false) {
  const existing = await get<CryptoKey>(keyName);
  if (existing) return existing;
  if (!create) throw Error("Device key unavailable");
  const generated = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  // Different tabs opening for the first time must converge on a single key.
  await update<CryptoKey>(keyName, (k) => k || generated);
  const stored = await get<CryptoKey>(keyName);
  if (!stored) throw Error("Unable to persist device key");
  return stored;
}
async function seal(label: string, buffer: ArrayBuffer) {
  const key = await deviceKey(true);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: bytes.encode(label) },
    key,
    buffer,
  );
  return { data, iv };
}
async function open(label: string, box: Box) {
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: box.iv, additionalData: bytes.encode(label) },
    await deviceKey(),
    box.data,
  );
}
async function encryptJson(label: string, value: unknown) {
  return seal(label, bytes.encode(JSON.stringify(value)).buffer);
}
async function decryptJson(label: string, box: Box) {
  return JSON.parse(new TextDecoder().decode(await open(label, box)));
}
export async function saveChoices(value: unknown) {
  await set("choices", { encrypted: await encryptJson("choices", value) });
}
export async function readChoices<T>(): Promise<T | undefined> {
  const data = await get("choices");
  return data?.encrypted
    ? decryptJson("choices", data.encrypted)
    : (data as T | undefined);
}
export async function protect(item: Pending): Promise<Envelope> {
  const { id, photo, ...rest } = item;
  const attachment = photo?.size
    ? await seal("photo:" + id, await photo.arrayBuffer())
    : undefined;
  return {
    id,
    encrypted: await encryptJson(id, {
      ...rest,
      name: photo?.name,
      type: photo?.type,
      hasFile: !!attachment,
    }),
    attachment,
  };
}
export async function unpack(row: Pending | Envelope): Promise<Pending> {
  // Retain in-flight records from pre-upgrade browsers. Never erase on decryption errors.
  if (!("encrypted" in row)) return row;
  const { name, type, hasFile, ...item } = await decryptJson(
    row.id,
    row.encrypted,
  );
  if (hasFile !== !!row.attachment) throw Error("Unreadable pending photo");
  const photo = row.attachment
    ? new File([await open("photo:" + row.id, row.attachment)], name, { type })
    : undefined;
  return { ...item, id: row.id, photo };
}
