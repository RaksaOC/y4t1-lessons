/* Class battle: friends join with a code and answer the same questions at the same time.
   A game lives in memory only and is gone soon after the last player leaves. The questions come from this site's own quiz files,
   never from a player, because they are shown as HTML on everyone's screen. */
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

export const SUBJECTS: Record<string, { name: string; group: string }> = {
  quantum: { name: "Quantum Computing", group: "Year 4" },
  ir: { name: "Information Retrieval", group: "Year 4" },
  ml: { name: "Machine Learning", group: "Year 4" },
  devops: { name: "DevOps", group: "Year 4" },
  rs: { name: "Remote Sensing and GIS", group: "Fast Track" },
  aero: { name: "Aerospace Engineering", group: "Fast Track" },
  prog: { name: "Programming for Space Science", group: "Fast Track" },
  reg: { name: "Space Operation and Regulation", group: "Fast Track" },
  sit: { name: "Satellite Integration Theory", group: "Fast Track" },
};
export const COUNTS = [5, 10, 15, 20], SECONDS = [20, 30, 45];

type Mcq = { q: string; opts: string[]; a: number; why: string };
type Question = Mcq & { src: string; href: string };
type Send = (view: unknown) => void;
type Player = { id: string; key: string; name: string; score: number; gain: number; was: number; streak: number; hp: number; hpWas: number; pick: number; left: number; foe: string; shot: "" | "hit" | "took"; streams: Set<Send>; back?: NodeJS.Timeout };
type Phase = "lobby" | "count" | "ask" | "reveal" | "end";
export type Room = { code: string; host: string; subjects: string[]; n: number; secs: number; phase: Phase; qs: Question[]; at: number; ends: number; players: Map<string, Player>; total: number; timer?: NodeJS.Timeout; away?: NodeJS.Timeout; made: number; used: number };

const store = globalThis as unknown as { hubBattles?: Map<string, Room> };
const rooms = (store.hubBattles ??= new Map<string, Room>());
const MAX_ROOMS = 150, MAX_PLAYERS = 2, MAX_STREAMS = 3, IDLE = 10 * 60_000, LIFE = 4 * 3600_000, COUNT = 3800, REVEAL = 17_000, FINISH = 8800, HOST_AWAY = 10_000, BACK = 5000;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/* ---------- questions ---------- */
type Bank = { chapters: Record<string, unknown[]> };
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
function draw(subjects: string[], n: number): Question[] {
  const maker = run<Maker>("quiz-mcq.js", "QuizMCQ");
  const pools = subjects.map((s) => {
    const bank = run<Bank>(`quizzes/${s}.js`, "QUIZ_BANK");
    return Object.entries(bank.chapters).flatMap(([ch, list]) => list.map((q) => ({ s, ch, q })));
  });
  const out: Question[] = [];
  for (let i = randomInt(pools.length); out.length < n && pools.some((p) => p.length); i++) {
    const pool = pools[i % pools.length]; if (!pool.length) continue;
    const [{ s, ch, q }] = pool.splice(randomInt(pool.length), 1), forms = maker.from(q);
    if (forms.length) out.push({ ...rnd([...forms]), src: SUBJECTS[s].name, href: `${s}.html#ch${ch}` });
  }
  return out;
}

