import { SESSION_COOKIE, cookie, endSession } from "@/lib/auth";
import { json, limit, originAllowed } from "@/lib/guard";

/* Sign out here: the session is deleted on the server and the cookie cleared. What's on this device stays. */
export const dynamic = "force-dynamic";

export function POST(req: Request): Response {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-out", 30); if (slow) return slow;
  endSession(req);
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": cookie(req, SESSION_COOKIE, "", 0) },
  });
}
