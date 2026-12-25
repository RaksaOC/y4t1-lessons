/* Last Hand, the card game of Class battle: blackjack without a dealer, for 3 to 40 people at tables of up to 6, all on one clock.
   A round is three questions. Right: see your next card and take or leave it (fast: two to choose from). Wrong: a card you cannot refuse.
   Over 21 and right: throw one card back. Then everyone shows their hand, and whoever is closest to 21 shoots those who went over, or the lowest.
   Exactly 21 also picks one person. A hit costs one of three lives unless the target answers a question first. The last two draw: first right answer wins.
   A player is only ever sent their own cards until the hands are shown. */
export type Question = { q: string; opts: string[]; a: number; why: string; src: string; href: string };
export type Card = [string, string];
type Stage = "deal" | "ask" | "act" | "flip" | "aim" | "dodge" | "shot" | "cut" | "hush" | "draw" | "tense" | "drawn" | "won";
type Act = "blind" | "take" | "leave" | "drop";
type Seat = { id: string; lives: number; alive: boolean; table: number; hand: Card[]; pick: number; fast: boolean; quick: number; offer: Card[] | null; drop: boolean; act: Act | null; gone: number; missed: Question[]; dq: Question | null; dpick: number; fate: "hit" | "dodge" | null; fell: number };
type Table = { ids: string[]; deck: Card[]; gun: string; hits: string[]; aim: boolean };
/** What the game needs from the room it is played in. */
export type Io = { pull: () => Question; here: (id: string) => boolean; tell: (ids?: string[]) => void; timer: (ms: number, fn: () => void) => void; end: () => void; rand: (n: number) => number };

export const LIVES = 3, SIZE = 6, TURNS = 3, MIN = 3;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], SUITS = ["star", "moon", "planet", "rocket"];
const DEAL = 3000, CHOOSE = 10_500, BLIND = 5600, AIM = 8500, STARE = 1700, HUSH = 2600, TELL = 3200, CUT = 6000, TRIES = 3;
export function total(hand: Card[]): number {
  let t = 0, aces = 0; for (const [n] of hand) { t += n === "A" ? 11 : "JQK".includes(n) ? 10 : Number(n); if (n === "A") aces++; }
  while (t > 21 && aces--) t -= 10; return t;
}

