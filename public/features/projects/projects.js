/* Home (projects.html), the first page of the app. On top: search everything from the helmet, the projects around it (orbit.js draws them) and the way to
   everything else. Further down (#all): what was edited last, and every project as a folder to sort, move and tidy (#f=<id>: one folder of projects).
   The workspace (notes/app) shows one project at a time.
   A project is a folder at the top of hub-notes-folders marked p, so its notes, files and folders are simply what is inside it, and everything
   that knows folders (sync, backups, agents) knows projects. What is in no project belongs to the first one, "home": it has no folder,
   only a name and a colour (hub-project-home), and can't be deleted.
   Projects can be put into folders of their own (hub-project-folders: [{ id, n, c: colour }]; a project says which with g). Those only exist on this page.
   Tidy sorts loose projects into them by what their notes say (note-sort.js). */
(function () {
  "use strict";
  var LS = window.localStorage, FK = "hub-notes-folders", HK = "hub-project-home", GK = "hub-project-folders", SK = "hub-project-sort", PFX = "hub-note-", DPFX = "hub-deck-", COL = ["#54a9ff", "#ffc24a", "#ff8a65", "#63d39b", "#b9a0ff", "#ff93c1", "#54d1d6", "#d3cdbd"], NAMES = ["Blue", "Yellow", "Orange", "Green", "Purple", "Pink", "Teal", "Sand"];
  var grid = document.getElementById("grid"), FILES = [], menu = null, inG = "", $ = function (id) { return document.getElementById(id); };
  function jget(k, d) { try { var v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Your browser is out of room."); return false; } }
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; }
  function svg(d) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true"); var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.appendChild(p); return s; }
  var DOTS = "M5 12h.01M12 12h.01M19 12h.01", PLUS = "M12 5v14M5 12h14", SORT = "M7 5v14M3.5 15.5L7 19l3.5-3.5M17 19V5M13.5 8.5L17 5l3.5 3.5", TICK = "M5 12.5l4.5 4.5L19 7.5", PEN = "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4", OUT = "M12 19V6M6 11l6-6 6 6", FOLD = "M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7L10 4.5H5a2 2 0 0 0-2 2z", FPLUS = FOLD + "M12 11v5M9.5 13.5h5", SHARE = "M12 15V4M8 7.5L12 3.5l4 4M6 11.5H5A1.5 1.5 0 0 0 3.5 13v6A1.5 1.5 0 0 0 5 20.5h14a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5h-1", BIN = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13";
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ago(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : m < 43200 ? plural(Math.round(m / 1440), "day") + " ago" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- what there is ---------- */
  function folders() { var a = jget(FK, []); return Array.isArray(a) ? a.filter(function (f) { return f && f.id && typeof f.n === "string"; }) : []; }
  function notes() { var out = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf(PFX) !== 0) continue; var n = jget(k, null); if (n && typeof n.id === "string" && !n.trashed && (String(n.title || "").trim() || n.kind === "deck" || words(n.html) || /<(img|table|hr)\b|class="emb"/i.test(n.html || ""))) out.push(n); } return out; }
  function groups() { var a = jget(GK, []); return Array.isArray(a) ? a.filter(function (g) { return g && g.id && typeof g.n === "string"; }) : []; }
  /* the project a folder is in ("" for home) */
  function finder(F) { var by = {}; F.forEach(function (f) { by[f.id] = f; }); return function (id) { var f = by[id], i = 0; while (f && f.parent && by[f.parent] && i++ < 50) f = by[f.parent]; return f && f.p && !(f.parent && by[f.parent]) ? f.id : ""; }; }
  function words(h) { var s = String(h || "").slice(0, 3000).replace(/<[^>]*>?/g, " "), t = document.createElement("textarea"); t.innerHTML = s; return t.value.replace(/\s+/g, " ").trim().slice(0, 170); }
  /* edited last, made last or by name. A project's id starts with when it was made; the first project was there before the others */
  function order() { var how = jget(SK, "edited"), made = function (p) { return p.id ? parseInt(p.id.slice(0, 8), 36) || 0 : 0; }; return function (a, b) { return how === "name" ? a.n.localeCompare(b.n) : how === "made" ? made(b) - made(a) : b.t - a.t; }; }
  function all() {
    var F = folders(), of = finder(F), h = jget(HK, {}) || {}, L = [{ id: "", n: h.n || "My notes", c: h.c || COL[0], g: h.g || "", notes: [], files: 0, t: 0 }], by = { "": L[0] };
    F.forEach(function (f) { if (f.p && of(f.id) === f.id) L.push(by[f.id] = { id: f.id, n: f.n, c: f.c || COL[0], g: f.g || "", notes: [], files: 0, t: +f.t || 0 }); });
    var G = groups(); L.forEach(function (p) { if (!G.some(function (g) { return g.id === p.g; })) p.g = ""; });
    notes().forEach(function (n) { var p = by[of(n.folder)]; p.notes.push(n); n._p = p; p.t = Math.max(p.t, +n.updated || 0); });
    FILES.forEach(function (f) { if (!f.att && !f.trashed) by[of(f.folder)].files++; });
    return L.sort(order());
  }
  function loadFiles() { return HubFiles.all().then(function (a) { FILES = a.map(function (f) { return { id: f.id, name: f.name || "File", folder: f.folder, att: f.att, trashed: f.trashed }; }); paint(); }).catch(function () {}); }
  HubFiles.on = loadFiles; HubFiles.say = function (t, b, fn) { toast(t, fn, b); };

  /* ---------- the folders on the page ---------- */
  function more(b, p, items) { b.type = "button"; b.setAttribute("aria-label", "More for " + p.n); b.setAttribute("data-tip", "More"); b.setAttribute("aria-haspopup", "menu"); b.appendChild(svg(DOTS)); b.firstChild.setAttribute("stroke-width", "3"); b.addEventListener("click", function () { options(b, items()); }); return b; }
  function about(p) { return [p.notes.length || !p.files ? plural(p.notes.length, "note") : "", p.files ? plural(p.files, "file") : "", p.notes.length ? ago(p.t) : ""].filter(Boolean).join(" \u00b7 "); }
  function front(name, sub) { var fr = el("div", "pj-fr"); fr.appendChild(typeof name === "string" ? el("b", "", name) : name.box); fr.appendChild(el("small", "", sub)); return fr; }
  /* what can be done with a project (b: the button a second menu hangs from), and with a folder of them */
  function forProject(p, b) { return [[PEN, "Rename", function () { rename(p, b); }], { now: p.c, name: "Colour", f: function (c) { recolor(p, c); } }, [SHARE, "Share", function () { share(p); }], [FOLD, "Move to folder\u2026", function () { where(b, p); }]].concat(p.id ? [[BIN, "Delete", function () { ask(p); }]] : []); }
  function forGroup(g, b) { return [[PEN, "Rename", function () { nameGroup(g, null, b); }], { now: g.c || "", none: 1, name: "Colour", f: function (c) { var G = groups(); G.forEach(function (x) { if (x.id === g.id) { if (c) x.c = c; else delete x.c; } }); if (jset(GK, G)) paint(); } }, [BIN, "Delete folder", function () { dropGroup(g); }]]; }
  function card(p) {
    var d = el("div", "pj"), a = el("a"), b = el("button", "ib"), items = function () { return forProject(p, b); };
    d.style.setProperty("--c", p.c); d.dataset.id = p.id || "home"; a.href = "notes?project=" + (p.id || "home"); a.draggable = false; a.appendChild(el("div", "pj-bk"));
    p.notes.sort(function (x, y) { return y.updated - x.updated; }).slice(0, 3).forEach(function (n) { var s = el("span", "pj-sh"); s.setAttribute("aria-hidden", "true"); s.appendChild(el("b", "", String(n.title || "").trim() || "Untitled")); s.appendChild(el("span", "", words(n.html))); a.appendChild(s); });
    a.appendChild(front(naming && !naming.sky && naming.p && naming.p.id === p.id ? naming : p.n, about(p))); d.appendChild(a); d.appendChild(more(b, p, items));
    d.addEventListener("contextmenu", function (e) { e.preventDefault(); options(b, items()); });
    dragOf(d, p);
    return d;
  }
  /* a folder of projects */
  function groupCard(g, ps) {
    var own = naming && !naming.sky && naming.g === g.id, d = el("div", "pj" + (g.c ? "" : " gr")), a = el("a"), b = el("button", "ib"), items = function () { return forGroup(g, b); };
    d.dataset.g = g.id; if (g.c) d.style.setProperty("--c", g.c); if (!own) a.href = "#f=" + g.id; a.draggable = false; a.appendChild(el("div", "pj-bk")); ps.slice(0, 4).forEach(function (p) { var m = el("span", "pj-mini"); m.style.setProperty("--p", p.c); a.appendChild(m); });
    a.appendChild(front(own ? naming : g.n, plural(ps.length, "project"))); d.appendChild(a); if (g.id === "new") return d; d.appendChild(more(b, g, items)); d.addEventListener("contextmenu", function (e) { e.preventDefault(); options(b, items()); }); dropOn(d, g.id); return d;
  }
  var drag = null;
  function dragOf(d, p) { d.draggable = true; d.addEventListener("dragstart", function (e) { drag = p; e.dataTransfer.setData("text/x-project", p.id || "home"); e.dataTransfer.effectAllowed = "move"; setTimeout(function () { d.classList.add("drag"); }, 0); }); d.addEventListener("dragend", function () { drag = null; d.classList.remove("drag"); }); }
  function dropOn(x, gid) {
    x.addEventListener("dragover", function (e) { if (!drag || drag.g === gid) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; x.classList.add("over"); });
    x.addEventListener("dragleave", function (e) { if (!x.contains(e.relatedTarget)) x.classList.remove("over"); }); x.addEventListener("drop", function (e) { if (!drag) return; e.preventDefault(); var p = drag; drag = null; put(p, gid); });
  }
  function paint() {
    var L = all(), G = groups(), first = StudyHubSync.first(), none = !!first && !G.length && L.length === 1 && !L[0].notes.length, g = G.filter(function (x) { return x.id === inG; })[0], head = $("ph"), h = el("h2"), n = el("button", "pj-new"); if (!g) inG = "";
    if (naming && document.activeElement === naming.i) { naming.late = true; return; } /* a name is being typed: later */
    if (menu && !menu.m.matches(".hm-pad")) shut(); document.title = (g ? g.n + " \u00b7 " : "") + "Spacebar";
    orbit(L, G, none && first); if (document.activeElement === q || !hits.hidden) find(); recent(L);
    if (g) { var up = el("a", "", "Projects"); up.href = "#all"; dropOn(up, ""); h.appendChild(up); h.appendChild(document.createTextNode(g.n)); } else h.textContent = "Projects";
    var tl = document.createElement("img"); tl.src = "/features/tidy/tidy.svg"; tl.alt = ""; head.replaceChildren(h); if (!g) { var nf = el("button", "btn hm-sort"); nf.type = "button"; nf.title = "New folder"; nf.setAttribute("aria-label", "New folder"); nf.appendChild(svg(FPLUS)); nf.addEventListener("click", function () { nameGroup(null); }); head.appendChild(nf); }
    var so = el("button", "btn hm-sort"); so.type = "button"; so.title = "Sort"; so.setAttribute("aria-label", "Sort projects"); so.setAttribute("aria-haspopup", "menu"); so.appendChild(svg(SORT)); head.appendChild(so);
    so.addEventListener("click", function () { var how = jget(SK, "edited"); options(so, [["edited", "Last edited"], ["made", "Created"], ["name", "Name"]].map(function (x) { return [TICK, x[1], function () { jset(SK, x[0]); paint(); }, how === x[0] ? "on" : "off"]; }).concat([[tl, "Tidy", tidy, "hm-tidy"]])); });
    n.type = "button"; n.appendChild(svg(PLUS)); n.appendChild(el("span", "", "New project")); n.addEventListener("click", function () { make(); });
    if (none) coming(first); else grid.replaceChildren.apply(grid, (naming && naming.g === "new" ? [groupCard({ id: "new", n: "" }, naming.put ? [naming.put] : [])] : []).concat(g ? [] : G.map(function (x) { var ps = L.filter(function (p) { return p.g === x.id; }); return { id: x.id, n: x.n, t: Math.max.apply(null, [0].concat(ps.map(function (p) { return p.t; }))), g: x, ps: ps }; }).sort(order()).map(function (x) { return groupCard(x.g, x.ps); })).concat(L.filter(function (p) { return p.g === inG; }).map(card), [n]));
  }
  /* The orbit. A planet that is clicked opens: what is inside goes round in its place, with the way back, the planet and its name above the mascot. way: the planets that are open, from the outside in */
  var way = [], TINT = { deck: "#ff7a4f", canvas: "#ffb020", lesson: "#e64980", tasks: "#2fa36b" }, SIGN = { tasks: "M4 7l1.8 1.8L9 5.5M4 16l1.8 1.8L9 14.5M12.5 7.5H20M12.5 16.5H20", deck: "M3.5 5h17v11h-17zM12 16v4M8 20h8", canvas: "M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01" };
  function sign(d) { var s = svg(d); s.setAttribute("class", "ic"); return s.outerHTML; }
  function late(a, b) { return b.t - a.t; }
  function go(path) { return function () { way = path; paint(); }; }
  function projectPlanet(p, path) {
    return { key: "p" + p.id, ids: [p.id], p: p, n: p.n, c: p.c, t: p.t, size: p.notes.length + p.files, sub: about(p), href: "notes?project=" + (p.id || "home"), box: naming && naming.sky && naming.p && naming.p.id === p.id ? naming.box : null, go: go(path.concat("p" + p.id)),
      rows: p.notes.sort(function (x, y) { return y.updated - x.updated; }).slice(0, 4).map(function (n) { return { href: "notes?note=" + encodeURIComponent(n.id), n: String(n.title || "").trim() || "Untitled", side: ago(n.updated), pic: pic(n.kind === "deck" || n.kind === "lesson" || n.kind === "tasks" ? n.kind : n.kind === "canvas" ? "board" : "note") }; }) };
  }
  function groupPlanet(g, L) {
    var ps = L.filter(function (p) { return p.g === g.id; }).sort(late); return { key: "g" + g.id, ids: ps.map(function (p) { return p.id; }), g: g, n: g.n, c: g.c || "#d3cdbd", t: ps.length ? ps[0].t : 0, size: 6, moons: ps.map(function (p) { return p.c; }), sub: plural(ps.length, "project"), href: "#f=" + g.id, box: naming && naming.sky && naming.g === g.id ? naming.box : null, go: go(["g" + g.id]),
      rows: ps.slice(0, 4).map(function (p) { return { href: "notes?project=" + (p.id || "home"), n: p.n, c: p.c }; }) };
  }
  /* what is right inside a project (in: "") or one of its folders: folders, notes and files */
  function inside(p, inn, path) {
    var F = folders(), by = {}, at = inn || p.id, here; F.forEach(function (f) { by[f.id] = f; }); here = function (id) { return at ? id === at : !by[id]; };
    var kids = F.filter(function (f) { return f.id !== at && (at ? f.parent === at : !f.p && !by[f.parent]); }).map(function (f) {
      var ids = [f.id]; for (var i = 0; i < ids.length && i < 500; i++) F.forEach(function (x) { if (x.parent === ids[i] && ids.indexOf(x.id) < 0) ids.push(x.id); });
      var ns = p.notes.filter(function (n) { return ids.indexOf(n.folder) >= 0; }); return { key: "f" + f.id, n: f.n, c: f.c || p.c, t: Math.max.apply(null, [0].concat(ns.map(function (n) { return +n.updated || 0; }))), size: 4 + ns.length, sub: plural(ns.length, "note"), href: "notes?project=" + (p.id || "home"), icon: sign(FOLD), go: go(path.concat("f" + f.id)) };
    });
    return kids.concat(p.notes.filter(function (n) { return here(n.folder); }).map(function (n) { return { key: "n" + n.id, n: String(n.title || "").trim() || "Untitled", c: TINT[n.kind] || p.c, t: +n.updated || 0, size: 1.5, href: "notes?note=" + encodeURIComponent(n.id), icon: sign(n.kind === "lesson" ? BOOK : SIGN[n.kind] || PAGE) }; }),
      FILES.filter(function (f) { return !f.att && !f.trashed && here(f.folder || ""); }).map(function (f) { return { key: "x" + f.id, n: f.name, c: "#d3cdbd", t: 0, size: 1, href: "notes?file=" + encodeURIComponent(f.id), icon: sign(PAGE) }; })).sort(late);
  }
  function orbit(L, G, first) {
    var home = L.filter(function (p) { return !p.g; }).map(function (p) { return projectPlanet(p, []); }).concat(G.map(function (g) { return groupPlanet(g, L); })).sort(late), B = home, it = null, p = null, ok = [];
    /* walk in, as far as what was open is still there */
    way.every(function (k) { var x = B.filter(function (b) { return b.key === k && b.go; })[0]; if (!x) return false; it = x; ok.push(k); if (x.p) p = x.p; B = x.g ? L.filter(function (y) { return y.g === x.g.id; }).sort(late).map(function (y) { return projectPlanet(y, ok.slice()); }) : inside(p, x.p ? "" : k.slice(1), ok.slice()); return true; }); way = ok;
    var id = p ? p.id || "home" : ""; HomeOrbit.draw(first ? [] : B, { at: way.join(), of: it ? it.key : orbit.was, rest: p ? "notes?project=" + id : it ? it.href : "#all",
      add: first || (it && it.key[0] === "f") ? null : p ? function () { location.href = "notes?project=" + id + "&new=blank"; } : function () { make(it ? it.g.id : null); }, addName: p ? "New note" : "New project",
      still: function () { return !!menu; }, menu: function (b, at) { options(at, b.p ? forProject(b.p, at) : forGroup(b.g, at)); }, ready: function (b, d) { if (b.p) dragOf(d, b.p); else if (b.g) dropOn(d, b.g.id); } }); orbit.was = it ? it.key : "";
    /* where you are, with the way back */
    var c = $("crumb"); c.hidden = !it; HomeOrbit.here($("crumb-p"), it); if (it) { $("crumb-n").textContent = it.n; $("crumb-o").hidden = !p; $("crumb-o").href = "notes?project=" + id; }
    var e = $("err"); e.hidden = !first; if (first === "wait") { if (!e.querySelector(".hs-say")) e.innerHTML = '<span class="hs-say" role="status">Loading</span>'; } else if (first) e.replaceChildren(HubStates.problem(null, StudyHubSync.again));
    e.classList.toggle("bare", first === "wait");
  }
  $("crumb-b").addEventListener("click", function () { go(way.slice(0, -1))(); });
  document.addEventListener("keydown", function (e) { if (e.key !== "Escape" || !way.length || menu || naming || e.defaultPrevented || document.activeElement === q || $("sky").classList.contains("open") || document.querySelector("dialog[open],.ob-card") || document.querySelector(".hm-page").scrollTop > 40) return; go(way.slice(0, -1))(); });
  function pic(k) { return '<svg viewBox="0 0 24 24" fill="none" role="img" aria-label="' + KIND[k][0] + '">' + KIND[k][1].replace(/(\.\d)00/g, "$1") + "</svg>"; }
  /* the account's projects haven't been on this device yet */
  function coming(first) {
    if (first === "wait") HubStates.wait(grid, "cards", 3); else grid.replaceChildren(HubStates.problem(null, StudyHubSync.again));
    grid.firstChild.style.gridColumn = "1/-1";
  }
  addEventListener("hub-first", function () { soon(); });
  /* #all and #f= are further down the page */
  function jump(soft) { var pg = document.querySelector(".hm-page"); pg.scrollTo({ top: inG || location.hash === "#all" ? $("projects").offsetTop - document.querySelector(".hm-top").offsetHeight - 14 : 0, behavior: soft && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "auto" }); }
  function route(e) { var m = /^#f=([\w-]+)$/.exec(location.hash); inG = m ? m[1] : ""; shut(); paint(); jump(!!e); }
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href^='#']"); if (a && a.hash.length > 1 && a.hash === location.hash && !e.defaultPrevented) { e.preventDefault(); jump(true); } }); /* the same place once more: the address doesn't change */
  addEventListener("hashchange", route);

  /* ---------- folders of projects ---------- */
  function setG(id, g) { if (id) { var F = folders(); F.forEach(function (f) { if (f.id === id) { if (g) f.g = g; else delete f.g; } }); return jset(FK, F); } var h = jget(HK, {}) || {}; h.n = h.n || "My notes"; h.c = h.c || COL[0]; if (g) h.g = g; else delete h.g; return jset(HK, h); }
  function put(p, g) { var was = p.g, to = groups().filter(function (x) { return x.id === g; })[0]; if (was === g) return; setG(p.id, g); paint(); toast(to ? "\u201c" + p.n + "\u201d moved to " + to.n : "\u201c" + p.n + "\u201d moved out", function () { setG(p.id, was); paint(); }); }
  function where(b, p) { options(b, groups().filter(function (g) { return g.id !== p.g; }).map(function (g) { return [FOLD, g.n, function () { put(p, g.id); }]; }).concat(p.g ? [[OUT, "Out of the folder", function () { put(p, ""); }]] : [], [[FPLUS, "New folder", function () { nameGroup(null, p); }]])); }
  function field(label, v) { var i = el("input"); i.type = "text"; i.maxLength = 60; i.placeholder = label; i.setAttribute("aria-label", label); i.value = v || ""; i.autocomplete = "off"; return i; }
  /* a name is typed right on the folder: Enter or a click elsewhere keeps it, Esc doesn't. at: { p } a project, { g } a folder, g "new" one that isn't there yet. sky: it is named on its planet */
  var naming = null; function inSky(b) { return !!(b && b.closest(".ob-card")); }
  function name(at, was, done) {
    if (naming) naming.end(true); var i = field("Name", was), box = el("span", "pj-nm"), over = false; box.appendChild(i); naming = Object.assign(at, { i: i, box: box });
    at.end = function (keep) {
      if (over) return; var n = i.value.replace(/\s+/g, " ").trim(); over = true; naming = null; if (keep && n && (n !== was || at.g === "new")) done(n); if (at.p || at.g) paint();
    };
    i.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); at.end(true); } if (e.key === "Escape") { e.preventDefault(); at.end(false); } });
    i.addEventListener("blur", function () { setTimeout(function () { if (document.activeElement !== i) at.end(true); }, 0); });
    ["click", "pointerdown", "contextmenu"].forEach(function (k) { i.addEventListener(k, function (e) { e.stopPropagation(); if (k === "click") e.preventDefault(); }); });
    paint(); i.focus(); i.select(); i.closest(".pj,.ob-card").scrollIntoView({ block: "nearest" });
  }
  /* p: a project that goes into the new folder */
  function nameGroup(g, p, b) {
    if (!g) { inG = ""; history.replaceState(null, "", location.pathname + location.search + "#all"); }
    name({ g: g ? g.id : "new", put: p, sky: inSky(b) }, g ? g.n : "New folder", function (n) {
      var G = groups(), id = g ? g.id : uid(); if (g) G.forEach(function (x) { if (x.id === id) x.n = n; }); else G.push({ id: id, n: n }); if (jset(GK, G) && p) put(p, id);
    });
  }
  /* only the folder goes: its projects come back out */
  function dropGroup(g) {
    var ids = all().filter(function (p) { return p.g === g.id; }).map(function (p) { return p.id; }); ids.forEach(function (id) { setG(id, ""); }); jset(GK, groups().filter(function (x) { return x.id !== g.id; })); paint();
    toast("Folder \u201c" + g.n + "\u201d deleted. Its projects are still here", function () { jset(GK, groups().concat([g])); ids.forEach(function (id) { setG(id, g.id); }); paint(); });
  }
  function tidy() {
    var ps = all().filter(function (p) { return p.id; }), h = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    NoteSort.open({ word: "project", el: function (t, c, x) { var e = el(t, c); if (x) e.innerHTML = x; return e; }, esc: h, ic: function () { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; }, plural: plural, toast: function (m, _, u) { toast(m, u); },
      path: function (id) { var g = groups().filter(function (x) { return x.id === id; })[0]; return g ? g.n : ""; }, show: function (id) { location.href = "notes?project=" + id; }, colors: ["#4c6ef5", "#12b886", "#fab005", "#f76707", "#e64980", "#7950f2", "#15aabf", "#82c91e"],
      folders: groups().map(function (g, i) { return { id: g.id, name: g.n, parent: "", color: ["#4c6ef5", "#12b886", "#fab005", "#f76707", "#e64980", "#7950f2"][i % 6] }; }),
      notes: ps.map(function (p) { return { id: p.id, title: p.n, text: p.notes.slice(0, 40).map(function (n) { return n.title + " " + plain(n.html).slice(0, 3000); }).join(" "), folder: p.g, html: "", deck: false }; }),
      move: function (gs) {
        var made = [], moved = [], full = false; gs.forEach(function (x) {
          var G = groups(), to = x.folder, same = !to && G.filter(function (g) { return g.n.toLowerCase() === x.name.toLowerCase(); })[0]; if (same) to = same.id; if (!to) { to = uid(); made.push(to); if (!jset(GK, G.concat([{ id: to, n: x.name }]))) { full = true; return; } }
          x.notes.forEach(function (id) { if (!full && setG(id, to)) moved.push(id); else full = true; });
        }); paint();
        return { moved: moved, full: full, undo: function () { moved.forEach(function (id) { setG(id, ""); }); jset(GK, groups().filter(function (g) { return made.indexOf(g.id) < 0 || all().some(function (p) { return p.g === g.id; }); })); paint(); } };
      } });
  }

  /* ---------- the keyboard: a key for each kind of note ---------- */
  var KEYS = [
    ["blank", "Note", '<rect x="9" y="5" width="30" height="38" rx="5" fill="#fff" stroke="#04162b" stroke-width="2.5"/><path d="M16 15h16M16 22h16M16 29h9" stroke="#54a9ff" stroke-width="3.5" stroke-linecap="round"/>'],
    ["canvas", "Canvas", '<rect x="5" y="8" width="38" height="32" rx="6" fill="#ffc24a" stroke="#04162b" stroke-width="2.5"/><circle cx="17" cy="20" r="5.5" fill="#fff"/><path d="M24 33l7-14 7 14z" fill="#04162b"/><path d="M11 32c3-4 6-4 9 0" fill="none" stroke="#04162b" stroke-width="2.5" stroke-linecap="round"/>'],
    ["deck", "Slides", '<path d="M24 34v5M16 44l8-6 8 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="6" width="40" height="28" rx="5" fill="#ff8a65" stroke="#04162b" stroke-width="2.5"/><path d="M11 15h13M11 22h8" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M30 27v-6M36 27V14" stroke="#04162b" stroke-width="4" stroke-linecap="round"/>'],
    ["lecture", "Lecture", '<path d="M10 9a4 4 0 0 1 4-4h24v34H14a4 4 0 0 0-4 4z" fill="#b9a0ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round"/><path d="M10 43a4 4 0 0 1 4-4h24v4z" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 15h13M18 22h8" stroke="#04162b" stroke-width="3" stroke-linecap="round"/>'],
    ["tasks", "Tasks", '<rect x="7" y="6" width="34" height="36" rx="6" fill="#63d39b" stroke="#04162b" stroke-width="2.5"/><path d="M13 17l3 3 5-6M13 31l3 3 5-6" fill="none" stroke="#04162b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 18h8M27 32h8" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>']
  ], REST = [
    ["Class", [
      ["lesson", "Lesson", '<path d="M12 23v11c5 6 19 6 24 0V23" fill="#b9d8ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 8L3 18l21 10 21-10z" fill="#54a9ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M41 20v13" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="41" cy="35" r="3.5" fill="#ffc24a" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>', "Chapters, demos and quizzes"],
      ["cornell", "Cornell notes", '<rect x="7" y="5" width="34" height="38" rx="5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M7 33h34v5a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#ffc24a" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 5h6v28H7V10a5 5 0 0 1 5-5z" fill="#ff93c1" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 13h11M24 20h11M24 27h7" stroke="#54a9ff" stroke-width="3" stroke-linecap="round"/>', "Cues, notes, summary"],
      ["lab", "Lab or practical", '<path d="M19 5v14L8 37a4 4 0 0 0 3.5 6h25a4 4 0 0 0 3.5-6L29 19V5z" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M14.5 28h19L40 38a3.5 3.5 0 0 1-3 5H11a3.5 3.5 0 0 1-3-5z" fill="#63d39b" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 5h16" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="20" cy="36" r="2.5" fill="#fff"/><circle cx="28" cy="33" r="2" fill="#fff"/>', "Aim, steps, results"],
      ["paper", "Research paper", '<rect x="6" y="5" width="30" height="38" rx="5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 13h18" stroke="#b9a0ff" stroke-width="5" stroke-linecap="round"/><path d="M12 22h8M12 29h6M12 36h7" stroke="#9fb4cc" stroke-width="3" stroke-linecap="round"/><path d="M37 36l6 6" stroke="#04162b" stroke-width="5" stroke-linecap="round"/><circle cx="31" cy="29" r="8.5" fill="#8fd0ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>', "Question, method, findings, critique"]]],
    ["Study methods", [
      ["feynman", "Feynman technique", '<path d="M24 4a14 14 0 0 0-8 25.5c1.5 1.2 2 2.5 2 4.5h12c0-2 .5-3.3 2-4.5A14 14 0 0 0 24 4z" fill="#ffc24a" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18.5 38h11M20.5 43h7" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 17a6 6 0 0 1 5-5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>', "Explain it simply, find gaps"],
      ["recall", "Active recall", '<rect x="15" y="4" width="28" height="30" rx="5" fill="#54a9ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="5" y="13" width="28" height="30" rx="5" fill="#ff93c1" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M14.5 24.5a4.5 4.5 0 1 1 6.5 4c-1.5.8-2 1.5-2 3" fill="none" stroke="#04162b" stroke-width="3.2" stroke-linecap="round"/><circle cx="19" cy="36.5" r="2" fill="#04162b"/>', "Questions to test yourself"],
      ["revision", "Exam revision", '<path d="M19 4h10M24 4v6M37 12l3-3" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="27" r="16" fill="#ff8a65" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="27" r="10.5" fill="#fff"/><path d="M24 20v7l5 3" fill="none" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>', "Formulas and weak spots"],
      ["polya", "Problem solving", '<path d="M8 15h9c-2-8 10-8 8 0h9v9c8-2 8 10 0 8v10H8V32c7 2 7-10 0-8z" fill="#b9a0ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 21h5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>', "Understand, plan, solve, check"]]],
    ["Plan", [
      ["week", "Weekly plan", '<rect x="5" y="8" width="38" height="35" rx="6" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 8h26a6 6 0 0 1 6 6v5H5v-5a6 6 0 0 1 6-6z" fill="#ff8a65" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 4v7M33 4v7" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 27h4M22 27h4M31 27h4M13 35h4M22 35h4" stroke="#54a9ff" stroke-width="4" stroke-linecap="round"/>', "Goals and days of the week"],
      ["matrix", "Priority matrix", '<rect x="5" y="5" width="17.5" height="17.5" rx="4.5" fill="#ff8a65" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="25.5" y="5" width="17.5" height="17.5" rx="4.5" fill="#ffc24a" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="5" y="25.5" width="17.5" height="17.5" rx="4.5" fill="#54a9ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><rect x="25.5" y="25.5" width="17.5" height="17.5" rx="4.5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>', "Urgent vs important"],
      ["group", "Group work", '<path d="M3 38c0-13 17-13 17 0zM28 38c0-13 17-13 17 0z" fill="#63d39b" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="11.5" cy="20" r="5.5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="36.5" cy="20" r="5.5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 43c0-17 24-17 24 0z" fill="#54a9ff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="24" cy="17" r="7.5" fill="#fff" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>', "Roles and next steps"],
      ["reflect", "Reflection", '<path d="M24 33v10M18 43h12" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="24" cy="19" rx="14" ry="15" fill="#ffc24a" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="24" cy="19" rx="9" ry="10" fill="#8fe0e8" stroke="#04162b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 18l4-5M23 22l5-6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>', "What happened, what next"]]]
  ];
  var PAGE = "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5";
  function fresh(id, title) { return "notes?project=home&new=" + id + (title ? "&title=" + encodeURIComponent(title) : ""); }
  function art(x) { return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">' + x.replace(/(\.\d)00/g, "$1") + "</svg>"; }
  function key(k) { var a = el("a", "hm-k"); a.href = fresh(k[0]); a.draggable = false; a.innerHTML = art(k[2]); a.appendChild(el("span", "", k[1])); if (k[3]) a.setAttribute("data-tip", k[3]); return a; }
  KEYS.forEach(function (k) { $("keys").appendChild(key(k)); });
  (function () { var b = el("button", "hm-k"); b.type = "button"; b.setAttribute("aria-haspopup", "menu"); b.innerHTML = art('<circle cx="10" cy="24" r="4.5" fill="currentColor"/><circle cx="24" cy="24" r="4.5" fill="currentColor"/><circle cx="38" cy="24" r="4.5" fill="currentColor"/>'); b.appendChild(el("span", "", "More")); $("keys").appendChild(b);
    b.addEventListener("click", function () { pad(b, "hm-more", function (m) { REST.forEach(function (g) { var s = el("div"); s.setAttribute("role", "group"); s.setAttribute("aria-label", g[0]); s.appendChild(el("b", "", g[0])); g[1].forEach(function (k) { var a = key(k); a.setAttribute("role", "menuitem"); s.appendChild(a); }); m.appendChild(s); }); }); });
  })();

  var q = $("q"), hits = $("hits"), bar = $("find"), helm = $("helm"), pick = -1, TXT = {};
  function plain(h) { var t = document.createElement("textarea"); t.innerHTML = String(h || "").replace(/(src|href)="data:[^"]*"/g, "").replace(/<[^>]*>?/g, " "); return t.value.replace(/\s+/g, " ").trim(); }
  /* besides its words, a note is found by its project, by what it is and by when it was edited: "slides thesis", "yesterday", "this week" */
  function tags(n) { var d = new Date().setHours(0, 0, 0, 0), t = +n.updated || 0; return (n.kind === "deck" ? "slides slide" : n.kind === "lesson" ? "lesson lessons" : n.kind === "canvas" ? "canvas drawing" : n.kind === "tasks" ? "tasks task board to-do todo kanban" : "") + (t >= d ? " today this week" : t >= d - 864e5 ? " yesterday this week" : t >= d - 6 * 864e5 ? " this week" : t >= d - 13 * 864e5 ? " last week" : ""); }
  function find() {
    var v = q.value.replace(/\s+/g, " ").trim(), low = v.toLowerCase().replace(/[?!.,]+(?= |$)/g, ""), W = low.split(" ").filter(function (w) { return w && !SMALL.test(w); }), out = []; hits.hidden = document.activeElement !== q || !$("ans").hidden; q.setAttribute("aria-expanded", String(!hits.hidden)); if (hits.hidden) return; if (!W.length) W = low.split(" ");
    bar.classList.toggle("long", v.length > 24); var L = all(), has = function (t, own) { t = t.toLowerCase(); own = own ? own.split(" ") : []; return W.every(function (w) { return t.indexOf(w) >= 0 || own.indexOf(w) >= 0; }); };
    var note = function (n) { var t = String(n.title || "").trim() || "Untitled"; out.push({ href: "notes?note=" + encodeURIComponent(n.id), name: t, at: v && n._p.n, side: v && !has(t) && bit(TXT[n.id].t, W) || ago(n.updated).replace(/ /g, "\u00a0"), c: n._p.c, from: n._p.id, d: n.kind === "lesson" ? BOOK : SIGN[n.kind] || PAGE }); };
    var ns = [].concat.apply([], L.map(function (p) { return p.notes; })).sort(function (a, b) { return b.updated - a.updated; }), room = HomeOrbit.room();
    if (!v) { ns.slice(0, room - 1).forEach(note); if (out.length > 5 && out.length % 2 === 0) out.pop(); /* an even ring has a planet under the foot of the helmet */ if (!ns.length) out.push({ href: fresh("blank"), key: "new", name: "New note", d: PLUS }); mood(""); return list(out, []); } /* nothing typed yet: what was edited last */
    var titled = [], inside = [], some = []; ns.forEach(function (n) { var c = TXT[n.id]; if (!c || c.u !== n.updated) c = TXT[n.id] = { u: n.updated, t: plain(n.html) }; if (has(String(n.title || ""))) return titled.push(n); if (has(n.title + " " + n._p.n + " " + c.t, tags(n))) return inside.push(n);
      var t = (" " + n.title + " " + c.t).toLowerCase(), k = W.filter(function (w) { return w.length > 3 && t.indexOf(" " + w) >= 0; }).length; if (k) some.push([k, n]); });
    var first = function (t) { t = " " + t.toLowerCase(); return W.some(function (w) { return t.indexOf(" " + w) >= 0; }) ? 0 : 1; }; titled.sort(function (a, b) { return first(a.title) - first(b.title); }); /* a word that starts with it, before one that only has it inside */
    var part = !titled.length && !inside.length; if (part) inside = some.sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5).map(function (x) { return x[1]; }); /* nothing has every word: what has most of them */
    out.push({ href: "#ask", key: "ask", name: "Ask AI", d: ASK });
    groups().filter(function (g) { return has(g.n); }).slice(0, 2).forEach(function (g) { out.push({ href: "#f=" + g.id, name: g.n, at: "Folder", side: "", c: g.c || "#d3cdbd", d: FOLD }); });
    L.filter(function (p) { return has(p.n); }).sort(function (a, b) { return first(a.n) - first(b.n); }).slice(0, 3).forEach(function (p) { out.push({ href: "notes?project=" + (p.id || "home"), name: p.n, at: "Project", side: plural(p.notes.length, "note"), c: p.c, from: p.id, d: FOLD }); });
    var F = FILES.filter(function (f) { return !f.att && !f.trashed && has(f.name); }).slice(0, 3); titled.concat(inside).slice(0, Math.max(3, HomeOrbit.seats() + 1 - out.length - F.length)).forEach(note);
    F.forEach(function (f) { out.push({ href: "notes?file=" + encodeURIComponent(f.id), name: f.name, at: "File", side: "", c: "#d3cdbd", d: PAGE }); });
    var n = out.length - 1; out.push({ href: fresh("blank", v), key: "new", name: "New note", d: PLUS }); mood(n ? "glad" : "lost");
    if (isAI() && pick < 0) pick = 0; if (pick < 0) pick = n && !(part && !/^(Project|Folder|File)$/.test(out[1].at) || /\?$/.test(v) || ASKS.test(low) || low.split(" ").length > 5) ? 1 : 0; /* Enter: a question goes to the AI, anything else opens what fits best */
    list(out, W);
  }
  var SMALL = /^(a|an|the|of|to|in|on|at|by|for|and|or|but|is|are|was|were|be|it|its|this|that|these|those|as|with|from|about|than|then|so|if|do|does|did|can|could|should|would|will|have|has|had|i|me|my|we|our|you|your|what|which|who|whom|whose|when|where|why|how|tell|explain|describe|give|show|please|notes?|write|wrote)$/, ASKS = /^(what|which|who|whom|whose|when|where|why|how|is|are|was|were|do|does|did|can|could|should|would|will|tell|explain|describe|compare|summari[sz]e|give|ask)\b/;
  /* the words around the first one that was found */
  function bit(t, W) { var l = t.toLowerCase(), at = Math.min.apply(null, W.map(function (w) { var i = l.indexOf(w); return i < 0 ? 1e9 : i; })); if (at > 1e8) return ""; var from = at < 26 ? 0 : l.lastIndexOf(" ", at - 14) + 1; return (from ? "\u2026\u2060" : "") + t.slice(from, from + 90).trim(); }
  /* a text with the found words marked */
  function marked(e, t, W) { e.replaceChildren(); var R = W.filter(function (w) { return w.length > 1; }).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }); if (!R.length) return e.append(t); t.split(new RegExp("(" + R.join("|") + ")", "ig")).forEach(function (x, i) { if (i % 2) e.appendChild(el("mark", "", x)); else if (x) e.append(x); }); }
  /* the face of the helmet: glad, lost, busy or talk */
  function mood(m) { helm.dataset.mood = m; }
  /* what was found flies in around the helmet (orbit.js); what stays found stays the same planet and only moves */
  var ASK = "M4 5.5h16v11H11L6.5 20v-3.5H4zM8.5 11h.01M12 11h.01M15.5 11h.01";
  function list(out, W) {
    hits.classList.toggle("wings", !!W.length);     var was = {}, from = {}; [].forEach.call(hits.children, function (a) { was[a.dataset.key] = a; }); pick = Math.min(pick, out.length - 1);
    var els = out.map(function (x, i) {
      var k = x.key || x.href, a = was[k]; if (!a) {
        a = el("a", "ht" + (x.key ? " " + x.key : "")); a.dataset.key = k; a.tabIndex = -1; a.draggable = false; a.setAttribute("role", "option"); var s = el("span"), m = el("em"); if (!x.key) { a.style.setProperty("--c", x.c); s.style.color = over(x.c); HomeOrbit.skin(a, s, x.c, x.from == null ? k.replace(/^#f=/, "g") : "p" + x.from, i); } var ic = svg(x.d); ic.setAttribute("class", "ic"); s.appendChild(ic); a.appendChild(s); m.appendChild(el("b")); if (!x.key) m.appendChild(el("small")); a.appendChild(m);
        a.addEventListener("pointerdown", function (e) { e.preventDefault(); }); a.addEventListener("click", function (e) { if (k === "ask") { e.preventDefault(); return askAll(); } if (a.getAttribute("href")[0] === "#") { q.value = ""; q.blur(); } });
      }
      a.id = "hit" + i; a.href = x.href; marked(a.querySelector("b"), x.name, x.key ? [] : W); if (!x.key) { var sm = a.querySelector("small"); marked(sm, x.side, W); if (x.at) sm.prepend(el("i", "", x.at)); } from[a.id] = x.from; return a;
    });
    if (els.length !== hits.children.length || els.some(function (e, i) { return hits.children[i] !== e; })) { [].slice.call(hits.children).forEach(function (e) { if (els.indexOf(e) < 0) e.remove(); }); els.forEach(function (e, i) { if (hits.children[i] !== e) hits.insertBefore(e, hits.children[i] || null); }); } HomeOrbit.fan(els, from, !!W.length); mark();
  }
  function mark(go) { if (pick < 0) q.removeAttribute("aria-activedescendant"); [].forEach.call(hits.children, function (a, i) { a.setAttribute("aria-selected", i === pick); if (i === pick) { if (go) a.scrollIntoView({ block: "nearest" }); q.setAttribute("aria-activedescendant", a.id); } }); }
  function tap() { [bar, helm].forEach(function (e) { e.classList.add("tap"); setTimeout(function () { e.classList.remove("tap"); }, 110); }); }
  q.addEventListener("input", function () { pick = -1; find(); }); q.addEventListener("focusin", function () { find(); need(AI).catch(function () {}); }); q.addEventListener("focusout", function () { if (document.activeElement === q) return; /* only the window lost the focus */ hits.hidden = true; q.setAttribute("aria-expanded", "false"); });
  q.addEventListener("keydown", function (e) { var n = hits.children.length; if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !hits.hidden && n) { e.preventDefault(); pick = pick < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (pick + (e.key === "ArrowDown" ? 1 : -1) + n) % n; mark(true); } if (e.key === "Escape") { if (q.value) { q.value = ""; find(); } else if (!$("ans").hidden) ans.close(); else { ai(false); q.blur(); } } if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !q.value && !hits.hidden && n) { e.preventDefault(); pick = pick < 0 ? 0 : HomeOrbit.beside(pick, e.key === "ArrowRight" ? 1 : -1); mark(true); } if (e.key === " " && !e.isComposing) tap(); });
  /* Enter opens the row chosen with the arrows, and with none chosen asks: the answer, from every note and lesson, comes in a box under the bar (ask-all.js) */
  var ans = null; bar.addEventListener("submit", function (e) {
    e.preventDefault(); if (!hits.hidden && hits.children[pick]) return hits.children[pick].click(); askAll();
  });
  var AI = ["/features/lessons/lesson-format.js", "/features/lessons/lesson-store.js", "/features/ask/ask-all.js"], MOOD = { look: "busy", read: "busy", talk: "talk", done: "glad", none: "lost", bad: "lost" };
  function askAll() {
    var v = q.value.replace(/\s+/g, " ").trim(); if (!v) return q.focus(); ai(true); mood("busy");
    need(AI).then(function () { q.value = ""; bar.classList.remove("long"); ans = ans || AskAll.mount($("ans"), { closed: function () { q.focus(); }, pic: source, state: function (s) { mood(MOOD[s] || ""); bar.classList.toggle("busy", s === "look" || s === "read" || s === "talk"); q.placeholder = s ? "Ask more" : isAI() ? "Ask AI" : "Search"; } }); ans.ask(v); find(); if (matchMedia("(pointer:coarse)").matches) q.blur(); else q.focus(); }).catch(function () { mood("lost"); toast("No connection."); });
  }
  /* white or navy, whichever reads better on a planet of this colour */
  function over(c) { var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); if (!m) return ""; var l = [.2126, .7152, .0722].reduce(function (t, k, i) { return t + k * Math.pow(parseInt(m[i + 1], 16) / 255, 2.2); }, 0); return 1.05 / (l + .05) > (l + .05) / .058 ? "#fff" : ""; }
  /* where an answer comes from: the planet of its project, or a book for a lesson */
  function source(s, k) { var e = el("i", "hm-src"), p = all().filter(function (p) { return p.notes.some(function (n) { return n.id === s.id; }); })[0], c = p ? p.c : "#ffc24a"; e.style.setProperty("--c", c); e.style.color = over(c); e.innerHTML = HomeOrbit.ball(c, "s" + (source.n = (source.n || 0) + 1)); e.appendChild(k ? el("b", "", k) : svg(s.kind === "note" ? PAGE : BOOK)); return e; }
  var BOOK = "M12 6.5C10 5 7.5 4.5 4.5 4.5v13c3 0 5.5.5 7.5 2 2-1.5 4.5-2 7.5-2v-13c-3 0-5.5.5-7.5 2zM12 6.5v13";
  bar.addEventListener("pointerdown", function (e) { if (e.target !== q) { e.preventDefault(); tap(); q.focus(); } });
  /* AI mode: a ring runs round the bar, and Enter asks */
  function ai(on) { $("ai").setAttribute("aria-pressed", String(on)); bar.classList.toggle("ai", on); q.placeholder = on ? "Ask AI" : "Search"; }
  function isAI() { return bar.classList.contains("ai"); }
  $("ai").addEventListener("pointerdown", function (e) { e.preventDefault(); }); $("ai").addEventListener("click", function () { ai(!isAI()); pick = -1; if (document.activeElement === q) find(); else q.focus(); });
  helm.addEventListener("mousedown", function (e) { e.preventDefault(); }); helm.addEventListener("click", function () { tap(); if (!$("sky").classList.contains("open")) return q.focus(); q.value = ""; if (!$("ans").hidden) ans.close(); q.blur(); }); /* once to search, once more to go back. On the click: on a phone the helmet makes way, and the tap would land on what comes in its place */
  /* the space bar of the real keyboard goes there too, and so does whatever is typed on the page */
  document.addEventListener("keydown", function (e) { if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || (document.activeElement && document.activeElement !== document.body) || $("hero").hidden || document.querySelector("dialog[open]") || menu || naming) return; if (e.key === " ") { e.preventDefault(); tap(); } q.focus(); });

  /* ---------- what was edited last, as it looks ---------- */
  var KIND = { note: ["Note", '<rect x="4" y="3" width="16" height="18" rx="3.5" fill="#54a9ff"/><path d="M8 8.5h8M8 12h8M8 15.5h4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'], board: ["Canvas", '<rect x="3" y="3" width="18" height="18" rx="4.5" fill="#ffb020"/><circle cx="9" cy="9.5" r="2.8" fill="#fff"/><path d="M11.5 17.5l3.5-6.5 3.5 6.500z" fill="#fff"/>'], deck: ["Slides", '<rect x="2.5" y="4" width="19" height="14" rx="3" fill="#ff7a4f"/><path d="M6.5 9h7M6.5 12.5h4.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><path d="M8.5 21h7" stroke="#ff7a4f" stroke-width="1.8" stroke-linecap="round"/>'] };
  KIND.lesson = ["Lesson", '<path d="M12 6C9.500 4 6.500 3.500 2.500 3.500V18c4 0 7 .5 9.500 2.500 2.500-2 5.500-2.500 9.500-2.500V3.500C17.500 3.500 14.500 4 12 6z" fill="#e64980"/><path d="M12 6v14.500" stroke="#fff" stroke-width="1.800"/>'];
  KIND.tasks = ["Tasks", '<rect x="3" y="3" width="18" height="18" rx="4.500" fill="#2fa36b"/><path d="M6.500 8.500l1.500 1.500 2.500-3M6.500 15l1.500 1.500 2.500-3M13.500 8.500h4M13.500 15.200h4" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>'];
  var shown = "", boards = [];
  function boardOf(n) { var m = /class="emb"[^>]*data-kind="board"[^>]*data-board="([\w-]+)"/.exec(n.html || ""), b = m && n.boards && n.boards[m[1]]; return b && Array.isArray(b.items) && b.items.length ? b : null; }
  function recent(L) {
    var ns = [].concat.apply([], L.map(function (p) { return p.notes; })).sort(function (a, b) { return b.updated - a.updated; }).slice(0, 5), box = $("rc"); $("recent").hidden = !ns.length; if ($("recent").hidden) return;
    var sig = JSON.stringify(ns.map(function (n) { return [n.id, n.updated, n.title, n._p.n, n._p.c, ago(n.updated)]; })); if (sig === shown) return; shown = sig; boards.forEach(function (b) { try { b.destroy(); } catch (e) {} }); boards = [];
    box.replaceChildren.apply(box, ns.map(function (n) {
      var a = el("a", "rc"), pv = el("span", "rc-pv"), bd = n.kind !== "deck" && plain(n.html).length < 400 && boardOf(n), k = n.kind === "deck" || n.kind === "lesson" || n.kind === "tasks" ? n.kind : bd || n.kind === "canvas" ? "board" : "note", sm = el("small"), dot = el("i"), nm = String(n.title || "").trim() || "Untitled"; a.href = "notes?note=" + encodeURIComponent(n.id); pv.setAttribute("aria-hidden", "true");
      if (k === "lesson") cover(pv, n); else if (k === "board" && !bd) pv.appendChild(el("span", "bd")); else if (k === "note" || k === "tasks") pv.appendChild(page(n)); else if (k === "deck") slide(pv, n); else drawing(pv, bd);
      a.appendChild(pv); a.appendChild(el("b", "", nm)); sm.innerHTML = pic(k); sm.appendChild(el("span", "", ago(n.updated))); if (L.length > 1) { dot.style.setProperty("--c", n._p.c); sm.appendChild(dot); sm.appendChild(el("span", "", n._p.n)); } a.appendChild(sm); return a;
    }));
  }
  /* the top of a note as plain blocks: only words, pictures kept in the note and small tables are taken from it, none of its own html */
  function page(n) {
    var pg = el("span", "rc-pg"), left = 11, d = new DOMParser().parseFromString(String(n.html || "").slice(0, 1500000), "text/html").body, txt = function (e, m) { return e.textContent.replace(/\s+/g, " ").trim().slice(0, m || 240); }, add = function (t, c, x) { if (left-- > 0) { var e = el(t, c, x); pg.appendChild(e); return e; } };
    if (String(n.title || "").trim()) add("h4", "", n.title.trim());
    (function walk(p) {
      [].forEach.call(p.children, function (e) {
        if (left <= 0) return; var im = e.matches("img") ? e : /^(P|FIGURE|DIV)$/.test(e.tagName) && !txt(e, 9) && e.querySelector("img"), src = im && im.getAttribute("src");
        if (src && /^data:image\/(png|jpe?g|webp|gif|avif);/.test(src)) { var g = add("img"); g.alt = ""; g.decoding = "async"; g.src = src; left -= 3; }
        else if (/^H\d$/.test(e.tagName)) { if (txt(e)) add("h5", "", txt(e, 90)); }
        else if (/^[UO]L$/.test(e.tagName)) { var ck = e.classList.contains("checklist"); [].slice.call(e.children, 0, 6).forEach(function (li) { if (txt(li)) add("span", "li" + (ck ? " ck" + (li.getAttribute("data-checked") === "true" ? " y" : "") : ""), txt(li, 110)); }); }
        else if (e.tagName === "TABLE") { var t = add("table"); [].slice.call(e.rows, 0, 5).forEach(function (r) { var tr = el("tr"); [].slice.call(r.cells, 0, 4).forEach(function (c) { tr.appendChild(el("td", "", txt(c, 40))); }); t.appendChild(tr); }); left -= 3; }
        else if (e.tagName === "PRE") { add("pre", "", e.textContent.slice(0, 260)); left -= 2; }
        else if (e.classList.contains("emb")) { return; }
        else if (/^(DIV|BLOCKQUOTE|SECTION)$/.test(e.tagName) && e.children.length) walk(e); else if (txt(e)) add("span", "", txt(e));
      });
    })(d); return pg;
  }
  /* a lesson: its name as on its first page, and how it starts */
  function cover(pv, n) { var c = el("span", "rc-ls"); c.appendChild(el("b", "", String(n.title || "").trim() || "Untitled")); c.appendChild(el("span", "", plain(String(n.html || "").slice(0, 6000)).slice(0, 420))); pv.appendChild(c); }
  /* canvases and slides are drawn by the canvas itself, brought in only when there is one to show */
  var got = {}; function need(list) { return list.reduce(function (p, f) { return p.then(function () { return got[f] || (got[f] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = f; s.onload = ok; s.onerror = no; document.head.appendChild(s); })); }); }, Promise.resolve()); }
  function slide(pv, n) { var D = jget(DPFX + n.id, null); if (!D) return; need(["/features/notes/note-fonts.js", "/features/canvas/canvas.js", "/features/focus/ambience.js", "/features/slides/present-looks.js", "/features/slides/present.js", "/features/slides/deck.js"]).then(function () { return HubDeck.pages(D); }).then(function (p) { if (!p[0]) return; var c = p[0].paint(520); c.className = "sl"; pv.appendChild(c); }).catch(function () {}); }
  function drawing(pv, b) { var h = el("span", "bd"); pv.appendChild(h); need(["/features/notes/note-fonts.js", "/features/canvas/canvas.js"]).then(function () { if (h.isConnected) boards.push(NoteCanvas.mount(h, JSON.parse(JSON.stringify(b)), { embedded: true, preview: true, readOnly: true })); }).catch(function () {}); }

  /* ---------- sharing a project, and what others shared with me ---------- */
  function share(p) {
    if (!StudyHubSync.user()) return StudyHubSync.signIn();
    need(["/features/share/share-here.js", "/features/share/share-dialog.js"]).then(function () { HubShare.open({ kind: "project", item: p.id || "home", title: p.n, ready: function () { return StudyHubSync.push(); } }); }, function () { toast("That couldn\u2019t be opened. Check your connection."); });
  }
  function shared() {
    if (!StudyHubSync.user()) return; fetch("/api/share/people?mine", { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return; $("shared").hidden = !j.shared.length; $("sh").replaceChildren.apply($("sh"), j.shared.map(function (s) {
        var a = el("a", "sm"), i = el("i"), t = el("span"); a.href = "/s/" + s.id; if (s.color) a.style.setProperty("--c", s.color); i.innerHTML = s.kind === "project" ? sign(FOLD) : pic(KIND[s.kind] ? s.kind : s.kind === "canvas" ? "board" : "note"); t.appendChild(el("b", "", s.title)); t.appendChild(el("small", "", s.from + (s.can === 2 ? "" : " \u00b7 read only"))); a.appendChild(i); a.appendChild(t); return a; }));
    }).catch(function () {});
  }

  function shut() { if (!menu) return; menu.m.remove(); menu.b.removeAttribute("aria-expanded"); menu = null; }
  function place() { if (!menu) return; var m = menu.m, r = menu.b.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return shut(); m.style.left = Math.max(8, r.right - m.offsetWidth) + "px"; m.style.top = Math.max(8, r.bottom + 6 + m.offsetHeight > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + "px"; }
  /* the one right above or below */
  function beside(L, at, down) {
    var r = at.getBoundingClientRect(), best = at, least = 1e9; L.forEach(function (x) { var q = x.getBoundingClientRect(), dy = (q.top - r.top) * (down ? 1 : -1), d = dy + Math.abs(q.left + q.width / 2 - r.left - r.width / 2) * 3; if (dy > 8 && d < least) { least = d; best = x; } }); return best;
  }
  function options(b, items) {
    var was = menu && menu.b === b; shut(); if (was) return; $("toast").hidden = true;
    var m = el("div", "pop menu"); m.setAttribute("role", "menu"); m.style.minWidth = "160px";
    items.forEach(function (x) {
      if (!Array.isArray(x)) { /* a row of colours */
        var r = el("div", "pj-sw"); r.setAttribute("role", "group"); r.setAttribute("aria-label", x.name);
        (x.none ? [""] : []).concat(!x.now || COL.indexOf(x.now) >= 0 ? COL : [x.now].concat(COL)).forEach(function (c, i) { var s = el("button"); s.type = "button"; s.setAttribute("role", "menuitemradio"); s.setAttribute("aria-checked", String(c === x.now)); s.setAttribute("aria-label", c ? NAMES[COL.indexOf(c)] || "Now" : "No colour"); if (c) s.style.setProperty("--c", c); s.addEventListener("click", function () { shut(); x.f(c); }); r.appendChild(s); });
        m.appendChild(r); return;
      }
      var i = el("button", "mi"); i.type = "button"; i.setAttribute("role", "menuitem"); if (x[3]) i.classList.add(x[3]); if (x[3] === "on" || x[3] === "off") { i.setAttribute("role", "menuitemradio"); i.setAttribute("aria-checked", x[3] === "on"); } i.appendChild(typeof x[0] === "string" ? svg(x[0]) : x[0]); i.appendChild(el("span", "", x[1])); i.addEventListener("click", function () { shut(); x[2](); }); m.appendChild(i);
    });
    raise(b, m);
  }
  /* a wide menu: things side by side */
  function pad(b, c, fill) { var was = menu && menu.b === b; shut(); if (was) return; $("toast").hidden = true; var m = el("div", "pop hm-pad " + c); m.setAttribute("role", "menu"); m.setAttribute("aria-label", b.textContent || b.getAttribute("aria-label")); fill(m); raise(b, m); }
  function raise(b, m) {
    document.body.appendChild(m); b.setAttribute("aria-expanded", "true"); menu = { m: m, b: b }; place(); (m.querySelector("[aria-checked=true]") || m.querySelector("a,button")).focus({ focusVisible: false, preventScroll: true });
    m.addEventListener("keydown", function (e) { var L = [].slice.call(m.querySelectorAll("a,button")), i = L.indexOf(document.activeElement), on = /^Arrow(Down|Right)$/.test(e.key); if (/^Arrow/.test(e.key)) { e.preventDefault(); (m.classList.contains("hm-pad") && /Up|Down/.test(e.key) ? beside(L, L[i], on) : L[(i + (on ? 1 : -1) + L.length) % L.length]).focus(); } if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); shut(); b.focus(); } });
  }
  document.addEventListener("pointerdown", function (e) { if (menu && !menu.m.contains(e.target) && !menu.b.contains(e.target)) shut(); });
  document.querySelector(".hm-page").addEventListener("scroll", place); addEventListener("resize", shut);

  /* ---------- making, changing, deleting ---------- */
  function dialog(title, body, yes, done) {
    var d = el("dialog", "dlg pj-dlg"), f = el("form"), act = el("div", "pj-act"), no = el("button", "btn", "Cancel"), ok = el("button", "btn primary", yes); no.type = "button"; ok.type = "submit"; d.setAttribute("aria-label", title);
    f.appendChild(el("h2", "", title)); body.forEach(function (x) { f.appendChild(x); }); act.appendChild(no); act.appendChild(ok); f.appendChild(act); d.appendChild(f); document.body.appendChild(d);
    no.addEventListener("click", function () { d.close(); }); d.addEventListener("pointerdown", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { d.remove(); });
    f.addEventListener("submit", function (e) { e.preventDefault(); if (done() !== false) d.close(); }); d.showModal(); return d;
  }
  function recolor(p, c) { if (!p.id) { if (!jset(HK, { n: p.n, c: c, g: p.g || undefined })) return; } else { var F = folders(); F.forEach(function (f) { if (f.id === p.id) f.c = c; }); if (!jset(FK, F)) return; } paint(); }
  function rename(p, b) { name({ p: p, sky: inSky(b) }, p.n, function (n) { if (!p.id) return jset(HK, { n: n, c: p.c, g: p.g || undefined }); var F = folders(); F.forEach(function (f) { if (f.id === p.id) f.n = n; }); return jset(FK, F); }); }
  function make(into) {
    var name = field("Project name"), col = el("fieldset", "pj-col"), used = all().map(function (x) { return x.c; }), c = COL.filter(function (x) { return used.indexOf(x) < 0; })[0] || COL[used.length % COL.length];
    col.setAttribute("aria-label", "Colour");
    COL.forEach(function (x, i) { var r = el("input"); r.type = "radio"; r.name = "c"; r.value = x; r.checked = x === c; r.style.setProperty("--c", x); r.setAttribute("aria-label", NAMES[i]); r.addEventListener("change", function () { c = x; }); col.appendChild(r); });
    dialog("New project", [name, col], "Create", function () {
      var n = name.value.replace(/\s+/g, " ").trim(); if (!n) { name.focus(); return false; }
      var F = folders(), p = { id: uid(), n: n, c: c, parent: "", p: 1, g: (typeof into === "string" ? into : inG) || undefined, t: Date.now() }; F.push(p);
      if (!jset(FK, F)) return false; location.href = "notes?project=" + p.id;
    }); name.focus();
  }
  function ask(p) {
    if (!p.notes.length && !p.files) return drop(p);
    dialog("Delete \u201c" + p.n + "\u201d?", [el("p", "", [p.notes.length ? plural(p.notes.length, "note") : "", p.files ? plural(p.files, "file") : ""].filter(Boolean).join(" and ") + (p.notes.length + p.files === 1 ? " goes" : " go") + " to the trash for 30 days.")], "Delete", function () { drop(p); });
  }
  function bin(ids, t) { FILES.forEach(function (f) { if (ids.indexOf(f.id) >= 0) f.trashed = t; }); ids.forEach(function (id) { HubFiles.meta(id, { trashed: t }).catch(function () {}); }); }
  function drop(p) {
    var F = folders(), of = finder(F), now = Date.now(), gone = F.filter(function (f) { return of(f.id) === p.id; }), ns = notes().filter(function (n) { return of(n.folder) === p.id; }).map(function (n) { return n.id; }), fs = FILES.filter(function (f) { return !f.trashed && !f.att && of(f.folder) === p.id; }).map(function (f) { return f.id; });
    var mark = function (t) { ns.forEach(function (id) { var n = jget(PFX + id, null); if (n) { n.trashed = t; jset(PFX + id, n); } }); bin(fs, t); };
    mark(now); jset(FK, F.filter(function (f) { return gone.indexOf(f) < 0; })); paint();
    toast("\u201c" + p.n + "\u201d deleted", function () { var G = folders(); jset(FK, G.concat(gone.filter(function (f) { return !G.some(function (x) { return x.id === f.id; }); }))); mark(0); paint(); });
  }
  var tt = 0;
  function toast(msg, undo, label) { var t = document.getElementById("toast"); t.replaceChildren(el("span", "", msg)); if (undo) { var b = el("button", "", label || "Undo"); b.type = "button"; b.addEventListener("click", function () { t.hidden = true; undo(); }); t.appendChild(b); } t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, undo ? 9000 : 4000); }

  /* ---------- changed in another tab, or on another device ---------- */
  var later = 0, mine = function (k) { return !k || k === FK || k === HK || k === GK || k === SK || k.indexOf(PFX) === 0; };
  function soon() { clearTimeout(later); later = setTimeout(paint, 120); }
  addEventListener("storage", function (e) { if (mine(e.key)) soon(); });
  if (window.StudyHubSync) StudyHubSync.hook = { before: function () {}, after: function (keys) { if (keys.some(mine)) soon(); return []; } };
  addEventListener("pageshow", function (e) { if (e.persisted) { paint(); loadFiles(); } });
  setInterval(function () { if (!document.hidden && !menu && !drag && !naming && !document.querySelector("dialog[open]")) paint(); }, 60e3);
  setTimeout(shared, 0); addEventListener("hub-first", shared); document.addEventListener("visibilitychange", function () { if (!document.hidden) shared(); });
  route(); loadFiles().then(function () { setTimeout(HubFiles.sync, 1500); });
  document.querySelectorAll(".hm-big b").forEach(function (b) { KeyBend(b); });
})();
