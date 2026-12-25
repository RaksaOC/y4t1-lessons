/* Last Hand on screen. The server (src/server/battle/cards.ts) says what happens and when; this only shows it. Each stage first puts the table the way the
   server says it is, then plays its scene over that, so a late, hidden or reloaded page is always right again by the next stage. */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { L, R, S, SIT, T, card, hurt, prepare as build, rest, sit } from "./saloon.js";
import { FISTS, P } from "./poses.js";
const V = (x, y, z) => new Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = (k) => 1 - Math.pow(1 - k, 3), pick = (a) => a[Math.floor(Math.random() * a.length)], calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const val = (h) => { let t = 0, a = 0; for (const [n] of h) { t += n === "A" ? 11 : "JQK".includes(n) ? 10 : +n; a += n === "A"; } while (t > 21 && a--) t -= 10; return t; };

/* ---- the clock: scenes run on one that can slow down; "real" jobs don't slow, "free" ones outlive their stage */
let rate = 1, want = 1, now = 0, real = 0, jobs = [];
const watch = new Set();
const anim = (dur, f, ease = (k) => k, o) => new Promise((r) => jobs.push({ t: 0, dur, f, ease, r, ...o })), wait = (s) => anim(s, () => {}), hold = (s, f = () => {}) => anim(s, f, undefined, { real: true });
const slow = (k, hard) => { want = k; if (hard) rate = k; };

/* ---- sound, all through the volume of the page */
const line = () => window.BattleSound?.line(), hit = (n, a) => window.BattleSound?.hit(n, a);
const amp = (c, to, t, v, a, d) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; };
function noise(v, a, d, f0, f1, q = 0.8, at = 0) { const s = line(); if (!s) return; const c = s.c, t = c.currentTime + at, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * (a + d + 0.05), c.sampleRate), x = b.getChannelData(0), F = c.createBiquadFilter(); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; n.buffer = b; F.type = "bandpass"; F.Q.value = q; F.frequency.setValueAtTime(f0, t); F.frequency.exponentialRampToValueAtTime(f1, t + a + d); n.connect(F); F.connect(amp(c, s.to, t, v, a, d)); n.start(t); }
function tone(v, a, d, f0, f1, type = "sine", at = 0) { const s = line(); if (!s) return; const t = s.c.currentTime + at, o = s.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(amp(s.c, s.to, t, v, a, d)); o.start(t); o.stop(t + a + d + 0.05); }
const snd = {
  slide: () => noise(0.32, 0.03, 0.2, 2600, 900, 0.7), land: () => { noise(0.4, 0.002, 0.05, 900, 300); tone(0.25, 0.002, 0.07, 170, 80); }, flip: () => { noise(0.3, 0.004, 0.06, 4200, 2200); noise(0.35, 0.002, 0.06, 1200, 400, 0.8, 0.13); }, knock: () => { tone(0.4, 0.002, 0.06, 190, 90); tone(0.4, 0.002, 0.06, 180, 85, "sine", 0.14); },
  heart: (v) => { tone(0.75 * v, 0.008, 0.13, 62, 38); tone(0.5 * v, 0.008, 0.12, 54, 34, "sine", 0.17); }, tick: () => noise(0.2, 0.001, 0.03, 3600, 2600, 3), shot: () => { hit("bang"); noise(0.9, 0.002, 0.35, 1500, 120, 0.5); tone(0.9, 0.002, 0.3, 120, 34); }, whoosh: () => noise(0.55, 0.18, 0.4, 500, 2600, 0.9), time: () => { tone(0.4, 0.02, 1.3, 190, 38, "triangle"); noise(0.3, 0.05, 1.1, 1800, 160, 0.6); },
  glass: () => { for (let i = 0; i < 14; i++) tone(0.09, 0.001, 0.1 + Math.random() * 0.25, 2400 + Math.random() * 5200, 2000 + Math.random() * 4000, "triangle", Math.random() * 0.22); noise(0.5, 0.001, 0.22, 6500, 3600, 0.6); }, scrape: () => noise(0.4, 0.1, 0.5, 700, 1900, 1.6), pop: () => { noise(0.6, 0.002, 0.2, 1500, 160, 0.6); tone(0.5, 0.002, 0.16, 150, 50); }, cock: () => { noise(0.45, 0.001, 0.03, 2600, 1800, 2); noise(0.5, 0.001, 0.04, 1700, 1100, 2, 0.11); }, good: () => [440, 554, 659].forEach((f, i) => tone(0.14, 0.004, 0.3, f, f, "triangle", i * 0.06)), bad: () => [196, 185, 147].forEach((f, i) => tone(0.2, 0.01, 0.35, f, f * 0.97, "sawtooth", i * 0.09)), hit: () => { tone(0.8, 0.002, 0.3, 95, 30); noise(0.5, 0.002, 0.14, 420, 140); },
};
let hum = null;
function drone(on) {
  if (hum) { const { g, o, c } = hum; hum = null; g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0.0001, c.currentTime, 0.25); for (const x of o) x.stop(c.currentTime + 1.5); } const s = on && line(); if (!s) return;
  const c = s.c, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(130, t); f.frequency.linearRampToValueAtTime(760, t + on); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17, t + on); f.connect(g); g.connect(s.to); hum = { g, c, o: [55, 55.6, 82.2, 110.7].map((x) => { const q = c.createOscillator(); q.type = "sawtooth"; q.frequency.value = x; q.frequency.linearRampToValueAtTime(x * 1.12, t + on); q.connect(f); q.start(); return q; }) };
}

/* ---- the page over the scene */
let host = null, box = null, io = null, on = false, view = null, world = null, sid = -1, endAt = 0, lobby = false;
const $ = (q) => box.querySelector(q), left = () => Math.max(0, (endAt - performance.now()) / 1000), size = () => [host?.clientWidth || innerWidth, host?.clientHeight || innerHeight], tall = () => { const [w, h] = size(); return w / h < 0.8; };
const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function cracks() { let h = ""; const X = 1080, Y = 330; for (let i = 0; i < 17; i++) { let a = i * 0.37 + Math.sin(i * 9) * 0.18, x = X, y = Y, d = `M${x} ${y}`; for (let k = 0; k < 7; k++) { a += Math.sin(i * 7 + k * 5) * 0.28; const l = 40 + k * 34; x += Math.cos(a) * l; y += Math.sin(a) * l * 0.8; d += `L${x.toFixed()} ${y.toFixed()}`; } h += `<path d="${d}" stroke-width="${(2.6 - (i % 3) * 0.7).toFixed(1)}"/>`; } for (const r of [46, 104, 190]) h += `<path d="${Array.from({ length: 18 }, (_, k) => { const a = k / 18 * 6.283, q = r * (1 + 0.16 * Math.sin(k * 7 + r)); return (k ? "L" : "M") + (X + Math.cos(a) * q).toFixed() + " " + (Y + Math.sin(a) * q * 0.8).toFixed(); }).join("")}Z" stroke-width="1.6"/>`; return h; }
const PAGE = `<div class="lh-fx lh-cold"></div><div class="lh-tags"></div><div class="lh-who"></div><div class="lh-res" role="status"></div><div class="lh-q3"></div><div class="lh-pick"></div><div class="lh-fx lh-red"></div><div class="lh-fx lh-pulse"></div><div class="lh-fx lh-crack"><svg viewBox="0 0 1600 900" preserveAspectRatio="none">${cracks()}</svg></div><div class="lh-dodge">Dodge!</div><div class="lh-cap"></div><div class="lh-ask"></div>`;
const again = (e) => { e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; };
function cap(t, how = "") { const e = $(".lh-cap"); e.textContent = t || ""; e.className = "lh-cap " + how; if (t) { again(e); io.say(t); } }
const pips = (n) => [1, 2, 3].map((i) => `<i class="${i > n ? "o" : ""}"></i>`).join("");

