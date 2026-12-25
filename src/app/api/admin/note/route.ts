import { adminNote, currentAdmin } from "@/server/admin/admin";
import { getDb } from "@/server/core/db";
import { json, limit } from "@/server/core/guard";
import { getLesson, pic } from "@/server/lessons/lesson";

/* One user's note, for the read-only page (/admin/note, the same page a share link opens). Every time a note is opened it is written in the admin log. */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const q = new URL(req.url).searchParams, user = q.get("user") ?? "", id = q.get("id") ?? "", file = q.get("file");
  const slow = file === null ? limit(req, "admin-get", 120, 60_000, { ip: true }) : limit(req, "admin-pic", 900, 60_000, { ip: true }); if (slow) return slow; // a long lesson has a hundred pictures
  const admin = currentAdmin(req);
  if (!admin) return json({ error: "signed out" }, 401);
  if (file !== null) { /* a picture of the lesson that is open; the log has the lesson itself */
    const f = pic(user, id, file); if (!f) return json({ error: "gone" }, 404);
    return new Response(f.data, { headers: { "content-type": f.type, "content-disposition": "attachment", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox", "cache-control": "private, max-age=3600" } });
  }
  const row = getDb().prepare("SELECT k.value, u.email FROM kv k JOIN users u ON u.id = k.user_id WHERE k.user_id = ? AND k.key = ?").get(user, `hub-note-${id}`) as { value: string | null; email: string } | undefined;
  let n: { kind?: string; title?: string; html?: string; boards?: unknown; updated?: number } | null = null;
  try { n = JSON.parse(row?.value ?? "null"); } catch { /* not a note */ }
  if (!row || !n || typeof n !== "object") return json({ error: "gone" }, 404);
  adminNote(admin, "opened a note", `${row.email}: ${String(n.title ?? "").trim() || "Untitled"}`);
  return json({ kind: n.kind, lesson: n.kind === "lesson" ? getLesson(user, id)?.lesson : undefined, title: String(n.title ?? ""), html: String(n.html ?? ""), boards: n.boards ?? {}, updated: Number(n.updated) || 0, files: [] });
}
