import { json, limit, originAllowed } from "@/server/core/guard";

/* What people often search for, while typing in Spacebar's browser panel: POST { q } -> { s: [{ q }] or [{ u, t }] }.
   Google gets the typed words from this server, so not who typed them. The words are never logged or stored: only the last answers wait in
   memory for ten minutes. (POST, because addresses end up in the proxy's log.) If Google says no, it isn't asked again for a while. */
export const dynamic = "force-dynamic";

type Hint = { q: string } | { u: string; t: string };
const KEEP = 10 * 60_000, MAX = 400, seen = new Map<string, { t: number; s: Hint[] }>();
let rest = 0;

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "suggest", 200, 60_000, { room: 5 }); if (slow) return slow;
  let q: string;
  try { const raw = await req.text(); if (raw.length > 1000) throw 0; q = String((JSON.parse(raw) as { q?: unknown }).q ?? "").trim().replace(/\s+/g, " ").slice(0, 100); } catch { return json({ error: "bad request" }, 400); }
  if (!q) return json({ s: [] });
  const hl = /^[a-z]{2}/i.exec(req.headers.get("accept-language") ?? "")?.[0].toLowerCase() ?? "en", key = `${hl} ${q.toLowerCase()}`, now = Date.now(), had = seen.get(key);
  if (had && now - had.t < KEEP) return json({ s: had.s });
  if (now < rest) return json({ s: [] });
  try {
    const r = await fetch(`https://suggestqueries.google.com/complete/search?client=chrome&oe=utf-8&hl=${hl}&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(2500), redirect: "error", headers: { accept: "application/json" } });
    if (!r.ok) { rest = now + 5 * 60_000; await r.body?.cancel(); return json({ s: [] }); }
    const raw = await r.text(); if (raw.length > 100_000) throw 0;
    const d = JSON.parse(raw) as [string, unknown[], unknown[], unknown, { "google:suggesttype"?: string[] }?], kind = d[4]?.["google:suggesttype"] ?? [], s: Hint[] = [];
    (Array.isArray(d[1]) ? d[1] : []).forEach((x, i) => {
      if (typeof x !== "string" || !x || x.length > 300 || s.length >= 10) return;
      if (kind[i] === "NAVIGATION") { if (/^https?:\/\//i.test(x)) s.push({ u: x, t: String(d[2]?.[i] ?? "").slice(0, 120) }); } else if (!kind[i] || kind[i] === "QUERY") s.push({ q: x });
    });
    if (seen.size >= MAX) for (const k of [...seen.keys()].slice(0, 100)) seen.delete(k);
    seen.set(key, { t: now, s });
    return json({ s });
  } catch { return json({ s: [] }); } // no suggestions is fine: what the person opened before still shows
}
