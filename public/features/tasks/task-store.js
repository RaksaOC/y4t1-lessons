/* The tasks of a page, as this device has them. Every change is there at once and goes to the account behind /api/tasks a moment later; made offline, it
   goes when there is internet again. A field has a stamp of its own and the later one counts, the same as on the server (src/server/tasks/tasks.ts), so
   two people never write over each other. My own boards have a copy here (IndexedDB "hub-tasks"); guests only have that.
   TaskStore.open({ id } or { share }) -> a board: recs, people, me, edit, own, talk, set, list, html, pull, lines, say, resay, attach, file, close; on(what) */
(function () {
  "use strict";
  var dbp = null, open = {}, T = {}, signed = function () { return !!(window.StudyHubSync && StudyHubSync.user()); }, copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  function db() {
    return dbp = dbp || new Promise(function (ok, no) {
      var r = indexedDB.open("hub-tasks", 1); r.onupgradeneeded = function () { r.result.createObjectStore("boards", { keyPath: "id" }); };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = function () { dbp = null; no(r.error); };
    });
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction("boards", mode), out = fn(t.objectStore("boards")); t.oncomplete = function () { ok(out && "result" in out ? out.result : out); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  T.id = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  T.today = function (d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };

  /* b into a: true when something is different now */
  function merge(a, b) {
    var hit = false;
    Object.keys(b || {}).forEach(function (id) {
      var n = b[id], r = a[id] || { k: n.k, f: {}, s: {} };
      Object.keys(n.f).forEach(function (k) { var t = n.s[k] || 0, was = r.s[k] || 0, v = JSON.stringify(n.f[k]), old = JSON.stringify(r.f[k]); if (t < was || (t === was && !(v > String(old)) && old !== undefined)) return; if (v !== old) hit = true; r.f[k] = n.f[k]; r.s[k] = t; });
      a[id] = r;
    });
    return hit;
  }
  function list(recs, k) { return Object.keys(recs).filter(function (id) { return recs[id].k === k && !recs[id].f.x; }).map(function (id) { return Object.assign({ id: id }, recs[id].f); }).sort(function (a, b) { return (a.pos || 0) - (b.pos || 0) || (a.id < b.id ? -1 : 1); }); }
  /** The tasks as a note reads, for the list, search and agents: the same as asHtml on the server. */
  T.html = function (recs) {
    var A = list(recs, "task"); return list(recs, "col").map(function (c) { var L = A.filter(function (t) { return t.col === c.id; }); return L.length ? "<h3>" + esc(c.n) + '</h3><ul class="checklist">' + L.map(function (t) { return '<li data-checked="' + (t.done ? "true" : "false") + '">' + (esc(t.t) || "Untitled") + "</li>"; }).join("") + "</ul>" : ""; }).join("");
  };
  /** What a new page starts with. */
  T.fresh = function () {
    var out = {}, now = Date.now(), put = function (k, f) { var s = {}; f.x = 0; Object.keys(f).forEach(function (n) { s[n] = now; }); out[T.id()] = { k: k, f: f, s: s }; };
    [["To do", "#8a94a6"], ["In progress", "#54a9ff"], ["In review", "#ffc24a"], ["Done", "#63d39b"]].forEach(function (c, i, a) { put("col", { n: c[0], c: c[1], pos: i + 1, end: i === a.length - 1 ? 1 : 0 }); });
    return out;
  };

  function Board(ref) {
    var B = this, mine = !ref.share, api = "/api/tasks?" + (mine ? "id=" + encodeURIComponent(ref.id) : "share=" + encodeURIComponent(ref.share)), pend = {}, t = 0, busy = false, again = false, shut = false, wait = 800, slow = 0;
    B.id = ref.id; B.recs = {}; B.rev = 0; B.people = [{ key: "me", name: "Me", picture: "", owner: true }]; B.me = "me"; B.edit = mine; B.own = mine; B.talk = {}; B.on = null; B.online = !mine || signed(); B.state = "";
    var say = function (what, x) { if (B.on && !shut) B.on(what, x); };
    function keep() { return mine ? tx("readwrite", function (s) { s.put({ id: B.id, recs: B.recs, rev: B.rev, pend: pend, people: B.people, me: B.me, talk: B.talk, t: Date.now() }); }).catch(function () {}) : Promise.resolve(); }
    function took(j) {
      var hit = j.recs ? merge(B.recs, j.recs) : false, was = JSON.stringify([B.people, B.talk, B.edit]); B.rev = j.rev; if ("edit" in j) { B.edit = j.edit; B.own = j.own; B.me = j.me || ""; B.people = j.people || []; B.talk = j.talk || {}; }
      /* given to me before I had an account */
      if (mine && B.me !== "me") Object.keys(B.recs).forEach(function (id) { var w = B.recs[id].f.who; if (w && w.indexOf("me") >= 0) B.set(id, { who: w.map(function (x) { return x === "me" ? B.me : x; }) }); });
      keep(); if (hit) say("recs"); if (was !== JSON.stringify([B.people, B.talk, B.edit])) say("people");
    }
    function ask(url, o) { return fetch(url, Object.assign({ credentials: "same-origin", cache: "no-store" }, o)).then(function (r) { if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw Object.assign(new Error(j.error || "not saved"), { status: r.status, why: j.why }); }); return r.json(); }); }
    var post = function (b) { return ask(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.assign({ c: window.HubLive ? HubLive.id : "" }, b)) }); };
    var state = function (s) { if (B.state !== s) { B.state = s; say("state"); } };
    function push() {
      clearTimeout(t); if (!B.online || !Object.keys(pend).length) return Promise.resolve(); if (busy) { again = true; return Promise.resolve(); } busy = true; again = false; var sent = pend; pend = {};
      return post({ rev: B.rev, recs: sent }).then(function (j) { took(j); wait = 800; state(""); }, function (e) {
        var newer = pend; pend = sent; merge(pend, newer); if (e.status === 403 || e.status === 404) { pend = {}; state("gone"); say("gone"); return; }
        state(e.status === 413 ? "full" : "offline"); wait = Math.min(60000, wait * 2 + 1000);
      }).then(function () { busy = false; keep(); if (Object.keys(pend).length) t = setTimeout(push, again ? 200 : wait); });
    }
    /** Changes fields of a record, or makes one (k says what kind). */
    B.set = function (id, f, k) {
      if (!B.edit) return; var r = B.recs[id] || { k: k, f: {}, s: {} }, now = Date.now(), one = { k: r.k, f: {}, s: {} };
      Object.keys(f).forEach(function (n) { if (JSON.stringify(f[n]) === JSON.stringify(r.f[n])) return; one.f[n] = f[n]; one.s[n] = Math.max(now, (r.s[n] || 0) + 1); });
      if (!Object.keys(one.f).length) return; var x = {}; x[id] = one; merge(B.recs, copy(x)); merge(pend, x); keep(); clearTimeout(t); t = setTimeout(push, 500); dispatchEvent(new Event("hub-wrote")); say("recs", "mine");
    };
    B.add = function (k, f) { var id = T.id(); if (k === "task" && !B.online) f = Object.assign({ num: B.list("task").reduce(function (n, t) { return Math.max(n, t.num || 0); }, 0) + 1 }, f); /* else the server gives it one */ B.set(id, Object.assign({ x: 0 }, f), k); return id; };
    B.get = function (id) { var r = B.recs[id]; return r && !r.f.x ? Object.assign({ id: id }, r.f) : null; };
    B.list = function (k) { return list(B.recs, k); };
    B.html = function () { return T.html(B.recs); };
    B.back = function (recs) { if (merge(B.recs, copy(recs))) { merge(pend, copy(recs)); keep(); } };
    B.dirty = function () { return busy || Object.keys(pend).length > 0; };
    B.flush = push;
    B.pull = function () { if (!B.online) return Promise.resolve(); return (B.dirty() ? push() : Promise.resolve()).then(function () { return ask(api + "&rev=" + B.rev); }).then(function (j) { took(j); state(""); }).catch(function (e) { if (e.status === 404 || e.status === 403) { if (!mine) say("gone"); } else state("offline"); throw e; }); };
    /* someone changed something: one look for a burst of them */
    B.soon = function () { clearTimeout(slow); slow = setTimeout(function () { B.pull().catch(function () {}); }, 150); };
    B.lines = function (task) { return B.online ? push().then(function () { return ask(api + "&task=" + task); }).then(function (j) { return j.lines; }) : Promise.resolve([]); };
    B.say = function (task, words, at) { return push().then(function () { return post({ task: task, say: words, at: at }); }).then(function () { B.talk[task] = (B.talk[task] || 0) + 1; say("people"); }); };
    B.resay = function (task, line, words) { return post({ line: line, say: words }).then(function () { if (words === null) { B.talk[task] = Math.max(0, (B.talk[task] || 1) - 1); say("people"); } }); };
    /** Puts a file on a task: mine goes with my other files, so it works offline too; on someone's board it goes in their files. */
    B.attach = function (task, f) {
      var id = T.id(), type = f.type || "application/octet-stream", now = Date.now();
      if (mine) return HubFiles.put({ id: id, name: f.name, type: type, size: f.size, folder: "", created: now, updated: now, att: true, note: B.id, blob: f }).then(function () { B.set(id, { task: task, n: f.name, type: type, size: f.size, made: now, by: B.me, x: 0 }, "file"); return id; });
      return push().then(function () { return ask(api + "&task=" + task, { method: "PUT", headers: { "content-type": type, "x-file": encodeURIComponent(JSON.stringify({ id: id, name: f.name, type: type })) }, body: f }); }).then(function (j) { took(j); return id; });
    };
    B.file = function (id) {
      var far = function () { return fetch(api + "&file=" + id, { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error("gone"); return r.blob(); }); };
      return mine ? HubFiles.get(id).then(function (r) { if (r && r.blob) return r.blob; if (!signed()) throw new Error("gone"); return far(); }) : far();
    };
    B.close = function () { shut = true; clearTimeout(slow); if (open[B.id] === B) delete open[B.id]; push(); };
    B.start = function (first) {
      var here = mine ? tx("readonly", function (s) { return s.get(B.id); }).catch(function () { return null; }) : Promise.resolve(null);
      return here.then(function (r) {
        if (r) { B.recs = r.recs; B.rev = r.rev; pend = r.pend || {}; if (B.online) { B.people = r.people; B.me = r.me; B.talk = r.talk || {}; } }
        if (!r && first) { B.recs = copy(first); pend = copy(first); keep(); }
        if (mine) open[B.id] = B; if (!B.online) return B; if (r || first) { B.pull().catch(function () {}); return B; } return B.pull().then(function () { if (B.edit && !B.rev && !Object.keys(B.recs).length) { var f = T.fresh(); merge(B.recs, copy(f)); pend = f; push(); } return B; }); /* made by someone who only had the note */
      });
    };
    if (mine) open[B.id] = B;
  }
  /* the account is known a moment after the page opens, and a guest can sign in: then what is open goes there */
  new MutationObserver(function () { if (signed()) Object.keys(open).forEach(function (id) { var b = open[id]; if (!b.online) { b.online = true; b.pull().catch(function () {}); } }); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-signed-in"] });
  T.open = function (ref, first) { return new Board(ref).start(first); };
  /** Something changed on the server: { t: "tasks", id, by, talk }. */
  T.heard = function (m, me) { var b = open[m.id]; if (b && m.by !== me) { b.soon(); if (m.talk && b.on) b.on("talk", m.talk); } };
  /** What was changed offline, on boards that aren't open. */
  T.flush = function () { if (!signed() || !window.indexedDB) return; tx("readonly", function (s) { return s.getAll(); }).then(function (A) { A.reduce(function (p, r) { return p.then(function () { if (open[r.id] || !Object.keys(r.pend || {}).length) return; return T.open({ id: r.id }).then(function (b) { return b.pull().then(b.flush).then(b.close, b.close); }).catch(function () {}); }); }, Promise.resolve()); }).catch(function () {}); };
  /** The same tasks on a page of their own: no messages, nobody assigned who isn't there. */
  T.copy = function (from, to) { return T.open({ id: from }).then(function (b) { var out = {}, now = Date.now(); if (open[from] === b) delete open[from]; Object.keys(b.recs).forEach(function (id) { var r = copy(b.recs[id]); if (r.f.x || r.k === "file") return; Object.keys(r.f).forEach(function (k) { r.s[k] = now; }); out[id] = r; }); return T.open({ id: to }, out); }).then(function (b) { return b.flush().then(b.close); }); };
  /** Puts back a board from a backup. Later changes win, as always. */
  T.put = function (id, recs) { return T.open({ id: id }, recs).then(function (b) { b.back(recs); return b.flush().then(b.close); }); };
  T.recs = function (id) { return open[id] ? Promise.resolve(open[id].recs) : tx("readonly", function (s) { return s.get(id); }).then(function (r) { return r ? r.recs : T.open({ id: id }).then(function (b) { b.close(); return b.recs; }); }); };
  T.drop = function (id) { if (window.indexedDB) tx("readwrite", function (s) { s.delete(id); }).catch(function () {}); };
  T.clear = function () { if (window.indexedDB) return tx("readwrite", function (s) { s.clear(); }).catch(function () {}); };
  addEventListener("online", function () { Object.keys(open).forEach(function (k) { open[k].soon(); }); setTimeout(T.flush, 1500); });
  addEventListener("pagehide", function () { Object.keys(open).forEach(function (k) { open[k].flush(); }); });
  window.TaskStore = T;
})();
