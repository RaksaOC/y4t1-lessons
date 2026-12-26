/* Signing in: the session cookie, and what Google needs. (Email and password: src/server/auth/accounts.ts.)
   The cookie holds a random token; the database keeps only its SHA-256, so a copy of the database can't sign anyone in. */
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/server/core/db";
import { firstProject } from "@/server/notes/first-project";

const OLD_COOKIE = "hub_session", SHARED_COOKIE = "hub_sid";
export const STATE_COOKIE = "hub_oauth";
const SESSION_DAYS = 180;

export type User = { id: string; email: string; name: string; picture: string };

/** The app's own address: APP_URL on the server (https://app.spacebar.chanraksa.com), else the request's. */
export function appUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  return `${proto}://${host}`;
}
/** The landing page's address: SITE_URL (https://spacebar.chanraksa.com), else the same as the app's. */
export const siteUrl = (req: Request): string => (process.env.SITE_URL || appUrl(req)).replace(/\/$/, "");
/** The one of the two this request came to. */
export const hereUrl = (req: Request): string => { const s = siteUrl(req); try { return (req.headers.get("x-forwarded-host") ?? req.headers.get("host")) === new URL(s).host ? s : appUrl(req); } catch { return appUrl(req); } };
/** Both addresses share one sign-in: when the app lives under the site's name, the cookie is for that name and everything under it. */
function shared(): string {
  try { const s = new URL(process.env.SITE_URL ?? "").hostname, a = new URL(process.env.APP_URL ?? "").hostname; return a.endsWith(`.${s}`) ? s : ""; } catch { return ""; }
}
export const redirectUri = (req: Request): string => `${appUrl(req)}/api/auth/callback`;
export const googleConfigured = (): boolean => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

const hash = (token: string): string => createHash("sha256").update(token).digest("hex");

export function cookie(req: Request, name: string, value: string, maxAge: number, path = "/"): string {
  const secure = appUrl(req).startsWith("https:") ? "; Secure" : "";
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

export function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function upsertUser(u: User): void {
  const now = Date.now(), fresh = !getDb().prepare("SELECT 1 FROM users WHERE id = ?").get(u.id);
  getDb().prepare(`INSERT INTO users (id, email, name, picture, created, seen) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = CASE WHEN users.named THEN users.name ELSE excluded.name END, picture = excluded.picture, seen = excluded.seen`)
    .run(u.id, u.email, u.name, u.picture, now, now);
  if (fresh) firstProject(u.id, u.name.split("@")[0]);
}

/** A name someone chose themselves: signing in with Google doesn't change it back. */
export function renameUser(id: string, name: string): void {
  getDb().prepare("UPDATE users SET name = ?, named = 1 WHERE id = ?").run(name, id);
}

/** A new session for the user: returns the token for the cookie. */
export function createSession(userId: string): string {
  const token = randomBytes(32).toString("base64url"), now = Date.now();
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE expires < ?").run(now);
  db.prepare("INSERT INTO sessions (hash, user_id, created, expires) VALUES (?, ?, ?, ?)").run(hash(token), userId, now, now + SESSION_DAYS * 864e5);
  return token;
}
const sessionMaxAge = SESSION_DAYS * 86400;
/** The set-cookie headers that sign someone in (a token) or out (""). The name from before the app had its own address is cleared along the way. */
export function sessionCookies(req: Request, token: string): string[] {
  const d = shared(), age = token ? sessionMaxAge : 0;
  return d ? [`${cookie(req, SHARED_COOKIE, token, age)}; Domain=${d}`, cookie(req, OLD_COOKIE, "", 0)] : [cookie(req, OLD_COOKIE, token, age)];
}
const sessionToken = (req: Request): string | null => (shared() ? readCookie(req, SHARED_COOKIE) || readCookie(req, OLD_COOKIE) : readCookie(req, OLD_COOKIE));
/** Someone who signed in at the old address: the same session, in the cookie both addresses can read. */
export const carriedCookies = (req: Request): string[] => { const old = readCookie(req, OLD_COOKIE); return shared() && old && !readCookie(req, SHARED_COOKIE) ? sessionCookies(req, old) : []; };

/** The signed-in user, from the session cookie. */
export function currentUser(req: Request): User | null {
  const token = sessionToken(req);
  if (!token) return null;
  const row = getDb().prepare(`SELECT u.id, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.hash = ? AND s.expires > ?`).get(hash(token), Date.now()) as User | undefined;
  return row ?? null;
}

export function endSession(req: Request): void {
  const token = sessionToken(req);
  if (token) getDb().prepare("DELETE FROM sessions WHERE hash = ?").run(hash(token));
}

/** Where to go back to after signing in: a path on this site only. */
export function safeNext(next: string | null): string {
  return next && /^\/(?!\/)[^\s\\]*$/.test(next) ? next : "/";
}
