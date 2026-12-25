import { adminFace, adminLogin, adminLogout, currentAdmin } from "@/server/admin/admin";
import { json, limit, originAllowed, rateLimited } from "@/server/core/guard";

/* The admin's own sign-in, apart from the users' accounts. GET who is in, POST { email, password } in, DELETE out. */
export const dynamic = "force-dynamic";
const withCookie = (body: unknown, cookie: string) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": cookie } });

export function GET(req: Request): Response {
  const slow = limit(req, "admin-get", 120, 60_000, { ip: true }); if (slow) return slow;
  const a = currentAdmin(req);
  return json(a ? adminFace(a) : { admin: null });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  if (rateLimited(req, "admin-login", 10, 15 * 60_000, { ip: true })) return json({ error: "wait" }, 429);
  let b: { email?: unknown; password?: unknown };
  try { const raw = await req.text(); if (raw.length > 2000) throw 0; b = JSON.parse(raw); } catch { return json({ error: "bad request" }, 400); }
  const r = adminLogin(req, String(b.email ?? ""), String(b.password ?? ""));
  return r === "wait" ? json({ error: "wait" }, 429) : r === "wrong" ? json({ error: "wrong" }, 401) : withCookie(adminFace(r.email), r.cookie);
}
export function DELETE(req: Request): Response {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "admin-get", 120, 60_000, { ip: true }); if (slow) return slow;
  return withCookie({ ok: true }, adminLogout(req));
}
