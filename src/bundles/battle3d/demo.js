/* Class battle on the landing page: the real game (public/features/battle/battle.js draws it) with nobody on a server. This is the small room it
   plays in: the questions, the other players, and the same messages src/server/battle/battle.ts sends. Last Hand runs on the server's own rules. */
import { Cards, LIVES, total } from "../../server/battle/cards.ts";

const HEALTH = 6000, SECS = 20, PACE = 15, ROUNDS = 3, COUNT = 3800;
const times = (at) => 1 + 0.5 * Math.max(0, at - 2), rand = (n) => Math.floor(Math.random() * n), some = (p) => Math.random() < p;
const Q = [
  ["Which planet spins on its side?", ["Uranus", "Mars", "Venus", "Neptune"], "Something big probably knocked it over."],
  ["How many bones does a shark have?", ["None", "About 90", "206", "Over 400"], "Its skeleton is cartilage."],
  ["What does honey do after 100 years in a jar?", ["Stays good to eat", "Turns to vinegar", "Grows mould", "Dries to dust"], "It holds too little water for anything to grow."],
  ["Which capital is closest to the North Pole?", ["Reykjavik", "Oslo", "Helsinki", "Tallinn"], "It is at 64° north."],
  ["What is a group of crows called?", ["A murder", "A parade", "A choir", "A council"], ""],
  ["Which metal is liquid at room temperature?", ["Mercury", "Tin", "Zinc", "Lead"], "It only freezes at −39 °C."],
  ["Which ocean is the smallest?", ["Arctic", "Indian", "Atlantic", "Southern"], ""],
  ["Which animal cannot jump?", ["Elephant", "Goat", "Kangaroo", "Rabbit"], "At least one foot always stays on the ground."],
  ["Which of these is a fruit?", ["Tomato", "Potato", "Carrot", "Celery"], "It grows from a flower and holds the seeds."],
  ["Where is the smallest bone in your body?", ["Your ear", "Your nose", "Your toe", "Your wrist"], "The stirrup is about 3 mm long."],
  ["Which planet has the shortest day?", ["Jupiter", "Earth", "Mars", "Saturn"], "It turns once in under ten hours."],
  ["What does a camel keep in its hump?", ["Fat", "Water", "Air", "Milk"], "The fat is its food for long walks."],
  ["Which came first?", ["Sharks", "Trees", "Dinosaurs", "Flowers"], "Sharks swam before there were trees."],
  ["How many hearts does an octopus have?", ["Three", "One", "Two", "Eight"], "Two feed the gills, one feeds the rest."],
  ["What colour is a polar bear’s skin?", ["Black", "White", "Pink", "Grey"], "The fur only looks white."],
  ["Which travels fastest?", ["Light", "Sound", "A rocket", "A bullet"], ""],
];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const draw = () => shuffle(Q.slice()).map(([q, o, why]) => { const opts = shuffle(o.slice()); return { q, opts, a: opts.indexOf(o[0]), why, src: "Odd facts", href: "" }; });

