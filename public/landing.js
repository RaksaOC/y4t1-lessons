/* The landing page of Spacebar (landing.html).
   The idea is the logo: a planet over a space bar. What's on your mind goes round the planet, and the space bar moves the page.
   What is real here: the canvas is the app's own (canvas.js), the changes are marked by note-diff.js, the pile is sorted by tidy-sort.js, the
   backgrounds are drawn by ambience.js and the pets by pet-art.js. They load only when you get near them. The app pictures are screenshots.
   The rewrites in "Write" are saved answers. The note drawings in "Tidy" come from Tidy (MIT licence, (c) 2026 Chey Rotana: see tidy-license.txt). */
(function () {
  "use strict";
  var $ = function (q, r) { return (r || document).querySelector(q); }, all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)); };
  var root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 720px)"), TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var isLight = function () { return root.getAttribute("data-theme") === "light"; };
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var loaded = {}; function load(src) { return loaded[src] || (loaded[src] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); })); }
  /* run f once when el is close, and tell on(true/false) when it comes and goes */
  function near(el, f, margin) { var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); f(); } }, { rootMargin: margin || "700px 0px" }); o.observe(el); }
  function seen(el, on, t) { new IntersectionObserver(function (e) { on(e[e.length - 1].isIntersecting); }, { threshold: t || 0 }).observe(el); }

  /* ------------------------------------------------------------------ light and dark */
  var paints = [];
  $("#theme").addEventListener("click", function () { var l = !isLight(); root.setAttribute("data-theme", l ? "light" : "dark"); try { localStorage.setItem("qc-theme", l ? "light" : "dark"); } catch (e) {} $('meta[name="theme-color"]').content = l ? "#ffffff" : "#0e0e0e"; paints.forEach(function (f) { f(); }); floor(true); });

  /* ------------------------------------------------------------------ the planet (WebGL) and what goes round it (2D) */
  var VS = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
  var FS = "precision highp float;varying vec2 v;uniform float t,roll,k,lite;" +
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}" +
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h(vec2(mod(i.x,24.),i.y)),b=h(vec2(mod(i.x+1.,24.),i.y)),c=h(vec2(mod(i.x,24.),i.y+1.)),d=h(vec2(mod(i.x+1.,24.),i.y+1.));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}" +
    "void main(){vec2 u=v*1.12;float r=length(u),px=fwidth(r);if(r>1.12){gl_FragColor=vec4(0.);return;}" +
    "vec3 L=normalize(vec3(-.52,.62,.62));float z=sqrt(max(0.,1.-r*r));vec3 q=vec3(u,z);" +
    "float cr=cos(roll),sr=sin(roll);vec3 X=vec3(cr,sr,0.),N=normalize(vec3(-sr,cr,k)),Z=cross(X,N);" +
    "float la=asin(clamp(dot(q,N),-1.,1.)),lo=atan(dot(q,X),dot(q,Z))/6.28318*24.+t*.55;" +
    "float w=n(vec2(lo,la*7.))*.9+n(vec2(lo*2.,la*15.+9.))*.45;" +
    "float b=sin(la*13.+w*1.5)*.5+.5,b2=sin(la*31.+w*2.4+1.)*.5+.5;" +
    "vec3 c=mix(vec3(.255,.60,1.),vec3(.70,.86,1.),b);c=mix(c,vec3(.94,.975,1.),b2*.34*b);c=mix(c,vec3(.12,.40,.80),smoothstep(.55,1.,abs(la)/1.4)*.55);" +
    "vec2 st=vec2(mod(lo-7.,24.)-12.,(la+.42)*9.);float spot=smoothstep(1.,.55,length(st*vec2(.62,1.)));c=mix(c,vec3(1.),spot*.72);" +
    "float d=dot(q,L),day=smoothstep(-.16,.62,d);" +
    "float s=-dot(q,N)/dot(L,N);if(s>0.){float rr=length(q+L*s);float sh=smoothstep(1.36,1.44,rr)*(1.-smoothstep(2.02,2.1,rr))*.62+smoothstep(2.2,2.26,rr)*(1.-smoothstep(2.6,2.68,rr))*.34;day*=1.-sh;}" +
    "vec3 night=mix(vec3(.012,.045,.11),vec3(.20,.44,.78),lite);c=mix(night,c*1.03,day);c+=vec3(.35,.65,1.)*pow(1.-z,3.2)*(.12+.75*day);" +
    "float a=1.-smoothstep(1.-px*1.5,1.,r);float g=pow(clamp(1.-(r-1.)/.12,0.,1.),3.)*.42*clamp(dot(normalize(vec3(u,.25)),L)+.32,0.,1.)*(1.-lite*.6);" +
    "vec4 o=vec4(c*a,a);o+=vec4(vec3(.36,.66,1.)*g,g)*(1.-a);gl_FragColor=o;}";
  function ball() {
    var c = document.createElement("canvas"), g = null; try { g = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); } catch (e) {}
    if (!g || !g.getExtension("OES_standard_derivatives")) return null;
    var sh = function (t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, "#extension GL_OES_standard_derivatives : enable\n" + FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, "p"); g.vertexAttribPointer(g.getAttribLocation(p, "p"), 2, g.FLOAT, false, 0, 0);
    var U = {}; ["t", "roll", "k", "lite"].forEach(function (n) { U[n] = g.getUniformLocation(p, n); });
    return function (size, t, roll, k) { size = Math.min(1500, Math.round(size)); if (c.width !== size) { c.width = c.height = size; g.viewport(0, 0, size, size); } if (g.isContextLost()) return null; g.uniform1f(U.t, t); g.uniform1f(U.roll, roll); g.uniform1f(U.k, k); g.uniform1f(U.lite, isLight() ? 1 : 0); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3); return c; };
  }
  var WORDS = [["call mum", "that song", "Kyoto", "chapter 3", "soup", "names", "rent", "oat milk"], ["the big idea", "Tuesday", "gift for Lin", "run 5 km", "shop sign", "passport", "book club", "trains"], ["learn to swim", "new chairs", "talk on bees", "paint colours", "what if", "garden", "taxes", "bread, again"]];
  function Orbit(cv, o) {
    var c = cv.getContext("2d"), W = 0, H = 0, D = 1, on = false, raf = 0, last = 0, T = 12, planet = ball(), R = 1, cx = 0, cy = 0, roll = 0.27, K = 0.3, mx = 0, my = 0, tx = 0, ty = 0, hop = 0, vh = 0, wave = -1, gx = 0, r = rng(7), dust = [], stars = [], words = [], i;
    for (i = 0; i < 1700; i++) { var u = r(), d = u < 0.62 ? 1.42 + r() * 0.62 : u < 0.9 ? 2.24 + r() * 0.4 : 1.42 + r() * 2.3; dust.push([d, r() * TAU, 0.5 + r() * r() * 1.7, 0.25 + r() * 0.75, (r() - 0.5) * 0.02]); }
    for (i = 0; i < 190; i++) stars.push([r(), r(), r() * r() * 1.5 + 0.4, r() * TAU]);
    /* every ring of words turns at the same speed, a step apart, so they never run into each other */
    var few = small.matches, OUT = few ? [2.13, 2.72] : [2.13, 2.98, 3.72]; if (o.words) OUT.forEach(function (d, k) { var list = WORDS[k].slice(0, few ? 6 : 8); list.forEach(function (w, n) { words.push({ w: w, r: d, a: (n + k / OUT.length) / list.length * TAU + 0.2, at: null }); }); });
    function size() { var b = cv.getBoundingClientRect(); D = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = Math.round(W * D); cv.height = Math.round(H * D); var g = o.place(W, H); R = g.r; cx = gx = g.x; cy = g.y; draw(); }
    /* a point on the ring: angle, distance -> screen x, y and depth (-1 behind, 1 in front) */
    function at(a, d) { var x = Math.cos(a) * d, z = Math.sin(a) * d, y = z * K, q = roll + tx * 0.05, cr = Math.cos(q), sr = Math.sin(q); return [cx + (x * cr + y * sr) * R, cy + (-x * sr + y * cr) * R - hop, z / d]; }
    function push(d) { if (wave < 0) return d; var f = 1.3 + wave * 3.6, k = Math.exp(-wave * 1.9) * 0.34; return d + k * Math.exp(-(d - f) * (d - f) * 7); }
    function draw() {
      c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); var lite = isLight(), ink = lite ? "10,14,24" : "242,246,255", i, p, s, q;
      c.fillStyle = "rgb(" + ink + ")"; for (i = 0; i < stars.length; i++) { s = stars[i]; c.globalAlpha = (lite ? 0.16 : 0.5) * (0.6 + 0.4 * Math.sin(T * 0.9 + s[3])); q = s[2] * (lite ? 0.9 : 1); c.fillRect(s[0] * W + tx * 6 * s[2], s[1] * H + ty * 6 * s[2], q, q); }
      var turn = roll + tx * 0.05, pass = function (front) {
        /* the ring itself: fine grooves with the gap in it, half behind the planet and half in front */
        c.strokeStyle = lite ? "#2f86de" : "#a9d4ff"; c.lineWidth = Math.max(0.8, R * 0.011); for (var g = 0; g < 58; g++) { var d = 1.4 + g * 0.0225; if (d > 2.04 && d < 2.22) continue; var al = (d < 2.04 ? 0.3 + 0.2 * Math.sin(g * 1.7) * Math.sin(g * 0.63) : 0.16 + 0.08 * Math.sin(g * 1.1)) * (d < 1.5 ? (d - 1.36) * 7 : 1); c.globalAlpha = clamp(al * (front ? 1 : 0.55) * (lite ? 0.8 : 1), 0, 1); d = push(d); c.beginPath(); c.ellipse(cx, cy - hop, d * R, d * R * K, -turn, front ? 0 : Math.PI, front ? Math.PI : TAU); c.stroke(); }
        c.fillStyle = lite ? "#1c6fd0" : "#bfe0ff"; for (var i = 0; i < dust.length; i++) { s = dust[i]; var a = s[1] + T * 0.16 / Math.pow(s[0], 1.5) * 2; if (Math.sin(a) > 0 !== front) continue; p = at(a, push(s[0])); c.globalAlpha = s[3] * (front ? 0.95 : 0.5) * (s[0] > 2.7 ? 0.45 : 1); q = s[2] * (0.75 + 0.35 * p[2]) * o.grain; c.fillRect(p[0], p[1] + s[4] * R, q, q); }
        c.textAlign = "center"; c.textBaseline = "middle"; words.forEach(function (w) {
          var a = w.a + T * 0.06, k = w.at ? clamp((T - w.at.t) / 1.15, 0, 1) : 1; if ((Math.sin(a) > 0 || k < 1) !== front) return; p = at(a, push(w.r)); var z = 0.5 + p[2] * 0.5, sz = mix(12, 20, z) * o.type, x = p[0], y = p[1], al = mix(0.34, 1, z);
          if (k < 1) { var e = ease(k); x = mix(w.at.x, x, e); y = mix(w.at.y, y, e) - Math.sin(e * Math.PI) * 70; sz = mix(w.at.s, sz, e); al = 1; }
          var hot = w.at ? clamp(1 - (T - w.at.t - 1.15) / 5, 0, 1) : 0; c.globalAlpha = al; c.font = (hot ? "700 " : "600 ") + sz.toFixed(1) + "px Inter,system-ui,sans-serif"; if (x < -90 || x > W + 90) return;
          if (front) { c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = lite ? "#fff" : "#0e0e0e"; c.globalAlpha = al * 0.75; c.strokeText(w.w, x, y); c.globalAlpha = al; }
          c.fillStyle = hot ? (lite ? "#0a5cc0" : "#54a9ff") : "rgb(" + ink + ")"; c.fillText(w.w, x, y);
        }); c.globalAlpha = 1;
      };
      pass(false);
      var S = R * 2 * 1.12, img = planet && planet(S * D, T, roll + tx * 0.05, K); if (img) c.drawImage(img, cx - S / 2, cy - S / 2 - hop, S, S); else { var g = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4 - hop, 0, cx, cy - hop, R * 1.1); g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#a2d0ff"); g.addColorStop(1, "#2f7fd6"); c.fillStyle = g; c.beginPath(); c.arc(cx, cy - hop, R, 0, TAU); c.fill(); }
      pass(true);
    }
    function frame(now) {
      raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; T += dt; tx += (mx - tx) * 0.06; ty += (my - ty) * 0.06; K = 0.3 + ty * 0.05;
      cx += (gx - cx) * 0.07; vh += (-hop * 190 - vh * 11) * dt; hop += vh * dt; if (wave >= 0) { wave += dt; if (wave > 2.4) wave = -1; } draw();
    }
    function run() { cancelAnimationFrame(raf); raf = 0; if (on && !document.hidden && !calm.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (on) draw(); }
    seen(cv, function (v) { on = v; run(); }); document.addEventListener("visibilitychange", run); calm.addEventListener("change", run); new ResizeObserver(size).observe(cv); paints.push(function () { draw(); });
    if (matchMedia("(hover:hover)").matches) addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    if (document.fonts) document.fonts.ready.then(draw);
    return { over: function (x) { gx = x; if (!raf) { cx = x; draw(); } }, kick: function (f) { if (calm.matches) return; vh += (f || 1) * R * 1.9; wave = 0; },
      add: function (w, x, y, s) { var ks = words.filter(function (q) { return q.at; }).length, rr = few ? 2.42 : [2.55, 3.35][ks % 2]; words.push({ w: w, r: rr, a: 1.2 + (ks % 7) * 0.42 - T * 0.06, at: { t: calm.matches ? -99 : T, x: x, y: y, s: s } }); if (words.length > 34) words.splice(words.findIndex(function (q) { return !q.at; }) < 0 ? 0 : words.findIndex(function (q) { return !q.at; }), 1); if (!raf) draw(); } };
  }

  /* ------------------------------------------------------------------ 1. hero */
  var sky = Orbit($("#sky"), { words: true, grain: small.matches ? 0.85 : 1.15, type: small.matches ? 0.74 : 1, place: function (w, h) { return w <= 720 ? { r: Math.min(w * 0.18, h * 0.086), x: w * 0.5, y: 62 + h * 0.112 } : h < 760 ? { r: h * 0.145, x: w * 0.5, y: h * 0.25 } : { r: Math.min(h * 0.17, w * 0.2), x: w * 0.5, y: h > w ? h * 0.37 : h * 0.285 }; } });
  var w1 = $("#w1"), w2 = $("#w2"), launch = $("#launch"), PAIRS = [["Make", "space"], ["Plan", "trips"], ["Draw", "ideas"], ["Write", "books"], ["Give", "talks"]], pair = 0;
  function fitWords() { [w1, w2].forEach(function (w) { if (small.matches) w.style.width = ""; else w.style.width = w.lastElementChild.getBoundingClientRect().width + "px"; }); setTimeout(above, calm.matches ? 0 : 300); }
  /* the planet stays over the key, as in the logo */
  function above() { var b = launch.getBoundingClientRect(); sky.over(b.left + b.width / 2); }
  function swap(w, t) { var a = w.lastElementChild, b = document.createElement("span"); b.textContent = t; if (!calm.matches) { a.className = "out"; b.className = "in"; setTimeout(function () { a.remove(); }, 460); } else a.remove(); w.appendChild(b); }
  function press(el) { el.classList.add("hit"); setTimeout(function () { el.classList.remove("hit"); }, 130); }
  function turn(n) { pair = n % PAIRS.length; press(launch); sky.kick(0.55); swap(w1, PAIRS[pair][0]); swap(w2, PAIRS[pair][1]); fitWords(); }
  if (document.fonts) document.fonts.ready.then(fitWords); addEventListener("resize", fitWords); fitWords();
  /* the key presses itself through the pairs once, then rests on "Make space" */
  var heroOn = true, auto = calm.matches ? 99 : 0; seen($("#top"), function (v) { heroOn = v; }, 0.4); setInterval(function () { if (auto >= PAIRS.length || !heroOn || document.hidden) return; auto++; turn(auto); }, 3400);
  launch.addEventListener("click", function () { press(launch); sky.kick(1); next(1); });
  var say = $("#thought"); function fling() { var t = say.value.trim(); if (!t) return false; var b = say.getBoundingClientRect(), h = $("#top").getBoundingClientRect(); sky.add(t, b.left + b.width / 2 - h.left, b.top + b.height / 2 - h.top, parseFloat(getComputedStyle(say).fontSize)); sky.kick(0.5); press(launch); say.value = ""; say.placeholder = "and another"; return true; }
  say.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); if (!fling()) { say.blur(); next(1); } } if (e.key === "Escape") say.blur(); });
  /* phones don't send key names, so look at what arrived */
  say.addEventListener("input", function () { if (/\s$/.test(say.value) && say.value.trim()) fling(); });
  $("#say").addEventListener("submit", function (e) { e.preventDefault(); fling(); });

  /* ------------------------------------------------------------------ 2. the key becomes the app */
  var open = $("#open"), win = $("#win"), figs = all("figure", win), tags = all(".open-w b"), stage = -2;
  function openAt(p) {
    var g = calm.matches ? 1 : clamp(p / 0.2, 0, 1), e = ease(g), kw = small.matches ? 0.92 : 0.5, kh = small.matches ? 0.13 : 0.2;
    win.style.setProperty("--cx", (1 - e) * (1 - kw) * 50 + "%"); win.style.setProperty("--ct", (1 - e) * (1 - kh) * 100 + "%"); win.style.setProperty("--co", clamp(1 - (g - 0.3) / 0.35, 0, 1)); win.style.setProperty("--full", g > 0.98 ? 1 : 0); win.style.setProperty("--cr", mix(14, small.matches ? 26 : 16, e) + "px");
    var s = g < 0.45 ? -1 : p < 0.46 ? 0 : p < 0.73 ? 1 : 2; if (s === stage) return; stage = s;
    figs.forEach(function (f, i) { f.classList.toggle("on", i === Math.max(0, s)); }); tags.forEach(function (t, i) { i--; t.className = i === s ? "on" : i < s ? "was" : ""; });
  }

  near(open, function () { all("img", win).forEach(function (i) { if (i.offsetParent && i.decode) { i.loading = "eager"; i.decode().catch(function () {}); } }); }, "900px 0px");

  /* ------------------------------------------------------------------ the space bar moves the page, stop by stop */
  var stops = [], secs = all("main > section"), nav = $("#nav"), mini = $("#mini"), miniT = $("#mini-t"), here = null;
  function measure() {
    var vh = innerHeight; stops = []; secs.forEach(function (s) {
      var y = s.offsetTop; if (s === open) { [[0.33, "Write it"], [0.6, "Draw it"], [0.88, "Show it"]].forEach(function (q) { stops.push({ y: y + (s.offsetHeight - vh) * q[0], n: q[1] }); }); return; }
      stops.push({ y: Math.min(y, root.scrollHeight - vh), n: s.dataset.stop, last: s.id === "fin" });
    });
  }
  var gl = 0; function stopGlide() { cancelAnimationFrame(gl); gl = 0; } ["wheel", "touchstart", "pointerdown"].forEach(function (n) { addEventListener(n, stopGlide, { passive: true }); });
  function glide(y) { stopGlide(); var a = scrollY, d = y - a, t0 = performance.now(), ms = clamp(Math.abs(d) * 0.55, 500, 1150); if (calm.matches) { scrollTo(0, y); return; } (function f(n) { var k = clamp((n - t0) / ms, 0, 1); scrollTo(0, a + d * ease(k)); gl = k < 1 ? requestAnimationFrame(f) : 0; })(t0); }
  function nextStop() { for (var i = 0; i < stops.length; i++) if (stops[i].y > scrollY + 12) return stops[i]; return null; }
  function next(dir) {
    measure(); var y = scrollY, vh = innerHeight;
    if (dir < 0) { var b = stops.filter(function (s) { return s.y < y - 12; }).pop(); return glide(b ? b.y : 0); }
    var n = nextStop(); if (!n) { if (y + vh >= root.scrollHeight - 160) { press($("#go")); sky2 && sky2.kick(0.4); setTimeout(function () { location.href = "/notes.html"; }, calm.matches ? 0 : 420); } return; }
    glide(n.y - y > vh * 1.5 && y > innerHeight * 0.5 && !(y >= open.offsetTop - 12 && y < open.offsetTop + open.offsetHeight - vh) ? y + vh * 0.86 : n.y);
  }
  mini.addEventListener("click", function () { next(1); });
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return; var t = e.target, busy = t.closest && t.closest("input,textarea,select,button,a,[contenteditable],[role=slider],.cv");
    if (e.key === " " && !busy) { e.preventDefault(); if (e.repeat) return; mini.classList.add("hit"); setTimeout(function () { mini.classList.remove("hit"); }, 120); if (scrollY < 40) { press(launch); sky.kick(1); } next(e.shiftKey ? -1 : 1); return; }
    if (busy && t.closest("input,textarea,.cv")) return;
    if (e.key.length === 1 && /\S/.test(e.key)) { if (scrollY < innerHeight * 0.4) { if (!busy) say.focus({ preventScroll: true }); } else if (keysOn) tap(e.key.toLowerCase()); }
  });

  /* the bar on top wears the floor of the section under it */
  function floor(force) {
    var y = 34, s = null; secs.forEach(function (x) { var b = x.getBoundingClientRect(); if (b.top <= y && b.bottom > y) s = x; }); if (!s || (s === here && !force)) return; here = s; var g = getComputedStyle(s), clear = s.id === "top" || s.id === "mood" || s.id === "fin";
    nav.classList.toggle("clear", clear); var on = s.id === "draw" ? "var(--board)" : s.id === "show" ? "var(--show-b)" : s.id === "looks" ? "var(--look-b)" : g.backgroundColor; if (/^rgba\(0, 0, 0, 0\)$|transparent/.test(on)) on = "var(--bg)";
    nav.style.setProperty("--b", s.id === "mood" ? "#0e0e0e" : on); nav.style.setProperty("--i", s.id === "mood" ? "#fff" : s.id === "show" ? "var(--show-i)" : s.id === "looks" ? "var(--look-i)" : s.id === "tidy" ? "#e7eadd" : "var(--ink)");
  }
  var tick = false; function onScroll() { if (tick) return; tick = true; requestAnimationFrame(function () {
    tick = false; var y = scrollY, vh = innerHeight, b = open.getBoundingClientRect(); if (b.top < vh && b.bottom > 0) openAt(clamp(-b.top / (b.height - vh), 0, 1)); floor(); mini.classList.toggle("on", y > vh * 0.6); mini.style.setProperty("--p", clamp(y / (root.scrollHeight - vh), 0, 1));
    var n = nextStop(), t = n ? n.n : "Open Studio"; if (miniT.textContent !== t) miniT.textContent = t; }); }
  addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", function () { measure(); onScroll(); }); new ResizeObserver(measure).observe(document.body); measure(); openAt(0); onScroll();

  /* ------------------------------------------------------------------ 3. write */
  (function () {
    var box = $("#wr-t"), ask = $(".wr-ask"), keep = $(".wr-keep"), now, was, first = true;
    var MESS = "<p>so the plan is we probaly leave friday early becuase the trains get really full and i think its about four hours, also someone shoud bring a umbrela and can we please not forget the snacks like last time</p>";
    var SAID = { fix: "<p>So the plan is we probably leave Friday early because the trains get really full, and I think it’s about four hours. Also, someone should bring an umbrella, and can we please not forget the snacks like last time?</p>",
      short: "<p>We leave early Friday because the trains get full. It’s about four hours. Bring an umbrella and the snacks.</p>",
      list: "<ul><li>Leave early Friday, before the trains get full</li><li>About four hours</li><li>Bring an umbrella</li><li>Don’t forget the snacks</li></ul>",
      fr: "<p>On part tôt vendredi, avant que les trains soient pleins. C’est environ quatre heures. Prenez un parapluie, et cette fois, n’oubliez pas les en-cas.</p>",
      ja: "<p>電車がとても混むので、金曜日は早めに出発します。約4時間です。傘と、今度こそお菓子を忘れずに。</p>" };
    was = now = MESS; box.innerHTML = MESS;
    function run(k) {
      load("/note-diff.js").then(function () {
        var a = document.createElement("div"), b = document.createElement("div"); a.innerHTML = now; b.innerHTML = SAID[k]; was = now;
        var alike = k === "fix" || k === "short" ? NoteDiff.mark(a, b) : -1;
        /* too different to mark word by word: the old text goes, the new one comes, as in the app */
        if (alike < 0.2) { b.innerHTML = SAID[k]; all("p,li", b).forEach(function (x) { x.innerHTML = "<ins>" + x.innerHTML + "</ins>"; }); all("p,li", a).forEach(function (x) { var p = document.createElement("p"); p.innerHTML = "<del>" + x.textContent + "</del>"; b.insertBefore(p, b.firstChild); }); }
        all("ins,del", b).forEach(function (x, i) { x.style.setProperty("--i", i); }); box.innerHTML = b.innerHTML; box.dataset.k = k; ask.hidden = true; keep.hidden = false; if (!first) $("[data-k=yes]").focus({ preventScroll: true }); first = false;
      });
    }
    ask.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { first = false; run(b.dataset.a); } });
    keep.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; now = b.dataset.k === "yes" ? SAID[box.dataset.k] : was; box.innerHTML = now; keep.hidden = true; ask.hidden = false; $("button", ask).focus({ preventScroll: true }); });
    var o = new IntersectionObserver(function (e) { if (!e[0].isIntersecting) return; o.disconnect(); setTimeout(function () { if (first) run("fix"); }, calm.matches ? 0 : 900); }, { threshold: 0.7 }); o.observe(box);
  })();

  /* ------------------------------------------------------------------ 4. draw: the app's own canvas */
  (function () {
    var host = $("#board"), go = $("#board-go"), cv = null, lite;
    function doc() {
      var L = isLight(), ink = L ? "#212529" : "#f1f3f5", soft = L ? "#495057" : "#ced4da", ring = L ? "#f59f00" : "#ffd43b", it = [], n = 0, id = function () { return "lp" + n++; };
      var box = function (x, y, t, f, o) { it.push(Object.assign({ id: id(), type: "rect", x: x, y: y, w: 200, h: 92, rot: 0, op: 1, stroke: f, sw: 3, dash: "solid", fill: f, rad: 14, text: t, font: "inter", size: 19, bold: true, align: "center", color: "#ffffff", lh: 1.3 }, o)); };
      var note = function (x, y, t, f, r) { it.push({ id: id(), type: "sticky", x: x, y: y, w: 176, h: 150, rot: r, op: 1, text: t, fill: f, font: "inter", size: 18, align: "left", color: "#1e1e1e", lh: 1.35 }); };
      var arrow = function (a, b) { it.push({ id: id(), type: "arrow", pts: [a, b], x: 0, y: 0, stroke: soft, sw: 3, dash: "solid", op: 1, rot: 0, route: "straight", start: "none", end: "tri", cap: "round" }); };
      var pen = function (p, c, w, hl) { it.push({ id: id(), type: "pen", hl: hl, pts: p, stroke: c, sw: w, op: 1 }); };
      box(0, 0, "Get the keys", "#1971c2"); box(290, 0, "Paint and\nshelves", "#6741d9"); box(580, 0, "Test bake", "#e8590c"); box(866, -20, "Open the\ndoors", "#2f9e44", { type: "ellipse", w: 214, h: 134 });
      arrow([204, 46], [284, 46]); arrow([494, 46], [574, 46]); arrow([784, 46], [860, 46]);
      pen([[862, -44], [900, -62], [980, -70], [1070, -58], [1112, 0], [1112, 80], [1066, 130], [980, 146], [890, 132], [846, 80], [842, 6], [868, -40]], ring, 4); pen([[578, 116], [640, 110], [710, 116], [786, 110]], "#ffd43b", 18, true);
      note(8, 168, "Ask Dara about the oven delivery", "#fff3a3", -0.06); note(208, 184, "Window sign: big, blue, readable from the bus", "#cfe8ff", 0.045); note(408, 164, "Free bun for the first 50", "#ffd6e7", -0.03);
      it.push({ id: id(), type: "chart", kind: "bar", x: 660, y: 170, w: 410, h: 236, rot: 0, op: 1, labels: ["Rent", "Oven", "Paint", "Flour"], series: [{ name: "Budget", values: [12, 19, 5, 8] }], title: "Budget" });
      it.push({ id: id(), type: "table", x: 0, y: 372, w: 590, h: 150, rot: 0, op: 1, head: true, size: 16, font: "inter", stroke: L ? "#adb5bd" : "#868e96", color: ink, cells: [["What", "Who", "By"], ["Menu board", "Lin", "Friday"], ["Card reader", "Sok", "Monday"], ["Test bake", "Everyone", "Sunday"]] });
      return { v: 1, board: L ? "white" : "dark", grid: "dots", items: it };
    }
    function mount() { load("/canvas.js").then(function () {
      /* what you drew stays when light and dark change: only the board and the plain inks do */
      var old = null, L = isLight(); if (cv) { old = cv.doc(); cv.destroy(); var INK = [["#212529", "#f1f3f5"], ["#1e1e1e", "#f1f3f5"], ["#495057", "#ced4da"], ["#f59f00", "#ffd43b"]], swap = function (v) { INK.forEach(function (p) { if (v === p[L ? 1 : 0]) v = p[L ? 0 : 1], p = 0; }); return v; }; old.board = L ? "white" : "dark"; old.items.forEach(function (i) { if (i.type === "sticky" || i.hl) return; if (i.stroke !== i.fill) i.stroke = swap(i.stroke); if (i.type !== "rect" && i.type !== "ellipse") i.color = swap(i.color); }); }
      lite = L; host.classList.add("live"); host.innerHTML = ""; var d = document.createElement("div"); d.style.cssText = "position:absolute;inset:0"; host.appendChild(d); cv = NoteCanvas.mount(d, old || doc(), { title: "", onChange: function () {}, onTitle: function () {}, toast: function () {} }); }).catch(function () {}); }
    /* the page keeps scrolling over it; pinch or Ctrl and wheel still zoom */
    host.addEventListener("wheel", function (e) { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true, passive: true });
    paints.push(function () { if (cv && lite !== isLight()) mount(); });
    if (matchMedia("(pointer:fine)").matches && !small.matches) near(host, mount, "500px 0px"); else { go.hidden = false; go.addEventListener("click", mount); }
  })();

  /* ------------------------------------------------------------------ 5. present */
  (function () {
    /* name, file, floor, ink on it */
    var LOOK = [["Poster", "#ea4327", "#100c08"], ["Orbit", "#05081a", "#f2f3ff"], ["Shapes", "#f6b81a", "#15161c"], ["Garden", "#2f6b46", "#fbfaf4"], ["Aura", "#5a2bd0", "#ffffff"], ["Retro", "#f3ddb0", "#3a1f12"], ["Bold", "#15130f", "#ff6a33"], ["Lotus", "#f3d6e4", "#4a1030"], ["Blueprint", "#0c2c59", "#ecf4ff"], ["Swiss", "#d8221c", "#ffffff"], ["Waves", "#bfe3f5", "#0b3a5c"], ["Paper", "#f2a99b", "#46182c"], ["Terminal", "#0b120d", "#7ee29a"], ["Journal", "#1f6b4f", "#f3f5f2"], ["Notebook", "#fff3a3", "#22264a"], ["Press", "#e9e5da", "#161512"], ["Living", "#0b0a18", "#efeaff"], ["Clean", "#2f5bea", "#ffffff"]];
    var PAGE = [0, 2, 3, 5], SAY = ["Wait for quiet. Ask who has been stung.", "No boss, no meeting. Let that sit for a second.", "Do the dance. Yes, really.", "Finish on “enough of you agree”. Then questions."], NAME = ["How a hive makes up its mind", "Ten thousand bees, one decision", "How it works", "What we can borrow"];
    var show = $("#show"), scr = $("#screen"), reel = $("#reel"), look = 0, at = 0, src = function (l, p) { return "/assets/landing/s-" + LOOK[l][0].toLowerCase() + "-" + PAGE[p] + ".webp"; };
    reel.innerHTML = LOOK.map(function (l, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + !i + '"><img src="' + src(i, 0) + '" alt="" width="1120" height="630" loading="lazy" decoding="async"><span>' + l[0] + "</span></button>"; }).join("");
    function words() { $("#ph-c").textContent = at + 1 + " / " + PAGE.length; $("#ph-n").textContent = SAY[at]; }
    function put(dir) {
      var im = new Image(), done = false, go = function () { if (done || im !== put.im) return; done = true; var old = all("img", scr); scr.classList.toggle("cut", !dir); scr.style.setProperty("--dir", dir || 1); im.className = "come"; if (dir) old.forEach(function (o) { o.className = "go"; }); scr.appendChild(im); setTimeout(function () { old.forEach(function (o) { o.remove(); }); }, 520); };
      put.im = im; im.alt = "Slide " + (at + 1) + ": " + NAME[at]; im.width = 1120; im.height = 630; im.src = src(look, at); (im.decode ? im.decode() : Promise.resolve()).then(go, go); words();
      var ahead = new Image(); if (at + 1 < PAGE.length) ahead.src = src(look, at + 1);
    }
    function wear() { root.style.setProperty("--show-b", LOOK[look][1]); root.style.setProperty("--show-i", LOOK[look][2]); show.style.setProperty("--sb", LOOK[look][1]); show.style.setProperty("--si", LOOK[look][2]); }
    reel.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; look = +b.dataset.l; all("button", reel).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); wear(); put(0); reel.scrollTo({ left: b.offsetLeft - reel.clientWidth / 2 + b.clientWidth / 2, behavior: calm.matches ? "auto" : "smooth" }); });
    show.addEventListener("click", function (e) { var b = e.target.closest("[data-n]"); if (!b) return; var n = at + +b.dataset.n; if (n < 0) return; at = n % PAGE.length; put(+b.dataset.n); });
    wear(); words();
  })();

  /* ------------------------------------------------------------------ 6. tidy: eighteen loose notes and the app's own sorter */
  (function () {
    var bars = function (list, f) { return list.map(f).join(""); }, line = function (y, w) { return '<rect x="5" y="' + y + '" width="' + w + '" height="2.4" rx="1.2" opacity=".5"/>'; }, pen = 'fill="none" stroke="currentColor" stroke-width="2.6"';
    var KIND = { text: ["#93b0f0", bars([18, 18, 14, 18, 9], function (w, i) { return line(7 + i * 5, w); })], page: ["#f08f78", '<rect x="5" y="6" width="13" height="4" rx="1.4"/>' + line(14, 18) + line(19, 18) + line(24, 12)], image: ["#7cc6e2", '<circle cx="20" cy="10" r="3.2" opacity=".7"/><path d="M0 27l9-11 7 8 4-4 8 8v6H0z" opacity=".85"/>'],
      table: ["#8fcf8b", bars([0, 1, 2, 3, 4, 5, 6, 7], function (i) { return '<rect x="' + (5 + i % 2 * 9.5) + '" y="' + (6 + (i >> 1) * 6) + '" width="8.5" height="5" rx="1" opacity="' + (i > 1 ? 0.4 : 0.9) + '"/>'; })], slides: ["#f2ab62", line(6, 11) + bars([8, 15, 11], function (h, i) { return '<rect x="' + (5 + i * 6.5) + '" y="' + (27 - h) + '" width="5" height="' + h + '" rx="1.2" opacity="' + (0.5 + i * 0.2) + '"/>'; })],
      audio: ["#72d0bb", bars([6, 14, 20, 11, 5], function (h, i) { return '<rect x="' + (4.5 + i * 4) + '" y="' + (17 - h / 2) + '" width="2.6" height="' + h + '" rx="1.3" opacity=".85"/>'; })], board: ["#e592b8", '<circle cx="11" cy="13" r="6" opacity=".5"/><rect x="12" y="15" width="11" height="11" rx="2" opacity=".85"/>'], todo: ["#bda6e6", bars([8, 16, 24], function (y, i) { return '<path d="M5 ' + y + 'l2 2 3.6-4" ' + pen + '/><rect x="14" y="' + (y - 1) + '" width="' + [9, 7, 9][i] + '" height="2.4" rx="1.2" opacity=".5"/>'; })] };
    var NOTES = [["Kyoto trains", "image", "trip trip kyoto train tickets hotel rail"], ["Mum’s curry", "text", "recipe recipe curry coconut simmer pot"], ["Oven quotes", "table", "bakery bakery oven price shop delivery"], ["Chorus, take 2", "audio", "song song chorus guitar melody lyrics"], ["Talk about bees", "slides", "bees bees hive swarm dance"], ["Packing list", "todo", "trip trip suitcase hotel train umbrella"],
      ["Lemongrass soup", "page", "recipe recipe soup lemongrass lime simmer pot"], ["Opening day", "board", "bakery bakery shop opening bun customers"], ["Second verse", "page", "song song lyrics chorus verse"], ["Hive photos", "image", "bees bees hive swarm garden"], ["River hotel", "page", "trip trip kyoto hotel booking"], ["Menu board", "image", "bakery bakery shop menu price bun"],
      ["Market list", "todo", "recipe recipe lime coconut pot market"], ["Guitar tuning", "text", "song song guitar tuning strings"], ["The waggle dance", "page", "bees bees dance swarm hive"], ["Rainy day ideas", "text", "trip trip kyoto museum train"], ["Shop names", "text", "bakery bakery shop sign name"], ["Pickles", "text", "recipe recipe pot jar lime"]];
    var pile = $("#pile"), go = $("#tidy-go"), bins = $("#bins"), C = ["#93b0f0", "#f1cd75", "#8fcf8b", "#e592b8", "#f2ab62", "#7cc6e2"], el = [], rest = [], sorted = null, W = 0, H = 0, busy = false;
    NOTES.forEach(function (n) { var k = KIND[n[1]], d = document.createElement("div"); d.className = "sheet"; d.style.setProperty("--c", k[0]); d.innerHTML = '<svg viewBox="0 0 28 34" fill="currentColor" aria-hidden="true">' + k[1] + "</svg><span>" + esc(n[0]) + "</span>"; pile.insertBefore(d, go); el.push(d); });
    var at = function (p, s) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + p.a.toFixed(1) + "deg) scale(" + (s == null ? 1 : s) + ")"; };
    /* loosely in rows, so every title can be read, then knocked about */
    function lay() {
      W = pile.clientWidth; H = pile.clientHeight; var sw = el[0].offsetWidth, sh = el[0].offsetHeight, cols = W > 720 ? 6 : 3, many = W > 720 ? 18 : 12, rows = Math.ceil(many / cols), r = rng(21), top = 18, room = H - sh * 1.34 - top;
      rest = el.map(function (d, i) { d.hidden = i >= many; var c = i % cols, q = Math.floor(i / cols); return { x: (c + 0.5) * W / cols - sw / 2 + (r() - 0.5) * W / cols * 0.5 + (q % 2 ? 1 : -1) * W / cols * 0.13, y: top + (rows > 1 ? q * room / (rows - 1) : 0) + (q === 1 || !q ? r() : r() - 1) * sh * 0.3, a: (r() - 0.5) * 38 }; });
      if (!sorted) el.forEach(function (d, i) { d.getAnimations().forEach(function (a) { a.cancel(); }); d.style.transform = at(rest[i]); d.style.opacity = 1; d.style.zIndex = i; });
    }
    function mouth(i) { var b = bins.children[i]; return { x: bins.offsetLeft + b.offsetLeft + b.offsetWidth / 2 - el[0].offsetWidth / 2, y: H - bins.offsetHeight - el[0].offsetHeight * 0.35, a: 0 }; }
    function bounce(b) { b.lastElementChild.animate([{ transform: "none" }, { transform: "scale(1.05,.93) translateY(5px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); }
    async function tidy() {
      if (busy) return; busy = true; go.disabled = true; await load("/tidy-sort.js"); var on = el.map(function (d, i) { return i; }).filter(function (i) { return !el[i].hidden; });
      var res = TidySort.sortNotes(on.map(function (i) { return { id: "n" + i, title: NOTES[i][0], text: NOTES[i][2], folder: "" }; }), []); sorted = res.groups;
      bins.innerHTML = sorted.map(function (g, i) { return '<div class="bin" style="--c:' + C[i % C.length] + ";--n:" + i + '"><div><b>0</b><span>' + esc(g.name) + "</span></div></div>"; }).join(""); bins.offsetWidth; bins.classList.add("up"); await wait(calm.matches ? 0 : 480);
      var list = []; sorted.forEach(function (g, i) { g.notes.forEach(function (n) { list.push([+n.slice(1), i]); }); }); list.sort(function (a, b) { return a[0] - b[0]; });
      await Promise.all(list.map(async function (q, k) {
        var d = el[q[0]], a = rest[q[0]], m = mouth(q[1]), num = $("b", bins.children[q[1]]); if (!calm.matches) { await wait(k * 75); d.style.zIndex = 15; await d.animate([{ transform: at(a) }, { transform: at({ x: mix(a.x, m.x, 0.4), y: Math.min(a.y, m.y) - 90, a: a.a / 2 }, 1.14), offset: 0.42 }, { transform: at({ x: m.x, y: m.y - 30, a: 0 }, 0.9), offset: 0.76 }, { transform: at({ x: m.x, y: H - bins.offsetHeight + 60, a: 0 }, 0.72) }], { duration: 720, easing: "cubic-bezier(.4,.05,.3,1)", fill: "forwards" }).finished.catch(function () {}); bounce(bins.children[q[1]]); }
        d.style.opacity = 0; num.textContent = +num.textContent + 1; var n = +num.textContent, s = document.createElement("i"); s.className = "pk"; s.style.cssText = "--c:" + KIND[NOTES[q[0]][1]][0] + ";left:" + [8, 46, 26, 60, 16][n - 1 & 7] + "%;--a:" + [-9, 7, 3, 13, -4][n - 1 & 7] + "deg;--h:" + [62, 58, 80, 44, 70][n - 1 & 7] + "px"; bins.children[q[1]].insertBefore(s, bins.children[q[1]].firstChild);
      }));
      busy = false; go.textContent = "Put back"; go.disabled = false;
    }
    async function back() {
      busy = true; go.disabled = true; var list = []; sorted.forEach(function (g, i) { g.notes.forEach(function (n) { list.push([+n.slice(1), i]); }); });
      await Promise.all(list.map(async function (q, k) {
        var d = el[q[0]], a = rest[q[0]], m = mouth(q[1]), num = $("b", bins.children[q[1]]); if (!calm.matches) await wait(k * 40); num.textContent = +num.textContent - 1; var pk = $(".pk", bins.children[q[1]]); if (pk) pk.remove(); d.style.opacity = 1; d.style.transform = at(a); if (calm.matches) return; bounce(bins.children[q[1]]);
        d.getAnimations().forEach(function (x) { x.cancel(); }); await d.animate([{ transform: at({ x: m.x, y: H - bins.offsetHeight + 40, a: 0 }, 0.72) }, { transform: at({ x: mix(a.x, m.x, 0.5), y: Math.min(a.y, m.y) - 60, a: a.a / 2 }, 1.12), offset: 0.55 }, { transform: at(a) }], { duration: 680, easing: "cubic-bezier(.3,.6,.3,1)" }).finished.catch(function () {}); d.style.zIndex = q[0];
      }));
      bins.classList.remove("up"); sorted = null; busy = false; go.textContent = "Tidy"; go.disabled = false; lay();
    }
    go.addEventListener("click", function () { if (sorted) back(); else tidy(); }); new ResizeObserver(function () { if (!busy && (pile.clientWidth !== W || pile.clientHeight !== H)) lay(); }).observe(pile); lay();
  })();

  /* ------------------------------------------------------------------ 7. mood: living backgrounds, a sound, a timer, pets */
  (function () {
    var box = $("#mood"), cv = $("#scene"), list = $("#scenes"), on = false, raf = 0, last = 0, draw = null, id = "camp", W = 0, H = 0, X = null, t0 = performance.now(), IDS = ["camp", "rain", "train", "orbit", "angkor", "aurora", "sea", "petals", "city", "rice"], HUSH = { camp: "fire", rain: "rain", train: "low", orbit: "low", angkor: "wind", aurora: "wind", sea: "waves", petals: "wind", city: "rain", rice: "wind" };
    function fit() { if (!X) return; W = box.clientWidth; H = box.clientHeight; var k = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.getContext("2d").setTransform(k, 0, 0, k, 0, 0); draw = X[id].make(W, H); paint(performance.now()); }
    function paint(n) { if (draw) { var c = cv.getContext("2d"); c.globalAlpha = 1; draw(c, (n - t0) / 1000 + 20); } }
    function frame(n) { raf = requestAnimationFrame(frame); if (n - last < 30) return; last = n; paint(n); walk(n); }
    function run() { cancelAnimationFrame(raf); raf = 0; if (on && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame); }
    near(box, function () { load("/ambience.js").then(function () {
      X = HubAmbience.scenes; list.innerHTML = IDS.map(function (k) { return '<button type="button" data-s="' + k + '" aria-pressed="' + (k === id) + '"><canvas width="270" height="135"></canvas><span>' + esc(X[k].n) + "</span></button>"; }).join(""); fit(); run();
      var todo = all("canvas", list); (function go() { var c = todo.shift(); if (!c) return; var g = c.getContext("2d"), k = 270 / 640; g.setTransform(k, 0, 0, k, 0, 0); X[c.parentNode.dataset.s].make(640, 320)(g, 27); setTimeout(go, 40); })();
    }); load("/pet-art.js").then(pets); }, "900px 0px");
    seen(box, function (v) { on = v; run(); if (!v && AC) hush(false); }); document.addEventListener("visibilitychange", run); calm.addEventListener("change", run); new ResizeObserver(function () { if (box.clientWidth !== W || box.clientHeight !== H) fit(); }).observe(box);
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; id = b.dataset.s; all("button", list).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); fit(); if (AC && snd.getAttribute("aria-pressed") === "true") hush(true); });

    /* soft noise, made here: nothing is downloaded */
    var AC = null, out = null, node = null, snd = $("#snd");
    function hush(v) {
      snd.setAttribute("aria-pressed", v); if (!v) { if (out) out.gain.setTargetAtTime(0, AC.currentTime, 0.2); return; }
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); if (!out) { out = AC.createGain(); out.gain.value = 0; out.connect(AC.destination); } if (node) node.forEach(function (n) { try { n.stop(); } catch (e) {} n.disconnect(); });
      var kind = HUSH[id], n = AC.sampleRate * 6, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0), l = 0, i; for (i = 0; i < n; i++) { var w = Math.random() * 2 - 1; l = (l + 0.02 * w) / 1.02; d[i] = kind === "rain" ? w * 0.16 + l * 1.2 : l * 3.2; if (kind === "fire" && Math.random() < 0.00016) for (var j = 0; j < 260 && i + j < n; j++) d[i + j] += (Math.random() * 2 - 1) * 0.7 * Math.exp(-j / 50); }
      for (i = 0; i < 4000; i++) d[i] = mix(d[n - 4000 + i], d[i], i / 4000); var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / AC.sampleRate; f.type = "lowpass"; f.frequency.value = { rain: 6500, waves: 900, wind: 700, low: 260, fire: 5200 }[kind]; s.connect(f); f.connect(g); g.connect(out); s.start(); node = [s, f, g];
      if (kind === "waves" || kind === "wind") { var o = AC.createOscillator(), q = AC.createGain(); o.frequency.value = kind === "waves" ? 0.13 : 0.08; q.gain.value = 0.4; g.gain.value = 0.6; o.connect(q); q.connect(g.gain); o.start(); node.push(o, q); } out.gain.setTargetAtTime(0.5, AC.currentTime, 0.4);
    }
    snd.addEventListener("click", function () { hush(snd.getAttribute("aria-pressed") !== "true"); });

    var left = 1500, end = 0, clk = $("#clock"), tm = $("#time"), ts = $("#time-s");
    function show() { var s = end ? Math.max(0, Math.round((end - Date.now()) / 1000)) : left; tm.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); clk.style.setProperty("--o", 1 - s / 1500); if (end && !s) { end = 0; left = 1500; ts.textContent = "Start"; PETS.forEach(cheer); } }
    clk.addEventListener("click", function () { if (end) { left = Math.max(1, Math.round((end - Date.now()) / 1000)); end = 0; } else { end = Date.now() + left * 1000; PETS.forEach(cheer); } ts.textContent = end ? "Pause" : "Go on"; clk.setAttribute("aria-label", end ? "Pause the focus timer" : "Go on with the focus timer"); show(); }); setInterval(function () { if (end) show(); }, 250);

    /* three friends on the shelf above the pictures: they stroll, stop, and jump when you pat them */
    var PETS = [];
    function cheer(p) { clearTimeout(p.h); p.el.classList.add("happy"); p.h = setTimeout(function () { p.el.classList.remove("happy"); }, 1500); }
    function pets() { [["cat", 0.62], ["capy", 0.78], ["duck", 0.9]].forEach(function (q, i) { if (small.matches && i === 1) return; var d = document.createElement("div"); d.className = "pet"; d.innerHTML = "<i>" + PetArt.svg(q[0], 0, i === 1 ? "krama" : "") + "</i>"; $("#pets").appendChild(d); var p = { el: d, x: q[1], to: q[1], wait: 60 + i * 50, face: 1 }; PETS.push(p); d.addEventListener("click", function () { cheer(p); }); place(p); }); }
    function place(p) { p.el.style.transform = "translateX(" + (p.x * (W || innerWidth) - 50).toFixed(1) + "px)"; p.el.firstChild.style.transform = "scaleX(" + p.face + ")"; }
    function walk() { PETS.forEach(function (p) { var d = p.to - p.x, go = Math.abs(d) > 0.004; if (go) { p.face = d < 0 ? 1 : -1; p.x += Math.sign(d) * 1.4 / W; } else if (--p.wait < 0) { p.wait = 120 + Math.random() * 260; p.to = clamp(p.x + (Math.random() - 0.5) * 0.4, small.matches ? 0.15 : 0.45, 0.95); } p.el.classList.toggle("walk", go); place(p); }); }
  })();

  /* ------------------------------------------------------------------ 8. looks */
  (function () {
    var box = $("#looks"), list = $("#lk"), pic = $("#lk-w"), cur = "studio", used = false, n = 0, L = [["studio", "Black and White", "#0e0e0e", "#f2f2f2", "#f2f2f2", "Anton"], ["reading-room", "Reading Room", "#faf9f5", "#141413", "#cc785c", "Cormorant Garamond"], ["night-session", "Night Session", "#121212", "#ffffff", "#1ed760", "Figtree"], ["pop-block", "Pop Block", "#ffe45c", "#111111", "#ff5252", "Inter"], ["deep-lab", "Deep Lab", "#00211c", "#ffffff", "#ff7759", "Space Grotesk"], ["clay", "Clay Play", "#e2d8f7", "#2e2a3a", "#d9796c", "Inter"], ["brass-works", "Brass Works", "#f3e2bd", "#2b1a0e", "#a85f22", "IM Fell English SC"], ["heads-up", "Heads-Up", "#05090d", "#e0fbff", "#00e5ff", "IBM Plex Mono"], ["orbit", "Orbit", "#e9e2dd", "#141413", "#cf4500", "Sofia Sans"]];
    list.innerHTML = L.map(function (l) { return '<button type="button" data-l="' + l[0] + '" aria-pressed="' + (l[0] === cur) + '" style="font-family:\'' + l[5] + "',var(--f-body)" + (l[5] === "Anton" ? "" : ";font-weight:" + (l[5] === "Cormorant Garamond" ? 600 : l[5] === "IM Fell English SC" ? 400 : 700)) + '">' + l[1] + "</button>"; }).join("");
    function wear(id) {
      if (id === cur) return; cur = id; var l = L.filter(function (x) { return x[0] === id; })[0]; box.style.setProperty("--lb", l[2]); box.style.setProperty("--li", l[3]); box.style.setProperty("--la", l[4]); root.style.setProperty("--look-b", l[2]); root.style.setProperty("--look-i", l[3]);
      all("button", list).forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.l === id); }); var im = new Image(); wear.im = im; im.alt = "The trip plan in the " + l[1] + " look"; im.width = 1440; im.height = 900; im.src = "/assets/landing/l-" + id + ".webp"; var go = function () { if (wear.im !== im) return; im.className = "come"; pic.appendChild(im); setTimeout(function () { all("img", pic).slice(0, -1).forEach(function (o) { if (wear.im === im) o.remove(); }); }, 720); }; (im.decode ? im.decode() : Promise.resolve()).then(go, go);
    }
    root.style.setProperty("--look-b", L[0][2]); root.style.setProperty("--look-i", L[0][3]);
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { used = true; wear(b.dataset.l); } });
    list.addEventListener("pointerover", function (e) { var b = e.target.closest("button"); if (b && e.pointerType === "mouse") { used = true; wear(b.dataset.l); } });
    near(box, function () { var f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Figtree:wght@700&family=IBM+Plex+Mono:wght@600&family=IM+Fell+English+SC&family=Sofia+Sans:wght@700&family=Space+Grotesk:wght@700&display=swap"; document.head.appendChild(f); });
    /* it tries a few on by itself, until you do */
    var on = false; seen(box, function (v) { on = v; }, 0.55); setInterval(function () { if (!on || used || calm.matches || document.hidden || n >= L.length) return; n++; wear(L[n % L.length][0]); }, 2600);
  })();

  /* ------------------------------------------------------------------ 9. the keyboard */
  var keysOn = false, tap;
  (function () {
    var out = $("#ks-out"), kb = $("#kb"), cur = "", stop = 0, IMG = function (n, w, h, alt, pad) { return '<img class="shot' + (pad ? " pad" : "") + '" src="/assets/landing/k-' + n + '.webp" width="' + w + '" height="' + h + '" alt="' + alt + '">'; };
    var HELLO = ["Good morning", "Bonjour", "おはよう", "អរុណសួស្តី", "좋은 아침", "Buenos días", "สวัสดีตอนเช้า", "早上好", "Chào buổi sáng"], STORY = "The lamp in the hall was never for us. It was for whoever came home last.", PET = ["fox", "panda", "pen", "axo", "octo", "drag", "robo", "hedge", "frog", "koala", "bee", "bun"];
    var every = function (f, ms) { clearInterval(stop); if (!calm.matches) stop = setInterval(f, ms); };
    var K = {
      w: ["Web beside it", "Open a website next to your note and write while you read.", function () { return '<div class="duo"><div><b>Flat hunting</b>Third floor, no lift.<br>Big kitchen window.<br>Ask about the noise.</div><div><span class="url">riverside-flats.example</span><b>Two rooms by the river</b>Light, quiet, close to the market. Free from March.</div></div>'; }],
      e: ["Export", "Your notes are yours. Take them anywhere.", function () { return '<div class="fmts"><span>PDF</span><span>Markdown</span><span>Web page</span><span>Plain text</span></div>'; }],
      r: ["Record", "Talk. It turns into a clean note.", function () { var h = "", r = rng(4); for (var i = 0; i < 38; i++) h += '<i style="--h:' + Math.round(18 + r() * 80) + ";--n:" + i + '"></i>'; return '<div><div class="wave">' + h + '</div><p class="said">Move the sofa under the window. Measure it first.</p></div>'; }],
      t: ["Translate", "Nine languages, one tap.", function (v) { var i = 0; v.innerHTML = '<div class="big-t">' + HELLO[0] + "</div>"; every(function () { v.firstChild.textContent = HELLO[++i % HELLO.length]; }, 1100); }],
      i: ["Image to text", "Take a photo of the paper. Get the words.", function () { return '<div class="photo"><div>eggs<br>candles<br>something nice for Mum</div><ul><li>Eggs</li><li>Candles</li><li>Something nice for Mum</li></ul></div>'; }],
      o: ["Offline", "No signal? Keep writing. It catches up later.", function () { return '<div class="offl"><div><i></i>Somewhere over the sea</div><div><i></i>Saved on this computer</div></div>'; }],
      p: ["Pets", "Twenty-four of them. They nap when you do.", function (v) { load("/pet-art.js").then(function () { v.innerHTML = '<div class="pg">' + PET.map(function (k) { return PetArt.svg(k, 0, ""); }).join("") + "</div>"; }); }],
      a: ["Ask", "Ask anything about the note you have open.", function () { return '<div class="duo"><div><b>You</b>What did we forget?</div><div><b>Studio</b>Nobody has booked day 5, and the umbrella is still not ticked.</div></div>'; }],
      s: ["Share", "Send a link. They can read it, or write with you.", function (v) { v.innerHTML = '<div class="lnk"><code>spacebar / six-days-in-kyoto</code><div><button type="button" aria-pressed="true">Can read</button><button type="button" aria-pressed="false">Can edit</button></div></div>'; v.onclick = function (e) { var b = e.target.closest("button"); if (b) all("button", v).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); }; }],
      d: ["Diagrams", "Say what leads to what. It draws the boxes.", function () { return IMG("diagram", 1368, 484, "A small diagram about watering plants"); }],
      f: ["Find and replace", "Change your mind everywhere at once.", function (v) { v.innerHTML = '<p class="fnd" style="max-width:none;margin:0;color:inherit">Add the <mark>salt</mark>. Taste it. More <mark>salt</mark>. No, less <mark>salt</mark>.</p>'; var i = 0, m = all("mark", v), sw = function () { var x = m[i++ % 3]; x.textContent = i > 3 ? "salt" : "lime"; x.classList.toggle("ok", i <= 3); if (i > 5) i = 0; }; if (calm.matches) m.forEach(function (x) { x.textContent = "lime"; x.className = "ok"; }); every(sw, 800); }],
      g: ["Graph", "A calculator that can draw, right in the note.", function () { return IMG("calc", 920, 1006, "The calculator showing a sine wave"); }],
      h: ["History", "Drag back in time and watch it write itself.", function (v) { v.innerHTML = '<div class="hst"><p></p><input type="range" min="0" max="100" value="100" aria-label="Go back in time"></div>'; var p = $("p", v), r = $("input", v), put = function () { p.textContent = STORY.slice(0, Math.round(STORY.length * r.value / 100)); }, n = 0; r.oninput = function () { clearInterval(stop); put(); }; put(); every(function () { n = (n + 1) % 130; r.value = Math.min(100, n); put(); }, 50); }],
      c: ["Code", "Write Python or JavaScript and run it on the spot.", function () { return IMG("code", 1376, 548, "Python code in a note, with its output under it"); }],
      m: ["Maths", "Type it the way you’d say it. It comes out neat.", function () { return IMG("maths", 1360, 152, "The volume of a water tank", 1); }]
    };
    kb.innerHTML = ["qwertyuiop", "asdfghjkl", "zxcvbnm"].map(function (r) { return '<div class="kr">' + r.split("").map(function (k) { return K[k] ? '<button type="button" class="k" data-k="' + k + '" aria-label="' + k.toUpperCase() + ": " + K[k][0] + '"><span>' + k.toUpperCase() + "</span></button>" : '<div class="k off" data-k="' + k + '" aria-hidden="true"><span>' + k.toUpperCase() + "</span></div>"; }).join("") + "</div>"; }).join("") + '<div class="kr"><button type="button" class="k sp" data-k=" " aria-label="Space: go on"><span>space</span></button></div>';
    function show(k) { cur = k; clearInterval(stop); all(".k", kb).forEach(function (b) { b.classList.toggle("on", b.dataset.k === k); }); var f = K[k]; out.innerHTML = "<div><h3>" + f[0] + "</h3><p>" + f[1] + '</p></div><div class="ks-v"></div>'; var v = $(".ks-v", out), h = f[2](v); if (typeof h === "string") v.innerHTML = h; }
    tap = function (k) { var b = $('.k[data-k="' + (/^[a-z]$/.test(k) ? k : "none") + '"]', kb); if (!b) return; if (K[k]) { if (k !== cur) show(k); } else { b.classList.add("on"); setTimeout(function () { b.classList.remove("on"); }, 160); } };
    kb.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.k === " ") next(1); else show(b.dataset.k); });
    kb.addEventListener("pointerover", function (e) { var b = e.target.closest("button"); if (b && e.pointerType === "mouse" && K[b.dataset.k] && b.dataset.k !== cur) show(b.dataset.k); });
    seen($("#ks"), function (v) { keysOn = v; if (!v) clearInterval(stop); else show(cur || "p"); }, 0.3);
  })();

  /* ------------------------------------------------------------------ 10. the last press */
  var sky2 = null; near($("#fin"), function () { sky2 = Orbit($("#sky2"), { words: false, grain: 2, type: 1, place: function (w, h) { return w <= 720 ? { r: Math.min(w * 0.4, h * 0.21), x: w * 0.5, y: h * 0.33 } : { r: Math.min(w * 0.27, h * 0.5), x: w * 0.5, y: h * 0.24 }; } }); }, "300px 0px");
})();