/* ---- the people */
let men = [], seats = [], me = null, focus = null;
const by = (id) => seats.find((p) => p.id === id);
const SLUMP = P(SIT, { hips: [0, 0.57, 0.06], pelvis: [10, 0, 0], spine: [34, 6, 6], chest: [24, 4, 6], head: [22, 34, 10], uaL: [0.5, 0.15, 0.9], faL: [-0.5, 0.35, 0.8], uaR: [-0.62, 0.05, 0.9], faR: [-0.1, 0.4, 0.9], cuL: [20, 26, 8], cuR: [24, 30, 8] });
const DUCK = (s) => P(SIT, { hips: [0.14 * s, 0.56, -0.02], pelvis: [6, 0, -14 * s], spine: [20, 0, -26 * s], chest: [14, 0, -18 * s], head: [6, 0, 12 * s], uaL: [0.6, -0.5, 0.7], faL: [-0.3, 0.5, 0.8], uaR: [-0.6, -0.5, 0.7], faR: [0.3, 0.5, 0.8] });
const WINCE = P(SIT, L(0.3, 1.36, 0.34), R(0.3, 1.36, 0.34), { spine: [-7, 0, 0], chest: [-5, 0, 0], head: [16, 0, 7], cuL: [6, 10, 0], cuR: [6, 10, 0], upL: [0.4, 0.2, -1], upR: [-0.4, 0.2, -1] });
const PROUD = P(SIT, FISTS, L(0.24, 1.2, 0.4), { spine: [-4, 0, 0], chest: [-5, 0, 0], head: [4, 8, -5], uaR: [-0.62, -0.62, 0.5], faR: [0.12, 0.95, 0.3], upR: [0, 0, 1] });
const headOf = (p) => (p === me && fp ? S.cam.position.clone() : p.m.b.head.getWorldPosition(V(0, 0, 0)).add(V(0, 0.1, 0)));
function goal(p, t) {
  if (p.mode === "hurt") return hurt; if (p.mode === "slump") return SLUMP; if (p.mode === "duck") return DUCK(p.side || 1); if (p.mode === "wince") return WINCE; if (p.mode === "proud") return PROUD;
  const w = t * 0.95 + p.i * 7.3, n = (f, s) => Math.sin(w * f + s) * 0.6 + Math.sin(w * f * 1.73 + s * 2.1) * 0.4, at = p.look || V(0, T, 0), a = wrap(Math.atan2(at.x - p.m.root.position.x, at.z - p.m.root.position.z) - p.m.root.rotation.y), flat = Math.hypot(at.x - p.m.root.position.x, at.z - p.m.root.position.z), pitch = clamp(Math.atan2(1.2 - at.y, flat) * 57, -12, 32), yaw = clamp(a * 57, -78, 78);
  if (p.mode === "aim") { const th = a * 0.4, k = a - th, up = (p.kick || 0) * 0.75, sway = 0.012, rise = clamp((at.y - (p.track === me && fp ? 0.04 : 0.1) - 1.06) / Math.max(0.5, flat - 0.1), -0.2, 0.5); return P(SIT, FISTS, L(0.24, 1.2, 0.4), { hips: [0, 0.62, 0.05], spine: [7, th * 57, 0], chest: [4, 0, 0], head: [2, clamp((a - th) * 57, -60, 60), 4], uaR: [Math.sin(k), rise + up - 0.08 + sway * n(2.1, 1), Math.cos(k)], faR: [Math.sin(k) + sway * n(1.7, 3), rise + up * 1.5 + 0.03, Math.cos(k)], upR: [0, 1, 0] }); }
  const b = rest[p.i], N = p.nerve, tap = p.tap > t ? Math.max(0, Math.sin(t * 17)) * 22 : 0, jit = N * 0.9 * Math.sin(t * 31 + p.i);
  return P(b, { hips: [b.hips[0] + 0.02 * n(0.31, 1), 0.575 + 0.005 * n(0.5, 2), -0.02 + 0.025 * n(0.23, 3)], pelvis: [-2, 0, 1.6 * n(0.27, 9)], spine: [b.spine[0] + 3.4 * n(0.27, p.i) + N * 5, yaw * 0.06, 2.6 * n(0.19, 4)], chest: [b.chest[0] + 1.5 * Math.sin(t * (1.5 + N) + p.i), yaw * 0.09, 1.5 * n(0.33, 5)], head: [pitch + 2.4 * n(0.7, 5) + jit, yaw * 0.82, 4 * n(0.3, 6)], cuR: [b.cuR[0] + tap, b.cuR[1] + tap * 0.5, b.cuR[2]], cuL: b.cuL.map((x, i) => x + 5 * n(0.9, i)) });
}
const QUICK = { hurt: 20, duck: 15, aim: 8, slump: 5, wince: 9, proud: 5, idle: 4.5 };
function live(p, dt, t) {
  if (t > p.next && p.mode === "idle") { p.next = t + 0.8 + Math.random() * 2.8; const r = Math.random(), o = pick(seats.filter((x) => x !== p && x.alive)); p.look = focus && r < 0.75 ? focus.clone() : r < 0.45 ? slot(p, 0, 2).pos : r < 0.6 ? V(0, T, 0.1) : o ? headOf(o) : p.look; if (Math.random() < 0.22 + p.nerve * 0.4) p.tap = t + 0.7 + Math.random(); }
  if (p.track) p.look = headOf(p.track); p.kick = (p.kick || 0) * Math.exp(-dt * 7); const g = goal(p, t), k = 1 - Math.exp(-dt * (QUICK[p.mode] || 5)), kh = 1 - Math.exp(-dt * Math.max(7, QUICK[p.mode] || 5)); p.pose = p.pose || P(g);
  for (const n in g) { const a = p.pose[n], q = n === "head" ? kh : k; p.pose[n] = a ? a.map((v, i) => v + ((g[n][i] ?? 0) - v) * q) : g[n].slice(); } p.m.pose(p.pose);
}
const stare = (v) => { focus = v; for (const p of seats) if (v) p.next = Math.min(p.next, now + Math.random() * 0.5); };
/* hat, glass and body for the lives somebody has left */
function dress(p) {
  const h = p.m.hat; if (p.lives > 2) { if (p.lost) { S.sc.remove(p.lost); p.lost = null; } if (h.parent !== p.m.b.head) { p.m.b.head.add(h); h.position.set(0, 0, 0); h.quaternion.identity(); } h.visible = true; } else if (!p.lost) h.visible = false;
  p.m.bowl.visible = p.lives > 1; p.alive = p.lives > 0;
}
const free = (p) => { p.lives = 3; dress(p); p.id = null; p.m.hold("R", false); p.m.root.visible = false; for (const q of p.m.stool) q.visible = false; for (const c of p.cards) S.table.remove(c.g); p.cards = []; };
/* who sits where. People keep their stool while the table stays the same; I always sit nearest, or the gap does when I only watch */
function lineup(list, mine, fresh) {
  const ids = list.map((s) => s.id); if (fresh || ids.some((id) => !by(id)) || !!me !== ids.includes(mine)) {
    const at = ids.indexOf(mine), l = at > 0 ? [...ids.slice(at), ...ids.slice(0, at)] : ids, order = world.players.map((p) => p.id); for (const p of men) if (p.id && !ids.includes(p.id)) free(p);
    seats = l.map((id, k) => { let p = men.find((x) => x.id === id); if (!p) { const w = Math.max(0, order.indexOf(id)); for (let i = 0; i < 6 && !p; i++) { const q = men[(w + i) % 6]; if (!q.id) p = q; } p.id = id; p.pose = null; } p.a = Math.PI + (k + (at < 0 ? 0.5 : 0)) * Math.PI * 2 / l.length; sit(p.m, p.a); return p; }); me = by(mine) || null; spread = seats.length;
  } else { for (const p of seats) if (!ids.includes(p.id)) free(p); seats = seats.filter((p) => p.id); }
  for (const s of list) { const p = by(s.id); p.name = s.id === mine ? "You" : world.players.find((x) => x.id === s.id)?.name || ""; } tagsFor();
}
let shownTags = "";
function tagsFor() { if (!box) return; const k = seats.map((p) => p.id + p.name).join(); if (k === shownTags) return; shownTags = k; $(".lh-tags").innerHTML = seats.map((p) => `<div class="lh-tg"><span>${esc(p.name)}</span><span class="lh-lv"></span><b></b></div>`).join(""); seats.forEach((p, i) => { p.tag = $(".lh-tags").children[i]; }); }
const sum = (p) => val(p.cards.map((c) => c.v || ["2"]));
function paint() { if (!box) return; for (const p of seats) { const e = p.tag, shown = p === me || p.open, s = shown ? sum(p) : 0; e.classList.toggle("over", s > 21); e.classList.toggle("best", !!p.best); e.classList.toggle("set", !!p.set); e.querySelector("b").textContent = p.cards.length ? (shown ? s : "?") : ""; e.querySelector("b").hidden = !p.cards.length; e.querySelector(".lh-lv").innerHTML = pips(p.lives); } roster(); }
/* everyone who plays and the lives they have left; in a big class my table, and how many are left. A hit shows once it has landed */
let listed = "";
function roster() {
  const all = world.players.filter((p) => p.state !== "watch"), life = (p) => by(p.id)?.lives ?? p.hp, list = all.length > 8 ? all.filter((p) => by(p.id)) : all, mine_ = all.find((p) => p.id === world.me);
  const h = (me ? "" : `<b class="lh-off">${mine_ ? "You’re out" : "Watching"}</b>`) + (all.length > 8 ? `<b>${all.filter((p) => life(p) > 0).length} left</b>` : "") + list.map((p) => `<span class="${life(p) > 0 ? "" : "x"}${p.id === world.me ? " me" : ""}"><b>${esc(p.id === world.me ? "You" : p.name)}</b>${life(p) > 0 ? `<i class="lh-lv">${pips(life(p))}</i>` : "<em>Out</em>"}</span>`).join("");
  if (h !== listed || !$(".lh-who").firstChild) $(".lh-who").innerHTML = listed = h;
}
const nameOf = (id) => (id === world.me ? "You" : world.players.find((p) => p.id === id)?.name || ""), join = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "");
function panel(title, all) {
  const mine_ = all.filter((r) => r[0] === "You"), l = [...mine_, ...all.filter((r) => r[0] !== "You")], more = l.length > 8 ? l.slice(7) : [], rows = more.length ? [...l.slice(0, 7), [more.length > 4 ? more.slice(0, 3).map((r) => r[0]).join(", ") + " and " + (more.length - 3) + " more" : join(more.map((r) => r[0])), more[0][1], more[0][2]]] : l; const e = $(".lh-res"); e.innerHTML = `<h3>${esc(title)}</h3><ul>${rows.map(([n, t, k]) => `<li class="${k}"><b>${esc(n)}</b><span>${esc(t)}</span></li>`).join("")}</ul>`; e.className = "lh-res on" + (rows.length > 4 ? " two" : ""); io.say(title + ": " + rows.map((r) => r[0] + " " + r[1]).join(", ")); }
