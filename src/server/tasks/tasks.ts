/* Tasks: what is on a page of the kind "tasks" (public/features/tasks). The page itself is a note; its tasks are here, and their titles are in the
   note's html, so the list, search and agents see them.
   A board is a set of records: tasks, their subtasks and files, columns and labels. Every field has a stamp of its own (s) and the later one counts,
   so two people, or a phone that was offline, never write over each other's work. x is when a record was deleted, 0 when it wasn't.
   Who wrote a message or changed something is what the server knows about them, never what a page says. */
import { createHash, randomBytes } from "node:crypto";
import { noteRoom, publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { type Row as FileRow, rowOf } from "@/server/files/user-files";
import { folders, getNote, putNote } from "@/server/notes/notes";
import { rulesOf, type Row as Share, under, wayUp } from "@/server/notes/share";

export type Rec = { k: string; f: Record<string, unknown>; s: Record<string, number> };
export type Recs = Record<string, Rec>;
export const REC_ID = /^[a-z0-9]{2,40}$/, MAX_BOARD = 3_000_000;
const MAX_RECS = 6000, FORGET = 60 * 864e5;

/* ---------- what a field may hold ---------- */
type Check = (v: unknown) => unknown; // undefined: not allowed
const text = (max: number, lines = false): Check => (v) => (typeof v === "string" ? (lines ? v.replace(/\r/g, "") : v.replace(/\s+/g, " ")).slice(0, max) : undefined);
const num = (min: number, max: number): Check => (v) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);
const id: Check = (v) => (v === "" || REC_ID.test(String(v)) ? String(v) : undefined), ids = (max: number): Check => (v) => (Array.isArray(v) ? [...new Set(v.map(String).filter((x) => REC_ID.test(x)))].slice(0, max) : undefined);
const day: Check = (v) => (v === "" || /^\d{4}-\d\d-\d\d$/.test(String(v)) ? String(v) : undefined), color: Check = (v) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : undefined);
const one = (...of: string[]): Check => (v) => (of.includes(v as string) ? v : undefined);
const time = num(0, 9e12), place = num(-1e15, 1e15);
const FIELDS: Record<string, Record<string, Check>> = {
  task: { t: text(300), d: text(20_000, true), col: id, pos: place, who: ids(20), pri: num(0, 4), lab: ids(20), start: day, due: day, made: time, done: time, by: id, type: one("task", "doc", "read", "art", "new", "up", "bug"), rep: one("", "day", "week", "month"), num: num(1, 1e6), x: time },
  sub: { task: id, t: text(300), done: num(0, 1), pos: place, x: time },
  file: { task: id, n: text(200), type: text(100), size: num(0, 1e12), made: time, by: id, x: time },
  col: { n: text(60), c: color, pos: place, end: num(0, 1), x: time },
  label: { n: text(40), c: color, x: time },
};

/** Puts changes into a board. Returns the records that are different now; a record's kind never changes. */
export function merge(into: Recs, from: unknown, now = Date.now()): string[] {
  const out: string[] = []; if (!from || typeof from !== "object") return out;
  let left = MAX_RECS - Object.keys(into).length;
  for (const [key, raw] of Object.entries(from as Record<string, Rec>)) {
    const had = Object.hasOwn(into, key) ? into[key] : undefined, k = had?.k ?? String(raw?.k ?? ""), may = Object.hasOwn(FIELDS, k) ? FIELDS[k] : undefined;
    if (!REC_ID.test(key) || !may || !raw.f || typeof raw.f !== "object" || !raw.s || typeof raw.s !== "object") continue;
    const r: Rec = had ?? { k, f: {}, s: {} }; let hit = false;
    for (const name of Object.keys(raw.f)) {
      const v = Object.hasOwn(may, name) ? may[name](raw.f[name]) : undefined, t = Math.min(Number(raw.s[name]) || 0, now + 5000), was = r.s[name] ?? 0;
      if (v === undefined || t <= 0 || t < was || (t === was && JSON.stringify(v) <= JSON.stringify(r.f[name]))) continue; // the same moment: everyone picks the same one
      if (JSON.stringify(v) !== JSON.stringify(r.f[name])) hit = true; r.f[name] = v; r.s[name] = t;
    }
    if (hit && (had || left-- > 0)) { into[key] = r; out.push(key); }
  }
  return out;
}

