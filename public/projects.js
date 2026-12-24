/* All projects (projects.html): open one, make one, rename or delete it. The workspace (notes.js) shows one at a time.
   A project is a folder at the top of hub-notes-folders marked p, so its notes, files and folders are simply what is inside it, and everything
   that knows folders (sync, backups, agents) knows projects. What is in no project belongs to the first one, "home": it has no folder,
   only a name and a colour (hub-project-home), and can't be deleted. */
(function () {
  "use strict";
  var LS = window.localStorage, FK = "hub-notes-folders", HK = "hub-project-home", PFX = "hub-note-", COL = ["#54a9ff", "#ffc24a", "#ff8a65", "#63d39b", "#b9a0ff", "#ff93c1", "#54d1d6", "#d3cdbd"];
  var grid = document.getElementById("grid"), FILES = [], menu = null;
  function jget(k, d) { try { var v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Your browser is out of room."); return false; } }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function svg(d) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true"); var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.appendChild(p); return s; }
  var DOTS = "M5 12h.01M12 12h.01M19 12h.01", PLUS = "M12 5v14M5 12h14", PEN = "M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4", BIN = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ago(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : m < 43200 ? plural(Math.round(m / 1440), "day") + " ago" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- what there is ---------- */
  function folders() { var a = jget(FK, []); return Array.isArray(a) ? a.filter(function (f) { return f && f.id && typeof f.n === "string"; }) : []; }
  function notes() { var out = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf(PFX) !== 0) continue; var n = jget(k, null); if (n && typeof n.id === "string" && !n.trashed && (String(n.title || "").trim() || n.kind === "deck" || words(n.html) || /<(img|table|hr)\b|class="emb"/i.test(n.html || ""))) out.push(n); } return out; }
  /* the project a folder is in ("" for home) */
  function finder(F) { var by = {}; F.forEach(function (f) { by[f.id] = f; }); return function (id) { var f = by[id], i = 0; while (f && f.parent && by[f.parent] && i++ < 50) f = by[f.parent]; return f && f.p && !(f.parent && by[f.parent]) ? f.id : ""; }; }
  function words(h) { var s = String(h || "").slice(0, 3000).replace(/<[^>]*>?/g, " "), t = document.createElement("textarea"); t.innerHTML = s; return t.value.replace(/\s+/g, " ").trim().slice(0, 170); }
  function all() {
    var F = folders(), of = finder(F), h = jget(HK, {}) || {}, L = [{ id: "", n: h.n || "My notes", c: h.c || COL[0], notes: [], files: 0, t: 0 }], by = { "": L[0] };
    F.forEach(function (f) { if (f.p && of(f.id) === f.id) L.push(by[f.id] = { id: f.id, n: f.n, c: f.c || COL[0], notes: [], files: 0, t: +f.t || 0 }); });
    notes().forEach(function (n) { var p = by[of(n.folder)]; p.notes.push(n); p.t = Math.max(p.t, +n.updated || 0); });
    FILES.forEach(function (f) { if (!f.att && !f.trashed) by[of(f.folder)].files++; });
    return L.sort(function (a, b) { return b.t - a.t; });
  }
  function db(mode, fn) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open("hub-workspace", 1); r.onupgradeneeded = function () { r.result.createObjectStore("files", { keyPath: "id" }); }; r.onerror = function () { rej(r.error); };
      r.onsuccess = function () { var t = r.result.transaction("files", mode), q = fn(t.objectStore("files")); t.oncomplete = function () { r.result.close(); res(q && q.result); }; t.onerror = t.onabort = function () { r.result.close(); rej(t.error); }; };
    });
  }
  function loadFiles() { return db("readonly", function (s) { return s.getAll(); }).then(function (a) { FILES = (a || []).map(function (f) { return { id: f.id, folder: f.folder, att: f.att, trashed: f.trashed }; }); paint(); }).catch(function () {}); }

  /* ---------- the folders on the page ---------- */
  function card(p) {
    var d = el("div", "pj"), a = el("a"), fr = el("div", "pj-fr"), b = el("button", "ib"); d.style.setProperty("--c", p.c); d.dataset.id = p.id || "home";
    a.href = "notes.html?project=" + (p.id || "home"); a.appendChild(el("div", "pj-bk"));
    p.notes.sort(function (x, y) { return y.updated - x.updated; }).slice(0, 3).forEach(function (n) { var s = el("span", "pj-sh"); s.setAttribute("aria-hidden", "true"); s.appendChild(el("b", "", String(n.title || "").trim() || "Untitled")); s.appendChild(el("span", "", words(n.html))); a.appendChild(s); });
    fr.appendChild(el("b", "", p.n)); fr.appendChild(el("small", "", [p.notes.length || !p.files ? plural(p.notes.length, "note") : "", p.files ? plural(p.files, "file") : "", p.notes.length ? ago(p.t) : ""].filter(Boolean).join(" \u00b7 "))); a.appendChild(fr); d.appendChild(a);
    b.type = "button"; b.setAttribute("aria-label", "More for " + p.n); b.setAttribute("aria-haspopup", "menu"); b.appendChild(svg(DOTS)); b.firstChild.setAttribute("stroke-width", "3"); b.addEventListener("click", function () { options(b, p); }); d.appendChild(b);
    d.addEventListener("contextmenu", function (e) { e.preventDefault(); options(b, p); });
    return d;
  }
  function paint() {
    var n = el("button", "pj-new"); n.type = "button"; n.appendChild(svg(PLUS)); n.appendChild(el("span", "", "New project")); n.addEventListener("click", function () { edit(null); });
    shut(); grid.replaceChildren.apply(grid, all().map(card).concat([n]));
  }
  function shut() { if (!menu) return; menu.m.remove(); menu.b.removeAttribute("aria-expanded"); menu = null; }
  function options(b, p) {
    var was = menu && menu.b === b; shut(); if (was) return;
    var m = el("div", "pop menu"), r = b.getBoundingClientRect(); m.setAttribute("role", "menu"); m.style.minWidth = "160px";
    [[PEN, "Edit", function () { edit(p); }]].concat(p.id ? [[BIN, "Delete", function () { ask(p); }]] : []).forEach(function (x) { var i = el("button", "mi"); i.type = "button"; i.setAttribute("role", "menuitem"); i.appendChild(svg(x[0])); i.appendChild(el("span", "", x[1])); i.addEventListener("click", function () { shut(); x[2](); }); m.appendChild(i); });
    document.body.appendChild(m); m.style.left = Math.max(8, r.right - m.offsetWidth) + "px"; m.style.top = (r.bottom + 6 + m.offsetHeight > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + "px";
    b.setAttribute("aria-expanded", "true"); menu = { m: m, b: b }; m.firstChild.focus({ focusVisible: false });
    m.addEventListener("keydown", function (e) { var L = [].slice.call(m.children), i = L.indexOf(document.activeElement); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); L[(i + (e.key === "ArrowDown" ? 1 : -1) + L.length) % L.length].focus(); } if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); shut(); b.focus(); } });
  }
  document.addEventListener("pointerdown", function (e) { if (menu && !menu.m.contains(e.target) && !menu.b.contains(e.target)) shut(); });
  document.querySelector(".pj-page").addEventListener("scroll", shut); addEventListener("resize", shut);

  /* ---------- making, changing, deleting ---------- */
  function dialog(title, body, yes, done) {
    var d = el("dialog", "dlg pj-dlg"), f = el("form"), act = el("div", "pj-act"), no = el("button", "btn", "Cancel"), ok = el("button", "btn primary", yes); no.type = "button"; ok.type = "submit"; d.setAttribute("aria-label", title);
    f.appendChild(el("h2", "", title)); body.forEach(function (x) { f.appendChild(x); }); act.appendChild(no); act.appendChild(ok); f.appendChild(act); d.appendChild(f); document.body.appendChild(d);
    no.addEventListener("click", function () { d.close(); }); d.addEventListener("pointerdown", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { d.remove(); });
    f.addEventListener("submit", function (e) { e.preventDefault(); if (done() !== false) d.close(); }); d.showModal(); return d;
  }
  function edit(p) {
    var name = el("input"), col = el("fieldset", "pj-col"), used = all().map(function (x) { return x.c; }), c = p ? p.c : COL.filter(function (x) { return used.indexOf(x) < 0; })[0] || COL[used.length % COL.length];
    name.type = "text"; name.maxLength = 60; name.placeholder = "Project name"; name.setAttribute("aria-label", "Project name"); name.value = p ? p.n : ""; name.autocomplete = "off"; col.setAttribute("aria-label", "Colour");
    (COL.indexOf(c) < 0 ? [c].concat(COL) : COL).forEach(function (x, i) { var r = el("input"); r.type = "radio"; r.name = "c"; r.value = x; r.checked = x === c; r.style.setProperty("--c", x); r.setAttribute("aria-label", "Colour " + (i + 1)); r.addEventListener("change", function () { c = x; }); col.appendChild(r); });
    dialog(p ? "Edit project" : "New project", [name, col], p ? "Save" : "Create", function () {
      var n = name.value.replace(/\s+/g, " ").trim(); if (!n) { name.focus(); return false; }
      if (p && !p.id) { if (!jset(HK, { n: n, c: c })) return false; return paint(); }
      var F = folders(); if (p) F.forEach(function (f) { if (f.id === p.id) { f.n = n; f.c = c; } }); else F.push(p = { id: uid(), n: n, c: c, parent: "", p: 1, t: Date.now() });
      if (!jset(FK, F)) return false; if (p.p) location.href = "notes.html?project=" + p.id; else paint();
    }); name.focus(); name.select();
  }
  function ask(p) {
    if (!p.notes.length && !p.files) return drop(p);
    dialog("Delete \u201c" + p.n + "\u201d?", [el("p", "", [p.notes.length ? plural(p.notes.length, "note") : "", p.files ? plural(p.files, "file") : ""].filter(Boolean).join(" and ") + (p.notes.length + p.files === 1 ? " goes" : " go") + " to the trash for 30 days.")], "Delete", function () { drop(p); });
  }
  function bin(ids, t) { FILES.forEach(function (f) { if (ids.indexOf(f.id) >= 0) f.trashed = t; }); return ids.length ? db("readwrite", function (s) { ids.forEach(function (id) { var g = s.get(id); g.onsuccess = function () { if (g.result) { g.result.trashed = t; g.result.updated = Date.now(); s.put(g.result); } }; }); }).catch(function () {}) : 0; }
  function drop(p) {
    var F = folders(), of = finder(F), now = Date.now(), gone = F.filter(function (f) { return of(f.id) === p.id; }), ns = notes().filter(function (n) { return of(n.folder) === p.id; }).map(function (n) { return n.id; }), fs = FILES.filter(function (f) { return !f.trashed && !f.att && of(f.folder) === p.id; }).map(function (f) { return f.id; });
    var mark = function (t) { ns.forEach(function (id) { var n = jget(PFX + id, null); if (n) { n.trashed = t; jset(PFX + id, n); } }); bin(fs, t); };
    mark(now); jset(FK, F.filter(function (f) { return gone.indexOf(f) < 0; })); paint();
    toast("\u201c" + p.n + "\u201d deleted", function () { var G = folders(); jset(FK, G.concat(gone.filter(function (f) { return !G.some(function (x) { return x.id === f.id; }); }))); mark(0); paint(); });
  }
  var tt = 0;
  function toast(msg, undo) { var t = document.getElementById("toast"); t.replaceChildren(el("span", "", msg)); if (undo) { var b = el("button", "", "Undo"); b.type = "button"; b.addEventListener("click", function () { t.hidden = true; undo(); }); t.appendChild(b); } t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, undo ? 9000 : 4000); }

  /* ---------- changed in another tab, or on another device ---------- */
  var later = 0, mine = function (k) { return !k || k === FK || k === HK || k.indexOf(PFX) === 0; };
  function soon() { clearTimeout(later); later = setTimeout(paint, 120); }
  addEventListener("storage", function (e) { if (mine(e.key)) soon(); });
  if (window.StudyHubSync) StudyHubSync.hook = { before: function () {}, after: function (keys) { if (keys.some(mine)) soon(); return []; } };
  addEventListener("pageshow", function (e) { if (e.persisted) { paint(); loadFiles(); } });
  paint(); loadFiles();
})();
