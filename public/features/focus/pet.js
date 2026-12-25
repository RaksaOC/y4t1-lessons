/* Study pets. They live on the lines along the bottom of the page: the footer, the foot of the sidebar, the AI box, and on top of the music
   player and the focus timer when those are there. They walk, sit, look around, hop from one line to another and fall asleep when you're away.
   Pick one up and drop it anywhere: it falls to the nearest line. A click is a pat. A double-click (or right-click) opens the card.
   The ones that fly (satellite, ghost, bee) go anywhere and stay where you put them; a double-click switches their thrusters off, and they drop, or on again. While music plays they wear headphones
   and dance; during a focus session they sit and read; when it ends they celebrate. They grow with your focus time.
   HubPet.open() shows the card. Kept in localStorage "hub-pets": { on: [{ k kind, c colour, h hat, n name }], size, hide }. */
(function () {
  "use strict";
  if (window.HubPet || window.top !== window.self) return;
  var KEY = "hub-pets", S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} S = S && typeof S === "object" ? S : {}; S.on = (Array.isArray(S.on) ? S.on : []).filter(function (p) { return p && PetArt.of[p.k]; }).slice(0, 40); S.size = +S.size || 64; if (!Array.isArray(S.own)) S.own = [];
  var keep = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, calm = matchMedia("(prefers-reduced-motion: reduce)"), layer = null, pets = [], raf = 0, lastT = 0, awake = Date.now(), R = Math.random, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function css() {
    if (document.getElementById("pet-css")) return; var s = document.createElement("style"); s.id = "pet-css";
    s.textContent = ".pet-l{position:fixed;inset:0;z-index:56;pointer-events:none;overflow:hidden}.pet{position:absolute;left:0;top:0;pointer-events:auto;cursor:grab;touch-action:none;will-change:transform;user-select:none;-webkit-user-select:none;outline:none}.pet svg{display:block;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.28))}.pet .in{width:100%;height:100%;transform-origin:50% 98%}.pet.held{cursor:grabbing;z-index:2}.pet .nm{position:absolute;left:50%;bottom:102%;transform:translateX(-50%);font:650 11px var(--f-body,system-ui);background:var(--ink);color:var(--bg);padding:2px 8px;border-radius:99px;white-space:nowrap;opacity:0;transition:opacity .15s;pointer-events:none}.pet:hover .nm,.pet:focus-visible .nm{opacity:1}.pet .bk{position:absolute;left:50%;bottom:2%;width:44%;margin-left:-20%;display:none}.pet .bk svg{filter:none}" +
      ".petart .ez,.petart .px,.petart .pn,.petart .fr,.pet .ez,.pet .px,.pet .pn,.pet .fr{display:none}.pet .bd,.pet g{transform-box:fill-box}.pet .hd{transform-origin:50% 90%}.pet .f1,.pet .f2{transform-origin:50% 50%}.pet .tl{transform-origin:90% 90%}.pet .am{transform-origin:50% 10%}.pet .bd{transform-origin:50% 100%;animation:pt-br 2.6s infinite ease-in-out}.pet .ey{transform-origin:50% 50%;animation:pt-bl 4.6s infinite}.pet .tl{animation:pt-tl 1.9s infinite ease-in-out}.pet .wl{transform-origin:95% 20%}.pet .wr{transform-origin:5% 20%}.pet.fly:not(.cut) .in>div{animation:pt-fl 2.4s infinite ease-in-out}.pet .fl{transform-origin:50% 0;animation:pt-fm .22s infinite alternate}.pet .bz{animation:pt-bz .09s infinite alternate linear}.pet.cut .bz,.pet.sleep .bz{animation:none}@keyframes pt-bz{from{transform:scaleY(1) rotate(0)}to{transform:scaleY(.55) rotate(7deg)}}.pet.soar .fl{animation-name:pt-fz}.pet.cut .fl{display:none}.pet-e.puff{width:14px;height:14px;border-radius:50%;background:color-mix(in srgb,var(--ink) 34%,transparent);animation:pt-pf .9s forwards ease-out}@keyframes pt-fz{from{transform:scale(1.1,1.5)}to{transform:scale(.9,1.05)}}@keyframes pt-pf{from{opacity:.8;transform:translate(-50%,0) scale(.5)}to{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),16px) scale(1.9)}}" +
      "@keyframes pt-br{50%{transform:scale(1.015,.972)}}@keyframes pt-bl{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}@keyframes pt-tl{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(9deg)}}@keyframes pt-fl{50%{transform:translateY(-7%)}}@keyframes pt-fm{to{transform:scaleY(.6)}}@keyframes pt-f1{0%,100%{transform:translate(0,0)}25%{transform:translate(4px,-6px)}50%{transform:translate(0,0)}}@keyframes pt-f2{0%,50%,100%{transform:translate(0,0)}75%{transform:translate(4px,-6px)}}@keyframes pt-wk{0%,50%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-3px) rotate(-2.5deg)}75%{transform:translateY(-3px) rotate(2.5deg)}}@keyframes pt-dn{0%,100%{transform:translateY(0) rotate(-6deg)}25%{transform:translateY(-5px) rotate(0) scale(1.02,.98)}50%{transform:translateY(0) rotate(6deg)}75%{transform:translateY(-5px) rotate(0) scale(1.02,.98)}}@keyframes pt-hp{0%,100%{transform:translateY(0) scale(1.06,.92)}40%{transform:translateY(-24px) scale(.96,1.05)}}@keyframes pt-hl{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}@keyframes pt-sl{0%,100%{transform:scale(1.03,.95)}50%{transform:scale(1.06,.9)}}@keyframes pt-lk{0%,100%{transform:rotate(0)}30%,45%{transform:rotate(-7deg)}65%,80%{transform:rotate(7deg)}}@keyframes pt-rd{0%,100%{transform:rotate(5deg)}50%{transform:rotate(7deg) translateY(1px)}}@keyframes pt-wv{0%,100%{transform:rotate(0)}50%{transform:rotate(-115deg)}}@keyframes pt-up{from{opacity:1;transform:translate(-50%,0) scale(.5)}30%{opacity:1}to{opacity:0;transform:translate(calc(-50% + var(--dx,0px)),-52px) scale(1.1)}}" +
      ".pet.walk .bd{animation:pt-wk .52s infinite linear}.pet.walk .f1{animation:pt-f1 .52s infinite linear}.pet.walk .f2{animation:pt-f2 .52s infinite linear}.pet.dance .bd{animation:pt-dn .9s infinite ease-in-out}.pet.happy .bd{animation:pt-hp .5s 3 ease-out}.pet.happy .am{animation:pt-wv .3s 5 ease-in-out}.pet.happy .fr{display:inline}.pet.wave .am{animation:pt-wv .45s 4 ease-in-out}.pet.look .hd{animation:pt-lk 2.6s 1 ease-in-out}.pet.held .bd,.pet.fall .bd{animation:pt-hl .5s infinite ease-in-out;transform-origin:50% 0}.pet.sleep .bd{animation:pt-sl 3.4s infinite ease-in-out}.pet.sleep .ey,.pet.happy .ey{display:none}.pet.sleep .ez,.pet.happy .ez{display:inline}.pet.sleep .pn{display:inline}.pet.sleep .ds{animation:none}.pet.music .px{display:inline}.pet.sleep .px{display:none!important}.pet.read .hd{animation:pt-rd 3s infinite ease-in-out}.pet.read .bk{display:block}" +
      ".pet-e{position:absolute;pointer-events:none;font:700 16px var(--f-body,system-ui);animation:pt-up 1.5s forwards ease-out;color:#ff5d8f}.pet-e svg{width:16px;height:16px;display:block}@media print{.pet-l{display:none!important}}@media (prefers-reduced-motion:reduce){.pet *,.pet-e{animation:none!important}}" +
      ".pc-add{align-content:center;color:var(--muted);box-shadow:inset 0 0 0 1.5px var(--line)}.pc-add:hover{color:var(--ink)}.pc-sp{width:26px;height:26px;margin:16px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--ink);animation:pc-sp .8s linear infinite}@keyframes pc-sp{to{rotate:1turn}}.pc-no{margin:10px 2px 0;font-size:13px;color:#d64545}.pc-f{flex-wrap:wrap}.pc-f label:not(:first-child){display:flex;align-items:center;gap:8px;flex:1 1 120px;min-width:0}.pc-f input{flex:1;min-width:0;width:60px}" +
      ".pc-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:8px}.pc-g button{position:relative;display:grid;justify-items:center;gap:2px;padding:8px 2px 8px;border-radius:15px;background:var(--surface-2);font-size:12px!important}.pc-g svg{width:58px;height:58px;transition:transform .15s}.pc-g button:hover svg{transform:translateY(-3px) scale(1.06)}.pc-g button[aria-pressed=true]{box-shadow:inset 0 0 0 2.5px var(--acc)}.pc-t{display:flex;gap:8px;margin:0 0 12px;overflow-x:auto;scrollbar-width:none;padding:1px}.pc-t button{flex:none;display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 14px 0 6px;border-radius:99px;background:var(--surface-2)}.pc-t button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--acc)}.pc-t svg{width:36px;height:36px}.pc-c{display:flex;gap:8px}.pc-c button{width:28px;height:28px;border-radius:50%!important;border:2px solid var(--ln)!important}.pc-c button[aria-pressed=true]{outline:2.5px solid var(--acc);outline-offset:2px}.pc-w{flex-wrap:nowrap}.pc-h{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:7px;flex:1}.pc-h button{display:grid;place-items:center;height:70px;border-radius:14px;background:var(--surface-2)}.pc-h svg{width:58px;height:60px;transition:transform .15s}.pc-h button:hover svg{transform:scale(1.1)}.pc-h button[aria-pressed=true]{box-shadow:inset 0 0 0 2.5px var(--acc)}.pc-n{flex:1;min-width:110px;font:600 14px var(--f-body,system-ui);padding:8px 12px;border-radius:11px;border:1px solid var(--ln);background:var(--bg);color:var(--ink)}.pc-l{color:var(--muted);font-size:12.5px;font-weight:600}";
    document.head.appendChild(s);
  }
  /* ---------- how much you've focused, and how big that makes them ---------- */
  function minutes() { var L = {}, n = 0; try { L = JSON.parse(localStorage.getItem("hub-focus-log")) || {}; } catch (e) {} Object.keys(L).forEach(function (d) { Object.keys(L[d] || {}).forEach(function (k) { n += +L[d][k] || 0; }); }); return n; }
  function level() { return 1 + Math.floor(Math.sqrt(minutes() / 25)); }
  var scale = function () { return 0.82 + Math.min(level() - 1, 9) * 0.03; };
  /* ---------- the lines they can stand on: { l, r, y, k } ---------- */
  function lines() {
    var out = [], add = function (el, k, pad) { if (!el || el.hidden) return; var r = el.getBoundingClientRect(); if (r.width < 90 || r.height < 6 || r.top < 60 || r.top > innerHeight + 2) return; out.push({ l: Math.max(0, r.left) + (pad || 0), r: Math.min(innerWidth, r.right) - (pad || 0), y: r.top, k: k }); }, q = function (s) { return document.querySelector(s); };
    add(q("#main .foot"), "foot"); if (!q(".app.no-side")) add(q(".side-foot"), "side"); add(q("#ai:not([hidden]) .ai-comp"), "ai"); add(q(".hm:not([hidden]):not(.lib)"), "music", 14); add(q(".fz:not([hidden])"), "timer", 10); add(q(".hd-pill:not([hidden])"), "phone", 10); add(q(".hdk"), "card", 14);
    if (!out.length) out.push({ l: 0, r: innerWidth, y: innerHeight - 2, k: "floor" }); return out;
  }
  var L = [], lineT = 0;
  function lineAt(k) { for (var i = 0; i < L.length; i++) if (L[i].k === k) return L[i]; return null; }
  function under(x, y) { var b = null; L.forEach(function (l) { if (x >= l.l - 4 && x <= l.r + 4 && l.y >= y - 6 && (!b || l.y < b.y)) b = l; }); return b; }
  function home() { return lineAt("foot") || L[0]; }

  /* ---------- a pet ---------- */
  var BOOK = '<svg viewBox="0 0 40 26"><path d="M20 6Q11 0 2 4v18q9-4 18 2z" fill="#4dabf7"/><path d="M20 6Q29 0 38 4v18q-9-4-18 2z" fill="#339af0"/><path d="M20 4Q12-1 4 2v17q8-3 16 2zM20 4q8-5 16-2v17q-8-3-16 2z" fill="#fff"/><path d="M8 7q5-1 9 1M8 11q5-1 9 1M23 8q5-2 9-1M23 12q5-2 9-1" stroke="#adb5bd" stroke-width="1.4" fill="none"/></svg>', HEART = '<svg viewBox="0 0 20 20"><path d="M10 17.500C3 12 1.500 8.500 3.200 5.500C5 2.800 8.500 3.300 10 6C11.500 3.300 15 2.800 16.800 5.500C18.500 8.500 17 12 10 17.500z" fill="#ff5d8f"/></svg>'.replace(/\.(\d)00/g, ".$1"), NOTE = '<svg viewBox="0 0 20 20"><path d="M7 15.500V4.500l9-2v10.500" stroke="var(--hi,#4dabf7)" stroke-width="2" fill="none"/><circle cx="5" cy="15.500" r="2.500" fill="var(--hi,#4dabf7)"/><circle cx="14" cy="13" r="2.500" fill="var(--hi,#4dabf7)"/></svg>'.replace(/\.(\d)00/g, ".$1"), STAR = '<svg viewBox="0 0 20 20"><path d="M10 2l2.400 5.300 5.800.7-4.300 3.900 1.200 5.700-5.100-2.900-5.100 2.900 1.200-5.700L1.800 8l5.800-.7z" fill="#ffd43b"/></svg>'.replace(/\.(\d)00/g, ".$1");
  function Pet(d) {
    var el = document.createElement("div"), me = { d: d, el: el, x: 0, y: 0, vx: 0, vy: 0, dir: R() < 0.5 ? -1 : 1, st: "", line: "foot", until: 0, tx: 0 }; el.className = "pet"; el.tabIndex = 0; el.setAttribute("role", "button");
    el.innerHTML = '<div class="nm"></div><div class="in"><div style="width:100%;height:100%"></div></div><div class="bk">' + BOOK + "</div>"; layer.appendChild(el); me.art = el.querySelector(".in>div"); me.inn = el.querySelector(".in"); dress(me);
    /* pick up, pat, open the card */
    el.addEventListener("pointerdown", function (e) {
      if (e.button) return; e.preventDefault(); e.stopPropagation(); awake = Date.now(); var r = el.getBoundingClientRect(), dx = e.clientX - me.x, dy = e.clientY - me.y, x0 = e.clientX, y0 = e.clientY, on = false, px = x0, py = y0, pt = performance.now(), vx = 0, vy = 0; el.setPointerCapture(e.pointerId);
      var mv = function (ev) { if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return; if (!on) { on = true; set(me, "held"); } var n = performance.now(), dt = Math.max(8, n - pt); vx = (ev.clientX - px) / dt * 16; vy = (ev.clientY - py) / dt * 16; px = ev.clientX; py = ev.clientY; pt = n; me.x = clamp(ev.clientX - dx, 20, innerWidth - 20); me.y = clamp(ev.clientY - dy, 40, innerHeight); if (Math.abs(vx) > 1) me.dir = vx > 0 ? 1 : -1; put(me); };
      var up = function () { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); if (on) { me.vx = clamp(vx, -14, 14); me.vy = clamp(vy, -16, 10); set(me, "fall"); go(); } else pat(me); }; el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    });
    el.addEventListener("dblclick", function (e) { e.preventDefault(); if (flies(me)) return thrust(me); if (!document.querySelector('.hdk[aria-label="Study pets"]')) open(pets.indexOf(me)); }); el.addEventListener("contextmenu", function (e) { e.preventDefault(); e.stopPropagation(); if (!document.querySelector('.hdk[aria-label="Study pets"]')) open(pets.indexOf(me)); });
    el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pat(me); } });
    return me;
  }
  var flies = function (p) { return !!PetArt.of[p.d.k].fly; }, air = function (p) { return flies(p) && !p.d.off; };
  /* thrusters off: it drops to the nearest line and walks like the others; on: up and away */
  function thrust(p) { p.d.off = !p.d.off; keep(); p.el.classList.toggle("cut", !!p.d.off); for (var i = 0; i < 4; i++) emit(p, "", (i - 1.5) * 16, 1); p.vx = p.vy = 0; if (p.d.off) set(p, "fall"); else soar(p, p.x + (R() - 0.5) * 160, p.y - 170 - R() * 160); go(); }
  /* somewhere to fly to: mostly beside the text, not over it */
  function soar(p, x, y) {
    var a = HubDock.area(), b = document.querySelector("#main .paper"), r = b && b.getBoundingClientRect(), w = p.w, free = [], z; if (x == null) { if (r && r.left - a.l > w * 1.15) free.push([a.l, r.left]); if (r && a.r - r.right > w * 1.15) free.push([r.right, a.r]); z = free.length && R() < 0.8 ? free[Math.floor(R() * free.length)] : [a.l, a.r]; x = z[0] + w * 0.6 + R() * Math.max(0, z[1] - z[0] - w * 1.2); y = a.t + 60 + w + R() * Math.max(0, innerHeight - a.b - a.t - 100 - w); }
    p.tx = clamp(x, w * 0.6, innerWidth - w * 0.6); p.ty = clamp(y, w + 50, innerHeight - 20); p.vx = p.vx || 0; p.vy = p.vy || 0; set(p, "soar");
  }
  function glide(p, f, t, m) { /* one frame for one that is in the air; true while it moves */
    if (p.st === "fall") { p.vx *= Math.pow(0.93, f); p.vy *= Math.pow(0.9, f); p.x = clamp(p.x + p.vx * f, p.w / 2, innerWidth - p.w / 2); p.y = clamp(p.y + p.vy * f, p.w + 8, innerHeight - 6); if (Math.hypot(p.vx, p.vy) < 0.3) { p.vx = p.vy = 0; set(p, "sit", 1600); } put(p); return true; }
    if (p.st === "soar") { var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(2.3, 0.25 + d * 0.022), k = 1 - Math.pow(0.95, f); p.vx += (dx / d * v - p.vx) * k; p.vy += (dy / d * v - p.vy) * k; p.x += p.vx * f; p.y += p.vy * f; if (Math.abs(p.vx) > 0.25) p.dir = p.vx > 0 ? 1 : -1; p.tilt = clamp(Math.abs(p.vx) * 6, 0, 15); if (d < 7) { p.vx = p.vy = p.tilt = 0; set(p, "sit", 1500 + R() * 5500); } put(p); return true; }
    if (p.x > innerWidth - p.w / 2 || p.y > innerHeight) { soar(p); return true; } if (!m.focus && p.st === "read" || m.focus && p.st !== "read" && p.st !== "happy") p.until = 0; if (p.st === "sleep" && Date.now() - awake < 3000) p.until = 0; if (t < p.until) return false;
    if (calm.matches) set(p, "sit", 9000); else if (m.focus) set(p, "read", 9000); else if (Date.now() - awake > 150000) set(p, "sleep", 8000); else if (m.music && R() < 0.6) { emit(p, NOTE, (R() - 0.5) * 30); set(p, "dance", 3600); } else { var r = R(); if (r < 0.62) { soar(p); return true; } set(p, r < 0.78 ? "look" : r < 0.86 ? "wave" : "sit", 2600); } return false;
  }
  function dress(p) { p.el.classList.toggle("cut", !!p.d.off); var k = PetArt.of[p.d.k]; p.art.innerHTML = PetArt.svg(p.d.k, p.d.c || 0, p.d.h || "", 1); p.el.classList.toggle("fly", !!k.fly); p.el.querySelector(".nm").textContent = p.d.n || k.n; p.el.setAttribute("aria-label", (p.d.n || k.n) + ", your study pet"); sizeUp(p); }
  function sizeUp(p) { p.w = S.size * scale(); p.el.style.width = p.w + "px"; p.el.style.height = p.w * 1.04 + "px"; put(p); }
  function put(p) { p.el.style.transform = "translate(" + (p.x - p.w / 2).toFixed(1) + "px," + (p.y - p.w * 1.03).toFixed(1) + "px)"; var f = "scaleX(" + p.dir + ")" + (p.tilt ? " rotate(" + p.tilt.toFixed(1) + "deg)" : ""); if (p.f !== f) { p.f = f; p.inn.style.transform = f; } }
  var ALL = ["walk", "sit", "sleep", "look", "wave", "dance", "read", "happy", "held", "fall", "jump", "soar"];
  function set(p, s, ms) { if (p.st !== s) { ALL.forEach(function (c) { p.el.classList.remove(c); }); if (s) p.el.classList.add(s === "jump" ? "fall" : s); p.st = s; if (s !== "soar") p.tilt = 0; } p.until = ms ? performance.now() + ms : 0; }
  function emit(p, html, dx, puff) { var e = document.createElement("div"); e.className = "pet-e" + (puff ? " puff" : ""); e.innerHTML = html; e.style.left = p.x + "px"; e.style.top = p.y - (puff ? p.w * 0.15 : p.w * 1.15) + "px"; e.style.setProperty("--dx", (dx || 0) + "px"); layer.appendChild(e); setTimeout(function () { e.remove(); }, 1500); }
  function pat(p) { set(p, "happy", 1500); for (var i = 0; i < 3; i++) (function (i) { setTimeout(function () { emit(p, HEART, (i - 1) * 18); }, i * 130); })(i); go(); }
  function party() { pets.forEach(function (p) { if (p.st === "held") return; set(p, "happy", 3000); for (var i = 0; i < 6; i++) (function (i) { setTimeout(function () { emit(p, STAR, (i - 2.5) * 16); }, i * 160); })(i); }); go(); }

  /* ---------- deciding what to do ---------- */
  function mood() { var r = null; try { r = JSON.parse(localStorage.getItem("hub-focus-run")); } catch (e) {} return { music: !!(window.HubMusic && HubMusic.playing && HubMusic.playing()), focus: !!(r && r.end > Date.now() && r.mode === "f") }; }
  function think(p, m) {
    var l = lineAt(p.line) || under(p.x, p.y) || home(); p.line = l.k; if (calm.matches) return set(p, "sit", 9000);
    if (m.focus) { return set(p, "read", 9000); }
    if (Date.now() - awake > 150000) return set(p, "sleep", 8000);
    if (m.music && R() < 0.72) { if (R() < 0.7) emit(p, NOTE, (R() - 0.5) * 30); return set(p, "dance", 3600); }
    var r = R(); if (r < 0.44) return walk(p, l); if (r < 0.58) return set(p, "look", 2700); if (r < 0.64) return set(p, "wave", 1900);
    if (r < 0.75) { /* hop to another line */
      var o = L.filter(function (x) { return x.k !== l.k && x.r - x.l > p.w && Math.abs(x.y - p.y) < 240 && (x.l - p.x < 260 && p.x - x.r < 260); })[Math.floor(R() * 3)]; if (o) return jump(p, o);
    }
    set(p, "sit", 1800 + R() * 4200);
  }
  function walk(p, l) { var a = l.l + p.w * 0.5, b = l.r - p.w * 0.5; if (b - a < 24) return set(p, "sit", 3000); var d = 60 + R() * 260; p.tx = clamp(p.x + (R() < 0.5 ? -d : d), a, b); if (Math.abs(p.tx - p.x) < 24) p.tx = clamp(p.x + (p.x > (a + b) / 2 ? -d : d), a, b); p.dir = p.tx > p.x ? 1 : -1; set(p, "walk"); }
  function jump(p, o) { var tx = clamp(p.x, o.l + p.w * 0.6, o.r - p.w * 0.6); if (Math.abs(tx - p.x) < 4) tx = clamp(p.x + (R() - 0.5) * 90, o.l + p.w * 0.6, o.r - p.w * 0.6); p.j = { x0: p.x, y0: p.y, x1: tx, y1: o.y, h: 46 + Math.max(0, p.y - o.y) * 0.35, t: 0, d: 520 + Math.hypot(tx - p.x, o.y - p.y) * 1.1, k: o.k }; p.dir = tx >= p.x ? 1 : -1; set(p, "jump"); }

  /* ---------- the loop: every frame while something moves, otherwise a few looks a second ---------- */
  function go() { if (raf || !pets.length || document.hidden) return; clearTimeout(lineT); raf = requestAnimationFrame(step); }
  function step(t) {
    raf = 0; var dt = Math.min(48, t - lastT || 16), f = dt / 16.7, busy = false, m = null; lastT = t; L = lines();
    pets.forEach(function (p) {
      if (p.st === "held") { busy = true; return; }
      if (air(p)) { if (!m) m = mood(); p.el.classList.toggle("music", m.music); if (glide(p, f, t, m)) busy = true; return; }
      if (p.st === "fall") {
        p.vy = Math.min(24, p.vy + 0.95 * f); p.x += p.vx * f; p.y += p.vy * f; p.vx *= Math.pow(0.985, f); if (p.x < p.w / 2 || p.x > innerWidth - p.w / 2) { p.vx *= -0.6; p.x = clamp(p.x, p.w / 2, innerWidth - p.w / 2); }
        var u = null; L.forEach(function (l) { if (p.x >= l.l && p.x <= l.r && p.vy > 0 && p.y >= l.y - 1 && p.y - p.vy * f <= l.y + 8 && (!u || l.y < u.y)) u = l; });
        if (u) { p.y = u.y; p.line = u.k; if (p.vy > 9) { p.vy *= -0.32; p.vx *= 0.6; busy = true; } else { p.vx = p.vy = 0; set(p, "sit", 700); } }
        else if (p.y > innerHeight + 90) { var h = home(); p.x = clamp(p.x, h.l + p.w, h.r - p.w); p.y = h.y - 160; p.vy = 0; busy = true; } else busy = true; put(p); return;
      }
      if (p.st === "jump") { var j = p.j, k; j.t = Math.min(1, j.t + dt / j.d); k = j.t; p.x = j.x0 + (j.x1 - j.x0) * k; p.y = j.y0 + (j.y1 - j.y0) * k - Math.sin(k * Math.PI) * j.h; if (k >= 1) { p.line = j.k; set(p, "sit", 900); } put(p); busy = true; return; }
      /* standing on something: follow it, or fall when it goes away */
      var l = lineAt(p.line); if (!l || p.x < l.l - 12 || p.x > l.r + 12 && l.r - l.l > 20) { var s = l && l.r - l.l > p.w ? l : null; if (s) { p.x = clamp(p.x, s.l + p.w / 2, s.r - p.w / 2); } else { p.vx = p.vy = 0; set(p, "fall"); busy = true; return; } }
      if (l && Math.abs(l.y - p.y) > 0.4) { if (Math.abs(l.y - p.y) > 90 && l.y > p.y) { p.vy = 0; set(p, "fall"); busy = true; return; } p.y = l.y; put(p); }
      if (p.st === "walk") { p.x += p.dir * 0.95 * f * (p.w / 60); if ((p.dir > 0) === (p.x >= p.tx)) set(p, "sit", 500 + R() * 2600); put(p); busy = true; return; }
      if (!m) m = mood(); p.el.classList.toggle("music", m.music);
      if ((p.st === "read") !== m.focus && p.st !== "happy") p.until = 0; if (p.st === "sleep" && Date.now() - awake < 3000) { set(p, "look", 2200); return; }
      if (t >= p.until) { think(p, m); if (p.st === "sleep" && R() < 0.5) emit(p, '<span style="color:var(--muted)">z</span>', 14); if (p.st === "walk" || p.st === "jump") busy = true; }
    });
    /* two pets that meet are pleased about it */
    if (R() < 0.004 && pets.length > 1) { var a = pets[0], b = pets[1]; if (Math.abs(a.x - b.x) < a.w && Math.abs(a.y - b.y) < 6 && a.st === "sit" && b.st === "sit") { a.dir = b.x > a.x ? 1 : -1; b.dir = -a.dir; emit(a, HEART, 0); put(a); put(b); } }
    if (busy) go(); else { clearTimeout(lineT); lineT = setTimeout(go, 220); }
  }
  ["pointermove", "keydown", "wheel"].forEach(function (n) { addEventListener(n, function () { awake = Date.now(); }, { passive: true, capture: true }); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { lastT = 0; go(); } }); addEventListener("resize", go);
  var wasFocus = null; setInterval(function () { if (!pets.length || document.hidden) return; var r = null; try { r = JSON.parse(localStorage.getItem("hub-focus-run")); } catch (e) {} var n = r ? r.n || 0 : 0; if (wasFocus !== null && n > wasFocus && r && !r.end) { party(); pets.forEach(sizeUp); } wasFocus = n; }, 1500);

  function build() {
    var want = S.hide ? [] : S.on; if (!want.length) { if (layer) { layer.remove(); layer = null; } pets = []; return; } css(); if (!layer) { layer = document.createElement("div"); layer.className = "pet-l"; document.body.appendChild(layer); } L = lines();
    pets = pets.filter(function (p) { if (want.indexOf(p.d) >= 0) return true; p.el.remove(); return false; });
    want.forEach(function (d) { if (pets.some(function (p) { return p.d === d; })) return; var p = Pet(d), h = home(); p.line = h.k; p.x = h.l + (h.r - h.l) * (0.2 + R() * 0.6); p.y = Math.max(80, h.y - 260); p.vy = 0; pets.push(p); set(p, "fall"); put(p); });
    pets.sort(function (a, b) { return want.indexOf(a.d) - want.indexOf(b.d); }); go();
  }
  /* ---------- your own pet: a picture, without the empty space round it, small enough to keep with the account ---------- */
  var MOST = 8;
  function fromFile(f) {
    if (!/^image\//.test(f.type) || f.size > 12e6) return Promise.reject(new Error(f.size > 12e6 ? "A picture can be up to 12 MB." : "Pick a picture: png, jpg, webp or svg."));
    var u = URL.createObjectURL(f), im = new Image(); im.src = u; /* an svg stays a picture here: nothing in it can run */
    return im.decode().then(function () {
      var W = im.naturalWidth || 512, H = im.naturalHeight || 512, k = (/svg/.test(f.type) ? 512 : Math.min(512, Math.max(W, H))) / Math.max(W, H), c = document.createElement("canvas"), g, d, x, y, l, t, r = -1, b = -1; c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
      d = g.getImageData(0, 0, c.width, c.height).data; l = c.width; t = c.height; for (y = 0; y < c.height; y++) for (x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
      if (r < l) throw new Error("That picture is empty."); var w = r - l + 1, h = b - t + 1, a = function (x, y) { return d[(y * c.width + x) * 4 + 3] > 240; }, q = Math.min(1, 256 / Math.max(w, h)), o = document.createElement("canvas"), z; o.width = Math.max(1, Math.round(w * q)); o.height = Math.max(1, Math.round(h * q)); z = o.getContext("2d");
      if (a(l, t) && a(r, t) && a(l, b) && a(r, b)) { z.beginPath(); z.roundRect(0, 0, o.width, o.height, Math.min(o.width, o.height) * 0.2); z.clip(); } /* a photo: soft corners */
      z.imageSmoothingQuality = "high"; z.drawImage(c, l, t, w, h, 0, 0, o.width, o.height); return { id: "own-" + Date.now().toString(36) + R().toString(36).slice(2, 6), n: f.name.replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} ]+/gu, " ").trim().slice(0, 18) || "My pet", u: o.toDataURL("image/webp", 0.88), w: o.width, h: o.height };
    }, function () { throw new Error("That picture couldn\u2019t be opened."); }).finally(function () { URL.revokeObjectURL(u); });
  }
  /* ---------- the card ---------- */
  function open(i) {
    css(); var at = i > 0 ? i : 0, adding = false, oops = "", sure = 0;
    HubDock.card("Study pets", function (box, card) {
      var paint = function () {
        var y = box.scrollTop, d = S.on[at], h = ""; box.classList.add("petart");
        if (d) {
          var k = PetArt.of[d.k], own = k.own && S.own.filter(function (o) { return o.id === d.k; })[0], fit = own && k.fit();
          h += '<div class="pc-t">' + S.on.map(function (x, j) { return '<button type="button" data-at="' + j + '" aria-pressed="' + (j === at) + '">' + PetArt.svg(x.k, x.c || 0, x.h || "") + "<span>" + esc(x.n || PetArt.of[x.k].n) + "</span></button>"; }).join("") + "</div>";
          h += '<div class="hd-r" style="margin-top:0"><label>Name</label><input class="pc-n ta-plain" maxlength="18" placeholder="' + esc(k.n) + '" value="' + esc(d.n || "") + '" aria-label="Name"><div class="pc-c">' + (own ? [] : k.c).map(function (c, j) { return '<button type="button" data-c="' + j + '" aria-pressed="' + ((d.c || 0) === j) + '" aria-label="Colour ' + (j + 1) + '" style="background:' + c[0] + '"></button>'; }).join("") + '</div></div>';
          h += '<div class="hd-r pc-w"><label>Wears</label><div class="pc-h">' + Object.keys(PetArt.hats).filter(function (x) { return !((x === "scarf" || x === "krama") && { slime: 1, ghost: 1, octo: 1, sat: 1 }[d.k]); }).map(function (x) { return '<button type="button" data-h="' + x + '" aria-pressed="' + ((d.h || "") === x) + '" aria-label="' + (x ? PetArt.hats[x] : "Nothing") + '">' + PetArt.svg(d.k, d.c || 0, x) + "</button>"; }).join("") + "</div></div>";
          if (own && d.h) h += '<div class="hd-r pc-f"><label>Fit</label>' + [["s", "Size", 30, 180, fit.s * 100], ["x", "Sideways", -40, 40, fit.x], ["y", "Height", -20, 80, fit.y]].map(function (q) { return '<label><span>' + q[1] + '</span><input type="range" data-fit="' + q[0] + '" min="' + q[2] + '" max="' + q[3] + '" value="' + Math.round(q[4]) + '" aria-label="' + q[1] + '"></label>'; }).join("") + "</div>";
          h += '<div class="hd-r" style="margin-bottom:16px"><label>Size</label><input type="range" min="40" max="110" value="' + S.size + '" aria-label="Size"><span class="pc-l">Level ' + level() + '</span><label class="hd-sw" style="min-width:0"><input type="checkbox" role="switch" data-hide' + (S.hide ? "" : " checked") + '><span>Show</span></label></div>';
          if (own) h += '<div class="hd-r"><button type="button" class="hd-btn" data-del>Delete this pet</button></div>';
        }
        h += '<div class="pc-g">' + PetArt.kinds.concat(S.own.map(function (o) { return o.id; })).filter(function (x) { return PetArt.of[x]; }).map(function (x) { var on = S.on.filter(function (p) { return p.k === x; })[0]; return '<button type="button" data-k="' + x + '" aria-pressed="' + !!on + '">' + PetArt.svg(x, on ? on.c || 0 : 0, "") + esc(PetArt.of[x].n) + "</button>"; }).join("") + (S.own.length < MOST ? '<button type="button" class="pc-add" data-add title="A picture or an svg"' + (adding ? " disabled aria-busy" : "") + ">" + (adding ? '<i class="pc-sp"></i>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 7v10M7 12h10"/></svg>') + (adding ? "Adding\u2026" : "Your own") + "</button>" : "") + "</div>" + (oops ? '<p class="pc-no" role="alert">' + esc(oops) + "</p>" : ""); box.innerHTML = h; box.scrollTop = y; card.place();
      };
      var redo = function () { keep(); pets.forEach(dress); paint(); };
      box.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return; var d = b.dataset; oops = "";
        if (d.add != null) {
          var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg"; inp.onchange = function () {
            var f = inp.files[0]; if (!f) return; adding = true; paint();
            fromFile(f).then(function (o) { S.own.push(o); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (x) { S.own.pop(); throw new Error("Your browser is out of room for another pet."); } PetArt.own(S.own); S.on.push({ k: o.id, c: 0, h: "", n: "" }); at = S.on.length - 1; S.hide = false; keep(); build(); }).catch(function (x) { oops = x.message; }).then(function () { adding = false; if (box.isConnected) paint(); });
          }; return inp.click();
        }
        if (d.del != null) {
          if (Date.now() - sure > 4000) { sure = Date.now(); b.textContent = "Delete for good?"; setTimeout(function () { if (b.isConnected) b.textContent = "Delete this pet"; }, 4000); return; } sure = 0;
          var gone = S.on[at].k; S.on = S.on.filter(function (p) { return p.k !== gone; }); S.own = S.own.filter(function (o) { return o.id !== gone; }); at = Math.max(0, Math.min(at, S.on.length - 1)); keep(); build(); PetArt.own(S.own); return paint();
        } if (d.at) { at = +d.at; return paint(); } if (d.c != null) { S.on[at].c = +d.c; return redo(); } if (d.h != null) { S.on[at].h = d.h; return redo(); }
        if (d.k) { var j = S.on.map(function (p) { return p.k; }).indexOf(d.k); if (j >= 0) { S.on.splice(j, 1); at = Math.max(0, Math.min(at, S.on.length - 1)); } else { S.on.push({ k: d.k, c: 0, h: "", n: "" }); at = S.on.length - 1; S.hide = false; } keep(); build(); paint(); }
      });
      box.addEventListener("input", function (e) { var fk = e.target.dataset.fit; if (fk) { var me = S.own.filter(function (o) { return o.id === S.on[at].k; })[0]; me[fk] = fk === "s" ? e.target.value / 100 : +e.target.value; keep(); pets.forEach(dress); box.querySelectorAll(".pc-h [data-h]").forEach(function (b) { b.innerHTML = PetArt.svg(me.id, 0, b.dataset.h); }); var tb = box.querySelector('.pc-t [data-at="' + at + '"] svg'); if (tb) tb.outerHTML = PetArt.svg(me.id, 0, S.on[at].h || ""); return; } if (e.target.type === "range") { S.size = +e.target.value; keep(); pets.forEach(sizeUp); go(); } else if (e.target.classList.contains("pc-n")) { S.on[at].n = e.target.value.trim(); keep(); var p = pets[at]; if (p) p.el.querySelector(".nm").textContent = S.on[at].n || PetArt.of[S.on[at].k].n; } });
      box.addEventListener("change", function (e) { if (e.target.hasAttribute("data-hide")) { S.hide = !e.target.checked; keep(); build(); } });
      paint();
    });
  }
  window.HubPet = { open: open, party: party, list: function () { return S.on; } };
  var boot = function () { build(); }; if (document.readyState === "complete") setTimeout(boot, 600); else addEventListener("load", function () { setTimeout(boot, 900); });
})();
