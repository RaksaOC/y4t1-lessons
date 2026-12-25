/* Lessons on the server: one row a lesson, under the id of its note, with its pictures and the versions before.
   What a lesson may hold is decided in one place, public/features/lessons/lesson-format.js, which the pages use too. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { noteRoom, publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { copyFile } from "@/server/files/user-files";
import { getNote, type Note, putNote } from "@/server/notes/notes";

export type Block = { type: string; id: string; blocks?: Block[]; [k: string]: unknown };
export type Chapter = { id: string; num?: string; title: string; refs?: unknown[]; blocks: Block[]; [k: string]: unknown };
export type Lesson = { format: string; v: number; title: string; course?: string; label?: string; intro?: Block[]; chapters: Chapter[]; quiz?: Record<string, unknown[]>; exam?: Record<string, unknown>; code?: string; css?: string; key?: string; [k: string]: unknown };
type Format = {
  check(l: unknown, has?: (id: string) => boolean): { errors: string[]; warnings: string[] }; words(l: Lesson, max?: number): string; images(l: Lesson): string[]; blank(title: string): Lesson; bare(h: string): string; chapterText(c: Chapter): string; question(q: unknown, where: string, bad: string[]): void;
  find(l: Lesson, id: string): { block: Block; list: Block[]; at: number; chapter: Chapter | null } | null; each(l: Lesson, fn: (b: Block, list: Block[], i: number, c: Chapter | null) => void): void; newId(): string; TYPES: Record<string, string[]>;
};
let F: Format | null = null;
export function format(): Format {
  if (F) return F;
  const box = { window: {} as { LessonFormat?: Format } };
  vm.runInNewContext(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "public", "features/lessons/lesson-format.js"), "utf8"), box, { timeout: 2000 });
  return (F = box.window.LessonFormat!);
}

export const MAX_LESSON = 3_000_000, MAX_PIC = 3_000_000, MAX_PICS = 400, MAX_LESSON_FILES = 150_000_000, MAX_LESSONS = 60_000_000;
export const PIC_TYPES = new Set(["image/webp", "image/jpeg", "image/png", "image/gif", "image/svg+xml"]);
const KEEP = 15, EVERY = 10 * 60_000;
type Row = { doc: string; rev: number; updated: number };
const row = (user: string, id: string) => getDb().prepare("SELECT doc, rev, updated FROM lessons WHERE user_id = ? AND id = ?").get(user, id) as Row | undefined;

export function getLesson(user: string, id: string): { lesson: Lesson; rev: number } | null {
  const r = row(user, id); if (!r) return null;
  try { return { lesson: JSON.parse(r.doc) as Lesson, rev: r.rev }; } catch { return null; }
}
export const pics = (user: string, id: string): string[] => (getDb().prepare("SELECT id FROM lesson_files WHERE user_id = ? AND lesson = ?").all(user, id) as { id: string }[]).map((f) => f.id);

export type Saved = { rev: number; warnings: string[] } | { errors: string[] } | { full: true };
/** Checks and saves a lesson; the note it belongs to gets its title and words. by: the page that did it; agent: who, when it wasn't the person. */
export function putLesson(user: string, id: string, lesson: Lesson, o: { by?: string; agent?: string; note?: Partial<Note>; loose?: boolean } = {}): Saved {
  const have = new Set(pics(user, id)), { errors, warnings } = format().check(lesson, o.loose ? undefined : (n) => have.has(n)); if (errors.length) return { errors };
  const db = getDb(), doc = JSON.stringify(lesson), old = row(user, id), now = Date.now();
  const all = (db.prepare("SELECT COALESCE(SUM(LENGTH(doc)), 0) AS n FROM lessons WHERE user_id = ? AND id <> ?").get(user, id) as { n: number }).n;
  if (doc.length > MAX_LESSON || all + doc.length > MAX_LESSONS) return { full: true };
  if (old?.doc === doc) return { rev: old.rev, warnings };
  const rev = Math.max(now, (old?.rev ?? 0) + 1);
  db.exec("BEGIN");
  try {
    if (old) keep(user, id, old, o.agent ?? "", now);
    db.prepare("INSERT INTO lessons (user_id, id, doc, rev, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, id) DO UPDATE SET doc = excluded.doc, rev = excluded.rev, updated = excluded.updated").run(user, id, doc, rev, now);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  const n = getNote(user, id)?.note, title = plainTitle(lesson.title), html = format().words(lesson);
  /* the page that saved it writes the note itself, together with everything else it syncs */
  if (!o.by && (o.note || !n || n.html !== html || n.title !== title)) {
    const base: Note = n ?? { id, title, html, subject: "", folder: "", tags: [], pinned: false, created: now, updated: now, trashed: 0 };
    if (!putNote(user, { ...base, ...o.note, kind: "lesson", title, html, updated: now }, "", o.agent ?? "")) return { full: true };
  }
  const msg = { t: "lesson", id, rev, by: o.by ?? "", agent: o.agent || undefined }; publish(`u:${user}`, msg); publish(noteRoom(user, id), msg);
  return { rev, warnings };
}
export const plainTitle = (h: string): string => format().bare(h).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 300) || "Untitled lesson";

