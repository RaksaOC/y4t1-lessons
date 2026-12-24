/* The duel, filmed from behind the player's back. standoff() is the wait before every reveal, finish() the last shot,
   idle() the picture behind the first screens. Everything depends only on the time, so any moment can be drawn again. */
import { Color, NoToneMapping, PCFShadowMap, PerspectiveCamera, PointLight, Vector3, WebGLRenderer, LinearSRGBColorSpace } from "three";
import { load, Man, STAND } from "./man.js";
import { Blood, build, Lens, Puff, SUN } from "./set.js";

const V = (x, y, z) => new Vector3(x, y, z), FAR = 10.5, HAND = { cuR: [64, 84, 26] };
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, inn = (x) => x * x * x, out = (x) => 1 - Math.pow(1 - x, 3), back = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2), lin = (x) => x;
const mix = (a, b, k) => a + (b - a) * k, P = (base, ...o) => Object.assign({}, base, ...o);

const READY = P(STAND, { hips: [0, 0.94, 0], pelvis: [2, 4, 0], spine: [4, 0, 0], chest: [6, 0, 0], head: [-2, -2, 0], uaL: [0.42, -1, -0.12], faL: [0.16, -1, 0.34], uaR: [-0.62, -1, -0.34], faR: [0.02, -1, 0.42], cuR: [24, 30, 6], cuL: [22, 30, 8], footL: [0.22, 0.09, 0.1, 0, 18, 0], footR: [-0.24, 0.09, -0.08, 0, -26, 0] });
const GRIP = P(READY, { uaR: [-0.42, -0.86, -0.62], faR: [0.1, -0.86, 0.5], cuR: [56, 70, 20] });
const AIM = P(READY, HAND, { pelvis: [0, 14, 0], chest: [0, 16, 0], head: [2, -26, 0], uaR: [-0.52, -0.16, 0.86], faR: [-0.44, 0.03, 0.9], upR: [0, 1, 0], uaL: [0.42, -1, -0.3] });
const KICK = P(AIM, { spine: [-2, 0, 0], uaR: [-0.52, 0.08, 0.86], faR: [-0.44, 0.52, 0.8], upR: [0, 1, -0.5] });
const LOW = P(AIM, { pelvis: [0, 6, 0], chest: [2, 4, 0], head: [4, -8, 0], uaR: [-0.36, -1, 0.02], faR: [-0.1, -0.62, 0.8] });
const HOLD = P(READY, { uaR: [-0.44, -0.86, -0.6], faR: [0.08, -0.9, 0.42], cuR: [50, 60, 16] });
const TIP = P(READY, { head: [14, 3, 0], chest: [3, 0, 0], uaR: [-0.62, -0.3, 0.62], faR: [0.42, 1, -0.02], cuR: [34, 40, 10], upR: [0.5, 0.2, 0.9] });
const HIT = P(READY, HAND, { hips: [0.03, 0.915, -0.14], pelvis: [-8, -8, 0], spine: [-16, -8, 0], chest: [-16, -16, 5], head: [-8, 12, 10], uaL: [0.9, -0.12, 0.5], faL: [0.55, 0.34, 0.9], uaR: [-1, -0.2, 0.25], faR: [-0.7, 0.62, 0.42], cuL: [6, 10, 0], footL: [0.21, 0.13, 0.12, -14, 18, 0], footR: [-0.25, 0.09, -0.34, 0, -26, 0] });
const REEL = P(HIT, { hips: [0.05, 0.86, -0.2], spine: [-6, -4, 0], chest: [-4, -10, 6], head: [6, 4, 10], uaL: [0.7, -0.7, 0.4], faL: [0.2, -0.4, 0.9], uaR: [-0.7, -0.8, 0.2], faR: [-0.3, -0.7, 0.6] });
const KNEEL = P(READY, { hips: [0.02, 0.535, -0.1], pelvis: [-4, 0, 0], spine: [8, 0, 0], chest: [12, 4, 3], head: [30, 4, 4], uaL: [0.3, -1, 0.0], faL: [0.12, -1, 0.26], uaR: [-0.32, -1, 0.0], faR: [-0.1, -1, 0.22], cuR: [30, 36, 0], cuL: [26, 34, 0], footL: [0.17, 0.12, -0.46, 62, 6, 0], footR: [-0.19, 0.12, -0.48, 62, -6, 0] });
const SWAY = P(KNEEL, { hips: [0.03, 0.545, -0.12], pelvis: [-10, 0, 3], spine: [-2, 0, 2], chest: [-6, 6, 4], head: [-14, 8, 6] });
const DOWN = P(READY, { hips: [0, 0.165, 0.4], pelvis: [84, 0, 0], spine: [2, 0, 2], chest: [2, 3, 0], head: [-16, 52, 0], uaL: [0.86, 0.62, 0.02], faL: [-0.1, 1, 0.12], uaR: [-1, 0.1, 0.0], faR: [-0.42, 1, 0.1], upL: [0.5, 0, 1], upR: [-0.5, 0, 1], cuR: [30, 40, 0], footL: [0.2, 0.1, -0.42, 78, 14, -1], footR: [-0.22, 0.1, -0.4, 78, -18, -1] });

