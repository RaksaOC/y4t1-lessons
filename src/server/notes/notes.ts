/* An account's notes and folders as the pages save them (rows in kv), for the parts of the server that write to them too:
   edit links (src/app/api/share) and agents (src/server/agents/mcp.ts). Every write is stamped newer than what was there and told to the open pages. */
import { randomBytes } from "node:crypto";
import { saved } from "@/server/core/bus";
import { getDb } from "@/server/core/db";

export type Note = { id: string; title: string; html: string; subject: string; folder: string; tags: string[]; pinned: boolean; created: number; updated: number; trashed: number; boards?: Record<string, unknown>; [k: string]: unknown };
/** p: a project, a folder at the top that the app shows on its own (projects.html). */
export type Folder = { id: string; n: string; parent: string; p?: number };
export const NOTE_ID = /^[a-z0-9]{4,40}$/i;
const PFX = "hub-note-", HIST = "hub-notehist-", FOLDERS = "hub-notes-folders";
export const MAX_NOTE = 2_000_000, MAX_TOTAL = 40_000_000;

export const newId = (): string => Date.now().toString(36) + randomBytes(4).toString("hex").slice(0, 5);
type Row = { value: string | null; t: number };
const row = (user: string, key: string) => getDb().prepare("SELECT value, t FROM kv WHERE user_id = ? AND key = ?").get(user, key) as Row | undefined;

/** Saves rows for the account, all or none. False when its storage is full. */
export function put(user: string, items: Record<string, unknown>, by = "", agent = ""): boolean {
  const db = getDb(), now = Date.now(), keys = Object.keys(items);
  const vals = keys.map((k) => (items[k] === null ? null : JSON.stringify(items[k])));
  const used = (db.prepare("SELECT COALESCE(SUM(LENGTH(value)), 0) AS n FROM kv WHERE user_id = ?").get(user) as { n: number }).n;
  if (vals.some((v) => v && v.length > MAX_NOTE) || used + vals.reduce((n, v) => n + (v?.length ?? 0), 0) > MAX_TOTAL) return false;
  const q = db.prepare(`INSERT INTO kv (user_id, key, value, t, st) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, t = MAX(excluded.t, kv.t + 1), st = excluded.st`);
  db.exec("BEGIN");
  try { keys.forEach((k, i) => q.run(user, k, vals[i], now, now)); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
  saved(user, keys, by, agent);
  return true;
}

function read(v: string | null | undefined): Note | null {
  if (!v) return null;
  try {
    const n = JSON.parse(v) as Note; if (!n || typeof n !== "object" || typeof n.id !== "string") return null;
    return { ...n, title: String(n.title ?? ""), html: String(n.html ?? ""), folder: String(n.folder ?? ""), subject: String(n.subject ?? ""), tags: Array.isArray(n.tags) ? n.tags.map(String) : [], pinned: !!n.pinned, created: Number(n.created) || 0, updated: Number(n.updated) || 0, trashed: Number(n.trashed) || 0 };
  } catch { return null; }
}
/** One note, and rev: the stamp of this version of it. */
export function getNote(user: string, id: string): { note: Note; rev: number } | null {
  if (!NOTE_ID.test(id)) return null;
  const r = row(user, PFX + id), note = read(r?.value);
  return r && note ? { note, rev: r.t } : null;
}
export function allNotes(user: string): Note[] {
  const rows = getDb().prepare("SELECT value FROM kv WHERE user_id = ? AND key >= 'hub-note-' AND key < 'hub-note.' AND value IS NOT NULL").all(user) as { value: string }[];
  return rows.map((r) => read(r.value)).filter((n): n is Note => !!n).sort((a, b) => b.updated - a.updated);
}
export function putNote(user: string, n: Note, by = "", agent = "", extra: Record<string, unknown> = {}): boolean { return put(user, { [PFX + n.id]: n, ...extra }, by, agent); }

/** The note as it is now goes into its version history, so a change by someone else can be taken back in the app. */
export function history(user: string, n: Note, label = 0, every = 0): Record<string, unknown> {
  let h: { t: number; title: string; html: string; ai?: number }[] = [];
  try { const v = JSON.parse(row(user, HIST + n.id)?.value ?? "[]"); if (Array.isArray(v)) h = v; } catch { /* starts again */ }
  if ((!n.html && !n.title) || (h[0] && ((h[0].html === n.html && h[0].title === n.title) || Date.now() - h[0].t < every))) return {};
  h = [{ t: Date.now(), title: n.title, html: n.html, ai: label }, ...h].slice(0, 20);
  while (h.length > 1 && JSON.stringify(h).length > 1.5e6) h.pop();
  return { [HIST + n.id]: h };
}

export function folders(user: string): Folder[] {
  try {
    const v = JSON.parse(row(user, FOLDERS)?.value ?? "[]") as Folder[];
    return Array.isArray(v) ? v.filter((f) => f && f.id && typeof f.n === "string").map((f) => ({ ...f, parent: f.parent || "" })) : [];
  } catch { return []; }
}
export const putFolders = (user: string, f: Folder[], agent = ""): boolean => put(user, { [FOLDERS]: f }, "", agent);
