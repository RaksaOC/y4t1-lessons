/* The limits an admin can change in the admin panel (Limits), without a new version of the app. What isn't changed there is as it says here.
   setting("credits") is always the number that counts now. */
import { getDb } from "@/server/core/db";

type Def = { group: string; name: string; unit: string; def: number; min: number; max: number };
export const SETTINGS = {
  credits: { group: "AI", name: "AI credits for each user", unit: "a month", def: Math.max(0, Number(process.env.AI_CREDITS) || 1000), min: 0, max: 1_000_000 },
  guestAi: { group: "AI", name: "AI requests without an account", unit: "a day", def: 30, min: 0, max: 1000 },
  costPhoto: { group: "What AI costs", name: "Photo to text", unit: "credits", def: 2, min: 0, max: 1000 },
  costLesson: { group: "What AI costs", name: "A step of making a lesson", unit: "credits", def: 5, min: 0, max: 1000 },
  costChapter: { group: "What AI costs", name: "A lesson chapter", unit: "credits", def: 25, min: 0, max: 1000 },
  /* Cloudflare lets no more than 100 MB through at once */
  fileMb: { group: "Files", name: "Biggest file", unit: "MB", def: 50, min: 1, max: 95 },
  filesMb: { group: "Files", name: "Files for each user", unit: "MB", def: 500, min: 10, max: 100_000 },
} satisfies Record<string, Def>;
export type Setting = keyof typeof SETTINGS;
export const isSetting = (k: string): k is Setting => Object.hasOwn(SETTINGS, k);

export function setting(k: Setting): number {
  const r = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(k) as { value: number } | undefined;
  return r?.value ?? SETTINGS[k].def;
}
/** Keeps a number, or goes back to the one it began with (null). False when it can't be that. */
export function changeSetting(k: Setting, v: number | null): boolean {
  const s = SETTINGS[k], db = getDb();
  if (v === null || v === s.def) { db.prepare("DELETE FROM settings WHERE key = ?").run(k); return true; }
  if (!Number.isInteger(v) || v < s.min || v > s.max) return false;
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(k, v); return true;
}
export const allSettings = () => (Object.keys(SETTINGS) as Setting[]).map((key) => ({ key, ...SETTINGS[key], value: setting(key) }));
