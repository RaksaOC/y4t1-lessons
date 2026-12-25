/* The landing page of Spacebar (landing.html).
   The idea is the logo: a note-taker's helmet with a ring, over a space bar. What's on your mind goes round it, and the space bar moves the page.
   Three chapters, each with its own way of scrolling: Write (cards that stack, a wall of small ones, a line that runs), Draw (a camera over one
   big board, landing on the real canvas), Show (a flight through the title, then down becomes sideways through the pages of a talk).
   What is real here: the canvas is the app's own (canvas.js), the changes are marked by note-diff.js, the pile is sorted by tidy-sort.js, sums are
   read by math-read.js and calculator.js, the backgrounds are drawn by ambience.js and the pets by pet-art.js. They load only when you get near them.
   The little planet in the button wears a real map of Jupiter by the Cassini spacecraft, tinted blue (NASA/JPL/Space Science Institute). The app pictures are screenshots; the rewrites, the voice note and the Python answer are saved ones.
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
  /* run f once when el is close, and tell on(true/false) when it comes and goes */
  function near(el, f, margin) { var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); f(); } }, { rootMargin: margin || "700px 0px" }); o.observe(el); }
  function seen(el, on, t) { new IntersectionObserver(function (e) { on(e[e.length - 1].isIntersecting); }, { threshold: t || 0 }).observe(el); }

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

  /* ------------------------------------------------------------------ light and dark */
  var paints = [];
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { $("#nav").classList.toggle("scrolled", !es[es.length - 1].isIntersecting); }, { rootMargin: "-80px 0px 0px 0px" }).observe($("#top"));
  $("#theme").addEventListener("click", function () { var l = !isLight(); root.setAttribute("data-theme", l ? "light" : "dark"); try { localStorage.setItem("qc-theme", l ? "light" : "dark"); } catch (e) {} $('meta[name="theme-color"]').content = l ? "#ffffff" : "#0e0e0e"; paints.forEach(function (f) { f(); }); floor(true); });

  /* ------------------------------------------------------------------ the logo in 3D (WebGL) and what goes round it (2D) */
  /* The note helmet: a white shell with a visor that has writing on it, an ear on each side, a four-sided space bar round the neck, and the ring.
     Every part is a small mesh; the visor, the writing and the space signs are worked out for each pixel, so they stay sharp at any size.
     g = which part: 0 shell, 1 ear, 2 space bar, 3 ring. Sizes come from logo.svg, where the shell's radius is 82. */
  var VS = "attribute vec3 p,n;attribute float g;uniform mat3 A,B;uniform vec3 at;varying vec3 P,N,W;varying float G;" +
    "void main(){P=p;G=g;vec3 w=g>2.5?B*(p-vec3(0.,.207,0.)):A*p;N=g>2.5?B*n:A*n;W=w;gl_Position=vec4(w.xy/2.,-w.z*.2,1.-w.z/8.);}";
  var FS = "precision highp float;varying vec3 P,N,W;varying float G;uniform mat3 A,B;uniform float lite,wr;" +
    "const vec3 INK=vec3(.063,.125,.235),SKY=vec3(.29,.64,1.),GOLD=vec3(1.,.757,.29);" +
    "float rr(vec2 q,vec2 b,float r){q=abs(q)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}" +
    "float seg(vec2 q,vec2 a,vec2 b){q-=a;b-=a;return length(q-b*clamp(dot(q,b)/dot(b,b),0.,1.));}" +
    "float row(vec2 q,float y,float a,float b,float s){float k=clamp(wr*3.-s,0.,1.);return k<=0.?1.:seg(q,vec2(a,y),vec2(mix(a,b,k),y))-.052;}" +
    /* what shiny things reflect: a dark floor, a bright sky, and a big window up on the left */
    "vec3 env(vec3 r){vec3 c=mix(vec3(.05,.10,.22),vec3(.62,.82,1.),smoothstep(-.5,.9,r.y));vec2 w=vec2(dot(r,normalize(vec3(.75,0.,.66)))+.04,r.y-.56);return c+vec3(1.)*(1.-smoothstep(-.03,.05,rr(w,vec2(.26,.17),.07)))*step(0.,r.z)*1.1;}" +
    "void main(){vec3 n=normalize(N),L=normalize(vec3(-.5,.66,.62)),E=normalize(vec3(0.,0.,8.)-W);float ao=1.,gloss=.0,spec=60.,shine=.5;vec3 c=vec3(1.),dk=vec3(0.);float glow=0.;" +
    "if(G<.5){vec2 q=P.xy-vec2(0.,.03);float d=rr(q,vec2(.70,.53),.43)+max(0.,-P.z)*4.,w=min(fwidth(d),.04);" +
      "ao=smoothstep(-1.02,-.60,P.y)*.55+.45;float er=length(P.yz-vec2(0.,-.07));if(abs(P.x)>.6)ao*=.55+.45*smoothstep(.30,.50,er);" +
      "c=vec3(1.);dk=vec3(.36,.56,.90);" +
      "if(d<.10){ao*=1.-.35*(1.-smoothstep(.07,.10,d));}" +
      "if(d<.078+w){vec2 gd=vec2(rr(q+vec2(.004,0.),vec2(.70,.53),.43)-d,rr(q+vec2(0.,.004),vec2(.70,.53),.43)-d)/.004;float k=clamp((d-.036)/.042,-1.,1.);vec3 m=normalize(A*normalize(vec3(gd*k*1.1,.0)+normalize(P)));float f=1.-smoothstep(.078-w,.078+w,d);n=normalize(mix(n,m,f));c=mix(c,INK,f);dk=mix(dk,INK*.5,f);gloss=.12*f;}" +
      "float in_=1.-smoothstep(-.006-w,-.006+w,d);if(in_>0.){vec3 v=mix(vec3(.16,.50,.96),vec3(.36,.70,1.),smoothstep(-.6,.55,P.y));v*=.72+.28*smoothstep(0.,-.11,d);n=normalize(mix(n,normalize(N),in_));c=mix(c,v,in_);dk=mix(dk,v*.62,in_);gloss=mix(gloss,.26,in_);shine=mix(shine,1.,in_);spec=mix(spec,180.,in_);" +
        "float t=min(min(row(P.xy,.22,-.415,.024,0.),row(P.xy,0.,-.415,.415,1.)),row(P.xy,-.22,-.415,.22,2.)),tw=fwidth(t);glow=(1.-smoothstep(-tw,tw,t))*in_;c+=vec3(.25,.45,.7)*exp(-max(t,0.)*13.)*.30*in_;}" +
    "}else if(G<1.5){c=vec3(.122,.455,.855);dk=c*.32;float er=length(P.yz-vec2(0.,-.07)),w=fwidth(er);if(abs(P.x)>1.08){float k=1.-smoothstep(.012-w,.012+w,abs(er-.17));c=mix(c,INK,k*.8);}ao=smoothstep(.78,.98,abs(P.x))*.5+.5;gloss=.10;shine=.7;" +
    "}else if(G<2.5){c=GOLD*1.04;dk=vec3(.78,.45,.10);bool z=abs(P.z)>abs(P.x);vec2 q=vec2(z?P.x:P.z,P.y);float t=min(min(seg(q,vec2(-.25,-.93),vec2(-.25,-1.05)),seg(q,vec2(-.25,-1.05),vec2(.25,-1.05))),seg(q,vec2(.25,-1.05),vec2(.25,-.93)))-.040,w=fwidth(t);if(max(abs(P.x),abs(P.z))>.62){float k=1.-smoothstep(-w,w,t);c=mix(c,INK,k);dk=mix(dk,INK*.6,k);}ao=smoothstep(-.70,-.86,P.y)*.5+.5;gloss=.04;shine=.6;" +
    "}else{c=GOLD*1.05;dk=vec3(.74,.42,.10);gloss=.05;shine=.8;}" +
    "float d=dot(n,L),lit=smoothstep(-.35,.75,d);" +
    /* the ring's shadow on the helmet, and the helmet's on the ring */
    "vec3 up=B*vec3(0.,1.,0.),q=W+up*.207;if(G<2.5){float s=-dot(q,up)/dot(L,up);if(s>0.){float r=length(q+L*s);lit*=1.-.5*smoothstep(1.42,1.50,r)*(1.-smoothstep(1.64,1.72,r));}}else{float s=dot(W,L);if(s<0.)lit*=1.-.75*(1.-smoothstep(.86,1.08,sqrt(max(0.,dot(W,W)-s*s))));}" +
    "vec3 o=mix(dk*(.75+.35*lite),c,lit)*mix(vec3(.55,.66,.86),vec3(1.),ao);vec3 r=reflect(-E,n);float fr=pow(1.-max(dot(n,E),0.),3.5);" +
    "o=mix(o,env(r),clamp(gloss+fr*.30*shine,0.,.7));o+=pow(max(dot(r,L),0.),spec)*shine*.75*step(0.,d);o+=vec3(.30,.60,1.)*fr*(1.-lite)*.35;o=mix(o,vec3(1.),glow*.97);gl_FragColor=vec4(o,1.);}";
  /* one mesh from a few curved sheets: f(u, v) gives a point, and its neighbours give the way it faces */
  function helmet() {
    var v = [], ix = [], sq = function (x, e) { return (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), e); };
    function sheet(g, U, V, f, out) {
      var at = v.length / 7, e = 1e-3; for (var j = 0; j <= V; j++) for (var i = 0; i <= U; i++) {
        var u = i / U, w = clamp(j / V, 0.004, 0.996), p = f(u, w), a = f(u + e, w), b = f(u - e, w), c = f(u, w + e), d = f(u, w - e), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        var n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, o = out(p); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) l = -l; v.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, g);
        if (i < U && j < V) { var k = at + j * (U + 1) + i; ix.push(k, k + 1, k + U + 1, k + 1, k + U + 2, k + U + 1); }
      }
    }
    var self = function (p) { return p; };
    sheet(0, 96, 64, function (u, w) { var a = u * TAU, b = (w - 0.5) * Math.PI; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; }, self);
    [-1, 1].forEach(function (s) { sheet(1, 48, 28, function (u, w) { var a = u * TAU, t = w * Math.PI / 2, r = 0.33 * Math.pow(Math.max(0, Math.cos(t)), 0.5); return [s * (0.80 + 0.35 * Math.pow(Math.sin(t), 0.5)), -0.07 + r * Math.cos(a), r * Math.sin(a)]; }, function (p) { return [p[0] - s * 0.8, p[1] + 0.07, p[2]]; }); });
    sheet(2, 96, 40, function (u, w) { var a = u * TAU, t = (w - 0.5) * Math.PI, y = sq(Math.sin(t), 0.5), k = 0.775 * Math.pow(Math.max(0, Math.cos(t)), 0.3) * (1 - 0.045 * y); return [k * sq(Math.sin(a), 0.42), -0.975 + 0.2 * y, k * sq(Math.cos(a), 0.42)]; }, function (p) { return [p[0], (p[1] + 0.975) * 3, p[2]]; });
    sheet(3, 160, 16, function (u, w) { var a = u * TAU, t = w * TAU, r = 1.573 + 0.080 * Math.cos(t); return [Math.sin(a) * r, 0.042 * Math.sin(t), Math.cos(a) * r]; }, function (p) { var l = Math.hypot(p[0], p[2]); return [p[0] * (1 - 1.573 / l), p[1] * 3, p[2] * (1 - 1.573 / l)]; });
    return { v: new Float32Array(v), ix: new Uint16Array(ix) };
  }
  var MESH = null;
  /* turned to the side (y), then tipped (x), then rolled (z), as the columns WebGL wants */
  function turned(y, x, z) { var a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z); return [a * e - b * d * f, a * f + b * d * e, -b * c, -c * f, c * e, d, b * e + a * d * f, b * f - a * d * e, a * c]; }
  function model() {
    var c = document.createElement("canvas"), g = null; try { g = c.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); } catch (e) {}
    if (!g || !g.getExtension("OES_standard_derivatives")) return null;
    var sh = function (t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, "#extension GL_OES_standard_derivatives : enable\n" + FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
    MESH = MESH || helmet(); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, MESH.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, MESH.ix, g.STATIC_DRAW);
    [["p", 3, 0], ["n", 3, 12], ["g", 1, 24]].forEach(function (x) { var l = g.getAttribLocation(p, x[0]); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, x[1], g.FLOAT, false, 28, x[2]); }); g.enable(g.DEPTH_TEST);
    var U = {}; ["A", "B", "lite", "wr"].forEach(function (n) { U[n] = g.getUniformLocation(p, n); });
    /* the helmet stands straighter than its ring, as in the logo */
    return function (size, face, tip, roll, look, wr) {
      size = clamp(Math.round(size), 8, 1900); if (c.width !== size) { c.width = c.height = size; g.viewport(0, 0, size, size); } if (g.isContextLost()) return null;
      g.uniformMatrix3fv(U.A, false, turned(face, tip * 0.55 + look, roll - LEAN + 0.03)); g.uniformMatrix3fv(U.B, false, turned(0, tip, roll)); g.uniform1f(U.lite, isLight() ? 1 : 0); g.uniform1f(U.wr, wr);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.drawElements(g.TRIANGLES, MESH.ix.length, g.UNSIGNED_SHORT, 0); return c;
    };
  }
  var LEAN = 0.16, FLAT = new Image(); FLAT.src = "/logo.svg"; /* without WebGL: the logo as it is */
  var WORDS = [["call mum", "that song", "Kyoto", "chapter 3", "soup", "names", "rent", "oat milk"], ["the big idea", "Tuesday", "gift for Lin", "run 5 km", "shop sign", "passport", "book club", "trains"], ["learn to swim", "new chairs", "talk on bees", "paint colours", "what if", "garden", "taxes", "bread, again"]];
  function Orbit(cv, o) {
    var c = cv.getContext("2d"), W = 0, H = 0, D = 1, on = false, raf = 0, last = 0, T = 12, helm = model(), R = 1, cx = 0, cy = 0, roll = LEAN, face = -3.4, fs = 0, goal = 0, wr = 0, K = 0.3, REST = Math.asin(0.3), tau = REST, KT = Math.tan(REST), yaw = 0, vs = 0, vt = 0, vr = 0, held = false, R0 = 1, mx = 0, my = 0, tx = 0, ty = 0, hop = 0, vh = 0, wave = -1, gx = 0, r = rng(7), dust = [], stars = [], words = [], i;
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
      var S = R * 4, sway = calm.matches ? -0.42 : -0.12 + Math.sin(T * 0.55) * 0.34, img = helm && helm(S * D, face + sway + tx * 0.42, tau, turn, ty * 0.16, calm.matches ? 1 : clamp(wr, 0, 1)); if (img) c.drawImage(img, cx - S / 2, cy - S / 2 - hop, S, S); else if (FLAT.complete && FLAT.naturalWidth) c.drawImage(FLAT, cx - R * 1.78, cy - R * 1.12 - hop, R * 3.56, R * 2.41); else FLAT.addEventListener("load", draw, { once: true });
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

  /* ------------------------------------------------------------------ the way in: point at it and it becomes a planet with a ring */
  (function () {
    var el = $("#enter"), cs = all("canvas", el), sea = $(".pl i", el), W = 300, H = 190, h = 0, goal = 0, raf = 0, last = 0, T = 0, burst = 0, r = rng(3), dust = [], i, lx = 0, ly = 0;
    $(".tx", el).innerHTML = "Open Spacebar".split("").map(function (c, n) { return '<b style="--n:' + n + '" aria-hidden="true">' + c + "</b>"; }).join(""); el.setAttribute("aria-label", "Open Spacebar");
    for (i = 0; i < 150; i++) dust.push([1 + (r() - 0.5) * (r() < 0.7 ? 0.2 : 0.55), r() * TAU, 0.6 + r() * 1.5, 0.35 + r() * 0.65, 0.7 + r() * 0.6]);
    cs.forEach(function (c) { var k = Math.min(2, devicePixelRatio || 1); c.width = W * k; c.height = H * k; c.getContext("2d").setTransform(k, 0, 0, k, 0, 0); });
    function draw() {
      var bw = el.offsetWidth, A = bw * 0.575, B = 25, e = 1 - Math.pow(1 - h, 3), k = mix(0.45, 1, e) + burst * 0.5, tilt = -0.17 - (1 - e) * 0.9 + lx * 0.07, lite = isLight();
      cs.forEach(function (cv, f) {
        var c = cv.getContext("2d"); c.clearRect(0, 0, W, H); if (h < 0.01) return; c.save(); c.translate(W / 2, H / 2); c.rotate(tilt); c.lineCap = "butt"; var from = f ? 0 : Math.PI;
        [[1.1, 1.6, 0.9], [1.055, 3, 0.55], [1, 4.2, 1], [0.94, 2, 0.7], [0.9, 1.1, 0.9]].forEach(function (g, n) { c.globalAlpha = g[2] * Math.min(1, h * 1.6) * (f ? 1 : 0.6) * (1 - burst * 0.8); c.strokeStyle = n % 2 ? "#54a9ff" : lite ? "#2f86de" : "#d4eaff"; c.lineWidth = g[1]; c.beginPath(); c.ellipse(0, 0, A * g[0] * k, (B + ly * 5) * g[0] * k, 0, from, from + Math.PI * Math.min(1, h * 1.5)); c.stroke(); });
        c.fillStyle = lite ? "#1c66b3" : "#fff"; dust.forEach(function (d) { var a = d[1] + T * 1.5 * d[4]; if (Math.sin(a) > 0 !== !!f) return; c.globalAlpha = d[3] * h * (1 - burst * 0.5); var q = d[2]; c.fillRect(Math.cos(a) * A * d[0] * k, Math.sin(a) * (B + ly * 5) * d[0] * k, q, q); }); c.restore();
      });
      sea.style.setProperty("--cr", (e * 135).toFixed(1) + "%");
    }
    function frame(n) { var dt = Math.min(0.05, (n - last) / 1000 || 0.016); last = n; T += dt; h += (goal - h) * (1 - Math.exp(-dt * (goal ? 6.5 : 9))); if (burst) burst = Math.min(1, burst + dt * 4); draw(); raf = h > 0.004 || goal ? requestAnimationFrame(frame) : (h = 0, draw(), 0); }
    function hot(v) { goal = v ? 1 : 0; el.classList.toggle("hot", v); if (!v) ["--tx", "--ty", "--rx", "--ry"].forEach(function (p) { el.style.removeProperty(p); }); if (calm.matches) { h = goal; draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function spot(e) { var b = el.getBoundingClientRect(); lx = clamp((e.clientX - b.left) / b.width, 0, 1) * 2 - 1; ly = clamp((e.clientY - b.top) / b.height, 0, 1) * 2 - 1; return b; }
    el.addEventListener("pointerenter", function (e) { if (e.pointerType === "touch") return; spot(e); sea.style.setProperty("--mx", (lx + 1) * 50 + "%"); sea.style.setProperty("--my", (ly + 1) * 50 + "%"); hot(true); });
    el.addEventListener("pointermove", function (e) { if (e.pointerType === "touch" || calm.matches) return; spot(e); el.style.setProperty("--tx", lx * 5 + "px"); el.style.setProperty("--ty", ly * 4 + "px"); el.style.setProperty("--ry", lx * 13 + "deg"); el.style.setProperty("--rx", -ly * 14 + "deg"); });
    el.addEventListener("pointerleave", function () { hot(false); }); el.addEventListener("focus", function () { if (el.matches(":focus-visible")) hot(true); }); el.addEventListener("blur", function () { hot(false); });
    el.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") hot(true); }); el.addEventListener("click", function () { if (!calm.matches) burst = 0.01; }); addEventListener("pageshow", function () { burst = 0; hot(false); });
  })();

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
  /* the pieces of the board (.st) are already moved by half their size, so a press adds to that */
  function sunk(el, n) { return el.matches(".st") ? "-50% calc(-50% + " + n + "px)" : "0 " + n + "px"; }
  function push(el, deep, wait) { if (!el || calm.matches || !el.animate) return; deep = deep || 10; var lo = { translate: sunk(el, deep), scale: String(1 - Math.min(0.03, deep / 400)) }; if (el.matches(".card,.bx2")) lo.boxShadow = "0 0 0 var(--edge)"; held.push({ el: el, lo: lo, deep: deep, a: el.animate([{}, lo], { duration: 80, delay: wait || 0, easing: "ease-out", fill: "forwards" }), end: performance.now() + (wait || 0) + 130 }); }
  function lift() { held.splice(0).forEach(function (h) { setTimeout(function () { var up = { translate: sunk(h.el, -h.deep * 0.45), scale: "1.004", offset: 0.42 }; h.el.animate([h.lo, up, {}], { duration: 420, easing: "ease-out" }); h.a.cancel(); }, Math.max(0, h.end - performance.now())); }); }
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
      load("/features/notes/note-diff.js").then(function () {
        var a = document.createElement("div"), b = document.createElement("div"); a.innerHTML = now; b.innerHTML = SAID[k]; was = now;
        var alike = k === "fix" || k === "short" ? NoteDiff.mark(a, b) : -1;
        /* too different to mark word by word: the old text goes, the new one comes, as in the app */
        if (alike < 0.2) { b.innerHTML = SAID[k]; all("p,li", b).forEach(function (x) { x.innerHTML = "<ins>" + x.innerHTML + "</ins>"; }); all("p,li", a).forEach(function (x) { var p = document.createElement("p"); p.innerHTML = "<del>" + x.textContent + "</del>"; b.insertBefore(p, b.firstChild); }); }
        all("ins,del", b).forEach(function (x, i) { x.style.setProperty("--i", i); }); box.innerHTML = b.innerHTML; box.dataset.k = k; ask.hidden = true; keep.hidden = false; if (!first) $("[data-k=yes]").focus({ preventScroll: true }); first = false;
      });
    }
    ask.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { first = false; run(b.dataset.a); } });
    keep.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; now = b.dataset.k === "yes" ? SAID[box.dataset.k] : was; box.innerHTML = now; keep.hidden = true; ask.hidden = false; $("button", ask).focus({ preventScroll: true }); });
    var o = new IntersectionObserver(function (e) { if (!e[0].isIntersecting) return; o.disconnect(); setTimeout(function () { if (first) run("fix"); }, calm.matches ? 0 : 900); }, { threshold: 0.5 }); o.observe(box);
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
    function sweep() { cancelAnimationFrame(raf); if (calm.matches) { k = 1; graph(); return; } var t0 = performance.now(); (function s(n) { k = ease(clamp((n - t0) / 900, 0, 1)); graph(); if (k < 1) raf = requestAnimationFrame(s); })(t0); }
    function read() {
      if (!ready) return; var s = inp.value.trim(), g = null; try { var q = HubCalc.parse(s); q(1, {}); g = function (x) { try { return q(x, {}); } catch (e) { return NaN; } }; } catch (e) {} box.classList.toggle("bad", !g); if (!g) return; f = g;
      var m = document.createElement("span"); m.className = "math"; m.setAttribute("data-tex", MathRead.guess(s)); m.id = "fx-m"; out.replaceWith(m); out = m; HubMath.draw(m); sweep();
    }
    near(box, function () { Promise.all([load("/features/notes/editor/math-read.js"), load("/features/notes/editor/math.js"), load("/features/focus/calculator.js")]).then(function () { ready = true; read(); }).catch(function () {}); });
    seen(box, function (v) { if (v && ready) sweep(); }, 0.5); inp.addEventListener("input", read); $(".fx-c").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { inp.value = b.textContent; read(); } });
    cv.addEventListener("pointermove", function (e) { hx = e.offsetX; graph(); }); cv.addEventListener("pointerleave", function () { hx = null; graph(); }); new ResizeObserver(graph).observe(cv);

    var r = rng(4), w = ""; for (var i = 0; i < 46; i++) w += '<i style="--h:' + Math.round(18 + r() * 80) + ";--n:" + i + '"></i>'; $("#wave").innerHTML = w;

    /* a small lesson. A throw at an angle goes sin(2a) far and sin(a)^2 / 2 high */
    (function () {
      var cv = $("#ls-c"), box = $("#ls"), sl = $("#ls-r"), out = $("#ls-o"), say = $("#ls-w"), B = all("#ls-q button"), old = [], t = 1, raf = 0, rad = function (a) { return a * Math.PI / 180; };
      var WHY = { 25: "It comes down too soon to get far.", 45: "Up for long enough, and still quick enough sideways.", 70: "Most of the throw goes up, not along." };
      function draw() {
        var w = cv.clientWidth, h = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D); }
        var c = cv.getContext("2d"), R = Math.max(40, Math.min(w - 90, (h - 62) * 2)), x0 = (w - R) / 2, y0 = h - 30, a = +sl.value; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = "round";
        function at(a, k) { return [x0 + R * Math.sin(2 * rad(a)) * k, y0 - 2 * R * Math.pow(Math.sin(rad(a)), 2) * k * (1 - k)]; }
        function arc(a, to) { c.beginPath(); for (var i = 0; i <= 60; i++) { var p = at(a, i / 60 * to); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.stroke(); }
        c.strokeStyle = "#59636b"; c.lineWidth = 2; c.beginPath(); c.moveTo(14, y0); c.lineTo(w - 14, y0); c.stroke();
        c.lineWidth = 2; c.strokeStyle = "#2f4a4d"; old.forEach(function (o) { arc(o, 1); });
        c.strokeStyle = "#7ccfd0"; c.lineWidth = 4; c.setLineDash([1, 11]); arc(a, t); c.setLineDash([]);
        c.strokeStyle = "#f1cd75"; c.lineWidth = 6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + 38 * Math.cos(rad(a)), y0 - 38 * Math.sin(rad(a))); c.stroke();
        var p = at(a, t); c.fillStyle = "#fff"; c.beginPath(); c.arc(p[0], p[1] - 7, 9, 0, TAU); c.fill();
        if (t === 1) { c.fillStyle = "#f1cd75"; c.font = "600 15px JetBrains Mono,monospace"; c.textAlign = "center"; c.fillText(Math.round(40 * Math.sin(2 * rad(a))) + " m", p[0], y0 + 21); }
      }
      function toss(done) { cancelAnimationFrame(raf); out.textContent = sl.value + "\u00b0"; if (calm.matches) { t = 1; draw(); if (done) done(); return; } var t0 = performance.now(); (function s(n) { t = clamp((n - t0) / 900, 0, 1); draw(); if (t < 1) raf = requestAnimationFrame(s); else if (done) done(); })(t0); }
      function keep(a) { old = old.filter(function (x) { return x !== a; }).concat(a).slice(-4); }
      sl.addEventListener("input", function () { cancelAnimationFrame(raf); t = 1; out.textContent = sl.value + "\u00b0"; draw(); }); sl.addEventListener("change", function () { toss(); });
      B.forEach(function (b) { var a = +b.textContent; b.textContent = a + "\u00b0"; b.addEventListener("click", function () { B.forEach(function (x) { x.className = ""; }); say.textContent = ""; keep(+sl.value); sl.value = a; toss(function () { b.className = a === 45 ? "yes" : "no"; say.textContent = WHY[a]; }); }); });
      new ResizeObserver(draw).observe(cv); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); setTimeout(toss, calm.matches ? 0 : 600); } }, { threshold: 0.6 }).observe(box);
    })();

    /* class battle: a clip from the game over its card */
    function film(card, v) { return new Promise(function (ok) { if (calm.matches || !v.src || v.readyState < 3) return ok(); var end = function () { clearTimeout(t); v.onended = null; card.classList.remove("film"); v.classList.remove("on"); ok(); }, t = setTimeout(end, 4000); v.currentTime = 0; v.onended = end; v.play().then(function () { v.classList.add("on"); card.classList.add("film"); }, end); }); }
    function clips(card, l) { near(card, function () { l.forEach(function (k) { var v = $("#" + k[0]); v.preload = "auto"; v.src = "/assets/landing/" + k[1] + ".mp4"; }); }, "300px 0px"); }
    function answers(el, l) { el.innerHTML = l.map(function (x, i) { return '<button type="button" data-i="' + i + '">' + esc(x) + "</button>"; }).join(""); }

    /* the duel: right and you are quicker, wrong and Lin is */
    (function () {
      var card = $("#duel"), q = $("#du-q"), A = $("#du-a"), hp = all(".du-hp i"), left = [3, 3], n = 0, busy = false;
      var Q = [["Which planet spins on its side?", ["Mars", "Uranus", "Venus"], 1], ["How many bones does a shark have?", ["None", "About 90", "206"], 0], ["What does honey do after 100 years in a jar?", ["Turns to vinegar", "Grows mould", "Stays good to eat"], 2], ["Which is closest to the North Pole?", ["Oslo", "Reykjavik", "Helsinki"], 1], ["What is a group of crows called?", ["A murder", "A parade", "A choir"], 0]];
      function ask() { hp.forEach(function (h, i) { h.style.setProperty("--h", left[i] / 3); }); if (left[0] && left[1]) { q.textContent = Q[n % Q.length][0]; answers(A, Q[n % Q.length][1]); } else { q.textContent = left[1] ? "You bit the dust." : "You got Lin."; answers(A, ["Go again"]); } }
      clips(card, [["du-hit", "duel-hit"], ["du-took", "duel-took"]]);
      A.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b || busy) return; if (!left[0] || !left[1]) { left = [3, 3]; return ask(); } var right = +b.dataset.i === Q[n % Q.length][2]; busy = true; film(card, $(right ? "#du-hit" : "#du-took")).then(function () { left[right ? 1 : 0]--; n++; busy = false; ask(); }); });
      ask();
    })();

    /* Last Hand in small: three questions, then the cards turn over and whoever is closest to 21 shoots */
    (function () {
      var card = $("#hand"), q = $("#lh-q"), A = $("#lh-a"), Q = [["Which metal is liquid at room temperature?", ["Mercury", "Tin", "Zinc"], 0], ["Which ocean is the smallest?", ["Indian", "Arctic", "Atlantic"], 1], ["Which animal cannot jump?", ["Goat", "Kangaroo", "Elephant"], 2], ["Which of these is a fruit?", ["Potato", "Tomato", "Carrot"], 1], ["Where is the smallest bone in your body?", ["Your ear", "Your nose", "Your toe"], 0], ["Which planet has the shortest day?", ["Earth", "Mars", "Jupiter"], 2]];
      var SUIT = ['<path d="M12 2l3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/>', '<path d="M15 2.500A10 10 0 1 0 21.500 15 8.500 8.500 0 0 1 15 2.500z"/>', '<path d="M12 5.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z"/><path d="M1.500 17.500C6 17.500 18 12 22.500 6.500" fill="none" stroke="currentColor" stroke-width="2"/>'], n = 0, asked, step, me, lin, next, busy = false;
      function draw() { var r = 1 + Math.floor(Math.random() * 13); return { r: r === 1 ? "A" : r > 10 ? "JQK"[r - 11] : String(r), v: Math.min(r, 10), s: Math.floor(Math.random() * 3) }; }
      function sum(h) { var t = h.reduce(function (a, c) { return a + c.v; }, 0); return t < 12 && h.some(function (c) { return c.r === "A"; }) ? t + 10 : t; }
      function face(c, cls) { return '<u class="' + (c.s === 1 ? "" : "r ") + (cls || "") + '">' + c.r + '<svg viewBox="0 0 24 24" aria-hidden="true">' + SUIT[c.s] + "</svg></u>"; }
      var shown = ["", ""];
      function put(el, i, h) { var s = h.join(""); if (s === shown[i]) return; var old = shown[i] ? el.children.length : 0, grew = s.indexOf(shown[i]) === 0; shown[i] = s; el.innerHTML = s; if (grew) for (var k = 0; k < old; k++) el.children[k].style.animation = "none"; }
      function table(open) {
        put($("#lh-me"), 0, me.map(function (c) { return face(c); }).concat(next ? [face(next, "nx")] : [])); put($("#lh-lin"), 1, lin.map(function (c) { return open ? face(c) : '<u class="bk"><svg viewBox="0 0 24 24" aria-hidden="true">' + SUIT[2] + "</svg></u>"; }));
        $("#lh-s").textContent = sum(me); $("#lh-r").textContent = open ? sum(lin) : "";
      }
      function deal() { me = [draw(), draw()]; lin = [draw(), draw()]; while (sum(lin) < 16) lin.push(draw()); next = null; asked = 0; ask(); }
      function ask() { step = "ask"; table(); q.textContent = Q[n % Q.length][0]; answers(A, Q[n % Q.length][1]); }
      function go() { if (++asked < 3 && sum(me) < 22) ask(); else flip(); }
      function flip() {
        busy = true; A.innerHTML = ""; q.textContent = "Cards up."; table(true); var a = sum(me), b = sum(lin), x = a > 21 ? 0 : a, y = b > 21 ? 0 : b;
        wait(calm.matches ? 0 : 1300).then(function () { return x === y ? null : film(card, $(x > y ? "#lh-won" : "#lh-lost")); }).then(function () { busy = false; step = "end"; q.textContent = x === y ? "Nobody shoots." : x > y ? (a === 21 ? "Exactly 21. You shoot." : "You shoot.") : a > 21 ? "Over 21. Lin shoots." : "Lin shoots."; answers(A, ["Deal again"]); });
      }
      clips(card, [["lh-won", "hand-won"], ["lh-lost", "hand-lost"]]);
      A.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b || busy) return; var i = +b.dataset.i;
        if (step === "end") return deal();
        if (step === "pick") { if (!i) me.push(next); next = null; return go(); }
        var right = i === Q[n++ % Q.length][2]; if (right) { step = "pick"; next = draw(); table(); q.textContent = "Right. Want this card?"; return answers(A, ["Take it", "Leave it"]); }
        me.push(draw()); table(); busy = true; q.textContent = "Wrong. You get a blind card."; A.innerHTML = ""; wait(1200).then(function () { busy = false; go(); });
      });
      deal();
    })();

    /* the answer the Python above gives */
    var co = $("#co-o"), run = $("#co-go"), OUT = [3, 5, 2, 7, 4].map(function (n, d) { return d + 1 + " " + "▮".repeat(n); }).concat("Tea this week: 21"), turn = 0;
    async function go() { var me = ++turn; co.innerHTML = ""; for (var i = 0; i < OUT.length; i++) { if (!calm.matches) await wait(i ? 110 : 260); if (me !== turn) return; var d = document.createElement("div"); d.textContent = OUT[i]; co.appendChild(d); } }
    run.addEventListener("click", go); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); setTimeout(go, calm.matches ? 0 : 700); } }, { threshold: 0.6 }).observe(co.parentNode);

    /* the phone takes a picture and it flies into the note */
    var cam = $("#cam"), slot = $("#cam-s"), view = $("#cam-v"), shut = $("#cam-b"), snaps = 0, WHO = ["cat", "duck", "fox", "capy"], flying = false;
    function pose() { view.innerHTML = PetArt.svg(WHO[snaps % WHO.length], 0, ""); }
    async function snap() {
      if (flying || !window.PetArt) return; flying = true; press(shut); cam.classList.remove("flash"); void cam.offsetWidth; cam.classList.add("flash"); var f = document.createElement("div"); f.className = "cam-f"; f.innerHTML = PetArt.svg(WHO[snaps % WHO.length], 0, ""); var b = cam.getBoundingClientRect(), v = view.getBoundingClientRect(), t = slot.getBoundingClientRect();
      if (!calm.matches) { f.style.cssText = "left:" + (t.left - b.left) + "px;top:" + (t.top - b.top) + "px;width:" + t.width + "px;height:" + t.height + "px"; cam.appendChild(f); await f.animate([{ transform: "translate(" + (v.left - t.left) + "px," + (v.top - t.top) + "px) scale(" + v.width / t.width + "," + v.height / t.height + ")" }, { transform: "translate(" + (v.left - t.left) * 0.4 + "px," + ((v.top - t.top) - 90) + "px) scale(.62) rotate(-9deg)", offset: 0.5 }, { transform: "none" }], { duration: 950, easing: "cubic-bezier(.4,0,.2,1)" }).finished.catch(function () {}); }
      f.style.cssText = ""; slot.replaceChildren(f); snaps++; pose(); flying = false;
    }
    shut.addEventListener("click", snap); near(cam, function () { load("/features/focus/pet-art.js").then(function () { pose(); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); setTimeout(snap, calm.matches ? 0 : 1100); } }, { threshold: 0.7 }).observe(cam); }).catch(function () {}); });

    /* the wall: each one plays while you can see it */
    all(".bx2").forEach(function (b, i) { b.style.setProperty("--d", small.matches ? 0 : i % 3); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); b.classList.add("go"); } }, { threshold: 0.15 }).observe(small.matches ? b.parentNode : b); });
    function plays(el, f, ms) { var t = 0; seen(el, function (v) { clearInterval(t); if (v && !calm.matches) t = setInterval(f, ms); }, 0.4); }
    (function () { var el = $("#tg"), A = "Bring the big umbrella", B = ", and someone book day 5.", n = 0; function put() { var a = A.slice(0, Math.min(A.length, n)), b = B.slice(0, clamp(n - 10, 0, B.length)); el.innerHTML = esc(a) + '<i data-n="Lin" style="--k:#7048e8"></i>' + esc(b) + (n > 10 ? '<i data-n="Dara" style="--k:#e8590c"></i>' : ""); } n = 60; put(); n = calm.matches ? 60 : 0; plays(el, function () { n = (n + 1) % 95; put(); }, 75); })();
    (function () { var el = $("#hi"), H = ["Good morning", "Bonjour", "おはよう", "អរុណសួស្តី", "좋은 아침", "Buenos días", "早上好", "Chào buổi sáng"], i = 0; plays(el, function () { el.textContent = H[++i % H.length]; el.classList.remove("in"); void el.offsetWidth; el.classList.add("in"); }, 1300); })();
    (function () { var l = all("#off li"), i = 0, put = function () { l.forEach(function (x, n) { x.classList.toggle("on", calm.matches || n <= i); }); }; put(); plays($("#off"), function () { i = (i + 1) % 4; if (i === 3) i = 2; else if (i === 0) i = 0; put(); if (i === 2 && ++put.n > 3) { i = -1; put.n = 0; } }, 1000); put.n = 0; })();
    (function () { var T = "The lamp in the hall was never for us. It was for whoever came home last.", p = $("#wb-p"), v = $("#wb"), n = 0, mine = false, put = function () { p.textContent = T.slice(0, Math.round(T.length * v.value / 100)); }; put(); v.addEventListener("input", function () { mine = true; put(); }); plays(v, function () { if (mine) return; n = (n + 1) % 240; v.value = n < 100 ? 100 - n : Math.min(100, n - 100); put(); }, 45); })();
    seen($("#qa"), function (v) { if (v) $("#qa").classList.add("on"); }, 0.6);
    (function () { var el = $("#om"), b = $("span", el), W = "newtons", n = 0; if (calm.matches) { b.textContent = W; el.classList.add("on"); } plays(el, function () { n = (n + 1) % 34; b.textContent = W.slice(0, n); el.classList.toggle("on", n > 5); }, 150); })();

    /* the line of other things: the more you scroll the faster it runs */
    var band = $("#band > div > div"), last = null, at = 0; passing($("#band"), 1, 0, function (p, b) { if (calm.matches) return; if (last != null) at += Math.abs(b.top - last) * 0.9; last = b.top; var half = band.scrollWidth / 2; band.style.transform = "translateX(" + -(at % half) + "px)"; });
    var idle = false; seen($("#band"), function (v) { idle = v; if (v && !calm.matches) (function f() { if (!idle) return; at += 0.7; band.style.transform = "translateX(" + -(at % (band.scrollWidth / 2)) + "px)"; requestAnimationFrame(f); })(); });
  })();

  /* ------------------------------------------------------------------ 6. tidy: eighteen loose notes and the app's own sorter. They go by themselves once, then the button is yours */
  (function () {
    var bars = function (list, f) { return list.map(f).join(""); }, line = function (y, w) { return '<rect x="5" y="' + y + '" width="' + w + '" height="2.4" rx="1.2" opacity=".5"/>'; }, pen = 'fill="none" stroke="currentColor" stroke-width="2.6"';
    var KIND = { text: ["#93b0f0", bars([18, 18, 14, 18, 9], function (w, i) { return line(7 + i * 5, w); })], page: ["#f08f78", '<rect x="5" y="6" width="13" height="4" rx="1.4"/>' + line(14, 18) + line(19, 18) + line(24, 12)], image: ["#7cc6e2", '<circle cx="20" cy="10" r="3.2" opacity=".7"/><path d="M0 27l9-11 7 8 4-4 8 8v6H0z" opacity=".85"/>'],
      table: ["#8fcf8b", bars([0, 1, 2, 3, 4, 5, 6, 7], function (i) { return '<rect x="' + (5 + i % 2 * 9.5) + '" y="' + (6 + (i >> 1) * 6) + '" width="8.5" height="5" rx="1" opacity="' + (i > 1 ? 0.4 : 0.9) + '"/>'; })], slides: ["#f2ab62", line(6, 11) + bars([8, 15, 11], function (h, i) { return '<rect x="' + (5 + i * 6.5) + '" y="' + (27 - h) + '" width="5" height="' + h + '" rx="1.2" opacity="' + (0.5 + i * 0.2) + '"/>'; })],
      audio: ["#72d0bb", bars([6, 14, 20, 11, 5], function (h, i) { return '<rect x="' + (4.5 + i * 4) + '" y="' + (17 - h / 2) + '" width="2.6" height="' + h + '" rx="1.3" opacity=".85"/>'; })], board: ["#e592b8", '<circle cx="11" cy="13" r="6" opacity=".5"/><rect x="12" y="15" width="11" height="11" rx="2" opacity=".85"/>'], todo: ["#bda6e6", bars([8, 16, 24], function (y, i) { return '<path d="M5 ' + y + 'l2 2 3.6-4" ' + pen + '/><rect x="14" y="' + (y - 1) + '" width="' + [9, 7, 9][i] + '" height="2.4" rx="1.2" opacity=".5"/>'; })] };
    var NOTES = [["Kyoto trains", "image", "trip trip kyoto train tickets hotel rail"], ["Mum’s curry", "text", "recipe recipe curry coconut simmer pot"], ["Oven quotes", "table", "bakery bakery oven price shop delivery"], ["Chorus, take 2", "audio", "song song chorus guitar melody lyrics"], ["Talk about bees", "slides", "bees bees hive swarm dance"], ["Packing list", "todo", "trip trip suitcase hotel train umbrella"],
      ["Lemongrass soup", "page", "recipe recipe soup lemongrass lime simmer pot"], ["Opening day", "board", "bakery bakery shop opening bun customers"], ["Second verse", "page", "song song lyrics chorus verse"], ["Hive photos", "image", "bees bees hive swarm garden"], ["River hotel", "page", "trip trip kyoto hotel booking"], ["Menu board", "image", "bakery bakery shop menu price bun"],
      ["Market list", "todo", "recipe recipe lime coconut pot market"], ["Guitar tuning", "text", "song song guitar tuning strings"], ["The waggle dance", "page", "bees bees dance swarm hive"], ["Rainy day ideas", "text", "trip trip kyoto museum train"], ["Shop names", "text", "bakery bakery shop sign name"], ["Pickles", "text", "recipe recipe pot jar lime"]];
    var pile = $("#pile"), go = $("#tidy-go"), bins = $("#bins"), C = ["#93b0f0", "#f1cd75", "#8fcf8b", "#e592b8", "#f2ab62", "#7cc6e2"], el = [], rest = [], sorted = null, W = 0, H = 0, P = 0, list = [], sec = $("#tidy"), run = 0;
    NOTES.forEach(function (n) { var k = KIND[n[1]], d = document.createElement("div"); d.className = "sheet"; d.style.setProperty("--c", k[0]); d.innerHTML = '<svg viewBox="0 0 28 34" fill="currentColor" aria-hidden="true">' + k[1] + "</svg><span>" + esc(n[0]) + "</span>"; pile.insertBefore(d, go); el.push(d); });
    var at = function (p, s) { return "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px) rotate(" + p.a.toFixed(1) + "deg) scale(" + (s == null ? 1 : s) + ")"; };
    /* loosely in rows, so every title can be read, then knocked about */
    function lay() {
      W = pile.clientWidth; H = pile.clientHeight; var sw = el[0].offsetWidth, sh = el[0].offsetHeight, cols = W > 720 ? 6 : 3, many = W > 720 ? 18 : 12, rows = Math.ceil(many / cols), r = rng(21), top = 14, room = H - sh * 1.24 - top;
      rest = el.map(function (d, i) { d.hidden = i >= many; var c = i % cols, q = Math.floor(i / cols); return { x: (c + 0.5) * W / cols - sw / 2 + (r() - 0.5) * W / cols * 0.5 + (q % 2 ? 1 : -1) * W / cols * 0.13, y: top + (rows > 1 ? q * room / (rows - 1) : 0) + (q === 1 || !q ? r() : r() - 1) * sh * 0.22, a: (r() - 0.5) * 38 }; });
      sort(); put(P);
    }
    function sort() {
      if (!window.TidySort) return; var on = el.map(function (d, i) { return i; }).filter(function (i) { return !el[i].hidden; }); sorted = TidySort.sortNotes(on.map(function (i) { return { id: "n" + i, title: NOTES[i][0], text: NOTES[i][2], folder: "" }; }), []).groups; list = []; sorted.forEach(function (g, i) { g.notes.forEach(function (n) { list.push([+n.slice(1), i]); }); }); list.sort(function (a, b) { return a[0] - b[0]; });
      bins.innerHTML = sorted.map(function (g, i) { return '<div class="bin" style="--c:' + C[i % C.length] + ";--n:" + i + '"><div><b>0</b><span>' + esc(g.name) + "</span></div></div>"; }).join("");
    }
    function bounce(b) { if (!calm.matches) b.lastElementChild.animate([{ transform: "none" }, { transform: "scale(1.05,.93) translateY(5px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); }
    var S1 = function (t) { return t * t * (3 - 2 * t); };
    function put(p) {
      P = p; bins.classList.toggle("up", p > 0.05); go.textContent = p > 0.5 ? "Put back" : "Tidy"; if (!sorted) { el.forEach(function (d, i) { d.style.transform = at(rest[i]); d.style.zIndex = i; }); return; }
      var into = sorted.map(function () { return []; }), n = list.length, bh = bins.offsetHeight, sw = el[0].offsetWidth, sh = el[0].offsetHeight;
      list.forEach(function (q, k) {
        var d = el[q[0]], a = rest[q[0]], t = part(p, 0.09 + 0.6 * k / n, 0.35 + 0.6 * k / n), b = bins.children[q[1]], m = { x: bins.offsetLeft + b.offsetLeft + b.offsetWidth / 2 - sw / 2, y: H - bh + 50 }; if (calm.matches) t = p > 0.4 ? 1 : 0;
        if (t >= 1) { d.style.opacity = 0; into[q[1]].push(q[0]); return; } d.style.opacity = 1; d.style.zIndex = t > 0 ? 15 : k % 10;
        /* up and over first, then straight down into the folder */
        var h = S1(clamp(t / 0.68, 0, 1)), v = clamp((t - 0.62) / 0.38, 0, 1), peak = Math.max(6, Math.min(a.y, H - bh - sh * 1.15) - 40), y = t < 0.62 ? mix(a.y, peak, S1(t / 0.62)) : mix(peak, m.y, v * v); d.style.transform = at({ x: mix(a.x, m.x, h), y: y, a: a.a * (1 - h) }, t < 0.62 ? mix(1, 1.12, Math.sin(t / 0.62 * Math.PI)) : mix(1, 0.78, v));
      });
      into.forEach(function (l, i) { var b = bins.children[i], num = $("b", b); if (+num.textContent === l.length) return; if (l.length > +num.textContent) bounce(b); num.textContent = l.length; all(".pk", b).forEach(function (x) { x.remove(); }); l.forEach(function (q, k) { var s = document.createElement("i"); s.className = "pk"; s.style.cssText = "--c:" + KIND[NOTES[q][1]][0] + ";left:" + [8, 46, 26, 60, 16][k & 7] + "%;--a:" + [-9, 7, 3, 13, -4][k & 7] + "deg;--h:" + [62, 58, 80, 44, 70][k & 7] + "px"; b.insertBefore(s, b.firstChild); }); });
    }
    function to(v) { cancelAnimationFrame(run); if (calm.matches) { put(v); return; } var a = P, t0 = performance.now(); (function f(n) { var k = clamp((n - t0) / (v ? 3600 : 2200), 0, 1); put(a + (v - a) * k); if (k < 1) run = requestAnimationFrame(f); })(t0); }
    near(sec, function () { load("/features/tidy/tidy-sort.js").then(function () { sort(); put(P); new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); setTimeout(function () { if (!P) to(1); }, calm.matches ? 0 : 900); } }, { threshold: 0.75 }).observe(sec); }).catch(function () {}); });
    go.addEventListener("click", function () { to(go.textContent === "Tidy" ? 1 : 0); });
    new ResizeObserver(function () { if (pile.clientWidth !== W || pile.clientHeight !== H) lay(); }).observe(pile); lay();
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
    var SAY = ["Wait for quiet. Ask who has been stung.", "Four parts. Don’t read them out.", "No boss, no meeting. Let that sit for a second.", "Do the dance. Yes, really.", "Ask what makes a good home for them.", "Finish on “enough of you agree”. Then questions."], NAME = ["How a hive makes up its mind", "Contents", "Ten thousand bees, one decision", "How it works", "What a good home needs", "What we can borrow"], N = NAME.length;
    var show = $("#show"), run = $("#run"), view = $("#run-v"), track = $("#track"), reel = $("#reel"), look = 0, at = 0, src = function (l, p) { return "/assets/landing/s-" + LOOK[l][0].toLowerCase() + "-" + p + ".webp"; }, pic = function (p) { return '<img src="' + src(look, p) + '" alt="Slide ' + (p + 1) + ": " + NAME[p] + '" width="2048" height="1152" decoding="async"' + (p > 1 ? ' loading="lazy"' : "") + ">"; };
    reel.innerHTML = LOOK.map(function (l, i) { return '<button type="button" data-l="' + i + '" aria-pressed="' + !i + '"><img src="/assets/landing/t-' + l[0].toLowerCase() + '.webp" alt="" width="520" height="292" loading="lazy" decoding="async"><span>' + l[0] + "</span></button>"; }).join("");
    near(run, function () { track.innerHTML = NAME.map(function (n, i) { return '<div class="pg2">' + pic(i) + "</div>"; }).join(""); slide(pos); }, "1200px 0px");
    /* down is sideways here; each page rests a little before the next */
    var pos = 0; function slide(x) { pos = x; var P = all(".pg2", track); if (!P.length) return; var i = Math.min(N - 2, Math.floor(x)), f = x - i, e = ease(clamp((f - 0.12) / 0.76, 0, 1)), step = P[1].offsetLeft - P[0].offsetLeft; track.style.transform = "translate3d(" + (-(i + e) * step).toFixed(1) + "px,0,0)" + (rise < 1 ? " rotateX(" + (1 - rise) * 52 + "deg)" : ""); P.forEach(function (p, n) { p.style.setProperty("--k", (1 - 0.1 * clamp(Math.abs(n - i - e), 0, 1)).toFixed(3)); }); var a = Math.round(i + e); if (a !== at) { at = a; words(); } }
    function words() { $("#ph-c").textContent = at + 1 + " / " + N; $("#ph-n").textContent = SAY[at]; }
    pinned(run, function (p) { slide((calm.matches ? Math.round(part(p, 0.02, 0.98) * (N - 1)) : part(p, 0.02, 0.98) * (N - 1))); });
    show.addEventListener("click", function (e) { var b = e.target.closest("[data-n]"); if (!b) return; var n = clamp(at + +b.dataset.n, 0, N - 1); press(b); glide(run.getBoundingClientRect().top + scrollY + (run.offsetHeight - VH) * (0.02 + 0.96 * n / (N - 1))); });
    function wear() { root.style.setProperty("--show-b", LOOK[look][1]); root.style.setProperty("--show-i", LOOK[look][2]); show.style.setProperty("--sb", LOOK[look][1]); show.style.setProperty("--si", LOOK[look][2]); faint(); zoom(zoomed); floor(true); }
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
      all("button", list).forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.l === id); }); var im = new Image(); wear.im = im; im.alt = "The trip plan in the " + l[1] + " look"; im.width = 2880; im.height = 1800; im.src = "/assets/landing/l-" + id + ".webp"; var go = function () { if (wear.im !== im) return; im.className = "come"; pic.appendChild(im); setTimeout(function () { all("img", pic).slice(0, -1).forEach(function (o) { if (wear.im === im) o.remove(); }); }, 720); }; (im.decode ? im.decode() : Promise.resolve()).then(go, go);
    }
    root.style.setProperty("--look-b", L[0][2]); root.style.setProperty("--look-i", L[0][3]);
    /* scrolling dresses it, look by look; a click goes to that part of the scroll */
    pinned(box, function (p) { wear(L[Math.min(L.length - 1, Math.floor(p * L.length))][0]); });
    list.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var i = L.findIndex(function (l) { return l[0] === b.dataset.l; }); glide(box.getBoundingClientRect().top + scrollY + (box.offsetHeight - VH) * (i + 0.5) / L.length); });
    near(box, function () { var f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Figtree:wght@700&family=IBM+Plex+Mono:wght@600&family=IM+Fell+English+SC&family=Sofia+Sans:wght@700&family=Space+Grotesk:wght@700&display=swap"; document.head.appendChild(f); });
    near(box, function () { L.forEach(function (l) { new Image().src = "/assets/landing/l-" + l[0] + ".webp"; }); }, "900px 0px");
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

  new ResizeObserver(function () { measure(); onScroll(); }).observe(document.body); measure(); onScroll();
})();
