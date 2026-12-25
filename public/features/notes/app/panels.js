/* The widths of the list and the AI panel */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, MOD = App.MOD, U = App.U, app = App.app, el = App.el, saveU = App.saveU, toast = App.toast;
  /* for the other files */
  App.aiResizer = aiResizer; App.applyWidths = applyWidths; App.clamp = clamp; App.holdNoSelect = holdNoSelect;

  function resizer(handle, read, write, min, max, dir, fold) {
    handle.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.classList.add("on"); document.body.classList.add("resizing");
      var x0 = e.clientX, w0 = read();
      var mv = function (ev) {
        var raw = w0 + (ev.clientX - x0) * dir;
        if (fold && raw < min - 70) { write(w0); upF(); holdNoSelect(); fold(); return; } /* dragged well past the smallest size: fold it away */
        handle.classList.toggle("fold", !!fold && raw < min - 20);
        write(clamp(raw, min, max));
      };
      var upF = function () { handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", upF); handle.removeEventListener("pointercancel", upF); handle.classList.remove("on"); handle.classList.remove("fold"); document.body.classList.remove("resizing"); saveU(); };
      handle.addEventListener("pointermove", mv); handle.addEventListener("pointerup", upF); handle.addEventListener("pointercancel", upF);
    });
    handle.addEventListener("dblclick", function () { write(null); saveU(); });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /* after a panel folds mid-drag the mouse is still down: don't let it select the page */
  function holdNoSelect() {
    document.body.classList.add("resizing");
    var stop = function (e) { e.preventDefault(); };
    document.addEventListener("selectstart", stop, true);
    document.addEventListener("pointerup", function () { document.removeEventListener("selectstart", stop, true); document.body.classList.remove("resizing"); var s0 = window.getSelection(); if (s0 && !App.rangeIn()) s0.removeAllRanges(); }, { once: true, capture: true });
  }
  function applyWidths() {
    if (U.sideW) app.style.setProperty("--side-w", U.sideW + "px"); else app.style.removeProperty("--side-w");
    var a = $("#ai"); if (a) a.style.width = U.aiW ? U.aiW + "px" : "";
  }
  resizer($("#rz-side"), function () { return $("#side").getBoundingClientRect().width; }, function (w) { U.sideW = w; applyWidths(); }, 220, 520, 1, function () { U.side = false; app.classList.add("no-side"); saveU(); toast("Sidebar hidden. Press " + MOD + "\\ to bring it back."); });
  function aiResizer() {
    var a = $("#ai"); if (!a || $(".rz-ai", a)) return;
    var h = el("div", "rz rz-ai"); h.setAttribute("aria-hidden", "true"); a.appendChild(h);
    resizer(h, function () { return a.getBoundingClientRect().width; }, function (w) { U.aiW = w; applyWidths(); }, 300, 720, -1, function () { App.togglePane("ai", false); });
  }
});
