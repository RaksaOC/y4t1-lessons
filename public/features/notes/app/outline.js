/* The outline: the headings of the note beside it */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, U = App.U, aiResizer = App.aiResizer, app = App.app, applyWidths = App.applyWidths, debounce = App.debounce, esc = App.esc,
      placeCaret = App.placeCaret, saveU = App.saveU, scroller = App.scroller, small = App.small;
  /* for the other files */
  App.renderOutline = renderOutline; App.setPane = setPane; App.sideTab = sideTab; App.syncTabs = syncTabs; App.togglePane = togglePane;

  var olEl = $("#ol");
  function renderOutline() {
    if (!U.outline || !App.cur) return;
    var hs = $$("h1,h2,h3", App.ed).filter(function (h) { return h.textContent.trim(); });
    olEl.innerHTML = hs.length ? hs.map(function (h, i) { return '<li><a href="#" class="l' + h.tagName[1] + '" data-h="' + i + '">' + esc(h.textContent.trim()) + "</a></li>"; }).join("") : '<li class="ol-empty">Headings you add show up here.</li>';
  }
  var outlineSoon = App.outlineSoon = debounce(renderOutline, 400);
  olEl.addEventListener("click", function (e) {
    var a = e.target.closest("[data-h]"); if (!a) return; e.preventDefault();
    var h = $$("h1,h2,h3", App.ed).filter(function (x) { return x.textContent.trim(); })[+a.getAttribute("data-h")];
    if (h) { scroller.scrollTo({ top: h.offsetTop - 20, behavior: "smooth" }); placeCaret(h, false); }
    if (small()) togglePane("outline", false);
  });
  scroller.addEventListener("scroll", debounce(function () {
    if (!U.outline) return;
    var hs = $$("h1,h2,h3", App.ed).filter(function (x) { return x.textContent.trim(); }), on = 0, top = scroller.getBoundingClientRect().top + 90;
    hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < top) on = i; });
    $$("a", olEl).forEach(function (a, i) { a.classList.toggle("on", i === on); });
  }, 80));
  function togglePane(which, v) {
    if (which === "ai" && App.overBoard()) return App.boardAi(v == null ? !app.classList.contains("ai-over") : v);
    setPane(which, v);
  }
  function setPane(which, v) {
    var pane = $("#" + which), btn = which === "ai" ? $("#ai-btn") : $("#ol-btn");
    if (v == null) { if (which === "ai" && app.classList.contains("ai-tab") && U.sideTab !== "ai") return sideTab("ai"); v = pane.hidden; }
    if (which === "ai" && v && ready) U.sideTab = "ai";
    if (v && small()) { var other = which === "ai" ? "outline" : "ai"; if (!$("#" + other).hidden) setPane(other, false); }
    pane.hidden = !v; btn.setAttribute("aria-pressed", v ? "true" : "false");
    if (which === "ai") { U.ai = v; if (v) { App.buildAi(); aiResizer(); applyWidths(); App.applyAiView(); App.paintScope(); } } else { U.outline = v; if (v) renderOutline(); }
    saveU(); if (which === "ai") syncTabs();
  }
  /* split view and a docked AI panel share one column, as two tabs. Only when both are open; the panels stay where they are in the page */
  var ready = false; setTimeout(function () { ready = true; }, 0);
  function syncTabs() {
    var on = !!U.split && !!$("#split") && !$("#ai").hidden && (U.aiView || "dock") === "dock" && !small(), ai = on && U.sideTab === "ai"; app.classList.toggle("ai-tab", on); app.classList.toggle("tab-ai", ai);
    $$("#split .sp-tabs button").forEach(function (b) { b.setAttribute("aria-selected", (b.getAttribute("data-sp") === "tab-ai") === ai); }); var x = $('#split .sp-top [data-sp="close"]'); if (x) { x.setAttribute("aria-label", ai ? "Close AI" : "Close split view"); x.setAttribute("data-tip", ai ? "Close AI" : "Close split view"); }
  }
  function sideTab(t) { U.sideTab = t; saveU(); syncTabs(); if (t === "ai") { App.paintScope(); var a = $("#ai-ask"); if (a) a.focus({ preventScroll: true }); } }
  addEventListener("resize", syncTabs);
  $("#ol-btn").addEventListener("click", function () { togglePane("outline"); });
  document.addEventListener("click", function (e) { var c = e.target.closest("[data-close]"); if (c) togglePane(c.getAttribute("data-close"), false); });
});
