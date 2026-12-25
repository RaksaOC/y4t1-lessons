import { appUrl, hereUrl } from "@/server/auth/auth";
import { rateLimited, take } from "@/server/core/guard";
import { INSTRUCTIONS, Oops, toolsFor } from "@/server/agents/mcp";
import { agentOf, cors, open } from "@/server/auth/oauth";

/* The door for agents: Model Context Protocol over plain HTTP. One JSON-RPC message per POST, one JSON answer; nothing is remembered
   between messages. Speaks the 2026-07-28 version (each message carries its own version) and the older ones that start with
   "initialize". What the tools do is in src/server/agents/mcp.ts, who may use them in src/server/auth/oauth.ts. */
export const dynamic = "force-dynamic";

const NEW = "2026-07-28", OLD = ["2025-11-25", "2025-06-18", "2025-03-26"], ALL = [NEW, ...OLD], V = "io.modelcontextprotocol/";
const SERVER = { name: "spacebar", title: "Spacebar", version: "1.0.0" }, MAX = 6_000_000;
type Msg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> & { _meta?: Record<string, unknown> } };

const fail = (id: Msg["id"], code: number, message: string, status = 200, data?: unknown): Response => open({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);
/* a web page may only call from this site, an agent's own site, or a tool on the person's computer; programs send no Origin */
function originOk(req: Request): boolean {
  const o = req.headers.get("origin"); if (!o) return true;
  if (o === appUrl(req) || o === hereUrl(req)) return true;
  try { const u = new URL(o); return u.protocol === "https:" ? /(^|\.)(claude\.ai|claude\.com)$/.test(u.hostname) : /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname); } catch { return false; }
}
async function text(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > MAX) return null;
  const t = await req.text(); return t.length > MAX ? null : t;
}

export async function POST(req: Request): Promise<Response> {
  if (!originOk(req)) return open({ error: "forbidden" }, 403);
  const me = agentOf(req);
  if (!me) {
    if (rateLimited(req, "mcp-anon", 120, 60_000)) return open({ error: "slow down" }, 429, { "retry-after": "60" });
    const has = !!req.headers.get("authorization");
    return open({ error: has ? "invalid_token" : "unauthorized" }, 401, { "www-authenticate": `Bearer ${has ? 'error="invalid_token", ' : ""}resource_metadata="${hereUrl(req)}/.well-known/oauth-protected-resource/api/mcp", scope="read write"` });
  }
  const wait = take(`mcp:${me.id}`, 240, 60_000); if (wait) return open({ error: "slow down" }, 429, { "retry-after": String(wait) });
  const raw = await text(req); if (raw === null) return fail(null, -32600, "Too big. Send files with the curl command from upload_file.", 413);
  let m: Msg; try { m = JSON.parse(raw) as Msg; } catch { return fail(null, -32700, "Not JSON", 400); }
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0" || typeof m.method !== "string") return fail(null, -32600, "Send one JSON-RPC 2.0 message", 400);
  if (m.id === undefined || m.id === null) return new Response(null, { status: 202, headers: cors }); // only telling us something

  const p = m.params ?? {}, meta = p._meta, head = req.headers.get("mcp-protocol-version"), said = meta?.[`${V}protocolVersion`], modern = said !== undefined || head === NEW;
  if (modern) {
    if (typeof said !== "string" || typeof meta?.[`${V}clientCapabilities`] !== "object") return fail(m.id, -32602, "params._meta needs the protocol version and client capabilities", 400);
    if (head !== said || req.headers.get("mcp-method") !== m.method || (m.method === "tools/call" && req.headers.get("mcp-name") !== p.name)) return fail(m.id, -32020, "The headers don't match the message", 400);
    if (said !== NEW) return fail(m.id, -32022, "Unsupported protocol version", 400, { supported: ALL, requested: said });
  } else if (head && !OLD.includes(head) && m.method !== "initialize") return fail(m.id, -32000, `Unsupported protocol version. Supported: ${ALL.join(", ")}`, 400);
  const ok = (result: object, cache = false): Response => open({ jsonrpc: "2.0", id: m.id, result: modern ? { resultType: "complete", ...result, ...(cache ? { ttlMs: 300_000, cacheScope: "private" } : {}) } : result });

  switch (m.method) {
    case "initialize": { const v = String(p.protocolVersion ?? ""); return ok({ protocolVersion: OLD.includes(v) ? v : OLD[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: INSTRUCTIONS }); }
    case "server/discover": return ok({ supportedVersions: ALL, capabilities: { tools: {} }, instructions: INSTRUCTIONS, _meta: { [`${V}serverInfo`]: SERVER } }, true);
    case "ping": return ok({});
    case "tools/list": return ok({ tools: toolsFor(me.scope).map(({ run: _run, ...t }) => t) }, true);
    case "tools/call": {
      const say = (t: string, isError = false) => ok({ content: [{ type: "text", text: t }], isError });
      const tool = toolsFor(me.scope).find((t) => t.name === p.name), a = p.arguments ?? {};
      if (!tool) return toolsFor("write").some((t) => t.name === p.name) ? say("This connection can only read. The person can connect again and allow changes.", true) : fail(m.id, -32602, `Unknown tool: ${String(p.name)}`);
      if (typeof a !== "object" || Array.isArray(a)) return fail(m.id, -32602, "arguments must be an object");
      try { return say(await tool.run(a as Record<string, unknown>, me, appUrl(req))); }
      catch (e) { if (e instanceof Oops) return say(e.message, true); console.error("mcp", tool.name, e); return say("Something went wrong here. Try again.", true); }
    }
    default: return fail(m.id, -32601, `Unknown method: ${m.method}`, modern ? 404 : 200);
  }
}
const none = (): Response => new Response(null, { status: 405, headers: { ...cors, allow: "POST, OPTIONS" } });
export const GET = none, DELETE = none;
export const OPTIONS = (): Response => new Response(null, { status: 204, headers: cors });
