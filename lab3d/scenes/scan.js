/* RS 2.4: how a sensor builds an image. A satellite flies over a strip of farmland; the strip below
   the 3D view is what it has recorded so far. Whiskbroom sweeps a few detectors across with a mirror
   (both ways, like Landsat TM/ETM+), pushbroom records a whole row at once, frame takes snapshots.
   "SLC off" removes Landsat 7's scan-line corrector: each sweep is tilted by the satellite's own
   motion, so the sweeps zigzag and leave wedge-shaped gaps that widen towards the edges. */
import * as THREE from "three";
import { stage, h, choice, toggle, kpis, fmt, hex, mix } from "../core.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const COLS = 64, ROWS = 160, CELL = 0.125;           // image size; one image cell = 0.125 units of ground
const SWATH = COLS * CELL, LEN = ROWS * CELL;         // 8 × 20 units
const GW = 12, GL = 26, PX = 32;                      // ground plane and its texture resolution (px per unit)
const ALT = 5;                                        // not to scale
const D = 4;                                          // detector rows per whiskbroom sweep
const FRAME = 32;                                     // rows per frame snapshot
const START = LEN / 2;                                // image row 0 begins at z = +10, flying towards -z

function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* farmland, a river, roads, a town and forest, painted once */
function paintGround() {
  const W = GW * PX, H = GL * PX, cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), r = rng(7);
  g.fillStyle = "#6f8b3d"; g.fillRect(0, 0, W, H);
  const crops = ["#8aa04a", "#a7b45a", "#c9b46a", "#7c9a3c", "#5f7f34", "#b39b5c", "#94a856", "#d2c27e", "#6d8f45"];
  for (let y = 0; y < H; y += 22 + Math.floor(r() * 30)) {
    const rowH = 22 + Math.floor(r() * 34);
    for (let x = 0; x < W;) {
      const w = 26 + Math.floor(r() * 60);
      g.fillStyle = crops[Math.floor(r() * crops.length)];
      g.fillRect(x + 1, y + 1, w - 2, rowH - 2);
      if (r() < 0.5) { g.globalAlpha = 0.12; g.fillStyle = "#000"; for (let k = x + 3; k < x + w - 2; k += 4) g.fillRect(k, y + 1, 1, rowH - 2); g.globalAlpha = 1; }
      x += w;
    }
  }
  // forest patches
  for (let k = 0; k < 7; k++) {
    const cx = r() * W, cy = r() * H, rad = 30 + r() * 50;
    for (let n = 0; n < 260; n++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
      g.fillStyle = ["#2f5a2a", "#3b6a30", "#264d24"][n % 3];
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + r() * 4, 0, 7); g.fill();
    }
  }
  // a winding river
  g.strokeStyle = "#3b6f9e"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath();
  for (let y = 0; y <= H; y += 8) { const x = W * 0.5 + Math.sin(y / 90) * 90 + Math.sin(y / 37) * 22; y === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke(); g.strokeStyle = "#5b8fbf"; g.lineWidth = 5; g.stroke();
  // roads
  g.strokeStyle = "#d8d2c4"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, H * 0.3); g.bezierCurveTo(W * 0.3, H * 0.28, W * 0.6, H * 0.36, W, H * 0.33); g.stroke();
  g.beginPath(); g.moveTo(W * 0.22, 0); g.lineTo(W * 0.26, H); g.stroke();
  // a small town
  const tx = W * 0.62, ty = H * 0.62;
  g.fillStyle = "#9a948a"; g.fillRect(tx - 70, ty - 60, 140, 120);
  for (let k = 0; k < 60; k++) { g.fillStyle = ["#c75b3f", "#b0aaa0", "#7d7770", "#e0ddd5"][k % 4]; g.fillRect(tx - 66 + (k % 10) * 13, ty - 56 + Math.floor(k / 10) * 19, 10, 14); }
  return cv;
}

