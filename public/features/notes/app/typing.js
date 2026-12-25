/* While you write: the bar over a selection, keys, pasting, dropping and Markdown shortcuts */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, LISTS = App.LISTS, MAC = App.MAC, MOD = App.MOD, U = App.U, app = App.app, attachFiles = App.attachFiles, cellOf = App.cellOf,
      clean = App.clean, clearFormat = App.clearFormat, closePops = App.closePops, closestIn = App.closestIn, colorSel = App.colorSel,
      curBlock = App.curBlock, el = App.el, embedFile = App.embedFile, esc = App.esc, exec = App.exec, ic = App.ic, insertBlockHTML = App.insertBlockHTML,
      insertHTML = App.insertHTML, insertYt = App.insertYt, linkPeek = App.linkPeek, mdToHtml = App.mdToHtml, menuAt = App.menuAt, moveCell = App.moveCell,
      nodeEl = App.nodeEl, onEdit = App.onEdit, openLink = App.openLink, paintFootSoon = App.paintFootSoon, paintTools = App.paintTools, paper = App.paper,
      pickImg = App.pickImg, placeCaret = App.placeCaret, popAt = App.popAt, rangeIn = App.rangeIn, rangeRect = App.rangeRect, scroller = App.scroller,
      sel = App.sel, setBlock = App.setBlock, sizeTyped = App.sizeTyped, slashApply = App.slashApply, slashCheck = App.slashCheck,
      slashClose = App.slashClose, slashPaint = App.slashPaint, swatchMenu = App.swatchMenu, tableTools = App.tableTools, titleEl = App.titleEl,
      toast = App.toast, toggleChecklist = App.toggleChecklist, topBlock = App.topBlock;
  /* for the other files */
  App.blockOf = blockOf; App.captureAiRange = captureAiRange; App.caretAtStart = caretAtStart; App.hideBubble = hideBubble; App.oneBlock = oneBlock;

  App.bubble = null;
  function hideBubble() { if (App.bubble) { App.bubble.remove(); App.pops = App.pops.filter(function (p) { return p !== App.bubble; }); App.bubble = null; } }
  function showBubble() {
    var r = rangeIn();
    if (!r || r.collapsed || !App.cur || App.cur.trashed || !r.toString().trim()) return hideBubble();
    if (App.pops.some(function (p) { return p !== App.bubble && !p.dataset.table; })) return;
    var bar = el("div", "bubble");
    var B = function (cmd, icon, title, fn) { var b = el("button", "tb-b", ic(icon)); b.type = "button"; b.title = title; b.setAttribute("aria-label", title); b.setAttribute("data-b", cmd); b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.addEventListener("click", fn); bar.appendChild(b); return b; };
    var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    B("bold", "bold", "Bold", function () { exec("bold"); showBubble(); }).classList.toggle("on", q("bold"));
    B("italic", "italic", "Italic", function () { exec("italic"); showBubble(); }).classList.toggle("on", q("italic"));
    B("underline", "underline", "Underline", function () { exec("underline"); showBubble(); }).classList.toggle("on", q("underline"));
    B("strike", "strike", "Strike through", function () { exec("strikeThrough"); showBubble(); }).classList.toggle("on", q("strikeThrough"));
    var cb = B("color", "color", "Text colour", function () { swatchMenu(cb, "color", App.bubble); }), hb = B("hl", "hl", "Highlight", function () { swatchMenu(hb, "hl", App.bubble); });
    B("link", "link", "Link", function () { hideBubble(); openLink(); });
    var mb = B("more", "more", "More", function () {
      var blk = function (t) { return function () { exec("formatBlock", "<" + t + ">"); hideBubble(); }; };
      menuAt(mb, [
        ["heading", "Heading 1", blk("h1"), MOD + (MAC ? "⌥" : "Alt+") + "1"], ["heading", "Heading 2", blk("h2"), MOD + (MAC ? "⌥" : "Alt+") + "2"], ["heading", "Heading 3", blk("h3"), MOD + (MAC ? "⌥" : "Alt+") + "3"], ["notes", "Normal text", blk("p"), MOD + (MAC ? "⌥" : "Alt+") + "0"],
        null,
        ["quote", "Quote", function () { setBlock("blockquote"); hideBubble(); }], ["codeblock", "Code block", function () { setBlock("pre"); hideBubble(); }],
        ["indent", "Indent", function () { exec("indent"); }, "Tab"], ["outdent", "Outdent", function () { exec("outdent"); }, "⇧Tab"],
        ["sub", "Subscript", function () { exec("subscript"); }], ["sup", "Superscript", function () { exec("superscript"); }],
        null,
        ["clear", "Clear formatting", function () { clearFormat(); hideBubble(); }]
      ], { keep: App.bubble });
    });
    mb.setAttribute("aria-haspopup", "menu");
    bar.appendChild(el("span", "tb-sep"));
    var ai = el("button", "tb-b ai-mini", ic("spark") + "<span>Ask AI</span>" + ic("down", ' class="car"')); ai.type = "button"; ai.setAttribute("aria-haspopup", "menu");
    ai.addEventListener("mousedown", function (e) { e.preventDefault(); });
    ai.addEventListener("click", function () {
      captureAiRange();
      menuAt(ai, ["Selected text"].concat(App.aiMenu(), [null, ["send", "Ask AI to\u2026", function () { App.openAi(); setTimeout(function () { var t = $("#ai-ask"); if (t) t.focus(); }, 30); }]]), { keep: App.bubble });
    });
    bar.appendChild(ai);
    var old = App.bubble; App.bubble = popAt(rangeRect(r), bar, { above: true, keep: null }); App.bubble.dataset.float = 1;
    var rr = r.getBoundingClientRect(); App.bubble.style.left = Math.max(8, Math.min(rr.left + rr.width / 2 - App.bubble.offsetWidth / 2, innerWidth - App.bubble.offsetWidth - 8)) + "px";
    App.bubble.style.top = Math.max(8, rr.top - App.bubble.offsetHeight - 8) + "px";
    if (old && old !== App.bubble) old.remove();
  }

  /* ================================================================ editor events (on the paper, so the editor can be swapped) */
  var mouseDown = false;
  paper.addEventListener("mousedown", function (e) {
    mouseDown = true; hideBubble();
    var img = e.target.closest && e.target.closest(".ed img");
    if (img && App.ed.contains(img)) { pickImg(img); return; } /* no preventDefault: that would stop the picture being dragged */
    if (App.selImg) pickImg(null);
  });
  document.addEventListener("mouseup", function () { if (!mouseDown) return; mouseDown = false; setTimeout(function () { onSel(true); }, 0); });
  paper.addEventListener("click", function (e) {
    if (!App.ed.contains(e.target)) return;
    var li = e.target.closest("ul.checklist > li");
    if (li && App.cur && !App.cur.trashed) {
      var r = li.getBoundingClientRect(), fs = parseFloat(getComputedStyle(li).fontSize) || 16;
      if (e.clientX - r.left < fs * 1.5 && e.clientY - r.top < fs * 1.7) { li.setAttribute("data-checked", li.getAttribute("data-checked") === "true" ? "false" : "true"); onEdit(); e.preventDefault(); return; }
    }
    var a = e.target.closest("a");
    if (a && App.ed.contains(a)) { if (e.metaKey || e.ctrlKey) { window.open(a.href, "_blank", "noopener"); e.preventDefault(); } else if (sel().isCollapsed) linkPeek(a); }
  });
  paper.addEventListener("input", function (e) {
    if (!App.ed.contains(e.target) && e.target !== App.ed) return;
    if (!App.ed.firstChild) App.ed.innerHTML = "<p><br></p>";
    sizeTyped();
    if (/^insert(Text|CompositionText|ReplacementText)$/.test(e.inputType || "") && !e.isComposing) { var q = sel(), qn = q.anchorNode, last = qn && qn.nodeType === 3 && q.anchorOffset ? qn.nodeValue.charAt(q.anchorOffset - 1) : e.data; if (last) mdShortcuts(last === "\u00a0" ? " " : last); }
    onEdit(); slashCheck();
  });
  paper.addEventListener("keydown", function (e) {
    if (e.target !== App.ed && !App.ed.contains(e.target)) return;
    var mod = e.metaKey || e.ctrlKey, k = e.key;
    if (App.slash) {
      if (k === "ArrowDown") { App.slash.i = (App.slash.i + 1) % App.slash.items.length; slashPaint(); e.preventDefault(); return; }
      if (k === "ArrowUp") { App.slash.i = (App.slash.i - 1 + App.slash.items.length) % App.slash.items.length; slashPaint(); e.preventDefault(); return; }
      if (k === "Enter" || k === "Tab") { e.preventDefault(); slashApply(); return; }
      if (k === "Escape") { slashClose(); e.preventDefault(); return; }
    }
    if (App.selImg && (k === "Backspace" || k === "Delete")) { App.IMG.remove(App.selImg); closePops(); e.preventDefault(); return; }
    if (mod && !e.altKey) {
      var lk = k.toLowerCase();
      if (lk === "k") { e.preventDefault(); openLink(); return; }
      if (e.shiftKey && lk === "x") { e.preventDefault(); exec("strikeThrough"); return; }
      if (e.shiftKey && lk === "h") { e.preventDefault(); colorSel("bg", App.lastHl); return; }
      if (e.shiftKey && e.code === "Digit7") { e.preventDefault(); exec("insertOrderedList"); return; }
      if (e.shiftKey && e.code === "Digit8") { e.preventDefault(); exec("insertUnorderedList"); return; }
      if (e.shiftKey && e.code === "Digit9") { e.preventDefault(); toggleChecklist(); return; }
      if (lk === "y" && !MAC) { e.preventDefault(); exec("redo"); return; }
      if (lk === "u" || lk === "b" || lk === "i") { setTimeout(function () { onEdit(); paintTools(); }, 0); }
    }
    if (mod && e.altKey && /^Digit[0-3]$/.test(e.code)) { e.preventDefault(); var d = e.code.slice(-1); exec("formatBlock", d === "0" ? "<p>" : "<h" + d + ">"); return; }
    var r = rangeIn(); if (!r) return;
    var b = curBlock();
    if (k === "Tab") {
      var cell = cellOf(r.startContainer);
      if (cell) { e.preventDefault(); moveCell(cell, e.shiftKey); return; }
      e.preventDefault();
      if (b && b.tagName === "PRE") { if (!e.shiftKey) document.execCommand("insertText", false, "  "); return; }
      var eqs = b && b.tagName === "P" && $$(".math[data-block]", b); if (eqs && eqs.length === 1 && LISTS.hollow(b, eqs[0])) { App.EQ.tab(eqs[0], e.shiftKey); return; }
      if (b && b.closest("li")) { exec(e.shiftKey ? "outdent" : "indent"); return; }
      if (!e.shiftKey) document.execCommand("insertText", false, "\u00a0\u00a0\u00a0\u00a0");
      return;
    }
    if (k === "Enter" && !e.shiftKey && b) {
      if (b.tagName === "PRE") {
        e.preventDefault();
        var t = b.textContent, atEnd = r.collapsed && caretAtEnd(b, r);
        if (atEnd && /\n\n?$/.test(t)) {
          var lastText = lastTextNode(b); if (lastText) lastText.nodeValue = lastText.nodeValue.replace(/\n+$/, "");
          var p = el("p", "", "<br>"); b.after(p); placeCaret(p, true); onEdit(); return;
        }
        document.execCommand("insertText", false, atEnd && !/\n$/.test(t) ? "\n\n" : "\n");
        if (atEnd && !/\n$/.test(t)) { var s2 = sel(); s2.modify && s2.modify("move", "backward", "character"); }
        return;
      }
      if (b.tagName === "P" && /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(b.textContent)) { e.preventDefault(); var hr = document.createElement("hr"), np = b.nextElementSibling; b.replaceWith(hr); if (!np || !/^(P|H1|H2|H3|UL|OL)$/.test(np.tagName)) { np = el("p", "", "<br>"); hr.after(np); } placeCaret(np, true); onEdit(); return; }
      if (/^H[1-3]$/.test(b.tagName) && r.collapsed && caretAtEnd(b, r)) { e.preventDefault(); var np2 = el("p", "", "<br>"); b.after(np2); placeCaret(np2, true); onEdit(); return; }
      var cl = b.closest(".callout,.cols");
      if (cl && b.tagName === "P" && !b.textContent.trim() && b === cl.lastElementChild && cl.children.length > 1) { e.preventDefault(); b.remove(); var np3 = el("p", "", "<br>"); cl.after(np3); placeCaret(np3, true); onEdit(); return; }
      var li = b.closest("li");
      if (li && li.parentElement.classList.contains("checklist")) setTimeout(function () { var nb = curBlock(), nl = nb && nb.closest("li"); if (nl && nl !== li && nl.parentElement.classList.contains("checklist")) nl.setAttribute("data-checked", "false"); }, 0);
    }
    if (k === "Backspace" && b && r.collapsed && caretAtStart(b, r)) {
      /* in front of a picture, an equation or a file: only the bullet goes, the thing stays */
      var bl = b.closest("li"), th = bl && $("img,.math,.emb,.pics", bl); if (th && !th.matches(".math") && th.closest(".emb,.pics")) th = th.closest(".pics") || th.closest(".emb");
      if (th && LISTS.own(th) && th.compareDocumentPosition(r.startContainer) !== 0 && beforeIt(r, th)) { e.preventDefault(); App.change(function () { LISTS.undot(th); var c = document.createRange(); c.setStartBefore(th); c.collapse(true); sel().removeAllRanges(); sel().addRange(c); }); return; }
      if (/^H[1-3]$|^PRE$/.test(b.tagName)) { e.preventDefault(); exec("formatBlock", "<p>"); return; }
      if (closestIn("blockquote", b) && b.tagName !== "LI") { e.preventDefault(); setBlock("blockquote"); return; }
      var cl2 = b.closest(".callout,.cols");
      if (cl2 && b === cl2.firstElementChild) { e.preventDefault(); while (cl2.firstChild) cl2.parentNode.insertBefore(cl2.firstChild, cl2); cl2.remove(); placeCaret(b, true); onEdit(); return; }
    }
    if (k === "Escape") { hideBubble(); closePops(); }
  });
  function beforeIt(r, th) { var t = document.createRange(); t.selectNode(th); return r.compareBoundaryPoints(Range.START_TO_START, t) <= 0; }
  function lastTextNode(n) { var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), last = null; while (w.nextNode()) last = w.currentNode; return last; }
  function caretAtEnd(b, r) { var t = document.createRange(); t.selectNodeContents(b); t.setStart(r.endContainer, r.endOffset); return !t.toString().replace(/\u200b/g, "").length && !t.cloneContents().querySelector("img"); }
  function caretAtStart(b, r) { var t = document.createRange(); t.selectNodeContents(b); t.setEnd(r.startContainer, r.startOffset); return !t.toString().replace(/\u200b/g, "").length; }
  /* Markdown as you type */
  function mdShortcuts(ch) {
    var s = sel(); if (!s.isCollapsed || !s.rangeCount) return;
    var n = s.anchorNode, off = s.anchorOffset; if (!n || n.nodeType !== 3) return;
    var b = curBlock(); if (!b || closestIn("pre,code", n)) return;
    var pre = document.createRange(); pre.selectNodeContents(b); pre.setEnd(n, off);
    var head = pre.toString();
    var top = (b.tagName === "P" || (b.tagName === "DIV" && !b.querySelector("div,p,ul,ol,table"))) && (b.parentNode === App.ed || b.parentNode.matches(".callout,.cols"));
    var strip = function () { var r = document.createRange(); r.selectNodeContents(b); r.setEnd(n, off); s.removeAllRanges(); s.addRange(r); document.execCommand("delete", false, null); };
    /* "# ", "- ", "1. ", "[] " and "> " at the start of any line: paragraphs, headings, boxes, columns, table cells, after a soft line break */
    if (/^\s$/.test(ch)) {
      var brs = $$("br", b).filter(function (x) { return x.compareDocumentPosition(n) & 4; }), lastBr = brs.pop(), ln = document.createRange(); if (lastBr) ln.setStartAfter(lastBr); else ln.setStart(b, 0); ln.setEnd(n, off);
      var h2 = ln.toString().replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " "), m = h2.match(/^\s*(#{1,6}|[-*+\u2022\u2013]|\d{1,3}[.)]|\[(?: |x|X)?\]|>)\s$/), tn = b.tagName, li0 = tn === "LI" ? b : null;
      if (m && !(li0 && li0.closest(".checklist")) && !(li0 && /^[#>[]/.test(m[1]))) {
        var k = m[1], num = /^\d/.test(k), want = num ? "OL" : "UL";
        if (li0 && (li0.parentNode.tagName === want)) { /* already that kind of list: leave the text alone */ }
        else {
          s.removeAllRanges(); s.addRange(ln); document.execCommand("delete", false, null);
          if (lastBr) { document.execCommand("delete", false, null); document.execCommand("insertParagraph", false, null); }
          if (k[0] === "#") { exec("formatBlock", "<h" + Math.min(3, k.length) + ">"); return; }
          if (k === ">") { exec("formatBlock", "<blockquote>"); return; }
          if (/^H[1-3]$/.test(tn)) exec("formatBlock", "<p>");
          if (k[0] === "[") { toggleChecklist(); if (/x/i.test(k)) { var cl0 = curBlock() && curBlock().closest("li"); if (cl0) cl0.setAttribute("data-checked", "true"); } return; }
          exec(num ? "insertOrderedList" : "insertUnorderedList"); var st0 = parseInt(k, 10), ol0 = num && curBlock() && curBlock().closest("ol"); if (ol0 && st0 > 1 && ol0.children.length === 1) ol0.setAttribute("start", st0); return;
        }
      }
    }
    var dm = ch === "$" && /(\$\$?)([^\s$](?:[^$]*[^\s$])?)\1$/.exec(head); /* $x^2$ in the line, $$x^2$$ on its own */
    if (dm && head.charAt(head.length - dm[0].length - 1) !== "$" && /[a-zA-Z=\\]/.test(dm[2]) && off >= dm[0].length) {
      var dr = document.createRange(); dr.setStart(n, off - dm[0].length); dr.setEnd(n, off); s.removeAllRanges(); s.addRange(dr);
      if (dm[1] === "$$" && (top || b.tagName === "LI") && b.textContent.replace(/\u200b/g, "").trim() === dm[0]) { document.execCommand("delete", false, null); insertBlockHTML("<p>" + HubMath.span(MathRead.guess(dm[2]), true) + "</p>"); } else insertHTML(HubMath.span(MathRead.guess(dm[2])) + "\u200b"); onEdit(); return;
    }
    if (ch === "`" && top && /^```$/.test(head)) { strip(); exec("formatBlock", "<pre>"); return; }
    if (ch === " ") {
      var um = head.match(/(https?:\/\/[^\s]+[^\s.,;:!?)])\s$/);
      if (um && !closestIn("a", n)) {
        var len = um[1].length + 1, r0 = document.createRange();
        if (off - len >= 0) { r0.setStart(n, off - len); r0.setEnd(n, off - 1); s.removeAllRanges(); s.addRange(r0); document.execCommand("createLink", false, um[1]); var after = sel(); after.collapseToEnd(); }
        return;
      }
    }
    var txt = n.nodeValue.slice(0, off), mm, tag;
    if (ch === "*" && (mm = txt.match(/\*\*([^*\s][^*]*?)\*\*$/))) tag = "bold";
    else if (ch === "~" && (mm = txt.match(/~~([^~\s][^~]*?)~~$/))) tag = "strikeThrough";
    else if (ch === "_" && (mm = txt.match(/(?:^|\s)_([^_\s][^_]*?)_$/))) tag = "italic";
    else if (ch === "`" && (mm = txt.match(/`([^`\s][^`]*?)`$/))) tag = "code";
    else if (ch === "=" && (mm = txt.match(/==([^=\s][^=]*?)==$/))) tag = "mark";
    if (!tag) return;
    var full = mm[0].replace(/^\s/, ""), inner = mm[1], start = off - full.length;
    var rr = document.createRange(); rr.setStart(n, start); rr.setEnd(n, off); s.removeAllRanges(); s.addRange(rr);
    if (tag === "code") { document.execCommand("insertHTML", false, "<code>" + esc(inner) + "</code>\u200b"); return; }
    document.execCommand("insertText", false, inner);
    var s3 = sel(), an = s3.anchorNode, ao = s3.anchorOffset;
    var r3 = document.createRange(); r3.setStart(an, Math.max(0, ao - inner.length)); r3.setEnd(an, ao); s3.removeAllRanges(); s3.addRange(r3);
    if (tag === "mark") colorSel("bg", App.lastHl); else document.execCommand(tag, false, null);
    s3 = sel(); s3.collapseToEnd();
    if (tag !== "mark") { try { if (document.queryCommandState(tag)) document.execCommand(tag, false, null); } catch (e) {} }
  }
  /* paste and drop */
  paper.addEventListener("paste", function (e) {
    if (!App.ed.contains(e.target) && e.target !== App.ed) return;
    var cd = e.clipboardData; if (!cd) return;
    var ps = NoteClean.pics(cd).concat([].filter.call(cd.files || [], function (f) { return !/^image\//.test(f.type); }));
    if (ps.length) { e.preventDefault(); attachFiles(ps); return; }
    var r = rangeIn(), inPre = r && closestIn("pre", r.startContainer);
    var html = cd.getData("text/html"), text = cd.getData("text/plain"), vid = !inPre && (!r || r.collapsed) && HubPlayer.yt(text), cell0 = r && cellOf(r.startContainer);
    e.preventDefault();
    if (vid) return insertYt(vid);
    if (!inPre && App.TBL) { /* a table, from a spreadsheet, a PDF, Markdown or plain columns */
      var hasT = /<table[\s>]/i.test(html), rich = /<(p|li|h[1-6]|pre|code)[\s>]/i.test(html), rows = hasT || (rich && text.indexOf("\t") < 0) ? null : App.TBL.rowsOf(text);
      if (hasT && cell0) { var td = document.createElement("div"); td.innerHTML = clean(html); var tt = td.querySelector("table"); rows = tt && [].map.call(tt.rows, function (x) { return [].map.call(x.cells, function (y) { return y.textContent.replace(/\s+/g, " ").trim(); }); }); }
      if (rows && cell0) return App.TBL.fill(rows);
      if (rows) return App.change(function () { insertBlockHTML(App.TBL.html(rows)); });
    }
    if (inPre || (!html && !text)) { document.execCommand("insertText", false, text || ""); onEdit(); return; }
    if (html && !/^\s*<meta[^>]*>\s*$/i.test(html)) {
      var own = /class="(callout|checklist)"/.test(html) && /data-(kind|checked)/.test(html);
      var c = clean(html.replace(/<!--[\s\S]*?-->/g, ""), own);
      if (/<table/.test(c)) { /* first row of plain cells that reads like headings */
        var hd = document.createElement("div"); hd.innerHTML = c; $$("table", hd).forEach(function (t) { if (t.tHead || t.querySelector("th") || t.querySelector("[rowspan],[colspan]")) return; if (NoteTable.headed([].map.call(t.rows, function (x) { return [].map.call(x.cells, function (y) { return y.textContent.trim(); }); }))) { var f = t.rows[0], h = t.createTHead(); [].slice.call(f.cells).forEach(function (y) { var n = document.createElement("th"); n.innerHTML = y.innerHTML; y.replaceWith(n); }); h.appendChild(f); } }); c = hd.innerHTML;
        if (hd.children.length === 1 && hd.firstElementChild.tagName === "TABLE") return App.change(function () { insertBlockHTML(c); });
      }
      if (c.trim()) { document.execCommand("insertHTML", false, c); onEdit(); return; }
      if (/<img[\s>]/i.test(html)) return toast(NoteClean.noPic);
    }
    if (/\\\(|\\\[|\$\$|\$[^$\n]*[\\^_=][^$\n]*\$/.test(text)) { document.execCommand("insertHTML", false, clean(HubMath.fromAi(mdToHtml(text, true)))); onEdit(); return; }
    var lines = text.split(/\r?\n/), mdish = lines.filter(function (l) { return /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s|```|\|.*\|)/.test(l) || /\*\*[^*]+\*\*/.test(l); }).length;
    if (mdish >= 2 || (mdish >= 1 && lines.length >= 3)) { document.execCommand("insertHTML", false, clean(mdToHtml(text, true))); onEdit(); return; }
    if (/^https?:\/\/\S+$/.test(text.trim()) && r && !r.collapsed) { exec("createLink", text.trim()); return; }
    document.execCommand("insertText", false, text); onEdit();
  });
  /* a picture pasted while nothing is being typed in, or in the title, still goes into the note */
  document.addEventListener("paste", function (e) {
    if (e.defaultPrevented || !App.cur || App.cur.trashed || !e.clipboardData || app.classList.contains("file-mode") || document.querySelector("dialog[open]")) return;
    if (e.target !== titleEl && e.target !== document.body && !(paper.contains(e.target) && !e.target.closest("input,textarea,select"))) return;
    var ps = NoteClean.pics(e.clipboardData); if (!ps.length) return; e.preventDefault(); attachFiles(ps, App.noteSpot());
  });
  /* dropping files into a note: no big overlay, just a caret where the file will land */
  var fileDrag = false, dropCaret = null;
  function isFileDrag(e) { var ty = [].slice.call(e.dataTransfer && e.dataTransfer.types || []); return ty.indexOf("Files") >= 0 || !!(App.dragNode && App.dragNode.k === "file"); }
  function dropAt(e) { var at = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null; return at && App.ed.contains(at.startContainer) ? at : null; }
  function hideDropCaret() { fileDrag = false; if (dropCaret) dropCaret.hidden = true; }
  scroller.addEventListener("dragover", function (e) {
    if (App.dragImg || !App.cur || App.cur.trashed || !isFileDrag(e)) return;
    e.preventDefault(); try { e.dataTransfer.dropEffect = "copy"; } catch (x) {}
    fileDrag = true;
    if (!dropCaret) { dropCaret = el("div", "drop-caret"); document.body.appendChild(dropCaret); }
    var at = dropAt(e), r = null;
    if (at) { var rs = at.getClientRects(); r = rs.length ? rs[0] : null; if (!r || (!r.height && !r.top)) { var b = topBlock(nodeEl(at.startContainer) || App.ed); r = b && b.getBoundingClientRect(); if (r) r = { left: r.left, top: r.top, height: Math.min(r.height, 28) }; } }
    if (!r) { var last = App.ed.lastElementChild, lr = last ? last.getBoundingClientRect() : App.ed.getBoundingClientRect(); r = { left: lr.left, top: lr.bottom + 4, height: 22 }; }
    dropCaret.hidden = false; dropCaret.style.left = (r.left - 1) + "px"; dropCaret.style.top = r.top + "px"; dropCaret.style.height = Math.max(16, r.height) + "px";
  });
  scroller.addEventListener("dragleave", function (e) { if (!e.relatedTarget || !scroller.contains(e.relatedTarget)) hideDropCaret(); });
  document.addEventListener("dragend", hideDropCaret, true);
  document.addEventListener("drop", function () { setTimeout(hideDropCaret, 0); }, true);
  scroller.addEventListener("drop", function (e) {
    if (!fileDrag || App.dragImg) return; e.preventDefault(); hideDropCaret();
    var fs = [].slice.call(e.dataTransfer.files || []), at = dropAt(e);
    if (!fs.length && App.dragNode && App.dragNode.k === "file") { if (at) { sel().removeAllRanges(); sel().addRange(at); } embedFile(App.dragNode.id); return; }
    if (fs.length) attachFiles(fs, at);
  });

  /* ================================================================ selection watching */
  App.lastSpot = null; /* where the cursor was last: AI answers go there */
  App.aiRange = null;
  function blockOf(n) { var e = nodeEl(n); var b = e && e.closest("p,h1,h2,h3,li,pre,td,th,blockquote"); return b && App.ed.contains(b) ? b : null; }
  /* a triple-click selects into the start of the next block: end it at the end of the first */
  function tidyRange(r) {
    var b1 = blockOf(r.startContainer), b2 = blockOf(r.endContainer);
    if (b1 && b2 && b1 !== b2 && !b1.contains(b2) && caretAtStart(b2, (function () { var c = r.cloneRange(); c.collapse(false); return c; })())) r.setEnd(b1, b1.childNodes.length);
    return r;
  }
  function oneBlock(r) { var b1 = blockOf(r.startContainer); return !!b1 && b1 === blockOf(r.endContainer); }
  function captureAiRange() { var r = rangeIn(); App.aiRange = r && !r.collapsed && r.toString().trim() ? tidyRange(r.cloneRange()) : null; }
  function onSel(fromMouse) {
    paintTools(); paintFootSoon();
    var r = rangeIn(); if (r && closestIn(".ai-sug", r.startContainer)) return; /* reading a suggestion doesn't move the spot it's for */
    if (r) {
      if (!App.lastSpot || App.lastSpot.startContainer !== r.startContainer || App.lastSpot.startOffset !== r.startOffset) App.nextFs = 0;
      App.lastSpot = r.cloneRange(); captureAiRange(); if (U.ai) App.paintScope();
      var cell = cellOf(r.startContainer);
      if (cell && !cell.classList.contains("cur")) tableTools(cell);
      if (!cell && App.TBL && !App.TBL.picked()) App.TBL.leave(); if (!cell && $(".cur", App.ed)) { $$(".cur", App.ed).forEach(function (x) { x.classList.remove("cur"); }); App.pops = App.pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); }
    }
    if (!mouseDown) { if (r && !r.collapsed && !(App.SUG && closestIn(".ai-old,.ai-dim", r.startContainer))) showBubble(); else hideBubble(); }
  }
  var selT = 0;
  document.addEventListener("selectionchange", function () {
    clearTimeout(selT);
    selT = setTimeout(function () { if (document.activeElement === App.ed || rangeIn()) { onSel(); if (App.slash) slashCheck(); } }, 60);
  });
});
