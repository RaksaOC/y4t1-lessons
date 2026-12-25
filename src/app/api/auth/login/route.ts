import { randomBytes } from "node:crypto";
import { STATE_COOKIE, cookie, googleConfigured, redirectUri, safeNext } from "@/server/auth/auth";
import { tooSoon } from "@/server/core/guard";

/* Sign in with Google: off to Google's account chooser, with a one-time state (kept in a short cookie) to check on the way back. */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  if (!googleConfigured()) return new Response("Sign-in isn't set up on this server.", { status: 503 });
  const wait = tooSoon(req, "login", 40, 60_000, { ip: true }); if (wait) return new Response("Too many tries. Wait a minute.", { status: 429, headers: { "retry-after": String(wait) } });
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  const state = randomBytes(18).toString("base64url");
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(req), response_type: "code",
    scope: "openid email profile", state, prompt: "select_account",
  });
  return new Response(null, {
    status: 302,
    headers: {
      location: `https://accounts.google.com/o/oauth2/v2/auth?${q}`,
      "set-cookie": cookie(req, STATE_COOKIE, `${state}.${encodeURIComponent(next)}`, 600, "/api/auth"),
      "cache-control": "no-store",
    },
  });
}
