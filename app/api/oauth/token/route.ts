import { rateLimited } from "@/lib/guard";
import { cors, open, resource, useCode, useRefresh } from "@/lib/oauth";
import { appUrl } from "@/lib/auth";

/* A one-time code, or a refresh key, for new keys. */
export const dynamic = "force-dynamic";
export async function POST(req: Request): Promise<Response> {
  if (rateLimited(req, "oauth-token", 120, 60_000, { ip: true })) return open({ error: "slow_down" }, 429);
  const t = await req.text(); if (t.length > 20_000) return open({ error: "invalid_request" }, 400);
  const q = new URLSearchParams(t), g = (k: string) => q.get(k) ?? "", res = g("resource").replace(/\/$/, "");
  if (res && res !== resource(req) && res !== appUrl(req)) return open({ error: "invalid_target" }, 400);
  const kind = g("grant_type"); if (kind !== "authorization_code" && kind !== "refresh_token") return open({ error: "unsupported_grant_type" }, 400);
  const out = kind === "refresh_token" ? useRefresh(g("refresh_token"), g("client_id")) : useCode(g("code"), g("client_id"), g("redirect_uri"), g("code_verifier"));
  return out ? open(out) : open({ error: "invalid_grant", error_description: "This code or key is not valid any more. Connect again." }, 400);
}
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
