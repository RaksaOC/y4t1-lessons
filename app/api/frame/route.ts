import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { json, originAllowed, rateLimited } from "@/lib/guard";

/* The browser panel in split view asks here whether a site lets other pages show it: POST {url} -> { ok } or { ok:false, why:"blocked"|"missing" }.
   Only the headers of the answer are read, and nothing of the page is passed on. Addresses inside a private network are refused, also after a
   redirect and also when a public name points at one: the address is checked at the moment of connecting. */
export const dynamic = "force-dynamic";

function isPrivate(ip: string): boolean {
  if (isIP(ip) === 6) {
    const a = ip.toLowerCase(), v4 = a.match(/^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return isPrivate(v4[1]);
    return !/^[23]/.test(a) || /^2001:(0?db8|0{0,4}:)/.test(a) || /^2002:/.test(a); // only ordinary public addresses
  }
  const [a, b, c] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19));
}
const safeLookup: LookupFunction = (host, opts, cb) => {
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, "", 4);
    const good = (list as LookupAddress[]).filter((x) => !isPrivate(x.address));
    if (!good.length) return cb(Object.assign(new Error("private address"), { code: "ENOTFOUND" }), "", 4);
    if (opts.all) (cb as unknown as (e: null, l: LookupAddress[]) => void)(null, good); else cb(null, good[0].address, good[0].family);
  });
};
function headers(u: URL, ua: string): Promise<{ status: number; h: http.IncomingHttpHeaders }> {
  return new Promise((ok, no) => {
    const r = (u.protocol === "https:" ? https : http).request(u, { method: "GET", lookup: safeLookup, timeout: 6000, headers: { "user-agent": ua, accept: "text/html,*/*;q=0.8", "accept-language": "en" } }, (res) => { ok({ status: res.statusCode ?? 0, h: res.headers }); res.destroy(); });
    const all = setTimeout(() => r.destroy(new Error("timeout")), 7000);
    r.on("close", () => clearTimeout(all)); r.on("timeout", () => r.destroy(new Error("timeout"))); r.on("error", no); r.end();
  });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  if (rateLimited(req, "frame", 60, 60_000)) return json({ error: "slow down" }, 429);
  let u: URL;
  try { const raw = await req.text(); if (raw.length > 6000) throw 0; u = new URL(String(JSON.parse(raw).url)); } catch { return json({ error: "bad request" }, 400); }
  const ua = "Mozilla/5.0 (compatible; browser panel)";
  try {
    for (let hop = 0; hop < 6; hop++) {
      const host = u.hostname.replace(/^\[|\]$/g, "");
      if (!/^https?:$/.test(u.protocol) || u.port || u.username || (isIP(host) && isPrivate(host))) return json({ ok: false, why: "missing" });
      const { status, h } = await headers(u, ua);
      const csp = String(h["content-security-policy"] ?? "").match(/(?:^|[;,])\s*frame-ancestors\s+([^;,]*)/i);
      if (h["x-frame-options"] && !csp) return json({ ok: false, why: "blocked" });
      if (csp && !/(^|\s)(\*|https?:)(\s|$)/.test(csp[1].trim())) return json({ ok: false, why: "blocked" });
      if (status >= 300 && status < 400 && h.location) { u = new URL(h.location, u); continue; }
      return json({ ok: true });
    }
    return json({ ok: true });
  } catch (e) {
    return json((e as NodeJS.ErrnoException).code === "ENOTFOUND" ? { ok: false, why: "missing" } : { ok: true }); // slow or picky about robots: let the browser try
  }
}
