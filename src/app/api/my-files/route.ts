import { currentUser } from "@/server/auth/auth";
import { publish } from "@/server/core/bus";
import { json, limit, originAllowed } from "@/server/core/guard";
import { dropFile, FILE_ID, keepFile, listFiles, maxAll, maxOne, metaOf, openFile, setMeta, usedBy } from "@/server/files/user-files";

/* The files of the person who is signed in, for all their devices (src/server/files/user-files.ts, public/shared/core/file-store.js).
   GET             { files, used, max, one }     GET ?id=   what is in one
   PUT             body = the file, header x-file = what it is (JSON, URI-encoded: names stay out of the address)
   PATCH { … }     its name, folder or bin changed        DELETE { id }   gone for good
   The header x-page says which page did it, so that one doesn't fetch its own change. */
export const dynamic = "force-dynamic";
const tell = (req: Request, user: string) => publish(`u:${user}`, { t: "files", by: (req.headers.get("x-page") ?? "").slice(0, 40) });

export async function GET(req: Request): Promise<Response> {
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  const id = new URL(req.url).searchParams.get("id"), slow = limit(req, id === null ? "my-files" : "my-files-get", id === null ? 120 : 600); if (slow) return slow;
  if (id === null) return json({ files: await listFiles(user.id), used: usedBy(user.id), max: maxAll(), one: maxOne() });
  const f = FILE_ID.test(id) ? await openFile(user.id, id) : null; if (!f) return json({ error: "gone" }, 404);
  /* always handed over as a download: nothing in here is ever opened as a page of this site */
  return new Response(f.body, { headers: { "content-type": f.row.type, "content-length": String(f.size), "x-v": String(f.row.v), "content-disposition": "attachment", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, no-store, no-transform" } });
}

export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "my-files-put", 300); if (slow) return slow;
  let m; try { m = metaOf(JSON.parse(decodeURIComponent(req.headers.get("x-file") ?? ""))); } catch { m = null; } if (!m) return json({ error: "bad request" }, 400);
  try {
    const r = await keepFile(user.id, m, req.body as never, Number(req.headers.get("content-length")) || 0);
    if (!("ok" in r)) return json({ error: r.error, why: r.why }, r.status); if (!r.same) tell(req, user.id); return json(r);
  } catch { return json({ error: "The file didn't arrive." }, 400); }
}

async function read(req: Request): Promise<Record<string, unknown> | null> { try { const b = await req.json(); return b && typeof b === "object" ? b : null; } catch { return null; } }
export async function PATCH(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "my-files-set", 300); if (slow) return slow;
  const m = metaOf(await read(req)); if (!m) return json({ error: "bad request" }, 400);
  if (setMeta(user.id, m)) tell(req, user.id); return json({ ok: true });
}
export async function DELETE(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "my-files-set", 300); if (slow) return slow;
  const id = String((await read(req))?.id ?? ""); if (!FILE_ID.test(id)) return json({ error: "bad request" }, 400);
  if (await dropFile(user.id, id)) tell(req, user.id); return json({ ok: true });
}
