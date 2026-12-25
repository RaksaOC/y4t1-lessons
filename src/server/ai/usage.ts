/* What gets counted, for the admin panel. Never what anyone wrote.
   ai_log   one row for each time someone used an AI tool: which tool, how long, how many tokens, who answered, what failed on the way
   req_log  one row an hour for each page and API route: how often, how many errors, how slow. Not who. */
import http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { currentUser } from "@/server/auth/auth";
import { costOf, spend } from "@/server/ai/credits";
import { getDb } from "@/server/core/db";
import { take, visitor } from "@/server/core/guard";

const KEEP = 180 * 864e5;

/* ------------------------------------------------------------------ AI */
export type AiUse = { t: number; tool: string; action: string; user: string | null; fails: string[] };
export type AiEnd = { status: 0 | 1 | 2; provider?: string; model?: string; tin?: number | null; tout?: number | null }; // 0 failed, 1 answered, 2 stopped by the user

export function aiUse(req: Request, tool: string, action = ""): AiUse {
  let user: string | null = null;
  try { user = currentUser(req)?.id ?? null; } catch { /* count it without a name */ }
  if (user) try { spend(user, costOf(tool, action)); } catch { /* not counted this time */ }
  return { t: Date.now(), tool, action: action.slice(0, 40), user, fails: [] };
}
export function aiDone(u: AiUse | undefined, e: AiEnd): void {
  if (!u) return;
  if (!e.status && u.user) try { spend(u.user, -costOf(u.tool, u.action)); } catch { /* it failed, so it should have cost nothing; one credit isn't worth an error */ }
  try {
    getDb().prepare("INSERT INTO ai_log (t, tool, action, user_id, provider, model, tin, tout, ms, status, fails) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(u.t, u.tool, u.action, u.user, e.provider ?? "", (e.model ?? "").slice(0, 80), e.tin ?? null, e.tout ?? null, Date.now() - u.t, e.status, u.fails.join(", ").slice(0, 200));
  } catch (err) { console.warn("[usage]", (err as Error).message); } // counting must never get in the way of an answer
}

/* ------------------------------------------------------------------ requests */
type Row = { h: number; route: string; n: number; err: number; ms: number; bytes: number };
type Store = { rows: Map<string, Row>; on: boolean; pruned: number };
const store: Store = ((globalThis as unknown as { hubReq?: Store }).hubReq ??= { rows: new Map(), on: false, pruned: 0 });

function routeOf(url: string, status: number): string | null {
  const p = url.split("?")[0];
  if (/^\/(_next|admin|api\/admin)/.test(p) || p.startsWith("/__")) return null;
  if (status === 404 && !p.startsWith("/api/")) return "not found";
  if (p.startsWith("/api/")) return status === 404 && !/^\/api\/(share|phone|battle)/.test(p) ? "not found" : p.split("/").slice(0, p.startsWith("/api/auth") ? 4 : 3).join("/");
  if (p === "/") return "/landing.html";
  if (p.startsWith("/s/")) return "/s (shared notes)";
  if (p.startsWith("/p/")) return "/p (phone)";
  if (/^\/[\w-]+$/.test(p)) return p === "/lessons" ? "/index.html" : `${p}.html`; // a page is counted under its file's name, as before
  return p.endsWith(".html") && status !== 308 ? p : "files";
}
/* The most one address may ask for in a minute, everything together: room for a class behind one address, or a few people saving the whole
   site for offline (about 750 files each), and far below what would wear the server out. Requests that say no address are this computer. */
const CEILING = { api: 1500, page: 600, file: 8000 };
function tooMuch(req: IncomingMessage, res: ServerResponse, url: string): boolean {
  const ip = visitor((n) => { const v = req.headers[n]; return Array.isArray(v) ? v.join(",") : v; });
  if (!ip) return false;
  const p = url.split("?")[0], kind = /^\/(api|\.well-known)\//.test(p) ? "api" : p.endsWith("/") || p.endsWith(".html") || !/\.[a-z0-9]+$/i.test(p) ? "page" : "file";
  const wait = take(`all-${kind}:${ip}`, CEILING[kind], 60_000);
  if (!wait) return false;
  const api = kind === "api";
  res.writeHead(429, { "content-type": api ? "application/json" : "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": String(wait), connection: "close" });
  res.end(api ? '{"error":"Too many requests. Wait a minute."}' : "Too many requests. Wait a minute, then refresh.");
  req.resume();
  return true;
}
/** Listens to every request: turns away an address that asks far too often, and counts the ones the server finishes. Called once, from instrumentation.ts. */
export function watchRequests(): void {
  if (store.on) return;
  store.on = true;
  try { getDb(); } catch (e) { console.warn("[usage]", (e as Error).message); } // makes the tables, so an admin can be added right away
  const emit = http.Server.prototype.emit;
  http.Server.prototype.emit = function (this: http.Server, ev: string | symbol, ...a: unknown[]) {
    if (ev === "request") {
      const req = a[0] as IncomingMessage, res = a[1] as ServerResponse, t = Date.now(), sock = req.socket, was = sock?.bytesWritten ?? 0, url = req.url ?? "/";
      res.once("finish", () => {
        const route = routeOf(url, res.statusCode);
        if (!route) return;
        const h = Math.floor(t / 36e5), k = `${h} ${route}`;
        const r = store.rows.get(k) ?? { h, route, n: 0, err: 0, ms: 0, bytes: 0 };
        r.n++; if (res.statusCode >= 500 || res.statusCode === 429) r.err++;
        r.ms += Date.now() - t; r.bytes += Math.max(0, (sock?.bytesWritten ?? 0) - was);
        if (store.rows.size < 500 || store.rows.has(k)) store.rows.set(k, r);
      });
      if (tooMuch(req, res, url)) return true;
    }
    return emit.apply(this, [ev, ...a] as Parameters<typeof emit>);
  } as typeof emit;
  setInterval(flushRequests, 20_000).unref();
}
export function flushRequests(): void {
  const rows = [...store.rows.values()], now = Date.now();
  store.rows.clear();
  try {
    const db = getDb();
    if (rows.length) {
      const up = db.prepare("INSERT INTO req_log (h, route, n, err, ms, bytes) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(h, route) DO UPDATE SET n = n + excluded.n, err = err + excluded.err, ms = ms + excluded.ms, bytes = bytes + excluded.bytes");
      db.exec("BEGIN");
      try { for (const r of rows) up.run(r.h, r.route, r.n, r.err, r.ms, r.bytes); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
    }
    if (now - store.pruned > 864e5) {
      store.pruned = now;
      db.prepare("DELETE FROM req_log WHERE h < ?").run(Math.floor((now - KEEP) / 36e5));
      db.prepare("DELETE FROM ai_log WHERE t < ?").run(now - KEEP);
    }
  } catch (err) { console.warn("[usage]", (err as Error).message); }
}
