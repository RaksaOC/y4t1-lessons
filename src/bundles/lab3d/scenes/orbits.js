/* Aero 1.11 (and 2.8 Eclipses): every orbit type in the slides' table, to scale, in 3D. Pick one to
   see its numbers; switch on Earth's shadow and change the season to see why LEO satellites go
   through an eclipse every lap while GEO ones only do around the equinoxes. */
import * as THREE from "three";
import { stage, h, choice, toggle, kpis, fmt, hex, mix } from "../core.js";
import { orbit, subPoint, RE, W_EARTH, DEG, sunDir } from "../orbit.js";
import { makeEarth, orbitLine, halo } from "../earth.js";

const ORBITS = [
  { key: "leo", label: "LEO · ISS", hp: 420, i: 51.6, raan: 40, use: "Stations, Earth imaging and big constellations. Close, so cheap to reach and quick to talk to, but each satellite sees only a small patch." },
  { key: "sso", label: "SSO · Sentinel-2", hp: 786, i: 98.6, raan: 120, use: "A near-polar LEO whose plane turns with the Sun, so it passes every place at the same local time and the light is the same on each picture." },
  { key: "po", label: "PO · polar", hp: 850, i: 90, raan: 200, use: "Tilted about 90°, over both poles. The Earth turns underneath, so the satellite eventually sees all of it." },
  { key: "meo", label: "MEO · GPS", hp: 20180, i: 55, raan: 300, use: "Navigation: GPS, Galileo, GLONASS and BeiDou, about 20,000 km up, two laps a day. Each satellite sees a big part of the Earth, so about 30 cover the planet." },
  { key: "gto", label: "GTO · transfer", hp: 250, ha: 35786, i: 6, raan: 0, argp: 0, use: "The stretched ellipse a rocket leaves a GEO satellite on: low at one end, GEO height at the other. The satellite fires its own engine at the top to make the orbit round." },
  { key: "heo", label: "HEO · Molniya", hp: 600, ha: 39700, i: 63.4, raan: 330, argp: 270, use: "A long ellipse with its high end over the north. The satellite crawls near the top for about 8 of its 12 hours, hanging over high latitudes that GEO sees badly." },
  { key: "geo", label: "GEO", hp: 35786, i: 0, raan: 0, use: "Over the equator, one lap per day, the same as the Earth turns, so it hangs still in the sky and a dish can point at it without moving." },
];
const SEASONS = [
  { value: 0, label: "March equinox", title: "The Sun is over the equator" },
  { value: 23.44, label: "June solstice", title: "The Sun is 23.4° north" },
];