/* what the round came to. It goes by the clock of the server, so it is told even where the scene could not keep up */
let outs = new Set();
function told() {
  jobs = jobs.filter((j) => j.free); shots = []; thaw(); cap(); shut(); $(".lh-pick").className = "lh-pick"; for (const s of view.seats) { const p = by(s.id); if (!p) continue; p.lives = s.lives; dress(p); p.mode = p.alive ? "idle" : "slump"; p.track = null; }
  const left_ = (n) => (n === 1 ? "1 life left" : n + " lives left"), rows = view.seats.filter((s) => s.fate).map((s) => (s.fate === "dodge" ? [nameOf(s.id), "dodged", "ok"] : s.lives ? [nameOf(s.id), "hit, " + left_(s.lives), "hit"] : [nameOf(s.id), "out", "out"])), far = world.players.filter((p) => p.state !== "watch" && !p.hp && !outs.has(p.id) && !by(p.id)).map((p) => [p.name, "out", "out"]);
  const from = view.gun && nameOf(view.gun); panel(from ? (from === "You" ? "You shot" : from + " shot") : "Everyone went over", [...rows, ...far].concat(rows.length + far.length ? [] : [["Nobody", "was hit", "ok"]])); outs = new Set(world.players.filter((p) => !p.hp).map((p) => p.id)); $(".lh-crack").classList.toggle("on", !!me && me.lives === 1); paint(); go({ ...home(), at: [0, 2.02, me ? -1.75 : -2.35], to: [0, 0.76, 0.08], fov: 52 }, 2.5); fp = false;
}
function place() {
  const [W, H] = size(), l = []; for (const p of seats) { const e = p.tag, pin = p === me && fp; e.classList.toggle("pin", pin); if (pin) { e.style.display = ""; e.style.translate = ""; continue; } const v = headOf(p).add(V(0, p.lives > 2 ? 0.3 : 0.2, 0)).project(S.cam), see = v.z < 1 && Math.abs(v.x) < 1.02 && v.y > -1 && p.alive; e.style.display = see ? "" : "none"; if (see) l.push({ e, x: clamp((v.x + 1) / 2 * W, 80, W - 80), y: Math.max((1 - v.y) / 2 * H, $(".lh-dodge.on") && !tall() ? 134 : W < 600 ? 172 : 122) }); }
  l.sort((a, b) => a.y - b.y).forEach((t, i) => { for (const o of l.slice(0, i)) if (Math.abs(t.x - o.x) < 150 && Math.abs(t.y - o.y) < 32) t.y = o.y + 34; t.e.style.translate = `calc(${t.x}px - 50%) calc(${t.y}px - 100%)`; });
}
const heat = { v: 0, next: 0 };
function pulse(t) { if (heat.v <= 0 || t < heat.next) return; heat.next = t + mix(1.05, 0.42, heat.v); snd.heart(0.45 + 0.55 * heat.v); const e = $(".lh-pulse"); e.style.setProperty("--p", 0.25 + 0.6 * heat.v); again(e); }

/* ---- the cards */
const TOP = V(0.02, T + 0.066, 0.1);
function slot(p, k, n) { const a = p.a, mine = p === me, r = mine ? 0.63 : 0.6, gap = mine ? 0.165 : 0.098, o = (k - (n - 1) / 2) * gap; return { pos: V(Math.sin(a) * r + Math.cos(a) * o, T + 0.005 + k * 0.0025, Math.cos(a) * r - Math.sin(a) * o), yaw: a + (k - (n - 1) / 2) * 0.07, size: mine ? 1.2 : 0.92 }; }
function make(v, glow) { const g = new Group(), c = card(v?.[0], v?.[1], glow || 0), o = { v, g, c, up: false }; g.rotation.order = "YXZ"; g.position.copy(TOP); g.rotation.set(-Math.PI / 2, 0.25, 0); c.rotation.y = Math.PI; g.scale.setScalar(0.95); g.add(c); S.table.add(g); return o; }
function glide(o, to, dur = 0.42, turn = 0, hop = 0.05) { const a = o.g.position.clone(), y0 = o.g.rotation.y, x0 = o.g.rotation.x, s0 = o.g.scale.x, y1 = y0 + wrap(to.yaw - y0) + turn; snd.slide(); return anim(dur, (k) => { o.g.position.lerpVectors(a, to.pos, k); o.g.position.y += Math.sin(Math.PI * k) * hop; o.g.rotation.y = mix(y0, y1, k); o.g.rotation.x = mix(x0, -Math.PI / 2, Math.min(1, k * 1.4)); o.g.scale.setScalar(mix(s0, to.size, k)); }, out).then(() => snd.land()); }
function flip(o, dur = 0.34, lift = 0.13) { const f0 = o.c.rotation.y, y = o.g.position.y; o.up = !o.up; snd.flip(); return anim(dur, (k) => { o.c.rotation.y = f0 + Math.PI * sm(k); o.g.position.y = y + Math.sin(Math.PI * Math.pow(k, 0.8)) * lift; }).then(() => anim(0.12, (k) => { o.g.position.y = y + Math.sin(Math.PI * k) * 0.012; })); }
async function give(p, o, turn = Math.PI * 2) { p.cards.push(o); const n = p.cards.length; await Promise.all(p.cards.map((c, k) => glide(c, slot(p, k, n), c === o ? 0.46 : 0.25, c === o ? turn : 0, c === o ? 0.05 : 0.004))); }
async function toss(p, o) { p.cards.splice(p.cards.indexOf(o), 1); const n = p.cards.length; if (o.up) flip(o, 0.3, 0.1); p.cards.forEach((c, k) => glide(c, slot(p, k, n), 0.3, 0, 0.004)); await wait(0.12); await glide(o, { pos: TOP, yaw: 0.25, size: 0.95 }, 0.42, Math.PI * 2, 0.09); S.table.remove(o.g); }
/* the hand somebody should have, right now and without moving */
function snap(p, s, up) {
  const want = s.hand || Array(s.n).fill(null), same = want.length === p.cards.length && want.every((v, i) => (v ? v.join() : "") === (p.cards[i].v ? p.cards[i].v.join() : ""));
  if (!same) { for (const c of p.cards) S.table.remove(c.g); p.cards = want.map((v) => make(v)); }
  p.cards.forEach((c, k) => { const t = slot(p, k, p.cards.length); c.g.position.copy(t.pos); c.g.rotation.set(-Math.PI / 2, t.yaw, 0); c.g.scale.setScalar(t.size); c.up = up; c.c.rotation.y = up ? 0 : Math.PI; });
}

