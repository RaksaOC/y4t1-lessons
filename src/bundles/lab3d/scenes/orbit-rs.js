/* RS 2.2: watch the Earth turn under the orbit. Landsat 8 and Aqua in Sun-synchronous orbits paint
   their swaths as they go (only in daylight, like an optical sensor); Himawari hangs over 140.7° E. */
import * as THREE from "three";
import { stage, h, choice, toggle, kpis, fmt, hex, mix } from "../core.js";
import { orbit, subPoint, fromLatLon, periodOf, clock, RE, W_EARTH, DEG, SIDEREAL_DAY } from "../orbit.js";
import { makeEarth, miniSat, trail, orbitLine, halo } from "../earth.js";

const PRESETS = {
  landsat: {
    label: "Landsat 8", title: "Near-polar, Sun-synchronous, 705 km",
    h: 705, i: 98.2, swath: 185, node: "desc", lt: 10, // crosses the equator going south at 10:00 local time
    say: "Landsat 8: near-polar and Sun-synchronous at 705 km. Watch each lap cross a new strip as the Earth turns underneath.",
  },
  aqua: {
    label: "Aqua (MODIS)", title: "Sun-synchronous, 705 km, crosses at 13:30 going north",
    h: 705, i: 98.2, swath: 2330, node: "asc", lt: 13.5,
    say: "Aqua carries MODIS, with a 2,330 km swath. Its daytime pass goes north (ascending), the opposite of Landsat.",
  },
  himawari: {
    label: "Himawari-9", title: "Geostationary over 140.7° E", geo: true, lon: 140.7,
    say: "Himawari-9 is 35,786 km up over the equator at 140.7° E. It goes round once a day, as fast as the Earth turns, so it hangs over the same spot.",
  },
};
const SPEEDS = [
  { value: "lap", label: "1 lap in 12 s", title: "Slow enough to follow one pass" },
  { value: "day", label: "1 day in 12 s" },
  { value: "cycle", label: "16 days in 30 s", title: "Landsat's whole repeat cycle" },
];
const PNH = { lat: 11.56 * DEG, lon: 104.92 * DEG }; // Phnom Penh

