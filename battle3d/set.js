/* A frontier town on another planet, the crater behind it, and the lens it is filmed through. */
import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DepthTexture, LatheGeometry, TorusGeometry, DirectionalLight, Float32BufferAttribute, Fog, FloatType, Group, HalfFloatType, HemisphereLight, InstancedMesh, IcosahedronGeometry, InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, PlaneGeometry, Points, RingGeometry, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/* Two skies. Each has one light, and the haze, the hills and the ground take their colour from it: a duel is fought under an eclipse,
   three or more meet by a big moon. top, mid and low: the sky from above down to the hills; hero: what hangs in it, in the sky's own shader;
   wood: how much the houses show in the shade; neon: what the four kinds of lights in the town turn into */
const LOOKS = {
  eclipse: {
    top: [.004,.007,.022], mid: [.03,.035,.075], low: [.42,.17,.06], glow: [1.,.42,.12], stars: 1.0, sun: ["#ffb878", 5.2], fill: ["#5f7fc0", 0.7], sky: ["#4a5e92", "#4a3424", 1.0], ground: "#8a705c", stone: [1, 1, 1], wood: [.075, .036, .03], rim: [1.7,.8,.32], neon: ["#3cd8c8", "#ff7a3c", "#ffb03c", "#ffb03c"],
    hero: `vec3 e = normalize(vec3(sun.x + .02, .235, sun.z)); float q = acos(clamp(dot(v, e), -1., 1.)), r = .125, k = q / r; float low = .55 + .45 * smoothstep(.1, -.9, (v.y - e.y) / r);
      float ray = .7 + .6 * fb(vec2(atan(v.y - e.y, v.x - e.x) * 2.2, 3.)); c += G * (exp(-max(0., q - r) * 13.) * 1.1 * ray + exp(-max(0., q - r) * 60.) * 2.6) * low; c = mix(c, vec3(.006,.007,.016) + H * .05, smoothstep(1.006, .994, k)); c += vec3(1.6,.9,.45) * 3.4 * smoothstep(.018, 0., abs(k - 1.)) * low;`,
  },
  moon: {
    top: [.004,.012,.03], mid: [.012,.05,.085], low: [.075,.2,.24], glow: [.16,.34,.4], stars: 1.25, sun: ["#cfe6ff", 3.6], fill: ["#ffb070", 0.85], sky: ["#5a88a8", "#23343c", 2.1], ground: "#6d7f88", stone: [0.74, 1.06, 1.3], wood: [0, 0, 0], rim: [.6,1.05,1.35], neon: ["#ffb648", "#ff8a4a", "#ffb03c", "#ff8a4a"],
    hero: `vec3 e = normalize(vec3(-.13, .3, 1.)), rx = normalize(cross(vec3(0., 1., 0.), e)), uy = cross(e, rx); vec2 q = vec2(dot(v, rx), dot(v, uy)) / max(.01, dot(v, e)) / .23; float l = length(q); c += G * exp(-max(0., l - 1.) * 2.6) * .55;
      if (dot(v, e) > 0. && l < 1.01) { float s = sqrt(max(0., 1. - l * l)), sea = smoothstep(.42, .6, fb(q * 1.7 + 4.)), cr = 0.; for (int i = 0; i < 22; i++) { vec2 p = vec2(hh(vec2(float(i), 2.)), hh(vec2(float(i), 5.))) * 1.9 - .95; float w = .025 + .1 * pow(hh(vec2(float(i), 9.)), 4.), z = length(q - p) / w; cr += smoothstep(1.3, 1., z) * smoothstep(.82, 1., z) * .09 - smoothstep(1., .75, z) * .07; }
      vec3 k = mix(vec3(.86,.93,.92), vec3(.44,.58,.64), sea) * (.82 + .36 * fb(q * 9.)) * (1. + cr) * (.42 + .62 * s) * 1.05; k = mix(k, H * 1.25, .75 * smoothstep(.3, .02, h)); c = mix(c, k, smoothstep(1.005, .992, l)); }`,
  },
};
export const RIM = new Color();
const HUES = ["#3cf0d8", "#ff5a8a", "#ffb03c", "#9a7aff"], NEON = [], neonLight = (hue, k, o) => { const m = new MeshBasicMaterial(o); NEON.push({ m, k, i: HUES.indexOf(hue) }); return m; };
export const SUN = new Vector3(-0.18, 0.2, 1).normalize();
/* the middle of the crater, where more than two of them meet */
export const RING = new Vector3(0, 0, -38);
/* how high the crater rim is; z: from -1 on the side of the camera to 1 on the side of the town */
export const rise = (z) => { const k = Math.max(0, Math.min(1, (z + 0.15) / 0.6)); return 0.46 * k * k * (3 - 2 * k); };
const NOISE = `float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, r = 0.; for (int i = 0; i < 5; i++) { r += a * nn(p); p = p * 2.03 + 7.; a *= .5; } return r; }`;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; }
const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
function planks() {
  return canvas(512, 512, (x, w, h) => {
    for (let i = 0; i < 8; i++) { const v = 130 + rnd() * 80; x.fillStyle = grey(v); x.fillRect(i * 64, 0, 64, h); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,240,220"},${rnd() * 0.13})`; x.fillRect(i * 64 + rnd() * 62, rnd() * h, 1 + rnd() * 2, 40 + rnd() * 260); } x.fillStyle = "rgba(0,0,0,.8)"; x.fillRect(i * 64, 0, 3, h); for (const y of [30, 480]) { x.beginPath(); x.arc(i * 64 + 32, y, 3, 0, 7); x.fill(); } }
  });
}
function dirt() { return canvas(512, 512, (x, w, h) => { x.fillStyle = grey(128); x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const r = Math.pow(rnd(), 5) * 9 + 0.6, v = rnd() * 255; x.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},.28)`; for (const [a, b] of [[0, 0], [w, 0], [0, h]]) { x.beginPath(); x.arc(rnd() * w - a * 0, rnd() * h - b * 0, r, 0, 7); x.fill(); break; } } }); }

/* a sign that glows: the letters one under the other */
function board(scene, g, word, hue, flat) {
  const t = canvas(flat ? 460 : 96, flat ? 105 : 56 * word.length + 40, (x, w, h) => { x.fillStyle = "#0b0a12"; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = "#fff"; x.lineWidth = 4; x.strokeRect(7, 7, w - 14, h - 14); x.font = "800 52px Gabarito, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#fff"; x.shadowBlur = 12; if (flat) { x.font = "800 66px Gabarito, system-ui, sans-serif"; x.fillText(word, w / 2, h / 2 + 4, w - 40); } else [...word].forEach((c, i) => x.fillText(c, w / 2, 50 + i * 56)); }); t.colorSpace = SRGBColorSpace;
  scene.add(new Mesh(g, neonLight(hue, 2.2, { map: t, fog: false })));
}

function town(scene) {
  const wood = planks(), parts = [], lit = [], B = (w, h, d, x, y, z, tone, ry = 0) => { const g = new BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / 1.6 + x, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 3 + z * 0.37); } const c = new Color(tone), a = new Float32Array(u.count * 3); for (let i = 0; i < u.count; i++) c.toArray(a, i * 3); g.setAttribute("color", new BufferAttribute(a, 3)); if (ry) g.rotateY(ry); g.translate(x, y, z); parts.push(g); };
  const tones = ["#8a5a4a", "#5b5870", "#8d6b5c", "#4a5668", "#7a4654", "#6d6a72"], neon = { "#3cf0d8": [], "#ff5a8a": [], "#ffb03c": [] }, hues = Object.keys(neon), glow = (g, c) => neon[c].push(g), signs = ["SALOON", "FUEL", "MOTEL", "BAR", "OXYGEN", "BANK", "DINER", "ROCKETS"]; let sign = 0;
  for (const s of [1, -1]) for (let z = -13, i = 0; z < 52; i++) {
    const w = 5.2 + rnd() * 2.6, h = 3.4 + rnd() * 2.2, t = tones[(i * 2 + (s > 0 ? 1 : 0)) % 6], x = s * (8.2 + rnd() * 0.5), d = 7, mid = z + w / 2, F = x - s * 0.02;
    B(d, h, w, x + s * d / 2, h / 2, mid, t); B(0.2, h + 1 + rnd() * 1.1, w + 0.16, F, (h + 1.4) / 2, mid, t); B(0.36, 0.16, w + 0.4, F, h + 1.35, mid, "#4a382e");
    B(2.3, 0.22, w, x - s * 1.15, 0.11, mid, "#6a5240"); B(2.5, 0.1, w + 0.1, x - s * 1.2, 2.75, mid, "#4f3b2f");
    for (let k = 0; k <= 2; k++) B(0.13, 2.7, 0.13, x - s * 2.2, 1.4, z + 0.15 + (w - 0.3) * k / 2, "#5b4536"); B(0.07, 0.07, w - 0.3, x - s * 2.2, 0.98, mid, "#5b4536");
    B(0.08, 2.1, 1.1, F - s * 0.12, 1.25, mid, "#3a261c");
    for (const k of [-1, 1]) { const g = new PlaneGeometry(0.95, 1.15); g.rotateY(-s * Math.PI / 2); g.translate(F - s * 0.115, 1.55, mid + k * w * 0.3); if (rnd() < 0.6) lit.push(g); else B(0.03, 1.15, 0.95, F - s * 0.11, 1.55, mid + k * w * 0.3, "#1a1412"); B(0.05, 1.3, 0.07, F - s * 0.13, 1.55, mid + k * w * 0.3, "#3f2d23"); B(0.05, 0.07, 1.1, F - s * 0.13, 1.55, mid + k * w * 0.3, "#3f2d23"); }
    /* every other house has something from space on it: a glass dome, a dish or an aerial, a lit edge along the porch, a sign that glows */
    const hue = hues[(i + (s > 0 ? 1 : 0)) % 3], kind = (i + (s > 0 ? 0 : 1)) % 3, plain = (g, tone) => { g.setAttribute("color", new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3)); parts.push(g); };
    glow(new BoxGeometry(0.05, 0.05, w - 0.1).translate(x - s * 2.46, 2.72, mid), hue);
    if (kind === 0) { plain(new SphereGeometry(w * 0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(x + s * w * 0.42, h, mid), 0.2); for (const r of [0.99, 0.72]) glow(new TorusGeometry(w * 0.36 * r, 0.03, 6, 40).rotateX(Math.PI / 2).translate(x + s * w * 0.42, h + w * 0.36 * Math.sqrt(1 - r * r) + 0.02, mid), hue); }
    if (kind === 1) { B(0.1, 2.6, 0.1, x + s * 1.2, h + 2, mid, "#4d4a56"); plain(new SphereGeometry(0.9, 20, 8, 0, Math.PI * 2, 0, 0.9).rotateX(2.2).rotateY(s * 0.6).translate(x + s * 1.2, h + 3.5, mid - 0.5), 0.32); glow(new SphereGeometry(0.07, 8, 6).translate(x + s * 1.2, h + 3.55, mid - 0.2), "#ff5a8a"); }
    if (kind === 2) for (const [q, l] of [[0.6, 2.4], [1.1, 1.5]]) { B(0.05, l, 0.05, x + s * q, h + 1.3 + l / 2, mid + q, "#4d4a56"); glow(new SphereGeometry(0.06, 8, 6).translate(x + s * q, h + 1.3 + l, mid + q), hue); }
    if (i % 2 === (s > 0 ? 0 : 1)) { const word = signs[sign++ % signs.length], tall = word.length * 0.42 + 0.3, g = new PlaneGeometry(0.72, tall); board(scene, g.rotateY(Math.PI).translate(x - s * 2.05, 3.05 + tall / 2, z + 0.02), word, hue); B(0.82, tall + 0.1, 0.09, x - s * 2.05, 3.05 + tall / 2, z + 0.08, "#25212c"); }
    z += w + (rnd() < 0.3 ? 2.2 : 0.35);
  }
  for (const [x, z] of [[5.3, 3], [5.6, 3.7], [-5.2, 9], [-5.5, 17], [5.2, 20]]) { const g = new CylinderGeometry(0.3, 0.27, 0.85, 14); g.translate(x, 0.43, z); const c = new Float32Array(g.attributes.position.count * 3).fill(0.28); g.setAttribute("color", new BufferAttribute(c, 3)); parts.push(g); }
  for (const [x, z] of [[4.9, 6], [-4.9, 12], [4.9, 24]]) { B(0.1, 1.05, 0.1, x, 0.52, z, "#59432f"); B(0.1, 1.05, 0.1, x, 0.52, z + 2.4, "#59432f"); B(0.09, 0.09, 2.7, x, 1, z + 1.2, "#59432f"); }
  /* the ends of the street, seen from the crater */
  for (const s of [1, -1]) { const g = new PlaneGeometry(4.6, 1.05).rotateY(Math.PI).translate(s * 11.8, 3.05, -13.12); board(scene, g, s > 0 ? "SPACEBAR" : "SALOON", s > 0 ? "#3cf0d8" : "#ff5a8a", true); B(4.8, 1.25, 0.1, s * 11.8, 3.05, -13.05, "#25212c"); for (const k of [-1.7, 0, 1.7]) { const w = new PlaneGeometry(0.9, 1.1); w.rotateY(Math.PI).translate(s * 11.8 + k, 1.45, -13.1); if (k) lit.push(w); B(k ? 1.05 : 1.2, k ? 1.25 : 2.2, 0.06, s * 11.8 + k, k ? 1.45 : 1.1, -13.03, "#3a261c"); } }
  /* a rocket stands where a western has its water tower */
  { const G = [], X = -5.2, Z = 50, dark = (g, v) => { g.setAttribute("color", new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); G.push(g); }; const pts = [[0.55, 1.2], [1.1, 1.9], [1.45, 4], [1.5, 7], [1.2, 9.6], [0.62, 11.6], [0.12, 13], [0, 13.2]]; dark(new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), 28), 0.34); dark(new CylinderGeometry(0.42, 0.8, 0.8, 20).translate(0, 0.95, 0), 0.08);
    for (let k = 0; k < 4; k++) { const f = new BoxGeometry(0.12, 3.6, 1.5); const q = f.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0 && q.getZ(i) > 0) q.setZ(i, -0.6); f.computeVertexNormals(); f.translate(0, 1.8, 1.9).rotateY(k * Math.PI / 2 + 0.5); dark(f, 0.2); }
    for (const [y, r] of [[4.2, 1.47], [8.3, 1.4]]) glow(new TorusGeometry(r, 0.05, 6, 40).rotateX(Math.PI / 2).translate(X, y, Z), "#ff5a8a"); glow(new SphereGeometry(0.4, 16, 12).translate(X + 0.2, 9.1, Z - 1.05), "#ffb03c"); for (const g of G) { g.translate(X, 0, Z); parts.push(g); } }
  for (const c of hues) scene.add(new Mesh(mergeGeometries(neon[c].map((g) => { const o = g.index ? g.toNonIndexed() : g; return o; })), neonLight(c, 2.1, { fog: false })));
  const m = new Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), new MeshStandardMaterial({ vertexColors: true, map: wood, emissiveMap: wood, roughness: 0.95 })); m.castShadow = m.receiveShadow = true; scene.add(m);
  scene.add(new Mesh(mergeGeometries(lit), new MeshBasicMaterial({ color: new Color("#ffb45a").multiplyScalar(1.5) })));
  return m.material;
}

/* everything out on the plain, so the town is not alone: spires, domes, dishes, crystals, landed ships, masts, and ships passing overhead */
function outskirts(scene) {
  const parts = [], neon = { "#3cf0d8": [], "#ff5a8a": [], "#ffb03c": [], "#9a7aff": [] }, hues = Object.keys(neon), at = new Vector3(), glow = (g, c) => neon[c].push(g.index ? g.toNonIndexed() : g);
  const put = (g, tone, bent, X = 0, Z = 0) => { g = g.index ? g.toNonIndexed() : g; const q = g.attributes.position, c = new Color(tone), a = new Float32Array(q.count * 3); if (bent) { for (let i = 0; i < q.count; i++) { const k = 1 + bent * (Math.sin(q.getX(i) * 2.1 + q.getY(i) * 1.7 + bent * 40) * 0.5 + Math.sin(q.getZ(i) * 2.7 - q.getY(i) * 1.1) * 0.5); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); } if (X || Z) g.translate(X, 0, Z); for (let i = 0; i < q.count; i++) { const v = 0.82 + 0.18 * Math.sin(q.getY(i) * 5 + (bent || 0) * 50); a[i * 3] = c.r * v; a[i * 3 + 1] = c.g * v; a[i * 3 + 2] = c.b * v; } g.setAttribute("color", new BufferAttribute(a, 3)); g.deleteAttribute("uv"); parts.push(g); };
  /* free: not in the street, and far enough from the crater for a full circle and its cameras */
  const taken = [[-31, -26, 9], [33, -46, 9], [-14, -65, 8], [27, -8, 8], [-36, 14, 9], [38, 26, 9], [16, -66, 7], [-26, -58, 5], [-32, -52, 4], [29, -62, 5], [44, -20, 5], [-47, -6, 5], [-24, -34, 6], [25, -33, 6], [-8, -61, 6], [40, -58, 8]];
  const free = (x, z, r) => taken.every(([a, b, k]) => Math.hypot(x - a, z - b) > k + r) && Math.hypot(x - RING.x, z - RING.z) > 19 + r && !(Math.abs(x) < 19 + r && z > -17 - r) && Math.abs(x) < 68 && z > -69 && z < 66, spot = (r, near) => { for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = near + rnd() * 34, x = Math.sin(a) * d * 1.15, z = (i % 3 ? RING.z : 18) + Math.cos(a) * d; if (free(x, z, r)) return at.set(x, 0, z); } return null; };
  const stone = ["#5c4a42", "#4c3f40", "#66503f", "#453a40"];
  for (let i = 0; i < 46; i++) { const h = 1.5 + Math.pow(rnd(), 2) * 13, r = 0.7 + h * (0.13 + rnd() * 0.16), p = spot(r, 20); if (!p) continue; const { x, z } = p, flat = rnd() < 0.4; put(new CylinderGeometry(flat ? r * 0.86 : r * 0.22, r * 1.25, h, 11, 7).translate(0, h / 2 - 0.2, 0).rotateZ((rnd() - 0.5) * 0.14), stone[i % 4], 0.13 + rnd() * 0.12, x, z); if (flat && h > 5) put(new CylinderGeometry(r * 0.96, r * 0.8, h * 0.13, 11, 1).translate(0, h * 0.96, 0), stone[(i + 1) % 4], 0.12, x, z); if (rnd() < 0.6) put(new IcosahedronGeometry(r * 0.55, 1).scale(1, 0.6, 1), stone[(i + 2) % 4], 0.2, x + r * 1.5, z + r * 0.7); }
  for (let i = 0; i < 18; i++) { const p = spot(1.5, 20); if (!p) continue; const { x, z } = p, hue = hues[i % 2 ? 0 : 3]; for (let k = 0; k < 5; k++) { const h = 0.7 + rnd() * 2.2; glow(new CylinderGeometry(0, 0.13 + h * 0.07, h, 5).translate(0, h / 2 - 0.1, 0).rotateZ((rnd() - 0.5) * 1.1).rotateY(rnd() * 6).translate(x + (rnd() - 0.5) * 1.1, 0, z + (rnd() - 0.5) * 1.1), hue); } }
  /* settlements: domes joined by tubes, with lit bands and a mast */
  for (const [X, Z, n, hue] of [[-31, -26, 4, 0], [33, -46, 4, 2], [-14, -65, 3, 1], [27, -8, 3, 0], [-36, 14, 4, 2], [38, 26, 4, 1], [16, -66, 2, 2]]) { let px = 0, pz = 0; for (let k = 0; k < n; k++) { const r = 1.8 + rnd() * 2.2, x = X + (k ? px + (rnd() - 0.3) * 2 + r * 1.5 * (k % 2 ? 1 : -1) : 0), z = Z + (k ? (rnd() - 0.5) * 7 : 0), h = hues[hue]; put(new SphereGeometry(r, 26, 11, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 0.35, z), "#6d6684"); put(new CylinderGeometry(r * 1.03, r * 1.08, 0.5, 26).translate(x, 0.2, z), "#3f3a50"); glow(new TorusGeometry(r * 1.02, 0.05, 5, 44).rotateX(Math.PI / 2).translate(x, 0.5, z), h); for (let a = 0; a < 7; a++) { const t = a * 0.9 + k; glow(new BoxGeometry(0.36, 0.42, 0.1).translate(0, 0, r * 0.93).rotateY(t).translate(x, 0.35 + r * 0.38, z), "#ffb03c"); }
      if (k) { const d = Math.hypot(x - X - px, z - Z - pz), a = Math.atan2(x - X - px, z - Z - pz); put(new CylinderGeometry(0.5, 0.5, d, 12).rotateX(Math.PI / 2).rotateY(a).translate(X + px + Math.sin(a) * d / 2, 0.55, Z + pz + Math.cos(a) * d / 2), "#565068"); } px = x - X; pz = z - Z; }
    put(new CylinderGeometry(0.05, 0.12, 9, 6).translate(X + 1, 4.5, Z + 3), "#4d4a5c"); for (const y of [9, 6, 3.4]) glow(new SphereGeometry(0.11, 8, 6).translate(X + 1, y, Z + 3), "#ff5a8a"); }
  /* listening dishes */
  for (const [x, z, k, turn] of [[-26, -58, 1.5, 0.7], [-32, -52, 1.1, 0.9], [29, -62, 1.7, -0.6], [44, -20, 1.4, -1.2], [-47, -6, 1.6, 1.3]]) { put(new CylinderGeometry(0.22 * k, 0.6 * k, 3.4 * k, 10).translate(x, 1.7 * k, z), "#4d4a5c"); const d = (g) => g.scale(k, k, k).rotateX(0.75).rotateY(turn).translate(x, 4 * k, z); put(d(new SphereGeometry(3.1, 28, 8, 0, Math.PI * 2, Math.PI - 0.78, 0.78).translate(0, 3.1, 0)), "#8f88a6"); put(d(new CylinderGeometry(0.05, 0.05, 2.3, 6).translate(0, 1.3, 0)), "#4d4a5c"); glow(d(new SphereGeometry(0.17, 10, 8).translate(0, 2.5, 0)), "#3cf0d8"); }
  /* ships that have landed */
  for (const [x, z, k, turn, hue] of [[-24, -34, 1, 0.8, "#ff5a8a"], [25, -33, 1.15, -0.9, "#3cf0d8"], [-8, -61, 0.9, 0.2, "#ffb03c"], [40, -58, 1.5, -0.5, "#ff5a8a"]]) { const d = (g) => g.scale(k, k, k).rotateY(turn).translate(x, 0, z); put(d(new SphereGeometry(2.4, 28, 14).scale(1, 0.36, 1.35).translate(0, 1.9, 0)), "#6a6480"); put(d(new SphereGeometry(1, 20, 10).scale(1, 0.8, 1.2).translate(0, 2.6, 0.9)), "#2b2f4a"); for (const q of [-1, 1]) { put(d(new BoxGeometry(2.6, 0.14, 1.7).rotateZ(q * 0.2).translate(q * 2.9, 1.9, -0.9)), "#55506a"); put(d(new SphereGeometry(0.34, 16, 12).scale(1, 1, 3.4).translate(q * 3.3, 1.8, -1)), "#8f88a6"); for (const z of [-1.75, -0.2]) glow(d(new TorusGeometry(z < -1 ? 0.24 : 0.33, 0.045, 6, 22).translate(q * 3.3, 1.8, z)), hue); } for (const [a, b] of [[-1.2, 1.4], [1.2, 1.4], [0, -2]]) put(d(new CylinderGeometry(0.07, 0.1, 1.7, 7).translate(a, 0.8, b)), "#4d4a5c"); glow(d(new TorusGeometry(2.42, 0.045, 5, 50).rotateX(Math.PI / 2).scale(1, 1, 1.35).translate(0, 1.9, 0)), hue); }
  const m = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false })); m.receiveShadow = false; scene.add(m); const rock = m.material;
  for (const c of hues) if (neon[c].length) scene.add(new Mesh(mergeGeometries(neon[c].map((g) => { g.deleteAttribute("uv"); return g; })), neonLight(c, 1.7)));
  /* traffic: small ships with a trail, each on its own way round */
  const ship = mergeGeometries([new ConeGeometry(0.5, 2.6, 7).rotateX(Math.PI / 2), new BoxGeometry(2.6, 0.1, 0.8).translate(0, 0, -0.6)].map((g) => g.toNonIndexed())), trail = new ConeGeometry(0.2, 11, 7, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -6.6), hull = new MeshStandardMaterial({ color: "#8f88a6", roughness: 0.5, fog: false });
  const fleet = [[52, 15, 0.05, 0, 1.1, 0], [64, 24, -0.034, 2, 1.7, 1], [46, 11, 0.07, 4, 0.8, 2], [78, 34, 0.026, 1, 2.4, 0], [70, 19, -0.045, 5, 1.3, 2]].map(([r, y, v, a, k, hue]) => { const g = new Group(); g.add(new Mesh(ship, hull), new Mesh(trail, neonLight(hues[hue], 1.6, { transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending, fog: false }))); g.scale.setScalar(k); g.traverse((o) => { o.frustumCulled = false; }); scene.add(g); return { g, r, y, v, a }; });
  return { rock, fly: (t) => { for (const f of fleet) { const a = f.a + t * f.v; f.g.position.set(Math.sin(a) * f.r, f.y + Math.sin(a * 3) * 1.6, -8 + Math.cos(a) * f.r); f.g.rotation.y = a + (f.v > 0 ? Math.PI / 2 : -Math.PI / 2); } } };
}

export function build(small) {
  const scene = new Scene(); scene.fog = new Fog("#000", 20, 135);
  const sun = new DirectionalLight(), fill = new DirectionalLight(); fill.position.set(2, 5, -8);
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { near: 1, far: 60, left: -3.2, right: 3.2, top: 3.4, bottom: -3.4 });
  const sky2 = new HemisphereLight(); scene.add(sun, sun.target, fill, sky2);
  const paint = (L) => new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, time: { value: 0 }, Z: { value: new Vector3(...L.top) }, M: { value: new Vector3(...L.mid) }, H: { value: new Vector3(...L.low) }, G: { value: new Vector3(...L.glow) }, many: { value: L.stars } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec3 d; uniform vec3 sun, Z, M, H, G; uniform float time, many; ${NOISE}
    float stars(vec3 v, float k){ vec3 g = v * k, i = floor(g), f = fract(g) - .5; float r = hh(i.xy + i.z * 17.3); vec3 o = vec3(hh(i.yz + 3.1), hh(i.zx + 7.7), hh(i.xy + 1.9)) - .5; return step(.9, r) * smoothstep(.16, .0, length(f - o * .6)) * (.4 + .6 * sin(time * (1. + r * 3.) + r * 90.) * .5 + .4) * (r - .9) * 10.; }
    void main(){ vec3 v = normalize(d); float h = v.y, a = acos(clamp(dot(v, sun), -1., 1.)), near = exp(-a * 1.5), up = smoothstep(.1, .45, h);
      vec3 c = mix(H, M, pow(smoothstep(-.02, .3, h), .7)); c = mix(c, Z, smoothstep(.14, .7, h)); c *= .5 + .75 * near + .25 * smoothstep(.0, .3, h); c += G * exp(-a * 3.4) * .34 * smoothstep(.6, 0., h);
      float n = fb(v.xy * 2.4 + v.z * 1.8 + 5.), f = fb(v.xy * 8. + v.zx * 6.), gb = dot(v, normalize(vec3(.75, .5, -.2))) + (n - .5) * .25, band = exp(-gb * gb * 16.); c += mix(M * 1.5, G * .16, .35) * (band * .9 + .4 * smoothstep(.35, .7, n)) * (.35 + f) * up;
      c += vec3(1., .95, .88) * (stars(v, 44.) * 2.2 + stars(v, 90.) * 1.5 + stars(v, 170.) * (.7 + 2. * band)) * smoothstep(.09, .36, h) * smoothstep(.1, .4, a) * many;
      /* now and then one falls */
      float sl = floor(time / 3.7), st = fract(time / 3.7) * 4.; vec3 s0 = normalize(vec3(hh(vec2(sl, 1.)) * 1.8 - .9, .3 + .3 * hh(vec2(sl, 2.)), hh(vec2(sl, 3.)) > .35 ? 1. : -1.)), sd = normalize(cross(s0, vec3(.25, 1., .1))) * (hh(vec2(sl, 4.)) > .5 ? 1. : -1.) - vec3(0., .35, 0.); vec3 sh = v - s0 - sd * st * .42; float al = dot(sh, normalize(sd)); c += vec3(1., .92, .8) * step(st, 1.) * smoothstep(.003, 0., length(sh - normalize(sd) * al)) * smoothstep(-.17, 0., al) * step(al, 0.) * 2. * up;
      ${L.hero}
      /* three rows of hills, each closer and darker than the one behind it */
      vec2 w = normalize(v.xz); float m0 = .05 + .085 * smoothstep(.44, .52, fb(w * 1.7 + 7.)) + .01 * fb(w * 16.), m1 = .03 + .06 * smoothstep(.45, .53, fb(w * 2.4 + 3.)) + .01 * fb(w * 20.), m2 = .014 + .036 * smoothstep(.48, .56, fb(w * 3.4 + 11.)) + .008 * fb(w * 28.);
      vec3 air = H * (.5 + .75 * near) + G * exp(-a * 3.4) * .3; c = mix(c, mix(M, air, .72), smoothstep(m0 + .0025, m0 - .0025, h)); c = mix(c, mix(M, air, .5) * .85, smoothstep(m1 + .002, m1 - .002, h)); c = mix(c, mix(M, air, .34) * .72, smoothstep(m2 + .002, m2 - .002, h)); c = mix(c, air * .8, .55 * smoothstep(.05, -.005, h));
      gl_FragColor = vec4(c, 1.); }` }), skies = Object.fromEntries(Object.entries(LOOKS).map(([n, L]) => [n, paint(L)])), sky = new Mesh(new SphereGeometry(300, 48, 32), skies.eclipse); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  const bump = dirt(); bump.repeat.set(46, 46);
  const pg = new PlaneGeometry(140, 140, 150, 150).rotateX(-Math.PI / 2), pp = pg.attributes.position, holes = [[-23, -52, 6], [22, -47, 5], [-19, -27, 4], [27, -30, 7], [-36, -38, 8], [9, -62, 5], [-10, -60, 3.5]]; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); let hole = 0; for (const [a, b, r] of holes) { const q = Math.hypot(x - a, z - b) / r; hole += q < 1.5 ? r * (0.11 * Math.exp(-Math.pow((q - 1) * 4, 2)) - 0.16 * Math.max(0, 1 - q * q)) : 0; } if (z < -18) { pp.setY(i, hole); continue; } pp.setY(i, Math.abs(x) > 2.6 ? 0.05 * Math.sin(x * 1.3 + z * 0.4) * Math.cos(z * 0.9) * Math.min(1, (Math.abs(x) - 2.6) / 2) : 0); } pg.computeVertexNormals();
  const ground = new Mesh(pg, new MeshStandardMaterial({ roughness: 0.96, bumpMap: bump, bumpScale: 2.2 })); ground.receiveShadow = true;
  ground.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nwp = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 wp; ${NOISE}`).replace("#include <color_fragment>", "#include <color_fragment>\nfloat rut = smoothstep(.28, 0., abs(abs(wp.x + .5 * sin(wp.z * .16)) - 1.15 - .1 * nn(wp.xz * vec2(1., .4)))); diffuseColor.rgb *= (.55 + .75 * fb(wp.xz * 1.1)) * (.75 + .5 * nn(wp.xz * 17.)) * (1. - .32 * rut);"); };
  scene.add(ground);
  const stones = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({ color: "#8a5a3c", roughness: 1 }), 420), M = new Matrix4(); for (let i = 0; i < 420; i++) { const r = 0.008 + Math.pow(rnd(), 4) * 0.06; M.makeRotationFromEuler({ isEuler: true, x: rnd() * 6, y: rnd() * 6, z: rnd() * 6, order: "XYZ" }); M.scale(new Vector3(r, r * 0.7, r)); M.setPosition((rnd() - 0.5) * (i % 3 ? 11 : 30), r * 0.3, i % 3 ? rnd() * 26 - 5 : RING.z + (rnd() - 0.5) * 30); stones.setMatrixAt(i, M); } stones.castShadow = stones.receiveShadow = true; stones.frustumCulled = false; scene.add(stones);
  const walls = town(scene), { rock, fly } = outskirts(scene);
  /* the far side of the crater: a rim for the back row, so that nobody there is hidden */
  const lip = new Mesh(new LatheGeometry([], 3), ground.material.clone()); lip.material.side = 2; lip.position.copy(RING); lip.receiveShadow = lip.castShadow = true; lip.visible = false; scene.add(lip); let wide = 0;
  const ring = (r) => { lip.visible = r > 0; if (!r || wide === r) return; wide = r; lip.geometry.dispose(); lip.geometry = new LatheGeometry([[-0.15, -0.05], [0.1, 0.4], [0.32, 0.96], [0.6, 1], [2.7, 1], [4, 0.5], [6, -0.1]].map(([a, b]) => new Vector2(r + a, b)), 96); const q = lip.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) * rise(q.getZ(i) / r) - 0.03); lip.geometry.computeVertexNormals(); };
  const look = (n) => { if (scene.look === n) return; scene.look = n; const L = LOOKS[n]; sky.material = skies[n]; scene.fog.color.setRGB(...L.low).multiplyScalar(0.62); sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; fill.color.set(L.fill[0]); fill.intensity = L.fill[1]; sky2.color.set(L.sky[0]); sky2.groundColor.set(L.sky[1]); sky2.intensity = L.sky[2]; ground.material.color.set(L.ground); lip.material.color.set(L.ground); rock.color.setRGB(...L.stone); walls.emissive.setRGB(...L.wood); RIM.setRGB(...L.rim); for (const { m, k, i } of NEON) m.color.set(L.neon[i]).multiplyScalar(k); }; look("moon");
  return { scene, ring, fly, look, sun, sky, light(x, z, r) { const c = sun.shadow.camera; sun.target.position.set(x, 0.8, z); sun.position.set(x, 0.8, z).addScaledVector(SUN, 30); if (c.right !== r) { c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); } } };
}

/* soft round specks that only depend on the time since they started, so any moment can be drawn again */
export class Puff {
  constructor(scene, n, o) {
    const g = new BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) { a[i] = rnd(); b[i] = rnd(); } g.setAttribute("position", new Float32BufferAttribute(a, 3)); g.setAttribute("s2", new Float32BufferAttribute(b, 3));
    this.u = { t: { value: -1 }, at: { value: new Vector3() }, dir: { value: new Vector3() }, spread: { value: o.spread }, size: { value: o.size }, life: { value: o.life }, tint: { value: new Color(o.tint) }, alpha: { value: o.alpha }, drag: { value: o.drag || 2.4 }, rise: { value: o.rise || 0 }, px: { value: 600 }, wind: { value: new Vector3(0.25, 0, -0.3) } };
    this.m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: o.glow ? AdditiveBlending : NormalBlending, uniforms: this.u, vertexShader: `attribute vec3 s2; uniform float t, spread, size, life, px, drag, rise; uniform vec3 at, dir, wind; varying float k; varying vec2 q; void main(){ float L = life * (.45 + .55 * s2.x); k = t / L; q = s2.yz; vec3 v = normalize(position - .5) * vec3(1., .7, 1.) * (.3 + .9 * s2.y) * spread; v.y = abs(v.y); v += dir * (.25 + s2.z); float e = (1. - exp(-drag * max(t, 0.))) / drag; vec3 p = at + v * e + wind * t * t * .3; p.y = max(p.y + rise * t, .03); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = (t < 0. || k > 1.) ? 0. : size * (.35 + 1.5 * sqrt(max(k, 0.))) * (.6 + .8 * s2.z) * px / max(-m.z, .15); }`,
      fragmentShader: `uniform vec3 tint; uniform float alpha; varying float k; varying vec2 q; ${NOISE} void main(){ vec2 p = gl_PointCoord - .5; float d = length(p) * 2.; float n = fb(gl_PointCoord * 3. + q * 9.); float a = smoothstep(1., .1, d + (n - .5) * .9) * alpha * (1. - k) * smoothstep(0., .06, k); if (a < .004) discard; gl_FragColor = vec4(tint * (.75 + .6 * n), a); }` })); this.m.frustumCulled = false; scene.add(this.m);
  }
  set(t, at, dir) { this.u.t.value = t; if (at) this.u.at.value.copy(at); if (dir) this.u.dir.value.copy(dir); }
}

/* the same specks for many people at once: every one of them has a place, a direction and a clock of their own */
export const MANY = 40;
export class Bursts {
  constructor(scene, each, o) {
    const n = each * MANY, g = new BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3), w = new Float32Array(n); for (let i = 0; i < n * 3; i++) { a[i] = rnd(); b[i] = rnd(); } for (let i = 0; i < n; i++) w[i] = Math.floor(i / each); g.setAttribute("position", new BufferAttribute(a, 3)); g.setAttribute("s2", new BufferAttribute(b, 3)); g.setAttribute("who", new BufferAttribute(w, 1));
    this.u = { t: { value: new Float32Array(MANY).fill(-1) }, at: { value: Array.from({ length: MANY }, () => new Vector3()) }, dir: { value: Array.from({ length: MANY }, () => new Vector3()) }, tint: { value: new Color(o.tint) }, px: { value: 600 }, spread: { value: o.spread }, size: { value: o.size }, life: { value: o.life }, alpha: { value: o.alpha }, fall: { value: o.fall || 0 }, drag: { value: o.drag || 2.4 } };
    this.m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: o.glow ? AdditiveBlending : NormalBlending, uniforms: this.u, vertexShader: `attribute vec3 s2; attribute float who; uniform float t[${MANY}], px, spread, size, life, fall, drag; uniform vec3 at[${MANY}], dir[${MANY}]; varying float k; varying vec2 q; void main(){ int i = int(who + .5); float T = t[i], L = life * (.45 + .55 * s2.x); k = T / L; q = s2.yz; vec3 v = (position - .5) * 2. * spread + dir[i] * (.25 + s2.z); float e = (1. - exp(-drag * max(T, 0.))) / drag; vec3 p = at[i] + v * e - vec3(0., fall * T * T * .5, 0.); p.y = max(p.y, .02); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = (T < 0. || k > 1.) ? 0. : max(1.5, size * (.4 + 1.3 * sqrt(max(k, 0.))) * (.6 + .8 * s2.z) * px / max(-m.z, .15)); }`,
      fragmentShader: `uniform vec3 tint; uniform float alpha; varying float k; varying vec2 q; ${NOISE} void main(){ float d = length(gl_PointCoord - .5) * 2., n = fb(gl_PointCoord * 3. + q * 9.); float a = smoothstep(1., .1, d + (n - .5) * .9) * alpha * (1. - k) * smoothstep(0., .05, k); if (a < .004) discard; gl_FragColor = vec4(tint * (.75 + .6 * n), a); }` })); this.m.frustumCulled = false; scene.add(this.m);
  }
  clear() { this.u.t.value.fill(-1); this.m.visible = false; }
  set(i, t, at, dir) { if (i >= MANY) return; this.u.t.value[i] = t; if (t >= 0) this.m.visible = true; if (at) this.u.at.value[i].copy(at); if (dir) this.u.dir.value[i].copy(dir); }
}
/* shots of light, each a bright streak on its way from a gun to whoever it hits */
export class Bolts {
  constructor(scene) { const g = new CylinderGeometry(1, 1, 1, 8, 1).rotateX(Math.PI / 2); this.list = [[0.014, 1.6, 9], [0.036, 0.5, 1.3]].map(([r, , k]) => { const m = new InstancedMesh(g, new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }), MANY * 2); m.userData = { r, k }; m.frustumCulled = false; m.setColorAt(0, new Color()); scene.add(m); return m; }); this.clear(); }
  clear() { this.n = 0; for (const m of this.list) { m.count = 0; m.visible = false; } }
  /* k: how far along it is, from 0 to 1 */
  put(from, to, k, color, long = 1.5) {
    if (k <= 0 || k >= 1 || this.n >= MANY * 2) return; const d = to.clone().sub(from), L = d.length(), head = L * k, tail = Math.max(0, head - long), M = new Matrix4(), at = from.clone().addScaledVector(d, (head + tail) / 2 / L), o = new Vector3(0, 1, 0);
    for (const m of this.list) { M.lookAt(to, from, o); M.scale(new Vector3(m.userData.r, m.userData.r, Math.max(0.05, head - tail))); M.setPosition(at); m.setMatrixAt(this.n, M); m.setColorAt(this.n, new Color(color).lerp(new Color("#fff"), m.userData.k > 5 ? 0.45 : 0).multiplyScalar(m.userData.k)); m.count = this.n + 1; m.visible = true; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } this.n++;
  }
}
/* what is left on the ground under everyone who fell */
export class Stains {
  constructor(scene) { const g = new PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2); this.grow = new Float32Array(MANY); g.setAttribute("grow", new InstancedBufferAttribute(this.grow, 1)); this.g = g; this.m = new InstancedMesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: "attribute float grow; varying float w; varying vec2 u; void main(){ w = grow; u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }", fragmentShader: `varying float w; varying vec2 u; ${NOISE} void main(){ float d = length(u * vec2(1.15, 1.)) * 2. + (fb(u * 7.) - .5) * .38; float a = smoothstep(w, w - .035, d); if (a < .01 || w <= 0.) discard; gl_FragColor = vec4(.1, .004, .008, a * .92); }` }), MANY); this.m.frustumCulled = false; scene.add(this.m); }
  clear() { this.grow.fill(0); this.g.attributes.grow.needsUpdate = true; this.m.visible = false; }
  set(i, w, x, z, turn, y = 0) { if (i >= MANY || w <= 0) return; this.grow[i] = w; this.g.attributes.grow.needsUpdate = true; this.m.visible = true; this.m.setMatrixAt(i, new Matrix4().makeRotationY(turn).setPosition(x, y + 0.014, z)); this.m.instanceMatrix.needsUpdate = true; }
}

/* Blood: drops that fly, fall and stay where they land, and the pool that spreads under whoever went down */
export class Blood {
  constructor(scene, n) {
    const g = new BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) { a[i] = rnd(); b[i] = rnd(); } g.setAttribute("position", new Float32BufferAttribute(a, 3)); g.setAttribute("s2", new Float32BufferAttribute(b, 3));
    this.u = { t: { value: -1 }, at: { value: new Vector3() }, dir: { value: new Vector3() }, px: { value: 600 } };
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec3 s2; uniform float t, px; uniform vec3 at, dir; varying float land; varying vec2 q, way; void main(){ q = s2.yz; float back = step(.72, s2.z); vec3 v = dir * mix(1., -.45, back) * (.25 + 1.5 * s2.x) + (position - .5) * vec3(2.2, 2.7, 1.2) + vec3(0., .7, 0.); float G = 5.2, L = (v.y + sqrt(v.y * v.y + 2. * G * (at.y - .012))) / G; float e = min(max(t, 0.), L); land = step(L, t); vec3 p = at + v * e - vec3(0., G * e * e * .5, 0.); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; way = normalize((viewMatrix * vec4(v - vec3(0., G * e, 0.), 0.)).xy + 1e-4); float r = .005 + .02 * pow(s2.y, 5.); gl_PointSize = t < 0. ? 0. : clamp(r * mix(3.4, 3.2, land) * px / -mv.z, 1.5, 90.); }`,
      fragmentShader: `varying float land; varying vec2 q; ${NOISE} varying vec2 way; void main(){ vec2 p = gl_PointCoord - .5, a2 = vec2(way.x, -way.y); float al = dot(p, a2), ac = dot(p, vec2(-a2.y, a2.x)); p = land > .5 ? vec2(p.x, p.y * 3.4) : vec2(al, ac * (3.2 - 2.2 * al)); float d = length(p) * 2. + (fb(gl_PointCoord * 4. + q * 9.) - .5) * .5; float a = smoothstep(.95, .7, d); if (a < .02) discard; gl_FragColor = vec4(mix(vec3(.15, .003, .004), vec3(.085, .002, .003), land), a); }` })); m.frustumCulled = false; scene.add(m);
    this.p = { grow: { value: 0 } }; this.pool = new Mesh(new PlaneGeometry(2.4, 2.4), new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: this.p, vertexShader: "varying vec2 u; varying vec3 w; void main(){ u = uv - .5; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec2 u; varying vec3 w; uniform float grow; ${NOISE} void main(){ float d = length(u * vec2(1.15, 1.)) * 2. + (fb(u * 7.) - .5) * .38; float a = smoothstep(grow, grow - .035, d); if (a < .01) discard; vec3 v = normalize(w - cameraPosition); float gl = pow(1. - abs(v.y), 5.); gl_FragColor = vec4(vec3(.11, .003, .004) + vec3(.75, .3, .12) * gl * .5 * smoothstep(grow, grow - .2, d), a * .96); }` })); this.pool.rotation.x = -Math.PI / 2; this.pool.position.y = 0.012; this.pool.visible = false; scene.add(this.pool);
  }
  set(t, at, dir, pool, x, z) { this.u.t.value = t; if (at) this.u.at.value.copy(at); if (dir) this.u.dir.value.copy(dir); this.pool.visible = pool > 0; this.p.grow.value = pool || 0; if (pool > 0) this.pool.position.set(x, 0.012, z); }
}