/* ---- camera: glides to wherever it is wanted, breathes, and shakes */
const POV = { at: [0, 1.5, -1.74], to: [0, 0.98, 0.1], fov: 50, focus: 1.6, blurry: 0.12 }, LOOKDOWN = { at: [0, 1.62, -1.5], to: [0, 0.8, -0.12], fov: 46, focus: 1.35, blurry: 0.15 }, WATCH = { at: [0, 1.95, -2.35], to: [0, 0.9, 0.1], fov: 46, focus: 2.4, blurry: 0.1 };
let C = null, goalC = POV, soft = 3, shake = 0, shift = 0, wantShift = 0, fp = false, lean = 0, wantLean = 0;
const go = (c, k = 3) => { goalC = c; soft = k; }, cut = (c) => { goalC = c; C = { at: c.at.slice(), to: c.to.slice(), fov: c.fov, focus: c.focus, blurry: c.blurry }; }, home = () => (me ? POV : WATCH);
function side(a, b) {
  const A = a.m.root.position, B = b.m.root.position;
  if (tall()) { const d = B.clone().sub(A).setY(0).normalize(), c = A.clone().addScaledVector(d, -0.75).add(V(d.z, 0, -d.x).multiplyScalar(0.62)); return { at: [c.x, 1.72, c.z], to: [mix(B.x, A.x, 0.25), 0.98, mix(B.z, A.z, 0.25)], fov: 56, focus: c.distanceTo(B), blurry: 0.25 }; }
  /* between two seats, square to the shot, and nobody's hat in front of either of them */
  const d = A.clone().sub(B).normalize(), m = A.clone().add(B).multiplyScalar(0.5); let best = null;
  for (let k = 0; k < 24; k++) for (const [r, y] of [[2.3, 1.68], [2.15, 2.05]]) { const q = k * Math.PI / 12, v = V(Math.sin(q), 0, Math.cos(q)), c = v.clone().multiplyScalar(r); let s = 1 - Math.abs(v.dot(d)) + (v.x > 0.3 ? 0.12 : 0) + (v.z < 0 ? 0.1 : 0) - (y > 2 ? 0.12 : 0); for (const p of seats) { const w = p.m.root.position.clone().sub(c), l = w.length(); if (l < 0.75) s -= 1; if (p === a || p === b) { if (l < 1.5) s -= 0.7; continue; } for (const t of [A, B]) { const u = t.clone().sub(c), g = Math.acos(clamp(u.dot(w) / u.length() / l, -1, 1)); if (l < u.length() && g < (y > 2 ? 0.2 : 0.3)) s -= 0.6 * (1 - g / 0.3) + 0.15; } } if (!best || s > best.s) best = { s, c, y }; }
  return { at: [best.c.x, best.y, best.c.z], to: [m.x * 0.75, 1.02, m.z * 0.75], fov: 49, focus: best.c.distanceTo(m), blurry: 0.18 };
}
/* over the shoulder of whoever shoots several at once */
const over = (p) => { const x = p.m.root.position; return { at: [x.x * 1.62 + x.z * 0.3, 2.28, x.z * 1.62 - x.x * 0.3], to: [-x.x * 0.35, 0.88, -x.z * 0.35], fov: 54, focus: 2.8, blurry: 0.1 }; };

/* ---- things that fly */
let shots = [], flashAt = null, dark = 1, wantDark = 1, red = 0, swing = 0.02, puffs = [], gun = null;
const BITS = new BufferGeometry(); BITS.setAttribute("position", new Float32BufferAttribute([0, 0.02, 0, -0.016, -0.012, 0.004, 0.018, -0.01, -0.004], 3));
function shards(at, dir) { snd.glass(); const m = new MeshBasicMaterial({ color: "#c8f4ff", transparent: true, opacity: 0.75, side: DoubleSide, depthWrite: false }), l = Array.from({ length: 44 }, () => { const q = new Mesh(BITS, m), a = Math.random() * 6.28, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z); q.position.copy(at).add(V(Math.cos(a) * r, z, Math.sin(a) * r).multiplyScalar(0.14)); q.scale.setScalar(0.6 + Math.random() * 1.7); q.userData.v = V(Math.cos(a) * r, z + 0.5, Math.sin(a) * r).multiplyScalar(0.9 + Math.random()).addScaledVector(dir, 1.1); q.userData.w = V(Math.random() * 14, Math.random() * 14, Math.random() * 14); S.sc.add(q); return q; }); let last = 0; anim(1.9, (k) => { const d = (k - last) * 1.9; last = k; for (const q of l) { q.userData.v.y -= 6 * d; q.position.addScaledVector(q.userData.v, d); const floor = Math.hypot(q.position.x, q.position.z) < 0.95 ? T + 0.01 : 0.01; if (q.position.y < floor) { q.position.y = floor; q.userData.v.set(q.userData.v.x * 0.5, -q.userData.v.y * 0.25, q.userData.v.z * 0.5); q.userData.w.multiplyScalar(0.4); } q.rotation.x += q.userData.w.x * d; q.rotation.y += q.userData.w.y * d; } m.opacity = 0.75 * (1 - Math.max(0, k - 0.7) / 0.3); }, undefined, { free: true }).then(() => { for (const q of l) S.sc.remove(q); m.dispose(); }); }
function flyHat(p, at, v) { const h = p.m.hat, g = new Group(); h.visible = true; if (at) { g.position.copy(at); S.sc.add(g); g.add(h); h.position.set(0, -0.2, 0); h.quaternion.identity(); } else { h.updateWorldMatrix(true, false); h.localToWorld(g.position.set(0, 0.2, 0)); S.sc.add(g); g.updateMatrixWorld(true); g.attach(h); } p.lost = g; const w = V(-7 + Math.random() * 3, 3, 4 + Math.random() * 3); let last = 0, still = false; const q0 = new Quaternion(); anim(2.2, (k) => { const d = (k - last) * 2.2; last = k; if (still) return; v.y -= 4.6 * d; g.position.addScaledVector(v, d); g.rotation.x += w.x * d; g.rotation.y += w.y * d; g.rotation.z += w.z * d * 0.4; const floor = Math.hypot(g.position.x, g.position.z) < 0.92 ? T + 0.045 : 0.05; if (v.y < 0 && g.position.y < floor) { g.position.y = floor; if (v.y < -1.2) { v.set(v.x * 0.45, -v.y * 0.28, v.z * 0.45); w.multiplyScalar(0.35); snd.land(); } else { still = true; const a = g.quaternion.clone(), yaw = g.rotation.y; g.rotation.set(0.06, yaw, 0.04); q0.copy(g.quaternion); g.quaternion.copy(a); anim(0.18, (e) => g.quaternion.slerpQuaternions(a, q0, e), undefined, { free: true }); } } }, undefined, { free: true }); }
const muzzle = (p) => p.m.guns.R.localToWorld(V(0, 0.052, 0.25));
function bang(p) { snd.shot(); p.kick = 1; const at = muzzle(p); flashAt = { at, t: 0 }; shake = Math.max(shake, 0.05); swing = Math.max(swing, 0.17); return at; }
const bolt = (from, at, to, k, long) => { const s = { from: at, to, k, color: from.m.look.glow, long }; shots.push(s); return s; };
/* where a shot at somebody goes: the hat, the glass or the chest */
const aimAt = (p) => { const h = headOf(p); return p === me && fp ? V(0.03, 1.4, -1.45) : h.add(V(0, p.lives > 2 ? 0.12 : p.lives > 1 ? 0.02 : -0.35, 0)); };
function draws(p, at) { gun.visible = false; p.m.hold("R", true); p.mode = "aim"; p.track = at; }

/* ---- the question */
let asked = "";
function ask(q, how = "") {
  const e = $(".lh-ask"), solved = q.a !== undefined, may = !!me?.alive && !solved, id = how + q.q + q.opts.join("|"), same = asked === id && e.classList.contains("on"); asked = id; e.className = "lh-ask on " + how + (may ? "" : " shut"); if (same) return mark(q); e.innerHTML = `<div class="lh-tm"><i></i></div><h3>${q.q}</h3>${may ? hint(how) : ""}<div class="lh-hand ${Outlaws.size(q.opts)}" style="--n:${q.opts.length}">${q.opts.map((t, i) => Outlaws.card(i, t, !may || q.pick >= 0)).join("")}</div>`; mark(q, true); io.typeset(e);
}
function mark(q, fresh) {
  const e = $(".lh-ask"), solved = q.a !== undefined; if (q.pick >= 0 || solved) e.classList.add("chose");
  e.querySelectorAll("button").forEach((b, i) => {
    const c = b.classList, mine = q.pick === i, ok = q.a === i, no = mine && !ok && (solved || !!q.wrong); b.disabled = b.disabled || q.pick >= 0 || solved;
    if (mine && !c.contains("mine")) { c.add("mine"); if (!fresh) toTable(e, b); } if (ok && !c.contains("ok")) { c.add("ok"); Outlaws.star(b); }
    if (no && !c.contains("no")) { c.add("no"); Outlaws.hole(b, 50, 26).classList.add("new"); if (!fresh) { snd.pop(); Outlaws.flash(); c.remove("flew"); c.add("fall"); } }
  });
}
/* the card you chose goes to the middle of the table, if there is room for it over the question */
function toTable(e, b) {
  if (calm || e.classList.contains("dodge")) return; const h = b.offsetHeight, y = e.querySelector("h3").getBoundingClientRect().top, room = y - (tall() ? 134 : 104), s = Math.min(0.86, room / h); if (s < 0.5) return;
  b.classList.add("thrown"); b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); b.style.setProperty("--ts", 1); const r = b.getBoundingClientRect();
  b.style.setProperty("--tx", size()[0] / 2 - r.left - r.width / 2 + "px"); b.style.setProperty("--ty", y - 14 - h * s / 2 - r.top - r.height / 2 + "px"); b.style.setProperty("--ts", s); b.classList.add("flew"); snd.slide(); setTimeout(() => snd.land(), 560);
}
/* what the answer will do, while the game is new: a question for a card in the first round, and every shot */
const hint = (how) => { const l = how === "dodge" ? (view.stage === "dodge" ? ["you dodge", "you lose a life"] : null) : view.round > 1 ? null : [sum(me) > 21 ? "throw one card back" : "you choose your card", "you must take a hidden card"]; return l ? `<p class="lh-tip"><span class="y"><b>Right</b>${l[0]}</span><span class="n"><b>Wrong</b>${l[1]}</span></p>` : ""; };
const shut = () => { $(".lh-ask").className = "lh-ask"; wantShift = 0; };
/* the time left, and a heart that beats harder as it runs out */
function clock(from = 0) { const all = left(); let last = 6; watch.add(() => { const l = left(), i = $(".lh-ask .lh-tm i"), n = Math.ceil(l); if (i) i.style.width = clamp(l / Math.max(all, view.total / 1000 - from), 0, 1) * 100 + "%"; if (l < 5 && n < last && view.q?.pick < 0) { last = n; snd.tick(); } if (from === 0) heat.v = !me ? 0 : Math.max(sum(me) > 16 ? 0.25 : 0, l < 5 && view.q?.pick < 0 ? 0.4 + (5 - l) * 0.1 : 0); }); }
function answer(i) { const q = view?.q; if (!q || q.pick >= 0 || q.a !== undefined || !me?.alive || i >= q.opts.length || !$(".lh-ask.on")) return; q.pick = i; mark(q); hit("lock"); navigator.vibrate?.(30); me.set = true; paint(); io.send("answer", { at: view.sid, pick: i }); }
let choose = null;
/* buttons over things in the scene; answers with the one that was pressed, or -1 when time is up */
function choice(html) { const e = $(".lh-pick"), all = Math.max(0.5, left() - 0.5); e.innerHTML = html + '<div class="lh-cd"><i></i></div>'; e.className = "lh-pick on"; const t0 = real; return new Promise((r) => { const f = () => { const l = all - (real - t0), i = e.querySelector(".lh-cd i"); if (i) i.style.width = clamp(l / all, 0, 1) * 100 + "%"; if (l <= 0) end(-1); }, end = (k) => { watch.delete(f); choose = null; e.className = "lh-pick"; e.innerHTML = ""; r(k); }; watch.add(f); choose = end; }); }
const at2 = (v, edge = 0) => { const p = v.clone().project(S.cam); return `left:${clamp((p.x + 1) * 50, edge, 100 - edge)}%;top:${(1 - p.y) * 50}%`; };

