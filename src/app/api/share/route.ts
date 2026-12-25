import { randomBytes } from "node:crypto";
import { currentUser } from "@/server/auth/auth";
import { publish, noteRoom } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { json, limit, originAllowed } from "@/server/core/guard";
import { cleanHtml } from "@/server/notes/note-html";
import { cleanBoard } from "@/server/notes/note-board";
import { MAX_FILES } from "@/server/files/files";
import { copyLesson } from "@/server/lessons/lesson";
import { history, MAX_NOTE, newId, putNote, type Note } from "@/server/notes/notes";
import { type File, NOTE, PIC_TYPES, agentPics, asText, keepPic, link, readNote } from "@/server/notes/share";

/* Links to a note, to read or (if its owner says so) to edit: /s/<id> (public/share.html) reads GET ?id= here.
   A link only remembers whose note it is. What it shows is the note as last synced, so edits show up by themselves, and
   a deleted or trashed note stops showing. Nothing about the owner is given out.
   GET    ?id=<link>            the note (anyone with the link)
   GET    ?id=<link>&file=<id>  a picture in it
   GET                          my own links
   PUT    ?id=<link>  { rev, title, html, boards?, c }   an edit, on a link that allows it. rev is the version it was made from: if the
                                note has moved on, the answer is 409 with the newest one, and the page puts the two together. boards:
                                the canvases that were drawn on, { id: drawing }
   POST   ?copy=<link>          a copy of the note, with its pictures, for my own Spacebar
   POST   { note, edit? }       make a link for my note (or get the one it has); edit: people with the link can change it
   POST   ?id=<link>&file=<id>  body = a picture, for a note that uses one from my files; without file, on an edit link: a new picture
                                someone puts in the note, the answer has its id
   DELETE { note }              turn the link off */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const q = new URL(req.url).searchParams, id = q.get("id");
  const slow = limit(req, "share-get", 240, 60_000, { room: 5 }); if (slow) return slow;
  if (id === null) {
    const user = currentUser(req);
    if (!user) return json({ error: "signed out" }, 401);
    return json({ links: getDb().prepare("SELECT id, note_id AS note, edit, created FROM shares WHERE user_id = ?").all(user.id) });
  }
  const s = link(id), got = s && readNote(s.user_id, s.note_id);
  if (!s || !got) return json({ error: "gone" }, 404);
  const { note: n, rev } = got, file = q.get("file");
  if (file !== null) {
    const f = getDb().prepare("SELECT type, data FROM share_files WHERE share_id = ? AND file_id = ?").get(s.id, file) as File | undefined
      ?? (agentPics(s.user_id, n.html).includes(file) ? (getDb().prepare("SELECT type, data FROM files WHERE id = ? AND user_id = ?").get(file, s.user_id) as File | undefined) : undefined);
    if (!f || !PIC_TYPES.has(f.type)) return json({ error: "gone" }, 404);
    return new Response(f.data, { headers: { "content-type": f.type, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": "no-store" } });
  }
  const files = (getDb().prepare("SELECT file_id FROM share_files WHERE share_id = ?").all(s.id) as { file_id: string }[]).map((f) => f.file_id);
  return json({ ...asText(n, rev), boards: n.boards ?? {}, edit: !!s.edit, files: [...new Set([...files, ...agentPics(s.user_id, n.html)])] });
}

export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "share-put", 240, 60_000, { room: 5 }); if (slow) return slow;
  const s = link(new URL(req.url).searchParams.get("id")), got = s && readNote(s.user_id, s.note_id);
  if (!s || !got) return json({ error: "gone" }, 404);
  if (!s.edit || got.note.kind === "lesson") return json({ error: "read only" }, 403); // a lesson is changed through /api/lessons
  if (Number(req.headers.get("content-length")) > MAX_NOTE) return json({ error: "too large" }, 413);
  let b: { rev?: number; title?: string; html?: string; c?: string; boards?: Record<string, unknown> };
  try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (typeof b.html !== "string" || typeof b.title !== "string" || b.html.length > MAX_NOTE) return json({ error: "bad request" }, 400);
  if (b.rev !== got.rev) return json(asText(got.note, got.rev), 409);
  const n: Note = { ...got.note, title: b.title.replace(/\s+/g, " ").trim().slice(0, 300), html: cleanHtml(b.html), updated: Date.now() };
  if (b.boards && typeof b.boards === "object") { // the canvases they drew on: only ones that are in the note
    const boards: Record<string, unknown> = { ...(got.note.boards ?? {}) };
    for (const [k, v] of Object.entries(b.boards).slice(0, 50)) if (NOTE.test(k) && n.html.includes(`data-board="${k}"`)) { const d = cleanBoard(v); if (!d) return json({ error: "bad request" }, 400); boards[k] = d; }
    n.boards = boards;
  }
  if (!putNote(s.user_id, n, String(b.c ?? ""), "", history(s.user_id, got.note, 0, 10 * 60_000))) return json({ error: "storage full" }, 413);
  return json({ rev: readNote(s.user_id, s.note_id)?.rev ?? 0, updated: n.updated });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req), to = new URL(req.url).searchParams;
  if (to.get("id") !== null && to.get("file") === null) { // someone on an edit link adds a picture
    const slow = limit(req, "share-pic", 30); if (slow) return slow;
    const s = link(to.get("id")); if (!s?.edit) return json({ error: "gone" }, 404);
    const file = newId(), bad = await keepPic(req, s, file); return bad ?? json({ file });
  }
  if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "share-post", 60); if (slow) return slow;
  if (to.get("copy") !== null) {
    const s = link(to.get("copy")), got = s && readNote(s.user_id, s.note_id); if (!s || !got) return json({ error: "gone" }, 404);
    const db = getDb(), now = Date.now();
    if (got.note.kind === "lesson") { const id = newId(), r = await copyLesson(s.user_id, s.note_id, user.id, id); return !r ? json({ error: "gone" }, 404) : "rev" in r ? json({ note: id }) : json({ error: "storage full" }, 413); }
    let html = cleanHtml(got.note.html);
    const pics = [...(db.prepare("SELECT file_id AS id, type, data FROM share_files WHERE share_id = ?").all(s.id) as (File & { id: string })[]), ...agentPics(s.user_id, html).map((id) => ({ id, ...(db.prepare("SELECT type, data FROM files WHERE id = ?").get(id) as File) }))];
    const used = (db.prepare("SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE user_id = ?").get(user.id) as { n: number }).n;
    if (used + pics.reduce((n, p) => n + p.data.length, 0) > MAX_FILES) return json({ error: "storage full" }, 413);
    for (const p of pics) if (html.includes(`data-file="${p.id}"`)) { // each account has its own copy, with its own id
      const id = newId(); html = html.replaceAll(`data-file="${p.id}"`, `data-file="${id}"`);
      db.prepare("INSERT INTO files (id, user_id, name, type, folder, size, created, data) VALUES (?, ?, ?, ?, '', ?, ?, ?)").run(id, user.id, "Picture", p.type, p.data.length, now, p.data);
    }
    const n: Note = { id: newId(), title: got.note.title, html, subject: "", folder: "", tags: [], pinned: false, created: now, updated: now, trashed: 0, ...(got.note.kind === "canvas" ? { kind: "canvas" } : {}), ...(got.note.boards ? { boards: got.note.boards } : {}) };
    if (!putNote(user.id, n)) return json({ error: "storage full" }, 413);
    publish(`u:${user.id}`, { t: "files" });
    return json({ note: n.id });
  }
  const db = getDb(), q = new URL(req.url).searchParams, id = q.get("id");

  if (id !== null) { // a picture
    const s = link(id); if (!s || s.user_id !== user.id) return json({ error: "gone" }, 404);
    return (await keepPic(req, s, q.get("file") ?? "")) ?? json({ ok: true });
  }

  let body: { note?: string; edit?: boolean };
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const note = String(body.note ?? "");
  if (!NOTE.test(note)) return json({ error: "bad request" }, 400);
  if (!readNote(user.id, note)) return json({ error: "not synced" }, 409); // the note hasn't reached the account yet
  db.prepare("INSERT INTO shares (id, user_id, note_id, created) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, note_id) DO NOTHING").run(randomBytes(16).toString("base64url"), user.id, note, Date.now());
  if (typeof body.edit === "boolean" && db.prepare("UPDATE shares SET edit = ? WHERE user_id = ? AND note_id = ? AND edit <> ?").run(Number(body.edit), user.id, note, Number(body.edit)).changes) publish(noteRoom(user.id, note), { t: "link" });
  const s = db.prepare("SELECT id, edit FROM shares WHERE user_id = ? AND note_id = ?").get(user.id, note) as { id: string; edit: number };
  const files = (db.prepare("SELECT file_id FROM share_files WHERE share_id = ?").all(s.id) as { file_id: string }[]).map((f) => f.file_id);
  return json({ id: s.id, edit: !!s.edit, files });
}

export async function DELETE(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "share-del", 60); if (slow) return slow;
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  let body: { note?: string };
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  getDb().prepare("DELETE FROM shares WHERE user_id = ? AND note_id = ?").run(user.id, String(body.note ?? ""));
  publish(noteRoom(user.id, String(body.note ?? "")), { t: "link" });
  return json({ ok: true });
}
