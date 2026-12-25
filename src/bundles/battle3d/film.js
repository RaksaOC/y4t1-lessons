/* The shootout, filmed from behind the player's back. Two of them meet in the street; three or more stand in a circle (ring.js).
   standoff() is the wait before every reveal, finish() the last shot, idle() the picture behind the first screens. Everything depends only on the time, so any moment can be drawn again. */
import { Color, NoToneMapping, PCFShadowMap, PerspectiveCamera, PointLight, Vector3, WebGLRenderer, LinearSRGBColorSpace } from "three";
import { crowdKit, load, Man, outfit } from "./man.js";
import { RIM, Blood, Bolts, build, Bursts, Lens, Puff, RING, Stains } from "./set.js";
import { HAND, P, AIM, DOWN, FLOURISH, GRIP, HIT, KICK, KNEEL, LOW, READY, REEL, SHRUG, SWAY, back, flourish, inn, lin, mix, out, portrait, sm, track } from "./poses.js";
import { Circle } from "./ring.js";

const V = (x, y, z) => new Vector3(x, y, z), FAR = 10.5;

/* ---- the films. cam: [seconds, where, looks at, lens angle, focus distance, blur] */
const A = [[0, [-0.98, 0.8, -1.02], [0.2, 0.98, 4], 31, 1.05, 1.5], [1.1, [-0.93, 0.8, -0.96], [0.2, 0.98, 4], 30, 1.05, 1.5], [1.9, [-0.86, 0.82, -0.88], [0.22, 1.0, 4], 28, FAR + 0.8, 1.2], [2.7, [-0.84, 0.82, -0.86], [0.22, 1.0, 4], 27, FAR + 0.8, 1.2]];
const FILMS = {
  standoff: { len: 2.6, shots: [A], me: [[0, READY], [2.0, READY], [2.45, GRIP]], foe: [[0, READY], [2.6, READY]], twitch: 1 },
  won: {
    len: 5.2 + FLOURISH, flourish: 5.2, impact: 1.42, fire: 0.62, slow: [[0.5, 0.45], [1.4, 0.3], [2.6, 0.8], [3.4, 1]],
    shots: [
      [[0, [-0.72, 1.72, -1.5], [0.05, 1.42, 5], 33, 1.6, 0.9], [0.62, [-0.66, 1.7, -1.32], [0.05, 1.42, 5], 31, FAR + 1.3, 0.9], [1.4, [-0.62, 1.7, -1.24], [0.08, 1.4, 5], 29, FAR + 1.3, 0.9]],
      [[1.4, [1.25, 0.62, FAR - 2.5], [0.02, 1.22, FAR], 40, 2.75, 1.1], [2.9, [0.98, 0.52, FAR - 2.2], [0.0, 0.98, FAR], 38, 2.4, 1.1], [3.8, [0.82, 0.5, FAR - 1.95], [0.02, 0.88, FAR], 34, 2.1, 1.1]],
      [[3.8, [0.42, 0.98, FAR + 2.0], [0.02, 0.98, 4], 27, 2.0, 1.1], [4.5, [0.36, 0.96, FAR + 1.85], [0.02, 1.0, 4], 25, 2.0, 1.1], [5.2, [0.3, 0.95, FAR + 1.7], [0.0, 1.04, 4], 20, FAR + 1.7, 0.8]],
    ],
    me: [[0, GRIP], [0.14, GRIP], [0.42, AIM, back], [0.62, AIM], [0.7, KICK, out], [1.15, AIM], ...flourish(5.2, AIM)],
    foe: [[0, READY], [0.7, GRIP], [1.3, GRIP], [1.42, P(LOW, HAND)], [1.74, HIT, out], [2.35, HIT, lin], [2.85, REEL], [3.3, KNEEL, inn], [3.75, SWAY], [4.25, SWAY], [4.78, DOWN, inn], [11, DOWN]],
    draw: [0.16, 1.36], sheath: [9.45, 99], knees: 3.28, thud: 4.74, hatOf: "foe",
  },
  lost: {
    len: 5.0 + FLOURISH, flourish: 5.0, impact: 1.05, fire: 0.72, slow: [[0.4, 0.5], [1.05, 0.28], [2.3, 0.8], [3.1, 1]],
    shots: [
      [[0, [-0.6, 1.66, -0.95], [0.1, 1.36, 6], 19, 1.2, 1.2], [0.5, [-0.56, 1.65, -0.9], [0.06, 1.36, 6], 15, FAR + 0.9, 1.2], [1.02, [-0.54, 1.65, -0.86], [0.04, 1.36, 6], 13.5, FAR + 0.9, 1.2]],
      [[1.02, [0.72, 0.62, -2.4], [0.0, 1.22, 0.4], 38, 2.5, 0.9], [2.4, [0.6, 0.55, -2.55], [0.0, 1.05, 0.5], 37, 2.5, 0.9], [3.6, [0.46, 0.55, -2.5], [0.0, 0.9, 0.8], 34, 2.4, 0.9]],
      [[3.6, [2.1, 0.22, 1.5], [0.0, 0.56, 0.15], 36, 2.4, 1.1], [4.6, [1.95, 0.18, 1.35], [0.0, 0.32, 0.3], 34, 2.2, 1.1], [5.0, [1.9, 0.17, 1.3], [0.0, 0.3, 0.36], 33, 2.1, 1.1]],
    ],
    foe: [[0, GRIP], [0.2, GRIP], [0.5, AIM, back], [0.72, AIM], [0.8, KICK, out], [1.2, AIM], ...flourish(5.0, AIM)],
    me: [[0, GRIP], [0.6, GRIP], [0.98, P(LOW, HAND)], [1.05, P(LOW, HAND)], [1.4, HIT, out], [2.1, HIT, lin], [2.6, REEL], [3.1, KNEEL, inn], [3.6, SWAY], [4.0, SWAY], [4.55, DOWN, inn], [11, DOWN]],
    draw: [0.7, 0.24], sheath: [99, 9.25], knees: 3.08, thud: 4.51, hatOf: "me",
  },
  /* the shootout after a question. hit: I am quicker. took: they are */
  hit: {
    len: 3.3, impact: 1.12, fire: 0.72, slow: [[0.66, 0.6], [1.12, 0.35], [2.1, 0.8]], knees: 99, thud: 99, down: "foe", draw: [0.16, 0.95],
    shots: [
      [[0, [-0.78, 1.7, -1.55], [0.05, 1.36, 5], 33, 1.6, 0.9], [0.6, [-0.7, 1.7, -1.4], [0.05, 1.38, 5], 31, 1.6, 0.9], [1.12, [-0.66, 1.7, -1.34], [0.06, 1.38, 5], 29, FAR + 1.3, 0.9]],
      [[1.12, [1.2, 0.66, FAR - 2.6], [0.02, 1.2, FAR], 40, 2.8, 1.1], [3.3, [0.96, 0.6, FAR - 2.35], [0.0, 1.14, FAR], 37, 2.5, 1.1]],
    ],
    me: [[0, GRIP], [0.18, GRIP], [0.5, AIM, back], [0.72, AIM], [0.81, KICK, out], [1.3, AIM], [3.3, AIM]],
    foe: [[0, READY], [0.5, GRIP], [0.9, GRIP], [1.12, P(LOW, HAND)], [1.42, HIT, out], [1.95, HIT, lin], [2.6, REEL], [3.3, P(REEL, { hips: [0.03, 0.9, -0.1] })]],
  },
  took: {
    len: 3.3, impact: 1.14, fire: 0.76, slow: [[0.7, 0.6], [1.14, 0.35], [2.1, 0.8]], knees: 99, thud: 99, down: "me", draw: [0.98, 0.2],
    shots: [
      [[0, [-0.62, 1.66, -1.0], [0.1, 1.34, 6], 20, 1.2, 1.2], [0.5, [-0.58, 1.65, -0.93], [0.06, 1.34, 6], 16, FAR + 0.9, 1.2], [1.14, [-0.55, 1.65, -0.88], [0.04, 1.34, 6], 14, FAR + 0.9, 1.2]],
      [[1.14, [0.78, 0.7, -2.5], [0.0, 1.2, 0.4], 39, 2.6, 0.9], [3.3, [0.6, 0.62, -2.65], [0.0, 1.1, 0.5], 37, 2.7, 0.9]],
    ],
    foe: [[0, GRIP], [0.22, GRIP], [0.54, AIM, back], [0.76, AIM], [0.85, KICK, out], [1.3, AIM], [3.3, AIM]],
    me: [[0, GRIP], [0.9, GRIP], [1.14, P(LOW, HAND)], [1.44, HIT, out], [1.95, HIT, lin], [2.6, REEL], [3.3, P(REEL, { hips: [0.03, 0.9, -0.1] })]],
  },
  /* nobody was right: both fire, both miss */
  miss: {
    len: 3.7, both: "miss", fire: 0.78, impact: 1.3, knees: 99, thud: 99, slow: [[0.78, 0.4], [1.3, 0.8]], draw: [0.2, 0.24],
    shots: [
      [[0, [-0.95, 1.66, -2.0], [0.1, 1.3, 5], 34, 2.2, 0.9], [1.42, [-0.9, 1.62, -1.75], [0.1, 1.3, 5], 30, FAR + 1.6, 0.9]],
      [[1.42, [2.3, 1.05, FAR - 3.2], [-0.05, 1.22, FAR - 0.2], 38, 3.6, 1], [2.5, [2.1, 1.05, FAR - 3.0], [0, 1.2, FAR - 0.2], 35, 3.4, 1]],
      [[2.5, [-1.7, 1.25, 2.6], [0.05, 1.2, 0], 34, 3, 1], [3.7, [-1.55, 1.25, 2.4], [0.05, 1.2, 0], 32, 2.9, 1]],
    ],
    me: [[0, GRIP], [0.2, GRIP], [0.56, AIM, back], [0.78, AIM], [0.86, KICK, out], [1.3, P(AIM, { hips: [0.05, 0.9, 0], chest: [4, 16, -12], head: [4, -26, -10] })], [1.9, AIM], [2.3, AIM], [2.75, SHRUG], [3.3, SHRUG], [3.7, LOW]],
    foe: [[0, GRIP], [0.24, GRIP], [0.58, AIM, back], [0.78, AIM], [0.86, KICK, out], [1.3, P(AIM, { hips: [-0.05, 0.9, 0], chest: [4, 16, 12], head: [4, -26, 8] })], [1.6, AIM], [2.0, SHRUG], [3.1, SHRUG], [3.7, LOW]],
  },
  /* both right in the same blink: the two shots meet halfway */
  even: {
    len: 3.4, both: "even", fire: 0.78, impact: 1.5, knees: 99, thud: 99, slow: [[0.78, 0.4], [1.5, 0.35], [2.2, 0.8]], draw: [0.2, 0.2],
    shots: [
      [[0, [-0.95, 1.66, -2.0], [0.1, 1.3, 5], 34, 2.2, 0.9], [1.0, [-0.9, 1.62, -1.8], [0.1, 1.3, 5], 31, FAR + 1.6, 0.9]],
      [[1.0, [-4.6, 1.5, FAR / 2 - 0.8], [0, 1.25, FAR / 2], 74, 5, 0.6], [2.4, [-3.7, 1.42, FAR / 2 - 0.3], [0, 1.3, FAR / 2], 64, 4, 0.6], [3.4, [-3.6, 1.42, FAR / 2 - 0.2], [0, 1.3, FAR / 2], 63, 4, 0.6]],
    ],
    me: [[0, GRIP], [0.2, GRIP], [0.56, AIM, back], [0.78, AIM], [0.86, KICK, out], [1.3, AIM], [2.5, AIM], [3.0, LOW], [3.4, LOW]],
    foe: [[0, GRIP], [0.2, GRIP], [0.56, AIM, back], [0.78, AIM], [0.86, KICK, out], [1.3, AIM], [2.5, AIM], [3.0, LOW], [3.4, LOW]],
  },
  /* the live scene behind a question: the first frame of the standoff, for as long as it takes */
  face: { len: 1e9, shots: [], me: [[0, READY], [1, READY]], foe: [[0, READY], [1, READY]], twitch: 1 },
  idle: { len: 1e9, shots: [], me: [[0, READY], [1, READY]], foe: [[0, READY], [1, READY]], twitch: 1 },
};
export const TIMES = { standoff: FILMS.standoff.len, won: FILMS.won, lost: FILMS.lost, hit: FILMS.hit, took: FILMS.took, miss: FILMS.miss, even: FILMS.even };