/* ---- what happens to the others while I look at my own card */
function moves() {
  for (const s of view.seats) {
    const p = by(s.id); if (!p || p === me || !s.act || p.did === s.act) continue; const first = !p.did; p.did = s.act; if (!first) continue;
    wait(0.15 + Math.random() * 0.8).then(async () => { if (s.act === "blind") p.nerve = Math.min(1, p.nerve + 0.35); if (p.cards.length < s.n) await give(p, make(null)); else if (p.cards.length > s.n) await toss(p, pick(p.cards)); else { snd.knock(); p.tap = now + 0.35; } paint(); });
  }
}
async function offer(list) {
  const l = list.map((v, i) => { const o = make(v, 0.25); o.x = list.length > 1 ? 0.17 - i * 0.34 : 0; o.c.traverse((q) => { q.castShadow = false; }); return o; }); go(POV); wantShift = tall() ? 0 : 0.07; stare(V(0, 1.2, -0.5)); cap(list.length > 1 ? "Fast! Take one, or leave both" : "Take it or leave it", "top");
  await Promise.all(l.map(async (o, i) => { await wait(i * 0.12); const a = o.g.position.clone(); snd.slide(); await anim(0.5, (k) => { o.g.position.lerpVectors(a, V(o.x, 1.2, -0.55), k); o.g.position.y += Math.sin(Math.PI * k) * 0.08; o.g.rotation.x = mix(-Math.PI / 2, -0.1, k); o.g.rotation.y = mix(0.25, Math.PI + o.x * 0.2, k); o.g.scale.setScalar(mix(0.95, 1.45, k)); }, out); await flip(o, 0.36, 0.03); }));
  const bob = () => l.forEach((o, i) => { o.g.position.y = 1.2 + 0.008 * Math.sin(now * 2.2 + i * 2); o.g.rotation.z = 0.02 * Math.sin(now * 1.4 + i); }); watch.add(bob); heat.v = 0.35;
  const k = await choice(l.map((o, i) => { const s = val([...me.cards.map((c) => c.v), o.v]); return `<button type="button" class="lh-hot" data-k="${i}" aria-label="Take ${s}" title="Take" style="${at2(o.g.position)}"></button><div class="lh-sum ${s > 21 ? "r" : "g"}" style="${at2(o.g.position.clone().add(V(0, -0.175, 0)))}">${s}</div>`; }).join("") + `<button type="button" class="lh-x" data-k="-1" aria-label="Leave" title="Leave">${SVG("M6 6l12 12M18 6L6 18")}</button>`); watch.delete(bob); cap(); io.send("choose", { at: view.sid, pick: k });
  await Promise.all(l.map(async (o, i) => { if (i === k) { o.up = true; o.c.traverse((q) => { q.castShadow = true; }); await give(me, o, 0); paint(); } else { const a = o.g.position.clone(); o.up = false; anim(0.3, (e) => { o.c.rotation.y = Math.PI * 2 + Math.PI * e; }); await anim(0.34, (e) => { o.g.position.lerpVectors(a, TOP, e); o.g.rotation.x = mix(-0.1, -Math.PI / 2, e); o.g.scale.setScalar(mix(1.45, 0.95, e)); }, sm); S.table.remove(o.g); } })); wantShift = 0; heat.v = 0; stare(null);
}
async function drop() {
  go(LOOKDOWN, 3); stare(V(0, T, -0.5)); await wait(0.75); cap("Throw one back", "top"); const l = me.cards.slice(), tot = l.map((o) => val(l.filter((x) => x !== o).map((x) => x.v))); heat.v = 0.5;
  const k = await choice(l.map((o, i) => `<button type="button" class="lh-hot low" data-k="${i}" aria-label="Throw back, leaves ${tot[i]}" title="Throw back" style="${at2(o.g.position)}"></button><div class="lh-sum sm ${tot[i] > 21 ? "r" : "g"}" style="${at2(o.g.position.clone().add(V(0, 0, 0.2)))}">${tot[i]}</div>`).join("")); cap(); if (k >= 0) { io.send("choose", { at: view.sid, pick: k }); await toss(me, l[k]); } paint(); if (sum(me) <= 21) snd.good(); heat.v = 0; stare(null); await wait(0.35); go(POV, 2.5);
}
async function blind(v) {
  const o = make(v); cap(view.q?.pick < 0 ? "Too slow: you must take it" : "Wrong: you must take it", "top"); go(LOOKDOWN, 2.2); stare(V(0, T, -0.5)); heat.v = 0.7; await give(me, o); await wait(0.55); await anim(0.5, (k) => { o.c.rotation.y = Math.PI + 0.42 * Math.sin(Math.PI * k); o.g.position.y = T + 0.012 + 0.03 * Math.sin(Math.PI * k); }); await wait(0.25); await flip(o, 0.6, 0.2); cap(); paint();
  if (sum(me) > 21) { snd.hit(); shake = 0.03; red = 0.5; cap("Over: " + sum(me)); await wait(1.1); cap(); } else await wait(0.6); heat.v = sum(me) > 21 ? 0.35 : 0; stare(null); go(POV, 2.5);
}
/* what a hit costs: first the hat, then the glass, then the game */
function struck(p, dir, dead) {
  p.lives = dead ? 0 : p.lives - 1; p.alive = p.lives > 0; snd.hit(); const mine = p === me;
  if (mine && fp) { red = 1; shake = 0.13; navigator.vibrate?.([60, 40, 120]); if (p.lives === 2) flyHat(p, V(0.08, 1.66, -1.3), V(-0.12, 0.7, 1.25)); else { snd.glass(); $(".lh-crack").classList.add("on"); } }
  else { p.mode = "hurt"; const h = headOf(p); puffs.push({ at: h, t: 0, dir: dir.clone().multiplyScalar(0.7) }); if (p.lives === 2) flyHat(p, null, dir.clone().multiplyScalar(0.7).add(V(0, 1.9, 0))); else { if (p.m.bowl.visible) shards(h, dir); p.m.bowl.visible = false; } }
  cap(p.lives === 2 ? (mine ? "You lose the hat" : p.name + " loses the hat") : p.lives === 1 ? (mine ? "Your helmet cracks" : p.name + "’s helmet shatters") : mine ? "You’re out" : p.name + " is out", "big"); paint();
}
const cold = (on_) => $(".lh-cold").classList.toggle("on", on_), chill = (k) => { snd.time(); slow(k, true); cold(true); }, thaw = () => { slow(1, true); cold(false); };

