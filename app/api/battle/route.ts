import { answer, choices, COUNTS, create, find, join, leave, listen, next, picks, player, SEATS, SECONDS, start } from "@/lib/battle";
import { currentUser } from "@/lib/auth";
import { json, originAllowed, rateLimited } from "@/lib/guard";

/* Class battle (lib/battle.ts).
   GET                      your lessons and their chapters to choose from
   GET  ?c=<code>&k=<key>   the game as this player may see it, as it happens (server-sent events); with &check=1, only whether it is still on
   POST { do: "create", mode, lessons: [{ id, ch }], n, secs, name } | { do: "join", c, name }     answers { c, k }; k is this player's own key
   POST { do: "start" | "next" | "answer" | "leave", c, k, at, pick }           start and next are the host's */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const q = new URL(req.url).searchParams, code = q.get("c");
  if (code === null) { const slow = rateLimited(req, "battle-list", 60, 60_000); if (slow) return json({ error: "slow down" }, 429); const u = currentUser(req); return json({ signed: !!u, lessons: u ? choices(u.id) : [], seats: SEATS, counts: COUNTS, seconds: SECONDS }); }
  if (rateLimited(req, "battle-get", 400, 60_000)) return json({ error: "slow down" }, 429);
  const room = find(code), me = room && player(room, q.get("k") ?? "");
  if (!room || !me) return json({ error: "gone" }, 404);
  if (q.has("check")) return json({ ok: true });

  const enc = new TextEncoder(); let end = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(ctl) {
      let done = false, off: (() => void) | null = null;
      const send = (text: string) => { if (done) return; try { if ((ctl.desiredSize ?? 0) < -200) return end(); ctl.enqueue(enc.encode(text)); } catch { end(); } };
      const beat = setInterval(() => send(": hi\n\n"), 20_000);
      end = () => { if (done) return; done = true; clearInterval(beat); off?.(); try { ctl.close(); } catch { /* already */ } };
      req.signal.addEventListener("abort", () => end(), { once: true });
      send("retry: 1500\n\n");
      off = listen(room, me, (v) => { send(`data: ${JSON.stringify(v ?? { gone: true })}\n\n`); if (!v) end(); });
      if (!off) { send(`data: ${JSON.stringify({ gone: true })}\n\n`); end(); }
    },
    cancel() { end(); },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

type Body = { do?: string; c?: string; k?: string; name?: string; mode?: string; lessons?: unknown; n?: number; secs?: number; at?: number; pick?: number };

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  // a whole class often shares one address
  if (rateLimited(req, "battle-post", 900, 60_000)) return json({ error: "Too many requests. Wait a minute." }, 429);
  let b: Body;
  try { const raw = await req.text(); if (raw.length > 40_000) return json({ error: "too large" }, 413); b = JSON.parse(raw) as Body; } catch { return json({ error: "bad request" }, 400); }
  if (!b || typeof b !== "object") return json({ error: "bad request" }, 400);

  if (b.do === "create") {
    if (rateLimited(req, "battle-new", 20, 60_000)) return json({ error: "Too many games. Wait a minute." }, 429);
    const u = currentUser(req); if (!u) return json({ error: "Sign in to make a game with your lessons." }, 401);
    const from = picks(u.id, b.lessons); if (!from.length) return json({ error: "Pick a lesson." }, 400);
    const made = create(u.id, b.mode === "multi" ? "multi" : "duel", from, COUNTS.includes(Number(b.n)) ? Number(b.n) : 10, SECONDS.includes(Number(b.secs)) ? Number(b.secs) : 30, String(b.name ?? ""));
    return made ? json({ c: made.room.code, k: made.me.key }) : json({ error: "Too many games right now." }, 503);
  }
  const room = find(String(b.c ?? ""));
  if (b.do === "join") {
    if (rateLimited(req, "battle-join", 150, 60_000)) return json({ error: "Too many tries. Wait a minute." }, 429);
    if (!room) return json({ error: "No game with that code." }, 404);
    const me = join(room, String(b.name ?? ""));
    return me ? json({ c: room.code, k: me.key }) : json({ error: room.mode === "duel" ? "This duel already has two players." : "This game is full." }, 409);
  }
  const me = room && player(room, String(b.k ?? ""));
  if (!room || !me) return json({ error: "gone" }, 404);
  if (b.do === "leave") { leave(room, me); return json({ ok: true }); }
  if (b.do === "answer") return json({ ok: answer(room, me, Number(b.at), Number(b.pick)) });
  if (room.host !== me.id) return json({ error: "Only the host can do that." }, 403);
  if (b.do === "start" && (room.phase === "lobby" || room.phase === "end")) {
    if (room.players.size < 2) return json({ error: "Waiting for players." }, 409);
    start(room); return json({ ok: true });
  }
  if (b.do === "next" && room.phase === "reveal" && Number(b.at) === room.at) { next(room); return json({ ok: true }); }
  return json({ ok: false });
}