function track(keys, t) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const a = keys[i], b = keys[i + 1]; if (!b) return a[1]; const k = (b[2] || sm)((t - a[0]) / (b[0] - a[0])), o = {};
  for (const n in a[1]) { const x = a[1][n], y = b[1][n]; o[n] = x.map((v, j) => mix(v, y[j], k)); } return o;
}

/* ---- the three films. cam: [seconds, where, looks at, lens angle, focus distance, blur] */
const A = [[0, [-0.98, 0.8, -1.02], [0.2, 0.98, 4], 31, 1.05, 1.5], [1.1, [-0.93, 0.8, -0.96], [0.2, 0.98, 4], 30, 1.05, 1.5], [1.9, [-0.86, 0.82, -0.88], [0.22, 1.0, 4], 28, FAR + 0.8, 1.2], [2.7, [-0.84, 0.82, -0.86], [0.22, 1.0, 4], 27, FAR + 0.8, 1.2]];
const FILMS = {
  standoff: { len: 2.6, shots: [A], me: [[0, READY], [2.0, READY], [2.45, GRIP]], foe: [[0, READY], [2.6, READY]], twitch: 1 },
  won: {
    len: 8.4, impact: 1.42, fire: 0.62, slow: [[0.5, 0.45], [1.4, 0.3], [2.6, 0.8], [3.4, 1]],
    shots: [
      [[0, [-0.72, 1.72, -1.5], [0.05, 1.42, 5], 33, 1.6, 0.9], [0.62, [-0.66, 1.7, -1.32], [0.05, 1.42, 5], 31, FAR + 1.3, 0.9], [1.4, [-0.62, 1.7, -1.24], [0.08, 1.4, 5], 29, FAR + 1.3, 0.9]],
      [[1.4, [1.25, 0.62, FAR - 2.5], [0.02, 1.22, FAR], 40, 2.75, 1.1], [2.9, [0.98, 0.52, FAR - 2.2], [0.0, 0.98, FAR], 38, 2.4, 1.1], [3.8, [0.82, 0.5, FAR - 1.95], [0.02, 0.88, FAR], 34, 2.1, 1.1]],
      [[3.8, [0.42, 0.98, FAR + 2.0], [0.02, 0.98, 4], 27, 2.0, 1.1], [4.5, [0.36, 0.96, FAR + 1.85], [0.02, 1.0, 4], 25, 2.0, 1.1], [5.0, [0.3, 0.95, FAR + 1.75], [0.0, 1.02, 4], 22, FAR + 1.7, 0.8], [5.7, [0.24, 0.95, FAR + 1.6], [0.0, 1.04, 4], 19, FAR + 1.6, 0.8]],
      [[5.7, [-0.95, 0.74, -2.3], [-0.42, 1.12, 6], 40, 2.5, 0.6], [8.4, [-1.05, 0.98, -3.3], [-0.42, 1.12, 6], 36, 3.5, 0.6]],
    ],
    me: [[0, GRIP], [0.14, GRIP], [0.42, AIM, back], [0.62, AIM], [0.7, KICK, out], [1.15, AIM], [3.8, AIM], [5.7, AIM], [6.15, LOW], [6.5, HOLD], [6.75, READY], [7.3, TIP], [7.75, TIP], [8.4, P(READY, { chest: [2, 0, 0] })]],
    foe: [[0, READY], [0.7, GRIP], [1.3, GRIP], [1.42, P(LOW, HAND)], [1.74, HIT, out], [2.35, HIT, lin], [2.85, REEL], [3.3, KNEEL, inn], [3.75, SWAY], [4.25, SWAY], [4.78, DOWN, inn], [8.4, DOWN]],
    draw: [0.16, 1.36], sheath: [6.48, 99], knees: 3.28, thud: 4.74, hatOf: "foe",
  },
  lost: {
    len: 8.4, impact: 1.05, fire: 0.72, slow: [[0.4, 0.5], [1.05, 0.28], [2.3, 0.8], [3.1, 1]],
    shots: [
      [[0, [-0.6, 1.66, -0.95], [0.1, 1.36, 6], 19, 1.2, 1.2], [0.5, [-0.56, 1.65, -0.9], [0.06, 1.36, 6], 15, FAR + 0.9, 1.2], [1.02, [-0.54, 1.65, -0.86], [0.04, 1.36, 6], 13.5, FAR + 0.9, 1.2]],
      [[1.02, [0.72, 0.62, -2.4], [0.0, 1.22, 0.4], 38, 2.5, 0.9], [2.4, [0.6, 0.55, -2.55], [0.0, 1.05, 0.5], 37, 2.5, 0.9], [3.6, [0.46, 0.55, -2.5], [0.0, 0.9, 0.8], 34, 2.4, 0.9]],
      [[3.6, [2.1, 0.22, 1.5], [0.0, 0.56, 0.15], 36, 2.4, 1.1], [4.6, [1.95, 0.18, 1.35], [0.0, 0.32, 0.3], 34, 2.2, 1.1], [5.5, [1.85, 0.17, 1.25], [0.0, 0.28, 0.4], 32, 2.1, 1.1]],
      [[5.5, [0.62, 0.3, -1.5], [0.02, 0.86, 6], 27, 1.7, 1.2], [6.2, [0.56, 0.31, -1.42], [0.02, 0.92, 6], 25, FAR + 1.4, 0.9], [8.4, [0.42, 0.34, -1.2], [0.02, 1.0, 6], 21, FAR + 1.2, 0.9]],
    ],
    foe: [[0, GRIP], [0.2, GRIP], [0.5, AIM, back], [0.72, AIM], [0.8, KICK, out], [1.2, AIM], [5.6, AIM], [6.0, LOW], [6.35, HOLD], [6.6, READY], [7.15, TIP], [7.6, TIP], [8.4, READY]],
    me: [[0, GRIP], [0.6, GRIP], [0.98, P(LOW, HAND)], [1.05, P(LOW, HAND)], [1.4, HIT, out], [2.1, HIT, lin], [2.6, REEL], [3.1, KNEEL, inn], [3.6, SWAY], [4.0, SWAY], [4.55, DOWN, inn], [8.4, DOWN]],
    draw: [0.7, 0.24], sheath: [99, 6.33], knees: 3.08, thud: 4.51, hatOf: "me",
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
  /* the live scene behind a question: the first frame of the standoff, for as long as it takes */
  face: { len: 1e9, shots: [], me: [[0, READY], [1, READY]], foe: [[0, READY], [1, READY]], twitch: 1 },
  idle: { len: 1e9, shots: [], me: [[0, READY], [1, READY]], foe: [[0, READY], [1, READY]], twitch: 1 },
};
export const TIMES = { standoff: FILMS.standoff.len, won: FILMS.won, lost: FILMS.lost, hit: FILMS.hit, took: FILMS.took };

let S = null, wait = null;
/* lets the page draw and answer clicks between the heavy steps */
const rest = () => new Promise((f) => setTimeout(f, 30));
export function prepare() {
  return (wait = wait || (async () => {
    const small = Math.min(innerWidth, innerHeight) < 600, kit = await load(new URL("man.bin", import.meta.url)), r = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    await rest(); const set = build(small); await rest(); const rim = () => ({ value: new Color(1.5, 0.62, 0.2), wound: { value: 0 } }), rims = [rim(), rim()], cam = new PerspectiveCamera(30, 2.39, 0.06, 420);
    const me = new Man(kit, { mark: "#c23a22" }, rims[0]), foe = (await rest(), new Man(kit, { mark: "#1c5650", coat: "#25222a", hat: "#17151a", legs: "#3a3338" }, rims[1])); foe.root.position.z = FAR; foe.root.rotation.y = Math.PI; set.scene.add(me.root, foe.root);
    const flash = new PointLight("#ffb45a", 0, 14, 1.6); set.scene.add(flash);
    const dust = new Puff(set.scene, 90, { spread: 2.2, size: 0.5, life: 3.4, tint: "#b8764a", alpha: 0.17, drag: 3 }), dust2 = new Puff(set.scene, 40, { spread: 1.2, size: 0.32, life: 2.2, tint: "#c98352", alpha: 0.3, drag: 3 }), smoke = new Puff(set.scene, 46, { spread: 0.5, size: 0.2, life: 2.8, tint: "#d9b496", alpha: 0.26, drag: 3.2, rise: 0.12 }), fire = new Puff(set.scene, 26, { spread: 1.6, size: 0.17, life: 0.13, tint: new Color(9, 5, 1.8), alpha: 1, drag: 9, glow: true }), spark = new Puff(set.scene, 40, { spread: 3.2, size: 0.018, life: 0.5, tint: new Color(8, 4, 1.2), alpha: 1, drag: 2, glow: true });
    const air = new Puff(set.scene, 160, { spread: 5, size: 0.022, life: 1e6, tint: new Color(2.6, 1.3, 0.5), alpha: 0.5, drag: 1, glow: true }); air.u.wind.value.set(0, 0, 0);
    const mist = new Puff(set.scene, 70, { spread: 1.3, size: 0.16, life: 0.8, tint: "#5c0605", alpha: 0.42, drag: 5 }), blood = new Blood(set.scene, 620);
    const lens = new Lens(r); await rest(); lens.size(64, 64); r.setRenderTarget(lens.a); await r.compileAsync(set.scene, cam); r.setRenderTarget(null); for (const q of lens.quads()) await r.compileAsync(q, cam); await rest();
    S = { mist, blood, rims, r, set, cam, me, foe, flash, dust, dust2, smoke, fire, spark, air, lens, small, t: -1, film: null, view: [0, 1], want: [0, 1], scars: [0, 0], base: 0 }; return S;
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
  if (held !== m.held) held ? m.grab() : m.holster(); if (f.sheath && t >= s - 0.42 && t < s) m.gun.rotateX(-(sm((t - s + 0.42) / 0.36)) * Math.PI * 4);
  m.pose(o);
}
function hats(f, t) {
  for (const who of ["me", "foe"]) {
    const m = S[who], fly = f.hatOf === who && t > f.impact + 0.03;
    if (!fly) { if (m.hat.parent !== m.b.head) { m.b.head.add(m.hat); m.hat.position.set(0, 0, 0); m.hat.quaternion.identity(); } continue; }
    if (m.hat.parent !== m.root) { m.root.updateMatrixWorld(true); m.root.attach(m.hat); m.from = m.hat.position.clone(); }
    let s = 0; for (let x = f.impact; x < t; x += 0.02) s += 0.02 * Math.min(1, slowness(f, x) * 1.25);
    const g = 4.6, vy = 1.55, land = (vy + Math.sqrt(vy * vy + 2 * g * (m.from.y - 0.02))) / g, k = Math.min(s, land), y = m.from.y + vy * k - g * k * k / 2;
    m.hat.position.set(m.from.x + 0.52 * k, Math.max(y, 0.02), m.from.z - 0.95 * k); const roll = 1 - Math.pow(1 - Math.min(1, s / land), 1.0); m.hat.rotation.set(-roll * Math.PI * 2 * 1.0 + 0.0, roll * 2.2, Math.sin(roll * Math.PI) * 0.9);
    if (s >= land) { const w = Math.exp(-(s - land) * 6) * Math.cos((s - land) * 18); m.hat.rotation.set(-0.12 * w, 2.2, 0.16 * w); m.hat.position.y = -0.155 + 0.01; }
  }
}
function step(f, dt, t) { const w = 1 + 0.6 * Math.sin(t * 1.3) + 0.3 * Math.sin(t * 3.7), k = Math.max(0.3, slowness(f, t)), wind = V(1.5 * w, 0.2, -2.6 * w), wf = V(-1.5 * w, 0.2, 2.6 * w); S.me.drape(dt * k, wind); S.foe.drape(dt * k, wf); }

/* moves the whole picture to time t of a film; the coat tails are worked out step by step on the way */
function seek(name, t) {
  const f = FILMS[name], H = 1 / 60;
  if (S.chain) { S.chain = false; S.film = name; S.t = 0; }
  if (S.film !== name || t < S.t) { for (const m of [S.me, S.foe]) for (const c of m.cloth) c.fresh = !(name !== "standoff" && S.film === "standoff" && t < 0.2); S.film = name; S.t = Math.max(0, t - 0.6); for (let i = 0; i < 24; i++) { figure(S.me, f, "me", S.t); figure(S.foe, f, "foe", S.t); step(f, H, S.t); } }
  let n = 0; while (S.t + H <= t && n++ < 90) { S.t += H; figure(S.me, f, "me", S.t); figure(S.foe, f, "foe", S.t); step(f, H, S.t); } if (n >= 90) S.t = t;
}
const muzzle = V(0, 0, 0);
function shot(name, t, over) {
  const f = FILMS[name], { cam, set } = S; seek(name, t); hats(f, t); set.scene.updateMatrixWorld(true);
  const c = over || lensAt(f.shots.find((k) => t < k[k.length - 1][0]) || f.shots[f.shots.length - 1], t); let sx = 0, sy = 0;
  const kick = (at, a, d) => { const x = t - at; if (x > 0 && x < d) { const e = a * Math.pow(1 - x / d, 2); sx += e * Math.sin(x * 71); sy += e * Math.cos(x * 93); } };
  if (f.fire) { kick(f.fire, 0.03, 0.4); kick(f.impact, 0.045, 0.45); kick(f.knees, 0.02, 0.3); kick(f.thud, 0.05, 0.5); }
  const h = 0.006; cam.position.set(c.at[0] + sx + h * Math.sin(t * 1.9), c.at[1] + sy + h * Math.sin(t * 2.7 + 1), c.at[2]); cam.up.set(0.012 * Math.sin(t * 0.8) + sx * 0.6, 1, 0); cam.lookAt(c.to[0] + sx * 0.7, c.to[1] + sy * 0.7, c.to[2]);
  /* narrow screens see less to the sides, so the lens opens up a little */
  const [y0, hh] = S.view, asp = cam.aspect / hh, wide = Math.tan(c.fov * Math.PI / 360) * Math.max(1, 1.75 / asp) / hh; cam.fov = Math.atan(wide) * 360 / Math.PI;
  /* the picture fills the whole window but is composed for the part of it that nothing covers */
  cam.setViewOffset(S.w, S.h, 0, (0.5 - y0 - hh / 2) * S.h, S.w, S.h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const far = cam.position.z > 5 || c.focus > 8, both = far && cam.position.z < 5; set.light(0, both ? 6 : cam.position.z > 5 ? FAR : 0.2, both ? 9 : 2.6);
  const px = S.lens.h / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const p of [S.dust, S.dust2, S.smoke, S.fire, S.spark, S.air, S.mist, S.blood]) p.u.px.value = px;
  S.air.set(4 + t * 0.12, V(cam.position.x * 0.4, 0.5, cam.position.z + (cam.getWorldDirection(V(0, 0, 0)).z > 0 ? 3 : -3)));
  S.flash.intensity = 0; [0, 1].forEach((i) => { S.rims[i].wound.value = S.scars[i] ? 0.04 + 0.1 * S.scars[i] : 0; });
  if (f.fire) {
    const low = f.hatOf || f.down, g = low === "foe" ? S.me : S.foe, l = low === "foe" ? S.foe : S.me, sg = low === "foe" ? 1 : -1, x = t - f.fire;
    if (x < 0.05 || !S.muz || S.muzOf !== name) { g.gun.localToWorld(muzzle.set(0, 0.052, 0.25)); S.muz = muzzle.clone(); S.muzOf = name; }
    S.fire.set(x * 0.8, S.muz, V(0, 0, 2.4 * sg)); S.smoke.set(x * 0.7, S.muz, V(0.1, 0.1, 1.5 * sg)); if (x > 0 && x < 0.12) { S.flash.position.copy(S.muz); S.flash.intensity = 60 * (1 - x / 0.12); }
    const y = t - f.impact, z0 = l === S.foe ? FAR : 0; S.spark.set(y * 0.6, V(0, 1.32, z0 - 0.14 * sg), V(0, 0.6, 1.2 * sg));
    let s = -1; if (y > 0) { s = 0; for (let q = f.impact; q < t; q += 0.02) s += Math.min(0.02, t - q) * Math.min(1, slowness(f, q) * 1.3); }
    const hole = V(0.03, 1.3, z0 + 0.13 * sg), pool = t - f.thud - 0.15; S.mist.set(s, hole, V(0, 0.25, 1.5 * sg)); S.blood.set(s, hole, V(0, 0.3, 1.25 * sg), pool > 0 ? 0.92 * (1 - Math.exp(-pool * 0.9)) : 0, 0.05, z0 - 0.72 * sg);
    S.rims[l === S.me ? 0 : 1].wound.value = Math.max(S.rims[l === S.me ? 0 : 1].wound.value, y > 0 ? 0.045 + 0.12 * (1 - Math.exp(-y * 0.8)) : 0);
    S.dust2.set((t - f.knees) * 0.8, V(0, 0.05, z0 - 0.1 * sg), V(0, 0, 0)); S.dust.set(t - f.thud, V(0, 0.05, z0 - 0.75 * sg), V(0, 0.1, -0.4 * sg));
  } else for (const p of [S.fire, S.smoke, S.spark, S.dust, S.dust2, S.mist, S.blood]) p.set(-1);
  set.sky.position.copy(cam.position); set.sky.material.uniforms.time.value = t;
  const hurt = (name === "lost" || name === "took") && t > f.impact ? 0.5 * Math.exp(-(t - f.impact) * 0.9) : 0; S.lens.draw(set.scene, cam, { focus: c.focus, blurry: c.blurry, time: t, hurt, fade: 1 });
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
/* runs a film inside el; done() when it ends */
function run(el, name, view, done, chain) {
  if (chain && S.film && S.film !== "idle") { S.chain = true; S.base += S.ran || 0; } else { S.base = 0; S.t = 1e9; }
  const id = ++live, t0 = performance.now(), end = FILMS[name].len; let last = t0; S.sum = S.n = 0; if (S.r.domElement.parentNode !== el) el.append(S.r.domElement);
  (function loop() {
    if (id !== live || !el.isConnected) return; const now = performance.now(), t = (now - t0) / 1000; pace(now - last, now); const k = 1 - Math.exp(-(now - last) / 130); last = now; S.view = S.view.map((x, i) => mix(x, S.want[i], k)); S.ran = t;
    if (t >= end) { live++; if (done) done(); return; }
    if (!document.hidden && (name !== "face" || now - (S.drawn || 0) > 30)) { S.drawn = now; fit(el); shot(name, t, view && view(t)); } requestAnimationFrame(loop);
  })();
}
const FACE = () => { const [, at, to, fov] = A[0]; return { at, to, fov, focus: 4, blurry: 0.16 }; };
export const face = (el, chain) => run(el, "face", FACE, null, chain);
export const standoff = (el, done) => run(el, "standoff", null, done, true);
export const shootout = (el, name, done) => run(el, name, null, done, true);
export const finish = (el, won, done) => run(el, won ? "won" : "lost", null, done, true);
export const idle = (el) => (S.scars = [0, 0], frame(0, 1, true), run(el, "idle", (t) => ({ at: [-1.15 + 0.5 * Math.sin(t * 0.11), 1.02 + 0.18 * Math.sin(t * 0.07), -2.35 + 0.3 * Math.cos(t * 0.09)], to: [0.06, 1.2, 5], fov: 38, focus: 2.6, blurry: 0.8 })));
export const stop = () => { live++; };
export const still = (el, name, t) => { live++; el.append(S.r.domElement); fit(el); shot(name, t, name === "face" ? FACE() : name === "idle" ? { at: [-1.15, 1.02, -2.35], to: [0.06, 1.2, 5], fov: 38, focus: 2.6, blurry: 0.8 } : null); };
