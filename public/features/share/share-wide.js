/* A shared lesson or canvas on the share page (share.js brings this in for them): it fills the page under the bar. To read, or to change together when the
   link allows it. ShareWide.show(note, ctx) -> { take(note), pull() }. A lesson runs in its sealed frame (lesson-host.js); who reads it keeps their own highlights and
   quiz answers on this device. */
(function () {
  "use strict";
  var got = {}, merge = function (b, m, t) { return LessonStore.merge(b, m, t); }, same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  function one(f) { return got[f] || (got[f] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "/" + f + ".js"; s.onload = ok; s.onerror = function () { delete got[f]; s.remove(); no(new Error(f)); }; document.head.appendChild(s); })); }
  function need(l) { return l.reduce(function (p, f) { return p.then(function () { return one(f); }); }, Promise.resolve()); }
  /* one save at a time, a moment after the last change. o: { put() -> Promise(true when it was saved) } */
  function saver(put, toast) {
    var t = 0, busy = false, dirty = false, told = false;
    function go() { clearTimeout(t); if (busy || !dirty) return; busy = true; dirty = false; put().then(function () { told = false; }, function (e) { dirty = true; if (!told) toast(e && e.status === 413 ? "There is no room left to save this" : "Not saved yet. Trying again\u2026"); told = true; }).then(function () { busy = false; if (dirty) t = setTimeout(go, told ? 5000 : 800); }); }
    addEventListener("beforeunload", function (e) { if (dirty || busy) { go(); e.preventDefault(); } });
    window.hubSave = function () { go(); return dirty || busy; }; /* share-project.js, before it lets this page go */
    return { touch: function () { dirty = true; dispatchEvent(new Event("hub-wrote")); clearTimeout(t); t = setTimeout(go, 800); }, on: function () { return dirty || busy; } };
  }
  function fail(r) { return Object.assign(new Error("not saved"), { status: r.status }); }

  /* ================================================================ canvas */
  function canvas(n, c, box) {
    var bid = (/data-board="([\w-]+)"/.exec(n.html) || [])[1] || "", doc = (n.boards || {})[bid] || null, base = { rev: n.rev, title: n.title, html: n.html, doc: doc }, title = n.title, inst = null, S = saver(put, c.toast);
    function put() {
      var sent = { title: title, doc: doc }, B = {}; B[bid] = doc;
      return fetch("/api/share?id=" + encodeURIComponent(c.id), { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rev: base.rev, title: title, html: base.html, boards: doc ? B : undefined, c: HubLive.id }) }).then(function (r) {
        if (r.status === 409) return c.fetchNote().then(function (r) { if (!r.ok) throw fail(r); return r.json(); }).then(function (x) { take(x); S.touch(); });
        if (!r.ok) throw fail(r); return r.json().then(function (j) { base = { rev: j.rev, title: sent.title, html: base.html, doc: sent.doc }; });
      });
    }
    function draw() { if (inst) inst.destroy(); box.replaceChildren(); inst = NoteCanvas.mount(box, doc, { title: title, readOnly: !n.edit, toast: c.toast, onTitle: function (v) { title = v; c.name(v); S.touch(); }, onChange: function (d) { doc = d; S.touch(); } }); }
    function take(x) {
      if (x.rev === base.rev) return; var d = (x.boards || {})[bid] || null, was = doc; doc = S.on() ? merge(base.doc || {}, doc || {}, d || {}) : d; title = title === base.title ? x.title : title;
      base = { rev: x.rev, title: x.title, html: x.html, doc: d }; c.name(title); if (!same(was, doc)) draw();
    }
    draw(); return { take: take };
  }

  /* ================================================================ lesson */
  function lesson(n, c, box) {
    var api = "/api/lessons?share=" + encodeURIComponent(c.id), L = null, base = null, rev = 0, H = null, edit = false, y = 0, wrote = 0, after = null, S = saver(put, c.toast), pics = {}, btn = null;
    function put() {
      var sent = L; return fetch(api, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rev: rev, lesson: sent }) }).then(function (r) {
        if (r.status === 409) return r.json().then(function (j) { got(j); S.touch(); }); if (!r.ok) throw fail(r); return r.json().then(function (j) { rev = j.rev; base = sent; });
      });
    }
    function got(j) { var was = L; L = S.on() ? merge(base || {}, L, j.lesson) : j.lesson; base = j.lesson; rev = j.rev; return !same(was, L); }
    function pic(k) { if (pics[k]) return Promise.resolve(pics[k]); return fetch((n.lesson ? "/api/admin/note" + location.search : api) + "&file=" + encodeURIComponent(k)).then(function (r) { return r.ok ? r.blob() : null; }); }
    function add(b) { return Promise.resolve(b).then(function (b) { return fetch(api + "&file=1", { method: "PUT", headers: { "content-type": b.type }, body: b }).then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.file) throw new Error(j.error || "That picture can\u2019t be used."); pics[j.file] = b; return j.file; }); }); }); }
    function ask(d) { return fetch("/api/lesson-make", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step: "edit", what: d.what, block: d.block, quiz: d.quiz, title: d.title, chapter: d.chapter }) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(r.status === 401 ? "Sign in to use the AI." : (j.error && j.error.message) || j.error || "The AI didn\u2019t answer. Try again."); return j; }); }); }
    var past = null; function draw(at) {
      var steps = past; past = null; if (H) { var sk = HubStates.skeleton("page"); sk.classList.add("pad", "late"); box.appendChild(sk); H.close(); } H = LessonHost.open(box, { again: function () { draw(at); }, page: "s" + c.id, lesson: L, edit: edit, own: false, space: "share", at: at, y: y, past: steps, pic: pic, file: n.lesson ? null : function (f) { return api + "&att=" + encodeURIComponent(f); }, on: {
        scroll: function (v) { y = v; }, change: function (l) { L = l; wrote = Date.now(); S.touch(); }, image: add, ask: ask, note: function (d) { c.toast(String(d.text || "").slice(0, 200)); },
        redraw: function (d) { past = d.past; L = d.lesson; y = +d.y || 0; S.touch(); draw(d.at); }, stopped: function () { if (after) { var f = after; after = null; f(); } } } });
    }
    function flip() { var go = function () { edit = !edit; btn.textContent = edit ? "Done" : "Edit"; draw(); }; if (!edit) return go(); after = go; H.do("stop"); setTimeout(function () { if (after) { after = null; go(); } }, 600); }
    var soon = 0; function pull() { clearTimeout(soon); soon = setTimeout(function () { fetch(api + "&rev=" + rev, { cache: "no-store" }).then(function (r) { if (r.status === 404) location.reload(); return r.ok ? r.json() : null; }).then(function (j) { if (j && !j.same && got(j)) { c.name(LessonFormat.bare(L.title)); draw(); } }).catch(function () {}); }, Math.max(600, edit ? 5000 - (Date.now() - wrote) : 0)); }
    if (n.edit) { btn = document.createElement("button"); btn.type = "button"; btn.className = "me"; btn.textContent = "Edit"; btn.addEventListener("click", flip); c.slot.replaceChildren(btn); }
    if (n.lesson) { L = base = n.lesson; draw(); return { take: function () {}, pull: function () {} }; }
    return fetch(api, { cache: "no-store" }).then(function (r) { if (!r.ok) throw fail(r); return r.json(); }).then(function (j) { got(j); draw(); return { take: pull, pull: pull }; });
  }

  window.ShareWide = { show: function (n, c) {
    var box = document.createElement("div"); box.className = "wide"; document.body.appendChild(box); document.documentElement.classList.add("is-wide"); var wait = HubStates.skeleton("page"); wait.classList.add("pad"); box.appendChild(wait);
    return need(n.kind === "lesson" ? ["features/lessons/lesson-format", "features/lessons/lesson-store", "features/lessons/lesson-host"] : ["features/lessons/lesson-store"]).then(function () { return (n.kind === "lesson" ? lesson : canvas)(n, c, box); })
      .catch(function (e) { box.remove(); document.documentElement.classList.remove("is-wide"); throw e; }); /* the page behind says so */
  } };
})();
