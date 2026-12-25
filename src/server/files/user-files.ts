/* The files a person puts in Spacebar: PDFs, pictures, recordings. What they are is in the table user_files, what is in them is on the disk
   (DATA_DIR/files/<person>/<id>), so a big one never goes through the database. public/shared/core/file-store.js is the other end.
   v is when what's in it changed and updated when its name, folder or bin did, both by the device's clock: the later one counts, as with
   everything in kv. agent: the name of the agent that added it, "" when the person did. A deleted file leaves a row behind (gone = 1), so the other devices take theirs away. */
import { createHash, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream, statfsSync } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { publish } from "@/server/core/bus";
import { dataDir, getDb } from "@/server/core/db";
import { setting } from "@/server/core/settings";
import { FILE_TYPE, fileName } from "@/server/files/files";

/** How big a file can be, and all of a person's together. */
export const maxOne = (): number => setting("fileMb") * 1048576, maxAll = (): number => setting("filesMb") * 1048576;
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
const full = (): Kept => ({ error: `Your ${setting("filesMb")} MB for files is full.`, why: "full", status: 413 }), big = (): Kept => ({ error: `Files can be up to ${setting("fileMb")} MB.`, why: "big", status: 413 });
/** Keeps a file as it comes in. It gets its place only when all of it has arrived, so a broken connection never leaves half a file. */
export async function keepFile(user: string, m: Meta, body: WebStream<Uint8Array> | null, says: number, agent = ""): Promise<Kept> {
  const was = rowOf(user, m.id);
  if (was?.gone) return { error: "This file was deleted.", why: "gone", status: 410 };
  if (was && was.v >= m.v) return { ok: true, same: true };
  if (!body) return { error: "The file is empty.", why: "empty", status: 400 };
  const one = maxOne(), room = () => maxAll() - usedBy(user) + (rowOf(user, m.id)?.size ?? 0);
  if (says > one) return big(); if (says > room()) return full();
  const dir = dirOf(user), part = path.join(dir, `${m.id}.${randomBytes(6).toString("hex")}.part`);
  try { const d = statfsSync(/* turbopackIgnore: true */ dataDir()); if (d.bavail * d.bsize < SPARE + Math.max(0, says || 0)) return { error: "The server has no room for files right now.", why: "disk", status: 507 }; } catch { /* unknown: go on */ }
  await mkdir(dir, { recursive: true });
  for (const f of await readdir(dir)) if (f.endsWith(".part")) { const s = await stat(path.join(dir, f)).catch(() => null); if (s && Date.now() - s.mtimeMs > 36e5) await rm(path.join(dir, f), { force: true }); }
  let size = 0; const count = new Transform({ transform(c: Uint8Array, _e, next) { size += c.length; if (size > one) next(new Error("big")); else next(null, c); } });
  try {
    await pipeline(Readable.fromWeb(body), count, createWriteStream(part, { mode: 0o600 }));
    const now = rowOf(user, m.id); // someone else may have been here while it came in
    if (now?.gone) { await rm(part, { force: true }); return { error: "This file was deleted.", why: "gone", status: 410 }; }
    if (now && now.v >= m.v) { await rm(part, { force: true }); return { ok: true, same: true }; }
    if (size > room()) { await rm(part, { force: true }); return full(); }
    await rename(part, path.join(dir, m.id));
    const n = now && now.updated > m.updated ? { ...m, name: now.name, folder: now.folder, att: now.att, trashed: now.trashed, updated: now.updated } : m;
    getDb().prepare(`INSERT INTO user_files (user_id, id, name, type, folder, size, created, updated, att, trashed, note, v, gone, agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(user_id, id) DO UPDATE SET name = excluded.name, type = excluded.type, folder = excluded.folder, size = excluded.size, updated = excluded.updated, att = excluded.att, trashed = excluded.trashed, v = excluded.v`)
      .run(user, n.id, n.name, n.type, n.folder, size, n.created, n.updated, n.att, n.trashed, n.note, n.v, agent);
    return { ok: true };
  } catch (e) { await rm(part, { force: true }).catch(() => {}); if ((e as Error).message === "big") return big(); throw e; }
}

/** A file an agent sends: it is there on all of the person's devices at once. */
export async function keepAgentFile(user: string, f: { id: string; name: string; type: string; folder: string }, body: WebStream<Uint8Array> | null, says: number, agent: string): Promise<Kept> {
  const now = Date.now(), r = await keepFile(user, { id: f.id, name: f.name, type: f.type, folder: f.folder, created: now, updated: now, att: 0, trashed: 0, note: "", v: now }, body, says, agent || "An agent");
  if ("ok" in r) publish(`u:${user}`, { t: "files", agent, name: f.name }); return r;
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
/** The same file in someone else's account, when it is there and they have room for it: its new id, or null. */
export async function copyFile(from: string, id: string, to: string): Promise<string | null> {
  const f = await openFile(from, id); if (!f || f.row.trashed) { await f?.body.cancel(); return null; }
  const now = Date.now(), m: Meta = { id: randomBytes(9).toString("hex"), name: f.row.name, type: f.row.type, folder: "", created: now, updated: now, att: 0, trashed: 0, note: "", v: now };
  const r = await keepFile(to, m, f.body as never, f.size); if (!("ok" in r)) { await f.body.cancel().catch(() => {}); return null; } return m.id;
}
/** Everything a person had, when their account is deleted. */
export const dropAll = (user: string): Promise<void> => rm(dirOf(user), { recursive: true, force: true });
