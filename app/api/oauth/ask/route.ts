import { currentUser } from "@/lib/auth";
import { json, originAllowed, rateLimited } from "@/lib/guard";
import { answer, newCode, readAsk } from "@/lib/oauth";

/* Behind the page /connect, where a person decides.
   GET  ?<what the agent asked for>            who is asking, where the answer goes, and who is signed in
   POST ?<the same>  { yes, scope, user }      the decision -> { to } where to go next. user: whose name was on the page, in case
                                               another account signed in meanwhile */
export const dynamic = "force-dynamic";
const place = (r: string): { kind: "web" | "local" | "app"; name: string } => { const u = new URL(r); return u.protocol === "https:" ? { kind: "web", name: u.host } : u.protocol === "http:" ? { kind: "local", name: u.host } : { kind: "app", name: u.protocol.slice(0, -1) }; };

export async function GET(req: Request): Promise<Response> {
  if (rateLimited(req, "oauth-ask", 60, 60_000)) return json({ error: "Too many tries. Wait a minute." }, 429);
  const a = await readAsk(req, new URL(req.url).searchParams);
  if ("fatal" in a) return json({ error: a.fatal }, 400);
  if ("error" in a) return json({ error: "The agent asked in a way that isn’t supported. Update it and try again." }, 400);
  const u = currentUser(req);
  return json({ name: a.client.name, site: a.client.id.startsWith("https://") ? new URL(a.client.id).host : "", place: place(a.redirect), scope: a.scope, user: u && { id: u.id, name: u.name, email: u.email, picture: u.picture } });
}
export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  if (rateLimited(req, "oauth-ask", 60, 60_000)) return json({ error: "Too many tries. Wait a minute." }, 429);
  const u = currentUser(req); if (!u) return json({ error: "signed out" }, 401);
  let b: { yes?: boolean; scope?: string; user?: string }; try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (b.user !== u.id) return json({ error: "Another account is signed in now. Refresh the page." }, 409);
  const a = await readAsk(req, new URL(req.url).searchParams);
  if ("fatal" in a || "error" in a) return json({ error: "Start again from the agent." }, 400);
  if (b.yes !== true) return json({ to: answer(req, a.redirect, { error: "access_denied", state: a.state }) });
  /* the person can give less than was asked for, never more */
  return json({ to: answer(req, a.redirect, { code: newCode(u.id, a, b.scope === "read" ? "read" : a.scope), state: a.state }) });
}
