/* The landing page of Spacebar (landing.html).
   The idea is the logo: a note-taker's helmet with a ring, over a space bar. What's on your mind goes round it, and the space bar moves the page.
   Three chapters, each with its own way of scrolling: Write (cards that stack, a wall of small ones, a line that runs), Draw (a camera over one
   big board, landing on the real canvas), Show (a flight through the title, then down becomes sideways through the pages of a talk).
   What is real here: the canvas is the app's own (canvas.js), the changes are marked by note-diff.js, the pile is sorted by tidy-sort.js, the tasks are the app's own page of them
   (tasks.js, on a board that is only here), the rows of who may do what wear the share dialog's styles, sums are
   read by math-read.js and calculator.js, the backgrounds are drawn by ambience.js and the pets by pet-art.js. They load only when you get near them.
   The cards play by themselves while they can be seen (film). The app pictures are screenshots and the battle is filmed from the game; the rewrites, the voice note and the first answers of the code are saved ones.
   Code that someone changed really runs (coderun.js).
   The note drawings in "Tidy" come from Tidy (MIT licence, (c) 2026 Chey Rotana: see tidy-license.txt). */
(function () {
  "use strict";
  var $ = function (q, r) { return (r || document).querySelector(q); }, all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)); };
  var root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 720px)"), TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var isLight = function () { return root.getAttribute("data-theme") === "light"; };
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var loaded = {}; function load(src) { return loaded[src] || (loaded[src] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); })); }
  function sheet(href) { if ($('link[href="' + href + '"]')) return; var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  /* run f once when el is close, and tell on(true/false) when it comes and goes */
  function near(el, f, margin) { var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); f(); } }, { rootMargin: margin || "700px 0px" }); o.observe(el); }
  function seen(el, on, t) { new IntersectionObserver(function (e) { on(e[e.length - 1].isIntersecting); }, { threshold: t || 0 }).observe(el); }

  /* a little film that plays again and again while it can be seen. say(ms) waits, and ends the film when it is out of sight or someone took over (stop) */
  function film(el, f, t) {
    var turn = 0, own = calm.matches;
    function go() { var me = ++turn, say = function (ms) { return wait(ms).then(function () { if (me !== turn) throw film; }); }; f(say).then(function () { if (me === turn) go(); }, function (e) { if (e !== film) console.error(e); }); }
    seen(el, function (v) { turn++; if (v && !own) go(); }, t || 0.45); return { stop: function () { own = true; turn++; }, on: function () { return !own; } };
  }

  /* ------------------------------------------------------------------ scenes: a function of how far you have scrolled through something */
  var scenes = [], VH = innerHeight;
  /* f(p, rect): p goes 0 to 1 while a tall section is pinned */
  function pinned(el, f) { scenes.push(function () { var b = el.getBoundingClientRect(); if (b.top < VH * 1.2 && b.bottom > -VH * 0.2) f(clamp(-b.top / Math.max(1, b.height - VH), 0, 1), b); }); }
  /* f(p): p goes 0 to 1 while the top of el travels from "from" to "to", in screen heights */
  function passing(el, from, to, f) { scenes.push(function () { var b = el.getBoundingClientRect(); if (b.top < VH * 1.3 && b.bottom > -VH * 0.3) f(clamp((from * VH - b.top) / ((from - to) * VH), 0, 1), b); }); }
  var part = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };

  /* ------------------------------------------------------------------ headings: cut into letters, fitted to one width, played once when you reach them */
  function letters(el, dead) { var i = 0; el.innerHTML = el.textContent.split(" ").map(function (w) { return '<span class="wd">' + w.split("").map(function (c) { var r = rng(i * 77 + 5); return '<span class="ch" style="--i:' + i++ + ";--x:" + ((r() - 0.5) * 3).toFixed(2) + ";--y:" + ((r() - 0.5) * 3).toFixed(2) + ";--r:" + Math.round((r() - 0.5) * 260) + '">' + esc(c) + "</span>"; }).join("") + "</span>"; }).join(" "); return i; }
  var locks = all(".lock");
  locks.forEach(function (h) {
    h.setAttribute("aria-label", (h.dataset.say || "") + h.textContent.replace(/\s+/g, " ").trim()); var n = 0; all(".ln", h).forEach(function (l) { l.setAttribute("aria-hidden", "true"); if (l.classList.contains("sub")) return; var k = letters(l); all(".ch", l).forEach(function (c) { c.style.setProperty("--i", +c.style.getPropertyValue("--i") + n); }); n += k; });
    h.style.setProperty("--late", { keys: n * 0.07 + 0.35, tumble: 0.75, flip: n * 0.034 + 0.35, fog: 0.9 }[h.dataset.fx] + "s");
    h.classList.add("wait"); var o = new IntersectionObserver(function (e) { if (!e[0].isIntersecting) return; o.disconnect(); h.classList.remove("wait"); h.classList.add("go"); }, { threshold: calm.matches ? 0 : 0.45 }); o.observe(h);
  });
  function fit() { locks.forEach(function (h) { var w = h.clientWidth; all(".ln", h).forEach(function (l) { l.style.fontSize = "100px"; var k = l.offsetWidth; l.style.fontSize = (w / k * 100).toFixed(2) + "px"; }); }); }
  fit(); if (document.fonts) document.fonts.ready.then(fit); var fitW = 0; addEventListener("resize", function () { if (fitW !== innerWidth + innerHeight) { fitW = innerWidth + innerHeight; fit(); } });
  all(".card h3,.st h3").forEach(function (h) { var i = 0; h.setAttribute("aria-label", h.textContent); h.innerHTML = h.textContent.split(" ").map(function (w) { return '<span class="w" aria-hidden="true"><span style="--i:' + i++ + '">' + esc(w) + "</span></span>"; }).join(" "); });
  /* the big words bend with the cap they are on */
  all(".card h3,.bx2 h3,.lp-foot a").concat([$("#tidy-go"), $(".fin-key em"), $(".lp-go b")]).forEach(KeyBend);
  all(".duel,.mood").forEach(function (c) { var g = document.createElement("i"); g.className = "gv"; c.appendChild(g); });

  /* ------------------------------------------------------------------ light and dark */
  var paints = [];
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { $("#nav").classList.toggle("scrolled", !es[es.length - 1].isIntersecting); }, { rootMargin: "-80px 0px 0px 0px" }).observe($("#top"));
  $("#theme").addEventListener("click", function () { var l = !isLight(); root.setAttribute("data-theme", l ? "light" : "dark"); try { localStorage.setItem("qc-theme", l ? "light" : "dark"); } catch (e) {} $('meta[name="theme-color"]').content = l ? "#ffffff" : "#0e0e0e"; paints.forEach(function (f) { f(); }); floor(true); });

  /* ------------------------------------------------------------------ the logo in 3D (WebGL) and what goes round it (2D) */
  /* the helmet itself is in shared/ui/helmet.js */
  var LEAN = HubHelmet.LEAN, FLAT = new Image(); FLAT.src = "/logo.svg"; /* without WebGL: the logo as it is */
  var WORDS = [["call mum", "that song", "Kyoto", "chapter 3", "soup", "names", "rent", "oat milk"], ["the big idea", "Tuesday", "gift for Lin", "run 5 km", "shop sign", "passport", "book club", "trains"], ["learn to swim", "new chairs", "talk on bees", "paint colours", "what if", "garden", "taxes", "bread, again"]];
  function Orbit(cv, o) {
    var c = cv.getContext("2d"), W = 0, H = 0, D = 1, on = false, raf = 0, last = 0, T = 12, helm = HubHelmet.model(), R = 1, cx = 0, cy = 0, roll = LEAN, face = -3.4, fs = 0, goal = 0, wr = 0, K = 0.3, REST = Math.asin(0.3), tau = REST, KT = Math.tan(REST), yaw = 0, vs = 0, vt = 0, vr = 0, held = false, R0 = 1, mx = 0, my = 0, tx = 0, ty = 0, hop = 0, vh = 0, wave = -1, gx = 0, r = rng(7), dust = [], stars = [], words = [], i;
    for (i = 0; i < 900; i++) { var u = r(), d = u < 0.7 ? 1.78 + r() * 0.5 : 1.78 + r() * 2; dust.push([d, r() * TAU, 0.5 + r() * r() * 1.7, 0.25 + r() * 0.75, (r() - 0.5) * 0.02]); }
    for (i = 0; i < 190; i++) stars.push([r(), r(), r() * r() * 1.5 + 0.4, r() * TAU]);
    /* every ring of words turns at the same speed, a step apart, so they never run into each other */
    var few = small.matches, OUT = few ? [2.13, 2.72] : [2.13, 2.98, 3.72]; if (o.words) OUT.forEach(function (d, k) { var list = WORDS[k].slice(0, few ? 6 : 8); list.forEach(function (w, n) { words.push({ w: w, r: d, a: (n + k / OUT.length) / list.length * TAU + 0.2, at: null }); }); });
    function size() { var b = cv.getBoundingClientRect(); D = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = Math.round(W * D); cv.height = Math.round(H * D); var g = o.place(W, H); R0 = R = g.r; cx = gx = g.x; cy = g.y; pose(); if (o.moved) o.moved(cx, cy, R0); draw(); }
    function pose() { K = Math.sin(tau); KT = Math.tan(tau); }
    /* a point on the ring: angle, distance -> screen x, y and depth (-1 behind, 1 in front) */
    function at(a, d) { var x = Math.cos(a) * d, z = Math.sin(a) * d, y = z * K, q = roll + tx * 0.05, cr = Math.cos(q), sr = Math.sin(q); return [cx + (x * cr + y * sr) * R, cy + (-x * sr + y * cr) * R - hop, z / d]; }
    /* the face stays clear: what passes in front of it fades out and comes back on the other side */
    function clear(x) { return ease(clamp((Math.abs(x - cx) / R - 0.95) / 0.5, 0, 1)); }
    function push(d) { if (wave < 0) return d; var f = 1.3 + wave * 3.6, k = Math.exp(-wave * 1.9) * 0.34; return d + k * Math.exp(-(d - f) * (d - f) * 7); }
    function draw() {
      c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); var lite = isLight(), ink = lite ? "10,14,24" : "242,246,255", i, p, s, q;
      c.fillStyle = "rgb(" + ink + ")"; for (i = 0; i < stars.length; i++) { s = stars[i]; c.globalAlpha = (lite ? 0.16 : 0.5) * (0.6 + 0.4 * Math.sin(T * 0.9 + s[3])); q = s[2] * (lite ? 0.9 : 1); c.fillRect(s[0] * W + tx * 6 * s[2], s[1] * H + ty * 6 * s[2], q, q); }
      var turn = roll + tx * 0.05, pass = function (front) {
        /* dust along the way of the words: the ring itself is part of the model */
        c.fillStyle = lite ? "#1c6fd0" : "#bfe0ff"; for (var i = 0; i < dust.length; i++) { s = dust[i]; var a = s[1] + T * 0.16 / Math.pow(s[0], 1.5) * 2 + yaw; if (Math.sin(a) > 0 !== front) continue; p = at(a, push(s[0])); c.globalAlpha = (front ? clear(p[0]) : 1) * s[3] * (front ? 0.95 : 0.5) * (s[0] > 2.7 ? 0.45 : 1); q = s[2] * (0.75 + 0.35 * p[2]) * o.grain; c.fillRect(p[0], p[1] + s[4] * R, q, q); }
        c.textAlign = "center"; c.textBaseline = "middle"; words.forEach(function (w) {
          var a = w.a + T * 0.06 + yaw, k = w.at ? clamp((T - w.at.t) / 1.15, 0, 1) : 1; if ((Math.sin(a) > 0 || k < 1) !== front) return; p = at(a, push(w.r)); var z = 0.5 + p[2] * 0.5, sz = mix(12, 20, z) * o.type, x = p[0], y = p[1], al = mix(0.34, 1, z);
          if (k < 1) { var e = ease(k); al = 1; x = mix(w.at.x, x, e); y = mix(w.at.y, y, e) - Math.sin(e * Math.PI) * 70; sz = mix(w.at.s, sz, e); } else if (front) al *= clear(x); if (al < 0.02) return;
          var hot = w.at ? clamp(1 - (T - w.at.t - 1.15) / 5, 0, 1) : 0; c.globalAlpha = al; c.font = (hot ? "700 " : "600 ") + sz.toFixed(1) + "px Inter,system-ui,sans-serif"; if (x < -90 || x > W + 90) return;
          if (front) { c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = lite ? "#fff" : "#0e0e0e"; c.globalAlpha = al * 0.75; c.strokeText(w.w, x, y); c.globalAlpha = al; }
          c.fillStyle = hot ? (lite ? "#0a5cc0" : "#54a9ff") : "rgb(" + ink + ")"; c.fillText(w.w, x, y);
        }); c.globalAlpha = 1;
      };
      pass(false);
      var S = R * 4, sway = calm.matches ? -0.42 : -0.12 + Math.sin(T * 0.55) * 0.34, img = helm && helm(S * D, face + sway + tx * 0.42, tau, turn, ty * 0.16, calm.matches ? 1 : clamp(wr, 0, 1), lite); if (img) c.drawImage(img, cx - S / 2, cy - S / 2 - hop, S, S); else if (FLAT.complete && FLAT.naturalWidth) c.drawImage(FLAT, cx - R * 1.78, cy - R * 1.12 - hop, R * 3.56, R * 2.41); else FLAT.addEventListener("load", draw, { once: true });
      pass(true);
    }
    function frame(now) {
      raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; T += dt; tx += (mx - tx) * 0.06; ty += (my - ty) * 0.06; var born = o.intro && !calm.matches ? clamp((T - 12) / 1.5, 0, 1) : 1; R = R0 * (born < 1 ? 1 - Math.pow(1 - born, 4) * Math.cos(born * 7) : 1);
      /* let go and it swings back to its own axis, and the spin you gave it dies out slowly */
      if (!held) { vt += ((REST + ty * 0.05 - tau) * 46 - vt * 5.4) * dt; tau += vt * dt; vr += ((LEAN - roll) * 46 - vr * 5.4) * dt; roll += vr * dt; yaw += vs * dt; vs *= Math.exp(-dt * 0.9); fs += ((goal - face) * 17 - fs * 5.6) * dt; face += fs * dt; } wr += dt * 0.62; pose();
      cx += (gx - cx) * 0.07; vh += (-hop * 190 - vh * 11) * dt; hop += vh * dt; if (wave >= 0) { wave += dt; if (wave > 2.4) wave = -1; } draw();
    }
    function run() { cancelAnimationFrame(raf); raf = 0; if (on && !document.hidden && !calm.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (on) draw(); }
    seen(cv, function (v) { on = v; run(); }); document.addEventListener("visibilitychange", run); calm.addEventListener("change", run); new ResizeObserver(size).observe(cv); paints.push(function () { draw(); });
    if (matchMedia("(hover:hover)").matches) addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    if (document.fonts) document.fonts.ready.then(draw);
    return { over: function (x) { gx = x; if (o.moved) o.moved(x, cy, R0); if (!raf) { cx = x; draw(); } }, hold: function (v) { held = v; if (v) { vs = vt = vr = fs = 0; return; } goal = Math.round((face + fs * 0.3) / TAU) * TAU; if (calm.matches) { tau = REST; roll = LEAN; face = goal; pose(); draw(); } },
      turn: function (dx, dy, dt) { var a = -dx / (R * 1.15), b = dy / (R * 1.5), c0 = dx / R * 0.09; yaw += a; face -= a; fs = clamp(mix(fs, -a / dt, 0.4), -14, 14); tau = clamp(tau + b * (Math.abs(tau) > 1 && b * tau > 0 ? 0.35 : 1), -1.32, 1.32); roll -= c0; vs = clamp(mix(vs, a / dt, 0.4), -14, 14); vt = clamp(mix(vt, b / dt, 0.4), -9, 9); if (!raf) { pose(); draw(); } },
      still: function () { vs = vt = fs = 0; }, kick: function (f) { if (calm.matches) return; vh += (f || 1) * R * 1.9; wave = 0; wr = -0.15; if ((f || 1) > 0.6) goal += TAU; },
      add: function (w, x, y, s) { var ks = words.filter(function (q) { return q.at; }).length, rr = few ? 2.42 : [2.55, 3.35][ks % 2]; words.push({ w: w, r: rr, a: [0.42, 2.62, 0.02, 3.02, 0.62, 2.42, -0.3][ks % 7] - T * 0.06 - yaw, at: { t: calm.matches ? -99 : T, x: x, y: y, s: s } }); if (words.length > 34) words.splice(words.findIndex(function (q) { return !q.at; }) < 0 ? 0 : words.findIndex(function (q) { return !q.at; }), 1); if (!raf) draw(); } };
  }

  /* ------------------------------------------------------------------ 1. hero */
  /* the part of the sky you can take hold of follows the helmet and its ring */
  function ring(el) { return function (x, y, r) { var s = el.style; s.width = r * 4.3 + "px"; s.height = r * 2.5 + "px"; s.transform = "translate(" + (x - r * 2.15) + "px," + (y - r * 1.25) + "px) rotate(-15deg)"; }; }
  var sky = Orbit($("#sky"), { words: true, intro: true, moved: ring($("#grab")), grain: small.matches ? 0.85 : 1.15, type: small.matches ? 0.74 : 1, place: function (w, h) { return w <= 720 ? { r: Math.min(w * 0.185, h * 0.094), x: w * 0.5, y: 50 + h * 0.13 } : h < 760 ? { r: h * 0.17, x: w * 0.5, y: h * 0.3 } : { r: Math.min(h * 0.195, w * 0.2), x: w * 0.5, y: h > w ? h * 0.37 : h * 0.325 }; } });
  var launch = $("#launch"), say = $("#thought");
  /* SPACE and BAR are stretched to the same width, one each side of the key; what you type sits on the key, as wide as the key */
  function halves() {
    var h = $(".hero-h"), W = h.clientWidth, kw = launch.offsetWidth, side = small.matches ? W : (W - kw) / 2 - W * 0.012;
    ["#w1", "#w2"].forEach(function (q) { var w = $(q), t = w.firstElementChild; t.style.transform = ""; w.style.width = side + "px"; t.style.transform = "scaleX(" + (side / t.offsetWidth).toFixed(4) + ")"; });
    var top = $("#top").getBoundingClientRect(), k = (small.matches ? h : launch).getBoundingClientRect(), b = $("#say").style; b.setProperty("--sx", k.left - top.left + "px"); b.setProperty("--sw", k.width + "px"); b.setProperty("--sb", top.bottom - k.top + 10 + "px"); b.setProperty("--sf", Math.min(34, k.width / 12.7).toFixed(1) + "px"); sky.over(innerWidth / 2);
  }
  halves(); if (document.fonts) document.fonts.ready.then(halves); addEventListener("resize", halves);
  function press(el) { el.classList.add("hit"); setTimeout(function () { el.classList.remove("hit"); }, 130); }
  launch.addEventListener("click", function () { press(launch); sky.kick(1); next(1); });
  function fling() { var t = say.value.trim(); if (!t) return false; var b = say.getBoundingClientRect(), h = $("#top").getBoundingClientRect(); sky.add(t, b.left + b.width / 2 - h.left, b.top + b.height / 2 - h.top, parseFloat(getComputedStyle(say).fontSize)); sky.kick(0.5); press(launch); say.value = ""; say.placeholder = "and another"; return true; }
  say.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); if (!fling()) { say.blur(); down = true; bar(1); } } if (e.key === "Escape") say.blur(); });
  /* phones don't send key names, so look at what arrived */
  say.addEventListener("input", function () { if (/\s$/.test(say.value) && say.value.trim()) fling(); });
  $("#say").addEventListener("submit", function (e) { e.preventDefault(); fling(); });

  /* take the helmet and turn it: let go and it looks at you again. A tap makes it hop */
  function spin(el, orbit) {
    var id = null, x = 0, y = 0, t = 0, far = 0;
    el.addEventListener("pointerdown", function (e) { if (e.button) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (q) {} x = e.clientX; y = e.clientY; t = performance.now(); far = 0; el.classList.add("on"); orbit.hold(true); });
    el.addEventListener("pointermove", function (e) { if (e.pointerId !== id) return; var n = performance.now(), dx = e.clientX - x, dy = e.clientY - y; far += Math.abs(dx) + Math.abs(dy); orbit.turn(dx, dy, Math.max(0.008, (n - t) / 1000)); x = e.clientX; y = e.clientY; t = n; });
    function drop(e) { if (e.pointerId !== id) return; id = null; el.classList.remove("on"); if (performance.now() - t > 90) orbit.still(); orbit.hold(false); if (far < 5 && e.type === "pointerup") orbit.kick(0.7); }
    el.addEventListener("pointerup", drop); el.addEventListener("pointercancel", drop);
  }
  spin($("#grab"), sky);

  /* ------------------------------------------------------------------ the way in: the logo's ring opens round it (landing.css). Its shape follows the button's size */

  /* ------------------------------------------------------------------ 2. the key becomes the app */
  var open = $("#open"), win = $("#win"), figs = all("figure", win), tags = all(".open-w b"), stage = -2;
  function openAt(p) {
    var g = calm.matches ? 1 : clamp(p / 0.28, 0, 1), e = ease(g), kw = small.matches ? 0.92 : 0.5, kh = small.matches ? 0.13 : 0.2;
    win.style.setProperty("--cx", (1 - e) * (1 - kw) * 50 + "%"); win.style.setProperty("--ct", (1 - e) * (1 - kh) * 100 + "%"); win.style.setProperty("--co", clamp(1 - (g - 0.3) / 0.35, 0, 1)); win.style.setProperty("--full", g > 0.98 ? 1 : 0); win.style.setProperty("--cr", mix(14, small.matches ? 26 : 16, e) + "px");
    var s = g < 0.45 ? -1 : p < 0.52 ? 0 : p < 0.78 ? 1 : 2; if (s === stage) return; stage = s;
    figs.forEach(function (f, i) { f.classList.toggle("on", i === Math.max(0, s)); }); tags.forEach(function (t, i) { i--; t.className = i === s ? "on" : i < s ? "was" : ""; });
  }

  near(open, function () { all("img", win).forEach(function (i) { if (i.offsetParent && i.decode) { i.loading = "eager"; i.decode().catch(function () {}); } }); }, "900px 0px");
  pinned(open, openAt);

  /* ------------------------------------------------------------------ the space bar: every press pushes down what is in front of you, then takes you on */
  /* signed in here before Spacebar had its own address: this gives that sign-in to both */
  try { if (localStorage.getItem("sync:user")) fetch("/api/auth/me").catch(function () {}); } catch (e) {}

  var stops = [], nav = $("#nav"), aim = null, tapped = null;
  /* a stop: where it is, whose it is, and which one of its own it is */
  function measure() { VH = innerHeight; var end = root.scrollHeight - VH; stops = []; all("[data-stop]").forEach(function (s) { var b = s.getBoundingClientRect(), top = b.top + scrollY, pad = parseFloat(getComputedStyle(s).paddingTop) || 0; (s.dataset.at || "0").split(",").forEach(function (q, i) { stops.push({ y: Math.round(clamp("mid" in s.dataset ? top + pad / 2 - (VH - b.height) / 2 : top + Math.max(0, b.height - VH) * q, 0, end)), k: s.id || "talk", i: i }); }); }); stops.sort(function (a, b) { return a.y - b.y; }); }
  var gl = 0; function stopGlide() { cancelAnimationFrame(gl); gl = 0; aim = null; } ["wheel", "touchstart", "pointerdown"].forEach(function (n) { addEventListener(n, stopGlide, { passive: true }); });
  function glide(y, ms, how, then) { stopGlide(); var a = scrollY, d = y - a, t0 = performance.now(); if (calm.matches) { scrollTo(0, y); return; } aim = y; ms = ms || clamp(Math.abs(d) * 0.6, 600, 1900); how = how || ease; (function f(n) { var k = clamp((n - t0) / ms, 0, 1); scrollTo(0, a + d * how(k)); if (k < 1) gl = requestAnimationFrame(f); else { gl = 0; aim = null; if (then) then(); } })(t0); }

  /* how you arrive somewhere: the shortest time it takes, and the way it moves */
  var WAY = { drop: function (k) { return Math.pow(k, 2.3); }, sail: function (k) { return (1 - Math.cos(Math.PI * k)) / 2; }, flick: function (k) { return 1 - Math.pow(1 - k, 4); }, rush: function (k) { return k < 0.6 ? 0.62 * Math.pow(k / 0.6, 3) : 1 - 0.38 * Math.pow((1 - k) / 0.4, 2.4); }, spring: function (k) { return 1 + 2.1 * Math.pow(k - 1, 3) + 1.1 * Math.pow(k - 1, 2); } };
  var MOVE = { top: [1100, "sail"], open: [1300, "sail"], write: [900, "spring"], cards: [560, "drop"], bento: [900, "spring"], draw: [1500, "sail"], zoom: [900, "rush"], talk: [1500, "rush"], run: [620, "flick"], send: [900, "spring"], looks: [480, "flick"], fin: [1300, "sail"] };

  /* things go down like keys and stay down for as long as you hold the bar */
  var held = [];
  /* a keycap goes down inside its case, which stays where it is */
  /* the pieces of the board (.st) are already moved by half their size, so a press adds to that */
  function sunk(el, n) { return el.matches(".st") ? "-50% calc(-50% + " + n + "px)" : "0 " + n + "px"; }
  function push(el, deep, wait) { if (!el || calm.matches || !el.animate) return; deep = deep || 10; var cap = el.matches(".card,.bx2"), w = cap && getComputedStyle(el), lo = cap ? { borderTopWidth: w.borderBottomWidth, borderBottomWidth: w.borderTopWidth, borderTopColor: "rgba(0,0,0,.36)", borderBottomColor: "rgba(0,0,0,.2)" } : { translate: sunk(el, deep), scale: String(1 - Math.min(0.03, deep / 400)) }; held.push({ el: el, lo: lo, deep: deep, cap: cap, a: el.animate([{}, lo], { duration: 80, delay: wait || 0, easing: "ease-out", fill: "forwards" }), end: performance.now() + (wait || 0) + 130 }); }
  function lift() { held.splice(0).forEach(function (h) { setTimeout(function () { if (h.cap) { h.el.animate([h.lo, {}], { duration: 140, easing: "ease-out" }); return h.a.cancel(); } var up = { translate: sunk(h.el, -h.deep * 0.45), scale: "1.004", offset: 0.42 }; h.el.animate([h.lo, up, {}], { duration: 420, easing: "ease-out" }); h.a.cancel(); }, Math.max(0, h.end - performance.now())); }); }
  function wave(l, deep, gap) { l.forEach(function (el, i) { push(el, deep, i * gap); }); }
  /* a card that drops into place shakes a little */
  function thud(el) { if (el && el.animate && !calm.matches) el.animate([{}, { translate: "0 9px", scale: ".988", offset: 0.3 }, { translate: "0 -3px", offset: 0.65 }, {}], { duration: 340, easing: "ease-out" }); }
  function onTop(q) { return all(q).filter(function (c) { var b = c.getBoundingClientRect(); return b.top < VH * 0.5 && b.bottom > VH * 0.5; }).pop(); }
  function cardsNow() { var c = small.matches ? onTop(".card") : onTop(".lay"); return !c ? [] : c.matches(".card") ? [c] : all(".card", c); }
  function letters2(q) { var h = $(q), c = h ? all(".ch", h) : []; wave(c, c.length ? parseFloat(getComputedStyle(c[0]).fontSize) * 0.07 : 0, 16); }
  var DOWN = {
    top: function () { press(launch); sky.kick(1); },
    open: function () { push($("#win"), 12); },
    write: function () { letters2("#write h2"); },
    cards: function () { wave(cardsNow(), 12, 60); },
    bento: function () { wave(all(".bx2.go"), 10, 45); },
    draw: function (i) { push(i < 4 ? $(".st.s" + i) : $("#board"), 14); },
    zoom: function () { var c = $("#zoom canvas"); if (!calm.matches && c.animate) c.animate([{}, { scale: "1.05", offset: 0.3 }, {}], { duration: 420, easing: "ease-out" }); },
    talk: function () { letters2(".show-in h2"); },
    run: function (i, dir) { press($('.phone [data-n="' + dir + '"]')); push(all(".pg2")[i], 12); },
    send: function () { wave(all("#send b"), 9, 70); },
    looks: function () { push($('#lk [aria-pressed="true"]'), 5); push($("#lk-w"), 10, 40); }
  };

  function next(dir) {
    measure(); var y = aim == null ? scrollY : aim, l = stops.filter(function (s) { return dir < 0 ? s.y < y - 12 : s.y > y + 12; }), to = dir < 0 ? l.pop() || stops[0] : l[0]; if (!to) return;
    var m = MOVE[to.k]; glide(to.y, clamp(Math.abs(to.y - scrollY) * 0.55, m[0], 2000), WAY[m[1]], to.k === "cards" && dir > 0 ? function () { cardsNow().forEach(thud); } : null);
  }
  /* one press of the bar. At the end it is the big key that goes down, and Spacebar opens */
  var leaving = false;
  function bar(dir) {
    measure(); var y = aim == null ? scrollY : aim, last = stops[stops.length - 1];
    if (dir > 0 && y >= last.y - 12) { if (leaving || scrollY < last.y - VH * 0.4) return; leaving = true; $("#go").classList.add("hit"); if (sky2) sky2.kick(1); if (belt) belt(); setTimeout(function () { location.href = $("#go").href; }, calm.matches ? 0 : 480); return; }
    var here = stops.reduce(function (a, b) { return Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a; }); lift(); if (DOWN[here.k]) DOWN[here.k](here.i, dir);
    if (calm.matches) next(dir); else setTimeout(function () { next(dir); }, 95);
  }
  addEventListener("pageshow", function () { leaving = false; $("#go").classList.remove("hit"); });
  /* a button you clicked with the mouse gives the bar back. One you reached with Tab keeps it */
  addEventListener("click", function (e) { if (e.detail) tapped = e.target.closest("button,a,input[type=range]"); }); addEventListener("focusin", function (e) { if (e.target !== tapped) tapped = null; });
  var down = false; addEventListener("keyup", function (e) { if (e.key === " ") { down = false; lift(); } }); addEventListener("blur", function () { down = false; lift(); });
  addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return; var t = e.target, busy = t.closest && t.closest("input:not([type=range]),textarea,select,button,a,[contenteditable],[role=slider],.cv");
    if (e.key === " " && busy && busy === tapped) { busy.blur(); busy = null; }
    if (e.key === " " && !busy) { e.preventDefault(); if (e.repeat) return; down = true; bar(e.shiftKey ? -1 : 1); return; }
    if (busy && t.closest("input,textarea,.cv")) return;
    if (e.key.length === 1 && /\S/.test(e.key)) { if (scrollY < innerHeight * 0.4 && !busy) say.focus({ preventScroll: true }); }
  });

  /* what floats on top wears the colours of the floor under it: [floor, ink] */
  var FLOOR = { draw: ["var(--board)", "var(--ink)"], looks: ["var(--look-b)", "var(--look-i)"], show: ["var(--show-b)", "var(--show-i)"], swap: ["var(--show-i)", "var(--show-b)"] }, secs = all("main > section"), zoomed = 0, swapped = false, here = "";
  function floor(force) { var s = secs.filter(function (x) { var b = x.getBoundingClientRect(); return b.top <= 44 && b.bottom > 44; })[0], k = s ? s.id : ""; if (k === "show" && zoomed < 0.92) k = swapped ? "swap" : "draw"; if (k === here && !force) return; here = k; var f = FLOOR[k] || ["var(--bg)", "var(--ink)"]; nav.style.setProperty("--b", f[0]); nav.style.setProperty("--i", f[1]); }
  var tick = false; function onScroll() { if (tick) return; tick = true; requestAnimationFrame(function () { tick = false; scenes.forEach(function (f) { f(); }); floor(); }); }
  addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", function () { VH = innerHeight; onScroll(); }); openAt(0);

  /* ------------------------------------------------------------------ 3. write */
  /* mess goes in, the AI makes sense of it. Each: what it is called, what was typed, what comes back */
  (function () {
    var box = $("#rw-t"), bar = $("#rw-b"), M = function (t) { return '<span class="math" data-tex="' + esc(t) + '"></span>'; }, tb = function (r) { return "<table>" + r.map(function (x, i) { return "<tr>" + x.map(function (c) { return i ? "<td>" + c + "</td>" : "<th>" + c + "</th>"; }).join("") + "</tr>"; }).join("") + "</table>"; };
    var node = function (x, y, w, t, c, d) { return '<g class="rw-n" style="--i:' + d + '">' + (t === "Dry?" ? '<path d="M' + (x + w / 2) + " " + (y - 14) + "l" + w / 2 + " 44-" + w / 2 + " 44-" + w / 2 + '-44z" fill="' + c + '"/>' : '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="60" rx="13" fill="' + c + '"/>') + '<text x="' + (x + w / 2) + '" y="' + (y + 36) + '">' + t + "</text></g>"; };
    var JOBS = [
      ["Fix spelling", "so the plan is we probaly leave friday early becuase the trains get really full and i think its about four hours, also someone shoud bring a umbrela", "<p>So the plan is we probably leave Friday early because the trains get really full, and I think it’s about four hours. Also, someone should bring an umbrella.</p>"],
      ["Equations", "roots are x = (-b +- sqrt(b^2 - 4ac)) / 2a   and the area under it from 0 to 1 is int x^2 dx = 1/3", "<p>The roots are</p><div>" + M("x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}") + "</div><p>and the area under it from 0 to 1 is</p><div>" + M("\\int_0^1 x^2 \\, dx = \\frac{1}{3}") + "</div>"],
      ["Table", "mon rice 45 min lin cooks, tues noodles 20 min dara, wed nobody cooked lol, thurs soup 35 min me", tb([["Day", "Dinner", "Time", "Cook"], ["Monday", "Rice", "45 min", "Lin"], ["Tuesday", "Noodles", "20 min", "Dara"], ["Wednesday", "–", "–", "Nobody"], ["Thursday", "Soup", "35 min", "Me"]])],
      ["Study notes", "photosynthesis = plants make sugar from light!! needs water + co2. light part in the thylakoid makes atp + nadph then calvin cycle in stroma makes the sugar. oxygen is just the leftovers", "<h4>Photosynthesis</h4><p>Plants turn light, water and CO₂ into sugar.</p><ol><li><b>Light reactions</b>, in the thylakoid: make ATP and NADPH</li><li><b>Calvin cycle</b>, in the stroma: builds the sugar</li></ol><p class=\"rw-k\"><b>Remember</b> Oxygen is what is left over.</p>"],
      ["Diagram", "check the soil. if its dry water it, if not wait a day and check again", '<svg viewBox="0 0 640 250"><g class="rw-a"><path pathLength="1" d="M160 125H206"/><path pathLength="1" d="M340 125C400 125 372 50 430 50"/><path pathLength="1" d="M340 125C400 125 372 200 426 200"/><path pathLength="1" d="M520 232C520 262 82 262 82 166"/></g><path class="rw-h" d="M197 117l10 8-10 8M419 42l10 8-10 8M419 192l10 8-10 8M74 173l8-10 8 10"/>' + node(4, 95, 156, "Check the soil", "#1971c2", 1) + node(210, 95, 130, "Dry?", "#6741d9", 3) + node(434, 20, 170, "Water it", "#2f9e44", 5) + node(434, 170, 170, "Wait a day", "#e8590c", 6) + "</svg>"],
      ["Code", "go through the marks, skip the ones that are missing, tell me the average", "<pre><b>def</b> <i>average</i>(marks):\n    known = [m <b>for</b> m <b>in</b> marks <b>if</b> m <b>is not</b> <u>None</u>]\n    <b>return</b> sum(known) / len(known)\n\n<b>print</b>(average([<u>14</u>, <u>None</u>, <u>17</u>, <u>11</u>]))</pre>"],
      ["Translate", "we leave early on friday. bring an umbrella and the snacks", '<dl><dt>Français</dt><dd>On part tôt vendredi. Prenez un parapluie et les en-cas.</dd><dt>ភាសាខ្មែរ</dt><dd lang="km">យើងចេញដំណើរពីព្រលឹមនៅថ្ងៃសុក្រ។ យកឆ័ត្រ និងអាហារសម្រន់មកផង។</dd><dt>日本語</dt><dd lang="ja">金曜日は早めに出発します。傘とお菓子を持ってきてください。</dd></dl>']];
    bar.innerHTML = JOBS.map(function (j) { return "<span>" + j[0] + "</span>"; }).join(""); var tabs = all("span", bar), at = 0;
    function answer(j) {
      box.className = "rw-t"; box.innerHTML = '<p class="rw-m">' + esc(j[1]) + "</p>" + j[2]; if (at === 0 && window.NoteDiff) { var a = document.createElement("div"), b = document.createElement("div"); a.innerHTML = "<p>" + esc(j[1]) + "</p>"; b.innerHTML = j[2]; if (NoteDiff.mark(a, b) > 0.2) { all("ins,del", b).forEach(function (x, i) { x.style.setProperty("--i", i); }); box.innerHTML = b.innerHTML; box.classList.add("df"); } }
      all(".math", box).forEach(function (m) { HubMath.draw(m); }); if (!box.classList.contains("df")) all("p,h4,li,tr,dt,dd,pre,div", box).forEach(function (x, i) { x.classList.add("rw-i"); x.style.setProperty("--i", i); });
    }
    function mark(i, hit) { tabs.forEach(function (t, n) { t.className = n === i ? hit ? "on hit" : "on" : ""; }); var t = tabs[i], x = t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2; bar.scrollTo({ left: x, behavior: calm.matches ? "auto" : "smooth" }); }
    near(box, function () { Promise.all([load("/features/notes/note-diff.js"), load("/features/notes/editor/math.js")]).then(function () {
      if (calm.matches) { mark(0); answer(JOBS[0]); return; }
      film($("#rw"), async function (say) {
        var j = JOBS[at], n; box.className = "rw-t raw"; box.textContent = ""; tabs.forEach(function (t) { t.className = ""; }); await say(120);
        for (n = 3; n < j[1].length + 3; n += 3) { box.textContent = j[1].slice(0, n); await say(14); }
        await say(180); mark(at, true); await say(120); mark(at); box.classList.add("think"); await say(350); answer(j); await say(2000); at = (at + 1) % JOBS.length;
      }, 0.4);
    }).catch(function () {}); });
  })();

  /* ------------------------------------------------------------------ write: three cards, each over the last */
  (function () {
    var C = all(".card"), Y = all(".lay");
    C.forEach(function (c) { new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); c.classList.add("go"); } }, { threshold: 0.3 }).observe(c); });
    /* a layer leans back as the next one covers it */
    if (!calm.matches) scenes.push(function () { var L = small.matches ? C : Y; if (L[0].getBoundingClientRect().top > VH || $("#cards").getBoundingClientRect().bottom < 0) return; var tops = L.map(function (c) { return c.getBoundingClientRect().top; }); L.forEach(function (c, i) { if (i === L.length - 1) return; var a = c.offsetHeight, k = clamp(1 - (tops[i + 1] - VH * 0.1) / a, 0, 1); c.style.transform = k ? "scale(" + (1 - k * 0.06).toFixed(4) + ") rotate(" + ((i % 2 ? 1.1 : -1.1) * k).toFixed(3) + "deg)" : ""; }); });

    /* maths: what you type is read by the app's own code, set by KaTeX and drawn by the calculator */
    var inp = $("#fx"), out = $("#fx-m"), cv = $("#fx-g"), box = cv.parentNode, f = null, hx = null, ready = false, k = 1, raf = 0;
    function graph() {
      var w = cv.clientWidth, h = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D); } var c = cv.getContext("2d"), u = w / 14, ox = w / 2, oy = h * 0.46, x, y; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, w, h);
      c.lineWidth = 1; for (x = -7; x <= 7; x++) { c.strokeStyle = x ? "#20272c" : "#59636b"; c.beginPath(); c.moveTo(ox + x * u, 0); c.lineTo(ox + x * u, h); c.stroke(); } for (y = -9; y <= 9; y++) { c.strokeStyle = y ? "#20272c" : "#59636b"; c.beginPath(); c.moveTo(0, oy + y * u); c.lineTo(w, oy + y * u); c.stroke(); }
      if (!f) return; c.strokeStyle = "#93b0f0"; c.lineWidth = 4; c.lineJoin = c.lineCap = "round"; c.beginPath(); var pen = false, was = 0; for (x = 0; x <= w * k; x += 1.5) { y = f((x - ox) / u); var py = oy - y * u; if (!isFinite(y) || Math.abs(py - was) > h * 3) pen = false; if (isFinite(y)) { if (pen) c.lineTo(x, py); else c.moveTo(x, py); pen = true; was = py; } } c.stroke();
      if (hx != null && k === 1) { y = f((hx - ox) / u); if (isFinite(y)) { py = oy - y * u; c.fillStyle = "#f1cd75"; c.beginPath(); c.arc(hx, py, 7, 0, TAU); c.fill(); c.font = "600 15px JetBrains Mono,monospace"; c.textAlign = hx > w - 130 ? "right" : "left"; c.fillText((Math.round((hx - ox) / u * 100) / 100) + ", " + Math.round(y * 100) / 100, hx + (hx > w - 130 ? -14 : 14), clamp(py - 12, 18, h - 10)); } }
    }
    function sweep() { cancelAnimationFrame(raf); if (calm.matches) { k = 1; graph(); return; } var t0 = performance.now(); (function s(n) { k = ease(clamp((n - t0) / 550, 0, 1)); graph(); if (k < 1) raf = requestAnimationFrame(s); })(t0); }
    function read(half) {
      if (!ready) return; var s = inp.value.trim(), g = null; try { var q = HubCalc.parse(s); q(1, {}); g = function (x) { try { return q(x, {}); } catch (e) { return NaN; } }; } catch (e) {} box.classList.toggle("bad", !g && !half); if (!g) return; f = g;
      var m = document.createElement("span"); m.className = "math"; m.setAttribute("data-tex", MathRead.guess(s)); m.id = "fx-m"; out.replaceWith(m); out = m; HubMath.draw(m); if (half) { cancelAnimationFrame(raf); k = 1; graph(); } else sweep();
    }
    near(box, function () { Promise.all([load("/features/notes/editor/math-read.js"), load("/features/notes/editor/math.js"), load("/features/focus/calculator.js")]).then(function () { ready = true; read(); }).catch(function () {}); });
    /* it types by itself until someone takes the pen */
    var SUMS = ["sin(2x) + x/3", "x^2/4 - 2", "sqrt(9 - x^2)", "3cos(x) e^(-x^2/9)"], sum = 0, pen = film(box, async function (say) {
      if (!ready) return say(300); var s = SUMS[sum++ % SUMS.length], n; for (n = inp.value.length; n >= 0; n--) { inp.value = inp.value.slice(0, n); await say(9); }
      for (n = 1; n <= s.length; n++) { inp.value = s.slice(0, n); if (n < s.length) read(true); await say(34); } read(); await say(1900);
    }, 0.5);
    ["pointerdown", "focusin"].forEach(function (n) { box.addEventListener(n, function (e) { if (e.target !== cv) pen.stop(); }); }); inp.addEventListener("input", function () { read(); }); $(".fx-c").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { inp.value = b.textContent; read(); } });
    cv.addEventListener("pointermove", function (e) { hx = e.offsetX; graph(); }); cv.addEventListener("pointerleave", function () { hx = null; graph(); }); new ResizeObserver(graph).observe(cv);

    var r = rng(4), w = ""; for (var i = 0; i < 46; i++) w += '<i style="--h:' + Math.round(18 + r() * 80) + ";--n:" + i + '"></i>'; $("#wave").innerHTML = w;

    /* a whole lesson, laid out like a real one: a long page that scrolls itself until someone takes over. The flight and the question are real */
    (function () {
      var box = $("#ls"), flow = $("#ls-p"), P = all("section", flow), tabs = all(".ls-m button"), sl = $("#ls-r"), exam = $("#ls-x"), pp = $(".ls-pp"), O = all(".ls-o"), chk = $("#ls-v"), why = $("#ls-y"), cur = 0, NAME = ["Before we begin", "Two movements at once", "See it happen", "Check yourself", "Too flat, too steep", "Twice as fast"];
      function fly(t) {
        sl.value = t; var up = 14.7 - 9.8 * t, y = 14.7 * t - 4.9 * t * t, c = $("#ls-c"); c.setAttribute("cx", 40 + 180 * t); c.setAttribute("cy", 200 - 15 * y); $("#ls-o").textContent = (+t).toFixed(1) + " s"; $("#ls-u").textContent = up.toFixed(1) + " m/s"; $("#ls-d").textContent = (10 * t).toFixed(1) + " m";
        $("#ls-w").textContent = Math.abs(up) < 0.6 ? "The very top. It has stopped going up, and still goes along." : up > 0 ? "Still going up, and slowing down. Along, nothing changes." : "Coming down, faster and faster. Along, nothing changes.";
      }
      function choose(b) { O.forEach(function (o) { o.className = "ls-o" + (o === b ? " on" : ""); }); why.hidden = true; chk.textContent = "Check answer"; }
      function check() { if (!why.hidden) { show(4); return; } var b = O.filter(function (o) { return o.classList.contains("on"); })[0]; if (!b) return; var ok = !b.dataset.k; b.classList.add(ok ? "right" : "wrong"); why.innerHTML = ok ? "<b>Correct.</b>Nothing pulls it sideways, so that speed never changes." : "<b>Not quite.</b>" + b.dataset.k; why.hidden = false; chk.textContent = "Next question"; }
      function place() { var room = flow.scrollHeight - flow.parentNode.clientHeight; flow.style.transform = "translateY(" + -Math.min(room, cur ? P[cur].offsetTop : 0) + "px)"; }
      function show(i) {
        var ex = i >= P.length; exam.classList.toggle("on", ex); exam.inert = !ex; cur = Math.min(i, P.length - 1); P.forEach(function (p, n) { p.inert = ex || n !== cur; }); place();
        tabs.forEach(function (b) { if (+b.dataset.i === cur && (!cur || !b.classList.contains("c"))) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
        var k = ex ? 1 : cur / (P.length - 1); $("#ls-n").textContent = Math.round(k * 100) + "%"; $("#ls-s").textContent = ex ? "Final exam" : NAME[cur]; $("#ls-b").style.transform = "scaleX(" + k + ")"; pp.classList.toggle("no", !cur);
      }
      var tour = film(box, async function (s) {
        choose(null); fly(0); show(0); await s(1700); show(1); await s(1900); show(2); await s(650); for (var t = 0; t <= 60; t++) { fly(t / 20); await s(28); } await s(400);
        show(3); await s(900); choose(O[1]); await s(400); press(chk); check(); await s(1500); show(4); await s(1900); show(5); await s(1600); press($("#ls-z")); await s(200); show(6); await s(2200);
      }, 0.5);
      sl.addEventListener("input", function () { fly(+sl.value); }); O.forEach(function (o) { o.addEventListener("click", function () { choose(o); }); }); chk.addEventListener("click", check); $("#ls-z").addEventListener("click", function () { show(6); }); $("#ls-back").addEventListener("click", function () { show(5); }); tabs.forEach(function (b) { b.addEventListener("click", function () { show(+b.dataset.i); }); });
      box.addEventListener("pointerdown", tour.stop); box.addEventListener("focusin", tour.stop); new ResizeObserver(place).observe(box); fly(0.8); show(0); near(box, function () { load("/features/notes/editor/math.js").then(function () { HubMath.draw($(".math", flow)); place(); }).catch(function () {}); });
    })();

    /* class battle: filmed from the game. It loads when the card is near and plays while it can be seen */
    (function () { var v = $("#bt-v"), m = small.matches; if (m) v.poster = "/assets/landing/duel-m.webp"; near(v, function () { v.src = "/assets/landing/battle" + (m ? "-m" : "") + ".mp4"; v.preload = "auto"; seen(v, function (on) { if (on && !calm.matches) v.play().catch(function () {}); else v.pause(); }, 0.2); }); })();

    /* code writes itself, a pointer comes and presses Run, and the answer appears. From the first touch it is yours: what you changed really runs */
    (function () {
      var box = $("#co"), pre = $("#co-p"), ta = $("#co-x"), out = $("#co-o"), run = $("#co-go"), ptr = $("#co-m"), L = all(".co-t button"), lang = "py", turn = 0, bars = function (n) { return "▮".repeat(n); };
      var CODE = { py: 'cups = [3, 5, 2, 7, 4]\nfor day, n in enumerate(cups, 1):\n    print(day, "▮" * n)\nprint("Tea this week:", sum(cups))', js: 'const cups = { Mon: 3, Tue: 5, Wed: 4 };\nfor (const [day, n] of Object.entries(cups))\n  console.log(day, "▮".repeat(n));\nconst all = Object.values(cups);\nconsole.log("A day:", all.reduce((a, b) => a + b) / 3);' };
      var OUT = { py: [3, 5, 2, 7, 4].map(function (n, d) { return d + 1 + " " + bars(n); }).concat("Tea this week: 21"), js: ["Mon " + bars(3), "Tue " + bars(5), "Wed " + bars(4), "A day: 4"] };
      function paint(s) { return esc(s).replace(/(&quot;.*?(?:&quot;|$)|'[^'\n]*'?)|((?:#|\/\/).*)|\b(for|in|of|if|else|elif|def|return|import|from|as|while|const|let|var|function|print|not|and|or|class|new)\b|\b(\d+(?:\.\d+)?)\b/g, function (m, str, rem, key) { return str ? "<u>" + m + "</u>" : rem ? "<s>" + m + "</s>" : key ? "<b>" + m + "</b>" : "<i>" + m + "</i>"; }) + "\n"; }
      function put(s) { ta.value = s; pre.innerHTML = paint(s); }
      function pickLang(k) { lang = k; L.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.c === k); }); }
      function line(t, c) { var d = document.createElement("div"); d.textContent = t; if (c) d.className = c; out.appendChild(d); out.scrollTop = 1e6; }
      async function saved(say) { out.innerHTML = ""; for (var i = 0; i < OUT[lang].length; i++) { await say(i ? 60 : 130); line(OUT[lang][i]); } }
      function mine() { if (demo.on()) { demo.stop(); ptr.classList.remove("on"); if (ta.value !== CODE[lang]) put(CODE[lang]); } }
      function go() {
        mine(); var me = ++turn; if (ta.value.trim() === CODE[lang]) { saved(function (ms) { return wait(calm.matches ? 0 : ms).then(function () { if (me !== turn) throw film; }); }).catch(function () {}); return; }
        out.innerHTML = ""; line("Running…", "dim"); var first = true, rest = ""; function fresh() { if (first) { out.innerHTML = ""; first = false; } }
        load("/features/notes/editor/coderun.js").then(function () { HubCode.run(lang, ta.value, [], function (m) { if (me !== turn) return; if (m.t === "state" && first) { out.innerHTML = ""; line(m.s, "dim"); } if (m.t === "out") { fresh(); m.parts.forEach(function (p) { p[1].replace(/\n$/, "").split("\n").forEach(function (l) { line(l, p[0] === "err" ? "err" : ""); }); }); } if (m.t === "done" && first) { fresh(); line("Done. It printed nothing.", "dim"); } }); }, function () { fresh(); line("That didn’t load. Try again.", "err"); });
      }
      var demo = film(box, async function (say) {
        pickLang(lang); put(""); out.innerHTML = ""; ptr.classList.remove("on"); await say(200); var s = CODE[lang], n; for (n = 1; n <= s.length; n++) { put(s.slice(0, n)); await say(s[n - 1] === "\n" ? 60 : 10); }
        await say(120); var b = box.getBoundingClientRect(), r = run.getBoundingClientRect(); ptr.style.transition = "none"; ptr.style.transform = "translate(" + b.width * 0.3 + "px," + b.height * 0.5 + "px)"; void ptr.offsetWidth; ptr.style.transition = ""; ptr.classList.add("on"); ptr.style.transform = "translate(" + (r.left - b.left + r.width * 0.55) + "px," + (r.top - b.top + r.height * 0.55) + "px)";
        await say(520); press(run); await saved(say); await say(400); ptr.classList.remove("on"); await say(1700); lang = lang === "py" ? "js" : "py";
      }, 0.5);
      put(CODE.py); if (calm.matches) OUT.py.forEach(function (l) { line(l); });
      ta.addEventListener("focus", mine); ta.addEventListener("pointerdown", mine); ta.addEventListener("input", function () { pre.innerHTML = paint(ta.value); }); ta.addEventListener("scroll", function () { pre.scrollLeft = ta.scrollLeft; pre.scrollTop = ta.scrollTop; });
      ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go(); } }); run.addEventListener("click", go);
      L.forEach(function (b) { b.addEventListener("click", function () { mine(); turn++; pickLang(b.dataset.c); put(CODE[lang]); out.innerHTML = ""; }); });
    })();

    /* the phone goes round the street taking pictures, and each one flies into the note */
    var cam = $("#cam"), slot = $("#cam-s"), phone = $("#cam-p"), view = $("#cam-v"), shut = $("#cam-b"), snaps = 0, WHO = [["cat", "Comes by at four"], ["duck", "Lives in the bath"], ["fox", "Only seen once"], ["capy", "Everyone’s friend"]], SKY = ["#ffc9a3,#e8794d", "#bfe3f5,#4a90c2", "#cfe8c4,#5a9a52", "#e6d3f7,#8f6bc4"], flying = false;
    function shot() { var n = snaps % WHO.length, c = SKY[n].split(","); return '<div class="cam-i" style="--a:' + c[0] + ";--b:" + c[1] + '">' + PetArt.svg(WHO[n][0], 0, "") + "</div>"; }
    function pose() { view.innerHTML = shot(); }
    function empty() { slot.innerHTML = WHO.map(function () { return "<figure></figure>"; }).join(""); }
    async function snap() {
      if (flying || !window.PetArt) return; flying = true; var n = snaps % WHO.length; if (!n) empty(); var f = slot.children[n], b, v, t, d = document.createElement("div"); f.innerHTML = "<div></div><figcaption>" + WHO[n][1] + "</figcaption>"; press(shut); cam.classList.remove("flash"); void cam.offsetWidth; cam.classList.add("flash"); d.className = "cam-f"; d.innerHTML = shot(); b = cam.getBoundingClientRect(); v = view.getBoundingClientRect(); t = f.firstChild.getBoundingClientRect();
      if (!calm.matches) { d.style.cssText = "left:" + (t.left - b.left) + "px;top:" + (t.top - b.top) + "px;width:" + t.width + "px;height:" + t.height + "px"; cam.appendChild(d); await d.animate([{ transform: "translate(" + (v.left - t.left) + "px," + (v.top - t.top) + "px) scale(" + v.width / t.width + "," + v.height / t.height + ")" }, { transform: "translate(" + (v.left - t.left) * 0.4 + "px," + ((v.top - t.top) - 50) + "px) scale(.9) rotate(-9deg)", offset: 0.5 }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.4,0,.2,1)" }).finished.catch(function () {}); }
      d.style.cssText = ""; f.replaceChild(d, f.firstChild); f.classList.add("in"); snaps++; phone.classList.add("pan"); setTimeout(function () { pose(); phone.classList.remove("pan"); }, calm.matches ? 0 : 260); flying = false;
    }
    empty(); shut.addEventListener("click", snap); near(cam, function () { load("/features/focus/pet-art.js").then(function () { pose(); if (calm.matches) snap(); film(cam, async function (say) { await say(snaps % WHO.length ? 600 : snaps ? 1500 : 500); await snap(); await say(150); }, 0.5); }).catch(function () {}); });

    /* the wall: each one plays while you can see it */
    all(".bx2").forEach(function (b, i) { b.style.setProperty("--d", small.matches ? 0 : i % 3); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); b.classList.add("go"); } }, { threshold: 0.15 }).observe(small.matches ? b.parentNode : b); });
    function plays(el, f, ms) { var t = 0; seen(el, function (v) { clearInterval(t); if (v && !calm.matches) t = setInterval(f, ms); }, 0.4); }
    (function () { var el = $("#hi"), H = ["Good morning", "Bonjour", "おはよう", "អរុណសួស្តី", "좋은 아침", "Buenos días", "早上好", "Chào buổi sáng"], i = 0; plays(el, function () { el.textContent = H[++i % H.length]; el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); }, 850); })();
    (function () { var l = all("#off li"), i = 0, put = function () { l.forEach(function (x, n) { x.classList.toggle("on", calm.matches || n <= i); }); }; put(); plays($("#off"), function () { i = (i + 1) % 4; if (i === 3) i = 2; else if (i === 0) i = 0; put(); if (i === 2 && ++put.n > 3) { i = -1; put.n = 0; } }, 1000); put.n = 0; })();
    (function () { var T = "The lamp in the hall was never for us. It was for whoever came home last.", p = $("#wb-p"), v = $("#wb"), n = 0, mine = false, put = function () { p.textContent = T.slice(0, Math.round(T.length * v.value / 100)); }; put(); v.addEventListener("input", function () { mine = true; put(); }); plays(v, function () { if (mine) return; n = (n + 1) % 240; v.value = n < 100 ? 100 - n : Math.min(100, n - 100); put(); }, 45); })();
    seen($("#qa"), function (v) { if (v) $("#qa").classList.add("on"); }, 0.6);
    (function () { var el = $("#om"), b = $("span", el), W = "newtons", n = 0; if (calm.matches) { b.textContent = W; el.classList.add("on"); } plays(el, function () { n = (n + 1) % 34; b.textContent = W.slice(0, n); el.classList.toggle("on", n > 5); }, 150); })();

    /* the line of other things: the more you scroll the faster it runs */
    var band = $("#band > div > div"), last = null, at = 0; passing($("#band"), 1, 0, function (p, b) { if (calm.matches) return; if (last != null) at += Math.abs(b.top - last) * 0.9; last = b.top; var half = band.scrollWidth / 2; band.style.transform = "translateX(" + -(at % half) + "px)"; });
    var idle = false; seen($("#band"), function (v) { idle = v; if (v && !calm.matches) (function f() { if (!idle) return; at += 0.7; band.style.transform = "translateX(" + -(at % (band.scrollWidth / 2)) + "px)"; requestAnimationFrame(f); })(); });
  })();

  /* ------------------------------------------------------------------ 6. tidy: a dozen loose notes and the app's own sorter. They go by themselves once, then the button is yours */
  (function () {
    var bars = function (list, f) { return list.map(f).join(""); }, line = function (y, w) { return '<rect x="5" y="' + y + '" width="' + w + '" height="2.4" rx="1.2" opacity=".5"/>'; }, pen = 'fill="none" stroke="currentColor" stroke-width="2.6"';
    var KIND = { text: ["#93b0f0", bars([18, 18, 14, 18, 9], function (w, i) { return line(7 + i * 5, w); })], page: ["#f08f78", '<rect x="5" y="6" width="13" height="4" rx="1.4"/>' + line(14, 18) + line(19, 18) + line(24, 12)], image: ["#7cc6e2", '<circle cx="20" cy="10" r="3.2" opacity=".7"/><path d="M0 27l9-11 7 8 4-4 8 8v6H0z" opacity=".85"/>'],
      table: ["#8fcf8b", bars([0, 1, 2, 3, 4, 5, 6, 7], function (i) { return '<rect x="' + (5 + i % 2 * 9.5) + '" y="' + (6 + (i >> 1) * 6) + '" width="8.5" height="5" rx="1" opacity="' + (i > 1 ? 0.4 : 0.9) + '"/>'; })], slides: ["#f2ab62", line(6, 11) + bars([8, 15, 11], function (h, i) { return '<rect x="' + (5 + i * 6.5) + '" y="' + (27 - h) + '" width="5" height="' + h + '" rx="1.2" opacity="' + (0.5 + i * 0.2) + '"/>'; })],
      audio: ["#72d0bb", bars([6, 14, 20, 11, 5], function (h, i) { return '<rect x="' + (4.5 + i * 4) + '" y="' + (17 - h / 2) + '" width="2.6" height="' + h + '" rx="1.3" opacity=".85"/>'; })], board: ["#e592b8", '<circle cx="11" cy="13" r="6" opacity=".5"/><rect x="12" y="15" width="11" height="11" rx="2" opacity=".85"/>'], todo: ["#bda6e6", bars([8, 16, 24], function (y, i) { return '<path d="M5 ' + y + 'l2 2 3.6-4" ' + pen + '/><rect x="14" y="' + (y - 1) + '" width="' + [9, 7, 9][i] + '" height="2.4" rx="1.2" opacity=".5"/>'; })] };
    var NOTES = [["Kyoto trains", "image", "trip trip kyoto train tickets hotel rail"], ["Mum’s curry", "text", "recipe recipe curry coconut simmer pot"], ["Oven quotes", "table", "bakery bakery oven price shop delivery"], ["Chorus, take 2", "audio", "song song chorus guitar melody lyrics"], ["Talk about bees", "slides", "bees bees hive swarm dance"], ["Packing list", "todo", "trip trip suitcase hotel train umbrella"],
      ["Lemongrass soup", "page", "recipe recipe soup lemongrass lime simmer pot"], ["Opening day", "board", "bakery bakery shop opening bun customers"], ["Second verse", "page", "song song lyrics chorus verse"], ["Hive photos", "image", "bees bees hive swarm garden"], ["River hotel", "page", "trip trip kyoto hotel booking"], ["Menu board", "image", "bakery bakery shop menu price bun"]];
    var pile = $("#pile"), go = $("#tidy-go"), bins = $("#bins"), C = ["#93b0f0", "#f1cd75", "#8fcf8b", "#e592b8", "#f2ab62", "#7cc6e2"], el = [], rest = [], sorted = null, W = 0, H = 0, P = 0, list = [], sec = $("#tidy"), run = 0;
    NOTES.forEach(function (n) { var k = KIND[n[1]], d = document.createElement("div"); d.className = "sheet"; d.style.setProperty("--c", k[0]); d.innerHTML = '<svg viewBox="0 0 28 34" fill="currentColor" aria-hidden="true">' + k[1] + "</svg><span>" + esc(n[0]) + "</span>"; pile.insertBefore(d, bins); el.push(d); });
    var at = function (p, s) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + p.a.toFixed(1) + "deg) scale(" + (s == null ? 1 : s) + ")"; };
    /* loosely in rows, so every title can be read, then knocked about */
    function lay() {
      W = pile.clientWidth; H = pile.clientHeight; var sw = el[0].offsetWidth, sh = el[0].offsetHeight, cols = W > 520 ? 6 : 4, many = cols * 2, rows = Math.ceil(many / cols), r = rng(21), top = 8, room = H - sh * 1.12 - top;
      rest = el.map(function (d, i) { d.hidden = i >= many; var c = i % cols, q = Math.floor(i / cols); return { x: (c + 0.5) * W / cols - sw / 2 + (r() - 0.5) * W / cols * 0.5 + (q % 2 ? 1 : -1) * W / cols * 0.13, y: top + (rows > 1 ? q * room / (rows - 1) : 0) + (q === 1 || !q ? r() : r() - 1) * sh * 0.22, a: (r() - 0.5) * 26 }; });
      sort(); put(P);
    }
    function sort() {
      if (!window.TidySort) return; var on = el.map(function (d, i) { return i; }).filter(function (i) { return !el[i].hidden; }); sorted = TidySort.sortNotes(on.map(function (i) { return { id: "n" + i, title: NOTES[i][0], text: NOTES[i][2], folder: "" }; }), []).groups; list = []; sorted.forEach(function (g, i) { g.notes.forEach(function (n) { list.push([+n.slice(1), i]); }); }); list.sort(function (a, b) { return a[0] - b[0]; });
      bins.innerHTML = sorted.map(function (g, i) { return '<div class="bin" style="--c:' + C[i % C.length] + ";--n:" + i + '"><div><b>0</b><span>' + esc(g.name) + "</span></div></div>"; }).join("");
    }
    function bounce(b) { if (!calm.matches) b.lastElementChild.animate([{ transform: "none" }, { transform: "scale(1.05,.93) translateY(5px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); }
    var S1 = function (t) { return t * t * (3 - 2 * t); };
    function put(p) {
      P = p; bins.classList.toggle("up", p > 0.05); var says = p > 0.5 ? "Put back" : "Tidy"; if (go.textContent !== says) { go.textContent = says; KeyBend(go); } if (!sorted) { el.forEach(function (d, i) { d.style.transform = at(rest[i]); d.style.zIndex = i; }); return; }
      var into = sorted.map(function () { return []; }), n = list.length, bh = bins.offsetHeight, sw = el[0].offsetWidth, sh = el[0].offsetHeight;
      list.forEach(function (q, k) {
        var d = el[q[0]], a = rest[q[0]], t = part(p, 0.09 + 0.6 * k / n, 0.35 + 0.6 * k / n), b = bins.children[q[1]], m = { x: bins.offsetLeft + b.offsetLeft + b.offsetWidth / 2 - sw / 2, y: H - bh + 20 }; if (calm.matches) t = p > 0.4 ? 1 : 0;
        if (t >= 1) { d.style.opacity = 0; into[q[1]].push(q[0]); return; } d.style.opacity = 1; d.style.zIndex = t > 0 ? 15 : k % 10;
        /* up and over first, then straight down into the folder */
        var h = S1(clamp(t / 0.68, 0, 1)), v = clamp((t - 0.62) / 0.38, 0, 1), peak = Math.max(-10, Math.min(a.y, H - bh - sh * 1.1) - 20), y = t < 0.62 ? mix(a.y, peak, S1(t / 0.62)) : mix(peak, m.y, v * v); d.style.transform = at({ x: mix(a.x, m.x, h), y: y, a: a.a * (1 - h) }, t < 0.62 ? mix(1, 1.12, Math.sin(t / 0.62 * Math.PI)) : mix(1, 0.78, v));
      });
      into.forEach(function (l, i) { var b = bins.children[i], num = $("b", b); if (+num.textContent === l.length) return; if (l.length > +num.textContent) bounce(b); num.textContent = l.length; all(".pk", b).forEach(function (x) { x.remove(); }); l.forEach(function (q, k) { var s = document.createElement("i"); s.className = "pk"; s.style.cssText = "--c:" + KIND[NOTES[q][1]][0] + ";left:" + [8, 46, 26, 60, 16][k & 7] + "%;--a:" + [-9, 7, 3, 13, -4][k & 7] + "deg;--h:" + [30, 26, 38, 20, 34][k & 7] + "px"; b.insertBefore(s, b.firstChild); }); });
    }
    function to(v) { cancelAnimationFrame(run); if (calm.matches) { put(v); return; } var a = P, t0 = performance.now(); (function f(n) { var k = clamp((n - t0) / (v ? 3600 : 2200), 0, 1); put(a + (v - a) * k); if (k < 1) run = requestAnimationFrame(f); })(t0); }
    near(sec, function () { load("/features/tidy/tidy-sort.js").then(function () { sort(); put(P); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); setTimeout(function () { if (!P) to(1); }, calm.matches ? 0 : 900); } }, { threshold: 0.75 }).observe(sec); }).catch(function () {}); });
    go.addEventListener("click", function () { to(go.textContent === "Tidy" ? 1 : 0); });
    new ResizeObserver(function () { if (pile.clientWidth !== W || pile.clientHeight !== H) lay(); }).observe(pile); lay();
  })();


  /* ------------------------------------------------------------------ together: three people in one note. Who may only read stops writing */
  (function () {
    var box = $("#tw"), note = $("#tw-n"), rows = $("#tw-p"), TITLE = "A week in Kyoto";
    var P = [["Lin", "#7048e8", 1, 2], ["Dara", "#e8590c", 1, 3], ["Sam", "#0c8599", 1, 2]].map(function (p) { return { n: p[0], c: p[1], edit: true, slow: p[3], at: 0, k: 0 }; }), agents = true;
    /* [line, whose, words]: the first line is written by two at once */
    var L = [["p", [0, "The train leaves at 8:12, "], [1, "so we meet at the bakery by half past seven."]], ["li", [0, "Bring the big umbrella"]], ["li", [1, "Book the hotel for day 5"]], ["li", [2, "Ask Grandma which garden she liked"]]], ticked = false, all_ = [];
    L.forEach(function (l, i) { l.slice(1).forEach(function (j) { all_.push({ line: i, who: j[0], t: j[1], n: 0 }); }); });
    var job = function (i) { return all_.filter(function (j) { return j.who === i && j.n < j.t.length; })[0]; }, last = function (i) { return all_.filter(function (j) { return j.who === i && j.n; }).pop() || all_.filter(function (j) { return j.who === i; })[0]; };
    function put() {
      var at = P.map(function (p, i) { return p.edit ? job(i) || last(i) : null; }); note.innerHTML = '<b class="tw-h">' + TITLE + "</b>" + L.map(function (l, i) {
        return "<p" + (l[0] === "li" ? ' class="tw-k' + (i === 2 && ticked ? " done" : "") + '"' : "") + ">" + all_.filter(function (j) { return j.line === i; }).map(function (j) { return esc(j.t.slice(0, j.n)) + (at[j.who] === j ? '<i' + (job(j.who) ? "" : ' class="off"') + ' data-n="' + P[j.who].n + '" style="--k:' + P[j.who].c + '"></i>' : ""); }).join("") + "</p>"; }).join("");
      P.forEach(function (p, i) { var s = p.edit && job(i) ? "writing" : p.edit ? "looking" : "reading", e = rows.children[i].querySelector("small"); if (e.dataset.s !== s) { e.dataset.s = s; e.innerHTML = s === "writing" ? '<em class="hh-w" aria-hidden="true"><i></i><i></i><i></i></em>writing in ' + TITLE : "on " + TITLE; } });
    }
    var down = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
    rows.innerHTML = P.map(function (p, i) { return '<div class="shd-r"><i class="hh-f" style="--pc:' + p.c + '" aria-hidden="true">' + p.n[0] + "</i><span><b>" + p.n + '</b><small></small></span><button type="button" class="shd-p" data-i="' + i + '"></button></div>'; }).join("") + '<div class="shd-r tw-a"><i class="hh-f" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.500M9 13h.01M15 13h.01M2.500 12.500v3M21.500 12.500v3"/></svg></i><button type="button" class="shd-p wide" data-i="a"></button></div>';
    function names() { all("button", rows).forEach(function (b) { var p = P[b.dataset.i], t = p ? p.edit ? "Can edit" : "Can read" : agents ? "Their AI agents can use it too" : "Their AI agents can\u2019t use it"; b.innerHTML = "<span>" + t + "</span>" + down; if (p) b.setAttribute("aria-label", p.n + ": " + t); }); }
    rows.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.i === "a") agents = !agents; else P[b.dataset.i].edit = !P[b.dataset.i].edit; names(); put(); });
    near(box, function () { sheet("/features/share/share-dialog.css"); }); names(); all_.forEach(function (j) { j.n = j.t.length; }); ticked = true; put(); if (calm.matches) return;
    film(box, async function (say) {
      all_.forEach(function (j) { j.n = 0; }); ticked = false; put(); await say(500); var n = 0;
      while (P.some(function (p, i) { return p.edit && job(i); })) { n++; P.forEach(function (p, i) { var j = job(i); if (p.edit && j && n > i * 7 && n % p.slow === 0) j.n++; }); put(); await say(34); }
      await say(600); if (P[2].edit && !job(1)) { ticked = true; put(); } await say(2600);
    }, 0.4);
  })();

  /* ------------------------------------------------------------------ tasks: the app's own page of tasks, on a board that is only here. It moves by itself until you touch it */
  (function () {
    var host = $("#plan"), R, SAID, n = 0, page = null, N = 5;
    var B = { id: "landing", people: [{ key: "me", name: "Me", picture: "", owner: true }, { key: "lin", name: "Lin", picture: "" }, { key: "dara", name: "Dara", picture: "" }, { key: "sam", name: "Sam", picture: "" }], me: "me", own: true, edit: true, online: true, state: "", talk: {}, on: null };
    var rec = function (k, f) { return { k: k, f: Object.assign({ x: 0 }, f) }; }, soon = function (d) { var x = new Date(); x.setDate(x.getDate() + d); return TaskStore.today(x); }, line = function (name, what, arg, ago) { return { id: "l" + ++n, name: name, what: what, arg: arg, t: Date.now() - (ago || 0) * 6e4, edited: 0, picture: "", mine: name === "Me" }; };
    function fresh() {
      R = {}; N = 5; [["todo", "To do", "#8a94a6"], ["doing", "In progress", "#54a9ff"], ["look", "In review", "#ffc24a"], ["done", "Done", "#63d39b"]].forEach(function (c, i) { R[c[0]] = rec("col", { n: c[1], c: c[2], pos: i + 1, end: i === 3 ? 1 : 0 }); });
      [["shop", "Shop", "#ff93c1"], ["food", "Baking", "#ffc24a"], ["town", "Outside", "#54d1d6"]].forEach(function (l) { R[l[0]] = rec("label", { n: l[1], c: l[2] }); });
      [["sign", "Paint the window sign", "doing", ["dara", "me"], 3, 2, "shop", "art"], ["flour", "Order the flour", "todo", ["lin"], 4, 0, "food", "task"], ["bake", "Test bake for thirty", "look", ["sam", "lin"], 2, 1, "food", "task"], ["cafe", "Ask three caf\u00e9s what they charge", "todo", ["me"], 0, 5, "town", "read"], ["door", "The oven door sticks", "doing", ["sam"], 3, 0, "shop", "bug"], ["day", "Pick the opening day", "done", ["me"], 0, null, "", "task"]]
        .forEach(function (t, i) { R[t[0]] = rec("task", { t: t[1], d: t[0] === "sign" ? "Big, blue, and readable from the bus." : "", col: t[2], pos: i + 1, who: t[3], pri: t[4], due: t[5] == null ? "" : soon(t[5]), lab: t[6] ? [t[6]] : [], type: t[7], start: "", rep: "", num: i + 1, made: Date.now(), done: t[2] === "done" ? 1 : 0, by: "me" }); }); N = 7;
      [["sign", "Measure the window", 1], ["sign", "Pick the blue", 1], ["sign", "Paint the letters", 0], ["bake", "Buns", 1], ["bake", "Bread", 0]].forEach(function (s, i) { R["s" + i] = rec("sub", { task: s[0], t: s[1], done: s[2], pos: i }); });
      R.pic = rec("file", { task: "sign", n: "Opening month.webp", type: "image/webp", size: 214000, made: Date.now(), by: "dara" });
      SAID = { sign: [line("Me", "made", "", 190), line("Dara", "who", ["dara"], 96), line("Dara", "say", "Is this blue too dark?", 42), line("Me", "say", "I like it. Can you read it from the bus stop?", 31)], bake: [line("Sam", "say", "Second tray was better.", 80)] }; tell();
    }
    function tell() { B.talk = {}; Object.keys(SAID).forEach(function (k) { B.talk[k] = SAID[k].filter(function (l) { return l.what === "say"; }).length; }); }
    var ring = function (w, x) { if (B.on) B.on(w, x); };
    B.set = function (id, f, k) { var r = R[id] = R[id] || rec(k, {}), was = r.f.col; Object.assign(r.f, f); if (r.k === "task" && !r.f.num) r.f.num = N++; if (r.k === "task" && was && f.col && f.col !== was) (SAID[id] = SAID[id] || []).push(line(B.by || "Me", "col", R[f.col].f.n)); ring("recs"); };
    B.add = function (k, f) { var id = k + ++n; B.set(id, Object.assign({ x: 0 }, f), k); return id; };
    B.get = function (id) { return R[id] && !R[id].f.x ? Object.assign({ id: id }, R[id].f) : null; };
    B.list = function (k) { return Object.keys(R).filter(function (id) { return R[id].k === k && !R[id].f.x; }).map(function (id) { return Object.assign({ id: id }, R[id].f); }).sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); }); };
    B.html = function () { return ""; }; B.close = B.flush = B.pull = function () {}; B.lines = function (id) { return Promise.resolve((SAID[id] || []).slice()); };
    B.say = function (id, words) { (SAID[id] = SAID[id] || []).push(line(B.by || "Me", "say", words)); tell(); ring("people"); return Promise.resolve(); };
    B.resay = function (id, l, words) { SAID[id] = SAID[id].filter(function (x) { if (x.id === l && words !== null) { x.arg = words; x.edited = 1; } return x.id !== l || words !== null; }); tell(); ring("people"); return Promise.resolve(); };
    var blobs = {}; B.attach = function (id, f) { var k = B.add("file", { task: id, n: f.name, type: f.type, size: f.size, made: Date.now(), by: "me" }); blobs[k] = f; return Promise.resolve(k); };
    B.file = function (id) { return blobs[id] ? Promise.resolve(blobs[id]) : fetch("/assets/landing/canvas-" + (isLight() ? "light" : "dark") + ".webp").then(function (r) { return r.blob(); }); };
    /* someone else moves a card: it is lifted over, the way it is when you drag it */
    function carry(id, col, by) {
      var find = function () { return $('.tk-body [data-id="' + id + '"]', host); }, a = find(), from = a && a.getBoundingClientRect(), g = a && a.cloneNode(true); B.by = by; B.set(id, { col: col, pos: 0, done: col === "done" ? Date.now() : 0 }); B.by = ""; var b = find(); if (!a || !b) return;
      var h = host.getBoundingClientRect(), to = b.getBoundingClientRect(), fly = document.createElement("div"), pos = function (r) { return "translate(" + (r.left - h.left) + "px," + (r.top - h.top) + "px)"; }; fly.className = "tk tk-fly"; fly.style.cssText = "position:absolute;z-index:19"; g.classList.add("tk-ghost"); g.style.width = from.width + "px"; fly.appendChild(g); host.appendChild(fly); b.style.opacity = 0;
      g.animate([{ transform: pos(from) }, { transform: pos(to) }], { duration: 620, easing: "cubic-bezier(.5,0,.2,1)", fill: "both" }).finished.then(function () { fly.remove(); var c = find(); if (c) c.style.opacity = ""; }, function () { fly.remove(); });
    }
    near(host, function () {
      sheet("/features/tasks/tasks.css"); load("/features/tasks/task-store.js").then(function () { return load("/features/tasks/tasks.js"); }).then(function () {
        fresh(); page = TaskPage.mount(host, { board: B, title: "Opening the bakery", keep: false }); if (calm.matches) return; var first = true;
        var f = film(host, async function (say) {
          if (!first) { if (page.open()) page.show(""); fresh(); ring("recs"); } first = false; await say(1300);
          carry("flour", "doing", "Lin"); await say(1300); B.set("s4", { done: 1 }); await say(700); carry("bake", "done", "Sam"); await say(1400);
          B.add("task", { t: "Thank-you cards for the neighbours", d: "", col: "todo", pos: 9, who: ["lin"], pri: 1, due: soon(7), lab: ["town"], type: "task", start: "", rep: "", made: Date.now(), done: 0, by: "lin" }); await say(1500);
          if (host.clientWidth > 760 && (document.activeElement === document.body || host.contains(document.activeElement))) { page.show("sign"); document.activeElement.blur(); await say(1700); B.by = "Dara"; B.say("sign", "From the second bench, easily."); B.by = ""; ring("talk", "sign"); await say(2600); page.show(""); if (host.contains(document.activeElement)) document.activeElement.blur(); await say(900); }
        }, 0.5);
        ["pointerdown", "keydown"].forEach(function (k) { host.addEventListener(k, function () { f.stop(); }, true); });
      }).catch(function (e) { console.error(e); });
    });
  })();

  /* ------------------------------------------------------------------ draw: a camera over one big board. [x, y, zoom, tilt], held at each stop */
  var landed = false;
  (function () {
    var sec = $("#draw"), fly = $("#fly"), world = $("#world"), land = $("#land"), turn = $("#turn"), st = all(".st", world), rt = all(".route path"), AT = [[0, 0], [1900, 760], [3720, -160], [5450, 760]], HOLD = [[0, 0.08], [0.23, 0.35], [0.48, 0.59], [0.72, 0.82]];
    st.forEach(function (s, i) { s.style.left = AT[i][0] + "px"; s.style.top = AT[i][1] + "px"; }); rt.forEach(function (p) { var l = p.getTotalLength(); p.style.strokeDasharray = l; p.dataset.l = l; p.style.strokeDashoffset = l; });
    pinned(sec, function (p, b) {
      var i = 0, z0 = small.matches ? Math.min(innerWidth / 690, VH / 900) : Math.min(innerWidth / 1330, VH / 800), t = 0; while (i < 3 && p > HOLD[i][1]) { t = part(p, HOLD[i][1], HOLD[i + 1][0]); if (t < 1) break; i++; t = 0; } if (calm.matches) { i += t > 0.5 ? 1 : 0; t = 0; }
      var a = AT[i], c = AT[Math.min(3, i + 1)], e = ease(t), x = mix(a[0], c[0], e), y = mix(a[1], c[1], e), z = z0 * (1 - Math.sin(e * Math.PI) * 0.42), tilt = Math.sin(e * Math.PI) * (i % 2 ? 5 : -5), out = part(p, 0.89, 0.97); var go = part(p, 0.82, 0.9); z *= 1 - ease(go) * 0.55;
      world.style.transform = "scale(" + z.toFixed(4) + ") rotate(" + tilt.toFixed(2) + "deg) translate(" + -x.toFixed(1) + "px," + -y.toFixed(1) + "px)"; world.style.opacity = 1 - part(p, 0.83, 0.885); fly.style.setProperty("--z", z.toFixed(4)); fly.style.setProperty("--px", (innerWidth / 2 - x * z).toFixed(1) + "px"); fly.style.setProperty("--py", (VH / 2 - y * z).toFixed(1) + "px");
      st.forEach(function (s, n) { if (b.top < VH * 0.45 && (n === i ? t < 0.6 : n === i + 1 && t > 0.62)) { if (!s.classList.contains("on")) { s.classList.add("on"); if (n === 2) type($("[data-say]", s)); } } }); rt.forEach(function (r, n) { r.style.strokeDashoffset = r.dataset.l * (1 - (n < i ? 1 : n === i ? e : 0)); });
      land.style.setProperty("--o", out.toFixed(3)); land.classList.toggle("near", p > 0.8); landed = p > 0.95; land.classList.toggle("in", landed);
    });
    function type(el) { var s = el.dataset.say, n = 0; if (calm.matches) { el.textContent = s; return; } (function f() { el.textContent = s.slice(0, ++n); if (n < s.length) setTimeout(f, 24); })(); }
    land.addEventListener("pointerdown", function () { turn.classList.add("off"); }, true);
  })();

  /* the last stop is the app's own canvas */
  (function () {
    var host = $("#board"), go = $("#board-go"), cv = null, going = false, lite;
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
    function mount() { load("/features/canvas/canvas.js").then(function () {
      /* what you drew stays when light and dark change: only the board and the plain inks do */
      var old = null, L = isLight(); if (cv) { old = cv.doc(); cv.destroy(); var INK = [["#212529", "#f1f3f5"], ["#1e1e1e", "#f1f3f5"], ["#495057", "#ced4da"], ["#f59f00", "#ffd43b"]], swap = function (v) { INK.forEach(function (p) { if (v === p[L ? 1 : 0]) v = p[L ? 0 : 1], p = 0; }); return v; }; old.board = L ? "white" : "dark"; old.items.forEach(function (i) { if (i.type === "sticky" || i.hl) return; if (i.stroke !== i.fill) i.stroke = swap(i.stroke); if (i.type !== "rect" && i.type !== "ellipse") i.color = swap(i.color); }); }
      lite = L; host.classList.add("live"); host.innerHTML = ""; var d = document.createElement("div"); d.style.cssText = "position:absolute;inset:0"; host.appendChild(d); cv = NoteCanvas.mount(d, old || doc(), { title: "", onChange: function () {}, onTitle: function () {}, toast: function () {} }); }).catch(function () {}); }
    /* the page keeps scrolling over it; pinch or Ctrl and wheel still zoom */
    host.addEventListener("wheel", function (e) { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true, passive: true });
    paints.push(function () { if (cv && lite !== isLight()) mount(); });
    if (matchMedia("(pointer:fine)").matches && !small.matches) pinned($("#draw"), function (p) { if (p > 0.45 && !cv && !going) { going = true; mount(); } }); else { go.hidden = false; go.addEventListener("click", mount); }
  })();

  /* ------------------------------------------------------------------ 5. show */
  (function () {
    /* name, floor, ink on it */
    var LOOK = [["Poster", "#ea4327", "#100c08"], ["Orbit", "#05081a", "#f2f3ff"], ["Shapes", "#f6b81a", "#15161c"], ["Garden", "#2f6b46", "#fbfaf4"], ["Aura", "#5a2bd0", "#ffffff"], ["Retro", "#f3ddb0", "#3a1f12"], ["Bold", "#15130f", "#ff6a33"], ["Lotus", "#f3d6e4", "#4a1030"], ["Blueprint", "#0c2c59", "#ecf4ff"], ["Swiss", "#d8221c", "#ffffff"], ["Waves", "#bfe3f5", "#0b3a5c"], ["Paper", "#f2a99b", "#46182c"], ["Terminal", "#0b120d", "#7ee29a"], ["Journal", "#1f6b4f", "#f3f5f2"], ["Notebook", "#fff3a3", "#22264a"], ["Press", "#e9e5da", "#161512"], ["Living", "#0b0a18", "#efeaff"], ["Clean", "#2f5bea", "#ffffff"]];
    var SAY = ["Smile. Press space. Let the title sit for a second.", "One place. Point at the note, then the canvas, then the slides.", "Ask who has typed an equation by hand. Then show this.", "Read the big number. Stop talking.", "A PDF went in. This came out. Pause on the exam.", "Finish on “press space”. Then hand them the link."], NAME = ["What makes Spacebar so amazing", "Everything in one place", "It cleans up after you", "In numbers", "A PDF becomes a lesson", "Press space"], N = NAME.length;
    var show = $("#show"), run = $("#run"), view = $("#run-v"), track = $("#track"), reel = $("#reel"), look = 0, at = 0, src = function (l, p) { return "/assets/landing/s-" + LOOK[l][0].toLowerCase() + "-" + p + ".webp"; }, pic = function (p) { return '<img src="' + src(look, p) + '" alt="Slide ' + (p + 1) + ": " + NAME[p] + '" width="2560" height="1440" decoding="async"' + (p > 1 ? ' loading="lazy"' : "") + ">"; };
    reel.innerHTML = LOOK.map(function (l, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + !i + '"><img src="/assets/landing/t-' + l[0].toLowerCase() + '.webp" alt="" width="520" height="292" loading="lazy" decoding="async"><span>' + l[0] + "</span></button>"; }).join("");
    near(run, function () { track.innerHTML = NAME.map(function (n, i) { return '<div class="pg2">' + pic(i) + "</div>"; }).join(""); slide(pos); }, "1200px 0px");
    /* down is sideways here; each page rests a little before the next */
    var pos = 0; function slide(x) { pos = x; var P = all(".pg2", track); if (!P.length) return; var i = Math.min(N - 2, Math.floor(x)), f = x - i, e = ease(clamp((f - 0.12) / 0.76, 0, 1)), step = P[1].offsetLeft - P[0].offsetLeft; track.style.transform = "translate3d(" + (-(i + e) * step).toFixed(1) + "px,0,0)" + (rise < 1 ? " rotateX(" + (1 - rise) * 52 + "deg)" : ""); P.forEach(function (p, n) { p.style.setProperty("--k", (1 - 0.1 * clamp(Math.abs(n - i - e), 0, 1)).toFixed(3)); }); var a = Math.round(i + e); if (a !== at) { at = a; words(); } }
    function words() { $("#ph-c").textContent = at + 1 + " / " + N; $("#ph-n").textContent = SAY[at]; }
    pinned(run, function (p) { slide((calm.matches ? Math.round(part(p, 0.02, 0.98) * (N - 1)) : part(p, 0.02, 0.98) * (N - 1))); });
    show.addEventListener("click", function (e) { var b = e.target.closest("[data-n]"); if (!b) return; var n = clamp(at + +b.dataset.n, 0, N - 1); press(b); glide(run.getBoundingClientRect().top + scrollY + (run.offsetHeight - VH) * (0.02 + 0.96 * n / (N - 1))); });
    function wear() { root.style.setProperty("--show-b", LOOK[look][1]); root.style.setProperty("--show-i", LOOK[look][2]); show.style.setProperty("--sb", LOOK[look][1]); show.style.setProperty("--si", LOOK[look][2]); faint(); zoom(zoomed); floor(true); }
    /* a look you point at is fetched already */
    reel.addEventListener("pointerover", function (e) { var b = e.target.closest("button"); if (!b || b.dataset.got) return; b.dataset.got = 1; new Image().src = src(+b.dataset.l, at); });
    reel.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; touched = true; look = +b.dataset.l; var mine = look; all("button", reel).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); wear(); reel.scrollTo({ left: b.offsetLeft - reel.clientWidth / 2 + b.clientWidth / 2, behavior: calm.matches ? "auto" : "smooth" });
      all(".pg2", track).forEach(function (p, i) { var d = document.createElement("div"); d.innerHTML = pic(i); var im = d.firstChild, go = function () { if (look !== mine) return; im.className = "come"; p.appendChild(im); setTimeout(function () { all("img", p).slice(0, -1).forEach(function (o) { o.remove(); }); }, 720); }; if (Math.abs(i - at) > 1) { p.replaceChildren(im); return; } im.loading = "eager"; (im.decode ? im.decode() : Promise.resolve()).then(go, go); });
    });
    /* through the title: the last thing you fly into is the stroke of the I, which is the colour of the next floor */
    var zb = $("#zoom"), zc = $("canvas", zb), touched = false;
    /* a look too close to the board's own colour is shown on its ink instead, so the title can be read */
    function faint() { var lum = function (h) { return [1, 3, 5].reduce(function (a, i, n) { var v = parseInt(h.substr(i, 2), 16) / 255; return a + (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) * [0.2126, 0.7152, 0.0722][n]; }, 0.05); }, a = lum(LOOK[look][1]), b = lum(isLight() ? "#ffffff" : "#1b1c20"); swapped = Math.max(a, b) / Math.min(a, b) < 2; zb.style.background = swapped ? LOOK[look][2] : ""; }
    paints.push(faint);
    function zoom(p) {
      zoomed = p; var W = zc.clientWidth, H = zc.clientHeight, D = Math.min(1.5, devicePixelRatio || 1), c = zc.getContext("2d"); if (!W || !H) return; if (zc.width !== Math.round(W * D) || zc.height !== Math.round(H * D)) { zc.width = Math.round(W * D); zc.height = Math.round(H * D); }
      c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = LOOK[look][1]; if (p >= 0.995) { c.fillRect(0, 0, W, H); return; } c.clearRect(0, 0, W, H);
      var set = function (s) { c.font = s + "px Anton,Impact,sans-serif"; }; set(100); var F = Math.min(W * 0.92 / c.measureText("SHOW IT.").width, H * 0.86 / 100) * 100; set(F); c.textBaseline = "alphabetic"; c.textAlign = "left";
      var w = c.measureText("SHOW IT.").width, x0 = (W - w) / 2, m = c.measureText("H"), cap = m.actualBoundingBoxAscent, y0 = H / 2 + cap / 2, ix = x0 + c.measureText("SHOW ").width + c.measureText("I").width / 2, e = p < 0.06 ? 0 : (p - 0.06) / 0.94, s = Math.exp(Math.pow(e, 1.5) * Math.log(Math.max(W / (F * 0.12), H / cap * 1.7))), k = 1 - Math.pow(1 - e, 2.2);
      c.translate(mix(ix, W / 2, k), H / 2); c.rotate(Math.sin(e * Math.PI) * -0.07); c.scale(s, s); c.translate(-ix, -H / 2); c.fillText("SHOW IT.", x0, y0);
    }
    pinned(zb, function (p) { zoom(calm.matches ? p > 0.3 ? 1 : 0 : part(p, 0, 0.53)); }); if (document.fonts) document.fonts.load("100px Anton").then(function () { zoom(zoomed); }); new ResizeObserver(function () { zoom(zoomed); }).observe(zc);

    /* the pages stand up and the phone comes in as you arrive; the looks slide by */
    var ph = $(".phone", show), rise = 1; if (!calm.matches) { rise = 0; passing(run, 0.95, 0.06, function (p) { rise = 1 - Math.pow(1 - p, 2); ph.style.transform = rise < 1 ? "translateY(" + (1 - rise) * 320 + "px) rotate(" + (1 - rise) * 18 + "deg)" : ""; slide(pos); });
      pinned(run, function (p) { if (!touched) reel.scrollLeft = p * (reel.scrollWidth - reel.clientWidth); }); ["pointerdown", "wheel", "focusin"].forEach(function (n) { reel.addEventListener(n, function (e) { if (n !== "wheel" || Math.abs(e.deltaX) > Math.abs(e.deltaY)) touched = true; }, { passive: true }); }); }

    /* your pointer is the laser, as when you present */
    (function () { var c = document.createElement("canvas"), t = [], raf = 0, g = c.getContext("2d"); c.setAttribute("aria-hidden", "true"); view.appendChild(c); function f(n) { t = t.filter(function (q) { return n - q[2] < 380; }); if (c.width !== c.clientWidth) { c.width = c.clientWidth; c.height = c.clientHeight; } g.clearRect(0, 0, c.width, c.height); g.lineCap = "round"; for (var i = 1; i < t.length; i++) { var a = 1 - (n - t[i][2]) / 380; g.strokeStyle = "rgba(255,40,40," + a * 0.7 + ")"; g.lineWidth = 9 * a; g.beginPath(); g.moveTo(t[i - 1][0], t[i - 1][1]); g.lineTo(t[i][0], t[i][1]); g.stroke(); } if (at2) { g.fillStyle = "#ff2828"; g.shadowColor = "#ff2828"; g.shadowBlur = 16; g.beginPath(); g.arc(at2[0], at2[1], 7, 0, TAU); g.fill(); g.shadowBlur = 0; g.fillStyle = "#fff"; g.beginPath(); g.arc(at2[0], at2[1], 2.6, 0, TAU); g.fill(); } raf = t.length || at2 ? requestAnimationFrame(f) : 0; }
      var at2 = null; view.addEventListener("pointermove", function (e) { if (e.pointerType === "touch" || !e.target.closest(".pg2")) { at2 = null; return; } var b = view.getBoundingClientRect(); at2 = [(e.clientX - b.left) / b.width * view.clientWidth, (e.clientY - b.top) / b.height * view.clientHeight]; t.push([at2[0], at2[1], performance.now()]); if (!raf) raf = requestAnimationFrame(f); }); view.addEventListener("pointerleave", function () { at2 = null; }); })();

    var send = $("#send"); all("b", send).forEach(function (b, i) { b.style.setProperty("--n", i); }); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); send.classList.add("go"); } }, { threshold: 0.7 }).observe(send);
    wear(); words();
  })();


  /* ------------------------------------------------------------------ 7. mood: living backgrounds, a sound, a timer, pets */
  (function () {
    var box = $("#mood"), cv = $("#scene"), list = $("#scenes"), on = false, raf = 0, last = 0, draw = null, id = "camp", W = 0, H = 0, X = null, t0 = performance.now(), IDS = ["camp", "rain", "train", "orbit", "angkor", "aurora", "sea", "petals", "city", "rice"], HUSH = { camp: "fire", rain: "rain", train: "low", orbit: "low", angkor: "wind", aurora: "wind", sea: "waves", petals: "wind", city: "rain", rice: "wind" };
    function fit() { if (!X) return; W = box.clientWidth; H = box.clientHeight; var k = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.getContext("2d").setTransform(k, 0, 0, k, 0, 0); draw = X[id].make(W, H); paint(performance.now()); }
    function paint(n) { if (draw) { var c = cv.getContext("2d"); c.globalAlpha = 1; draw(c, (n - t0) / 1000 + 20); } }
    function frame(n) { raf = requestAnimationFrame(frame); if (n - last < 30) return; last = n; paint(n); walk(n); }
    function run() { cancelAnimationFrame(raf); raf = 0; if (on && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame); }
    near(box, function () { load("/features/focus/ambience.js").then(function () {
      X = HubAmbience.scenes; list.innerHTML = IDS.map(function (k) { return '<button type="button" data-s="' + k + '" aria-pressed="' + (k === id) + '"><canvas width="270" height="135"></canvas><span>' + esc(X[k].n) + "</span></button>"; }).join(""); fit(); run();
      var todo = all("canvas", list); (function go() { var c = todo.shift(); if (!c) return; var g = c.getContext("2d"), k = 270 / 640; g.setTransform(k, 0, 0, k, 0, 0); X[c.parentNode.dataset.s].make(640, 320)(g, 27); setTimeout(go, 40); })();
    }); load("/features/focus/pet-art.js").then(pets); }, "900px 0px");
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
    var box = $("#looks"), list = $("#lk"), pic = $("#lk-w"), cur = "studio", L = [["studio", "Black and White", "#0e0e0e", "#f2f2f2", "#f2f2f2", "Anton"], ["reading-room", "Reading Room", "#faf9f5", "#141413", "#cc785c", "Cormorant Garamond"], ["night-session", "Night Session", "#121212", "#ffffff", "#1ed760", "Figtree"], ["pop-block", "Pop Block", "#ffe45c", "#111111", "#ff5252", "Inter"], ["deep-lab", "Deep Lab", "#00211c", "#ffffff", "#ff7759", "Space Grotesk"], ["clay", "Clay Play", "#e2d8f7", "#2e2a3a", "#d9796c", "Inter"], ["brass-works", "Brass Works", "#f3e2bd", "#2b1a0e", "#a85f22", "IM Fell English SC"], ["heads-up", "Heads-Up", "#05090d", "#e0fbff", "#00e5ff", "IBM Plex Mono"], ["orbit", "Orbit", "#e9e2dd", "#141413", "#cf4500", "Sofia Sans"]];
    list.innerHTML = L.map(function (l) { return '<button type="button" data-l="' + l[0] + '" aria-pressed="' + (l[0] === cur) + '" style="font-family:\'' + l[5] + "',var(--f-body)" + (l[5] === "Anton" ? "" : ";font-weight:" + (l[5] === "Cormorant Garamond" ? 600 : l[5] === "IM Fell English SC" ? 400 : 700)) + '">' + l[1] + "</button>"; }).join("");
    function wear(id) {
      if (id === cur) return; cur = id; var l = L.filter(function (x) { return x[0] === id; })[0]; box.style.setProperty("--lb", l[2]); box.style.setProperty("--li", l[3]); box.style.setProperty("--la", l[4]); root.style.setProperty("--look-b", l[2]); root.style.setProperty("--look-i", l[3]);
      all("button", list).forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.l === id); }); turn(id);
    }
    root.style.setProperty("--look-b", L[0][2]); root.style.setProperty("--look-i", L[0][3]);
    /* every look is read into memory on the way here, so a change is only one picture drawn over the other: there is nothing to wait for */
    var cv = $("canvas", pic), got = {}, was = null, now = null, raf = 0, k = 1;
    function draw() { var c = cv.getContext("2d"), w = cv.width, h = cv.height, one = function (b) { if (b) c.drawImage(b, 0, 0, w, h); }; one(was); if (!now) return; c.save(); c.beginPath(); c.rect(w * (1 - k), 0, w * k, h); c.clip(); one(now); c.restore(); }
    function turn(id) { if (!got[id]) return; cancelAnimationFrame(raf); was = now && k > 0.5 ? now : was || now; now = got[id]; if (calm.matches || !was) { k = 1; draw(); return; } var t0 = performance.now(); (function f(n) { k = 1 - Math.pow(1 - clamp((n - t0) / 380, 0, 1), 3); draw(); if (k < 1) raf = requestAnimationFrame(f); })(t0); }
    near(box, async function () {
      var W = Math.min(1920, Math.round(pic.clientWidth * Math.min(2, devicePixelRatio || 1))), H = Math.round(W / 1.6); cv.width = W; cv.height = H;
      for (var i = 0; i < L.length; i++) await (function (id) { return fetch("/assets/landing/l-" + id + ".webp").then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b, { resizeWidth: W, resizeHeight: H, resizeQuality: "high" }); }).then(function (b) { got[id] = b; if (id === cur) turn(id); }).catch(function () {}); })(L[i][0]);
    }, "2600px 0px");
    /* scrolling dresses it, look by look; a click goes to that part of the scroll */
    pinned(box, function (p) { wear(L[Math.min(L.length - 1, Math.floor(p * L.length))][0]); });
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var i = L.findIndex(function (l) { return l[0] === b.dataset.l; }); glide(box.getBoundingClientRect().top + scrollY + (box.offsetHeight - VH) * (i + 0.5) / L.length); });
    near(box, function () { var f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Figtree:wght@700&family=IBM+Plex+Mono:wght@600&family=IM+Fell+English+SC&family=Sofia+Sans:wght@700&family=Space+Grotesk:wght@700&display=swap"; document.head.appendChild(f); });
  })();

  /* ------------------------------------------------------------------ 10. the last press */
  var sky2 = null; near($("#fin"), function () { sky2 = Orbit($("#sky2"), { words: false, moved: ring($("#grab2")), grain: 2, type: 1, place: function (w) { /* between the top of the screen, once the page is scrolled to its end, and the words */ var f = $("#fin"), t = f.getBoundingClientRect(), a = document.documentElement.scrollHeight - scrollY - t.bottom + (w <= 720 ? 76 : 10), b = $(".lock", f).getBoundingClientRect().top - t.top - 8; return { r: Math.min(w * 0.3, (b - a) * 0.4), x: w * 0.5, y: a + (b - a) * 0.47 }; } }); spin($("#grab2"), sky2); }, "300px 0px");

  /* ------------------------------------------------------------------ the asteroid belt: lumpy rocks, each turned and lit once into a strip of pictures, then sent drifting */
  var belt = null; near($("#belt"), function () {
    var cv = $("#belt"), c = cv.getContext("2d"), N = 96, F = 48, KIND = 6, r = rng(41), strips = [], W = 0, H = 0, D = 1, rocks = [], dust = [], raf = 0, last = 0, gust = 0, oldY = scrollY, mx = -999, my = 0, jobs = [];
    function dir() { var z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; }
    /* a rock is a ball with long, short and very short waves on it, and a few dents */
    function rock() {
      var w = [], d = [], i, o, axis = dir(), warm = r(); for (i = 0; i < 17; i++) { o = dir(); var f = i < 4 ? 1.4 + r() * 1.3 : i < 9 ? 4 + r() * 6 : 14 + r() * 20; w.push([o[0] * f, o[1] * f, o[2] * f, r() * TAU, i < 4 ? 0.1 : i < 9 ? 0.026 : 0.0085]); } for (i = 0; i < 7; i++) d.push(dir().concat(0.2 + r() * 0.26));
      function lump(x, y, z, g) { var h = 0, k; g[0] = g[1] = g[2] = 0; for (k = 0; k < 17; k++) { var q = w[k], s = x * q[0] + y * q[1] + z * q[2] + q[3] + (k > 8 ? 2.6 * Math.sin(x * 5.3 + k * 2.1) * Math.sin(y * 4.7 + z * 6.1 + k) : 0), co = Math.cos(s) * q[4] * (k > 8 ? 0.55 + 0.45 * Math.sin(z * 7 + x * 4 + k * 1.7) : 1); h += Math.sin(s) * q[4]; g[0] += co * q[0]; g[1] += co * q[1]; g[2] += co * q[2]; } for (k = 0; k < 7; k++) { var e = d[k], far = Math.acos(clamp(x * e[0] + y * e[1] + z * e[2], -1, 1)) / e[3]; if (far < 1.25) { var up = far < 1 ? 1.1 * far : -1.6 * (1.25 - far), l = 1; h -= far < 1 ? 0.1 * (1 - far * far) : 0; g[0] -= up * e[0] * l; g[1] -= up * e[1] * l; g[2] -= up * e[2] * l; } } return h; }
      var strip = document.createElement("canvas"); strip.width = N * F; strip.height = N; var sc = strip.getContext("2d"); strips.push(strip);
      function turn(p, a, out) { var co = Math.cos(a), si = Math.sin(a), k = (axis[0] * p[0] + axis[1] * p[1] + axis[2] * p[2]) * (1 - co); out[0] = p[0] * co + (axis[1] * p[2] - axis[2] * p[1]) * si + axis[0] * k; out[1] = p[1] * co + (axis[2] * p[0] - axis[0] * p[2]) * si + axis[1] * k; out[2] = p[2] * co + (axis[0] * p[1] - axis[1] * p[0]) * si + axis[2] * k; }
      for (i = 0; i < F; i++) (function (n) { jobs.push(function () {
        var im = sc.createImageData(N, N), px = im.data, a = n / F * TAU, q = [0, 0, 0], g = [0, 0, 0], b = [0, 0, 0], R = N * 0.36, x, y, edge = [], m; for (m = 0; m < 180; m++) { turn([Math.cos(m / 180 * TAU), Math.sin(m / 180 * TAU), 0], a, q); edge.push(1 + lump(q[0], q[1], q[2], g)); }
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = (x + 0.5 - N / 2) / R, v = (y + 0.5 - N / 2) / R, l = Math.hypot(u, v), at = (Math.atan2(v, u) / TAU + 1) % 1 * 180, e0 = edge[at | 0], rim = e0 + (edge[((at | 0) + 1) % 180] - e0) * (at % 1), al = clamp((rim - l) * R + 0.5, 0, 1); if (!al) continue; u /= rim; v /= rim; var z = Math.sqrt(Math.max(0, 1 - u * u - v * v)); turn([u, v, z], a, q); var h = lump(q[0], q[1], q[2], g); turn(g, -a, b); var nx = u - b[0], ny = v - b[1], nz = z - b[2], s = Math.hypot(nx, ny, nz) || 1, lit = Math.max(0, (nx * -0.62 + ny * -0.52 + nz * 0.59) / s), tone = 0.92 + h * 1.5 + 0.09 * Math.sin(q[0] * 19 + 3 * Math.sin(q[1] * 13)) * Math.sin(q[2] * 17 + q[1] * 9), k = 0.04 + lit * 1.12 * tone, j = (y * N + x) * 4; px[j] = Math.min(255, 9 + k * (158 + warm * 26)); px[j + 1] = Math.min(255, 15 + k * (166 + warm * 4)); px[j + 2] = Math.min(255, 27 + k * (184 - warm * 34)); px[j + 3] = al * 255; }
        sc.putImageData(im, n * N, 0);
      }); })(i);
    }
    for (var i = 0; i < KIND; i++) rock();
    function bell() { return (r() + r() + r()) / 1.5 - 1; }
    function size() {
      W = cv.clientWidth; H = cv.clientHeight; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; r = rng(97); rocks = []; dust = []; var n = Math.round(clamp(W / 7.5, 60, 210)), k; for (k = 0; k < n; k++) { var t = Math.pow(r(), 3.6), s = 5 + t * Math.min(58, 26 + W * 0.024); rocks.push({ x: (k + r()) / n * (W + 160), y: bell() * (1 - t * 0.55), s: s, v: 7 + s * 0.42 + r() * 4, k: k % KIND, a: r() * F, w: (r() < 0.5 ? -1 : 1) * (3 + r() * 10) * (1.2 - t * 0.7), dx: 0, dy: 0, ux: 0, uy: 0 }); }
      rocks.sort(function (a, b) { return a.s - b.s; }); for (k = 0; k < W / 3.2; k++) dust.push([r() * W, bell(), 0.5 + r() * 1.1, 4 + r() * 9, 0.25 + r() * 0.6]);
    }
    /* the belt bends a little, like a piece of a very big ring */
    function mid(x) { var u = x / W - 0.5; return H * (0.44 + u * u * 0.5 - u * 0.12); }
    function draw(dt) {
      c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); var go = 1 + gust, b = cv.getBoundingClientRect(), px = mx - b.left, py = my - b.top; c.fillStyle = isLight() ? "#5b6f8c" : "#a9bdd8"; dust.forEach(function (d) { d[0] = (d[0] + d[3] * go * dt) % W; c.globalAlpha = d[4]; c.fillRect(d[0], mid(d[0]) + d[1] * H * 0.36, d[2], d[2]); }); c.globalAlpha = 1;
      rocks.forEach(function (o) { o.x = (o.x + o.v * go * dt) % (W + 160); o.a = (o.a + o.w * (1 + gust * 0.4) * dt + F * 4) % F; var x = o.x - 80, y = mid(x) + o.y * H * 0.33, ex = x + o.dx - px, ey = y + o.dy - py, far = Math.hypot(ex, ey) || 1; if (far < 110) { var p = (1 - far / 110) * 900 * dt * (24 / (o.s + 12)); o.ux += ex / far * p; o.uy += ey / far * p; } o.ux += -o.dx * 7 * dt; o.uy += -o.dy * 7 * dt; var f = Math.exp(-2.4 * dt); o.ux *= f; o.uy *= f; o.dx += o.ux * dt; o.dy += o.uy * dt; var s = o.s / 0.72; var n = o.a | 0, X = x + o.dx - s / 2, Y = y + o.dy - s / 2; c.drawImage(strips[o.k], n * N, 0, N, N, X, Y, s, s); if (o.s > 16) { c.globalAlpha = o.a - n; c.drawImage(strips[o.k], (n + 1) % F * N, 0, N, N, X, Y, s, s); c.globalAlpha = 1; } });
    }
    function step(n) { raf = requestAnimationFrame(step); var t = performance.now(); while (jobs.length && performance.now() - t < 6) jobs.shift()(); var dt = Math.min(0.05, (n - last) / 1000 || 0.016), dy = scrollY - oldY; last = n; oldY = scrollY; gust += (clamp(Math.abs(dy) * 0.35, 0, 9) - gust) * Math.min(1, dt * 4); draw(dt); }
    size(); addEventListener("resize", function () { size(); draw(0); }); addEventListener("pointermove", function (e) { if (e.pointerType !== "touch") { mx = e.clientX; my = e.clientY; } }, { passive: true });
    if (calm.matches) { (function f() { var t = performance.now(); while (jobs.length && performance.now() - t < 8) jobs.shift()(); if (jobs.length) requestAnimationFrame(f); else draw(0); })(); paints.push(function () { draw(0); }); return; }
    seen(cv, function (v) { cancelAnimationFrame(raf); if (v) { last = performance.now(); oldY = scrollY; raf = requestAnimationFrame(step); } });
    (function warm() { if (!jobs.length) return; jobs.shift()(); requestAnimationFrame(warm); })();
    /* the big key shakes the whole belt */
    belt = function () { rocks.forEach(function (o) { var k = 30 / (o.s + 10); o.uy += (90 + Math.random() * 190) * k; o.ux += (Math.random() - 0.5) * 260 * k; }); };
  }, "900px 0px");

  /* Download: its dialog comes with the first press */
  $("#get").addEventListener("click", function () { if (window.HubDownload) return HubDownload.open(); var s = document.createElement("script"); s.src = "/features/download/download.js"; s.onload = function () { HubDownload.open(); }; document.head.appendChild(s); });

  new ResizeObserver(function () { measure(); onScroll(); }).observe(document.body); measure(); onScroll();
})();