export class Cards {
  stage: Stage = "deal"; sid = 0; round = 0; turn = 0; tables: Table[] = []; seats = new Map<string, Seat>(); q: Question | null = null; over = false; began = 0; ends = 0; length = 0; private tries = 0; private falls = 0; private pair: string[] = [];
  constructor(private io: Io, ids: string[], private secs: number, readonly rounds: number) {
    for (const id of ids) this.seats.set(id, { id, lives: LIVES, alive: true, table: 0, hand: [], pick: -1, fast: false, quick: 0, offer: null, drop: false, act: null, gone: -1, missed: [], dq: null, dpick: -1, fate: null, fell: 0 });
  }
  /* ---- the clock */
  private go(stage: Stage, ms: number, then: () => void): void { this.stage = stage; this.sid++; this.began = Date.now(); this.wait(ms, then); this.io.tell(); }
  private wait(ms: number, then: () => void): void { this.length = ms; this.ends = Date.now() + ms; const sid = this.sid; this.io.timer(ms, () => { if (sid === this.sid && !this.over) then(); }); }
  private up(): Seat[] { return [...this.seats.values()].filter((s) => s.alive); }
  private at(t: Table): Seat[] { return t.ids.map((id) => this.seats.get(id)!).filter((s) => s?.alive); }
  private finish(): void { if (this.over) return; this.over = true; this.io.end(); }
  private shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = this.io.rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---- a round */
  start(): void { this.deal(); }
  /** Tables stay together until there are too many of them, or one is nearly empty. */
  private seat(): void {
    const up = this.up(), want = Math.max(1, Math.ceil(up.length / SIZE)), now = this.tables.map((t) => this.at(t).map((s) => s.id)).filter((ids) => ids.length);
    let ids = now; if (now.length !== want || (want > 1 && now.some((t) => t.length < MIN))) { const line = now.length ? now.flat() : this.shuffle(up.map((s) => s.id)); ids = Array.from({ length: want }, () => []); line.forEach((id, i) => ids[i % want].push(id)); }
    this.tables = ids.map((l) => ({ ids: l, deck: this.shuffle(SUITS.flatMap((s) => RANKS.map((n): Card => [n, s]))), gun: "", hits: [], aim: false }));
    this.tables.forEach((t, i) => t.ids.forEach((id) => { this.seats.get(id)!.table = i; })); for (const s of this.seats.values()) if (!s.alive && s.table >= this.tables.length) s.table = 0;
  }
  private card(s: Seat): Card { return this.tables[s.table].deck.pop()!; }
  private deal(): void {
    this.round++; this.seat(); for (const s of this.up()) { s.hand = [this.card(s), this.card(s)]; s.quick = 0; this.clear(s); s.fate = null; s.dq = null; }
    this.go("deal", DEAL, () => this.ask(0));
  }
  private clear(s: Seat): void { s.pick = -1; s.fast = false; s.offer = null; s.drop = false; s.act = null; s.gone = -1; }
  /** Each round is faster than the one before, down to three fifths of the time. */
  time(): number { return Math.round(this.secs * 1000 * Math.max(0.6, 1 - 0.2 * (this.round - 1))); }
  private best(a: Seat, b: Seat): number { return b.lives - a.lives || Number(total(a.hand) > 21) - Number(total(b.hand) > 21) || total(b.hand) - total(a.hand) || b.quick - a.quick; }
  /** With at most one page still open there is nobody left to play against, and that one wins. */
  private alone(): boolean { const up = this.up(), here = up.filter((s) => this.io.here(s.id)); if (here.length > 1) return false; const w = here[0] ?? up.sort(this.best)[0]; for (const s of up) if (s !== w) this.fall(s); this.won(); return true; }
  private ask(n: number): void { if (this.alone()) return; this.turn = n; this.q = this.io.pull(); for (const s of this.up()) this.clear(s); this.go("ask", this.time(), () => this.act()); }
  private act(): void {
    const q = this.q!, up = this.up();
    for (const s of up) {
      if (s.pick !== q.a) { s.missed.push(q); s.hand.push(this.card(s)); s.act = "blind"; }
      else if (total(s.hand) > 21) s.drop = true;
      else s.offer = s.fast ? [this.card(s), this.card(s)] : [this.card(s)];
    }
    this.go("act", CHOOSE, () => this.turned()); this.check();
  }
  private turned(): void { for (const s of this.up()) { if (s.offer) this.tables[s.table].deck.unshift(...s.offer); if (s.offer || s.drop) s.act = "leave"; s.offer = null; s.drop = false; } if (this.turn + 1 < TURNS) this.ask(this.turn + 1); else this.flip(); }
  private flip(): void {
    for (const t of this.tables) {
      const all = this.at(t), fine = all.filter((s) => total(s.hand) <= 21).sort((a, b) => total(b.hand) - total(a.hand) || b.quick - a.quick), gun = fine[0]; t.gun = ""; t.hits = []; t.aim = false; if (!gun) continue;
      t.gun = gun.id; t.hits = all.filter((s) => total(s.hand) > 21).map((s) => s.id);
      if (total(gun.hand) === 21 && fine.length > 1 && this.io.here(gun.id)) t.aim = true; else if (!t.hits.length && fine.length > 1) t.hits = [fine[fine.length - 1].id];
    }
    this.go("flip", 3900 + 1000 * Math.max(...this.tables.map((t) => this.at(t).length)), () => (this.tables.some((t) => t.aim) ? this.go("aim", AIM, () => this.aimed()) : this.dodge()));
  }
  private aimed(): void {
    for (const t of this.tables) if (t.aim) { t.aim = false; if (!t.hits.length) { const low = this.at(t).filter((s) => s.id !== t.gun).sort((a, b) => total(a.hand) - total(b.hand))[0]; if (low) t.hits = [low.id]; } }
    this.dodge();
  }
  private hit(): Seat[] { return this.tables.flatMap((t) => t.hits.map((id) => this.seats.get(id)!)).filter((s) => s?.alive); }
  private dodge(): void {
    const hit = this.hit(); if (!hit.length) return this.again(); let fresh: Question | null = null;
    for (const s of hit) { s.dq = s.missed.pop() ?? (fresh ??= this.io.pull()); s.dpick = -1; s.fate = null; }
    this.go("dodge", STARE + Math.round((this.secs * 1000 * 2) / 3), () => this.shot());
  }
  private shot(): void {
    let most = 1; for (const t of this.tables) most = Math.max(most, t.hits.length);
    for (const s of this.hit()) { if (s.dpick === s.dq!.a) s.fate = "dodge"; else { s.fate = "hit"; s.missed.unshift(s.dq!); if (!--s.lives) this.fall(s); } }
    this.go("shot", 1500 + 2900 * most + TELL, () => this.again());
  }
  private fall(s: Seat): void { s.alive = false; s.lives = 0; s.fell = ++this.falls; }
  private again(): void {
    /* whoever closed the page during the round is out */
    if (this.alone()) return; for (const s of this.up()) if (!this.io.here(s.id)) this.fall(s);
    const up = this.up(); if (up.length > 2 && this.round < this.rounds) return this.deal();
    /* the rounds are over: the two with the most lives left draw */
    const line = up.sort(this.best), two = line.slice(0, 2).map((s) => s.id); for (const s of line.slice(2).reverse()) this.fall(s);
    this.pair = two; if (line.length > 2) this.go("cut", CUT, () => this.last(two)); else this.last(two);
  }

