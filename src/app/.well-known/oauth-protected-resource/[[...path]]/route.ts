import { appUrl } from "@/server/auth/auth";
import { cors, open, resource, SCOPES } from "@/server/auth/oauth";

/* Tells an agent which door leads to /api/mcp (RFC 9728). */
export const dynamic = "force-dynamic";
export const GET = (req: Request): Response => open({ resource: resource(req), authorization_servers: [appUrl(req)], scopes_supported: SCOPES, bearer_methods_supported: ["header"], resource_name: "Spacebar" });
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