let S = null, wait = null;
/* lets the page draw and answer clicks between the heavy steps */
const rest = () => new Promise((f) => setTimeout(f, 30));
export function prepare() {
  return (wait = wait || (async () => {
    const small = Math.min(innerWidth, innerHeight) < 600, kit = await load(new URL("man.bin", import.meta.url)), r = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    await rest(); const set = build(small); await rest(); const rim = () => ({ value: RIM, wound: { value: 0 }, glow: { value: new Color() } }), rims = [rim(), rim()], cam = new PerspectiveCamera(30, 2.39, 0.06, 420);
    const me = new Man(kit, outfit(0), rims[0]), foe = (await rest(), new Man(kit, outfit(1), rims[1])); foe.root.position.z = FAR; foe.root.rotation.y = Math.PI; set.scene.add(me.root, foe.root);
    const flash = new PointLight("#ffb45a", 0, 14, 1.6); set.scene.add(flash);
    const dust = new Puff(set.scene, 90, { spread: 2.2, size: 0.5, life: 3.4, tint: "#8d7468", alpha: 0.17, drag: 3 }), dust2 = new Puff(set.scene, 40, { spread: 1.2, size: 0.32, life: 2.2, tint: "#a08474", alpha: 0.3, drag: 3 }), smoke = new Puff(set.scene, 46, { spread: 0.5, size: 0.2, life: 2.8, tint: "#d9b496", alpha: 0.26, drag: 3.2, rise: 0.12 }), fire = new Puff(set.scene, 26, { spread: 1.6, size: 0.17, life: 0.13, tint: new Color(9, 5, 1.8), alpha: 1, drag: 9, glow: true }), spark = new Puff(set.scene, 40, { spread: 3.2, size: 0.018, life: 0.5, tint: new Color(8, 4, 1.2), alpha: 1, drag: 2, glow: true });
    const air = new Puff(set.scene, 160, { spread: 5, size: 0.022, life: 1e6, tint: new Color(2.6, 1.3, 0.5), alpha: 0.5, drag: 1, glow: true }); air.u.wind.value.set(0, 0, 0);
    const mist = new Puff(set.scene, 70, { spread: 1.3, size: 0.16, life: 0.8, tint: "#5c0605", alpha: 0.42, drag: 5 }), blood = new Blood(set.scene, 620);
    const bolts = new Bolts(set.scene), stains = new Stains(set.scene), hits = new Bursts(set.scene, 18, { spread: 0.7, size: 0.1, life: 0.8, tint: "#6a0808", alpha: 0.6, drag: 4, fall: 2.4 }), pops = new Bursts(set.scene, 12, { spread: 1.5, size: 0.07, life: 0.3, tint: new Color(6, 5, 4.5), alpha: 1, drag: 8, glow: true }), muzzles = new Bursts(set.scene, 9, { spread: 0.6, size: 0.2, life: 0.12, tint: new Color(7, 6, 5), alpha: 1, drag: 9, glow: true });
    const lens = new Lens(r); await rest(); lens.size(64, 64); r.setRenderTarget(lens.a); await r.compileAsync(set.scene, cam); r.setRenderTarget(null); set.look("eclipse"); await r.compileAsync(set.sky, cam, set.scene); for (const q of lens.quads()) await r.compileAsync(q, cam); await rest();
    S = { kit, rim, kits: {}, crowd: [], bolts, stains, hits, pops, muzzles, mist, blood, rims, r, set, cam, me, foe, flash, dust, dust2, smoke, fire, spark, air, lens, small, t: -1, film: null, view: [0, 1], want: [0, 1], scars: [0, 0], base: 0 }; S.ring = new Circle(S, { man: async (coarse) => new Man(await (S.kits[coarse] = S.kits[coarse] || crowdKit(kit, coarse, rest)), outfit(0), rim()), rest, hatOff, compile: (o) => r.compileAsync(o, cam, set.scene) }); return S;
  })());
}
export const ready = () => !!S;