  /* ---- the last two */
  private last(two: string[]): void {
    for (const s of this.seats.values()) { s.table = 0; s.hand = []; } this.tables = [{ ids: two, deck: [], gun: "", hits: [], aim: false }]; this.tries = 0; this.hush();
  }
  private hush(): void { this.q = null; for (const s of this.up()) { this.clear(s); s.fate = null; } this.go("hush", HUSH, () => { this.q = this.io.pull(); this.go("draw", this.secs * 1000, () => this.tense()); }); }
  private tense(): void { if (++this.tries >= TRIES) { const [a, b] = this.up().sort((x, y) => y.lives - x.lives || y.quick - x.quick); return a && b ? this.drew(a, b) : this.finish(); } this.go("tense", 4200, () => this.hush()); }
  private drew(gun: Seat, out: Seat): void { const t = this.tables[0]; t.gun = gun.id; t.hits = [out.id]; out.fate = "hit"; out.lives = 0; this.fall(out); this.go("drawn", 5200, () => this.won()); }
  private won(): void { const w = this.up()[0]; if (!w) return this.finish(); for (const s of this.seats.values()) s.table = w.table; const t = this.tables[w.table]; t.gun = w.id; t.hits = []; this.go("won", 7000, () => this.finish()); }

  /* ---- what players do. Each says which moment it was meant for, so a late click never lands in the next one */
  answer(id: string, sid: number, pick: number): boolean {
    const s = this.seats.get(id); if (!s || sid !== this.sid || !Number.isInteger(pick) || pick < 0) return false; const left = Math.max(0, this.ends - Date.now());
    if (this.stage === "dodge") { if (!s.alive || !s.dq || s.dpick >= 0 || pick >= s.dq.opts.length || !this.tables[s.table].hits.includes(id)) return false; s.dpick = pick; this.io.tell([id]); this.check(); return true; }
    if (!s.alive || s.pick >= 0 || !this.q || pick >= this.q.opts.length) return false;
    if (this.stage === "ask") { s.pick = pick; s.quick += pick === this.q.a ? left / this.length : 0; s.fast = left / this.length > 0.6; this.io.tell(this.tables[s.table].ids); this.check(); return true; }
    if (this.stage === "draw") { s.pick = pick; const other = this.up().find((x) => x !== s); if (pick === this.q.a && other) this.drew(s, other); else { this.io.tell(); this.check(); } return true; }
    return false;
  }
  choose(id: string, sid: number, k: number): boolean {
    const s = this.seats.get(id); if (!s?.alive || sid !== this.sid || this.stage !== "act" || !Number.isInteger(k) || k < -1) return false; const t = this.tables[s.table];
    if (s.offer) { if (k >= s.offer.length) return false; if (k >= 0) s.hand.push(...s.offer.splice(k, 1)); t.deck.unshift(...s.offer); s.act = k < 0 ? "leave" : "take"; }
    else if (s.drop) { if (k >= s.hand.length) return false; if (k >= 0) t.deck.unshift(...s.hand.splice(k, 1)); s.gone = k; s.act = k < 0 ? "leave" : "drop"; } else return false;
    s.offer = null; s.drop = false; this.io.tell(t.ids); this.check(); return true;
  }
  target(id: string, sid: number, who: string): boolean {
    const s = this.seats.get(id), t = s && this.tables[s.table]; if (!s || !t || sid !== this.sid || this.stage !== "aim" || !t.aim || t.gun !== id || who === id || t.hits.includes(who) || !this.at(t).some((x) => x.id === who)) return false;
    t.hits.push(who); t.aim = false; this.io.tell(t.ids); this.check(); return true;
  }
  /** Goes on early once nobody is left to wait for. Those whose page is closed are not waited for. */
  check(): void {
    if (this.over) return; const up = this.up().filter((s) => this.io.here(s.id)), now = Date.now();
    if (this.stage === "ask") { if (up.length && up.every((s) => s.pick >= 0)) this.act(); }
    else if (this.stage === "act") { if (up.some((s) => s.offer || s.drop)) return; const end = Math.max(now + 1700, this.began + (this.up().some((s) => s.act === "blind") ? BLIND : 3200)); if (end < this.ends - 50) this.wait(end - now, () => this.turned()); }
    else if (this.stage === "aim") { if (this.tables.every((t) => !t.aim || !this.io.here(t.gun))) { this.sid++; this.aimed(); } }
    else if (this.stage === "dodge") { if (this.hit().every((s) => s.dpick >= 0 || !this.io.here(s.id))) { const end = Math.max(now + 700, this.began + STARE + 1500); if (end < this.ends - 50) this.wait(end - now, () => this.shot()); } }
    else if (this.stage === "draw") { if (up.length && up.every((s) => s.pick >= 0)) this.tense(); }
  }
  leave(id: string): void {
    const s = this.seats.get(id); if (!s) return; const was = s.alive, t = this.tables[s.table]; if (was) this.fall(s); this.seats.delete(id); if (!was || !t) return;
    t.ids = t.ids.filter((x) => x !== id); t.hits = t.gun === id ? [] : t.hits.filter((x) => x !== id); if (t.gun === id) { t.gun = ""; t.aim = false; }
    if (this.up().length < 2 && this.stage !== "drawn" && this.stage !== "won") this.won(); else { this.io.tell(); this.check(); }
  }
  /** From first to last. */
  order(a: string, b: string): number { const x = this.seats.get(a), y = this.seats.get(b); if (!x || !y) return Number(!x) - Number(!y); return Number(y.alive) - Number(x.alive) || (x.alive ? y.lives - x.lives : y.fell - x.fell); }

