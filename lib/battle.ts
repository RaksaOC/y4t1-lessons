/* Class battle: people join with a code and answer the same questions at the same time. A duel is one against one; multiplayer is a whole class.
   A game lives in memory only and is gone soon after the last player leaves. The questions come from the quizzes in the lessons of whoever made
   the game. They are HTML that someone else wrote, so battle.js cleans them before it shows them. */
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { getDb } from "./db";
import { plainTitle } from "./lesson";

export type Mode = "duel" | "multi";
type Chapter = { id: string; name: string; n: number };
/** What the host can choose: a lesson with a quiz, the project it is in, and how many questions each chapter has. */
export type Choice = { id: string; title: string; course: string; project: { id: string; name: string; color: string }; folder: string; chapters: Chapter[] };
/** What the host chose: a lesson, and which of its chapters. */
export type Pick = { id: string; name: string; ch: string[] };
type Quiz = Record<string, unknown[]>;
type Row = { id: string; title: string; course: string | null; quiz: string; names: string; note: string };
type Folder = { id: string; n: string; parent?: string; p?: number; c?: string };
const parse = <T>(s: string | undefined, d: T): T => { try { return (JSON.parse(s ?? "") as T) ?? d; } catch { return d; } };

/** The lessons of an account that have a quiz. */
function lessonsOf(user: string): (Choice & { quiz: Quiz })[] {
  const db = getDb(), rows = db.prepare(`SELECT l.id, json_extract(l.doc, '$.title') AS title, json_extract(l.doc, '$.course') AS course, json_extract(l.doc, '$.quiz') AS quiz, k.value AS note,
      (SELECT json_group_array(json_array(json_extract(c.value, '$.id'), json_extract(c.value, '$.title'))) FROM json_each(l.doc, '$.chapters') c) AS names
    FROM lessons l JOIN kv k ON k.user_id = l.user_id AND k.key = 'hub-note-' || l.id WHERE l.user_id = ? AND k.value IS NOT NULL AND json_extract(l.doc, '$.quiz') IS NOT NULL`).all(user) as Row[];
  const kept = <T>(key: string, d: T): T => parse((db.prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(user, key) as { value: string } | undefined)?.value, d);
  const list = kept<Folder[]>("hub-notes-folders", []), by = new Map((Array.isArray(list) ? list : []).filter((f) => f?.id).map((f) => [f.id, f])), home = kept<{ n?: string; c?: string }>("hub-project-home", {});
  const place = (id: string | undefined): { project: Choice["project"]; folder: string } => {
    const way: Folder[] = []; for (let f = by.get(id ?? ""); f && way.length < 50; f = by.get(f.parent ?? "")) way.unshift(f);
    const p = way[0]?.p ? way.shift() : undefined;
    return { project: p ? { id: p.id, name: String(p.n), color: String(p.c ?? "") } : { id: "home", name: String(home.n || "My notes"), color: String(home.c ?? "") }, folder: way.map((f) => f.n).join(" / ") };
  };
  return rows.flatMap((r) => {
    const n = parse<{ trashed?: number; folder?: string; created?: number } | null>(r.note, null), quiz = parse<Quiz>(r.quiz, {}); if (!n || n.trashed) return [];
    const names = new Map(parse<[string, string][]>(r.names, []).map(([id, t], i) => [String(id), { t: plainTitle(String(t ?? "")), i }]));
    const chapters = Object.entries(quiz).map(([id, qs]) => { const c = names.get(id) ?? names.get(`ch${id}`); return { id, name: c?.t || id, n: (Array.isArray(qs) ? qs : []).filter((q) => forms(q).length).length, i: c?.i ?? 999 }; }).filter((c) => c.n).sort((a, b) => a.i - b.i).map(({ id, name, n }) => ({ id, name, n }));
    return chapters.length ? [{ id: r.id, title: plainTitle(r.title), course: r.course ? plainTitle(r.course) : "", ...place(n.folder), chapters, quiz, at: n.created ?? 0 }] : [];
  }).sort((a, b) => a.at - b.at);
}
export const choices = (user: string): Choice[] => lessonsOf(user).map(({ id, title, course, project, folder, chapters }) => ({ id, title, course, project, folder, chapters }));
/** Only this account's own lessons and chapters that exist. A lesson without a list of chapters means all of them. */
export function picks(user: string, wanted: unknown): Pick[] {
  const want = new Map((Array.isArray(wanted) ? wanted : []).map((w: { id?: unknown; ch?: unknown }) => [String(w?.id), Array.isArray(w?.ch) ? w.ch.map(String) : null]));
  return choices(user).flatMap((l) => {
    const ch = want.get(l.id); if (ch === undefined) return [];
    const on = l.chapters.map((c) => c.id).filter((id) => !ch || ch.includes(id)); return on.length ? [{ id: l.id, name: l.course || l.title, ch: on }] : [];
  });
}
export const COUNTS = [5, 10, 15, 20, 30], SECONDS = [20, 30, 45], SEATS: Record<Mode, number> = { duel: 2, multi: 40 };

