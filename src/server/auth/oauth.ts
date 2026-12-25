/* Letting an agent into one account, the standard way (OAuth 2.1 as the Model Context Protocol asks for it):
   the agent registers or names itself, the person signs in and says yes on /connect, and the agent trades a one-time code for its own
   keys. Keys are random and only their SHA-256 is stored. The access key lasts an hour; the refresh key changes each time it is used,
   and using an old one again ends the connection, since that means a copy got out. */
import { createHash, randomBytes } from "node:crypto";
import { appUrl, hereUrl, siteUrl } from "@/server/auth/auth";
import { getDb } from "@/server/core/db";
import { newId } from "@/server/notes/notes";
import { fetchJson } from "@/server/core/net";

export const SCOPES = ["read", "write"] as const;
const HOUR = 3600, CODE_MS = 5 * 60_000, IDLE_MS = 90 * 864e5, GRACE_MS = 60_000;
export type Client = { id: string; name: string; redirects: string[] };
export type Agent = { id: string; user_id: string; name: string; scope: string };
type Row = Agent & { client: string; access: string; access_exp: number; refresh: string; refresh_old: string | null; created: number; used: number };

const hash = (s: string): string => createHash("sha256").update(s).digest("hex");
const key = (): string => randomBytes(32).toString("base64url");
export const resource = (req: Request): string => `${hereUrl(req)}/api/mcp`;
/** Is this the door it asked for? Agents that connected before the app had its own address still name the old one. */
export const ours = (req: Request, res: string): boolean => [appUrl(req), siteUrl(req)].some((u) => { const r = res.replace(/\/$/, ""); return r === u || r === `${u}/api/mcp`; });
export const clientName = (s: unknown): string => String(s ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "An agent";

const LOOP = /^(localhost|127\.0\.0\.1|\[::1\])$/, NEVER = /^(javascript|data|vbscript|blob|file|about|filesystem|view-source|ws|wss|ftp|mailto|tel):$/i;
/** Where an answer may be sent: a website, a program on this computer, or an app with an address type of its own (cursor://…). */
export function redirectOk(s: unknown): s is string {
  if (typeof s !== "string" || s.length > 1000 || /[\s\\]/.test(s)) return false;
  let u: URL; try { u = new URL(s); } catch { return false; }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === "https:") return true;
  if (u.protocol === "http:") return LOOP.test(u.hostname);
  return !NEVER.test(u.protocol) && /^[a-z][a-z0-9+.-]{2,40}:\/\//i.test(s);
}
/** The same address as registered; a program on this computer may pick another port each time. */
function same(a: string, b: string): boolean {
  if (a === b) return true;
  try { const x = new URL(a), y = new URL(b); return x.protocol === "http:" && y.protocol === "http:" && LOOP.test(x.hostname) && x.hostname === y.hostname && x.pathname === y.pathname && x.search === y.search; } catch { return false; }
}

export function register(name: string, redirects: string[]): string {
  const db = getDb(), id = `sb_${randomBytes(16).toString("base64url")}`, now = Date.now();
  /* programs that registered and never finished connecting are forgotten after a day */
  db.prepare("DELETE FROM oauth_clients WHERE created < ? AND id NOT IN (SELECT client FROM agents)").run(now - 864e5);
  db.prepare("INSERT INTO oauth_clients (id, name, redirects, created) VALUES (?, ?, ?, ?)").run(id, name, JSON.stringify(redirects), now);
  return id;
}

const docs = new Map<string, { c: Client; until: number }>();
/** A program that registered here, or one whose name is the address of a document about itself. */
export async function client(id: string): Promise<Client | null> {
  if (id.startsWith("https://")) {
    const old = docs.get(id); if (old && old.until > Date.now()) return old.c;
    let u: URL; try { u = new URL(id); } catch { return null; }
    if (id.length > 500 || u.pathname === "/" || u.hash) return null;
    const d = (await fetchJson(u)) as { client_id?: unknown; client_name?: unknown; redirect_uris?: unknown } | null;
    if (!d || d.client_id !== id || !Array.isArray(d.redirect_uris)) return null;
    const c = { id, name: clientName(d.client_name ?? u.hostname), redirects: d.redirect_uris.filter(redirectOk).slice(0, 20) };
    if (docs.size > 200) docs.clear();
    docs.set(id, { c, until: Date.now() + 10 * 60_000 }); return c;
  }
  const r = getDb().prepare("SELECT id, name, redirects FROM oauth_clients WHERE id = ?").get(id) as { id: string; name: string; redirects: string } | undefined;
  return r ? { id: r.id, name: r.name, redirects: JSON.parse(r.redirects) as string[] } : null;
}

