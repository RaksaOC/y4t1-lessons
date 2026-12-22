/* Home page: drag subject cards to reorder them, and pick how the cards are drawn.
   - Press and drag a card (on a phone: press and hold, then drag) to move it within its group. The other cards
     slide out of the way (FLIP animations) and the order is kept per group in localStorage "hub-order-<group id>".
   - The theme menu gets a row of icon tabs under the light/dark switch: Cards, Wide, Compact, Tiles, List.
     The choice is <html data-cards> and localStorage "hub-cards" (the page's head applies it before paint). */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EASE = "cubic-bezier(.2,.8,.2,1)";

  /* ---------------- order ---------------- */
  function idOf(card) { var a = card.querySelector("a.head"); return a ? a.getAttribute("href") : (card.textContent || "").trim().slice(0, 40); }
  function items(grid) { return [].filter.call(grid.children, function (c) { return c.classList.contains("subj"); }); }
  function keyOf(grid) { var g = grid.closest(".group"); return "hub-order-" + (g && g.id || "main"); }
  function save(grid) { try { localStorage.setItem(keyOf(grid), JSON.stringify(items(grid).map(idOf))); } catch (e) { /* storage blocked */ } }
  function restore(grid) {
    var ord = null; try { ord = JSON.parse(localStorage.getItem(keyOf(grid))); } catch (e) { /* bad value */ }
    if (!Array.isArray(ord)) return;
    var by = {}; items(grid).forEach(function (c) { by[idOf(c)] = c; });
    var placed = [];
    ord.forEach(function (k) { if (by[k]) { placed.push(by[k]); delete by[k]; } });
    placed.concat(items(grid).filter(function (c) { return placed.indexOf(c) < 0; })).forEach(function (c) { grid.appendChild(c); });
  }
  var grids = [].slice.call(document.querySelectorAll(".subjects"));
  grids.forEach(restore);

  /* ---------------- drag ---------------- */
  var D = null, suppress = false, raf = 0;
  function flip(grid, mutate) {
    var its = items(grid).filter(function (c) { return c !== D.card; });
    var first = its.map(function (c) { return c.getBoundingClientRect(); });
    its.forEach(function (c) { c.getAnimations().forEach(function (a) { a.cancel(); }); });
    mutate();
    if (reduce) return;
    its.forEach(function (c, i) {
      var l = c.getBoundingClientRect(), dx = first[i].left - l.left, dy = first[i].top - l.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      c.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 300, easing: EASE });
    });
  }
  /* keep the card's centre under the pointer, wherever the layout has put it */
  function follow() {
    var r = D.card.getBoundingClientRect();
    var lx = r.left + r.width / 2 - D.tx, ly = r.top + r.height / 2 - D.ty;
    D.tx = D.x - D.ox - lx; D.ty = D.y - D.oy - ly;
    D.card.style.translate = D.tx + "px " + D.ty + "px";
  }
  function hit() {
    var its = items(D.grid), over = null;
    for (var i = 0; i < its.length; i++) {
      var c = its[i]; if (c === D.card) continue;
      if (c.getAnimations().length) continue; /* still sliding: wait, or the two would swap back and forth */
      var r = c.getBoundingClientRect();
      if (D.x >= r.left && D.x <= r.right && D.y >= r.top && D.y <= r.bottom) { over = c; break; }
    }
    if (!over) return;
    var after = its.indexOf(over) > its.indexOf(D.card);
    flip(D.grid, function () { if (after) over.after(D.card); else over.before(D.card); });
    follow();
  }
  function loop() {
    raf = 0; if (!D || !D.on) return;
    var edge = 80, v = 0, h = innerHeight;
    if (D.y < edge) v = -Math.ceil((edge - D.y) / 5); else if (D.y > h - edge) v = Math.ceil((D.y - (h - edge)) / 5);
    if (v) { scrollBy(0, v); follow(); hit(); }
    raf = requestAnimationFrame(loop);
  }
  function start() {
    var r = D.card.getBoundingClientRect();
    D.on = true; D.tx = 0; D.ty = 0;
    D.ox = D.sx - (r.left + r.width / 2); D.oy = D.sy - (r.top + r.height / 2);
    D.card.classList.add("subj-lift"); root.classList.add("subj-dragging");
    if (D.touch && navigator.vibrate) navigator.vibrate(8);
    follow(); if (!raf) raf = requestAnimationFrame(loop);
  }
  function cancel() { if (D) clearTimeout(D.timer); D = null; }
  function end() {
    if (!D) return;
    clearTimeout(D.timer);
    var d = D; D = null;
    if (!d.on) return;
    suppress = true; setTimeout(function () { suppress = false; }, 80);
    var from = d.card.style.translate;
    d.card.style.translate = "";
    d.card.classList.remove("subj-lift"); root.classList.remove("subj-dragging");
    if (!reduce && from) d.card.animate([{ translate: from }, { translate: "0px 0px" }], { duration: 260, easing: EASE });
    save(d.grid);
  }
  document.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || D) return;
    var card = e.target.closest && e.target.closest(".subjects > .subj"); if (!card) return;
    D = { card: card, grid: card.parentNode, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, pid: e.pointerId, on: false, touch: e.pointerType !== "mouse", tx: 0, ty: 0 };
    if (D.touch) D.timer = setTimeout(function () { if (D && !D.on) start(); }, 320);
  });
  addEventListener("pointermove", function (e) {
    if (!D || e.pointerId !== D.pid) return;
    D.x = e.clientX; D.y = e.clientY;
    if (!D.on) {
      var dist = Math.hypot(D.x - D.sx, D.y - D.sy);
      if (D.touch) { if (dist > 10) cancel(); } else if (dist > 6) start();
      return;
    }
    e.preventDefault(); follow(); hit();
  }, { passive: false });
  addEventListener("pointerup", end);
  addEventListener("pointercancel", function () { if (D && D.on) end(); else cancel(); });
  addEventListener("blur", function () { if (D && D.on) end(); else cancel(); });
  addEventListener("touchmove", function (e) { if (D && D.on) e.preventDefault(); }, { passive: false });
  document.addEventListener("contextmenu", function (e) { if (D && D.touch) e.preventDefault(); });
  document.addEventListener("dragstart", function (e) { if (e.target.closest && e.target.closest(".subjects")) e.preventDefault(); });
  document.addEventListener("click", function (e) { if (suppress) { e.preventDefault(); e.stopPropagation(); suppress = false; } }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && D && D.on) end(); });

  /* ---------------- card style tabs, in the theme menu ---------------- */
  var SVG = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; };
  var STYLES = [
    ["", "Cards", SVG('<rect x="3.5" y="3.5" width="7.5" height="17" rx="1.6"/><rect x="13" y="3.5" width="7.5" height="17" rx="1.6"/><path d="M3.5 10h7.5M13 10h7.5"/>')],
    ["wide", "Wide", SVG('<rect x="3.5" y="4" width="17" height="7" rx="1.6"/><rect x="3.5" y="13" width="17" height="7" rx="1.6"/><path d="M11 4v7M11 13v7"/>')],
    ["compact", "Compact", SVG('<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.6"/>')],
    ["tiles", "Tiles", SVG('<rect x="3" y="5" width="4.6" height="5.5" rx="1"/><rect x="9.7" y="5" width="4.6" height="5.5" rx="1"/><rect x="16.4" y="5" width="4.6" height="5.5" rx="1"/><rect x="3" y="13.5" width="4.6" height="5.5" rx="1"/><rect x="9.7" y="13.5" width="4.6" height="5.5" rx="1"/><rect x="16.4" y="13.5" width="4.6" height="5.5" rx="1"/>')],
    ["list", "List", SVG('<path d="M9 6.5h11.5M9 12h11.5M9 17.5h11.5"/><rect x="3.5" y="5" width="3" height="3" rx=".8"/><rect x="3.5" y="10.5" width="3" height="3" rx=".8"/><rect x="3.5" y="16" width="3" height="3" rx=".8"/>')]
  ];
  function setStyle(v, btns) {
    /* animate the change: every card slides from where it was to where the new layout puts it */
    var cards = [].slice.call(document.querySelectorAll(".subjects > .subj"));
    var first = cards.map(function (c) { return c.getBoundingClientRect(); });
    if (v) root.setAttribute("data-cards", v); else root.removeAttribute("data-cards");
    try { if (v) localStorage.setItem("hub-cards", v); else localStorage.removeItem("hub-cards"); } catch (e) { /* storage blocked */ }
    btns.forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-v") === v ? "true" : "false"); });
    if (reduce) return;
    cards.forEach(function (c, i) {
      var l = c.getBoundingClientRect(), f = first[i];
      if (!l.width || !f.width) return;
      c.animate([{ transformOrigin: "0 0", transform: "translate(" + (f.left - l.left) + "px," + (f.top - l.top) + "px)", opacity: .6 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], { duration: 340, easing: EASE });
    });
  }
  function tabs() {
    var list = document.getElementById("look-list"), mode = list && list.querySelector(".look-mode");
    if (!mode || mode.querySelector(".cards-tabs")) return !!mode;
    var box = document.createElement("div"); box.className = "cards-tabs"; box.setAttribute("role", "radiogroup"); box.setAttribute("aria-label", "Card style");
    var now = root.getAttribute("data-cards") || "";
    var btns = STYLES.map(function (s) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("data-v", s[0]);
      b.setAttribute("aria-label", s[1] + " cards"); b.title = s[1]; b.innerHTML = s[2];
      b.setAttribute("aria-checked", s[0] === now ? "true" : "false");
      box.appendChild(b); return b;
    });
    box.addEventListener("click", function (e) { var b = e.target.closest("button[data-v]"); if (b) setStyle(b.getAttribute("data-v"), btns); });
    box.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      var i = btns.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); var n = btns[(i + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length]; n.focus(); n.click();
    });
    mode.appendChild(box);
    return true;
  }
  if (!tabs()) {
    var go = function () { if (tabs()) return; var n = 0, iv = setInterval(function () { if (tabs() || ++n > 40) clearInterval(iv); }, 100); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  }
})();

/* The bar: the title shows the theme's live icon (themes.js keeps link[data-live] in step with the theme),
   and the notes button sits just left of the random-quiz button. */
(function () {
  function syncIcon() {
    var ln = document.querySelector('link[rel~="icon"][data-live]') || document.querySelector('link[rel~="icon"]');
    var im = document.querySelector(".sb-ico");
    if (ln && im && im.getAttribute("src") !== ln.href) im.setAttribute("src", ln.href);
  }
  function placeNotes() {
    var n = document.querySelector(".slidebar .notes-btn"), q = document.querySelector(".slidebar .rq-btn");
    if (n && q && n.nextElementSibling !== q) q.before(n);
  }
  function tick() { syncIcon(); placeNotes(); }
  tick();
  if (window.MutationObserver) {
    new MutationObserver(tick).observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
    var bar = document.querySelector(".slidebar");
    if (bar) new MutationObserver(placeNotes).observe(bar, { childList: true, subtree: true });
  }
  document.addEventListener("DOMContentLoaded", tick);
  window.addEventListener("load", tick);
})();
