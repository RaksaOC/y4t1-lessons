import { endSession, sessionCookies } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";

/* Sign out here: the session is deleted on the server and the cookie cleared. What's on this device stays. */
export const dynamic = "force-dynamic";

export function POST(req: Request): Response {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-out", 30); if (slow) return slow;
  endSession(req);
  const res = json({ ok: true });
  for (const c of sessionCookies(req, "")) res.headers.append("set-cookie", c);
  return res;
}
