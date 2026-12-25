/* Around the text: the title, where the note is, its details and the footer */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, MOD = App.MOD, U = App.U, ago = App.ago, app = App.app, debounce = App.debounce, el = App.el, esc = App.esc,
      folderById = App.folderById, folderPath = App.folderPath, fullDate = App.fullDate, ic = App.ic, isDeck = App.isDeck, moveToFolder = App.moveToFolder,
      onEdit = App.onEdit, openNote = App.openNote, persist = App.persist, plural = App.plural, projOf = App.projOf, renderSide = App.renderSide,
      reveal = App.reveal, saveU = App.saveU, serialize = App.serialize, sizeBoard = App.sizeBoard, small = App.small, textOf = App.textOf,
      titleEl = App.titleEl, toast = App.toast, words = App.words;
  /* for the other files */
  App.applyEdPrefs = applyEdPrefs; App.buildType = buildType; App.paintCrumb = paintCrumb; App.paintEmpty = paintEmpty; App.paintFoot = paintFoot;
  App.paintMeta = paintMeta; App.sizeTitle = sizeTitle;

  function sizeTitle() { titleEl.style.height = "auto"; titleEl.style.height = titleEl.scrollHeight + "px"; }
  titleEl.addEventListener("input", function () { sizeTitle(); onEdit(); var t = $(".crumb-t"); if (t) t.textContent = titleEl.value.trim() || "Untitled"; });
  titleEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || (e.key === "ArrowDown" && titleEl.selectionStart === titleEl.value.length)) { e.preventDefault(); App.placeCaret(App.ed, false); }
  });
  function paintCrumb() {
    var c = $("#crumb");
    if (!App.cur) { var fl = U.folder === "trash" ? "Trash" : U.folder && U.folder !== "all" && folderById(U.folder) ? folderById(U.folder).n : "Spacebar"; c.innerHTML = "<span>" + esc(fl) + "</span>"; return; }
    var fo = App.cur.folder ? folderById(App.cur.folder) : null; if (fo && fo.p) fo = null;
    c.innerHTML = (fo ? '<button type="button" class="crumb-b" data-crumb="f:' + fo.id + '" data-tip="' + esc(fo.n) + '" data-hint="Show every note in this folder">' + ic("folder", ' width="14" height="14" style="color:' + fo.c + '"') + esc(fo.n) + '</button><span aria-hidden="true">/</span>' : "") +
      '<span class="crumb-t">' + esc(App.cur.title || "Untitled") + "</span>"; if (isDeck()) HubDeck.retitle(App.cur.title);
  }
  $("#crumb").addEventListener("click", function (e) { var b = e.target.closest("[data-crumb]"); if (b) { U.folder = b.getAttribute("data-crumb"); U.tag = ""; saveU(); renderSide(); if (small()) app.classList.add("side-open"); else if (!U.side) App.toggleSide(); } });
  function paintMeta() {
    var m = $("#meta");
    if (!App.cur) { m.innerHTML = ""; return; }
    m.innerHTML = (App.cur.trashed ? '<span class="chip" style="padding:3px 10px;border-color:#e03131;color:#e03131">In the trash · <button type="button" data-meta="restore" style="border:0;background:none;color:inherit;font-weight:800;cursor:pointer;text-decoration:underline;padding:0">Restore</button></span>' : "") +
      '<span id="fo-slot"></span>' +
      '<span class="tag-ed">' + App.cur.tags.map(function (t) { return '<span class="tg">#' + esc(t) + '<button type="button" data-untag="' + esc(t) + '" aria-label="Remove tag ' + esc(t) + '" data-tip="Remove #' + esc(t) + '">×</button></span>'; }).join("") +
      '<input data-meta="tag" placeholder="' + (App.cur.tags.length ? "+ tag" : "+ Add a tag") + '" aria-label="Add a tag" maxlength="24" data-tip="Add a tag" data-hint="Type a word and press Enter. Tags group notes across folders"></span>' +
      '<span title="Created ' + esc(fullDate(App.cur.created)) + '">Edited ' + esc(ago(App.cur.updated)) + "</span>" + (App.cur.pinned ? "<span>· Pinned</span>" : "");
    var mineF = App.FOLDERS.filter(function (f) { return !f.p && projOf(f.id) === projOf(App.cur.folder); }); if (App.cur.trashed || !mineF.length) { $("#fo-slot").remove(); return; }
    var id = App.cur.id;
    var fd = App.Dropdown({ items: [{ v: "", l: "No folder", icon: "folder" }].concat(mineF.map(function (f) { return { v: f.id, l: f.n, c: f.c }; })),
      value: folderPath(App.cur.folder).length ? App.cur.folder : "", label: "Folder", tip: "Folder", hint: "Which of your folders this note is in", cls: "dd-chip",
      onChange: function (v) { moveToFolder(id, v || projOf(App.N[id].folder) || "home"); } });
    $("#fo-slot").replaceWith(fd.el);
  }
  var metaEl = $("#meta");
  metaEl.addEventListener("click", function (e) {
    var u = e.target.closest("[data-untag]");
    if (u && App.cur) { var t = u.getAttribute("data-untag"); App.cur.tags = App.cur.tags.filter(function (x) { return x !== t; }); App.cur.updated = Date.now(); persist(App.cur); paintMeta(); renderSide(); }
    if (e.target.closest('[data-meta="restore"]') && App.cur) { App.cur.trashed = 0; persist(App.cur); openNote(App.cur.id); toast("Note restored"); }
  });
  metaEl.addEventListener("keydown", function (e) {
    var inp = e.target; if (inp.getAttribute("data-meta") !== "tag" || !App.cur) return;
    if (e.key === "Enter" || e.key === "," || (e.key === " " && inp.value.trim())) {
      e.preventDefault();
      var t = inp.value.replace(/^#+/, "").trim().toLowerCase().replace(/\s+/g, "-").slice(0, 24);
      if (t && App.cur.tags.indexOf(t) < 0 && App.cur.tags.length < 12) { App.cur.tags.push(t); App.cur.updated = Date.now(); persist(App.cur); paintMeta(); renderSide(); var ni = $('[data-meta="tag"]', metaEl); if (ni) ni.focus(); }
      else inp.value = "";
    }
    if (e.key === "Backspace" && !inp.value && App.cur.tags.length) { App.cur.tags.pop(); persist(App.cur); paintMeta(); renderSide(); var nj = $('[data-meta="tag"]', metaEl); if (nj) nj.focus(); }
  });
  function paintEmpty() {
    var h = App.ed.innerHTML.trim(), empty = !h || h === "<p><br></p>" || h === "<br>" || h === "<p></p>";
    App.ed.setAttribute("data-empty", empty ? "true" : "false");
  }
  /* the note's typeface: its own list (note-fonts.js), never taken from the site theme */
  var FONTS = NoteFonts.list, fontOf = App.fontOf = NoteFonts.of, loadFont = App.loadFont = NoteFonts.load;
  loadFont({ v: "khmer", css: "Noto+Sans+Khmer:wght@400;700" });
  /* in a list of fonts, each one downloads only when its row scrolls into view */
  function lazyFonts(box) {
    var rows = $$("[data-fv]", box); if (!window.IntersectionObserver) return rows.forEach(function (x) { loadFont(fontOf(x.getAttribute("data-fv"))); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); loadFont(fontOf(e.target.getAttribute("data-fv"))); } }); }, { rootMargin: "120px" });
    rows.forEach(function (x) { io.observe(x); });
  }
  window.NotesFonts = { list: FONTS, of: fontOf, load: loadFont, lazy: lazyFonts }; /* the canvas uses the same fonts */
  var fontDD = null, fsel = null;
  function buildType() {
    var box = $("#tb-type");
    box.innerHTML = NoteBar.type();
    fontDD = App.Dropdown({ items: FONTS.map(function (f) { return { v: f.v, l: f.l, g: f.g, html: '<span data-fv="' + f.v + '" style="font-family:' + f.stack.replace(/"/g, "&quot;") + ';font-size:15px">' + esc(f.l) + "</span>" }; }),
      value: fontOf(U.font).v, label: "Font", tip: "Font", hint: "The typeface for this notebook", cls: "dd-ft dd-tb", keepSel: true, always: true, filter: "Search " + FONTS.length + " fonts", onList: lazyFonts,
      onOpen: function () { var r = App.rangeIn(); fsel = r && !r.collapsed && r.toString().trim() ? { r: r.cloneRange(), on: false } : null; },
      onHover: function (v) {
        if (!fsel) return;
        var f = fontOf(v); loadFont(f); App.ed.style.setProperty("--fpv", f.stack);
        if (!fsel.on) { App.ed.focus(); App.sel().removeAllRanges(); App.sel().addRange(fsel.r); document.execCommand("styleWithCSS", false, false); document.execCommand("fontName", false, "fpv-x"); fsel.on = true; }
      },
      onClose: function (chose) { if (fsel && fsel.on && !chose) { document.execCommand("undo"); } if (!chose) { fsel = null; App.ed.style.removeProperty("--fpv"); } },
      onChange: function (v) {
        if (fsel) {
          var f = fontOf(v), els = $$('font[face="fpv-x"]', App.ed);
          if (!fsel.on) { App.ed.focus(); App.sel().removeAllRanges(); App.sel().addRange(fsel.r); document.execCommand("styleWithCSS", false, false); document.execCommand("fontName", false, "fpv-x"); els = $$('font[face="fpv-x"]', App.ed); }
          els.forEach(function (x) { x.removeAttribute("face"); $$("[data-font]", x).forEach(function (y) { y.removeAttribute("data-font"); }); x.setAttribute("data-font", f.v); });
          if (els.length) { var r = document.createRange(); r.setStartBefore(els[0]); r.setEndAfter(els[els.length - 1]); App.sel().removeAllRanges(); App.sel().addRange(r); }
          fsel = null; App.ed.style.removeProperty("--fpv"); fontDD.set(fontOf(U.font).v); onEdit(); return;
        }
        if (v === fontOf(U.font).v) return;
        U.font = v; saveU(); applyEdPrefs();
      } });
    /* each font's own class, for text that has a font of its own */
    var fcss = el("style"); fcss.textContent = NoteFonts.css() + '.ed font[face="fpv-x"]{font-family:var(--fpv)!important}';
    document.head.appendChild(fcss);
    $("#font-slot").replaceWith(fontDD.el);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ty]"); if (!b) return;
      var a = b.getAttribute("data-ty");
      if (a === "smaller" || a === "bigger") { App.textSize(App.sizeNow() + (a === "bigger" ? 1 : -1)); return; }
      if (a === "wide") U.wide = !U.wide;
      saveU(); applyEdPrefs();
    });
    var sz = $("#ft-size");
    var setSize = function (v, stay) { v = parseInt(v, 10); if (v >= 6 && v <= 144) App.textSize(v, stay); sz.value = v >= 6 && v <= 144 ? v : App.sizeNow(); };
    sz.addEventListener("focus", function () { sz.select(); });
    sz.addEventListener("click", function () {
      if (App.isOpenFor(sz)) return;
      /* like Canva: the usual sizes, the current one highlighted with a tick on the right and scrolled into view */
      var now = App.sizeNow(), list = NoteBar.SIZES.slice();
      if (list.indexOf(now) < 0) { list.push(now); list.sort(function (a, b) { return a - b; }); }
      var p = App.menuAt(sz, list.map(function (v) { return ["", String(v), function () { setSize(v); }]; }), { cls: "sz-menu" });
      if (p) $$(".mi", p).forEach(function (b) {
        if (b.textContent.trim() !== String(now)) return;
        b.classList.add("on"); b.insertAdjacentHTML("beforeend", ic("tick", ' class="sz-tick"'));
        var m = b.parentNode; m.scrollTop = b.offsetTop - m.clientHeight / 2 + b.offsetHeight / 2;
      });
    });
    sz.addEventListener("input", function () { sz.value = sz.value.replace(/\D/g, ""); });
    sz.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); App.closePops(); setSize(sz.value); }
      else if (e.key === "Escape") { paintType(); App.closePops(); sz.blur(); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setSize(App.sizeNow() + (e.key === "ArrowUp" ? 1 : -1), true); sz.select(); }
    });
    sz.addEventListener("blur", function () { setTimeout(paintType, 0); }); /* only Enter, the arrows or the list change the size */
    paintType();
  }
  function paintType() {
    if (!fontDD) return;
    var szi = $("#ft-size"); if (document.activeElement !== szi) szi.value = App.sizeNow();
    fontDD.set(fontOf(U.font).v);
  }
  function buildFoot() {
    var f = $("#foot");
    f.innerHTML = '<span id="ft-stats"></span><span class="sp"></span>' +
      '<span class="ft-zoom"><button type="button" data-foot="zoom-" aria-label="Smaller page" title="Smaller page (' + MOD + '\u2212)">' + ic("minus", ' width="13" height="13"') + '</button>' +
      '<input type="range" id="ft-zr" min="50" max="200" step="5" aria-label="Page size">' +
      '<button type="button" data-foot="zoom+" aria-label="Bigger page" title="Bigger page (' + MOD + '+)">' + ic("plus", ' width="13" height="13"') + '</button>' +
      '<button type="button" data-foot="zoom0" class="ft-zv" title="Back to 100% (' + MOD + '0)"></button></span>';
    var zr = $("#ft-zr", f);
    zr.addEventListener("input", function () { U.zoom = +zr.value / 100; applyEdPrefs(); paintZoom(); });
    zr.addEventListener("change", function () { saveU(); $$(".ed .emb[data-kind=board]").forEach(function (b) { sizeBoard(b); }); });
    paintZoom();
  }
  var footBuilt = false;
  function notePath(n) { return ic("folder") + folderPath(n.folder).map(function (f) { return '<button type="button" data-path="folder" data-id="' + esc(f.id) + '">' + esc(f.n) + "</button><i>/</i>"; }).join("") + '<button type="button" data-path="note" data-id="' + esc(n.id) + '"><b>' + esc(n.title || "Untitled") + "</b></button>"; }
  function paintFoot() {
    var f = $("#foot");
    if (!App.cur) { f.hidden = true; return; }
    f.hidden = false;
    if (!footBuilt) { buildFoot(); footBuilt = true; }
    var t = textOf(serialize()), w = words(t), s = window.getSelection(), sw = 0;
    if (s && s.rangeCount && !s.isCollapsed && App.ed.contains(s.anchorNode)) sw = words(s.toString());
    $("#ft-stats").innerHTML = "<span>" + plural(w, "word") + "</span><span>" + plural(t.replace(/\s/g, "").length, "character") + "</span><span>" + '</span><span class="ft-path">' + notePath(App.cur) + "</span>" +
      (sw ? "<span><b>" + plural(sw, "word") + " selected</b></span>" : "");
  }
  var paintFootSoon = App.paintFootSoon = debounce(paintFoot, 250);
  $("#foot").addEventListener("click", function (e) {
    var p = e.target.closest("[data-path]"); if (p) return reveal(p.getAttribute("data-path"), p.getAttribute("data-id"));
    var b = e.target.closest("[data-foot]"); if (!b) return;
    var a = b.getAttribute("data-foot");
    if (a === "keys") return App.showKeys();
    if (a === "zoom-") return zoomPage(-1, true);
    if (a === "zoom+") return zoomPage(1, true);
    if (a === "zoom0") return zoomPage(0, true);
  });
  function paintZoom() {
    var z = Math.round((U.zoom || 1) * 100), zr = $("#ft-zr"), zv = $(".ft-zv");
    if (zr) { zr.value = z; zr.style.setProperty("--p", ((z - 50) / 150 * 100) + "%"); }
    if (zv) zv.textContent = z + "%";
  }
  function applyEdPrefs() {
    var f = fontOf(U.font); loadFont(f);
    var paper = $("#paper");
    paper.style.setProperty("--ed-font", f.stack);
    paper.style.setProperty("--ed-size", U.size + "px");
    if (U.ls != null) paper.style.setProperty("--ed-ls", U.ls / 1000 + "em"); else paper.style.removeProperty("--ed-ls");
    if (U.lh != null) paper.style.setProperty("--ed-lh", U.lh); else paper.style.removeProperty("--ed-lh");
    app.classList.toggle("wide", !!U.wide);
    paper.classList.toggle("h-line", !!U.hLine);
    paper.style.zoom = U.zoom && U.zoom !== 1 ? U.zoom : ""; paper.style.setProperty("--pz", U.zoom || 1);
    paintType();
  }
  /* Ctrl/Cmd A selects the note, never the whole app (text boxes and the canvas keep their own) */
  document.addEventListener("keydown", function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key !== "a" && e.key !== "A")) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest(".cv,.emb.full,.fv,.split")))) return;
    e.preventDefault();
    var ed2 = $("#ed"); if (!ed2 || !ed2.isConnected || !App.cur) return;
    ed2.focus({ preventScroll: true });
    var r = document.createRange(); r.selectNodeContents(ed2); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r);
  }, true);
  /* Ctrl/Cmd + and - make the page bigger or smaller (the note, not the whole app); Ctrl/Cmd 0 puts it back */
  var ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  function zoomPage(d, quiet) {
    var z = U.zoom || 1, nz = 1;
    if (d > 0) nz = ZOOMS.filter(function (v) { return v > z + 0.001; })[0] || ZOOMS[ZOOMS.length - 1];
    else if (d < 0) nz = ZOOMS.filter(function (v) { return v < z - 0.001; }).pop() || ZOOMS[0];
    U.zoom = nz; saveU(); applyEdPrefs(); paintZoom(); if (!quiet) toast("Page size " + Math.round(nz * 100) + "%");
    document.querySelectorAll(".ed .emb[data-kind=board]").forEach(function (b) { if (typeof sizeBoard === "function") sizeBoard(b); });
  }
  document.addEventListener("keydown", function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    var k = e.key, d = k === "=" || k === "+" ? 1 : k === "-" || k === "_" ? -1 : k === "0" ? 0 : null;
    if (d === null || document.querySelector(".emb.full")) return;
    e.preventDefault(); e.stopPropagation(); zoomPage(d);
  }, true);
});
