/* Where notes are kept (localStorage), and what the page remembers about itself: App.U */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, DPFX = App.DPFX, HPFX = App.HPFX, LS = App.LS, PFX = App.PFX, UIK = App.UIK, app = App.app, jget = App.jget, jset = App.jset,
      textOf = App.textOf, toast = App.toast, uid = App.uid;
  /* for the other files */
  App.boardId = boardId; App.dropNote = dropNote; App.isBlank = isBlank; App.loadAll = loadAll; App.noteText = noteText; App.persist = persist;
  App.saveLayout = saveLayout; App.saveU = saveU; App.small = small; App.spellItems = spellItems; App.tidyNote = tidyNote; App.validNote = validNote;
  App.words = words;

  App.N = {};
  /* a canvas is a note whose one block is a board: search, links and agents see it as they see any note */
  function boardId(n) { var m = /class="emb" data-kind="board" data-board="([\w-]+)"/.exec(n.html); return m ? m[1] : ""; }
  function validNote(n) { return n && typeof n === "object" && typeof n.id === "string"; }
  function tidyNote(n) {
    n.title = String(n.title || ""); n.html = String(n.html || ""); n.tags = Array.isArray(n.tags) ? n.tags : [];
    n.created = +n.created || Date.now(); n.updated = +n.updated || n.created; n.trashed = +n.trashed || 0; n.subject = n.subject || ""; n.folder = n.folder || ""; return n;
  }
  function loadAll() {
    App.N = {};
    for (var i = 0; i < LS.length; i++) {
      var k = LS.key(i);
      if (!k || k.indexOf(PFX) !== 0) continue;
      var n = jget(k, null);
      if (!validNote(n)) continue;
      tidyNote(n);
      if (n.kind === "canvas" && !boardId(n)) { var bk = uid(); n.boards = {}; n.boards[bk] = n.canvas || null; n.html = '<div class="emb" data-kind="board" data-board="' + bk + '"></div>'; delete n.canvas; }
      if (n.boards && typeof n.boards !== "object") n.boards = {};
      App.N[n.id] = n;
    }
    /* trash keeps notes for 30 days */
    Object.keys(App.N).forEach(function (id) { if (App.N[id].trashed && Date.now() - App.N[id].trashed > 30 * 864e5) { dropNote(id); } });
  }
  function persist(n) {
    if (!jset(PFX + n.id, n)) { toast("Your browser is out of room. Delete some images or old notes, or download a backup."); return false; }
    return true;
  }
  function dropNote(id) { LS.removeItem(PFX + id); LS.removeItem(HPFX + id); LS.removeItem(DPFX + id); if (App.N[id] && App.N[id].kind === "lesson") LessonStore.drop(id); if (App.N[id] && App.N[id].kind === "tasks") TaskStore.drop(id); delete App.N[id]; delete txtCache[id]; }
  var txtCache = {};
  function noteText(n) { var c = txtCache[n.id]; if (c && c.u === n.updated && c.h === n.html.length) return c.t; var t = n.kind === "canvas" && n.boards && n.boards[boardId(n)] ? NoteCanvas.textOf(n.boards[boardId(n)]) : textOf(n.html); txtCache[n.id] = { u: n.updated, h: n.html.length, t: t }; return t; }
  function isBlank(n) { if (n && n.kind === "canvas") { var b = (n.boards || {})[boardId(n)]; return !n.title.trim() && !(b && b.items && b.items.length); } return n && n.kind !== "lesson" && !n.title.trim() && !noteText(n) && !/<(img|table|hr)\b|class="emb"/i.test(n.html); }
  function words(t) { return (t.match(/\S+/g) || []).length; }

  /* ================================================================ ui state */
  var U = App.U = Object.assign({ folder: "all", tag: "", sort: "edited", sel: null, side: true, wide: false, font: "sans", size: 16.5, outline: false, ai: false, focus: false }, jget(UIK, {}));
  if (typeof U.size !== "number" || U.size < 6 || U.size > 144) U.size = 16.5;
  /* the split view belongs to the tab that last changed it: other tabs saving their own settings leave it alone */
  App.layoutMine = false; var LAYOUT = ["split", "panes", "splitW"];
  function saveLayout() { App.layoutMine = true; saveU(); }
  /* this page inside a panel of the split view shows one note, and leaves how the app is set up to the page around it */
  App.PANE = window.top !== window.self ? new URLSearchParams(location.search).get("pane") || "" : ""; var PANE_NEW = App.PANE_NEW = App.PANE && /[?&]fresh=1/.test(location.search); if (App.PANE) { app.classList.add("pane"); U.side = U.split = U.ai = false; U.panes = []; U.sel = null; }
  function saveU() { if (App.PANE || App.touring) return; var o = uiObj(); if (!App.layoutMine) { var old = jget(UIK, {}); LAYOUT.forEach(function (k) { o[k] = old[k]; }); } jset(UIK, o); }
  function uiObj() { return ({ folder: U.folder, sort: U.sort, sel: U.sel, side: U.side, wide: U.wide, hLine: U.hLine || undefined, font: U.font, size: U.size, ai: U.ai, open: U.open, cwd: U.cwd, proj: U.proj, last: U.last, pinOnly: U.pinOnly, sideW: U.sideW, aiW: U.aiW,
    zoom: U.zoom, recent: U.recent, recentOpen: U.recentOpen, aiView: U.aiView, aiFloat: U.aiFloat, ls: U.ls, lh: U.lh, spell: U.spell, gram: U.gram,
    split: U.split, sideTab: U.sideTab, pinH: U.pinH, splitW: U.splitW, panes: Array.isArray(U.panes) ? U.panes.map(function (p) { return { k: p.k, t: p.t, id: p.id, url: p.url, tabs: p.t === "web" && Array.isArray(p.tabs) && p.tabs.length > 1 ? p.tabs.map(function (x) { return { url: x.url, z: x.z }; }) : undefined, at: p.t === "web" && p.tabs && p.tabs.length > 1 ? p.at : undefined, c: p.c || undefined, p: p.p || undefined, z: p.z || undefined, h: p.h || undefined, text: p.t === "text" ? String(p.text || "").slice(0, 200000) : undefined, name: p.name || undefined, y: p.y || undefined }; }) : undefined }); }
  U.outline = false; if (U.folder !== "trash") U.folder = "all";
  App.cur = null; App.dirty = false; App.firstEdit = true;
  function small() { return matchMedia("(max-width:900px)").matches; }
  /* spelling and grammar (note-spell.js). On from the start, except on a phone, where the keyboard has its own and the engine is 8 MB */
  var spellOn = App.spellOn = function (k) { return App.PANE ? false : U[k] == null ? !matchMedia("(pointer:coarse)").matches && !(navigator.connection && navigator.connection.saveData) : !!U[k]; };
  var SPELL = App.SPELL = window.NoteSpell ? NoteSpell.mount({ ed: App.ed, toast: toast, on: function () { return { sp: spellOn("spell"), gr: spellOn("gram") }; }, native: function () { return U.spell == null && !spellOn("spell"); }, replace: function (r, x) { App.stay(function () { App.replaceAt(r, x); }); }, menu: function (rect, items) { App.hideBubble(); var p = App.menuAt(rect, items), h = p && $(".mh", p); if (h && items[0] !== "Spelling") h.classList.add("say"); } }) : null;
  function spellItems() {
    if (!SPELL || !SPELL.can) return []; var one = function (k, icon, name) { return [icon, name, function () { U[k] = !spellOn(k); saveU(); SPELL.set(U[k]); return U[k]; }, "", spellOn(k)]; };
    return [one("spell", "spell", "Spelling"), one("gram", "edit", "Grammar")];
  }
});
