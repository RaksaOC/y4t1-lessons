import { randomBytes } from "node:crypto";
import { currentUser } from "@/server/auth/auth";
import { json, limit, originAllowed } from "@/server/core/guard";
import { MAX_ALL, MAX_LINKS, MAX_PIC, MAX_WAITING, PICS, type State, WAIT, find, links, phoneBase, wait, wake } from "@/server/phone/phone";

/* A phone as a remote for the open note. The workspace asks for a link and shows it as a QR code; whoever scans it can send photos and
   text to that note and turn slides, without signing in. The link is random, belongs to one signed-in person and dies 30 minutes after
   it was last used. Everything passes through memory: photos are handed to the workspace and dropped, never written anywhere.
   Workspace (signed in):  POST {do:"open"}  POST ?id {do:"state",state}  GET ?id&desk=1&after=<n>  DELETE ?id
   Phone (the link only):  GET ?id&v=<n>     POST ?id (a picture)         POST ?id {do:"text"|"cmd"}
   Each thing sent gets a number; "got" is the last number the workspace has put away, so the phone knows what really arrived.
   {do:"cmd",cmd:"undo",of:<number>} takes a photo out of the note again. */
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const slow = limit(req, "phone-get", 240, 60_000, { room: 5 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, l = find(q.get("id"));
  if (!l) return json({ error: "gone" }, 404);
  if (q.get("desk")) {
    if (currentUser(req)?.id !== l.user) return json({ error: "gone" }, 404);
    const after = Math.min(l.n, Number(q.get("after")) || 0);
    if (after > l.got) { l.got = after; l.v++; wake(l); }
    l.items = l.items.filter((i) => i.n > after); l.bytes = l.items.reduce((n, i) => n + (i.data?.length ?? 0), 0);
    if (!l.items.length) await wait(l, req);
    return json({ items: l.items, phone: Date.now() - l.seen < WAIT + 8000 });
  }
  const fresh = Date.now() - l.seen > WAIT + 8000; l.seen = Date.now(); if (fresh) wake(l); // tells the workspace a phone is here
  if (l.v === Number(q.get("v"))) await wait(l, req);
  l.seen = Date.now();
  return json({ state: l.state, v: l.v, got: l.got });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "phone-post", 120); if (slow) return slow;
  const id = new URL(req.url).searchParams.get("id"), type = (req.headers.get("content-type") ?? "").split(";")[0];

  if (id && type in PICS) {
    const l = find(id);
    if (!l) return json({ error: "gone" }, 404);
    if (Number(req.headers.get("content-length")) > MAX_PIC) return json({ error: "too large" }, 413);
    const b = new Uint8Array(await req.arrayBuffer());
    if (!b.length || b.length > MAX_PIC || !PICS[type](b)) return json({ error: "bad picture" }, 400);
    const all = [...links.values()].reduce((n, x) => n + x.bytes, 0), size = Math.ceil(b.length / 3) * 4;
    if (l.bytes + size > MAX_WAITING || all + size > MAX_ALL) return json({ error: "busy" }, 429);
    l.items.push({ n: ++l.n, kind: "photo", type, data: Buffer.from(b).toString("base64"), read: req.headers.get("x-read") === "1" }); l.bytes += size; l.seen = Date.now(); wake(l);
    return json({ ok: true, n: l.n });
  }

  let body: { do?: string; text?: string; cmd?: string; of?: number; state?: Partial<State> };
  try { const raw = await req.text(); if (raw.length > 40_000) return json({ error: "too large" }, 413); body = JSON.parse(raw); } catch { return json({ error: "bad request" }, 400); }
  if (body.do === "open") {
    const user = currentUser(req);
    if (!user) return json({ error: "signed out" }, 401);
    find(null);
    for (const [k, l] of links) if (l.user === user.id && links.size > 1 && [...links.values()].filter((x) => x.user === user.id).length >= 4) { links.delete(k); break; }
    if (links.size >= MAX_LINKS) return json({ error: "busy" }, 429);
    const nid = randomBytes(16).toString("base64url");
    links.set(nid, { id: nid, user: user.id, used: Date.now(), items: [], n: 0, got: 0, bytes: 0, state: { title: "", at: 0, of: 0, notes: "", dark: false, black: false }, v: 1, seen: 0, wake: new Set() });
    return json({ id: nid, url: `${phoneBase(req)}/p/${nid}` });
  }
  const l = find(id);
  if (!l) return json({ error: "gone" }, 404);
  if (body.do === "state") {
    if (currentUser(req)?.id !== l.user) return json({ error: "gone" }, 404);
    const s = body.state ?? {};
    l.state = { title: String(s.title ?? "").slice(0, 200), at: Number(s.at) || 0, of: Number(s.of) || 0, notes: String(s.notes ?? "").slice(0, 6000), dark: !!s.dark, black: !!s.black }; l.v++; wake(l);
    return json({ ok: true });
  }
  l.seen = Date.now();
  if (body.do === "text" && String(body.text ?? "").trim()) l.items.push({ n: ++l.n, kind: "text", text: String(body.text).slice(0, 20_000) });
  else if (body.do === "cmd" && ["next", "prev", "black"].includes(String(body.cmd))) l.items.push({ n: ++l.n, kind: "cmd", text: body.cmd });
  else if (body.do === "cmd" && body.cmd === "undo" && Number.isInteger(body.of)) l.items.push({ n: ++l.n, kind: "cmd", text: `undo:${body.of}` });
  else return json({ error: "bad request" }, 400);
  if (l.items.length > 200) l.items.shift();
  wake(l);
  return json({ ok: true, n: l.n });
}

export function DELETE(req: Request): Response {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "phone-del", 60); if (slow) return slow;
  const l = find(new URL(req.url).searchParams.get("id"));
  if (l && currentUser(req)?.id === l.user) { links.delete(l.id); wake(l); }
  return json({ ok: true });
}
