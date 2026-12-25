/* Lessons in Studio: a note of the kind "lesson" opens here instead of the page to write on. The lesson is kept by lesson-store.js and runs in a sealed
   frame (lesson-host.js); reading is the way it opens, Edit turns on lesson-edit.js inside the frame. New ones start blank, from a PDF (lesson-make.js),
   from a web page, or from a lesson file someone exported.
   LessonStudio.attach(ctx), then open(note), close(), start(), files(list), menu(note), history(note) */
(function () {
  "use strict";
  var X = null, now = null, S = window.LessonStore, $ = function (s, r) { return (r || document).querySelector(s); };
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  var text = function (h) { var d = document.createElement("textarea"); d.innerHTML = LessonFormat.bare(h); return d.value; };

  /* ================================================================ open */
  function open(n, box, o) {
    o = o || {}; close(); var room = el("div", "ls-room"); box.appendChild(room); var me = now = { id: n.id, box: room, edit: !!o.edit && !n.trashed, L: null, H: null, y: o.y || 0, wrote: 0 }; paint(); get(me, o.at);
  }
  function get(me, at) {
    var sk = HubStates.skeleton("page"); sk.classList.add("pad"); me.box.replaceChildren(sk);
    S.get(me.id).then(function (r) { if (now !== me) return; if (!r) return wait(me, at); me.L = r.lesson; show(me, at); }, function (e) { if (now === me) wait(me, at, e); });
  }
  function wait(me, at, e) {
    var off = navigator.onLine === false, o = off ? { text: "This lesson hasn\u2019t been opened on this device yet." } : e ? { title: "The lesson didn\u2019t load" } : { title: "This lesson isn\u2019t here yet", text: "The device it was written on hasn\u2019t sent it to your account yet." };
    me.box.replaceChildren(HubStates.problem(e, function () { if (now === me) get(me, at); }, o));
  }
  /* a download reports here: one line that stays until the file is ready */
  var job = null, jobText = ""; function told(t, busy) { if (t) jobText = t; if (busy && !job) job = X.busy(t || "Making the file"); else if (busy && t) job.set(null, t); else if (!busy && job) { job.done(jobText); job = null; } }
  function show(me, at) {
    /* being drawn again (Edit, Done, undo, a new version): the grey lines stand in until it is there */
    if (me.H && !me.box.querySelector(":scope>.hs-sk")) { var sk = HubStates.skeleton("page"); sk.classList.add("pad", "late"); me.box.appendChild(sk); }
    if (me.H) me.H.close(); me.listen = false; me.sel = 0; if (job) { job.done(""); job = null; } if (bar) bar.paint({ tool: "select", ink: "red", hl: "yellow", size: 1, style: "hl" }); var id = me.id, past = me.past; me.past = null; /* its undo steps, only over a redraw it asked for */
    me.H = LessonHost.open(me.box, { page: me.L.key || id, lesson: me.L, edit: me.edit, own: true, at: at, y: me.y, past: past, again: function () { if (now === me) show(me, at); }, pic: function (k) { return S.pic(id, k); }, file: function (f) { return "/api/lessons?id=" + encodeURIComponent(id) + "&att=" + encodeURIComponent(f); }, on: {
      shown: function () { if (now === me && me.turning) { me.turning = false; paint(); } },
      ann: function (s) { if (bar) bar.paint(s); }, listen: function (d) { me.listen = !!d.on; }, status: told, sel: function (n) { me.sel = n; X.picked(n); }, askAi: X.askAi, copy: X.copy,
      scroll: function (y) { me.y = y; }, map: X.map, trouble: function (w, m) { if (me.edit) X.toast((w === "code" ? "The lesson\u2019s code" : "A demo") + " has an error: " + m); },
      change: function (L) { me.L = L; me.wrote = Date.now(); keep(id, L); }, image: function (b) { return Promise.resolve(b).then(function (b) { if (!(b instanceof Blob) || !/^image\/(webp|jpeg|png|gif|svg\+xml)$/.test(b.type)) throw new Error("A picture can be webp, png, jpg, gif or svg."); if (b.size > 3e6) throw new Error("A picture can be up to 3 MB."); return S.addPic(id, b); }); },
      attach: function (f) { return X.file(id, f); },
      ask: function (d) { return post({ step: "edit", what: d.what, block: d.block, quiz: d.quiz, title: d.title, chapter: d.chapter }); },
      redraw: function (d) { me.past = d.past; me.L = d.lesson; me.y = +d.y || 0; me.wrote = 0; keep(id, me.L); show(me, d.at); }, stopped: function () { if (me.after) { var f = me.after; me.after = null; f(); } }, note: function (d) { X.toast(String(d.text || "").slice(0, 200)); } } });
  }
  function keep(id, L) { X.keep(id, { title: text(L.title), html: LessonFormat.words(L) }); return S.put(id, L).catch(function () { X.toast("Your browser wouldn\u2019t save that. It may be out of space."); }); }
  function close() { if (!now) return; var me = now; if (me.edit && me.H && !me.after) { me.H.do("stop"); var h = me.H; me.box.hidden = true; /* what was typed last is still on its way */ setTimeout(function () { h.close(); me.box.remove(); }, 400); } else { if (me.H) me.H.close(); me.box.remove(); } now = null; paint(); }
  /* Edit and Done: the same place in the lesson, with or without the tools */
  function edit(v) { var me = now; if (!me || !me.L || me.turning || me.edit === v) return; me.turning = true; clearTimeout(me.turnT); me.turnT = setTimeout(function () { if (me.turning) { me.turning = false; if (now === me) paint(); } }, 20000); paint(); var go = function () { if (now !== me) return; me.edit = v; show(me); paint(); }; if (v || !me.H) return go(); me.after = go; me.H.do("stop"); setTimeout(function () { if (me.after) { me.after = null; go(); } }, 600); }
  var btn = null; function paint() { if (!btn) return; btn.hidden = !now; if (now) { btn.innerHTML = X.ic(now.edit ? "tick" : "edit") + "<span>" + (now.edit ? "Done" : "Edit") + "</span>"; btn.setAttribute("aria-pressed", now.edit ? "true" : "false"); btn.disabled = !!now.turning; btn.toggleAttribute("aria-busy", !!now.turning); if (now.turning) btn.firstChild.outerHTML = '<i class="spin" aria-hidden="true"></i>'; } if (row) { row.hidden = !now || now.edit; if (bar) bar.fit(); } }
  /* the tools in the bar on top, and what goes in its ... menu */
  var row = null, bar = null; function run(w) { if (now && now.H && !now.edit) now.H.do(w); }
  /* Listen: a tile among the tools on top of that menu */
  function listen() { if (!now || now.edit || !now.H) return null; var on = now.listen; return ["speaker", on ? "Stop" : "Listen", function () { run({ k: "listen", v: !on }); }, on]; }
  function menu() {
    if (!now || now.edit || !now.H) return []; return (X.full ? [X.full()] : []).concat([null, "Download"], job ? [["x", "Cancel the download", function () { run({ k: "download", v: "stop" }); }]] : [["download", "PDF (.pdf)", function () { run({ k: "download", v: "pdf" }); }], ["image", "Pictures (.png)", function () { run({ k: "download", v: "png" }); }], ["copy", "Copy the text", function () { run({ k: "copy" }); }]]);
  }
  /* a newer version came from somewhere else. While someone is writing in it, it waits for a pause */
  function arrived(id, L) { if (!now || now.id !== id) return; var me = now, left = me.edit ? 5000 - (Date.now() - me.wrote) : 0; clearTimeout(me.soon); me.soon = setTimeout(function () { if (now !== me) return; S.get(id).then(function (r) { if (now === me && r && JSON.stringify(r.lesson) !== JSON.stringify(me.L)) { me.L = r.lesson; show(me); } }); }, Math.max(0, left)); }
  function rename(id, title) { return S.get(id).then(function (r) { if (!r || text(r.lesson.title) === title) return; var L = JSON.parse(JSON.stringify(r.lesson)); L.title = LessonFormat.esc(title); return S.put(id, L).then(function () { if (now && now.id === id) { now.L = L; show(now); } }); }); }

  function post(b, sig) { return fetch("/api/lesson-make", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b), signal: sig }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error((j.error && j.error.message) || j.error || "The AI didn\u2019t answer. Try again."); return j; }); }, function (e) { throw e.name === "AbortError" ? e : new Error("No internet. Try again when you\u2019re back online."); }); }

  /* ================================================================ new */
  function add(L, o) { /* the lesson first, so the note never opens on nothing */ var id = X.id(); return (o && o.fill ? o.fill(id) : Promise.resolve(L)).then(function (l) { l = l || L; return S.put(id, l).then(function () { return X.make(id, { title: text(l.title), html: LessonFormat.words(l) }, o || {}); }); }); }
  function start(o) {
    o = o || {}; var d = el("dialog", "dlg ls-new"), c = [["blank", "edit", "Blank", "Write it yourself"], ["pdf", "fpdf", "From a PDF", "AI turns slides or notes into a lesson"], ["html", "code", "From a web page", "An .html file, with its pictures"], ["file", "upload", "Lesson file", "One that someone exported"]];
    d.innerHTML = '<div class="dlg-h"><h3>New lesson</h3><button class="ib" type="button" data-x aria-label="Close">' + X.ic("x") + '</button></div><div class="dlg-b"><div class="tpl-grid">' + c.map(function (x) { return '<button type="button" class="tpl" data-k="' + x[0] + '">' + X.ic(x[1]) + "<b>" + x[2] + "</b><small>" + x[3] + "</small></button>"; }).join("") + "</div></div>";
    document.body.appendChild(d); d.showModal(); d.addEventListener("close", function () { d.remove(); });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var b = e.target.closest("[data-k]"); if (!b) return; var k = b.dataset.k;
      if (k === "blank") { d.close(); return add(LessonFormat.blank(o.title), { edit: true, folder: o.folder, side: o.side }); }
      choose(k === "pdf" ? ".pdf,application/pdf" : k === "html" ? ".html,.htm,image/*,.css,.js" : ".json,application/json", k === "html", function (F) { d.close(); if (k === "pdf") make(F[0], o); else files(F, o); });
    });
  }
  function choose(accept, many, fn) { var i = el("input"); i.type = "file"; i.accept = accept; i.multiple = many; i.onchange = function () { if (i.files.length) fn([].slice.call(i.files)); }; i.click(); }
  function load(src, name) { return window[name] ? Promise.resolve(window[name]) : new Promise(function (ok, no) { var s = el("script"); s.src = src; s.onload = function () { ok(window[name]); }; s.onerror = function () { no(new Error("That didn\u2019t load. Check the internet.")); }; document.head.appendChild(s); }); }
  function make(f, o) { load("/features/lessons/lesson-make.js", "LessonMake").then(function (M) { M.open(f, { post: post, ic: X.ic, el: el, store: S, add: function (L, fill) { return add(L, { folder: o.folder, side: o.side, fill: fill }); }, toast: X.toast }); }, function (e) { X.toast(e.message); }); }
  /** Lesson files and web pages. Pictures, styles and scripts picked together with a page are used where it asks for them. */
  function files(F, o) {
    var J = X.busy("Reading the lesson"), base = function (u) { return decodeURIComponent(String(u).split(/[?#]/)[0].split("/").pop()).toLowerCase(); }, by = {}, pages = [], made = 0, miss = []; F.forEach(function (f) { by[f.name.toLowerCase()] = f; if (/\.(html?|json)$/i.test(f.name)) pages.push(f); });
    return pages.reduce(function (p, f) { return p.then(function () { return f.text(); }).then(function (t) {
      if (/\.json$/i.test(f.name)) return add(null, { folder: o && o.folder, side: o && o.side, fill: function (id) { return S.unpack(id, t); } });
      return load("/features/lessons/lesson-import.js", "LessonImport").then(function () { return add(null, { folder: o && o.folder, side: o && o.side, fill: function (id) {
        return LessonImport.read(t, { known: function () { return false; }, get: function (u) { var g = by[base(u)]; return g ? g.text() : Promise.reject(new Error("missing")); }, image: function (u) {
          var g = /^data:image\//i.test(u) ? fetch(u).then(function (r) { return r.blob(); }) : by[base(u)] ? Promise.resolve(by[base(u)]) : null; if (!g) return Promise.reject(new Error("missing")); return g.then(function (b) { if (!/^image\/(webp|jpeg|png|gif|svg\+xml)$/.test(b.type) || b.size > 3e6) throw new Error("missing"); return S.addPic(id, b); }); }
        }).then(function (r) { var L = r.lesson; if (r.css) L.css = r.css; if (!text(L.title || "")) L.title = LessonFormat.esc(f.name.replace(/\.[^.]+$/, "")); var c = LessonFormat.check(L); if (c.errors.length) throw new Error("This page couldn\u2019t be read as a lesson: " + c.errors[0]); miss = miss.concat(r.missing || []); return L; });
      } }); });
    }).then(function () { made++; }); }, Promise.resolve()).then(function () { if (!pages.length) throw new Error("Pick an .html page or a lesson file."); J.done(miss.length ? "Imported. " + miss.length + " file" + (miss.length > 1 ? "s it uses weren\u2019t" : " it uses wasn\u2019t") + " picked with it: " + miss.slice(0, 3).map(base).join(", ") : made > 1 ? made + " lessons imported" : "Lesson imported"); }).catch(function (e) { J.fail(e.message || "That file couldn\u2019t be read."); });
  }
  function save(n) { var J = X.busy("Making the file"); return S.pack(n.id).then(function (s) { X.download(X.slug(n.title || "lesson") + ".lesson.json", s, "application/json"); J.done("Lesson exported"); }, function () { J.fail("This lesson isn\u2019t on this device yet."); }); }

  /* ================================================================ versions */
  function history(n) {
    var d = el("dialog", "dlg hist-dlg"), P = null, pick = null; d.innerHTML = '<div class="dlg-h"><h3>Version history</h3><button class="ib" type="button" data-x aria-label="Close">' + X.ic("x") + '</button></div><div class="dlg-b"><div class="ls-hist"><ul></ul><div class="ls-hv"></div></div><div class="dlg-f"><button type="button" class="btn" data-r disabled>Restore</button></div></div>';
    document.body.appendChild(d); d.showModal(); var ul = $("ul", d), v = $(".ls-hv", d), r = $("[data-r]", d); d.addEventListener("close", function () { if (P) P.close(); d.remove(); });
    (function old() { ul.replaceChildren(HubStates.skeleton("tree", 5)); v.replaceChildren(HubStates.skeleton("page")); S.versions(n.id).then(function (V) { ul.hidden = !V.length; ul.replaceChildren(); v.replaceChildren(); if (!V.length) return v.appendChild(HubStates.empty({ title: "No earlier versions yet" })); V.forEach(function (x) { var li = el("li"), b = el("button"); b.type = "button"; b.dataset.t = x.t; b.innerHTML = "<b>" + X.ago(x.t) + "</b><small>" + X.esc(x.by || "You") + "</small>"; li.appendChild(b); ul.appendChild(li); }); $("button", ul).click(); }, function (e) { ul.hidden = true; v.replaceChildren(HubStates.problem(e, function () { ul.hidden = false; old(); }, e.status === 401 ? { text: "Versions are kept in your account." } : null)); }); })();
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var b = e.target.closest("[data-t]");
      if (b) return S.version(n.id, b.dataset.t).then(function (L) { pick = L; r.disabled = false; [].forEach.call(ul.querySelectorAll("button"), function (y) { y.classList.toggle("on", y === b); }); if (P) P.close(); P = LessonHost.open(v, { page: "old", lesson: L, pic: function (k) { return S.pic(n.id, k); } }); }, function (e) { if (P) P.close(); P = null; r.disabled = true; v.replaceChildren(HubStates.problem(e, function () { b.click(); })); });
      if (e.target === r && pick) { keep(n.id, pick).then(function () { d.close(); if (now && now.id === n.id) { now.L = pick; show(now); } X.toast("Version restored"); }); }
    });
  }

  function attach(ctx) { X = ctx; btn = el("button", "btn ls-edit"); btn.type = "button"; btn.hidden = true; btn.addEventListener("click", function () { edit(!now.edit); }); X.bar.prepend(btn); row = X.row; if (row && window.LessonBar) bar = LessonBar.make(row, { ic: X.ic, esc: X.esc, pop: X.pop, small: X.small, run: run }); S.on = arrived; S.trouble = function (id, e) { if (e.status === 413) X.toast("Your account is out of room for lessons. Delete one you don\u2019t need."); }; }
  window.LessonStudio = { attach: attach, open: open, close: close, start: start, files: files, save: save, history: history, rename: rename, edit: edit, run: run, items: menu, listen: listen, over: function () { return bar && bar.more(); }, press: function (k, at) { bar.press(k, at); }, want: function () { return now && now.H ? now.H.want() : Promise.resolve(null); }, sel: function () { return now ? now.sel || 0 : 0; }, page: function () { return now && now.L ? now.L.key || now.id : ""; }, is: function (f) { return /\.lesson\.json$/i.test(f.name); }, copy: function (a, b) { return S.copy(a, b); } };
})();
