/* Right-click: our own menu everywhere */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, LISTS = App.LISTS, MAC = App.MAC, MOD = App.MOD, SLASH = App.SLASH, SPELL = App.SPELL, TPL = App.TPL, U = App.U, aiMenu = App.aiMenu,
      app = App.app, attachFiles = App.attachFiles, captureAiRange = App.captureAiRange, change = App.change, clearFormat = App.clearFormat,
      closePops = App.closePops, colorSel = App.colorSel, duplicate = App.duplicate, editDiagram = App.editDiagram, editMath = App.editMath,
      editSmart = App.editSmart, exec = App.exec, exportAs = App.exportAs, folderPath = App.folderPath, imgDo = App.imgDo, imgWidth = App.imgWidth,
      imgWrap = App.imgWrap, insertBoard = App.insertBoard, isLesson = App.isLesson, menuAt = App.menuAt, moveNode = App.moveNode, newChat = App.newChat,
      newFolder = App.newFolder, newNote = App.newNote, onEdit = App.onEdit, openFile = App.openFile, openFind = App.openFind, openLink = App.openLink,
      openNote = App.openNote, openSide = App.openSide, paintMeta = App.paintMeta, paper = App.paper, pathText = App.pathText, persist = App.persist,
      pickFiles = App.pickFiles, pickImg = App.pickImg, presentNote = App.presentNote, projName = App.projName, projOf = App.projOf, rangeIn = App.rangeIn,
      rangeRect = App.rangeRect, renameHere = App.renameHere, renderRecent = App.renderRecent, renderSide = App.renderSide, revealFile = App.revealFile,
      saveU = App.saveU, sel = App.sel, setImgAlign = App.setImgAlign, setImgWrap = App.setImgWrap, setSplit = App.setSplit, shareNote = App.shareNote,
      showHistory = App.showHistory, showParts = App.showParts, toast = App.toast, trashNote = App.trashNote;
  /* for the other files */
  App.newMenu = newMenu; App.noteMenuItems = noteMenuItems; App.otherProjects = otherProjects; App.showKeys = showKeys; App.toggleFocus = toggleFocus;

  function ctxAt(e, items) {
    var x = e.clientX, y = e.clientY;
    var pt = { left: x, right: x, top: y, bottom: y - 6, width: 0, height: 0, getBoundingClientRect: function () { return pt; } };
    closePops();
    var p = menuAt(pt, items.filter(function (it, i, a) { return it !== null || (i > 0 && a[i - 1] !== null && i < a.length - 1); }), { cls: "ctx" });
    if (p) { var h = p.offsetHeight, top = y + 2; if (top + h > innerHeight - 8) top = y - h - 2 >= 8 ? y - h - 2 : Math.max(8, innerHeight - h - 8); p.style.top = top + "px"; var w = p.offsetWidth; p.style.left = Math.max(8, Math.min(x + 2, innerWidth - w - 8)) + "px"; }
    return p;
  }
  function slashItem(id) { var s0 = SLASH.filter(function (x) { return x[0] === id; })[0]; return s0 ? [s0[2] && s0[2].length > 2 ? s0[2] : (id === "h1" || id === "h2" ? "heading" : s0[2]), s0[1], function () { App.ed.focus(); s0[4](); onEdit(); }] : null; }
  function pasteNow() {
    App.ed.focus();
    var go = function (html, text) { try { var dt = new DataTransfer(); if (html) dt.setData("text/html", html); dt.setData("text/plain", text || ""); App.ed.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); } catch (x) { document.execCommand("insertText", false, text || ""); onEdit(); } };
    if (!navigator.clipboard) return toast("Use " + MOD + "V to paste here.");
    if (navigator.clipboard.read) navigator.clipboard.read().then(function (items) {
      var it = items[0]; if (!it) return;
      var img = it.types.filter(function (t) { return /^image\//.test(t); })[0];
      if (img) return it.getType(img).then(function (b) { attachFiles([new File([b], "pasted." + img.split("/")[1], { type: img })]); });
      var getT = function (t) { return it.types.indexOf(t) >= 0 ? it.getType(t).then(function (b) { return b.text(); }) : Promise.resolve(""); };
      return Promise.all([getT("text/html"), getT("text/plain")]).then(function (r) { go(r[0], r[1]); });
    }).catch(function () { toast("Use " + MOD + "V to paste here."); });
    else navigator.clipboard.readText().then(function (t) { go("", t); }).catch(function () { toast("Use " + MOD + "V to paste here."); });
  }
  /* [id or "home", name] of every project but this one */
  function otherProjects(but) { return [["home", projName("")]].concat(App.FOLDERS.filter(function (f) { return f.p; }).map(function (f) { return [f.id, f.n]; })).filter(function (p) { return p[0] !== (but || "home"); }); }
  function noteMenuItems(id, at) {
    var n = App.N[id]; if (!n) return [];
    if (n.trashed) return [n.title || "Untitled", ["restore", "Restore", function () { n.trashed = 0; persist(n); renderSide(); toast("Note restored"); }]];
    /* most of these work on the open note: open it first, and give its pictures and canvases a moment to draw */
    var on = function (fn) { return function () { var same = App.cur && App.cur.id === id; if (!same) openNote(id); setTimeout(function () { if (App.cur && App.cur.id === id) fn(); }, same ? 0 : 450); }; };
    var r = at && at.getBoundingClientRect(), spot = { getBoundingClientRect: function () { return r; } }, next = function (items) { return function () { menuAt(at ? spot : $("#more-btn"), items, { focus: true }); }; };
    var np = projOf(n.folder), into = App.FOLDERS.filter(function (f) { return !f.p && f.id !== n.folder && projOf(f.id) === np; }).map(function (f) { return ["folder", pathText(f.id), function () { moveNode("note", id, f.id); }]; }); if (folderPath(n.folder).length) into.unshift(["upload", "Top level", function () { moveNode("note", id, np || "home"); }]);
    var oth = otherProjects(np).map(function (p) { return ["folder", p[1], function () { moveNode("note", id, p[0]); }]; }); if (oth.length) into = into.concat(into.length ? [null] : [], [["folder", "Another project\u2026", next(["Move to project"].concat(oth))]]);
    return [n.title || "Untitled",
      ["notes", "Open", function () { openNote(id); }],
      App.cur && App.cur.id !== id ? ["split", "Open in split view", function () { openSide("note", id); }] : 0,
      ["edit", "Rename", function () { renameHere("note", id); }, "F2"],
      ["pin", n.pinned ? "Unpin" : "Pin to top", function () { n.pinned = !n.pinned; persist(n); renderSide(); if (App.cur === n) paintMeta(); }],
      ["copy", "Duplicate", on(duplicate)],
      into.length ? ["folder", "Move to\u2026", next(["Move to"].concat(into))] : 0,
      null,
      n.kind === "canvas" || n.kind === "lesson" || n.kind === "tasks" ? ["share", "Share", on(shareNote)] : ["present", "Present", on(presentNote)], n.kind === "lesson" ? ["history", "Version history", on(showHistory)] : 0, n.kind === "lesson" ? ["download", "Export lesson file", function () { LessonStudio.save(n); }] : 0,
      n.kind === "deck" ? ["download", "PDF (.pdf)", on(function () { exportAs("pdf"); })] : 0].concat(n.kind ? [] : [
      ["share", "Share", on(shareNote)],
      ["history", "Version history", on(showHistory)],
      ["grid", "Files in this note", on(showParts)],
      ["print", "Print", on(function () { exportAs("print"); })],
      ["download", "Export\u2026", next(["Export", ["download", "PDF (.pdf)", on(function () { exportAs("pdf"); })], ["download", "Markdown (.md)", on(function () { exportAs("md"); })], ["download", "Web page (.html)", on(function () { exportAs("html"); })], ["download", "Plain text (.txt)", on(function () { exportAs("txt"); })], ["copy", "Copy as Markdown", on(function () { exportAs("copy"); })]])]]).concat([
      null, ["trash", "Move to trash", function () { trashNote(id); }]]).filter(function (x) { return x !== 0; });
  }
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (!t.closest || e.shiftKey) return; /* Shift + right-click still gives the browser's menu */
    if (t.closest("input,textarea,select,.cv,iframe,.pop")) return; /* text boxes keep spell check; the canvas has its own */
    if (t.closest("#tree .tr-row")) return; /* rows: the tree's own menu */
    e.preventDefault();
    var embEl = t.closest(".emb"), inEd = App.ed && (App.ed.contains(t) || t === App.ed || paper.contains(t) && t.closest(".ed"));
    var ro = !App.cur || App.cur.trashed, r = rangeIn(), has = r && !r.collapsed && r.toString().trim();
    /* sidebar: recent rows and empty space */
    var rc = t.closest("[data-rc]");
    if (rc) { var k = rc.getAttribute("data-rc"), rid = k.slice(5); return ctxAt(e, k.indexOf("note:") === 0 ? noteMenuItems(rid).concat([["x", "Remove from Recent", function () { U.recent = U.recent.filter(function (x) { return x !== k; }); saveU(); renderRecent(); }]]) : [["file", "Open", function () { openFile(rid); }], ["split", "Open in split view", function () { openSide("file", rid); }], ["folderOpen", "Show in files", function () { revealFile(rid); }], ["x", "Remove from Recent", function () { U.recent = U.recent.filter(function (x) { return x !== k; }); saveU(); renderRecent(); }]]); }
    if (t.closest("aside, .side")) return ctxAt(e, [
      ["notes", "New note", function () { newNote("blank"); }],
      ["folderPlus", "New folder", function () { newFolder(U.cwd); }],
      ["upload", "Add files", function () { pickFiles(U.cwd); }],
      null, ["collapse", "Collapse all folders", function () { U.open = {}; saveU(); renderSide(); }],
      ["split", U.split ? "Close split view" : "Open split view", function () { setSplit(!U.split); }]]);
    /* the AI panel */
    if (t.closest("#ai")) {
      var msg = t.closest(".msg-a, .msg"), wsel = String(window.getSelection() || "").trim();
      return ctxAt(e, [
        wsel ? ["copy", "Copy", function () { document.execCommand("copy"); }] : null,
        msg ? ["copy", "Copy this answer", function () { navigator.clipboard && navigator.clipboard.writeText(msg.innerText.trim()).then(function () { toast("Copied"); }); }] : null,
        null, ["plus", "New chat", function () { $('[data-chat="menu"]') && newChat(); }],
        ["x", "Close AI", function () { $("#ai-btn").click(); }]].filter(function (x, i, a) { return x !== null || i > 0; }));
    }
    /* a picture in the note */
    var img = t.tagName === "IMG" && inEd ? t : null;
    if (img && !ro) {
      pickImg(img);
      var host = img.closest(".emb"), fidI = host && host.getAttribute("data-file");
      var size = function (pw) { return function () { imgDo(imgWidth, img, pw); App.IMG.pick(img); }; };
      return ctxAt(e, ["Picture",
        ["copy", "Copy picture", function () { App.IMG.copy(img); }, MOD + "C"],
        fidI ? ["folderOpen", "Show in files", function () { revealFile(fidI); }] : null,
        null, "Text wrap",
        [imgWrap(img) ? "" : "tick", "In line with text", function () { imgDo(setImgWrap, img, ""); }],
        [imgWrap(img) === "left" ? "tick" : "alignL", "Wrap text, picture on the left", function () { imgDo(setImgWrap, img, "left"); }],
        [imgWrap(img) === "right" ? "tick" : "alignR", "Wrap text, picture on the right", function () { imgDo(setImgWrap, img, "right"); }],
        imgWrap(img) ? null : "Align",
        imgWrap(img) ? null : ["alignL", "Left", function () { imgDo(setImgAlign, img, "left"); }],
        imgWrap(img) ? null : ["alignC", "Centre", function () { imgDo(setImgAlign, img, "center"); }],
        imgWrap(img) ? null : ["alignR", "Right", function () { imgDo(setImgAlign, img, "right"); }],
        null, "Size",
        ["minus", "Small", size(33)], ["wide", "Medium", size(60)], ["expand", "Full width", size(100)],
        ["fit", "Its own shape", function () { App.IMG.shape(img); }],
        null, ["crop", "Crop", function () { App.IMG.crop(img); }], ["filters", "Filters", function () { App.IMG.filters(img); }], ["download", "Download picture", function () { App.IMG.save(img); }], ["trash", "Delete picture", function () { App.IMG.remove(img); }]].filter(function (x, i, a) { return x !== null || (a[i - 1] !== null); }));
    }
    /* an equation */
    var mt = t.closest(".math"); if (mt && inEd && !ro) {
      var mtx = mt.getAttribute("data-tex"), mb = mt.hasAttribute("data-block"), redo = function (tex, blk) { change(function () { mt.setAttribute("data-tex", tex); var nxt = mt.nextSibling; if (blk && nxt && nxt.nodeType === 3) nxt.nodeValue = nxt.nodeValue.replace(/^[\s\u200b]+/, ""); if (blk) mt.setAttribute("data-block", "1"); else mt.removeAttribute("data-block"); HubMath.draw(mt); HubMath.pad(mt); }); };
      return ctxAt(e, ["Equation", ["edit", "Edit", function () { editMath(mt); }], mt.hasAttribute("data-src") ? ["sigma", "Maths keyboard", function () { editMath(mt, true); }] : ["spark", "Smart equation", function () { mt.setAttribute("data-src", mtx); editSmart(mt); }], ["copy", "Copy as LaTeX", function () { navigator.clipboard && navigator.clipboard.writeText(mtx).then(function () { toast("Copied"); }); }],
      ].concat(App.EQ.menu(mt), [MathRead.steps(mtx) !== mtx ? ["ol", "One step per line", function () { redo(MathRead.steps(mtx), true); }] : null, ["trash", "Delete", function () { var mp = mt.parentNode; change(function () { mt.remove(); LISTS.sweep(mp); }); }]]).filter(Boolean));
    }
    /* a file or canvas card in the note */
    if (embEl && inEd && !ro) {
      var fidE = embEl.getAttribute("data-file"), isB = embEl.getAttribute("data-kind") === "board", isD = embEl.getAttribute("data-kind") === "diagram", isY = embEl.getAttribute("data-kind") === "yt";
      var click = function (a) { return function () { var b = embEl.querySelector('[data-emb="' + a + '"]'); if (b) b.click(); }; };
      if (isY) return ctxAt(e, ["YouTube", ["ext", "Open on YouTube", click("ytopen")], null, ["trash", "Remove from the note", click("del")]]);
      return ctxAt(e, isD ? ["Diagram", ["edit", "Edit", function () { editDiagram(embEl); }], ["copy", "Copy its text", function () { navigator.clipboard && navigator.clipboard.writeText(embEl.getAttribute("data-src")).then(function () { toast("Copied"); }); }], null, ["trash", "Remove from the note", click("del")]] : isB ? ["Canvas", ["expand", "Open to edit", click("full")], null, ["trash", "Remove from the note", click("del")]]
        : [App.FILES[fidE] ? App.FILES[fidE].name : "File", ["expand", "Open", function () { openFile(fidE); }], ["folderOpen", "Show in files", function () { revealFile(fidE); }], null, ["trash", "Remove from the note", click("del")]]);
    }
    /* the note's text */
    if (inEd && App.cur) {
      var link = t.closest("a[href]"), cell = t.closest("td,th"), items = !ro && !has && SPELL && SPELL.hit(e.clientX, e.clientY) || []; if (items.length) items.push(null);
      if (link) items.push(["ext", "Open link", function () { window.open(link.href, "_blank", "noopener"); }], ["copy", "Copy link", function () { navigator.clipboard && navigator.clipboard.writeText(link.href).then(function () { toast("Link copied"); }); }]);
      if (link && !ro) items.push(["link", "Edit link", function () { var rg = document.createRange(); rg.selectNodeContents(link); sel().removeAllRanges(); sel().addRange(rg); openLink(); }], ["x", "Remove link", function () { var rg = document.createRange(); rg.selectNodeContents(link); sel().removeAllRanges(); sel().addRange(rg); exec("unlink"); }], null);
      if (has && !ro) items.push(["cut", "Cut", function () { App.ed.focus(); document.execCommand("cut"); onEdit(); }, MOD + "X"]);
      if (has) items.push(["copy", "Copy", function () { document.execCommand("copy"); }, MOD + "C"]);
      if (!ro) items.push(["paste", "Paste", pasteNow, MOD + "V"]);
      items.push(["selall", "Select all", function () { App.ed.focus(); var rg = document.createRange(); rg.selectNodeContents(App.ed); sel().removeAllRanges(); sel().addRange(rg); }, MOD + "A"]);
      if (ro) return ctxAt(e, items);
      if (has) {
        items.push(null, "Format",
          ["bold", "Bold", function () { exec("bold"); }, MOD + "B"], ["italic", "Italic", function () { exec("italic"); }, MOD + "I"],
          ["hl", "Highlight", function () { colorSel("bg", App.lastHl); }], ["link", "Link", function () { openLink(); }, MOD + "K"],
          ["clear", "Clear formatting", clearFormat],
          null, "Ask AI",
          ["spark", "Choose a tool\u2026", function () { captureAiRange(); var r = rangeIn(); menuAt(r ? rangeRect(r) : App.ed, ["Selected text"].concat(aiMenu())); }]);
      }
      if (cell) {
        items.push(null, "Table");
        items = items.concat(App.TBL.menu(cell));
      } else if (!has) {
        items.push(null, "Turn into");
        ["text", "h1", "h2", "ul", "check"].forEach(function (id) { var it = slashItem(id); if (it) items.push(it); });
        items.push(null, "Insert");
        ["table", "math", "diagram", "image", "hr", "date"].forEach(function (id) { var it = slashItem(id); if (it) items.push(it); });
        items.splice(items.length - 2, 0, ["canvas", "Canvas", function () { App.ed.focus(); insertBoard(); }]);
      }
      return ctxAt(e, items);
    }
    /* anywhere else: page-wide actions */
    ctxAt(e, [
      ["notes", "New note", function () { newNote("blank"); }],
      App.cur && !ro ? ["search", "Find and replace", function () { openFind(true); }, MOD + "F"] : null,
      ["split", U.split ? "Close split view" : "Open split view", function () { setSplit(!U.split); }],
      ["focus", app.classList.contains("focus") ? "Leave focus mode" : "Focus mode", toggleFocus],
      ["keys", "Keyboard shortcuts", showKeys, MOD + "/"]].filter(Boolean));
  }, true); /* capture: embedded blocks stop right-clicks from bubbling */
  function toggleFocus() { app.classList.toggle("focus"); toast(app.classList.contains("focus") ? "Focus mode. Press Esc to leave." : "Focus mode off"); }
  /* what a new note can be: a canvas, a blank one or a template */
  function newMenu(at, folder) { menuAt(at, TPL.reduce(function (acc, t, i) { if (!i || TPL[i - 1].g !== t.g) acc.push(t.g === "Start" ? "New" : t.g); acc.push([t.icon, t.n, function () { newNote(t.id, folder ? { folder: folder } : undefined); }, t.id === "blank" && !folder ? (MAC ? "⌥N" : "Alt+N") : ""]); return acc; }, [])); }
  function showKeys() { StudyHubSync.settings("keys", isLesson() ? "les" : "note"); }
});