export default function mount(root) {
  root.innerHTML = "";
  const pick = choice(ORBITS.map((o) => ({ value: o.key, label: o.label })), "leo", (v) => select(v));
  const viewEl = h("div", { class: "l3-box" });
  const shadowT = toggle("Earth's shadow", false, (on) => { shadowOn = on; shadow.visible = on; repaint(); }, "Where sunlight can't reach");
  const season = choice(SEASONS, 0, (v) => { dec = v * DEG; setSun(); });
  season.el.hidden = true;
  const allT = toggle("Show all orbits", true, (on) => { showAll = on; repaint(); });
  const playBtn = h("button", { type: "button", class: "btn sm", text: "Pause" });
  const K = kpis([["h", "Height"], ["T", "One lap"], ["v", "Speed"], ["i", "Tilt"], ["ecl", "In shadow per lap"]]);
  const msg = h("div", { class: "msg", "aria-live": "polite" });
  root.append(pick.el, viewEl, h("div", { class: "row" }, [playBtn, allT.el, shadowT.el, season.el]), K.el, msg);

  const st = stage(viewEl, { dist: 19, theta: 0.9, phi: 1.12, minDist: 2.2, maxDist: 40, label: "Seven orbit types around the Earth, to scale" });
  const earth = makeEarth(st, { sunDist: 34, sunSize: 3.5 });
  let dec = 0, shadowOn = false, showAll = true, playing = true, t = 0, sel = "leo", uiT = 0;

  // Earth's shadow: a long dark cylinder pointing away from the Sun
  const shadow = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 16, 48, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  shadow.geometry.translate(0, -8, 0);
  shadow.visible = false;
  st.scene.add(shadow);
  const sun = new THREE.Vector3();
  function setSun() {
    sun.copy(sunDir(dec, 0));
    earth.setSun(sun);
    shadow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sun);
    repaint();
  }
  const inShadow = (p) => p.dot(sun) < 0 && p.clone().addScaledVector(sun, -p.dot(sun)).lengthSq() < 1;

  const items = ORBITS.map((O) => {
    const o = orbit({ hp: O.hp, ha: O.ha, i: O.i * DEG, raan: (O.raan || 0) * DEG, argp: (O.argp || 0) * DEG, m0: Math.random() * 6 });
    const dot = halo(0.05, 0xffffff, true);
    st.scene.add(dot);
    const it = { O, o, dot, tube: null };
    it.pin = st.pin(O.label, (v) => v.copy(dot.position));
    return it;
  });

  let C = {};
  function repaint() {
    for (const it of items) {
      if (it.tube) { st.scene.remove(it.tube); it.tube.geometry.dispose(); it.tube.material.dispose(); }
      const on = it.O.key === sel;
      const base = on ? C.warm : C.dim;
      const shade = on ? C.shade : C.dim;
      it.tube = orbitLine(st, it.o.loop(it.o.e > 0.3 ? 720 : 360), on ? 3.2 : 1.6, (p) => (shadowOn && inShadow(p) ? shade : base), on ? 1 : 0.85);
      it.tube.visible = on || showAll;
      it.dot.visible = on || showAll;
      it.pin.show = on || (showAll && it.o.a > 2 * RE);
      it.pin.el.classList.toggle("sel", on);
      it.dot.material.color.copy(on ? C.warm : C.ink);
      it.dot.scale.setScalar(on ? 0.075 : 0.045);
      st.scene.add(it.tube);
    }
    stats();
  }
  st.onTheme((p) => {
    C = { warm: p.warm.clone(), ink: p.ink.clone(), dim: mix(p.bg, p.ink, p.dark ? 0.42 : 0.38), shade: mix(p.warm, p.bg, 0.65) };
    shadow.material.color.copy(p.dark ? new THREE.Color(0x000000) : mix(p.bg, p.ink, 0.6));
    shadow.material.opacity = p.dark ? 0.55 : 0.16;
    repaint();
  });

  function stats() {
    const it = items.find((x) => x.O.key === sel); if (!it) return;
    const { o, O } = it;
    const rp = o.a * (1 - o.e), ra = o.a * (1 + o.e);
    K.set("h", o.e > 0.05 ? `${fmt(rp - RE)}–${fmt(ra - RE)} km` : `${fmt(O.hp)} km`);
    const T = o.T / 60;
    K.set("T", T > 120 ? `${fmt(T / 60, 1)} h` : `${fmt(T)} min`);
    K.set("v", o.e > 0.05 ? `${fmt(o.speed(ra), 1)}–${fmt(o.speed(rp), 1)} km/s` : `${fmt(o.speed(o.a), 1)} km/s`);
    K.set("i", `${fmt(O.i, 1)}°`);
    // time in the cylinder shadow over one lap
    let n = 0; const N = 2000, p = new THREE.Vector3();
    for (let k = 0; k < N; k++) if (inShadow(o.at((k / N) * o.T, p))) n++;
    K.set("ecl", n ? `${fmt((n / N) * T)} min` : "None");
    let say = O.use;
    if (shadowOn) {
      if (O.key === "geo") say += dec ? " At the solstice the Sun is 23° off the equator and the shadow passes above or below GEO: no eclipses at all. Eclipse seasons come only around the equinoxes, up to 72 minutes a day." : " At the equinox the Sun is over the equator, so GEO passes straight through the shadow once a day, for up to 72 minutes.";
      else if (o.a < 2 * RE) say += ` Low orbits spend a big part of every lap in the shadow: about ${fmt((n / N) * T)} of ${fmt(T)} minutes here, up to 16 eclipses a day.`;
    }
    msg.textContent = say;
  }

  function select(k) {
    sel = k;
    const it = items.find((x) => x.O.key === k);
    const far = it.o.a * (1 + it.o.e) / RE;
    st.lookTo({ dist: Math.max(4.5, far * 2.6) });
    repaint();
  }
  playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; });

  // eclipse controls only matter with the shadow on
  shadowT.el.addEventListener("click", () => { season.el.hidden = !shadowOn; });

  const p = new THREE.Vector3();
  st.onFrame((dt) => {
    if (playing) t += dt * (86400 / 40); // a day in 40 seconds
    earth.setTurn(W_EARTH * t);
    for (const it of items) {
      it.o.at(t, p);
      it.dot.position.copy(p);
      const dark = shadowOn && inShadow(p);
      it.dot.material.opacity = dark ? 0.35 : 0.95;
    }
    uiT += dt;
  });

  setSun();
  select("leo");
  return st;
}
