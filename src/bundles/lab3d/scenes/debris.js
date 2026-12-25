/* Aero 2.9: what is up there, and why one collision pollutes a whole shell.
   "Everything" places about one dot for every two catalogued objects, in the shells the real catalogue
   fills (an illustration of the spread, not a live catalogue). "One collision" breaks up a satellite
   at 865 km, like the 2007 Fengyun-1C test: every fragment gets a real orbit from its kick, and the
   Earth's bulge (J2) turns each orbit at a slightly different rate, so the clump becomes a ring in hours
   and a shell around the whole Earth in a few years. All orbits are worked out on the GPU. */
import * as THREE from "three";
import { stage, h, choice, toggle, kpis, fmt, mix, dotTexture } from "../core.js";
import { RE, MU, W_EARTH, DEG, sunDir } from "../orbit.js";
import { makeEarth } from "../earth.js";

const J2 = 1.08263e-3;
const KIND = { live: 0, dead: 1, frag: 2 };
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* the illustrative catalogue: [count, perigee km, apogee km, spread km, inclination °, spread °, kind] */
const SHELLS = [
  // working satellites
  [3300, 550, 550, 12, 53, 0.3, "live"], [800, 540, 540, 12, 43, 0.3, "live"], [400, 570, 570, 10, 70, 0.3, "live"], [350, 560, 560, 10, 97.6, 0.2, "live"],
  [330, 1200, 1200, 10, 87.9, 0.2, "live"], [40, 780, 780, 5, 86.4, 0.2, "live"], [500, 600, 820, 60, 97.8, 0.6, "live"], [150, 400, 600, 80, 51.6, 10, "live"],
  [31, 20180, 20180, 30, 55, 1, "live"], [24, 19100, 19100, 30, 64.8, 0.5, "live"], [28, 23222, 23222, 30, 56, 0.5, "live"], [27, 21528, 21528, 30, 55, 1, "live"],
  [280, 35786, 35786, 3, 0.05, 0.05, "live"],
  // dead satellites and rocket stages
  [900, 750, 1000, 60, 98.5, 1.2, "dead"], [550, 750, 1000, 40, 82.9, 0.4, "dead"], [450, 750, 1000, 40, 74, 0.3, "dead"], [400, 800, 1600, 80, 65, 3, "dead"],
  [250, 1400, 1450, 20, 52, 0.3, "dead"], [220, 35500, 36100, 150, 7, 7, "dead"], [150, 36050, 36150, 30, 3, 3, "dead"],
  [220, 250, 35700, 120, 20, 8, "dead"], [60, 600, 39700, 200, 63.4, 0.6, "dead"], [300, 400, 700, 80, 40, 30, "dead"],
  // fragments and mission debris
  [1400, 600, 1300, 140, 98.6, 1.2, "frag"], [500, 600, 1000, 120, 86.4, 0.6, "frag"], [300, 600, 1000, 120, 74, 0.6, "frag"],
  [3400, 500, 1500, 150, 80, 20, "frag"], [2600, 700, 1100, 120, 98.3, 2, "frag"], [700, 300, 1800, 200, 30, 30, "frag"],
  [300, 250, 30000, 400, 25, 10, "frag"], [100, 35600, 36000, 200, 6, 6, "frag"],
];

