import { currentUser } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";
import { folders, newId, putNote, type Note } from "@/server/notes/notes";
import { did, logOf, treeOf } from "@/server/notes/project";
import { askFirst, reach, rulesOf, under, wayUp } from "@/server/notes/share";

/* A shared project, for the page at its link (public/features/share/share-project.js). Its notes and files are read and saved through
   app/api/share and app/api/lessons, as "<link>.<note>".
   GET  ?id=<link>        its name and everything in it this person may see       &log   what people did lately, for whoever was let in by name
   POST ?id=<link> { kind: "note" | "canvas", folder }   a new note, for someone who can edit there. The answer has its id */
export const dynamic = "force-dynamic";
const gone = () => json({ error: "gone" }, 404);

export function GET(req: Request): Response {
  const slow = limit(req, "share-project", 240, 60_000, { room: 5 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, r = reach(req, q.get("id")); if (!r || r.s.kind !== "project" || r.note_id) return gone(); if (!r.can) return askFirst(r);
  const T = treeOf(r), named = r.own || (!!r.me && (r.can === 2 || !r.s.open));
  if (q.has("log")) return named ? json({ log: logOf(r.s, new Map(T.items.map((x) => [x.id, x.n]))) }) : gone();
  return json({ ...T, can: r.can, own: r.own, project: r.own ? r.s.note_id : undefined, log: named, me: r.me ? { name: r.me.name, email: r.me.email, picture: r.me.picture } : null });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "share-new", 30); if (slow) return slow;
  const r = reach(req, new URL(req.url).searchParams.get("id")); if (!r || r.s.kind !== "project" || r.note_id) return gone(); if (!currentUser(req)) return json({ error: "signed out" }, 401);
  let b: { kind?: string; folder?: string }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const F = folders(r.user_id), root = r.s.note_id === "home" ? "" : r.s.note_id, folder = String(b.folder || root), up = wayUp(F, folder);
  if ((folder && !F.some((f) => f.id === folder)) || up[up.length - 1] !== r.s.note_id) return gone(); if (under(rulesOf(r.s.id), r.can, up) !== 2) return json({ error: "read only" }, 403);
  const now = Date.now(), n: Note = { id: newId(), title: "", html: b.kind === "canvas" ? `<div class="emb" data-kind="board" data-board="${newId()}"></div>` : "", subject: "", folder, tags: [], pinned: false, created: now, updated: now, trashed: 0, ...(b.kind === "canvas" || b.kind === "tasks" ? { kind: b.kind } : {}) };
  if (!putNote(r.user_id, n)) return json({ error: "storage full" }, 413);
  did(r.s.id, r.me!.id, r.me!.name || "Someone", "added", n.id);
  return json({ note: n.id });
}
