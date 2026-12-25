/* Addresses other people give us are only ever fetched from the public internet: the address is checked at the moment of connecting,
   so a public name that points inside a private network is refused too. */
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";

export function isPrivate(ip: string): boolean {
  if (isIP(ip) === 6) {
    const a = ip.toLowerCase(), v4 = a.match(/^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
    if (v4) return isPrivate(v4[1]);
    return !/^[23]/.test(a) || /^2001:(0?db8|0{0,4}:)/.test(a) || /^2002:/.test(a); // only ordinary public addresses
  }
  const [a, b, c] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19));
}
export const safeLookup: LookupFunction = (host, opts, cb) => {
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, "", 4);
    const good = (list as LookupAddress[]).filter((x) => !isPrivate(x.address));
    if (!good.length) return cb(Object.assign(new Error("private address"), { code: "ENOTFOUND" }), "", 4);
    if (opts.all) (cb as unknown as (e: null, l: LookupAddress[]) => void)(null, good); else cb(null, good[0].address, good[0].family);
  });
};

/** A small JSON document from a public https address, without following redirects. Null when anything is off. */
export function fetchJson(u: URL, max = 20_000): Promise<unknown> {
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (u.protocol !== "https:" || u.port || u.username || (isIP(host) && isPrivate(host))) return Promise.resolve(null);
  return new Promise((ok) => {
    const r = https.request(u, { lookup: safeLookup, timeout: 5000, headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; client check)" } }, (res) => {
      const parts: Buffer[] = []; let n = 0;
      if (res.statusCode !== 200) { ok(null); res.destroy(); return; }
      res.on("data", (d: Buffer) => { n += d.length; if (n > max) { ok(null); res.destroy(); } else parts.push(d); });
      res.on("end", () => { try { ok(JSON.parse(Buffer.concat(parts).toString("utf8"))); } catch { ok(null); } });
    });
    const all = setTimeout(() => r.destroy(new Error("timeout")), 6000);
    r.on("close", () => { clearTimeout(all); ok(null); }); r.on("timeout", () => r.destroy(new Error("timeout"))); r.on("error", () => ok(null)); r.end();
  });
}