/* shallow focus, glow around bright things, film colour, vignette and grain */
export class Lens {
  constructor(r) {
    this.r = r; const T = (o) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...o });
    this.a = T({ depthBuffer: true, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); this.a.depthTexture = new DepthTexture(4, 4, FloatType); this.b = T(); this.c = T(); this.d = T(); this.e = T();
    const V = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }", Q = (f, un) => new FullScreenQuad(new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: un, vertexShader: V, fragmentShader: f })), v = (x) => ({ value: x });
    this.pick = Q("varying vec2 u; uniform sampler2D s; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += min(texture2D(s, u + vec2(x, y) * px * 1.4).rgb, vec3(9.)); c /= 9.; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 2.2, l), 1.); }", { s: v(null), px: v(new Vector2()) });
    this.blur = Q("varying vec2 u; uniform sampler2D s; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -10; i <= 10; i++) { float g = exp(-float(i * i) / 40.); c += texture2D(s, u + px * float(i)).rgb * g; w += g; } gl_FragColor = vec4(c / w, 1.); }", { s: v(null), px: v(new Vector2()) });
    this.end = Q(`varying vec2 u; uniform sampler2D s, dz, g1, g2; uniform vec2 px; uniform float near, far, focus, blurry, time, fade, hurt, asp; ${NOISE}
      float D(vec2 p){ float z = texture2D(dz, p).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
      float C(float d){ return clamp(abs(d - focus) / d * blurry, 0., 1.); }
      vec3 film(vec3 x){ x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ float d0 = D(u), c0 = C(d0); vec3 col = texture2D(s, u).rgb; float w = 1., R = 10., soft = clamp(log2(R * px.y * float(textureSize(s, 0).y) / 3.) + 1., 0., 3.);
        for (int i = 1; i <= 34; i++) { float f = sqrt(float(i) / 34.), a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * f * R * px; float d = D(u + o), c = C(d); float k = d > d0 ? min(c, c0 * 1.6) : c; float q = smoothstep(f - .12, f + .04, k); col += min(textureLod(s, u + o, soft * (.4 + .6 * f)).rgb, vec3(7.)) * q; w += q; }
        col /= w; col += texture2D(g1, u).rgb * .34 + texture2D(g2, u).rgb * vec3(.44, .28, .22);
        vec2 e = (u - .5) * vec2(min(asp, 1.7) / 1.7, 1.); col *= 1. - .85 * smoothstep(.28, .92, length(e) * 1.25); col = film(col);
        float l = dot(col, vec3(.3, .59, .11)); col = mix(col, col * vec3(1.05, .99, .9), l); col += vec3(-.004, .004, .012) * (1. - l); col = mix(vec3(l), col, 1.06 - hurt * .75); col = mix(col, col * vec3(1.25, .55, .5), hurt * .7);
        col = pow(max(col, 0.), vec3(1. / 2.2)); col += (hh(u * vec2(913., 771.) + fract(time) * 17.) - .5) * .035; gl_FragColor = vec4(col * fade, 1.); }`,
      { s: v(null), dz: v(null), g1: v(null), g2: v(null), px: v(new Vector2()), near: v(0.05), far: v(400), focus: v(3), blurry: v(1), time: v(0), fade: v(1), hurt: v(0), asp: v(2.39) });
  }
  quads() { return [this.pick, this.blur, this.end].map((q) => q._mesh); }
  size(w, h) { this.w = w; this.h = h; this.a.setSize(w, h); this.a.depthTexture.image.width = w; this.a.depthTexture.image.height = h; const q = [w >> 2, h >> 2], o = [w >> 4, h >> 4]; this.b.setSize(...q); this.c.setSize(...q); this.d.setSize(...o); this.e.setSize(...o); }
  draw(scene, cam, o) {
    const r = this.r, go = (q, to, src, x, y) => { q.material.uniforms.s.value = src.texture; q.material.uniforms.px.value.set(x, y); r.setRenderTarget(to); q.render(r); };
    r.setRenderTarget(this.a); r.render(scene, cam);
    go(this.pick, this.b, this.a, 1 / this.w, 1 / this.h); go(this.blur, this.c, this.b, 4 / this.w, 0); go(this.blur, this.b, this.c, 0, 4 / this.h); go(this.blur, this.e, this.b, 16 / this.w, 0); go(this.blur, this.d, this.e, 0, 16 / this.h);
    const u = this.end.material.uniforms; u.dz.value = this.a.depthTexture; u.g1.value = this.b.texture; u.g2.value = this.d.texture; u.near.value = cam.near; u.far.value = cam.far; u.asp.value = cam.aspect; for (const k in o) u[k].value = o[k];
    go(this.end, null, this.a, this.h / 720 / this.w, 1 / 720);
  }
}
