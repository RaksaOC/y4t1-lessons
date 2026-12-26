import { currentUser } from "@/server/auth/auth";
import { saved as tell } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { json, limit, originAllowed } from "@/server/core/guard";
import { dropLesson } from "@/server/lessons/lesson";
import { dropBoard } from "@/server/tasks/tasks";
import { ownerSaved } from "@/server/notes/project";

/* The signed-in user's saved data: everything the pages keep in localStorage (progress, notes, highlights, quiz
   answers, exam runs, quiz results, settings...), one row per key. public/shared/core/sync.js keeps it in step.
   GET  ?since=<ms>  every key the server got after then (its own clock): { items: { key: { v, t } }, now }   (v null = deleted)
   POST { items: { key: { v, t, b } }, c }   each kept only if newer than what's stored; answers with the server's
        copy of any key it refused (it had something newer). b, for notes: the stamp of the version this one was made from. If the
        server has another by now, someone else wrote in between: it is refused too, and the page puts the two together (sync.js).
        c is the page's own id, so it isn't told about its own change (app/api/live). */
export const dynamic = "force-dynamic";

const MAX_BODY = 8_000_000, MAX_VALUE = 2_000_000, MAX_KEY = 200, MAX_TOTAL = 40_000_000;
const PRIVATE = /gemini-key|token|secret|password/i; // never stored, even if sent
type Item = { v: string | null; t: number; b?: number };

export function GET(req: Request): Response {
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "sync-get", 240); if (slow) return slow;
  const since = Number(new URL(req.url).searchParams.get("since")) || 0;
  const rows = getDb().prepare("SELECT key, value, t FROM kv WHERE user_id = ? AND st > ?").all(user.id, since) as { key: string; value: string | null; t: number }[];
  const items: Record<string, Item> = {};
  for (const r of rows) items[r.key] = { v: r.value, t: r.t };
  return json({ items, now: Date.now() });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const user = currentUser(req);
  if (!user) return json({ error: "signed out" }, 401);
  const slow = limit(req, "sync-post", 240); if (slow) return slow;
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "too large" }, 413);
  let body: { items?: Record<string, Item>; c?: string };
  try { body = JSON.parse(raw); } catch { return json({ error: "bad request" }, 400); }
  const db = getDb();
  const used = (db.prepare("SELECT COALESCE(SUM(LENGTH(value)), 0) AS n FROM kv WHERE user_id = ?").get(user.id) as { n: number }).n;
  const now = Date.now();
  const upsert = db.prepare(`INSERT INTO kv (user_id, key, value, t, st) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, t = excluded.t, st = excluded.st WHERE excluded.t > kv.t`);
  const read = db.prepare("SELECT value, t FROM kv WHERE user_id = ? AND key = ?");
  const refused: Record<string, Item> = {}, done: string[] = [];
  let saved = 0, total = used;
  db.exec("BEGIN");
  try {
    for (const [key, it] of Object.entries(body.items ?? {})) {
      if (key.length > MAX_KEY || PRIVATE.test(key) || key.startsWith("sync:")) continue;
      const v = it?.v === null ? null : typeof it?.v === "string" ? it.v : undefined;
      const t = Math.min(Number(it?.t) || 0, now + 60_000); // no stamps from the future
      if (v === undefined || !t || (v && v.length > MAX_VALUE)) continue;
      if (v && (total += v.length) > MAX_TOTAL) { db.exec("ROLLBACK"); return json({ error: "storage full" }, 413); }
      if (Number(it.b) > 0) { const cur = read.get(user.id, key) as { value: string | null; t: number } | undefined; if (cur && cur.t !== Number(it.b) && cur.value !== null && cur.value !== v) { refused[key] = { v: cur.value, t: cur.t, b: 1 }; continue; } }
      const r = upsert.run(user.id, key, v, t, now);
      if (r.changes) { saved++; done.push(key); if (v === null && key.startsWith("hub-note-")) { dropLesson(user.id, key.slice(9)); dropBoard(user.id, key.slice(9)); } }
      else { const cur = read.get(user.id, key) as { value: string | null; t: number } | undefined; if (cur) refused[key] = { v: cur.value, t: cur.t }; }
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  tell(user.id, done, String(body.c ?? "")); ownerSaved(user, done);
  return json({ saved, refused, now });
}
