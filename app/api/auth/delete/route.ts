import { SESSION_COOKIE, cookie, currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { json, limit, originAllowed } from "@/lib/guard";

/* Delete my account: the user, every session and everything saved (the rows cascade). */
export const dynamic = "force-dynamic";

export function POST(req: Request): Response {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-delete", 10); if (slow) return slow;
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  getDb().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": cookie(req, SESSION_COOKIE, "", 0) },
  });
}
