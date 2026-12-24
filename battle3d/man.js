/* The gunslinger: loads the sculpted parts (sculpt.py), gives them materials and a skeleton that is posed by
   where the hands and feet should be. */
import { Bone, BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const LOOK = {
  legs: { c: "#4b3a30", r: 0.92 }, boots: { c: "#3a1d10", r: 0.5, c2: "#c9b083", m2: 1 }, torso: { c: "#51221d", r: 0.85, c2: "#8d5436" }, belt: { c: "#4c2612", r: 0.5, c2: "#e2b25a", m2: 1 },
  coat: { c: "#5d422c", r: 0.86 }, cape: { c: "#5d422c", r: 0.84 }, head: { c: "#9a5f3f", r: 0.62 }, eyes: { c: "#cdb798", r: 0.2, c2: "#1a0f0a" }, hair: { c: "#0d0806", r: 0.95 },
  hat: { c: "#33221a", r: 0.88 }, band: { c: "#b5321f", r: 0.7 }, scarf: { c: "#b5321f", r: 0.85 }, hands: { c: "#93583a", r: 0.65 }, gun: { c: "#2c2d33", r: 0.28, m: 1, c2: "#6a341a", m2: 0 },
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

/* baked contact shade, a second material per part, cloth and leather grain, and a warm edge where the sun catches */
export function surface(o, tint, rim) {
  const m = new MeshStandardMaterial({ color: tint || o.c, roughness: o.r, metalness: o.m || 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.c2 = { value: new Color(o.c2 || tint || o.c) }; s.uniforms.m2 = { value: o.m2 === undefined ? o.m || 0 : o.m2 }; s.uniforms.rim = rim; s.uniforms.wound = rim.wound;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 bake; varying vec3 vBake; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = bake; vRest = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vBake; varying vec3 vRest; uniform vec3 c2; uniform float m2; uniform vec3 rim; uniform float wound;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, c2, vBake.y);
      float gr = n3(vRest * 34.) * .5 + n3(vRest * 130.) * .3 + n3(vRest * 420.) * .2;
      diffuseColor.rgb *= (.62 + .76 * gr) * mix(.35, 1., vBake.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .23, .14) * (.55 + gr), .42 * smoothstep(.75, .1, vRest.y) * smoothstep(.35, .7, gr) * step(vRest.y, 1.3) * step(0.012, vRest.y + 1.));
      vec2 wv = (vRest.xy - vec2(.03, 1.3)) * vec2(1.25, vRest.y < 1.3 ? .62 : 1.2); float wet = step(.001, wound) * smoothstep(wound, wound * .72, length(wv) + (n3(vRest * 26.) - .5) * wound * .9);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .004, .005), wet * .94);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, m2, vBake.y);")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (.8 + .4 * gr), .05, 1.); roughnessFactor = mix(roughnessFactor, .28, wet);")
      .replace("#include <opaque_fragment>", `float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * smoothstep(16., 5., length(vViewPosition));
      outgoingLight += rim * fr * smoothstep(-.35, .6, dot(normal, normalize((viewMatrix * vec4(SUN, 0.)).xyz))) * mix(.2, 1., vBake.x);
      outgoingLight *= 1. / max(1., max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) / 1.5);
      #include <opaque_fragment>`).replace("void main() {", "const vec3 SUN = vec3(-.18, .2, 1.);\nvoid main() {");
  };
  return m;
}

