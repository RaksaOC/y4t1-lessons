/* The Earth for the orbit labs: a globe coloured from the page's theme with real coastlines
   (Natural Earth, public domain), day and night from a sun direction, a faint grid of latitude and
   longitude, a thin atmosphere, and an optional paint layer for swath coverage. */
import * as THREE from "three";
import { mix, dotTexture } from "./core.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { fromLatLon } from "./orbit.js";

const LAND_URL = new URL("assets/3d/land.png", document.baseURI).href; // lesson pages sit at the site root

export function makeEarth(st, o = {}) {
  const { scene } = st;
  const fixed = new THREE.Group(); // turns with the Earth: anything stuck to the ground goes in here
  scene.add(fixed);

  const tex = new THREE.TextureLoader().load(LAND_URL, () => { tex.needsUpdate = true; });
  tex.anisotropy = Math.min(8, st.renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.NoColorSpace;

  const uni = {
    land: { value: tex }, sun: { value: new THREE.Vector3(1, 0, 0) }, camPos: { value: new THREE.Vector3() },
    sea: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, night: { value: new THREE.Color() },
    rim: { value: new THREE.Color() }, nightMix: { value: 0.6 }, dayNight: { value: o.dayNight === false ? 0 : 1 },
  };
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D land; uniform vec3 sun, camPos, sea, ground, night, rim; uniform float nightMix, dayNight;
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){
          float l = texture2D(land, vUv).r;
          vec3 n = normalize(vN);
          float d = dot(n, sun);
          float day = mix(1.0, smoothstep(-0.06, 0.10, d), dayNight);
          vec3 base = mix(sea, ground, l);
          vec3 c = mix(mix(base, night, nightMix), base * mix(1.0, 0.84 + 0.16 * clamp(d, 0.0, 1.0), dayNight), day);
          float f = pow(1.0 - clamp(dot(n, normalize(camPos - vP)), 0.0, 1.0), 3.0);
          c = mix(c, rim, f * mix(0.12, 0.55, day));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  fixed.add(globe);
  st.spheres.push({ center: new THREE.Vector3(), r: 1 });

  // latitude and longitude lines every 30°, the equator a little stronger
  const gridMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false });
  const eqMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
  const grid = new THREE.Group();
  const ring = (pts, mat) => grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  for (let lat = -60; lat <= 60; lat += 30) {
    const pts = [];
    for (let k = 0; k <= 180; k++) pts.push(fromLatLon((lat * Math.PI) / 180, (k / 180) * 2 * Math.PI, 1.0015));
    ring(pts, lat === 0 ? eqMat : gridMat);
  }
  for (let lon = 0; lon < 360; lon += 30) {
    const pts = [];
    for (let k = 0; k <= 90; k++) pts.push(fromLatLon(-Math.PI / 2 + (k / 90) * Math.PI, (lon * Math.PI) / 180, 1.0015));
    ring(pts, gridMat);
  }
  if (o.grid !== false) fixed.add(grid);

  // thin atmosphere: a back-facing shell that glows at the edge
  const atmoUni = { glow: { value: new THREE.Color() }, strength: { value: 1 } };
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: atmoUni, side: THREE.BackSide, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 glow; uniform float strength; varying vec3 vN; varying vec3 vV;
        void main(){ float k = pow(clamp(0.72 + dot(vN, vV), 0.0, 1.0), 6.0) * strength; gl_FragColor = vec4(glow, k);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(atmo);

  // the Sun: a glow far away in its direction, and a light for any solid models
  const sunLight = new THREE.DirectionalLight(0xffffff, 2.4);
  scene.add(sunLight, new THREE.HemisphereLight(0xffffff, 0x404040, 0.7));
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), transparent: true, depthWrite: false, color: 0xffd27a }));
  sunSprite.scale.setScalar(o.sunSize || 1.4);
  scene.add(sunSprite);
  const sunDist = o.sunDist || 9;

  // faint stars, only on dark looks
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let k = 0; k < 900; k++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 30); sp.push(v.x, v.y, v.z); }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.35, map: dotTexture(), transparent: true, depthWrite: false, opacity: 0.55, color: 0xffffff }));
  scene.add(stars);

  st.onTheme((p) => {
    stars.visible = p.dark;
    uni.sea.value.copy(mix(mix(p.bg, p.ink, p.dark ? 0.09 : 0.07), p.cool, p.dark ? 0.10 : 0.08));
    uni.ground.value.copy(mix(p.bg, p.ink, p.dark ? 0.36 : 0.30));
    uni.night.value.copy(p.dark ? mix(p.bg, p.ink, 0.02) : mix(p.bg, p.ink, 0.62));
    uni.nightMix.value = p.dark ? 0.78 : 0.55;
    uni.rim.value.copy(mix(p.cool, p.ink, 0.25));
    atmoUni.glow.value.copy(p.cool);
    atmoUni.strength.value = p.dark ? 0.55 : 0.35;
    gridMat.color.copy(p.ink); eqMat.color.copy(p.ink);
    gridMat.opacity = p.dark ? 0.16 : 0.14; eqMat.opacity = p.dark ? 0.38 : 0.3;
  });

  const sun = new THREE.Vector3(1, 0, 0);
  const api = {
    fixed, globe, grid, sun, atmo, sunSprite,
    setSun(dir) {
      sun.copy(dir).normalize();
      uni.sun.value.copy(sun);
      sunLight.position.copy(sun).multiplyScalar(10);
      sunSprite.position.copy(sun).multiplyScalar(sunDist);
    },
    setTurn(angle) { fixed.rotation.y = angle; },
    setDayNight(on) { uni.dayNight.value = on ? 1 : 0; },
    /* is a point on the ground (inertial frame) in daylight? */
    sunlit: (p) => p.dot(sun) / p.length() > 0.02,
    /* paint layer in map coordinates, for swaths and footprints */
    overlay(W = 1024, H = 512) {
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const g = cv.getContext("2d", { willReadFrequently: false });
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.003, 128, 96), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      fixed.add(mesh);
      const small = document.createElement("canvas");
      small.width = 180; small.height = 90;
      const sg = small.getContext("2d", { willReadFrequently: true });
      let dirty = false;
      const o2 = {
        canvas: cv, ctx: g, tex: t, mesh,
        /* a footprint of radius `ang` (radians of arc) around lat, lon */
        dot(lat, lon, ang, style, alpha = 1, ctx = g) {
          const x = ((lon + Math.PI) / (2 * Math.PI)) * W, y = ((Math.PI / 2 - lat) / Math.PI) * H;
          const ry = (ang / Math.PI) * H, rx = Math.min(W / 2, ry / Math.max(0.04, Math.cos(lat)));
          const g = ctx;
          g.globalAlpha = alpha; g.fillStyle = style;
          for (const dx of [0, -W, W]) {
            if (x + dx + rx < 0 || x + dx - rx > W) continue;
            g.beginPath(); g.ellipse(x + dx, y, rx, ry, 0, 0, 2 * Math.PI); g.fill();
          }
          g.globalAlpha = 1;
          dirty = true;
        },
        layer() { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; },
        touch() { dirty = true; },
        clear() { g.clearRect(0, 0, W, H); dirty = true; },
        flush() { if (dirty) { t.needsUpdate = true; dirty = false; } },
        /* share of the Earth's surface painted, area-weighted */
        covered() {
          sg.clearRect(0, 0, 180, 90); sg.drawImage(cv, 0, 0, 180, 90);
          const d = sg.getImageData(0, 0, 180, 90).data;
          let got = 0, all = 0;
          for (let y = 0; y < 90; y++) {
            const wgt = Math.cos(((y + 0.5) / 90 - 0.5) * Math.PI);
            for (let x = 0; x < 180; x++) { all += wgt; if (d[(y * 180 + x) * 4 + 3] > 20) got += wgt; }
          }
          return got / all;
        },
      };
      return o2;
    },
    update() { uni.camPos.value.copy(st.camera.position); },
  };
  api.setSun(sun);
  st.onFrame(() => api.update());
  return api;
}