export type Ask = { client: Client; redirect: string; state: string; challenge: string; scope: string };
/** Reads what an agent asks for. fatal: nothing may be sent back to its address, the person is told instead. */
export async function readAsk(req: Request, q: URLSearchParams): Promise<Ask | { fatal: string } | { error: string; redirect: string; state: string }> {
  const c = await client(q.get("client_id") ?? ""), redirect = q.get("redirect_uri") ?? "", state = (q.get("state") ?? "").slice(0, 2000);
  if (!c) return { fatal: "This agent isn’t known here any more. Start again from the agent." };
  if (!redirectOk(redirect) || !c.redirects.some((r) => same(r, redirect))) return { fatal: "This agent gave an address it hasn’t registered, so nothing was connected." };
  const bad = (error: string) => ({ error, redirect, state });
  if (q.get("response_type") !== "code") return bad("unsupported_response_type");
  if (q.get("code_challenge_method") !== "S256" || !/^[\w-]{43}$/.test(q.get("code_challenge") ?? "")) return bad("invalid_request");
  const res = q.get("resource"); if (res && !ours(req, res)) return bad("invalid_target");
  const want = (q.get("scope") ?? "").split(/\s+/).filter((s) => (SCOPES as readonly string[]).includes(s));
  return { client: c, redirect, state, challenge: q.get("code_challenge")!, scope: !want.length || want.includes("write") ? "read write" : "read" };
}
export function answer(req: Request, redirect: string, p: Record<string, string>): string {
  const u = new URL(redirect); for (const [k, v] of Object.entries(p)) if (v) u.searchParams.set(k, v);
  u.searchParams.set("iss", appUrl(req)); return u.href;
}
export function newCode(user: string, a: Ask, scope: string): string {
  const db = getDb(), code = key(), now = Date.now();
  db.prepare("DELETE FROM oauth_codes WHERE expires < ?").run(now);
  db.prepare("INSERT INTO oauth_codes (hash, user_id, client, name, redirect, challenge, scope, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(hash(code), user, a.client.id, a.client.name, a.redirect, a.challenge, scope, now + CODE_MS);
  return code;
}

export type Tokens = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };
const tokens = (access: string, refresh: string, scope: string): Tokens => ({ access_token: access, token_type: "Bearer", expires_in: HOUR, refresh_token: refresh, scope });

export function useCode(code: string, clientId: string, redirect: string, verifier: string): Tokens | null {
  const db = getDb(), h = hash(code), now = Date.now();
  const c = db.prepare("SELECT * FROM oauth_codes WHERE hash = ?").get(h) as { user_id: string; client: string; name: string; redirect: string; challenge: string; scope: string; expires: number } | undefined;
  if (!c) return null;
  db.prepare("DELETE FROM oauth_codes WHERE hash = ?").run(h); // once, whether it works or not
  if (c.expires < now || c.client !== clientId || c.redirect !== redirect || !/^[\w.~-]{43,128}$/.test(verifier) || createHash("sha256").update(verifier).digest("base64url") !== c.challenge) return null;
  const access = key(), refresh = key();
  db.prepare("INSERT INTO agents (id, user_id, client, name, scope, access, access_exp, refresh, refresh_old, created, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)").run(newId(), c.user_id, c.client, c.name, c.scope, hash(access), now + HOUR * 1000, hash(refresh), now, now);
  return tokens(access, refresh, c.scope);
}
export function useRefresh(token: string, clientId: string): Tokens | null {
  const db = getDb(), h = hash(token), now = Date.now();
  const a = db.prepare("SELECT * FROM agents WHERE refresh = ? OR refresh_old = ?").get(h, h) as Row | undefined;
  if (!a || a.client !== clientId) return null;
  /* an old key again: right after the change it's two windows of one program; later it's someone else */
  if (a.refresh !== h && now - (a.access_exp - HOUR * 1000) > GRACE_MS) { db.prepare("DELETE FROM agents WHERE id = ?").run(a.id); return null; }
  if (now - a.used > IDLE_MS) { db.prepare("DELETE FROM agents WHERE id = ?").run(a.id); return null; }
  const access = key(), refresh = key();
  db.prepare("UPDATE agents SET access = ?, access_exp = ?, refresh = ?, refresh_old = ?, used = ? WHERE id = ?").run(hash(access), now + HOUR * 1000, hash(refresh), h, now, a.id);
  return tokens(access, refresh, a.scope);
}
/** Ends a connection from the agent's side. */
export function revoke(token: string): void { const h = hash(token); getDb().prepare("DELETE FROM agents WHERE access = ? OR refresh = ?").run(h, h); }

/** The agent behind a request, by its key. */
export function agentOf(req: Request): Agent | null {
  const m = /^Bearer ([\w-]{43})$/i.exec(req.headers.get("authorization") ?? ""); if (!m) return null;
  const db = getDb(), now = Date.now();
  const a = db.prepare("SELECT id, user_id, name, scope, used FROM agents WHERE access = ? AND access_exp > ?").get(hash(m[1]), now) as (Agent & { used: number }) | undefined;
  if (!a) return null;
  if (now - a.used > 60_000) db.prepare("UPDATE agents SET used = ? WHERE id = ?").run(now, a.id);
  return { id: a.id, user_id: a.user_id, name: a.name, scope: a.scope };
}

export const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "*", "access-control-expose-headers": "WWW-Authenticate", "access-control-max-age": "86400" };
export const open = (body: unknown, status = 200, extra: Record<string, string> = {}): Response => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors, ...extra } });