const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), e1 = new Euler(), m1 = new Matrix4(), X = V(1, 0, 0);
export class Man {
  constructor(kit, look, rim) {
    this.root = new Group(); this.b = {}; this.rest = {};
    const list = kit.bones.map(([n, p, at]) => { const b = new Bone(); b.name = n; this.b[n] = b; this.rest[n] = V(...at); return b; });
    kit.bones.forEach(([n, p], i) => { const o = this.rest[n].clone(); if (p >= 0) { o.sub(this.rest[kit.bones[p][0]]); list[p].add(list[i]); } else this.root.add(list[i]); list[i].position.copy(o); });
    this.root.updateMatrixWorld(true);
    const sk = new Skeleton(list), part = (n) => { const L = LOOK[n], t = { coat: look.coat, cape: look.coat, scarf: look.mark, band: look.mark, hat: look.hat, legs: look.legs }[n], m = kit.geo[n].attributes.skinIndex ? new SkinnedMesh(kit.geo[n], surface(L, t, rim)) : new Mesh(kit.geo[n], surface(L, t, rim)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    for (const n of ["legs", "boots", "torso", "belt", "coat", "cape", "head", "eyes", "hair", "scarf", "hands"]) { const m = part(n); this.root.add(m); m.bind(sk, new Matrix4()); }
    this.hat = new Group(); for (const n of ["hat", "band"]) { const m = part(n); m.position.copy(this.rest.head).negate(); this.hat.add(m); } this.b.head.add(this.hat);
    this.gun = new Group(); this.gun.add(part("gun"));
    this.side = {};
    for (const s of ["L", "R"]) { const R = this.rest, ua = R["fa" + s].clone().sub(R["ua" + s]), fa = R["hand" + s].clone().sub(R["fa" + s]); this.side[s] = { ua: ua.clone().normalize(), fa: fa.clone().normalize(), l1: R["shin" + s].distanceTo(R["thigh" + s]), l2: R["foot" + s].distanceTo(R["shin" + s]), t: R["shin" + s].clone().sub(R["thigh" + s]).normalize(), k: R["foot" + s].clone().sub(R["shin" + s]).normalize() }; }
    this.holster();
    this.cloth = ["cBL", "cBR", "cFL", "cFR"].map((n) => { const a = this.rest[n + "1"], b = this.rest[n + "2"], c = b.clone().add(b.clone().sub(a)); return { n, a, d1: b.clone().sub(a).normalize(), l1: b.distanceTo(a), l2: c.distanceTo(b), p: [V(), V()], o: [V(), V()], fresh: true }; });
  }
  holster() { this.b.thighR.add(this.gun); this.gun.position.set(-0.112, 0.0, -0.012); this.gun.rotation.set(Math.PI / 2 + 0.16, 0, 0); this.held = false; }
  grab() {
    const d = V(-this.side.R.fa.x * -1, this.side.R.fa.y, this.side.R.fa.z), up = V(0, 0, 1), x = up.clone().cross(d);
    this.b.handR.add(this.gun); this.held = true;
    this.gun.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, up, d));
    this.gun.position.copy(d).multiplyScalar(0.1).add(V(Math.cos(0.663), -Math.sin(0.663), 0).multiplyScalar(0.026)).addScaledVector(up, 0.018);
  }

  /* p: hips [x,y,z], lean/turn of each part in degrees, arm directions in the chest's own space, ankles on the ground */
  pose(p) {
    const b = this.b, rad = Math.PI / 180, rot = (n, r) => b[n].quaternion.setFromEuler(e1.set(r[0] * rad, r[1] * rad, r[2] * rad, "YXZ"));
    b.hips.position.set(p.hips[0], p.hips[1], p.hips[2]); rot("hips", p.pelvis); rot("spine", p.spine); rot("chest", p.chest); rot("head", p.head);
    for (const s of ["L", "R"]) {
      const S = this.side[s];
      b["ua" + s].quaternion.setFromUnitVectors(S.ua, v1.set(...p["ua" + s]).normalize());
      q1.copy(b["ua" + s].quaternion).invert(); b["fa" + s].quaternion.setFromUnitVectors(S.fa, v2.set(...p["fa" + s]).normalize().applyQuaternion(q1));
      const up = p["up" + s]; /* which way the thumb points */
      if (up) { q2.copy(b["ua" + s].quaternion).multiply(b["fa" + s].quaternion).invert(); v3.set(...up).applyQuaternion(q2); v3.addScaledVector(S.fa, -v3.dot(S.fa)).normalize(); v4.set(0, 0, 1).addScaledVector(S.fa, -S.fa.z).normalize(); const a = Math.atan2(v4.clone().cross(v3).dot(S.fa), v4.dot(v3)); b["fa" + s].quaternion.multiply(q2.setFromAxisAngle(S.fa, a)); }
      const w = p["wr" + s] || [0, 0, 0]; b["hand" + s].quaternion.setFromEuler(e1.set(w[0] * rad, w[1] * rad, w[2] * rad)); 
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
export const STAND = { hips: [0, 0.965, 0], pelvis: [0, 0, 0], spine: [2, 0, 0], chest: [2, 0, 0], head: [2, 0, 0], uaL: [0.34, -1, -0.02], faL: [0.2, -1, 0.22], uaR: [-0.36, -1, -0.16], faR: [-0.16, -1, 0.3], cuL: [14, 22, 0], cuR: [10, 18, 0], upL: [0, 0, 1], upR: [0, 0, 1], wrL: [0, 0, 0], wrR: [0, 0, 0], footL: [0.17, 0.09, 0.05, 0, 16, 0], footR: [-0.19, 0.09, -0.04, 0, -20, 0] };