/* orbital elements from a position and velocity (km, km/s) in the Earth-centred inertial frame */
function elements(r, v) {
  const rr = r.length(), v2 = v.lengthSq();
  const hv = new THREE.Vector3().crossVectors(r, v), hh = hv.length();
  const nv = new THREE.Vector3(-hv.y, hv.x, 0), nn = nv.length();
  const ev = r.clone().multiplyScalar(v2 - MU / rr).sub(v.clone().multiplyScalar(r.dot(v))).divideScalar(MU);
  const e = ev.length(), a = 1 / (2 / rr - v2 / MU), i = Math.acos(hv.z / hh);
  let raan = Math.acos(THREE.MathUtils.clamp(nv.x / nn, -1, 1)); if (nv.y < 0) raan = 2 * Math.PI - raan;
  let w = Math.acos(THREE.MathUtils.clamp(nv.dot(ev) / (nn * e), -1, 1)); if (ev.z < 0) w = 2 * Math.PI - w;
  let nu = Math.acos(THREE.MathUtils.clamp(ev.dot(r) / (e * rr), -1, 1)); if (r.dot(v) < 0) nu = 2 * Math.PI - nu;
  const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
  return { a, e, i, raan, w, M: E - e * Math.sin(E) };
}
/* position and velocity on a circular orbit, at argument of latitude u */
function circular(aKm, i, raan, u) {
  const v = Math.sqrt(MU / aKm);
  const P = (x, y) => new THREE.Vector3(
    (Math.cos(raan) * x) - (Math.sin(raan) * Math.cos(i) * y),
    (Math.sin(raan) * x) + (Math.cos(raan) * Math.cos(i) * y),
    Math.sin(i) * y);
  return { r: P(aKm * Math.cos(u), aKm * Math.sin(u)), v: P(-v * Math.sin(u), v * Math.cos(u)) };
}

const VERT = `attribute float aA, aE, aI, aO, aW, aM, aN, aOd, aWd, aKind;
  uniform float uT, uSize, uMax, uMin; uniform vec3 uShow, cLive, cDead, cFrag;
  varying vec3 vC; varying float vHide;
  void main(){
    float M = aM + aN * uT, O = aO + aOd * uT, w = aW + aWd * uT;
    float E = M;
    for (int k = 0; k < 8; k++) E = E - (E - aE * sin(E) - M) / (1.0 - aE * cos(E));
    float x = aA * (cos(E) - aE), y = aA * sqrt(1.0 - aE * aE) * sin(E);
    float cO = cos(O), sO = sin(O), cw = cos(w), sw = sin(w), ci = cos(aI), si = sin(aI);
    float X = (cO*cw - sO*sw*ci) * x + (-cO*sw - sO*cw*ci) * y;
    float Y = (sO*cw + cO*sw*ci) * x + (-sO*sw + cO*cw*ci) * y;
    float Z = (sw*si) * x + (cw*si) * y;
    vec3 p = vec3(X, Z, -Y);
    float show = aKind < 0.5 ? uShow.x : aKind < 1.5 ? uShow.y : uShow.z;
    vC = aKind < 0.5 ? cLive : aKind < 1.5 ? cDead : cFrag;
    vHide = 1.0 - show;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = show < 0.5 ? 0.0 : clamp(uSize / -mv.z, uMin, uMax);
  }`;
const FRAG = `uniform sampler2D map; uniform float uAlpha; varying vec3 vC; varying float vHide;
  void main(){ if (vHide > 0.5) discard; float a = texture2D(map, gl_PointCoord).a; if (a < 0.05) discard; gl_FragColor = vec4(vC, a * uAlpha); }`;

function cloud(n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const at = {};
  for (const k of ["aA", "aE", "aI", "aO", "aW", "aM", "aN", "aOd", "aWd", "aKind"]) { at[k] = new Float32Array(n); g.setAttribute(k, new THREE.BufferAttribute(at[k], 1)); }
  return { g, at };
}
/* store one orbit; a in km. Secular J2 rates for the node and perigee. */
function put(at, k, a, e, i, O, w, M, kind) {
  const n = Math.sqrt(MU / (a * a * a)), p = a * (1 - e * e), f = 1.5 * n * J2 * (RE / p) ** 2;
  at.aA[k] = a / RE; at.aE[k] = e; at.aI[k] = i; at.aO[k] = O; at.aW[k] = w; at.aM[k] = M; at.aN[k] = n;
  at.aOd[k] = -f * Math.cos(i); at.aWd[k] = 0.5 * f * (5 * Math.cos(i) ** 2 - 1); at.aKind[k] = kind;
}

