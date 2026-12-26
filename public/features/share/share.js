/* The page behind a share link (/s/<id>): someone's note, to read or, if its owner allows it, to edit together (share-edit.js).
   The note comes from /api/share as it was last saved and goes through NoteClean before it is shown; the server also lets only this
   site's own script files run here. Changes arrive by themselves (note-live.js).
   Reading tools: the reader's toolbar (share-read.js), find, Spacebar's own tools such as Present and Pets (share-tools.js), Save as PDF, and a
   copy for your own Spacebar.
   The admin panel opens the same page (/admin/note?user=&id=) to show a user's note. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, id = location.pathname.split("/").pop(), inner = window.top !== window.self && id.indexOf(".") > 0, adm = location.pathname === "/admin/note", root = document.documentElement;
  var ed = $("#ed"), note = null, code = null, cols = null, insts = [], editor = null, reader = null, wide = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var P = {
    find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', page: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8h2A3 3 0 0 0 20.5 12c0-4.8-3.8-8.5-8.5-8.5z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/>',
    more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    pdf: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', print: '<path d="M7 8V3.5h10V8M7 17H4.5v-7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7H17"/><path d="M7 14h10v6.5H7z"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
    present: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M12 16v4M8.5 20h7M10.5 8l4 2.3-4 2.3z"/>', timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', music: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>', pet: '<circle cx="6" cy="11" r="1.8"/><circle cx="10" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18.5" cy="11" r="1.8"/><path d="M12.2 11.5c-2.700 0-5 3-5 5.200 0 1.700 1.300 2.5 2.600 2.300 1.600-.3 3.200-.3 4.800 0 1.300.2 2.600-.6 2.600-2.300 0-2.200-2.300-5.200-5-5.200z"/>', scene: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="15.5" cy="9.5" r="1.7"/><path d="M3.5 16l5-5 4.5 4.5 2.5-2 5 4"/>', calc: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    keep: '<path d="M6 4h12v16.5l-6-4.5-6 4.5z"/>', link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    file: '<path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 3v4.5h4.5"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + "</svg>"; }
  function toast(t, stay) { all(".toast").forEach(function (x) { x.remove(); }); var d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.innerHTML = (stay ? '<i class="spin"></i>' : "") + "<span></span>"; d.lastChild.textContent = t; document.body.appendChild(d); if (!stay) setTimeout(function () { d.remove(); }, 2600); return { set: function (x) { d.lastChild.textContent = x; }, done: function (x) { d.remove(); if (x) toast(x); } }; }
  /* again: what to do when trying once more can help */
  function gone(t, p, again) { $("#title").hidden = true; $("#when").textContent = ""; $(".tools").hidden = true; ed.removeAttribute("aria-busy"); ed.replaceChildren(HubStates.error({ icon: again ? "offline" : "empty", title: t, text: p, go: again ? ["Try again", again] : adm ? null : ["Go to Spacebar", function () { window.top.location.href = "/"; }] })); }

  /* ================================================================ how the page looks to this reader */
  var L = Object.assign({ f: "inter", s: 17, h: 1.7, w: 800, t: "" }, get("share-look", {}));
  var THEMES = [["light", "Light", "#ffffff", "#1d1d1f"], ["sepia", "Sepia", "#f6eedd", "#40352a"], ["dark", "Dark", "#0b0b0c", "#f5f5f7"], ["dusk", "Dusk", "#1f2430", "#dde3ee"]];
  function look() {
    var t = L.t || root.getAttribute("data-theme") || "light", dark = t === "dark" || t === "dusk", was = root.getAttribute("data-theme"); root.setAttribute("data-theme", dark ? "dark" : "light"); root.setAttribute("data-look", t);
    var f = NoteFonts.of(L.f), m = $("#paper"); NoteFonts.load(f).then(function () { if (window.HubLive) HubLive.redraw(); }); m.style.setProperty("--rf", f.stack); m.style.setProperty("--rs", L.s + "px"); m.style.setProperty("--rh", L.h); m.style.setProperty("--rl", L.ls ? L.ls / 1000 + "em" : "normal"); m.style.setProperty("--rw", L.full ? "100vw" : L.w + "px"); m.style.setProperty("--ra", L.a || "left"); m.classList.toggle("al", !!L.a && L.a !== "left"); m.style.zoom = L.z && L.z !== 1 ? L.z : ""; m.style.setProperty("--pz", L.z || 1);
    if (was !== root.getAttribute("data-theme")) all(".emb.dg[data-src]").forEach(function (x) { HubDiagram.draw($(":scope>.emb-body", x) || x, x.getAttribute("data-src")); });
    if (cols) cols();
  }
  function setLook(k, v) { if (k === "w") L.full = false; L[k] = v; put("share-look", L); look(); }
  /* Ctrl/Cmd + and - make the note bigger or smaller, Ctrl/Cmd 0 puts it back; the lines being read stay where they are */
  var ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  function zoom(d, quiet) {
    var z = L.z || 1, nz = !d ? 1 : d > 0 ? ZOOMS.filter(function (v) { return v > z + 0.001; })[0] || 2 : ZOOMS.filter(function (v) { return v < z - 0.001; }).pop() || 0.5, at = scrollY > 0 ? [].filter.call(ed.children, function (x) { return x.getBoundingClientRect().bottom > 120; })[0] : null, y = at && at.getBoundingClientRect().top;
    setLook("z", nz); if (at) scrollBy({ top: at.getBoundingClientRect().top - y, behavior: "instant" }); if (window.HubLive) HubLive.redraw(); if (!quiet) toast("Zoom " + Math.round(nz * 100) + "%");
  }
  addEventListener("keydown", function (e) {
    var k = e.key, d = k === "=" || k === "+" ? 1 : k === "-" || k === "_" ? -1 : k === "0" ? 0 : null; if (d === null || !(e.metaKey || e.ctrlKey) || e.altKey || !note || document.querySelector(".emb.full,dialog[open],.ps")) return;
    e.preventDefault(); e.stopPropagation(); zoom(d);
  }, true);

  /* ================================================================ the note */
  function shareUrl(f) { return "/api/share?id=" + encodeURIComponent(id) + "&file=" + encodeURIComponent(f); }
  /* makes some blocks of the note come alive: pictures, videos, canvases, equations, code */
  function dress(blocks) {
    var find = function (q) { return blocks.reduce(function (o, b) { return o.concat(b.matches(q) ? [b] : [], all(q, b)); }, []); };
    find("a[href^=http]").forEach(function (a) { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    find(".emb").forEach(function (x) {
      if (x._src) return; x._src = x.outerHTML; x.contentEditable = "false"; var k = x.getAttribute("data-kind"), f = x.getAttribute("data-file");
      if (k === "yt") { x.className = "emb dg"; x.style.overflow = "hidden"; x.appendChild(HubPlayer.ytFrame(x.getAttribute("data-id"), x.getAttribute("data-t"))); }
      else if (k === "diagram") { x.classList.add("dg"); var dg = x; if (note.edit) { dg = document.createElement("div"); dg.className = "emb-body dg"; x.appendChild(dg); } HubDiagram.draw(dg, x.getAttribute("data-src")); }
      else if (k === "board") board(x, note.boards && Object.prototype.hasOwnProperty.call(note.boards, x.getAttribute("data-board")) ? note.boards[x.getAttribute("data-board")] : null);
      else if (note.files.indexOf(f) >= 0 && note.edit) { /* the way Spacebar has them, for its picture tools */
        var pi = document.createElement("img"), pb = document.createElement("div"), wr = document.createElement("div"), w = parseInt(x.getAttribute("data-pw"), 10); x.classList.add("emb-img"); pb.className = "emb-body"; wr.className = "ei-wrap"; pi.alt = ""; pi.draggable = true; pi.src = shareUrl(f); NoteClean.look(pi, x); if (w) { wr.style.width = w + "%"; x.style.setProperty("--pw", w + "%"); } wr.appendChild(pi); pb.appendChild(wr); x.appendChild(pb);
      }
      else if (note.files.indexOf(f) >= 0) { var im = document.createElement("img"), pw = parseInt(x.getAttribute("data-pw"), 10); im.alt = ""; im.loading = "lazy"; im.src = shareUrl(f); NoteClean.look(im, x); if (pw) im.style.width = x.hasAttribute("data-wrap") ? "100%" : pw + "%"; if (pw && x.hasAttribute("data-wrap")) x.style.width = pw + "%"; x.appendChild(im); }
      else { x.className = "emb fc"; x.innerHTML = svg("file"); x.append("A file that stays on the writer\u2019s own device"); }
      if (editor) editor.deck(x);
    });
    find(".math").forEach(function (m) { HubMath.draw(m); if (editor) HubMath.pad(m); });
    find("table").forEach(NoteTable.fit); find("[data-font]").forEach(function (x) { NoteFonts.load(NoteFonts.of(x.getAttribute("data-font"))); });
    find(".pics").forEach(function (r) { if (r.hasAttribute("data-pw")) { r.style.width = parseInt(r.getAttribute("data-pw"), 10) + "%"; r.style.marginLeft = r.style.marginRight = "auto"; } [].forEach.call(r.children, function (u) { var im = u.tagName === "IMG" ? u : u.querySelector("img"); if (!im) return; var set = function () { var ra = +u.getAttribute("data-ra"); if (im.naturalWidth) u.style.setProperty("--ar", (ra ? 100 / ra : im.naturalWidth / im.naturalHeight).toFixed(3)); }; im.loading = "eager"; if (im.complete) set(); else im.addEventListener("load", set); }); });
    if (!code) code = HubCode.attach({ ed: function () { return ed; }, paper: $("#paper"), readOnly: !note.edit, onLang: function () { if (editor) editor.touch(); }, toast: toast }); code.refresh();
    if (!cols) cols = NoteCols.watch(ed); cols();
  }
  /* a block as it is saved: what dress() added is taken off again */
  function form(x) {
    var c = document.createElement("div"), live = x.classList.contains("emb") ? [x] : all(".emb", x); c.appendChild(x.cloneNode(true));
    all(".emb", c).filter(function (e) { return !e.parentNode.closest(".emb"); }).forEach(function (e, i) { var t = document.createElement("div"); t.innerHTML = live[i] && live[i]._src || ""; var b = t.firstElementChild;
      if (b && note.edit) { [].slice.call(b.attributes).forEach(function (a) { if (/^data-/.test(a.name)) b.removeAttribute(a.name); }); [].forEach.call(live[i].attributes, function (a) { if (/^data-/.test(a.name)) b.setAttribute(a.name, a.value); }); } /* its size and place may have changed */
      e.replaceWith.apply(e, [].slice.call(t.childNodes)); });
    HubMath.undraw(c); return NoteClean.clean(c.innerHTML, true);
  }
  function whole() { return [].map.call(ed.children, form).join(""); }
  function heads(n) {
    var t = n.title.trim() || "Untitled", h = $("#title"); document.title = t + " \u00b7 Spacebar"; if (h.textContent !== (editor ? n.title : t) && document.activeElement !== h) h.textContent = editor ? n.title : t; h.hidden = false;
    $("#when").textContent = n.updated ? "Last edited " + new Date(n.updated).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "";
  }
  function show(n) {
    var old = note; note = n; heads(n); if (reader) reader.off();
    if (!old) { insts.forEach(function (i) { i.destroy(); }); insts = []; ed.innerHTML = NoteClean.clean(n.html, true) || (n.edit ? "<p><br></p>" : ""); ed.removeAttribute("aria-busy"); dress([].slice.call(ed.children)); if (!ed.firstChild) ed.appendChild(HubStates.empty({ title: "This note is empty" })); }
    else {
      if ($(".hs", ed)) ed.replaceChildren();
      all('.emb[data-kind="board"]', ed).forEach(function (x) { var k = x.getAttribute("data-board"); if (JSON.stringify((old.boards || {})[k]) !== JSON.stringify((n.boards || {})[k]) && !x.classList.contains("full")) { var t = document.createElement("div"); t.innerHTML = x._src; x.replaceWith(t.firstChild); } });
      all('.emb[data-kind="file"]', ed).forEach(function (x) { if (n.files.indexOf(x.getAttribute("data-file")) >= 0 && !$("img", x)) { var t = document.createElement("div"); t.innerHTML = x._src; x.replaceWith(t.firstChild); } });
      NoteMerge.patch(ed, n.html, { key: form, draw: dress }); dress([].slice.call(ed.children).filter(function (x) { return x.matches(".emb") ? !x._src : all(".emb", x).some(function (e) { return !e._src; }); }));
    }
    if (reader) reader.on();
  }
  function board(x, doc) {
    var edit = !!note.edit, bid = x.getAttribute("data-board"); x.classList.add("bd"); if (!edit && (!doc || !Array.isArray(doc.items))) { x.className = "emb fc"; x.textContent = "An empty canvas"; return; }
    var host = document.createElement("div"); host.style.cssText = "position:absolute;inset:0"; x.appendChild(host);
    var inst = NoteCanvas.mount(host, doc, { embedded: true, preview: true, readOnly: !edit, toast: toast, onChange: function (d) { if (editor) editor.draw(bid, d); } }), size = function () { var r = inst.ratio(); if (r || edit) x.style.height = (r ? Math.max(140, Math.min(760, Math.round(x.clientWidth * r))) : 170) + "px"; }; insts.push(inst); size();
    var key = function (e) { if (e.key === "Escape" && !(edit && inst.busy())) x._full(false); };
    x._full = function (on) {
      x.classList.toggle("full", on); inst.preview(!on); if (on && edit) inst.focus(); document[on ? "addEventListener" : "removeEventListener"]("keydown", key, true); var b = $(".big", x); if (b) b.remove(); if (!on && edit) size(); if (edit) { b = $("[data-emb=full]", x); if (b) { b.setAttribute("aria-label", on ? "Close" : "Open to edit"); b.setAttribute("data-tip", on ? "Close" : "Open to edit"); } return; }
      if (on) { b = document.createElement("button"); b.className = "big"; b.type = "button"; b.textContent = "Close"; x.appendChild(b); }
    };
    x.addEventListener("click", function (e) { if (e.target.closest(".big")) return x._full(false); if (!x.classList.contains("full") && !e.target.closest(".emb-bar")) x._full(true); });
  }
  /* a lesson or a canvas: share-wide.js shows it, over the whole page */
  function big(n) {
    if (note) return; note = n; heads(n); var s = document.createElement("script"); s.src = "/features/share/share-wide.js"; s.onerror = function () { note = null; gone("It couldn\u2019t be opened", "Check your connection.", start); };
    s.onload = function () {
      if (!n.edit && !adm) $(".ro").textContent = "Read only"; if (!adm) { $(".tools").hidden = false; ShareTools.wake(); }
      ShareWide.show(n, { id: id, toast: toast, fetchNote: fetchNote, slot: $(".ro"), name: function (t) { heads(note = Object.assign({}, note, { title: t })); } }).then(function (w) { wide = w; if (!adm) HubLive.open({ share: id, on: function (m) { if (m.t === "link") return recheck(); if (wide.heard) return wide.heard(m, hello); if (m.t === "lesson" || (m.t === "note" && m.by !== HubLive.id) || (m.t === "hello" && hello++)) wide.pull ? wide.pull() : later(); } }); }).catch(s.onerror);
    }; document.head.appendChild(s);
  }
  function part(src, then) { var s = document.createElement("script"); s.src = src; s.onload = then; s.onerror = function () { gone("It couldn\u2019t be opened", "Check your connection.", start); }; document.head.appendChild(s); }
  /* the owner changed who may do what: only when that is about me does the page start again */
  function recheck() { fetchNote().then(function (r) { if (!r.ok) return r.status === 429 ? null : location.reload(); return r.json().then(function (n) { if (note && !!n.edit !== !!note.edit) location.reload(); }); }).catch(function () {}); }
  function fetchNote() { return fetch(adm ? "/api/admin/note" + location.search : "/api/share?id=" + encodeURIComponent(id), { cache: "no-store" }); }
  function load(quiet) {
    if (adm) root.classList.add("adm"); else if (!/^[\w-]{16,40}(\.[a-z0-9]{4,40})?$/i.test(id)) return gone("This link isn\u2019t complete", "Check that you copied all of it.");
    /* one thing out of a shared project is shown inside that project (share-project.js), which has this page in a frame */
    if (!inner && id.indexOf(".") > 0) return location.replace("/s/" + id.split(".")[0] + "#" + id.split(".")[1]);
    if (!adm && !inner && /[?&]ask=/.test(location.search) && !quiet) return part("/features/share/share-ask.js", function () { ShareAsk.answer(new URLSearchParams(location.search).get("ask")); });
    fetchNote().then(function (r) {
      if (r.status === 403 && !adm) { if (quiet || inner) return (inner ? window.top : window).location.reload(); return r.json().then(function (j) { part("/features/share/share-ask.js", function () { ShareAsk.show(id, j); }); }); }
      if (adm && !r.ok) return gone(r.status === 401 ? "Sign in again" : r.status === 404 ? "This note is gone" : r.status === 429 ? "Too many requests" : "The note couldn\u2019t be opened", "", r.status === 401 || r.status === 404 ? null : start);
      if (r.status === 404) return gone("This note isn\u2019t shared any more", "The person who shared it turned the link off or deleted the note.");
      if (r.status === 429 && !quiet) return gone("Too many people at once", "Wait a minute, then try again.", start);
      if (!r.ok) throw 0;
      return r.json().then(function (n) {
        if (wide) return wide.take(n); if (note && quiet && n.rev === note.rev && n.updated === note.updated) return; if (editor) return editor.take(n); if (n.kind === "project") return part("/features/share/share-project.js", function () { ShareProject.open(id); });
        if (n.kind === "file" || n.kind === "deck") return part("/features/share/share-file.js", function () { note = n; heads(n); ed.removeAttribute("aria-busy"); if (!adm) { $(".tools").hidden = false; $('[data-tool="find"]').hidden = true; wide = { take: function () {} }; } ShareFile.show(n, ed, id); HubLive.open({ share: id, on: function (m) { if (m.t === "link") recheck(); if (n.kind === "deck" && m.t === "note") location.reload(); } }); });
        if (n.kind === "lesson" || n.kind === "canvas" || n.kind === "tasks") return big(n);
        show(n); if (quiet) return; if (adm) return; $(".tools").hidden = false; ShareTools.note = slides; ShareTools.wake();
        if (n.edit) editor = ShareEdit.start({ id: id, ed: ed, title: $("#title"), note: function () { return note; }, set: function (x) { note = Object.assign({}, note, x); heads(note); }, show: show, whole: whole, dress: dress, toast: toast, svg: svg, esc: esc, fetchNote: fetchNote, close: shut, url: shareUrl, look: function () { return L; }, setLook: setLook, name: $(".ro") });
        else { $(".ro").textContent = "Read only"; reader = ShareRead.start({ id: id, ed: ed, toast: toast, clip: clip, pop: pop, close: shut, look: function () { return L; }, setLook: setLook, openLook: openLook, strip: strip, span: span, after: function () { if (code) code.refresh(); if (!fb.hidden) run(true); } }); }
        HubLive.open({ share: id, on: function (m) { if (m.t === "link") return recheck(); if (m.t === "note" && m.by !== HubLive.id) later(); if (m.t === "who" && editor) editor.who(m.list); if (m.t === "hello" && hello++) later(); } });
      });
    }).catch(function () { if (!quiet) gone("The note couldn\u2019t be opened", "Check your connection.", start); });
  }
  function start() { ed.setAttribute("aria-busy", "true"); ed.replaceChildren(HubStates.skeleton("page")); load(); }
  var lt = 0, hello = 0; function later() { if (editor) return editor.pull(); if (!lt) lt = setTimeout(function () { lt = 0; if (!$(".emb.full")) load(true); }, 1500); }

  /* ================================================================ tools */
  var popEl = null;
  function shut() { if (popEl) { popEl.remove(); popEl = null; all(".tools [aria-expanded=true],.ebar [aria-expanded=true]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); }); } }
  function pop(btn, cls, html) {
    var was = popEl && popEl._b === btn; shut(); if (was) return null; popEl = document.createElement("div"); popEl.className = "pop " + cls; popEl._b = btn; popEl.innerHTML = html; document.body.appendChild(popEl); btn.setAttribute("aria-expanded", "true"); place(btn); return popEl;
  }
  function place(btn) {
    if (!popEl) return; var r = btn.getBoundingClientRect(), w = popEl.offsetWidth; popEl.style.top = r.bottom + 8 + "px"; popEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, btn.closest(".ebar") ? r.left : r.right - w)) + "px"; popEl.style.maxHeight = innerHeight - r.bottom - 20 + "px";
  }
  document.addEventListener("pointerdown", function (e) { if (popEl && !popEl.contains(e.target) && !popEl._b.contains(e.target)) shut(); }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { shut(); if (!$("#sfind").hidden) findOff(); } if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "f" && note) { e.preventDefault(); findOn(); } });

  /* parts: "t" page colours, "s" size, "hw" spacing and width, "f" typefaces; all of them when it isn't said */
  function openLook(b, parts, done) {
    parts = parts || "tshwf"; var p = pop(b, "pop-look" + (parts.length < 3 ? " one" : ""), "<i></i>"); if (!p) return; var W = function (k, h) { return parts.indexOf(k) < 0 ? "" : h; }; var G = [], F = NoteFonts.list; F.forEach(function (f) { if (G.indexOf(f.g) < 0) G.push(f.g); });
    var step = function (k, l, v) { return '<div class="st"><span>' + l + '</span><button type="button" data-k="' + k + '" data-d="-1" aria-label="' + l + ' down">\u2212</button><b data-v="' + k + '">' + v + '</b><button type="button" data-k="' + k + '" data-d="1" aria-label="' + l + ' up">+</button></div>'; };
    p.innerHTML = W("t", '<div class="thm" role="radiogroup" aria-label="Colours">' + THEMES.map(function (t) { return '<button type="button" role="radio" data-t="' + t[0] + '" style="background:' + t[2] + ";color:" + t[3] + '" aria-label="' + t[1] + '" title="' + t[1] + '">Aa</button>'; }).join("") + "</div>") + W("s", step("s", "Size", "")) + W("h", step("h", "Spacing", "")) + W("w", step("w", "Width", "")) + W("f", '<div class="fl" role="listbox" aria-label="Typeface">' + G.map(function (g) { return "<h4>" + g + "</h4>" + F.filter(function (f) { return f.g === g; }).map(function (f) { return '<button type="button" role="option" data-f="' + f.v + '" style="font-family:' + esc(f.stack) + '">' + esc(f.l) + "</button>"; }).join(""); }).join("") + "</div>"); place(b);
    var S = { s: [13, 26, 1, function (v) { return v; }], h: [1.3, 2.3, 0.1, function (v) { return (+v).toFixed(1); }], w: [560, 1200, 80, function (v) { return Math.round((v - 560) / 80) + 1; }] };
    var paint = function () { var t = root.getAttribute("data-look"); all("[data-t]", p).forEach(function (x) { x.setAttribute("aria-checked", x.dataset.t === t); }); all("[data-f]", p).forEach(function (x) { x.setAttribute("aria-selected", x.dataset.f === L.f); }); all("[data-v]", p).forEach(function (x) { x.textContent = S[x.dataset.v][3](L[x.dataset.v]); }); };
    p.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; if (x.dataset.t) setLook("t", x.dataset.t); if (x.dataset.f) setLook("f", x.dataset.f); if (x.dataset.k) { var k = S[x.dataset.k]; setLook(x.dataset.k, Math.max(k[0], Math.min(k[1], Math.round((L[x.dataset.k] + k[2] * x.dataset.d) * 100) / 100))); } paint(); if (done) done(); }); paint(); if (parts.indexOf("f") < 0) return;
    /* each name is shown in its own letters, fetched when it scrolls into view */
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); NoteFonts.load(NoteFonts.of(x.target.dataset.f)); } }); }, { root: $(".fl", p) }); all("[data-f]", p).forEach(function (x) { io.observe(x); }); var on = $("[aria-selected=true]", p); if (on) $(".fl", p).scrollTop = on.offsetTop - 80;
  }
  function openMore(b) {
    var p = pop(b, "pop-menu", '<div class="apps">' + ShareTools.list.filter(function (x) { return !wide || x[0] !== "present"; }).map(function (x) { return '<button type="button" data-a="' + x[0] + '">' + svg(x[0]) + x[1] + "</button>"; }).join("") + '</div>' + (wide ? "" : '<div class="zm"><span>Zoom</span><button type="button" data-z="-1" aria-label="Zoom out">\u2212</button><button type="button" data-z="0" aria-label="Back to 100%"></button><button type="button" data-z="1" aria-label="Zoom in">+</button></div>') + (editor ? [["wide", "Full width"], ["page", "Page colours"]] : []).concat([["keep", "Save to my Spacebar"], ["pdf", "Save as PDF"], ["print", "Print"], ["copy", "Copy the text"], ["link", "Copy the link"]].filter(function (x) { return !wide || x[0] === "keep" || x[0] === "link"; })).concat(document.fullscreenEnabled ? [["full", "Full screen"]] : []).map(function (x) { return '<button type="button" data-a="' + x[0] + '">' + svg(x[0]) + x[1] + "</button>"; }).join("")); if (!p) return; var pz = function () { if (wide) return; $("[data-z=\"0\"]", p).textContent = Math.round((L.z || 1) * 100) + "%"; }; pz(); if (editor) { var wd = $("[data-a=wide]", p); wd.setAttribute("aria-pressed", !!L.full); editor.extra(p); }
    p.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; if (x.dataset.z) { zoom(+x.dataset.z, true); return pz(); } var a = x.dataset.a; shut(); if (x.closest(".apps")) return tool(a, b); if (a === "wide") setLook("full", !L.full); if (a === "page") openLook(b, "t"); if (a === "full") { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(function () {}); } if (a === "keep") keep(); if (a === "pdf") pdf(); if (a === "print") print(); if (a === "copy") clip(($("#title").textContent + "\n\n" + ed.innerText).trim(), "Copied"); if (a === "link") clip(location.href, "Link copied"); });
  }
  function tool(k, b) { ShareTools.open(k, b).catch(function (e) { if (e) console.error(e); toast("That couldn\u2019t be opened. Check your connection."); }); }
  /* the note as slides (present.js), with this reader's own choices */
  function slides() {
    var c = ed.cloneNode(true), live = all(".emb", ed), K = "share-pr-" + id; all(".emb", c).forEach(function (x, i) { var l = live[i], cv = l && $("canvas", l), g = l && $("svg", l), im = l && $("img", l), k = x.getAttribute("data-kind"), o; if (k === "board" && cv) { o = new Image(); try { o.src = cv.toDataURL("image/png"); } catch (e) {} } else if (k === "diagram" && g) { o = document.createElement("div"); o.className = "dg"; o.appendChild(g.cloneNode(true)); } else if (k === "yt") o = HubPlayer.ytFrame(x.getAttribute("data-id"), x.getAttribute("data-t")); else if (im) { o = new Image(); o.src = im.src; if (x.style.getPropertyValue("--ar")) o.style.setProperty("--ar", x.style.getPropertyValue("--ar")); } if (o) x.replaceWith(o); else x.remove(); });
    all("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); }); all("img", c).forEach(function (x) { if (!x.closest(".pics")) x.style.width = ""; x.removeAttribute("loading"); x.removeAttribute("data-w"); x.removeAttribute("data-wrap"); });
    return { title: $("#title").textContent.trim() || "Untitled", by: "", date: new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }), root: c, pr: get(K, {}), savePr: function (q) { put(K, q); }, notes: {}, save: function () {}, langOf: HubCode.langOf, onEnd: function () { if (code) code.refresh(); } };
  }
  function clip(t, ok) { navigator.clipboard ? navigator.clipboard.writeText(t).then(function () { toast(ok); }, function () { toast("Couldn\u2019t copy"); }) : toast("Couldn\u2019t copy"); }
  function keep() {
    var b = toast("Saving a copy\u2026", true); fetch("/api/share?copy=" + encodeURIComponent(id), { method: "POST" }).then(function (r) { if (r.status === 401) { b.done(); (inner ? window.top : window).location.href = "/login?next=" + encodeURIComponent(inner ? "/s/" + id.replace(".", "#") : location.pathname); return; } if (!r.ok) throw 0; b.done("Saved to your Spacebar"); }).catch(function () { b.done("That didn\u2019t work. Try again in a moment."); });
  }
  function pdf() {
    var b = toast("Making the PDF\u2026", true), t = $("#title").textContent.trim() || "Untitled", f = NoteFonts.of(L.f), fr = document.createElement("iframe"), c = ed.cloneNode(true), live = all(".emb", ed), base = location.origin; fr.setAttribute("aria-hidden", "true"); fr.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1100px;border:0";
    all(".emb", c).forEach(function (x, i) { var cv = live[i] && $("canvas", live[i]); if (cv) { var im = new Image(); try { im.src = cv.toDataURL("image/png"); } catch (e) {} im.style.width = "100%"; x.replaceWith(im); } else if (x.getAttribute("data-kind") === "yt") { var p = document.createElement("p"); p.className = "fc"; p.textContent = "Video: https://www.youtube.com/watch?v=" + x.getAttribute("data-id"); x.replaceWith(p); } else all("img", x).forEach(function (m) { m.loading = "eager"; }); });
    all("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); }); var fonts = [f].concat(all("[data-font]", c).map(function (x) { return NoteFonts.of(x.getAttribute("data-font")); })).filter(function (x, i, a) { return a.indexOf(x) === i; });
    fr.srcdoc = '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8">' + ["/features/share/share.css", "/features/notes/note-extra.css", "/viewers/katex/katex.min.css"].map(function (h) { return '<link rel="stylesheet" href="' + esc(base + h) + '">'; }).join("") + fonts.map(function (x) { return '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + esc(x.css) + '&display=swap">'; }).join("") +
      "<style>html,body{background:#fff}main{max-width:none;padding:0 60px}.ed{font-family:" + f.stack + ";font-size:" + L.s * 0.8 + "px;line-height:" + L.h + "}h1#title{font-family:" + f.stack + ";font-size:26px;margin-bottom:18px}.math{display:inline-block}.math[data-block]{display:block;text-align:center}.ed pre{white-space:pre-wrap;font-size:11.5px}.ed table{display:table}" + NoteFonts.css() + '</style></head><body><main><h1 id="title">' + esc(t) + '</h1><article class="ed">' + c.innerHTML + "</article></main></body></html>";
    fr.addEventListener("load", function () {
      var d = fr.contentDocument, wait = all("img", d).map(function (im) { return im.complete ? null : new Promise(function (ok) { im.onload = im.onerror = ok; }); }); if (d.fonts) wait.push(d.fonts.ready); all(".cols", d).forEach(function (x) { x.removeAttribute("style"); });
      Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(function () { NoteCols.fit(d); return HubPdf.fromPage(d, { title: t, onStep: function (i, n) { b.set(n > 1 ? "Page " + Math.min(n, i + 1) + " of " + n : "Making the PDF\u2026"); } }); }).then(function (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (t.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 90) || "note") + ".pdf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); b.done("PDF saved"); }).catch(function (e) { console.error(e); b.done("The PDF couldn\u2019t be made. Use Print instead."); }).then(function () { fr.remove(); });
    }, { once: true }); document.body.appendChild(fr);
  }

  /* ---------- text on the page as one long string, and back to places in it ---------- */
  function strip() { var w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentElement.closest(".math,.emb,.cr-bar,.cr-out,button") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n, s = "", at = [], last = null; while ((n = w.nextNode())) { var b = n.parentElement.closest("p,li,h1,h2,h3,td,th,pre,blockquote,.callout"); if (last && b !== last) s += "\n"; last = b; at.push([s.length, n]); s += n.nodeValue; } return { s: s, at: at }; }
  function span(T, a, b) { var r = document.createRange(), i = 0, spot = function (p, end) { for (i = T.at.length - 1; i > 0 && (end ? T.at[i][0] >= p : T.at[i][0] > p); i--); return [T.at[i][1], Math.max(0, Math.min(p - T.at[i][0], T.at[i][1].nodeValue.length))]; }; if (!T.at.length) return null; var x = spot(a), y = spot(b, true); r.setStart(x[0], x[1]); r.setEnd(y[0], y[1]); return r; }
  var CH = window.CSS && CSS.highlights && window.Highlight;

  /* ---------- find ---------- */
  var fb = $("#sfind"), fi = $("#sfind input"), hits = [], hi = 0;
  function findOn() { fb.hidden = false; fi.focus(); fi.select(); run(); }
  function findOff() { fb.hidden = true; if (CH) { CSS.highlights.delete("sf"); CSS.highlights.delete("sf-on"); } }
  function run(still) { var q = fi.value.toLowerCase(), T = strip(), s = T.s.toLowerCase(), i = -1; hits = []; if (q) while ((i = s.indexOf(q, i + 1)) >= 0 && hits.length < 2000) hits.push(span(T, i, i + q.length)); if (!still) hi = 0; if (CH) { var H = new Highlight(); hits.forEach(function (r) { H.add(r); }); CSS.highlights.set("sf", H); } go(0, still); }
  function go(d, still) { var n = hits.length; $("#sfind span").textContent = fi.value ? (n ? 0 : "0") : ""; if (!n) { if (CH) CSS.highlights.delete("sf-on"); return; } hi = (hi + d + n) % n; $("#sfind span").textContent = hi + 1 + " / " + n; if (CH) { var H = new Highlight(hits[hi]); H.priority = 2; CSS.highlights.set("sf-on", H); } var b = hits[hi].getBoundingClientRect(); if (still) return; if (b.top < 80 || b.bottom > innerHeight - 40) window.scrollTo({ top: b.top + scrollY - innerHeight / 3 }); }
  fi.addEventListener("input", function () { run(); }); fi.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(e.shiftKey ? -1 : 1); } });
  fb.addEventListener("click", function (e) { var x = e.target.closest("[data-g]"); if (!x) return; if (x.dataset.g === "x") findOff(); else go(+x.dataset.g); });
  all("[data-i]").forEach(function (b) { b.innerHTML = svg(b.dataset.i) + b.innerHTML; });
  $(".tools").addEventListener("click", function (e) { var b = e.target.closest("[data-tool]"); if (!b || !note) return; ({ find: function () { fb.hidden ? findOn() : findOff(); }, more: openMore })[b.dataset.tool](b); });
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: NoteFonts.css() }));

  window.NotesFonts = { list: NoteFonts.list, of: NoteFonts.of, load: NoteFonts.load, lazy: function (box) { all("[data-fv]", box).forEach(function (x) { NoteFonts.load(NoteFonts.of(x.getAttribute("data-fv"))); }); } }; /* a canvas uses the same fonts */
  if (inner) root.classList.add("inner"); look(); start();
  document.addEventListener("visibilitychange", function () { if (!adm && !document.hidden && note && !$(".emb.full,.cr-out")) { if (wide && wide.pull) wide.pull(); else if (editor) editor.pull(); else load(true); } }); /* back on the page: show the newest version */
})();
