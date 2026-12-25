/* The projects as planets around the helmet (projects.js says which ones, this draws them): the nearer, the later it was edited; the bigger, the more is in it.
   All of them turn at one speed, and size() looks for places where no planet or name ever touches another: smaller planets first, then fewer, and the rest behind "+3".
   Where there is no room for rings (a phone, a low window) they stand in rows under the helmet. While someone searches, what was found takes their place.
   HomeOrbit.draw(list, o) shows a list, fan(els, from) places what was found, room() says how much of it fits. */
(function () {
  "use strict";
  var MOST = 26, SPEED = 3.2e-6, SIZES = [1, .88, .76, .66, .58], ans = document.getElementById("ans"), sky = document.getElementById("sky"), rings = document.getElementById("rings"), find = document.getElementById("find"), helm = document.getElementById("helm"), page = document.querySelector(".hm-page");
  var list = [], opts = {}, turn = .06, sig = "", card = null, open = null, bye = 0, W = 0, H = 0, R = [], flat = false, last = 0, D = 0, found = [], wings = false, from = {}, gone = 0, calm = matchMedia("(prefers-reduced-motion:reduce)");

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
  /* a theme: its colour, its ground as the bands, and its ink as a moon */
  function look(c, i) { return '<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="lk' + i + '"><circle cx="50" cy="50" r="46"/></clipPath><g clip-path="url(#lk' + i + ')"><rect width="100" height="100" fill="' + c[1] + '"/><g fill="' + c[0] + '">' + FACES[i % 3] + '</g><path d="M100 0v100H0q14 0 30-3 52-12 56-60 2-22-6-37z" fill="#04162b" opacity=".14"/></g><circle cx="50" cy="50" r="46" fill="none" stroke="var(--ink)" stroke-opacity=".34" stroke-width="3"/><circle cx="86" cy="18" r="12" fill="' + c[2] + '" stroke="var(--bg)" stroke-width="5"/></svg>'; }
  var TURN = Math.PI * 2, STEPS = 240;
  /* a ring is walked at an even pace: by its angle alone, planets would crowd together at its flat ends. [0..1) of the way round gives x and y */
  function path(rx, ry) {
    var n = 960, sum = [0], i, a, x = rx, y = 0, X = new Float32Array(STEPS + 1), Y = new Float32Array(STEPS + 1); for (i = 1; i <= n; i++) { a = i / n * TURN; var u = Math.cos(a) * rx, v = Math.sin(a) * ry; sum.push(sum[i - 1] + Math.hypot(u - x, v - y)); x = u; y = v; }
    for (var k = 0, j = 0; k <= STEPS; k++) { var want = k / STEPS * sum[n]; while (j < n && sum[j + 1] < want) j++; a = (j + (want - sum[j]) / (sum[j + 1] - sum[j] || 1)) / n * TURN; X[k] = Math.cos(a) * rx; Y[k] = Math.sin(a) * ry; }
    return { rx: rx, ry: ry, X: X, Y: Y };
  }
  function on(r, u) { var k = (u - Math.floor(u)) * STEPS, i = Math.floor(k), f = k - i; return [r.X[i] + (r.X[i + 1] - r.X[i]) * f, r.Y[i] + (r.Y[i + 1] - r.Y[i]) * f]; }
  function draw(all, o) {
    opts = o; var L = all.concat(all.length ? [{ key: "rest", rest: 1, href: "#all", t: 0 }] : [], o.add ? [{ key: "add", add: 1, n: "", t: 0 }] : []);
    var now = JSON.stringify([L.map(function (b) { return [b.key, b.n, b.c, b.sub, b.size, b.moons, b.rows, !!b.box]; }), o.wait]);
    if (now === sig) return; sig = now;
    var was = open && open.key, at = document.activeElement && document.activeElement.closest && document.activeElement.closest(".ob"), focus = at && at.dataset.key; close();
    list.forEach(function (b) { b.el.remove(); }); list = L; W = 0;
    L.forEach(function (b, i) {
      var d = b.el = el("div", "ob" + (b.add ? " add" : b.rest ? " rest" : "")), a = b.a = el(b.add ? "button" : "a"); d.dataset.key = b.key; if (b.c) d.style.setProperty("--c", b.c);
      a.innerHTML = ball(b, i); a.draggable = false; if (b.add) { a.type = "button"; a.setAttribute("aria-label", "New project"); a.addEventListener("click", o.add); } else { a.href = b.href; if (!b.rest) a.setAttribute("aria-labelledby", "obn" + i); }
      if (b.rest) a.appendChild(el("i")); d.appendChild(a); if (b.n && !b.rest) d.appendChild(el("b", "", b.n)).id = "obn" + i; sky.appendChild(d); if (b.add || b.rest) return;
      var touch = false;
      a.addEventListener("pointerdown", function (e) { touch = e.pointerType !== "mouse"; });
      a.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { clearTimeout(bye); show(b); } });
      a.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") away(); });
      a.addEventListener("focus", function () { if (!touch) show(b); });
      a.addEventListener("click", function (e) { if (touch && open !== b) { e.preventDefault(); show(b); } touch = false; });
      d.addEventListener("contextmenu", function (e) { e.preventDefault(); show(b); opts.menu(b, card.querySelector(".ib")); });
      if (o.ready) o.ready(b, d);
    });
    size(); L.forEach(function (b) { if (b.box || (was && b.key === was)) show(b); if (focus && b.key === focus && !b.box) b.a.focus({ preventScroll: true }); });
  }

  /* planets that stay clear of each other all the way round, for the n edited last at this size; or nothing */
  function fit(n, s, F, d) {
    var all = list.filter(function (b) { return b.n; }), B = all.slice(0, n).concat(list.filter(function (b) { return b.add || (b.rest && n < all.length); })), N = B.length, fs = Math.max(13, Math.round(18 * Math.min(1, F) * Math.max(.8, s))), wide = Math.round(150 * Math.max(.82, s)), high = fs * 1.25 + 6, big = 0;
    var M = B.map(function (b) { var z = Math.round(F * s * (b.n ? Math.min(92, 48 + 11 * Math.sqrt(b.size || 0)) : 54)); big = Math.max(big, z); return { b: b, z: z, w: b.n ? Math.min(wide, b.wide * fs / 18) / 2 + 3 : 0 }; });
    var y0 = d * .62 + big / 2 + high, y2 = H / 2 - big / 2 - high, x0 = d * .74 + wide / 2 + 6, x2 = Math.min(W / 2 - wide / 2 - 4, y2 * 2.9); if (y2 < y0 || x2 < x0) return null;
    /* three rings, two, or two where every planet outside has its place between two inside */
    var c0 = Math.max(1, Math.round(N * .22)), c1 = Math.round((N - c0) * .42), half = Math.floor(N / 2), third = Math.round(N * .38), key = [x0, x2, y0, y2].join();
    if (key !== fit.key) { fit.key = key; fit.Q = [path(x0, y0), path((x0 + x2) / 2, (y0 + y2) / 2), path(x2, y2)]; } var Q = fit.Q;
    var ways = N < 7 ? [[c0, c1, N - c0 - c1]] : [[c0, c1, N - c0 - c1], [third, 0, N - third], [half, 0, N - half]];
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
    for (var t = 0; t < 60; t++) { /* 0, 7, 14\u2026: far apart first, so a bad place shows early */
      var turn = t * 7 % 60 / 60, i, j; for (i = 0; i < M.length; i++) { var m = M[i], u = m.a + P[m.r] + turn, k = Math.round((u - Math.floor(u)) * STEPS); m.x = Q[m.r].X[k]; m.y = Q[m.r].Y[k]; }
      for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) {
        var A = M[i], B = M[j], dx = Math.abs(A.x - B.x), dy = B.y - A.y, ra = A.z / 2 + 3, rb = B.z / 2 + 3; if (dy > ra + rb + high || dy < -ra - rb - high || dx > Math.max(ra, A.w) + Math.max(rb, B.w)) continue;
        if (dx < ra + rb && dy < ra + rb && dy > -ra - rb) return false;
        if (A.w && dx < A.w + rb && dy - rb < ra + high && dy + rb > ra) return false;
        if (B.w && dx < B.w + ra && -dy - ra < rb + high && -dy + ra > rb) return false;
        if (A.w && B.w && dx < A.w + B.w && Math.abs(ra - dy - rb) < high) return false;
      }
    }
    return true;
  }
  function size() {
    if (!sky.clientWidth) return; close(); W = sky.clientWidth; H = sky.clientHeight;
    var F = Math.max(.7, Math.min(1.15, H / 690, W / 1240)), d = Math.round(204 * F), n = Math.min(MOST, list.filter(function (b) { return b.n; }).length), got = null; flat = innerWidth <= 900;
    list.forEach(function (b) { b.el.hidden = false; if (b.n && !b.wide) { var t = b.el.lastChild; t.style.cssText = "font-size:18px;max-width:none"; b.wide = t.offsetWidth; t.style.cssText = ""; } });
    if (!flat) { for (; n > 0 && !got; n--) for (var i = 0; i < SIZES.length && !got; i++) got = fit(n, SIZES[i], F, d); if (!got && list.length) flat = true; }
    page.classList.toggle("flat", flat); rings.innerHTML = ""; D = flat ? 130 : d; sky.style.setProperty("--d", D + "px");
    list.forEach(function (b) { b.on = flat && !b.rest; if (flat) b.el.style.setProperty("--s", Math.round(.72 * (b.n ? Math.min(96, 50 + 11 * Math.sqrt(b.size || 0)) : 60)) + "px"); });
    if (got) {
      R = got.Q; sky.style.setProperty("--fs", got.fs + "px"); sky.style.setProperty("--mw", got.wide + "px");
      got.M.forEach(function (m) { m.b.on = true; m.b.ring = m.r; m.b.at = m.a + got.P[m.r]; m.b.el.style.setProperty("--s", m.z + "px"); if (m.b.rest) { m.b.a.lastChild.textContent = "+" + got.left; m.b.a.setAttribute("aria-label", got.left + " more"); } });
      R.forEach(function (r, i) {
        if (got.M.some(function (m) { return m.r === i; })) rings.insertAdjacentHTML("beforeend", '<ellipse cx="' + W / 2 + '" cy="' + H / 2 + '" rx="' + r.rx + '" ry="' + r.ry + '"/>');
      });
    }
    list.forEach(function (b) { b.el.hidden = !b.on; }); place(); if (last) fan();
  }
  function place() { list.forEach(function (b) { if (!b.on) return; if (flat) { b.el.style.transform = ""; return; } var xy = on(R[b.ring], b.at + turn); b.x = W / 2 + xy[0]; b.y = H / 2 + xy[1]; b.el.style.transform = "translate(" + b.x.toFixed(2) + "px," + b.y.toFixed(2) + "px)"; }); }
  function tick(t) { requestAnimationFrame(tick); var d = Math.min(50, t - last); last = t; if (flat || open || calm.matches || !sky.clientWidth || sky.classList.contains("open")) return; turn += d * SPEED; place(); }

  function show(b) {
    if (open === b || sky.classList.contains("open")) return; close(); clearTimeout(bye); open = b; b.el.classList.add("on");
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
    var n = found.length, F = Math.max(.7, Math.min(1.1, H / 690)), rx = Math.min(W / 2 - 84, Math.max(D + 150, W * .35)), ry = H / 2 - 30 * F - 50;
    /* while searching: plates on both sides of the helmet, like the wings of the satellite. An odd one goes on top, if there is room */
    var gap = Math.max(D * .72 + 22, 160), w = Math.floor(Math.min(430, W / 2 - gap - 4)), h = 84, top = n % 2 && Math.floor(n / 2) * h / 2 <= D * .62 + 14 && H / 2 - D * .62 >= h + 18 ? 1 : 0, rows = Math.ceil((n - top) / 2);
    found.forEach(function (e, i) {
      e.style.setProperty("--s", Math.round(flat ? 46 : F * Math.max(44, 64 - i * 3)) + "px"); if (flat) { e.style.transform = e.style.width = ""; return; }
      var a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (n > 5 ? TURN / n : .96) - Math.PI / 2, to = "translate(" + (W / 2 + Math.cos(a) * rx).toFixed(1) + "px," + (H / 2 + Math.sin(a) * ry - 14).toFixed(1) + "px)", mx = 0, my = 0;
      e.style.width = wings ? w + "px" : ""; if (wings) { var k = i - top, row = Math.floor(k / 2); mx = w / 2; my = h / 2 - 5; to = k < 0 ? "translate(" + (W / 2 - mx) + "px," + (H / 2 - D * .62 - h - 12).toFixed(1) + "px)" : "translate(" + (W / 2 + (k % 2 ? gap : -gap - w)).toFixed(1) + "px," + (H / 2 - rows * h / 2 + row * h + 5).toFixed(1) + "px)"; }
      if (!e.style.transform && !calm.matches) { var b = list.filter(function (x) { return x.on && (x.ids || []).indexOf(from[e.id]) >= 0; })[0]; e.style.transition = "none"; e.style.transform = "translate(" + ((b ? b.x : W / 2) - mx) + "px," + ((b ? b.y : H / 2) - my) + "px)"; e.offsetWidth; e.style.transition = ""; }
      e.style.transform = to;
    });
  }
  function room() { return flat ? 15 : Math.max(8, Math.min(12, Math.floor(H / 48))); }
  function seats() { return flat ? 15 : Math.max(4, Math.min(12, Math.floor(H / 84) * 2)); }
  function wake() {
    var here = find.contains(document.activeElement); sky.classList.toggle("open", here || !ans.hidden); find.querySelector("u").getAnimations().forEach(function (a) { a.updatePlaybackRate(here ? 4 : 1); }); clearTimeout(gone);
    var box = document.getElementById("hits"); if (box.hidden) gone = setTimeout(function () { if (box.hidden) { box.replaceChildren(); found = []; } }, 260); /* once they have faded: next time they fly in again */
  }
  find.addEventListener("focusin", function () { close(); wake(); }); find.addEventListener("focusout", function () { setTimeout(wake, 0); }); new MutationObserver(wake).observe(ans, { attributes: true, attributeFilter: ["hidden"] });

  /* the eyes look at the pointer */
  page.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || !D || calm.matches || sky.classList.contains("open")) return; var r = helm.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, far = Math.hypot(x, y) || 1, k = Math.min(1, far / 260);
    helm.style.setProperty("--ex", (x / far * k * D * .13).toFixed(1) + "px"); helm.style.setProperty("--ey", (y / far * k * D * .07).toFixed(1) + "px");
  });
  sky.addEventListener("focusout", function (e) { if (open && !open.box && e.relatedTarget && !open.el.contains(e.relatedTarget) && !card.contains(e.relatedTarget) && !e.relatedTarget.closest(".pop")) close(); });
  document.addEventListener("pointerdown", function (e) { if (open && !open.box && !e.target.closest(".ob,.ob-card,.pop")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && !open.box && !document.querySelector(".pop.menu")) close(); });
  new ResizeObserver(function () { if (sky.clientWidth && (sky.clientWidth !== W || (!flat && sky.clientHeight !== H))) size(); }).observe(sky); addEventListener("resize", size);
  /* another theme or its fonts: the names have another width */
  function again() { if (!sky.clientWidth || !list.length) return; list.forEach(function (b) { b.wide = 0; }); size(); }
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["data-look"] }); if (document.fonts) document.fonts.addEventListener("loadingdone", again);
  requestAnimationFrame(tick);

  window.HomeOrbit = { draw: draw, fan: fan, room: room, seats: seats, ball: function (c, i) { return ball({ c: c }, "h" + i); }, look: look };
})();