/* ---- the stages */
const STAGE = {
  async deal(late) {
    drone(0); wantDark = 1; const last = view.tables === 1 && wasTables > 1; wasTables = view.tables; if (late) return; cut({ ...home(), at: [home().at[0] + 0.3, home().at[1] + 0.35, home().at[2] - 0.5] }); go(home(), 1.8); stare(V(0, T, 0.1)); cap(last ? "Final table" : "Round " + view.round + " of " + view.rounds, "big top");
    for (let k = 0; k < 2; k++) for (const s of view.seats) { const p = by(s.id), o = make(s.hand ? s.hand[k] : null); give(p, o).then(() => { if (p === me) flip(o).then(paint); else paint(); }); await wait(0.13); } await wait(0.5); cap(); stare(null);
  },
  ask() { go(home()); wantShift = tall() ? 0.2 : 0.24; ask(view.q); clock(); },
  async act(late) {
    if (!late || view.past < 1200) { wantShift = tall() ? 0.2 : 0.24; const was = $(".lh-ask.on"), y = view.q.pick; ask(view.q); if (!was) $(".lh-ask").classList.add("still"); if (me) (y === view.q.a ? snd.good : snd.bad)(); moves(); await hold(1.45); shut(); await hold(0.3); } else shut(); const g = view.me, h = mine()?.hand; if (!me || !g) return;
    if (g.drop) await drop(); else if (g.offer) await offer(g.offer); else if (!late && g.right === false && h && me.cards.length < h.length) await blind(h[h.length - 1]);
  },
  async flip(late) {
    if (late && view.past > 1500) { for (const p of seats) { p.open = true; snap(p, of(p), true); } paint(); return; }
    wantDark = 0.42; swing = 0.1; drone(3 + seats.length); heat.v = 0.45; go({ ...home(), at: [0, 2.02, me ? -1.75 : -2.35], to: [0, 0.76, 0.08], fov: 52, focus: 2, blurry: 0.08 }, 1.6); stare(V(0, T, 0)); await wait(1.2);
    for (const p of seats.filter((x) => x !== me).sort((a, b) => (sum(a) > 21 ? sum(a) - 99 : sum(a)) - (sum(b) > 21 ? sum(b) - 99 : sum(b)))) { stare(slot(p, 0, 2).pos); p.cards.forEach((c, i) => wait(i * 0.09).then(() => flip(c, 0.42, 0.16))); heat.v = Math.min(1, heat.v + 0.08); await wait(0.62); p.open = true; if (sum(p) > 21) { snd.hit(); shake = 0.018; p.mode = "wince"; } paint(); await wait(0.36); }
    drone(0); const from = by(view.gun); if (!from) { cap("Everyone went over", "big"); wantDark = 1; heat.v = 0; for (const p of seats) p.mode = "idle"; return; }
    from.best = true; paint(); cap(sum(from) === 21 ? (from === me ? "You have exactly 21" : from.name + " has exactly 21") : from === me ? "You’re closest: you shoot" : from.name + " is closest: " + from.name + " shoots", "big"); for (const p of seats) { p.look = headOf(from); p.next = now + 1.5; }
    const a = gun.position.clone(), b = V(Math.sin(from.a) * 0.72 - Math.cos(from.a) * 0.24, T + 0.025, Math.cos(from.a) * 0.72 + Math.sin(from.a) * 0.24), y0 = gun.rotation.y; snd.scrape(); await anim(0.95, (k) => { gun.position.lerpVectors(a, b, k); gun.rotation.y = y0 + (Math.PI * 6 + wrap(from.a + Math.PI - y0)) * k; }, out); snd.land();
  },
  async aim() {
    const from = by(view.gun); wantDark = 0.62; if (!from) return; draws(from, by(view.hits[0]) || null); if (!view.aim) return; heat.v = 0.6; if (from !== me) { cap(from.name + " picks", "big"); return; }
    fp = true; go(tall() ? { ...POV, at: [0, 1.62, -1.9], fov: 56 } : POV, 4); cap("Pick one", "big"); await wait(0.5); const l = seats.filter((p) => p !== me && p.alive && !view.hits.includes(p.id));
    const k = await choice(l.map((p, i) => `<button type="button" class="lh-hot man" data-k="${i}" aria-label="Shoot ${esc(p.name)}" title="Shoot ${esc(p.name)}" style="${at2(headOf(p).add(V(0, -0.12, 0)), 14)}"></button>`).join("")); cap(); if (k >= 0) { snd.cock(); me.track = l[k]; io.send("target", { at: view.sid, who: l[k].id }); }
  },
  async dodge(late) {
    const from = by(view.gun), hits = view.hits.map(by).filter((p) => p?.alive); wantDark = 0.62; if (!from || !hits.length) { cap("Other tables are shooting"); return; } const stare_ = view.stare / 1000, wait0 = late ? 0 : Math.max(0, stare_ - 0.2 - view.past / 1000);
    if (view.q && me) {
      fp = true; const x = from.m.root.position; cut({ ...POV, at: [0, 1.42, -1.5], to: [x.x * 0.8, 1.08, x.z * 0.8], fov: 46 }); draws(from, me); snd.cock(); heat.v = 0.7; go({ ...goalC, fov: 36, to: [x.x * 0.92, 1.16, x.z * 0.92], focus: Math.hypot(x.x, x.z + 1.5), blurry: 0.5 }, 1.4); await hold(wait0);
      const s = bolt(from, bang(from), aimAt(me), 0.06, 0.34), all = Math.max(1, left()); chill(0.06); $(".lh-dodge").classList.add("on"); again($(".lh-dodge")); wantShift = 0.13; heat.v = 1; watch.add(() => { s.k = 0.1 + 0.62 * (1 - left() / all); }); ask(view.q, "dodge"); clock(stare_); return;
    }
    fp = false; const one = hits.length === 1; cut(one ? side(from, hits[0]) : over(from)); draws(from, hits[0]); for (const p of hits) { p.track = from; p.nerve = 1; } snd.cock(); go({ ...goalC, fov: goalC.fov - (one ? 7 : 4) }, 0.7); heat.v = me ? 0.5 : 0.35; await hold(Math.max(0, wait0 - 0.18 * (hits.length - 1)));
    for (const p of hits) { from.track = p; from.look = headOf(p); const s = bolt(from, bang(from), aimAt(p), 0.05, 0.5), all = Math.max(1, left()); watch.add(() => { s.k = 0.05 + 0.6 * (1 - left() / all); }); if (p !== hits[hits.length - 1]) await hold(0.18); } chill(0.06); const over_ = hits.filter((p) => sum(p) > 21), rest_ = hits.filter((p) => sum(p) <= 21); cap((from === me ? "You shoot " : from.name + " shoots ") + join(hits.map((p) => p.name)) + (!rest_.length ? ": over 21" : !over_.length && sum(from) < 21 ? ": lowest hand" : ""), "big");
  },
  async cut() {
    const [a, b] = view.pair.map(nameOf), gone = world.players.filter((p) => p.state !== "watch" && !p.hp && !outs.has(p.id)); go({ ...home(), at: [0, 2.02, -2.1], to: [0, 0.76, 0.08], fov: 52 }, 2); fp = false; wantDark = 0.55; drone(5); snd.scrape(); panel("Final draw: " + a + " and " + b, gone.map((p) => [nameOf(p.id), "out", "out"]));
  },
  async shot(late) {
    const from = by(view.gun), hits = view.hits.map(by).filter(Boolean).sort((a, b) => (b === me) - (a === me)); if (late || !from || !hits.length) return; wantDark = 0.62;
    for (const p of hits) {
      const dodge = of(p).fate === "dodge"; draws(from, p); p.side = Math.random() < 0.5 ? 1 : -1;
      if (p === me) {
        fp = true; const x = from.m.root.position; cut({ ...POV, at: [0, 1.42, -1.5], to: [x.x * 0.92, 1.16, x.z * 0.92], fov: 36, focus: Math.hypot(x.x, x.z + 1.5), blurry: 0.5 }); slow(0.06, true); cold(true); const s = bolt(from, muzzle(from), aimAt(me), 0.72, 0.34); if (view.q) { ask(view.q, "dodge"); $(".lh-ask").classList.add("still"); wantShift = 0.13; } (dodge ? snd.good : snd.bad)(); await hold(0.7); shut(); thaw();
        if (dodge) { wantLean = 0.42; snd.whoosh(); s.to = V(-0.32, 1.45, -4); await anim(0.22, (k) => { s.k = mix(0.4, 1, k); }); shots = []; snd.glass(); shake = 0.03; cap("Dodged", "big"); await wait(0.5); wantLean = 0; await wait(1.1); } else { await anim(0.09, (k) => { s.k = mix(0.72, 1, k); }); shots = []; struck(me, V(0, 0, -1)); await wait(me.alive ? 1.9 : 2.4); }
      } else {
        fp = false; cut(side(from, p)); goalC = { ...goalC, fov: goalC.fov - 7 }; p.track = from; from.look = headOf(p); await hold(0.12); const at = muzzle(from), to = aimAt(p), dir = to.clone().sub(at).normalize(), s = bolt(from, at, dodge ? to.addScaledVector(dir, 3.2) : to, 0.2, 0.5), end = dodge ? 0.3 : 0.75; slow(0.09, true); cold(true); await hold(0.5, (k) => { s.k = mix(dodge ? 0.12 : 0.35, end, k); if (dodge && k > 0.3 && p.mode !== "duck") { p.mode = "duck"; slow(0.3); } }); thaw(); await anim(dodge ? 0.14 : 0.06, (k) => { s.k = mix(end, 1, k); }); shots = [];
        if (dodge) { snd.whoosh(); snd.glass(); cap(p.name + " dodges", "big"); await wait(1.3); p.mode = "idle"; } else { shake = 0.07; struck(p, dir); slow(0.35, true); await hold(0.6); slow(1); await wait(0.8); p.mode = p.alive ? "idle" : "slump"; await wait(0.5); }
      }
      p.track = null; cap();
    }
  },
  async hush() { for (const p of seats) draws(p, null); faceOff(); drone(6); heat.v = 0.7; if (!drawn_) { drawn_ = true; cap(me ? "Final draw: first right answer wins" : "Final draw: " + join(seats.map((p) => p.name)), "big top"); await wait(1.9); cap(); } else cap("Draw again", "big top"); },
  draw() { faceOff(); heat.v = 1; ask(view.q, "dodge"); wantShift = 0.13; clock(0.01); if (!hum) drone(12); },
  async tense() { faceOff(); drone(0); heat.v = 0.5; ask(view.q, "dodge"); $(".lh-ask").classList.add("still"); wantShift = 0.13; snd.bad(); await hold(2.4); shut(); cap("Nobody got it", "big"); },
  async drawn(late) {
    drone(0); const from = by(view.gun), p = by(view.hits[0]); if (late || !from || !p) return; p.lives = Math.max(1, p.lives); shut(); draws(from, p); fp = p === me;
    if (fp) { faceOff(); await hold(0.05); const s = bolt(from, bang(from), aimAt(me), 0.05, 0.34); chill(0.06); await hold(1, (k) => { s.k = 0.05 + 0.67 * k; }); thaw(); await anim(0.09, (k) => { s.k = mix(0.72, 1, k); }); shots = []; struck(me, V(0, 0, -1), true); return; }
    cut(side(from, p)); p.track = from; p.mode = "aim"; p.m.hold("R", true); await hold(0.3); const at = bang(from), to = aimAt(p), dir = to.clone().sub(at).normalize(), s = bolt(from, at, to, 0.05, 0.5); chill(0.08); await hold(1.1, (k) => { s.k = 0.05 + 0.7 * k; }); thaw(); await anim(0.06, (k) => { s.k = mix(0.75, 1, k); }); shots = []; shake = 0.08; struck(p, dir, true); slow(0.3, true); await hold(0.8); slow(1); await wait(0.8); p.mode = "slump";
  },
  async won() {
    const p = by(view.gun); if (!p) return; fp = false; wantDark = 0.8; for (const q of seats) if (q !== p) q.mode = "slump"; gun.visible = false; p.m.hold("R", true); p.mode = "proud"; const x = p.m.root.position, a = Math.atan2(x.x, x.z), c = (r, y, o) => [Math.sin(a + o) * r, y, Math.cos(a + o) * r]; cut({ at: c(-0.75, 1.3, 0.35), to: [x.x, 1.18, x.z], fov: 42, focus: 2, blurry: 0.35 }); go({ at: c(-0.35, 1.26, 0.2), to: [x.x, 1.24, x.z], fov: 36, focus: 1.7, blurry: 0.45 }, 0.5); io.music("win"); hit("win"); await hold(0.5); cap(p === me ? "You win" : p.name + " wins", "big"); await hold(2.6); cap("“" + io.line() + "”", "lh-quip");
  },
};
let drawn_ = false, wasTables = 1, spread = 0;
function faceOff() { const [a, b] = seats; if (!a || !b) return; if (me) { fp = true; const x = b.m.root.position; b.track = me; b.mode = "aim"; go({ ...POV, at: [0, 1.42, -1.5], to: [x.x, 1.12, x.z], fov: 38, focus: Math.hypot(x.x, x.z + 1.5), blurry: 0.3 }, 2); } else { fp = false; a.track = b; b.track = a; a.mode = b.mode = "aim"; go({ at: [0, 1.6, -2.3], to: [0, 1.05, 0], fov: 50, focus: 2.3, blurry: 0.15 }, 2); } wantDark = 0.55; }
const of = (p) => view.seats.find((s) => s.id === p.id), mine = () => view.seats.find((s) => s.id === world.me), WAITS = ["ask", "dodge", "draw"], FINAL = ["hush", "draw", "tense", "drawn", "won"];

