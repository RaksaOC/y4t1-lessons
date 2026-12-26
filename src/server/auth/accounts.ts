/* Signing in with an email address and a password.
   - Signing up: a 6-digit code goes to the address and has to be typed on the page that asked for it. A link would let someone sign
     up with another person's address and wait for them to click. Nothing is made until the code is right.
   - Forgot password: a link, good for 30 minutes and once. It signs every other device out.
   - The same address is always the same account, whether it came from Google or from here, since both prove whose it is.
   - What the page says never tells whether an address has an account; only the email does.
   Codes and links are kept as SHA-256, passwords as scrypt (password.mjs). */
import { createHash, randomBytes, randomInt } from "node:crypto";
import { getDb } from "@/server/core/db";
import { checkPassword, hashPassword } from "@/server/auth/password.mjs";
import { firstProject } from "@/server/notes/first-project";

const CODE_MS = 15 * 60_000, LINK_MS = 30 * 60_000, TRIES = 5;
const sha = (s: string): string => createHash("sha256").update(s).digest("hex");
const token = (): string => randomBytes(32).toString("base64url");
type Code = { id: string; kind: string; email: string; name: string; pass: string; code: string; tries: number; expires: number };

export function cleanEmail(s: unknown): string | null {
  const e = typeof s === "string" ? s.trim().toLowerCase() : "";
  return e.length <= 200 && /^[^\s@<>"',;:\\()[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) ? e : null;
}
export const cleanName = (s: unknown): string => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
/** What's wrong with a new password, or null. */
export function weak(p: unknown, email = ""): string | null {
  if (typeof p !== "string" || p.length < 8) return "Use at least 8 characters.";
  if (p.length > 200) return "That password is too long.";
  const l = p.toLowerCase();
  if (/^(.)\1+$/.test(p) || /^(0?123456789?0?|password\d*|qwerty\w*|spacebar\d*|iloveyou\d*|1q2w3e4r\w*)$/.test(l) || (email && (l === email || l === email.split("@")[0]))) return "That one is too easy to guess.";
  return null;
}

type Row = { id: string; hash: string | null };
/* the oldest first, so the answer never changes from one day to the next */
const byEmail = (email: string): Row | undefined => getDb().prepare("SELECT u.id, p.hash FROM users u LEFT JOIN passwords p ON p.user_id = u.id WHERE lower(u.email) = ? ORDER BY u.created LIMIT 1").get(email) as Row | undefined;
export const hasPassword = (email: string): boolean => !!byEmail(email)?.hash;
export const hasAccount = (email: string): boolean => !!byEmail(email);

/** Which account someone from Google gets: their own, or the one they made here with the same address (only when Google says it's theirs). */
export function accountFor(sub: string, email: string): string {
  if (getDb().prepare("SELECT 1 FROM users WHERE id = ?").get(sub)) return sub;
  return (email && byEmail(email.toLowerCase())?.id) || sub;
}

function keep(kind: "up" | "forgot", email: string, name: string, pass: string, code: string, id: string, ms: number): void {
  const db = getDb(), now = Date.now();
  db.prepare("DELETE FROM email_codes WHERE expires < ? OR (kind = ? AND email = ?)").run(now, kind, email); // one at a time: a new one ends the last
  db.prepare("INSERT INTO email_codes (id, kind, email, name, pass, code, expires) VALUES (?, ?, ?, ?, ?, ?, ?)").run(sha(id), kind, email, name, pass, code, now + ms);
}
const find = (kind: string, id: string): Code | undefined => getDb().prepare("SELECT * FROM email_codes WHERE id = ? AND kind = ? AND expires > ?").get(sha(id), kind, Date.now()) as Code | undefined;
const drop = (id: string): void => void getDb().prepare("DELETE FROM email_codes WHERE id = ?").run(id);
function setPassword(userId: string, hash: string): void {
  getDb().prepare("INSERT INTO passwords (user_id, hash, changed) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET hash = excluded.hash, changed = excluded.changed").run(userId, hash, Date.now());
}

export function startSignUp(email: string, name: string, password: string): { id: string; code: string } {
  const id = token(), code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  keep("up", email, name, hashPassword(password), sha(`${id}.${code}`), id, CODE_MS);
  return { id, code };
}
/** The code from the email: the account's id, "wrong", or "gone" (too old, or tried too often). */
export function finishSignUp(id: string, code: string): { user: string } | "wrong" | "gone" {
  const c = find("up", id); if (!c || c.tries >= TRIES) return "gone";
  if (sha(`${id}.${code}`) !== c.code) { getDb().prepare("UPDATE email_codes SET tries = tries + 1 WHERE id = ?").run(c.id); return c.tries + 1 >= TRIES ? "gone" : "wrong"; }
  drop(c.id);
  let user = byEmail(c.email)?.id; const now = Date.now();
  if (!user) { user = `e_${randomBytes(12).toString("base64url")}`; getDb().prepare("INSERT INTO users (id, email, name, picture, created, seen) VALUES (?, ?, ?, '', ?, ?)").run(user, c.email, c.name || c.email.split("@")[0], now, now); firstProject(user, c.name || c.email.split("@")[0]); }
  setPassword(user, c.pass);
  return { user };
}
export function signIn(email: string, password: string): string | null {
  const u = byEmail(email);
  if (!checkPassword(password, u?.hash) || !u) return null;
  getDb().prepare("UPDATE users SET seen = ? WHERE id = ?").run(Date.now(), u.id);
  return u.id;
}
/** A link for someone who forgot. null when there's no such account (the page says the same either way). */
export function startReset(email: string): string | null {
  if (!byEmail(email)) return null;
  const id = token(); keep("forgot", email, "", "", "", id, LINK_MS); return id;
}
export const resetFor = (id: string): string | null => find("forgot", id)?.email ?? null;
export function finishReset(id: string, password: string): string | null {
  const c = find("forgot", id), u = c && byEmail(c.email); if (!c || !u) return null;
  drop(c.id); setPassword(u.id, hashPassword(password));
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(u.id);
  return u.id;
}
