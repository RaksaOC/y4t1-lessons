import { createHash, randomBytes } from "node:crypto";
import { createSession, currentUser, sessionCookies } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";

/* Signing in to the desktop app (desktop/main.js). It opens /login?desktop=<challenge> in the person's own browser; once they're signed in
   there and press the button, that page gets a code and hands it to the app through a spacebar:// link. POST { do, … }:
   ticket  { challenge }        signed in in the browser -> { code }, good once and for two minutes
   take    { code, verifier }   the app: signed in there. The challenge is the SHA-256 of the verifier, which never leaves the app, so
                                the code alone is worth nothing to anyone else who gets to see the link.
   In memory only: after a restart the person presses the button again. */
export const dynamic = "force-dynamic";
type Ticket = { user: string; challenge: string; until: number };
const tickets = ((globalThis as unknown as { hubTickets?: Map<string, Ticket> }).hubTickets ??= new Map<string, Ticket>());
const sha = (s: string): string => createHash("sha256").update(s).digest("base64url"), KEY = /^[\w-]{43}$/;

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-desktop", 20, 60_000, { ip: true }); if (slow) return slow;
  const t = await req.text().catch(() => ""); let b: Record<string, unknown> = {};
  try { if (t.length < 1000) b = (JSON.parse(t) as Record<string, unknown> | null) ?? {}; } catch { /* an empty request: refused below */ }
  const str = (k: string): string => (typeof b[k] === "string" && KEY.test(b[k] as string) ? (b[k] as string) : ""), now = Date.now();
  for (const [k, x] of tickets) if (x.until < now) tickets.delete(k);

  if (b.do === "ticket") {
    const user = currentUser(req), challenge = str("challenge");
    if (!user) return json({ error: "signed out" }, 401);
    if (!challenge) return json({ error: "bad request" }, 400);
    const code = randomBytes(32).toString("base64url");
    tickets.set(sha(code), { user: user.id, challenge, until: now + 120_000 });
    return json({ code });
  }
  if (b.do === "take") {
    const id = sha(str("code")), x = tickets.get(id); tickets.delete(id);
    if (!x || !str("verifier") || sha(str("verifier")) !== x.challenge) return json({ error: "gone" }, 410);
    const res = json({ ok: true });
    for (const c of sessionCookies(req, createSession(x.user))) res.headers.append("set-cookie", c);
    return res;
  }
  return json({ error: "bad request" }, 400);
}