/* A small but detailed satellite: bus wrapped in gold foil, a solar wing with cells, an antenna and an
   instrument. Points its instrument (local -Y) at the Earth when `aim` is called. */
export function miniSat(scale = 0.05, opts = {}) {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.35 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.6, roughness: 0.4 });
  const cells = new THREE.MeshStandardMaterial({ color: 0x1d3f8f, metalness: 0.4, roughness: 0.3, emissive: 0x0a1a40, emissiveIntensity: 0.4 });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, 1), gold);
  g.add(bus);
  const wing = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.9), cells);
  panel.position.x = 1.9;
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), silver);
  yoke.rotation.z = Math.PI / 2; yoke.position.x = 0.75;
  wing.add(panel, yoke);
  if (opts.twoWings) { const w2 = wing.clone(); w2.rotation.y = Math.PI; g.add(w2); }
  g.add(wing);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.4, 20), silver);
  lens.position.y = -0.75;
  g.add(lens);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3), silver);
  dish.material.side = THREE.DoubleSide;
  dish.position.set(0, 0.75, 0.2); dish.rotation.x = Math.PI;
  g.add(dish);
  g.scale.setScalar(scale);
  const up = new THREE.Vector3(), m = new THREE.Matrix4(), fwd = new THREE.Vector3();
  g.userData.aim = (pos, vel) => {
    up.copy(pos).normalize(); // local +Y away from Earth, so the lens (-Y) looks down
    fwd.copy(vel).projectOnPlane(up).normalize();
    const x = new THREE.Vector3().crossVectors(up, fwd).normalize();
    m.makeBasis(x, up, fwd);
    g.quaternion.setFromRotationMatrix(m);
  };
  return g;
}

