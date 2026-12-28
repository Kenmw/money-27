import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile, unlink, statfs } from "node:fs/promises";
import sharp from "sharp";
import { sql } from "./db.ts";
import { today } from "../../packages/domain/index.ts";
const root = process.env.FIN_ROOT + "/receipts/";
export async function receipt(entry: string) {
  const [r] = await sql`select * from receipts where entry=${entry}`;
  if (!r) throw Error();
  return { file: await readFile(root + r.path), mime: r.mime };
}
export async function upload(entry: string, data: Buffer) {
  const digest = createHash("sha256").update(data).digest("hex");
  const [prior] = await sql`select digest from receipts where entry=${entry}`;
  if (prior) return prior.digest === digest;
  if (
    !(await sql`select from journal where id=${entry} and kind='expense'`)
      .length
  )
    throw Error();
  const disk = await statfs(root);
  if (disk.bavail * disk.bsize < Math.max(128 * 1024 * 1024, 2 * data.length))
    throw Error();
  const photo = sharp(data, { limitInputPixels: 50000000 });
  const meta = await photo.metadata();
  if (
    !["jpeg", "png", "webp", "heif"].includes(meta.format) ||
    (meta.pages && meta.pages > 1)
  )
    throw Error();
  await photo.resize(128).jpeg().toBuffer();
  const dir = today().slice(0, 7).replace("-", "/");
  await mkdir(root + dir, { recursive: true, mode: 0o700 });
  const path = dir + "/" + randomUUID();
  await writeFile(root + path, data, { flag: "wx", mode: 0o600 });
  try {
    const rows =
      await sql`insert into receipts values(${entry},${path},${"image/" + meta.format},${digest}) on conflict do nothing returning entry`;
    if (!rows.length) {
      await unlink(root + path);
      return (
        (await sql`select digest from receipts where entry=${entry}`)[0]
          ?.digest === digest
      );
    }
  } catch (error) {
    // A lost commit response must never remove an attached original.
    const [record] = await sql`select path from receipts where entry=${entry}`;
    if (record?.path !== path) await unlink(root + path).catch(() => {});
    throw error;
  }
  return true;
}
