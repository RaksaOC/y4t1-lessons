import { currentAdmin } from "@/server/admin/admin";
import { adminView } from "@/server/admin/admin-data";
import { json, limit } from "@/server/core/guard";

/* GET ?view=overview|users|user|notes|ai|requests|storage|limits|log &days=7|30|90 &tz=<minutes ahead of UTC>: the numbers for one page of the admin panel. */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const slow = limit(req, "admin-get", 120, 60_000, { ip: true }); if (slow) return slow;
  if (!currentAdmin(req)) return json({ error: "signed out" }, 401);
  const q = new URL(req.url).searchParams, d = adminView(q.get("view") ?? "", q);
  return d ? json(d) : json({ error: "not found" }, 404);
}
