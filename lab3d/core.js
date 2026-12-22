/* Shared stage for the lessons' 3D labs: renderer, camera with drag/zoom controls, theme colours read
   from the page's CSS tokens, HTML labels pinned to 3D points, and a render loop that only runs while
   the lab is on screen and the tab is visible. Every scene builds on this. */
import * as THREE from "three";

export const reduceMotion = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export { clamp };

/* ---------------------------------------------------------------- theme colours */
function col(v, fb) {
  const c = new THREE.Color();
  try { c.setStyle(v || fb); } catch { c.setStyle(fb); }
  return c;
}
export function palette() {
  const cs = getComputedStyle(document.documentElement);
  const g = (n, fb = "") => cs.getPropertyValue(n).trim() || fb;
  const bg = col(g("--bg"), "#ffffff"), ink = col(g("--ink"), "#000000");
  const lum = (c) => { const s = c.clone().convertLinearToSRGB(); return 0.2126 * s.r + 0.7152 * s.g + 0.0722 * s.b; };
  const dark = lum(bg) < 0.5;
  const accent = col(g("--accent") || g("--hi") || g("--fill"), dark ? "#ff5a4f" : "#d62f25");
  let cool = col(g("--link"), dark ? "#5aa9ff" : "#1f6fd1");
  // keep two clearly different colours even in black-and-white looks
  if (Math.abs(lum(cool) - lum(ink)) < 0.05 && cool.getHexString() === ink.getHexString()) cool = col(dark ? "#5aa9ff" : "#1f6fd1");
  const warm = accent.getHexString() === ink.getHexString() ? col(dark ? "#ff7a45" : "#d9480f") : accent;
  return {
    dark, bg, ink, warm, cool,
    muted: col(g("--muted"), dark ? "#b8b8b8" : "#3d3d3d"),
    line: col(g("--line"), dark ? "#363636" : "#d0d0d0"),
    surface: col(g("--surface-2"), dark ? "#1d1d1d" : "#f1f1f1"),
    ok: col(g("--ok"), "#2f9e44"),
    bad: col(g("--bad"), "#e03131"),
    css: (n, fb) => g(n, fb),
  };
}
/* blend two theme colours the way CSS would (in sRGB), not in linear light, which comes out too bright */
export const mix = (a, b, t) => a.clone().convertLinearToSRGB().lerp(b.clone().convertLinearToSRGB(), t).convertSRGBToLinear();
export const hex = (c) => "#" + c.getHexString();

