/* How a gunslinger stands, aims, gets hit, falls and shows off: poses for Man.pose (man.js), and the ways from one to the next. */
import { Vector3 } from "three";
import { STAND } from "./man.js";

const V = (x, y, z) => new Vector3(x, y, z);
export const HAND = { cuR: [64, 84, 26] };
export const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const inn = (x) => x * x * x, out = (x) => 1 - Math.pow(1 - x, 3), back = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2), lin = (x) => x;
export const mix = (a, b, k) => a + (b - a) * k, P = (base, ...o) => Object.assign({}, base, ...o);

export const READY = P(STAND, { hips: [0, 0.94, 0], pelvis: [2, 4, 0], spine: [4, 0, 0], chest: [6, 0, 0], head: [-2, -2, 0], uaL: [0.42, -1, -0.12], faL: [0.16, -1, 0.34], uaR: [-0.62, -1, -0.34], faR: [0.02, -1, 0.42], cuR: [24, 30, 6], cuL: [22, 30, 8], footL: [0.22, 0.09, 0.1, 0, 18, 0], footR: [-0.24, 0.09, -0.08, 0, -26, 0] });
export const GRIP = P(READY, { uaR: [-0.42, -0.86, -0.62], faR: [0.1, -0.86, 0.5], cuR: [56, 70, 20] });
export const AIM = P(READY, HAND, { pelvis: [0, 14, 0], chest: [0, 16, 0], head: [2, -26, 0], uaR: [-0.52, -0.16, 0.86], faR: [-0.44, 0.03, 0.9], upR: [0, 1, 0], uaL: [0.42, -1, -0.3] });
export const KICK = P(AIM, { spine: [-2, 0, 0], uaR: [-0.52, 0.08, 0.86], faR: [-0.44, 0.52, 0.8], upR: [0, 1, -0.5] });
export const LOW = P(AIM, { pelvis: [0, 6, 0], chest: [2, 4, 0], head: [4, -8, 0], uaR: [-0.36, -1, 0.02], faR: [-0.1, -0.62, 0.8] });
export const HOLD = P(READY, { uaR: [-0.44, -0.86, -0.6], faR: [0.08, -0.9, 0.42], cuR: [50, 60, 16] });
export const HIT = P(READY, HAND, { hips: [0.03, 0.915, -0.14], pelvis: [-8, -8, 0], spine: [-16, -8, 0], chest: [-16, -16, 5], head: [-8, 12, 10], uaL: [0.9, -0.12, 0.5], faL: [0.55, 0.34, 0.9], uaR: [-1, -0.2, 0.25], faR: [-0.7, 0.62, 0.42], cuL: [6, 10, 0], footL: [0.21, 0.13, 0.12, -14, 18, 0], footR: [-0.25, 0.09, -0.34, 0, -26, 0] });
export const REEL = P(HIT, { hips: [0.05, 0.86, -0.2], spine: [-6, -4, 0], chest: [-4, -10, 6], head: [6, 4, 10], uaL: [0.7, -0.7, 0.4], faL: [0.2, -0.4, 0.9], uaR: [-0.7, -0.8, 0.2], faR: [-0.3, -0.7, 0.6] });
export const KNEEL = P(READY, { hips: [0.02, 0.535, -0.1], pelvis: [-4, 0, 0], spine: [8, 0, 0], chest: [12, 4, 3], head: [30, 4, 4], uaL: [0.3, -1, 0.0], faL: [0.12, -1, 0.26], uaR: [-0.32, -1, 0.0], faR: [-0.1, -1, 0.22], cuR: [30, 36, 0], cuL: [26, 34, 0], footL: [0.17, 0.12, -0.46, 62, 6, 0], footR: [-0.19, 0.12, -0.48, 62, -6, 0] });
export const SWAY = P(KNEEL, { hips: [0.03, 0.545, -0.12], pelvis: [-10, 0, 3], spine: [-2, 0, 2], chest: [-6, 6, 4], head: [-14, 8, 6] });
export const DOWN = P(READY, { hips: [0, 0.165, 0.4], pelvis: [84, 0, 0], spine: [2, 0, 2], chest: [2, 3, 0], head: [-16, 52, 0], uaL: [0.86, 0.62, 0.02], faL: [-0.1, 1, 0.12], uaR: [-1, 0.1, 0.0], faR: [-0.42, 1, 0.1], upL: [0.5, 0, 1], upR: [-0.5, 0, 1], cuR: [30, 40, 0], footL: [0.2, 0.1, -0.42, 78, 14, -1], footR: [-0.22, 0.1, -0.4, 78, -18, -1] });

