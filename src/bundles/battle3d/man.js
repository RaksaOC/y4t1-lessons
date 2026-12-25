/* The space cowboy: loads the sculpted parts (sculpt.py), gives them materials and a skeleton that is posed by
   where the hands and feet should be. */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3 } from "three";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
/* what each player wears, by where they stand: coat, scarf and hat band, hat, trousers, and the glow of their suit and shots */
export const CLOTHES = [["#5d422c", "#c23a22", "#33221a", "#4b3a30", "#ff8a3c"], ["#2b2c3a", "#1f7a70", "#191a22", "#3a3338", "#3cf0d8"], ["#6b2f3a", "#d8a24a", "#2c1a1c", "#40333a", "#ffd23c"], ["#3b4a5c", "#d86a8a", "#22282f", "#35302f", "#ff6ab4"], ["#7a6a50", "#4a3f8a", "#3d3226", "#4a4038", "#9a7aff"], ["#33473a", "#e07a30", "#1d2620", "#3a352c", "#8aff6a"], ["#4d3358", "#b8c4a0", "#271c2c", "#2f2a34", "#6ac4ff"], ["#8a4a2a", "#2a5a7a", "#42261a", "#3b2f28", "#ff5a4a"]].map(([coat, mark, hat, legs, glow]) => ({ coat, mark, hat, legs, glow }));
export const outfit = (i) => CLOTHES[i % CLOTHES.length];
const LOOK = {
  legs: { c: "#4b3a30", r: 0.92 }, boots: { c: "#3a1d10", r: 0.5, c2: "#c9b083", m2: 1 }, torso: { c: "#51221d", r: 0.85, c2: "#8d5436" }, belt: { c: "#4c2612", r: 0.5, c2: "#e2b25a", m2: 1 },
  coat: { c: "#5d422c", r: 0.86 }, cape: { c: "#5d422c", r: 0.84 }, head: { c: "#a5684a", r: 0.6, c2: "#54301f" }, eyes: { c: "#cdb798", r: 0.2, c2: "#1a0f0a" }, hair: { c: "#0d0806", r: 0.95 },
  hat: { c: "#33221a", r: 0.88 }, band: { c: "#b5321f", r: 0.7 }, scarf: { c: "#b5321f", r: 0.85 }, hands: { c: "#93583a", r: 0.65 }, gun: { c: "#3a3f4c", r: 0.28, m: 1, c2: "#6a341a", m2: 0 }, gear: { c: "#8d8078", r: 0.38, m: 0.8 },
};

export async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("no model");
  const raw = await res.arrayBuffer(), n = new Uint32Array(raw, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), geo = {};
  const u = new Uint8Array(await new Response(new Blob([raw.slice(4 + n)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const back = (at, N, k, Out) => { const o = new Out(N * k); for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < N; i++) o[i * k + c] = v = (v + u[at + c * N + i]) & 255; } return o; }, plain = (at, N, k) => { const o = new Uint8Array(N * k); for (let c = 0; c < k; c++) for (let i = 0; i < N; i++) o[i * k + c] = u[at + c * N + i]; return o; };
  for (const m of head.meshes) {
    const g = new BufferGeometry(), N = m.n, p = new Float32Array(N * 3), b = new Float32Array(N * 3), x = back(m.ext, N, 2, Uint8Array), idx = new Uint32Array(m.f * 3), F = m.f, at = m.idx, T = F * 3;
    for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < N; i++) { v = (v + u[m.pos + c * N + i] + (u[m.pos + (3 + c) * N + i] << 8)) & 65535; p[i * 3 + c] = m.lo[c] + (v / 65535) * (m.hi[c] - m.lo[c]); } }
    for (let i = 0; i < N; i++) { b[i * 3] = x[i * 2] / 255; b[i * 3 + 1] = x[i * 2 + 1] / 255; }
    const z = (i) => { const e = u[at + i] + (u[at + T + i] << 8) + (u[at + 2 * T + i] << 16); return e & 1 ? -(e + 1) / 2 : e / 2; };
    for (let i = 0, a = 0; i < F; i++) { a += z(i); idx[i * 3] = a; idx[i * 3 + 1] = a + z(F + i); idx[i * 3 + 2] = a + z(2 * F + i); }
    g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("normal", new BufferAttribute(new Int8Array(back(m.nor, N, 3, Uint8Array).buffer), 3, true)); g.setAttribute("bake", new BufferAttribute(b, 3));
    if (m.si !== undefined) { g.setAttribute("skinIndex", new BufferAttribute(plain(m.si, N, 4), 4)); g.setAttribute("skinWeight", new BufferAttribute(plain(m.sw, N, 4), 4, true)); }
    g.setIndex(new BufferAttribute(idx, 1)); geo[m.name] = g;
  }
  return { bones: head.bones, geo };
}

