import { currentUser } from "@/server/auth/auth";
import { left, monthly, resets, spent, used } from "@/server/ai/credits";
import { json, limit } from "@/server/core/guard";

/* How much AI this account has left this month (src/server/ai/credits.ts). */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const slow = limit(req, "credits", 60); if (slow) return slow;
  const user = currentUser(req), most = monthly(); return user ? json({ used: Math.min(used(user.id), most), left: left(user.id), limit: most, resets: resets(), by: spent(user.id) }) : json({ error: "signed out" }, 401);
}
