/* AI answers in the note: asking, showing what would change, and taking it */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, AI = App.AI, BOARD_H = App.BOARD_H, MOD = App.MOD, REWRITES = App.REWRITES, aiEl = App.aiEl, answerInto = App.answerInto,
      askDiagram = App.askDiagram, bare = App.bare, blockOf = App.blockOf, boardAi = App.boardAi, buildAi = App.buildAi, caretAtStart = App.caretAtStart,
      clean = App.clean, code = App.code, dgSrc = App.dgSrc, el = App.el, hideBubble = App.hideBubble, hideTip = App.hideTip, ic = App.ic, isL = App.isL,
      isLesson = App.isLesson, lessonPaint = App.lessonPaint, lessonRun = App.lessonRun, msgHtml = App.msgHtml, oneBlock = App.oneBlock, openAi = App.openAi,
      overBoard = App.overBoard, paintFoot = App.paintFoot, paintMsgOut = App.paintMsgOut, paintScope = App.paintScope, paper = App.paper,
      placeCaret = App.placeCaret, rangeIn = App.rangeIn, renderChat = App.renderChat, save = App.save, scroller = App.scroller, serialize = App.serialize,
      small = App.small, stay = App.stay, textOf = App.textOf, titleEl = App.titleEl, toast = App.toast, toggleFull = App.toggleFull,
      topBlock = App.topBlock, uid = App.uid;
  /* for the other files */
  App.aiEnd = aiEnd; App.aiFetch = aiFetch; App.aiMsg = aiMsg; App.aiRun = aiRun; App.forAi = forAi; App.fromAi = fromAi; App.leftOut = leftOut;
  App.repaintMsg = repaintMsg; App.sugClose = sugClose; App.sugOpen = sugOpen; App.sugPaint = sugPaint;

  /* ================================================================ AI answers in the note
     The answer is written where the cursor is (or over the text it rewrites), as a suggestion: new words green, removed ones struck
     through. Nothing in the note changes until you take it. The buttons sit at the bottom of it. */
  App.SUG = null;
  function sugClose() {
    if (!App.SUG) return; var S = App.SUG; App.SUG = null;
    if (S.m.busy && AI.ctrl) AI.ctrl.abort();
    S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); }); if (S.box) S.box.show(null); S.el.remove(); code.refresh();
    if ($("#ai-chat") && !AI.showHist) repaintMsg(S.m);
  }
  var isRewrite = function (m) { return !!REWRITES[m.last.action] || m.kind === "whole" || (m.last.action === "code" && !!(m.last.part || m.last.box)); }; /* code takes the place of selected text, but never of a whole note */
  function sugOpen(m) {
    if (!App.cur || App.cur.trashed) return; sugClose(); if (m.last.box) return boxOpen(m);
    var e = el("div", "ai-sug"); e.contentEditable = "false"; e.setAttribute("role", "group"); e.setAttribute("aria-label", "AI suggestion"); e.innerHTML = '<div class="sug-b"></div><div class="sug-bar"></div>';
    App.SUG = { m: m, el: e, olds: [], range: null, marks: null };
    hideBubble(); sugPlace(); sugPaint(true);
  }
  /* the same for the words of a canvas item (a text box, a shape, a table): its answer lies over it. T is what canvas.js gives (target) */
  function boxOpen(m) {
    var T = m.last.box, home = T.host.closest(".emb"); if (!T.alive()) return toast("That text isn\u2019t on this page any more.");
    if (home && !home.classList.contains("full")) toggleFull(home);
    var e = el("div", "", '<div class="sug-b"></div><div class="sug-bar"></div>'); e.setAttribute("role", "group"); e.setAttribute("aria-label", "AI suggestion");
    ["pointerdown", "mousedown", "dblclick", "wheel", "contextmenu"].forEach(function (k) { e.addEventListener(k, function (x) { x.stopPropagation(); if (k === "mousedown" && x.target.closest("button")) x.preventDefault(); }, { passive: true }); });
    e.addEventListener("click", function (x) { x.stopPropagation(); var b = x.target.closest("[data-sg]"), k = b && b.getAttribute("data-sg"); if (!k || !App.SUG || App.SUG.m !== m) return; hideTip(); if (k === "stop") { if (AI.ctrl) AI.ctrl.abort(); } else if (k === "no") sugClose(); else if (k === "marks") { App.SUG.marks = !App.SUG.marks; sugPaint(); } else if (k === "retry") App.aiResult("retry", m.id); else sugTake(k); });
    App.SUG = { m: m, el: e, olds: [], range: null, marks: null, box: T, rewrite: isRewrite(m) }; T.show(e, function () { if (App.SUG && App.SUG.m === m) sugClose(); }); sugPaint();
  }
  function boxHtml(m) { return clean(m.out.replace(/^\s*```(?:html)?\s*/i, "").replace(/\s*```\s*$/i, "").replace(/\\[()[\]]/g, "")); }
  function boxPaint() {
    var S = App.SUG, m = S.m, b = $(".sug-b", S.el), bar = $(".sug-bar", S.el), html = boxHtml(m); S.el.classList.toggle("busy", !!m.busy);
    if (m.busy) { b.className = "sug-b new"; if (m.out.trim()) b.innerHTML = html; else b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; bar.innerHTML = '<span class="sug-t">' + ic("spark") + "Writing\u2026</span>" + sbtn("stop", "x", "Stop"); return S.box.show(S.el); }
    var N0 = S.rewrite ? S.box.build(html) : null; if (S.rewrite && !N0) S.rewrite = false; b.className = "sug-b"; b.innerHTML = N0 ? N0.html : html;
    if (N0 && S.marks !== false) { var was = el("div", "", S.box.was()), test = b.cloneNode(true), like = NoteDiff.mark(was, test); if (S.marks == null) S.marks = like >= 0.3; if (S.marks && like >= 0) b.replaceChildren.apply(b, [].slice.call(test.childNodes)); }
    bar.innerHTML = (N0 ? sbtn("ok", "tick", "Replace", 1) : S.box.build(html, true) && S.box.type !== "table" && S.box.type !== "code" ? sbtn("below", "plus", "Add to it", 1) : "") + (S.box.type === "code" ? "" : sbtn("beside", "text", "New text box")) +
      '<span class="sug-i">' + (N0 ? sib("marks", "diff", S.marks ? "Hide the changes" : "Show the changes", S.marks) : "") + sib("retry", "restore", "Try again") + sib("no", "x", "Discard (Esc)") + "</span>"; S.box.show(S.el);
  }
  function boxTake(how) {
    var S = App.SUG, m = S.m, T = S.box, html = boxHtml(m); if (m.busy) return; if (how === "ok" && !S.rewrite) how = "below"; var x = how === "beside" ? null : T.build(html, how === "below");
    App.SUG = null; T.show(null); if (!(how === "beside" ? T.beside(html) : x && T.put(x.data))) { if ($("#ai-chat")) repaintMsg(m); return toast("That didn\u2019t fit there."); }
    m.applied = how === "ok" ? "Text replaced" : how === "beside" ? "Added as a text box" : "Text added"; toast(m.applied + ". " + MOD + "Z undoes it."); paintScope(); if ($("#ai-chat") && !AI.showHist) repaintMsg(m);
  }
  function sugPlace() {
    if (App.SUG.box) { App.SUG.rewrite = isRewrite(App.SUG.m); return; }
    var S = App.SUG, L = S.m.last, ok = function (r) { return r && App.ed.contains(r.startContainer) && App.ed.contains(r.endContainer); }, sel1 = L.part && ok(L.range) ? L.range : null;
    S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); }); S.olds = []; S.range = null; S.el.remove(); S.empty = null; S.rewrite = isRewrite(S.m);
    var kids = [].slice.call(App.ed.children);
    if (S.rewrite && sel1) {
      S.range = sel1.cloneRange(); var a = topBlock(sel1.startContainer) || kids[sel1.startOffset], b = topBlock(sel1.endContainer) || kids[sel1.endOffset - 1] || a;
      for (var x = a; x; x = x.nextElementSibling) { S.olds.push(x); if (x === b) break; }
      S.olds[S.olds.length - 1].after(S.el);
    } else if (S.rewrite) { S.olds = kids; App.ed.prepend(S.el); }
    else {
      var spot = L.action === "summary" ? null : sel1 || (ok(App.lastSpot) ? App.lastSpot : null), at = null, before = false;
      if (spot) { at = topBlock(spot.endContainer) || App.ed.children[Math.max(0, spot.endOffset - 1)] || null; before = !sel1 && at && spot.collapsed && !!at.textContent.trim() && /^(P|H1|H2|H3)$/.test(at.tagName) && caretAtStart(at, spot); }
      if (!at) at = App.ed.lastElementChild;
      if (at && at.tagName === "P" && !at.textContent.replace(/\u200b/g, "").trim() && !at.querySelector("img,.math,.emb")) S.empty = at;
      if (!at) App.ed.append(S.el); else if (before) at.before(S.el); else at.after(S.el);
    }
    S.olds.forEach(function (x) { x.classList.add("ai-dim"); }); code.refresh();
  }
  /* the blocks as they will be once it's taken */
  function sugBuild(S) {
    var html = fromAi(S.m.out, S.m), box = el("div");
    if (!S.rewrite) { box.innerHTML = html; return box; }
    if (!S.range) { box.innerHTML = html + leftOut(S.m, html); return box; }
    var r = S.range, first = S.olds[0], path = function (n) { var p = []; while (n && n.parentNode && n.parentNode !== App.ed) { p.unshift([].indexOf.call(n.parentNode.childNodes, n)); n = n.parentNode; } return n === App.ed || !n ? null : [S.olds.indexOf(n)].concat(p); };
    S.olds.forEach(function (x) { box.append(x.cloneNode(true)); });
    var find = function (p) { return p.reduce(function (n, i) { return n.childNodes[i]; }, box); }, pa = r.startContainer === App.ed ? null : path(r.startContainer), pb = r.endContainer === App.ed ? null : path(r.endContainer), q = document.createRange();
    if (pa) q.setStart(find(pa), r.startOffset); else q.setStart(box, 0);
    if (pb) q.setEnd(find(pb), r.endOffset); else q.setEnd(box, box.childNodes.length);
    var inl = first && oneBlock(r) ? App.inlineOf(html) : null, t = el("div");
    if (inl != null && !/<(p|ul|ol|h[1-3]|table|pre|blockquote|div|hr)\b/i.test(inl)) { t.innerHTML = inl; q.deleteContents(); var f = document.createDocumentFragment(); while (t.firstChild) f.append(t.firstChild); q.insertNode(f); }
    else {
      var tailR = document.createRange(); tailR.setStart(q.endContainer, q.endOffset); tailR.setEnd(box, box.childNodes.length); var tail = tailR.extractContents(); q.deleteContents();
      var cut = document.createRange(); cut.setStart(q.startContainer, q.startOffset); cut.setEnd(box, box.childNodes.length); cut.deleteContents();
      var hollow = function (n) { return n && n.nodeType === 1 && !n.textContent.replace(/\u200b/g, "").trim() && !n.querySelector("img,.emb,.math,hr") && !n.matches(".emb,hr"); };
      /* no empty paragraph, bullet or row where the text was cut */
      var trim = function (n, end) { for (var c = n && n[end]; c && c.nodeType === 1 && !c.matches(".emb,.math"); c = n[end]) { if (hollow(c)) { c.remove(); continue; } if (/^(UL|OL|LI|BLOCKQUOTE|DIV)$/.test(c.tagName)) trim(c, end); break; } };
      trim(box, "lastElementChild"); trim(tail, "firstElementChild");
      t.innerHTML = html + leftOut(S.m, html); while (t.firstChild) box.append(t.firstChild); box.append(tail);
    }
    bare(box); return box;
  }
  function sugPaint(jump) {
    var S = App.SUG; if (!S) return; if (S.box) return boxPaint(); var m = S.m, b = $(".sug-b", S.el), bar = $(".sug-bar", S.el), a = m.last.action, pic = a === "conceptmap" || a === "diagram";
    S.el.classList.toggle("busy", !!m.busy);
    if (m.busy) {
      if (!m.out.trim() || pic) b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; else answerInto(b, m);
      b.className = "sug-b new"; bar.innerHTML = '<span class="sug-t">' + ic("spark") + (a === "diagram" ? "Drawing" : "Writing") + "\u2026</span>" + sbtn("stop", "x", "Stop");
    } else {
      var rng = S.range || (m.last.part && !S.rewrite), like = 1; b.className = "sug-b new";
      if (S.rewrite) {
        var box = sugBuild(S), was = el("div"); answerInto(b, m, box.innerHTML);
        if (S.marks !== false) {
          S.olds.forEach(function (x) { was.append(x.cloneNode(true)); }); bare(was); var test = b.cloneNode(true); like = NoteDiff.mark(was, test);
          if (S.marks == null) S.marks = like >= 0.35 && a !== "layout"; /* a completely new text is easier to read without the old one mixed in */
          if (S.marks && like >= 0) { b.replaceChildren.apply(b, [].slice.call(test.childNodes)); b.className = "sug-b"; }
        }
      } else answerInto(b, m);
      S.olds.forEach(function (x) { x.classList.remove("ai-dim"); x.classList.add("ai-old"); });
      bar.innerHTML = (S.rewrite ? sbtn("ok", "tick", S.range ? "Replace" : "Replace note", 1) + sbtn("below", "plus", "Add below") : sbtn("ok", "tick", "Insert", 1) + (a === "custom" && !m.last.part ? sbtn("swap", "edit", "Replace note") : "")) +
        '<span class="sug-i">' + (S.rewrite ? sib("marks", "diff", S.marks ? "Hide the changes" : "Show the changes", S.marks) : "") + (a === "diagram" ? sib("dgtext", "edit", "Edit its text") : "") + (a === "conceptmap" ? sib("png", "download", "Download as a picture") : "") + (m.rec ? sib("rec", "attach", "Keep the recording") : "") + (a !== "voice" || m.last.ask ? sib("retry", "restore", "Try again") : "") + sib("no", "x", "Discard (Esc)") + "</span>";
    }
    code.refresh();
    if (jump) { var r = S.el.getBoundingClientRect(), s = scroller.getBoundingClientRect(); if (r.top < s.top + 40 || r.top > s.bottom - 160) scroller.scrollTo({ top: scroller.scrollTop + r.top - s.top - 90, behavior: "smooth" }); }
  }
  function sbtn(k, icon, label, pri) { return '<button type="button" class="sug-k' + (pri ? " pri" : "") + '" data-sg="' + k + '">' + ic(icon) + label + "</button>"; }
  function sib(k, icon, tip, on) { return '<button type="button" class="sug-ib' + (on ? " on" : "") + '" data-sg="' + k + '" data-tip="' + tip + '" aria-label="' + tip + '">' + ic(icon) + "</button>"; }
  /* take it: how = ok (as suggested), below (keep the old text too), swap (use it instead of the whole note) */
  function sugTake(how) { return App.SUG && App.SUG.box ? boxTake(how) : stay(function () { return noteTake(how); }, App.SUG && App.SUG.rewrite && !App.SUG.range && how === "ok" ? $(".sug-b", App.SUG.el).children : null); }
  function noteTake(how) {
    var S = App.SUG, m = S && S.m; if (!S || m.busy || !App.cur || App.cur.trashed) return; var a = m.last.action, was = serialize(), box = el("div"), wide = S.rewrite && !S.range;
    save(); App.snapshot(App.cur, true, true);
    if (how === "swap") { var h = fromAi(m.out, m); h += leftOut(m, h); m.applied = "Note replaced"; App.SUG = null; S.el.remove(); App.wholeNote(h); return sugDone(m); }
    if (a === "conceptmap") { var bid = uid(); App.cur.boards = App.cur.boards || {}; App.cur.boards[bid] = MindMap.board(App.mapOf(m), isDark()); App.boardsDirty = true; box.innerHTML = '<div class="emb" data-kind="board" data-board="' + bid + '" data-h="' + BOARD_H + '"></div>'; }
    else if (a === "diagram") { var g = el("div", "emb"); g.setAttribute("data-kind", "diagram"); g.setAttribute("data-src", dgSrc(m)); box.append(g); }
    else if (how === "below") box.innerHTML = fromAi(m.out, m); else box = sugBuild(S);
    /* loose words become a paragraph */
    var p = null; [].slice.call(box.childNodes).forEach(function (n) { if (n.nodeType === 3 && !n.nodeValue.trim()) return n.remove(); if (n.nodeType === 3 || /^(STRONG|EM|U|S|CODE|A|SPAN|MARK|BR|SUB|SUP|IMG)$/.test(n.tagName)) { if (!p) { p = el("p"); n.before(p); } p.append(n); } else p = null; });
    if (S.rewrite && !S.range && how === "ok") { m.applied = "Note replaced"; App.SUG = null; S.el.remove(); App.wholeNote(box.innerHTML); return sugDone(m); }
    var nodes = [].slice.call(box.childNodes), last = nodes[nodes.length - 1]; if (wide) App.ed.append(S.el);
    nodes.forEach(function (n) { S.el.before(n); });
    if (how === "ok" && S.rewrite) S.olds.forEach(function (x) { x.remove(); }); if (S.empty) S.empty.remove();
    App.SUG = null; S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); }); S.el.remove();
    if (last && (last === App.ed.lastElementChild) && !/^(P|H1|H2|H3)$/.test(last.tagName)) last.after(el("p", "", "<br>"));
    m.applied = S.rewrite && how === "ok" ? "Text replaced" : "Added to the note"; App.done(was);
    if (last) { placeCaret(/^(P|H1|H2|H3|UL|OL|BLOCKQUOTE)$/.test(last.tagName) ? last : last.nextElementSibling || last, false); App.lastSpot = rangeIn() && rangeIn().cloneRange(); }
    sugDone(m);
  }
  function sugDone(m) { toast(m.applied + ". " + MOD + "Z undoes it."); paintFoot(); App.aiRange = null; paintScope(); code.refresh(); if ($("#ai-chat") && !AI.showHist) repaintMsg(m); }
  paper.addEventListener("mousedown", function (e) { if (e.target.closest(".ai-sug button")) e.preventDefault(); });
  paper.addEventListener("click", function (e) {
    var b = e.target.closest(".ai-sug [data-sg]"), S = App.SUG; if (!S) return;
    var mp = e.target.closest(".ai-sug .mm-box"); if (mp) return App.bigMap(mp.getAttribute("data-m")); if (!b) return; hideTip(); var k = b.getAttribute("data-sg"), m = S.m;
    if (k === "ok" || k === "below" || k === "swap") return sugTake(k);
    if (k === "stop") { if (AI.ctrl) AI.ctrl.abort(); return; }
    if (k === "no") { sugClose(); App.ed.focus({ preventScroll: true }); return; }
    if (k === "marks") { S.marks = !S.marks; return sugPaint(); }
    if (k === "dgtext") return HubDiagram.edit({ src: dgSrc(m), ai: askDiagram, onDone: function (src) { m.out = src; if (App.SUG && App.SUG.m === m) sugPaint(); } });
    App.aiResult(k === "png" ? "mappng" : k === "rec" ? "keeprec" : k, m.id);
  });
  /* Ctrl/Cmd+Enter takes it, Esc leaves it */
  document.addEventListener("keydown", function (e) {
    if (!App.SUG || App.pops.length || document.querySelector("dialog[open]") || HubMath.isOpen()) return; var t = e.target, here = t === document.body || App.ed.contains(t) || aiEl.contains(t) || (App.SUG.box && App.SUG.box.host.contains(t)); if (!here) return;
    if (e.key === "Escape") { e.preventDefault(); e[App.SUG.box ? "stopImmediatePropagation" : "stopPropagation"](); sugClose(); }
    else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !App.SUG.m.busy) { e.preventDefault(); e.stopPropagation(); sugTake("ok"); }
  }, true);

  function repaintMsg(m) {
    var c = $("#ai-chat"); if (!c) return;
    var o = $('[data-mo="' + m.id + '"]', c); if (!o) return renderChat();
    var a = o.closest(".msg-a"), u = a.previousElementSibling, d = document.createElement("div");
    d.innerHTML = msgHtml(m);
    u.replaceWith(d.firstChild); a.replaceWith(d.lastChild);
    paintMsgOut(m);
  }
  /* images become <img data-ref> placeholders so the AI never gets (or loses) them */
  function forAi(html, m) {
    var d = document.createElement("div"), refs = m.refs = {}, n = 0; d.innerHTML = HubMath.toAi(html);
    $$("img,.emb", d).forEach(function (x) { var k = "i" + (n++), im = document.createElement("img"); refs[k] = x.outerHTML; im.setAttribute("data-ref", k); x.replaceWith(im); });
    return d.innerHTML;
  }
  function fromAi(html, m) {
    html = html.replace(/^\s*```(?:html)?\s*/i, "").replace(/\s*```\s*$/i, "");
    html = clean(HubMath.fromAi(html));
    /* a long run of equals signs in one line is set out step by step, whatever the AI did */
    if (/class="math"/.test(html) && !(m && m.last && /^(fix|layout)$/.test(m.last.action))) { var md = document.createElement("div"); md.innerHTML = html; $$(".math", md).forEach(function (x) { var t = x.getAttribute("data-tex"); if (MathRead.steps(t, true) && !x.closest("td,th,li,h1,h2,h3")) { x.setAttribute("data-tex", MathRead.steps(t)); x.setAttribute("data-block", "1"); } }); html = md.innerHTML; }
    return html.replace(/<img data-ref="(i\d+)"[^>]*>/g, function (x, k) { return (m && m.refs && m.refs[k]) || ""; });
  }
  /* pictures, canvases, files and diagrams the AI left out of its answer: they go back at the end, never lost */
  function leftOut(m, html) {
    var d = document.createElement("div"), key = function (x) { return x.getAttribute("data-board") || x.getAttribute("data-file") || x.getAttribute("data-src") || x.getAttribute("src"); }, have = {}; d.innerHTML = html; $$("img,.emb", d).forEach(function (x) { have[key(x)] = 1; });
    var now = document.createElement("div"); now.innerHTML = m.last.part ? Object.keys(m.refs || {}).map(function (k) { return m.refs[k]; }).join("") : serialize(); /* the whole note: whatever is in it right now */
    return $$("img,.emb", now).filter(function (x) { return !have[key(x)]; }).map(function (x) { return x.outerHTML; }).join("");
  }
  function rangeHtml(r) { var d = document.createElement("div"); d.appendChild(r.cloneContents()); return d.innerHTML; }
  function boxRun(action, opt, T) {
    var askEl = $("#ai-ask"), ask = action !== "custom" ? "" : opt.ask != null ? opt.ask : (askEl.value || "").trim(), lang = action === "translate" ? opt.lang || App.lastLang : action === "code" ? opt.lang || "" : "";
    if (!T.alive()) return toast("That text isn\u2019t on this page any more."); if (action === "custom" && !ask) { openAi(); askEl.focus(); return; } if (!T.text().trim()) return toast("Write something in it first.");
    if (action === "translate") App.lastLang = lang; if (action === "custom" && opt.ask == null) { askEl.value = ""; askEl.style.height = "auto"; }
    var q = aiMsg({ action: action, part: T.part, box: T, boxName: T.name, orig: T.text(), ask: ask, lang: lang, opt: opt }), m = q.m; if (small()) boardAi(false, true); /* on a phone the panel covers the page: it steps aside for the answer */
    aiFetch(m, q.ctrl, "/api/notes-ai", { action: action, html: T.html(), ask: ask, lang: lang, title: titleEl.value, part: T.part, box: T.type }).then(function () { if (action === "code") m.out = oneCode(m.out, lang); }).then(function () { aiEnd(m, q.ctrl); }, function (e) { aiEnd(m, q.ctrl, e); });
  }
  function aiRun(action, opt) {
    if (!App.cur) return toast("Open a note first.");
    if (App.cur.trashed) return toast("Restore this note to use AI on it.");
    opt = opt || {}; buildAi(); if (isLesson()) return lessonRun(opt);
    if (AI.showHist) AI.showHist = false; if (!AI.msgs.length) AI.note = App.cur.id;
    sugClose();
    var box = opt.box !== undefined ? opt.box : App.aiBox && App.aiBox.alive() ? App.aiBox : null; if (!box && overBoard()) { openAi(); return toast("Select some text on the page first."); }
    if (box) return boxRun(action, opt, box);
    if (action === "summary") opt.part = false; /* always the whole note */
    var part = opt.part != null ? opt.part : !!(App.aiRange && App.ed.contains(App.aiRange.commonAncestorContainer) && action !== "continue");
    var range = opt.range || (part && App.aiRange ? App.aiRange.cloneRange() : null);
    if (part && (!range || !App.ed.contains(range.commonAncestorContainer))) part = false;
    var html = part ? rangeHtml(range) : serialize(), askEl = $("#ai-ask"), typed = action === "custom" || action === "diagram";
    var ask = !typed ? "" : opt.ask != null ? opt.ask : (askEl.value || "").trim();
    if (action === "custom" && !ask) { openAi(); askEl.focus(); return; }
    if (!textOf(html) && !ask && action !== "continue") return toast("There's nothing to work on yet. Write something first.");
    /* the AI is told where the cursor is */
    if (!part && (action === "custom" || action === "continue") && App.lastSpot && App.ed.contains(App.lastSpot.startContainer)) { var sb = topBlock(App.lastSpot.startContainer), d = el("div", "", html), k = sb ? [].indexOf.call(App.ed.children, sb) : -1; if (k >= 0 && d.children[k]) { d.children[k].after(el("p", "", "[[cursor]]")); html = d.innerHTML; } }
    var lang = action === "translate" ? (opt.lang || App.lastLang) : action === "code" ? opt.lang || "" : "";
    if (lang && action === "translate") App.lastLang = lang;
    if (typed && opt.ask == null) { askEl.value = ""; askEl.style.height = "auto"; }
    var q = aiMsg({ action: action, part: part, range: range, orig: textOf(html), ask: ask, lang: lang, opt: opt }), m = q.m, ctrl = q.ctrl, L0 = html;
    var body = { action: action, html: forAi(html, m), ask: ask, lang: lang, title: titleEl.value, part: part, line: part && oneBlock(range) ? (blockOf(range.startContainer) || {}).tagName : "" };
    var get = function () { return aiFetch(m, ctrl, "/api/notes-ai", body); };
    get().then(function () { if (cutOff(m.out) && action !== "diagram") { m.out = ""; m.kind = ""; return get(); } }).then(function () {
      if (action === "layout" && wordsKept(L0, m) < 0.9) { m.out = ""; body.strict = true; return get(); } /* it must not touch the words: once more, more firmly */
    }).then(function () {
      if (action === "code") m.out = oneCode(m.out, lang);
      if (action !== "diagram") return;
      /* a diagram with a mistake in it goes back once, with what was wrong */
      return HubDiagram.check(dgSrc(m)).then(function (bad) { if (!bad) return; body.bad = dgSrc(m).slice(0, 4000) + "\n\nERROR: " + bad; m.out = ""; return aiFetch(m, ctrl, "/api/notes-ai", body).then(function () { return HubDiagram.check(dgSrc(m)); }).then(function (b2) { if (b2) throw new Error("The diagram didn't come out right. Try again, or say what it should show."); }); });
    }).then(function () { aiEnd(m, ctrl); }, function (e) { aiEnd(m, ctrl, e); });
  }
  /* the answer as one code block in the right language, also when the AI forgot to write < as &lt; or added a fence */
  function oneCode(t, lang) {
    var m = t.match(/<pre\b([^>]*)>([\s\S]*?)(<\/pre>|$)/i), c = m ? m[2] : t, id = lang || (m && (m[1].match(/data-lang="(\w+)"/) || [])[1]) || "";
    c = c.replace(/^\s*<code\b[^>]*>/i, "").replace(/<\/code>\s*$/i, "").replace(/^\s*```\w*\n/, "").replace(/\n```\s*$/, "").replace(/^\n+|\s+$/g, "").replace(/<br\s*\/?>/gi, "\n"); if (!/&lt;|&gt;/.test(c)) c = c.replace(/</g, "&lt;").replace(/>/g, "&gt;"); if (!c) throw new Error("There was nothing to turn into code.");
    return '<pre' + (/^\w+$/.test(id) ? ' data-lang="' + id + '"' : "") + ">" + c + "</pre>";
  }
  /* how many of the note's words are still there, in order (marks like - and * don't count, nor does maths, which changes its spelling) */
  function wordsKept(was, m) {
    var w = function (h) { return textOf(h).toLowerCase().replace(/[^\p{L}\p{M}\s]+/gu, " ").split(/\s+/).filter(function (x) { return x.length > 2; }); }, d = document.createElement("div"); d.innerHTML = fromAi(m.out, m); $$(".math", d).forEach(function (x) { x.remove(); });
    var a = w(HubMath.toAi(was).replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, " ")), b = w(d.innerHTML), have = {}, hit = 0; b.forEach(function (x) { have[x] = (have[x] || 0) + 1; }); a.forEach(function (x) { if (have[x] > 0) { have[x]--; hit++; } }); return a.length ? hit / a.length : 1;
  }
  /* the AI sometimes stops halfway: inside a tag, or with a list or table still open */
  function cutOff(t) {
    if (/<[^>]*$/.test(t)) return true; var n = function (re) { return (t.match(re) || []).length; };
    return ["ul", "ol", "table", "pre"].some(function (x) { return n(new RegExp("<" + x + "\\b", "gi")) > n(new RegExp("</" + x + ">", "gi")); });
  }
  /* one streamed answer, added to m.out as it arrives */
  function aiFetch(m, ctrl, url, body) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal, body: JSON.stringify(body) }).then(function (r) {
      if (r.status === 401 && HubGuest.on()) HubGuest.gate("ai");
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || (r.status === 404 ? "AI only works on the Spacebar site." : "AI didn't answer (" + r.status + ").")); });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
      var pump = function () {
        return rd.read().then(function (x) {
          if (x.done) return;
          buf += dec.decode(x.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (l) {
            if (l.indexOf("data:") !== 0) return;
            try { var j = JSON.parse(l.slice(5)); var c = j.candidates && j.candidates[0]; if (c && c.content && c.content.parts) c.content.parts.forEach(function (p) { if (p.text && !p.thought) m.out += p.text; }); } catch (e) {}
          });
          kindOf(m); if (isL(m.last)) lessonPaint(m); if (App.SUG && App.SUG.m === m && !(m.last.action === "custom" && !m.kind)) sugPaint();
          return pump();
        });
      };
      return pump();
    });
  }
  /* an answer to your own words starts by saying what it is: a new version of the text, or something to add */
  function kindOf(m, end) {
    if (m.last.action !== "custom" || m.kind) return; var t = m.out.replace(/^\s*```(?:html)?\s*/i, ""), x = t.match(/^\s*(?:<p>)?\s*\[\[(whole|add)\]\]\s*(?:<\/p>)?/i);
    if (x) { m.kind = x[1].toLowerCase(); m.out = t.slice(x[0].length); if (m.kind === "whole" && App.SUG && App.SUG.m === m) sugPlace(); } else if (end || t.length > 40) m.kind = "add";
  }
  function aiEnd(m, ctrl, e) {
    kindOf(m, true); if (m.last.action !== "diagram") m.out = m.out.replace(/<\/?[a-z]*$/i, ""); m.out = m.out.replace(/<p>\s*\[\[cursor\]\]\s*<\/p>|\[\[cursor\]\]/g, "");
    m.busy = false; if (AI.ctrl === ctrl) { AI.ctrl = null; AI.busy = false; }
    if (e && e.name === "AbortError") { if (!m.out.trim() || m.last.action === "diagram" || m.last.action === "conceptmap") m.err = "Stopped."; }
    else if (e) m.err = !navigator.onLine ? "You're offline. AI needs the internet." : e.message && !/fetch|network/i.test(e.message) ? e.message : "AI isn't reachable right now.";
    else if (!m.out.trim()) m.err = "AI sent back nothing. Try again.";
    else if (m.last.action === "conceptmap" && !App.mapOf(m)) m.err = "That didn't come out as a map. Try again.";
    var mine = App.SUG && App.SUG.m === m;
    if (m.err) { if (mine) sugClose(); if (!$("#ai-chat") || aiEl.hidden) toast(m.err); } else if (mine) sugPaint();
    if ($("#ai-chat") && !AI.showHist) repaintMsg(m);
  }
  /* a new question and its empty answer, opened in the note */
  function aiMsg(last, extra) {
    buildAi(); AI.showHist = false; if (!AI.msgs.length && App.cur) AI.note = App.cur.id;
    sugClose(); if (AI.ctrl) AI.ctrl.abort(); AI.msgs.forEach(function (x) { x.busy = false; });
    var m = Object.assign({ id: uid(), last: Object.assign({ part: false, range: null, orig: "", ask: "", lang: "", opt: {} }, last), out: "", busy: true, err: "", live: true }, extra || {});
    var ctrl = window.AbortController ? new AbortController() : null; AI.ctrl = ctrl; AI.busy = true; AI.msgs.push(m); renderChat(); if (!isL(m.last)) sugOpen(m);
    return { m: m, ctrl: ctrl };
  }
  var isDark = App.isDark = function () { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
});