/* the two bones of an arm so that the wrist comes to a place in front of the chest; the elbow goes towards "out" */
export function reach(s, x, y, z, out) {
  const S = V(s === "L" ? 0.185 : -0.185, 1.435, -0.005), d = V(x, y, z).sub(S), l = Math.min(d.length(), 0.538), n = d.clone().normalize(), a = Math.acos(Math.max(-1, Math.min(1, (0.0812 + l * l - 0.065) / (2 * 0.285 * l)))), o = V(...out); o.addScaledVector(n, -o.dot(n)).normalize();
  const e = n.clone().multiplyScalar(Math.cos(a) * 0.285).addScaledVector(o, Math.sin(a) * 0.285), f = n.multiplyScalar(l).sub(e); return { ["ua" + s]: e.toArray(), ["fa" + s]: f.normalize().toArray() };
}
/* what a winner does: a touch to the hat, the smoke blown off the guns, a spin, and back into the holster */
export const FISTS = { cuR: [64, 84, 26], cuL: [64, 84, 26] };
export const HATS = P(READY, HAND, reach("L", 0.17, 1.625, 0.2, [1, -0.5, 0]), { cuL: [20, 34, 10], upL: [0, 1, 0.4], head: [15, 6, 0], chest: [3, 0, 0], uaR: [-0.42, -1, 0.1], faR: [-0.16, -0.7, 0.72] });
export const HATS2 = P(READY, FISTS, reach("R", -0.2, 1.41, 0.17, [-1, -0.4, 0]), { gdR: [0.12, 1, 0, 1], upR: [0, 0, -1], head: [14, -6, 0], chest: [3, 0, 0], uaL: [0.42, -1, 0.1], faL: [0.16, -0.7, 0.72] });
export const BLOW = P(READY, HAND, reach("R", -0.085, 1.262, 0.32, [-0.7, -1, 0]), { gdR: [0.2, 1, -0.16, 1], upR: [0, 0, -1], head: [9, 0, 0], chest: [4, 0, 0] });
export const BLOW2 = P(READY, FISTS, reach("R", -0.11, 1.262, 0.31, [-1, -0.8, 0]), reach("L", 0.11, 1.262, 0.31, [1, -0.8, 0]), { gdR: [0.17, 1, -0.16, 1], gdL: [-0.17, 1, -0.16, 1], upR: [0, 0, -1], upL: [0, 0, -1], head: [9, 0, 0], chest: [4, 0, 0] });
export const TWIRL = P(READY, FISTS, { uaR: [-0.6, -1, 0.1], faR: [-0.3, -0.35, 0.85], uaL: [0.6, -1, 0.1], faL: [0.3, -0.35, 0.85] });
export const SHEATHE = P(HOLD, { uaL: [0.44, -0.86, -0.6], faL: [-0.08, -0.9, 0.42], cuL: [50, 60, 16], cuR: [50, 60, 16] });
export const FLOURISH = 5.6;
export function flourish(F, from, two) {
  const one = (p) => (two ? p : P(p, { uaL: READY.uaL, faL: READY.faL, cuL: READY.cuL, upL: READY.upL })), hat = two ? HATS2 : HATS, blow = two ? BLOW2 : BLOW;
  return [[F, from], [F + 0.4, one(TWIRL)], [F + 0.95, hat], [F + 1.6, P(hat, { head: [hat.head[0] + 5, hat.head[1], 0] })], [F + 2.15, blow], [F + 2.35, P(blow, { head: [3, two ? 9 : 0, 0], chest: [1, 0, 0] })], [F + 2.6, P(blow, { head: [13, two ? 9 : 0, 0], chest: [7, 0, 0] }), out], [F + 3.1, P(blow, { head: [11, two ? -9 : 0, 0], chest: [6, 0, 0] })], [F + 3.5, one(TWIRL)], [F + 4.0, one(TWIRL)], [F + 4.25, one(SHEATHE)], [F + 4.6, READY], [F + 5.6, P(READY, { head: [6, 0, 0] })]];
}
/* the winner from the front, in their own space: [where, looks at, lens angle] */
export const portrait = (t) => { const k = sm(t / 5), low = sm((t - 3.3) / 0.6); return { at: [mix(0.62, 0.42, k), mix(1.52, 1.34, low), mix(2.15, 1.95, k) + low * 0.55], to: [0.5, mix(1.5, 1.22, low), 0], fov: mix(29, 34, low), focus: 2.1, blurry: 0.7 }; };
export const SHRUG = P(READY, HAND, { uaL: [0.55, -0.9, 0.2], faL: [0.75, 0.25, 0.7], upL: [0, 0, -1], cuL: [14, 20, 4], uaR: [-0.55, -0.9, 0.2], faR: [-0.75, 0.15, 0.7], head: [2, 0, 11], chest: [-3, 0, 0] });

export function track(keys, t) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
  const a = keys[i], b = keys[i + 1]; if (!b) return a[1]; const k = (b[2] || sm)((t - a[0]) / (b[0] - a[0])), o = {};
  for (const n in a[1]) { const x = a[1][n], y = b[1][n]; o[n] = x.map((v, j) => mix(v, y[j], k)); } return o;
}
