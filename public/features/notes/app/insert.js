/* Putting things in: pictures, tables and the / menu */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, I = App.I, askYt = App.askYt, closePops = App.closePops, closestIn = App.closestIn, el = App.el, esc = App.esc,
      exec = App.exec, hideTip = App.hideTip, hydrate = App.hydrate, ic = App.ic, insertBlockHTML = App.insertBlockHTML, insertCallout = App.insertCallout,
      insertDate = App.insertDate, insertDiagram = App.insertDiagram, insertHTML = App.insertHTML, insertMath = App.insertMath,
      insertSmart = App.insertSmart, insertTable = App.insertTable, onEdit = App.onEdit, openLink = App.openLink, placeCaret = App.placeCaret,
      popAt = App.popAt, rangeIn = App.rangeIn, rangeRect = App.rangeRect, saveBlob = App.saveBlob, scroller = App.scroller, sel = App.sel,
      setBlock = App.setBlock, setCols = App.setCols, sizeBoard = App.sizeBoard, toast = App.toast, toggleChecklist = App.toggleChecklist,
      topBlock = App.topBlock, unhydrate = App.unhydrate;
  /* for the other files */
  App.addImages = addImages; App.cellOf = cellOf; App.imgCropped = imgCropped; App.imgDo = imgDo; App.imgWidth = imgWidth; App.liftImages = liftImages;
  App.liftLists = liftLists; App.moveCell = moveCell; App.pickImg = pickImg; App.shrink = shrink; App.slashApply = slashApply;
  App.slashCheck = slashCheck; App.slashClose = slashClose; App.slashPaint = slashPaint; App.tableBar = tableBar; App.tableTools = tableTools;

  function shrink(file) {
    return new Promise(function (res, rej) {
      if (file.type === "image/gif" && file.size < 900e3) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); return; }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement("canvas"); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        var q = 0.82, out = cv.toDataURL("image/webp", q);
        while (out.length > 700e3 && q > 0.4) { q -= 0.12; out = cv.toDataURL("image/webp", q); }
        if (out.indexOf("data:image/webp") !== 0) out = cv.toDataURL("image/jpeg", 0.8);
        res(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("bad image")); };
      img.src = url;
    });
  }
  function addImages(files, range, done) {
    files = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length || !App.cur || App.cur.trashed) return false;
    Promise.all(files.map(function (f) { return f.type === "image/gif" ? new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(f); }) : shrink(f); })).then(function (urls) { /* GIFs stay animated */
      App.ed.focus();
      if (range) { sel().removeAllRanges(); sel().addRange(range); } else if (!rangeIn()) placeCaret(App.ed, false);
      if (urls.length > 1) { /* several at once: side by side, three to a row */
        var h = ""; for (var i = 0; i < urls.length; i += 3) { var g = urls.slice(i, i + 3); h += g.length > 1 ? '<div class="pics">' + g.map(function (u) { return '<img src="' + u + '" alt="">'; }).join("") + "</div>" : '<p><img src="' + g[0] + '" alt="" data-w="l"></p>'; }
        App.change(function () { insertBlockHTML(h); }); return App.IMG.refresh();
      }
      insertHTML('<img src="' + urls[0] + '" alt="" data-w="l">'); if (done) done(urls[0]);
    }).catch(function () { toast("That image couldn't be read."); });
    return true;
  }
  $("#file-img").addEventListener("change", function (e) { addImages(e.target.files); e.target.value = ""; });
  App.selImg = null;
  /* a picked picture: note-image.js draws its bar and corners. Delete or Backspace removes it */
  function pickImg(img) { if (img) closePops(); App.IMG.pick(img); }
  /* drag a picture to move it: drop it where the caret lands. On the scroller: opening a note swaps in a fresh editor */
  App.dragImg = null;
  var dropLine = null;
  function dropSpot(e) {
    var t = document.elementFromPoint(e.clientX, e.clientY), b = t && App.ed.contains(t) ? topBlock(t) : null;
    if (!b) { var kids = [].slice.call(App.ed.children); b = kids.filter(function (k) { return k.getBoundingClientRect().top < e.clientY; }).pop() || kids[0]; if (!b) return null; }
    var r = b.getBoundingClientRect();
    return { b: b, before: e.clientY < r.top + r.height / 2, r: r };
  }
  function imgBlock(im) {
    var em = im.closest(".emb"); if (em) return em;
    var p = im.parentNode;
    if (p && p.parentNode === App.ed && !p.textContent.replace(/\u200b/g, "").trim() && p.querySelectorAll("img").length === 1) return p;
    return null;
  }
  scroller.addEventListener("dragstart", function (e) {
    var eb = e.target.closest && e.target.closest(".emb-bar");
    if (eb && App.ed.contains(eb) && !eb.closest(".emb.full")) {
      App.dragImg = eb.parentNode; pickImg(null); closePops();
      e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/x-img", "1");
      try { e.dataTransfer.setDragImage(App.dragImg, 24, 16); } catch (x) {}
      App.dragImg.classList.add("emb-moving");
      if (!dropLine) { dropLine = el("div", "img-drop"); document.body.appendChild(dropLine); }
      return;
    }
  });
  scroller.addEventListener("dragend", function () { if (App.dragImg && App.dragImg.classList) App.dragImg.classList.remove("emb-moving"); App.dragImg = null; if (dropLine) dropLine.hidden = true; });
  scroller.addEventListener("dragover", function (e) {
    if (!App.dragImg) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    var sp = dropSpot(e); if (!sp || !dropLine) return;
    var er = App.ed.getBoundingClientRect();
    dropLine.hidden = false; dropLine.style.left = er.left + "px"; dropLine.style.width = er.width + "px";
    dropLine.style.top = ((sp.before ? sp.r.top : sp.r.bottom) - 2) + "px";
  }, true);
  scroller.addEventListener("drop", function (e) {
    if (!App.dragImg) return;
    e.preventDefault(); e.stopPropagation();
    var im = App.dragImg; App.dragImg = null; if (dropLine) dropLine.hidden = true; im.classList.remove("emb-moving");
    var sp = dropSpot(e); if (!sp) return;
    var mv = imgBlock(im), from = im.parentNode;
    if (mv && (sp.b === mv || mv.contains(sp.b))) return;
    if (!mv) { mv = el("p"); mv.appendChild(im); }
    App.ed.insertBefore(mv, sp.before ? sp.b : sp.b.nextSibling);
    if (from && from !== App.ed && from !== mv && from.isConnected && !from.textContent.trim() && !from.querySelector("img,.emb")) from.remove();
    if (im.tagName === "IMG") pickImg(im); else if (im._inst && typeof sizeBoard === "function") sizeBoard(im);
    onEdit();
  }, true);
  /* browsers put a new list inside the paragraph it was made in; saved like that it comes back with empty lines around it. It goes next to the paragraph */
  function liftLists() {
    var bad = $$("p>ul,p>ol", App.ed); if (!bad.length) return; var q = sel(), keep = q.rangeCount && App.ed.contains(q.anchorNode) ? [q.anchorNode, q.anchorOffset, q.focusNode, q.focusOffset] : null;
    bad.forEach(function (l) { var p = l.parentNode, tail = el("p"); while (l.nextSibling) tail.appendChild(l.nextSibling); p.after(l); if (tail.textContent.trim() || tail.querySelector("img,.math")) l.after(tail); if (!p.textContent.replace(/\u200b/g, "").trim() && !p.querySelector("img,.math,.emb")) p.remove(); });
    if (keep && keep[0].isConnected && keep[2].isConnected) try { q.setBaseAndExtent(keep[0], keep[1], keep[2], keep[3]); } catch (e) {}
  }
  function imgDo(fn, im, v) { App.change(function () { fn(im, v); }); App.IMG.refresh(); }
  function imgWidth(im, pw) { var h = im.closest(".emb"); if (h) { im.parentNode.style.width = pw + "%"; h.setAttribute("data-pw", pw); h.style.setProperty("--pw", pw + "%"); } else { im.style.width = pw + "%"; im.setAttribute("data-pw", pw); im.removeAttribute("data-w"); } }
  /* a crop: the note gets the cut-out part, the whole picture stays on this device */
  function imgCropped(im, u, o) {
    var file = u !== im, keep = o.orig || !o.blob ? Promise.resolve(o.orig) : saveBlob(new File([o.blob], "picture", { type: o.blob.type }), { att: true, note: App.cur.id }).then(function (m) { return m.id; });
    return keep.then(function (oid) {
      var mark = function () { if (o.whole) { u.removeAttribute("data-orig"); u.removeAttribute("data-crop"); } else { u.setAttribute("data-orig", oid); u.setAttribute("data-crop", o.crop); } };
      if (!file) return (o.whole ? shrink(new File([o.blob], "p", { type: o.blob.type })) : Promise.resolve((function () { var q = 0.86, d = o.canvas.toDataURL("image/webp", q); while (d.length > 700e3 && q > 0.4) { q -= 0.12; d = o.canvas.toDataURL("image/webp", q); } return d; })())).then(function (src) { App.change(function () { im.src = src; mark(); }); return im; });
      return (o.whole ? Promise.resolve({ id: oid }) : new Promise(function (ok, no) { o.canvas.toBlob(function (b) { if (b) ok(b); else no(); }, "image/webp", 0.93); }).then(function (b) { return saveBlob(new File([b], u.getAttribute("data-name") || "picture", { type: "image/webp" }), { att: true, note: App.cur.id }); })).then(function (m) {
        App.change(function () { u.setAttribute("data-file", m.id); mark(); unhydrate(u); hydrate(u); }); return new Promise(function (ok) { setTimeout(function () { ok(u.querySelector("img")); }, 250); });
      });
    });
  }
  /* a picture never sits inside a line of text: it moves to its own line, in front of the text */
  function liftImages() {
    $$("img", App.ed).forEach(function (im) {
      var b = im.parentNode; if (!b || im.closest(".emb") || im.hasAttribute("data-wrap")) return;
      if (b === App.ed) { var w = el("p"); App.ed.insertBefore(w, im); w.appendChild(im); return; }
      if (b.parentNode !== App.ed || !/^(P|H1|H2|H3)$/.test(b.tagName) || !b.textContent.replace(/\u200b/g, "").trim()) return;
      var p = el("p"); App.ed.insertBefore(p, b); p.appendChild(im);
    });
  }

  /* ================================================================ table tools */
  function cellOf(n) { return closestIn("td,th", n); }
  function tableTools(cell) {
    $$(".cur", App.ed).forEach(function (x) { x.classList.remove("cur"); });
    if (!cell || !App.TBL) return;
    cell.classList.add("cur"); App.TBL.at(cell);
  }
  function tableBar(t, box) {
    hideTip(); var p = popAt(t.getBoundingClientRect(), box, { above: true, keep: null }); p.dataset.float = 1; p.dataset.table = 1;
    var r = t.getBoundingClientRect(), s = scroller.getBoundingClientRect(); p.style.left = Math.max(s.left + 6, Math.min(r.left + r.width / 2 - p.offsetWidth / 2, s.right - p.offsetWidth - 6)) + "px"; p.style.top = Math.max(s.top + 6, r.top - p.offsetHeight - 24) + "px"; return p;
  }
  var barOff = App.barOff = function () { App.pops = App.pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); };
  function moveCell(cell, back) {
    var cells = $$("td,th", cell.closest("table")), i = cells.indexOf(cell) + (back ? -1 : 1);
    if (i >= cells.length) { var tr = cell.parentNode, nr = document.createElement("tr"); for (var k = 0; k < tr.cells.length; k++) nr.appendChild(el("td", "", "<br>")); (cell.closest("table").tBodies[0] || tr.parentNode).appendChild(nr); onEdit(); placeCaret(nr.cells[0], true); return; }
    if (i < 0) return;
    var r = document.createRange(); r.selectNodeContents(cells[i]); sel().removeAllRanges(); sel().addRange(r);
  }

  /* ================================================================ slash menu */
  var SLASH = App.SLASH = [
    ["text", "Text", "notes", "Plain paragraph", function () { exec("formatBlock", "<p>"); }, "p paragraph"],
    ["h1", "Heading 1", "H1", "Big section title", function () { exec("formatBlock", "<h1>"); }, "title"],
    ["h2", "Heading 2", "H2", "Medium heading", function () { exec("formatBlock", "<h2>"); }, "subtitle"],
    ["h3", "Heading 3", "H3", "Small heading", function () { exec("formatBlock", "<h3>"); }, ""],
    ["ul", "Bullet list", "ul", "A simple list", function () { exec("insertUnorderedList"); }, "bullets unordered"],
    ["ol", "Numbered list", "ol", "Steps in order", function () { exec("insertOrderedList"); }, "ordered numbers"],
    ["check", "Checklist", "check", "Tick things off", toggleChecklist, "todo to-do task checkbox"],
    ["quote", "Quote", "quote", "Quote or aside", function () { setBlock("blockquote"); }, "blockquote"],
    ["code", "Code block", "codeblock", "Code with spacing kept", function () { exec("formatBlock", "<pre>"); }, "pre snippet"],
    ["key", "Key idea", "callout", "A blue box for what matters", function () { insertCallout("key"); }, "callout important box"],
    ["warn", "Careful", "callout", "An orange warning box", function () { insertCallout("warn"); }, "callout warning box"],
    ["tip", "Tip", "callout", "A green tip box", function () { insertCallout("tip"); }, "callout box"],
    ["q", "Question", "callout", "A purple question box", function () { insertCallout("q"); }, "callout ask box"],
    ["table", "Table", "table", "3 × 3 table", function () { insertTable(3, 3); }, "grid"],
    ["math", "Equation", "sigma", "Maths, with its own keyboard", insertMath, "math formula latex equation"],
    ["smarteq", "Smart equation", "spark", "Type maths your own way", function () { insertSmart(); }, "math formula ai words equation smart"],
    ["diagram", "Diagram", "diagram", "Flowchart, timeline, mind map and more", insertDiagram, "mermaid flowchart mindmap"],
    ["chart", "Chart", "chart", "Bars, lines, a pie or a radar", function () { insertDiagram("Bar chart"); }, "graph bar line pie radar plot data"],
    ["yt", "YouTube video", "yt", "Or just paste its link", askYt, "video embed"],
    ["cols2", "2 columns", "wide", "Side by side", function () { App.ed.focus(); setCols(2); }, "columns split layout"],
    ["cols3", "3 columns", "wide", "Side by side", function () { App.ed.focus(); setCols(3); }, "columns split layout"],
    ["hr", "Divider", "hr", "A line across", function () { insertBlockHTML("<hr>"); }, "line rule separator"],
    ["image", "Image", "image", "Upload a picture", function () { $("#file-img").click(); }, "picture photo"],
    ["link", "Link", "link", "Add a web link", function () { openLink(); }, "url"],
    ["date", "Today's date", "date", "Insert the date", insertDate, "time now"],
    ["ai-sum", "AI: create summary", "spark", "A summary section at the bottom", function () { App.aiRun("summary"); }, "ai"],
    ["ai-fmt", "AI: tidy into study notes", "spark", "Headings, lists, terms", function () { App.aiRun("format"); }, "ai format"],
    ["ai-dg", "AI: create a diagram", "spark", "A picture of what the note says", function () { App.aiRun("diagram"); }, "ai mermaid flowchart chart"],
    ["ai-map", "AI: concept map", "spark", "The note as a mind map", function () { App.aiRun("conceptmap"); }, "ai mind map"],
    ["ai-eq", "AI: clean up equations", "spark", "Typed maths to real equations", function () { App.aiRun("equations"); }, "ai math latex"],
    ["voice", "Voice note", "mic", "Record, get the words and a summary", function () { App.openAi(); App.recordVoice(); }, "audio lecture transcript"],
    ["photo", "Photo to text", "camera", "Read a whiteboard or handwriting", function () { App.openAi(); $("#file-ocr").click(); }, "ocr scan picture"],
    ["ai-quiz", "AI: practice questions", "spark", "Test yourself on it", function () { App.aiRun("quiz"); }, "ai quiz"]
  ];
  App.slash = null;
  function slashCheck() {
    var s = sel();
    if (!s.rangeCount || !s.isCollapsed) return slashClose();
    var n = s.anchorNode, off = s.anchorOffset;
    if (!n || n.nodeType !== 3 || !App.ed.contains(n) || closestIn("pre,code", n)) return slashClose();
    var before = n.nodeValue.slice(0, off), m = before.match(/(^|\s)\/([\w\- ]{0,24})$/);
    if (!m) return slashClose();
    var q = m[2].toLowerCase().trim(), start = off - m[2].length - 1;
    var items = SLASH.filter(function (it) { return !q || (it[1] + " " + it[5] + " " + it[0]).toLowerCase().indexOf(q) >= 0; }); if (q) { var first = function (it) { return it[1].toLowerCase().indexOf(q) === 0 ? 0 : 1; }; items.sort(function (a, b) { return first(a) - first(b); }); }
    if (!items.length || (/\s$/.test(m[2]) && m[2].trim().split(" ").length > 2)) return slashClose();
    if (App.slash && App.slash.node === n && App.slash.start === start && App.slash.q === q) return;
    App.slash = { node: n, start: start, end: off, q: q, items: items, i: 0 };
    slashPaint();
  }
  function slashPaint() {
    var m = el("div", "menu"); m.style.width = "290px";
    m.appendChild(el("div", "mh", App.slash.q ? "Blocks" : "Insert a block"));
    App.slash.items.forEach(function (it, i) {
      var b = el("button", "mi" + (i === App.slash.i ? " act" : ""), '<span class="ic">' + (I[it[2]] ? ic(it[2]) : esc(it[2])) + "</span><span>" + esc(it[1]) + "<small>" + esc(it[3]) + "</small></span>");
      b.type = "button"; b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.addEventListener("click", function () { App.slash.i = i; slashApply(); });
      m.appendChild(b);
    });
    var r = document.createRange(); r.setStart(App.slash.node, App.slash.start); r.setEnd(App.slash.node, App.slash.end);
    var old = App.pops.filter(function (p) { return p.dataset.slash; })[0];
    var p = popAt(rangeRect(r), m); p.dataset.slash = 1; p.dataset.float = 1;
    if (old) old.remove();
    var act = m.querySelector(".act"); if (act) act.scrollIntoView({ block: "nearest" });
  }
  function slashClose() { if (!App.slash) return; App.slash = null; App.pops = App.pops.filter(function (p) { if (p.dataset.slash) { p.remove(); return false; } return true; }); }
  function slashApply() {
    var it = App.slash.items[App.slash.i], s = App.slash; slashClose();
    var r = document.createRange();
    try { r.setStart(s.node, s.start); r.setEnd(s.node, Math.min(s.node.nodeValue.length, s.end + 0)); } catch (e) { return; }
    var cur2 = sel(); cur2.removeAllRanges(); cur2.addRange(r);
    document.execCommand("delete", false, null);
    it[4]();
  }
});
