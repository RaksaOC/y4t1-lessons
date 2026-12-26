import { randomBytes } from "node:crypto";
import { currentUser } from "@/server/auth/auth";
import { publish, noteRoom } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { json, limit, originAllowed } from "@/server/core/guard";
import { cleanHtml } from "@/server/notes/note-html";
import { cleanBoard } from "@/server/notes/note-board";
import { MAX_FILES } from "@/server/files/files";
import { openFile } from "@/server/files/user-files";
import { copyLesson } from "@/server/lessons/lesson";
import { asHtml, getBoard, keyOf, saveBoard } from "@/server/tasks/tasks";
import { history, MAX_NOTE, newId, put, putNote, type Note } from "@/server/notes/notes";
import { did, titleOf } from "@/server/notes/project";
import { askFirst, type File, NOTE, PIC_TYPES, asText, keepPic, mine, notePics, onlyShown, reach, readNote, shareOf, shown } from "@/server/notes/share";

/* Links to a note, to read or (if its owner says so) to edit: /s/<id> (public/share.html) reads GET ?id= here. "<id>.<note>" is one note
   or file of a shared project (app/api/share/project has the project itself). Who gets in is decided by reach() in src/server/notes/share.ts;
   for anyone else the answer is 403 "private" and the page offers to ask. Inviting people and asking: app/api/share/people.
   A link only remembers whose note it is. What it shows is the note as last synced, so edits show up by themselves, and
   a deleted or trashed note stops showing. Nothing about the owner is given out.
   GET    ?id=<link>            the note (anyone with the link)
   GET    ?id=<link>&file=<id>  a picture in it
   GET  ?id=<link>&raw          what is in a file of a shared project, as a download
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

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams, id = q.get("id");
  const slow = limit(req, "share-get", 240, 60_000, { room: 5 }); if (slow) return slow;
  if (id === null) {
    const user = currentUser(req);
    if (!user) return json({ error: "signed out" }, 401);
    /* edit: someone other than me can change it */
    return json({ links: getDb().prepare("SELECT s.id, s.note_id AS note, s.kind, s.created, ((s.open AND s.edit) OR EXISTS (SELECT 1 FROM share_people p WHERE p.share_id = s.id AND p.edit = 1)) AS edit FROM shares s WHERE s.user_id = ?").all(user.id) });
  }
  const at = reach(req, id); if (!at) return json({ error: "gone" }, 404); if (!at.can) return askFirst(at);
  const s = at.s, owner = at.user_id;
  if (!at.note_id) return json({ kind: "project", title: titleOf(s) });
  const got = readNote(owner, at.note_id);
  if (!got) {
    const f = s.kind === "project" ? mine(owner, at.note_id) : undefined; if (!f) return json({ error: "gone" }, 404);
    if (!q.has("raw")) return json({ kind: "file", title: f.name, type: f.type, size: f.size, updated: f.updated, html: "", files: [], rev: f.v });
    const o = await openFile(owner, f.id); if (!o) return json({ error: "gone" }, 404);
    return new Response(o.body, { headers: { "content-type": f.type, "content-length": String(o.size), "content-disposition": "attachment", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, no-store, no-transform" } });
  }
  const { note: n, rev } = got, file = q.get("file");
  if (file !== null) {
    const f = getDb().prepare("SELECT type, data FROM share_files WHERE share_id = ? AND file_id = ?").get(s.id, file) as File | undefined
      ?? (notePics(owner, n.html).includes(file) ? await picture(owner, file) : undefined);
    if (!f || !PIC_TYPES.has(f.type)) return json({ error: "gone" }, 404);
    return new Response(f.data, { headers: { "content-type": f.type, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": "no-store" } });
  }
  const files = (getDb().prepare("SELECT file_id FROM share_files WHERE share_id = ?").all(s.id) as { file_id: string }[]).map((f) => f.file_id); shown(s.id, n.html);
  const deck = n.kind === "deck" ? (getDb().prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(owner, `hub-deck-${n.id}`) as { value: string | null } | undefined)?.value : undefined;
  return json({ ...asText(n, rev), boards: n.boards ?? {}, edit: at.can === 2 && n.kind !== "deck", files: [...new Set([...files, ...notePics(owner, n.html)])], ...(deck ? { deck: JSON.parse(deck) } : {}) });
}
/* a picture of the owner's that is in the note */
async function picture(user: string, id: string): Promise<File | undefined> {
  const f = getDb().prepare("SELECT type, data FROM files WHERE id = ? AND user_id = ?").get(id, user) as File | undefined; if (f) return f;
  const o = await openFile(user, id); return o ? { type: o.row.type, data: new Uint8Array(await new Response(o.body).arrayBuffer()) } : undefined;
}

export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "share-put", 240, 60_000, { room: 5 }); if (slow) return slow;
  const s = reach(req, new URL(req.url).searchParams.get("id")), got = s && readNote(s.user_id, s.note_id);
  if (!s || !got) return json({ error: "gone" }, 404);
  if (s.can !== 2 || got.note.kind === "lesson" || got.note.kind === "deck" || got.note.kind === "tasks") return json({ error: "read only" }, 403); // a lesson is changed through /api/lessons
  if (Number(req.headers.get("content-length")) > MAX_NOTE) return json({ error: "too large" }, 413);
  let b: { rev?: number; title?: string; html?: string; c?: string; boards?: Record<string, unknown> };
  try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (typeof b.html !== "string" || typeof b.title !== "string" || b.html.length > MAX_NOTE) return json({ error: "bad request" }, 400);
  if (b.rev !== got.rev) return json(asText(got.note, got.rev), 409);
  const n: Note = { ...got.note, title: b.title.replace(/\s+/g, " ").trim().slice(0, 300), html: onlyShown(s.s, got.note.html, cleanHtml(b.html)), updated: Date.now() };
  if (b.boards && typeof b.boards === "object") { // the canvases they drew on: only ones that are in the note
    const boards: Record<string, unknown> = { ...(got.note.boards ?? {}) };
    for (const [k, v] of Object.entries(b.boards).slice(0, 50)) if (NOTE.test(k) && n.html.includes(`data-board="${k}"`)) { const d = cleanBoard(v); if (!d) return json({ error: "bad request" }, 400); boards[k] = d; }
    n.boards = boards;
  }
  if (!putNote(s.user_id, n, String(b.c ?? ""), "", history(s.user_id, got.note, 0, 10 * 60_000))) return json({ error: "storage full" }, 413);
  if (s.s.kind === "project") did(s.s.id, s.me?.id ?? null, s.me?.name || "Guest", "edited", n.id);
  return json({ rev: readNote(s.user_id, s.note_id)?.rev ?? 0, updated: n.updated });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req), to = new URL(req.url).searchParams;
  if (to.get("id") !== null && to.get("file") === null) { // someone on an edit link adds a picture
    const slow = limit(req, "share-pic", 30); if (slow) return slow;
    const s = reach(req, to.get("id")); if (s?.can !== 2 || !s.note_id) return json({ error: "gone" }, 404);
    const file = newId(), bad = await keepPic(req, s.s, file); return bad ?? json({ file });
  }
  if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "share-post", 60); if (slow) return slow;
  if (to.get("copy") !== null) {
    const s = reach(req, to.get("copy")), got = s?.can ? readNote(s.user_id, s.note_id) : null; if (!s || !got) return json({ error: "gone" }, 404);
    const db = getDb(), now = Date.now();
    if (got.note.kind === "lesson") { const id = newId(), r = await copyLesson(s.user_id, s.note_id, user.id, id); return !r ? json({ error: "gone" }, 404) : "rev" in r ? json({ note: id }) : json({ error: "storage full" }, 413); }
    if (got.note.kind === "tasks") { // the columns, labels, tasks and subtasks, without their people, files and messages
      const id = newId(), recs = Object.fromEntries(Object.entries(getBoard(s.user_id, s.note_id).recs).filter(([, r]) => !r.f.x && r.k !== "file").map(([k, r]) => [k, r.k === "task" ? { ...r, f: { ...r.f, who: [], by: "" } } : r]));
      if (!putNote(user.id, { id, title: got.note.title, html: asHtml(recs), subject: "", folder: "", tags: [], pinned: false, created: now, updated: now, trashed: 0, kind: "tasks" })) return json({ error: "storage full" }, 413);
      saveBoard(user.id, id, recs, { user: user.id, key: keyOf(user.id, user.email), name: user.name || "Owner" }, { own: true }); return json({ note: id });
    }
    let html = cleanHtml(got.note.html);
    const pics = [...(db.prepare("SELECT file_id AS id, type, data FROM share_files WHERE share_id = ?").all(s.s.id) as (File & { id: string })[]), ...(await Promise.all(notePics(s.user_id, html).map(async (id) => ({ id, ...(await picture(s.user_id, id))! })))).filter((p) => p.data)].filter((p, i, a) => html.includes(`data-file="${p.id}"`) && a.findIndex((x) => x.id === p.id) === i);
    const used = (db.prepare("SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE user_id = ?").get(user.id) as { n: number }).n;
    if (used + pics.reduce((n, p) => n + p.data.length, 0) > MAX_FILES) return json({ error: "storage full" }, 413);
    for (const p of pics) { // each account has its own copy, with its own id
      const id = newId(); html = html.replaceAll(`data-file="${p.id}"`, `data-file="${id}"`);
      db.prepare("INSERT INTO files (id, user_id, name, type, folder, size, created, data) VALUES (?, ?, ?, ?, '', ?, ?, ?)").run(id, user.id, "Picture", p.type, p.data.length, now, p.data);
    }
    const n: Note = { id: newId(), title: got.note.title, html, subject: "", folder: "", tags: [], pinned: false, created: now, updated: now, trashed: 0, ...(got.note.kind === "canvas" || got.note.kind === "deck" ? { kind: got.note.kind } : {}), ...(got.note.boards ? { boards: got.note.boards } : {}) };
    if (!putNote(user.id, n)) return json({ error: "storage full" }, 413);
    if (n.kind === "deck") { const d = db.prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(s.user_id, `hub-deck-${s.note_id}`) as { value: string | null } | undefined; if (d?.value && !put(user.id, { [`hub-deck-${n.id}`]: JSON.parse(d.value) })) return json({ error: "storage full" }, 413); }
    publish(`u:${user.id}`, { t: "files" });
    return json({ note: n.id });
  }
  const db = getDb(), q = new URL(req.url).searchParams, id = q.get("id");

  if (id !== null) { // a picture
    const s = shareOf(id); if (!s || s.user_id !== user.id) return json({ error: "gone" }, 404);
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
