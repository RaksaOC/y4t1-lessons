import { accountFor } from "@/server/auth/accounts";
import { STATE_COOKIE, appUrl, cookie, createSession, readCookie, redirectUri, safeNext, sessionCookies, upsertUser } from "@/server/auth/auth";
import { rateLimited } from "@/server/core/guard";

/* Back from Google: check the state, trade the code for an ID token (straight from Google over TLS), keep the
   account, start a session and go back to the page the sign-in started from. */
export const dynamic = "force-dynamic";

type IdToken = { iss?: string; aud?: string; exp?: number; sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };

function back(req: Request, path: string, cookies: string[]): Response {
  const h = new Headers({ location: `${appUrl(req)}${path}`, "cache-control": "no-store" });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const clear = cookie(req, STATE_COOKIE, "", 0, "/api/auth");
  const saved = readCookie(req, STATE_COOKIE) ?? "";
  const dot = saved.indexOf(".");
  const state = dot > 0 ? saved.slice(0, dot) : "", next = safeNext(dot > 0 ? decodeURIComponent(saved.slice(dot + 1)) : "/");
  const code = url.searchParams.get("code");
  const sep = next.includes("?") ? "&" : "?";
  if (url.searchParams.get("error") || !code || !state || url.searchParams.get("state") !== state || rateLimited(req, "login-back", 40, 60_000, { ip: true })) return back(req, `${next}${sep}signin=failed`, [clear]);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(req), grant_type: "authorization_code",
    }),
  }).catch(() => null);
  const tok = res?.ok ? ((await res.json()) as { id_token?: string }) : null;
  let id: IdToken = {};
  try { id = JSON.parse(Buffer.from((tok?.id_token ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as IdToken; } catch { /* checked below */ }
  const ok = id.sub && id.aud === process.env.GOOGLE_CLIENT_ID && (id.iss === "https://accounts.google.com" || id.iss === "accounts.google.com")
    && (id.exp ?? 0) * 1000 > Date.now() && id.email_verified !== false;
  if (!ok) return back(req, `${next}${sep}signin=failed`, [clear]);

  /* someone who already made an account here with this address and a password: the same account */
  const me = accountFor(id.sub!, id.email_verified === true ? id.email ?? "" : "");
  upsertUser({ id: me, email: id.email ?? "", name: id.name ?? id.email ?? "", picture: id.picture ?? "" });
  return back(req, next, [clear, ...sessionCookies(req, createSession(me))]);
}
