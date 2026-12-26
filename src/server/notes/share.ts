import { currentUser, type User } from "@/server/auth/auth";
import { getDb } from "@/server/core/db";
import { json } from "@/server/core/guard";
import { folders, getNote, type Folder, type Note } from "@/server/notes/notes";
import { rowOf } from "@/server/files/user-files";

/* Who can open what that is shared, and the pictures that go with it. Every way in asks reach().
   A share is a note or a whole project. A link is its id; "<id>.<note or file>" is one thing in a shared project. Someone gets in because the link is
   open to anyone, or because their email address was invited, and then reads (1) or edits (2). In a project, a rule on a folder or a note can
   take that down to reading or to nothing for everyone but the owner; what is inside follows, unless it has a rule of its own.
   agents: the owner lets the agents of these people in as well. */
export const ID = /^[A-Za-z0-9_-]{16,40}$/, NOTE = /^[a-z0-9]{4,40}$/i;
export const PIC_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
export const MAX_PIC = 1_500_000; const MAX_PICS = 40, MAX_USER_PICS = 40_000_000;
export type Row = { id: string; user_id: string; note_id: string; edit: number; open: number; kind: "note" | "project"; agents: number };
export type File = { type: string; data: Uint8Array<ArrayBuffer> };
export type Can = 0 | 1 | 2;
/** owner: whose it is; note_id: the note or file that is meant, "" for the project itself; can: 0 when this person has to ask first. */
export type Reach = { id: string; s: Row; user_id: string; note_id: string; can: Can; own: boolean; me: User | null };

export const readNote = (userId: string, noteId: string): { note: Note; rev: number } | null => { const n = getNote(userId, noteId); return n && !n.note.trashed ? n : null; };
export const shareOf = (id: string): Row | undefined => (ID.test(id) ? (getDb().prepare("SELECT id, user_id, note_id, edit, open, kind, agents FROM shares WHERE id = ?").get(id) as Row | undefined) : undefined);
export const rulesOf = (share: string): Map<string, Can> => new Map((getDb().prepare("SELECT item, can FROM share_rules WHERE share_id = ?").all(share) as { item: string; can: Can }[]).map((r) => [r.item, r.can]));

/** The folders something is in, from the inside out, and the project at the end ("home" when it is in no other). */
export function wayUp(F: Folder[], folder: string): string[] {
  const by = new Map(F.map((f) => [f.id, f])), out: string[] = [];
  for (let f = by.get(folder); f && out.length < 60; f = by.get(f.parent)) { out.push(f.id); if (f.p && !by.has(f.parent)) return out; }
  return [...out, "home"];
}
/** What a rule leaves of someone's role: the closest one counts. */
export function under(rules: Map<string, Can>, role: Can, chain: string[]): Can { for (const x of chain) { const r = rules.get(x); if (r !== undefined) return Math.min(r, role) as Can; } return role; }

/** What this person can do with a share before any rule. The owner always reads it as the others do. */
export function roleOf(s: Row, me: User | null): Can {
  const p = me?.email ? (getDb().prepare("SELECT edit FROM share_people WHERE share_id = ? AND email = ?").get(s.id, me.email.toLowerCase()) as { edit: number } | undefined) : undefined;
  return Math.max(s.open ? 1 + s.edit : 0, p ? 1 + p.edit : 0, me?.id === s.user_id ? 1 : 0) as Can;
}
/** Someone at a link, or null when there is nothing there (or nothing they may know about). An agent comes in as the person it works for (src/server/agents/kit.ts). */
export const reach = (req: Request, key: string | null): Reach | null => reachAs(() => currentUser(req), key);
export function reachAs(who: User | null | (() => User | null), key: string | null): Reach | null {
  const [id, item = ""] = (key ?? "").split("."), s = shareOf(id); if (!s || (item && (s.kind !== "project" || !NOTE.test(item)))) return null;
  const me = typeof who === "function" ? who() : who, own = me?.id === s.user_id, role = roleOf(s, me), at = { id: key!, s, user_id: s.user_id, own, me };
  if (s.kind === "note") return { ...at, note_id: s.note_id, can: role };
  const F = folders(s.user_id); if (s.note_id !== "home" && !F.some((f) => f.id === s.note_id && f.p)) return null;
  if (!item || !role) return { ...at, note_id: "", can: role };
  const n = readNote(s.user_id, item), f = n ? undefined : rowOf(s.user_id, item); if (!n && (!f || f.gone || f.trashed || f.att)) return null;
  const up = wayUp(F, n ? n.note.folder : f!.folder); if (up[up.length - 1] !== s.note_id) return null;
  const can = under(rulesOf(s.id), role, [item, ...up]); return can ? { ...at, note_id: item, can } : null;
}
/** The answer for someone who isn't let in: they can ask. */
export function askFirst(r: Reach): Response {
  const a = r.me && (getDb().prepare("SELECT no FROM share_asks WHERE share_id = ? AND user_id = ?").get(r.s.id, r.me.id) as { no: number } | undefined);
  return json({ error: "private", kind: r.s.kind, me: r.me ? r.me.email : null, asked: a ? (a.no ? "no" : "yes") : null }, 403);
}

