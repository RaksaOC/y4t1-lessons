/* The files a person puts in Spacebar: PDFs, pictures, recordings. What they are is in the table user_files, what is in them is on the disk
   (DATA_DIR/files/<person>/<id>), so a big one never goes through the database. public/shared/core/file-store.js is the other end.
   v is when what's in it changed and updated when its name, folder or bin did, both by the device's clock: the later one counts, as with
   everything in kv. A deleted file leaves a row behind (gone = 1), so the other devices take theirs away. */
import { createHash, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream, statfsSync } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { dataDir, getDb } from "@/server/core/db";
import { FILE_TYPE, fileName } from "@/server/files/files";

export const MAX_ONE = 50 * 1048576, MAX_ALL = 500 * 1048576;
const SPARE = 1.5e9, BIN = 30 * 864e5; // the disk keeps this much for the database and everything else
export const FILE_ID = /^[a-z0-9]{4,40}$/, FOLDER_ID = /^[A-Za-z0-9_-]{0,60}$/;
export type Meta = { id: string; name: string; type: string; folder: string; created: number; updated: number; att: number; trashed: number; note: string; v: number };
export type Row = Meta & { size: number; gone: number };

const dirOf = (user: string): string => path.join(/* turbopackIgnore: true */ dataDir(), "files", createHash("sha256").update(user).digest("hex").slice(0, 32));
const COLS = "id, name, type, folder, size, created, updated, att, trashed, note, v, gone";
export const rowOf = (user: string, id: string): Row | undefined => getDb().prepare(`SELECT ${COLS} FROM user_files WHERE user_id = ? AND id = ?`).get(user, id) as Row | undefined;
export const usedBy = (user: string): number => (getDb().prepare("SELECT COALESCE(SUM(size), 0) AS n FROM user_files WHERE user_id = ? AND gone = 0").get(user) as { n: number }).n;

/** What a page says about a file, made safe, or null. No time can be later than now: a clock that runs ahead would win for ever. */
export function metaOf(x: unknown): Meta | null {
  const o = x as Record<string, unknown>; if (!o || typeof o !== "object" || !FILE_ID.test(String(o.id ?? "")) || !FOLDER_ID.test(String(o.folder ?? ""))) return null;
  const now = Date.now(), t = (v: unknown) => Math.min(now, Math.max(0, Math.floor(Number(v) || 0))), type = String(o.type ?? "").split(";")[0].trim(), note = String(o.note ?? "");
  return { id: String(o.id), name: fileName(String(o.name ?? "")) || "File", type: FILE_TYPE.test(type) ? type : "application/octet-stream", folder: String(o.folder ?? ""), created: t(o.created) || now, updated: t(o.updated) || now, att: o.att ? 1 : 0, trashed: t(o.trashed), note: FILE_ID.test(note) ? note : "", v: t(o.v) || now };
}

/** All of them, deleted ones too. What has been in the bin for 30 days goes now. */
export async function listFiles(user: string): Promise<Row[]> {
  for (const f of getDb().prepare("SELECT id FROM user_files WHERE user_id = ? AND gone = 0 AND trashed > 0 AND trashed < ?").all(user, Date.now() - BIN) as { id: string }[]) await dropFile(user, f.id);
  return getDb().prepare(`SELECT ${COLS} FROM user_files WHERE user_id = ? ORDER BY created`).all(user) as Row[];
}

