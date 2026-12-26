/* A note that more than one person, device or agent writes in at once.
   NoteMerge puts two versions of a note together, given the one they both started from:
     .html(base, mine, theirs)   block by block; inside a block both people changed, word by word
     .note(base, mine, theirs)   the same for a whole saved note (JSON text), its canvases and settings too
     .patch(ed, html, o)         shows a version in the editor: only blocks that differ are replaced, and your caret stays where it was
     .spot(ed) / .range(ed, at)  a caret as [block, characters into it], and back
   HubLive is the line to the server (/api/live): what changed, who is here, where their carets are.
     .project({ share, item }) and .wrote()   which note of a shared project this page has open, and that something is being written in it
     .open({ share?, on(message) })   .join({ note | s, name })   .at([block, offset])   .leave()   .carets(ed, box)   .faces(list) */
(function () {
  "use strict";
  /* ================================================================ merging */
  function lcs(a, b) { /* for each of a: where it is in b, or -1 */
    var m = new Array(a.length).fill(-1), s = 0, ea = a.length, eb = b.length, i, j;
    while (s < ea && s < eb && a[s] === b[s]) { m[s] = s; s++; } while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; m[ea] = eb; }
    var n = ea - s, k = eb - s; if (!n || !k || n * k > 4e6) return m;
    var t = []; for (i = 0; i <= n; i++) t.push(new Uint16Array(k + 1));
    for (i = n - 1; i >= 0; i--) for (j = k - 1; j >= 0; j--) t[i][j] = a[s + i] === b[s + j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    for (i = j = 0; i < n && j < k;) if (a[s + i] === b[s + j]) { m[s + i] = s + j; i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++;
    return m;
  }
  function split(html) { var d = document.createElement("div"); d.innerHTML = NoteClean.clean(html || "", true); return [].map.call(d.childNodes, function (n) { return n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 && n.nodeValue.trim() ? "<p>" + n.nodeValue.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</p>" : ""; }).filter(Boolean); }
  var TOK = /<[^>]+>|&[#\w]+;|[^\s<&]+|\s+|&/g;
  function like(a, b) { /* how much of two blocks is the same words, 0 to 1 */
    if (/^<\w+/.exec(a)[0] !== /^<\w+/.exec(b)[0]) return 0; var A = a.match(TOK) || [], B = b.match(TOK) || [], have = {}, hit = 0; A.forEach(function (x) { have[x] = (have[x] || 0) + 1; }); B.forEach(function (x) { if (have[x] > 0) { have[x]--; hit++; } }); return 2 * hit / (A.length + B.length || 1);
  }
  /* one side's changes: what became of every old piece (null: taken out), and what was added after it (i = -1: at the start) */
  function changes(o, x, fuzzy) {
    var m = lcs(o, x), now = o.map(function (v, i) { return m[i] < 0 ? null : v; }), add = {}, i = 0, j = 0, last = -1;
    while (i <= o.length) {
      var e = i; while (e < o.length && m[e] < 0) e++; var stop = e < o.length ? m[e] : x.length, fresh = x.slice(j, stop), gone = []; for (var g = i; g < e; g++) gone.push(g);
      if (fuzzy) gone.forEach(function (g) { for (var f = 0; f < fresh.length; f++) if (like(o[g], fresh[f]) > 0.45 || (gone.length === fresh.length && f === 0 && /^<\w+/.exec(o[g])[0] === /^<\w+/.exec(fresh[f])[0])) { if (f) (add[last] = add[last] || []).push.apply(add[last], fresh.slice(0, f)); now[g] = fresh[f]; last = g; fresh = fresh.slice(f + 1); return; } });
      if (fresh.length) (add[last] = add[last] || []).push.apply(add[last], fresh);
      last = e; i = e + 1; j = stop + 1;
    }
    return { now: now, add: add };
  }
  function three(o, a, b, both) {
    var A = changes(o, a, !!both), B = changes(o, b, !!both), out = [];
    var added = function (i) { var x = A.add[i] || [], y = B.add[i] || []; out.push.apply(out, x); if (x.join("\u0000") !== y.join("\u0000")) out.push.apply(out, y); };
    added(-1);
    o.forEach(function (v, i) {
      var x = A.now[i], y = B.now[i];
      if (x === y) { if (x !== null) out.push(x); } else if (x === v) { if (y !== null) out.push(y); } else if (y === v) { if (x !== null) out.push(x); } else if (x === null || y === null) out.push(x === null ? y : x); else out.push(both ? both(v, x, y) : x);
      added(i);
    });
    return out;
  }
  function inside(o, a, b) { /* the same block changed on both sides */
    var T = function (s) { return s.match(TOK) || []; }, tags = function (t) { return t.filter(function (x) { return x[0] === "<"; }).join(""); }, O = T(o), A = T(a), B = T(b), to = tags(O), ta = tags(A), tb = tags(B);
    if (ta !== to && tb !== to && ta !== tb) return a; var h = split(three(O, A, B).join("")); return h.length === 1 ? h[0] : a;
  }
  function html(base, mine, theirs) { if (mine === theirs || theirs === base) return mine; if (mine === base) return theirs; return three(split(base), split(mine), split(theirs), inside).join(""); }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  function fields(o, a, b, skip) { var out = {}; Object.keys(Object.assign({}, b, a)).forEach(function (k) { if (skip && skip[k]) return; var v = same(a[k], o[k]) ? b[k] : a[k]; if (v !== undefined) out[k] = v; }); return out; }
  function note(base, mine, theirs) {
    try {
      var o = JSON.parse(base), a = JSON.parse(mine), b = JSON.parse(theirs), n = fields(o, a, b, { html: 1, boards: 1, updated: 1 });
      n.html = html(o.html || "", a.html || "", b.html || ""); if (a.boards || b.boards) n.boards = fields(o.boards || {}, a.boards || {}, b.boards || {}); n.updated = Math.max(a.updated || 0, b.updated || 0); return JSON.stringify(n);
    } catch (e) { return mine; }
  }

  /* ================================================================ carets */
  /* characters into a block; anything that isn't typed text (an equation, a picture, a card) counts as one */
  function real(s) { return s.replace(/\u200b/g, "").length; } /* the invisible stops beside equations don't count */
  function raws(s, o) { var i = 0; while (i < s.length && (o > 0 || s[i] === "\u200b")) { if (s[i] !== "\u200b") o--; i++; } return i; }
  function walk(el, fn) { for (var c = el.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) { if (fn(c, real(c.nodeValue))) return true; } else if (c.nodeType === 1) { if (c.contentEditable === "false" || c.tagName === "IMG") { if (fn(c, 1)) return true; } else if (c.tagName === "BR") { if (fn(c, 0)) return true; } else if (walk(c, fn)) return true; } } return false; }
  function len(el) { var n = 0; walk(el, function (c, l) { n += l; }); return n; }
  function off(el, node, o) { var r = document.createRange(); r.selectNodeContents(el); try { r.setEnd(node, o); } catch (e) { return 0; } var n = 0; walk(el, function (c, l) { if (c === node) { n += c.nodeType === 3 ? real(c.nodeValue.slice(0, o)) : Math.min(o, l); return true; } var q = r.comparePoint(c.parentNode, [].indexOf.call(c.parentNode.childNodes, c)); if (q > 0) return true; n += l; }); return n; }
  function kids(ed) { return [].filter.call(ed.children, function (x) { return !x.classList.contains("ai-sug"); }); }
  function spot(ed) {
    var s = getSelection(); if (!s.rangeCount || !ed.contains(s.focusNode) || s.focusNode === ed) return null; var K = kids(ed), at = function (n, o) { var b = n; while (b && b.parentNode !== ed) b = b.parentNode; var i = K.indexOf(b); return i < 0 ? null : [i, off(b, n, o)]; };
    var f = at(s.focusNode, s.focusOffset), a = s.isCollapsed ? null : at(s.anchorNode, s.anchorOffset); return f && a ? f.concat(a) : f;
  }
  function place(b, o) { var r = document.createRange(), hit = false, last = null; walk(b, function (c, l) { last = [c, l]; if (o <= l) { if (c.nodeType === 3) r.setStart(c, raws(c.nodeValue, o)); else if (o) r.setStartAfter(c); else r.setStartBefore(c); return (hit = true); } o -= l; }); if (!hit) { r.selectNodeContents(b); if (last && last[0].nodeType === 3) r.setStart(last[0], last[0].nodeValue.length); else r.collapse(false); } r.collapse(true); return r; }
  function range(ed, at) { var b = kids(ed)[at[0]]; return b ? place(b, at[1]) : null; }
  /* where a caret goes when the text around it changes */
  function shift(was, now, o) { if (o == null) return 0; var p = 0, e = 0, m = Math.min(was.length, now.length); while (p < m && was[p] === now[p]) p++; while (e < m - p && was[was.length - 1 - e] === now[now.length - 1 - e]) e++; return o <= p ? o : o >= was.length - e ? now.length - (was.length - o) : Math.min(o, now.length - e); }
  function flat(el) { var s = ""; walk(el, function (c, l) { s += c.nodeType === 3 ? c.nodeValue.replace(/\u200b/g, "") : l ? "\ufffc" : ""; }); return s; }

  /* o.key(element) gives a block as it is saved. Answers with the new elements */
  function patch(ed, want, o) {
    var A = kids(ed), B = split(want); if (!B.length) B = ["<p><br></p>"]; var a = A.map(o.key), m = lcs(a, B), s = getSelection(), keep = null, made = [];
    if (s.rangeCount && ed.contains(s.focusNode) && s.focusNode !== ed) { var top = function (n) { while (n && n.parentNode !== ed) n = n.parentNode; return n; }, fb = top(s.focusNode), ab = top(s.anchorNode); keep = { fb: fb, fo: fb ? off(fb, s.focusNode, s.focusOffset) : 0, ab: ab, ao: ab ? off(ab, s.anchorNode, s.anchorOffset) : 0 }; }
    var hold = document.createElement("div"), i = 0, j = 0, map = new Map();
    while (i <= A.length) {
      var e = i; while (e < A.length && m[e] < 0) e++; var stop = e < A.length ? m[e] : B.length, ref = A[e] || null, fresh = [];
      for (; j < stop; j++) { hold.innerHTML = B[j]; while (hold.firstChild) { var x = hold.firstChild; ed.insertBefore(x, ref); if (x.nodeType === 1) { fresh.push(x); made.push(x); } } }
      for (var g = i; g < e; g++) { map.set(A[g], fresh[Math.min(g - i, fresh.length - 1)] || ref || A[i - 1] || null); A[g].remove(); }
      i = e + 1; j = stop + 1;
    }
    if (o.draw) o.draw(made);
    if (keep && keep.fb && (map.has(keep.fb) || map.has(keep.ab))) {
      var go = function (b, n) { if (!map.has(b)) return b && b.isConnected ? place(b, n) : null; var to = map.get(b); while (to && !to.isConnected && map.has(to)) to = map.get(to); return to && to.isConnected ? place(to, shift(flat(b), flat(to), n)) : null; }, f = go(keep.fb, keep.fo), c = go(keep.ab, keep.ao);
      if (f) { s.removeAllRanges(); s.addRange(f); if (c) try { s.setBaseAndExtent(c.startContainer, c.startOffset, f.startContainer, f.startOffset); } catch (x) {} }
    }
    return made;
  }
  window.NoteMerge = { html: html, note: note, patch: patch, spot: spot, range: range, split: split };

  /* ================================================================ the line to the server */
  var id = window.HUB_PAGE || (window.HUB_PAGE = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20)), es = null, room = null, last = "", timer = 0, sent = 0;
  function post(b) { b.c = id; return fetch("/api/live", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).catch(function () {}); }
  function open(o) {
    if (!window.EventSource) return; if (es) es.close();
    es = new EventSource("/api/live?c=" + id + (o.share ? "&s=" + encodeURIComponent(o.share) : ""));
    es.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.t === "hello" && room) { last = ""; tell(); } if (m.t === "hello" && inP) told(); o.on(m); };
    es.onerror = function () { if (es && es.readyState === 2) { var was = es; es = null; setTimeout(function () { if (!es && was) open(o); }, 15000); } };
  }
  function tell() { if (!room) return; var k = JSON.stringify(room.pos); clearTimeout(timer); if (k === last && Date.now() - sent < 20000) return; var wait = Math.max(0, 160 - (Date.now() - sent)); timer = setTimeout(function () { if (!room) return; last = JSON.stringify(room.pos); sent = Date.now(); post({ note: room.note, s: room.s, name: room.name, at: room.pos }); }, wait); }
  function join(r) { if (room && room.note === r.note && room.s === r.s && room.name === r.name) return; if (room && (room.note !== r.note || room.s !== r.s)) post({ leave: true }).then(function () { if (inP) told(); }); room = { note: r.note, s: r.s, name: r.name, pos: null }; last = ""; tell(); }
  function leave() { if (!room) return; room = null; clearTimeout(timer); post({ leave: true }).then(function () { if (inP) told(); }); }
  /* the shared project that is open, if there is one */
  var inP = null, writing = 0, pt = 0; function told() { clearTimeout(pt); pt = setTimeout(function () { if (inP) post({ p: inP.share, item: inP.item || "", does: writing ? "write" : "" }); }, 60); }
  function project(p) { if (!p && !inP) return; if (p && inP && p.share === inP.share && p.item === inP.item) return; clearTimeout(writing); writing = 0; if (inP && (!p || p.share !== inP.share)) { post({ leave: true }); if (room) { last = ""; tell(); } } inP = p || null; if (inP) told(); }
  function wrote() { if (!inP) return; var was = writing; clearTimeout(writing); writing = setTimeout(function () { writing = 0; told(); }, 5000); if (!was) told(); }
  setInterval(function () { if (inP && !document.hidden) told(); }, 21000);
  setInterval(function () { if (room && !document.hidden) tell(); }, 21000);
  addEventListener("pagehide", function () { if (room || inP) post({ leave: true }); });
  addEventListener("pageshow", function (e) { if (e.persisted && room) { last = ""; tell(); } if (e.persisted && inP) told(); });

  /* ---------- other people's carets, and their faces ---------- */
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function css() {
    if (document.getElementById("nl-css")) return; var s = document.createElement("style"); s.id = "nl-css";
    s.textContent = ".nl-carets{position:absolute;left:0;top:0;width:100px;height:0;pointer-events:none;z-index:4}.nl-c{position:absolute;width:2px;border-radius:2px;background:var(--pc);transition:transform .12s linear}.nl-c b{position:absolute;left:-1px;bottom:100%;background:var(--pc);color:#fff;font:650 11px/1 Inter,system-ui,sans-serif;padding:3px 6px;border-radius:5px 5px 5px 0;white-space:nowrap;opacity:0;transition:opacity .2s}.nl-c.r b{left:auto;right:-1px;border-radius:5px 5px 0 5px}.nl-c.now b{opacity:1}.nl-s{position:absolute;background:var(--pc);opacity:.18;border-radius:2px}" +
      ".nl-f{display:inline-flex;align-items:center;padding-left:6px}.nl-f span{width:26px;height:26px;margin-left:-6px;border-radius:50%;background:var(--pc);color:#fff;border:2px solid var(--bg,#fff);display:grid;place-items:center;font:700 11.5px/1 Inter,system-ui,sans-serif;text-transform:uppercase;box-sizing:border-box;flex:none}@media print{.nl-carets,.nl-f{display:none}}";
    document.head.appendChild(s);
  }
  var L = { list: [], was: {}, ed: null, box: null };
  function paint() {
    if (!L.box) return; css(); var lay = L.box.querySelector(":scope > .nl-carets"); if (!lay) { lay = document.createElement("div"); lay.className = "nl-carets"; lay.setAttribute("aria-hidden", "true"); L.box.appendChild(lay); }
    var ed = L.ed(), b0 = lay.getBoundingClientRect(), z = b0.width / (lay.offsetWidth || 1) || 1, have = {};
    [].slice.call(lay.querySelectorAll(".nl-s")).forEach(function (x) { x.remove(); });
    L.list.forEach(function (p) {
      if (!p.at || !ed) return; var r = range(ed, p.at); if (!r) return; var q = r.getClientRects()[0] || (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).getBoundingClientRect(); if (!q || (!q.height && !q.top)) return;
      have[p.c] = 1; var el = lay.querySelector('[data-c="' + p.c + '"]'); if (!el) { el = document.createElement("i"); el.className = "nl-c"; el.setAttribute("data-c", p.c); el.innerHTML = "<b></b>"; lay.appendChild(el); }
      el.style.setProperty("--pc", p.color); el.firstChild.textContent = p.name; el.style.height = Math.min(60, Math.max(14, q.height)) / z + "px"; el.style.transform = "translate(" + (q.left - b0.left) / z + "px," + (q.top - b0.top) / z + "px)"; el.classList.toggle("r", q.left + el.firstChild.offsetWidth * z > L.box.getBoundingClientRect().right - 6);
      var k = p.at.join(); if (L.was[p.c] !== k) { L.was[p.c] = k; el.classList.add("now"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("now"); }, 2200); }
      if (p.at.length === 4) { var e = range(ed, p.at.slice(2)); if (e) { var w = document.createRange(), back = r.compareBoundaryPoints(0, e) < 0; w.setStart((back ? r : e).startContainer, (back ? r : e).startOffset); w.setEnd((back ? e : r).startContainer, (back ? e : r).startOffset); [].slice.call(w.getClientRects(), 0, 60).forEach(function (c) { var d = document.createElement("i"); d.className = "nl-s"; d.style.cssText = "--pc:" + p.color + ";left:" + (c.left - b0.left) / z + "px;top:" + (c.top - b0.top) / z + "px;width:" + c.width / z + "px;height:" + c.height / z + "px"; lay.appendChild(d); }); } }
    });
    [].slice.call(lay.querySelectorAll(".nl-c")).forEach(function (x) { if (!have[x.getAttribute("data-c")]) x.remove(); });
  }
  var raf = 0; function soon() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(); }); }
  addEventListener("resize", soon);
  window.HubLive = {
    id: id, open: open, join: join, leave: leave, project: project, wrote: wrote, here: function () { return !!room; },
    at: function (p) { if (room) { room.pos = p; tell(); } },
    /* ed() is the editor now; box is an element it scrolls with */
    carets: function (ed, box) { L.ed = ed; L.box = box; soon(); }, redraw: soon,
    who: function (list) { L.list = list.filter(function (p) { return p.c !== id; }); soon(); return L.list; },
    faces: function (list) { css(); return list.length ? '<span class="nl-f" title="' + esc(list.map(function (p) { return p.name; }).join(", ")) + '" aria-label="Also here: ' + esc(list.map(function (p) { return p.name; }).join(", ")) + '">' + list.slice(0, 5).map(function (p) { return '<span style="--pc:' + esc(p.color) + '">' + esc(p.name[0] || "?") + "</span>"; }).join("") + (list.length > 5 ? '<span style="--pc:#868e96">+' + (list.length - 5) + "</span>" : "") + "</span>" : ""; }
  };
})();