export const asText = (n: Note, rev: number) => ({ kind: n.kind, title: n.title, html: n.html, updated: n.updated, rev });
export const used = (html: string): string[] => [...new Set([...html.matchAll(/data-file="([a-z0-9]{4,40})"/gi)].map((m) => m[1]))];
/** The pictures of a note that are on the server already: ones an agent put there, and its owner's own files. */
export function notePics(user: string, html: string): string[] {
  const db = getDb(); return used(html).filter((id) => { const f = (db.prepare("SELECT type FROM files WHERE id = ? AND user_id = ?").get(id, user) as { type: string } | undefined) ?? mine(user, id); return !!f && PIC_TYPES.has(f.type); });
}
export const mine = (user: string, id: string) => { const f = rowOf(user, id); return f && !f.gone && !f.trashed && f.size ? f : undefined; };
/* Someone who edits could name any file of the owner in the note and have it handed over: only pictures that were in what they opened stay.
   (seen: what this share has shown, so taking a picture out and undoing that works) */
const seen = ((globalThis as unknown as { hubShown?: Map<string, Set<string>> }).hubShown ??= new Map<string, Set<string>>());
export function shown(share: string, html: string): Set<string> { const s = seen.get(share) ?? new Set<string>(); for (const id of used(html)) if (s.size < 5000) s.add(id); seen.delete(share); seen.set(share, s); if (seen.size > 2000) seen.delete(seen.keys().next().value!); return s; }
export function onlyShown(s: Row, was: string, html: string): string {
  const ok = shown(s.id, was), db = getDb();
  for (const id of used(html)) if (!ok.has(id) && (mine(s.user_id, id) || db.prepare("SELECT 1 FROM files WHERE id = ? AND user_id = ?").get(id, s.user_id))) html = html.replaceAll(`data-file="${id}"`, 'data-file=""');
  return html;
}

/** Keeps the request's body as a picture of the share; answers only when it can't. */
export async function keepPic(req: Request, s: Row, file: string): Promise<Response | null> {
  const type = (req.headers.get("content-type") ?? "").split(";")[0];
  if (!NOTE.test(file) || !PIC_TYPES.has(type)) return json({ error: "bad request" }, 400);
  if (Number(req.headers.get("content-length")) > MAX_PIC) return json({ error: "too large" }, 413);
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > MAX_PIC) return json({ error: "too large" }, 413);
  return storePic(s, file, type, data) ? null : json({ error: "storage full" }, 413);
}
/** False when there is no room. */
export function storePic(s: Row, file: string, type: string, data: Uint8Array<ArrayBuffer>): boolean {
  const db = getDb(), have = db.prepare("SELECT COUNT(*) AS n FROM share_files WHERE share_id = ? AND file_id <> ?").get(s.id, file) as { n: number };
  const all = db.prepare("SELECT COALESCE(SUM(LENGTH(f.data)), 0) AS n FROM share_files f JOIN shares s ON s.id = f.share_id WHERE s.user_id = ?").get(s.user_id) as { n: number };
  if (have.n >= (s.kind === "project" ? MAX_PICS * 10 : MAX_PICS) || all.n + data.length > MAX_USER_PICS) return false;
  db.prepare("INSERT INTO share_files (share_id, file_id, type, data) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, file_id) DO UPDATE SET type = excluded.type, data = excluded.data").run(s.id, file, type, data);
  return true;
}
