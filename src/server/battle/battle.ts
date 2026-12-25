/* Class battle: people join with a code and answer the same questions at the same time. A duel is one against one; multi (Standoff) and cards
   (Last Hand, played by the rules in cards.ts) are for a whole class.
   A game lives in memory only and is gone soon after the last player leaves. The questions come from the quizzes and exams in the lessons of
   whoever made the game. They are HTML that someone else wrote, so battle.js cleans them before it shows them. */
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { Cards, LIVES, MIN, type Question } from "@/server/battle/cards";
import { getDb } from "@/server/core/db";
import { plainTitle } from "@/server/lessons/lesson";

export type Mode = "duel" | "multi" | "cards";
type Chapter = { id: string; name: string; n: number };
/** What the host can choose: a lesson with a quiz, the project it is in, and how many questions each chapter has. */
export type Choice = { id: string; title: string; course: string; project: { id: string; name: string; color: string }; folder: string; chapters: Chapter[] };
/** What the host chose: a lesson, and which of its chapters. */
export type Pick = { id: string; name: string; ch: string[] };
type Quiz = Record<string, unknown[]>;
type Row = { id: string; title: string; course: string | null; quiz: string | null; exam: string | null; names: string; note: string };
type Folder = { id: string; n: string; parent?: string; p?: number; c?: string };
const parse = <T>(s: string | undefined, d: T): T => { try { return (JSON.parse(s ?? "") as T) ?? d; } catch { return d; } };

