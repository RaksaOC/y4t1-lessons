/* Undo for changes made without typing, and the version history */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, HPFX = App.HPFX, LS = App.LS, MAC = App.MAC, ago = App.ago, bare = App.bare, captureAiRange = App.captureAiRange,
      clean = App.clean, closePops = App.closePops, el = App.el, esc = App.esc, fullDate = App.fullDate, ic = App.ic, isLesson = App.isLesson,
      onEdit = App.onEdit, openNote = App.openNote, persist = App.persist, placeCaret = App.placeCaret, plural = App.plural, save = App.save,
      serialize = App.serialize, stay = App.stay, textOf = App.textOf, toast = App.toast, togglePane = App.togglePane, words = App.words;
  /* for the other files */
  App.change = change; App.done = done; App.inlineOf = inlineOf; App.showHistory = showHistory; App.snapshot = snapshot; App.wholeNote = wholeNote;

  /* changes made without typing (tables, pictures, columns, AI answers): the browser can't undo those, so we keep what was there.
     change(fn) is one step; Ctrl/Cmd+Z brings it back, with Shift it's done again. Typing starts a new history */
  var DOM = App.DOM = { u: [], r: [], on: false };
  function change(fn) { if (!App.cur || App.cur.trashed) return; var was = serialize(); DOM.on = true; try { fn(); } finally { DOM.on = false; } done(was); }
  function done(was) { if (serialize() === was) return; DOM.on = true; try { onEdit(); } finally { DOM.on = false; } DOM.u.push(was); if (DOM.u.length > 60) DOM.u.shift(); DOM.r = []; }
  /* puts another version of the note on screen, touching only the blocks that differ */
  function morph(html) {
    var d = document.createElement("div"); d.innerHTML = clean(html, true) || "<p><br></p>"; var key = function (x) { return x.outerHTML; }, A = [].slice.call(App.ed.children), B = [].slice.call(d.children), a = A.map(function (x) { var c = document.createElement("div"); c.appendChild(x.cloneNode(true)); bare(c); return clean(c.innerHTML, true); }), b = B.map(key), i = 0, j = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var ref = A[a.length - j] || null; A.slice(i, a.length - j).forEach(function (x) { x.remove(); }); B.slice(i, b.length - j).forEach(function (x) { App.ed.insertBefore(x, ref); }); [].slice.call(App.ed.childNodes).forEach(function (n) { if (n.nodeType === 3 && !n.nodeValue.trim()) n.remove(); });
    HubMath.drawAll(App.ed, true); if (App.IMG) { App.IMG.pick(null); App.IMG.refresh(); } if (App.TBL) App.TBL.refresh(); var at = App.ed.children[Math.min(i, App.ed.children.length - 1)]; if (at && !at.matches(".emb,.pics,table,hr")) placeCaret(at, false); else App.ed.focus({ preventScroll: true });
  }
  function wholeNote(html) { change(function () { morph(html); }); if (App.SHARED && App.SHARED[App.cur.id]) App.shareSoon(); }
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), redo = (k === "z" && e.shiftKey) || (k === "y" && !MAC); if (!(e.metaKey || e.ctrlKey) || e.altKey || (k !== "z" && !redo) || !App.cur || (e.target !== document.body && !App.ed.contains(e.target)) || (e.target.closest && e.target.closest(".cv,.emb.full"))) return;
    var from = redo ? DOM.r : DOM.u; if (!from.length) return; e.preventDefault(); e.stopPropagation(); var now = serialize(), h = from.pop(); (redo ? DOM.u : DOM.r).push(now);
    DOM.on = true; try { closePops(); if (App.TBL) App.TBL.clear(); stay(function () { morph(h); }); onEdit(); } finally { DOM.on = false; }
  }, true);
  /* the AI often wraps a phrase in <p> or a one-item list: going back into a line, keep just the words */
  function inlineOf(html) {
    var d = document.createElement("div"); d.innerHTML = html;
    var node = d;
    for (;;) {
      var els = [].filter.call(node.childNodes, function (c) { return c.nodeType === 1 || (c.nodeType === 3 && c.nodeValue.trim()); });
      if (els.length !== 1 || els[0].nodeType !== 1 || !/^(P|UL|OL|LI|H1|H2|H3|BLOCKQUOTE|DIV)$/.test(els[0].tagName)) break;
      node = els[0];
    }
    if ([].some.call(node.children, function (c) { return /^(P|UL|OL|LI|H1|H2|H3|BLOCKQUOTE|DIV|TABLE|PRE|HR)$/.test(c.tagName); })) return html;
    return node.innerHTML;
  }
  $("#ai-btn").addEventListener("click", function () { captureAiRange(); togglePane("ai"); });

  /* ================================================================ version history */
  function versions(id) { var h; try { h = JSON.parse(StudyHubSync.whole(LS.getItem(HPFX + id))); } catch (e) {} return Array.isArray(h) ? h : []; }
  function snapshot(n, force, label) {
    if (StudyHubSync.missed(HPFX + n.id)) return; /* its versions are in the account only: writing here would replace them */
    var h = versions(n.id), s;
    var last = h[0], now = Date.now();
    if (!n.html && !n.title) return;
    if (last && last.html === n.html && last.title === n.title) return;
    if (!force && last && now - last.t < 10 * 60e3) return;
    h.unshift({ t: now, title: n.title, html: n.html, ai: label ? 1 : 0 });
    h = h.slice(0, 20);
    while ((s = StudyHubSync.slim(JSON.stringify(h))).length > 1.5e6 && h.length > 1) h.pop();
    try { LS.setItem(HPFX + n.id, s); } catch (e) {}
  }
  function showHistory() {
    if (!App.cur) return; if (isLesson()) return LessonStudio.history(App.cur); save();
    /* newest first; the note as it is now comes on top */
    var h = versions(App.cur.id), me = App.cur; if (!h.length || h[0].html !== App.cur.html || h[0].title !== App.cur.title) h = [{ t: Math.max(App.cur.updated, h.length ? h[0].t + 1000 : 0), title: App.cur.title, html: App.cur.html }].concat(h); h[0] = Object.assign({ now: 1 }, h[0]); h = h.filter(function (v, i) { return !i || textOf(v.html) || /<(img|table|div)/.test(v.html); });
    var d = el("dialog", "dlg hist-dlg"), n = h.length, any = textOf(h[0].html) || h.length > 1;
    d.innerHTML = '<div class="dlg-h"><h3>Version history</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' + (any ? '<div class="hist"><ul>' + h.map(function (v, i) { return '<li><button type="button" data-v="' + i + '"><b>' + (v.now ? "Now" : esc(ago(v.t))) + "</b><small>" + esc(fullDate(v.t)) + " \u00b7 " + plural(words(textOf(v.html)), "word") + (v.ai ? " \u00b7 before AI" : "") + "</small></button></li>"; }).join("") + '</ul><div class="hist-r"><div class="pv" id="hv"></div><div class="hist-t"></div><div class="hist-f"><button type="button" class="btn primary" data-restore>Restore this version</button></div></div></div>' : "<p>Nothing to look back on yet. Versions are kept as you write.</p>") + "</div>";
    document.body.appendChild(d); d.showModal(); var pick = 0, tm = null, rb = $("[data-restore]", d);
    if (any) tm = NoteTime.attach($("#hv", d), $(".hist-t", d), { versions: h.slice().reverse(), clean: function (x) { return clean(x, true); }, onAt: function (i, exact) { pick = n - 1 - i; $$("[data-v]", d).forEach(function (b) { var on = +b.getAttribute("data-v") === pick; if (on && !b.classList.contains("on")) { var ul = b.closest("ul"), y = b.parentNode.offsetTop - ul.offsetTop; if (y < ul.scrollTop || y + b.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = y - ul.clientHeight / 2; } b.classList.toggle("on", on); }); rb.disabled = !!h[pick].now; rb.textContent = h[pick].now ? "This is the note now" : exact ? "Restore this version" : "Restore the version from " + new Date(h[pick].t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); } });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close();
      var v = e.target.closest("[data-v]"); if (v) tm.to(n - 1 - +v.getAttribute("data-v"));
      if (e.target.closest("[data-restore]") && !h[pick].now && App.cur === me) { snapshot(App.cur, true); var ver = h[pick]; App.cur.html = ver.html; App.cur.title = ver.title; App.cur.updated = Date.now(); persist(App.cur); d.close(); openNote(App.cur.id); toast("Version restored. The one you had is in the history."); }
    });
    d.addEventListener("close", function () { if (tm) tm.stop(); d.remove(); });
  }
});
