/* Keys and layout for the whole page */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, DPFX = App.DPFX, FK = App.FK, HOMEK = App.HOMEK, MAC = App.MAC, PFX = App.PFX, U = App.U, UIK = App.UIK, app = App.app, beside = App.beside,
      captureAiRange = App.captureAiRange, closePops = App.closePops, dropNote = App.dropNote, hideBubble = App.hideBubble, insertMath = App.insertMath,
      isBlank = App.isBlank, isLesson = App.isLesson, loadFolders = App.loadFolders, newNote = App.newNote, openFind = App.openFind,
      paintMeta = App.paintMeta, persist = App.persist, printNote = App.printNote, renderSide = App.renderSide, save = App.save, saveU = App.saveU,
      serialize = App.serialize, showKeys = App.showKeys, small = App.small, titleEl = App.titleEl, toast = App.toast, toggleFocus = App.toggleFocus,
      toggleOff = App.toggleOff, togglePane = App.togglePane;
  /* for the other files */
  App.toggleSide = toggleSide;

  document.addEventListener("keydown", function (e) {
    var mod = e.metaKey || e.ctrlKey, lk = (e.key || "").toLowerCase();
    if (e.target && e.target.closest && e.target.closest(".fv-edit") && !(mod && (lk === "j" || e.key === "\\"))) return;
    if (e.key === "Escape" && App.pops.length && !App.slash) {
      var top = App.pops[App.pops.length - 1], anc = top._anchor;
      if (top === App.bubble) hideBubble(); else { toggleOff(anc) || closePops(); if (anc && anc.focus && !anc.closest(".ed")) anc.focus({ preventScroll: true }); }
      e.preventDefault(); return;
    }
    if (mod && lk === "f" && !e.shiftKey && App.cur) { e.preventDefault(); if (isLesson()) return LessonStudio.run({ k: "search" }); openFind(); return; }
    if (mod && lk === "h" && !e.shiftKey && !MAC && App.cur) { e.preventDefault(); openFind(true); return; }
    if (mod && lk === "j") { e.preventDefault(); captureAiRange(); togglePane("ai"); return; }
    if (mod && lk === "p" && !e.shiftKey && App.cur) { e.preventDefault(); printNote(); return; }
    if (mod && lk === "s") { e.preventDefault(); App.dirty = true; save(); toast("Saved"); return; }
    if (mod && e.key === "\\") { e.preventDefault(); toggleSide(); return; }
    if (mod && e.key === "/") { e.preventDefault(); showKeys(); return; }
    if (mod && e.shiftKey && (e.key === "." || e.key === ">")) { e.preventDefault(); toggleFocus(); return; }
    if (e.altKey && !mod && e.code === "Equal" && App.cur && !App.cur.trashed && App.ed.contains(document.activeElement)) { e.preventDefault(); insertMath(); return; }
    if (e.altKey && !mod && e.code === "KeyN") { e.preventDefault(); newNote("blank"); return; }
    if (e.key === "Escape") { if (app.classList.contains("focus") && !App.pops.length && !App.slash) { app.classList.remove("focus"); return; } if (small() && app.classList.contains("side-open")) app.classList.remove("side-open"); }
  });
  function toggleSide() {
    if (small()) { app.classList.toggle("side-open"); return; }
    U.side = !U.side; app.classList.toggle("no-side", !U.side); saveU();
  }
  $("#side-btn").addEventListener("click", toggleSide);
  $("#scrim").addEventListener("click", function () { app.classList.remove("side-open"); });
  window.addEventListener("beforeunload", function () { HubDeck.flush(); save(); if (App.cur && isBlank(App.cur) && !beside(App.cur.id)) dropNote(App.cur.id); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { HubDeck.flush(); save(); } });
  /* another tab changed notes */
  window.addEventListener("storage", function (e) {
    if (App.PANE && e.key === UIK) return;
    if (e.key === UIK && e.newValue) { var o = null; try { o = JSON.parse(e.newValue); } catch (x) {} if (o) if ("split" in o) App.layoutMine = false; ["split", "panes", "splitW", "recent", "recentOpen", "aiView", "aiFloat", "ls", "lh"].forEach(function (k) { if (k in o) U[k] = o[k]; }); return; }
    if (e.key === FK || e.key === HOMEK) { loadFolders(); renderSide(); paintMeta(); return; }
    if (App.cur && e.key === DPFX + App.cur.id && e.newValue) return App.deckArrived();
    if (!e.key || e.key.indexOf(PFX) !== 0) return;
    var id = e.key.slice(PFX.length);
    if (e.newValue === null) return App.arrived(id, null);
    var v = e.newValue; if (App.cur && App.cur.id === id && App.dirty) { var mine = Object.assign({}, App.cur, { html: serialize(), title: titleEl.value.replace(/\s+/g, " ").trim(), updated: Date.now() }); v = NoteMerge.note(JSON.stringify(App.cur), JSON.stringify(mine), v); }
    App.arrived(id, v); if (v !== e.newValue && App.N[id]) persist(App.N[id]);
  });
});
