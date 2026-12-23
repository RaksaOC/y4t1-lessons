/* Google sign-in and the session cookie.
   The cookie holds a random token; the database keeps only its SHA-256, so a copy of the database can't sign anyone in. */
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";

export const SESSION_COOKIE = "hub_session";
export const STATE_COOKIE = "hub_oauth";
const SESSION_DAYS = 180;

export type User = { id: string; email: string; name: string; picture: string };

/** The site's own address: APP_URL on the server (https://spacebar.chanraksa.com), else the request's. */
export function appUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  return `${proto}://${host}`;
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
  const now = Date.now();
  getDb().prepare(`INSERT INTO users (id, email, name, picture, created, seen) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, seen = excluded.seen`)
    .run(u.id, u.email, u.name, u.picture, now, now);
}

/** A new session for the user: returns the token for the cookie. */
export function createSession(userId: string): string {
  const token = randomBytes(32).toString("base64url"), now = Date.now();
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE expires < ?").run(now);
  db.prepare("INSERT INTO sessions (hash, user_id, created, expires) VALUES (?, ?, ?, ?)").run(hash(token), userId, now, now + SESSION_DAYS * 864e5);
  return token;
}
export const sessionMaxAge = SESSION_DAYS * 86400;

/** The signed-in user, from the session cookie. */
export function currentUser(req: Request): User | null {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const row = getDb().prepare(`SELECT u.id, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.hash = ? AND s.expires > ?`).get(hash(token), Date.now()) as User | undefined;
  return row ?? null;
}

export function endSession(req: Request): void {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) getDb().prepare("DELETE FROM sessions WHERE hash = ?").run(hash(token));
}

/** Where to go back to after signing in: a path on this site only. */
export function safeNext(next: string | null): string {
  return next && /^\/(?!\/)[^\s\\]*$/.test(next) ? next : "/";
}
