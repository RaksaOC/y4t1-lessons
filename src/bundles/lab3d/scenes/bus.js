/* SIT 2.2–2.3: take a satellite apart. Two procedural buses, an Earth-observation satellite in the
   Sentinel-2 class and a 3U CubeSat, built from parts tagged with the subsystem they belong to.
   Pick a subsystem (or click a part) to light up its hardware; slide to pull the satellite apart and
   see what is inside. Generic designs for teaching, not models of a particular satellite. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { stage, h, choice, mix } from "../core.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SUBS = [
  ["all", "All"], ["structure", "Structure"], ["mech", "Mechanisms"], ["power", "Power"], ["thermal", "Thermal"],
  ["adcs", "ADCS"], ["prop", "Propulsion"], ["ttc", "TT&C"], ["obdh", "OBDH"], ["payload", "Payload"],
];
const INFO = {
  eo: {
    all: ["The whole satellite", "An Earth-observation satellite in the Sentinel-2 class: about a tonne, a few metres across, in a Sun-synchronous orbit near 786 km. Pick a subsystem or click a part. Slide to take it apart."],
    structure: ["Structure", "Honeycomb aluminium panels around a central tube carry everything. The adapter ring on top is where it bolts to the rocket: the structure's hardest days are the few minutes of launch."],
    mech: ["Mechanisms", "The solar array drive turns the wing to follow the Sun all orbit. Hinges and hold-downs keep the folded wing tight during launch, then open once, in orbit, with nobody there to help."],
    power: ["Power (EPS)", "The solar wing makes the power, the battery carries the satellite through each eclipse (about a third of every lap), and the PCDU box controls and shares it out."],
    thermal: ["Thermal (TCS)", "Gold multi-layer insulation keeps heat in and sunlight out. The mirror-tiled radiator on the cold side throws the waste heat into space, and heaters stop parts getting too cold in eclipse."],
    adcs: ["ADCS", "Star trackers tell it which way it faces to a few arcseconds; gyros fill in between. Four reaction wheels turn it without fuel, and magnetorquers push against Earth's field to slow the wheels down."],
    prop: ["Propulsion", "One tank of hydrazine and four small thrusters: enough to keep the orbit in place for years and to lower it at the end so the satellite burns up."],
    ttc: ["TT&C", "Small S-band antennas on opposite sides so the ground can always reach it: health reports down, commands up, and tracking. The X-band antenna is the fast link that sends the pictures down."],
    obdh: ["OBDH", "The onboard computer runs the satellite and checks every unit; the mass memory stores pictures until the next ground station pass. The harness carries data and power between all the boxes."],
    payload: ["Payload", "A multispectral camera looking straight down, with 13 colour bands and 10 m pixels at best. It is why the satellite exists: its needs for pointing, power and data size everything else."],
  },
  cube: {
    all: ["The whole CubeSat", "A 3U CubeSat: three 10 cm cubes stacked, about 10 × 10 × 34 cm and a few kilograms, built from standard boards that slot together. Shown much larger than the other satellite."],
    structure: ["Structure", "An aluminium frame with four rails. The rails slide in the launch box (the deployer) that holds several CubeSats, and the end plates close the stack."],
    mech: ["Mechanisms", "The antenna deployer keeps the tape antennas rolled up. In orbit a heater melts a nylon thread (a burn wire) and they spring out: a one-shot move, tested again and again on the ground."],
    power: ["Power (EPS)", "Solar cells glued on the sides, a pack of four lithium-ion cells, and the EPS board that charges them and switches power to the others. A few watts in total."],
    thermal: ["Thermal (TCS)", "Mostly passive: the surface finishes are chosen for the right temperature. A small heater film keeps the battery warm enough to charge in eclipse."],
    adcs: ["ADCS", "Tiny sun sensors on each side, magnetorquer coils that push against Earth's field, and on better CubeSats a small reaction wheel for finer pointing."],
    prop: ["Propulsion", "None: most CubeSats have no thrusters. They cannot change their orbit, and drag brings them down in a few years from a low orbit."],
    ttc: ["TT&C", "A UHF radio board and four tape antennas. A slow link, but enough for health reports, commands and small pictures."],
    obdh: ["OBDH", "One small computer board runs everything: it reads the sensors, stores data and decides what to send at the next pass."],
    payload: ["Payload", "A small camera looking out through the bottom plate: the student experiment. A simple payload asks little of the rest, so the bus can be simple too."],
  },
};

/* --- procedural textures --- */
function canvas(w, hh, draw) { const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
const cellsTex = (nx, ny) => { const t = canvas(512, 512, (g, w, hh) => {
  g.fillStyle = "#c9ccd2"; g.fillRect(0, 0, w, hh);
  const cw = w / nx, ch = hh / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = i * cw + 3, y = j * ch + 3;
    const gr = g.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, "#1b2f6b"); gr.addColorStop(1, "#0d1b45");
    g.fillStyle = gr; g.fillRect(x, y, cw - 6, ch - 6);
    g.fillStyle = "rgba(210,215,225,.55)"; for (let k = 1; k < 4; k++) g.fillRect(x, y + (k * (ch - 6)) / 4, cw - 6, 1.2);
    g.fillRect(x + (cw - 6) / 2, y, 1.6, ch - 6);
  }
}); t.colorSpace = THREE.SRGBColorSpace; return t; };
const mliTex = () => { const r = rng(3); const t = canvas(512, 512, (g, w, hh) => {
  g.fillStyle = "#c9962e"; g.fillRect(0, 0, w, hh);
  for (let k = 0; k < 260; k++) {
    g.strokeStyle = r() < 0.5 ? "rgba(255,226,140,.35)" : "rgba(90,55,10,.28)"; g.lineWidth = 1 + r() * 3;
    g.beginPath(); let x = r() * w, y = r() * hh; g.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); } g.stroke();
  }
  g.strokeStyle = "rgba(60,40,10,.35)"; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, hh - 12);
}); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const osrTex = () => { const t = canvas(256, 256, (g, w, hh) => {
  g.fillStyle = "#e8ecef"; g.fillRect(0, 0, w, hh); g.strokeStyle = "#9aa3ab"; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo((i * w) / 8, 0); g.lineTo((i * w) / 8, hh); g.stroke(); g.beginPath(); g.moveTo(0, (i * hh) / 8); g.lineTo(w, (i * hh) / 8); g.stroke(); }
}); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const pcbTex = (seed) => { const r = rng(seed); const t = canvas(256, 256, (g, w, hh) => {
  g.fillStyle = "#1f5a3a"; g.fillRect(0, 0, w, hh);
  g.strokeStyle = "rgba(200,170,90,.5)"; g.lineWidth = 1.5;
  for (let k = 0; k < 40; k++) { g.beginPath(); const x = r() * w, y = r() * hh; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 120, y); g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 120); g.stroke(); }
  for (let k = 0; k < 14; k++) { const s = 14 + r() * 30; g.fillStyle = "#15171a"; g.fillRect(r() * (w - s), r() * (hh - s), s, s * (0.6 + r() * 0.6)); }
  g.fillStyle = "#c8a24a"; for (let x = 10; x < w - 10; x += 8) g.fillRect(x, 4, 4, 6);
  g.fillStyle = "#d9d9d9"; [[8, 8], [w - 18, 8], [8, hh - 18], [w - 18, hh - 18]].forEach(([x, y]) => { g.beginPath(); g.arc(x + 5, y + 5, 5, 0, 7); g.fill(); });
}); t.colorSpace = THREE.SRGBColorSpace; return t; };

