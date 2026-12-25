/* Find and replace in a note */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, closePops = App.closePops, hideBubble = App.hideBubble, ic = App.ic, isDeck = App.isDeck, onEdit = App.onEdit, plural = App.plural,
      rangeIn = App.rangeIn, scroller = App.scroller, sel = App.sel, toast = App.toast;
  /* for the other files */
  App.closeFind = closeFind; App.openFind = openFind; App.replaceAt = replaceAt;

  var findEl = $("#find"), F = { q: "", rep: "", cs: false, ms: [], i: 0 };
  var HAS_HL = !!(window.CSS && CSS.highlights && window.Highlight);
  function openFind(replace) {
    if (!App.cur || isDeck()) return;
    closePops(); hideBubble();
    if (findEl.hidden) {
      findEl.innerHTML = '<input id="f-q" placeholder="Find" aria-label="Find"><span class="cnt" id="f-n"></span>' +
        '<button type="button" class="tb-b" data-f="prev" title="Previous (Shift+Enter)" aria-label="Previous">' + ic("up") + '</button><button type="button" class="tb-b" data-f="next" title="Next (Enter)" aria-label="Next">' + ic("down") + "</button>" +
        '<button type="button" class="tb-b" data-f="case" title="Match case" aria-label="Match case">Aa</button><span class="tb-sep"></span>' +
        '<input id="f-r" placeholder="Replace with" aria-label="Replace with"><button type="button" class="tb-b" data-f="one">Replace</button><button type="button" class="tb-b" data-f="all">All</button>' +
        '<span class="tb-sp" style="flex:1"></span><button type="button" class="tb-b" data-f="close" title="Close (Esc)" aria-label="Close">' + ic("x") + "</button>";
      findEl.hidden = false;
    }
    var q = $("#f-q"), s = sel(), t = rangeIn() && !s.isCollapsed ? s.toString() : "";
    if (t && t.length < 80 && t.indexOf("\n") < 0) q.value = t;
    q.focus(); q.select(); runFind();
    if (replace) $("#f-r").focus();
  }
  function closeFind() { if (findEl.hidden) return; findEl.hidden = true; findEl.innerHTML = ""; if (HAS_HL) { CSS.highlights.delete("nf"); CSS.highlights.delete("nf-cur"); } }
  function runFind(keep) {
    var q = $("#f-q"); if (!q) return;
    F.q = q.value; F.ms = [];
    if (F.q) {
      var nodes = [], starts = [], text = "", w = document.createTreeWalker(App.ed, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { nodes.push(w.currentNode); starts.push(text.length); text += w.currentNode.nodeValue; }
      var hay = F.cs ? text : text.toLowerCase(), nd = F.cs ? F.q : F.q.toLowerCase(), at = hay.indexOf(nd);
      var pos = function (p) { var lo = 0, hi = nodes.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (starts[m] <= p) lo = m; else hi = m - 1; } return [nodes[lo], p - starts[lo]]; };
      while (at >= 0 && F.ms.length < 2000) { var a = pos(at), b = pos(at + nd.length); if (b[1] === 0 && b[0] !== a[0]) { var i2 = nodes.indexOf(b[0]) - 1; b = [nodes[i2], nodes[i2].nodeValue.length]; } var r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); F.ms.push(r); at = hay.indexOf(nd, at + Math.max(1, nd.length)); }
    }
    if (!keep) F.i = 0; F.i = Math.min(F.i, Math.max(0, F.ms.length - 1));
    paintFind(true);
  }
  function paintFind(scroll) {
    $("#f-n").textContent = F.q ? (F.ms.length ? (F.i + 1) + " of " + F.ms.length : "No results") : "";
    var cb = $('[data-f="case"]', findEl); if (cb) cb.classList.toggle("on", F.cs);
    if (HAS_HL) {
      CSS.highlights.set("nf", new Highlight(...F.ms));
      if (F.ms[F.i]) CSS.highlights.set("nf-cur", new Highlight(F.ms[F.i])); else CSS.highlights.delete("nf-cur");
    }
    var m = F.ms[F.i];
    if (m && scroll) { var rr = m.getBoundingClientRect(), sr = scroller.getBoundingClientRect(); if (rr.top < sr.top + 70 || rr.bottom > sr.bottom - 30) scroller.scrollTop += rr.top - sr.top - sr.height / 3; }
  }
  function replaceAt(m, rep) { App.ed.focus(); sel().removeAllRanges(); sel().addRange(m); if (rep) document.execCommand("insertText", false, rep); else document.execCommand("delete", false, null); }
  findEl.addEventListener("input", function (e) { if (e.target.id === "f-q") runFind(); });
  findEl.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeFind(); App.ed.focus(); return; }
    if (e.key === "Enter" && e.target.id === "f-q") { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    if (e.key === "Enter" && e.target.id === "f-r") { e.preventDefault(); findAct("one"); }
  });
  findEl.addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (b) findAct(b.getAttribute("data-f")); });
  function step(d) { if (!F.ms.length) return; F.i = (F.i + d + F.ms.length) % F.ms.length; paintFind(true); }
  function findAct(a) {
    if (a === "next") step(1); if (a === "prev") step(-1);
    if (a === "case") { F.cs = !F.cs; runFind(); }
    if (a === "close") { closeFind(); App.ed.focus(); }
    var rep = ($("#f-r") || {}).value || "";
    if (a === "one" && F.ms[F.i]) { replaceAt(F.ms[F.i], rep); onEdit(); runFind(true); $("#f-r").focus(); }
    if (a === "all" && F.ms.length) { var n = F.ms.length; for (var i = F.ms.length - 1; i >= 0; i--) replaceAt(F.ms[i], rep); onEdit(); runFind(); toast("Replaced " + plural(n, "match").replace("matchs", "matches")); }
  }
});