const ease = (k) => k;
function lensAt(keys, t) { let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[i + 1], k = ease(sm((t - a[0]) / (b[0] - a[0]))), k2 = (t - a[0]) / (b[0] - a[0]), m = (x, y) => x.map((v, j) => mix(v, y[j], mix(k, k2, 0.6))); return { at: m(a[1], b[1]), to: m(a[2], b[2]), fov: mix(a[3], b[3], k), focus: mix(a[4], b[4], k), blurry: mix(a[5], b[5], k) }; }
function slowness(f, t) { const s = f.slow; if (!s) return 1; if (t < s[0][0]) return 1; for (let i = s.length - 1; i >= 0; i--) if (t >= s[i][0]) return s[i][1]; return 1; }

function figure(m, f, who, t) {
  const p = track(f[who], t), o = P(p); t += S.base || 0; const c = Math.sin(t * 1.7 + (who === "me" ? 0 : 2)) * 0.6; o.chest = [p.chest[0] + c * 0.7, p.chest[1], p.chest[2]];
  if (f.twitch && who === "me") { const w = (s) => Math.max(0, Math.sin(t * 7.3 + s) * Math.sin(t * 2.9 + s * 2)) * 13; o.cuR = [p.cuR[0] + w(0), p.cuR[1] + w(1), p.cuR[2] + w(2)]; o.faR = [p.faR[0] + 0.02 * Math.sin(t * 5), p.faR[1], p.faR[2] + 0.025 * Math.sin(t * 3.7)]; }
  const i = who === "me" ? 0 : 1, now = t - (S.base || 0), d = f.draw ? f.draw[i] : 99, s = f.sheath ? f.sheath[i] : 99, dead = f.hatOf === who && t > f.knees; const held = now >= d && now < s && !dead;
  m.hold("R", held); m.hold("L", false); if (f.sheath) m.spin("R", now >= s - 0.75 && now < s ? 3 * sm((now - s + 0.75) / 0.7) : 0);
  m.pose(o);
}
/* a hat knocked off: s seconds after the hit it is on its way, then it lies there. s below 0 puts it back on */
function hatOff(m, s) {
  if (s < 0) { if (m.hat.parent !== m.b.head) { m.b.head.add(m.hat); m.hat.position.set(0, 0, 0); m.hat.quaternion.identity(); } return; }
  if (m.hat.parent !== m.root) { m.root.updateMatrixWorld(true); m.root.attach(m.hat); m.from = m.hat.position.clone(); if (s > 5) m.from.set(0, 1.5, 0); }
  const g = 4.6, vy = 1.55, land = (vy + Math.sqrt(vy * vy + 2 * g * (m.from.y - 0.02))) / g, k = Math.min(s, land), y = m.from.y + vy * k - g * k * k / 2, roll = Math.min(1, s / land);
  m.hat.position.set(m.from.x + 0.52 * k, Math.max(y, 0.02), m.from.z - 0.95 * k); m.hat.rotation.set(-roll * Math.PI * 2, roll * 2.2, Math.sin(roll * Math.PI) * 0.9);
  if (s >= land) { const w = Math.exp(-(s - land) * 6) * Math.cos((s - land) * 18); m.hat.rotation.set(-0.12 * w, 2.2, 0.16 * w); m.hat.position.y = -0.145; }
}
function hats(f, t) { for (const who of ["me", "foe"]) { let s = -1; if (f.hatOf === who && t > f.impact + 0.03) { s = 0; for (let x = f.impact; x < t; x += 0.02) s += 0.02 * Math.min(1, slowness(f, x) * 1.25); } hatOff(S[who], s); } }
function step(f, dt, t) { const w = 1 + 0.6 * Math.sin(t * 1.3) + 0.3 * Math.sin(t * 3.7), k = Math.max(0.3, slowness(f, t)), wind = V(1.5 * w, 0.2, -2.6 * w), wf = V(-1.5 * w, 0.2, 2.6 * w); S.me.drape(dt * k, wind); S.foe.drape(dt * k, wf); }

