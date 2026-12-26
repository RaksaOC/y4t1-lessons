import { currentUser } from "@/server/auth/auth";
import { here, left, noteRoom, people, subscribe, visit, type Msg } from "@/server/core/bus";
import { json, limit, originAllowed, visitorOf } from "@/server/core/guard";
import { NOTE_ID } from "@/server/notes/notes";
import { did, others, projectShares, treeOf } from "@/server/notes/project";
import { reach, shareOf } from "@/server/notes/share";

/* What changes, as it happens (server-sent events), and who is in a shared note.
   GET  ?c=<page id>            my account: { t: "keys" } something was saved elsewhere, { t: "files" }, { t: "who" }, { t: "agent" }
   GET  ?c=<page id>&s=<link>   a shared note: { t: "note" } it changed, { t: "who" } who is here
   GET  ?c=<page id>&s=<link of a project>   { t: "tree" } something in it changed, { t: "here" } who has it open, and where; { t: "link" } who may see what changed
        On my own account "here" comes too, with share: which of my projects.
   POST { c, p: <project share>, item, does }   I have this project open, on this note; does: "write" while I'm typing
   POST { c, note | s, at, name }   I'm in this note, my caret is at [block, offset]; { c, leave: true } I'm not any more */
export const dynamic = "force-dynamic";

const PAGE = /^[a-z0-9]{6,24}$/i, MAX_OPEN = 600, MAX_EACH = 24;
const store = globalThis as unknown as { hubLive?: Map<string, number> };
const open = (store.hubLive ??= new Map<string, number>());

