/* Lesson sidebar menus (Theme, Download, Voices) open as a floating dropdown beside the sidebar,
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
