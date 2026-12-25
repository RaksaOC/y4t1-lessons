import { currentUser } from "@/lib/auth";
import { left, MONTHLY, resets, spent, used } from "@/lib/credits";
import { json, limit } from "@/lib/guard";

/* How much AI this account has left this month (lib/credits.ts). */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const slow = limit(req, "credits", 60); if (slow) return slow;
  const user = currentUser(req); return user ? json({ used: Math.min(used(user.id), MONTHLY), left: left(user.id), limit: MONTHLY, resets: resets(), by: spent(user.id) }) : json({ error: "signed out" }, 401);
}
