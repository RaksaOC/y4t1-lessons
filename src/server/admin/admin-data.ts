/* The numbers behind each page of the admin panel. Only reads. Titles and sizes come out of SQLite itself, so notes are never loaded just to be counted. */
import { statSync, statfsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { dataDir, getDb } from "@/server/core/db";
import { allSettings } from "@/server/core/settings";
import { flushRequests } from "@/server/ai/usage";

type R = Record<string, unknown>;
const all = <T = R>(sql: string, ...a: (string | number)[]) => getDb().prepare(sql).all(...a) as T[];
const one = <T = R>(sql: string, ...a: (string | number)[]) => getDb().prepare(sql).get(...a) as T;
const DAY = 864e5, SIZE = "LENGTH(CAST(value AS BLOB)) + LENGTH(key)";
const NOTE = "key LIKE 'hub-note-%' AND value IS NOT NULL AND json_valid(value)", LIVE = `${NOTE} AND NOT COALESCE(json_extract(value, '$.trashed'), 0)`;
const KIND = `CASE WHEN key LIKE 'hub-note-%' THEN 'notes' WHEN key LIKE 'hub-notehist-%' THEN 'versions' WHEN key LIKE 'hub-ann-%' THEN 'marks'
  WHEN key IN ('hub-ai-history', 'hub-lesson-ai') OR key LIKE 'tts-history%' THEN 'chats' ELSE 'other' END`;

/** Days as the admin's own clock counts them. */
export type Span = { days: number; tz: number; from: number; d0: number };
export function span(q: URLSearchParams): Span {
  const days = [7, 30, 90].includes(Number(q.get("days"))) ? Number(q.get("days")) : 30, tz = Math.max(-840, Math.min(840, Math.round(Number(q.get("tz")) || 0)));
  const d0 = Math.floor((Date.now() + tz * 6e4) / DAY) - days + 1;
  return { days, tz, d0, from: d0 * DAY - tz * 6e4 };
}
const dayOf = (s: Span, t = "t") => `CAST((${t} + ${s.tz * 6e4}) / ${DAY} AS INTEGER) - ${s.d0}`;
/** Rows of { d, k, n } into one list of numbers per k. */
function byDay(s: Span, rows: { d: number; k: string; n: number }[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const r of rows) if (r.d >= 0 && r.d < s.days) (out[r.k] ??= new Array(s.days).fill(0))[r.d] += r.n;
  return out;
}

const fileSize = (f: string) => { try { return statSync(path.join(/* turbopackIgnore: true */ dataDir(), f)).size; } catch { return 0; } };
const dbSize = () => fileSize("hub.db") + fileSize("hub.db-wal");
const aiDays = (s: Span) => byDay(s, all(`SELECT ${dayOf(s)} AS d, tool AS k, COUNT(*) AS n FROM ai_log WHERE t >= ? GROUP BY 1, 2`, s.from));
const reqDays = (s: Span) => byDay(s, all(`SELECT ${dayOf(s, "h * 3600000")} AS d, CASE WHEN route LIKE '/api/%' THEN 'api' WHEN route IN ('files', 'not found') THEN 'files' ELSE 'pages' END AS k, SUM(n) AS n FROM req_log WHERE h >= ? GROUP BY 1, 2`, Math.floor(s.from / 36e5)));

const VIEWS: Record<string, (s: Span, q: URLSearchParams) => unknown> = {
  overview(s) {
    flushRequests();
    const week = Date.now() - 7 * DAY;
    return {
      users: one<{ n: number }>("SELECT COUNT(*) AS n FROM users").n, fresh: one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE created >= ?", s.from).n,
      active: one<{ n: number }>("SELECT COUNT(DISTINCT user_id) AS n FROM kv WHERE st >= ?", week).n,
      notes: one<{ n: number }>(`SELECT COUNT(*) AS n FROM kv WHERE ${LIVE}`).n, db: dbSize(),
      ai: one("SELECT COUNT(*) AS n, COALESCE(SUM(status = 0), 0) AS failed, COALESCE(SUM(tin), 0) + COALESCE(SUM(tout), 0) AS tokens FROM ai_log WHERE t >= ?", s.from),
      req: one("SELECT COALESCE(SUM(n), 0) AS n, COALESCE(SUM(err), 0) AS err FROM req_log WHERE h >= ?", Math.floor(s.from / 36e5)),
      aiDays: aiDays(s), reqDays: reqDays(s),
      kinds: all(`SELECT ${KIND} AS k, SUM(${SIZE}) AS n FROM kv WHERE value IS NOT NULL GROUP BY 1`), pics: one<{ n: number }>("SELECT COALESCE(SUM(LENGTH(data)), 0) AS n FROM share_files").n,
      people: all("SELECT u.id, u.name, u.email, u.picture, (SELECT MAX(st) FROM kv WHERE user_id = u.id) AS last FROM users u ORDER BY last DESC LIMIT 6"),
    };
  },
  users(s) {
    return { users: all(`SELECT u.id, u.name, u.email, u.picture, u.created, u.seen, k.last, COALESCE(k.size, 0) AS size, COALESCE(k.notes, 0) AS notes, COALESCE(a.n, 0) AS ai, COALESCE(a.tok, 0) AS tokens
      FROM users u LEFT JOIN (SELECT user_id, MAX(st) AS last, SUM(CASE WHEN value IS NULL THEN 0 ELSE ${SIZE} END) AS size, SUM(CASE WHEN key LIKE 'hub-note-%' AND value IS NOT NULL THEN 1 ELSE 0 END) AS notes FROM kv GROUP BY user_id) k ON k.user_id = u.id
      LEFT JOIN (SELECT user_id, COUNT(*) AS n, COALESCE(SUM(tin), 0) + COALESCE(SUM(tout), 0) AS tok FROM ai_log WHERE t >= ? GROUP BY user_id) a ON a.user_id = u.id ORDER BY k.last DESC`, s.from) };
  },
  user(s, q) {
    const id = q.get("id") ?? "", user = one("SELECT id, name, email, picture, created, seen FROM users WHERE id = ?", id);
    if (!user) return null;
    return {
      user, last: one<{ n: number }>("SELECT MAX(st) AS n FROM kv WHERE user_id = ?", id).n, sessions: one<{ n: number }>("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires > ?", id, Date.now()).n,
      shares: one<{ n: number }>("SELECT COUNT(*) AS n FROM shares WHERE user_id = ?", id).n, kinds: all(`SELECT ${KIND} AS k, SUM(${SIZE}) AS n FROM kv WHERE user_id = ? AND value IS NOT NULL GROUP BY 1`, id),
      aiDays: byDay(s, all(`SELECT ${dayOf(s)} AS d, tool AS k, COUNT(*) AS n FROM ai_log WHERE t >= ? AND user_id = ? GROUP BY 1, 2`, s.from, id)), notes: notes("AND k.user_id = ?", id),
    };
  },
  notes: () => ({ notes: notes("") }),
  ai(s) {
    return {
      total: one("SELECT COUNT(*) AS n, COALESCE(SUM(status = 0), 0) AS failed, COALESCE(SUM(status = 2), 0) AS stopped, COALESCE(SUM(fails <> '' AND status > 0), 0) AS rescued, COALESCE(SUM(tin), 0) AS tin, COALESCE(SUM(tout), 0) AS tout, COALESCE(AVG(CASE WHEN status = 1 THEN ms END), 0) AS ms, COUNT(DISTINCT user_id) AS users, COALESCE(SUM(user_id IS NULL), 0) AS guests FROM ai_log WHERE t >= ?", s.from),
      days: aiDays(s), tokens: byDay(s, all(`SELECT ${dayOf(s)} AS d, 'tokens' AS k, COALESCE(SUM(tin), 0) + COALESCE(SUM(tout), 0) AS n FROM ai_log WHERE t >= ? GROUP BY 1`, s.from)),
      models: all("SELECT provider, model, COUNT(*) AS n, COALESCE(SUM(tin), 0) + COALESCE(SUM(tout), 0) AS tokens, AVG(ms) AS ms FROM ai_log WHERE t >= ? AND status > 0 GROUP BY 1, 2 ORDER BY n DESC", s.from),
      actions: all("SELECT tool, action, COUNT(*) AS n FROM ai_log WHERE t >= ? GROUP BY 1, 2 ORDER BY n DESC LIMIT 12", s.from),
      log: all("SELECT l.t, l.tool, l.action, l.user_id AS uid, u.name, l.provider, l.model, l.tin, l.tout, l.ms, l.status, l.fails FROM ai_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.t >= ? ORDER BY l.id DESC LIMIT 200", s.from),
      keys: { Gemini: !!process.env.GEMINI_API_KEY, Groq: !!process.env.GROQ_API_KEY, OpenRouter: !!process.env.OPENROUTER_API_KEY },
    };
  },
  requests(s) {
    flushRequests();
    const h = Math.floor(s.from / 36e5);
    return {
      total: one("SELECT COALESCE(SUM(n), 0) AS n, COALESCE(SUM(err), 0) AS err, COALESCE(SUM(bytes), 0) AS bytes, COALESCE(SUM(CASE WHEN route LIKE '%.html' OR route LIKE '/s %' THEN n END), 0) AS pages FROM req_log WHERE h >= ?", h),
      days: reqDays(s), errs: byDay(s, all(`SELECT ${dayOf(s, "h * 3600000")} AS d, 'errors' AS k, SUM(err) AS n FROM req_log WHERE h >= ? GROUP BY 1`, h)),
      routes: all("SELECT route, SUM(n) AS n, SUM(err) AS err, SUM(ms) * 1.0 / SUM(n) AS ms, SUM(bytes) AS bytes FROM req_log WHERE h >= ? GROUP BY route ORDER BY n DESC LIMIT 80", h),
    };
  },
  storage() {
    const fs = (() => { try { const f = statfsSync(/* turbopackIgnore: true */ dataDir()); return { free: f.bavail * f.bsize, total: f.blocks * f.bsize }; } catch { return null; } })(), m = process.memoryUsage();
    return {
      db: fileSize("hub.db"), wal: fileSize("hub.db-wal"), disk: fs, kinds: all(`SELECT ${KIND} AS k, SUM(${SIZE}) AS n, COUNT(*) AS c FROM kv WHERE value IS NOT NULL GROUP BY 1`), pics: one("SELECT COALESCE(SUM(LENGTH(data)), 0) AS n, COUNT(*) AS c FROM share_files"), files: one("SELECT COALESCE(SUM(size), 0) AS n, COUNT(*) AS c FROM user_files WHERE gone = 0"),
      users: all(`SELECT u.id, u.name, u.email, SUM(${SIZE}) AS size FROM kv JOIN users u ON u.id = user_id WHERE value IS NOT NULL GROUP BY u.id ORDER BY size DESC LIMIT 12`), limit: 40_000_000,
      server: { up: process.uptime(), node: process.version, rss: m.rss, heap: m.heapUsed, load: os.loadavg()[0], cpus: os.cpus().length, memFree: os.freemem(), memTotal: os.totalmem() },
    };
  },
  limits: () => ({ settings: allSettings() }),
  log: () => ({ log: all("SELECT t, email, what, about FROM admin_log ORDER BY id DESC LIMIT 300") }),
};
function notes(where: string, ...a: string[]): R[] {
  return all(`SELECT k.user_id AS uid, u.name AS owner, SUBSTR(k.key, 10) AS id, json_extract(k.value, '$.title') AS title, json_extract(k.value, '$.updated') AS updated, json_extract(k.value, '$.created') AS created,
    LENGTH(CAST(k.value AS BLOB)) AS size, COALESCE(json_extract(k.value, '$.trashed'), 0) <> 0 AS trashed, EXISTS (SELECT 1 FROM shares s WHERE s.user_id = k.user_id AND s.note_id = SUBSTR(k.key, 10)) AS shared
    FROM kv k JOIN users u ON u.id = k.user_id WHERE ${NOTE} ${where} ORDER BY updated DESC LIMIT 2000`, ...a);
}
export function adminView(name: string, q: URLSearchParams): unknown { return Object.hasOwn(VIEWS, name) ? VIEWS[name](span(q), q) : null; }