type Mcq = { q: string; opts: string[]; a: number; why: string };
type Question = Mcq & { src: string; href: string };
type Send = (view: unknown) => void;
type Player = { id: string; key: string; name: string; score: number; gain: number; was: number; streak: number; hp: number; hpWas: number; pick: number; left: number; foe: string; owner?: boolean; shot: "" | "hit" | "took"; streams: Set<Send>; back?: NodeJS.Timeout };
type Phase = "lobby" | "count" | "ask" | "reveal" | "end";
export type Room = { code: string; mode: Mode; order: string[]; pulse?: NodeJS.Timeout; full?: NodeJS.Timeout; host: string; owner: string; picks: Pick[]; n: number; secs: number; phase: Phase; qs: Question[]; at: number; ends: number; players: Map<string, Player>; total: number; timer?: NodeJS.Timeout; away?: NodeJS.Timeout; made: number; used: number };

const store = globalThis as unknown as { hubBattles?: Map<string, Room> };
const rooms = (store.hubBattles ??= new Map<string, Room>());
const MAX_ROOMS = 150, MAX_STREAMS = 3, IDLE = 10 * 60_000, LIFE = 4 * 3600_000, COUNT = 3800, REVEAL = 17_000, FINISH = 8800, HOST_AWAY = 10_000, BACK = 5000;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/* ---------- questions ---------- */
type Maker = { from: (q: unknown) => Mcq[] };
const loaded = new Map<string, unknown>();
function run<T>(file: string, name: string): T {
  if (!loaded.has(file)) {
    const box = { window: {} as Record<string, unknown> };
    vm.runInNewContext(readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "public", file), "utf8"), box, { timeout: 2000 });
    loaded.set(file, box.window[name]);
  }
  return loaded.get(file) as T;
}
const rnd = <T>(a: T[]): T => a[randomInt(a.length)];
/** A quiz question as multiple choice, in every way it can be asked. Some kinds can't. */
function forms(q: unknown): Mcq[] { try { return run<Maker>("quiz-mcq.js", "QuizMCQ").from(q); } catch { return []; } }
function draw(user: string, picks: Pick[], n: number): Question[] {
  const mine = new Map(lessonsOf(user).map((l) => [l.id, l]));
  const pools = picks.flatMap((s) => { const l = mine.get(s.id); return l ? [s.ch.flatMap((ch) => (Array.isArray(l.quiz[ch]) ? l.quiz[ch] : []).map((q) => ({ s, ch, q })))] : []; });
  const out: Question[] = []; if (!pools.length) return out;
  for (let i = randomInt(pools.length); out.length < n && pools.some((p) => p.length); i++) {
    const pool = pools[i % pools.length]; if (!pool.length) continue;
    const [{ s, ch, q }] = pool.splice(randomInt(pool.length), 1), all = [...forms(q)];
    if (all.length) out.push({ ...rnd(all), src: s.name, href: `/notes?note=${encodeURIComponent(s.id)}#${encodeURIComponent(/^\d+$/.test(ch) ? `ch${ch}` : ch)}` });
  }
  return out;
}

/* ---------- rooms ---------- */
const online = (r: Room) => [...r.players.values()].filter((p) => p.streams.size);
function drop(r: Room): void {
  clearTimeout(r.timer); clearTimeout(r.away); clearTimeout(r.pulse); clearTimeout(r.full); rooms.delete(r.code);
  for (const p of r.players.values()) for (const s of p.streams) s(null);
}
function sweep(): void {
  const now = Date.now();
  for (const r of rooms.values()) if (now - r.made > LIFE || (!online(r).length && now - r.used > IDLE)) drop(r);
}
export function find(code: string): Room | undefined {
  sweep();
  return rooms.get(code.toUpperCase());
}
export const player = (r: Room, key: string): Player | undefined => [...r.players.values()].find((p) => p.key === key);