export default function mount(root) {
  root.innerHTML = "";
  const mode = choice([
    { value: "whisk", label: "Whiskbroom", title: "Across-track: a mirror sweeps a few detectors side to side" },
    { value: "push", label: "Pushbroom", title: "Along-track: a line of detectors records a whole row at once" },
    { value: "frame", label: "Frame", title: "A whole 2D picture at once, like a phone camera" },
  ], "whisk", (v) => setMode(v));
  const slc = toggle("Landsat 7 after May 2003 (no scan-line corrector)", false, (on) => { slcOff = on; restart(); }, "The corrector straightened each sweep; without it the sweeps zigzag");
  const viewEl = h("div", { class: "l3-box" });
  const imgCv = h("canvas", { width: ROWS, height: COLS, "aria-label": "The image recorded so far" });
  const imgBox = h("div", { class: "l3-img" }, [h("span", { class: "k", text: "What the sensor has recorded (flying left to right)" }), imgCv]);
  const playBtn = h("button", { type: "button", class: "btn sm", text: "Pause" });
  const speed = choice([{ value: 0.5, label: "Slow" }, { value: 1, label: "Normal" }, { value: 2.5, label: "Fast" }], 1, (v) => { rate = v; });
  const again = h("button", { type: "button", class: "btn sm", text: "Start again" });
  const K = kpis([["det", "Detectors"], ["move", "Moving parts"], ["dwell", "Time on each pixel"], ["got", "Ground recorded"]]);
  const msg = h("div", { class: "msg", "aria-live": "polite" });
  root.append(mode.el, viewEl, imgBox, h("div", { class: "row" }, [playBtn, speed.el, again, slc.el]), K.el, msg);

  const st = stage(viewEl, { dist: 17, theta: 0.75, phi: 1.08, minDist: 6, maxDist: 40, target: new THREE.Vector3(0, 2.4, START), label: "A satellite scanning the ground below it" });
  const { scene } = st;
  const pmrem = new THREE.PMREMGenerator(st.renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556644, 1.3));
  const sunL = new THREE.DirectionalLight(0xffffff, 2.2); sunL.position.set(6, 10, 4); scene.add(sunL);

  // ground and the cell colours the sensor will record
  const groundCv = paintGround();
  const gTex = new THREE.CanvasTexture(groundCv); gTex.colorSpace = THREE.SRGBColorSpace; gTex.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GL), new THREE.MeshStandardMaterial({ map: gTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const gd = groundCv.getContext("2d").getImageData(0, 0, groundCv.width, groundCv.height).data;
  const truth = new Uint8ClampedArray(COLS * ROWS * 4);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    // cell centre in ground-texture pixels (x across, y along from the far end)
    const x0 = Math.round((c * CELL - SWATH / 2 + GW / 2) * PX), y0 = Math.round((START - (r + 1) * CELL + GL / 2) * PX); // canvas row 0 is the far (-z) end
    let R = 0, G = 0, B = 0, n = 0;
    for (let y = y0; y < y0 + CELL * PX; y++) for (let x = x0; x < x0 + CELL * PX; x++) { const i = (y * groundCv.width + x) * 4; R += gd[i]; G += gd[i + 1]; B += gd[i + 2]; n++; }
    const k = (r * COLS + c) * 4; truth[k] = R / n; truth[k + 1] = G / n; truth[k + 2] = B / n; truth[k + 3] = 255;
  }

  // paint layer over the swath: dark where the ground went by unrecorded, bright where the sensor looks now
  const ovCv = h("canvas", { width: COLS, height: ROWS }), ovG = ovCv.getContext("2d"), ovImg = ovG.createImageData(COLS, ROWS);
  const ovTex = new THREE.CanvasTexture(ovCv); ovTex.magFilter = THREE.NearestFilter; ovTex.minFilter = THREE.LinearFilter; ovTex.colorSpace = THREE.SRGBColorSpace;
  const ov = new THREE.Mesh(new THREE.PlaneGeometry(SWATH, LEN), new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, depthWrite: false }));
  ov.rotation.x = -Math.PI / 2; ov.position.y = 0.01;
  scene.add(ov);
  const edgeMat = new THREE.LineDashedMaterial({ dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.9 });
  for (const x of [-SWATH / 2, SWATH / 2]) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0.02, START), new THREE.Vector3(x, 0.02, -START)]), edgeMat);
    l.computeLineDistances(); scene.add(l);
  }

  // the satellite: bus in gold foil, one solar wing, and an instrument that changes with the mode
  const sat = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.32 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.7, roughness: 0.35 });
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x1d3f8f, metalness: 0.4, roughness: 0.25, emissive: 0x08183a, emissiveIntensity: 0.5 });
  for (const m of [gold, alu, cellMat]) { m.envMap = env; m.envMapIntensity = 1.2; }
  const bus = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.6), gold); sat.add(bus);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.05, 1.2), cellMat); wing.position.set(2.7, 0.2, 0); sat.add(wing);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), alu); arm.rotation.z = Math.PI / 2; arm.position.set(0.85, 0.2, 0); sat.add(arm);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), alu); ant.position.set(-0.4, 0.95, 0.5); sat.add(ant);
  const mirrorPivot = new THREE.Group(); mirrorPivot.position.y = -0.75; sat.add(mirrorPivot);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.7), new THREE.MeshStandardMaterial({ color: 0xeeeeee, metalness: 1, roughness: 0.08 }));
  mirrorPivot.add(mirror);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.22), alu); slit.position.y = -0.62; sat.add(slit);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.35, 24), alu); lens.position.y = -0.72; sat.add(lens);
  sat.position.set(0, ALT, START);
  scene.add(sat);

  // the beam from the instrument to what it sees right now
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18 * 3), 3));
  const beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.frustumCulled = false; scene.add(beam);
  const footMat = new THREE.LineBasicMaterial({ transparent: true });
  const foot = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([0, 0, 0, 0].map(() => new THREE.Vector3())), footMat);
  foot.frustumCulled = false; scene.add(foot);

  let C = {};
  st.onTheme((p) => { C = { warm: p.warm, ink: p.ink }; beamMat.color.copy(p.warm); footMat.color.copy(p.warm); edgeMat.color.copy(p.ink); });

  // recording state
  const got = new Uint8Array(COLS * ROWS);
  const img = imgCv.getContext("2d"), imgData = img.createImageData(ROWS, COLS);
  let M = "whisk", slcOff = false, playing = true, rate = 1, rows = 0, lastK = -1, lastC = 0, lastFrame = -1, flash = 0, endWait = 0, uiT = 0;
  const rowRate = 6; // image rows per second at normal speed

  function record(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    const i = r * COLS + c;
    if (got[i]) return;
    got[i] = 1;
    // the image strip is drawn with flight going left to right: x = row, y = column
    const k = (c * ROWS + r) * 4, t = i * 4;
    imgData.data[k] = truth[t]; imgData.data[k + 1] = truth[t + 1]; imgData.data[k + 2] = truth[t + 2]; imgData.data[k + 3] = 255;
  }
  /* which rows one whiskbroom sweep covers at column c */
  function sweepRows(k, c) {
    const u = (c - (COLS - 1) / 2) / ((COLS - 1) / 2);   // -1 left edge … +1 right edge
    const tilt = slcOff ? (k % 2 ? -1 : 1) * u * (D / 2) : 0;
    const base = Math.round(k * D + tilt);
    return [base, base + D];
  }

  function restart() {
    rows = 0; lastK = -1; lastC = 0; lastFrame = -1; flash = 0; endWait = 0;
    got.fill(0); imgData.data.fill(0); img.putImageData(imgData, 0, 0);
  }
  const INFO = {
    whisk: { det: "4 per band", move: "Scan mirror", dwell: "Short", say: "Whiskbroom: the mirror swings the detectors' view across the swath, one pixel after another, both ways. Four detectors record four rows per sweep." },
    push: { det: "64, in a line", move: "None", dwell: "16× longer", say: "Pushbroom: a line of detectors as wide as the swath records a whole row at once; the satellite's motion adds the next row. No moving parts, and each detector stares at its spot 16 times longer." },
    frame: { det: "64 × 64", move: "None", dwell: "Whole frame", say: "Frame imaging: the whole area is captured in one snapshot, like a phone camera. Snapshots overlap a little so nothing is missed." },
  };
  function setMode(v) {
    M = v;
    mirrorPivot.visible = v === "whisk"; slit.visible = v === "push"; lens.visible = v === "frame";
    slc.el.hidden = v !== "whisk";
    if (v !== "whisk" && slcOff) { slcOff = false; slc.set(false); }
    const I = INFO[v];
    K.set("det", I.det); K.set("move", I.move); K.set("dwell", I.dwell);
    msg.textContent = I.say;
    restart();
  }
  playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; });
  again.addEventListener("click", restart);

  // footprint rectangle on the ground in image-cell coordinates → beam geometry
  const P = (c, r) => new THREE.Vector3(c * CELL - SWATH / 2, 0.03, START - r * CELL);
  const apex = new THREE.Vector3();
  function setFoot(c0, c1, r0, r1, show = true) {
    beam.visible = foot.visible = show;
    if (!show) return;
    const a = P(c0, r0), b = P(c1, r0), c = P(c1, r1), d = P(c0, r1);
    apex.copy(sat.position).add(new THREE.Vector3(0, -0.75, 0));
    const tri = [apex, a, b, apex, b, c, apex, c, d, apex, d, a, a, b, c, a, c, d];
    const arr = beamGeo.attributes.position.array;
    tri.forEach((v, i) => { arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; });
    beamGeo.attributes.position.needsUpdate = true;
    foot.geometry.setFromPoints([a, b, c, d]);
  }

  st.onFrame((dt) => {
    if (playing) {
      if (rows >= ROWS + D) {
        endWait += dt;
        if (endWait > 2) restart();
      } else rows += dt * rowRate * rate;
    }
    const k = Math.floor(rows / D), p = rows / D - k;
    if (M === "push") {
      for (let r = 0; r < Math.min(ROWS, Math.floor(rows)); r++) if (!got[r * COLS]) for (let c = 0; c < COLS; c++) record(r, c);
      const r = Math.floor(rows);
      setFoot(0, COLS, r, r + 1, r < ROWS);
    } else if (M === "whisk") {
      // sweep k goes left→right when even, right→left when odd
      const col = (kk, pp) => Math.min(COLS - 1, Math.floor((kk % 2 ? 1 - pp : pp) * COLS));
      if (k !== lastK) {
        if (lastK >= 0) { // finish the previous sweep
          const end = lastK % 2 ? 0 : COLS - 1;
          for (let c = Math.min(lastC, end); c <= Math.max(lastC, end); c++) { const [r0, r1] = sweepRows(lastK, c); for (let r = r0; r < r1; r++) record(r, c); }
        }
        lastK = k; lastC = k % 2 ? COLS - 1 : 0;
      }
      const cNow = col(k, p);
      for (let c = Math.min(lastC, cNow); c <= Math.max(lastC, cNow); c++) { const [r0, r1] = sweepRows(k, c); for (let r = r0; r < r1; r++) record(r, c); }
      lastC = cNow;
      const [r0, r1] = sweepRows(k, cNow);
      setFoot(cNow, cNow + 1, r0, r1, k * D < ROWS);
      mirrorPivot.rotation.z = ((k % 2 ? 1 - p : p) - 0.5) * 0.9;
    } else {
      const f = Math.floor(rows / FRAME);
      if (f !== lastFrame && rows >= f * FRAME + FRAME / 2 - 0.01) {
        lastFrame = f; flash = 0.35;
        for (let r = f * FRAME - 2; r < f * FRAME + FRAME + 2; r++) for (let c = 0; c < COLS; c++) record(r, c);
      }
      flash = Math.max(0, flash - dt);
      const r0 = lastFrame * FRAME - 2;
      setFoot(0, COLS, r0, r0 + FRAME + 4, flash > 0 && lastFrame >= 0);
      beamMat.opacity = 0.12 + flash;
    }
    if (M !== "frame") beamMat.opacity = 0.22;

    // satellite flies over the row it is recording; the camera follows
    sat.position.z = START - Math.min(rows, ROWS) * CELL;
    st.view.target.z += (sat.position.z - st.view.target.z) * Math.min(1, dt * 3);

    // overlay: cells already flown past but never recorded show as dark gaps
    const lag = M === "frame" ? FRAME / 2 + 3 : D + 1; // rows not yet due to be recorded
    const o = ovImg.data, done = Math.floor(rows) - lag;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 4, gap = r < done && !got[r * COLS + c];
      o[i] = 0; o[i + 1] = 0; o[i + 2] = 0; o[i + 3] = gap ? 170 : 0;
    }
    // the overlay texture's top row is the far end (-z): flip rows
    const flipped = ovG.createImageData(COLS, ROWS);
    for (let r = 0; r < ROWS; r++) flipped.data.set(o.subarray(r * COLS * 4, (r + 1) * COLS * 4), (ROWS - 1 - r) * COLS * 4);
    ovG.putImageData(flipped, 0, 0); ovTex.needsUpdate = true;
    img.putImageData(imgData, 0, 0);

    uiT += dt;
    if (uiT > 0.25) {
      uiT = 0;
      const passed = Math.max(0, Math.min(ROWS, Math.floor(rows) - lag));
      let have = 0; for (let i = 0; i < passed * COLS; i++) have += got[i];
      K.set("got", passed ? fmt((have / (passed * COLS)) * 100, 0) + "%" : "–");
      if (M === "whisk" && slcOff && passed > 20) msg.textContent = `Without the corrector each sweep is tilted by the satellite's own motion, so the sweeps zigzag. The middle is still complete, but wedges towards the edges are never seen: about ${fmt(100 - (have / (passed * COLS)) * 100, 0)}% of the image is missing here (about 22% on the real Landsat 7).`;
    }
  });

  setMode("whisk");
  return st;
}