  /* ---- what one person may know */
  view(id: string): unknown {
    const me = this.seats.get(id), i = me ? me.table : 0, t = this.tables[i], open = ["flip", "aim", "dodge", "shot"].includes(this.stage), solved = this.stage === "act" || this.stage === "tense" || this.stage === "drawn";
    const show = (q: Question, pick: number, done: boolean) => ({ q: q.q, opts: q.opts, src: q.src, pick, ...(done ? { a: q.a, why: q.why } : {}) }), mark = !!me && !!t?.hits.includes(id);
    return {
      stage: this.stage, sid: this.sid, left: Math.max(0, this.ends - Date.now()), total: this.length, past: Date.now() - this.began, round: this.round, rounds: this.rounds, turn: this.turn, table: i + 1, tables: this.tables.length, stare: STARE, tell: TELL, pair: this.stage === "cut" ? this.pair : [],
      gun: open || this.stage === "drawn" || this.stage === "won" ? t?.gun ?? "" : "", hits: open || this.stage === "drawn" ? t?.hits ?? [] : [], aim: this.stage === "aim" && !!t?.aim,
      seats: (t?.ids ?? []).map((x) => this.seats.get(x)!).filter(Boolean).map((s) => ({ id: s.id, lives: s.lives, alive: s.alive, n: s.hand.length, set: this.stage === "dodge" ? s.dpick >= 0 : s.pick >= 0, act: this.stage === "act" ? s.act : null, fate: this.stage === "shot" || this.stage === "drawn" ? s.fate : null, ...(open || s.id === id ? { hand: s.hand } : {}) })),
      me: me && me.alive ? { offer: me.offer, drop: me.drop, right: this.stage === "act" ? me.act !== "blind" : null } : null,
      q: this.stage === "dodge" || this.stage === "shot" ? (mark && me!.dq ? show(me!.dq, me!.dpick, this.stage === "shot") : null) : this.q && ["ask", "act", "draw", "tense", "drawn"].includes(this.stage) ? show(this.q, me?.pick ?? -1, solved) : null,
    };
  }
}
