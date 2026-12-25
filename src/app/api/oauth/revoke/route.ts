import { rateLimited } from "@/server/core/guard";
import { cors, open, revoke } from "@/server/auth/oauth";

/* An agent hands its keys back (RFC 7009). The answer is the same whether they were good or not. */
export const dynamic = "force-dynamic";
export async function POST(req: Request): Promise<Response> {
  if (rateLimited(req, "oauth-token", 120, 60_000, { ip: true })) return open({ error: "slow_down" }, 429);
  const t = await req.text(); if (t.length < 20_000) revoke(new URLSearchParams(t).get("token") ?? "");
  return open({});
}
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
