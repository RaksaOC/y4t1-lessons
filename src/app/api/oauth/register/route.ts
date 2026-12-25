import { rateLimited } from "@/server/core/guard";
import { clientName, cors, open, redirectOk, register } from "@/server/auth/oauth";

/* An agent says who it is and where to send answers (RFC 7591). It can do nothing with this until a person says yes. */
export const dynamic = "force-dynamic";
export async function POST(req: Request): Promise<Response> {
  if (rateLimited(req, "oauth-reg", 20, 600_000, { ip: true })) return open({ error: "slow_down" }, 429);
  const bad = (error: string, d: string) => open({ error, error_description: d }, 400);
  let b: { client_name?: unknown; redirect_uris?: unknown };
  try { const t = await req.text(); if (t.length > 20_000) throw 0; b = JSON.parse(t); if (!b || typeof b !== "object") throw 0; } catch { return bad("invalid_client_metadata", "Send a small JSON object."); }
  const r = b.redirect_uris; if (!Array.isArray(r) || !r.length || r.length > 20 || !r.every(redirectOk)) return bad("invalid_redirect_uri", "redirect_uris: https addresses, http on localhost, or an app's own address type.");
  const name = clientName(b.client_name), id = register(name, r);
  return open({ client_id: id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: r, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }, 201);
}
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