export default function mount(root) {
  root.innerHTML = "";
  const mode = choice([
    { value: "all", label: "Everything up there", title: "About one dot for every two or three catalogued objects" },
    { value: "hit", label: "One collision", title: "A satellite at 865 km breaks up, like Fengyun-1C in 2007" },
  ], "all", (v) => setMode(v));
  const viewEl = h("div", { class: "l3-box" });
  const show = { x: 1, y: 1, z: 1 };
  const tLive = toggle("Working satellites", true, (on) => { show.x = +on; paintShow(); });
  const tDead = toggle("Dead satellites and rocket stages", true, (on) => { show.y = +on; paintShow(); });
  const tFrag = toggle("Fragments", true, (on) => { show.z = +on; paintShow(); });
  const filters = h("div", { class: "row" }, [tLive.el, tDead.el, tFrag.el]);
  const slider = h("input", { type: "range", min: "0", max: "1000", value: "0", class: "l3-range", "aria-label": "Time after the collision", style: "width:min(420px,100%)" });
  const tOut = h("span", { class: "mono", text: "" });
  const playBtn = h("button", { type: "button", class: "btn sm", text: "Play" });
  const timeRow = h("div", { class: "row" }, [h("label", { class: "ctl", text: "Time after the collision" }), slider, tOut, playBtn]);
  const K = kpis([["a", ""], ["b", ""], ["c", ""], ["d", ""]]);
  const msg = h("div", { class: "msg", "aria-live": "polite" });
  root.append(mode.el, viewEl, filters, timeRow, K.el, msg);
  const kl = [...K.el.querySelectorAll(".kpi span")];
  const label = (arr) => arr.forEach((t, i) => { kl[i].textContent = t; });

  const st = stage(viewEl, { dist: 15, theta: 0.6, phi: 1.36, minDist: 1.6, maxDist: 30, label: "Objects in orbit around the Earth" });
  const earth = makeEarth(st, { sunDist: 40, sunSize: 3 });
  earth.setSun(sunDir(0, 0.8));

  const uniBase = () => ({
    uT: { value: 0 }, uSize: { value: 30 }, uMax: { value: 5 }, uMin: { value: 1 }, uAlpha: { value: 0.9 }, map: { value: dotTexture() },
    uShow: { value: new THREE.Vector3(1, 1, 1) }, cLive: { value: new THREE.Color() }, cDead: { value: new THREE.Color() }, cFrag: { value: new THREE.Color() },
  });

  // the catalogue
  const r = rng(5), total = SHELLS.reduce((s, x) => s + x[0], 0);
  const cat = cloud(total);
  let k = 0, counts = { live: 0, dead: 0, frag: 0, leo: 0, meo: 0, geo: 0, other: 0 };
  const gauss = () => (r() + r() + r() + r() - 2) / 2;
  for (const [n, hp, ha, sp, inc, isp, kind] of SHELLS) {
    for (let j = 0; j < n; j++, k++) {
      const d = gauss() * sp;
      const rp = RE + Math.max(180, hp + (hp === ha ? d : d * 0.5)), ra = RE + Math.max(hp + 0, ha + d);
      const a = (rp + Math.max(rp, ra)) / 2, e = Math.max(0, (Math.max(rp, ra) - rp) / (Math.max(rp, ra) + rp));
      const i = Math.max(0, inc + gauss() * isp) * DEG;
      put(cat.at, k, a, e, i, r() * 2 * Math.PI, r() * 2 * Math.PI, r() * 2 * Math.PI, KIND[kind]);
      counts[kind]++;
      const hm = (a - RE);
      if (e > 0.3) counts.other++; else if (hm < 2000) counts.leo++; else if (hm < 30000) counts.meo++; else counts.geo++;
    }
  }
  const catUni = uniBase();
  const catPts = new THREE.Points(cat.g, new THREE.ShaderMaterial({ uniforms: catUni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
  catPts.frustumCulled = false;
  st.scene.add(catPts);

  // one collision: a satellite at 865 km, 98.6°, breaks into fragments with kicks of tens to a few hundred m/s
  const NF = 3000, hit = cloud(NF + 1);
  const A0 = RE + 865, I0 = 98.6 * DEG, O0 = 20 * DEG, U0 = 35 * DEG;
  const s0 = circular(A0, I0, O0, U0);
  const rf = rng(9);
  let burned = 0;
  for (let j = 0; j < NF; j++) {
    const dv = 0.015 + Math.pow(rf(), 2.2) * 0.3; // km/s
    const th = rf() * 2 * Math.PI, ph = Math.acos(2 * rf() - 1);
    const v = s0.v.clone().add(new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph)).multiplyScalar(dv));
    const el = elements(s0.r.clone(), v);
    if (el.a * (1 - el.e) - RE < 250) { burned++; j--; continue; } // dives into the air: gone within days
    put(hit.at, j, el.a, el.e, el.i, el.raan, el.w, el.M, KIND.frag);
  }
  { const el = elements(s0.r.clone(), s0.v.clone().add(s0.v.clone().normalize().multiplyScalar(1e-4))); put(hit.at, NF, el.a, el.e, el.i, el.raan, el.w, el.M, KIND.live); }
  const hitUni = uniBase();
  const hitPts = new THREE.Points(hit.g, new THREE.ShaderMaterial({ uniforms: hitUni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
  hitPts.frustumCulled = false; hitPts.visible = false;
  st.scene.add(hitPts);
  // the parent's original orbit, as a reference ring
  const ringPts = [];
  for (let j = 0; j <= 256; j++) { const p = circular(A0, I0, O0, (j / 256) * 2 * Math.PI).r; ringPts.push(new THREE.Vector3(p.x / RE, p.z / RE, -p.y / RE)); }
  const ringMat = new THREE.LineDashedMaterial({ dashSize: 0.04, gapSize: 0.03, transparent: true, opacity: 0.7 });
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), ringMat);
  ring.computeLineDistances(); ring.visible = false; st.scene.add(ring);

  let M = "all", t = 0, playing = false, uiT = 0;
  const TMIN = 60, TMAX = 5 * 365.25 * 86400;
  const sliderT = () => TMIN * Math.pow(TMAX / TMIN, slider.value / 1000);
  function ago(s) {
    if (s < 3600) return `${fmt(s / 60)} min`;
    if (s < 86400) return `${fmt(s / 3600, s < 36000 ? 1 : 0)} h`;
    if (s < 60 * 86400) return `${fmt(s / 86400, s < 864000 ? 1 : 0)} days`;
    if (s < 365.25 * 86400) return `${fmt(s / (30.44 * 86400), 1)} months`;
    return `${fmt(s / (365.25 * 86400), 1)} years`;
  }
  function paintShow() { catUni.uShow.value.set(show.x, show.y, show.z); }

  function setMode(v) {
    M = v;
    const all = v === "all";
    catPts.visible = all; hitPts.visible = !all; ring.visible = !all;
    filters.hidden = !all; timeRow.hidden = all;
    if (all) {
      label(["Dots", "Below 2,000 km", "In the GEO ring", "One dot stands for"]);
      K.set("a", fmt(total)); K.set("b", `${fmt((counts.leo / total) * 100)}%`); K.set("c", `${fmt((counts.geo / total) * 100)}%`); K.set("d", "≈ 2.5 objects");
      msg.textContent = "About one dot for every two or three catalogued objects, placed in the shells where the real ones are. Most are in low orbit, crowded into a few heights and tilts: the megaconstellations near 550 km, and the oldest junk and the 2007 and 2009 debris clouds at 750–1,000 km. The dots are hugely oversized; the real objects would be invisible at this scale. Turn the fragments off to see how much of it is junk.";
      st.lookTo({ dist: 15, phi: 1.36 });
    } else {
      label(["Fragments", "Spread in height", "Spread around the Earth", "Time since the collision"]);
      slider.value = 0; t = 0;
      st.lookTo({ dist: 4.2 });
      playing = true; playBtn.textContent = "Pause";
    }
  }
  slider.addEventListener("input", () => { playing = false; playBtn.textContent = "Play"; });
  playBtn.addEventListener("click", () => {
    if (+slider.value >= 1000) slider.value = 0;
    playing = !playing; playBtn.textContent = playing ? "Pause" : "Play";
  });

  function hitStats(T) {
    // how far apart the fragments are: heights now, and how far their orbit planes have turned
    let lo = Infinity, hi = -Infinity, oMin = Infinity, oMax = -Infinity;
    const at = hit.at;
    for (let j = 0; j < NF; j += 3) {
      const a = at.aA[j] * RE, e = at.aE[j];
      lo = Math.min(lo, a * (1 - e) - RE); hi = Math.max(hi, a * (1 + e) - RE);
      const O = at.aO[j] + at.aOd[j] * T - (at.aO[NF] + at.aOd[NF] * T);
      oMin = Math.min(oMin, O); oMax = Math.max(oMax, O);
    }
    // along-track spread: share of the orbit the fragments cover
    const bins = new Uint8Array(72);
    for (let j = 0; j < NF; j += 2) {
      const u = (at.aM[j] + at.aN[j] * T + at.aW[j] + at.aWd[j] * T) % (2 * Math.PI);
      bins[Math.floor(((u + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * 72)] = 1;
    }
    const along = bins.reduce((s, b) => s + b, 0) / 72;
    const planes = (oMax - oMin) / DEG;
    K.set("a", fmt(NF)); K.set("b", `${fmt(lo)}–${fmt(hi)} km`);
    K.set("c", planes >= 300 ? "All the way round" : planes > 3 ? `Planes ${fmt(planes)}° apart` : `${fmt(along * 100)}% of the orbit`);
    K.set("d", ago(T));
    let s;
    if (T < 3600) s = "Right after the hit the fragments fly as a tight clump, but each kick put them on a slightly different orbit: some a little higher and slower, some lower and faster.";
    else if (T < 3 * 86400) s = "Within hours those small differences stretch the clump along the orbit, and within a day or two it is a ring of debris around the whole Earth. Any satellite crossing this orbit now crosses the cloud.";
    else if (T < 300 * 86400) s = "Now a slower effect takes over. The Earth bulges at the equator, and that bulge turns each orbit's plane around the pole at a rate that depends on height and tilt. Fragments with slightly different orbits turn at different rates, so the ring fans out.";
    else s = "After a few years the fragments fill a whole shell around the Earth. At this height drag is so weak that most will still be there decades from now; below about 500 km the air would clear them in a few years. This is why a single collision or weapons test is felt by every satellite near that height.";
    msg.textContent = s + ` Fragments knocked low enough to dip into the air (about ${fmt((burned / (NF + burned)) * 100)}% here) burn up within days and are left out. (A simulation in the spirit of the 2007 Fengyun-1C test, which left more than 3,000 tracked fragments.)`;
  }

  st.onTheme((p) => {
    for (const u of [catUni, hitUni]) {
      u.cLive.value.copy(p.cool); u.cDead.value.copy(mix(p.bg, p.ink, p.dark ? 0.62 : 0.55)); u.cFrag.value.copy(p.warm);
      u.uAlpha.value = p.dark ? 0.85 : 0.9;
    }
    hitUni.cLive.value.copy(p.ink);
    ringMat.color.copy(p.ink);
  });

  st.onFrame((dt) => {
    const pr = st.renderer.getPixelRatio(), sz = pr * (viewEl.clientHeight / 500);
    if (M === "all") {
      t += dt * 240;                    // a low orbit in about 24 s
      catUni.uT.value = t;
      catUni.uSize.value = sz * 26; catUni.uMax.value = pr * 2.6; catUni.uMin.value = pr * 1.3;
      earth.setTurn(W_EARTH * t);
    } else {
      if (playing) {
        slider.value = Math.min(1000, +slider.value + dt * 40);
        if (+slider.value >= 1000) { playing = false; playBtn.textContent = "Play"; }
      }
      const T = sliderT();
      tOut.textContent = ago(T);
      hitUni.uT.value = T;
      ring.rotation.y = hit.at.aOd[NF] * T; // the parent's plane turns too
      hitUni.uSize.value = sz * 16; hitUni.uMax.value = pr * 3; hitUni.uMin.value = pr * 1.2;
      earth.setTurn(W_EARTH * T);
      uiT += dt;
      if (uiT > 0.25) { uiT = 0; hitStats(T); }
    }
  });

  setMode("all");
  return st;
}