/* what it was before goes into its versions: always before an agent's first change, else once in a while */
function keep(user: string, id: string, old: Row, agent: string, now: number): void {
  const db = getDb(), last = db.prepare("SELECT t, by FROM lesson_versions WHERE user_id = ? AND lesson = ? ORDER BY t DESC LIMIT 1").get(user, id) as { t: number; by: string } | undefined;
  if (last && now - last.t < EVERY && last.by === agent) return;
  db.prepare("INSERT OR REPLACE INTO lesson_versions (user_id, lesson, t, by, doc) VALUES (?, ?, ?, ?, ?)").run(user, id, now, agent, old.doc);
  db.prepare("DELETE FROM lesson_versions WHERE user_id = ? AND lesson = ? AND t NOT IN (SELECT t FROM lesson_versions WHERE user_id = ? AND lesson = ? ORDER BY t DESC LIMIT ?)").run(user, id, user, id, KEEP);
}
export const versions = (user: string, id: string): { t: number; by: string }[] => getDb().prepare("SELECT t, by FROM lesson_versions WHERE user_id = ? AND lesson = ? ORDER BY t DESC").all(user, id) as { t: number; by: string }[];
export function version(user: string, id: string, t: number): Lesson | null { const r = getDb().prepare("SELECT doc FROM lesson_versions WHERE user_id = ? AND lesson = ? AND t = ?").get(user, id, t) as { doc: string } | undefined; return r ? (JSON.parse(r.doc) as Lesson) : null; }

/* ---------- pictures: each is called by what is in it, so the same one is kept once and never has to be fetched again ---------- */
export const picId = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex").slice(0, 20);
export function savePic(user: string, id: string, data: Uint8Array, type: string): string | { error: string } {
  if (!PIC_TYPES.has(type)) return { error: "A picture can be webp, png, jpg, gif or svg." }; if (!data.length || data.length > MAX_PIC) return { error: `A picture can be up to ${MAX_PIC / 1e6} MB.` };
  const db = getDb(); if (!row(user, id)) return { error: "There is no such lesson." };
  const name = picId(data), n = db.prepare("SELECT COUNT(*) AS n FROM lesson_files WHERE user_id = ? AND lesson = ? AND id <> ?").get(user, id, name) as { n: number }, all = db.prepare("SELECT COALESCE(SUM(size), 0) AS n FROM lesson_files WHERE user_id = ?").get(user) as { n: number };
  if (n.n >= MAX_PICS || all.n + data.length > MAX_LESSON_FILES) return { error: "There is no room for more pictures in lessons." };
  db.prepare("INSERT OR REPLACE INTO lesson_files (user_id, lesson, id, type, size, data) VALUES (?, ?, ?, ?, ?, ?)").run(user, id, name, type, data.length, data);
  return name;
}
export const pic = (user: string, id: string, name: string): { type: string; data: Uint8Array<ArrayBuffer> } | undefined => getDb().prepare("SELECT type, data FROM lesson_files WHERE user_id = ? AND lesson = ? AND id = ?").get(user, id, name) as { type: string; data: Uint8Array<ArrayBuffer> } | undefined;

/* ---------- files: <a href="file:ID"> in a lesson is a file of its owner (src/server/files/user-files.ts) that whoever may read the lesson can download ---------- */
const LINKED = /(href=\\?["'])file:([a-z0-9]{4,40})/gi;
export const linked = (l: Lesson): Set<string> => new Set([...JSON.stringify(l).matchAll(LINKED)].map((m) => m[2]));
/** The lesson with its files called something else; the ones that aren't in names lead nowhere. */
export const relink = (l: Lesson, names: Map<string, string>): Lesson => JSON.parse(JSON.stringify(l).replace(LINKED, (_, a: string, id: string) => `${a}file:${names.get(id) ?? "gone"}`)) as Lesson;

/** Everything of a lesson, its files too, for someone else's account or another note of the same one. */
export async function copyLesson(from: string, id: string, to: string, newId: string, note: Partial<Note> = {}): Promise<Saved | null> {
  const got = getLesson(from, id); if (!got) return null; let L = { ...got.lesson }; delete L.key;
  if (from !== to) { const names = new Map<string, string>(); for (const f of [...linked(L)].slice(0, 100)) { const n = await copyFile(from, f, to); if (n) names.set(f, n); } L = relink(L, names); }
  const r = putLesson(to, newId, L, { note, loose: true }); if (!("rev" in r)) return r;
  getDb().prepare("INSERT OR IGNORE INTO lesson_files (user_id, lesson, id, type, size, data) SELECT ?, ?, id, type, size, data FROM lesson_files WHERE user_id = ? AND lesson = ?").run(to, newId, from, id);
  return r;
}
export function dropLesson(user: string, id: string): void { getDb().prepare("DELETE FROM lessons WHERE user_id = ? AND id = ?").run(user, id); }
