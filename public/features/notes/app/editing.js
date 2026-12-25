/* What is selected, and the formatting commands */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, LISTS = App.LISTS, U = App.U, bare = App.bare, clamp = App.clamp, el = App.el, esc = App.esc, isDeck = App.isDeck,
      onEdit = App.onEdit, paper = App.paper, scroller = App.scroller, serialize = App.serialize, textOf = App.textOf, titleEl = App.titleEl,
      toast = App.toast;
  /* for the other files */
  App.askDiagram = askDiagram; App.askYt = askYt; App.clearFormat = clearFormat; App.closestIn = closestIn; App.colorSel = colorSel;
  App.colsNow = colsNow; App.curBlock = curBlock; App.editDiagram = editDiagram; App.editMath = editMath; App.editSmart = editSmart; App.exec = exec;
  App.inlineCode = inlineCode; App.insertBlockHTML = insertBlockHTML; App.insertCallout = insertCallout; App.insertDate = insertDate;
  App.insertDiagram = insertDiagram; App.insertHTML = insertHTML; App.insertMath = insertMath; App.insertSmart = insertSmart;
  App.insertTable = insertTable; App.insertYt = insertYt; App.nodeEl = nodeEl; App.placeCaret = placeCaret; App.rangeIn = rangeIn; App.sel = sel;
  App.setBlock = setBlock; App.setCols = setCols; App.sizeNow = sizeNow; App.sizeTyped = sizeTyped; App.stay = stay; App.textSize = textSize;
  App.toggleChecklist = toggleChecklist; App.topBlock = topBlock;

  function sel() { return window.getSelection(); }
  function rangeIn() { var s = sel(); if (!s.rangeCount) return null; var r = s.getRangeAt(0); return App.ed.contains(r.commonAncestorContainer) ? r : null; }
  function nodeEl(n) { return n && (n.nodeType === 1 ? n : n.parentElement); }
  function curBlock() {
    var r = rangeIn(); if (!r) return null;
    var e = nodeEl(r.startContainer);
    if (e === App.ed) { var ch = App.ed.childNodes[r.startOffset] || App.ed.childNodes[r.startOffset - 1]; e = nodeEl(ch) || App.ed; }
    var b = e && e.closest("p,h1,h2,h3,li,blockquote,pre,td,th,div.callout");
    return b && App.ed.contains(b) ? b : null;
  }
  function topBlock(n) { n = nodeEl(n); while (n && n.parentNode && n.parentNode !== App.ed) n = n.parentNode; return n && n.parentNode === App.ed ? n : null; }
  /* taking an AI answer or an undo puts the cursor somewhere, and the browser would scroll there: the page stays where it is */
  function stay(fn, list) {
    /* list: the blocks on screen now, which come back as the note's own. A version with its changes marked is taller than the text it becomes, so the paragraph you see is held, not the distance from the top */
    var y = scroller.scrollTop, top = scroller.getBoundingClientRect().top, k = list ? [].findIndex.call(list, function (x) { return x.getBoundingClientRect().bottom > top + 60; }) : -1, at = k >= 0 ? list[k].getBoundingClientRect().top : 0;
    var back = function () { var x = k >= 0 && App.ed.children[k], to = x ? scroller.scrollTop + x.getBoundingClientRect().top - at : y; if (Math.abs(scroller.scrollTop - to) > 1) scroller.scrollTo({ top: to, behavior: "instant" }); };
    try { return fn(); } finally { back(); requestAnimationFrame(function () { back(); requestAnimationFrame(back); }); }
  }
  function placeCaret(node, atStart) {
    node.focus && node !== App.ed && App.ed.focus();
    if (node === App.ed) App.ed.focus();
    var r = document.createRange(), s = sel();
    r.selectNodeContents(node); r.collapse(!!atStart);
    s.removeAllRanges(); s.addRange(r);
  }
  function exec(c, v) { if (document.activeElement !== App.ed) App.ed.focus(); try { document.execCommand(c, false, v == null ? null : v); } catch (e) {} onEdit(); App.paintTools(); }
  function insertHTML(h) { exec("insertHTML", h); }
  function closestIn(sel_, n) { var e = nodeEl(n); var r = e && e.closest(sel_); return r && App.ed.contains(r) ? r : null; }
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}

  /* ================================================================ formatting commands */
  var TEXT_COLORS = App.TEXT_COLORS = NoteBar.COLORS, HL_COLORS = App.HL_COLORS = NoteBar.HIGHLIGHTS;
  App.lastHl = HL_COLORS[1][0];
  /* colour the selection: run the browser's command with a marker colour, then set the real value (or none) on what it made */
  function colorSel(prop, val) {
    var marker = prop === "color" ? "rgb(1, 2, 3)" : "rgb(3, 2, 1)";
    try { document.execCommand("styleWithCSS", false, true); } catch (e) {}
    exec(prop === "color" ? "foreColor" : "hiliteColor", marker);
    try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
    $$("[style]", App.ed).forEach(function (x) {
      var cs = prop === "color" ? x.style.color : x.style.backgroundColor;
      if (cs !== marker) return;
      if (prop === "color") x.style.color = val || ""; else x.style.backgroundColor = val || "";
      if (!x.getAttribute("style")) x.removeAttribute("style");
      if (x.tagName === "SPAN" && !x.attributes.length) { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); }
    });
    $$("font[color]", App.ed).forEach(function (f) { if (/^#010203$/i.test(f.getAttribute("color"))) { var sp = document.createElement("span"); if (val) sp.style.color = val; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); } });
    if (prop === "bg" && val) App.lastHl = val;
    onEdit();
  }
  /* text size: the selected words, or what you type next where the cursor is. The rest of the note keeps its size */
  App.nextFs = 0;
  function sizeSpot() { var r = rangeIn(); if (r) return r; return App.lastSpot && App.ed.contains(App.lastSpot.startContainer) ? App.lastSpot : null; }
  function sizeNow() { if (App.nextFs) return App.nextFs; var r = sizeSpot(), n = r && r.startContainer; if (n && !r.collapsed && n.nodeType === 3 && r.startOffset === n.length) { var w = document.createTreeWalker(App.ed, 4); w.currentNode = n; n = w.nextNode() || n; } n = n && nodeEl(n); return Math.round(n && App.ed.contains(n) ? parseFloat(getComputedStyle(n).fontSize) : U.size); }
  function setFs(x, v) { x.removeAttribute("size"); x.setAttribute("data-fs", v); x.style.fontSize = v + "px"; $$("[data-fs]", x).forEach(function (y) { y.removeAttribute("data-fs"); y.style.fontSize = ""; if (!y.getAttribute("style")) y.removeAttribute("style"); }); }
  function textSize(v, stay) {
    v = clamp(Math.round(v), 6, 144); if (!App.cur || App.cur.trashed) return; var r = sizeSpot(), inBox = stay && document.activeElement === $("#ft-size"); if (!r) { placeCaret(App.ed, false); r = rangeIn(); }
    r = r.cloneRange(); App.ed.focus({ preventScroll: true }); sel().removeAllRanges(); sel().addRange(r); try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
    document.execCommand("fontSize", false, "7"); var made = $$('font[size="7"]', App.ed);
    if (r.collapsed || !made.length) App.nextFs = v; else { App.nextFs = 0; made.forEach(function (x) { setFs(x, v); }); var q = document.createRange(); q.setStartBefore(made[0]); q.setEndAfter(made[made.length - 1]); sel().removeAllRanges(); sel().addRange(q); App.lastSpot = q.cloneRange(); onEdit(); }
    $("#ft-size").value = v; if (inBox) $("#ft-size").focus();
  }
  /* the words typed after picking a size */
  function sizeTyped() { var f = $$('font[size="7"]', App.ed); if (f.length) f.forEach(function (x) { setFs(x, App.nextFs || U.size); }); if (f.length) App.nextFs = 0; }
  /* two or three columns for the selected blocks; 1 puts them back */
  function colsNow() { var r = sizeSpot(), c = r && closestIn(".cols", r.startContainer); return c ? +c.getAttribute("data-n") || 2 : 1; }
  function setCols(n) {
    var r = sizeSpot(); if (!r || !App.cur || App.cur.trashed) return; var c = closestIn(".cols", r.startContainer);
    if (c) return App.change(function () { if (n > 1) c.setAttribute("data-n", n); else { var f = c.firstChild; $$("[data-br]", c).forEach(function (x) { x.removeAttribute("data-br"); }); while (c.firstChild) c.before(c.firstChild); c.remove(); if (f && f.nodeType === 1) placeCaret(f, true); } });
    if (n < 2) return; if (r.collapsed) return App.change(function () { /* nothing selected: empty columns, ready to write in */
      var w = el("div", "cols", "<p><br></p>" + '<p data-br="1"><br></p>'.repeat(n - 1)), t = topBlock(r.startContainer); w.setAttribute("data-n", n); if (t && t.tagName === "P" && !t.textContent.replace(/\u200b/g, "").trim() && !t.querySelector("img,.math,.emb")) t.replaceWith(w); else if (t) t.after(w); else App.ed.appendChild(w); if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.firstElementChild, true); App.lastSpot = rangeIn() && rangeIn().cloneRange(); });
    var a = topBlock(r.startContainer) || App.ed.children[r.startOffset], b = topBlock(r.endContainer) || App.ed.children[r.endOffset - 1] || a; if (!a) return;
    App.change(function () { var w = el("div", "cols"); w.setAttribute("data-n", n); a.before(w); for (var x = a; x;) { var nx = x.nextElementSibling; if (x.classList.contains("cols")) { while (x.firstChild) w.appendChild(x.firstChild); x.remove(); } else w.appendChild(x); if (x === b) break; x = nx; } if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.lastElementChild, false); App.lastSpot = rangeIn() && rangeIn().cloneRange(); });
  }
  function inlineCode() {
    var r = rangeIn(); if (!r) return;
    var c = closestIn("code", r.startContainer);
    if (c && !closestIn("pre", c)) { var t = document.createTextNode(c.textContent); c.replaceWith(t); var nr = document.createRange(); nr.selectNodeContents(t); sel().removeAllRanges(); sel().addRange(nr); onEdit(); return; }
    if (r.collapsed) { insertHTML("<code>\u200bcode</code>\u200b"); return; }
    insertHTML("<code>" + esc(r.toString()) + "</code>\u200b");
  }
  function setBlock(tag) {
    var b = curBlock();
    if (tag === "blockquote") {
      if (b && closestIn("blockquote", b)) { exec("formatBlock", "<p>"); var bq = curBlock() && closestIn("blockquote", curBlock()); if (bq) { while (bq.firstChild) bq.parentNode.insertBefore(bq.firstChild, bq); bq.remove(); onEdit(); } return; }
      exec("formatBlock", "<blockquote>"); return;
    }
    if (b && b.tagName.toLowerCase() === tag && tag !== "p") tag = "p";
    exec("formatBlock", "<" + tag + ">");
  }
  function toggleChecklist() {
    var b = curBlock(), li = b && b.closest("li"), list = li && li.parentElement;
    if (list && list.tagName === "UL" && list.classList.contains("checklist")) { list.classList.remove("checklist"); if (!list.className) list.removeAttribute("class"); [].forEach.call(list.children, function (l) { l.removeAttribute("data-checked"); }); onEdit(); App.paintTools(); return; }
    if (!(list && list.tagName === "UL")) { exec("insertUnorderedList"); b = curBlock(); li = b && b.closest("li"); list = li && li.parentElement; }
    if (list && list.tagName === "UL") { list.classList.add("checklist"); [].forEach.call(list.children, function (l) { if (!l.hasAttribute("data-checked")) l.setAttribute("data-checked", "false"); }); onEdit(); App.paintTools(); }
  }
  function insertTable(rows, cols) {
    rows = rows || 3; cols = cols || 3;
    var h = "<table><thead><tr>"; for (var c = 0; c < cols; c++) h += "<th><br></th>"; h += "</tr></thead><tbody>";
    for (var r = 0; r < rows - 1; r++) { h += "<tr>"; for (var c2 = 0; c2 < cols; c2++) h += "<td><br></td>"; h += "</tr>"; }
    insertBlockHTML(h + "</tbody></table>");
    var t = $$("table", App.ed).filter(function (x) { return !x.dataset.seen; }).pop();
    $$("table", App.ed).forEach(function (x) { x.dataset.seen = 1; });
    if (t) { var th = t.querySelector("th"); if (th) placeCaret(th, true); }
    $$("table[data-seen]", App.ed).forEach(function (x) { x.removeAttribute("data-seen"); });
  }
  /* put block HTML after the current top-level block (or replace it when it's empty) and keep a paragraph after it */
  function insertBlockHTML(h) {
    var r = rangeIn(); if (!r) { placeCaret(App.ed, false); r = rangeIn(); }
    var tail = r && LISTS.put(h, r); if (tail) { HubMath.drawAll(App.ed, true); placeCaret(tail, false); onEdit(); return; }
    var bul = r && nodeEl(r.startContainer).closest("li"), tb = r && topBlock(r.startContainer); if (tb && tb.classList.contains("cols")) { var inn = nodeEl(r.startContainer); while (inn && inn.parentNode !== tb && inn !== tb) inn = inn.parentNode; if (inn && inn !== tb) tb = inn; }
    var empty = tb && tb.tagName === "P" && !tb.textContent.trim() && !tb.querySelector("img");
    var nx = tb && tb.nextElementSibling, on = nx && /^(P|H1|H2|H3|UL|OL|BLOCKQUOTE)$/.test(nx.tagName) && !nx.querySelector("img") ? nx : null, hold = document.createElement("div"); hold.innerHTML = h + (on ? "" : "<p><br></p>");
    var nodes = [].slice.call(hold.childNodes);
    if (tb && empty) { tb.replaceWith.apply(tb, nodes); }
    else if (tb) { var after = tb.nextSibling; nodes.forEach(function (n) { tb.parentNode.insertBefore(n, after); }); }
    else nodes.forEach(function (n) { App.ed.appendChild(n); });
    placeCaret(on || nodes[nodes.length - 1], true); if (bul && bul.isConnected && App.ed.contains(bul)) LISTS.sweep(bul);
    onEdit();
  }
  function insertCallout(kind) {
    var r = rangeIn(); if (!r) { placeCaret(App.ed, false); r = rangeIn(); }
    var tb = r && topBlock(r.startContainer);
    var c = document.createElement("div"); c.className = "callout"; c.setAttribute("data-kind", kind);
    if (tb && tb.tagName === "P") { tb.replaceWith(c); c.appendChild(tb); if (!c.nextSibling) App.ed.appendChild(el("p", "", "<br>")); placeCaret(tb, false); onEdit(); return; }
    if (tb && tb.classList && tb.classList.contains("callout")) { tb.setAttribute("data-kind", kind); onEdit(); return; }
    c.innerHTML = "<p><br></p>";
    insertBlockHTML(c.outerHTML);
    var all = $$(".callout", App.ed); var mine = all.filter(function (x) { return x.getAttribute("data-kind") === kind && !x.textContent.trim(); }).pop();
    if (mine) placeCaret(mine.querySelector("p") || mine, true);
  }
  /* equations: the box opens where the caret is and puts the equation there */
  function insertMath() {
    if (!App.cur || App.cur.trashed) return;
    if (!rangeIn()) placeCaret(App.ed, false);
    var r = rangeIn().cloneRange(), tb = topBlock(r.startContainer), pf = document.createElement("div"); pf.appendChild(r.cloneContents()); $$(".math", pf).forEach(function (m) { m.textContent = m.getAttribute("data-tex"); }); var picked = r.collapsed ? "" : pf.textContent.replace(/\u200b/g, "").trim();
    if (picked.length > 400) picked = "";
    HubMath.edit({ onSmart: function (v) { App.ed.focus(); if (App.ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } insertSmart(v !== MathRead.guess(picked) ? v : undefined); }, tex: MathRead.guess(picked), block: !!(tb && tb.tagName === "P" && !tb.textContent.replace(/\u200b/g, "").trim()), onDone: function (tex, block) {
      App.ed.focus(); if (App.ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } else placeCaret(App.ed, false);
      if (block) insertBlockHTML("<p>" + HubMath.span(tex, true) + "</p>"); else { insertHTML(HubMath.span(tex) + "&nbsp;"); onEdit(); }
    }, onCancel: function () { App.ed.focus(); if (App.ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } } });
  }
  /* a smart equation (smart-eq.js): a box in the note for maths in your own words. What is selected becomes its text */
  function insertSmart(src) {
    if (!App.cur || App.cur.trashed) return; if (!rangeIn()) placeCaret(App.ed, false); var r = rangeIn();
    if (!r.collapsed) { if (typeof src !== "string") { var pf = document.createElement("div"); pf.appendChild(r.cloneContents()); $$(".math", pf).forEach(function (m) { m.textContent = m.getAttribute("data-src") || m.getAttribute("data-tex"); }); pf.innerHTML = pf.innerHTML.replace(/<br[^>]*>|<\/(p|li|h\d|div|tr|pre)>/gi, "\n"); src = pf.textContent.replace(/\u200b/g, "").replace(/\n{2,}/g, "\n").trim().slice(0, 2000); } document.execCommand("delete", false, null); }
    src = typeof src === "string" ? src : ""; insertBlockHTML('<p><span class="math" data-new="1" data-block="1" data-tex="' + esc(MathRead.lines(src)) + '" data-src="' + esc(src) + '"></span></p>');
    var m = $(".math[data-new]", App.ed); if (m) { m.removeAttribute("data-new"); editSmart(m); }
  }
  function editSmart(m) {
    var ctrl = null, near = m.closest("p,li,td") || m;
    SmartEq.open(m, {
      ask: function (text, bad) {
        ctrl = new AbortController(); var q = { out: "", last: { action: "smarteq" } }, i = [].indexOf.call(App.ed.children, topBlock(m)), about = [].slice.call(App.ed.children, Math.max(0, i - 4), i).map(function (x) { return textOf(HubMath.toAi(bare(x).outerHTML || "")); }).join("\n").slice(-1200);
        return App.aiFetch(q, ctrl, "/api/notes-ai", { action: "smarteq", html: text, title: titleEl.value, ask: about, bad: bad }).then(function () { return q.out; });
      },
      stop: function () { if (ctrl) ctrl.abort(); }, save: function () { onEdit(); },
      gone: function (x) { var p = x.parentNode; x.remove(); if (p && p.tagName === "P" && !p.textContent.replace(/\u200b/g, "").trim() && !p.children.length) p.innerHTML = "<br>"; onEdit(); App.ed.focus(); if (p && p.isConnected) placeCaret(p, true); },
      after: function () { var tb = topBlock(m), nx = near.nextElementSibling || tb && tb.nextElementSibling; App.ed.focus({ preventScroll: true }); if (near.tagName === "LI") placeCaret(near, false); else if (nx && !nx.matches(".emb,.pics,table,hr")) placeCaret(nx, true); },
      keys: function (x, cl) { if (cl) cl(); if (x.isConnected) editMath(x, true); else insertMath(); }
    });
  }
  function editMath(m, keys) {
    if (m.hasAttribute("data-src") && !keys) return editSmart(m);
    HubMath.edit({ onSmart: function (v) { App.change(function () { m.setAttribute("data-tex", v); if (!m.getAttribute("data-src")) m.setAttribute("data-src", v); m.setAttribute("data-block", "1"); }); editSmart(m); }, tex: m.getAttribute("data-tex"), block: m.hasAttribute("data-block"), target: m,
      onDone: function (tex, block) { if (!m.isConnected) return; if (tex !== m.getAttribute("data-tex")) m.removeAttribute("data-src"); m.setAttribute("data-tex", tex); if (block) m.setAttribute("data-block", "1"); else m.removeAttribute("data-block"); HubMath.draw(m); HubMath.pad(m); onEdit(); },
      onDelete: function () { var mp = m.parentNode; App.change(function () { m.remove(); LISTS.sweep(mp); }); App.ed.focus(); } });
    m.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function insertYt(v) { if (!App.cur || App.cur.trashed) return; App.change(function () { insertBlockHTML('<div class="emb" data-kind="yt" data-id="' + v.id + '"' + (v.t ? ' data-t="' + v.t + '"' : "") + "></div>"); }); }
  function askYt() {
    var r = rangeIn() && rangeIn().cloneRange(), box = el("div", "linkp"), inp = el("input"), ok = el("button", "btn primary", "Add"); inp.type = "url"; inp.placeholder = "Paste a YouTube link"; ok.type = "button"; box.append(inp, ok);
    var go = function () { var v = HubPlayer.yt(inp.value); if (!v) { toast("That isn't a link to a YouTube video."); return inp.focus(); } App.closePops(); App.ed.focus(); if (r) { sel().removeAllRanges(); sel().addRange(r); } insertYt(v); };
    ok.addEventListener("click", go); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } if (e.key === "Escape") App.closePops(); }); var p = App.popAt(r ? App.rangeRect(r) : App.ed, box); p.dataset.float = 1; setTimeout(function () { inp.focus(); }, 0);
  }
  /* the round AI button in the diagram window: what they ask for, on top of what is there. A mistake in it goes back once */
  function askDiagram(ask, now, signal) {
    var m = { last: { action: "diagram" }, out: "" }, body = { action: "diagram", ask: ask, now: now.slice(0, 4000), html: App.forAi(App.cur && isDeck(App.cur) ? App.cur.html : serialize(), m).slice(0, 59000), title: titleEl.value }, get = function () { m.out = ""; return App.aiFetch(m, { signal: signal }, "/api/notes-ai", body).then(function () { return HubDiagram.check(App.dgSrc(m)); }); };
    return get().then(function (bad) { if (!bad) return ""; body.bad = App.dgSrc(m).slice(0, 4000) + "\n\nERROR: " + bad; return get(); }).then(function (bad) { if (bad || !App.dgSrc(m)) throw new Error("That didn\u2019t come out right. Try saying it another way."); return App.dgSrc(m); });
  }
  function insertDiagram(kind) {
    if (!App.cur || App.cur.trashed) return;
    if (!rangeIn()) placeCaret(App.ed, false); var r = rangeIn().cloneRange();
    HubDiagram.edit({ kind: typeof kind === "string" ? kind : "", ai: askDiagram, onDone: function (src) { App.ed.focus(); if (App.ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } insertBlockHTML('<div class="emb" data-kind="diagram" data-src="' + esc(src) + '"></div>'); onEdit(); } });
  }
  function editDiagram(x) { HubDiagram.edit({ src: x.getAttribute("data-src"), ai: askDiagram, onDone: function (src) { if (!x.isConnected) return; x.setAttribute("data-src", src); HubDiagram.draw($(".dg", x), src); onEdit(); } }); }
  paper.addEventListener("click", function (e) { var m = e.target.closest && e.target.closest(".math"); if (m && !m.classList.contains("smart-on") && App.ed.contains(m) && App.cur && !App.cur.trashed) { e.preventDefault(); editMath(m); } });
  function insertDate() { insertHTML(esc(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))); }
  function clearFormat() { exec("removeFormat"); var b = curBlock(); if (b && /^H[1-3]$|^PRE$|^BLOCKQUOTE$/.test(b.tagName)) exec("formatBlock", "<p>"); }
});
