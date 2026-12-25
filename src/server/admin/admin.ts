/* Who may see the admin panel. Admins are their own accounts (email and password, added with scripts/admin-add.mjs), apart from the
   users' Google accounts. The cookie holds a random token and the database only its SHA-256; a sign-in lasts 12 hours. */
import { createHash, randomBytes } from "node:crypto";
import { cookie, readCookie } from "@/server/auth/auth";
import { getDb } from "@/server/core/db";
import { checkPassword } from "@/server/auth/password.mjs";

const COOKIE = "hub_admin", LIFE = 12 * 36e5, TRIES = 8, PAUSE = 15 * 60_000;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const strict = (c: string) => c.replace("SameSite=Lax", "SameSite=Strict");
const wrong = new Map<string, { n: number; t: number }>(); // email -> wrong passwords lately, whatever address they came from

export function adminLogin(req: Request, emailIn: string, password: string): { cookie: string; email: string } | "wrong" | "wait" {
  const email = emailIn.trim().toLowerCase().slice(0, 200), now = Date.now();
  if (wrong.size > 2000) wrong.clear();
  const w = wrong.get(email);
  if (w && w.n >= TRIES && now - w.t < PAUSE) return "wait";
  const db = getDb(), row = db.prepare("SELECT email, hash FROM admins WHERE email = ?").get(email) as { email: string; hash: string } | undefined;
  if (!checkPassword(password.slice(0, 500), row?.hash)) {
    wrong.set(email, { n: w && now - w.t < PAUSE ? w.n + 1 : 1, t: now });
    if (row) adminNote(email, "wrong password");
    return "wrong";
  }
  wrong.delete(email);
  const token = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM admin_sessions WHERE expires < ?").run(now);
  db.prepare("INSERT INTO admin_sessions (hash, email, created, expires) VALUES (?, ?, ?, ?)").run(sha(token), email, now, now + LIFE);
  adminNote(email, "signed in");
  return { email, cookie: strict(cookie(req, COOKIE, token, LIFE / 1000)) };
}
export function currentAdmin(req: Request): string | null {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  return (getDb().prepare("SELECT email FROM admin_sessions WHERE hash = ? AND expires > ?").get(sha(token), Date.now()) as { email: string } | undefined)?.email ?? null;
}
/** Their name and picture, when they also use Spacebar with the same address. */
export function adminFace(email: string): { admin: string; name: string; picture: string } {
  const u = getDb().prepare("SELECT name, picture FROM users WHERE LOWER(email) = ?").get(email) as { name: string; picture: string } | undefined;
  return { admin: email, name: u?.name ?? "", picture: u?.picture ?? "" };
}
export function adminLogout(req: Request): string {
  const token = readCookie(req, COOKIE);
  if (token) getDb().prepare("DELETE FROM admin_sessions WHERE hash = ?").run(sha(token));
  return strict(cookie(req, COOKIE, "", 0));
}
/** What an admin did, kept for good: signing in, and every note they opened. */
export function adminNote(email: string, what: string, about = ""): void {
  getDb().prepare("INSERT INTO admin_log (t, email, what, about) VALUES (?, ?, ?, ?)").run(Date.now(), email, what, about.slice(0, 300));
}
