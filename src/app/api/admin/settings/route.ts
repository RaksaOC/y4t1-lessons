import { adminNote, currentAdmin } from "@/server/admin/admin";
import { json, limit, originAllowed } from "@/server/core/guard";
import { allSettings, changeSetting, isSetting, setting, SETTINGS } from "@/server/core/settings";

/* PUT { key, value }: an admin changes one of the limits (src/server/core/settings.ts); value null puts it back. Written in the admin log. */
export const dynamic = "force-dynamic";
export async function PUT(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "admin-set", 60, 60_000, { ip: true }); if (slow) return slow;
  const admin = currentAdmin(req); if (!admin) return json({ error: "signed out" }, 401);
  let b: { key?: unknown; value?: unknown }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const key = String(b?.key ?? ""); if (!isSetting(key) || (b.value !== null && typeof b.value !== "number")) return json({ error: "bad request" }, 400);
  const s = SETTINGS[key], was = setting(key);
  if (!changeSetting(key, b.value)) return json({ error: `Use a whole number from ${s.min.toLocaleString("en")} to ${s.max.toLocaleString("en")}.` }, 422);
  const now = setting(key); if (now !== was) adminNote(admin, "changed a limit", `${s.name}: ${was} to ${now} ${s.unit}`);
  return json({ settings: allSettings() });
}
