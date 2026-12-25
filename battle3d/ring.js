/* Three or more in a circle, everyone with two guns out, one at each neighbour. A question ends in a volley: whoever scored best shoots
   all the others, who stagger or fall; the last one standing puts the guns away. Like film.js, everything depends only on the time. */
import { Vector3 } from "three";
import { DOWN, FISTS, FLOURISH, HIT, KNEEL, READY, REEL, SHRUG, SWAY, flourish, inn, mix, out, P, portrait, sm, track } from "./poses.js";
import { outfit } from "./man.js";
import { MANY, RING, rise } from "./set.js";

const V = (x, y, z) => new Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/* an arm pointing the way a (0 is ahead, + to the left), a little up when lift > 0 */
const arm = (s, a, lift = 0) => ({ ["ua" + s]: [Math.sin(a) * 0.96, lift - 0.13, Math.cos(a) * 0.96], ["fa" + s]: [Math.sin(a), lift + 0.03, Math.cos(a)], ["up" + s]: [0, 1, 0] });
const hurtPose = (p) => P(p, FISTS), FELL = hurtPose(DOWN), noise = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export class Circle {
  constructor(S, tools) { this.S = S; Object.assign(this, { tools, seats: [], eye: 0, R: 3, crowd: [], coarse: null, want: 0, on: false, last: 0 }); }

  /* list: [{ id, up, hurt }] in the order they stand; up: still in the game; hurt: 0 to 1 */
  async cast(list, me) {
    const key = me + list.map((p) => p.id + p.up).join(); if (key === this.key) { list.forEach((p, i) => { this.seats[i].hurt = p.hurt; }); return; } this.key = key; this.watching = !list.some((p) => p.id === me);
    const n = list.length, gap = n <= 16 ? 2.25 : Math.max(1.8, 2.25 - (n - 16) * 0.03); this.R = Math.max(2.7, (n * gap) / (2 * Math.PI)) * (n > 8 ? 0.82 : 1); this.eye = Math.max(0, list.findIndex((p) => p.id === me));
    /* many stand in two rows, every other one a step back and up on the rim */
    this.seats = list.map((p, i) => { const a = Math.PI + (2 * Math.PI * (i - this.eye)) / n, back = n > 8 && (i - this.eye) % 2, r = this.R + (back ? 1.55 : -0.45) + (n > 8 && i !== this.eye ? (noise(i) - 0.5) * 0.5 : 0), x = RING.x + Math.sin(a) * r, z = RING.z + Math.cos(a) * r, y = back ? rise((Math.cos(a) * r) / this.R) : 0; return { ...p, i, x, y, z, yaw: a + Math.PI, look: outfit(i), man: null }; });
    const up = this.seats.filter((s) => s.up); up.forEach((s, k) => { s.near = up.length > 1 ? { L: up[(k + up.length - 1) % up.length], R: up[(k + 1) % up.length] } : null; });
    for (const s of up) if (s.near) for (const k of ["L", "R"]) s[k] = this.angle(s, s.near[k]);
    /* two people left face each other with both guns; otherwise the one on the left gets the left gun */
    for (const s of up) if (s.near && s.L < s.R) [s.L, s.R] = [s.R, s.L];
    this.star(null); await this.recruit(n - 2, n > 10 || this.S.small);
  }
  async recruit(n, coarse) {
    this.want = n; if (this.coarse !== coarse) { for (const m of this.crowd) this.S.set.scene.remove(m.root); this.crowd = []; this.coarse = coarse; }
    if (this.busy) return this.busy; this.busy = (async () => { while (this.crowd.length < this.want) { const kind = this.coarse, m = await this.tools.man(kind); if (kind !== this.coarse) continue; if (!this.crowd.length) await this.tools.compile(m.root); m.root.visible = false; this.S.set.scene.add(m.root); this.crowd.push(m); this.star(this.face); await this.tools.rest(); } })(); await this.busy; this.busy = null;
  }
  angle(a, b) { return wrap(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw); }
  seat(id) { return this.seats.find((s) => s.id === id); }
  /* who gets the two finest figures: me, and the one the picture is about */
  star(id) {
    this.face = id; const s = this.seats, me = s[this.eye], other = (id && this.seat(id) !== me && this.seat(id)) || s.filter((x) => x !== me && x.up).sort((a, b) => Math.abs(this.angle(me, a)) - Math.abs(this.angle(me, b)))[0] || s.find((x) => x !== me); let k = 0;
    for (const x of s) { const m = x === me ? this.S.me : x === other ? this.S.foe : this.crowd[k++]; if (x.man === m && m) continue; x.man = m || null; if (!m) continue; for (const c of m.cloth) c.fresh = true; if (this.on) this.place(x); }
    this.crowd.forEach((m, i) => { m.root.visible = this.on && i < k; });
  }
  place(s) { const m = s.man; if (!m) return; m.root.position.set(s.x, s.y, s.z); m.root.rotation.y = s.yaw; m.root.visible = true; if (m.look !== s.look) m.dress(s.look); }
  show(on) { if (this.on !== on) for (const m of [this.S.me, this.S.foe]) { for (const c of m.cloth) c.fresh = true; this.tools.hatOff(m, -1); } this.on = on; this.S.set.ring(on ? this.R : 0); if (on) { this.seats.forEach((s) => this.place(s)); this.star(this.face); } else for (const m of this.crowd) m.root.visible = false; }
  heads() { return this.seats.filter((s) => s.up && s.man && s.i !== this.eye); }

  /* ---- how each of them stands */
  guard(s, t) {
    if (!s.near) return READY; const w = t + s.i * 2.3, k = Math.sin(w * 0.55), look = (k > 0 ? s.L : s.R) * Math.min(1, Math.abs(k) * 1.8);
    /* five ways to stand: some with an arm out, some from the hip, some low */
    const kind = s.i % 5, low = kind === 1 || kind === 4 ? 0.07 + 0.05 * noise(s.i + 9) : 0.015, tw = look * [14, 26, 20, 30, 10][kind], reach = [[1, 0], [0, 0], [0, 1], [0.35, 0.8], [0.6, 0.25]][kind], wide = 0.05 + low * 1.4;
    const bent = (g, a, k) => { a -= (tw / 57) * 0.8; const q = 0.42 + 0.54 * k; return { ["ua" + g]: [Math.sin(a) * q, mix(-0.86, -0.13, k), Math.cos(a) * q - 0.22 * (1 - k)], ["fa" + g]: [Math.sin(a), 0.05 + 0.1 * (1 - k) + 0.014 * Math.sin(w * 1.8 + (g === "L" ? 0 : 1)), Math.cos(a) + 0.12 * (1 - k)], ["up" + g]: [0, 1, 0] }; };
    return P(READY, FISTS, bent("L", s.L, reach[0]), bent("R", s.R, reach[1]), { hips: [0.03 * Math.sin(s.i), 0.94 - low, 0], pelvis: [2, tw * 0.3, 0], spine: [5 + low * 90, tw * 0.3, 0], chest: [5 + 0.6 * Math.sin(w * 1.6), tw * 0.4, 0], head: [-low * 60, clamp(look * 57 - tw, -62, 62), 0], footL: [0.22 + wide, 0.09, 0.1 + low, 0, 22, 0], footR: [-0.24 - wide, 0.09, -0.08 - low, 0, -30, 0] });
  }
  /* the one who fires: each gun goes from one to the next */
  firing(s, f, t, now = 0) {
    const p = {}, G = this.guard(s, now); if (!f.shots.some((x) => x.from === s)) return G; let head = 0, near = 9;
    for (const g of ["L", "R"]) { const list = f.shots.filter((x) => x.from === s && x.gun === g); let a = s.near ? s[g] : g === "L" ? 1 : -1, t0 = 0, lift = 0; for (const x of list) { const go = Math.max(t0, x.t - 0.26); if (t >= x.t - 0.04) a = x.a; else if (t > go) a = mix(a, x.a, sm((t - go) / Math.max(0.01, x.t - 0.04 - go))); if (t < x.t - 0.04) break; t0 = x.t + 0.05; } for (const x of list) { const d = t - x.t; if (d > 0) lift = Math.max(lift, 0.4 * Math.min(1, d * 45) * Math.exp(-d * 8)); if (Math.abs(d) < near) { near = Math.abs(d); head = x.a; } } Object.assign(p, arm(g, a, lift)); }
    const aim = P(READY, FISTS, p, { pelvis: [2, 0, 0], chest: [3, 0, 0], head: [0, clamp((s.turn = mix(s.turn || 0, head, 0.18)) * 57, -62, 62), 0] });
    /* up from how they stood, and back to it afterwards */
    return f.win === s || t < f.last + 0.9 ? track([[0, G], [0.45, aim], [99, aim]], t) : track([[f.last + 0.9, aim], [f.last + 1.6, G], [99, G]], t);
  }

  /* ---- the films */
  wait(len, soft) { const f = this.film({ len, kind: "wait" }), t0 = this.seats[this.eye]; f.lens = (t) => (soft ? this.orbit(t) : t0 && t0.up && !this.watching ? this.behind(t, len < 9 ? sm(t / len) : 0) : this.orbit(t, 1)); return f; }
  film(o) { this.star(o.face || null); const f = Object.assign({ shots: [], act: new Map(), jolts: () => [], meHit: () => 99, close: () => false }, o); f.play = (t, now) => this.play(f, t, now); f.light = (t) => this.light(f, t); return f; }
  plan(o) {
    const me = this.seats[this.eye], up = this.seats.filter((s) => s.up), best = (o.best || []).map((id) => this.seat(id)).filter((s) => s && s.up), hurt = (o.hurt || []).map((h) => ({ s: this.seat(h.id), fall: h.fall })).filter((h) => h.s && h.s.up), act = new Map(), shots = []; let last = 0.8, meHit = 99, F = 0;
    if (o.kind === "shot" && best.length && hurt.length) {
      /* me first when I am hit, so the picture can stay on me for a moment; then around the circle */
      hurt.sort((a, b) => Number(b.s === me) - Number(a.s === me) || this.angle(best[0], a.s) - this.angle(best[0], b.s)); const gap = Math.min(0.42, 2.6 / Math.max(1, hurt.length - 1)); let t = 0.85, flip = 0;
      hurt.forEach((h, k) => { const from = best[k % best.length], a = this.angle(from, h.s), d = Math.hypot(h.s.x - from.x, h.s.z - from.z), gun = Math.abs(a) < 0.6 ? (flip++ % 2 ? "L" : "R") : a > 0 ? "L" : "R", land = t + clamp(d / 42, 0.07, 0.22); shots.push({ from, to: h.s, t, land, a, gun, fall: h.fall }); act.set(h.s, { hit: land, fall: h.fall, turn: this.angle(h.s, from) }); if (h.s === me) meHit = land; last = land; t += h.s === me && hurt.length > 1 ? 1.15 : gap; });
    } else for (const s of up) for (const g of s.near ? ["L", "R"] : []) { const t = 0.8 + (o.kind === "even" ? 0 : noise(s.i * 2 + (g === "L" ? 1 : 0)) * 0.45), to = s.near[g] || s; shots.push({ from: s, to, t, land: t + 0.16, a: s[g] + (o.kind === "even" ? 0 : (g === "L" ? -1 : 1) * 0.16), gun: g, [o.kind]: true }); last = 1.4; }
    const falls = hurt.some((h) => h.fall), win = o.win && this.seat(o.win); let len = last + (falls ? 2.9 : 2.1); if (win) { F = last + (falls ? 2.5 : 1.5); len = F + FLOURISH; }
    const eyeIs = !me || !me.up || this.watching ? "out" : best.includes(me) && shots.length ? "best" : meHit < 99 ? "hit" : "out", f = this.film({ len, kind: o.kind, shots, act, win, F, last, face: win ? win.id : best[0] && best[0] !== me ? best[0].id : hurt[0] && hurt[0].s.id });
    f.meHit = () => meHit; f.jolts = (t) => (shots.length > 12 ? shots.filter((x, i) => i % 3 === 0) : shots).filter((x) => t - x.t < 0.4 && t > x.t).map((x) => [x.t, x.to === me ? 0.04 : 0.012, 0.35]);
    f.close = (t) => (win && t >= F) || (eyeIs === "hit" && t >= meHit && t < meHit + 1.05);
    f.lens = (t) => {
      if (win && t >= F) { const c = portrait(t - F), w = V(...c.at), l = V(...c.to), up0 = V(0, 1, 0); for (const v of [w, l]) v.applyAxisAngle(up0, win.yaw).add(V(win.x, win.y, win.z)); return { ...c, at: w.toArray(), to: l.toArray() }; }
      if (eyeIs === "best") return t < last + 0.35 ? this.behind(t, sm(t / 2)) : this.above(t - last, 1);
      if (eyeIs === "hit") { if (t < meHit) { const b = this.behind(t, 1), k = sm(t / meHit), w = best[0]; return { ...b, to: [mix(b.to[0], w.x, k), mix(b.to[1], 1.2, k), mix(b.to[2], w.z, k)], fov: mix(b.fov, 27, k), focus: Math.hypot(w.x - me.x, w.z - me.z) + 2 }; } if (t < meHit + 1.05 || (hurt.length < 2 && !win)) { const x = t - meHit; return this.front(me, x); } }
      return this.above(t, 0.6);
    }; return f;
  }
  /* cameras */
  behind(t, k) { const R = this.R, x = RING.x, z = RING.z, d = R + 4.6 + R * 0.35; return { at: [x + 1.5, 1.5 + R * 0.1, z - d + 0.35 * k], to: [x + 0.1, 1.35 + R * 0.07, z + R], fov: 33 + 1.7 * Math.max(0, R - 5), focus: d + R * 0.5, blurry: 0.35 }; }
  above(t, k) { const R = this.R, a = -0.42 + 0.06 * t * k, d = R * 2 + 2.6; return { at: [RING.x + Math.sin(a) * d, 1.9 + R * 0.2, RING.z - Math.cos(a) * d], to: [RING.x, 1.3 + R * 0.06, RING.z + 1], fov: 36 + 14 / R, focus: d, blurry: 0.25 }; }
  orbit(t) { const c = this.above(t, 0.45); return c; }
  front(s, x) { const c = V(0.75 - 0.06 * x, 0.8, 2.7 + 0.12 * x).applyAxisAngle(V(0, 1, 0), s.yaw); return { at: [s.x + c.x, s.y + c.y, s.z + c.z], to: [s.x, s.y + 1.12 - 0.1 * x, s.z], fov: 38, focus: 2.7, blurry: 0.6 }; }

  play(f, t, now) {
    const S = this.S, dt = clamp(t - this.last, 0, 1 / 20), jump = t < this.last || t - this.last > 0.4; this.last = t; this.tick = (this.tick || 0) + 1; const skip = Math.ceil(this.seats.length / 12); S.stains.clear();
    for (const s of this.seats) {
      const m = s.man; if (!m) continue; const a = f.act.get(s); let p, turn = 0, hat = -1, wound = s.hurt ? 0.04 + 0.09 * s.hurt : 0, fists = true, moving = true;
      if (!s.up) { p = FELL; hat = 99; wound = 0.15; S.stains.set(s.i, 0.86, s.x + Math.sin(s.yaw) * 0.72, s.z + Math.cos(s.yaw) * 0.72, s.yaw, s.y); moving = this.tick < 4; }
      else if (a) {
        const h = a.hit, G = this.guard(s, now), x = t - h; turn = a.turn * 0.8 * sm((t - h + 0.4) / 0.36) * (a.fall ? 1 : 1 - sm((x - 1.6) / 0.6));
        p = x < 0 ? G : track(a.fall ? [[0, G], [0.24, hurtPose(HIT), out], [0.62, hurtPose(HIT)], [1.0, hurtPose(REEL)], [1.42, hurtPose(KNEEL), inn], [1.75, hurtPose(SWAY)], [2.2, FELL, inn], [99, FELL]] : [[0, G], [0.24, hurtPose(HIT), out], [0.7, hurtPose(HIT)], [1.2, hurtPose(REEL)], [2.0, G], [99, G]], x);
        if (x > 0) { wound = Math.max(wound, 0.05 + 0.1 * (1 - Math.exp(-x))); if (a.fall) { hat = x > 0.03 ? x : -1; const y = s.yaw + turn; S.stains.set(s.i, 0.86 * (1 - Math.exp(-Math.max(0, x - 2.3) * 0.9)), s.x + Math.sin(y) * 0.72, s.z + Math.cos(y) * 0.72, y, s.y); } }
      } else if (f.win === s && t >= f.F) { f.keys = f.keys || flourish(f.F, this.firing(s, f, f.F), true); p = track(f.keys, t); fists = t < f.F + 4.25; }
      else if (f.kind === "miss" && t > 1.7) { const G = this.firing(s, f, t, now); p = track([[1.7, G], [2.15, P(SHRUG, FISTS)], [2.9, P(SHRUG, FISTS)], [3.5, G]], t); }
      else p = f.shots.length ? this.firing(s, f, t, now) : this.guard(s, now);
      m.root.rotation.y = s.yaw + turn; m.hold("L", fists); m.hold("R", fists); if (f.win === s) { const x = t - f.F, k = x > 3.5 && x < 4.25 ? 3 * sm((x - 3.5) / 0.7) : 0; m.spin("L", k); m.spin("R", k); }
      if (jump) for (const c of m.cloth) c.fresh = true; m.pose(p); this.tools.hatOff(m, hat); m.rim.wound.value = wound;
      if (moving && (m === S.me || m === S.foe || (s.i + this.tick) % skip === 0)) { const w = V(1.2 + 0.7 * Math.sin(now * 1.3), 0.2, -2.2).applyAxisAngle(V(0, 1, 0), -s.yaw); m.drape(jump ? 1 / 60 : Math.min(1 / 30, dt * (m === S.me || m === S.foe ? 1 : skip)), w); }
    }
  }
  /* flashes, bolts and hits */
  light(f, t) {
    const S = this.S; S.hits.clear(); S.pops.clear(); S.muzzles.clear(); let new0 = null;
    f.shots.forEach((x, k) => {
      const d = t - x.t; if (d < -0.02 || !x.from.man) { x.at = null; return; } if (!x.at || d < 0.02) { x.at = x.from.man.guns[x.gun].localToWorld(V(0, 0.052, 0.25)); x.end = x.even ? x.at.clone().lerp(V(x.to.x, x.at.y, x.to.z), 0.5) : x.miss ? x.at.clone().add(V(Math.sin(x.from.yaw + x.a), 0.06 + 0.12 * noise(k), Math.cos(x.from.yaw + x.a)).multiplyScalar(16)) : V(x.to.x, x.to.y + 1.3, x.to.z); }
      const way = x.end.clone().sub(x.at).normalize(), i = k % MANY; if (d < 0.3) S.muzzles.set(i, d, x.at, way.clone().multiplyScalar(1.6)); const land = x.miss ? 0.45 : x.land - x.t; S.bolts.put(x.at, x.end, d / land, x.from.look.glow, x.even ? 0.5 : 1.6); if (d > 0 && d < 0.14) new0 = [x.at, 45 * (1 - d / 0.14)];
      const y = d - land; if (y > 0 && !x.miss) { const hole = x.even ? x.end : x.end.clone().addScaledVector(way, -0.13); S.pops.set(i, y, hole, way.clone().multiplyScalar(-1)); if (!x.even) S.hits.set(i, y, hole, way.clone().multiplyScalar(-0.9).add(V(0, 0.4, 0))); }
    });
    if (new0) { S.flash.position.copy(new0[0]); S.flash.intensity = new0[1]; }
    if (f.win && t >= f.F && f.win.man) { const w = t - f.F - 2.42; if (w > -0.5) { const g = f.win.man.guns[w > 0.45 ? "R" : "L"], q = V(Math.sin(f.win.yaw), 0, Math.cos(f.win.yaw)), a = g.localToWorld(V(0, 0.052, 0.25)); S.smoke.set(w > 0 ? w * 1.1 : (w + 0.5) * 0.35, a, w > 0 ? q.multiplyScalar(0.9).add(V(0, 0.12, 0)) : V(0, 0.35, 0)); } }
  }
}
