/* Table tools for notes. Move over a table: a handle appears on the row and column (click for the menu, drag to move it), a + on the
   right and bottom edges adds more, and dragging a line changes its size. Drag across cells to pick several, then merge, colour or
   align them from the bar on top. Merged cells are respected everywhere.
   NoteTable.attach(api) -> { refresh, close, paste(text rows), rowsOf(text) }. Widths are kept on the table (data-cols, in %). */
(function () {
  "use strict";
  var IC = {
    dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', fill: '<path d="M6 11l6.5-6.5 6.5 6.5-6 6a1.6 1.6 0 0 1-2.2 0L6 12.500z"/><path d="M5 11.500h13"/><path d="M4 20.500h16"/>',
    top: '<path d="M4 4.500h16M12 20V8.500M8.500 12L12 8.500l3.500 3.500"/>', middle: '<path d="M4 12h16M12 3v5M12 21v-5M9.500 6L12 8.500 14.500 6M9.500 18l2.500-2.500 2.500 2.500"/>', bottom: '<path d="M4 19.500h16M12 4v11.500M8.500 12l3.500 3.500 3.500-3.500"/>',
    lines: '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M4 12h16M12 4v16"/>', merge: '<rect x="3.500" y="6" width="17" height="12" rx="1.500"/><path d="M7 12h3.500M17 12h-3.500M9 10l2 2-2 2M15 10l-2 2 2 2"/>', split: '<rect x="3.500" y="6" width="17" height="12" rx="1.500"/><path d="M12 6v12"/>',
    head: '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M4 9.500h16"/><path d="M5 6.800h14" stroke-width="3.500"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13"/>', L: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', C: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', R: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k].replace(/\.500/g, ".5") + "</svg>"; };
  var FILLS = ["", "grey", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"], FC = { grey: "#868e96", red: "#e03131", orange: "#e8590c", yellow: "#f0b400", green: "#2f9e44", teal: "#0c8599", blue: "#1c7ed6", purple: "#7048e8", pink: "#d6336c" };
  function css() {
    if (document.getElementById("nt-css")) return; var s = document.createElement("style"); s.id = "nt-css";
    s.textContent = ".nt-l{position:absolute;left:0;top:0;width:0;height:0;z-index:4;user-select:none;-webkit-user-select:none}.nt-l>*{position:absolute;box-sizing:border-box}.nt-h{display:grid;place-items:center;padding:0;border:1px solid var(--nb);border-radius:7px;background:var(--bg);color:var(--muted);cursor:grab;touch-action:none;box-shadow:0 1px 4px rgba(0,0,0,.14)}.nt-h:hover,.nt-h.on{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}.nt-h svg{width:14px;height:14px;fill:currentColor;stroke:none}.nt-h.r svg{transform:rotate(90deg)}" +
      ".nt-a{display:grid;place-items:center;padding:0;border:0;border-radius:6px;background:color-mix(in srgb,var(--ink) 7%,var(--bg));color:var(--muted);cursor:pointer;opacity:0;transition:opacity .12s;font:600 15px/1 var(--f-body,system-ui)}.nt-l.show .nt-a{opacity:1}.nt-a:hover{background:color-mix(in srgb,var(--acc) 22%,var(--bg));color:var(--acc)}.nt-z{background:transparent;touch-action:none}.nt-z:hover,.nt-z.on{background:var(--acc)}.nt-z.c{cursor:col-resize}.nt-z.r{cursor:row-resize}.nt-d{background:var(--acc);border-radius:2px;pointer-events:none}" +
      ".ed .nt-sel{box-shadow:inset 0 0 0 9999px color-mix(in srgb,var(--acc) 20%,transparent)!important}.ed.nt-pick{user-select:none;-webkit-user-select:none}.ed.nt-pick ::selection{background:transparent}" +
      ".nt-b{display:flex;align-items:center;gap:1px;padding:4px;flex-wrap:wrap}.nt-b button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:32px;height:32px;border:0;border-radius:8px;background:none;color:var(--ink);cursor:pointer;padding:0 7px;font:650 12.5px var(--f-body,system-ui)}.nt-b button:hover,.nt-b button[aria-pressed=true]{background:var(--surface-2)}.nt-b button[aria-pressed=true]{color:var(--acc)}.nt-b button:disabled{opacity:.35;cursor:default}.nt-b svg{width:17px;height:17px}.nt-b i{width:1px;height:20px;background:var(--nb);margin:0 4px}" +
      ".nt-f{display:grid;grid-template-columns:repeat(5,30px);gap:7px;padding:10px}.nt-f button{width:30px;height:30px;border-radius:50%;border:1px solid var(--nb);cursor:pointer;padding:0;background:var(--bg);color:var(--muted)}.nt-f button.on{outline:2px solid var(--acc);outline-offset:2px}";
    document.head.appendChild(s);
  }

  /* ---------- the grid: which cell covers which place, with merged cells ---------- */
  function grid(t) {
    var m = [], at = new Map(), C = 0; [].forEach.call(t.rows, function (tr, r) {
      m[r] = m[r] || []; var c = 0;
      [].forEach.call(tr.cells, function (x) { while (m[r][c]) c++; var rs = Math.min(x.rowSpan || 1, t.rows.length - r), cs = x.colSpan || 1; at.set(x, { r: r, c: c, rs: rs, cs: cs }); for (var i = 0; i < rs; i++) { m[r + i] = m[r + i] || []; for (var j = 0; j < cs; j++) m[r + i][c + j] = x; } c += cs; });
    }); m.forEach(function (x) { C = Math.max(C, x.length); }); return { m: m, at: at, R: t.rows.length, C: C };
  }
  var span = function (x, k, n) { if (n > 1) x[k] = n; else x.removeAttribute(k); };
  function cell(tag) { var x = document.createElement(tag || "td"); x.innerHTML = "<br>"; return x; }
  /* where in row r's own cells the one for column c goes */
  function refIn(t, g, r, c) { for (var j = c; j < g.C; j++) { var x = g.m[r][j]; if (x && x.parentNode === t.rows[r] && g.at.get(x).c >= c) return x; } return null; }
  function headRows(t) { return t.tHead ? t.tHead.rows.length : 0; }
  function addRow(t, at) {
    var g = grid(t), tr = document.createElement("tr"), H = headRows(t), like = g.m[Math.min(at === 0 ? 0 : at - 1, g.R - 1)], tag = at < H ? "th" : "td";
    for (var c = 0; c < g.C; c++) { var x = g.m[at] && at < g.R && g.m[at][c], p = x && g.at.get(x); if (p && p.r < at) { x.rowSpan = p.rs + 1; c += p.cs - 1; continue; } var n = cell(tag), l = like && like[c]; if (l && l.style.textAlign) n.style.textAlign = l.style.textAlign; tr.appendChild(n); }
    if (at < g.R) t.rows[at].before(tr); else (t.tBodies[t.tBodies.length - 1] || t.appendChild(document.createElement("tbody"))).appendChild(tr);
    return tr;
  }
  function addCol(t, at) {
    var g = grid(t), done = new Set(), w = widths(t);
    for (var r = 0; r < g.R; r++) { var x = at < g.C ? g.m[r][at] : null, p = x && g.at.get(x); if (p && p.c < at) { if (!done.has(x)) { x.colSpan = p.cs + 1; done.add(x); } continue; } var n = cell(t.rows[r].parentNode.tagName === "THEAD" ? "th" : "td"), ref = at < g.C ? refIn(t, g, r, at) : null; if (ref) ref.before(n); else t.rows[r].appendChild(n); }
    if (w) { var avg = 100 / (g.C + 1); w = w.map(function (v) { return v * (100 - avg) / 100; }); w.splice(at, 0, avg); setWidths(t, w); }
  }
  function delRow(t, r) {
    var g = grid(t); if (g.R <= 1) return t.remove(); var seen = new Set();
    for (var c = 0; c < g.C; c++) { var x = g.m[r][c]; if (!x || seen.has(x)) continue; seen.add(x); var p = g.at.get(x); if (p.r < r) span(x, "rowSpan", p.rs - 1); else if (p.rs > 1) { span(x, "rowSpan", p.rs - 1); var ref = refIn(t, g, r + 1, p.c); if (ref && ref !== x) ref.before(x); else t.rows[r + 1].appendChild(x); } }
    var tr = t.rows[r], sec = tr.parentNode; tr.remove(); if (sec !== t && !sec.rows.length) sec.remove();
  }
  function delCol(t, c) {
    var g = grid(t), w = widths(t); if (g.C <= 1) return t.remove(); var seen = new Set();
    for (var r = 0; r < g.R; r++) { var x = g.m[r][c]; if (!x || seen.has(x)) continue; seen.add(x); var p = g.at.get(x); if (p.cs > 1) span(x, "colSpan", p.cs - 1); else x.remove(); }
    if (w) { w.splice(c, 1); setWidths(t, w); }
  }
  function crossed(g, k, a) { var bad = false; g.at.forEach(function (p) { var s = k === "r" ? p.rs : p.cs, o = p[k]; if (s > 1 && a.some(function (v) { return v >= o && v < o + s; })) bad = true; }); return bad; }
  function retag(x, tag) { if (x.tagName.toLowerCase() === tag) return x; var n = document.createElement(tag); while (x.firstChild) n.appendChild(x.firstChild); [].forEach.call(x.attributes, function (a) { n.setAttribute(a.name, a.value); }); x.replaceWith(n); return n; }
  function moveRow(t, from, to) { /* to: the gap it lands in */
    if (to === from || to === from + 1) return true; var g = grid(t), all = []; for (var i = Math.min(from, to); i < Math.max(from + 1, to); i++) all.push(i); if (crossed(g, "r", all)) return false;
    var H = headRows(t), tr = t.rows[from], rows = [].slice.call(t.rows); rows.splice(from, 1); rows.splice(to > from ? to - 1 : to, 0, tr);
    var hd = t.tHead, bd = t.tBodies[0] || t.appendChild(document.createElement("tbody")); rows.forEach(function (x, k) { var h = k < H; (h ? hd : bd).appendChild(x); [].slice.call(x.cells).forEach(function (c) { retag(c, h ? "th" : "td"); }); }); return true;
  }
  function moveCol(t, from, to) {
    if (to === from || to === from + 1) return true; var g = grid(t), all = []; for (var i = Math.min(from, to); i < Math.max(from + 1, to); i++) all.push(i); if (crossed(g, "c", all)) return false;
    for (var r = 0; r < g.R; r++) { var x = g.m[r][from]; if (!x || x.parentNode !== t.rows[r]) continue; var ref = to < g.C ? refIn(t, g, r, to) : null; if (ref) ref.before(x); else t.rows[r].appendChild(x); }
    var w = widths(t); if (w) { var v = w.splice(from, 1)[0]; w.splice(to > from ? to - 1 : to, 0, v); setWidths(t, w); } return true;
  }
  /* ---------- sizes ---------- */
  function widths(t) { var a = t.getAttribute("data-cols"); if (!a) return null; a = a.split(",").map(Number); return a.length === grid(t).C ? a : null; }
  function setWidths(t, w) {
    if (!w) { t.removeAttribute("data-cols"); fit(t); return; } var s = w.reduce(function (a, b) { return a + b; }, 0) || 1; t.setAttribute("data-cols", w.map(function (v) { return String(Math.round(v / s * 1000) / 10); }).join(",")); fit(t);
  }
  /* a <colgroup> only while it's on screen: it is not saved */
  function fit(t) {
    var w = widths(t), cg = t.querySelector(":scope>colgroup"), k = w ? w.join() : ""; if ((cg ? cg._k : "") === k) return; if (cg) cg.remove(); if (!w) return;
    cg = document.createElement("colgroup"); cg._k = k; w.forEach(function (v) { var c = document.createElement("col"); c.style.width = v + "%"; cg.appendChild(c); }); t.prepend(cg);
  }

  /* ---------- text that is really a table ---------- */
  function rowsOf(text) {
    var L = String(text || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, ""); if (!L || L.length > 200000) return null;
    /* copied from a spreadsheet: tabs, with "quoted" cells that can hold line breaks */
    if (L.indexOf("\t") >= 0) { var a = delim(L, "\t"); if (even(a, 2) && (a.length > 1 || a[0].length > 2)) return a; }
    var ln = L.split("\n").filter(function (x) { return x.trim(); }); if (ln.length < 2) return null;
    if (ln.every(function (x) { return /\|/.test(x) || /^[\s+=-]+$/.test(x); }) && ln.some(function (x) { return (x.match(/\|/g) || []).length >= 2; })) { var b = ln.filter(function (x) { return !/^[\s|+:=-]+$/.test(x); }).map(function (x) { return x.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); }); if (b.length > 1 && even(b, 2)) return b; }
    var g = ln.map(function (x) { return x.trim().split(/\s{2,}/); }); if (ln.length >= 3 && even(g, 2) && g[0].length === g[1].length && g.every(function (r) { return r.length === g[0].length && r.every(function (c) { return c.length < 60; }); })) return g;
    var sep = [";", ","].filter(function (s) { if ((L.match(new RegExp(s + " ", "g")) || []).length * 2 > (L.match(new RegExp(s, "g")) || []).length) return false; /* a sentence, not data */ var n = delim(L, s); return n.length >= 3 && n[0].length >= 3 && n.every(function (r) { return r.length === n[0].length && r.every(function (c) { return c.length < 60 && !/^\s*\w+\s+\w+\s+\w+\s+\w+\s+\w+/.test(c); }); }); })[0]; return sep ? delim(L, sep) : null;
  }
  function even(a, min) { var n = Math.max.apply(null, a.map(function (r) { return r.length; })); if (n < min) return false; return a.filter(function (r) { return r.length >= Math.max(2, n - 1) || r.length === n; }).length >= a.length * 0.7; }
  function delim(s, d) { var out = [[]], c = "", q = false; for (var i = 0; i < s.length; i++) { var x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === d) { out[out.length - 1].push(c.trim()); c = ""; } else if (x === "\n") { out[out.length - 1].push(c.trim()); c = ""; out.push([]); } else c += x; } out[out.length - 1].push(c.trim()); return out.filter(function (r) { return r.join(""); }); }
  /* the first row is a heading when it's all words and something under it is a number, or it stands out as short labels */
  function headed(a) { var num = function (c) { return /^[\s$€£¥៛(+-]*\d[\d\s,.]*[%)]?\s*\w{0,4}$/.test(c); }; return a.length > 1 && a[0].every(function (c) { return c && !num(c) && c.length < 40; }) && (a.slice(1).some(function (r) { return r.some(num); }) || a.length > 2); }

  function attach(A) {
    css(); var layer = document.createElement("div"); layer.className = "nt-l"; layer.contentEditable = "false"; A.paper.appendChild(layer);
    var T = null, pick = null, hov = null, raf = 0, drag = null, el = {}, bar = null;
    var mk = function (k, cls, html, tip) { var b = document.createElement(cls.indexOf("nt-z") === 0 || cls === "nt-d" ? "div" : "button"); if (b.tagName === "BUTTON") b.type = "button"; b.className = cls; b.innerHTML = html || ""; if (tip) { b.setAttribute("data-tip", tip); b.setAttribute("aria-label", tip); } b.hidden = true; layer.appendChild(b); el[k] = b; return b; };
    mk("col", "nt-h c", svg("dots"), "Column: click for options, drag to move"); mk("row", "nt-h r", svg("dots"), "Row: click for options, drag to move"); mk("addR", "nt-a", "+", "Add a row"); mk("addC", "nt-a", "+", "Add a column"); mk("zc", "nt-z c"); mk("zr", "nt-z r"); mk("line", "nt-d");
    var ro = function () { return A.locked(); }, zoom = function () { return parseFloat(getComputedStyle(A.paper).zoom) || 1; };
    /* one change, one undo */
    var act = function (fn) { if (ro()) return; A.change(function () { clear(); fn(); if (T && !T.isConnected) { T = null; hide(); } else if (T) fit(T); }); place(); setTimeout(function () { if (T && T.isConnected && caretCell()) showBar(); }, 0); };
    function clear() { if (pick) [].forEach.call(A.ed().querySelectorAll(".nt-sel"), function (x) { x.classList.remove("nt-sel"); if (!x.className) x.removeAttribute("class"); }); pick = null; A.ed().classList.remove("nt-pick"); el.col.classList.remove("on"); el.row.classList.remove("on"); }
    function setPick(a, b) { /* grid corners, grown until no merged cell is cut */
      var g = grid(T), p = { r0: Math.min(a.r, b.r), c0: Math.min(a.c, b.c), r1: Math.max(a.r + a.rs, b.r + b.rs) - 1, c1: Math.max(a.c + a.cs, b.c + b.cs) - 1 }, grew = true;
      while (grew) { grew = false; g.at.forEach(function (q) { if (q.r > p.r1 || q.r + q.rs - 1 < p.r0 || q.c > p.c1 || q.c + q.cs - 1 < p.c0) return; var n = [Math.min(p.r0, q.r), Math.min(p.c0, q.c), Math.max(p.r1, q.r + q.rs - 1), Math.max(p.c1, q.c + q.cs - 1)]; if (n[0] !== p.r0 || n[1] !== p.c0 || n[2] !== p.r1 || n[3] !== p.c1) { p = { r0: n[0], c0: n[1], r1: n[2], c1: n[3] }; grew = true; } }); }
      clear(); pick = p; cells().forEach(function (x) { x.classList.add("nt-sel"); }); A.ed().classList.add("nt-pick");
    }
    function cells() { if (!T || !pick) return []; var g = grid(T), s = new Set(); for (var r = pick.r0; r <= pick.r1; r++) for (var c = pick.c0; c <= pick.c1; c++) if (g.m[r] && g.m[r][c]) s.add(g.m[r][c]); return Array.from(s); }
    var caretCell = function () { var c = A.cell(); return c && T && T.contains(c) ? c : null; };
    /* what the bar works on: the picked cells, or the one with the cursor */
    var target = function () { var c = cells(); if (c.length) return c; c = caretCell(); return c ? [c] : []; };
    function region() { if (pick) return pick; var c = caretCell(), p = c && grid(T).at.get(c); return p ? { r0: p.r, c0: p.c, r1: p.r + p.rs - 1, c1: p.c + p.cs - 1 } : { r0: 0, c0: 0, r1: 0, c1: 0 }; }
    function merge() { var p = pick; if (!p) return; act(function () { pick = p; var g = grid(T), a = g.m[p.r0][p.c0], list = cells(); pick = null; var bits = list.filter(function (x) { return x.textContent.trim() || x.querySelector("img,.math"); }).map(function (x) { return x.innerHTML.replace(/<br>$/, ""); }); list.forEach(function (x) { if (x !== a) x.remove(); }); a.innerHTML = bits.join("<br>") || "<br>"; span(a, "colSpan", p.c1 - p.c0 + 1); span(a, "rowSpan", p.r1 - p.r0 + 1); }); }
    function unmerge(list) { act(function () { list.forEach(function (x) { var g = grid(T), p = g.at.get(x); if (!p || (p.rs < 2 && p.cs < 2)) return; x.removeAttribute("rowspan"); x.removeAttribute("colspan"); for (var r = p.r; r < p.r + p.rs; r++) for (var c = p.c; c < p.c + p.cs; c++) { if (r === p.r && c === p.c) continue; var n = cell(x.tagName), ref = refIn(T, grid(T), r, c); if (ref && ref !== x) ref.before(n); else T.rows[r].appendChild(n); } }); }); }
    function header() { act(function () { if (T.tHead) { var tb = T.tBodies[0] || T.appendChild(document.createElement("tbody")), rows = [].slice.call(T.tHead.rows); rows.reverse().forEach(function (r) { [].slice.call(r.cells).forEach(function (c) { retag(c, "td"); }); tb.prepend(r); }); T.tHead.remove(); } else { var f = T.rows[0], h = T.createTHead(); [].slice.call(f.cells).forEach(function (c) { retag(c, "th"); }); h.appendChild(f); } }); }
    function equalCols() { act(function () { var n = grid(T).C, w = []; while (n--) w.push(1); setWidths(T, w); }); }
    function fitCols() { act(function () { T.removeAttribute("data-cols"); fit(T); var old = T.style.cssText; T.style.tableLayout = "auto"; T.style.width = "auto"; var g = grid(T), x = [], b = T.getBoundingClientRect(); for (var c = 0; c < g.C; c++) { var w = 40; for (var r = 0; r < g.R; r++) { var q = g.m[r][c]; if (q && g.at.get(q).cs === 1) w = Math.max(w, q.getBoundingClientRect().width); } x.push(w); } T.style.cssText = old; if (!old) T.removeAttribute("style"); setWidths(T, x); }); }
    function equalRows() { act(function () { var h = 0; [].forEach.call(T.rows, function (r) { r.removeAttribute("data-rh"); r.style.height = ""; }); [].forEach.call(T.rows, function (r) { h = Math.max(h, Math.round(r.getBoundingClientRect().height / zoom())); }); [].forEach.call(T.rows, function (r) { r.setAttribute("data-rh", h); r.style.height = h + "px"; }); }); }
    function wipe() { act(function () { cellsNow.forEach(function (x) { x.innerHTML = "<br>"; }); }); }
    var cellsNow = [];
    function tsv(list) { var p = region(), g = grid(T), out = []; for (var r = p.r0; r <= p.r1; r++) { var row = []; for (var c = p.c0; c <= p.c1; c++) { var x = g.m[r][c], q = x && g.at.get(x); row.push(x && q.r === r && q.c === c ? x.innerText.replace(/\s*\n\s*/g, " ").trim() : ""); } out.push(row); } return out; }
    function copy(all) { var a = all ? null : tsv(), h; if (all) { var c = T.cloneNode(true); A.bare(c); h = c.outerHTML; pick = { r0: 0, c0: 0, r1: grid(T).R - 1, c1: grid(T).C - 1 }; a = tsv(); pick = null; } else h = "<table><tbody>" + a.map(function (r) { return "<tr>" + r.map(function (x) { return "<td>" + A.esc(x) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; var t = a.map(function (r) { return r.join("\t"); }).join("\n"); if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([h], { type: "text/html" }), "text/plain": new Blob([t], { type: "text/plain" }) })]).then(function () { A.toast("Copied"); }, function () {}); }
    var rowMenu = function (r) { var p = pick || { r0: r, r1: r }, n = p.r1 - p.r0 + 1; return [["up", "Add a row above", function () { act(function () { addRow(T, p.r0); }); }], ["down", "Add a row below", function () { act(function () { addRow(T, p.r1 + 1); }); }], p.r0 > 0 ? ["up", "Move up", function () { step(p.r0, p.r0 - 1, 0); }] : null, p.r1 < grid(T).R - 1 ? ["down", "Move down", function () { step(p.r0, p.r1 + 2, 0); }] : null, null, ["clear", "Clear", function () { wipe(); }], ["trash", n > 1 ? "Delete " + n + " rows" : "Delete row", function () { act(function () { for (var i = p.r1; i >= p.r0 && T.isConnected; i--) delRow(T, i); }); }]].filter(function (x, i, a) { return x || a[i - 1]; }); };
    var colMenu = function (c) { var p = pick || { c0: c, c1: c }, n = p.c1 - p.c0 + 1; return [["left", "Add a column before", function () { act(function () { addCol(T, p.c0); }); }], ["right", "Add a column after", function () { act(function () { addCol(T, p.c1 + 1); }); }], p.c0 > 0 ? ["left", "Move left", function () { step(p.c0, p.c0 - 1, 1); }] : null, p.c1 < grid(T).C - 1 ? ["right", "Move right", function () { step(p.c0, p.c1 + 2, 1); }] : null, null, ["clear", "Clear", function () { wipe(); }], ["trash", n > 1 ? "Delete " + n + " columns" : "Delete column", function () { act(function () { for (var i = p.c1; i >= p.c0 && T.isConnected; i--) delCol(T, i); }); }]].filter(function (x, i, a) { return x || a[i - 1]; }); };
    function step(from, to, isCol) { var ok = true; act(function () { ok = (isCol ? moveCol : moveRow)(T, from, to); }); if (!ok) A.toast("Split the merged cells first."); }
    function more() {
      var p = region(); cellsNow = target();
      return [["up", "Add a row above", function () { act(function () { addRow(T, p.r0); }); }], ["down", "Add a row below", function () { act(function () { addRow(T, p.r1 + 1); }); }], ["left", "Add a column before", function () { act(function () { addCol(T, p.c0); }); }], ["right", "Add a column after", function () { act(function () { addCol(T, p.c1 + 1); }); }], null, "Size",
        ["wide", "Columns the same width", equalCols], ["wide", "Columns to fit the text", fitCols], ["spacing", "Rows the same height", equalRows], null,
        ["copy", "Copy the table", function () { clear(); copy(true); }], ["clear", "Clear the cells", wipe], ["trash", "Delete rows", function () { act(function () { for (var i = p.r1; i >= p.r0 && T.isConnected; i--) delRow(T, i); }); }], ["trash", "Delete columns", function () { act(function () { for (var i = p.c1; i >= p.c0 && T.isConnected; i--) delCol(T, i); }); }], ["trash", "Delete the table", function () { act(function () { var nx = T.nextElementSibling; T.remove(); if (nx) A.caret(nx, true); }); }]];
    }
    /* ---------- the bar on top ---------- */
    function showBar() {
      if (ro() || !T || !T.isConnected) return; var c = target(), one = c[0], span1 = c.some(function (x) { return x.rowSpan > 1 || x.colSpan > 1; }), box = document.createElement("div"); box.className = "nt-b"; box.setAttribute("role", "toolbar"); box.setAttribute("aria-label", "Table");
      var al = one ? (one.style.textAlign || "left") : "left", va = one ? one.getAttribute("data-va") || "top" : "top", B = function (k, html, tip, on, off) { return '<button type="button" data-t="' + k + '" data-tip="' + tip + '" aria-label="' + tip + '"' + (on != null ? ' aria-pressed="' + !!on + '"' : "") + (off ? " disabled" : "") + ">" + html + "</button>"; };
      box.innerHTML = B("fill", svg("fill"), "Cell colour") + B("al", svg(al === "center" ? "C" : al === "right" ? "R" : "L"), "Align text") + B("va", svg(va), "Text at the " + va) + B("lines", svg("lines"), "Lines") + "<i></i>" + (span1 && !(pick && c.length > 1) ? B("split", svg("split"), "Split the cell") : B("merge", svg("merge"), "Merge cells", null, c.length < 2)) + B("head", svg("head"), "Heading row", !!T.tHead) + "<i></i>" + B("more", svg("dots").replace("fill=\"none\"", "fill=\"currentColor\""), "More") + B("del", svg("trash"), "Delete the table");
      box.addEventListener("mousedown", function (e) { e.preventDefault(); });
      box.addEventListener("click", function (e) {
        var b = e.target.closest("[data-t]"); if (!b) return; var k = b.dataset.t, list = target(); cellsNow = list;
        if (k === "fill") { var f = document.createElement("div"); f.className = "nt-f"; f.innerHTML = FILLS.map(function (x) { return '<button type="button" data-f="' + x + '" aria-label="' + (x || "none") + '" class="' + (one && (one.getAttribute("data-fill") || "") === x ? "on" : "") + '" style="' + (x ? "background:color-mix(in srgb," + FC[x] + " 45%,var(--bg))" : "") + '">' + (x ? "" : "\u2205") + "</button>"; }).join(""); f.addEventListener("mousedown", function (e) { e.preventDefault(); }); f.addEventListener("click", function (e) { var q = e.target.closest("[data-f]"); if (!q) return; var v = q.dataset.f; keep(function () { list.forEach(function (x) { if (v) x.setAttribute("data-fill", v); else x.removeAttribute("data-fill"); }); }); }); A.pop(b, f, bar); }
        if (k === "al") { var nx = al === "center" ? "right" : al === "right" ? "" : "center"; keep(function () { list.forEach(function (x) { x.style.textAlign = nx; if (!x.getAttribute("style")) x.removeAttribute("style"); [].forEach.call(x.children, function (y) { if (y.style && y.style.textAlign) y.style.textAlign = ""; }); }); }); }
        if (k === "va") { var nv = va === "top" ? "middle" : va === "middle" ? "bottom" : ""; keep(function () { list.forEach(function (x) { if (nv) x.setAttribute("data-va", nv); else x.removeAttribute("data-va"); }); }); }
        if (k === "lines") { var cur = T.getAttribute("data-lines") || ""; A.menu(b, [["", "All lines"], ["rows", "Between rows"], ["outer", "Around the outside"], ["bold", "Thick lines"], ["none", "No lines"]].map(function (x) { return ["", x[1], function () { keep(function () { if (x[0]) T.setAttribute("data-lines", x[0]); else T.removeAttribute("data-lines"); }); }, cur === x[0] ? "\u2713" : ""]; }), bar); }
        if (k === "merge") merge(); if (k === "split") unmerge(list); if (k === "head") header(); if (k === "more") A.menu(b, more(), bar); if (k === "del") act(function () { var nx = T.nextElementSibling; T.remove(); if (nx) A.caret(nx, true); });
      });
      bar = A.bar(T, box, bar);
    }
    /* a change that keeps the picked cells picked */
    function keep(fn) { var p = pick; act(fn); if (p && T) { var g = grid(T); setPick(g.at.get(g.m[p.r0][p.c0]), g.at.get(g.m[p.r1][p.c1])); } showBar(); }

    /* ---------- where the handles go ---------- */
    function hide() { Object.keys(el).forEach(function (k) { el[k].hidden = true; }); layer.classList.remove("show"); }
    function box(n, L, z) { var r = n.getBoundingClientRect(); return { x: (r.left - L.left) / z, y: (r.top - L.top) / z, w: r.width / z, h: r.height / z }; }
    var put = function (n, x, y, w, h) { n.hidden = false; n.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px"; };
    function place() {
      raf = 0; [].forEach.call(A.ed().querySelectorAll("table"), function (t) { if (!t.closest(".ai-sug")) fit(t); });
      if (!T || !T.isConnected || ro()) return hide(); var L = layer.getBoundingClientRect(), z = zoom(), t = box(T, L, z), at = hov && T.contains(hov) ? hov : caretCell(); layer.classList.add("show");
      put(el.addR, t.x, t.y + t.h + 4, t.w, 16); put(el.addC, t.x + t.w + 4, t.y, 16, t.h);
      if (at) { var g = grid(T), p = g.at.get(at), c = box(at, L, z), full = pick || {}; el.col._c = p.c; el.row._r = p.r; put(el.col, c.x + c.w / 2 - 17, t.y - 19, 34, 16); put(el.row, t.x - 19, c.y + c.h / 2 - 17, 16, 34); }
    }
    var soon = function () { if (!raf) raf = requestAnimationFrame(place); };

    /* ---------- the mouse ---------- */
    A.scroller.addEventListener("pointermove", function (e) {
      if (drag) return; if (e.pointerType === "touch") return; var x = e.target.closest && e.target.closest("td,th"), t = x && x.closest("table");
      if (t && A.ed().contains(t) && !t.closest(".emb,.ai-sug") && !ro()) {
        if (T !== t) { if (!pick) T = t; else if (T !== t) return; } hov = x; soon();
        /* near a line: a strip to drag */
        var r = x.getBoundingClientRect(), z = zoom(), L = layer.getBoundingClientRect(), g = grid(T), p = g.at.get(x), tb = box(T, L, z), dx = r.right - e.clientX, lx = e.clientX - r.left, dy = r.bottom - e.clientY; el.zc.hidden = el.zr.hidden = true;
        if (dx < 6 && p.c + p.cs < g.C) { el.zc._c = p.c + p.cs - 1; put(el.zc, (r.right - L.left) / z - 2, tb.y, 4, tb.h); } else if (lx < 6 && p.c > 0) { el.zc._c = p.c - 1; put(el.zc, (r.left - L.left) / z - 2, tb.y, 4, tb.h); } else if (dy < 5) { el.zr._r = p.r + p.rs - 1; put(el.zr, tb.x, (r.bottom - L.top) / z - 2, tb.w, 4); }
      } else if (!layer.contains(e.target) && !pick) { var tr = T && T.getBoundingClientRect(); if (!tr || e.clientX < tr.left - 30 || e.clientX > tr.right + 30 || e.clientY < tr.top - 30 || e.clientY > tr.bottom + 30) { hov = null; if (!caretCell()) { T = null; hide(); } else soon(); } }
    });
    /* drag across cells to pick them */
    A.scroller.addEventListener("pointerdown", function (e) {
      if (layer.contains(e.target)) return; var x = e.target.closest && e.target.closest("td,th"), t = x && x.closest("table");
      if (!t || e.button || !A.ed().contains(t) || t.closest(".emb,.ai-sug") || ro()) { if (pick && !e.target.closest(".pop")) { clear(); } return; }
      if (e.shiftKey && T === t && (pick || caretCell())) { e.preventDefault(); var g0 = grid(T), a0 = pick ? g0.at.get(g0.m[pick.r0][pick.c0]) : g0.at.get(caretCell()); setPick(a0, g0.at.get(x)); getSelection().removeAllRanges(); showBar(); return; }
      clear(); T = t; if (e.pointerType === "touch") return; var a = x, on = false;
      var mv = function (ev) { var y = document.elementFromPoint(ev.clientX, ev.clientY), c = y && y.closest && y.closest("td,th"); if (!c || !T.contains(c) || (c === a && !on)) return; on = true; drag = 1; var g = grid(T); setPick(g.at.get(a), g.at.get(c)); getSelection().removeAllRanges(); };
      var up = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); drag = null; if (on) { A.hush(); showBar(); soon(); } }; addEventListener("pointermove", mv); addEventListener("pointerup", up);
    }, true);
    /* a handle: click for its menu, drag to move the row or column */
    function handle(b, isCol) {
      b.addEventListener("pointerdown", function (e) {
        if (e.button || !T) return; e.preventDefault(); var i = isCol ? b._c : b._r, g = grid(T), n = isCol ? g.C : g.R, x0 = e.clientX, y0 = e.clientY, on = false, gap = null;
        if (!(pick && (isCol ? pick.r0 === 0 && pick.r1 === g.R - 1 && i >= pick.c0 && i <= pick.c1 : pick.c0 === 0 && pick.c1 === g.C - 1 && i >= pick.r0 && i <= pick.r1))) setPick(isCol ? { r: 0, c: i, rs: 1, cs: 1 } : { r: i, c: 0, rs: 1, cs: 1 }, isCol ? { r: g.R - 1, c: i, rs: 1, cs: 1 } : { r: i, c: g.C - 1, rs: 1, cs: 1 }); b.classList.add("on");
        var edges = []; for (var k = 0; k < n; k++) { var q = null; for (var j = 0; j < (isCol ? g.R : g.C); j++) { var c = isCol ? g.m[j][k] : g.m[k][j], p = c && g.at.get(c); if (p && (isCol ? p.cs : p.rs) === 1) { q = c; break; } } var r = (q || (isCol ? T.rows[0].cells[0] : T.rows[k])).getBoundingClientRect(); edges.push(isCol ? [r.left, r.right] : [r.top, r.bottom]); }
        b.setPointerCapture(e.pointerId);
        var mv = function (ev) { if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; drag = 1; var v = isCol ? ev.clientX : ev.clientY; gap = 0; edges.forEach(function (E, k) { if (v > (E[0] + E[1]) / 2) gap = k + 1; }); var L = layer.getBoundingClientRect(), z = zoom(), t = box(T, L, z), pos = gap < n ? edges[gap][0] : edges[n - 1][1]; if (isCol) put(el.line, (pos - L.left) / z - 2, t.y - 4, 4, t.h + 8); else put(el.line, t.x - 4, (pos - L.top) / z - 2, t.w + 8, 4); };
        var up = function () { b.removeEventListener("pointermove", mv); b.removeEventListener("pointerup", up); b.removeEventListener("pointercancel", up); drag = null; el.line.hidden = true; if (on) step(i, gap, isCol); else { cellsNow = cells(); A.menu(b, isCol ? colMenu(i) : rowMenu(i)); } };
        b.addEventListener("pointermove", mv); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
      });
    }
    handle(el.col, true); handle(el.row, false);
    /* drag a line */
    el.zc.addEventListener("pointerdown", function (e) {
      if (e.button) return; e.preventDefault(); var i = el.zc._c, g = grid(T), px = []; for (var c = 0; c < g.C; c++) { var w = 0; for (var r = 0; r < g.R && !w; r++) { var q = g.m[r][c]; if (q && g.at.get(q).cs === 1) w = q.getBoundingClientRect().width; } px.push(w || T.getBoundingClientRect().width / g.C); }
      var x0 = e.clientX, sum = px[i] + px[i + 1], was = A.before(); el.zc.setPointerCapture(e.pointerId); el.zc.classList.add("on"); drag = 1;
      var mv = function (ev) { var a = Math.max(34, Math.min(sum - 34, px[i] + ev.clientX - x0)), w = px.slice(); w[i] = a; w[i + 1] = sum - a; setWidths(T, w); var L = layer.getBoundingClientRect(), z = zoom(), t = box(T, L, z), acc = 0; for (var k = 0; k <= i; k++) acc += w[k]; put(el.zc, t.x + acc / z - 2, t.y, 4, t.h); };
      var up = function () { el.zc.removeEventListener("pointermove", mv); el.zc.removeEventListener("pointerup", up); el.zc.classList.remove("on"); el.zc.hidden = true; drag = null; A.done(was); soon(); }; el.zc.addEventListener("pointermove", mv); el.zc.addEventListener("pointerup", up);
    });
    el.zc.addEventListener("dblclick", fitCols);
    el.zr.addEventListener("pointerdown", function (e) {
      if (e.button) return; e.preventDefault(); var tr = T.rows[el.zr._r], z = zoom(), h0 = tr.getBoundingClientRect().height / z, y0 = e.clientY, was = A.before(); el.zr.setPointerCapture(e.pointerId); el.zr.classList.add("on"); drag = 1;
      var mv = function (ev) { var h = Math.max(24, Math.round(h0 + (ev.clientY - y0) / z)); tr.setAttribute("data-rh", h); tr.style.height = h + "px"; var L = layer.getBoundingClientRect(), t = box(T, L, z), r = box(tr, L, z); put(el.zr, t.x, r.y + r.h - 2, t.w, 4); };
      var up = function () { el.zr.removeEventListener("pointermove", mv); el.zr.removeEventListener("pointerup", up); el.zr.classList.remove("on"); el.zr.hidden = true; drag = null; A.done(was); soon(); }; el.zr.addEventListener("pointermove", mv); el.zr.addEventListener("pointerup", up);
    });
    el.addR.addEventListener("mousedown", function (e) { e.preventDefault(); }); el.addC.addEventListener("mousedown", function (e) { e.preventDefault(); });
    el.addR.addEventListener("click", function () { act(function () { addRow(T, T.rows.length); }); }); el.addC.addEventListener("click", function () { act(function () { addCol(T, grid(T).C); }); });
    /* keys while cells are picked */
    document.addEventListener("keydown", function (e) {
      if (!pick || !T || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; var mod = e.metaKey || e.ctrlKey, k = e.key;
      if (k === "Escape") { clear(); A.closeBar(); e.stopPropagation(); } else if (k === "Backspace" || k === "Delete") { e.preventDefault(); e.stopPropagation(); cellsNow = cells(); wipe(); }
      else if (mod && (k === "c" || k === "x")) { e.preventDefault(); e.stopPropagation(); copy(false); if (k === "x") { cellsNow = cells(); wipe(); } } else if (!mod && k.length === 1) clear();
    }, true);
    if (window.ResizeObserver) new ResizeObserver(soon).observe(A.paper);
    return {
      menu: function (c) { T = c.closest("table"); hov = c; if (!pick) { var g = grid(T), p = g.at.get(c); } cellsNow = target().length ? target() : [c]; return more(); },
      refresh: soon, clear: clear, picked: function () { return !!pick; }, rowsOf: rowsOf,
      /* the cursor is in a cell */
      at: function (c) { T = c.closest("table"); soon(); if (!drag) showBar(); }, leave: function () { bar = null; if (!hov && !pick) { T = null; hide(); } },
      /* spreadsheet cells pasted inside a table fill it from the cursor on */
      fill: function (rows) { var c = pick ? cells()[0] : caretCell() || A.cell(); if (!c) return false; T = c.closest("table"); act(function () { var p = grid(T).at.get(c); while (grid(T).R < p.r + rows.length) addRow(T, grid(T).R); var w = Math.max.apply(null, rows.map(function (r) { return r.length; })); while (grid(T).C < p.c + w) addCol(T, grid(T).C); var g = grid(T); rows.forEach(function (r, i) { r.forEach(function (v, j) { var x = g.m[p.r + i][p.c + j]; if (x) x.innerHTML = A.esc(v).replace(/\n/g, "<br>") || "<br>"; }); }); }); return true; },
      html: function (rows) { var n = Math.max.apply(null, rows.map(function (r) { return r.length; })), h = headed(rows), row = function (r, t) { var o = "<tr>"; for (var i = 0; i < n; i++) o += "<" + t + ">" + (A.esc(r[i] || "").replace(/\n/g, "<br>") || "<br>") + "</" + t + ">"; return o + "</tr>"; }; return "<table>" + (h ? "<thead>" + row(rows[0], "th") + "</thead>" : "") + "<tbody>" + rows.slice(h ? 1 : 0).map(function (r) { return row(r, "td"); }).join("") + "</tbody></table>"; }
    };
  }
  window.NoteTable = { attach: attach, rowsOf: rowsOf, headed: headed, grid: grid, fit: fit, ops: { addRow: addRow, addCol: addCol, delRow: delRow, delCol: delCol, moveRow: moveRow, moveCol: moveCol } };
})();
