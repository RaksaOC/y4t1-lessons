/* The street at sunset, and the lens it is filmed through. */
import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DepthTexture, DirectionalLight, Float32BufferAttribute, Fog, FloatType, Group, HalfFloatType, HemisphereLight, InstancedMesh, IcosahedronGeometry, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, PlaneGeometry, Points, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

export const SUN = new Vector3(-0.18, 0.2, 1).normalize();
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

function town(scene) {
  const wood = planks(), parts = [], lit = [], B = (w, h, d, x, y, z, tone, ry = 0) => { const g = new BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / 1.6 + x, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 3 + z * 0.37); } const c = new Color(tone), a = new Float32Array(u.count * 3); for (let i = 0; i < u.count; i++) c.toArray(a, i * 3); g.setAttribute("color", new BufferAttribute(a, 3)); if (ry) g.rotateY(ry); g.translate(x, y, z); parts.push(g); };
  const tones = ["#8a5a3c", "#6f5140", "#94694a", "#5f4a40", "#7f4a38", "#74604a"];
  for (const s of [1, -1]) for (let z = -13, i = 0; z < 52; i++) {
    const w = 5.2 + rnd() * 2.6, h = 3.4 + rnd() * 2.2, t = tones[(i * 2 + (s > 0 ? 1 : 0)) % 6], x = s * (8.2 + rnd() * 0.5), d = 7, mid = z + w / 2, F = x - s * 0.02;
    B(d, h, w, x + s * d / 2, h / 2, mid, t); B(0.2, h + 1 + rnd() * 1.1, w + 0.16, F, (h + 1.4) / 2, mid, t); B(0.36, 0.16, w + 0.4, F, h + 1.35, mid, "#4a382e");
    B(2.3, 0.22, w, x - s * 1.15, 0.11, mid, "#6a5240"); B(2.5, 0.1, w + 0.1, x - s * 1.2, 2.75, mid, "#4f3b2f");
    for (let k = 0; k <= 2; k++) B(0.13, 2.7, 0.13, x - s * 2.2, 1.4, z + 0.15 + (w - 0.3) * k / 2, "#5b4536"); B(0.07, 0.07, w - 0.3, x - s * 2.2, 0.98, mid, "#5b4536");
    B(0.08, 2.1, 1.1, F - s * 0.12, 1.25, mid, "#3a261c");
    for (const k of [-1, 1]) { const g = new PlaneGeometry(0.95, 1.15); g.rotateY(-s * Math.PI / 2); g.translate(F - s * 0.115, 1.55, mid + k * w * 0.3); if (rnd() < 0.6) lit.push(g); else B(0.03, 1.15, 0.95, F - s * 0.11, 1.55, mid + k * w * 0.3, "#1a1412"); B(0.05, 1.3, 0.07, F - s * 0.13, 1.55, mid + k * w * 0.3, "#3f2d23"); B(0.05, 0.07, 1.1, F - s * 0.13, 1.55, mid + k * w * 0.3, "#3f2d23"); }
    z += w + (rnd() < 0.3 ? 2.2 : 0.35);
  }
  for (const [x, z] of [[5.3, 3], [5.6, 3.7], [-5.2, 9], [-5.5, 17], [5.2, 20]]) { const g = new CylinderGeometry(0.3, 0.27, 0.85, 14); g.translate(x, 0.43, z); const c = new Float32Array(g.attributes.position.count * 3).fill(0.28); g.setAttribute("color", new BufferAttribute(c, 3)); parts.push(g); }
  for (const [x, z] of [[4.9, 6], [-4.9, 12], [4.9, 24]]) { B(0.1, 1.05, 0.1, x, 0.52, z, "#59432f"); B(0.1, 1.05, 0.1, x, 0.52, z + 2.4, "#59432f"); B(0.09, 0.09, 2.7, x, 1, z + 1.2, "#59432f"); }
  /* the water tower */
  for (const a of [-1, 1]) for (const b of [-1, 1]) B(0.22, 7, 0.22, -5.4 + a * 1.1, 3.5, 47 + b * 1.1, "#3f2f27"); { const g = new CylinderGeometry(1.9, 1.9, 2.7, 20), r = new CylinderGeometry(0.1, 2.2, 1.1, 20); g.translate(-5.4, 8.3, 47); r.translate(-5.4, 10.2, 47); for (const q of [g, r]) { q.setAttribute("color", new BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0.12), 3)); parts.push(q); } }
  const m = new Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), new MeshStandardMaterial({ vertexColors: true, map: wood, bumpMap: wood, bumpScale: 1.6, roughness: 0.9 })); m.castShadow = m.receiveShadow = true; scene.add(m);
  scene.add(new Mesh(mergeGeometries(lit), new MeshBasicMaterial({ color: new Color("#ffb45a").multiplyScalar(1.5) })));
}

