/* Aero 2.2: the radiation belts as a 3D cloud of trapped particles bouncing along a tilted, off-centre
   dipole field, with real orbits flown through them. The field is a simple model (a bar magnet tilted
   10° and shifted 550 km towards the north-west Pacific), but that alone is enough to make the field
   weakest over South America, where the inner belt reaches down to ISS height: the South Atlantic
   Anomaly. A "centred magnet" switch removes the tilt and offset to show the anomaly disappear. */
import * as THREE from "three";
import { stage, h, choice, toggle, kpis, fmt, mix, dotTexture } from "../core.js";
import { orbit, RE, W_EARTH, DEG, fromLatLon, sunDir } from "../orbit.js";
import { makeEarth, orbitLine, halo } from "../earth.js";

const POLE = [80 * DEG, -72.7 * DEG];      // where the magnet's axis comes out in the north
const OFFSET = [22 * DEG, 135 * DEG, 550]; // where its centre is shifted to, and by how many km
const B0 = 30000;                          // nT at the surface on the magnetic equator, for a centred dipole
const ISS_H = 420;
const N_IN = 9000, N_OUT = 16000;
const ORBITS = [
  { value: "iss", label: "ISS · 420 km", hp: 420, i: 51.6, raan: 30 },
  { value: "gps", label: "GPS · 20,200 km", hp: 20180, i: 55, raan: 100 },
  { value: "gto", label: "GTO · on the way to GEO", hp: 250, ha: 35786, i: 20, raan: 200, argp: 180 },
  { value: "geo", label: "GEO · 35,786 km", hp: 35786, i: 0, raan: 0 },
];

function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