/* moves the whole picture to time t of a film; the coat tails are worked out step by step on the way */
function seek(name, t) {
  const f = FILMS[name], H = 1 / 60;
  if (S.chain) { S.chain = false; S.film = name; S.t = 0; }
  if (S.film !== name || t < S.t) { for (const m of [S.me, S.foe]) for (const c of m.cloth) c.fresh = !(name !== "standoff" && S.film === "standoff" && t < 0.2); S.film = name; S.t = Math.max(0, t - 0.6); for (let i = 0; i < 24; i++) { figure(S.me, f, "me", S.t); figure(S.foe, f, "foe", S.t); step(f, H, S.t); } }
  let n = 0; while (S.t + H <= t && n++ < 90) { S.t += H; figure(S.me, f, "me", S.t); figure(S.foe, f, "foe", S.t); step(f, H, S.t); } if (n >= 90) S.t = t;
}
const muzzle = V(0, 0, 0);
/* how soft everything out of focus is */
const SOFT = 0.3;
function shot(name, t, over) {
  const f = FILMS[name], { cam, set } = S; S.bolts.clear(); if (f.ring) f.ring.play(t, (S.base || 0) + t); else { seek(name, t); hats(f, t); } set.scene.updateMatrixWorld(true);
  const who = f.flourish && t >= f.flourish ? (f.hatOf === "foe" ? S.me : S.foe) : null, front = who && portrait(t - f.flourish); if (front) { front.at = who.root.localToWorld(V(...front.at)).toArray(); front.to = who.root.localToWorld(V(...front.to)).toArray(); }
  const c = over || (f.ring ? f.ring.lens(t) : front) || lensAt(f.shots.find((k) => t < k[k.length - 1][0]) || f.shots[f.shots.length - 1], t); let sx = 0, sy = 0;
  const kick = (at, a, d) => { const x = t - at; if (x > 0 && x < d) { const e = a * Math.pow(1 - x / d, 2); sx += e * Math.sin(x * 71); sy += e * Math.cos(x * 93); } };
  if (f.fire) { kick(f.fire, 0.03, 0.4); if (!f.ring) { kick(f.impact, 0.045, 0.45); kick(f.knees, 0.02, 0.3); kick(f.thud, 0.05, 0.5); } } if (f.ring) for (const x of f.ring.jolts(t)) kick(...x);
  const h = 0.006; cam.position.set(c.at[0] + sx + h * Math.sin(t * 1.9), c.at[1] + sy + h * Math.sin(t * 2.7 + 1), c.at[2]); cam.up.set(0.012 * Math.sin(t * 0.8) + sx * 0.6, 1, 0); cam.lookAt(c.to[0] + sx * 0.7, c.to[1] + sy * 0.7, c.to[2]);
  /* narrow screens see less to the sides, so the lens opens up a little */
  const [y0, hh] = S.view, asp = cam.aspect / hh, wide = Math.tan(c.fov * Math.PI / 360) * Math.max(1, 1.75 / asp) / hh; cam.fov = Math.atan(wide) * 360 / Math.PI;
  /* the picture fills the whole window but is composed for the part of it that nothing covers */
  cam.setViewOffset(S.w, S.h, 0, (0.5 - y0 - hh / 2) * S.h, S.w, S.h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const far = cam.position.z > 5 || c.focus > 8, both = far && cam.position.z < 5; set.light(0, both ? 6 : cam.position.z > 5 ? FAR : 0.2, both ? 9 : 2.6); if (f.ring) set.light(RING.x, RING.z, S.ring.R + 2.6);
  const px = S.lens.h / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const p of [S.dust, S.dust2, S.smoke, S.fire, S.spark, S.air, S.mist, S.blood, S.hits, S.pops, S.muzzles]) p.u.px.value = px; if (!f.ring) { S.hits.clear(); S.pops.clear(); S.muzzles.clear(); S.stains.clear(); }
  S.air.set(4 + t * 0.12, V(cam.position.x * 0.4, 0.5, cam.position.z + (cam.getWorldDirection(V(0, 0, 0)).z > 0 ? 3 : -3)));
  S.flash.intensity = 0; [0, 1].forEach((i) => { S.rims[i].wound.value = S.scars[i] ? 0.04 + 0.1 * S.scars[i] : 0; });
  if (f.ring) { for (const p of [S.fire, S.smoke, S.spark, S.dust, S.dust2, S.mist, S.blood]) p.set(-1); f.ring.light(t); }
  else if (f.both) { for (const p of [S.fire, S.smoke, S.spark, S.dust, S.dust2, S.mist, S.blood]) p.set(-1); crossfire(f, t, name); }
  else if (f.fire) {
    const low = f.hatOf || f.down, g = low === "foe" ? S.me : S.foe, l = low === "foe" ? S.foe : S.me, sg = low === "foe" ? 1 : -1, x = t - f.fire;
    if (x < 0.05 || !S.muz || S.muzOf !== name) { g.gun.localToWorld(muzzle.set(0, 0.052, 0.25)); S.muz = muzzle.clone(); S.muzOf = name; }
    S.fire.set(x * 0.8, S.muz, V(0, 0, 2.4 * sg)); S.smoke.set(x * 0.7, S.muz, V(0.1, 0.1, 1.5 * sg)); if (x > 0 && x < 0.12) { S.flash.position.copy(S.muz); S.flash.intensity = 60 * (1 - x / 0.12); }
    if (f.flourish && t > f.flourish) { const w = t - f.flourish - 2.42; if (w > -0.6) { g.gun.localToWorld(muzzle.set(0, 0.052, 0.25)); S.smoke.set(w > 0 ? w * 1.1 : (w + 0.6) * 0.35, muzzle, w > 0 ? V(0.1, 0.12, 0.9 * sg) : V(0, 0.35, 0)); } }
    const y = t - f.impact, z0 = l === S.foe ? FAR : 0; S.bolts.put(S.muz, V(0.03, 1.3, z0), x / (f.impact - f.fire), g.look.glow); S.spark.set(y * 0.6, V(0, 1.32, z0 - 0.14 * sg), V(0, 0.6, 1.2 * sg));
    let s = -1; if (y > 0) { s = 0; for (let q = f.impact; q < t; q += 0.02) s += Math.min(0.02, t - q) * Math.min(1, slowness(f, q) * 1.3); }
    const hole = V(0.03, 1.3, z0 + 0.13 * sg), pool = t - f.thud - 0.15; S.mist.set(s, hole, V(0, 0.25, 1.5 * sg)); S.blood.set(s, hole, V(0, 0.3, 1.25 * sg), pool > 0 ? 0.92 * (1 - Math.exp(-pool * 0.9)) : 0, 0.05, z0 - 0.72 * sg);
    S.rims[l === S.me ? 0 : 1].wound.value = Math.max(S.rims[l === S.me ? 0 : 1].wound.value, y > 0 ? 0.045 + 0.12 * (1 - Math.exp(-y * 0.8)) : 0);
    S.dust2.set((t - f.knees) * 0.8, V(0, 0.05, z0 - 0.1 * sg), V(0, 0, 0)); S.dust.set(t - f.thud, V(0, 0.05, z0 - 0.75 * sg), V(0, 0.1, -0.4 * sg));
  }
  else for (const p of [S.fire, S.smoke, S.spark, S.dust, S.dust2, S.mist, S.blood]) p.set(-1);
  S.smoke.u.alpha.value = front || (f.ring && f.win) ? 0.07 : 0.26; S.smoke.u.size.value = front || (f.ring && f.win) ? 0.12 : 0.2;
  /* whoever the picture is of gets a little light from the camera's side */
  if (S.flash.intensity === 0 && (front || (f.ring && f.ring.close(t)))) { S.flash.position.copy(cam.position); S.flash.position.y += 0.7; S.flash.intensity = 7; }
  set.sky.position.copy(cam.position); const clock = (S.base || 0) + (t < 1e8 ? t : 0); set.sky.material.uniforms.time.value = clock; set.fly(clock);
  const hitAt = f.ring ? f.ring.meHit() : name === "lost" || name === "took" ? f.impact : 99, hurt = t > hitAt ? 0.42 * Math.exp(-(t - hitAt) * 1.3) : 0; S.lens.draw(set.scene, cam, { focus: c.focus, blurry: c.blurry * SOFT, time: t, hurt, fade: 1 });
}
/* both fire at once. miss: past each other and into the dust. even: the shots meet halfway */
function crossfire(f, t) {
  const x = t - f.fire, flight = f.impact - f.fire; if (x < 0.05 || !S.pair) S.pair = [S.me, S.foe].map((m) => m.gun.localToWorld(V(0, 0.052, 0.25))); const even = f.both === "even", mid = V(0, S.pair[0].y, FAR / 2);
  [S.me, S.foe].forEach((m, i) => { const sg = i ? -1 : 1, from = S.pair[i], to = even ? mid : V(i ? 0.42 : -0.42, 1.5, i ? -7 : FAR + 7); S.muzzles.set(i, x, from, V(0, 0, 1.6 * sg)); S.bolts.put(from, to, even ? x / flight : x / flight * 0.62, m.look.glow, 2); });
  if (x > 0 && x < 0.12) { S.flash.position.copy(S.pair[0]); S.flash.intensity = 60 * (1 - x / 0.12); } const y = t - f.impact;
  if (even) { S.pops.set(2, y * 0.5, mid, V(0, 0.6, 0)); S.pops.set(3, y * 0.35, mid, V(0, 0, 0)); S.spark.set(y * 0.4, mid, V(0, 0.8, 0)); if (y > 0 && y < 0.5) { S.flash.position.copy(mid); S.flash.intensity = 60 * Math.pow(1 - y / 0.5, 2); } } else { S.dust.set(y - 0.12, V(0.4, 0.05, FAR + 4), V(0, 0.3, 0)); S.dust2.set(y - 0.12, V(-0.4, 0.05, -4.5), V(0, 0.3, 0)); }
}
/* where the heads are on the picture, from 0 to 1, for the names above them */
let onTags = null;
export function names(f) { onTags = f; }
function tags(t) {
  if (!onTags) return; const at = {}; for (const { id, man } of S.ring.heads()) { const v = man.b.head.getWorldPosition(V(0, 0, 0)); v.y += 0.44; v.project(S.cam); at[id] = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1.1 ? [(v.x + 1) / 2, (1 - v.y) / 2, v.z] : null; } onTags(at, t);
}
function fit(el) {
  const b = el.getBoundingClientRect(), k = Math.min((devicePixelRatio || 1) * 2, 2.5, Math.sqrt((S.small ? 1.3e6 : 2.7e6) / (b.width * b.height))) * (S.low || 1), w = Math.max(2, Math.round(b.width * k)), h = Math.max(2, Math.round(b.height * k));
  if (S.w !== w || S.h !== h) { S.w = w; S.h = h; S.r.setSize(w, h, false); S.lens.size(w, h); S.cam.aspect = w / h; }
}
/* where the uncovered part of the window is, as fractions from the top; the picture glides there */
export function frame(top, height, now) { if (!S) return; S.want = [top, Math.max(0.12, height)]; if (now) S.view = S.want; }
/* how hurt each of us already is, 0 to 1 */
export function scars(me, foe) { if (S) S.scars = [me, foe]; }
let live = 0;
/* Drawn larger than shown, which smooths every edge. A slow computer gets a smaller picture instead of a slow one, and the
   full size is tried again later; gaps from a hidden or busy tab are not counted as slowness. */
