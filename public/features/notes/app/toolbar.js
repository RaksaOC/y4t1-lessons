/* The bar over the page: what it shows and what each button does */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, U = App.U, applyEdPrefs = App.applyEdPrefs, buildType = App.buildType, clamp = App.clamp, closePops = App.closePops,
      closestIn = App.closestIn, colsNow = App.colsNow, curBlock = App.curBlock, el = App.el, exec = App.exec, ic = App.ic, inlineCode = App.inlineCode,
      insertBlockHTML = App.insertBlockHTML, insertBoard = App.insertBoard, insertCallout = App.insertCallout, insertDiagram = App.insertDiagram,
      insertMath = App.insertMath, menuAt = App.menuAt, nodeEl = App.nodeEl, openLink = App.openLink, placeCaret = App.placeCaret, popAt = App.popAt,
      rangeIn = App.rangeIn, setBlock = App.setBlock, setCols = App.setCols, small = App.small, swatchMenu = App.swatchMenu, tableMenu = App.tableMenu,
      toggleChecklist = App.toggleChecklist, toggleOff = App.toggleOff;
  /* for the other files */
  App.addToolOverflow = addToolOverflow; App.imgAlign = imgAlign; App.imgWrap = imgWrap; App.paintImgTools = paintImgTools; App.paintTools = paintTools;
  App.setImgAlign = setImgAlign; App.setImgWrap = setImgWrap;

  /* the buttons, their order and their icons: note-bar.js. The share page has the same bar (share-bar.js) */
  function buildToolbar() { $("#toolbar").innerHTML = NoteBar.html(App.lastHl); buildType(); }
  /* when the bar is too narrow, whole groups move (last first) into the ... menu */
  function fitToolbar() {
    var tb = $("#toolbar"); if (!tb || !tb.offsetParent) return;
    var gs = $$(".tb-g", tb); gs.forEach(function (x) { x.hidden = false; });
    if (!small()) for (var i = gs.length - 1; i >= 1 && tb.scrollWidth > tb.clientWidth + 1; i--) gs[i].hidden = true;
    $("#more-btn").classList.toggle("has-ovf", gs.some(function (x) { return x.hidden; }));
  }
  if (window.ResizeObserver) { var tbRO = new ResizeObserver(function () { fitToolbar(); }); tbRO.observe($("#toolbar")); if ($("#tb-type")) tbRO.observe($("#tb-type")); }
  window.addEventListener("resize", fitToolbar);
  function addToolOverflow(p) {
    var hid = $$("#toolbar .tb-g[hidden]"); if (!p || !hid.length) return;
    var box = el("div", "tb-ovf"); box.innerHTML = NoteBar.more(hid);
    var m = $(".menu", p); m.insertBefore(box, m.firstChild);
    box.addEventListener("mousedown", function (e) { e.preventDefault(); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".tb-b"); if (!b) return;
      var r = b.getBoundingClientRect(), at = { getBoundingClientRect: function () { return r; } };
      closePops(); tbRun(b.getAttribute("data-cmd"), at);
    });
    var pr = p.getBoundingClientRect(); if (pr.bottom > innerHeight - 8) p.style.top = Math.max(8, innerHeight - pr.height - 8) + "px";
  }
  var blkDD = null;
  buildToolbar();
  var CMD = {
    bold: function () { exec("bold"); }, italic: function () { exec("italic"); }, underline: function () { exec("underline"); }, strike: function () { exec("strikeThrough"); },
    code: inlineCode, sub: function () { exec("subscript"); }, sup: function () { exec("superscript"); },
    ul: function () { exec("insertUnorderedList"); }, ol: function () { exec("insertOrderedList"); }, check: toggleChecklist,
    list: cycleList, align: cycleAlign, spacing: function () { spacingPop($('#toolbar [data-cmd="spacing"]')); },
    link: function () { openLink(); }, image: function () { $("#file-img").click(); },
    codeblock: function () { setBlock("pre"); }, quote: function () { setBlock("blockquote"); }, hr: function () { insertBlockHTML("<hr>"); },
    find: function () { App.openFind(); },
    math: insertMath, diagram: insertDiagram, canvas: insertBoard, attach: function () { $("#file-att").click(); }
  };
  $("#toolbar").addEventListener("mousedown", function (e) { if (e.target.closest(".tb-b")) e.preventDefault(); });
  $("#toolbar").addEventListener("click", function (e) { var b = e.target.closest(".tb-b"); if (b) tbRun(b.getAttribute("data-cmd"), b); });
  function tbRun(c, b) {
    if (!App.cur || App.cur.trashed) return;
    if (c === "spacing") return spacingPop(b);
    if (!rangeIn() && c !== "find" && c !== "undo" && c !== "redo") placeCaret(App.ed, false);
    if (CMD[c]) return CMD[c]();
    if (c === "color" || c === "hl") return swatchMenu(b, c);
    if (c === "callout") return menuAt(b, NoteBar.CALLOUTS.map(function (x) { return ["callout", x[1], function () { insertCallout(x[0]); }]; }));
    if (c === "table") return tableMenu(b);
  }
  /* one list button: none → bullets → numbers → checklist → none */
  var LIST_STEPS = NoteBar.LISTS;
  /* one align button too: left → centre → right → justified → left */
  var ALIGNS = NoteBar.ALIGNS;
  function alignNow() { for (var i = 1; i < ALIGNS.length; i++) { try { if (document.queryCommandState(ALIGNS[i][1])) return i; } catch (e) {} } return 0; }
  function cycleAlign() {
    if (App.selImg && App.ed.contains(App.selImg)) { /* a picked picture: in line it moves left / centre / right, wrapped it swaps sides */
      var w = imgWrap(App.selImg);
      if (w) setImgWrap(App.selImg, w === "left" ? "right" : "left");
      else { var order = ["left", "center", "right"]; setImgAlign(App.selImg, order[(order.indexOf(imgAlign(App.selImg)) + 1) % 3]); }
      return;
    }
    var a = ALIGNS[(alignNow() + 1) % ALIGNS.length]; exec(a[1]); paintTools();
  }
  /* pictures follow the text alignment of their line, or wrap with the text beside them */
  function imgHost(im) { return im.closest(".emb") || im; }
  function imgWrap(im) { return imgHost(im).getAttribute("data-wrap") || ""; }
  function imgAlign(im) {
    var h = imgHost(im); if (h !== im) return h.getAttribute("data-al") || "left";
    var b = im.parentNode, a = b && b !== App.ed ? getComputedStyle(b).textAlign : "left";
    return a === "center" ? "center" : a === "right" || a === "end" ? "right" : "left";
  }
  function setImgAlign(im, a) {
    var h = imgHost(im);
    if (h !== im) { if (a === "left") h.removeAttribute("data-al"); else h.setAttribute("data-al", a); }
    else { var b = im.parentNode; if (b && b !== App.ed && /^(P|DIV|H1|H2|H3|LI|TD|TH)$/.test(b.tagName)) b.style.textAlign = a === "left" ? "" : a; }
    h.removeAttribute("data-wrap");
    paintImgTools();
  }
  function setImgWrap(im, side) {
    var h = imgHost(im);
    if (side) {
      h.setAttribute("data-wrap", side);
      var pw = parseInt(h.getAttribute("data-pw"), 10) || (h === im ? Math.round(im.getBoundingClientRect().width / App.ed.getBoundingClientRect().width * 100) : 78);
      if (pw > 60) { pw = 45; if (h !== im) { im.parentNode.style.width = pw + "%"; h.setAttribute("data-pw", pw); h.style.setProperty("--pw", pw + "%"); } else { im.style.width = pw + "%"; im.setAttribute("data-pw", pw); im.removeAttribute("data-w"); } }
    } else h.removeAttribute("data-wrap");
    paintImgTools();
  }
  function paintImgTools() {
    var ab = $('#toolbar [data-cmd="align"]'); if (!ab || !App.selImg) return;
    var w = imgWrap(App.selImg), a = w || imgAlign(App.selImg), A = ALIGNS[a === "center" ? 1 : a === "right" ? 2 : 0];
    ab.dataset.k = "img"; ab.innerHTML = ic(A[2]); ab.title = w ? "Picture wraps on the " + w + ". Click to swap sides" : "Picture: " + A[3]; ab.classList.toggle("on", a !== "left");
  }
  /* spacing: letter and line spacing for the note, and the text position of the selection */
  function spacingPop(anchor) {
    if (toggleOff(anchor)) return;
    var wrap = el("div", "spc"), pos = function () { var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } }; return q("superscript") ? "sup" : q("subscript") ? "sub" : "none"; };
    wrap.innerHTML = NoteBar.spacing({ ls: U.ls != null ? U.ls : 0, lh: U.lh != null ? U.lh : 1.72 }, colsNow());
    wrap.addEventListener("mousedown", function (e) { if (e.target.closest("[data-cl]")) e.preventDefault(); });
    wrap.addEventListener("click", function (e) { var b = e.target.closest("[data-cl]"); if (!b) return; setCols(+b.getAttribute("data-cl")); $$("[data-cl]", wrap).forEach(function (x) { x.setAttribute("aria-checked", colsNow() === +x.getAttribute("data-cl")); }); });
    var lim = { ls: [-100, 400, 0], lh: [0.8, 2.6, 1.72] };
    var set = function (key, v, from) {
      v = parseFloat(v); if (isNaN(v)) return;
      v = clamp(v, lim[key][0], lim[key][1]); v = key === "lh" ? Math.round(v * 100) / 100 : Math.round(v);
      U[key] = v === lim[key][2] ? undefined : v; App.saveUSoon(); applyEdPrefs();
      if (from !== "r") $('[data-spc="' + key + '"]', wrap).value = v;
      if (from !== "n") $('[data-spn="' + key + '"]', wrap).value = v;
    };
    var paintPos = function () { var p = pos(); $$("[data-pos]", wrap).forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-pos") === p); }); };
    wrap.addEventListener("input", function (e) { var k = e.target.getAttribute("data-spc"); if (k) set(k, e.target.value, "r"); });
    wrap.addEventListener("change", function (e) { var k = e.target.getAttribute("data-spn"); if (k) set(k, e.target.value, "x"); });
    wrap.addEventListener("keydown", function (e) { var k = e.target.getAttribute("data-spn"); if (k && e.key === "Enter") { e.preventDefault(); set(k, e.target.value, "x"); } });
    wrap.addEventListener("mousedown", function (e) { if (e.target.closest("[data-pos]")) e.preventDefault(); });
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pos]"); if (!b) return;
      var want = b.getAttribute("data-pos"), now = pos();
      if (now !== "none") exec(now === "sup" ? "superscript" : "subscript");
      if (want !== "none" && want !== now) exec(want === "sup" ? "superscript" : "subscript");
      paintPos();
    });
    popAt(anchor, wrap, { cls: "spc-pop" }); paintPos();
  }
  function listKind() {
    var b = curBlock(), li = b && b.closest && b.closest("li"), lst = li && li.parentElement;
    if (!lst || !App.ed.contains(lst)) return "none";
    return lst.classList.contains("checklist") ? "check" : lst.tagName === "OL" ? "ol" : "ul";
  }
  function cycleList() {
    var k = listKind();
    if (k === "none") exec("insertUnorderedList");
    else if (k === "ul") exec("insertOrderedList");
    else if (k === "ol") { exec("insertUnorderedList"); toggleChecklist(); }
    else { toggleChecklist(); exec("insertUnorderedList"); }
    paintTools();
  }
  function paintTools() {
    if (!App.cur) return;
    var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    var on = function (c, v) { var b = $('#toolbar [data-cmd="' + c + '"]'); if (b) b.classList.toggle("on", !!v); };
    var r = rangeIn(), b = curBlock();
    var inChk = !!(b && b.closest && b.closest("ul.checklist"));
    on("bold", r && q("bold") && !(b && /^H[1-3]$/.test(b.tagName))); on("italic", r && q("italic")); on("underline", r && q("underline")); on("strike", r && q("strikeThrough"));
    var lb = $('#toolbar [data-cmd="list"]');
    if (lb) { var lk = r ? listKind() : "none", st = LIST_STEPS[lk]; if (lb.dataset.k !== lk) { lb.dataset.k = lk; lb.innerHTML = ic(st[0]); } lb.classList.toggle("on", lk !== "none"); lb.title = st[1]; lb.setAttribute("aria-label", "List style: " + st[1]); }
    var ab = $('#toolbar [data-cmd="align"]');
    if (ab) { var ai = r ? alignNow() : 0, A = ALIGNS[ai]; if (ab.dataset.k !== A[0]) { ab.dataset.k = A[0]; ab.innerHTML = ic(A[2]); } ab.title = A[3]; ab.setAttribute("aria-label", "Align: " + A[3]); ab.classList.toggle("on", ai > 0); }
    on("code", r && closestIn("code", r.startContainer) && !closestIn("pre", r.startContainer));
    on("link", r && closestIn("a", r.startContainer));
    on("quote", b && closestIn("blockquote", b)); on("codeblock", b && b.tagName === "PRE");
    var swc = $("#sw-color"); if (swc && r) { var col = getComputedStyle(nodeEl(r.startContainer)).color; swc.style.background = col; }
  }
});