/* ---------------------------------------------------------------- stage */
export function stage(host, o = {}) {
  host.classList.add("l3-view");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", o.label || "Interactive 3D model. Drag to turn it, use the + and − buttons to zoom.");
  host.appendChild(canvas);

  const labels = document.createElement("div");
  labels.className = "l3-labels";
  host.appendChild(labels);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov || 38, 1.6, o.near || 0.01, o.far || 1000);

  /* orbit controls: drag to turn, +/− buttons, ⌘/Ctrl + scroll or pinch-scroll to zoom, arrow keys */
  const view = {
    target: (o.target || new THREE.Vector3()).clone(),
    theta: o.theta ?? 0.6, phi: o.phi ?? 1.2, dist: o.dist ?? 4,
    minDist: o.minDist ?? 1.5, maxDist: o.maxDist ?? 40,
    vt: 0, vp: 0, auto: o.autoRotate ?? 0, // radians per second when idle
    goal: null,
  };
  let lastUser = -1e9;
  const touch = () => { lastUser = performance.now(); view.goal = null; };
  const place = () => {
    view.phi = clamp(view.phi, 0.08, Math.PI - 0.08);
    view.dist = clamp(view.dist, view.minDist, view.maxDist);
    const s = Math.sin(view.phi);
    camera.position.set(
      view.target.x + view.dist * s * Math.sin(view.theta),
      view.target.y + view.dist * Math.cos(view.phi),
      view.target.z + view.dist * s * Math.cos(view.theta));
    camera.lookAt(view.target);
  };
  let drag = null;
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    touch();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    const k = 2.4 / Math.max(240, canvas.clientWidth);
    view.vt = -dx * k; view.vp = -dy * k;
    view.theta += view.vt; view.phi += view.vp;
    touch();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const click = drag.moved < 6 && performance.now() - drag.t < 500;
    drag = null;
    if (click && o.onClick) {
      const r = canvas.getBoundingClientRect();
      o.onClick(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), e);
    }
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey)) { hint(); return; } // plain scrolling keeps scrolling the lesson
    e.preventDefault();
    view.dist *= Math.exp(e.deltaY * 0.0025);
    touch();
  }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowLeft") view.theta -= 0.12; else if (k === "ArrowRight") view.theta += 0.12;
    else if (k === "ArrowUp") view.phi -= 0.1; else if (k === "ArrowDown") view.phi += 0.1;
    else if (k === "+" || k === "=") view.dist /= 1.15; else if (k === "-" || k === "_") view.dist *= 1.15;
    else return;
    e.preventDefault(); touch();
  });

  // zoom buttons and the one-time hint
  const tools = document.createElement("div");
  tools.className = "l3-tools";
  const tool = (txt, label, fn) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "l3-tool"; b.textContent = txt; b.setAttribute("aria-label", label); b.title = label;
    b.addEventListener("click", () => { fn(); touch(); });
    tools.appendChild(b);
    return b;
  };
  tool("+", "Zoom in", () => { view.dist /= 1.25; });
  tool("−", "Zoom out", () => { view.dist *= 1.25; });
  if (o.reset !== false) tool("⟲", "Reset the view", () => api.reset());
  host.appendChild(tools);
  const tip = document.createElement("div");
  tip.className = "l3-hint";
  tip.textContent = (navigator.maxTouchPoints > 0 ? "Drag sideways to turn" : "Drag to turn · ⌘/Ctrl + scroll to zoom");
  host.appendChild(tip);
  let tipT = 0;
  function hint() { tip.classList.add("on"); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove("on"), 1400); }

  /* labels pinned to 3D points; hidden when the Earth (or anything in `blockers`) is in the way */
  const pins = [];
  const v = new THREE.Vector3(), ray = new THREE.Ray();
  function pin(text, at, cls = "") {
    const d = document.createElement("div");
    d.className = "l3-pin " + cls;
    d.textContent = text;
    labels.appendChild(d);
    const p = { el: d, at, show: true, text };
    pins.push(p);
    return p;
  }
  const spheres = []; // [{center: Vector3 (world), r}] that hide labels behind them
  function paintPins() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const p of pins) {
      const pos = typeof p.at === "function" ? p.at(v) : v.copy(p.at);
      if (!p.show || !pos) { p.el.style.opacity = "0"; continue; }
      let hidden = false;
      ray.origin.copy(camera.position); ray.direction.copy(pos).sub(camera.position);
      const len = ray.direction.length(); ray.direction.normalize();
      for (const s of spheres) {
        const hit = ray.intersectSphere(new THREE.Sphere(s.center, s.r * 0.995), new THREE.Vector3());
        if (hit && hit.distanceTo(camera.position) < len - 1e-3) { hidden = true; break; }
      }
      pos.project(camera);
      if (pos.z > 1 || hidden) { p.el.style.opacity = "0"; continue; }
      p.el.style.opacity = "";
      p.el.style.transform = `translate(${((pos.x + 1) / 2) * w}px, ${((1 - pos.y) / 2) * h}px)`;
    }
  }

  /* size, theme, visibility */
  let w0 = 0, h0 = 0;
  const resMats = new Set(); // screen-space line materials that need the canvas size
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === w0 && h === h0)) return;
    w0 = w; h0 = h;
    renderer.setSize(w, h, false);
    for (const m of resMats) m.resolution.set(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    o.onResize?.(w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let pal = palette();
  const themeSubs = [];
  const retheme = () => { pal = palette(); api.pal = pal; themeSubs.forEach((f) => f(pal)); };
  const mo = new MutationObserver(retheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look", "class", "style"] });
  const mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  mq?.addEventListener?.("change", retheme);

  let onScreen = false, raf = 0, last = 0, running = false;
  const updates = [];
  const io = new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; kick(); }, { rootMargin: "60px" }); // newest entry: several can queue up during a smooth scroll
  io.observe(host);
  document.addEventListener("visibilitychange", () => kick());
  function kick() {
    const want = onScreen && !document.hidden;
    if (want && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!want && running) { running = false; cancelAnimationFrame(raf); }
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // ease towards a requested view, glide after a drag, slow idle turn
    if (view.goal) {
      const g = view.goal, k = 1 - Math.pow(0.002, dt);
      view.theta += (g.theta - view.theta) * k; view.phi += (g.phi - view.phi) * k; view.dist += (g.dist - view.dist) * k;
      if (g.target) view.target.lerp(g.target, k);
      if (Math.abs(g.theta - view.theta) + Math.abs(g.phi - view.phi) + Math.abs(g.dist - view.dist) / g.dist < 1e-3) view.goal = null;
    } else if (!drag) {
      view.vt *= Math.pow(0.02, dt); view.vp *= Math.pow(0.02, dt);
      view.theta += view.vt; view.phi += view.vp;
      if (view.auto && now - lastUser > 4000 && !reduceMotion()) view.theta += view.auto * dt;
    }
    resize();
    for (const f of updates) f(dt, now / 1000);
    place();
    renderer.render(scene, camera);
    paintPins();
    raf = requestAnimationFrame(frame);
  }

  /* printing: a still picture instead of a blank canvas */
  let still = null;
  const beforePrint = () => {
    place(); renderer.render(scene, camera);
    still = document.createElement("img");
    still.className = "l3-still"; still.alt = canvas.getAttribute("aria-label") || "";
    still.src = canvas.toDataURL("image/png");
    host.appendChild(still);
  };
  const afterPrint = () => { still?.remove(); still = null; };
  addEventListener("beforeprint", beforePrint);
  addEventListener("afterprint", afterPrint);

  const home = { theta: view.theta, phi: view.phi, dist: view.dist, target: view.target.clone() };
  const api = {
    renderer, scene, camera, view, canvas, host, pal, spheres,
    onFrame: (f) => updates.push(f),
    onTheme: (f) => { themeSubs.push(f); f(pal); },
    pin,
    trackRes: (m) => { resMats.add(m); m.resolution.set(w0 || 800, h0 || 500); return m; },
    label: (t) => canvas.setAttribute("aria-label", t),
    lookTo: (g) => { view.goal = { theta: g.theta ?? view.theta, phi: g.phi ?? view.phi, dist: g.dist ?? view.dist, target: g.target }; },
    setHome: (g) => Object.assign(home, g, { target: (g.target || home.target).clone() }),
    reset: () => api.lookTo({ ...home, target: home.target.clone() }),
    userIdle: () => performance.now() - lastUser > 4000,
    raycast(ndc, objects) {
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, camera);
      return rc.intersectObjects(objects, true);
    },
    render: () => { place(); renderer.render(scene, camera); paintPins(); },
    dispose() {
      running = false; cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      removeEventListener("beforeprint", beforePrint); removeEventListener("afterprint", afterPrint);
      renderer.dispose();
    },
  };
  place();
  resize();
  kick();
  return api;
}