/* ---------- rooms ---------- */
const online = (r: Room) => [...r.players.values()].filter((p) => p.streams.size);
function drop(r: Room): void {
  clearTimeout(r.timer); clearTimeout(r.away); rooms.delete(r.code);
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
  if (r.players.size >= MAX_PLAYERS) return null;
  const base = cleanName(wanted), taken = new Set([...r.players.values()].map((p) => p.name.toLowerCase()));
  let name = base; for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base} ${i}`;
  const p: Player = { id: randomBytes(5).toString("hex"), key: randomBytes(18).toString("base64url"), name, score: 0, gain: 0, was: 0, streak: 0, hp: 100, hpWas: 100, pick: -1, left: 0, foe: "", shot: "", streams: new Set() };
  r.players.set(p.id, p); r.used = Date.now(); tell(r);
  return p;
}
export function create(subjects: string[], n: number, secs: number, name: string): { room: Room; me: Player } | null {
  sweep();
  if (rooms.size >= MAX_ROOMS) return null;
  let code = ""; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (rooms.has(code));
  const now = Date.now();
  const room: Room = { code, host: "", subjects, n, secs, phase: "lobby", qs: [], at: 0, ends: 0, total: 0, players: new Map(), made: now, used: now };
  rooms.set(code, room);
  const me = join(room, name)!; room.host = me.id;
  return { room, me };
}
export function leave(r: Room, p: Player): void {
  r.players.delete(p.id);
  for (const s of p.streams) s(null);
  if (!r.players.size) return drop(r);
  if (r.host === p.id) r.host = (online(r)[0] ?? [...r.players.values()][0]).id;
  if (!settle(r)) tell(r);
}

/* ---------- the game ---------- */
/** Who you face this question: whoever leads, or the one closest behind you when that is you. The fallen come last. */
function foeOf(r: Room, me: Player): string {
  return [...r.players.values()].filter((p) => p !== me).sort((a, b) => Number(b.hpWas > 0) - Number(a.hpWas > 0) || b.was - a.was || b.streams.size - a.streams.size || a.name.localeCompare(b.name))[0]?.id ?? "";
}
function later(r: Room, ms: number, fn: () => void): void {
  clearTimeout(r.timer); r.ends = Date.now() + ms; r.total = ms; r.timer = setTimeout(fn, ms); r.timer.unref();
}
export function start(r: Room): void {
  r.qs = draw(r.subjects, r.n); r.at = -1;
  for (const p of r.players.values()) { p.score = p.gain = p.was = p.streak = 0; p.hp = p.hpWas = 100; p.pick = -1; }
  r.used = Date.now(); r.phase = "count"; later(r, COUNT, () => next(r)); tell(r);
}
export function next(r: Room): void {
  r.at++; r.used = Date.now();
  for (const p of r.players.values()) { p.pick = -1; p.gain = 0; p.left = 0; p.shot = ""; p.hpWas = p.hp; p.was = p.score; }
  for (const p of r.players.values()) p.foe = foeOf(r, p);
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
  if (!settle(r)) tell(r);
  return true;
}

/* ---------- what each player sees ---------- */
function view(r: Room, me: Player): unknown {
  const q = r.phase === "ask" || r.phase === "reveal" ? r.qs[r.at] : null, shown = r.phase === "reveal";
  return {
    code: r.code, phase: r.phase, subjects: r.subjects.map((s) => SUBJECTS[s].name), n: r.phase === "lobby" ? r.n : r.qs.length, secs: r.secs,
    at: r.at, left: q || r.phase === "count" ? Math.max(0, r.ends - Date.now()) : 0, total: r.total, double: last(r), me: me.id, foe: r.players.has(me.foe) ? me.foe : foeOf(r, me), shot: shown ? me.shot : "", host: r.host === me.id,
    players: [...r.players.values()].map((p) => ({ id: p.id, name: p.name, score: p.score, on: p.streams.size > 0, done: p.pick >= 0, gain: shown ? p.gain : 0, was: p.was, streak: p.streak, hp: p.hp, hpWas: p.hpWas, host: p.id === r.host })),
    // the right answer leaves the server only once nobody can answer any more
    q: q && { q: q.q, opts: q.opts, src: q.src, pick: me.pick, ...(shown ? { a: q.a, why: q.why, href: q.href, counts: q.opts.map((_, i) => [...r.players.values()].filter((p) => p.pick === i).length) } : {}) },
  };
}
function tell(r: Room): void {
  for (const p of r.players.values()) if (p.streams.size) { const v = view(r, p); for (const s of [...p.streams]) s(v); }
}
export function listen(r: Room, p: Player, send: Send): (() => void) | null {
  if (p.streams.size >= MAX_STREAMS) return null;
  clearTimeout(p.back); p.back = undefined;
  p.streams.add(send); r.used = Date.now(); tell(r);
  return () => {
    if (!p.streams.delete(send) || rooms.get(r.code) !== r || !r.players.has(p.id)) return;
    r.used = Date.now();
    if (p.streams.size) return;
    if (r.host === p.id) {
      clearTimeout(r.away);
      r.away = setTimeout(() => { const o = online(r)[0], h = r.players.get(r.host); if (o && !h?.streams.size) { r.host = o.id; tell(r); } }, HOST_AWAY);
      r.away.unref();
    }
    tell(r);
    // a reload or a weak connection is back within seconds: don't end the question for that player yet
    p.back = setTimeout(() => { p.back = undefined; if (rooms.get(r.code) === r) settle(r); }, BACK);
    p.back.unref();
  };
}