export default function mount(root) {
  root.innerHTML = "";
  const preset = choice([
    { value: "eo", label: "Earth-observation satellite", title: "About a tonne, Sentinel-2 class" },
    { value: "cube", label: "3U CubeSat", title: "About 10 × 10 × 34 cm" },
  ], "eo", (v) => setModel(v));
  const subs = choice(SUBS.map(([value, label]) => ({ value, label })), "all", (v) => select(v));
  const viewEl = h("div", { class: "l3-box" });
  const card = h("div", { class: "l3-card", "aria-live": "polite" });
  const slider = h("input", { type: "range", min: "0", max: "100", value: "45", class: "l3-range", "aria-label": "Take it apart", style: "width:min(360px,100%)" });
  root.append(preset.el, subs.el, viewEl, card,
    h("div", { class: "row" }, [h("label", { class: "ctl", text: "Take it apart" }), slider, h("span", { class: "small muted", text: "Click a part to see what it is" })]));

  const st = stage(viewEl, {
    dist: 7.6, theta: 0.75, phi: 1.15, minDist: 2.5, maxDist: 22, autoRotate: 0.12, target: V(1.3, -0.3, 0),
    label: "A satellite taken apart, coloured by subsystem", onClick: (ndc) => pick(ndc),
  });
  const { scene, renderer } = st;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(5, 6, 4); scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));

  /* materials */
  const M = {
    alu: new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.8, roughness: 0.38 }),
    panel: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.6, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.3, roughness: 0.6 }),
    black: new THREE.MeshStandardMaterial({ color: 0x07080a, metalness: 0, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, metalness: 0, roughness: 0.45 }),
    ti: new THREE.MeshStandardMaterial({ color: 0xa7a29a, metalness: 0.9, roughness: 0.28 }),
    gold: new THREE.MeshStandardMaterial({ map: mliTex(), metalness: 1, roughness: 0.32, bumpMap: null }),
    goldPlain: new THREE.MeshStandardMaterial({ color: 0xd4a548, metalness: 1, roughness: 0.3 }),
    osr: new THREE.MeshStandardMaterial({ map: osrTex(), metalness: 0.95, roughness: 0.08 }),
    heater: new THREE.MeshStandardMaterial({ color: 0xd9761c, metalness: 0.2, roughness: 0.5, emissive: 0x3a1200 }),
    wire: new THREE.MeshStandardMaterial({ color: 0xe0a33a, metalness: 0.3, roughness: 0.5 }),
    cells: new THREE.MeshStandardMaterial({ map: cellsTex(4, 6), metalness: 0.55, roughness: 0.22 }),
    cellsCube: new THREE.MeshStandardMaterial({ map: cellsTex(2, 7), metalness: 0.55, roughness: 0.22 }),
    back: new THREE.MeshStandardMaterial({ color: 0xd8d8d2, metalness: 0.1, roughness: 0.7 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x1a2a40, metalness: 1, roughness: 0.05 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb8733a, metalness: 1, roughness: 0.35 }),
  };
  M.gold.bumpMap = M.gold.map; M.gold.bumpScale = 2;
  const ghost = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.07, depthWrite: false });
  const ghostEdge = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.18 });

  const box = (w, hh, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m);
  const cyl = (rt, rb, hh, m, seg = 32, open = false) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg, 1, open), m);
  const finned = (w, hh, d, m) => { const g = new THREE.Group(); g.add(box(w, hh, d, m)); for (let k = 0; k < 6; k++) { const f = box(w * 0.92, 0.012, d * 1.08, M.dark); f.position.y = -hh / 2 + ((k + 0.5) * hh) / 6; g.add(f); } return g; };

  function makeModel() {
    const group = new THREE.Group(), parts = [], meshes = [], pins = [];
    scene.add(group);
    const mov = (obj, home, dir, parent = group) => { obj.position.copy(home); parent.add(obj); parts.push({ obj, home: home.clone(), dir: dir.clone() }); return obj; };
    const tag = (obj, sub, name, pin = true) => {
      let first = null;
      obj.traverse((m) => { if (m.isMesh) { m.userData.sub = sub; m.userData.name = name; m.userData.mat = m.material; meshes.push(m); first = first || m; } });
      if (pin && first && !pins.some((p) => p.name === name)) pins.push({ name, sub, mesh: first });
      return obj;
    };
    return { group, parts, meshes, pins, mov, tag };
  }

  /* ---------- the Earth-observation satellite (units: metres) ---------- */
  const EO = makeModel();
  {
    const { mov, tag } = EO, W = 1.6, H = 2.2, D = 1.4;
    // structure: panels, central tube, adapter ring
    tag(mov(box(0.04, H, D, M.panel), V(W / 2, 0, 0), V(1.1, 0, 0)), "structure", "Side panels (honeycomb)");
    tag(mov(box(0.04, H, D, M.panel), V(-W / 2, 0, 0), V(-1.1, 0, 0)), "structure", "Side panels (honeycomb)");
    tag(mov(box(W, H, 0.04, M.panel), V(0, 0, D / 2), V(0, 0, 1.1)), "structure", "Side panels (honeycomb)");
    tag(mov(box(W, H, 0.04, M.panel), V(0, 0, -D / 2), V(0, 0, -1.1)), "structure", "Side panels (honeycomb)");
    tag(mov(box(W, 0.04, D, M.panel), V(0, H / 2, 0), V(0, 1.0, 0)), "structure", "Top floor");
    tag(mov(box(W, 0.04, D, M.panel), V(0, -H / 2, 0), V(0, -0.45, 0)), "structure", "Bottom floor");
    const tube = cyl(0.36, 0.36, H - 0.1, M.alu, 40, true); tube.material = M.alu.clone(); tube.material.side = THREE.DoubleSide;
    tag(mov(tube, V(0, 0, 0), V(0, 0.3, 0)), "structure", "Central tube");
    const ring = cyl(0.46, 0.5, 0.14, M.alu, 48, true); ring.material = tube.material;
    tag(mov(ring, V(0, H / 2 + 0.09, 0), V(0, 1.7, 0)), "structure", "Adapter ring (bolts to the rocket)");
    // thermal: MLI blankets, radiator, heaters
    const mli = (w, hh, d, home, dir) => { const m = box(w, hh, d, M.gold); tag(mov(m, home, dir), "thermal", "Multi-layer insulation (MLI)"); };
    mli(0.012, H - 0.04, D - 0.04, V(W / 2 + 0.03, 0, 0), V(1.7, 0, 0));
    mli(0.012, H - 0.04, D - 0.04, V(-W / 2 - 0.03, 0, 0), V(-1.7, 0, 0));
    mli(W - 0.04, H - 0.04, 0.012, V(0, 0, D / 2 + 0.03), V(0, 0, 1.7));
    mli(W - 0.04, 0.012, D - 0.04, V(0, H / 2 + 0.03, 0), V(0, 1.35, 0));
    const rad = box(W - 0.1, H - 0.2, 0.015, M.osr); M.osr.map.repeat.set(2, 3);
    tag(mov(rad, V(0, 0, -D / 2 - 0.03), V(0, 0, -1.7)), "thermal", "Radiator (mirror tiles)");
    for (const [y, z] of [[0.45, 0.25], [-0.35, -0.25]]) tag(mov(box(0.006, 0.45, 0.12, M.heater), V(W / 2 - 0.035, y, z), V(0.6, 0, 0)), "thermal", "Heaters");
    // power: wing, battery, PCDU
    const wing = new THREE.Group();
    const yoke = new THREE.Group();
    for (const z of [-0.35, 0.35]) { const a = cyl(0.02, 0.02, 0.9, M.alu, 10); a.rotation.z = Math.PI / 2; a.position.set(0.45, 0, z * 0.6); yoke.add(a); }
    tag(yoke, "power", "Solar wing", false);
    wing.add(yoke);
    const panelMats = [M.back, M.back, M.cells, M.back, M.back, M.back];
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 1.25), panelMats);
      p.position.set(0.9 + 0.58 + k * 1.16, 0, 0);
      tag(p, "power", "Solar wing");
      wing.add(p);
      if (k < 2) { const hg = cyl(0.025, 0.025, 1.0, M.ti, 12); hg.rotation.x = Math.PI / 2; hg.position.set(0.9 + 1.16 + k * 1.16 - 0.03, 0, 0); tag(hg, "mech", "Hinges"); wing.add(hg); }
    }
    wing.rotation.x = 0.55;
    mov(wing, V(W / 2 + 0.1, 0.35, 0), V(1.5, 0, 0));
    const sadm = cyl(0.1, 0.1, 0.22, M.ti, 24); sadm.rotation.z = Math.PI / 2;
    tag(mov(sadm, V(W / 2 + 0.13, 0.35, 0), V(1.05, 0, 0)), "mech", "Solar array drive");
    for (const [y, z] of [[0.85, 0.5], [0.85, -0.5], [-0.6, 0.5], [-0.6, -0.5]]) tag(mov(box(0.06, 0.08, 0.08, M.ti), V(W / 2 + 0.06, y, z), V(1.3, 0, 0)), "mech", "Hold-downs (release at launch)");
    const batt = new THREE.Group(); batt.add(box(0.36, 0.3, 0.42, M.dark));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const c = cyl(0.04, 0.04, 0.04, M.ti, 12); c.position.set(-0.11 + i * 0.11, 0.17, -0.15 + j * 0.1); batt.add(c); }
    tag(mov(batt, V(0.48, -0.6, 0.3), V(0.6, 0, 0.15)), "power", "Battery");
    tag(mov(finned(0.34, 0.26, 0.3, M.alu), V(0.48, 0.45, -0.3), V(0.6, 0, -0.15)), "power", "Power control unit (PCDU)");
    // ADCS
    for (const [y, z, rx, rz] of [[0.35, 0.3, 0.5, 0.4], [0.35, -0.3, -0.5, 0.4], [-0.25, 0.3, 0.5, -0.4], [-0.25, -0.3, -0.5, -0.4]]) {
      const wgrp = new THREE.Group(); const w = cyl(0.14, 0.14, 0.07, M.ti, 32); w.rotation.z = Math.PI / 2; wgrp.add(w);
      const hub = cyl(0.05, 0.05, 0.09, M.dark, 16); hub.rotation.z = Math.PI / 2; wgrp.add(hub);
      wgrp.rotation.set(rx, 0, rz);
      tag(mov(wgrp, V(-0.5, y, z), V(-0.62, 0, 0)), "adcs", "Reaction wheels");
    }
    for (const [axis, pos] of [["x", V(0, 0.75, 0.52)], ["y", V(-0.55, -0.1, 0.55)], ["z", V(0.55, -0.15, 0.38)]]) {
      const rod = new THREE.Group(); const c = cyl(0.025, 0.025, 0.5, M.copper, 12); rod.add(c);
      if (axis === "x") rod.rotation.z = Math.PI / 2; if (axis === "z") rod.rotation.x = Math.PI / 2;
      tag(mov(rod, pos, V(0, 0, 0.62)), "adcs", "Magnetorquers");
    }
    tag(mov(box(0.18, 0.12, 0.16, M.dark), V(-0.45, -0.7, -0.3), V(-0.62, 0, 0)), "adcs", "Gyros");
    for (const x of [-0.45, -0.1]) {
      const tr = new THREE.Group(); tr.add(cyl(0.07, 0.07, 0.14, M.dark, 20));
      const baf = cyl(0.11, 0.07, 0.2, M.black, 24, true); baf.material = M.black.clone(); baf.material.side = THREE.DoubleSide; baf.position.y = 0.17; tr.add(baf);
      tr.rotation.set(-0.5, 0, x < -0.2 ? 0.3 : -0.2);
      tag(mov(tr, V(x, H / 2 + 0.12, -0.45), V(0, 1.3, -0.15)), "adcs", "Star trackers");
    }
    for (const x of [-0.65, 0.65]) tag(mov(box(0.07, 0.03, 0.07, M.dark), V(x, 0.95, D / 2 + 0.05), V(0, 0, 1.75)), "adcs", "Sun sensors");
    // propulsion
    tag(mov(new THREE.Mesh(new THREE.SphereGeometry(0.32, 40, 28), M.ti), V(0, -0.25, 0), V(0, 0, 0)), "prop", "Fuel tank (hydrazine)");
    for (const [x, z] of [[0.68, 0.55], [-0.68, 0.55], [0.68, -0.55], [-0.68, -0.55]]) {
      const th = new THREE.Group(); const n = cyl(0.025, 0.06, 0.12, M.ti, 16); th.add(n);
      const v = cyl(0.03, 0.03, 0.06, M.dark, 12); v.position.y = 0.08; th.add(v);
      tag(mov(th, V(x, -H / 2 - 0.08, z), V(x * 0.4, -0.5, z * 0.4)), "prop", "Thrusters");
    }
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.55, 0), V(0.3, -0.9, 0.3), V(0.68, -H / 2 + 0.02, 0.55)]), 20, 0.012, 6), M.ti);
    tag(mov(pipe, V(0, 0, 0), V(0, -0.2, 0)), "prop", "Thrusters", false);
    // TT&C
    const helix = () => { const g = new THREE.Group(); const c = cyl(0.045, 0.045, 0.2, M.white, 16); g.add(c); const base = cyl(0.07, 0.07, 0.03, M.alu, 16); base.position.y = -0.1; g.add(base); return g; };
    tag(mov(helix(), V(0.55, H / 2 + 0.12, 0.45), V(0, 1.4, 0.1)), "ttc", "S-band antennas");
    const hb = helix(); hb.rotation.x = Math.PI; tag(mov(hb, V(-0.72, -H / 2 - 0.12, 0), V(-0.2, -0.9, 0)), "ttc", "S-band antennas");
    const horn = new THREE.Group(); const hn = cyl(0.13, 0.05, 0.2, M.alu, 4, true); hn.material = M.alu.clone(); hn.material.side = THREE.DoubleSide; hn.rotation.y = Math.PI / 4; horn.add(hn);
    const gim = cyl(0.06, 0.06, 0.08, M.dark, 16); gim.position.y = 0.13; horn.add(gim); horn.rotation.x = Math.PI;
    tag(mov(horn, V(0.72, -H / 2 - 0.15, 0), V(0.2, -1.0, 0)), "ttc", "X-band antenna (sends pictures down)");
    tag(mov(finned(0.3, 0.2, 0.22, M.alu), V(-0.3, 0.55, -0.45), V(0, 0, -0.62)), "ttc", "Transponder");
    // OBDH
    tag(mov(finned(0.32, 0.3, 0.22, M.alu), V(0.15, 0.05, -0.45), V(0, 0, -0.62)), "obdh", "Onboard computer");
    tag(mov(finned(0.3, 0.22, 0.22, M.dark), V(0.15, -0.5, -0.45), V(0, 0, -0.62)), "obdh", "Mass memory (stores pictures)");
    const harness = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.15, 0.2, -0.35), V(0.4, 0.4, -0.1), V(0.48, 0.3, 0.1), V(0.45, -0.45, 0.25), V(-0.3, -0.6, 0.0), V(-0.3, 0.4, -0.35)]), 60, 0.018, 6), M.wire);
    tag(mov(harness, V(0, 0, 0), V(0, 0, 0)), "obdh", "Harness and data bus");
    // payload
    const pl = new THREE.Group();
    const body = box(1.0, 0.55, 0.95, M.dark); pl.add(body);
    const cover = box(1.02, 0.02, 0.97, M.goldPlain); cover.position.y = 0.285; pl.add(cover);
    const barrel = cyl(0.24, 0.24, 0.34, M.alu, 40, true); barrel.material = M.alu.clone(); barrel.material.side = THREE.DoubleSide; barrel.position.set(0.1, -0.43, 0); pl.add(barrel);
    const ap = new THREE.Mesh(new THREE.CircleGeometry(0.235, 40), M.lens); ap.rotation.x = Math.PI / 2; ap.position.set(0.1, -0.5, 0); pl.add(ap);
    const fp = box(0.3, 0.2, 0.3, M.alu); fp.position.set(-0.28, 0.0, 0.48); pl.add(fp);
    tag(mov(pl, V(0, -H / 2 - 0.3, -0.05), V(0, -1.4, 0)), "payload", "Multispectral camera");
  }

  /* ---------- the 3U CubeSat (units: decimetres, so it shows at a useful size) ---------- */
  const CS = makeModel();
  {
    const { mov, tag } = CS, L = 3.4, Wd = 1.0;
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tag(mov(box(0.085, L, 0.085, M.alu), V(x * 0.4575, 0, z * 0.4575), V(x * 1.1, 0, z * 1.1)), "structure", "Frame rails");
    for (const s of [1, -1]) tag(mov(box(Wd, 0.06, Wd, M.alu), V(0, s * (L / 2 - 0.03), 0), V(0, s * (s > 0 ? 1.6 : 2.0), 0)), "structure", "End plates");
    const sideMats = (axis) => { const m = Array(6).fill(M.back); m[axis] = M.cellsCube; return m; };
    for (const [x, z, face] of [[1, 0, 0], [-1, 0, 1], [0, 1, 4], [0, -1, 5]]) {
      const g = new THREE.Group();
      const p = new THREE.Mesh(new THREE.BoxGeometry(x ? 0.02 : 0.86, L - 0.2, x ? 0.86 : 0.02), sideMats(face));
      tag(p, "power", "Solar cells"); g.add(p);
      const ss = box(x ? 0.012 : 0.1, 0.1, x ? 0.1 : 0.012, M.dark); ss.position.set(x * 0.012, L / 2 - 0.3, z * 0.012); tag(ss, "adcs", "Sun sensors"); g.add(ss);
      mov(g, V(x * 0.505, 0, z * 0.505), V(x * 2.4, 0, z * 2.4));
    }
    const board = (seed, y, sub, name, extra) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.016, 0.88), new THREE.MeshStandardMaterial({ map: pcbTex(seed), metalness: 0.2, roughness: 0.6 }));
      g.add(b); if (extra) extra(g);
      tag(g, sub, name);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const s = cyl(0.015, 0.015, 0.4, M.ti, 8); s.position.set(x * 0.38, -0.2, z * 0.38); g.add(s); s.userData = {}; tag(s, "structure", "Frame rails", false); }
      mov(g, V(0, y, 0), V(0, y * 1.1, 0));
    };
    board(11, 1.2, "ttc", "UHF radio board", (g) => { const c = box(0.3, 0.06, 0.2, M.alu); c.position.set(0.1, 0.04, 0.1); g.add(c); });
    board(12, 0.78, "obdh", "Onboard computer board");
    board(13, 0.35, "power", "EPS board", (g) => { for (let k = 0; k < 3; k++) { const c = box(0.12, 0.05, 0.12, M.dark); c.position.set(-0.25 + k * 0.25, 0.035, -0.2); g.add(c); } });
    board(14, -0.1, "power", "Battery pack", (g) => {
      for (let k = 0; k < 4; k++) { const c = cyl(0.09, 0.09, 0.65, M.alu, 20); c.rotation.z = Math.PI / 2; c.position.set(0, 0.1, -0.3 + k * 0.2); g.add(c); }
      const ht = box(0.66, 0.006, 0.8, M.heater); ht.position.y = 0.2; tag(ht, "thermal", "Battery heater"); g.add(ht);
    });
    board(15, -0.55, "adcs", "ADCS board", (g) => {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 4), M.copper); coil.rotation.x = Math.PI / 2; coil.rotation.z = Math.PI / 4; coil.position.y = 0.03; tag(coil, "adcs", "Magnetorquer coils"); g.add(coil);
      const rod = cyl(0.03, 0.03, 0.6, M.copper, 10); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.06, 0.3); tag(rod, "adcs", "Magnetorquer coils"); g.add(rod);
      const wh = cyl(0.13, 0.13, 0.08, M.ti, 28); wh.position.set(0, 0.07, -0.18); tag(wh, "adcs", "Reaction wheel"); g.add(wh);
    });
    const cam = new THREE.Group();
    const cb = box(0.55, 0.45, 0.55, M.dark); cam.add(cb);
    const lb = cyl(0.16, 0.18, 0.35, M.black, 28); lb.position.y = -0.38; cam.add(lb);
    const le = new THREE.Mesh(new THREE.CircleGeometry(0.13, 28), M.lens); le.rotation.x = Math.PI / 2; le.position.y = -0.56; cam.add(le);
    tag(mov(cam, V(0, -1.2, 0), V(0, -1.6, 0)), "payload", "Camera");
    const dep = new THREE.Group();
    const hs = box(0.92, 0.1, 0.92, M.dark); dep.add(hs);
    tag(dep, "mech", "Antenna deployer (burn wire)");
    for (let k = 0; k < 4; k++) {
      const a = box(1.7, 0.004, 0.04, M.alu); const ang = (k * Math.PI) / 2;
      a.position.set(Math.cos(ang) * 1.3, 0, Math.sin(ang) * 1.3); a.rotation.y = -ang;
      tag(a, "ttc", "Tape antennas"); dep.add(a);
    }
    mov(dep, V(0, L / 2 + 0.05, 0), V(0, 2.3, 0));
  }
  CS.group.visible = false;

  /* ---------- selection, picking, labels ---------- */
  let model = EO, kind = "eo", sel = "all", explode = 0, goal = 0.45;
  const allPins = [];
  for (const [mdl, k] of [[EO, "eo"], [CS, "cube"]]) for (const p of mdl.pins) {
    const v = new THREE.Vector3();
    p.pin = st.pin(p.name, (out) => { p.mesh.getWorldPosition(v); return out.copy(v); });
    p.kind = k; allPins.push(p);
  }
  function paint() {
    for (const m of model.meshes) m.material = sel === "all" ? m.userData.mat : m.userData.sub === sel ? hiMat(m) : ghost;
    for (const p of allPins) p.pin.show = p.kind === kind && sel !== "all" && p.sub === sel;
    const [title, text] = INFO[kind][sel];
    card.innerHTML = "";
    card.append(h("span", { class: "k", text: sel === "all" ? (kind === "eo" ? "Earth-observation satellite" : "3U CubeSat") : "Subsystem" }), h("b", { text: title }), h("span", { text }));
    if (sel !== "all") {
      const names = [...new Set(model.meshes.filter((m) => m.userData.sub === sel).map((m) => m.userData.name))];
      if (names.length) card.append(h("span", { class: "small muted", text: "Parts: " + names.join(", ") }));
    }
  }
  /* selected parts keep their real look with a warm glow */
  const hiMats = [], warm = new THREE.Color(0xff7a45);
  const glow = (mat) => { const c = mat.clone(); c.emissive = warm.clone(); c.emissiveIntensity = 0.45; hiMats.push(c); return c; };
  function hiMat(m) {
    if (!m.userData.hi) m.userData.hi = Array.isArray(m.userData.mat) ? m.userData.mat.map(glow) : glow(m.userData.mat);
    return m.userData.hi;
  }
  function select(v) { sel = v; subs.set(v); paint(); }
  function setModel(v) {
    kind = v; model = v === "eo" ? EO : CS;
    EO.group.visible = v === "eo"; CS.group.visible = v === "cube";
    subs.btns[SUBS.findIndex(([k]) => k === "prop")].title = v === "cube" ? "Most CubeSats have none" : "";
    st.lookTo({ theta: 0.75, phi: v === "eo" ? 1.15 : 1.3, dist: v === "eo" ? 7.6 : 12, target: v === "eo" ? V(1.3, -0.3, 0) : V(0, 0, 0) });
    st.setHome({ dist: v === "eo" ? 7.6 : 12, theta: 0.75, phi: v === "eo" ? 1.15 : 1.3, target: v === "eo" ? V(1.3, -0.3, 0) : V(0, 0, 0) });
    select("all");
  }
  function pick(ndc) {
    const hits = st.raycast(ndc, model.meshes.filter((m) => m.visible));
    const hit = hits.find((x) => x.object.material !== ghost) || hits[0];
    if (!hit) { if (sel !== "all") select("all"); return; }
    const { sub, name } = hit.object.userData;
    select(sub);
    card.firstChild.textContent = "You clicked: " + name;
  }
  slider.addEventListener("input", () => { goal = slider.value / 100; });

  st.onTheme((p) => { warm.copy(p.warm); for (const c of hiMats) c.emissive.copy(p.warm); ghost.color.copy(p.ink); ghost.opacity = p.dark ? 0.08 : 0.07; ghostEdge.color.copy(p.ink); });

  st.onFrame((dt) => {
    explode += (goal - explode) * Math.min(1, dt * 5);
    for (const m of [EO, CS]) for (const { obj, home, dir } of m.parts) obj.position.copy(home).addScaledVector(dir, explode);
  });

  // a gentle opening: start assembled, then come apart once it is on screen
  explode = 0;
  setModel("eo");
  return st;
}