export function getBoard(user: string, note: string): { recs: Recs; rev: number } {
  const r = getDb().prepare("SELECT doc, rev FROM task_boards WHERE user_id = ? AND note_id = ?").get(user, note) as { doc: string; rev: number } | undefined;
  return r ? { recs: JSON.parse(r.doc) as Recs, rev: r.rev } : { recs: {}, rev: 0 };
}
/** via: the agent that did it for them. */
export type Who = { user: string | null; key: string; name: string; via?: string };
export const called = (w: Who): string => (w.via ? `${w.name} (${w.via})` : w.name);
/** Saves changes. own: by the owner's page, which keeps the note itself in step; for everyone else the note is changed here. */
export function saveBoard(user: string, note: string, from: unknown, who: Who, o: { by?: string; own?: boolean; files?: boolean } = {}): { rev: number; hits: string[]; numbered?: boolean } | null {
  const db = getDb(), now = Date.now(); let was: Recs = {}, recs: Recs = {}, hits: string[] = [], rev = 0, numbered = false;
  db.exec("BEGIN IMMEDIATE");
  try {
    const at = getBoard(user, note); recs = at.recs; rev = at.rev; was = structuredClone(recs);
    /* a file is only on a board because it was put there: naming one of the owner's other files doesn't hand it over */
    const safe = o.own || o.files || !from || typeof from !== "object" ? from : Object.fromEntries(Object.entries(from as Recs).filter(([k, r]) => (Object.hasOwn(recs, k) ? recs[k].k : r?.k) !== "file" || Object.hasOwn(recs, k)));
    hits = merge(recs, safe, now);
    for (const h of hits) { // who made something is not up to the page
      const r = recs[h]; if ("by" in r.f) { const by = was[h]?.f.by ?? who.key; if (r.f.by !== by) r.f.by = by; }
    }
    /* a task gets its number here, so two made at the same moment never share one */
    let n = Math.max(0, ...Object.values(recs).map((r) => Number(r.f.num) || 0)); for (const h of hits) { const r = recs[h]; if (r.k === "task" && !r.f.num) { r.f.num = ++n; r.s.num = now; numbered = true; } }
    for (const [k, r] of Object.entries(recs)) if (Number(r.f.x) && Number(r.f.x) < now - FORGET) delete recs[k];
    if (hits.length) {
      const doc = JSON.stringify(recs); if (doc.length > MAX_BOARD) { db.exec("ROLLBACK"); return null; }
      rev++; db.prepare("INSERT INTO task_boards (user_id, note_id, doc, rev, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, note_id) DO UPDATE SET doc = excluded.doc, rev = excluded.rev, updated = excluded.updated").run(user, note, doc, rev, now);
      for (const e of events(was, recs, hits)) tellIn(user, note, e.task, who, e.what, e.arg, now);
    }
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  if (!hits.length) return { rev, hits };
  if (!o.own) { const n = getNote(user, note), html = asHtml(recs); if (n && n.note.html !== html) putNote(user, { ...n.note, html, updated: now }); }
  ring(user, note, { rev, by: o.by ?? "" }); assigned(user, note, was, recs, hits, who); return { rev, hits, numbered };
}
const ring = (user: string, note: string, m: Record<string, unknown>): void => { const msg = { t: "tasks", id: note, ...m }; publish(`u:${user}`, msg); publish(noteRoom(user, note), msg); };
export function dropBoard(user: string, note: string): void { const db = getDb(); db.prepare("DELETE FROM task_boards WHERE user_id = ? AND note_id = ?").run(user, note); db.prepare("DELETE FROM task_talk WHERE user_id = ? AND note_id = ?").run(user, note); }

const esc = (s: unknown): string => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const live = (recs: Recs, k: string): [string, Rec][] => Object.entries(recs).filter(([, r]) => r.k === k && !r.f.x).sort((a, b) => Number(a[1].f.pos ?? 0) - Number(b[1].f.pos ?? 0) || (a[0] < b[0] ? -1 : 1));
/** The tasks as a note reads: the same as TaskStore.html on the page. */
export function asHtml(recs: Recs): string {
  const T = live(recs, "task");
  return live(recs, "col").map(([c, col]) => { const L = T.filter(([, t]) => t.f.col === c); return L.length ? `<h3>${esc(col.f.n)}</h3><ul class="checklist">${L.map(([, t]) => `<li data-checked="${t.f.done ? "true" : "false"}">${esc(t.f.t) || "Untitled"}</li>`).join("")}</ul>` : ""; }).join("");
}

/* ---------- people ---------- */
/** Someone on this owner's boards. The same before and after an invited person makes an account, and it doesn't give their address away. */
export const keyOf = (owner: string, email: string): string => createHash("sha256").update(`task:${owner}:${email.toLowerCase()}`).digest("hex").slice(0, 16);
type Person = { key: string; name: string; picture: string; email?: string; owner?: true; wait?: true; user: string | null };
/** Everyone who can open this board: its owner, and who was invited to it or to its project. */
export function people(owner: string, note: string): Person[] {
  const db = getDb(), me = db.prepare("SELECT name, email, picture FROM users WHERE id = ?").get(owner) as { name: string; email: string; picture: string } | undefined, n = getNote(owner, note); if (!me || !n) return [];
  const out: Person[] = [{ key: keyOf(owner, me.email), name: me.name || "Owner", picture: me.picture, email: me.email, owner: true, user: owner }], up = wayUp(folders(owner), n.note.folder), seen = new Set([me.email.toLowerCase()]);
  for (const s of db.prepare("SELECT id, user_id, note_id, edit, open, kind, agents FROM shares WHERE user_id = ? AND ((kind = 'note' AND note_id = ?) OR (kind = 'project' AND note_id = ?))").all(owner, note, up[up.length - 1]) as Share[]) {
    if (s.kind === "project" && !under(rulesOf(s.id), 1, [note, ...up])) continue;
    for (const p of db.prepare("SELECT p.email, u.id, u.name, u.picture, (SELECT 1 FROM share_log l WHERE l.share_id = p.share_id AND l.user_id = u.id LIMIT 1) AS came FROM share_people p LEFT JOIN users u ON lower(u.email) = p.email WHERE p.share_id = ? ORDER BY p.added").all(s.id) as { email: string; id: string | null; name: string | null; picture: string | null; came: number | null }[]) {
      if (seen.has(p.email)) continue; seen.add(p.email);
      const came = !!p.came || !!(p.id && db.prepare("SELECT 1 FROM task_talk WHERE user_id = ? AND author = ? LIMIT 1").get(owner, p.id));
      out.push({ key: keyOf(owner, p.email), name: came ? p.name || "Someone" : "Invited", picture: came ? (p.picture ?? "") : "", email: p.email, user: p.id, ...(came ? {} : { wait: true as const }) });
    }
  }
  return out;
}
/** What a page gets to know about them: addresses are for the owner. */
export const shownPeople = (L: Person[], own: boolean) => L.map(({ key, name, picture, email, owner, wait }) => ({ key, name: wait && own ? email! : name, picture, owner, wait }));
function assigned(owner: string, note: string, was: Recs, recs: Recs, hits: string[], who: Who): void {
  let P: Person[] | null = null;
  for (const h of hits) {
    const r = recs[h]; if (r.k !== "task" || r.f.x) continue; const old = new Set((was[h]?.f.who as string[]) ?? []);
    for (const k of (r.f.who as string[]) ?? []) if (!old.has(k) && k !== who.key) { const p = (P ??= people(owner, note)).find((x) => x.key === k); if (p?.user) publish(`u:${p.user}`, { t: "task", task: h, what: "who", name: called(who), title: String(r.f.t ?? ""), ...linkFor(owner, note, h, p.user) }); }
  }
}
/** Where someone opens a task: the owner in the app, the others on the link they were invited to. */
export function linkFor(owner: string, note: string, task: string, user: string): { url: string } {
  if (user === owner) return { url: `/notes?note=${note}&task=${task}` }; const db = getDb(), n = getNote(owner, note), up = wayUp(folders(owner), n?.note.folder ?? "");
  const S = db.prepare("SELECT s.id, s.kind FROM shares s JOIN share_people p ON p.share_id = s.id JOIN users u ON lower(u.email) = p.email WHERE s.user_id = ? AND u.id = ? AND (s.note_id = ? OR s.note_id = ?) ORDER BY s.kind").all(owner, user, note, up[up.length - 1]) as { id: string; kind: string }[], s = S[0];
  return { url: s ? (s.kind === "note" ? `/s/${s.id}?task=${task}` : `/s/${s.id}#${note}`) : "" };
}

/* ---------- what happened, and what was said ---------- */
type Event = { task: string; what: string; arg: unknown };
function events(was: Recs, now: Recs, hits: string[]): Event[] {
  const out: Event[] = [];
  for (const h of hits) {
    const a = was[h], b = now[h];
    if (b.k === "file" && !a && !b.f.x) out.push({ task: String(b.f.task), what: "file", arg: b.f.n }); if (b.k !== "task" || b.f.x) continue;
    if (!a) { out.push({ task: h, what: "made", arg: "" }); if ((b.f.who as string[])?.length) out.push({ task: h, what: "who", arg: b.f.who }); continue; }
    if (a.f.col !== b.f.col) out.push({ task: h, what: "col", arg: String(now[String(b.f.col)]?.f.n ?? "") });
    if (JSON.stringify(a.f.who ?? []) !== JSON.stringify(b.f.who ?? [])) out.push({ task: h, what: "who", arg: b.f.who });
    for (const k of ["due", "pri"]) if ((a.f[k] || "") !== (b.f[k] || "")) out.push({ task: h, what: k, arg: b.f[k] || "" });
  }
  return out.slice(0, 40);
}
export const newKey = (): string => randomBytes(9).toString("hex");
const AGAIN = 10 * 60_000, KEEP = 400;
/** The same person changing the same thing again soon after stays one line. */
function tellIn(owner: string, note: string, task: string, who: Who, what: string, arg: unknown, now: number): void {
  if (!REC_ID.test(task)) return; const db = getDb(), a = JSON.stringify(arg ?? "").slice(0, 2000);
  const last = db.prepare("SELECT id, what, author, name, via, t FROM task_talk WHERE user_id = ? AND note_id = ? AND task = ? ORDER BY t DESC, rowid DESC LIMIT 1").get(owner, note, task) as { id: string; what: string; author: string | null; name: string; via: string; t: number } | undefined;
  if (last && last.what === what && last.via === (who.via ?? "") && last.author === who.user && last.name === who.name && last.t > now - AGAIN && what !== "file") { db.prepare("UPDATE task_talk SET arg = ?, t = ? WHERE id = ?").run(a, now, last.id); return; }
  db.prepare("INSERT INTO task_talk (id, user_id, note_id, task, author, name, what, arg, t, via) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(newKey(), owner, note, task, who.user, who.name, what, a, now, who.via ?? "");
  db.prepare("DELETE FROM task_talk WHERE user_id = ? AND note_id = ? AND task = ? AND what <> 'say' AND id NOT IN (SELECT id FROM task_talk WHERE user_id = ? AND note_id = ? AND task = ? AND what <> 'say' ORDER BY t DESC LIMIT ?)").run(owner, note, task, owner, note, task, KEEP);
}
type Line = { id: string; author: string | null; name: string; what: string; arg: string; t: number; edited: number; via: string; picture: string | null };
export function talk(owner: string, note: string, task: string, me: string | null) {
  return (getDb().prepare("SELECT l.id, l.author, COALESCE(u.name, l.name) AS name, l.what, l.arg, l.t, l.edited, l.via, u.picture FROM task_talk l LEFT JOIN users u ON u.id = l.author WHERE l.user_id = ? AND l.note_id = ? AND l.task = ? ORDER BY l.t DESC, l.rowid DESC LIMIT 500").all(owner, note, task) as Line[])
    .reverse().map(({ author, arg, via, ...l }) => ({ ...l, name: via ? `${l.name} (${via})` : l.name, arg: JSON.parse(arg) as unknown, mine: !!me && author === me }));
}
/** How many messages each task has. */
export const counts = (owner: string, note: string): Record<string, number> => Object.fromEntries((getDb().prepare("SELECT task, COUNT(*) AS n FROM task_talk WHERE user_id = ? AND note_id = ? AND what = 'say' GROUP BY task").all(owner, note) as { task: string; n: number }[]).map((r) => [r.task, r.n]));
export const MAX_SAY = 4000;
export function say(owner: string, note: string, task: string, who: Who & { user: string }, words: string, at: string[], by = ""): boolean {
  const r = getBoard(owner, note).recs, rec = Object.hasOwn(r, task) ? r[task] : undefined; if (rec?.k !== "task" || rec.f.x) return false;
  getDb().prepare("INSERT INTO task_talk (id, user_id, note_id, task, author, name, what, arg, t, via) VALUES (?, ?, ?, ?, ?, ?, 'say', ?, ?, ?)").run(newKey(), owner, note, task, who.user, who.name, JSON.stringify(words), Date.now(), who.via ?? "");
  ring(owner, note, { talk: task, by });
  /* who hears about it: the people the task is for, who made it, and who was named with an @ */
  const P = people(owner, note), told = new Set([...((rec.f.who as string[]) ?? []), String(rec.f.by ?? ""), ...at]);
  for (const p of P) if (p.user && p.user !== who.user && told.has(p.key)) publish(`u:${p.user}`, { t: "task", task, what: at.includes(p.key) ? "at" : "say", name: called(who), title: String(rec.f.t ?? ""), ...linkFor(owner, note, task, p.user) });
  return true;
}
/** Changes a message (words) or takes it back (null). Their own; the owner of the board can take any away. */
export function resay(owner: string, note: string, line: string, me: string, words: string | null, by = ""): boolean {
  const db = getDb(), l = db.prepare("SELECT task, author FROM task_talk WHERE id = ? AND user_id = ? AND note_id = ? AND what = 'say'").get(line, owner, note) as { task: string; author: string | null } | undefined;
  if (!l || (l.author !== me && (words !== null || me !== owner))) return false;
  if (words === null) db.prepare("DELETE FROM task_talk WHERE id = ?").run(line); else db.prepare("UPDATE task_talk SET arg = ?, edited = ? WHERE id = ?").run(JSON.stringify(words), Date.now(), line);
  ring(owner, note, { talk: l.task, by }); return true;
}
/** A file that is on this board, or undefined. */
export function fileOn(owner: string, note: string, file: string): FileRow | undefined {
  const r = getBoard(owner, note).recs, f = Object.hasOwn(r, file) && r[file].k === "file" && !r[file].f.x ? rowOf(owner, file) : undefined; return f && !f.gone ? f : undefined;
}
