import { randomBytes } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { json, originAllowed, rateLimited } from "@/lib/guard";

/* Read-only links to a note: /s/<id> (public/share.html) reads GET ?id= here.
   A link only remembers whose note it is. What it shows is the note as last synced, so edits show up by themselves, and
   a deleted or trashed note stops showing. Nothing about the owner is given out.
   GET    ?id=<link>            the note (anyone with the link)
   GET    ?id=<link>&file=<id>  a picture in it
   GET                          my own links
   POST   { note }              make a link for my note (or get the one it has)
   POST   ?id=<link>&file=<id>  body = a picture, for a note that uses one from my files
   DELETE { note }              turn the link off */
export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9_-]{16,40}$/, NOTE = /^[a-z0-9]{4,40}$/i;
const PIC_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_PIC = 1_500_000, MAX_PICS = 40, MAX_USER_PICS = 40_000_000;
type Row = { id: string; user_id: string; note_id: string };
type Note = { title?: string; html?: string; boards?: unknown; updated?: number; trashed?: number };

function readNote(userId: string, noteId: string): Note | null {
  const row = getDb().prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(userId, `hub-note-${noteId}`) as { value: string | null } | undefined;
  if (!row?.value) return null;
  try { const n = JSON.parse(row.value) as Note; return n && typeof n === "object" && !n.trashed ? n : null; } catch { return null; }
}

export function GET(req: Request): Response {
  const q = new URL(req.url).searchParams, id = q.get("id");
  if (rateLimited(req, "share-get", 240, 60_000)) return json({ error: "slow down" }, 429);
  if (id === null) {
    const user = currentUser(req);
    if (!user) return json({ error: "signed out" }, 401);
    return json({ links: getDb().prepare("SELECT id, note_id AS note, created FROM shares WHERE user_id = ?").all(user.id) });
  }
  const s = ID.test(id) ? (getDb().prepare("SELECT id, user_id, note_id FROM shares WHERE id = ?").get(id) as Row | undefined) : undefined;
  const n = s && readNote(s.user_id, s.note_id);
  if (!s || !n) return json({ error: "gone" }, 404);
  const file = q.get("file");
  if (file !== null) {
    const f = getDb().prepare("SELECT type, data FROM share_files WHERE share_id = ? AND file_id = ?").get(s.id, file) as { type: string; data: Uint8Array<ArrayBuffer> } | undefined;
    if (!f || !PIC_TYPES.has(f.type)) return json({ error: "gone" }, 404);
    return new Response(f.data, { headers: { "content-type": f.type, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": "no-store" } });
  }
  const files = (getDb().prepare("SELECT file_id FROM share_files WHERE share_id = ?").all(s.id) as { file_id: string }[]).map((f) => f.file_id);
  return json({ title: String(n.title ?? ""), html: String(n.html ?? ""), boards: n.boards ?? {}, updated: Number(n.updated) || 0, files });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  if (rateLimited(req, "share-post", 60, 60_000)) return json({ error: "slow down" }, 429);
  const db = getDb(), q = new URL(req.url).searchParams, id = q.get("id");

  if (id !== null) { // a picture
    const file = q.get("file") ?? "", type = (req.headers.get("content-type") ?? "").split(";")[0];
    const s = db.prepare("SELECT id FROM shares WHERE id = ? AND user_id = ?").get(id, user.id);
    if (!s) return json({ error: "gone" }, 404);
    if (!NOTE.test(file) || !PIC_TYPES.has(type)) return json({ error: "bad request" }, 400);
    if (Number(req.headers.get("content-length")) > MAX_PIC) return json({ error: "too large" }, 413);
    const data = new Uint8Array(await req.arrayBuffer());
    if (!data.length || data.length > MAX_PIC) return json({ error: "too large" }, 413);
    const have = db.prepare("SELECT COUNT(*) AS n FROM share_files WHERE share_id = ? AND file_id <> ?").get(id, file) as { n: number };
    const used = db.prepare("SELECT COALESCE(SUM(LENGTH(f.data)), 0) AS n FROM share_files f JOIN shares s ON s.id = f.share_id WHERE s.user_id = ?").get(user.id) as { n: number };
    if (have.n >= MAX_PICS || used.n + data.length > MAX_USER_PICS) return json({ error: "storage full" }, 413);
    db.prepare("INSERT INTO share_files (share_id, file_id, type, data) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, file_id) DO UPDATE SET type = excluded.type, data = excluded.data").run(id, file, type, data);
    return json({ ok: true });
  }

  let body: { note?: string };
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const note = String(body.note ?? "");
  if (!NOTE.test(note)) return json({ error: "bad request" }, 400);
  if (!readNote(user.id, note)) return json({ error: "not synced" }, 409); // the note hasn't reached the account yet
  db.prepare("INSERT INTO shares (id, user_id, note_id, created) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, note_id) DO NOTHING").run(randomBytes(16).toString("base64url"), user.id, note, Date.now());
  const s = db.prepare("SELECT id FROM shares WHERE user_id = ? AND note_id = ?").get(user.id, note) as { id: string };
  const files = (db.prepare("SELECT file_id FROM share_files WHERE share_id = ?").all(s.id) as { file_id: string }[]).map((f) => f.file_id);
  return json({ id: s.id, files });
}

export async function DELETE(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  let body: { note?: string };
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  getDb().prepare("DELETE FROM shares WHERE user_id = ? AND note_id = ?").run(user.id, String(body.note ?? ""));
  return json({ ok: true });
}
