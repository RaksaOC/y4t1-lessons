import { currentUser } from "@/server/auth/auth";
import { publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { FILE_TYPE, isPic, MAX_FILE, saveFile, useTicket } from "@/server/files/files";
import { keepAgentFile, maxOne } from "@/server/files/user-files";
import { json, limit, originAllowed } from "@/server/core/guard";
import { savePic } from "@/server/lessons/lesson";

/* Pictures an agent put in a workspace. They wait here so each of the person's devices can fetch its own copy; all other files
   are in app/api/my-files, those that agents send too.
   GET            the list        GET ?id=  one of them        DELETE { id }  remove it
   PUT ?up=<ticket>   an agent sends a big file: the ticket comes from its upload_file tool, works once and for ten minutes */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "files-get", 240); if (slow) return slow;
  const id = new URL(req.url).searchParams.get("id"), db = getDb();
  if (id === null) return json({ files: db.prepare("SELECT id, name, type, folder, size, created FROM files WHERE user_id = ? ORDER BY created").all(user.id) });
  const f = db.prepare("SELECT type, data FROM files WHERE id = ? AND user_id = ?").get(id, user.id) as { type: string; data: Uint8Array<ArrayBuffer> } | undefined;
  if (!f) return json({ error: "gone" }, 404);
  /* always handed over as a download: nothing an agent sent is ever opened as a page of this site */
  return new Response(f.data, { headers: { "content-type": FILE_TYPE.test(f.type) ? f.type : "application/octet-stream", "content-disposition": "attachment", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "no-store" } });
}

export async function PUT(req: Request): Promise<Response> {
  const slow = limit(req, "files-put", 30); if (slow) return slow;
  const t = useTicket(new URL(req.url).searchParams.get("up") ?? ""); if (!t) return json({ error: "This upload address has expired. Ask for a new one." }, 403);
  const says = Number(req.headers.get("content-length")) || 0, most = isPic(t.type) ? MAX_FILE : maxOne();
  if (says > most) return json({ error: `This can be up to ${Math.floor(most / (isPic(t.type) ? 1e6 : 1048576))} MB.` }, 413);
  if (t.lesson) { // a picture for a lesson: it is named after what is in it, so its name is only known now
    const n = savePic(t.user, t.lesson, new Uint8Array(await req.arrayBuffer()), t.type); return typeof n === "string" ? json({ ok: true, image: `image:${n}` }) : json(n, 413);
  }
  if (!isPic(t.type)) { const r = await keepAgentFile(t.user, t, req.body as never, says, t.agent); return "ok" in r ? json({ ok: true, file: t.id }) : json({ error: r.error }, r.status); }
  const r = saveFile(t.user, { id: t.id, name: t.name, type: t.type, folder: t.folder }, new Uint8Array(await req.arrayBuffer()), t.agent);
  return typeof r === "string" ? json({ error: r }, 413) : json({ ok: true, file: r.id });
}

export async function DELETE(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "files-del", 60); if (slow) return slow;
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  let b: { id?: string }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (getDb().prepare("DELETE FROM files WHERE id = ? AND user_id = ?").run(String(b.id ?? ""), user.id).changes) publish(`u:${user.id}`, { t: "files" });
  return json({ ok: true });
}
