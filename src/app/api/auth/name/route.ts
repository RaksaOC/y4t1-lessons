import { currentUser, renameUser } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";

/* Someone's own name, as the account button and the notes they share show it. It stays when they sign in again with Google. */
export const dynamic = "force-dynamic";

const MAX = 60;

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-name", 20); if (slow) return slow;
  const u = currentUser(req);
  if (!u) return json({ error: "Sign in first." }, 401);
  const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/gu, " ").replace(/\s+/g, " ").trim() : "";
  if (!name) return json({ error: "A name can’t be empty." }, 400);
  if ([...name].length > MAX) return json({ error: `Up to ${MAX} letters.` }, 400);
  renameUser(u.id, name);
  return json({ user: { name, email: u.email, picture: u.picture } });
}
