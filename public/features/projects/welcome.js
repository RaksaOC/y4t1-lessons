/* The first visit: hello, light or dark, and then the guided tour (features/tour/tour.js), which can be left out. Space goes on, like everywhere.
   Someone new has the key hub-welcome in their account ({ project, note }, see src/server/notes/first-project.ts); it is taken away at the end, so it is shown once.
   A guest with nothing here yet gets the same. hub-welcomed: 1 says it was seen. */
(function () {
  "use strict";
  var LS = window.localStorage, KEY = "hub-welcome", SEEN = "hub-welcomed", calm = matchMedia("(prefers-reduced-motion:reduce)").matches, box = null;
  function jget(k, d) { try { var v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function empty() { if (jget("hub-notes-folders", []).length) return false; for (var i = 0; i < LS.length; i++) if (LS.key(i).indexOf("hub-note-") === 0) return false; return true; }
  function start() {
    if (box || window.HubTour || (window.StudyHubSync && StudyHubSync.first())) return; var mine = jget(KEY, null), user = jget("sync:user", null);
    if (user && mine) open(mine, user); else if (!user && !jget(SEEN, 0) && empty()) open(null, null);
  }
  function open(mine, user) {
    var name = user ? String(user.name || "").trim().split(/[\s@]+/)[0] : "", at = 0, cv = null, model = window.HubHelmet && HubHelmet.model(), px = 0, py = 0, ex = 0, ey = 0, yaw = 1.5, last = 0, t0 = 0, raf = 0, glad = 0;
    var steps = [
      { h: name ? "Hi, " + name + "." : "Hi there.", p: "Write it, draw it, present it, learn it. All in one place.", go: "Show me" },
      { h: "Light or dark?", p: "You can change this any time.", body: '<div class="wl-mode">' + [["light", "Light"], ["dark", "Dark"], ["", "Same as my device"]].map(function (m) { return '<button type="button" data-m="' + m[0] + '" aria-pressed="false"><i class="' + (m[0] || "auto") + '" aria-hidden="true"><u></u><u></u><u></u></i><span>' + m[1] + "</span></button>"; }).join("") + "</div>", go: "Next" },
      { h: "Look around?", p: "A quick tour of the main things. You only watch, and you can stop it any time.", go: "Take the tour", end: function () { shut(); tour(mine); }, no: "Skip the tour" }];
    box = document.createElement("dialog"); box.className = "wl"; box.setAttribute("aria-labelledby", "wl-h");
    box.innerHTML = '<div class="wl-art" aria-hidden="true"><div class="wl-ring"></div><div class="wl-helm"><img src="logo.svg" alt=""></div></div>' +
      '<div class="wl-side"><div class="wl-in"><h2 id="wl-h" tabindex="-1"></h2><p class="wl-p"></p><div class="wl-b"></div><div class="wl-go"><button type="button" class="btn primary" id="wl-go"><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h16v-5"/></svg></button><button type="button" class="btn" id="wl-no" hidden></button></div></div>' +
      '<div class="wl-dots">' + steps.map(function (s, i) { return '<button type="button" data-at="' + i + '" aria-label="Step ' + (i + 1) + '"></button>'; }).join("") + '</div></div><button type="button" class="wl-x">Skip</button>';
    document.body.appendChild(box); var Q = function (q) { return box.querySelector(q); }, helm = Q(".wl-helm");
    function mode() { box.classList.toggle("lite", !(window.HubLooks && HubLooks.dark())); var m = window.HubLooks ? HubLooks.mode() : ""; [].forEach.call(box.querySelectorAll("[data-m]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.m === m)); }); }
    function paint(i) {
      at = i; var s = steps[i]; box.dataset.at = i; Q("#wl-h").textContent = s.h; Q(".wl-p").textContent = s.p; Q(".wl-p").hidden = !s.p; Q(".wl-b").innerHTML = s.body || ""; Q("#wl-go span").textContent = s.go; Q("#wl-no").hidden = !s.no; Q("#wl-no").textContent = s.no || "";
      [].forEach.call(box.querySelectorAll("[data-at]"), function (b, k) { if (b !== box) b.classList.toggle("on", k <= i); }); var inn = Q(".wl-in"); inn.style.animation = "none"; void inn.offsetWidth; inn.style.animation = "";
      if (i === 1) mode(); glad = i === 1 ? 0 : 1.6; if (!calm) yaw += i ? .9 : 0; Q("#wl-go").focus({ preventScroll: true });
    }
    function done() { cancelAnimationFrame(raf); try { LS.setItem(SEEN, "1"); LS.removeItem(KEY); } catch (e) { /* storage blocked */ } }
    function shut() { done(); box.classList.add("bye"); setTimeout(function () { box.close(); box.remove(); }, calm ? 0 : 260); }
    function next() { if (at < steps.length - 1) return paint(at + 1); steps[at].end(); }
    box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.id === "wl-go") return next(); if (b.id === "wl-no" || b.classList.contains("wl-x")) return shut(); if (b.dataset.at) return paint(+b.dataset.at); if (b.dataset.m != null && window.HubLooks) { HubLooks.setMode(b.dataset.m); dispatchEvent(new Event("qc-theme")); mode(); } });
    box.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "ArrowRight") { e.preventDefault(); if (at < steps.length - 1) paint(at + 1); } else if (e.key === "ArrowLeft" && at) { e.preventDefault(); paint(at - 1); } });
    box.addEventListener("cancel", function (e) { e.preventDefault(); shut(); }); box.addEventListener("pointermove", function (e) { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; });
    /* the mascot looks where the pointer is, and is glad at the start and the end */
    function tick(t) {
      raf = requestAnimationFrame(tick); if (t - last < 30) return; var d = Math.min(.1, (t - last) / 1000); last = t; if (!t0) t0 = t; var s = (t - t0) / 1000, r = helm.clientWidth * Math.min(2, devicePixelRatio || 1), b = (s % 4.1) / .17; glad = Math.max(0, glad - d); yaw *= Math.exp(-d * 3.2); ex += (px * .24 - ex) * d * 7; ey += (-py * .13 - ey) * d * 7;
      var c = model(Math.ceil(r / 32) * 32, yaw + (calm ? 0 : Math.sin(s * .55) * .1) + ex * 1.4, HubHelmet.REST, HubHelmet.LEAN + ex * .15, -ey, 1, !(window.HubLooks && HubLooks.dark()), { x: ex, y: ey, open: b < 1 && !calm ? Math.abs(b * 2 - 1) : 1, mood: glad > 0 ? 1 : 0 }); if (c && c !== cv) { cv = c; helm.replaceChildren(c); } if (calm && s > .3) cancelAnimationFrame(raf);
    }
    mode(); paint(0); box.showModal(); Q("#wl-go").focus({ preventScroll: true }); if (model) raf = requestAnimationFrame(tick);
  }
  /* the tour is a file of its own, fetched when it's asked for */
  function tour(mine) { var go = function () { HubTour.start(mine ? { project: mine.project } : {}); }; if (window.HubTour) return go(); var s = document.createElement("script"); s.src = "/features/tour/tour.js"; s.onload = go; document.head.appendChild(s); }
  /* from Settings, or a page loaded again half way */
  try { if (sessionStorage.getItem("hub-tour")) { LS.setItem(SEEN, "1"); addEventListener("load", function () { setTimeout(function () { tour(); }, 900); }); } } catch (e) { /* storage blocked */ }
  addEventListener("hub-first", function () { setTimeout(start, 350); }); if (document.readyState === "complete") setTimeout(start, 350); else addEventListener("load", function () { setTimeout(start, 350); });
  window.HubWelcome = { start: start };
})();