/* baked contact shade, a second material per part, cloth and leather grain, and a warm edge where the sun catches.
   with worn, the whole figure is one mesh: colour, roughness and metal come with each point, and "sel" says which of the clothes it is */
export function surface(o, tint, rim, worn) {
  const m = new MeshStandardMaterial({ color: tint || o.c, roughness: o.r, metalness: o.m || 0 });
  m.customProgramCacheKey = () => (worn ? "worn" : "part");
  m.onBeforeCompile = (s) => {
    s.uniforms.c2 = { value: new Color(o.c2 || tint || o.c) }; s.uniforms.m2 = { value: o.m2 === undefined ? o.m || 0 : o.m2 }; s.uniforms.rim = rim; s.uniforms.wound = rim.wound; s.uniforms.glow = rim.glow; if (worn) s.uniforms.worn = worn;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 bake; varying vec3 vBake; varying vec3 vRest;" + (worn ? "\nattribute vec3 col; attribute vec3 sel; uniform vec3 worn[4]; varying vec3 vCol; varying vec2 vRM;" : "")).replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = bake; vRest = position;" + (worn ? "\nvCol = sel.x > .5 ? worn[int(sel.x + .5) - 1] : col; vRM = sel.yz;" : ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vBake; varying vec3 vRest; ${worn ? "varying vec3 vCol; varying vec2 vRM;" : ""} uniform vec3 c2, glow; uniform float m2; uniform vec3 rim; uniform float wound;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      ${worn ? "diffuseColor.rgb = vCol;" : "diffuseColor.rgb = mix(diffuseColor.rgb, c2, vBake.y);"}
      float gr = n3(vRest * 34.) * .5 + n3(vRest * 130.) * .3 + n3(vRest * 420.) * .2;
      diffuseColor.rgb *= (.62 + .76 * gr) * mix(.35, 1., vBake.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .23, .14) * (.55 + gr), .42 * smoothstep(.75, .1, vRest.y) * smoothstep(.35, .7, gr) * step(vRest.y, 1.3) * step(0.012, vRest.y + 1.));
      vec2 wv = (vRest.xy - vec2(.03, 1.3)) * vec2(1.25, vRest.y < 1.3 ? .62 : 1.2); float wet = step(.001, wound) * smoothstep(wound, wound * .72, length(wv) + (n3(vRest * 26.) - .5) * wound * .9);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .004, .005), wet * .94);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n" + (worn ? "metalnessFactor = vRM.y;" : "metalnessFactor = mix(metalnessFactor, m2, vBake.y);"))
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + (worn ? "roughnessFactor = vRM.x; " : "") + "roughnessFactor = clamp(roughnessFactor * (.8 + .4 * gr), .05, 1.); roughnessFactor = mix(roughnessFactor, .28, wet);")
      .replace("#include <opaque_fragment>", `float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * smoothstep(16., 5., length(vViewPosition));
      outgoingLight += rim * fr * smoothstep(-.35, .6, dot(normal, normalize((viewMatrix * vec4(SUN, 0.)).xyz))) * mix(.2, 1., vBake.x);
      outgoingLight *= 1. / max(1., max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) / 1.5); outgoingLight += glow * vBake.z * 2.4;
      #include <opaque_fragment>`).replace("void main() {", "const vec3 SUN = vec3(-.18, .2, 1.);\nvoid main() {");
  };
  return m;
}