export default function mount(root) {
  root.innerHTML = "";
  const pre = choice(Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label, title: p.title })), "landsat", (v) => load(v));
  const viewEl = h("div", { class: "l3-box" });
  const playBtn = h("button", { type: "button", class: "btn sm", text: "Pause" });
  const speed = choice(SPEEDS, "lap", (v) => { speedKey = v; });
  const daylight = toggle("Pictures only in daylight", true, (on) => { dayOnly = on; }, "An optical sensor needs sunlight; radar and thermal sensors don't");
  const clearBtn = h("button", { type: "button", class: "btn sm", text: "Clear the map" });
  const K = kpis([["lap", "One lap"], ["laps", "Laps a day"], ["cross", "Equator crossing"], ["time", "Time"], ["cov", "Earth imaged"]]);
  const msg = h("div", { class: "msg", "aria-live": "polite" });
  const legend = h("div", { class: "l3-legend" });
  root.append(pre.el, viewEl, legend, h("div", { class: "row" }, [playBtn, speed.el, daylight.el, clearBtn]), K.el, msg);

  const st = stage(viewEl, { dist: 4.2, theta: Math.PI / 2 - 1.0, phi: 1.3, minDist: 1.6, maxDist: 24, label: "The Earth turning under a satellite's orbit, with its ground track and swath" });
  const earth = makeEarth(st, { sunDist: 30, sunSize: 3 });
  earth.setSun(new THREE.Vector3(1, 0, 0));
  const ov = earth.overlay(1024, 512);
  const acc = ov.layer(), accG = acc.getContext("2d");
  const pass = ov.layer(), passG = pass.getContext("2d");

  // orbit ring (inertial), satellite, sensor beam, ground track (stuck to the Earth)
  let ring = null;
  const sat = miniSat(0.07, { twoWings: false });
  const satGlow = halo(0.22, 0xffffff);
  st.scene.add(sat, satGlow);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
  const beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  st.scene.add(beam);
  const nadirMat = new THREE.LineDashedMaterial({ dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.8 });
  const nadir = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), nadirMat);
  st.scene.add(nadir);
  const trackMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 });
  const track = trail(2400, trackMat);
  earth.fixed.add(track.line);
  const capMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 });
  const cap = new THREE.LineLoop(new THREE.BufferGeometry(), capMat);
  earth.fixed.add(cap);

  const pnhDot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial());
  pnhDot.position.copy(fromLatLon(PNH.lat, PNH.lon, 1.004));
  earth.fixed.add(pnhDot);
  const tmp = new THREE.Vector3();
  st.pin("Cambodia", (v) => v.copy(pnhDot.position).applyMatrix4(earth.fixed.matrixWorld), "ground");
  st.pin("Sun", (v) => v.copy(earth.sunSprite.position).multiplyScalar(0.35), "sun");
  const satPin = st.pin("", (v) => v.copy(sat.position), "sat");

  let P, orb, t = 0, playing = true, speedKey = "lap", dayOnly = true, theta0 = -134.92 * DEG, lastPass = null, flushT = 0, uiT = 0;
  let C = {};
  st.onTheme((p) => {
    C = { warm: p.warm.clone(), cool: p.cool.clone(), ink: p.ink.clone(), warmCss: hex(p.warm), coolCss: hex(p.cool) };
    beamMat.color.copy(p.warm); nadirMat.color.copy(p.ink); capMat.color.copy(p.cool); pnhDot.material.color.copy(p.ink);
    paintRing();
    legend.innerHTML = `<span><i style="background:${hex(p.warm)}"></i>Descending, north to south</span><span><i style="background:${hex(p.cool)}"></i>Ascending, south to north</span><span><i class="sw" style="background:${hex(mix(p.bg, p.warm, 0.55))}"></i>Imaged</span>`;
  });

  const earthAngle = (tt) => theta0 + W_EARTH * tt;

  function paintRing() {
    if (!orb) return;
    if (ring) { st.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); }
    ring = orbitLine(st, orb.loop(360), 2.6, (p, q) => (P.geo ? C.cool : q.y < p.y ? C.warm : C.cool));
    st.scene.add(ring);
  }

  function load(key) {
    P = PRESETS[key];
    t = 0; lastPass = null;
    track.clear(); accG.clearRect(0, 0, acc.width, acc.height); passG.clearRect(0, 0, pass.width, pass.height); ov.clear();
    if (P.geo) {
      orb = orbit({ h: 35786, i: 0, raan: 0, argp: 0, m0: theta0 + P.lon * DEG });
      // the visible cap: everything within acos(R/r) of the point below
      const ang = Math.acos(RE / orb.a), pts = [];
      const c = fromLatLon(0, P.lon * DEG, 1), up = new THREE.Vector3(0, 1, 0), e1 = new THREE.Vector3().crossVectors(up, c).normalize(), e2 = new THREE.Vector3().crossVectors(c, e1);
      for (let k = 0; k < 128; k++) {
        const a = (k / 128) * Math.PI * 2;
        pts.push(c.clone().multiplyScalar(Math.cos(ang)).addScaledVector(e1, Math.sin(ang) * Math.cos(a)).addScaledVector(e2, Math.sin(ang) * Math.sin(a)).multiplyScalar(1.005));
      }
      cap.geometry.dispose(); cap.geometry = new THREE.BufferGeometry().setFromPoints(pts); cap.visible = true;
      ov.dot(0, P.lon * DEG, ang, C.coolCss, 0.32);
      st.lookTo({ dist: 17, phi: 1.42 });
      st.setHome({ dist: 17, phi: 1.42, theta: st.view.theta });
    } else {
      // place the orbit plane so the chosen pass crosses the equator at the right local time
      const nodeRA = ((P.lt - 12) * 15) * DEG; // the Sun is at RA 0
      const raan = P.node === "asc" ? nodeRA : nodeRA - Math.PI;
      orb = orbit({ h: P.h, i: P.i * DEG, raan, argp: 0, m0: P.node === "asc" ? -0.5 : Math.PI - 0.9 });
      cap.visible = false;
      st.lookTo({ dist: 4.2, phi: 1.3 });
      st.setHome({ dist: 4.2, phi: 1.3, theta: Math.PI / 2 - 1.0 });
    }
    satPin.el.textContent = P.label;
    daylight.el.hidden = !!P.geo; speed.el.hidden = !!P.geo && false;
    nadir.visible = !!P.geo; beam.visible = !P.geo;
    paintRing();
    msg.textContent = P.say;
    K.set("lap", P.geo ? "23 h 56 m" : fmt(orb.T / 60, 1) + " min");
    K.set("laps", P.geo ? "1" : fmt(86400 / orb.T, 1));
    K.set("cross", P.geo ? "None" : `${P.node === "asc" ? "N-bound" : "S-bound"} ${String(Math.floor(P.lt)).padStart(2, "0")}:${String(Math.round((P.lt % 1) * 60)).padStart(2, "0")}`);
    st.label(`${P.label}: ${P.title}. ${P.say}`);
  }

  playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; });
  clearBtn.addEventListener("click", () => { accG.clearRect(0, 0, acc.width, acc.height); passG.clearRect(0, 0, pass.width, pass.height); track.clear(); if (!P.geo) ov.clear(); });

  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), prevPos = new THREE.Vector3(), ground = new THREE.Vector3();
  const across = new THREE.Vector3(), left = new THREE.Vector3(), right = new THREE.Vector3();

  function compose() {
    const g = ov.ctx;
    g.clearRect(0, 0, ov.canvas.width, ov.canvas.height);
    g.globalAlpha = 1; g.drawImage(acc, 0, 0);
    g.globalAlpha = 0.45; g.drawImage(pass, 0, 0);
    g.globalAlpha = 1;
    ov.touch();
  }

  st.onFrame((dt) => {
    if (!orb) return;
    const rate = P.geo ? 86400 / 12 : speedKey === "lap" ? orb.T / 12 : speedKey === "day" ? 86400 / 12 : (16 * 86400) / 30;
    const simDt = playing ? dt * rate : 0;
    if (!P.geo && simDt > 0) {
      // small steps so the swath is painted without gaps even at high speed
      const stepMax = Math.max(4, (P.swath / 2 / 7.5) * 0.8);
      const n = Math.min(400, Math.ceil(simDt / stepMax));
      for (let k = 1; k <= n; k++) {
        const tt = t + (simDt * k) / n;
        orb.at(tt, pos);
        const sp = subPoint(pos, earthAngle(tt));
        const goingSouth = orb.at(tt + 1, vel).y < pos.y;
        const passKey = goingSouth ? "d" : "a";
        if (passKey !== lastPass) {
          // a pass ends: lay it onto the map, so the next one can overlap it
          accG.globalAlpha = 0.45; accG.drawImage(pass, 0, 0); accG.globalAlpha = 1;
          passG.clearRect(0, 0, pass.width, pass.height);
          lastPass = passKey;
        }
        ground.copy(pos).setLength(1);
        if (!dayOnly || earth.sunlit(ground)) ov.dot(sp.lat, sp.lon, P.swath / 2 / RE, goingSouth ? C.warmCss : C.coolCss, 1, passG);
        if (k % 2 === 0 || n < 40) track.push(fromLatLon(sp.lat, sp.lon, 1.004), goingSouth ? C.warm : C.cool);
      }
    }
    t += simDt;
    earth.setTurn(earthAngle(t));
    orb.at(t, pos);
    orb.at(t + 5, vel).sub(pos);
    sat.position.copy(pos);
    satGlow.position.copy(pos);
    sat.userData.aim(pos, vel);
    if (!P.geo) {
      // beam from the satellite down to both edges of the swath
      across.crossVectors(vel, pos).normalize();
      const half = P.swath / 2 / RE;
      ground.copy(pos).normalize();
      left.copy(ground).multiplyScalar(Math.cos(half)).addScaledVector(across, Math.sin(half)).multiplyScalar(1.004);
      right.copy(ground).multiplyScalar(Math.cos(half)).addScaledVector(across, -Math.sin(half)).multiplyScalar(1.004);
      const lit = !dayOnly || earth.sunlit(ground);
      beam.visible = lit;
      const a = beamGeo.attributes.position.array;
      a.set([pos.x, pos.y, pos.z, left.x, left.y, left.z, right.x, right.y, right.z]);
      beamGeo.attributes.position.needsUpdate = true;
      beamGeo.computeBoundingSphere();
    } else {
      ground.copy(pos).setLength(1.004);
      nadir.geometry.setFromPoints([pos, ground]); nadir.computeLineDistances();
    }
    flushT += dt; uiT += dt;
    if (flushT > 0.08) { flushT = 0; if (!P.geo) compose(); ov.flush(); }
    if (uiT > 0.25) {
      uiT = 0;
      K.set("time", clock(t));
      if (!P.geo) {
        K.set("cov", fmt(ov.covered() * 100, 0) + "%");
        const south = orb.at(t + 1, vel).y < pos.y;
        ground.copy(pos).normalize();
        const lit = earth.sunlit(ground);
        msg.textContent = lit
          ? `${south ? "Descending (north to south)" : "Ascending (south to north)"} over the day side: ${P.label} is taking pictures.`
          : `${south ? "Descending" : "Ascending"} on the night side: ${dayOnly ? "an optical sensor sees nothing here, so nothing is imaged." : "a radar or thermal sensor could still take pictures here."}`;
      } else {
        K.set("cov", "42% always");
      }
    }
  });

  load("landsat");
  return st;
}
