import { currentUser } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";
import { fileName } from "@/server/files/files";
import { FILE_ID, keepFile, metaOf, openFile } from "@/server/files/user-files";
import { did } from "@/server/notes/project";
import { getNote, NOTE_ID } from "@/server/notes/notes";
import { type Reach, reach, readNote } from "@/server/notes/share";
import { counts, fileOn, getBoard, keyOf, MAX_BOARD, MAX_SAY, people, REC_ID, resay, saveBoard, say, shownPeople, talk, type Who } from "@/server/tasks/tasks";

/* A page of tasks (src/server/tasks/tasks.ts, public/features/tasks).
   Which one: ?id=<note>, my own, or ?share=<link>, someone's (to change it, the link or the invitation has to allow that).
   GET              { recs, rev, edit, own, me, people, talk: { task: messages } }      &rev=<rev I have>  without recs when there is nothing newer
   GET &task=<id>   what was said and done on one task      GET &file=<id>   a file on the board, as a download
   POST { recs, c }                    changes; the answer has everything when someone else changed something too (rev: the one I had)
   POST { say, task, at }  { line, say }  { line, say: null }     a message, a changed one, one that is taken back: these need an account
   PUT  &task=<id>  body = a file, header x-file { id, name, type }: it goes in the owner's files */
export const dynamic = "force-dynamic";
type At = { user: string; id: string; edit: boolean; own: boolean; who: Who; from?: Reach };
function which(req: Request, q: URLSearchParams): At | null {
  const share = q.get("share");
  if (share !== null) {
    const r = reach(req, share); if (!r?.can || !r.note_id || readNote(r.user_id, r.note_id)?.note.kind !== "tasks") return null;
    return { user: r.user_id, id: r.note_id, edit: r.can === 2, own: false, from: r, who: { user: r.me?.id ?? null, key: r.me ? keyOf(r.user_id, r.me.email) : "", name: r.me?.name || "Guest" } };
  }
  const u = currentUser(req), id = q.get("id") ?? ""; return u && NOTE_ID.test(id) ? { user: u.id, id, edit: true, own: true, who: { user: u.id, key: keyOf(u.id, u.email), name: u.name || "Owner" } } : null;
}
const gone = () => json({ error: "gone" }, 404);
const all = (at: At, rev = 0) => { const b = getBoard(at.user, at.id); return { ...(rev && rev === b.rev ? {} : { recs: b.recs }), rev: b.rev, edit: at.edit, own: at.own, me: at.who.key, people: shownPeople(people(at.user, at.id), at.own), talk: counts(at.user, at.id) }; };

export async function GET(req: Request): Promise<Response> {
  const slow = limit(req, "tasks-get", 600, 60_000, { room: 4 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, at = which(req, q); if (!at) return gone();
  const task = q.get("task"), file = q.get("file");
  if (task !== null) return REC_ID.test(task) ? json({ lines: talk(at.user, at.id, task, at.who.user) }) : gone();
  if (file !== null) {
    if (!FILE_ID.test(file) || !fileOn(at.user, at.id, file)) return gone(); const f = await openFile(at.user, file); if (!f) return gone();
    return new Response(f.body, { headers: { "content-type": f.row.type, "content-length": String(f.size), "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.row.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, no-store, no-transform" } });
  }
  return json(all(at, Number(q.get("rev")) || 0));
}

const wrote = (at: At): void => { if (at.from?.s.kind === "project") did(at.from.s.id, at.who.user, at.who.name, "edited", at.id); };
export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "tasks-post", 400, 60_000, { room: 3 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, at = which(req, q); if (!at) return currentUser(req) || q.has("share") ? gone() : json({ error: "signed out" }, 401);
  if (Number(req.headers.get("content-length")) > MAX_BOARD) return json({ error: "too large" }, 413);
  let b: { recs?: unknown; rev?: number; c?: string; say?: unknown; task?: string; line?: string; at?: unknown }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (!b || typeof b !== "object") return json({ error: "bad request" }, 400);
  const c = String(b.c ?? "").slice(0, 40);
  if ("say" in b) {
    if (!at.who.user) return json({ error: "signed out" }, 401); const often = limit(req, "tasks-say", 40); if (often) return often;
    const words = typeof b.say === "string" ? b.say.replace(/\r/g, "").trim().slice(0, MAX_SAY) : null;
    if (b.line) return (words === null || words) && resay(at.user, at.id, String(b.line), at.who.user, words, c) ? json({ ok: true }) : gone();
    /* reading along is enough to talk: a teacher who only reads can still answer. Not on an open link: only people who were invited */
    if (!at.edit && !people(at.user, at.id).some((p) => p.user === at.who.user)) return json({ error: "read only" }, 403);
    const named = Array.isArray(b.at) ? b.at.map(String).filter((x) => REC_ID.test(x)).slice(0, 20) : [];
    return words && REC_ID.test(String(b.task ?? "")) && say(at.user, at.id, String(b.task), { ...at.who, user: at.who.user }, words, named, c) ? json({ ok: true }) : gone();
  }
  if (!at.edit) return json({ error: "read only" }, 403);
  const n = getNote(at.user, at.id); if (n && n.note.kind !== "tasks") return gone(); // the note itself may still be on its way
  const had = getBoard(at.user, at.id).rev, r = saveBoard(at.user, at.id, b.recs, at.who, { by: c, own: at.own }); if (!r) return json({ error: "storage full" }, 413);
  if (r.hits.length) wrote(at); return had === (Number(b.rev) || 0) && !r.numbered ? json({ rev: r.rev }) : json(all(at));
}

export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "tasks-put", 60); if (slow) return slow;
  const q = new URL(req.url).searchParams, at = which(req, q), task = q.get("task") ?? ""; if (!at) return gone(); if (!at.edit) return json({ error: "read only" }, 403);
  if (!at.who.user) return json({ error: "signed out" }, 401); // what fills someone's storage has a name on it
  const t = getBoard(at.user, at.id).recs, on = REC_ID.test(task) && Object.hasOwn(t, task) ? t[task] : undefined; if (on?.k !== "task" || on.f.x) return gone();
  let x: Record<string, unknown>; try { x = JSON.parse(decodeURIComponent(req.headers.get("x-file") ?? "")); } catch { return json({ error: "bad request" }, 400); }
  const now = Date.now(), m = metaOf({ id: x?.id, name: x?.name, type: x?.type, att: 1, v: now, note: at.id }); if (!m || Object.hasOwn(t, m.id) || (await openFile(at.user, m.id).then((f) => { void f?.body.cancel(); return f; }))) return json({ error: "bad request" }, 400);
  try { const k = await keepFile(at.user, m, req.body as never, Number(req.headers.get("content-length")) || 0); if (!("ok" in k)) return json({ error: at.own ? k.error : k.why === "big" ? k.error : "There is no room left for files here.", why: k.why }, k.status); } catch { return json({ error: "The file didn't arrive." }, 400); }
  const f = { task, n: fileName(m.name) || "File", type: m.type, size: Number(req.headers.get("content-length")) || 0, made: now, by: at.who.key, x: 0 };
  const r = saveBoard(at.user, at.id, { [m.id]: { k: "file", f, s: Object.fromEntries(Object.keys(f).map((k) => [k, now])) } }, at.who, { own: at.own, files: true }); if (!r) return json({ error: "storage full" }, 413);
  wrote(at); return json(all(at));
}