export function GET(req: Request): Response {
  const slow = limit(req, "live-get", 60, 60_000, { room: 5 }); if (slow) return slow;
  const q = new URL(req.url).searchParams, c = q.get("c") ?? "", s = q.get("s");
  if (!PAGE.test(c)) return json({ error: "bad request" }, 400);
  let room = "", names = true; // on a link that only reads, nobody is told who else is there
  const at = s === null ? null : reach(req, s), user = currentUser(req), whole = at && !at.note_id ? at.s : null; // whole: a project
  if (s !== null) { if (!at?.can) return json({ error: "gone" }, 404); room = whole ? "" : noteRoom(at.user_id, at.note_id); names = at.can === 2; }
  else { if (!user) return json({ error: "signed out" }, 401); room = `u:${user.id}`; }
  /* a page keeps one of these open: enough for many tabs, not for someone trying to use them all up */
  const who = s !== null ? (user ? `s:${user.id}` : `ip:${visitorOf(req) || "local"}`) : room;
  const total = [...open.values()].reduce((a, b) => a + b, 0);
  if (total >= MAX_OPEN || (open.get(who) ?? 0) >= MAX_EACH) return json({ error: "too many pages open" }, 503);

  const enc = new TextEncoder(); let end = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(ctl) {
      open.set(who, (open.get(who) ?? 0) + 1); let done = false;
      const send = (text: string) => { if (done) return; try { if ((ctl.desiredSize ?? 0) < -200) return end(); ctl.enqueue(enc.encode(text)); } catch { end(); } };
      const say = (m: Msg) => send(`data: ${JSON.stringify(m)}\n\n`), offs: (() => void)[] = [];
      if (room) offs.push(subscribe(room, (m) => { if (names || m.t !== "who") say(m); }));
      /* what someone may see can change while they look: then the page is told, and this ends if they aren't let in any more */
      if (at) offs.push(subscribe(`s:${at.s.id}`, (m) => { if (m.t !== "link") return; say(m); if (!reach(req, s)?.can) end(); }));
      if (whole) {
        /* strangers on an open link aren't told about each other, only people who were let in by name are */
        const told = () => { const r = reach(req, s); return !!r && (r.own || (!!r.me && (r.can === 2 || !r.s.open))); }, look = () => { const r = reach(req, s); return r?.can ? treeOf(r) : null; };
        let was = JSON.stringify(look()), t: NodeJS.Timeout | null = null; const who = () => { if (!told()) return; const T = look(); if (T) say({ t: "here", list: others(whole, user?.id ?? null, c, new Set(T.items.map((x) => x.id))) }); };
        offs.push(subscribe(`s:${whole.id}`, (m) => { if (m.t === "here") who(); }), subscribe(`u:${whole.user_id}`, (m) => {
          if (t || !(m.t === "files" || (m.t === "keys" && (m.keys as string[]).some((k) => /^hub-(note-|notes-folders|project-home)/.test(k))))) return;
          t = setTimeout(() => { t = null; if (done) return; const T = look(), now = JSON.stringify(T && { ...T, items: T.items.map((x) => ({ ...x, t: 0 })) }); if (now !== was) { was = now; say({ t: "tree" }); } }, 1500);
        }), () => { if (t) clearTimeout(t); });
        { const T = look(); was = JSON.stringify(T && { ...T, items: T.items.map((x) => ({ ...x, t: 0 })) }); } setTimeout(who, 0);
      } else if (!at && user) for (const p of projectShares(user.id)) follow(p.id);
      /* my own shared projects: who is in them. One that is shared later is followed from then on */
      function follow(id: string) { const tell = () => { const p = shareOf(id); if (p && user) say({ t: "here", share: id, list: others(p, user.id, c, null) }); }; offs.push(subscribe(`s:${id}`, (m) => { if (m.t === "here") tell(); })); setTimeout(tell, 0); }
      if (at && user) offs.push(subscribe(`u:${user.id}`, (m) => { if (m.t === "task") say(m); })); // a task for me, while I am on a shared page
      if (!at && user) offs.push(subscribe(`u:${user.id}`, (m) => { if (m.t === "shared") follow(String(m.share)); }));
      const off = () => offs.forEach((f) => f()), beat = setInterval(() => send(": hi\n\n"), 25_000);
      end = () => {
        if (done) return; done = true; off(); clearInterval(beat); left(c);
        const n = (open.get(who) ?? 1) - 1; if (n > 0) open.set(who, n); else open.delete(who);
        try { ctl.close(); } catch { /* already */ }
      };
      req.signal.addEventListener("abort", end, { once: true });
      send("retry: 3000\n\n"); send(`data: ${JSON.stringify({ t: "hello" })}\n\n`);
      if (at && !whole && names) send(`data: ${JSON.stringify({ t: "who", list: people(room).map(({ c: id, name, color, guest, at }) => ({ c: id, name, color, guest, at })) })}\n\n`);
    },
    cancel() { end(); },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "live-post", 600, 60_000, { room: 5 }); if (slow) return slow;
  let b: { c?: string; s?: string; note?: string; at?: unknown; name?: string; leave?: boolean; p?: string; item?: string; does?: string };
  try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const c = String(b.c ?? ""); if (!PAGE.test(c)) return json({ error: "bad request" }, 400);
  if (b.leave) { left(c); return json({ ok: true }); }
  if (b.p) {
    const r = reach(req, String(b.p)); if (!r?.can || r.s.kind !== "project" || r.note_id) return json({ error: "gone" }, 404);
    const item = b.item && reach(req, `${r.s.id}.${String(b.item)}`) ? String(b.item) : "", name = (r.me?.name || "Guest").slice(0, 60);
    if (visit(r.s.id, r.user_id, { c, name, picture: r.me?.picture ?? "", user: r.me?.id ?? null, item, does: b.does === "write" && item ? "write" : "" }) && !r.own) did(r.s.id, r.me?.id ?? null, name, item ? "opened" : "came", item);
    return json({ ok: true });
  }
  const user = currentUser(req), sh = b.s ? reach(req, String(b.s)) : null;
  if (b.s ? sh?.can !== 2 || !sh.note_id : !user || !NOTE_ID.test(String(b.note ?? ""))) return json({ error: "gone" }, 404);
  const own = !b.s, first = (user?.name || "").split(" ")[0];
  const at = Array.isArray(b.at) && b.at.length >= 2 && b.at.length <= 4 && b.at.every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e7) ? (b.at as number[]) : null;
  const name = (first || String(b.name ?? "").replace(/[\u0000-\u001f<>]/g, "").trim() || "Guest").slice(0, 24);
  here(own ? noteRoom(user!.id, String(b.note)) : noteRoom(sh!.user_id, sh!.note_id), { c, name, guest: !own, user: user?.id ?? null, at });
  return json({ ok: true });
}