export default function mount(root) {
  root.innerHTML = "";
  const pick = choice(ORBITS, "iss", (v) => setOrbit(v));
  const viewEl = h("div", { class: "l3-box" });
  const linesT = toggle("Field lines", true, (on) => { fieldLines.visible = on; });
  const saaT = toggle("Weak field at ISS height", true, (on) => { saaOn = on; paintSAA(); });
  const thirdT = toggle("September 2012: a third belt", false, (on) => { uni.uThird.value = on ? 1 : 0; say(); });
  const centredT = toggle("What if the magnet were centred?", false, (on) => { centred = on; placeMagnet(); });
  const K = kpis([["where", "The satellite is in"], ["inner", "Inner belt per lap"], ["outer", "Outer belt per lap"], ["b", "Field strength here"]]);
  const msg = h("div", { class: "msg", "aria-live": "polite" });
  root.append(pick.el, viewEl, h("div", { class: "row" }, [linesT.el, saaT.el, thirdT.el, centredT.el]), K.el, msg);

  const st = stage(viewEl, { dist: 21, theta: 0.35, phi: 1.32, minDist: 2.5, maxDist: 45, label: "Earth's radiation belts and orbits through them" });
  const earth = makeEarth(st, { sunDist: 40, sunSize: 3.5 });
  earth.setSun(sunDir(0, 0));
  let centred = false, saaOn = true, sel = "iss", t = 0, uiT = 0;

  // the magnet lives in the Earth-turning frame
  const magnet = new THREE.Group();
  earth.fixed.add(magnet);
  const axis = new THREE.Vector3(), centre = new THREE.Vector3(), qInv = new THREE.Quaternion();
  function placeMagnet() {
    if (centred) { axis.set(0, 1, 0); centre.set(0, 0, 0); }
    else { fromLatLon(POLE[0], POLE[1], 1, axis); fromLatLon(OFFSET[0], OFFSET[1], OFFSET[2] / RE, centre); }
    magnet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    magnet.position.copy(centre);
    qInv.copy(magnet.quaternion).invert();
    uni.uEc.value.copy(centre).negate().applyQuaternion(qInv); // the Earth's centre seen from the magnet
    buildLines(); paintSAA(); stats();
  }
  /* field strength (nT) and L-shell at a point in the Earth-turning frame (units of Earth radii) */
  const tmp = new THREE.Vector3();
  function field(p) {
    tmp.copy(p).sub(centre).applyQuaternion(qInv);
    const r = tmp.length(), s = tmp.y / r, c2 = 1 - s * s;
    return { B: (B0 * Math.sqrt(1 + 3 * s * s)) / (r * r * r), L: r / Math.max(1e-6, c2), lat: Math.asin(s) };
  }

  /* trapped particles: each one bounces between its mirror points along its field line and drifts around
     the Earth, protons westward, electrons eastward. All done on the GPU. */
  const r = rng(11), N = N_IN + N_OUT;
  const aL = new Float32Array(N), aPhi = new Float32Array(N), aLam = new Float32Array(N), aPh = new Float32Array(N), aKind = new Float32Array(N);
  const gauss = () => (r() + r() + r() - 1.5) / 1.5;
  for (let k = 0; k < N; k++) {
    const inner = k < N_IN;
    let L;
    if (inner) L = 1.5 + gauss() * 0.42;   // inner belt peaks near L ≈ 1.5
    else L = 4.6 + gauss() * 1.7;           // outer belt, L ≈ 3 to 7
    if (inner) L = Math.max(1.12, Math.min(2.4, L)); else L = Math.max(2.9, Math.min(7.5, L));
    aL[k] = L; aPhi[k] = r() * Math.PI * 2; aPh[k] = r() * Math.PI * 2; aKind[k] = inner ? 0 : 1;
    // mirror latitude: most particles bounce near the equator, few reach far along the line
    const lmax = Math.acos(Math.sqrt(Math.min(1, 1 / L))) * 0.98; // where the line meets the ground, roughly
    aLam[k] = Math.min(lmax, (0.12 + Math.pow(r(), 1.6) * 0.75) * lmax + 0.05);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute("aL", new THREE.BufferAttribute(aL, 1)); pg.setAttribute("aPhi", new THREE.BufferAttribute(aPhi, 1));
  pg.setAttribute("aLam", new THREE.BufferAttribute(aLam, 1)); pg.setAttribute("aPh", new THREE.BufferAttribute(aPh, 1));
  pg.setAttribute("aKind", new THREE.BufferAttribute(aKind, 1));
  const uni = {
    uT: { value: 0 }, uThird: { value: 0 }, uEc: { value: new THREE.Vector3() }, map: { value: dotTexture() },
    cIn: { value: new THREE.Color() }, cOut: { value: new THREE.Color() }, uSize: { value: 1 }, uMax: { value: 6 }, uAlpha: { value: 0.6 },
  };
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute float aL, aPhi, aLam, aPh, aKind; uniform float uT, uThird, uSize, uMax; uniform vec3 uEc, cIn, cOut;
      varying vec3 vC; varying float vA;
      void main(){
        float drift = aKind < 0.5 ? -0.05 : 0.08;               // protons west, electrons east
        float lam = aLam * sin(uT * (aKind < 0.5 ? 1.6 : 2.4) / sqrt(aL) + aPh);
        float phi = aPhi + uT * drift * (0.6 + 0.4 * aL / 4.0);
        float cl = cos(lam), rr = aL * cl * cl;
        vec3 p = vec3(rr * cl * cos(phi), rr * sin(lam), rr * cl * sin(phi));
        float hide = 0.0;
        if (length(p - uEc) < 1.025) hide = 1.0;                // lost in the atmosphere
        if (uThird > 0.5 && aKind > 0.5 && aL > 3.55 && aL < 4.25) hide = 1.0; // 2012: a gap opens in the outer belt
        if (uThird > 0.5 && aKind > 0.5 && aL > 4.25) p *= 1.06;
        vC = aKind < 0.5 ? cIn : cOut;
        vA = (aKind > 0.5 && uThird > 0.5 && aL < 3.55) ? 1.4 : 1.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = hide > 0.5 ? 0.0 : min(uMax, uSize * (aKind < 0.5 ? 26.0 : 34.0) / -mv.z);
      }`,
    fragmentShader: `uniform sampler2D map; uniform float uAlpha; varying vec3 vC; varying float vA;
      void main(){ float a = texture2D(map, gl_PointCoord).a; if (a < 0.02) discard; gl_FragColor = vec4(vC, a * uAlpha * vA); }`,
  }));
  pts.frustumCulled = false;
  magnet.add(pts);

  // field lines, in the magnet's own frame, cut where they go into the ground
  const fieldLines = new THREE.Group(); magnet.add(fieldLines);
  const lineMat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
  function buildLines() {
    for (const c of [...fieldLines.children]) { fieldLines.remove(c); c.geometry.dispose(); }
    const ec = uni.uEc.value;
    for (let m = 0; m < 12; m++) {
      const phi = (m / 12) * Math.PI * 2;
      for (const L of [1.6, 2.6, 4, 6]) {
        let seg = [];
        const flush = () => { if (seg.length > 1) fieldLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seg), lineMat)); seg = []; };
        for (let k = -90; k <= 90; k++) {
          const lam = (k / 90) * 1.5, cl = Math.cos(lam), rr = L * cl * cl;
          const p = new THREE.Vector3(rr * cl * Math.cos(phi), rr * Math.sin(lam), rr * cl * Math.sin(phi));
          if (p.distanceTo(ec) < 1.0) { flush(); continue; }
          seg.push(p);
        }
        flush();
      }
    }
  }
  // the magnet's axis through the Earth
  const axisLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, 1.6, 0)]), new THREE.LineDashedMaterial({ dashSize: 0.08, gapSize: 0.06, transparent: true }));
  axisLine.computeLineDistances(); magnet.add(axisLine);

  // where the field at ISS height is weakest, painted on the globe
  const ov = earth.overlay(720, 360);
  let warmCss = "#ff7a45";
  function paintSAA() {
    ov.clear();
    if (saaOn) {
      const W = 720, H = 360, img = ov.ctx.createImageData(W, H), p = new THREE.Vector3(), hh = 1 + ISS_H / RE;
      let min = Infinity; const Bs = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const lat = Math.PI / 2 - ((y + 0.5) / H) * Math.PI, lon = ((x + 0.5) / W) * 2 * Math.PI - Math.PI;
        const b = field(fromLatLon(lat, lon, hh, p)).B; Bs[y * W + x] = b; if (b < min) min = b;
      }
      const thr = 22500, col = new THREE.Color(warmCss);
      for (let i = 0; i < W * H; i++) {
        const a = Bs[i] < thr ? Math.min(1, (thr - Bs[i]) / (thr - min + 1)) : 0;
        if (a <= 0) continue;
        img.data[i * 4] = col.r * 255; img.data[i * 4 + 1] = col.g * 255; img.data[i * 4 + 2] = col.b * 255; img.data[i * 4 + 3] = 60 + a * 150;
      }
      ov.ctx.putImageData(img, 0, 0);
    }
    ov.touch(); ov.flush();
  }

  // orbits
  let orb, ring, sat;
  sat = halo(0.06, 0xffffff, true); st.scene.add(sat);
  const satPin = st.pin("", (v) => v.copy(sat.position));
  let C = {};
  function setOrbit(v) {
    sel = v;
    const O = ORBITS.find((o) => o.value === v);
    orb = orbit({ hp: O.hp, ha: O.ha, i: O.i * DEG, raan: O.raan * DEG, argp: (O.argp || 0) * DEG, m0: 0.3 });
    satPin.text = satPin.el.textContent = O.label.split(" · ")[0];
    drawRing();
    st.lookTo({ dist: v === "iss" ? 8 : v === "gps" ? 14 : 21, phi: v === "iss" ? 1.85 : 1.32 });
    stats();
  }
  function drawRing() {
    if (!orb || !C.warm) return;
    if (ring) { st.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); }
    ring = orbitLine(st, orb.loop(720), 2.4, () => C.ink, 0.9);
    st.scene.add(ring);
  }
  const zone = (f, hKm) => (hKm < 1000 ? (f.B < 22500 ? "inner" : "clear") : f.L >= 1.15 && f.L <= 2.4 ? "inner" : f.L >= 2.9 && f.L <= 7.5 ? "outer" : "clear");
  function stats() {
    if (!orb) return;
    // share of one lap in each belt, with the Earth at its current angle (LEO depends on where the SAA is)
    const N = 1500, p = new THREE.Vector3(), q = new THREE.Vector3();
    let inn = 0, out = 0;
    for (let k = 0; k < N; k++) {
      const tt = t + (k / N) * orb.T;
      orb.at(tt, p);
      q.copy(p).applyAxisAngle(new THREE.Vector3(0, 1, 0), -W_EARTH * tt);
      const z = zone(field(q), (p.length() - 1) * RE);
      if (z === "inner") inn++; else if (z === "outer") out++;
    }
    const T = orb.T / 60, f = (n) => (n ? (T * n / N > 90 ? `${fmt(T * n / N / 60, 1)} h` : `${fmt(T * n / N)} min`) : "None");
    K.set("inner", f(inn)); K.set("outer", f(out));
    say();
  }
  const TXT = {
    iss: "The ISS flies far below the belts, but over South America the inner belt sags down to its height, because the field is weaker there. Each pass through that patch, the South Atlantic Anomaly, brings a burst of radiation: crews plan spacewalks around it, and laptops and cameras on board glitch more there.",
    gps: "GPS satellites live inside the outer belt for their whole lives, so their electronics have to be built to take a lot of radiation.",
    gto: "A satellite on its way to GEO crosses both belts twice on every lap, often for months if it uses electric thrusters to climb. That's one reason the transfer is planned to be as short as possible.",
    geo: "GEO is at the outer edge of the outer belt. During magnetic storms the belt swells outwards and GEO satellites get a much higher dose and build up electric charge.",
  };
  function say() {
    let s = centred && sel === "iss" ? "The ISS now never touches the inner belt." : TXT[sel];
    if (uni.uThird.value) s = "In September 2012 NASA's Van Allen Probes saw the outer belt split in two, leaving a third, narrow belt in between that lasted about four weeks before a shock wave from the Sun wiped it out. " + s;
    if (centred) s = "With the magnet centred and lined up with the spin axis, the field at ISS height is the same all the way round, and the weak patch is gone: the anomaly comes from the tilt and the offset. " + s;
    else if (sel === "iss" && saaOn) s += " (This simple bar-magnet model puts the patch over Brazil; the real one sits a little further south because the field is not a perfect dipole.)";
    msg.textContent = s;
  }

  st.onTheme((p) => {
    C = { warm: p.warm, ink: p.ink };
    warmCss = "#" + p.warm.getHexString();
    uni.cIn.value.copy(p.warm); uni.cOut.value.copy(p.cool);
    pts.material.blending = p.dark ? THREE.AdditiveBlending : THREE.NormalBlending;
    uni.uAlpha.value = p.dark ? 0.32 : 0.45;
    pts.material.needsUpdate = true;
    lineMat.color.copy(mix(p.bg, p.ink, 0.6)); lineMat.opacity = p.dark ? 0.32 : 0.4;
    axisLine.material.color.copy(p.ink); axisLine.material.opacity = 0.6;
    sat.material.color.copy(p.ink);
    drawRing(); paintSAA();
  });

  const p = new THREE.Vector3(), q = new THREE.Vector3();
  st.onFrame((dt) => {
    // a lap of the ISS takes about 15 s; the Earth turns once in about 4 minutes
    t += dt * 360;
    uni.uT.value += dt;
    earth.setTurn(W_EARTH * t);
    const pr = st.renderer.getPixelRatio();
    uni.uSize.value = pr * (viewEl.clientHeight / 500) * 2.2;
    uni.uMax.value = pr * 3.2;
    if (orb) {
      orb.at(t, p); sat.position.copy(p);
      uiT += dt;
      if (uiT > 0.2) {
        uiT = 0;
        q.copy(p); earth.fixed.worldToLocal(q);
        const f = field(q), z = zone(f, (p.length() - 1) * RE);
        K.set("where", z === "inner" ? "Inner belt" : z === "outer" ? "Outer belt" : "Clear of the belts");
        K.set("b", f.B > 1000 ? `${fmt(f.B / 1000, 1)} µT` : `${fmt(f.B)} nT`);
        sat.scale.setScalar(z === "clear" ? 0.05 : 0.075);
        sat.material.color.copy(z === "inner" ? C.warm : z === "outer" ? uni.cOut.value : C.ink);
      }
    }
  });

  placeMagnet();
  setOrbit("iss");
  return st;
}