/** A room for one person and some made-up ones. hear(view) gets every message; act(what, extra) is what the page would send. */
export function room(mode, hear) {
  const cards = mode === "cards", names = cards ? ["You", "Lin", "Maya", "Dara"] : ["You", "Lin"], P = names.map((name, i) => ({ id: "p" + i, name, state: "in", hp: HEALTH, hpWas: HEALTH, pts: 0, sum: 0, streak: 0, pick: -1, left: 0, fell: -1 })), me = P[0], bots = P.slice(1);
  let phase = "count", qs = [], at = -1, ends = 0, all = 0, timer = 0, round = null, over = false, line = 0, game = null, dead = false, minds = [], thought = -1;
  const later = (ms, f) => { clearTimeout(timer); all = ms; ends = Date.now() + ms; timer = setTimeout(() => { if (!dead) f(); }, ms); }, mind = (ms, f) => minds.push(setTimeout(() => { if (!dead) f(); }, ms)), up = () => P.filter((p) => p.state === "in");
  const by = (a, b) => (game ? game.order(a.id, b.id) : Number(b.state === "in") - Number(a.state === "in") || b.hp - a.hp || b.fell - a.fell);
  const life = (p) => (cards ? game?.seats.get(p.id)?.lives ?? LIVES : p.hp), winners = () => { const l = P.slice().sort(by); return l.filter((p) => !by(l[0], p)).map((p) => p.id); };
  function view() {
    const q = phase === "ask" || phase === "reveal" ? qs[at] : null, shown = phase === "reveal", on = up();
    return { code: "", mode, seats: 0, phase, subjects: [], n: cards ? ROUNDS : 0, secs: cards ? PACE : SECS, full: cards ? LIVES : HEALTH, need: 2, ...(phase === "play" ? { game: structuredClone(game.view(me.id)) } : {}), at, left: q || phase === "count" ? Math.max(0, ends - Date.now()) : 0, total: all, times: times(Math.max(0, at)), me: me.id, host: true, round: shown ? round : null, over, win: over || phase === "end" ? winners() : [], line,
      in: on.filter((p) => p.pick >= 0).length, of: on.length, players: P.map((p) => ({ id: p.id, name: p.name, state: p.state, on: true, hp: life(p), hpWas: cards ? life(p) : p.hpWas, host: p === me, streak: p.streak, pts: shown ? p.pts : 0, place: 1 + P.filter((x) => by(x, p) < 0).length })),
      q: q && { q: q.q, opts: q.opts.slice(), src: q.src, pick: me.pick, ...(shown ? { a: q.a, why: q.why, href: "", counts: q.opts.map((_, i) => P.filter((p) => p.pick === i).length) } : {}) } };
  }
  const tell = () => { if (!dead) hear(view()); };

  /* ---- the duel */
  function next() {
    if (at + 1 >= qs.length) qs.push(...draw()); if (over) { phase = "end"; over = true; round = null; clearTimeout(timer); return tell(); }
    at++; round = null; minds.forEach(clearTimeout); minds = []; for (const p of P) { p.pick = -1; p.pts = p.left = 0; p.hpWas = p.hp; } phase = "ask"; later(SECS * 1000, reveal); tell(); const q = qs[at];
    for (const b of bots) mind(4500 + rand(7500), () => { if (phase === "ask") pick(b, some(0.62) ? q.a : (q.a + 1 + rand(q.opts.length - 1)) % q.opts.length); });
  }
  function pick(p, i) { if (phase !== "ask" || p.state !== "in" || p.pick >= 0 || !(i >= 0 && i < qs[at].opts.length)) return; p.pick = i; p.left = Math.max(0, ends - Date.now()); if (up().every((x) => x.pick >= 0)) reveal(); else tell(); }
  function reveal() {
    if (phase !== "ask") return; const q = qs[at], on = up(); for (const p of on) { const ok = p.pick === q.a; p.pts = ok ? 1000 + 10 * Math.round((1000 * p.left) / (SECS * 10000)) : 0; p.sum += p.pts; p.streak = ok ? p.streak + 1 : 0; }
    const top = Math.max(0, ...on.map((p) => p.pts)); for (const p of on) { p.hpWas = p.hp; p.hp = Math.max(0, p.hp - Math.round((top - p.pts) * times(at))); if (!p.hp) { p.state = "out"; p.fell = at; } }
    round = { kind: !top ? "miss" : on.every((p) => p.pts === top) ? "even" : "shot", best: top ? on.filter((p) => p.pts === top).map((p) => p.id) : [] }; over = up().length < 2; phase = "reveal"; later(17000 + (over ? 11000 : 0), next); tell();
  }

  /* ---- Last Hand: what the others do at the table, once for each stage */
  function think() {
    if (thought === game.sid) return; thought = game.sid; const sid = game.sid, st = game.stage, go = (s, ms, f) => mind(ms, () => { if (game && !game.over && game.sid === sid) f(); });
    for (const b of bots) {
      const s = game.seats.get(b.id), wrong = (q) => (q.a + 1 + rand(q.opts.length - 1)) % q.opts.length; if (!s?.alive) continue;
      if (st === "ask" || st === "draw") go(s, st === "ask" ? 2500 + rand(6500) : 5000 + rand(5000), () => game.answer(b.id, sid, some(0.62) ? game.q.a : wrong(game.q)));
      if (st === "act") go(s, 1800 + rand(2600), () => {
        if (s.offer) { let best = -1, high = total(s.hand); s.offer.forEach((c, i) => { const t = total([...s.hand, c]); if (t <= 21 && t > high) { high = t; best = i; } }); game.choose(b.id, sid, best); }
        else if (s.drop) { let best = -1, high = 0; s.hand.forEach((_, i) => { const t = total(s.hand.filter((_, j) => j !== i)); if (t <= 21 && t > high) { high = t; best = i; } }); game.choose(b.id, sid, best < 0 ? 0 : best); }
      });
      const t = game.tables[s.table]; if (st === "aim" && t.gun === b.id) go(s, 2200 + rand(1500), () => { const l = t.ids.filter((id) => id !== b.id && !t.hits.includes(id) && game.seats.get(id)?.alive); if (l.length) game.target(b.id, sid, l[rand(l.length)]); });
      if (st === "dodge" && t.hits.includes(b.id)) go(s, 2600 + rand(3000), () => game.answer(b.id, sid, some(0.45) ? s.dq.a : wrong(s.dq)));
    }
  }
  function start() {
    minds.forEach(clearTimeout); minds = []; qs = draw(); at = -1; round = null; over = false; line = rand(12); thought = -1; for (const p of P) { p.state = "in"; p.hp = p.hpWas = HEALTH; p.pts = p.sum = p.streak = 0; p.pick = p.fell = -1; }
    if (!cards) { phase = "count"; later(COUNT, next); return tell(); }
    let left = []; const ids = P.map((p) => p.id);
    game = new Cards({ pull: () => { if (!left.length) left = draw(); return left.pop(); }, here: () => true, rand, timer: (ms, f) => later(ms, f), end: () => { for (const p of P) p.state = game.seats.get(p.id)?.alive ? "in" : "out"; clearTimeout(timer); phase = "end"; over = true; tell(); }, tell: () => { tell(); think(); } }, ids, PACE, ROUNDS);
    phase = "play"; game.start();
  }
  start();
  return {
    act(what, x) {
      if (dead) return; if (what === "start") return start(); if (what === "next" && phase === "reveal" && x.at === at) return next();
      if (what === "answer") return phase === "play" ? void game.answer(me.id, x.at, x.pick) : x.at === at ? pick(me, x.pick) : undefined;
      if (phase === "play" && what === "choose") game.choose(me.id, x.at, x.pick); if (phase === "play" && what === "target") game.target(me.id, x.at, x.who);
    },
    stop() { dead = true; clearTimeout(timer); minds.forEach(clearTimeout); },
  };
}