/* an orbit drawn as a thin tube, coloured point by point by `colorAt(point, next)` */
export function orbitTube(points, radius, colorAt, material) {
  const curve = new THREE.CatmullRomCurve3(points.slice(0, -1), true);
  const segs = Math.max(64, points.length), radial = 6;
  const geo = new THREE.TubeGeometry(curve, segs, radius, radial, true);
  const cols = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i <= segs; i++) {
    const p = curve.getPointAt((i % segs) / segs), q = curve.getPointAt(((i + 1) % segs) / segs);
    const c = colorAt(p, q);
    for (let j = 0; j <= radial; j++) { const k = (i * (radial + 1) + j) * 3; cols[k] = c.r; cols[k + 1] = c.g; cols[k + 2] = c.b; }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, material || new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
}

/* an orbit as a crisp line of constant pixel width, coloured point by point by `colorAt(point, next)` */
export function orbitLine(st, points, width, colorAt, opacity = 1) {
  const pos = [], col = [];
  points.forEach((p, k) => {
    const q = points[(k + 1) % points.length];
    const c = colorAt(p, q);
    pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b);
  });
  const geo = new LineGeometry();
  geo.setPositions(pos); geo.setColors(col);
  const mat = st.trackRes(new LineMaterial({ color: 0xffffff, linewidth: width, vertexColors: true, transparent: opacity < 1, opacity, worldUnits: false }));
  const line = new Line2(geo, mat);
  line.computeLineDistances();
  return line;
}

/* a soft glow that marks a small object so it's easy to find */
export function halo(size, color, screen = false) {
  // screen = true keeps the same size on screen at any distance (size is then a fraction of the view height)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color, transparent: true, depthWrite: false, opacity: 0.9, sizeAttenuation: !screen }));
  s.scale.setScalar(size);
  return s;
}

/* a line whose points can be appended each frame (a ring buffer drawn in order) */
export function trail(max, material) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setDrawRange(0, 0);
  const line = new THREE.Line(geo, material);
  line.frustumCulled = false;
  let n = 0;
  return {
    line,
    push(p, c) {
      if (n === max) { pos.copyWithin(0, 3); col.copyWithin(0, 3); n--; }
      pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
      col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b;
      n++;
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
    clear() { n = 0; geo.setDrawRange(0, 0); },
    get size() { return n; },
  };
}
