/* Shared checks for the API routes: who may call them, how often, and with what.
   How often is counted in two places. Every route has its own limit here, by account for people who are signed in (a whole class can
   sit behind one address) and by address for everyone else. On top of that, usage.ts holds each address to a ceiling for everything
   together, before a request reaches Next. In memory only: right for one server, and nothing about a visitor is written down. */
import { isIP, BlockList } from "node:net";
import { currentUser } from "@/server/auth/auth";
import { costOf, left, resets } from "@/server/ai/credits";
import { setting } from "@/server/core/settings";

/* Cloudflare's own addresses (cloudflare.com/ips): only what comes from there may say, in cf-connecting-ip, who the visitor is. */
const CF = new BlockList();
for (const n of "173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32".split(" ")) {
  const [a, bits] = n.split("/"); CF.addSubnet(a, +bits, a.includes(":") ? "ipv6" : "ipv4");
}
/** The visitor's address, or "" when nothing in front of this server says (this computer, a health check). */
export function visitor(head: (name: string) => string | null | undefined): string {
  /* the last one is what our own proxy saw; anything before it was sent along by the visitor and may be made up */
  let ip = (head("x-forwarded-for") ?? "").split(",").pop()!.trim() || (head("x-real-ip") ?? "").trim();
  const cf = (head("cf-connecting-ip") ?? "").trim(), v = isIP(ip);
  if (v && isIP(cf) && CF.check(ip, v === 6 ? "ipv6" : "ipv4")) ip = cf;
  if (isIP(ip) !== 6) return ip.slice(0, 60);
  if (/^::ffff:\d+\./i.test(ip)) return ip.slice(7);
  /* one connection gets a whole /64 of IPv6 addresses: count it as one visitor */
  const [l, r] = ip.toLowerCase().split("::"), L = l ? l.split(":") : [], R = r ? r.split(":") : [];
  return [...L, ...(r === undefined ? [] : Array<string>(Math.max(0, 8 - L.length - R.length)).fill("0")), ...R].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::";
}
export const visitorOf = (req: Request): string => visitor((n) => req.headers.get(n));

/* A sliding window made of two counters, this window and the one before it: a few bytes for each visitor, however many requests. */
type Count = { t: number; w: number; now: number; was: number };
const counts = ((globalThis as unknown as { hubCounts?: Map<string, Count> }).hubCounts ??= new Map<string, Count>());
let swept = 0;
/** Counts one request. 0 when it may go on, else how many seconds to wait. Refused requests aren't counted, so waiting always helps. */
export function take(key: string, max: number, windowMs: number, now = Date.now()): number {
  if (now - swept > 60_000 || counts.size > 40_000) {
    swept = now;
    for (const [k, c] of counts) if (now - c.t > c.w * 2) counts.delete(k);
    if (counts.size > 40_000) { let n = counts.size - 30_000; for (const k of counts.keys()) { if (n-- <= 0) break; counts.delete(k); } } // the oldest go first
  }
  let c = counts.get(key);
  if (!c) counts.set(key, (c = { t: now, w: windowMs, now: 0, was: 0 }));
  const gone = Math.floor((now - c.t) / c.w);
  if (gone > 0) { c.was = gone === 1 ? c.now : 0; c.now = 0; c.t += gone * c.w; }
  const left = 1 - (now - c.t) / c.w;
  if (c.now + c.was * left + 1 > max) {
    const wait = c.now + 1 > max ? (left + (1 - (max - 1) / c.now)) * c.w : (left - (max - 1 - c.now) / c.was) * c.w;
    return Math.max(1, Math.ceil(wait / 1000));
  }
  c.now++;
  return 0;
}
type By = { ip?: boolean; room?: number };
/** Seconds to wait, or 0. By account when signed in, else by address; { ip: true } is by address whoever it is (signing in), { room: 3 } lets an address have three times as much as an account. */
export function tooSoon(req: Request, bucket: string, max: number, windowMs = 60_000, o: By = {}): number {
  let who = "";
  if (!o.ip) try { const u = currentUser(req); if (u) who = `u:${u.id}`; } catch { /* the database is busy: by address then */ }
  return take(`${bucket}:${who || visitorOf(req) || "local"}`, who ? max : max * (o.room ?? 1), windowMs);
}
export const rateLimited = (req: Request, bucket: string, max: number, windowMs = 60_000, o: By = {}): boolean => tooSoon(req, bucket, max, windowMs, o) > 0;

const waitText = (s: number): string => (s <= 90 ? "Too many requests. Wait a minute." : `Too many requests. Try again in ${Math.ceil(s / 60)} minutes.`);
/** The answer when it's too often, or null: `const slow = limit(req, "sync-get", 240); if (slow) return slow;` */
export function limit(req: Request, bucket: string, max: number, windowMs = 60_000, o: By = {}): Response | null {
  const s = tooSoon(req, bucket, max, windowMs, o);
  return s ? json({ error: waitText(s) }, 429, { "retry-after": String(s) }) : null;
}

/** Only pages from these sites may use the keys. Browsers always send Origin on POST. */
export function originAllowed(req: Request): boolean {
  const origin = req.headers.get("origin");
  const allowed = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin) return false;
  if (allowed.includes(origin)) return true;
  // same host as the request (works behind a proxy that keeps the Host header)
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return !!host && new URL(origin).host === host; } catch { return false; }
}

export function json(body: unknown, status = 200, more: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...more } });
}

/** The AI in notes for someone without an account: a taste each day, then a sign-in. Counted by address. */
export function guestLimit(req: Request): Response | null {
  try { if (currentUser(req)) return null; } catch { return null; }
  return take(`guest-ai:${visitorOf(req) || "local"}`, setting("guestAi"), 864e5) ? json({ error: { message: "Sign in to keep using AI. It’s free." } }, 401) : null;
}

/** For the AI routes: the right site, not too often in a minute, and not too much in an hour over all the AI tools together
   (a recorded lecture sends a piece every minute, so voice has its own hour; a room of people who aren't signed in shares one address, so that gets more). */
export function refuse(req: Request, bucket: string, max: number): Response | null {
  if (!originAllowed(req)) return json({ error: { message: "This site is not allowed to use this service." } }, 403);
  const s = tooSoon(req, bucket, max) || tooSoon(req, bucket === "voice" ? "voice-hour" : "ai-hour", 300, 36e5, { room: 3 });
  if (s) return json({ error: { message: waitText(s) } }, 429, { "retry-after": String(s) });
  try {
    const u = currentUser(req); if (!u) return null;
    if (left(u.id) < costOf(bucket)) return json({ error: { message: `You've used this month's AI credits. They start again on ${new Date(resets()).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.` } }, 402);
  } catch { /* the database is busy: let it through */ }
  return null;
}