export function build(small) {
  const scene = new Scene(); scene.fog = new Fog("#c9713f", 10, 78);
  const sun = new DirectionalLight("#ffb066", 5.4), fill = new DirectionalLight("#8b86b8", 0.75); fill.position.set(2, 5, -8);
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { near: 1, far: 60, left: -3.2, right: 3.2, top: 3.4, bottom: -3.4 });
  scene.add(sun, sun.target, fill, new HemisphereLight("#b792a8", "#7a4428", 1.25));
  const sky = new Mesh(new SphereGeometry(300, 48, 32), new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, time: { value: 0 } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float time; ${NOISE}
    void main(){ vec3 v = normalize(d); float h = v.y, a = acos(clamp(dot(v, sun), -1., 1.));
      vec3 c = mix(vec3(1.05,.42,.13), vec3(.78,.2,.12), smoothstep(0., .16, h)); c = mix(c, vec3(.25,.09,.17), smoothstep(.12, .42, h)); c = mix(c, vec3(.05,.045,.11), smoothstep(.36, .95, h));
      c = mix(c, vec3(.42,.17,.2), .6 * smoothstep(.4, 2.6, a) * smoothstep(.5, 0., h));
      float cl = fb(normalize(v.xz) * 2.6 + vec2(time * .004 + h * 5., h * 24.)) * smoothstep(.02, .12, h) * smoothstep(.62, .14, h); c = mix(c, mix(vec3(.3,.08,.1), vec3(1.5,.62,.24), exp(-a * 2.4)), smoothstep(.45, .8, cl * 1.55) * .8);
      c += vec3(1.5,.62,.2) * exp(-a * 5.5) * 1.15 + vec3(1.2,.42,.12) * exp(-a * 1.9) * .4;
      c = mix(c, vec3(5.6,3.5,1.6), smoothstep(.088, .082, a));
      float m1 = .035 + .075 * smoothstep(.42, .5, fb(normalize(v.xz) * 2.1 + 3.)) + .012 * fb(normalize(v.xz) * 18.), m2 = .018 + .05 * smoothstep(.5, .55, fb(normalize(v.xz) * 3.1 + 11.)) + .01 * fb(normalize(v.xz) * 26.);
      c = mix(c, vec3(.62,.22,.12) + vec3(.5,.18,.04) * exp(-a * 3.), smoothstep(m1 + .002, m1 - .002, h)); c = mix(c, vec3(.38,.13,.09) + vec3(.4,.13,.03) * exp(-a * 4.), smoothstep(m2 + .002, m2 - .002, h));
      gl_FragColor = vec4(c, 1.); }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  const bump = dirt(); bump.repeat.set(46, 46);
  const pg = new PlaneGeometry(140, 140, 150, 150).rotateX(-Math.PI / 2), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, Math.abs(x) > 2.6 ? 0.05 * Math.sin(x * 1.3 + z * 0.4) * Math.cos(z * 0.9) * Math.min(1, (Math.abs(x) - 2.6) / 2) : 0); } pg.computeVertexNormals();
  const ground = new Mesh(pg, new MeshStandardMaterial({ color: "#a8693f", roughness: 0.96, bumpMap: bump, bumpScale: 2.2 })); ground.receiveShadow = true;
  ground.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 wp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nwp = position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 wp; ${NOISE}`).replace("#include <color_fragment>", "#include <color_fragment>\nfloat rut = smoothstep(.28, 0., abs(abs(wp.x + .5 * sin(wp.z * .16)) - 1.15 - .1 * nn(wp.xz * vec2(1., .4)))); diffuseColor.rgb *= (.55 + .75 * fb(wp.xz * 1.1)) * (.75 + .5 * nn(wp.xz * 17.)) * (1. - .32 * rut);"); };
  scene.add(ground);
  const stones = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshStandardMaterial({ color: "#8a5a3c", roughness: 1 }), 420), M = new Matrix4(); for (let i = 0; i < 420; i++) { const r = 0.008 + Math.pow(rnd(), 4) * 0.06; M.makeRotationFromEuler({ isEuler: true, x: rnd() * 6, y: rnd() * 6, z: rnd() * 6, order: "XYZ" }); M.scale(new Vector3(r, r * 0.7, r)); M.setPosition((rnd() - 0.5) * 11, r * 0.3, rnd() * 26 - 5); stones.setMatrixAt(i, M); } stones.castShadow = stones.receiveShadow = true; stones.frustumCulled = false; scene.add(stones);
  town(scene);
  return { scene, sun, sky, light(x, z, r) { const c = sun.shadow.camera; sun.target.position.set(x, 0.8, z); sun.position.set(x, 0.8, z).addScaledVector(SUN, 30); if (c.right !== r) { c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.updateProjectionMatrix(); } } };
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
    this.a = T({ depthBuffer: true, samples: 4 }); this.a.depthTexture = new DepthTexture(4, 4, FloatType); this.b = T(); this.c = T(); this.d = T(); this.e = T();
    const V = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }", Q = (f, un) => new FullScreenQuad(new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: un, vertexShader: V, fragmentShader: f })), v = (x) => ({ value: x });
    this.pick = Q("varying vec2 u; uniform sampler2D s; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += min(texture2D(s, u + vec2(x, y) * px * 1.4).rgb, vec3(9.)); c /= 9.; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 2.2, l), 1.); }", { s: v(null), px: v(new Vector2()) });
    this.blur = Q("varying vec2 u; uniform sampler2D s; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -10; i <= 10; i++) { float g = exp(-float(i * i) / 40.); c += texture2D(s, u + px * float(i)).rgb * g; w += g; } gl_FragColor = vec4(c / w, 1.); }", { s: v(null), px: v(new Vector2()) });
    this.end = Q(`varying vec2 u; uniform sampler2D s, dz, g1, g2; uniform vec2 px; uniform float near, far, focus, blurry, time, fade, hurt, asp; ${NOISE}
      float D(vec2 p){ float z = texture2D(dz, p).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
      float C(float d){ return clamp(abs(d - focus) / d * blurry, 0., 1.); }
      vec3 film(vec3 x){ x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ float d0 = D(u), c0 = C(d0); vec3 col = texture2D(s, u).rgb; float w = 1.; float r0 = hh(u * 900. + time) * 6.283; float R = 15.;
        for (int i = 1; i <= 34; i++) { float f = sqrt(float(i) / 34.), a = float(i) * 2.39996 + r0 * .16; vec2 o = vec2(cos(a), sin(a)) * f * R * px; float d = D(u + o), c = C(d); float k = d > d0 ? min(c, c0 * 1.6) : c; float q = smoothstep(f - .12, f + .04, k); col += min(texture2D(s, u + o).rgb, vec3(7.)) * q; w += q; }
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
