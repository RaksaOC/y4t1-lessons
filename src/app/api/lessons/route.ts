import { currentUser } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";
import { openFile, rowOf } from "@/server/files/user-files";
import { getLesson, type Lesson, linked, MAX_LESSON, MAX_PIC, pic, pics, putLesson, relink, savePic, version, versions } from "@/server/lessons/lesson";
import { did } from "@/server/notes/project";
import { NOTE_ID } from "@/server/notes/notes";
import { type Reach, reach, readNote } from "@/server/notes/share";

/* Lessons: notes of the kind "lesson" keep what is in them here (src/server/lessons/lesson.ts).
   Which one: ?id=<note>, one of my own, or ?share=<link>, someone's lesson with a link (to change it, the link has to allow that).
   GET                the lesson, its version (rev) and the names of its pictures      &rev=<rev I have>  only if there is a newer one
   GET &file=         a picture        GET &versions   the ones kept from before        GET &version=<t>   one of them
   GET &att=<id>      a file the lesson links to (href="file:<id>"), as a download        &info=1   only { name, size }
   PUT  { lesson, rev, c }   save it. rev: the version it was made from; if there is a newer one, the answer is 409 with that one
   PUT &file=1        body = a picture; the answer has its name */
export const dynamic = "force-dynamic";

type At = { user: string; id: string; edit: boolean; own: boolean; from?: Reach };
function which(req: Request, q: URLSearchParams): At | null {
  const share = q.get("share"), id = q.get("id") ?? "";
  if (share !== null) {
    const r = reach(req, share); return r?.can && r.note_id && readNote(r.user_id, r.note_id) ? { user: r.user_id, id: r.note_id, edit: r.can === 2, own: false, from: r } : null;
  }
  const user = currentUser(req); return user && NOTE_ID.test(id) ? { user: user.id, id, edit: true, own: true } : null;
}
const gone = () => json({ error: "gone" }, 404);

export async function GET(req: Request): Promise<Response> {
  const slow = limit(req, "lessons-get", 900, 60_000, { room: 4 }); if (slow) return slow; // a long lesson has a hundred pictures
  const q = new URL(req.url).searchParams, at = which(req, q); if (!at) return gone();
  const file = q.get("file");
  if (file !== null) {
    const f = pic(at.user, at.id, file); if (!f) return gone();
    /* a picture's name says what is in it, so it never changes */
    return new Response(f.data, { headers: { "content-type": f.type, "content-disposition": "attachment", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, max-age=31536000, immutable" } });
  }
  const att = q.get("att");
  if (att !== null) { // only what the lesson itself links to, never another file of its owner
    const often = limit(req, "lessons-att", 120, 60_000, { room: 4 }); if (often) return often;
    const l = getLesson(at.user, at.id), f = l && linked(l.lesson).has(att) ? rowOf(at.user, att) : undefined; if (!f || f.gone || f.trashed) return gone();
    if (q.has("info")) return json({ name: f.name, size: f.size });
    const o = await openFile(at.user, att); if (!o) return gone();
    return new Response(o.body, { headers: { "content-type": o.row.type, "content-length": String(o.size), "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(o.row.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, no-store, no-transform" } });
  }
  if (q.has("versions")) return at.own ? json({ versions: versions(at.user, at.id) }) : gone();
  if (q.has("version")) { const l = at.own ? version(at.user, at.id, Number(q.get("version"))) : null; return l ? json({ lesson: l }) : gone(); }
  const got = getLesson(at.user, at.id); if (!got) return gone();
  if (Number(q.get("rev")) === got.rev) return json({ rev: got.rev, same: true, files: pics(at.user, at.id) });
  return json({ lesson: got.lesson, rev: got.rev, files: pics(at.user, at.id), edit: at.edit });
}

export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "lessons-put", 600, 60_000, { room: 2 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, at = which(req, q); if (!at) return currentUser(req) || q.has("share") ? gone() : json({ error: "signed out" }, 401);
  if (!at.edit) return json({ error: "read only" }, 403);
  const size = Number(req.headers.get("content-length"));
  if (q.has("file")) {
    if (size > MAX_PIC) return json({ error: "too large" }, 413);
    const r = savePic(at.user, at.id, new Uint8Array(await req.arrayBuffer()), (req.headers.get("content-type") ?? "").split(";")[0]);
    return typeof r === "string" ? json({ file: r }) : json(r, 413);
  }
  if (size > MAX_LESSON * 2) return json({ error: "too large" }, 413);
  let b: { lesson?: Lesson; rev?: number; c?: string }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (!b.lesson || typeof b.lesson !== "object") return json({ error: "bad request" }, 400);
  const now = getLesson(at.user, at.id); if (now && Number(b.rev) !== now.rev) return json({ lesson: now.lesson, rev: now.rev, files: pics(at.user, at.id) }, 409);
  /* someone with an edit link can't make the lesson hand out other files of its owner */
  if (!at.own) { const had = now ? linked(now.lesson) : new Set<string>(), has = linked(b.lesson); if ([...has].some((f) => !had.has(f))) b.lesson = relink(b.lesson, new Map([...had].map((f) => [f, f]))); }
  /* pictures may still be on their way: the page sends the lesson first */
  const r = putLesson(at.user, at.id, b.lesson, { by: at.own ? String(b.c ?? "page").slice(0, 40) : "", loose: true });
  if ("rev" in r && at.from?.s.kind === "project") did(at.from.s.id, at.from.me?.id ?? null, at.from.me?.name || "Guest", "edited", at.id);
  return "rev" in r ? json({ rev: r.rev, files: pics(at.user, at.id) }) : "full" in r ? json({ error: "storage full" }, 413) : json({ error: "bad lesson", errors: r.errors }, 422);
}