/* a new stage: everything as the server has it, then the scene */
function enter(late) {
  const st = view.stage, keep = st === "act" || st === "tense"; jobs = jobs.filter((j) => j.free); watch.clear(); choose = null; shots = []; thaw(); heat.v = 0; stare(null); wantLean = 0; cap(); $(".lh-pick").className = "lh-pick"; $(".lh-pick").innerHTML = ""; $(".lh-dodge").classList.remove("on"); if (!keep) shut(); $(".lh-res").className = "lh-res";
  const last = FINAL.includes(st), list = view.seats; lineup(list, world.me, (last && !wasFinal) || (st === "deal" && !late && list.length !== spread)); wasFinal = last; if (st !== "deal") wasTables = view.tables;
  for (const s of list) {
    const p = by(s.id), prior = s.lives + (st === "shot" && s.fate === "hit" && !late ? 1 : 0); if (st === "drawn" && s.fate === "hit" && !late) p.lives = Math.max(1, p.lives); else p.lives = prior; dress(p);
    p.mode = p.alive ? "idle" : "slump"; p.track = null; p.set = s.set && WAITS.includes(st); p.did = null; p.m.hold("R", false); p.best = view.gun === s.id && st !== "flip"; p.open = ["aim", "dodge", "shot"].includes(st); if (st === "deal" || st === "ask") p.nerve = 0;
    if (last || (st === "deal" && !late)) { for (const c of p.cards) S.table.remove(c.g); p.cards = []; } else if (st !== "act" || late || p.cards.length !== s.n - (s.act === "blind" ? 1 : 0)) snap(p, s, p === me || p.open);
  }
  const live_ = new Set(seats.flatMap((p) => p.cards.map((c) => c.g))); for (const g of S.table.children.slice()) if (!live_.has(g)) S.table.remove(g);
  S.deck.visible = !last; gun.visible = !["aim", "dodge", "shot"].includes(st) && !last; gun.position.set(-0.24, T + 0.025, 0.02); gun.rotation.y = 0.9; fp = !!me; $(".lh-crack").classList.toggle("on", !!me && me.lives === 1);
  const asks = ["ask", "act"].includes(st); $(".lh-q3").innerHTML = last || st === "cut" ? "<b>Final draw</b>" : `<b>Round ${view.round} of ${view.rounds}</b>` + (asks ? `<span>Question ${view.turn + 1} of 3</span>` + [0, 1, 2].map((i) => `<i class="${i < view.turn ? "d" : i === view.turn ? "n" : ""}"></i>`).join("") : st === "deal" ? "" : "<span>Showdown</span>"); if (!["flip", "aim", "dodge", "shot"].includes(st)) wantDark = 1; if (!last && st !== "flip") drone(0); if (late || st === "ask" || st === "act") { if (late) cut(home()); else go(home()); }
  io.music(st === "ask" ? "duel" : last && st !== "won" && st !== "drawn" ? "duel" : st === "won" ? "win" : "", last ? 1.5 : 1 + 0.18 * Math.min(3, view.round - 1)); paint(); if (st === "shot") { const f = () => { if (left() > view.tell / 1000) return; watch.delete(f); told(); }; watch.add(f); } if (st === "ask" || last) outs = new Set(world.players.filter((p) => !p.hp).map((p) => p.id)); const g = sid; STAGE[st]?.(late)?.catch((e) => { if (g === sid) console.error(e); });
}
let wasFinal = false;
/* the same stage, with news: who answered, who took a card, who was picked */
function news() {
  for (const s of view.seats) { const p = by(s.id); if (p) p.set = s.set && WAITS.includes(view.stage); } for (const p of seats.slice()) if (!of(p)) { free(p); seats = seats.filter((q) => q !== p); tagsFor(); }
  if (view.stage === "act") moves(); if (view.stage === "aim" && !view.aim) { const from = by(view.gun), p = by(view.hits[view.hits.length - 1]); if (from && p && from.track !== p) { from.track = p; snd.cock(); p.nerve = 1; if (from !== me) cap(p === me ? from.name + " picks you" : from.name + " picks " + p.name, "big"); } }
  if (view.q && $(".lh-ask.on")) { if (view.stage === "draw" && view.q.pick >= 0) { if (!view.q.wrong) snd.bad(); view.q.wrong = true; } mark(view.q); } paint();
}
/** What the server sent: shown at once, or as soon as the table is there. */
export function show(G) {
  const g = G.game; if (!g) return; const old = view; view = g; world = G; gotAt = performance.now(); endAt = performance.now() + g.left; if (!on || !box || !S) return; if (g.sid !== sid) { const late = sid < 0 && (g.past > 700 || g.round > 1); sid = g.sid; enter(late); } else { if (old?.q && view.q && old.q.pick >= 0 && view.q.pick < 0) view.q.pick = old.q.pick; news(); }
}

