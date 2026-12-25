/* Files: PDFs, pictures and recordings in Spacebar. Signed in, they are kept in the account (src/app/api/my-files) and this browser has a copy, so
   they open fast and offline. On another device only the names come at first; what's in a file comes when it is opened.
   Each record in IndexedDB "hub-workspace" says whose it is (own: an email, or "guest"): one person's files never show for, or go to, the next
   one who signs in here. v: when what's in it changed, up: the v the account has, updated / mu: the same for its name, folder and bin,
   away: what's in it isn't here yet, gone: deleted here, the account doesn't know yet.
   Files from before they were kept in accounts have no owner. One that a note or folder of this account has is theirs; the rest wait until the
   person says so (loose, claim). Files an agent added (agent: 1) go their own way, through src/app/api/files.
   window.HubFiles: all, get, put, write, meta, del, sync, only, loose, claim, leave; on(what) when something changed, say(text, button, do) to tell the person */
(function () {
  "use strict";
  var API = "/api/my-files", MB = 1048576, H = { on: null, say: null, used: 0, max: 500 * MB, one: 50 * MB, /* until the server says what they are (src/server/core/settings.ts) */ full: false }, dbp = null, coming = {}, timer = 0, running = null, again = false, told = {};
  var S = function () { return window.StudyHubSync; }, me = function () { var u = S() && S().user(); return (u && u.email) || ""; };
  /* the session ended by itself: what is here is still theirs, as with notes. Signing out clears it (sync.js) */
  function owner() { var w = me(); if (w) return w; try { return localStorage.getItem("sync:was") || ""; } catch (e) { return ""; } }
  function db() {
    return dbp = dbp || new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error("no storage")); var r = indexedDB.open("hub-workspace", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files", { keyPath: "id" }); };
      r.onsuccess = function () { r.result.onversionchange = function () { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = function () { dbp = null; no(r.error); };
    });
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction("files", mode), out = fn(t.objectStore("files")); t.oncomplete = function () { ok(out && "result" in out ? out.result : out); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  function row(id) { return tx("readonly", function (s) { return s.get(id); }); }
  function rows() { return tx("readonly", function (s) { return s.getAll(); }).then(function (a) { return a || []; }); }
  function drop(id) { return tx("readwrite", function (s) { s.delete(id); }); }
  /* change a record as it is at that moment, so an edit made meanwhile isn't lost */
  function change(id, fn) { return tx("readwrite", function (s) { var g = s.get(id); g.onsuccess = function () { var r = g.result; if (r && fn(r) !== false) s.put(r); }; }); }
  function plain(r) { var m = {}; for (var k in r) if (k !== "blob") m[k] = r[k]; return m; }
  function ver(r) { return r.v || Math.max(r.updated || 0, r.created || 0) || 1; }
  function mine(r) { return !r.own || r.own === "guest" || r.own === owner(); }

  /* ---------- for the pages ---------- */
  H.all = function () {
    return rows().then(function (a) { return a.filter(function (r) {
      if (r.gone || !mine(r)) return false; if (r.trashed && Date.now() - r.trashed > 30 * 864e5) { H.del(r.id); return false; } return true; }).map(plain); });
  };
  /** The record with what's in it. It has no blob when that isn't here and can't be fetched now. */
  H.get = function (id) {
    return row(id).then(function (r) {
      if (r && (r.gone || !mine(r))) return undefined; if ((r && r.blob) || !me() || (r && r.agent)) return r;
      return (coming[id] = coming[id] || fetch(API + "?id=" + encodeURIComponent(id), { credentials: "same-origin", cache: "no-store" }).then(function (x) {
        if (!x.ok) return r; var v = +x.headers.get("x-v") || 0;
        return x.blob().then(function (b) {
          b = new Blob([b], { type: (r && r.type) || b.type }); if (!r) return { id: id, name: "File", type: b.type, size: b.size, blob: b };
          return change(id, function (n) { if (n.blob && ver(n) >= v) { b = n.blob; return false; } n.blob = b; n.v = n.up = v; n.size = b.size; delete n.away; }).catch(function () { /* no room here: it is fetched again next time */ }).then(function () { return Object.assign({}, r, { blob: b, size: b.size }); });
        });
      }).catch(function () { return r; }).then(function (x) { delete coming[id]; return x; }));
    });
  };
  H.put = function (r) {
    var now = Date.now(); r.own = me() || "guest"; r.v = Math.max(now, r.v || 0); r.updated = r.updated || now;
    if (me() && r.blob && r.blob.size > H.one) tell("big", (r.name || "That file").slice(0, 60) + " is over " + Math.round(H.one / MB) + " MB, so it stays in this browser only.");
    return tx("readwrite", function (s) { s.put(r); }).then(function () { later(); return r; });
  };
  H.write = function (id, blob) { var out = null; return change(id, function (r) { r.blob = blob; r.size = blob.size; r.v = r.updated = Math.max(Date.now(), ver(r) + 1); delete r.away; out = plain(r); }).then(function () { later(); return out; }); };
  H.meta = function (id, m) { return change(id, function (r) { ["name", "folder", "trashed", "att"].forEach(function (k) { if (k in m) r[k] = m[k]; }); if (!r.v) r.v = ver(r); r.updated = Math.max(Date.now(), (r.updated || 0) + 1); }).then(function () { later(); }); };
  H.del = function (id) {
    return row(id).then(function (r) { if (!r) return; if (r.agent || !r.own || r.own === "guest" || r.own !== owner()) return drop(id); return tx("readwrite", function (s) { s.put({ id: id, own: r.own, gone: 1 }); }).then(function () { later(); }); }).catch(function () {});
  };
  /** Why a file is in this browser only, or "" */
  H.only = function (m) { return !me() || !m || m.agent || m.up ? "" : m.size > H.one || H.full || !m.own ? "Only in this browser" : ""; };
  /** Files here that nobody has claimed. */
  H.loose = function () { return !me() ? Promise.resolve([]) : rows().then(function (a) { return a.filter(function (r) { return !r.own && !r.agent && !r.trashed && r.blob; }).map(plain); }); };
  H.claim = function () { var who = me(); if (!who) return Promise.resolve(); return rows().then(function (a) { return a.filter(function (r) { return !r.own && !r.agent; }).reduce(function (p, r) { return p.then(function () { return change(r.id, function (n) { n.own = who; }); }); }, Promise.resolve()); }).then(H.sync); };
  function tell(k, text, b, fn) { if (told[k] || !H.say) return; told[k] = 1; H.say(text, b, fn); }

  /* ---------- with the account ---------- */
  function send(method, body, head) { return fetch(API, { method: method, credentials: "same-origin", headers: Object.assign({ "x-page": window.HUB_PAGE || "" }, head || { "content-type": "application/json" }), body: head ? body : JSON.stringify(body) }).then(function (x) { if (x.status === 429) throw { wait: +x.headers.get("retry-after") || 30 }; if (x.status === 401) throw { out: 1 }; return x; }); }
  function about(r) { return { id: r.id, name: r.name, type: r.type, folder: r.folder || "", created: r.created, updated: r.updated || r.created, att: r.att ? 1 : 0, trashed: r.trashed || 0, note: r.note || "", v: ver(r) }; }
  function later(ms) { if (!me()) return; clearTimeout(timer); timer = setTimeout(H.sync, ms || 700); }
  /* does something of this account use it? */
  function theirs() { var text = [], F = {}, i, k; for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (/^hub-(note|deck)-/.test(k)) text.push(localStorage.getItem(k)); } try { JSON.parse(localStorage.getItem("hub-notes-folders") || "[]").forEach(function (f) { F[f.id] = 1; }); } catch (e) { /* no folders */ } return function (r) { return !!F[r.folder] || text.some(function (t) { return t.indexOf(r.id) >= 0; }); }; }

  function round() {
    var who = me(), changed = false, ok = function () { if (me() !== who) throw { out: 1 }; }; if (!who) return Promise.resolve();
    return Promise.all([rows(), fetch(API, { credentials: "same-origin", cache: "no-store" }).then(function (x) { if (!x.ok) throw { out: 1 }; return x.json(); })]).then(function (two) {
      ok(); var far = {}, near = {}, jobs = [], up = [], loose = 0, has = theirs(); H.used = two[1].used; H.max = two[1].max; H.one = two[1].one || H.one; two[1].files.forEach(function (f) { far[f.id] = f; });
      two[0].forEach(function (r) {
        if (r.agent) return; if (r.own && r.own !== "guest" && r.own !== who) { if (r.up && r.up === r.v) jobs.push(function () { return drop(r.id); }); return; } /* someone else's, and safe in their account */
        near[r.id] = r; var f = far[r.id];
        if (r.gone) { jobs.push(function () { return (f && !f.gone ? send("DELETE", { id: r.id }) : Promise.resolve({ ok: true })).then(function (x) { if (x.ok) return drop(r.id); }); }); return; }
        if (!r.own && !f && !has(r)) { if (!r.trashed) loose++; return; }
        if (r.own !== who) jobs.push(function () { return change(r.id, function (n) { n.own = who; }); });
        if (f && f.gone) { changed = true; jobs.push(function () { return drop(r.id); }); return; }
        if (!f || ver(r) > f.v) { if (r.blob) up.push(r); }
        else if (f.v > ver(r) || r.up !== f.v) { if (f.v > ver(r)) changed = true; jobs.push(function () { return change(r.id, function (n) { if (ver(n) > f.v) return false; if (ver(n) < f.v) { delete n.blob; n.away = 1; n.size = f.size; } n.v = n.up = f.v; }); }); }
        if (f && f.updated > (r.updated || 0)) { changed = true; jobs.push(function () { return change(r.id, function (n) { if ((n.updated || 0) > f.updated) return false; n.name = f.name; n.folder = f.folder; n.att = !!f.att; n.trashed = f.trashed; n.updated = n.mu = f.updated; }); }); }
        else if (f && (r.updated || 0) > f.updated && r.mu !== r.updated) jobs.push(function () { return send("PATCH", about(r)).then(function (x) { if (x.ok) return change(r.id, function (n) { n.mu = r.updated; }); }); });
      });
      two[1].files.forEach(function (f) { if (f.gone || near[f.id]) return; changed = true; jobs.push(function () { return tx("readwrite", function (s) { var g = s.get(f.id); g.onsuccess = function () { if (g.result && (g.result.agent || g.result.own === who)) return; s.put({ id: f.id, name: f.name, type: f.type, size: f.size, folder: f.folder, created: f.created, updated: f.updated, mu: f.updated, att: !!f.att, trashed: f.trashed, note: f.note || undefined, v: f.v, up: f.v, own: who, away: 1 }); }; }); }); });
      up.sort(function (a, b) { return a.blob.size - b.blob.size; }); var stop = false; H.full = false;
      return jobs.reduce(function (p, j) { return p.then(function () { ok(); return j(); }); }, Promise.resolve()).then(function () {
        if (changed && H.on) H.on();
        return up.reduce(function (p, r) { return p.then(function () { ok(); if (stop || r.blob.size > H.one) return;
          return send("PUT", r.blob, { "content-type": "application/octet-stream", "x-file": encodeURIComponent(JSON.stringify(about(r))) }).then(function (x) {
            if (x.ok) return change(r.id, function (n) { n.up = ver(r); n.mu = r.updated; if (!n.v) n.v = n.up; });
            return x.json().catch(function () { return {}; }).then(function (j) {
              if (j.why === "gone") { changed = true; return drop(r.id); }
              if (j.why === "full") { H.full = true; stop = true; tell("full", "Your " + Math.round(H.max / MB) + " MB for files is full. New files stay in this browser only."); }
              if (j.why === "disk") { H.full = true; stop = true; tell("disk", "There is no room to save files right now. New ones stay in this browser only."); }
            });
          }); }); }, Promise.resolve());
      }).then(function () {
        if ((up.length || changed) && H.on) H.on();
        if (loose) tell("loose", loose + (loose === 1 ? " file is" : " files are") + " only in this browser.", "Save to my account", H.claim);
      });
    });
  }
  /** Sends what is new here and hears what is new elsewhere. One page at a time does it. */
  H.sync = function () {
    clearTimeout(timer); if (!me()) return Promise.resolve(); if (running) { again = true; return running; }
    var go = function () { return round().catch(function (e) { if (e && e.wait) later(e.wait * 1000); else if (!(e && e.out) && navigator.onLine) later(60000); }); };
    running = (navigator.locks ? navigator.locks.request("hub-files", go) : go()).catch(function () {}).then(function () { running = null; if (again) { again = false; later(); } });
    return running;
  };
  /** Signing out: what the account has goes from this browser. What it doesn't have yet stays, unseen, until the same person is back. */
  H.leave = function (all) {
    var who = me(); if (!who) return Promise.resolve();
    return (all ? Promise.resolve() : Promise.race([H.sync(), new Promise(function (ok) { setTimeout(ok, 8000); })])).then(rows).then(function (a) {
      return tx("readwrite", function (s) { a.forEach(function (r) { if (r.agent || (r.own === who && (all || r.away || (r.up && r.up === r.v)))) s.delete(r.id); }); });
    }).catch(function () {});
  };
  addEventListener("online", function () { later(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) later(1500); });
  window.HubFiles = H;
})();