/* ---- what makes them space cowboys: air tanks on the back, a collar, lit strips, and a glass bowl over the head */
const boned = (g, bone, glow = 0) => { const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count, b = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { b[i * 3] = 1; b[i * 3 + 2] = glow; si[i * 4] = bone; sw[i * 4] = 1; } o.deleteAttribute("uv"); o.setAttribute("bake", new BufferAttribute(b, 3)); o.setAttribute("skinIndex", new BufferAttribute(si, 4)); o.setAttribute("skinWeight", new BufferAttribute(sw, 4)); return o; };
function gear(bones, fine) {
  const at = (n) => bones.findIndex((b) => b[0] === n), k = fine ? 1 : 0.5, seg = (n) => Math.max(6, Math.round(n * k)), list = [], chest = at("chest"), put = (g, x, y, z, bone, glow) => { g.translate(x, y, z); list.push(boned(g, bone, glow)); };
  for (const s of [-1, 1]) { put(new CapsuleGeometry(0.056, 0.2, seg(6), seg(20)), s * 0.066, 1.27, -0.236, chest); put(new CylinderGeometry(0.0575, 0.0575, 0.022, seg(20)), s * 0.066, 1.335, -0.236, chest, 1); put(new CylinderGeometry(0.018, 0.026, 0.05, seg(12)), s * 0.066, 1.45, -0.236, chest); put(new CylinderGeometry(0.03, 0.02, 0.05, seg(12)), s * 0.066, 1.105, -0.236, chest, 0.7); }
  put(new CapsuleGeometry(0.016, 0.1, 4, 8).rotateZ(Math.PI / 2), 0, 1.24, -0.2, chest);
  put(new TorusGeometry(0.112, 0.013, seg(10), seg(36)).rotateX(Math.PI / 2), 0, 1.535, -0.002, at("head")); put(new TorusGeometry(0.113, 0.0045, 6, seg(36)).rotateX(Math.PI / 2), 0, 1.552, -0.002, at("head"), 1);
  return join(list);
}
/* the gun is a ray gun: lit rings around the barrel and a cell behind the drum */
function cell() { const l = [[0.09, 0.0125], [0.13, 0.0118], [0.17, 0.0112], [0.236, 0.0125]].map(([z, r]) => new TorusGeometry(r, 0.0032, 6, 16).translate(0, 0.052, z)); l.push(new CapsuleGeometry(0.0075, 0.03, 4, 8).rotateX(Math.PI / 2).translate(0, 0.079, 0.02)); return join(l.map((g) => boned(g, 0, 1))); }
function join(list) {
  const all = list.map((g) => (g.index ? g.toNonIndexed() : g)), o = new BufferGeometry(); for (const n of Object.keys(all[0].attributes)) { const a0 = all[0].attributes[n], N = all.reduce((t, g) => t + g.attributes[n].count, 0), a = new Float32Array(N * a0.itemSize); let k = 0; for (const g of all) { const x = g.attributes[n]; for (let i = 0; i < x.count; i++) for (let c = 0; c < x.itemSize; c++) a[k++] = x.getComponent(i, c); } o.setAttribute(n, new BufferAttribute(n === "skinIndex" ? new Uint8Array(a) : a, a0.itemSize)); } return o;
}
const glassy = (rim) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { rim, glow: rim.glow, top: { value: 1.725 } }, vertexShader: "varying vec3 n, v; varying float h; void main(){ h = position.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "varying vec3 n, v; varying float h; uniform vec3 rim, glow; uniform float top; void main(){ if (h > top) discard; vec3 m = normalize(n); float f = pow(1. - abs(dot(m, v)), 2.6), s = pow(max(dot(reflect(-v, m), normalize(vec3(-.45, .62, .64))), 0.), 90.), w = smoothstep(.93, .96, dot(m, normalize(vec3(-.5, .45, .74)))) * .1; gl_FragColor = vec4(vec3(.5, .62, .8) * f * .75 + rim * f * f * .35 + glow * f * f * .22 + vec3(1.6) * s + w, 1.); }" });

