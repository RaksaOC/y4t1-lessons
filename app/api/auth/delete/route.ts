import { currentUser, sessionCookies } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { json, limit, originAllowed } from "@/lib/guard";
import { dropAll } from "@/lib/user-files";

/* Delete my account: the user, every session and everything saved (the rows cascade). */
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-delete", 10); if (slow) return slow;
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  getDb().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  await dropAll(user.id).catch((e) => console.warn("[files]", (e as Error).message));
  const res = json({ ok: true });
  for (const c of sessionCookies(req, "")) res.headers.append("set-cookie", c);
  return res;
}