/* ---- on and off */
let making = null, raf = 0, gotAt = 0;
/* back from another tab, or after the computer stood still: straight to where the game is now */
function resync() { const t = performance.now(); view.past += t - gotAt; view.left = Math.max(0, view.left - (t - gotAt)); gotAt = t; enter(true); }
export function prepare() {
  return (making ??= build().then(() => {
    S.table.clear(); men = S.men.map((m, i) => ({ i, m, a: 0, id: null, name: "", lives: 3, alive: true, cards: [], mode: "idle", next: 0, tap: 0, nerve: 0, look: V(0, T, 0) })); for (const p of men) free(p);
    gun = S.men[1].guns.R.clone(); gun.visible = true; gun.position.set(-0.24, T + 0.025, 0.02); gun.rotation.set(0, 0.9, Math.PI / 2, "YXZ"); gun.scale.setScalar(1.15); S.sc.add(gun); S.r.domElement.setAttribute("aria-hidden", "true"); addEventListener("keydown", keys);
  }).catch((e) => { making = null; throw e; }));
}
function begin(el) { host = el; el.append(S.r.domElement); on = true; S.w = 0; cancelAnimationFrame(raf); last = performance.now(); loop(); }
function clearAll() { jobs = []; watch.clear(); choose = null; shots = []; puffs = []; flashAt = null; slow(1, true); heat.v = 0; red = shake = lean = wantLean = shift = wantShift = 0; wantDark = dark = 1; focus = null; for (const p of men) free(p); seats = []; me = null; S.table.clear(); shownTags = ""; }
/** The game: the scene goes in el, what is written over it in over. use: send, say, typeset, music and line of the page. */
export function play(el, over_, use) { clearAll(); lobby = false; io = use; sid = -1; drawn_ = wasFinal = false; wasTables = 1; listed = ""; outs = new Set(); box = document.createElement("div"); box.className = "lh"; box.innerHTML = PAGE; over_.replaceChildren(box); box.addEventListener("click", click); cut(POV); begin(el); if (view) show(world); }
/** Everybody who has joined, or the first six, at the table before the game. */
export function waiting(el, G) { if (!lobby) { clearAll(); lobby = true; box = null; view = null; sid = -1; fp = false; cut({ at: [0.7, 1.72, -2.85], to: [0, 1.02, 0.4], fov: 44, focus: 2.9, blurry: 0.12 }); } world = G; const l = G.players.slice(0, 6).map((p) => ({ id: p.id })), n = seats.length; lineup(l, "", n !== l.length); for (const p of seats) { p.lives = 3; dress(p); p.mode = "idle"; } gun.visible = S.deck.visible = true; if (!on || host !== el) begin(el); }
export function stop() { on = lobby = false; cancelAnimationFrame(raf); drone(0); if (S) S.r.domElement.remove(); box?.remove(); box = null; view = null; sid = -1; }
function click(e) { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); if (b.dataset.i) answer(+b.dataset.i); else if (b.dataset.k && choose) choose(+b.dataset.k); }
function keys(e) { if (!on || !box || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input,dialog")) return; let i = "ABCDEFGH".indexOf(e.key.toUpperCase()); if (i < 0) i = "12345678".indexOf(e.key); if (e.key.length === 1 && i > -1 && $(".lh-ask.on")) { e.preventDefault(); answer(i); } }
export const peek = () => ({ sid, stage: view?.stage, fps: Math.round(fps), scale, seats: seats.map((p) => ({ name: p.name, lives: p.lives, sum: sum(p), n: p.cards.length, mode: p.mode })), geo: S?.r.info.memory.geometries, tex: S?.r.info.memory.textures });

let last = 0, tick = 0, fps = 60, scale = 1, sumMs = 0, nMs = 0;
function loop() {
  if (!on) return; raf = requestAnimationFrame(loop); const n = performance.now(), gap = n - last, ms = Math.min(400, gap), d = ms / 1000; last = n; if (gap > 1500 && box && view && sid >= 0) resync(); real += ms / 1000; if (document.hidden) return; fps = mix(fps, 1000 / Math.max(1, ms), 0.05); sumMs += ms; if (++nMs === 50) { const a = sumMs / 50; sumMs = nMs = 0; if (a > 26 && scale > 0.5) scale *= 0.85; else if (a < 15 && scale < 1) scale = Math.min(1, scale * 1.1); }
  rate += (want - rate) * (1 - Math.exp(-d * 9)); const dt = d * rate; now += dt; tick++;
  for (const j of jobs.slice()) { if (!jobs.includes(j)) continue; j.t += j.real ? ms / 1000 : dt; const k = Math.min(1, j.t / j.dur); j.f(j.ease(k)); if (k >= 1) { jobs.splice(jobs.indexOf(j), 1); j.r(); } } for (const f of [...watch]) f();
  for (const p of seats) { const seen = p !== me || !fp; p.m.root.visible = seen; for (const q of p.m.stool) q.visible = seen; live(p, dt, now); if ((tick + p.i) % 3 === 0 && seen) p.m.drape(Math.min(1 / 30, dt * 3), V(0, 0, 0)); }
  swing = Math.max(0.018, swing * Math.exp(-dt * 0.35)); S.pivot.rotation.set(swing * Math.sin(now * 1.9) * 0.8, 0, swing * Math.sin(now * 2.3 + 1)); dark = mix(dark, wantDark, 1 - Math.exp(-d * 3)); const fl = dark < 0.7 && !calm ? 1 - 0.07 * Math.max(0, Math.sin(now * 23) * Math.sin(now * 7.1)) : 1; S.spot.intensity = 30 * (0.72 + 0.28 * dark) * fl; S.hemi.intensity = 1.7 * dark; S.low.intensity = 1.5 * dark; S.moon.intensity = 1.7 * mix(0.7, 1, dark);
  const K = 1 - Math.exp(-d * soft); for (const q of ["at", "to"]) C[q] = C[q].map((v, i) => mix(v, goalC[q][i], K)); for (const q of ["fov", "focus", "blurry"]) C[q] = mix(C[q], goalC[q], K); shift = mix(shift, wantShift, 1 - Math.exp(-d * 5)); lean = mix(lean, wantLean, 1 - Math.exp(-d * 14)); shake *= Math.exp(-d * 5.5); red *= Math.exp(-d * 1.5);
  const [W, H] = size(), px = Math.min(devicePixelRatio * 1.4, Math.sqrt(2.3e6 / (W * H))) * scale, w = Math.max(2, Math.round(W * px)), h = Math.max(2, Math.round(H * px)); if (S.w !== w || S.h !== h) { S.w = w; S.h = h; S.r.setSize(w, h, false); S.lens.size(w, h); }
  const cam = S.cam, z = calm ? 0 : 1, drift = lobby ? 0.55 * Math.sin(real * 0.16) : 0; cam.aspect = w / h; cam.fov = Math.min(100, Math.atan(Math.tan(C.fov * Math.PI / 360) * Math.max(1, (fp ? (cam.aspect < 0.8 ? 1.26 : 1.12) : lobby ? 1.25 : tall() ? 0.6 : 1.5) / cam.aspect)) * 360 / Math.PI); cam.position.set(C.at[0] + drift + lean + z * (0.008 * Math.sin(real * 0.9) + shake * Math.sin(real * 71)), C.at[1] - Math.abs(lean) * 0.3 + z * (0.007 * Math.sin(real * 1.3) + shake * Math.cos(real * 87)), C.at[2]); cam.up.set(-lean * 0.9 + z * 0.006 * Math.sin(real * 0.6), 1, 0); cam.lookAt(C.to[0] + z * shake * 0.6 * Math.sin(real * 63), C.to[1], C.to[2]); cam.setViewOffset(w, h, 0, shift * h, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); S.sc.children[0].position.copy(cam.position);
  S.sc.updateMatrixWorld(true); S.bolts.clear(); S.muz.clear(); S.flash.intensity = 0; for (const s of shots) S.bolts.put(s.from, s.to, s.k, s.color, s.long); if (flashAt) { flashAt.t += dt; if (flashAt.t > 0.2) flashAt = null; else { S.muz.set(0, flashAt.t, flashAt.at, V(0, 0.1, 0)); S.flash.position.copy(flashAt.at); S.flash.intensity = 4 * (1 - flashAt.t / 0.2); } } S.muz.u.px.value = h / (2 * Math.tan(cam.fov * Math.PI / 360)); puffs = puffs.filter((q) => { q.t += dt; S.muz.set(1, q.t * 0.4, q.at, q.dir); return q.t < 0.2; });
  if (box) { pulse(real); $(".lh-red").style.opacity = calm ? red * 0.4 : red; } S.lens.draw(S.sc, cam, { focus: C.focus, blurry: C.blurry, time: real, hurt: box ? Math.min(0.5, red * 0.5) : 0, fade: 1 }); if (box) place();
}