/** The questions of a lesson by chapter: its quizzes, and its final exam where each section belongs. What is about no single chapter is under "exam". */
function bankOf(r: Row, names: Map<string, unknown>): Quiz {
  const out: Quiz = {}, add = (id: string, qs: unknown) => { if (Array.isArray(qs)) out[id] = [...(Object.hasOwn(out, id) ? out[id] : []), ...qs]; }, quiz = parse<Quiz>(r.quiz ?? "", {}), sections = parse<{ sections?: { ch?: unknown; q?: unknown }[] }>(r.exam ?? "", {}).sections;
  for (const [id, qs] of Object.entries(quiz)) add(id, qs);
  for (const x of Array.isArray(sections) ? sections : []) { const id = String(x?.ch ?? ""); add(Object.hasOwn(quiz, id) || names.has(id) || names.has(`ch${id}`) ? id : "exam", x?.q); }
  return out;
}
/** The lessons of an account that have questions. */
function lessonsOf(user: string): (Choice & { quiz: Quiz })[] {
  const db = getDb(), rows = db.prepare(`SELECT l.id, json_extract(l.doc, '$.title') AS title, json_extract(l.doc, '$.course') AS course, json_extract(l.doc, '$.quiz') AS quiz, json_extract(l.doc, '$.exam') AS exam, k.value AS note,
      (SELECT json_group_array(json_array(json_extract(c.value, '$.id'), json_extract(c.value, '$.title'))) FROM json_each(l.doc, '$.chapters') c) AS names
    FROM lessons l JOIN kv k ON k.user_id = l.user_id AND k.key = 'hub-note-' || l.id WHERE l.user_id = ? AND k.value IS NOT NULL AND coalesce(json_extract(l.doc, '$.quiz'), json_extract(l.doc, '$.exam')) IS NOT NULL`).all(user) as Row[];
  const kept = <T>(key: string, d: T): T => parse((db.prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(user, key) as { value: string } | undefined)?.value, d);
  const list = kept<Folder[]>("hub-notes-folders", []), by = new Map((Array.isArray(list) ? list : []).filter((f) => f?.id).map((f) => [f.id, f])), home = kept<{ n?: string; c?: string }>("hub-project-home", {});
  const place = (id: string | undefined): { project: Choice["project"]; folder: string } => {
    const way: Folder[] = []; for (let f = by.get(id ?? ""); f && way.length < 50; f = by.get(f.parent ?? "")) way.unshift(f);
    const p = way[0]?.p ? way.shift() : undefined;
    return { project: p ? { id: p.id, name: String(p.n), color: String(p.c ?? "") } : { id: "home", name: String(home.n || "My notes"), color: String(home.c ?? "") }, folder: way.map((f) => f.n).join(" / ") };
  };
  return rows.flatMap((r) => {
    const n = parse<{ trashed?: number; folder?: string; created?: number } | null>(r.note, null); if (!n || n.trashed) return [];
    const names = new Map(parse<[string, string][]>(r.names, []).map(([id, t], i) => [String(id), { t: plainTitle(String(t ?? "")), i }])), quiz = bankOf(r, names);
    const chapters = Object.entries(quiz).map(([id, qs]) => { const c = names.get(id) ?? names.get(`ch${id}`); return { id, name: c?.t || (id === "exam" ? "Final exam" : id), n: (Array.isArray(qs) ? qs : []).filter((q) => forms(q).length).length, i: c?.i ?? 999 }; }).filter((c) => c.n).sort((a, b) => a.i - b.i).map(({ id, name, n }) => ({ id, name, n }));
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
export const COUNTS = [5, 10, 15, 20, 30], SECONDS = [20, 30, 45], ROUNDS = [3, 5, 8, 12], PACE = [15, 20, 30], SEATS: Record<Mode, number> = { duel: 2, multi: 40, cards: 40 };

type Mcq = { q: string; opts: string[]; a: number; why: string };
type Send = (view: unknown) => void;
/** in: playing. out: no health left, watching until the next game. watch: came while a game was on, plays from the next one. */
type State = "in" | "out" | "watch";
/** What a question came to. shot: whoever scored less than the best lost health. even: all scored the same. miss: nobody was right. Only "shot" hurts. */
type Outcome = "shot" | "even" | "miss";
type Player = { id: string; key: string; name: string; state: State; hp: number; hpWas: number; pts: number; sum: number; streak: number; fell: number; pick: number; left: number; owner?: boolean; streams: Set<Send>; back?: NodeJS.Timeout };
type Phase = "lobby" | "count" | "ask" | "reveal" | "play" | "end";
export type Room = { code: string; mode: Mode; game?: Cards; round: { kind: Outcome; best: string[] } | null; over: boolean; line: number; pulse?: NodeJS.Timeout; full?: NodeJS.Timeout; host: string; owner: string; picks: Pick[]; n: number; secs: number; phase: Phase; qs: Question[]; at: number; idle: number; ends: number; players: Map<string, Player>; total: number; timer?: NodeJS.Timeout; away?: NodeJS.Timeout; made: number; used: number };

const store = globalThis as unknown as { hubBattles?: Map<string, Room> };
const rooms = (store.hubBattles ??= new Map<string, Room>());
const MAX_ROOMS = 150, MAX_STREAMS = 3, IDLE = 10 * 60_000, LIFE = 4 * 3600_000, COUNT = 3800, REVEAL = 17_000, VOLLEY = 4000, FINISH = 11_000, HOST_AWAY = 10_000, BACK = 5000;
/** Like GeoGuessr: everyone starts with the same health, and each question costs you what you scored less than the best, times a number that grows.
    A duel has no last question: it goes on until one of the two has no health left, or nobody answered ASLEEP questions in a row. */
export const HEALTH = 6000, RIGHT = 1000, SPEED = 1000, CALM = 3, ASLEEP = 3;
export const times = (at: number): number => 1 + 0.5 * Math.max(0, at + 1 - CALM);
/** How many last words the winner can choose from: LINES in public/features/battle/battle.js. */
const LAST_WORDS = 12;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/* ---------- questions ---------- */
type Maker = { quick: (q: unknown) => Mcq[] };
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
/** A question as multiple choice, in every way that is quick enough for a game. Some have none. */
function forms(q: unknown): Mcq[] { try { return run<Maker>("features/quiz/quiz-mcq.js", "QuizMCQ").quick(q); } catch { return []; } }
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
  const p: Player = { id: randomBytes(5).toString("hex"), key: randomBytes(18).toString("base64url"), name, state: r.phase === "lobby" ? "in" : "watch", hp: HEALTH, hpWas: HEALTH, pts: 0, sum: 0, streak: 0, fell: -1, pick: -1, left: 0, streams: new Set() };
  r.players.set(p.id, p); r.used = Date.now(); soon(r);
  return p;
}
export function create(owner: string, mode: Mode, picks: Pick[], n: number, secs: number, name: string): { room: Room; me: Player } | null {
  sweep();
  if (rooms.size >= MAX_ROOMS) return null;
  let code = ""; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (rooms.has(code));
  const now = Date.now();
  const room: Room = { code, mode, round: null, over: false, line: 0, host: "", owner, picks, n, secs, phase: "lobby", qs: [], at: 0, idle: 0, ends: 0, total: 0, players: new Map(), made: now, used: now };
  rooms.set(code, room);
  const me = join(room, name)!; room.host = me.id; me.owner = true; // the lessons are theirs, so only they get links into them
  return { room, me };
}
export function leave(r: Room, p: Player): void {
  r.players.delete(p.id);
  for (const s of p.streams) s(null);
  if (r.phase === "play" && r.players.size) r.game?.leave(p.id);
  if (!r.players.size) return drop(r);
  if (r.host === p.id) r.host = (online(r)[0] ?? [...r.players.values()][0]).id;
  if ((r.phase === "count" || r.phase === "ask") && standing(r).length < 2) return finish(r);
  if (r.phase === "reveal") r.over ||= standing(r).length < 2;
  if (!settle(r)) soon(r);
}

/* ---------- the game ---------- */
const standing = (r: Room) => [...r.players.values()].filter((p) => p.state === "in");
/** From first to last: who still stands by health, then the fallen, the last to fall first. Equal ones share a place. */
const better = (a: Player, b: Player): number => Number(b.state === "in") - Number(a.state === "in") || b.hp - a.hp || b.fell - a.fell || (a.state === "in" ? 0 : b.sum - a.sum);
/** Last Hand keeps its own order. */
const rank = (r: Room) => (r.mode === "cards" && r.game ? (a: Player, b: Player) => r.game!.order(a.id, b.id) : better);
const played = (r: Room) => [...r.players.values()].filter((p) => p.state !== "watch");
const winners = (r: Room): Player[] => { const by = rank(r), all = played(r).sort(by); return all.filter((p) => !by(all[0], p)); };
function later(r: Room, ms: number, fn: () => void): void {
  clearTimeout(r.timer); r.ends = Date.now() + ms; r.total = ms; r.timer = setTimeout(fn, ms); r.timer.unref();
}
/** Whoever is here plays; a seat whose page is closed only watches. False when that leaves nobody to play against. */
export function start(r: Room): boolean {
  const here = [...r.players.values()].filter((p) => p.streams.size || p.back); if (here.length < (r.mode === "cards" ? MIN : 2)) return false;
  r.qs = draw(r.owner, r.picks, r.mode === "duel" ? 60 : r.n); r.at = -1; r.idle = 0; r.round = null; r.over = false; r.line = randomInt(LAST_WORDS);
  for (const p of r.players.values()) { p.state = here.includes(p) ? "in" : "watch"; p.hp = p.hpWas = HEALTH; p.pts = p.sum = p.streak = 0; p.fell = p.pick = -1; }
  if (r.mode === "cards") return play(r, here);
  r.used = Date.now(); r.phase = "count"; later(r, COUNT, () => next(r)); tell(r); return true;
}
/** The questions never run out: when all of them were asked, they come again in another order. */
function play(r: Room, here: Player[]): boolean {
  const more = () => { if (!r.qs.length) r.qs = draw(r.owner, r.picks, 60); return r.qs.length; }; r.qs = []; if (!more()) return false;
  const here_ = (id: string) => { const p = r.players.get(id); return !!p && (p.streams.size > 0 || !!p.back); };
  const game = new Cards({ pull: () => { more(); return r.qs.pop()!; }, here: here_, rand: randomInt, timer: (ms, fn) => later(r, ms, fn), end: () => { for (const p of played(r)) p.state = game.seats.get(p.id)?.alive ? "in" : "out"; finish(r); }, tell: (ids) => { r.used = Date.now(); if (ids) for (const id of new Set([...ids, ...watching(r, ids)])) { const p = r.players.get(id); if (p) send(r, p); } else tell(r); } }, here.map((p) => p.id), r.secs, r.n);
  r.game = game; r.phase = "play"; game.start(); return true;
}
/** Those who are out, or came late, see what happens at the table they are at. */
const watching = (r: Room, ids: string[]): string[] => { const g = r.game!, t = g.seats.get(ids[0])?.table ?? 0; return [...r.players.keys()].filter((id) => !g.seats.get(id)?.alive && (g.seats.get(id)?.table ?? 0) === t); };
function finish(r: Room): void { clearTimeout(r.timer); r.phase = "end"; r.over = true; r.round = null; r.used = Date.now(); tell(r); }
export function next(r: Room): void {
  if (r.mode === "duel" && r.at + 1 >= r.qs.length && r.qs.length) r.qs.push(...draw(r.owner, r.picks, 60)); // all of them were asked: again, in another order
  if (r.over || r.at + 1 >= r.qs.length || (r.mode === "duel" && r.idle >= ASLEEP)) return finish(r);
  r.at++; r.used = Date.now(); r.round = null;
  for (const p of r.players.values()) { p.pick = -1; p.pts = 0; p.left = 0; p.hpWas = p.hp; }
  r.phase = "ask"; later(r, r.secs * 1000, () => reveal(r)); tell(r);
}
function reveal(r: Room): void {
  if (r.phase !== "ask") return;
  const q = r.qs[r.at], up = standing(r);
  // in tens, so two people who answer in the same blink are even
  for (const p of up) { const right = p.pick === q.a; p.pts = right ? RIGHT + 10 * Math.round((SPEED * p.left) / (r.secs * 10_000)) : 0; p.sum += p.pts; p.streak = right ? p.streak + 1 : 0; }
  r.idle = up.some((p) => p.pick >= 0) ? 0 : r.idle + 1;
  const top = Math.max(0, ...up.map((p) => p.pts));
  for (const p of up) { p.hpWas = p.hp; p.hp = Math.max(0, p.hp - Math.round((top - p.pts) * times(r.at))); if (!p.hp) { p.state = "out"; p.fell = r.at; } }
  const kind: Outcome = !top ? "miss" : up.every((p) => p.pts === top) ? "even" : "shot";
  r.round = { kind, best: top ? up.filter((p) => p.pts === top).map((p) => p.id) : [] }; r.over = standing(r).length < 2;
  r.phase = "reveal"; later(r, REVEAL + (r.over ? FINISH : r.mode === "multi" ? VOLLEY : 0), () => next(r)); tell(r);
}
/** The question is over once everyone who still plays has answered. The fallen and the watchers are not waited for. */
function settle(r: Room): boolean {
  if (r.phase === "play") { r.game?.check(); return true; }
  const on = standing(r).filter((p) => p.streams.size || p.back);
  if (r.phase !== "ask" || !on.length || on.some((p) => p.pick < 0)) return false;
  reveal(r); return true;
}
export function answer(r: Room, p: Player, at: number, pick: number): boolean {
  if (r.phase === "play") return !!r.game?.answer(p.id, at, pick);
  if (r.phase !== "ask" || p.state !== "in" || at !== r.at || p.pick >= 0 || !Number.isInteger(pick) || pick < 0 || pick >= r.qs[r.at].opts.length) return false;
  p.pick = pick; p.left = Math.max(0, r.ends - Date.now()); r.used = Date.now();
  if (!settle(r)) { if (r.mode === "duel") tell(r); else { send(r, p); tick(r); } }
  return true;
}

/** What only Last Hand has: a card to take, leave or throw back, and the person a 21 picks. */
export const choose = (r: Room, p: Player, at: number, k: number): boolean => r.phase === "play" && !!r.game?.choose(p.id, at, k);
export const target = (r: Room, p: Player, at: number, who: string): boolean => r.phase === "play" && !!r.game?.target(p.id, at, who);

/* ---------- what each player sees ---------- */
function view(r: Room, me: Player): unknown {
  const q = r.phase === "ask" || r.phase === "reveal" ? r.qs[r.at] : null, shown = r.phase === "reveal", all = [...r.players.values()], on = standing(r).filter((p) => p.streams.size), game = played(r), by = rank(r), cards = r.mode === "cards", life = (p: Player) => (cards ? r.game?.seats.get(p.id)?.lives ?? LIVES : p.hp);
  return {
    code: r.code, mode: r.mode, seats: SEATS[r.mode], phase: r.phase, subjects: r.picks.map((s) => s.name), n: r.mode === "duel" ? 0 : r.phase === "lobby" || cards ? r.n : r.qs.length, secs: r.secs, full: cards ? LIVES : HEALTH, need: cards ? MIN : 2, ...(r.phase === "play" ? { game: r.game!.view(me.id) } : {}),
    at: r.at, left: q || r.phase === "count" ? Math.max(0, r.ends - Date.now()) : 0, total: r.total, times: times(Math.max(0, r.at)), me: me.id, host: r.host === me.id,
    round: shown ? r.round : null, over: r.over, win: r.over || r.phase === "end" ? winners(r).map((p) => p.id) : [], line: r.line,
    in: on.filter((p) => p.pick >= 0).length, of: on.length,
    // always in the order they joined: that is where they stand in the circle
    players: all.map((p) => ({ id: p.id, name: p.name, state: p.state, on: p.streams.size > 0, hp: life(p), hpWas: cards ? life(p) : p.hpWas, host: p.id === r.host, streak: p.streak, pts: shown ? p.pts : 0, place: p.state === "watch" ? 0 : 1 + game.filter((x) => by(x, p) < 0).length })),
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
    const on = standing(r).filter((p) => p.streams.size), v = { tick: [r.at, on.filter((p) => p.pick >= 0).length, on.length] }; for (const p of online(r)) for (const s of [...p.streams]) s(v);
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
