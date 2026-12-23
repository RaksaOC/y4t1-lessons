/* Focus timer: work for 25 minutes, break for 5, a longer break after four. It keeps going on every page and in every tab,
   shows as a small clock you can drag, and adds up your focus time per subject and day.
   HubFocus.open(button) opens it (the Annotate toolbar in lessons, the ... menu in the workspace).
   Kept in localStorage: hub-focus (your settings), hub-focus-log (minutes per day and subject, synced), hub-focus-run (the clock itself,
   this device only: see SKIP in sync.js). */
(function () {
  "use strict";
  if (window.top !== window.self || window.HubFocus) return;
  var RK = "hub-focus-run", SK = "hub-focus", LK = "hub-focus-log";
  var SUB = { "": "General", quantum: "Quantum Computing", ir: "Information Retrieval", ml: "Machine Learning", devops: "DevOps", rs: "Remote Sensing", aero: "Aerospace", prog: "Programming", reg: "Space Regulation", sit: "Satellite Integration" };
  var MODE = { f: "Focus", s: "Short break", l: "Long break" };
  var page = (location.pathname.split("/").pop() || "").replace(/\.html?$/, "").replace(/^exam-/, ""); if (!SUB[page]) page = "";
  var get = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v && typeof v === "object" ? v : d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var S = function () { return Object.assign({ f: 25, s: 5, l: 15, sound: true, note: false }, get(SK, {})); };
  function R() { var r = get(RK, null); if (!r || !MODE[r.mode]) r = { mode: "f", left: S().f * 60, end: 0, n: 0, subj: page || S().subj || "" }; return r; }
  var left = function (r) { return r.end ? Math.max(0, (r.end - Date.now()) / 1000) : r.left; };
  var fmt = function (s) { s = Math.ceil(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  var hm = function (m) { m = Math.round(m); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); };
  var day = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var IC = { play: '<path d="M7.5 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3.4"/>', reset: '<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4.5V8h3.6"/>', skip: '<path d="M6 5.5l9 6.5-9 6.5zM18.5 5.5v13"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; };

  /* minutes worked since the clock last started, added to today */
  function credit(r, until) {
    if (r.mode !== "f" || !r.from) return; var m = (Math.min(until, r.end) - r.from) / 60000; r.from = 0; if (m < 0.2) return;
    var L = get(LK, {}), d = day(new Date(Math.min(until, r.end))); L[d] = L[d] || {}; L[d][r.subj || "general"] = Math.round(((L[d][r.subj || "general"] || 0) + m) * 10) / 10;
    var ks = Object.keys(L).sort(); while (ks.length > 400) delete L[ks.shift()]; put(LK, L);
  }
  var ac = null;
  function audio() { if (!S().sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) {} }
  function chime() { if (!S().sound) return; audio(); if (!ac) return; [523.25, 659.25, 783.99].forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.2); }); }
  function start() { var r = R(); if (r.end) return; if (r.left < 1) r.left = S()[r.mode] * 60; r.end = Date.now() + r.left * 1000; r.from = Date.now(); r.id = Math.random().toString(36).slice(2); r.on = 1; r.msg = ""; put(RK, r); audio(); paint(); }
  function pause() { var r = R(); if (!r.end) return; r.left = left(r); credit(r, Date.now()); r.end = 0; put(RK, r); paint(); }
  function to(mode) { var r = R(); if (r.end) credit(r, Date.now()); r.mode = mode; r.end = 0; r.left = S()[mode] * 60; r.msg = ""; put(RK, r); paint(); }
  function reset() { to(R().mode); }
  function hide() { var r = R(); if (r.end) credit(r, Date.now()); try { localStorage.removeItem(RK); } catch (e) {} close(); paint(); }
  function next(r) { return r.mode === "f" ? ((r.n || 0) % 4 === 0 && r.n ? "l" : "s") : "f"; }
  /* time's up: only one tab counts it and rings */
  var ending = false;
  function finish(id) {
    if (ending) return; ending = true;
    var go = function () {
      var r = R(); if (!r.end || r.id !== id || left(r) > 0) return; var late = Date.now() - r.end > 60000, was = r.mode;
      credit(r, r.end); if (was === "f") r.n = (r.n || 0) + 1; r.mode = next(Object.assign({}, r, { mode: was })); r.end = 0; r.left = S()[r.mode] * 60; r.msg = was === "f" ? "Well done. Time for a break." : "Break\u2019s over. Ready?"; put(RK, r); paint();
      if (late) return; chime();
      if (S().note && window.Notification && Notification.permission === "granted") { var t = [was === "f" ? "Focus time is up" : "Break is over", { body: was === "f" ? "Take " + S()[r.mode] + " minutes." : "Ready for the next one?", icon: "/icon-192.png", tag: "hub-focus" }]; try { new Notification(t[0], t[1]); } catch (e) { if (navigator.serviceWorker) navigator.serviceWorker.ready.then(function (g) { g.showNotification(t[0], t[1]); }); } }
    };
    var end = function () { ending = false; };
    if (navigator.locks) navigator.locks.request("hub-focus-end", go).then(end, end); else { go(); end(); }
  }

  /* ---------- the small clock ---------- */
  var pill = null, card = null, anchor = null;
  function css() {
    if (document.getElementById("ft-css")) return; var s = document.createElement("style"); s.id = "ft-css";
    s.textContent = ".fz,.fz-c{--acc:var(--hi,var(--ink));--on-acc:var(--on-hi,var(--bg));--ln:var(--nb,var(--line,rgba(128,128,128,.35)));font-family:var(--f-body,system-ui);color:var(--ink);box-sizing:border-box}.fz *,.fz-c *{box-sizing:border-box}.fz svg,.fz-c svg{width:16px;height:16px;display:block}" +
      ".fz{position:fixed;z-index:57;display:flex;align-items:center;gap:2px;height:38px;padding:0 5px 0 12px;border-radius:99px;background:var(--bg);border:1px solid var(--ln);box-shadow:0 8px 26px rgba(0,0,0,.24);user-select:none;-webkit-user-select:none;touch-action:none;cursor:grab}.fz:active{cursor:grabbing}.fz[hidden]{display:none}.fz button{all:unset;cursor:pointer;display:grid;place-items:center;height:28px;min-width:28px;border-radius:99px;color:inherit}.fz button:hover{background:var(--surface-2)}.fz button:focus-visible,.fz-c button:focus-visible{outline:2px solid var(--acc);outline-offset:1px}.fz .t{font-weight:700;font-size:14.5px;font-variant-numeric:tabular-nums;padding:0 7px;border-radius:99px}.fz i{width:9px;height:9px;border-radius:50%;background:var(--muted)}.fz.f i{background:var(--acc)}.fz.b i{background:#2f9e44}.fz.up{animation:fz-u 1s 3 ease-in-out}@keyframes fz-u{50%{transform:scale(1.07)}}" +
      ".fz-c{position:fixed;z-index:96;width:310px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;padding:14px 16px 16px;border-radius:18px;background:var(--bg);border:1px solid var(--ln);box-shadow:0 18px 50px rgba(0,0,0,.32);display:grid;gap:12px}.fz-h{display:flex;align-items:center}.fz-h b{flex:1;font-size:14.5px}.fz-c button{font:650 13px var(--f-body,system-ui);color:inherit;cursor:pointer}.fz-ib{width:30px;height:30px;display:grid;place-items:center;border:0;background:none;border-radius:9px;padding:0}.fz-ib:hover{background:var(--surface-2)}" +
      ".fz-seg{display:flex;padding:3px;border-radius:11px;background:var(--surface-2)}.fz-seg button{flex:1;border:0;background:none;border-radius:8px;padding:6px 4px;font-size:12px}.fz-seg button[aria-pressed=true]{background:var(--bg);box-shadow:0 1px 3px rgba(0,0,0,.22)}" +
      ".fz-ring{position:relative;width:176px;height:176px;margin:2px auto 0}.fz-ring>svg{width:100%;height:100%;transform:rotate(-90deg)}.fz-ring div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}.fz-ring strong{font-size:40px;font-weight:750;line-height:1.1;font-variant-numeric:tabular-nums}.fz-len{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--muted)}.fz-len button{width:26px;height:24px;border:0;border-radius:7px;background:none;font-size:16px;line-height:1;color:inherit}.fz-len button:hover{background:var(--surface-2)}.fz-msg{text-align:center;font-size:13px;color:var(--muted);margin:0}" +
      ".fz-go{display:flex;justify-content:center;align-items:center;gap:8px}.fz-go .pri{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:122px;border:0;border-radius:99px;padding:11px 20px;background:var(--acc);color:var(--on-acc,#fff);font-size:14.5px}.fz-go .pri:hover{filter:brightness(1.08)}.fz-sub{display:flex;align-items:center;gap:8px;font-size:13px}.fz-sub select{flex:1;min-width:0;font:600 13px var(--f-body,system-ui);color:var(--ink);background:var(--surface-2);border:1px solid var(--ln);border-radius:9px;padding:7px 8px}" +
      ".fz-st{border-top:1px solid var(--ln);padding-top:12px;display:grid;gap:8px;font-size:12.5px}.fz-st>div:first-child{display:flex;justify-content:space-between}.fz-bars{display:flex;align-items:flex-end;gap:6px;height:58px}.fz-bars span{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%;font-size:10.5px;color:var(--muted)}.fz-bars i{width:100%;border-radius:4px;background:color-mix(in srgb,var(--acc) 40%,var(--surface-2));min-height:3px}.fz-bars .now i{background:var(--acc)}.fz-bars .now{color:var(--ink);font-weight:700}.fz-li{display:flex;justify-content:space-between;color:var(--muted)}.fz-tg{display:flex;gap:14px;font-size:12.5px;flex-wrap:wrap}.fz-tg label{display:inline-flex;gap:6px;align-items:center;cursor:pointer}.fz-tg input{accent-color:var(--acc);margin:0}" +
      "@media (prefers-reduced-motion:reduce){.fz.up{animation:none}}@media print{.fz,.fz-c{display:none!important}}";
    document.head.appendChild(s);
  }
  function place() {
    var p = S().pos, w = pill.offsetWidth || 130, x = p ? p[0] * innerWidth : innerWidth / 2 - w / 2, y = p ? p[1] * innerHeight : innerHeight - (document.documentElement.getAttribute("data-app") === "notes" ? 92 : 58);
    pill.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + "px"; pill.style.top = Math.max(6, Math.min(innerHeight - 44, y)) + "px";
  }
  function mkPill() {
    css(); pill = document.createElement("div"); pill.className = "fz"; pill.setAttribute("role", "group"); pill.setAttribute("aria-label", "Focus timer"); pill.hidden = true;
    pill.innerHTML = '<i></i><button type="button" class="t" data-z="open" title="Focus timer"></button><button type="button" data-z="pp"></button><button type="button" data-z="hide" aria-label="End the timer" title="End">' + svg("x") + "</button>";
    document.body.appendChild(pill); var moved = false;
    pill.addEventListener("pointerdown", function (e) {
      if (e.button) return; var r = pill.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY; moved = false;
      var mv = function (ev) { if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return; moved = true; var s = get(SK, {}); s.pos = [(ev.clientX - dx) / innerWidth, (ev.clientY - dy) / innerHeight]; pill._pos = s; pill.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, ev.clientX - dx)) + "px"; pill.style.top = Math.max(6, Math.min(innerHeight - 44, ev.clientY - dy)) + "px"; };
      var up = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (moved && pill._pos) put(SK, pill._pos); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    });
    pill.addEventListener("click", function (e) { if (moved) { moved = false; return; } var b = e.target.closest("[data-z]"); if (!b) return; if (b.dataset.z === "open") { if (card) close(); else open(pill); } if (b.dataset.z === "pp") { if (R().end) pause(); else start(); } if (b.dataset.z === "hide") hide(); });
    addEventListener("resize", place);
  }

  /* ---------- the card ---------- */
  function close() { if (card) { card.remove(); card = null; anchor = null; } }
  function open(at) {
    css(); if (card) { var same = anchor === at; close(); if (same) return; }
    anchor = at; var r = R(); if (!r.end && !r.on && page) { r.subj = page; put(RK, r); }
    card = document.createElement("div"); card.className = "fz-c"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "Focus timer"); document.body.appendChild(card);
    card.addEventListener("click", function (e) {
      var b = e.target.closest("[data-z]"); if (!b) return; var z = b.dataset.z;
      if (z === "x") close(); if (z === "go") { if (R().end) pause(); else start(); } if (z === "reset") reset(); if (z === "skip") to(next(R())); if (MODE[z]) to(z);
      if (z === "+" || z === "-") { var q = R(), s = get(SK, {}), all = S(), v = all[q.mode], n = Math.max(1, Math.min(180, v + (z === "+" ? 1 : -1) * (v + (z === "+" ? 0 : -1) >= 10 ? 5 : 1))); s[q.mode] = n; put(SK, s); if (!q.end) { q.left = n * 60; put(RK, q); } card._k = ""; paint(); }
    });
    card.addEventListener("change", function (e) {
      var t = e.target, s = get(SK, {});
      if (t.tagName === "SELECT") { var q = R(); if (q.end) { credit(q, Date.now()); q.from = Date.now(); } q.subj = t.value; put(RK, q); s.subj = t.value; put(SK, s); card._k = ""; paint(); }
      if (t.dataset.k === "sound") { s.sound = t.checked; put(SK, s); if (t.checked) chime(); }
      if (t.dataset.k === "note") { if (!t.checked || !window.Notification) { s.note = false; put(SK, s); t.checked = false; return; } Notification.requestPermission().then(function (p) { s = get(SK, {}); s.note = p === "granted"; put(SK, s); t.checked = s.note; }); }
    });
    paint();
    var a = at && at.getBoundingClientRect ? at.getBoundingClientRect() : null, w = card.offsetWidth, h = card.offsetHeight, x, y;
    if (!a || !a.width) { x = innerWidth / 2 - w / 2; y = innerHeight / 2 - h / 2; }
    else if (at.closest && at.closest(".ann-dock") && innerWidth > 640) { x = a.left - w - 14; y = a.top + a.height / 2 - h / 2; }
    else { x = Math.min(a.right - w, innerWidth - w - 8); if (at === pill) x = a.left + a.width / 2 - w / 2; y = a.bottom + 8 + h < innerHeight ? a.bottom + 8 : a.top - h - 8; }
    card.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px"; card.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
  }
  document.addEventListener("pointerdown", function (e) { if (card && !card.contains(e.target) && !(pill && pill.contains(e.target)) && !(anchor && anchor.contains && anchor.contains(e.target))) close(); }, true);
  document.addEventListener("keydown", function (e) { if (card && e.key === "Escape") { e.stopPropagation(); close(); } }, true);
  function stats() {
    var L = get(LK, {}), out = [], sum = function (o) { return Object.keys(o || {}).reduce(function (a, k) { return a + (+o[k] || 0); }, 0); };
    for (var i = 6; i >= 0; i--) { var d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); out.push({ n: d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3), m: sum(L[day(d)]) }); }
    var t = L[day(new Date())] || {}, mx = Math.max.apply(null, out.map(function (x) { return x.m; }).concat([25]));
    return '<div><b>Today</b><b>' + hm(sum(t)) + '</b></div><div class="fz-bars" aria-label="The last 7 days">' + out.map(function (x, i) { return '<span class="' + (i === 6 ? "now" : "") + '" title="' + x.n + ": " + hm(x.m) + '"><i style="height:' + Math.round(x.m / mx * 38) + 'px"></i>' + x.n + "</span>"; }).join("") + "</div>" +
      Object.keys(t).sort(function (a, b) { return t[b] - t[a]; }).slice(0, 5).map(function (k) { return '<div class="fz-li"><span>' + esc(SUB[k === "general" ? "" : k] || k) + "</span><span>" + hm(t[k]) + "</span></div>"; }).join("");
  }
  function paint() {
    var r = R(), s = S(), l = left(r), on = !!localStorage.getItem(RK) && !!r.on;
    if (on && !pill) mkPill();
    if (pill) {
      var was = pill.hidden; pill.hidden = !on; pill.className = "fz " + (r.mode === "f" ? "f" : "b") + (r.msg && !r.end ? " up" : "");
      var t = pill.querySelector(".t"), pp = pill.querySelector('[data-z="pp"]'), k = r.end ? "pause" : "play"; t.textContent = fmt(l); t.setAttribute("aria-label", MODE[r.mode] + ", " + fmt(l) + " left. Open the timer"); if (pp._k !== k) { pp._k = k; pp.innerHTML = svg(k); pp.title = k === "pause" ? "Pause" : "Start"; pp.setAttribute("aria-label", pp.title); }
      if (was && on) place();
    }
    if (!card) return;
    var key = [r.mode, r.end ? 1 : 0, r.subj, r.msg, s[r.mode], r.n].join("|");
    if (card._k !== key) {
      card._k = key;
      card.innerHTML = '<div class="fz-h"><b>Focus timer</b><button type="button" class="fz-ib" data-z="x" aria-label="Close">' + svg("x") + '</button></div><div class="fz-seg">' + Object.keys(MODE).map(function (m) { return '<button type="button" data-z="' + m + '" aria-pressed="' + (m === r.mode) + '">' + MODE[m] + "</button>"; }).join("") + "</div>" +
        '<div class="fz-ring"><svg viewBox="0 0 100 100" fill="none" stroke-width="5"><circle cx="50" cy="50" r="46" stroke="var(--surface-2)"/><circle class="arc" cx="50" cy="50" r="46" stroke="' + (r.mode === "f" ? "var(--acc)" : "#2f9e44") + '" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100"/></svg><div><strong></strong><span class="fz-len"><button type="button" data-z="-" aria-label="Shorter">\u2212</button>' + s[r.mode] + ' min<button type="button" data-z="+" aria-label="Longer">+</button></span></div></div>' + (r.msg ? '<p class="fz-msg" role="status">' + r.msg + "</p>" : "") +
        '<div class="fz-go"><button type="button" class="fz-ib" data-z="reset" aria-label="Start this one over" title="Start over">' + svg("reset") + '</button><button type="button" class="pri" data-z="go">' + svg(r.end ? "pause" : "play") + (r.end ? "Pause" : "Start") + '</button><button type="button" class="fz-ib" data-z="skip" aria-label="Skip to the next one" title="Skip">' + svg("skip") + "</button></div>" +
        '<label class="fz-sub">Studying<select>' + Object.keys(SUB).map(function (k) { return '<option value="' + k + '"' + (k === (r.subj || "") ? " selected" : "") + ">" + esc(SUB[k]) + "</option>"; }).join("") + '</select></label><div class="fz-st">' + stats() + '</div><div class="fz-tg"><label><input type="checkbox" data-k="sound"' + (s.sound ? " checked" : "") + '>Sound</label><label><input type="checkbox" data-k="note"' + (s.note && window.Notification && Notification.permission === "granted" ? " checked" : "") + ">Notify me</label></div>";
    }
    var b = card.getBoundingClientRect(); if (b.bottom > innerHeight - 8 && b.top > 8) card.style.top = Math.max(8, innerHeight - b.height - 8) + "px"; /* it grew */
    card.querySelector("strong").textContent = fmt(l); card.querySelector(".arc").setAttribute("stroke-dasharray", Math.max(0.01, Math.min(100, l / (s[r.mode] * 60) * 100)) + " 100");
  }
  function tick() { if (!localStorage.getItem(RK)) return; var r = R(); if (r.end && left(r) <= 0) finish(r.id); else if (r.end) paint(); }
  setInterval(tick, 500);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { tick(); paint(); } });
  addEventListener("storage", function (e) { if (e.key === RK || e.key === LK || e.key === SK) paint(); });
  var boot = function () { paint(); tick(); }; if (document.body) boot(); else addEventListener("DOMContentLoaded", boot);
  window.HubFocus = { open: open };
})();
