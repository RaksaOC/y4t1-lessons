import { getDb } from "@/server/core/db";
import { json } from "@/server/core/guard";
import { getNote, type Note } from "@/server/notes/notes";

/* Links to a note, and the pictures that go with one. Who may do what is checked in src/app/api/share. */
export const ID = /^[A-Za-z0-9_-]{16,40}$/, NOTE = /^[a-z0-9]{4,40}$/i;
export const PIC_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);
const MAX_PIC = 1_500_000, MAX_PICS = 40, MAX_USER_PICS = 40_000_000;
type Row = { id: string; user_id: string; note_id: string; edit: number };
export type File = { type: string; data: Uint8Array<ArrayBuffer> };

export const readNote = (userId: string, noteId: string): { note: Note; rev: number } | null => { const n = getNote(userId, noteId); return n && !n.note.trashed ? n : null; };
export const link = (id: string | null) => (id && ID.test(id) ? (getDb().prepare("SELECT id, user_id, note_id, edit FROM shares WHERE id = ?").get(id) as Row | undefined) : undefined);
export const asText = (n: Note, rev: number) => ({ kind: n.kind, title: n.title, html: n.html, updated: n.updated, rev });
/* files an agent put in the note are on the server already */
export const agentPics = (user: string, html: string): string[] => {
  const used = new Set([...html.matchAll(/data-file="([a-z0-9]{4,40})"/gi)].map((m) => m[1])); if (!used.size) return [];
  return (getDb().prepare("SELECT id, type FROM files WHERE user_id = ?").all(user) as { id: string; type: string }[]).filter((f) => used.has(f.id) && PIC_TYPES.has(f.type)).map((f) => f.id);
};

/** Keeps the request's body as a picture of the link; answers only when it can't. */
export async function keepPic(req: Request, s: Row, file: string): Promise<Response | null> {
  const db = getDb(), type = (req.headers.get("content-type") ?? "").split(";")[0];
  if (!NOTE.test(file) || !PIC_TYPES.has(type)) return json({ error: "bad request" }, 400);
  if (Number(req.headers.get("content-length")) > MAX_PIC) return json({ error: "too large" }, 413);
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > MAX_PIC) return json({ error: "too large" }, 413);
  const have = db.prepare("SELECT COUNT(*) AS n FROM share_files WHERE share_id = ? AND file_id <> ?").get(s.id, file) as { n: number };
  const used = db.prepare("SELECT COALESCE(SUM(LENGTH(f.data)), 0) AS n FROM share_files f JOIN shares s ON s.id = f.share_id WHERE s.user_id = ?").get(s.user_id) as { n: number };
  if (have.n >= MAX_PICS || used.n + data.length > MAX_USER_PICS) return json({ error: "storage full" }, 413);
  db.prepare("INSERT INTO share_files (share_id, file_id, type, data) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, file_id) DO UPDATE SET type = excluded.type, data = excluded.data").run(s.id, file, type, data);
  return null;
}
