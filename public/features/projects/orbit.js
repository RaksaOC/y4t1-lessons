/* The sky of the home page: the mascot (shared/ui/helmet.js) with the projects around it as planets (planets.js draws them, projects.js says which ones): the nearer,
   the later it was edited; the bigger, the more is in it. In front they are a little bigger than behind.
   All of them turn at one speed, and size() looks for places where no planet or name ever touches another: smaller planets first, then fewer, and the rest behind "+3".
   Where there is no room for rings (a phone, a low window) they stand in rows under the helmet. While someone searches, what was found takes their place.
   Scrolling down folds all of it up (fold): the planets go in, and the helmet flies up and stays small under the middle of the search bar.
   HomeOrbit.draw(list, o) shows a list, fan(els, from) places what was found, room() says how much of it fits. */
(function () {
  "use strict";
  var MOST = 26, SPEED = 3.2e-6, SIZES = [1, .88, .76, .66, .58], DEEP = .15, FEW = 7, FD = 122, ans = document.getElementById("ans"), sky = document.getElementById("sky"), rings = document.getElementById("rings"), find = document.getElementById("find"), helm = document.getElementById("helm"), page = document.querySelector(".hm-page");
  var list = [], opts = {}, turn = .06, sig = "", card = null, open = null, bye = 0, W = 0, H = 0, R = [], flat = false, last = 0, D = 0, found = [], wings = false, from = {}, gone = 0, calm = matchMedia("(prefers-reduced-motion:reduce)");
  var DOCK = 54, body = helm.firstElementChild, model = window.HubHelmet && HubHelmet.model(), paint3 = window.HomePlanets && HomePlanets.make(), fold = 0, was = 0, back = 0, clock = 1, drawn = 0, stale = true, px = 0, py = 0, tx = 0, ty = 0, ex = 0, ey = 0, yaw = 0, vy = 0, tilt = 0, vt = 0, roll = 0, nod = 0, used = [], gliding = 0, level = "", born = 0, goal = null, keyed = false, quiet = false, moved = -1e4, awake = 0, wrote = 0, rest = document.getElementById("rest"), held = null, turned = 0;

  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  var SHADE = "color-mix(in srgb,var(--c) 60%,#04162b)", FACES = [
    '<path d="M0 36q50 16 100 0v13q-50 16-100 0zM0 66q50 14 100 0v7q-50 14-100 0z"/>',
    '<circle cx="34" cy="36" r="12"/><circle cx="66" cy="56" r="8"/><circle cx="38" cy="72" r="6"/><circle cx="68" cy="26" r="5"/>',
    '<path d="M-4 30q30-18 52 2t58-8v18q-34 16-56-2T-4 48zM-4 74q34-14 60 0t50-4v12H-4z"/>'];
  function ball(b, i) {
    if (b.add) return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="var(--bg)" stroke="currentColor" stroke-width="4" stroke-dasharray="10 9"/><path d="M50 33v34M33 50h34" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>';
    if (b.rest) return '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="var(--ks)"><circle cx="50" cy="50" r="47"/></g></svg>';
    var moons = (b.moons || []).slice(0, 3).map(function (c, j) { return '<circle cx="' + [2, 50, 98][j] + '" cy="' + [26, -4, 26][j] + '" r="13" fill="' + c.replace(/[^#\w]/g, "") + '" stroke="var(--bg)" stroke-width="5"/>'; }).join("");
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="ob' + i + '"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#ob' + i + ')"><rect width="100" height="100" fill="var(--c)"/><g fill="' + SHADE + '" opacity=".45">' + FACES[(parseInt(i, 10) || +String(i).slice(1) || 0) % 3] + '</g><path d="M100 0v100H0q14 0 30-3 52-12 56-60 2-22-6-37z" fill="#04162b" opacity=".2"/></g>' + moons + "</svg>";
  }
  function rgb(c) { var m = /^#(..)(..)(..)$/.exec(c || "") || [0, "d3", "cd", "bd"]; return [1, 2, 3].map(function (i) { return parseInt(m[i], 16) / 255; }); }
  function seed(k) { var h = 7; for (var i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x5bd1e995) ^ h >>> 13; return (h >>> 0) / 4294967296; }
  var TURN = Math.PI * 2, STEPS = 240;
  /* a ring is walked at an even pace: by its angle alone, planets would crowd together at its flat ends. [0..1) of the way round gives x and y */
  function path(rx, ry) {
    var n = 960, sum = [0], i, a, x = rx, y = 0, X = new Float32Array(STEPS + 1), Y = new Float32Array(STEPS + 1); for (i = 1; i <= n; i++) { a = i / n * TURN; var u = Math.cos(a) * rx, v = Math.sin(a) * ry; sum.push(sum[i - 1] + Math.hypot(u - x, v - y)); x = u; y = v; }
    for (var k = 0, j = 0; k <= STEPS; k++) { var want = k / STEPS * sum[n]; while (j < n && sum[j + 1] < want) j++; a = (j + (want - sum[j]) / (sum[j + 1] - sum[j] || 1)) / n * TURN; X[k] = Math.cos(a) * rx; Y[k] = Math.sin(a) * ry; }
    return { rx: rx, ry: ry, X: X, Y: Y };
  }
  function on(r, u) { var k = (u - Math.floor(u)) * STEPS, i = Math.floor(k), f = k - i; return [r.X[i] + (r.X[i + 1] - r.X[i]) * f, r.Y[i] + (r.Y[i + 1] - r.Y[i]) * f]; }
  function draw(all, o) {
    opts = o; var L = all.concat(all.length ? [{ key: "rest", rest: 1, href: o.rest || "#all", t: 0 }] : [], o.add ? [{ key: "add", add: 1, n: "", t: 0 }] : []);
    var now = JSON.stringify([L.map(function (b) { return [b.key, b.n, b.c, b.sub, b.size, b.moons, b.rows, !!b.box, b.icon]; }), o.at]);
    if (now === sig) return; sig = now;
    var was = open && open.key, at = document.activeElement && document.activeElement.closest && document.activeElement.closest(".ob"), focus = at && at.dataset.key; close();
    /* another level: what was there already comes from where it stood, and what is new from what was opened */
    var moved = o.at !== level && !calm.matches && list.length, spots = {}; if (moved) list.forEach(function (b) { if (b.on && b.x != null) spots[b.key] = [b.x, b.y]; }); level = o.at; born = moved ? performance.now() : 0; goal = null; keyed = false; var start = spots[o.of] || [sky.clientWidth / 2, sky.clientHeight / 2];
    list.forEach(function (b) { b.el.remove(); }); list = L; W = 0;
    L.forEach(function (b) { b.start = moved && (spots[b.key] || start); });
    L.forEach(function (b, i) {
      var d = b.el = el("div", "ob" + (b.add ? " add" : b.rest ? " rest" : "")), a = b.a = el(b.add ? "button" : "a"); d.dataset.key = b.key; if (b.c) d.style.setProperty("--c", b.c);
      if (paint3 && b.c) { b.cv = a.appendChild(el("canvas", "pl")); b.seed = seed(b.key); b.rgb = rgb(b.c); b.moon3 = (b.moons || []).slice(0, 3).map(rgb); } else a.innerHTML = ball(b, i); a.draggable = false; if (b.add) { a.type = "button"; a.setAttribute("aria-label", o.addName || "New project"); a.addEventListener("click", function () { opts.add(); }); } else { a.href = b.href; if (!b.rest) a.setAttribute("aria-labelledby", "obn" + i); } if (b.icon) a.insertAdjacentHTML("beforeend", b.icon);
      if (b.rest) a.appendChild(el("i")); d.appendChild(a); if (b.n && !b.rest) d.appendChild(el("b", "", b.n)).id = "obn" + i; sky.appendChild(d); if (b.add || b.rest) return;
      var touch = false;
      a.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; });
      a.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { clearTimeout(bye); if (!keyed) show(b); } });
      a.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") away(); });
      a.addEventListener("focus", function () { if (!touch && !quiet) show(b); });
      a.addEventListener("click", function (e) { touch = false; if (!b.go || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); close(); b.go(); });
      d.addEventListener("contextmenu", function (e) { if (!b.rows) return; e.preventDefault(); show(b); opts.menu(b, card.querySelector(".ib")); });
      if (o.ready) o.ready(b, d);
      d.addEventListener("dragstart", function (e) { var g = el("div", "ob-ghost"); g.style.setProperty("--c", b.c); g.innerHTML = ball(b, "g" + i); document.body.appendChild(g); e.dataTransfer.setDragImage(g, 32, 32); setTimeout(function () { g.remove(); }, 0); });
    });
    size(); L.forEach(function (b) { if (b.box || (was && b.key === was)) show(b); if (focus && b.key === focus && !b.box) b.a.focus({ preventScroll: true }); });
  }

  /* planets that stay clear of each other all the way round, for the n edited last at this size; or nothing */
  function fit(n, s, F, d) {
    var all = list.filter(function (b) { return b.n; }), B = all.slice(0, n).concat(list.filter(function (b) { return b.add || (b.rest && n < all.length); })), N = B.length, fs = Math.max(13, Math.round(18 * Math.min(1, F) * Math.max(.8, s))), wide = Math.round(150 * Math.max(.82, s)), high = fs * 1.25 + 6, big = 0;
    var M = B.map(function (b) { var z = Math.round(F * s * (b.n ? Math.min(92, 48 + 11 * Math.sqrt(b.size || 0)) : 54)); big = Math.max(big, z); return { b: b, z: z, w: b.n ? Math.min(wide, b.wide * fs / 18) / 2 + 3 : 0 }; });
    var y0 = d * (level ? .90 : .70) + big / 2 + high, y2 = H / 2 - big / 2 - high, x0 = d * .88 + wide / 2 + 6, x2 = Math.min(W / 2 - wide / 2 - 4, y2 * 2.9); if (y2 < y0 || x2 < x0) return null;
    /* three rings, two, two where every planet outside has its place between two inside, or a single big one */
    var c0 = Math.max(1, Math.round(N * .22)), c1 = Math.round((N - c0) * .42), half = Math.floor(N / 2), third = Math.round(N * .38), key = [x0, x2, y0, y2].join();
    if (key !== fit.key) { fit.key = key; fit.Q = [path(x0, y0), path((x0 + x2) / 2, (y0 + y2) / 2), path(x2, y2)]; } var Q = fit.Q;
    var ways = N < 7 ? [] : [[c0, c1, N - c0 - c1], [third, 0, N - third], [half, 0, N - half]]; ways.push([0, 0, N]);
    for (var w = 0; w < ways.length; w++) {
      var C = ways[w], at = 0; C.forEach(function (c, r) { for (var i = 0; i < c; i++, at++) { M[at].r = r; M[at].a = i / c; } });
      for (var p = 0; p < (C[1] ? 10 : 1); p++) for (var q = 0; q < 10; q++) {
        var P = [0, p / 10 / Math.max(1, C[1]), q / 10 / Math.max(1, C[2])];
        if (free(M, P, Q, high)) return { M: M, P: P, Q: Q, fs: fs, wide: wide, left: all.length - n };
      }
    }
    return null;
  }
  function free(M, P, Q, high) {
    var y2 = Q[2].ry; high *= 1 + DEEP;
    for (var t = 0; t < 60; t++) { /* 0, 7, 14\u2026: far apart first, so a bad place shows early */
      var turn = t * 7 % 60 / 60, i, j; for (i = 0; i < M.length; i++) { var m = M[i], u = m.a + P[m.r] + turn, k = Math.round((u - Math.floor(u)) * STEPS); m.x = Q[m.r].X[k]; m.y = Q[m.r].Y[k]; m.k = 1 + DEEP * m.y / y2; }
      for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) {
        var A = M[i], B = M[j], dx = Math.abs(A.x - B.x), dy = B.y - A.y, ra = (A.z / 2 + 3) * A.k, rb = (B.z / 2 + 3) * B.k, wa = A.w * A.k, wb = B.w * B.k; if (dy > ra + rb + high || dy < -ra - rb - high || dx > Math.max(ra, wa) + Math.max(rb, wb)) continue;
        if (dx < ra + rb && dy < ra + rb && dy > -ra - rb) return false;
        if (wa && dx < wa + rb && dy - rb < ra + high && dy + rb > ra) return false;
        if (wb && dx < wb + ra && -dy - ra < rb + high && -dy + ra > rb) return false;
        if (wa && wb && dx < wa + wb && Math.abs(ra - dy - rb) < high) return false;
      }
    }
    return true;
  }
  function size() {
    if (!sky.clientWidth) return; close(); W = sky.clientWidth; H = sky.clientHeight;
    var F = Math.max(.7, Math.min(1.15, H / 600, W / 1240)), d0 = Math.round(Math.min(300, H * .40, W * .24)), d = d0, n = Math.min(MOST, list.filter(function (b) { return b.n; }).length), got = null; flat = innerWidth <= 900; if (flat) { var lines = Math.floor((page.clientHeight - sky.offsetTop - document.querySelector(".hm-top").offsetHeight - document.querySelector(".hm-dock").offsetHeight - 100 - FD - (level ? 44 : 0)) / 100); FEW = Math.max(4, Math.max(2, lines) * Math.max(3, Math.floor(W / 110)) - 2); }
    list.forEach(function (b) { b.el.hidden = false; if (b.n && !b.wide) { var t = b.el.lastChild; t.style.cssText = "font-size:18px;max-width:none"; b.wide = t.offsetWidth; t.style.cssText = ""; } });
    if (!flat) { for (var least = n ? 1 : 0; n >= least && !got; n--) for (var i = 0; i < SIZES.length && !got; i++) for (var j = 0; j < 4 && !got; j++) got = fit(n, SIZES[i], F, d = Math.round(d0 * (1 - j * .1))); if (!got && list.length) flat = true; }
    page.classList.toggle("flat", flat); rings.innerHTML = ""; D = flat ? FD : got ? d : d0; sky.style.setProperty("--d", D + "px");
    var seen = 0, more = list.filter(function (b) { return b.n; }).length - FEW, few = more > 1 ? FEW : 99; list.forEach(function (b) { b.on = flat && (b.rest ? more > 1 : b.add || seen++ < few); if (flat && b.rest) { b.a.lastChild.textContent = "+" + more; b.a.setAttribute("aria-label", more + " more"); } if (flat) b.z = Math.round(.72 * (b.n ? Math.min(96, 50 + 11 * Math.sqrt(b.size || 0)) : 60)); if (flat) b.el.style.setProperty("--s", Math.round(.72 * (b.n ? Math.min(96, 50 + 11 * Math.sqrt(b.size || 0)) : 60)) + "px"); });
    if (got) {
      R = got.Q; used = [0, 1, 2].filter(function (i) { return got.M.some(function (m) { return m.r === i; }); }); sky.style.setProperty("--fs", got.fs + "px"); sky.style.setProperty("--mw", got.wide + "px");
      got.M.forEach(function (m) { m.b.on = true; m.b.ring = m.r; m.b.at = m.a + got.P[m.r]; m.b.z = m.z; m.b.el.style.setProperty("--s", m.z + "px"); if (m.b.rest) { m.b.a.lastChild.textContent = "+" + got.left; m.b.a.setAttribute("aria-label", got.left + " more"); } });
      R.forEach(function (r, i) {
        if (got.M.some(function (m) { return m.r === i; })) rings.insertAdjacentHTML("beforeend", (rings.firstChild ? "" : '<linearGradient id="rgl" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + (H / 2 - R[2].ry) + '" y2="' + (H / 2 + R[2].ry) + '"><stop stop-color="var(--ink)" stop-opacity=".07"/><stop offset="1" stop-color="var(--ink)" stop-opacity=".36"/></linearGradient>') + '<ellipse cx="' + W / 2 + '" cy="' + H / 2 + '" rx="' + r.rx + '" ry="' + r.ry + '"/>');
      });
    }
    list.forEach(function (b) { b.el.hidden = !b.on; }); place(); scrolled(); if (last) fan();
  }
  /* the sky itself, all the way behind the header: stars that twinkle, and along the ways of the planets fine dust and asteroids that tumble. Brighter and bigger in front */
  var dust = el("canvas"), DUST = [], STARS = [], ROCKS = [], n = 0, rnd = Math.random; dust.id = "dust"; rings.before(dust);
  for (; n < 480; n++) DUST.push([rnd(), (rnd() + rnd() + rnd() - 1.5) * .11, .6 + Math.pow(rnd(), 3) * 1.9, .2 + rnd() * .8, .8 + rnd() * .5]);
  for (n = 0; n < 320; n++) STARS.push([rnd(), rnd(), .65 + Math.pow(rnd(), 3.4) * 1.9, rnd() * 6.3, .4 + rnd() * 1.4, rnd() < .09 ? "#ffc24a" : rnd() < .12 ? "#7dbdff" : ""]);
  for (n = 0; n < 46; n++) { var shape = [], sides = 7 + n % 4; for (var v = 0; v < sides; v++) shape.push([v / sides * 6.283, .72 + rnd() * .34]); ROCKS.push({ u: rnd(), off: (rnd() + rnd() - 1) * .13, z: 2.8 + Math.pow(rnd(), 2) * 7.5, v: .75 + rnd() * .6, spin: (rnd() - .5) * 1.6, at: rnd() * 6, shape: shape, c: n % 3 }); }
  function rock(c, r, x, y, s, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); r.shape.forEach(function (q, i) { c[i ? "lineTo" : "moveTo"](Math.cos(q[0]) * q[1] * s, Math.sin(q[0]) * q[1] * s * .84); }); c.closePath(); c.fillStyle = ["#8d8a93", "#a58f7c", "#78859a"][r.c]; c.fill(); c.clip();
    c.rotate(-a); c.fillStyle = "rgba(4,16,36,.5)"; c.beginPath(); c.arc(s * .42, s * .5, s * 1.02, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.34)"; c.beginPath(); c.arc(-s * .46, -s * .44, s * .42, 0, 7); c.fill(); c.restore();
  }
  function belt() {
    var c = dust.getContext("2d"), P = Math.min(2, devicePixelRatio || 1), cw = dust.clientWidth, ch = dust.clientHeight, w = Math.round(cw * P), h = Math.round(ch * P), ink = getComputedStyle(sky).color, day = lite(); if (dust.width !== w || dust.height !== h) { dust.width = w; dust.height = h; } c.setTransform(P, 0, 0, P, 0, 0); c.clearRect(0, 0, cw, ch);
    STARS.forEach(function (s) { c.globalAlpha = (day ? .4 : .95) * (.55 + .45 * Math.sin(clock * s[4] + s[3])); c.fillStyle = s[5] || ink; c.beginPath(); c.arc(s[0] * cw - tx * 5 * s[2], s[1] * ch - ty * 4 * s[2], s[2] * .75, 0, 7); c.fill(); });
    if (flat || !used.length || sky.classList.contains("open")) { c.globalAlpha = 1; return; } c.translate(-dust.offsetLeft, -dust.offsetTop); c.fillStyle = ink;
    DUST.forEach(function (d, i) { var r = R[used[i % used.length]], xy = on(r, d[0] + turn * d[4]), y = xy[1] / r.ry, z = .5 + y / 2, s = d[2] * (.7 + .7 * z); c.globalAlpha = d[3] * (.10 + .55 * z); c.fillRect(W / 2 + xy[0] * (1 + d[1]) - tx * 9 * y, H / 2 + xy[1] * (1 + d[1]) - ty * 5 * y, s, s); });
    ROCKS.forEach(function (o, i) { var r = R[used[i % used.length]], xy = on(r, o.u + turn * o.v), y = xy[1] / r.ry, z = .5 + y / 2; c.globalAlpha = .35 + .65 * z; rock(c, o, W / 2 + xy[0] * (1 + o.off) - tx * 9 * y, H / 2 + xy[1] * (1 + o.off) - ty * 5 * y, o.z * (.6 + .6 * z), o.at + clock * o.spin); }); c.globalAlpha = 1;
  }
  /* where each planet is now. Pointing somewhere shifts the near ones more than the far ones; folded up, they are all in the helmet */
  /* the way in of a new level: each a little after the one before */
  function arrive(b, i, x, y) { var k = !born || !b.start ? 1 : Math.max(0, Math.min(1, (performance.now() - born - i * 16) / 620)); k = 1 - Math.pow(1 - k, 3); return k >= 1 ? [x, y, 1] : [b.start[0] + (x - b.start[0]) * k, b.start[1] + (y - b.start[1]) * k, k]; }
  function place() {
    list.forEach(function (b, i) {
      if (!b.on) return; if (flat) { b.el.style.transform = ""; return; } var xy = on(R[b.ring], b.at + turn), y = xy[1] / R[2].ry, s = 1 + DEEP * y, f = 1 - fold; var p = arrive(b, i, W / 2 + xy[0], H / 2 + xy[1]); b.x = p[0]; b.y = p[1]; xy = [p[0] - W / 2, p[1] - H / 2]; s *= .2 + .8 * p[2];
      b.el.style.transform = "translate(" + (W / 2 + xy[0] * f - tx * 9 * y * f).toFixed(2) + "px," + (H / 2 + xy[1] * f - ty * 5 * y * f).toFixed(2) + "px) scale(" + (s * (1 - fold * .8)).toFixed(4) + ")";
    });
  }
  function tick(t) {
    requestAnimationFrame(tick); var d = Math.min(50, t - last); last = t; if (!sky.clientWidth) return; var still = calm.matches;
    var coming = born && performance.now() - born < 1200; if (keyed && !sky.contains(document.activeElement)) keyed = false;
    if (!flat && !still && !sky.classList.contains("open") && fold < 1 && (!open || coming || goal !== null)) { if (goal !== null) { turn += (goal - turn) * (1 - Math.exp(-d * .009)); if (Math.abs(goal - turn) < .0004) { turn = goal; goal = null; } } else if (!open && !keyed) turn += d * SPEED; place(); }
    if (still ? !stale : t - drawn < 30) return; var gap = Math.min(.1, (t - drawn) / 1000); drawn = t; stale = false; clock += still ? 0 : gap; face(gap); if (fold < .9) belt();
    if (paint3 && page.scrollTop < page.clientHeight) { var L = (sky.classList.contains("open") ? found.map(function (e) { return e.skin; }).filter(Boolean) : list.filter(function (b) { return b.on && b.cv; }).concat(spot || [])).map(function (b) { return { cv: b.cv, z: b.z * (1 + DEEP), seed: b.seed, rgb: b.rgb, moons: b.moon3 || [] }; }); paint3(L, clock, lite()); }
  }
  function lite() { return window.HubLooks ? !HubLooks.dark() : document.documentElement.getAttribute("data-theme") === "light"; }

  /* ---------- the mascot. Its eyes and head follow the pointer; when that rests, the eyes close and the lines of the logo are typed on the glass (wrote), until it moves again (awake). They look up at the search bar while someone types. Take it and it turns; let go and it looks at you again */
  function face(dt) {
    if (!model) return; var up = sky.classList.contains("open"), m = helm.dataset.mood || "", ease = Math.min(1, dt * 9), still = calm.matches, to = up ? [0, .17] : [px * .24, -py * .13], blink = (clock % 4.3) / .17;
    if (m === "busy") to = [Math.sin(clock * 3.7) * .25, -.03]; if (m === "talk") to = [0, -.12 + Math.sin(clock * 12) * .04]; if (fold > .5 && !up) to = [px * .24, -py * .13]; var idle = !up && !m && !held && !open && !sky.querySelector(".ob:hover") && performance.now() - moved > 1400, hx = idle ? px * .35 : px, hy = idle ? py * .35 : py;
    if (still) { awake = idle ? 0 : 1; wrote = 1; } else if (idle) { if (awake > 0) { awake = Math.max(0, awake - dt * 6); wrote = 0; } else wrote = Math.min(1, wrote + dt / 1.9); } else if (wrote > 0 && awake <= 0) wrote = Math.max(0, wrote - dt * 5); else awake = Math.min(1, awake + dt * 5.5);
    ex += (to[0] - ex) * (still ? 1 : ease); ey += (to[1] - ey) * (still ? 1 : ease); tx += (hx - tx) * ease * .7; ty += (hy - ty) * ease * .7; roll += ((m === "lost" ? .16 : 0) - roll) * ease; nod += ((up ? -.2 : m === "talk" ? .08 : 0) - nod) * ease * .8;
    if (!held) { vy += (-yaw * 40 - vy * 5) * dt; yaw += vy * dt; vt += (-tilt * 40 - vt * 5) * dt; tilt += vt * dt; }
    var big = D * 2 * Math.min(2, devicePixelRatio || 1) * (1 - fold * (1 - DOCK / D)) * (ans.hidden ? 1 : .7), sway = still ? 0 : Math.sin(clock * .55) * .10;
    var c = model(Math.ceil(big / 32) * 32, yaw + sway + tx * .5, HubHelmet.REST + tilt + ty * .06, HubHelmet.LEAN + roll + tx * .05, ty * .2 + nod, Math.floor(wrote * 21 + .001) / 21, lite(), awake <= 0 ? { x: 0, y: 0, open: 1, mood: -1, caret: !still && (wrote < 1 || clock % 1.1 < .6) } : { x: ex, y: ey, open: Math.min(awake, blink < 1 && !still ? Math.abs(blink * 2 - 1) : 1), mood: m === "glad" ? 1 : m === "lost" ? 2 : 0 });
    if (c && c.parentNode !== body) body.replaceChildren(c);
  }
  /* k: how far down the page is, as a part of the way on which the helmet flies from its place to right under the bar */
  function scrolled() {
    var k = Math.max(0, Math.min(1, page.scrollTop / Math.max(180, rest.offsetTop * .8))); if (calm.matches) k = k > .5 ? 1 : 0; fold = k * k * (3 - 2 * k); helm.classList.toggle("fly", k > 0); page.classList.toggle("down", k > .92); sky.style.setProperty("--k", k.toFixed(3)); stale = true;
    if (k) { var a = helm.getBoundingClientRect(), b = find.parentNode.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2; x += (b.left + b.width / 2 - x) * fold; y += (b.bottom + DOCK * .74 - y) * fold; body.style.cssText = "left:" + (x - D / 2).toFixed(1) + "px;top:" + (y - D / 2).toFixed(1) + "px;scale:" + (1 - fold * (1 - DOCK / D)).toFixed(4); } else body.style.cssText = "";
    if (k && open && !open.box) close(); if (!flat && k !== was) place(); was = k;
  }
  page.addEventListener("scroll", scrolled, { passive: true });

  function show(b) {
    if (!b.rows || open === b || sky.classList.contains("open")) return; close(); clearTimeout(bye); open = b; b.el.classList.add("on");
    var c = card = el("div", "ob-card"), h = el("header"), m = el("button", "ib"), go = el("a", "ib"); if (b.c) c.style.setProperty("--c", b.c);
    if (b.box) h.appendChild(b.box); else h.appendChild(el("h2", "", b.n));
    m.type = "button"; m.setAttribute("aria-haspopup", "menu"); m.setAttribute("aria-label", "More for " + b.n); m.setAttribute("data-tip", "More"); m.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>'; m.addEventListener("click", function () { opts.menu(b, m); });
    go.href = b.href; go.setAttribute("aria-label", "Open " + b.n); go.setAttribute("data-tip", "Open"); go.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    h.appendChild(m); h.appendChild(go); c.appendChild(h); c.appendChild(el("p", "", b.sub));
    b.rows.forEach(function (r) { var a = el("a", "ob-row"); a.href = r.href; if (r.c) { var i = el("i"); i.style.setProperty("--p", r.c); a.appendChild(i); } else a.innerHTML = r.pic; a.appendChild(el("b", "", r.n)); if (r.side) a.appendChild(el("small", "", r.side)); c.appendChild(a); });
    c.addEventListener("pointerenter", function () { clearTimeout(bye); }); c.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") away(); });
    b.el.after(c); if (flat) return;
    var s = b.a.offsetWidth / 2 + 16, w = c.offsetWidth, right = b.x + s, left = b.x - s - w, x = b.x < W / 2 ? (left >= 0 ? left : right) : right + w <= W ? right : left; /* away from the helmet when it fits */ c.style.left = Math.max(0, Math.min(W - w, x)) + "px"; c.style.top = Math.max(0, Math.min(H - c.offsetHeight, b.y - c.offsetHeight / 2)) + "px";
  }
  function close() { clearTimeout(bye); if (!open) return; var c = card; open.el.classList.remove("on"); open = card = null; c.remove(); }
  function away() { clearTimeout(bye); bye = setTimeout(function () { if (opts.still && opts.still()) return away(); if (open && !open.box) close(); }, 280); }

  /* what was found, all around the helmet: the best on top and the biggest, then on down both sides. Each comes flying from its project */
  function fan(els, by, wide) {
    if (els) { found = els.filter(function (e) { return !e.matches(".ask,.new"); }); from = by; wings = wide; } if (!found.length || !sky.clientWidth) return;
    var n = found.length, F = Math.max(.7, Math.min(1.1, H / 690)), rx = Math.min(W / 2 - 84, Math.max(D + 150, W * .35)), ry = H / 2 - 40 * F - 50;
    /* while searching: plates on both sides of the helmet, like the wings of the satellite. An odd one goes on top, if there is room */
    var gap = Math.max(D * .88 + 20, 160), w = Math.floor(Math.min(430, W / 2 - gap - 4)), h = 84, top = n % 2 && Math.floor(n / 2) * h / 2 <= D * .62 + 14 && H / 2 - D * .62 >= h + 18 ? 1 : 0, rows = Math.ceil((n - top) / 2);
    found.forEach(function (e, i) {
      e.style.setProperty("--s", Math.round(flat ? 46 : F * Math.max(60, 84 - i * 3)) + "px"); if (e.skin) e.skin.z = wings ? 48 : flat ? 46 : F * Math.max(60, 84 - i * 3); if (flat) { e.style.transform = e.style.width = ""; return; }
      var a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (n > 5 ? TURN / n : .96) - Math.PI / 2, to = "translate(" + (W / 2 + Math.cos(a) * rx).toFixed(1) + "px," + (H / 2 + Math.sin(a) * ry - 14).toFixed(1) + "px)", mx = 0, my = 0;
      e.style.width = wings ? w + "px" : ""; if (wings) { var k = i - top, row = Math.floor(k / 2); mx = w / 2; my = h / 2 - 5; to = k < 0 ? "translate(" + (W / 2 - mx) + "px," + (H / 2 - D * .62 - h - 12).toFixed(1) + "px)" : "translate(" + (W / 2 + (k % 2 ? gap : -gap - w)).toFixed(1) + "px," + (H / 2 - rows * h / 2 + row * h + 5).toFixed(1) + "px)"; }
      if (!e.style.transform && !calm.matches) { var b = list.filter(function (x) { return x.on && (x.ids || []).indexOf(from[e.id]) >= 0; })[0]; e.style.transition = "none"; e.style.transform = "translate(" + ((b ? b.x : W / 2) - mx) + "px," + ((b ? b.y : H / 2) - my) + "px)"; e.offsetWidth; e.style.transition = ""; }
      e.style.transform = to;
    });
  }
  function room() { return flat ? 15 : Math.max(8, Math.min(12, Math.floor(H / 48))); }
  function seats() { return flat ? 15 : Math.max(4, Math.min(12, Math.floor(H / 84) * 2)); }
  function wake() {
    var here = find.contains(document.activeElement); sky.classList.toggle("open", here || !ans.hidden); clearTimeout(gone);
    var box = document.getElementById("hits"); if (box.hidden) gone = setTimeout(function () { if (box.hidden) { box.replaceChildren(); found = []; } }, 260); /* once they have faded: next time they fly in again */
  }
  /* by hand: the browser's own smooth scrolling stops at every letter that is typed */
  function glide(to) { cancelAnimationFrame(gliding); var a = page.scrollTop, t0 = performance.now(); if (calm.matches) { page.scrollTop = to; return; } (function step(now) { var k = Math.max(0, Math.min(1, (now - t0) / 560)); page.scrollTop = a + (to - a) * (k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2); gliding = k < 1 ? requestAnimationFrame(step) : 0; })(t0); }
  /* the sky is one screen, what is below starts the next: the page never rests between them. One push of the wheel goes all the way;
     after any other scrolling it goes on to where it was heading */
  var LOOSE = 0, heading = 1, before = 0, settle = 0, touching = false, pushed = 0, force = 0;
  function gap() { return [Math.max(0, rest.offsetTop - page.clientHeight), rest.offsetTop]; }
  page.addEventListener("wheel", function (e) {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; var t = performance.now(), g = gap(), y = page.scrollTop, down = e.deltaY > 0, same = t - pushed < 140 && Math.abs(e.deltaY) <= force * 1.4; if (e.target.closest && e.target.closest(".hm-ans")) return;
    if (gliding || (same && LOOSE)) { e.preventDefault(); pushed = t; force = Math.abs(e.deltaY); return; } /* what is left of the same push */ LOOSE = 0; pushed = t; force = Math.abs(e.deltaY);
    if (down ? y >= g[0] - 1 && y < g[1] - 1 : y > g[0] + 1 && y <= g[1] + 1) { e.preventDefault(); LOOSE = 1; glide(down ? g[1] : g[0]); }
  }, { passive: false });
  page.addEventListener("touchstart", function () { touching = true; cancelAnimationFrame(gliding); gliding = 0; }, { passive: true }); ["touchend", "touchcancel"].forEach(function (k) { page.addEventListener(k, function () { touching = false; rested(); }, { passive: true }); });
  page.addEventListener("scroll", function () { var y = page.scrollTop; if (y !== before) heading = y > before ? 1 : -1; before = y; rested(); }, { passive: true });
  function rested() { clearTimeout(settle); settle = setTimeout(function () { var g = gap(), y = page.scrollTop; if (touching || gliding || document.querySelector(".pop.menu,.pj-nm input")) return; if (y > g[0] + 2 && y < g[1] - 2) glide(heading > 0 ? g[1] : g[0]); }, 130); }
  /* the search needs the sky: up again, and with Esc back to where you were */
  find.addEventListener("focusin", function () { close(); if (page.scrollTop > 4) { back = page.scrollTop; glide(0); } wake(); });
  find.addEventListener("keydown", function (e) { if (e.key === "Escape") setTimeout(function () { if (back && !find.contains(document.activeElement)) glide(back); if (!find.contains(document.activeElement)) back = 0; }, 0); }); page.addEventListener("pointerdown", function () { back = 0; });
  find.addEventListener("focusout", function () { setTimeout(wake, 0); }); new MutationObserver(wake).observe(ans, { attributes: true, attributeFilter: ["hidden"] });

  addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse" || calm.matches) return; var r = body.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, far = Math.hypot(x, y) || 1, k = Math.min(1, far / 320); px = x / far * k; py = y / far * k; moved = performance.now(); }, { passive: true });
  body.addEventListener("pointerdown", function (e) { if (e.button || fold || calm.matches || e.pointerType === "touch") return; held = { x: e.clientX, y: e.clientY, far: 0 }; body.setPointerCapture(e.pointerId); });
  body.addEventListener("pointermove", function (e) { if (!held) return; var x = e.clientX - held.x, y = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; held.far += Math.abs(x) + Math.abs(y); yaw += x / D * 2; tilt = Math.max(-1, Math.min(1, tilt + y / D * 1.4)); vy = vt = 0; });
  ["pointerup", "pointercancel"].forEach(function (k) { body.addEventListener(k, function () { if (!held) return; if (held.far > 6) turned = Date.now(); yaw = (yaw + Math.PI) % TURN - Math.PI; if (yaw < -Math.PI) yaw += TURN; held = null; }); });
  helm.addEventListener("click", function (e) { if (Date.now() - turned < 60) e.stopImmediatePropagation(); }, true); /* it was turned, not tapped */
  sky.addEventListener("focusout", function (e) { if (open && !open.box && e.relatedTarget && !open.el.contains(e.relatedTarget) && !card.contains(e.relatedTarget) && !e.relatedTarget.closest(".pop")) close(); });
  document.addEventListener("pointerdown", function (e) { if (open && !open.box && !e.target.closest(".ob,.ob-card,.pop")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && !open.box && !document.querySelector(".pop.menu")) close(); });
  new ResizeObserver(function () { if (sky.clientWidth && (sky.clientWidth !== W || (!flat && sky.clientHeight !== H))) size(); }).observe(sky); addEventListener("resize", size); calm.addEventListener("change", scrolled); new MutationObserver(function () { stale = true; }).observe(document.documentElement, { attributes: true }); new MutationObserver(function () { stale = true; }).observe(helm, { attributes: true, attributeFilter: ["data-mood"] });
  /* another theme or its fonts: the names have another width */
  function again() { if (!sky.clientWidth || !list.length) return; list.forEach(function (b) { b.wide = 0; }); size(); }
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["data-look"] }); if (document.fonts) document.fonts.addEventListener("loadingdone", again);
  requestAnimationFrame(tick);

  /* the arrow keys go round: the next one to the right or the left turns to the front, and waits there */
  function step(way) {
    var L = list.filter(function (b) { return b.on; }), now = L.filter(function (b) { return b.a === document.activeElement; })[0], b; if (!L.length) return; close();
    if (flat) b = L[(L.indexOf(now) + way + L.length + (now || way > 0 ? 0 : 1)) % L.length];
    else {
      var part = function (u) { return u - Math.floor(u); }, off = function (x) { return part(x.at + turn - .25 + .5) - .5; }; L.sort(function (x, y) { return part(y.at) - part(x.at); });
      b = now ? L[(L.indexOf(now) + way + L.length) % L.length] : L.slice().sort(function (x, y) { return Math.abs(off(x)) - Math.abs(off(y)); })[0]; goal = turn - off(b); if (calm.matches) { turn = goal; goal = null; place(); }
    }
    keyed = quiet = true; b.a.focus({ preventScroll: !flat }); quiet = false;
  }
  document.addEventListener("keydown", function (e) {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.metaKey || e.ctrlKey || e.altKey || fold > .3 || document.querySelector(".pop.menu,dialog[open]")) return; var a = document.activeElement;
    if (a && a !== document.body && !(a.closest(".ob,.hm-crumb") && !a.matches("input"))) return; e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1);
  });
  /* of what was found, the one beside number i, going round clockwise */
  function beside(i, way) { var n = found.length; if (flat) return (i + way + n) % n; var spot = function (k) { return (k % 2 ? 1 : -1) * Math.ceil(k / 2); }, L = found.map(function (_, k) { return k; }).sort(function (a, b) { return spot(a) - spot(b); }); return L[(L.indexOf(i) + way + n) % n]; }
  /* the 3D planet of something that was found: it looks like its project's own. Without WebGL the flat one */
  function skin(a, s, c, key, i) { if (!paint3) { s.innerHTML = ball({ c: c }, "h" + i); return; } a.skin = { on: true, cv: s.appendChild(el("canvas", "pl")), z: 48, seed: seed(key), rgb: rgb(c) }; }
  /* the planet that is open, small, beside its name */
  var spot = null;
  function here(box, b) {
    var k = b ? [b.key, b.c, b.moons].join() : ""; if (box.dataset.k === k) return; box.dataset.k = k; box.replaceChildren(); spot = null; if (!b) return; box.style.setProperty("--c", b.c);
    if (paint3) spot = { cv: box.appendChild(el("canvas", "pl")), z: 46, seed: seed(b.key), rgb: rgb(b.c), moon3: (b.moons || []).slice(0, 3).map(rgb) }; else box.innerHTML = ball(b, "c0"); if (b.icon) box.insertAdjacentHTML("beforeend", b.icon);
  }
  window.HomeOrbit = { here: here, skin: skin, beside: beside, draw: draw, fan: fan, room: room, seats: seats, ball: function (c, i) { return ball({ c: c }, "h" + i); } };
})();
