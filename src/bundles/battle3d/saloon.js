/* The saloon of Last Hand: the room, the table, the lamp, the cards and six people to sit at it. table.js plays the game in here. */
import { AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SpotLight, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer } from "three";
import { Man, STAND, load, outfit } from "./man.js";
import { Bolts, Bursts, Lens, RIM, build } from "./set.js";
import { FISTS, P, reach } from "./poses.js";
const V = (x, y, z) => new Vector3(x, y, z), rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(77);
export const T = 0.78, SEAT = 1.34;
const mat = (c, r = 0.8, o = {}) => new MeshStandardMaterial({ color: c, roughness: r, ...o }), neon = (c, k) => new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), fog: false });
function tex(w, h, f, rx, ry) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; if (rx) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); } return t; }
const planks = (a, b, rx, ry) => tex(512, 512, (x, w, h) => { for (let i = 0; i < 8; i++) { const v = 0.75 + rnd() * 0.4; x.fillStyle = a; x.fillRect(i * 64, 0, 64, h); x.fillStyle = `rgba(0,0,0,${0.35 * (1.15 - v) * 2})`; x.fillRect(i * 64, 0, 64, h); for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(${rnd() > 0.5 ? "255,220,170" : "0,0,0"},${0.05 + rnd() * 0.09})`; x.beginPath(); const p = i * 64 + rnd() * 64; x.moveTo(p, 0); x.bezierCurveTo(p + rnd() * 8 - 4, 170, p + rnd() * 8 - 4, 340, p, h); x.stroke(); } x.fillStyle = b; x.fillRect(i * 64, 0, 3, h); x.fillRect(i * 64, rnd() * h, 64, 3); } }, rx, ry);

/* cards: numbers a class can read from the back row, and suits from this world */
const SUIT = {
  star(x) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); },
  moon(x) { x.beginPath(); x.arc(0, 0, 0.95, 0.6, Math.PI * 2 - 0.6 + 0.0); x.arc(0.42, 0, 0.66, Math.PI * 2 - 0.95, 0.95, true); x.fill(); },
  planet(x) { x.beginPath(); x.arc(0, 0, 0.62, 0, 7); x.fill(); x.lineWidth = 0.16; x.beginPath(); x.ellipse(0, 0, 1.12, 0.3, -0.4, 0, 7); x.stroke(); },
  rocket(x) { x.beginPath(); x.moveTo(0, -1.05); x.quadraticCurveTo(0.55, -0.4, 0.36, 0.45); x.lineTo(0.75, 0.95); x.lineTo(0.2, 0.7); x.lineTo(-0.2, 0.7); x.lineTo(-0.75, 0.95); x.lineTo(-0.36, 0.45); x.quadraticCurveTo(-0.55, -0.4, 0, -1.05); x.fill(); },
};
const INK = { star: "#b5341f", planet: "#b5341f", moon: "#1d2b45", rocket: "#1d2b45" }, cache = {};
const shape = (x, w, h) => { x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 34); };
function face(n, s) {
  return (cache[n + s] = cache[n + s] || tex(360, 504, (x, w, h) => {
    shape(x, w, h); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#fbeecb"); g.addColorStop(1, "#ead3a0"); x.fillStyle = g; x.fill(); x.lineWidth = 5; x.strokeStyle = "#8a5a2c"; x.beginPath(); x.roundRect(17, 17, w - 34, h - 34, 24); x.stroke();
    x.fillStyle = x.strokeStyle = INK[s]; x.textAlign = "center"; x.font = "400 120px Rye"; const put = (r, a, b, k) => { x.save(); x.translate(a, b); x.rotate(r); x.scale(k, k); SUIT[s](x); x.restore(); };
    x.fillText(n, n === "10" ? 92 : 76, 138); put(0, 76, 182, 27); x.save(); x.translate(w, h); x.rotate(Math.PI); x.fillText(n, n === "10" ? 92 : 76, 138); x.restore(); put(Math.PI, w - 76, h - 182, 27); put(0, w / 2, h / 2, 88);
  }));
}
const BACK = () => (cache.b = cache.b || tex(360, 504, (x, w, h) => { shape(x, w, h); x.fillStyle = "#123a4a"; x.fill(); x.strokeStyle = "#ffb648"; x.lineWidth = 7; x.beginPath(); x.roundRect(20, 20, w - 40, h - 40, 22); x.stroke(); x.fillStyle = "#ffe2a6"; for (let i = 0; i < 46; i++) { x.beginPath(); x.arc(40 + rnd() * (w - 80), 40 + rnd() * (h - 80), 1 + rnd() * 2.4, 0, 7); x.fill(); } x.save(); x.translate(w / 2, h / 2); x.scale(98, 98); x.fillStyle = x.strokeStyle = "#ffb648"; SUIT.planet(x); x.restore(); }));
const CARD = new PlaneGeometry(0.15, 0.21);
export function card(n, s, glow = 0) { const g = new Group(), m = (t, k) => new MeshStandardMaterial({ map: t, color: "#8f8a80", roughness: 0.7, alphaTest: 0.5, emissive: "#fff", emissiveMap: t, emissiveIntensity: k }), f = new Mesh(CARD, n ? m(face(n, s), 0.1 + glow) : m(BACK(), 0.12)), b = new Mesh(CARD, m(BACK(), 0.12)); f.position.z = 0.0012; b.rotation.y = Math.PI; b.position.z = -0.0012; for (const q of [f, b]) { q.castShadow = q.receiveShadow = true; g.add(q); } return g; }

export let S = null;
export async function prepare() {
  await Promise.all(["400 80px Rye", "800 40px Gabarito"].map((f) => document.fonts.load(f)));
  const kit = await load(new URL("man.bin", import.meta.url)), r = new WebGLRenderer({ antialias: false }); r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
  const out = build(false); out.look("moon"); RIM.setRGB(0.75, 0.62, 0.5); const sc = new Scene(), cam = new PerspectiveCamera(40, 16 / 9, 0.04, 420); sc.add(out.sky);
  const box = (w, h, d, x, y, z, m, ry = 0) => { const q = new Mesh(new BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; sc.add(q); return q; };
  const wall = mat("#fff", 0.9, { map: planks("#6b4632", "#1c100b", 1, 1) }), floor = mat("#fff", 0.62, { map: planks("#5a3a28", "#160c08", 3, 3) }), dark = mat("#2c1b14", 0.7), brass = mat("#c98a3c", 0.32, { metalness: 0.85 });
  box(11, 0.1, 10, 0.5, -0.05, -0.5, floor);
  /* the wall with the big window: the moon comes in behind the players */
  const Z = 4.4, wl = -3.05, wr = 1.35, wb = 1.02, wt = 3.3, H = 4; box(7 + wl, H, 0.16, (-7 + wl) / 2, H / 2, Z, wall); box(7 - wr, H, 0.16, (7 + wr) / 2, H / 2, Z, wall); box(wr - wl, wb, 0.16, (wl + wr) / 2, wb / 2, Z, wall); box(wr - wl, H - wt, 0.16, (wl + wr) / 2, (H + wt) / 2, Z, wall);
  for (const x of [wl, (wl * 2 + wr) / 3, (wl + wr * 2) / 3, wr]) box(0.09, wt - wb + 0.1, 0.26, x, (wb + wt) / 2, Z, dark); for (const y of [wb, wt]) box(wr - wl + 0.2, 0.11, 0.34, (wl + wr) / 2, y, Z - 0.04, dark);
  box(0.16, H, 13, 6, H / 2, -1, wall); { const a = -1.75, b = 1.35; box(0.16, H, 6, -5, H / 2, a - 3, wall); box(0.16, H, 4, -5, H / 2, b + 2, wall); box(0.16, 1.1, b - a, -5, 0.55, (a + b) / 2, wall); box(0.16, 0.8, b - a, -5, 3.6, (a + b) / 2, wall); for (const z of [a, (a + b) / 2, b]) box(0.26, 2.2, 0.09, -5, 2.15, z, dark); for (const y of [1.1, 3.2]) box(0.34, 0.11, b - a + 0.2, -4.96, y, (a + b) / 2, dark); for (const z of [-2.35, 1.95]) { const q = new Mesh(new SphereGeometry(0.075, 16, 12), neon("#ffb860", 3.5)); q.position.set(-4.72, 2.1, z); sc.add(q); const l = new PointLight("#ff9a48", 3.2, 5, 1.5); l.position.set(-4.5, 2.1, z); sc.add(l); } } for (let i = 0; i < 6; i++) box(12, 0.24, 0.24, 0, 3.72, 3.6 - i * 1.7, dark); box(12, 0.1, 13, 0, H, -1, dark);
  /* outside: ground, a few hills of the plain */ { const g = new Mesh(new PlaneGeometry(240, 240).rotateX(-Math.PI / 2), mat("#31505c", 1)); g.position.set(0, -0.4, 40); sc.add(g); }
  /* the bar, its bottles, and the sign */
  box(4.1, 1.08, 0.62, 3.75, 0.54, 3.35, mat("#fff", 0.6, { map: planks("#74452a", "#1c0e08", 2, 0.5) })); box(4.3, 0.07, 0.8, 3.75, 1.11, 3.33, mat("#3a2015", 0.25)); box(4.1, 0.03, 0.03, 3.75, 0.24, 2.95, brass);
  for (const y of [1.55, 2.05]) { box(3.7, 0.05, 0.28, 3.8, y, 4.2, dark); for (let i = 0; i < 15; i++) { const h = 0.2 + rnd() * 0.16, hue = ["#ffb648", "#3cc8bc", "#ff7a3c", "#8ad0ff", "#d8f08a"][(i * 7 + (y > 2 ? 3 : 0)) % 5], b = new Group(), gl = new MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 0.5, roughness: 0.15, transparent: true, opacity: 0.85 }), a = new Mesh(new CylinderGeometry(0.05, 0.055, h, 14), gl), c = new Mesh(new CylinderGeometry(0.018, 0.03, 0.12, 10), gl); a.position.y = h / 2; c.position.y = h + 0.05; b.add(a, c); b.position.set(2.1 + i * 0.242 + rnd() * 0.04, y + 0.03, 4.2); sc.add(b); } const strip = new Mesh(new BoxGeometry(3.7, 0.015, 0.015), neon("#ffb03c", 1.8)); strip.position.set(3.8, y - 0.035, 4.05); sc.add(strip); }
  const sign = new Mesh(new PlaneGeometry(3, 0.75), new MeshBasicMaterial({ map: tex(1024, 256, (x, w, h) => { x.font = "400 150px Rye"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#ff9a3c"; x.shadowBlur = 34; x.strokeStyle = "#ffcf7a"; x.lineWidth = 5; x.fillStyle = "#ffb648"; x.fillText("SPACEBAR", w / 2, h / 2 + 8); x.strokeRect(24, 24, w - 48, h - 48); }), color: new Color(2, 2, 2), transparent: true })); sign.rotation.y = Math.PI; sign.position.set(3.75, 2.86, 4.28); sc.add(sign);
  { const l = new PointLight("#ff9a48", 5, 7, 1.6); l.position.set(3.6, 2.4, 3.5); sc.add(l); }
  /* posters on the left */
  for (const [x, y, t] of [[-3.75, 1.95, "WANTED"], [-4.6, 1.8, "REWARD"]]) { const p = new Mesh(new PlaneGeometry(0.6, 0.82), new MeshStandardMaterial({ map: tex(300, 410, (c, w, h) => { c.fillStyle = "#d9bd86"; c.fillRect(0, 0, w, h); c.fillStyle = "#3a2212"; c.font = "400 58px Rye"; c.textAlign = "center"; c.fillText(t, w / 2, 74); c.fillRect(50, 100, 200, 190); c.fillStyle = "#c9a56a"; c.beginPath(); c.arc(150, 210, 48, 0, 7); c.fill(); c.fillStyle = "#3a2212"; c.fillRect(80, 162, 140, 14); c.fillRect(112, 118, 76, 50); c.font = "400 44px Rye"; c.fillText("21,000", w / 2, 354); }), roughness: 1 })); p.rotation.set(0, Math.PI, 0.05 * (x < -4 ? 1 : -1)); p.position.set(x, y, Z - 0.1); sc.add(p); }
  /* tables further back */
  for (const [x, z] of [[-3.9, 2.5], [-4.3, -1]]) { const t = new Mesh(new CylinderGeometry(0.62, 0.62, 0.06, 40), dark), l = new Mesh(new CylinderGeometry(0.07, 0.24, 0.76, 14), dark); t.position.set(x, 0.76, z); l.position.set(x, 0.38, z); sc.add(t, l); for (const a of [0.5, 2.6, 4.4]) { const q = new Mesh(new CylinderGeometry(0.2, 0.2, 0.05, 20), dark), g = new Mesh(new CylinderGeometry(0.03, 0.05, 0.45, 8), dark); q.position.set(x + Math.sin(a), 0.46, z + Math.cos(a)); g.position.set(q.position.x, 0.22, q.position.z); sc.add(q, g); } }
  /* our table */
  const felt = new Mesh(new CylinderGeometry(0.93, 0.93, 0.05, 96), mat("#0f5a55", 0.95)), rim = new Mesh(new TorusGeometry(0.955, 0.055, 18, 120).rotateX(Math.PI / 2), mat("#6a3a1e", 0.35)), line = new Mesh(new TorusGeometry(0.885, 0.006, 8, 120).rotateX(Math.PI / 2), neon("#ffb648", 1.6)), leg = new Mesh(new CylinderGeometry(0.1, 0.4, 0.74, 20), dark); felt.position.y = T - 0.025; rim.position.y = T - 0.012; line.position.y = T + 0.003; leg.position.y = 0.37; for (const q of [felt, rim, leg]) q.castShadow = q.receiveShadow = true;
  const mark = new Mesh(new PlaneGeometry(1.0, 1.0).rotateX(-Math.PI / 2).rotateY(Math.PI), new MeshBasicMaterial({ map: tex(700, 700, (x, w) => { x.translate(w / 2, w / 2); x.strokeStyle = x.fillStyle = "rgba(255,200,110,.5)"; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 300, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 286, 0, 7); x.stroke(); x.save(); x.scale(235, 235); x.globalAlpha = 0.28; SUIT.star(x); x.restore(); }), transparent: true, depthWrite: false })); mark.position.y = T + 0.002; sc.add(felt, rim, line, leg, mark);
  const deck = new Group(); for (let i = 0; i < 16; i++) { const c = card(); c.rotation.x = -Math.PI / 2; c.position.y = T + 0.004 + i * 0.0035; c.rotation.z = 0.25 + rnd() * 0.05; deck.add(c); } deck.position.set(0.02, 0, 0.1); sc.add(deck);
  /* the lamp over it */
  const shade = new Mesh(new CylinderGeometry(0.1, 0.46, 0.26, 48, 1, true), mat("#8a4a1e", 0.35, { side: DoubleSide, metalness: 0.7 })), bulb = new Mesh(new SphereGeometry(0.09, 20, 14), neon("#ffd08a", 5)), wire = new Mesh(new CylinderGeometry(0.012, 0.012, 1.5, 6), dark); shade.position.set(0, 2.5, 0.05); bulb.position.set(0, 2.42, 0.05); wire.position.set(0, 3.35, 0.05); sc.add(shade, bulb, wire);
  const spot = new SpotLight("#ffc888", 30, 9, 1.02, 0.55, 1.6); spot.position.set(0, 2.62, 0.05); spot.target.position.set(0, 0.7, 0.05); spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 0.3; spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.01; shade.castShadow = false; sc.add(spot, spot.target);
  const beam = new Mesh(new CylinderGeometry(0.44, 1.5, 1.75, 64, 1, true), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: "varying float y; varying float f; void main(){ y = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }", fragmentShader: "varying float y; varying float f; void main(){ gl_FragColor = vec4(vec3(1., .62, .3) * .085 * pow(clamp(y, 0., 1.), 1.6) * pow(clamp(f, 0., 1.), 1.5), 1.); }" })); beam.position.set(0, 1.6, 0.05); sc.add(beam);
  const hemi = new HemisphereLight("#6a8ea0", "#5a3420", 1.7), moon = new DirectionalLight("#bfe4ff", 1.7), key = new PointLight("#ffc890", 0, 0, 1.2); moon.position.set(-1.5, 3.4, 8); sc.add(hemi, moon, key);
  const low = new PointLight("#ffb878", 1.5, 5, 1.3); low.position.set(0, 1.12, 0); sc.add(low); sc.fog = out.scene.fog; const men = [];
  for (let i = 0; i < 6; i++) { const m = new Man(kit, outfit(i), { value: RIM, wound: { value: 0 }, glow: { value: new Color() } }); sc.add(m.root); men.push(m); const q = new Mesh(new CylinderGeometry(0.21, 0.21, 0.06, 28), dark), g = new Mesh(new CylinderGeometry(0.04, 0.17, 0.42, 12), dark); q.castShadow = q.receiveShadow = true; m.stool = [q, g]; sc.add(q, g); sit(m, Math.PI + i * Math.PI / 3); }
  const bolts = new Bolts(sc), muz = new Bursts(sc, 14, { spread: 0.6, size: 0.07, life: 0.14, tint: new Color(7, 6, 5), alpha: 1, drag: 9, glow: true }), flash = new PointLight("#ffb45a", 0, 12, 1.6), lens = new Lens(r), table = new Group(); sc.add(flash, table);
  for (const [w, x] of [[14, 0]]) box(w, H, 0.16, x, H / 2, -5.4, wall);
  const pivot = new Group(); pivot.position.set(0, 3.7, 0.05); sc.add(pivot); sc.updateMatrixWorld(true); for (const q of [shade, bulb, wire, beam, spot, spot.target]) pivot.attach(q);
  S = { pivot, r, sc, cam, men, bolts, muz, flash, lens, table, spot, low, hemi, moon, key, deck, beam, bulb };
}
/* puts somebody on a stool at this angle around the table */
export function sit(m, a) { const x = Math.sin(a), z = Math.cos(a); m.root.position.set(x * SEAT, 0, z * SEAT); m.root.rotation.y = a + Math.PI; m.stool[0].position.set(x * (SEAT + 0.05), 0.44, z * (SEAT + 0.05)); m.stool[1].position.set(x * (SEAT + 0.05), 0.21, z * (SEAT + 0.05)); for (const c of m.cloth) c.fresh = true; }
/* sitting: forearms on the table */
export const SIT = P(STAND, { hips: [0, 0.575, -0.02], pelvis: [-2, 0, 0], spine: [6, 0, 0], chest: [8, 0, 0], head: [2, 0, 0], footL: [0.2, 0.09, 0.42, 0, 14, 0], footR: [-0.21, 0.09, 0.36, 0, -16, 0], cuL: [26, 36, 12], cuR: [26, 36, 12], upL: [0, 1, 0], upR: [0, 1, 0] });
export const L = (x, y, z) => reach("L", x, y, z, [1, -0.7, -0.2]), R = (x, y, z) => reach("R", -x, y, z, [-1, -0.7, -0.2]);
export const rest = [
  P(SIT, L(0.2, 1.22, 0.42), R(0.2, 1.22, 0.42)),
  P(SIT, L(0.12, 1.3, 0.34), R(0.22, 1.2, 0.42), { cuL: [50, 60, 20], head: [10, 0, 0], spine: [10, 0, 0] }),
  P(SIT, L(0.24, 1.2, 0.4), R(0.05, 1.44, 0.27), { head: [4, 14, 4], spine: [9, 0, 3], cuR: [48, 60, 20] }),
  P(SIT, L(0.26, 1.22, 0.42), R(0.26, 1.22, 0.42), { spine: [2, 0, 0], chest: [3, 0, 0], head: [6, 0, 0] }),
  P(SIT, L(0.06, 1.24, 0.42), R(0.1, 1.23, 0.42), { spine: [11, 0, 0], head: [2, -16, -3], cuL: [40, 50, 16] }),
  P(SIT, L(0.22, 1.2, 0.4), R(0.12, 1.32, 0.34), { cuR: [52, 60, 20], head: [9, 8, 0] }),
];
export const hurt = P(SIT, FISTS, { hips: [0, 0.6, -0.1], pelvis: [-16, 0, 0], spine: [-18, 8, 0], chest: [-14, 14, 6], head: [-14, -10, 8], uaL: [0.95, 0.35, 0.3], faL: [0.6, 0.9, 0.35], uaR: [-1, 0.1, 0.3], faR: [-0.75, 0.75, 0.3], cuL: [8, 12, 0], footL: [0.24, 0.24, 0.62, -20, 14, 0], footR: [-0.24, 0.12, 0.46, 0, -16, 0] });
