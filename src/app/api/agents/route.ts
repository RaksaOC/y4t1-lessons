import { currentUser } from "@/server/auth/auth";
import { getDb } from "@/server/core/db";
import { json, limit, originAllowed } from "@/server/core/guard";
import { resource } from "@/server/auth/oauth";

/* The agents that can get into my Spacebar.   GET the list, and the address to give a new one     DELETE { id } its keys stop working at once */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const user = currentUser(req); if (!user) return json({ error: "signed out", address: resource(req) }, 401);
  const slow = limit(req, "agents", 60); if (slow) return slow;
  return json({ address: resource(req), agents: getDb().prepare("SELECT id, name, scope, created, used FROM agents WHERE user_id = ? ORDER BY used DESC").all(user.id) });
}
export async function DELETE(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "agents-del", 60); if (slow) return slow;
  const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401);
  let b: { id?: string }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  getDb().prepare("DELETE FROM agents WHERE id = ? AND user_id = ?").run(String(b.id ?? ""), user.id);
  return json({ ok: true });
}
