import { currentUser } from "@/lib/auth";
import { here, left, noteRoom, people, subscribe, type Msg } from "@/lib/bus";
import { getDb } from "@/lib/db";
import { json, originAllowed, rateLimited } from "@/lib/guard";
import { NOTE_ID } from "@/lib/notes";

/* What changes, as it happens (server-sent events), and who is in a shared note.
   GET  ?c=<page id>            my account: { t: "keys" } something was saved elsewhere, { t: "files" }, { t: "who" }, { t: "agent" }
   GET  ?c=<page id>&s=<link>   a shared note: { t: "note" } it changed, { t: "who" } who is here
   POST { c, note | s, at, name }   I'm in this note, my caret is at [block, offset]; { c, leave: true } I'm not any more */
export const dynamic = "force-dynamic";

const PAGE = /^[a-z0-9]{6,24}$/i, LINK = /^[A-Za-z0-9_-]{16,40}$/, MAX_OPEN = 600, MAX_EACH = 24;
const store = globalThis as unknown as { hubLive?: Map<string, number> };
const open = (store.hubLive ??= new Map<string, number>());

type Share = { user_id: string; note_id: string; edit: number };
const shareOf = (s: string | null) => (s && LINK.test(s) ? (getDb().prepare("SELECT user_id, note_id, edit FROM shares WHERE id = ?").get(s) as Share | undefined) : undefined);

export function GET(req: Request): Response {
  if (rateLimited(req, "live-get", 60, 60_000)) return json({ error: "slow down" }, 429);
  const q = new URL(req.url).searchParams, c = q.get("c") ?? "", s = q.get("s");
  if (!PAGE.test(c)) return json({ error: "bad request" }, 400);
  let room: string, names = true; // on a link that only reads, nobody is told who else is there
  if (s !== null) { const sh = shareOf(s); if (!sh) return json({ error: "gone" }, 404); room = noteRoom(sh.user_id, sh.note_id); names = !!sh.edit; }
  else { const user = currentUser(req); if (!user) return json({ error: "signed out" }, 401); room = `u:${user.id}`; }
  /* a page keeps one of these open: enough for many tabs, not for someone trying to use them all up */
  const who = s !== null ? `ip:${(req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local"}` : room;
  const total = [...open.values()].reduce((a, b) => a + b, 0);
  if (total >= MAX_OPEN || (open.get(who) ?? 0) >= MAX_EACH) return json({ error: "too many pages open" }, 503);

  const enc = new TextEncoder(); let end = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(ctl) {
      open.set(who, (open.get(who) ?? 0) + 1); let done = false;
      const send = (text: string) => { if (done) return; try { if ((ctl.desiredSize ?? 0) < -200) return end(); ctl.enqueue(enc.encode(text)); } catch { end(); } };
      const off = subscribe(room, (m: Msg) => (names || m.t !== "who") && send(`data: ${JSON.stringify(m)}\n\n`)), beat = setInterval(() => send(": hi\n\n"), 25_000);
      end = () => {
        if (done) return; done = true; off(); clearInterval(beat); left(c);
        const n = (open.get(who) ?? 1) - 1; if (n > 0) open.set(who, n); else open.delete(who);
        try { ctl.close(); } catch { /* already */ }
      };
      req.signal.addEventListener("abort", end, { once: true });
      send("retry: 3000\n\n"); send(`data: ${JSON.stringify({ t: "hello" })}\n\n`);
      if (s !== null && names) send(`data: ${JSON.stringify({ t: "who", list: people(room).map(({ c: id, name, color, guest, at }) => ({ c: id, name, color, guest, at })) })}\n\n`);
    },
    cancel() { end(); },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  if (rateLimited(req, "live-post", 600, 60_000)) return json({ error: "slow down" }, 429);
  let b: { c?: string; s?: string; note?: string; at?: unknown; name?: string; leave?: boolean };
  try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const c = String(b.c ?? ""); if (!PAGE.test(c)) return json({ error: "bad request" }, 400);
  if (b.leave) { left(c); return json({ ok: true }); }
  const user = currentUser(req), sh = b.s ? shareOf(String(b.s)) : undefined;
  if (b.s ? !sh?.edit : !user || !NOTE_ID.test(String(b.note ?? ""))) return json({ error: "gone" }, 404);
  const own = !b.s, first = (user?.name || "").split(" ")[0];
  const at = Array.isArray(b.at) && b.at.length >= 2 && b.at.length <= 4 && b.at.every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e7) ? (b.at as number[]) : null;
  const name = (first || String(b.name ?? "").replace(/[\u0000-\u001f<>]/g, "").trim() || "Guest").slice(0, 24);
  here(own ? noteRoom(user!.id, String(b.note)) : noteRoom(sh!.user_id, sh!.note_id), { c, name, guest: !own, user: user?.id ?? null, at });
  return json({ ok: true });
}
