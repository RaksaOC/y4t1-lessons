import { appUrl } from "@/server/auth/auth";
import { cors, open, SCOPES } from "@/server/auth/oauth";

/* Where an agent registers, sends the person to say yes, and gets its keys (RFC 8414). */
export const dynamic = "force-dynamic";
export function GET(req: Request): Response {
  const u = appUrl(req);
  return open({
    issuer: u, authorization_endpoint: `${u}/connect`, token_endpoint: `${u}/api/oauth/token`, registration_endpoint: `${u}/api/oauth/register`, revocation_endpoint: `${u}/api/oauth/revoke`,
    scopes_supported: SCOPES, response_types_supported: ["code"], response_modes_supported: ["query"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"], revocation_endpoint_auth_methods_supported: ["none"], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
  });
}
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