function pace(ms, now) {
  if (ms > 200 || document.hidden) { S.sum = S.n = 0; return; } S.sum = (S.sum || 0) + ms; S.n = (S.n || 0) + 1; if (S.n < 45) return; const mean = S.sum / S.n, low = S.low || 1; S.sum = S.n = 0;
  if (mean > 27 && low > 0.5) { S.low = Math.max(0.5, low * 0.82); S.again = now + 5000; } else if (mean < 18 && low < 1 && now > (S.again || 0)) { S.low = Math.min(1, low * 1.2); S.again = now + 5000; }
}
/* the two of the duel, back in the street */
function pair() { [S.me, S.foe].forEach((m, i) => { m.root.position.set(0, 0, i ? FAR : 0); m.root.rotation.y = i ? Math.PI : 0; m.root.visible = true; m.dress(outfit(i)); }); }
/* runs a film inside el; done() when it ends */
function run(el, name, view, done, chain) {
  if (chain && S.film && S.film !== "idle") { S.chain = true; S.base += S.ran || 0; } else { S.base = 0; S.t = 1e9; }
  const f = FILMS[name]; S.set.look(f.ring ? "moon" : "eclipse"); S.ring.show(!!f.ring); if (!f.ring) pair();
  const id = ++live, t0 = performance.now(), end = f.len; let last = t0; S.sum = S.n = 0; if (S.r.domElement.parentNode !== el) el.append(S.r.domElement);
  (function loop() {
    if (id !== live || !el.isConnected) return; const now = performance.now(), t = (now - t0) / 1000; pace(now - last, now); const k = 1 - Math.exp(-(now - last) / 130); last = now; S.view = S.view.map((x, i) => mix(x, S.want[i], k)); S.ran = t;
    if (t >= end) { live++; if (done) done(); return; }
    if (!document.hidden && ((name !== "face" && name !== "stand") || now - (S.drawn || 0) > 30)) { S.drawn = now; fit(el); shot(name, t, view && view(t)); if (f.ring) tags(t); } requestAnimationFrame(loop);
  })();
}
const FACE = () => { const [, at, to, fov] = A[0]; return { at, to, fov, focus: 4, blurry: 0.16 }; };
export const face = (el, chain) => run(el, "face", FACE, null, chain);
export const standoff = (el, done) => run(el, "standoff", null, done, true);
export const shootout = (el, name, done) => run(el, name, null, done, true);
export const finish = (el, won, done) => run(el, won ? "won" : "lost", null, done, true);
export const idle = (el) => (S.scars = [0, 0], frame(0, 1, true), run(el, "idle", (t) => ({ at: [-1.15 + 0.5 * Math.sin(t * 0.11), 1.02 + 0.18 * Math.sin(t * 0.07), -2.35 + 0.3 * Math.cos(t * 0.09)], to: [0.06, 1.2, 5], fov: 38, focus: 2.6, blurry: 0.8 })));
export const stop = () => { live++; };
/* ---- three or more: circle() says who stands there, in order, and which of them is me; then plan() works out a question's shots
   and volley() plays them. o: { kind, best: ids, hurt: [{ id, fall }], win: id } */
