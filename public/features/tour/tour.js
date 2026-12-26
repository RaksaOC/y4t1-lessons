/* The guided tour: it goes round the real pages with a pointer that does the clicking, so there is nothing to do but look. Space or Next goes on,
   Back goes back, Skip or Esc ends it at any time. It starts after the welcome (projects/welcome.js) and from Settings, under About.
   hub-tour in sessionStorage is where it is: it begins on the projects page and goes on in the notes. Nothing is changed on the way: the notes page
   keeps its panels as they were (notes/app/tour.js), and someone with no notes gets an example that is taken away again.
   A step: { on: the page, t: title, d: text, at(): what to show (asked on every frame, planets move), go(T): what the pointer does, when(): leave it out,
   keep: 1 leaves the keyboard's focus where the step put it, out(T): the way to the next page }. T has tap, open, wait, until. */
(function () {
  "use strict";
  if (window.HubTour) return;
  var KEY = "hub-tour", SS = window.sessionStorage, LS = window.localStorage, calm = matchMedia("(prefers-reduced-motion:reduce)").matches, HOME = !!document.getElementById("sky");
  function $(s, r) { return (r || document).querySelector(s); }
  function seen(e) { if (!e || !e.isConnected) return false; var r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.right > 0 && r.left < innerWidth; }
  function read() { try { return JSON.parse(SS.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function write() { try { SS.setItem(KEY, JSON.stringify(S)); } catch (e) { /* it ends with this page then */ } }
  function small() { return innerWidth <= 900; }
  var S = read(), kit = null, box, hole, hand, card, at = -1, turn = 0, busy = false, raf = 0, H = null;

  /* ---------- what it shows: the project with the most kinds of things in it, the example one for a new account ---------- */
  function choose() {
    var by = {}, best = null, any = 0;
    for (var i = 0; i < LS.length; i++) if (/^hub-note-/.test(LS.key(i))) try { var n = JSON.parse(LS.getItem(LS.key(i))); if (!n.trashed && String(n.title || "").trim()) { var p = top(n.folder), k = n.kind || "note", o = by[p] || (by[p] = { project: p, t: 0 }); any++; if (!o[k] || (n.pinned && k === "note") || (!o.pin && n.updated > o[k + "T"])) { o[k] = n.id; o[k + "T"] = n.updated; if (n.pinned && k === "note") o.pin = 1; } o.t = Math.max(o.t, n.updated); } } catch (e) { /* a broken note isn't shown */ }
    Object.keys(by).forEach(function (p) { var o = by[p]; o.n = ["note", "canvas", "lesson", "deck"].filter(function (k) { return o[k]; }).length + (S.project === p ? 9 : 0); if (!best || o.n > best.n || (o.n === best.n && o.t > best.t)) best = o; });
    if (any) ["note", "canvas", "lesson", "deck"].forEach(function (k) { S[k] = best[k] || ""; }); S.word = ""; try { S.word = (/[\p{L}]{4,}/u.exec(JSON.parse(LS.getItem("hub-note-" + (S.canvas || S.note))).title) || [""])[0].toLowerCase(); } catch (e) { /* no notes: the bar on its own */ } S.project = best ? best.project : S.project || "";
  }
  var FO = null;
  function top(id) { if (!FO) try { FO = JSON.parse(LS.getItem("hub-notes-folders")) || []; } catch (e) { FO = []; } var f, g = 0; while (id && g++ < 50) { f = FO.filter(function (x) { return x.id === id; })[0]; if (!f) return ""; if (!f.parent) return f.id; id = f.parent; } return ""; }

  /* ---------- the steps ---------- */
  function planet() { return $('.ob[data-key="' + (S.project || "home") + '"]') || $(".ob:not(.add,.rest)") || $(".ob") || $("#sky"); }
  function ball() { var p = planet(); return $("a,button", p) || p; }
  var STEPS = [
    { on: "home", t: "Your projects", d: "Each planet is a project, with its notes, drawings, slides and lessons inside.", at: function () { return [ball(), $("b", planet()) || ball()]; }, round: 1, go: function (T) { return T.move(ball()); } },
    { on: "home", t: "Find anything", d: "Search every note, or ask a question and AI answers from them.", keep: 1, at: function () { var h = $("#hits"); return h && !h.hidden && h.children.length ? [$("#find")].concat([].slice.call(h.children)) : $("#find"); }, go: function (T) {
      var q = $("#q"), w = S.word || "", i = 0; if (!w) return T.move($("#find"));
      return T.tap($("#find"), true).then(function () { q.focus({ preventScroll: true }); return (function type() { if (i >= w.length) return; q.value = w.slice(0, ++i); q.dispatchEvent(new Event("input", { bubbles: true })); return T.wait(110).then(type); })(); });
    } },
    { on: "home", t: "Start something", d: "A note, a canvas or slides. The rest of the templates are under More.", at: function () { return $(".hm-pad") ? [$(".hm-pad"), $(".hm-k").parentElement] : $(".hm-k") && $(".hm-k").parentElement; }, go: function (T) { var b = $("button.hm-k"); return b && T.tap(b); },
      out: function (T) { clean(); return T.wait(150).then(function () { return T.tap(ball(), true); }).then(function () { location.href = "/notes?" + (S.note ? "note=" + encodeURIComponent(S.note) : "project=" + encodeURIComponent(S.project || "home")); }); } },
    { on: "notes", t: "Inside a project", d: "Everything in it is in this list, in folders. Drag things to move them.", side: 1, at: function () { return $("#side"); } },
    { on: "notes", t: "Templates", d: "Start from an empty page, or from lecture notes, a weekly plan and more.", side: 1, at: function () { return $(".pop .menu") || $('#tree-head [data-th="new"]'); }, go: function (T) { return T.tap($('#tree-head [data-th="new"]')); } },
    { on: "notes", t: "The toolbar", d: "Text, lists, tables, equations, diagrams and pictures. Or type / in a note.", at: function () { return $("#toolbar"); }, go: function (T) { return T.move($('#toolbar [data-cmd="bold"]')).then(function () { return T.move($('#toolbar [data-cmd="math"]') || $("#toolbar").lastElementChild); }); } },
    { on: "notes", t: "AI", d: "It can fix, summarise, translate or quiz you on the note you have open.", at: function () { return $("#ai").hidden ? $("#ai-btn") : $("#ai"); }, go: function (T) { return T.tap($("#ai-btn")); } },
    { on: "notes", t: "More tools", d: "Presenting, a timer, music and your phone. Sharing, history and export are here too.", at: function () { return $(".pop .menu") || $("#more-btn"); }, go: function (T) { return T.tap($("#more-btn")); } },
    { on: "notes", t: "Split view", d: "Another note, a file or a web page, next to the one you’re on.", when: function () { return !small(); }, at: function () { var p = $("#split"); return p && !p.hidden ? p : $(".pop .menu") || $("#more-btn"); }, go: function (T) {
      return T.tap($("#more-btn")).then(function () { return T.tap([].slice.call(document.querySelectorAll(".hub-tools button")).filter(function (b) { return /split/i.test(b.textContent); })[0], true); }).then(function () { kit.split(true); var o = S.canvas || S.lesson || S.deck; return o && T.wait(500).then(function () { return T.tap($("#split .sp-card"), true); }).then(function () { kit.beside(o); }); });
    } },
    { on: "notes", t: "Canvas", d: "One big space to draw and plan on, with tools of its own.", note: "canvas", at: function () { return $("#deck"); } },
    { on: "notes", t: "Lessons", d: "Turn a PDF into chapters, things to try and quizzes.", note: "lesson", at: function () { return $("#deck"); } },
    { on: "notes", t: "Presenting", d: "A note or a presentation, full screen. Space goes to the next slide.", note: "deck", at: function () { return $(".psk[open]") || $(".ps") || $('.dck [data-d="go"]') || $("#more-btn"); }, go: function (T) {
      if (!S.deck) return T.tap($("#more-btn")).then(function () { return T.tap($(".hub-tools button")); });
      return T.until(function () { return seen($('.dck [data-d="go"]')); }).then(function () { return T.wait(400); }).then(function () { return T.tap($('.dck [data-d="go"]')); }).then(function () { return T.until(function () { return $(".ps"); }); }).then(function () { return T.wait(1800); }).then(function () { HubPresent.act("next"); return T.wait(1800); }).then(function () { HubPresent.act("next"); });
    } },
    { on: "notes", t: "That’s it", d: "The rest you’ll find as you go. This tour stays in Settings, under About.", last: 1, at: function () { return null; } }
  ];
  function fits(s) { return (!s.when || s.when()) && (!s.note || s.note === "deck" || S[s.note]); }
  function list() { return STEPS.filter(fits); }

  /* ---------- the pointer ---------- */
  function Turn(my) {
    var T = {}, live = function () { if (my !== turn) throw STOP; };
    T.wait = function (ms) { return new Promise(function (ok, no) { setTimeout(function () { my === turn ? ok() : no(STOP); }, calm ? Math.min(ms, 200) : ms); }); };
    T.until = function (f, ms) { var end = Date.now() + (ms || 5000); return new Promise(function (ok, no) { (function look() { if (my !== turn) return no(STOP); var r = f(); if (r || Date.now() > end) return ok(r); setTimeout(look, 60); })(); }); };
    T.move = function (e) { live(); if (!seen(e)) return Promise.resolve(); var r = e.getBoundingClientRect(), x = r.left + Math.min(r.width / 2, 260), y = r.top + Math.min(r.height / 2, 200), was = hand.classList.contains("on"); if (!was) { hand.style.transition = "none"; hand.style.translate = innerWidth / 2 + "px " + innerHeight * .7 + "px"; void hand.offsetWidth; hand.style.transition = ""; } hand.classList.add("on"); hand.style.translate = x + "px " + y + "px"; return T.wait(720); };
    /* only: the pointer does it, and the step itself does the rest */
    T.tap = function (e, only) { if (!seen(e)) { if (!only && e) e.click(); return T.wait(100); } return T.move(e).then(function () { live(); hand.classList.remove("tap"); void hand.offsetWidth; hand.classList.add("tap"); return T.wait(170); }).then(function () { if (!only && e.isConnected) e.click(); raise(); return T.wait(260); }); };
    /* a note, by its row in the list when that can be seen */
    T.open = function (id) {
      if (!id || kit.now() === id) return Promise.resolve(); var r = $('#tree [data-id="' + CSS.escape(id) + '"]'); if (r && !small()) r.scrollIntoView({ block: "nearest" });
      return (r && !small() && seen(r) ? T.tap(r, true) : Promise.resolve()).then(function () { live(); StudyHubNotes.open(id); return T.wait(500); });
    };
    return T;
  }
  var STOP = {};

  /* ---------- the picture: everything dark but what it is about ---------- */
  function raise() { /* over a dialog that has opened since: outside of one, nothing can be pressed */
    var d = [].slice.call(document.querySelectorAll("dialog:modal")).pop() || document.body; if (box.parentNode !== d) { if (box.matches(":popover-open")) box.hidePopover(); d.appendChild(box); } if (!box.matches(":popover-open")) box.showPopover();
  }
  function want() {
    var s = list()[at], e = s && s.at && s.at(); if (!e) return null; var L = (e.length != null && !e.tagName ? e : [e]).filter(seen); if (!L.length) return null;
    var b = L.reduce(function (o, x) { var r = x.getBoundingClientRect(); return { l: Math.min(o.l, r.left), t: Math.min(o.t, r.top), r: Math.max(o.r, r.right), b: Math.max(o.b, r.bottom) }; }, { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }), g = s.round ? 14 : 6;
    return { l: Math.max(4, b.l - g), t: Math.max(4, b.t - g), r: Math.min(innerWidth - 4, b.r + g), b: Math.min(innerHeight - 4, b.b + g) };
  }
  var spot = "";
  function frame() {
    raf = requestAnimationFrame(frame); var st = list()[at]; if (st && !st.keep && !box.contains(document.activeElement)) $(".gt-k", card).focus({ preventScroll: true }); /* a panel that has just loaded took the keys */
    var w = want(), cx = innerWidth / 2, cy = innerHeight / 2; hole.classList.toggle("none", !w); if (!w) w = { l: cx, r: cx, t: cy, b: cy };
    if (!H) H = w; var k = calm ? 1 : .2; H = { l: H.l + (w.l - H.l) * k, t: H.t + (w.t - H.t) * k, r: H.r + (w.r - H.r) * k, b: H.b + (w.b - H.b) * k };
    hole.style.transform = "translate(" + H.l + "px," + H.t + "px)"; hole.style.width = H.r - H.l + "px"; hole.style.height = H.b - H.t + "px";
    var now = [at, innerWidth, innerHeight, card.offsetHeight].concat([w.l, w.t, w.r, w.b].map(function (v) { return Math.round(v / 90); })).join(); if (now !== spot) { spot = now; place(w); }
  }
  /* the words go where there is room: beside it, under or over it, else in its corner */
  function place(w) {
    var W = card.offsetWidth, h = card.offsetHeight, g = 18, X = innerWidth, Y = innerHeight, x, y, mid = function (a, b, s, max) { return Math.max(12, Math.min(max - s - 12, (a + b) / 2 - s / 2)); };
    if (w.r - w.l < 2) { x = (X - W) / 2; y = (Y - h) / 2; } else if (X < 620) { x = (X - W) / 2; y = (w.t + w.b) / 2 > Y / 2 && w.t > h + 24 ? 12 : Y - h - 12; }
    else if (X - w.r > W + g + 12) { x = w.r + g; y = mid(w.t, w.b, h, Y); } else if (w.l > W + g + 12) { x = w.l - W - g; y = mid(w.t, w.b, h, Y); }
    else if (Y - w.b > h + g + 12) { y = w.b + g; x = mid(w.l, w.r, W, X); } else if (w.t > h + g + 12) { y = w.t - h - g; x = mid(w.l, w.r, W, X); } else { x = w.r - W - 28; y = w.b - h - 28; }
    card.style.translate = Math.round(x) + "px " + Math.round(y) + "px";
  }
  function build() {
    box = document.createElement("div"); box.className = "gt"; box.setAttribute("popover", "manual"); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Tour");
    box.innerHTML = '<div class="gt-hole"></div><div class="gt-card"><div class="gt-n"><i></i></div><div class="gt-w" aria-live="polite"><h3></h3><p></p></div><div class="gt-b"><button type="button" data-g="skip">Skip</button><span></span><button type="button" data-g="back">Back</button><button type="button" class="gt-k" data-g="next"><b></b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v5h16v-5"/></svg></button></div></div>' +
      '<svg class="gt-hand" viewBox="0 0 32 32" aria-hidden="true"><circle cx="5" cy="4" r="4"/><path d="M5 4l5.5 20 4-7.5 8-3.5z" transform="scale(1.1)"/></svg>';
    hole = $(".gt-hole", box); hand = $(".gt-hand", box); card = $(".gt-card", box);
  }
  /* the page underneath hears nothing of the mouse and the keys while the tour is on. What the tour clicks itself isn't trusted, and goes through */
  var MICE = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "contextmenu", "wheel", "touchstart", "touchmove"];
  function mouse(e) { if (!e.isTrusted) return; e.stopImmediatePropagation(); if (e.type === "wheel" || e.type === "touchmove" || e.type === "contextmenu" || e.type === "mousedown") e.preventDefault(); if (e.type !== "click") return; e.preventDefault(); var b = e.target.closest && e.target.closest("[data-g]"); if (b && box.contains(b)) press(b.dataset.g); }
  function keys(e) {
    if (!e.isTrusted || e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); if (/^F\d/.test(e.key)) return; e.preventDefault(); if (e.type !== "keydown" || e.repeat) return;
    var b = document.activeElement && document.activeElement.closest && document.activeElement.closest(".gt [data-g]");
    if (e.key === "Tab") { var L = [].slice.call(card.querySelectorAll("button:not([hidden])")); L[(L.indexOf(b) + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); return; }
    if (e.key === "Escape") press("skip"); else if (e.key === "ArrowLeft") press("back"); else if (e.key === "ArrowRight") press("next"); else if (e.key === " " || e.key === "Enter") press(b ? b.dataset.g : "next");
  }
  function hear(on) { var f = on ? "addEventListener" : "removeEventListener"; MICE.forEach(function (k) { window[f](k, mouse, { capture: true, passive: false }); }); window[f]("keydown", keys, true); window[f]("keyup", keys, true); }

  /* ---------- going on ---------- */
  function clean() { /* what the last step opened */
    if (HOME) { var q = $("#q"); if (q.value) { q.value = ""; q.dispatchEvent(new Event("input", { bubbles: true })); } q.blur(); document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return; }
    if (window.HubPresent && HubPresent.on()) HubPresent.act("x"); var d = $(".psk[open]"); if (d) { document.body.appendChild(box); d.close(); } kit.tidy(); document.getElementById("app").classList.remove("side-open");
  }
  function show(i) {
    var L = list(), s = L[i]; if (!s) return end(); var my = ++turn, T = Turn(my), back = i < at; at = i; S.at = STEPS.indexOf(s); write(); busy = false; clean(); raise(); hand.classList.remove("on", "tap");
    $("h3", card).textContent = s.t; $("p", card).textContent = s.d; $(".gt-n i", card).style.width = (i + 1) / L.length * 100 + "%"; $('[data-g="skip"]', card).hidden = !!s.last; var b = $('[data-g="back"]', card); b.hidden = !i || (!HOME && L[i - 1].on === "home"); $(".gt-k b", card).textContent = s.last ? "Done" : "Next";
    var w = $(".gt-w", card); w.style.animation = "none"; void w.offsetWidth; w.style.animation = ""; card.classList.toggle("last", !!s.last); $(".gt-k", card).focus({ preventScroll: true });
    (HOME ? T.wait(back ? 100 : 350) : T.open(S[s.note] || S.note).then(function () { if (s.side && small()) document.getElementById("app").classList.add("side-open"); return T.wait(250); })).then(function () { return s.go && s.go(T); })
      .then(function () { if (my !== turn) return; raise(); }).catch(function (e) { if (e !== STOP) console.warn("[tour]", e); });
  }
  function press(k) {
    if (k === "skip") return end(); if (busy) return; if (k === "back") { if (!$('[data-g="back"]', card).hidden) show(at - 1); return; }
    var L = list(), s = L[at]; if (!s || s.last) return end(); if (!s.out) return show(at + 1);
    busy = true; S.at = STEPS.indexOf(L[at + 1]); write(); var my = ++turn; s.out(Turn(my)).catch(function () { busy = false; });
  }
  function end() {
    turn++; hear(false); cancelAnimationFrame(raf); clean(); try { SS.removeItem(KEY); } catch (e) { /* storage blocked */ } HubTour.on = false;
    if (kit) { if (S.note && !S.made && kit.now() !== S.note) StudyHubNotes.open(S.note); kit.end(S); } box.classList.add("bye"); setTimeout(function () { box.remove(); }, calm ? 0 : 220);
  }
  function start(info) {
    if (HubTour.on) return; if (info) { S = info; at = -1; } HubTour.on = true;
    var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/features/tour/tour.css";
    css.onload = css.onerror = function () {
      if (HOME) { S.at = Math.min(S.at || 0, 2); choose(); } else { kit = StudyHubNotes.tour; if (!S.note) { S.note = kit.example(); S.made = S.note ? 1 : 0; } if (STEPS[S.at || 0].on === "home") S.at = 3; }
      write(); build(); hear(true); raise(); var L = list(); at = Math.max(0, L.indexOf(STEPS[S.at || 0])); var i = at; at = -1; raf = requestAnimationFrame(frame); show(i);
    }; document.head.appendChild(css);
  }
  window.HubTour = { start: start, on: false };
})();
