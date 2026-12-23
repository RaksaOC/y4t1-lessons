/* The lesson sidebar: its floating menus, and its width (at the bottom).
   Menus (Theme, Download, Voices) open as a floating dropdown beside the sidebar,
   instead of opening inside it and pushing everything down. The menus stay where their own scripts
   put them (so their clicks and outside-click closing still work); this only places them on screen. */
(function () {
  "use strict";
  var toc = document.getElementById("toc-nav"); if (!toc) return;
  var SEL = "#look-list, .dl-menu, .tts-vmenu";
  function anchorOf(m) {
    if (m.id === "look-list") return document.getElementById("look-btn");
    var box = m.closest(".dl, .tts-launch, .look") || m.parentNode;
    return box.querySelector(".dl-btn, .tts-vbtn, .look-btn") || box;
  }
  function open(m) { return !m.hidden && m.isConnected && toc.contains(m); }
  function place(m) {
    var a = anchorOf(m); if (!a) return;
    m.classList.add("side-float");
    var ar = a.getBoundingClientRect(), tr = toc.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
    m.style.width = w + "px"; m.style.maxHeight = (innerHeight - 16) + "px";
    var x, y, beside = tr.right + w + 12 <= innerWidth && tr.width < innerWidth * 0.8;
    if (beside) { x = tr.right + 8; y = ar.top; } else { x = Math.max(8, Math.min(ar.left, innerWidth - w - 8)); y = ar.bottom + 6; }
    m.style.left = x + "px"; m.style.top = y + "px";
    var h = m.offsetHeight; if (y + h > innerHeight - 8) y = Math.max(8, (beside ? innerHeight - h : ar.top - h - 6) - 8);
    m.style.top = y + "px";
    /* a theme with a blur or transform on the sidebar makes "fixed" relative to it: correct for that */
    var r = m.getBoundingClientRect(); if (Math.abs(r.left - x) > 1 || Math.abs(r.top - y) > 1) { m.style.left = (2 * x - r.left) + "px"; m.style.top = (2 * y - r.top) + "px"; }
  }
  function sweep() {
    [].forEach.call(document.querySelectorAll(SEL), function (m) { if (open(m)) place(m); else m.classList.remove("side-float"); });
  }
  /* opening one closes the others */
  document.addEventListener("pointerdown", function (e) {
    var mine = e.target.closest && e.target.closest("#look-btn, .dl-btn, .tts-vbtn"); if (!mine || !toc.contains(mine)) return;
    [].forEach.call(document.querySelectorAll(SEL), function (m) { var a = anchorOf(m); if (open(m) && a && a !== mine) a.click(); });
  }, true);
  var raf = 0; function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; sweep(); }); }
  new MutationObserver(soon).observe(toc, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", soon); addEventListener("scroll", soon, { passive: true, capture: true });
  var css = document.createElement("style");
  css.textContent = ".side-float{position:fixed!important;z-index:300!important;margin:0!important;right:auto!important;bottom:auto!important;overflow-y:auto;box-sizing:border-box;" +
    "background:var(--bg);border:1.5px solid var(--box,var(--line,#888));border-radius:min(var(--r-card,12px),14px);box-shadow:0 16px 44px rgba(0,0,0,.32);padding:6px}" +
    ".side-float.look-list{max-height:none}.tts-vmenu.side-float .look-list{max-height:min(60vh,520px);margin-top:4px}";
  document.head.appendChild(css);
})();

/* The sidebar's width: drag the invisible line beside it. Narrow enough and it closes; the button in the corner brings it back. On a small screen
   (or in split view) the line sits on the edge of the menu that slides in. Kept on this device: localStorage "sync:toc" { w, d: width of the sliding one, shut }. */