/* ---------------------------------------------------------------- small UI helpers for the lab bodies */
export function h(tag, attrs = {}, kids = []) {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const val = attrs[k];
    if (val == null || val === false) continue;
    if (k === "class") e.className = val;
    else if (k === "text") e.textContent = val;
    else if (k === "html") e.innerHTML = val;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), val);
    else e.setAttribute(k, val === true ? "" : val);
  }
  for (const c of [].concat(kids)) if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return e;
}
/* a row of toggle buttons that behave as one choice (aria-pressed) */
export function choice(items, value, onPick, cls = "btn sm") {
  const row = h("div", { class: "row", role: "group" });
  const btns = items.map((it) => {
    const b = h("button", { type: "button", class: cls, "aria-pressed": "false", text: it.label, title: it.title });
    b.addEventListener("click", () => set(it.value, true));
    row.appendChild(b);
    return b;
  });
  function set(v, user) {
    items.forEach((it, i) => { const on = it.value === v; btns[i].classList.toggle("on", on); btns[i].setAttribute("aria-pressed", on ? "true" : "false"); });
    if (user) onPick(v);
  }
  set(value, false);
  return { el: row, set: (v) => set(v, false), btns };
}
export function toggle(label, on, onChange, title) {
  const b = h("button", { type: "button", class: "btn sm", "aria-pressed": on ? "true" : "false", text: label, title });
  const paint = () => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); };
  b.addEventListener("click", () => { on = !on; paint(); onChange(on); });
  paint();
  return { el: b, set: (v) => { on = v; paint(); }, get: () => on };
}
export function kpis(names) {
  const box = h("div", { class: "kpis" });
  const vals = {};
  for (const [k, label] of names) {
    const b = h("b", { text: "–" });
    box.appendChild(h("div", { class: "kpi" }, [b, h("span", { text: label })]));
    vals[k] = b;
  }
  return { el: box, set: (k, t) => { if (vals[k].textContent !== t) vals[k].textContent = t; } };
}
export const fmt = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/* glow dot for points and sprites */
let dotTex = null;
export function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