export const circle = (list, me) => S.ring.cast(list, me);
export const plan = (o) => S.ring.plan(o);
export const ringWait = (len = 1e9, soft) => S.ring.wait(len, soft);
const ringFilm = (name, p) => { FILMS[name] = { len: p.len, ring: p, fire: 99, impact: 99, knees: 99, thud: 99, shots: [] }; return name; };
export const stand = (el, chain) => run(el, ringFilm("stand", S.ring.wait(1e9)), null, null, chain);
export const stare = (el, done) => run(el, ringFilm("stare", S.ring.wait(2.6)), null, done, true);
export const volley = (el, p, done) => run(el, ringFilm("volley", p), null, done, true);
export const lobby = (el) => { frame(0, 1, true); run(el, ringFilm("lobby", S.ring.wait(1e9, true)), null, null, false); };
export const still = (el, name, t, p) => { live++; el.append(S.r.domElement); fit(el); if (p) ringFilm(name, p); S.set.look(FILMS[name].ring ? "moon" : "eclipse"); S.ring.show(!!FILMS[name].ring); if (!FILMS[name].ring) pair(); shot(name, t, name === "face" ? FACE() : name === "idle" ? { at: [-1.15, 1.02, -2.35], to: [0.06, 1.2, 5], fov: 38, focus: 2.6, blurry: 0.8 } : null); };
export const info = () => ({ geometries: S.r.info.memory.geometries, textures: S.r.info.memory.textures, programs: S.r.info.programs.length, triangles: S.r.info.render.triangles, size: `${S.w}x${S.h}`, low: S.low || 1 });