const cleanName = (s: string) => s.replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20) || "Player";
export function join(r: Room, wanted: string): Player | null {
  if (r.players.size >= SEATS[r.mode]) return null;
  const base = cleanName(wanted), taken = new Set([...r.players.values()].map((p) => p.name.toLowerCase()));
  let name = base; for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base} ${i}`;
  const p: Player = { id: randomBytes(5).toString("hex"), key: randomBytes(18).toString("base64url"), name, score: 0, gain: 0, was: 0, streak: 0, hp: 100, hpWas: 100, pick: -1, left: 0, foe: "", shot: "", streams: new Set() };
  r.players.set(p.id, p); r.used = Date.now(); soon(r);
  return p;
}
export function create(owner: string, mode: Mode, picks: Pick[], n: number, secs: number, name: string): { room: Room; me: Player } | null {
  sweep();
  if (rooms.size >= MAX_ROOMS) return null;
  let code = ""; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (rooms.has(code));
  const now = Date.now();
  const room: Room = { code, mode, order: [], host: "", owner, picks, n, secs, phase: "lobby", qs: [], at: 0, ends: 0, total: 0, players: new Map(), made: now, used: now };
  rooms.set(code, room);
  const me = join(room, name)!; room.host = me.id; me.owner = true; // the lessons are theirs, so only they get links into them
  return { room, me };
}
export function leave(r: Room, p: Player): void {
  r.players.delete(p.id);
  for (const s of p.streams) s(null);
  if (!r.players.size) return drop(r);
  if (r.host === p.id) r.host = (online(r)[0] ?? [...r.players.values()][0]).id;
  if (!settle(r)) soon(r);
}

/* ---------- the game ---------- */
/** Everyone, from who leads to who is last. The fallen come last. You face whoever leads, or the one closest behind you when that is you. */
function line(r: Room): string[] {
  return [...r.players.values()].sort((a, b) => Number(b.hpWas > 0) - Number(a.hpWas > 0) || b.was - a.was || b.streams.size - a.streams.size || a.name.localeCompare(b.name)).map((p) => p.id);
}
const facing = (r: Room, me: Player, n: number): string[] => (r.phase === "lobby" ? [...r.players.keys()] : r.order).filter((id) => id !== me.id && r.players.has(id)).slice(0, n);
function later(r: Room, ms: number, fn: () => void): void {
  clearTimeout(r.timer); r.ends = Date.now() + ms; r.total = ms; r.timer = setTimeout(fn, ms); r.timer.unref();
}
export function start(r: Room): void {
  r.qs = draw(r.owner, r.picks, r.n); r.at = -1;
  for (const p of r.players.values()) { p.score = p.gain = p.was = p.streak = 0; p.hp = p.hpWas = 100; p.pick = -1; }
  r.used = Date.now(); r.phase = "count"; later(r, COUNT, () => next(r)); tell(r);
}
export function next(r: Room): void {
  r.at++; r.used = Date.now();
  for (const p of r.players.values()) { p.pick = -1; p.gain = 0; p.left = 0; p.shot = ""; p.hpWas = p.hp; p.was = p.score; }
  r.order = line(r); for (const p of r.players.values()) p.foe = facing(r, p, 1)[0] ?? "";
  if (r.at >= r.qs.length) { clearTimeout(r.timer); r.phase = "end"; return tell(r); }
  r.phase = "ask"; later(r, r.secs * 1000, () => reveal(r)); tell(r);
}
const last = (r: Room): boolean => r.at === r.qs.length - 1;
function reveal(r: Room): void {
  if (r.phase !== "ask") return;
  // about half the questions missed and you are down; you can still answer, for half the money
  const q = r.qs[r.at], hurt = Math.ceil(100 / Math.max(3, Math.round(r.qs.length / 2)));
  for (const p of r.players.values()) {
    const right = p.pick === q.a;
    p.was = p.score; p.streak = right ? p.streak + 1 : 0;
    p.gain = right ? (500 + Math.round((500 * p.left) / (r.secs * 1000)) + 100 * Math.min(3, p.streak - 1)) * (last(r) ? 2 : 1) * (p.hp ? 1 : 0.5) : 0;
    p.gain = Math.round(p.gain); p.hpWas = p.hp; if (!right) p.hp = Math.max(0, p.hp - hurt);
    p.score += p.gain;
  }
  // both right: the faster one draws first and the slower one is grazed. A graze never puts anyone down
  const all = [...r.players.values()], up = all.filter((p) => p.hpWas), right = (p: Player) => p.pick === q.a;
  for (const p of up) {
    if (right(p) && up.some((o) => (o.foe === p.id || p.foe === o.id) && right(o) && o.left > p.left)) p.hp = Math.max(1, p.hp - Math.ceil(hurt / 3));
    const foe = up.find((o) => o.id === p.foe);
    p.shot = !foe ? "" : !right(p) || (right(foe) && foe.left > p.left) ? "took" : right(foe) && foe.left === p.left ? "" : "hit";
  }
  r.phase = "reveal"; later(r, REVEAL + ([...r.players.values()].some((p) => p.hpWas && !p.hp) ? FINISH : 0), () => next(r)); tell(r);
}
function settle(r: Room): boolean {
  const on = [...r.players.values()].filter((p) => p.streams.size || p.back);
  if (r.phase !== "ask" || !on.length || on.some((p) => p.pick < 0)) return false;
  reveal(r); return true;
}
export function answer(r: Room, p: Player, at: number, pick: number): boolean {
  if (r.phase !== "ask" || at !== r.at || p.pick >= 0 || !Number.isInteger(pick) || pick < 0 || pick >= r.qs[r.at].opts.length) return false;
  p.pick = pick; p.left = Math.max(0, r.ends - Date.now()); r.used = Date.now();
  if (!settle(r)) { if (r.mode === "duel") tell(r); else { send(r, p); tick(r); } }
  return true;
}

/* ---------- what each player sees ---------- */
const LINE = 5, TOP = 5;
/** Between questions a full class would be a long list to send to each of them, so everyone gets the leaders, themselves and who they face. */
function view(r: Room, me: Player): unknown {
  const q = r.phase === "ask" || r.phase === "reveal" ? r.qs[r.at] : null, shown = r.phase === "reveal", all = [...r.players.values()], on = all.filter((p) => p.streams.size);
  const foes = facing(r, me, r.mode === "duel" ? 1 : LINE); if (me.foe && r.players.has(me.foe) && foes[0] !== me.foe) foes.unshift(me.foe);
  const few = r.mode === "multi" && q !== null, seen = new Set(few ? [...[...all].sort((a, b) => b.score - a.score).slice(0, TOP).map((p) => p.id), me.id, r.host, ...foes] : all.map((p) => p.id));
  const fell = shown ? all.filter((p) => p.hpWas && !p.hp && p !== me).map((p) => p.name) : [];
  return {
    code: r.code, mode: r.mode, seats: SEATS[r.mode], phase: r.phase, subjects: r.picks.map((s) => s.name), n: r.phase === "lobby" ? r.n : r.qs.length, secs: r.secs,
    at: r.at, left: q || r.phase === "count" ? Math.max(0, r.ends - Date.now()) : 0, total: r.total, double: last(r), me: me.id, foe: foes[0] ?? "", line: foes.slice(0, LINE), shot: shown ? me.shot : "", host: r.host === me.id,
    size: all.length, in: on.filter((p) => p.pick >= 0).length, of: on.length, fell: fell.slice(0, 3), fallen: fell.length,
    players: all.filter((p) => seen.has(p.id)).map((p) => ({ id: p.id, name: p.name, score: p.score, on: p.streams.size > 0, gain: shown ? p.gain : 0, was: p.was, streak: p.streak, hp: p.hp, hpWas: p.hpWas, host: p.id === r.host, place: 1 + all.filter((x) => x.score > p.score).length, wasPlace: 1 + all.filter((x) => x.was > p.was).length })),
    // the right answer leaves the server only once nobody can answer any more
    q: q && { q: q.q, opts: q.opts, src: q.src, pick: me.pick, ...(shown ? { a: q.a, why: q.why, href: me.owner ? q.href : "", counts: q.opts.map((_, i) => all.filter((p) => p.pick === i).length) } : {}) },
  };
}
function send(r: Room, p: Player): void { if (p.streams.size) { const v = view(r, p); for (const s of [...p.streams]) s(v); } }
function tell(r: Room): void { clearTimeout(r.full); r.full = undefined; for (const p of r.players.values()) send(r, p); }
/** People coming and going: in a full class a few at once become one message. */
function soon(r: Room): void {
  if (r.mode === "duel") return tell(r);
  r.full ??= setTimeout(() => { r.full = undefined; if (rooms.get(r.code) === r) tell(r); }, 200); r.full.unref();
}
/** Only how many have answered, a few times a second at most. */
function tick(r: Room): void {
  r.pulse ??= setTimeout(() => {
    r.pulse = undefined; if (r.phase !== "ask") return;
    const on = online(r), v = { tick: [r.at, on.filter((p) => p.pick >= 0).length, on.length] }; for (const p of on) for (const s of [...p.streams]) s(v);
  }, 250); r.pulse.unref();
}
export function listen(r: Room, p: Player, to: Send): (() => void) | null {
  if (p.streams.size >= MAX_STREAMS) return null;
  clearTimeout(p.back); p.back = undefined;
  p.streams.add(to); r.used = Date.now(); if (r.mode === "duel") tell(r); else { to(view(r, p)); soon(r); }
  return () => {
    if (!p.streams.delete(to) || rooms.get(r.code) !== r || !r.players.has(p.id)) return;
    r.used = Date.now();
    if (p.streams.size) return;
    if (r.host === p.id) {
      clearTimeout(r.away);
      r.away = setTimeout(() => { const o = online(r)[0], h = r.players.get(r.host); if (o && !h?.streams.size) { r.host = o.id; tell(r); } }, HOST_AWAY);
      r.away.unref();
    }
    soon(r);
    // a reload or a weak connection is back within seconds: don't end the question for that player yet
    p.back = setTimeout(() => { p.back = undefined; if (rooms.get(r.code) === r) settle(r); }, BACK);
    p.back.unref();
  };
}