export type Kept = { ok: true; same?: true } | { error: string; why: "gone" | "big" | "full" | "disk" | "empty"; status: number };
const FULL: Kept = { error: "Your 500 MB for files is full.", why: "full", status: 413 }, BIG: Kept = { error: "Files can be up to 50 MB.", why: "big", status: 413 };
/** Keeps a file as it comes in. It gets its place only when all of it has arrived, so a broken connection never leaves half a file. */
export async function keepFile(user: string, m: Meta, body: WebStream<Uint8Array> | null, says: number): Promise<Kept> {
  const was = rowOf(user, m.id);
  if (was?.gone) return { error: "This file was deleted.", why: "gone", status: 410 };
  if (was && was.v >= m.v) return { ok: true, same: true };
  if (!body) return { error: "The file is empty.", why: "empty", status: 400 };
  const room = () => MAX_ALL - usedBy(user) + (rowOf(user, m.id)?.size ?? 0);
  if (says > MAX_ONE) return BIG; if (says > room()) return FULL;
  const dir = dirOf(user), part = path.join(dir, `${m.id}.${randomBytes(6).toString("hex")}.part`);
  try { const d = statfsSync(/* turbopackIgnore: true */ dataDir()); if (d.bavail * d.bsize < SPARE + Math.max(0, says || 0)) return { error: "The server has no room for files right now.", why: "disk", status: 507 }; } catch { /* unknown: go on */ }
  await mkdir(dir, { recursive: true });
  for (const f of await readdir(dir)) if (f.endsWith(".part")) { const s = await stat(path.join(dir, f)).catch(() => null); if (s && Date.now() - s.mtimeMs > 36e5) await rm(path.join(dir, f), { force: true }); }
  let size = 0; const count = new Transform({ transform(c: Uint8Array, _e, next) { size += c.length; if (size > MAX_ONE) next(new Error("big")); else next(null, c); } });
  try {
    await pipeline(Readable.fromWeb(body), count, createWriteStream(part, { mode: 0o600 }));
    const now = rowOf(user, m.id); // someone else may have been here while it came in
    if (now?.gone) { await rm(part, { force: true }); return { error: "This file was deleted.", why: "gone", status: 410 }; }
    if (now && now.v >= m.v) { await rm(part, { force: true }); return { ok: true, same: true }; }
    if (size > room()) { await rm(part, { force: true }); return FULL; }
    await rename(part, path.join(dir, m.id));
    const n = now && now.updated > m.updated ? { ...m, name: now.name, folder: now.folder, att: now.att, trashed: now.trashed, updated: now.updated } : m;
    getDb().prepare(`INSERT INTO user_files (user_id, id, name, type, folder, size, created, updated, att, trashed, note, v, gone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name, type = excluded.type, folder = excluded.folder, size = excluded.size, updated = excluded.updated, att = excluded.att, trashed = excluded.trashed, v = excluded.v`)
      .run(user, n.id, n.name, n.type, n.folder, size, n.created, n.updated, n.att, n.trashed, n.note, n.v);
    return { ok: true };
  } catch (e) { await rm(part, { force: true }).catch(() => {}); if ((e as Error).message === "big") return BIG; throw e; }
}

/** A new name, folder or a trip to the bin. */
export function setMeta(user: string, m: Meta): boolean {
  return !!getDb().prepare("UPDATE user_files SET name = ?, folder = ?, att = ?, trashed = ?, updated = ? WHERE user_id = ? AND id = ? AND gone = 0 AND updated < ?").run(m.name, m.folder, m.att, m.trashed, m.updated, user, m.id, m.updated).changes;
}
export async function dropFile(user: string, id: string): Promise<boolean> {
  const n = getDb().prepare("UPDATE user_files SET gone = 1, name = '', size = 0, note = '', folder = '', updated = ? WHERE user_id = ? AND id = ? AND gone = 0").run(Date.now(), user, id).changes;
  await rm(path.join(dirOf(user), id), { force: true }); return !!n;
}
export async function openFile(user: string, id: string): Promise<{ row: Row; size: number; body: ReadableStream<Uint8Array> } | null> {
  const row = rowOf(user, id); if (!row || row.gone) return null; const at = path.join(dirOf(user), id), s = await stat(at).catch(() => null);
  return s ? { row, size: s.size, body: Readable.toWeb(createReadStream(at)) as unknown as ReadableStream<Uint8Array> } : null;
}
/** Everything a person had, when their account is deleted. */
export const dropAll = (user: string): Promise<void> => rm(dirOf(user), { recursive: true, force: true });