(function () {
  "use strict";
  var toc = document.getElementById("toc-nav"), shell = toc && toc.closest(".shell"); if (!shell) return;
  var KEY = "sync:toc", S = {}, root = document.documentElement, slim = matchMedia("(max-width:960px)"); try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var keep = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var css = document.createElement("style");
  css.textContent = ".toc-rz{touch-action:none;cursor:col-resize;z-index:41}.toc-show{position:fixed;left:14px;top:14px;z-index:39;width:42px;height:42px;display:none;place-items:center;padding:0;border:1px solid var(--line,#888);border-radius:min(var(--r-btn,0px),14px);background:var(--bg);color:var(--ink);cursor:pointer}.toc-show:hover{background:var(--surface-2)}.toc-show svg{width:19px;height:19px}" +
    "@media (min-width:961px){.shell{position:relative;grid-template-columns:var(--toc-w,230px) minmax(0,1fr)!important;max-width:calc(950px + var(--toc-w,230px))!important}.toc-rz{position:absolute;top:0;bottom:0;left:calc(var(--toc-w,230px) + 14px);width:18px}.toc-off .shell{grid-template-columns:minmax(0,1fr)!important;max-width:900px!important}.toc-off .toc,.toc-off .toc-rz{display:none}.toc-off .toc-show{display:grid}}" +
    "@media (max-width:960px){.toc{width:var(--toc-d,min(86vw,360px))!important}.toc-rz{display:none;position:fixed;top:0;bottom:0;left:calc(var(--toc-d,min(86vw,360px)) - 7px);width:14px}.nav-open .toc-rz{display:block}}body.toc-drag,body.toc-drag *{cursor:col-resize!important;user-select:none!important;-webkit-user-select:none!important}body.toc-drag iframe{pointer-events:none}@media print{.toc-rz,.toc-show{display:none!important}}";
  document.head.appendChild(css);
  var rz = document.createElement("div"), show = document.createElement("button"); rz.className = "toc-rz"; rz.setAttribute("aria-hidden", "true"); shell.appendChild(rz);
  show.type = "button"; show.className = "toc-show"; show.title = "Show the sidebar"; show.setAttribute("aria-label", "Show the sidebar"); show.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.500" width="17" height="15" rx="2.500"/><path d="M9.500 4.500v15"/></svg>'.replace(/\.(\d)00/g, ".$1"); document.body.appendChild(show);
  function apply() { if (S.w) root.style.setProperty("--toc-w", S.w + "px"); else root.style.removeProperty("--toc-w"); if (S.d) root.style.setProperty("--toc-d", "min(94vw," + S.d + "px)"); else root.style.removeProperty("--toc-d"); root.classList.toggle("toc-off", !!S.shut); }
  /* the lesson gets wider or narrower: stay at the same place in it */
  function hold(fn) { var a = null, y = 0; if (!slim.matches && scrollY > 40) { a = document.elementFromPoint(innerWidth / 2, 120); a = a && a.closest("main p,main h2,main h3,main li,main figure,main table"); if (a) y = a.getBoundingClientRect().top; } fn(); if (a) scrollBy({ top: a.getBoundingClientRect().top - y, behavior: "instant" }); }
  apply(); show.addEventListener("click", function () { hold(function () { S.shut = 0; if (S.w < 190) S.w = 0; keep(); apply(); }); });
  rz.addEventListener("dblclick", function () { hold(function () { if (slim.matches) S.d = 0; else S.w = 0; keep(); apply(); }); });
  rz.addEventListener("pointerdown", function (e) {
    if (e.button) return; e.preventDefault(); var small = slim.matches, k = small ? "d" : "w", x0 = e.clientX, w0 = toc.getBoundingClientRect().width, was = S[k], raw = w0, done = false; rz.setPointerCapture(e.pointerId); document.body.classList.add("toc-drag");
    /* the page is centred: with room to spare at the sides, the line moves half as far as the sidebar grows */
    var bs = getComputedStyle(document.body), room = document.body.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight), off = e.clientX - toc.getBoundingClientRect().right;
    var mv = function (ev) { if (done) return; raw = small ? w0 + ev.clientX - x0 : toc.getBoundingClientRect().width + (ev.clientX - off - toc.getBoundingClientRect().right) * (shell.getBoundingClientRect().width < room - 1 ? 2 : 1); if (raw < 140) { done = true; S[k] = was; end(); hold(function () { if (small) document.getElementById("toc-scrim").click(); else S.shut = 1; keep(); apply(); }); return; } S[k] = Math.round(lim(raw, small ? 220 : 190, small ? innerWidth * 0.94 : Math.min(480, innerWidth * 0.42))); hold(apply); };
    var end = function () { rz.removeEventListener("pointermove", mv); rz.removeEventListener("pointerup", end); rz.removeEventListener("pointercancel", end); document.body.classList.remove("toc-drag"); keep(); dispatchEvent(new Event("resize")); }; rz.addEventListener("pointermove", mv); rz.addEventListener("pointerup", end); rz.addEventListener("pointercancel", end);
  });
})();
