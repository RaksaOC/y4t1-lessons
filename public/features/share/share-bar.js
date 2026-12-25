/* The formatting bar on a share link that can be edited. It is Spacebar's own bar: the buttons, icons and menus come from note-bar.js and note-bar.css,
   and tables, columns and pictures use Spacebar's tools (note-table.js, note-cols.js, note-image.js). What the buttons do here follows notes/app.
   Typeface, page size and spacing without a selection are this reader's own view (o.look, o.setLook), as they are in Spacebar.
   ShareBar.start(o) -> what share-edit.js needs from it (the last lines); o is made in share-edit.js. */
(function () {
  "use strict";
  var B = window.NoteBar, ic = B.ic, MOD = B.MOD, MAC = B.MAC;
  function start(o) {
    var ed = o.ed, paper = o.paper, esc = o.esc, IMG = null, TBL = null, COL = null, selImg = null, lastSpot = null, nextFs = 0, hush = false, lastHl = B.HIGHLIGHTS[1][0], pops = [], bubble = null, mouseDown = false, U = { u: [], r: [], on: false };
    var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };

    /* ================================================================ the selection */
    var sel = function () { return getSelection(); }, nodeEl = function (n) { return n && (n.nodeType === 1 ? n : n.parentElement); };
    function rangeIn() { var s = sel(); if (!s.rangeCount) return null; var r = s.getRangeAt(0); return ed.contains(r.commonAncestorContainer) ? r : null; }
    function closestIn(q, n) { var e = nodeEl(n), r = e && e.closest(q); return r && r !== ed && ed.contains(r) ? r : null; }
    function curBlock() { var r = rangeIn(); if (!r) return null; var e = nodeEl(r.startContainer); if (e === ed) { var ch = ed.childNodes[r.startOffset] || ed.childNodes[r.startOffset - 1]; e = nodeEl(ch) || ed; } var b = e && e.closest("p,h1,h2,h3,li,blockquote,pre,td,th,div.callout"); return b && ed.contains(b) ? b : null; }
    function topBlock(n) { n = nodeEl(n); while (n && n.parentNode && n.parentNode !== ed) n = n.parentNode; return n && n.parentNode === ed ? n : null; }
    function select(r) { ed.focus({ preventScroll: true }); sel().removeAllRanges(); sel().addRange(r); }
    function placeCaret(node, atStart) { ed.focus({ preventScroll: true }); var r = document.createRange(); r.selectNodeContents(node); r.collapse(!!atStart); sel().removeAllRanges(); sel().addRange(r); }
    var cellOf = function (n) { return closestIn("td,th", n); }, on = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    var bareText = function (x) { return x.textContent.replace(/\u200b/g, "").trim(); }, blank = function (x) { return x && x.tagName === "P" && !bareText(x) && !x.querySelector("img,.math,.emb"); };

    /* ================================================================ changing the note, and taking it back
       The browser undoes typing and its own commands; what is changed here by hand is kept as whole versions (U) */
    function edited() { if (!U.on) { U.u = []; U.r = []; } o.edited(); }
    function exec(c, v) { if (document.activeElement !== ed) ed.focus({ preventScroll: true }); try { document.execCommand(c, false, v == null ? null : v); } catch (e) {} edited(); paint(); }
    function done(was) { if (o.whole() === was) return; U.on = true; try { edited(); } finally { U.on = false; } U.u.push(was); if (U.u.length > 60) U.u.shift(); U.r = []; tools(); }
    function change(fn) { var was = o.whole(); U.on = true; try { fn(); } finally { U.on = false; } done(was); }
    document.addEventListener("keydown", function (e) {
      var k = (e.key || "").toLowerCase(), redo = (k === "z" && e.shiftKey) || (k === "y" && !MAC); if (!(e.metaKey || e.ctrlKey) || e.altKey || (k !== "z" && !redo) || (e.target !== document.body && !ed.contains(e.target)) || (e.target.closest && e.target.closest(".cv,.emb.full"))) return;
      var from = redo ? U.r : U.u; if (!from.length) return; e.preventDefault(); e.stopPropagation(); var now = o.whole(), h = from.pop(); (redo ? U.u : U.r).push(now);
      U.on = true; try { closePops(); if (TBL) TBL.clear(); if (IMG) IMG.pick(null); o.put(h); edited(); } finally { U.on = false; } tools();
    }, true);
    /* someone else's change came in between: it stays when mine is taken back */
    function merged(was, now) { if (U.u.length + U.r.length <= 30 && now.length < 200000) [U.u, U.r].forEach(function (q) { q.forEach(function (h, i) { q[i] = NoteMerge.html(was, h, now); }); }); else { U.u = []; U.r = []; } }

    /* ================================================================ menus */
    function dropPop(p) { p.remove(); if (p._onClose) { var f = p._onClose; p._onClose = null; f(); } if (p._anchor && p._anchor.setAttribute) p._anchor.setAttribute("aria-expanded", "false"); }
    function closePops(except) { pops = pops.filter(function (p) { if (p === except) return true; dropPop(p); return false; }); if (bubble && !bubble.isConnected) bubble = null; }
    function toggleOff(a) { var p = pops.filter(function (x) { return x._anchor === a; })[0]; if (!p) return false; dropPop(p); pops = pops.filter(function (x) { return x !== p; }); return true; }
    function popAt(anchor, node, q) {
      q = q || {}; closePops(q.keep); hideTip(); o.close(); var p = el("div", "pop nb " + (q.cls || "")); p.appendChild(node); if (anchor.nodeType === 1) p._anchor = anchor; document.body.appendChild(p); pops.push(p);
      var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor, w = p.offsetWidth, h = p.offsetHeight, y = r.bottom + 6; if (q.above || y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
      p.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px"; p.style.top = y + "px"; if (anchor.setAttribute) anchor.setAttribute("aria-expanded", "true"); return p;
    }
    function menuAt(anchor, items, q) {
      if (toggleOff(anchor)) return null; var m = el("div", "menu"); m.setAttribute("role", "menu");
      items.forEach(function (it) {
        if (!it) return m.appendChild(el("div", "msep")); if (typeof it === "string") return m.appendChild(el("div", "mh", esc(it)));
        var b = el("button", "mi", (it[0] ? ic(it[0]) : "") + "<span>" + esc(it[1]) + "</span>" + (it[3] ? '<span class="k">' + esc(it[3]) + "</span>" : "")); b.type = "button"; b.setAttribute("role", "menuitem"); hold(b); b.addEventListener("click", function () { closePops(); it[2](); }); m.appendChild(b);
      });
      m.addEventListener("keydown", function (e) { var L = $$(".mi", m), i = L.indexOf(document.activeElement); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); L[(i + (e.key === "ArrowDown" ? 1 : -1) + L.length) % L.length].focus(); } if (e.key === "Tab") { e.preventDefault(); toggleOff(anchor); } });
      return popAt(anchor, m, q);
    }
    /* pressing it doesn't take the selection away from the note */
    function hold(b) { b.addEventListener("mousedown", function (e) { if (e.target.tagName !== "INPUT") e.preventDefault(); }); }
    document.addEventListener("mousedown", function (e) { if (!pops.length || e.target.closest(".pop,.nt-l,.nc-b,.nc-h,.ni-b,.ni-c")) return; if (pops.some(function (p) { return p._anchor && p._anchor.contains(e.target); })) return; closePops(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pops.length) closePops(); });
    addEventListener("resize", function () { closePops(); fit(); }); addEventListener("scroll", function () { pops.slice().forEach(function (p) { if (p.dataset.float) dropPop(p); }); pops = pops.filter(function (p) { return p.isConnected; }); bubble = null; }, { passive: true });

    /* the little name under a button, like Spacebar's */
    var tip = null, tipT = 0;
    function hideTip() { clearTimeout(tipT); if (tip) { tip.remove(); tip = null; } }
    document.addEventListener("pointerover", function (e) {
      if (e.pointerType !== "mouse") return; var t = e.target.closest && e.target.closest("[title],[data-tip]"); hideTip(); if (!t || (t.closest(".ed") && !t.closest(".cv,.emb-bar"))) return;
      if (t.title) { t.setAttribute("data-tip", t.title); t.removeAttribute("title"); }
      tipT = setTimeout(function () {
        if (!t.isConnected || t.getAttribute("aria-expanded") === "true") return; var s = t.getAttribute("data-tip") || "", m = s.match(/^(.*?)\s*\(([^()]+)\)\s*$/), k = t.closest(".cv") ? t.getAttribute("data-k") : ""; if (!s) return; tip = el("div", "tip", "<b>" + esc(m ? m[1] : s) + "</b>" + (m || k ? "<kbd>" + esc(m ? m[2] : k) + "</kbd>" : "")); tip.setAttribute("role", "tooltip"); document.body.appendChild(tip);
        var r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, y = r.bottom + 8, x = r.left + r.width / 2 - w / 2; if (y + h > innerHeight - 6) y = r.top - h - 8; if (t.closest(".cv-rail") && r.right + w + 16 < innerWidth) { x = r.right + 10; y = r.top + r.height / 2 - h / 2; } tip.style.left = clamp(x, 6, Math.max(6, innerWidth - w - 6)) + "px"; tip.style.top = Math.max(6, y) + "px";
      }, 350);
    });
    document.addEventListener("pointerdown", hideTip, true); document.addEventListener("keydown", hideTip, true);

    /* ================================================================ words: colour, size, typeface */
    function colorSel(prop, val) {
      var mark = prop === "color" ? "rgb(1, 2, 3)" : "rgb(3, 2, 1)"; try { document.execCommand("styleWithCSS", false, true); } catch (e) {} exec(prop === "color" ? "foreColor" : "hiliteColor", mark); try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
      $$("[style]", ed).forEach(function (x) { if ((prop === "color" ? x.style.color : x.style.backgroundColor) !== mark) return; if (prop === "color") x.style.color = val || ""; else x.style.backgroundColor = val || ""; if (!x.getAttribute("style")) x.removeAttribute("style"); if (x.tagName === "SPAN" && !x.attributes.length) x.replaceWith.apply(x, [].slice.call(x.childNodes)); });
      if (prop === "bg" && val) { lastHl = val; $("#sw-hl").style.background = val; } edited(); paint();
    }
    function sizeSpot() { return rangeIn() || (lastSpot && ed.contains(lastSpot.startContainer) ? lastSpot : null); }
    function sizeNow() { if (nextFs) return nextFs; var r = sizeSpot(), n = r && r.startContainer; if (n && !r.collapsed && n.nodeType === 3 && r.startOffset === n.length) { var w = document.createTreeWalker(ed, 4); w.currentNode = n; n = w.nextNode() || n; } n = n && nodeEl(n); return Math.round(n && ed.contains(n) ? parseFloat(getComputedStyle(n).fontSize) : o.look().s); }
    function setFs(x, v) { x.removeAttribute("size"); x.setAttribute("data-fs", v); x.style.fontSize = v + "px"; $$("[data-fs]", x).forEach(function (y) { y.removeAttribute("data-fs"); y.style.fontSize = ""; if (!y.getAttribute("style")) y.removeAttribute("style"); }); }
    function textSize(v, stay) {
      v = clamp(Math.round(v), 6, 144); var r = sizeSpot(), box = $("#ft-size"), inBox = stay && document.activeElement === box; if (!r) { placeCaret(ed, false); r = rangeIn(); } r = r.cloneRange(); select(r); try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
      hush = true; try { document.execCommand("fontSize", false, "7"); } finally { hush = false; } var made = $$('font[size="7"]', ed);
      if (r.collapsed || !made.length) nextFs = v; else { nextFs = 0; made.forEach(function (x) { setFs(x, v); }); var q = document.createRange(); q.setStartBefore(made[0]); q.setEndAfter(made[made.length - 1]); select(q); lastSpot = q.cloneRange(); edited(); }
      box.value = v; if (inBox) box.focus();
    }
    /* the words typed after picking a size */
    function typed() { if (hush) return; var f = $$('font[size="7"]', ed); if (!f.length) return; f.forEach(function (x) { setFs(x, nextFs || o.look().s); }); nextFs = 0; }

    /* ================================================================ blocks */
    function insertBlockHTML(h) {
      var r = rangeIn(); if (!r) { placeCaret(ed, false); r = rangeIn(); } var tb = r && (topBlock(r.startContainer) || ed.children[Math.max(0, r.startOffset - 1)]); if (tb && tb.classList.contains("cols")) { var inn = nodeEl(r.startContainer); while (inn && inn.parentNode !== tb && inn !== tb) inn = inn.parentNode; if (inn && inn !== tb) tb = inn; }
      var nx = tb && tb.nextElementSibling, onto = nx && /^(P|H1|H2|H3|UL|OL|BLOCKQUOTE)$/.test(nx.tagName) && !nx.querySelector("img") ? nx : null, d = el("div", "", h + (onto ? "" : "<p><br></p>")), L = [].slice.call(d.childNodes);
      if (blank(tb)) tb.replaceWith.apply(tb, L); else if (tb) tb.after.apply(tb, L); else ed.append.apply(ed, L); placeCaret(onto || L[L.length - 1], true); edited(); return L;
    }
    function insertHTML(h) { exec("insertHTML", h); }
    function setBlock(tag) {
      var b = curBlock(); if (tag === "blockquote") { var q = b && closestIn("blockquote", b); if (!q) return exec("formatBlock", "<blockquote>"); return change(function () { q.replaceWith.apply(q, [].slice.call(q.childNodes)); }); }
      if (b && b.tagName.toLowerCase() === tag && tag !== "p") tag = "p"; exec("formatBlock", "<" + tag + ">");
    }
    function toggleChecklist() {
      var b = curBlock(), li = b && b.closest("li"), list = li && li.parentElement; if (list && list.classList.contains("checklist")) { list.classList.remove("checklist"); if (!list.className) list.removeAttribute("class"); [].forEach.call(list.children, function (l) { l.removeAttribute("data-checked"); }); edited(); return paint(); }
      if (!(list && list.tagName === "UL")) { exec("insertUnorderedList"); b = curBlock(); li = b && b.closest("li"); list = li && li.parentElement; }
      if (list && list.tagName === "UL") { list.classList.add("checklist"); [].forEach.call(list.children, function (l) { if (!l.hasAttribute("data-checked")) l.setAttribute("data-checked", "false"); }); edited(); paint(); }
    }
    function listKind() { var b = curBlock(), li = b && b.closest("li"), l = li && li.parentElement; return !l || !ed.contains(l) ? "none" : l.classList.contains("checklist") ? "check" : l.tagName === "OL" ? "ol" : "ul"; }
    function cycleList() { var k = listKind(); if (k === "none") exec("insertUnorderedList"); else if (k === "ul") exec("insertOrderedList"); else if (k === "ol") { exec("insertUnorderedList"); toggleChecklist(); } else { toggleChecklist(); exec("insertUnorderedList"); } paint(); }
    function insertTable(rows, cols) { var row = function (t) { return "<tr>" + ("<" + t + "><br></" + t + ">").repeat(cols) + "</tr>"; }, L; change(function () { L = insertBlockHTML("<table><thead>" + row("th") + "</thead><tbody>" + row("td").repeat(rows - 1) + "</tbody></table>"); }); var c = L[0].isConnected && L[0].querySelector("th"); if (c) placeCaret(c, true); }
    function insertCallout(kind) {
      change(function () {
        var r = rangeIn(), tb = r && topBlock(r.startContainer), c = el("div", "callout"); c.setAttribute("data-kind", kind); if (tb && tb.classList.contains("callout")) return tb.setAttribute("data-kind", kind);
        if (tb && tb.tagName === "P") { tb.replaceWith(c); c.appendChild(tb); if (!c.nextElementSibling) c.after(el("p", "", "<br>")); return placeCaret(tb, false); }
        c.innerHTML = "<p><br></p>"; var L = insertBlockHTML(c.outerHTML); placeCaret(L[0].firstChild, true);
      });
    }
    function colsNow() { var r = sizeSpot(), c = r && closestIn(".cols", r.startContainer); return c ? +c.getAttribute("data-n") || 2 : 1; }
    function setCols(n) {
      var r = sizeSpot(); if (!r) return; var c = closestIn(".cols", r.startContainer);
      if (c) return change(function () { if (n > 1) return c.setAttribute("data-n", n); var f = c.firstElementChild; $$("[data-br]", c).forEach(function (x) { x.removeAttribute("data-br"); }); c.replaceWith.apply(c, [].slice.call(c.childNodes)); if (f) placeCaret(f, true); }); if (n < 2) return;
      if (r.collapsed) return change(function () { var w = el("div", "cols", "<p><br></p>" + '<p data-br="1"><br></p>'.repeat(n - 1)), t = topBlock(r.startContainer); w.setAttribute("data-n", n); if (blank(t)) t.replaceWith(w); else if (t) t.after(w); else ed.appendChild(w); if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.firstElementChild, true); lastSpot = rangeIn() && rangeIn().cloneRange(); });
      var a = topBlock(r.startContainer) || ed.children[r.startOffset], b = topBlock(r.endContainer) || ed.children[r.endOffset - 1] || a; if (!a) return;
      change(function () { var w = el("div", "cols"); w.setAttribute("data-n", n); a.before(w); for (var x = a; x;) { var nx = x.nextElementSibling; if (x.classList.contains("cols")) { while (x.firstChild) w.appendChild(x.firstChild); x.remove(); } else w.appendChild(x); if (x === b) break; x = nx; } if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.lastElementChild, false); lastSpot = rangeIn() && rangeIn().cloneRange(); });
    }
    /* equations and diagrams open Spacebar's own boxes */
    function here() { if (!rangeIn()) placeCaret(ed, false); return rangeIn().cloneRange(); }
    function back(r) { if (ed.contains(r.startContainer)) select(r); else placeCaret(ed, false); }
    function insertMath() {
      var r = here(), tb = topBlock(r.startContainer), d = el("div"); d.appendChild(r.cloneContents()); $$(".math", d).forEach(function (m) { m.textContent = m.getAttribute("data-tex"); }); var picked = r.collapsed ? "" : bareText(d); if (picked.length > 400) picked = "";
      HubMath.edit({ tex: MathRead.guess(picked), block: !!blank(tb), onDone: function (tex, block) { back(r); if (block) change(function () { insertBlockHTML("<p>" + HubMath.span(tex, true) + "</p>"); }); else insertHTML(HubMath.span(tex) + "&nbsp;"); }, onCancel: function () { back(r); } });
    }
    function editMath(m) { HubMath.edit({ tex: m.getAttribute("data-tex"), block: m.hasAttribute("data-block"), target: m, onDone: function (tex, b) { if (!m.isConnected) return; change(function () { if (tex !== m.getAttribute("data-tex")) m.removeAttribute("data-src"); m.setAttribute("data-tex", tex); if (b) m.setAttribute("data-block", "1"); else m.removeAttribute("data-block"); HubMath.draw(m); HubMath.pad(m); }); }, onDelete: function () { change(function () { m.remove(); }); } }); }
    function insertDiagram() { var r = here(); HubDiagram.edit({ onDone: function (src) { back(r); change(function () { insertBlockHTML('<div class="emb" data-kind="diagram" data-src="' + esc(src) + '"></div>'); }); } }); }
    function editDiagram(x) { HubDiagram.edit({ src: x.getAttribute("data-src"), onDone: function (src) { if (!x.isConnected) return; change(function () { var n = el("div", "emb"); n.setAttribute("data-kind", "diagram"); n.setAttribute("data-src", src); x.replaceWith(n); }); } }); }
    function insertBoard() { change(function () { insertBlockHTML('<div class="emb" data-kind="board" data-board="' + uid() + '" data-h="520"></div>'); }); }
    /* the bar on a canvas, diagram or video, as in Spacebar */
    function deck(x) {
      var k = x.getAttribute("data-kind"), N = { board: ["canvas", "Canvas"], diagram: ["diagram", "Diagram"], yt: ["yt", "YouTube"] }[k]; if (!N || $(":scope>.emb-bar", x)) return;
      var btn = function (a, icon, t) { return '<button type="button" data-emb="' + a + '" aria-label="' + t + '" data-tip="' + t + '">' + icon + "</button>"; }, b = el("div", "emb-bar", ic(N[0], ' class="fi"') + "<b>" + N[1] + '</b><span class="sp"></span>' + (k === "board" ? btn("full", ic("expand", ' class="i-open"') + ic("x", ' class="i-close"'), "Open to edit") : k === "diagram" ? btn("edit", ic("edit"), "Edit") : btn("ext", ic("ext"), "Open on YouTube")) + btn("del", ic("trash"), "Remove from the note")); x.insertBefore(b, x.firstChild); hold(b);
      b.addEventListener("click", function (e) {
        var q = e.target.closest("[data-emb]"); if (!q) return; hideTip(); var a = q.dataset.emb; if (a === "full") x._full(!x.classList.contains("full")); if (a === "edit") editDiagram(x); if (a === "ext") open("https://www.youtube.com/watch?v=" + x.getAttribute("data-id"), "_blank", "noopener");
        if (a === "del") change(function () { var p = x.nextElementSibling; x.remove(); if (p && p.tagName === "P") placeCaret(p, true); });
      });
      if (k === "diagram") x.addEventListener("dblclick", function (e) { if (!e.target.closest(".emb-bar")) editDiagram(x); });
      /* typing on a canvas isn't typing in the note */
      ["keydown", "keyup", "keypress", "beforeinput", "input", "paste", "cut", "copy", "drop", "dragover", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "selectstart", "focusin"].forEach(function (t) { x.addEventListener(t, function (e) { e.stopPropagation(); }); });
    }

    /* ================================================================ links */
    function rangeRect(r) { var L = r.getClientRects(); if (L.length) return L[L.length - 1]; var b = r.getBoundingClientRect(); return b.width || b.height ? b : nodeEl(r.startContainer).getBoundingClientRect(); }
    function link() {
      var r = rangeIn(); if (!r) return; var saved = r.cloneRange(), a = closestIn("a", r.startContainer), box = el("div", "linkp"), inp = el("input"), ok = el("button", "btn primary", "Apply"); inp.type = "url"; inp.placeholder = "Paste or type a link"; inp.setAttribute("aria-label", "Link"); inp.value = a ? a.getAttribute("href") : ""; ok.type = "button"; box.append(inp, ok);
      if (a) { var rm = el("button", "btn", "Remove"); rm.type = "button"; box.appendChild(rm); rm.addEventListener("click", function () { closePops(); unlink(a); }); }
      var go = function () { var u = inp.value.trim(); closePops(); select(saved); if (!u) return; if (!/^(https?:|mailto:|#)/i.test(u)) u = (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u) ? "mailto:" : "https://") + u; if (!NoteClean.safeUrl(u)) return; if (a) return change(function () { a.setAttribute("href", u); }); if (saved.collapsed) insertHTML('<a href="' + esc(u) + '">' + esc(u.replace(/^mailto:/, "")) + "</a>"); else exec("createLink", u); };
      ok.addEventListener("click", go); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } if (e.key === "Escape") { closePops(); select(saved); } }); var p = popAt(rangeRect(saved), box); p.dataset.float = 1; setTimeout(function () { inp.focus({ preventScroll: true }); inp.select(); }, 0);
    }
    function unlink(a) { var r = document.createRange(); r.selectNodeContents(a); select(r); exec("unlink"); }
    function linkPeek(a) { var h = a.getAttribute("href"), box = el("div", "linkp", '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(h) + " \u2197</a>"), e = el("button", "tb-b", "Edit"), rm = el("button", "tb-b", "Remove"); e.type = rm.type = "button"; hold(box); e.addEventListener("click", function () { closePops(); link(); }); rm.addEventListener("click", function () { closePops(); unlink(a); }); box.append(e, rm); popAt(a, box).dataset.float = 1; }

    /* ================================================================ the bar */
    var bar = el("div", "toolbar"); bar.id = "toolbar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Formatting"); bar.innerHTML = B.html(lastHl, { attach: "Add a picture" }); $(".top .hub").after(bar);
    bar.addEventListener("mousedown", function (e) { if (e.target.closest(".tb-b")) e.preventDefault(); });
    bar.addEventListener("click", function (e) { var b = e.target.closest(".tb-b[data-cmd]"); if (b) act(b.getAttribute("data-cmd"), b); });
    function act(c, b) {
      if (c === "spacing") return spacingPop(b); if (!rangeIn()) { if (lastSpot && ed.contains(lastSpot.startContainer)) select(lastSpot); else placeCaret(ed, false); }
      if (c === "color" || c === "hl") return swatchMenu(b, c); if (c === "table") return tableMenu(b); if (c === "callout") return menuAt(b, B.CALLOUTS.map(function (x) { return ["callout", x[1], function () { insertCallout(x[0]); }]; }));
      ({ bold: function () { exec("bold"); }, italic: function () { exec("italic"); }, underline: function () { exec("underline"); }, strike: function () { exec("strikeThrough"); }, list: cycleList, align: cycleAlign, codeblock: function () { setBlock("pre"); }, math: insertMath, diagram: insertDiagram, hr: function () { change(function () { insertBlockHTML("<hr>"); }); }, canvas: insertBoard, attach: o.pick })[c]();
    }
    /* when the bar is too narrow, whole groups move (last first) into the ... menu; on phones it slides sideways instead */
    var small = matchMedia("(max-width:900px)"), more = $("[data-tool=more]");
    function fit() { var G = $$(".tb-g", bar); G.forEach(function (x) { x.hidden = false; }); if (!small.matches) for (var i = G.length - 1; i > 0 && bar.scrollWidth > bar.clientWidth + 1; i--) G[i].hidden = true; more.classList.toggle("has-ovf", G.some(function (x) { return x.hidden; })); }
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { fit(); }); ro.observe(bar); ro.observe(bar.firstChild); }
    function extra(p) {
      var H = $$(".tb-g[hidden]", bar); if (!H.length) return; var x = el("div", "tb-ovf", B.more(H)); p.insertBefore(x, p.firstChild); hold(x);
      x.addEventListener("click", function (e) { var b = e.target.closest(".tb-b"); if (!b) return; e.stopPropagation(); var r = b.getBoundingClientRect(); o.close(); act(b.getAttribute("data-cmd"), { getBoundingClientRect: function () { return r; } }); });
    }
    function swatchMenu(anchor, kind, keep) {
      if (toggleOff(anchor)) return; var g = el("div", "sw-grid"), saved = rangeIn() && rangeIn().cloneRange();
      (kind === "color" ? B.COLORS : B.HIGHLIGHTS).forEach(function (c) { var b = el("button", "sw-b"); b.type = "button"; b.setAttribute("data-tip", c[1]); b.setAttribute("aria-label", c[1]); if (kind === "color") { b.style.color = c[0] || "var(--ink)"; b.textContent = "A"; } else { b.style.background = c[0] || "var(--bg)"; if (!c[0]) b.textContent = "\u2205"; } hold(b); b.addEventListener("click", function () { closePops(); if (saved) select(saved); colorSel(kind === "color" ? "color" : "bg", c[0]); }); g.appendChild(b); }); popAt(anchor, g, { keep: keep });
    }
    function tableMenu(anchor) {
      if (toggleOff(anchor)) return; var w = el("div"), lab = el("div", "mh", "Insert table"), g = el("div", "tb-pick"), C = []; for (var i = 0; i < 48; i++) { var d = el("button"); d.type = "button"; d.dataset.r = Math.floor(i / 8) + 1; d.dataset.c = i % 8 + 1; d.setAttribute("aria-label", d.dataset.r + " by " + d.dataset.c); C.push(d); g.appendChild(d); }
      var at = function (e) { return e.target.closest("[data-r]"); }; g.addEventListener("mouseover", function (e) { var q = at(e); if (!q) return; lab.textContent = q.dataset.r + " \u00d7 " + q.dataset.c; C.forEach(function (x) { x.classList.toggle("on", +x.dataset.r <= +q.dataset.r && +x.dataset.c <= +q.dataset.c); }); });
      g.addEventListener("click", function (e) { var q = at(e); if (!q) return; closePops(); insertTable(+q.dataset.r, +q.dataset.c); }); hold(g); w.append(lab, g); popAt(anchor, w);
    }
    var alignNow = function () { for (var i = 1; i < 4; i++) if (on(B.ALIGNS[i][1])) return i; return 0; };
    function cycleAlign() { if (selImg && ed.contains(selImg)) return change(function () { var w = imgWrap(selImg), O = ["left", "center", "right"]; if (w) setWrap(selImg, w === "left" ? "right" : "left"); else setAlign(selImg, O[(O.indexOf(imgAlign(selImg)) + 1) % 3]); }); exec(B.ALIGNS[(alignNow() + 1) % 4][1]); }
    function spacingPop(anchor) {
      if (toggleOff(anchor)) return; var L = o.look(), w = el("div", "spc", B.spacing({ ls: L.ls || 0, lh: L.h }, colsNow())), lim = { ls: [-100, 400], lh: [0.8, 2.6] }, pos = function () { return on("superscript") ? "sup" : on("subscript") ? "sub" : "none"; }, was = rangeIn() && rangeIn().cloneRange();
      var set = function (k, v, from) { v = parseFloat(v); if (isNaN(v)) return; v = clamp(v, lim[k][0], lim[k][1]); v = k === "lh" ? Math.round(v * 100) / 100 : Math.round(v); o.setLook(k === "lh" ? "h" : "ls", v); if (from !== "r") $('[data-spc="' + k + '"]', w).value = v; if (from !== "n") $('[data-spn="' + k + '"]', w).value = v; };
      var show = function () { var p = pos(), n = colsNow(); $$("[data-pos]", w).forEach(function (b) { b.setAttribute("aria-checked", b.dataset.pos === p); }); $$("[data-cl]", w).forEach(function (b) { b.setAttribute("aria-checked", +b.dataset.cl === n); }); };
      w.addEventListener("input", function (e) { var k = e.target.getAttribute("data-spc"); if (k) set(k, e.target.value, "r"); }); w.addEventListener("change", function (e) { var k = e.target.getAttribute("data-spn"); if (k) set(k, e.target.value); }); w.addEventListener("keydown", function (e) { var k = e.target.getAttribute("data-spn"); if (k && e.key === "Enter") { e.preventDefault(); set(k, e.target.value); } });
      hold(w); w.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (!rangeIn() && was) select(was); if (b.dataset.cl) setCols(+b.dataset.cl); if (b.dataset.pos) { var want = b.dataset.pos, now = pos(); if (now !== "none") exec(now === "sup" ? "superscript" : "subscript"); if (want !== "none" && want !== now) exec(want === "sup" ? "superscript" : "subscript"); } show(); }); popAt(anchor, w, { cls: "spc-pop" }); show();
    }

    /* the typeface list: for the selected words (tried on while you move over the names), or without a selection for the page as you see it */
    var fontB = null;
    (function () {
      var box = $("#tb-type", bar), F = NoteFonts.list; box.innerHTML = B.type(); fontB = el("button", "dd dd-ft dd-tb"); fontB.type = "button"; fontB.setAttribute("aria-haspopup", "listbox"); fontB.setAttribute("aria-expanded", "false"); fontB.setAttribute("data-tip", "Font"); $("#font-slot", box).replaceWith(fontB); hold(fontB);
      var css = el("style"); css.textContent = '.ed font[face="fpv-x"]{font-family:var(--fpv)!important}'; document.head.appendChild(css);
      fontB.addEventListener("click", function () {
        if (toggleOff(fontB)) return; var r = rangeIn(), fs = r && !r.collapsed && r.toString().trim() ? r.cloneRange() : null, trying = false, chose = false, list = el("div", "menu dd-list"), O = [], g = null, i = 0, q = el("input", "dd-q"); list.setAttribute("role", "listbox"); list.setAttribute("aria-label", "Font"); q.type = "search"; q.placeholder = "Search " + F.length + " fonts"; q.setAttribute("aria-label", q.placeholder); q.autocomplete = "off"; list.appendChild(q);
        var now = NoteFonts.of(o.look().f).v, trial = function () { if (trying) return; select(fs); document.execCommand("styleWithCSS", false, false); hush = trying = true; document.execCommand("fontName", false, "fpv-x"); };
        var go = function (n, look) { i = n; O.forEach(function (x, j) { x.classList.toggle("act", j === i); }); if (look && fs) { NoteFonts.load(F[i]); ed.style.setProperty("--fpv", F[i].stack); trial(); } };
        var pick = function (f) { chose = true; if (fs) { trial(); hush = false; var L = $$('font[face="fpv-x"]', ed); L.forEach(function (x) { x.removeAttribute("face"); $$("[data-font]", x).forEach(function (y) { y.removeAttribute("data-font"); }); x.setAttribute("data-font", f.v); }); NoteFonts.load(f); if (L.length) { var z = document.createRange(); z.setStartBefore(L[0]); z.setEndAfter(L[L.length - 1]); select(z); } edited(); } else o.setLook("f", f.v); closePops(); type(); };
        F.forEach(function (f, n) { if (f.g && f.g !== g) { g = f.g; list.appendChild(el("div", "mh", esc(g))); } var x = el("button", "mi dd-opt" + (f.v === now ? " on" : ""), '<span class="dd-ol"><span style="font-family:' + esc(f.stack) + ';font-size:15px">' + esc(f.l) + '</span></span><span class="dd-ck">' + ic("tick") + "</span>"); x.type = "button"; x.tabIndex = -1; x.setAttribute("role", "option"); x.setAttribute("aria-selected", f.v === now); x._f = f; hold(x); x.addEventListener("click", function () { pick(f); }); x.addEventListener("mousemove", function () { if (i !== n) go(n, true); }); O.push(x); list.appendChild(x); if (f.v === now) i = n; });
        q.addEventListener("input", function () { var t = q.value.trim().toLowerCase(), first = -1; O.forEach(function (x, n) { x.hidden = (x._f.l + " " + (x._f.g || "")).toLowerCase().indexOf(t) < 0; if (!x.hidden && first < 0) first = n; }); $$(".mh", list).forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && !n.classList.contains("mh")) { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; }); if (first >= 0) go(first); });
        q.addEventListener("keydown", function (e) { var d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (d) { e.preventDefault(); var n = i; do { n = (n + d + O.length) % O.length; } while (O[n].hidden && n !== i); go(n); O[n].scrollIntoView({ block: "nearest" }); } else if (e.key === "Enter") { e.preventDefault(); if (!O[i].hidden) pick(F[i]); } });
        var p = popAt(fontB, list); list.style.minWidth = fontB.offsetWidth + "px"; p._onClose = function () { if (trying && !chose) { select(fs); document.execCommand("undo"); } hush = false; ed.style.removeProperty("--fpv"); }; go(i); list.scrollTop = Math.max(0, O[i].offsetTop - 120);
        if (window.IntersectionObserver) { var io = new IntersectionObserver(function (E) { E.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); NoteFonts.load(e.target._f); } }); }, { rootMargin: "120px" }); O.forEach(function (x) { io.observe(x); }); }
      });
      box.addEventListener("click", function (e) { var b = e.target.closest("[data-ty]"); if (b) textSize(sizeNow() + (b.dataset.ty === "bigger" ? 1 : -1)); });
      var sz = $("#ft-size", box), setSize = function (v, stay) { v = parseInt(v, 10); if (v >= 6 && v <= 144) textSize(v, stay); else sz.value = sizeNow(); }; sz.addEventListener("focus", function () { sz.select(); }); sz.addEventListener("input", function () { sz.value = sz.value.replace(/\D/g, ""); }); sz.addEventListener("blur", function () { setTimeout(type, 0); });
      sz.addEventListener("click", function () { if (pops.some(function (p) { return p._anchor === sz; })) return; var now = sizeNow(), L = B.SIZES.slice(); if (L.indexOf(now) < 0) { L.push(now); L.sort(function (a, b) { return a - b; }); } var p = menuAt(sz, L.map(function (v) { return ["", String(v), function () { setSize(v); }]; }), { cls: "sz-menu" }); if (p) $$(".mi", p).forEach(function (b) { if (b.textContent.trim() !== String(now)) return; b.classList.add("on"); b.insertAdjacentHTML("beforeend", ic("tick", ' class="sz-tick"')); b.parentNode.scrollTop = b.offsetTop - b.parentNode.clientHeight / 2 + b.offsetHeight / 2; }); });
      sz.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); closePops(); setSize(sz.value); } else if (e.key === "Escape") sz.blur(); else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setSize(sizeNow() + (e.key === "ArrowUp" ? 1 : -1), true); sz.select(); } });
    })();
    function type() { var s = $("#ft-size"), l = NoteFonts.of(o.look().f).l; if (document.activeElement !== s) s.value = sizeNow(); if (fontB._l !== l) { fontB._l = l; fontB.innerHTML = '<span class="dd-l">' + esc(l) + "</span>" + ic("down", ' class="dd-car"'); fontB.setAttribute("aria-label", "Font: " + l); } }

    /* which buttons are lit */
    function paint() {
      var r = rangeIn(), b = curBlock(), Q = function (c) { return $('[data-cmd="' + c + '"]', bar); }, lit = function (c, v) { Q(c).classList.toggle("on", !!v); }; type();
      lit("bold", r && on("bold") && !(b && /^(H[1-3]|TH)$/.test(b.tagName))); lit("italic", r && on("italic")); lit("underline", r && on("underline")); lit("strike", r && on("strikeThrough")); lit("codeblock", b && b.tagName === "PRE");
      var lb = Q("list"), k = r ? listKind() : "none", st = B.LISTS[k]; if (lb._k !== k) { lb._k = k; lb.innerHTML = ic(st[0]); } lb.classList.toggle("on", k !== "none"); lb.setAttribute("data-tip", st[1]); lb.removeAttribute("title"); lb.setAttribute("aria-label", "List style: " + st[1]);
      var ab = Q("align"), im = selImg && ed.contains(selImg), w = im && imgWrap(selImg), a = im ? w || imgAlign(selImg) : "", A = B.ALIGNS[im ? (a === "center" ? 1 : a === "right" ? 2 : 0) : r ? alignNow() : 0]; if (ab._k !== A[0]) { ab._k = A[0]; ab.innerHTML = ic(A[2]); } ab.setAttribute("data-tip", (im ? "Picture: " : "") + A[3]); ab.removeAttribute("title"); ab.setAttribute("aria-label", "Align: " + A[3]); ab.classList.toggle("on", A[0] !== "L");
      if (r) $("#sw-color").style.background = getComputedStyle(nodeEl(r.startContainer)).color;
    }

    /* the bubble over selected words */
    function hideBubble() { if (bubble) { var b = bubble; bubble = null; pops = pops.filter(function (p) { return p !== b; }); b.remove(); } }
    function showBubble() {
      var r = rangeIn(); if (!r || r.collapsed || !r.toString().trim()) return hideBubble(); if (pops.some(function (p) { return p !== bubble && !p.dataset.table; })) return; var x = el("div", "bubble");
      var add = function (icon, t, fn, lit) { var b = el("button", "tb-b" + (lit ? " on" : ""), ic(icon)); b.type = "button"; b.setAttribute("data-tip", t); b.setAttribute("aria-label", t); hold(b); b.addEventListener("click", function () { fn(b); }); x.appendChild(b); return b; }, cmd = function (icon, t, c) { add(icon, t, function () { exec(c); showBubble(); }, on(c)); };
      cmd("bold", "Bold", "bold"); cmd("italic", "Italic", "italic"); cmd("underline", "Underline", "underline"); cmd("strike", "Strike through", "strikeThrough"); add("color", "Text colour", function (b) { swatchMenu(b, "color", bubble); }); add("hl", "Highlight", function (b) { swatchMenu(b, "hl", bubble); }); add("link", "Link", function () { hideBubble(); link(); });
      add("more", "More", function (b) {
        var K = MOD + (MAC ? "\u2325" : "Alt+"), blk = function (t) { return function () { exec("formatBlock", "<" + t + ">"); hideBubble(); }; };
        menuAt(b, [["heading", "Heading 1", blk("h1"), K + "1"], ["heading", "Heading 2", blk("h2"), K + "2"], ["heading", "Heading 3", blk("h3"), K + "3"], ["notes", "Normal text", blk("p"), K + "0"], null, ["quote", "Quote", function () { setBlock("blockquote"); hideBubble(); }], ["codeblock", "Code block", function () { setBlock("pre"); hideBubble(); }], ["indent", "Indent", function () { exec("indent"); }, "Tab"], ["outdent", "Outdent", function () { exec("outdent"); }, "\u21e7Tab"], ["sub", "Subscript", function () { exec("subscript"); }], ["sup", "Superscript", function () { exec("superscript"); }], null, ["clear", "Clear formatting", function () { exec("removeFormat"); var q = curBlock(); if (q && /^(H[1-3]|PRE|BLOCKQUOTE)$/.test(q.tagName)) exec("formatBlock", "<p>"); hideBubble(); }]], { keep: bubble });
      }).setAttribute("aria-haspopup", "menu");
      var table = pops.filter(function (p) { return p.dataset.table; })[0]; if (table) barOff(); hideBubble(); bubble = popAt(rangeRect(r), x, { above: true }); bubble.dataset.float = 1; var q = r.getBoundingClientRect(); bubble.style.left = clamp(q.left + q.width / 2 - bubble.offsetWidth / 2, 8, Math.max(8, innerWidth - bubble.offsetWidth - 8)) + "px"; bubble.style.top = Math.max(top() + 6, q.top - bubble.offsetHeight - 8) + "px";
    }
    paper.addEventListener("mousedown", function (e) { mouseDown = true; hideBubble(); var im = e.target.closest(".ed img"); if (im && ed.contains(im) && IMG) { closePops(); IMG.pick(im); } else if (selImg) IMG.pick(null); });
    document.addEventListener("mouseup", function () { if (mouseDown) { mouseDown = false; setTimeout(spot, 0); } });
    var selT = 0; document.addEventListener("selectionchange", function () { clearTimeout(selT); selT = setTimeout(function () { if (rangeIn()) spot(); }, 60); });
    function spot() {
      paint(); var r = rangeIn(); if (!r) return; if (!lastSpot || lastSpot.startContainer !== r.startContainer || lastSpot.startOffset !== r.startOffset) nextFs = 0; lastSpot = r.cloneRange();
      var c = cellOf(r.startContainer), was = $(".cur", ed); if (TBL) { if (c && c !== was) { $$(".cur", ed).forEach(uncur); c.classList.add("cur"); TBL.at(c); } if (!c) { if (!TBL.picked()) TBL.leave(); if (was) { $$(".cur", ed).forEach(uncur); barOff(); } } } if (!mouseDown) { if (!r.collapsed && !(TBL && TBL.picked())) showBubble(); else hideBubble(); }
    }
    function uncur(x) { x.classList.remove("cur"); if (!x.className) x.removeAttribute("class"); }

    /* ================================================================ pictures, tables and columns: Spacebar's tools */
    var top = function () { return $(".top").getBoundingClientRect().bottom; };
    /* they were made for a page that scrolls inside a box; here it's the window */
    var scroller = { addEventListener: function (t, f, q) { document.addEventListener(t, f, q); }, contains: function (n) { return document.contains(n); }, getBoundingClientRect: function () { var t = top(); return { left: 0, right: document.documentElement.clientWidth, top: t, bottom: innerHeight, width: document.documentElement.clientWidth, height: innerHeight - t }; } };
    Object.defineProperty(scroller, "scrollTop", { get: function () { return scrollY; }, set: function (v) { scrollTo({ top: v, behavior: "instant" }); } });
    var host = function (im) { return im.closest(".emb") || im; }, imgWrap = function (im) { return host(im).getAttribute("data-wrap") || ""; };
    function imgAlign(im) { var h = host(im); if (h !== im) return h.getAttribute("data-al") || "left"; var b = im.parentNode, a = b && b !== ed ? getComputedStyle(b).textAlign : "left"; return a === "center" ? "center" : a === "right" || a === "end" ? "right" : "left"; }
    function fitPic(h) {
      var pw = parseInt(h.getAttribute("data-pw"), 10), w = h.tagName === "IMG" ? h : $(".ei-wrap", h); if (w) w.style.width = pw ? pw + "%" : ""; if (w !== h) { if (pw) h.style.setProperty("--pw", pw + "%"); else h.style.removeProperty("--pw"); } if (IMG) IMG.place(); setTimeout(paint, 0);
    }
    function setAlign(im, a) { var h = host(im); if (h !== im) { if (a === "left") h.removeAttribute("data-al"); else h.setAttribute("data-al", a); } else { var b = im.parentNode; if (b !== ed && /^(P|DIV|H1|H2|H3|LI|TD|TH)$/.test(b.tagName)) b.style.textAlign = a === "left" ? "" : a; } h.removeAttribute("data-wrap"); fitPic(h); }
    function setWrap(im, side) { var h = host(im); if (side) { var pw = parseInt(h.getAttribute("data-pw"), 10) || (h === im ? Math.round(im.getBoundingClientRect().width / ed.getBoundingClientRect().width * 100) : 78); h.setAttribute("data-wrap", side); if (pw > 60) { h.setAttribute("data-pw", 45); h.removeAttribute("data-w"); } } else h.removeAttribute("data-wrap"); fitPic(h); }
    /* a crop: the note gets the cut-out part as a new picture; the whole one stays with the link, so the crop can be changed later */
    function cropped(im, u, q) {
      if (u === im) { var c = 0.86, d = q.canvas.toDataURL("image/webp", c); while (d.length > 700e3 && c > 0.4) { c -= 0.12; d = q.canvas.toDataURL("image/webp", c); } change(function () { im.src = d; }); return Promise.resolve(im); }
      var whole = q.orig || u.getAttribute("data-file"), put = function (id) { var n = u.cloneNode(false); n.className = "emb"; n.removeAttribute("style"); n.removeAttribute("contenteditable"); n.setAttribute("data-file", id); if (q.whole) { n.removeAttribute("data-orig"); n.removeAttribute("data-crop"); } else { n.setAttribute("data-orig", whole); n.setAttribute("data-crop", q.crop); } change(function () { u.replaceWith(n); }); return $("img", n); };
      return q.whole ? Promise.resolve(put(whole)) : new Promise(function (ok, no) { q.canvas.toBlob(function (b) { if (b) ok(b); else no(); }, "image/png"); }).then(o.upload).then(put);
    }
    function barOff() { pops = pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); }
    function tableBar(t, box) { hideTip(); var p = popAt(t.getBoundingClientRect(), box, { above: true }); p.dataset.float = 1; p.dataset.table = 1; var r = t.getBoundingClientRect(); p.style.left = Math.max(6, Math.min(r.left + r.width / 2 - p.offsetWidth / 2, innerWidth - p.offsetWidth - 6)) + "px"; p.style.top = Math.max(top() + 6, r.top - p.offsetHeight - 24) + "px"; return p; }
    function tools() { if (IMG) { IMG.refresh(); TBL.refresh(); COL.refresh(); } }
    var base = { ed: function () { return ed; }, paper: paper, scroller: scroller, esc: esc, toast: o.toast, change: change, before: o.whole, done: done, bare: function (c) { $$("colgroup", c).forEach(function (x) { x.remove(); }); $$(".nt-sel,.cur", c).forEach(function (x) { x.removeAttribute("class"); }); }, locked: function () { return false; } };
    IMG = NoteImage.attach(Object.assign({}, base, { align: imgAlign, setAlign: setAlign, wrap: setWrap, width: function (im, pw) { var h = host(im); h.setAttribute("data-pw", pw); h.removeAttribute("data-w"); fitPic(h); }, blob: o.blob, cropped: cropped, open: o.open, onPick: function (im) { selImg = im; setTimeout(paint, 0); } }));
    TBL = NoteTable.attach(Object.assign({}, base, { cell: function () { var r = rangeIn(); return r ? cellOf(r.startContainer) : null; }, caret: placeCaret, bar: tableBar, closeBar: barOff, hush: hideBubble, pop: function (a, n, k) { popAt(a, n, { keep: k }); }, menu: function (a, i, k) { menuAt(a, i, { keep: k }); } }));
    COL = NoteCols.attach(Object.assign({}, base, { block: function (c) { var r = rangeIn(), n = r && nodeEl(r.startContainer); while (n && n.parentNode !== c) n = n === ed ? null : n.parentNode; return n; } }));

    /* ================================================================ keys */
    ed.addEventListener("keydown", function (e) {
      if (e.target.closest && e.target.closest(".emb")) return; var mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), stop = function () { e.preventDefault(); }; if (selImg && (e.key === "Backspace" || e.key === "Delete")) { stop(); return IMG.remove(selImg); }
      if (e.altKey && !mod && e.code === "Equal") { stop(); return insertMath(); } if (mod && e.altKey && /^Digit[0-3]$/.test(e.code)) { stop(); var d = e.code.slice(-1); return exec("formatBlock", d === "0" ? "<p>" : "<h" + d + ">"); } if (!mod || e.altKey) return;
      if (k === "k") { stop(); link(); } else if (e.shiftKey && k === "x") { stop(); exec("strikeThrough"); } else if (e.shiftKey && k === "h") { stop(); colorSel("bg", lastHl); } else if (e.shiftKey && e.code === "Digit7") { stop(); exec("insertOrderedList"); } else if (e.shiftKey && e.code === "Digit8") { stop(); exec("insertUnorderedList"); } else if (e.shiftKey && e.code === "Digit9") { stop(); toggleChecklist(); }
    });
    ed.addEventListener("click", function (e) { var m = e.target.closest(".math"), a = e.target.closest("a[href]"); if (m) editMath(m); else if (a && !e.metaKey && !e.ctrlKey && sel().isCollapsed) linkPeek(a); });

    /* a table from a spreadsheet or plain columns, or a link to a video. Says whether it took it */
    function paste(t, h) {
      var r = rangeIn(), c = r && cellOf(r.startContainer), v = (!r || r.collapsed) && HubPlayer.yt(t); if (v) { change(function () { insertBlockHTML('<div class="emb" data-kind="yt" data-id="' + v.id + '"' + (v.t ? ' data-t="' + v.t + '"' : "") + "></div>"); }); return true; }
      var hasT = /<table[\s>]/i.test(h), rows = hasT || (/<(p|li|h[1-6]|pre|code)[\s>]/i.test(h) && t.indexOf("\t") < 0) ? null : TBL.rowsOf(t); if (hasT && c) { var d = el("div", "", NoteClean.clean(h)), q = $("table", d); rows = q && [].map.call(q.rows, function (x) { return [].map.call(x.cells, function (y) { return y.textContent.replace(/\s+/g, " ").trim(); }); }); }
      if (!rows) return false; if (c) TBL.fill(rows); else change(function () { insertBlockHTML(TBL.html(rows)); }); return true;
    }

    paint(); fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    return { exec: exec, change: change, block: insertBlockHTML, check: toggleChecklist, setBlock: setBlock, typed: typed, edited: function () { if (!U.on) { U.u = []; U.r = []; } }, merged: merged, deck: deck, extra: extra, refresh: tools, paint: paint, close: closePops, at: function () { return lastSpot && ed.contains(lastSpot.startContainer) ? lastSpot : null; }, select: select, paste: paste, busy: function () { return hush; } };
  }
  window.ShareBar = { start: start };
})();
