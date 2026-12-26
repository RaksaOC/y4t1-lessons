/* Opens the page: reads what is stored and shows the right note */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, MAC = App.MAC, PANE_NEW = App.PANE_NEW, SPELL = App.SPELL, TPL = App.TPL, U = App.U, agentFiles = App.agentFiles,
      ago = App.ago, aiEl = App.aiEl, app = App.app, applyEdPrefs = App.applyEdPrefs, applyWidths = App.applyWidths, beside = App.beside, busy = App.busy,
      clean = App.clean, closePops = App.closePops, download = App.download, dropNote = App.dropNote, esc = App.esc, filtered = App.filtered,
      hydrate = App.hydrate, ic = App.ic, inFolder = App.inFolder, isBlank = App.isBlank, isDeck = App.isDeck, keepLesson = App.keepLesson,
      loadAll = App.loadAll, loadFiles = App.loadFiles, loadFolders = App.loadFolders, makeNote = App.makeNote, mountSort = App.mountSort,
      newNote = App.newNote, noteText = App.noteText, openAi = App.openAi, openFile = App.openFile, openNote = App.openNote, openProject = App.openProject,
      paintFoot = App.paintFoot, paintScope = App.paintScope, paintTools = App.paintTools, paneGone = App.paneGone, paneLook = App.paneLook,
      panes = App.panes, persist = App.persist, popAt = App.popAt, projOf = App.projOf, renderSide = App.renderSide, root = App.root, save = App.save,
      saveLayout = App.saveLayout, saveU = App.saveU, setSplit = App.setSplit, sharedPics = App.sharedPics, showBlank = App.showBlank, slug = App.slug,
      small = App.small, spellOn = App.spellOn, titleEl = App.titleEl, toProject = App.toProject, toast = App.toast, togglePane = App.togglePane,
      uid = App.uid, unhydrate = App.unhydrate;
  /* for the other files */
  App.mapNote = mapNote;

  mountSort();
  LessonStudio.attach({ bar: $(".top-r"), id: uid, ic: ic, esc: esc, ago: ago, slug: slug, toast: toast, busy: busy, download: download, file: lessonFile, keep: keepLesson, make: makeNote,
    map: mapNote, pop: popAt, small: small, row: $("#ls-bar"), full: lessonFull, picked: function () { if (!aiEl.hidden) paintScope(); }, askAi: function () { openAi(); paintScope(); var a = $("#ai-ask"); if (a) a.focus(); },
    copy: function (html, text) { var c = navigator.clipboard, done = function () { toast("Copied the lesson. Paste it anywhere."); }, no = function () { toast("Your browser wouldn\u2019t copy. Try again."); }; if (!c) return no(); if (!window.ClipboardItem) return c.writeText(text).then(done, no); c.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]).then(done, function () { c.writeText(text).then(done, no); }); } });
  /* a concept map as a canvas of its own */
  function mapNote(m) { var t = MindMap.parse(clean(m.html, true), m.title); if (!t) return; var b = uid(), q = {}; q[b] = MindMap.board(t, m.dark); var n = newNote("canvas", { title: "Concept map: " + m.title, html: '<div class="emb" data-kind="board" data-board="' + b + '"></div>' }); if (n) { n.boards = q; persist(n); openNote(n.id); } }
  /* a file for a lesson: kept with the person's files, beside the lesson, and on the server before the lesson links to it */
  function lessonFile(id, f) {
    if (HubGuest.on()) return Promise.reject(new Error("Sign in to add files to a lesson.")); if (f.size > HubFiles.one) return Promise.reject(new Error("Files can be up to " + Math.round(HubFiles.one / 1048576) + " MB."));
    var n = App.N[id]; return App.saveBlob(f, { folder: (n && n.folder) || "" }).then(function (m) { renderSide(); HubFiles.sync(); return m.id; });
  }
  /* full screen: the lesson with its bar, without the list */
  function lessonFull() { var r = document.documentElement, on = !!document.fullscreenElement; if (!r.requestFullscreen) return 0; return ["expand", on ? "Leave full screen" : "Full screen", function () { if (on) document.exitFullscreen(); else r.requestFullscreen().then(function () { app.classList.add("no-side"); }, function () { toast("This browser did not allow full screen."); }); }]; }
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) app.classList.toggle("no-side", !U.side && !small()); });
  /* clicking into the lesson closes what is open over it, like clicking anywhere else */
  addEventListener("blur", function () { var a = document.activeElement; if (a && a.classList && a.classList.contains("lesson-f") && App.pops.length) closePops(); });
  if (MAC) $$("[title],[data-tip]").forEach(function (e) { ["title", "data-tip"].forEach(function (k) { var v = e.getAttribute(k); if (v) e.setAttribute(k, v.replace(/Ctrl\+/g, "⌘").replace(/Alt\+/g, "⌥")); }); });
  setTimeout(function () {
    var ab = $(".acct-btn"); if (ab) { ab.setAttribute("data-tip", "Account"); ab.setAttribute("data-hint", "Signed in, your notes follow you to every device"); }
  }, 0);
  loadAll(); loadFolders(); applyWidths();
  HubGuest.start(function () {
    var u = { notes: 0, files: Object.keys(App.FILES).filter(function (k) { return !App.FILES[k].trashed; }).length, chars: 0 };
    Object.keys(App.N).forEach(function (k) { var n = App.N[k], me = App.cur && App.cur.id === k && !isDeck(); if (n.trashed || (me ? !App.ed.textContent.trim() && !titleEl.value.trim() && isBlank(n) : isBlank(n))) return; u.notes++; u.chars += me ? App.ed.textContent.length : noteText(n).length; }); return u;
  }, function (x) { return x === titleEl || (x && App.ed.contains(x)); });
  loadFiles().then(function () {
    App.filesReady = true; if (U.split) setSplit(true);
    renderSide();
    var fs = String(U.sel || ""); if (!App.cur && fs.indexOf("file:") === 0 && App.FILES[fs.slice(5)]) openFile(fs.slice(5));
    if (!HubGuest.on()) agentFiles(); sharedPics(); if (!App.PANE) setTimeout(HubFiles.sync, 1500);
    $$('.emb[data-kind="file"]', App.ed).forEach(function (x) { unhydrate(x); hydrate(x); }); /* the files were still loading when the note opened */
  });
  if (U.folder.indexOf("s:") === 0 || U.folder === "") U.folder = "all"; /* subjects are no longer shown: folders do the grouping */
  Object.keys(App.N).forEach(function (id) { if (isBlank(App.N[id]) && Date.now() - App.N[id].updated > 60e3 && !beside(id)) dropNote(id); });
  app.classList.toggle("no-side", !U.side && !small());
  if (U.outline) togglePane("outline", true);
  if (U.ai && !small()) togglePane("ai", true); else U.ai = false;
  var params = new URLSearchParams(location.search), wantNote = params.get("note"), wantP = params.get("project"), wantNew = params.get("new") === "todo" ? "tasks" : params.get("new"), wantFile = params.get("file");
  if (App.PANE) { if (App.N[App.PANE]) openNote(App.PANE, PANE_NEW, PANE_NEW ? { edit: true } : undefined); else paneGone(); }
  else if (wantNote && App.N[wantNote]) { openNote(wantNote, false, App.N[wantNote].kind === "lesson" && location.hash.length > 1 ? { at: decodeURIComponent(location.hash.slice(1)) } : params.get("task") ? { task: params.get("task") } : undefined); history.replaceState(null, "", location.pathname); }
  else if (wantNote && StudyHubSync.first()) { App.wantLater = wantNote; showBlank(); } /* the address keeps its name until it has come */
  else if (wantNote) App.noteGone();
  else if (wantNew && TPL.some(function (t) { return t.id === wantNew; })) { history.replaceState(null, "", location.pathname); toProject(projOf(wantP)); var ttl = (params.get("title") || "").slice(0, 200); if (!newNote(wantNew, ttl ? { title: ttl, folder: root() || "home" } : { folder: root() || "home" })) openProject(root()); }
  else if (wantFile) { history.replaceState(null, "", location.pathname); showBlank(); U.sel = "file:" + wantFile; } /* it opens when the files are read */
  else if (wantP && (wantP === "home" || projOf(wantP) === wantP)) { history.replaceState(null, "", location.pathname); openProject(wantP === "home" ? "" : wantP); }
  else if (U.sel && App.N[U.sel] && inFolder(App.N[U.sel], U.folder)) openNote(U.sel);
  else { var first = filtered()[0]; if (first) openNote(first.id); else showBlank(); }
  if (!App.PANE) setTimeout(TaskStore.flush, 2500);
  paintTools();
  if (window.ResizeObserver) new ResizeObserver(function () { var p = $("#paper"); p.classList.toggle("narrow", p.clientWidth < 600); }).observe($("#paper"));
  /* the panels of the split view have the same look as the page */
  new MutationObserver(function () { $$("#split .spt-note iframe").forEach(paneLook); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });
  /* what Settings shows and changes, under Notes */
  function pref(k, v) {
    var get = function () { return k === "spell" || k === "gram" ? spellOn(k) : !!U[k]; }; if (v == null) return get();
    U[k] = v; saveU(); if (k === "wide" || k === "hLine") { applyEdPrefs(); paintFoot(); } else if (SPELL && SPELL.can) SPELL.set(v); return get();
  }
  if (App.tour) { var ts = document.createElement("script"); ts.src = "/features/tour/tour.js"; ts.onload = function () { HubTour.start(); }; document.head.appendChild(ts); }
  window.StudyHubNotes = { tour: App.tour, pref: pref, open: openNote, all: function () { return App.N; }, flush: function () { HubDeck.flush(); save(); }, paneTo: function (w, id) { var P = panes(); $$("#split .spt-note").forEach(function (c) { if ($("iframe", c).contentWindow !== w) return; var it = P.filter(function (x) { return x.k === c.getAttribute("data-k"); })[0]; if (it) { it.id = id; c.setAttribute("data-sig", "note:" + id); saveLayout(); loadAll(); renderSide(); } }); } };
});
NotesApp.run();