/* fewer points: those that share a small cube and face the same way become one */
function thin(g, cell) {
  const p = g.attributes.position, nor = g.attributes.normal, bake = g.attributes.bake, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, seen = new Map(), to = new Uint32Array(p.count), P = [], N = [], B = [], I = [], W = [], n = [];
  for (let v = 0; v < p.count; v++) {
    const nx = nor.getX(v), ny = nor.getY(v), nz = nor.getZ(v), key = (((Math.round(p.getX(v) / cell) + 500) * 1000 + Math.round(p.getY(v) / cell) + 500) * 1000 + Math.round(p.getZ(v) / cell) + 500) * 8 + (nx > 0 ? 1 : 0) + (ny > 0 ? 2 : 0) + (nz > 0 ? 4 : 0); let k = seen.get(key);
    if (k === undefined) { seen.set(key, k = n.length); n.push(0); P.push(0, 0, 0); N.push(0, 0, 0); B.push(0, 0, 0); if (si) { I.push(si.getX(v), si.getY(v), si.getZ(v), si.getW(v)); W.push(sw.getX(v), sw.getY(v), sw.getZ(v), sw.getW(v)); } }
    n[k]++; P[k * 3] += p.getX(v); P[k * 3 + 1] += p.getY(v); P[k * 3 + 2] += p.getZ(v); N[k * 3] += nx; N[k * 3 + 1] += ny; N[k * 3 + 2] += nz; B[k * 3] += bake.getX(v); B[k * 3 + 1] += bake.getY(v); to[v] = k;
  }
  n.forEach((c, k) => { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { P[k * 3 + j] /= c; N[k * 3 + j] /= l; B[k * 3 + j] /= c; } });
  const from = g.index.array, F = []; for (let i = 0; i < from.length; i += 3) { const a = to[from[i]], b = to[from[i + 1]], c = to[from[i + 2]]; if (a !== b && b !== c && a !== c) F.push(a, b, c); }
  const o = new BufferGeometry(); o.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); o.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3)); o.setAttribute("bake", new BufferAttribute(new Float32Array(B), 3));
  if (si) { o.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(I), 4)); o.setAttribute("skinWeight", new BufferAttribute(new Float32Array(W), 4)); } o.setIndex(F); return o;
}
const SEL = { coat: 1, cape: 1, scarf: 2, band: 2, hat: 3, legs: 4 };
/* parts of the figure as one mesh, for a crowd: every person is then a few draws instead of thirty */
function whole(list) {
  const pos = [], nor = [], bake = [], col = [], sel = [], si = [], sw = [], idx = []; let at = 0;
  for (const [n, g] of list) { const L = LOOK[n], a = new Color(L.c), b = new Color(L.c2 || L.c), A = g.attributes, N = A.position.count, c = new Color(), skin = A.skinIndex, m = L.m || 0, m2 = L.m2 === undefined ? m : L.m2;
    for (let i = 0; i < N; i++) { const k = A.bake.getY(i); pos.push(A.position.getX(i), A.position.getY(i), A.position.getZ(i)); nor.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)); bake.push(A.bake.getX(i), 0, A.bake.getZ(i)); c.copy(a).lerp(b, k); col.push(c.r, c.g, c.b); sel.push(SEL[n] || 0, L.r, m + (m2 - m) * k); if (skin) { si.push(skin.getX(i), skin.getY(i), skin.getZ(i), skin.getW(i)); sw.push(A.skinWeight.getX(i), A.skinWeight.getY(i), A.skinWeight.getZ(i), A.skinWeight.getW(i)); } }
    if (g.index) for (const x of g.index.array) idx.push(x + at); else for (let i = 0; i < N; i++) idx.push(i + at); at += N; }
  const o = new BufferGeometry(), put = (n, a, k) => o.setAttribute(n, new BufferAttribute(new Float32Array(a), k)); put("position", pos, 3); put("normal", nor, 3); put("bake", bake, 3); put("col", col, 3); put("sel", sel, 3); if (si.length) { o.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(si), 4)); put("skinWeight", sw, 4); } o.setIndex(idx); return o;
}
const BODY = ["legs", "boots", "torso", "belt", "coat", "cape", "head", "eyes", "hair", "scarf", "hands"];
export async function crowdKit(kit, coarse, rest) {
  const made = {}; for (const n of [...BODY, "hat", "band", "gun"]) { made[n] = thin(kit.geo[n], (/head|eyes|hands|gun|band/.test(n) ? 0.011 : 0.02) * (coarse ? 1.7 : 1)); await rest(); } const t = (n) => made[n]; return { bones: kit.bones, crowd: { body: whole(BODY.filter((n) => !coarse || n !== "eyes").map((n) => [n, t(n)]).concat([["gear", gear(kit.bones, false)]])), hat: whole([["hat", t("hat")], ["band", t("band")]]), gun: t("gun") }, geo: kit.geo };
}
const CELL = { g: null, bowl: null };

