/* AI credits: a fair amount a month for each account, so nobody can use up the AI for everyone. No prices; it starts again on the 1st (UTC).
   guard.ts asks before an AI tool runs, usage.ts takes the credits when it does and gives them back if it failed.
   People who aren't signed in have a small number of questions a day instead (guestLimit in guard.ts).
   The amounts are changed in the admin panel (src/server/core/settings.ts). */
import { getDb } from "@/server/core/db";
import { type Setting, setting } from "@/server/core/settings";

export const monthly = (): number => setting("credits");
/* by the name the tool has in ai_log. A recording sends a piece a minute; a lesson chapter is a long answer */
const COST: Record<string, Setting> = { photo: "costPhoto", "photo-text": "costPhoto", make: "costLesson", "lesson-make": "costLesson", "lesson-make:chapter": "costChapter" };
export const costOf = (tool: string, action = ""): number => { const k = COST[`${tool}:${action}`] ?? COST[tool]; return k ? setting(k) : 1; };

const month = (t = Date.now()): string => new Date(t).toISOString().slice(0, 7);
export function resets(t = Date.now()): number { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
export function used(user: string): number { return (getDb().prepare("SELECT used FROM credits WHERE user_id = ? AND month = ?").get(user, month()) as { used: number } | undefined)?.used ?? 0; }
export const left = (user: string): number => Math.max(0, monthly() - used(user));
/** What this month's credits went on, the biggest first: by tool, never what was asked or who answered. */
export function spent(user: string, t = Date.now()): { tool: string; n: number }[] {
  const d = new Date(t), by = new Map<string, number>();
  for (const r of getDb().prepare("SELECT tool, action, COUNT(*) AS n FROM ai_log WHERE user_id = ? AND t >= ? AND status > 0 GROUP BY 1, 2").all(user, Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) as { tool: string; action: string; n: number }[]) by.set(r.tool, (by.get(r.tool) ?? 0) + r.n * costOf(r.tool, r.action));
  return [...by].map(([tool, n]) => ({ tool, n })).sort((a, b) => b.n - a.n);
}
export function spend(user: string, n: number): void {
  getDb().prepare("INSERT INTO credits (user_id, month, used) VALUES (?, ?, MAX(0, ?)) ON CONFLICT(user_id, month) DO UPDATE SET used = MAX(0, used + ?)").run(user, month(), n, n);
}