const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), e1 = new Euler(), m1 = new Matrix4(), X = V(1, 0, 0);
export class Man {
  constructor(kit, look, rim) {
    this.root = new Group(); this.b = {}; this.rest = {};
    const list = kit.bones.map(([n, p, at]) => { const b = new Bone(); b.name = n; this.b[n] = b; this.rest[n] = V(...at); return b; });
    kit.bones.forEach(([n, p], i) => { const o = this.rest[n].clone(); if (p >= 0) { o.sub(this.rest[kit.bones[p][0]]); list[p].add(list[i]); } else this.root.add(list[i]); list[i].position.copy(o); });
    this.root.updateMatrixWorld(true); this.mats = {}; this.rim = rim; this.worn = { value: [0, 1, 2, 3].map(() => new Color()) };
    const sk = new Skeleton(list), solid = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }, crowd = kit.crowd, bind = (m) => { this.root.add(solid(m)); m.bind(sk, new Matrix4()); };
    const part = (n, g) => { const m = surface(LOOK[n], null, rim); (this.mats[n] = this.mats[n] || []).push(m); return solid(g.attributes.skinIndex ? new SkinnedMesh(g, m) : new Mesh(g, m)); };
    if (crowd) bind(new SkinnedMesh(crowd.body, surface({ c: "#fff", r: 1 }, null, rim, this.worn))); else { for (const n of BODY) bind(part(n, kit.geo[n])); kit.gear = kit.gear || gear(kit.bones, true); bind(part("gear", kit.gear)); }
    this.hat = new Group(); const top = (m) => { m.position.copy(this.rest.head).negate(); this.hat.add(m); }; if (crowd) top(solid(new Mesh(crowd.hat, surface({ c: "#fff", r: 1 }, null, rim, this.worn)))); else for (const n of ["hat", "band"]) top(part(n, kit.geo[n])); this.b.head.add(this.hat);
    CELL.g = CELL.g || cell(); CELL.bowl = CELL.bowl || new SphereGeometry(0.152, 40, 28, 0, Math.PI * 2, 0, 2.35).scale(1, 1.02, 1.04).translate(0, 1.647, 0.008);
    this.bowl = new Mesh(CELL.bowl, glassy(rim)); this.bowl.position.copy(this.rest.head).negate(); this.bowl.renderOrder = 4; this.b.head.add(this.bowl);
    this.guns = {}; for (const s of ["R", "L"]) { const g = (this.guns[s] = new Group()); g.add(part("gun", crowd ? crowd.gun : kit.geo.gun)); const c = new Mesh(CELL.g, surface({ c: "#222", r: 0.4 }, null, rim)); c.frustumCulled = false; g.add(c); } this.gun = this.guns.R; this.held = { R: null, L: null }; this.dress(look);
    this.side = {};
    for (const s of ["L", "R"]) { const R = this.rest, ua = R["fa" + s].clone().sub(R["ua" + s]), fa = R["hand" + s].clone().sub(R["fa" + s]); this.side[s] = { ua: ua.clone().normalize(), fa: fa.clone().normalize(), l1: R["shin" + s].distanceTo(R["thigh" + s]), l2: R["foot" + s].distanceTo(R["shin" + s]), t: R["shin" + s].clone().sub(R["thigh" + s]).normalize(), k: R["foot" + s].clone().sub(R["shin" + s]).normalize() }; }
    this.hold("R", false); this.hold("L", false);
    this.cloth = ["cBL", "cBR", "cFL", "cFR"].map((n) => { const a = this.rest[n + "1"], b = this.rest[n + "2"], c = b.clone().add(b.clone().sub(a)); return { n, a, d1: b.clone().sub(a).normalize(), l1: b.distanceTo(a), l2: c.distanceTo(b), p: [V(), V()], o: [V(), V()], fresh: true }; });
  }
  dress(look) { const set = (n, c) => (this.mats[n] || []).forEach((m) => m.color.set(c)); set("coat", look.coat); set("cape", look.coat); set("scarf", look.mark); set("band", look.mark); set("hat", look.hat); set("legs", look.legs); this.worn.value.forEach((c, i) => c.set([look.coat, look.mark, look.hat, look.legs][i])); this.rim.glow.value.set(look.glow); this.look = look; }
  /* a gun in the hand, or back in its holster. L and R are the same mirrored */
  hold(s, on) {
    if (this.held[s] === on) return; this.held[s] = on; const g = this.guns[s], k = s === "R" ? 1 : -1;
    if (!on) { this.b["thigh" + s].add(g); g.position.set(-0.112 * k, 0, -0.012); g.rotation.set(Math.PI / 2 + 0.16, 0, 0); return; }
    const d = this.side[s].fa.clone(), up = V(0, 0, 1), x = up.clone().cross(d); this.b["hand" + s].add(g);
    g.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, up, d)); g.position.copy(d).multiplyScalar(0.1).add(V(Math.cos(0.663) * k, -Math.sin(0.663), 0).multiplyScalar(0.026)).addScaledVector(up, 0.018); g.userData.q = g.quaternion.clone();
  }
  /* spun on the finger, in turns */
  spin(s, turns) { const g = this.guns[s]; if (this.held[s] && g.userData.q) { g.quaternion.copy(g.userData.q); if (turns) g.rotateX(-turns * Math.PI * 2); } }

  /* p: hips [x,y,z], lean/turn of each part in degrees, arm directions in the chest's own space, ankles on the ground */
  pose(p) {
    this.bowl.material.uniforms.top.value = this.hat.parent === this.b.head ? 1.725 : 9; /* under a hat the glass ends at the brim */
    const b = this.b, rad = Math.PI / 180, rot = (n, r) => b[n].quaternion.setFromEuler(e1.set(r[0] * rad, r[1] * rad, r[2] * rad, "YXZ"));
    b.hips.position.set(p.hips[0], p.hips[1], p.hips[2]); rot("hips", p.pelvis); rot("spine", p.spine); rot("chest", p.chest); rot("head", p.head);
    for (const s of ["L", "R"]) {
      const S = this.side[s];
      b["ua" + s].quaternion.setFromUnitVectors(S.ua, v1.set(...p["ua" + s]).normalize());
      q1.copy(b["ua" + s].quaternion).invert(); b["fa" + s].quaternion.setFromUnitVectors(S.fa, v2.set(...p["fa" + s]).normalize().applyQuaternion(q1));
      const up = p["up" + s]; /* which way the thumb points */
      if (up) { q2.copy(b["ua" + s].quaternion).multiply(b["fa" + s].quaternion).invert(); v3.set(...up).applyQuaternion(q2); v3.addScaledVector(S.fa, -v3.dot(S.fa)).normalize(); v4.set(0, 0, 1).addScaledVector(S.fa, -S.fa.z).normalize(); const a = Math.atan2(v4.clone().cross(v3).dot(S.fa), v4.dot(v3)); b["fa" + s].quaternion.multiply(q2.setFromAxisAngle(S.fa, a)); }
      const w = p["wr" + s] || [0, 0, 0]; b["hand" + s].quaternion.setFromEuler(e1.set(w[0] * rad, w[1] * rad, w[2] * rad)); 
      const g = p["gd" + s]; if (g && g[3] > 0) { q2.copy(b["ua" + s].quaternion).multiply(b["fa" + s].quaternion).invert(); b["hand" + s].quaternion.slerp(q1.setFromUnitVectors(S.fa, v3.set(g[0], g[1], g[2]).normalize().applyQuaternion(q2)), Math.min(1, g[3])); } /* which way the gun points when the wrist is bent */
      const c = p["cu" + s], ax = v3.set(0, 0, s === "L" ? -1 : 1); b["f1" + s].quaternion.setFromAxisAngle(ax, c[0] * rad); b["f2" + s].quaternion.setFromAxisAngle(ax, c[1] * rad); b["th" + s].quaternion.setFromAxisAngle(ax, (c[2] || 0) * rad);
      this.leg(s, p["foot" + s]);
    }
  }
  /* two-bone reach from the hip to the ankle, knee pointing forward */
  leg(s, f) {
    const b = this.b, S = this.side[s], hip = v1.copy(b["thigh" + s].position).applyQuaternion(b.hips.quaternion).add(b.hips.position), to = v2.set(f[0], f[1], f[2]).sub(hip), max = (S.l1 + S.l2) * 0.9995, d = Math.min(to.length(), max), a = Math.acos(Math.max(-1, Math.min(1, (S.l1 * S.l1 + d * d - S.l2 * S.l2) / (2 * S.l1 * d))));
    to.normalize(); const turn = (f[4] || 0) * Math.PI / 180, fwd = v3.set(Math.sin(turn), f[5] || 0, Math.cos(turn)); fwd.addScaledVector(to, -fwd.dot(to)).normalize();
    const th = v4.copy(to).multiplyScalar(Math.cos(a)).addScaledVector(fwd, Math.sin(a)), knee = th.clone().multiplyScalar(S.l1), sh = to.clone().multiplyScalar(d).sub(knee).normalize();
    const basis = (rest, dir, out) => { const r1 = X.clone().addScaledVector(rest, -X.dot(rest)).normalize(), r2 = rest.clone().cross(r1), x = fwd.clone().cross(dir).negate(); x.copy(dir).cross(fwd).normalize(); const xx = x.lengthSq() < 0.01 ? X.clone() : x; const y2 = dir.clone().cross(xx); const A = new Matrix4().makeBasis(r1, rest, r2.negate()), B = new Matrix4().makeBasis(xx.negate(), dir, y2.clone().negate().negate()); return out.setFromRotationMatrix(B.multiply(A.invert())); };
    const qt = basis(S.t, th, new Quaternion()), qs = basis(S.k, sh, new Quaternion());
    b["thigh" + s].quaternion.copy(b.hips.quaternion).invert().multiply(qt); b["shin" + s].quaternion.copy(qt).invert().multiply(qs);
    b["foot" + s].quaternion.copy(qs).invert().multiply(q1.setFromEuler(e1.set((f[3] || 0) * Math.PI / 180, turn, 0, "YXZ")));
  }

  /* coat tails: two weights hanging from the belt on each side, blown by the wind, kept off the legs and the ground */
  drape(dt, wind) {
    const b = this.b, W = this.root.matrixWorld, inv = m1.copy(W).invert(); this.root.updateMatrixWorld(true); inv.copy(W).invert();
    const legs = ["L", "R"].map((s) => ["thigh", "shin", "foot"].map((n) => b[n + s].getWorldPosition(new Vector3()).applyMatrix4(inv)));
    const hq = b.hips.quaternion;
    for (const c of this.cloth) {
      const top = c.a.clone().sub(this.rest.hips).applyQuaternion(hq).add(b.hips.position), rest1 = c.d1.clone().applyQuaternion(hq), L = [c.l1, c.l2];
      if (c.fresh) { c.p[0].copy(top).addScaledVector(c.d1, c.l1); c.p[1].copy(c.p[0]).addScaledVector(c.d1, c.l2); c.o[0].copy(c.p[0]); c.o[1].copy(c.p[1]); c.fresh = false; }
      for (let i = 0; i < 2; i++) { const p = c.p[i], v = v1.copy(p).sub(c.o[i]).multiplyScalar(0.94); c.o[i].copy(p); p.add(v); p.y -= 9.8 * dt * dt; p.addScaledVector(wind, dt * dt * (i + 0.6)); }
      for (let k = 0; k < 5; k++) {
        let from = top;
        for (let i = 0; i < 2; i++) {
          const p = c.p[i]; v1.copy(p).sub(from).setLength(L[i]); p.copy(from).add(v1);
          if (i === 0) p.lerp(v2.copy(top).addScaledVector(rest1, L[0]), 0.05);
          v2.set(c.a.x, 0, c.a.z).normalize().applyQuaternion(hq); v2.y = 0;
          for (const g of legs) for (let j = 0; j < 2; j++) { const u = g[j], w = g[j + 1], ab = v3.copy(w).sub(u), t = Math.max(0, Math.min(1, v4.copy(p).sub(u).dot(ab) / ab.lengthSq())); v4.copy(u).addScaledVector(ab, t); const r = j ? 0.15 : 0.165, dx = p.clone().sub(v4), l = dx.length(); if (l < r) p.addScaledVector(l > 0.001 ? dx.divideScalar(l) : v2, r - l); }
          if (p.y < 0.05) { p.y = 0.05; c.o[i].lerp(p, 0.5); }
          from = p;
        }
      }
      const d1 = c.p[0].clone().sub(top).normalize(), d2 = c.p[1].clone().sub(c.p[0]).normalize(), qa = new Quaternion().setFromUnitVectors(rest1, d1).multiply(hq);
      b[c.n + "1"].quaternion.copy(hq).invert().multiply(qa);
      const qb = new Quaternion().setFromUnitVectors(c.d1.clone().applyQuaternion(qa), d2).multiply(qa); b[c.n + "2"].quaternion.copy(qa).invert().multiply(qb);
    }
  }
}
export const STAND = { hips: [0, 0.965, 0], pelvis: [0, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], head: [2, 0, 0], uaL: [0.34, -1, -0.02], faL: [0.2, -1, 0.22], uaR: [-0.36, -1, -0.16], faR: [-0.16, -1, 0.3], cuL: [14, 22, 0], cuR: [10, 18, 0], upL: [0, 0, 1], upR: [0, 0, 1], wrL: [0, 0, 0], wrR: [0, 0, 0], gdL: [0, 0, 1, 0], gdR: [0, 0, 1, 0], footL: [0.17, 0.09, 0.05, 0, 16, 0], footR: [-0.19, 0.09, -0.04, 0, -20, 0] };
