/* The site moved from studyhub.chanraksa.com to spacebar.chanraksa.com, and a browser keeps saved work per address. The first time someone opens the
   new address, this fetches what the same browser saved at the old one: notes, progress, settings (localStorage) and Studio's files (IndexedDB).
   - New address: sync.js loads this file. It opens carry.html from the old address in a hidden frame and asks. Only what is missing here is written,
     nothing is overwritten, and the old copy stays where it is. Then localStorage "sync:carried" says it's done.
   - Old address: carry.html answers, and only to the new address. Both names belong to one site, so the browser lets the frame see its own storage.
   Can be deleted, with the studyhub rules in next.config.ts, once nobody comes from the old address any more. */
(function () {
  "use strict";
  var OLD = "https://studyhub.chanraksa.com", NEW = "https://spacebar.chanraksa.com", FLAG = "sync:carried", LS = window.localStorage, P = Storage.prototype;
  if (window.HUB_CARRY) { OLD = window.HUB_CARRY[0]; NEW = window.HUB_CARRY[1]; } /* for testing on this computer */
  var SKIP = /^sync:(user|since|dirty|when|carried|spotify)$/; /* who is signed in, and what this device last sent: those start again here */
  function db(make) {
    return new Promise(function (ok) {
      if (!window.indexedDB) return ok(null); var r = indexedDB.open("hub-workspace", 1), fresh = false;
      r.onupgradeneeded = function () { fresh = true; r.result.createObjectStore("files", { keyPath: "id" }); }; r.onerror = r.onblocked = function () { ok(null); };
      r.onsuccess = function () { if (fresh && !make) { r.result.close(); indexedDB.deleteDatabase("hub-workspace"); return ok(null); } ok(r.result); };
    });
  }
  function ask(req) { return new Promise(function (ok, no) { req.onsuccess = function () { ok(req.result); }; req.onerror = function () { no(req.error); }; }); }
  function store(d, mode) { return d.transaction("files", mode).objectStore("files"); }

  /* ---------- the old address: hand over ---------- */
  if (/^\/carry(\.html)?$/.test(location.pathname)) {
    addEventListener("message", function (e) {
      if (e.origin !== NEW || !e.data || e.source !== parent) return; var say = function (m) { parent.postMessage(m, NEW); };
      if (e.data.carry === "all") {
        var items = {}, i, k; for (i = 0; i < LS.length; i++) { k = LS.key(i); if (!SKIP.test(k)) items[k] = LS.getItem(k); }
        db(false).then(function (d) { return d ? ask(store(d, "readonly").getAllKeys()) : []; }).catch(function () { return []; }).then(function (ids) { say({ carry: "items", items: items, files: ids }); });
      }
      if (e.data.carry === "file") db(false).then(function (d) { return d && ask(store(d, "readonly").get(e.data.id)); }).catch(function () { return null; }).then(function (f) { say({ carry: "file", id: e.data.id, file: f || null }); });
    });
    if (parent !== window) parent.postMessage({ carry: "ready" }, NEW); return;
  }

  /* ---------- the new address: ask, and put away ---------- */
  if (location.origin !== NEW || LS.getItem(FLAG) === "1" || window.top !== window.self) return;
  var tries = +(LS.getItem(FLAG) || "0").replace("t", "") || 0; if (tries >= 6) return; P.setItem.call(LS, FLAG, "t" + (tries + 1)); /* no answer: once more on a later visit */
  var fr = document.createElement("iframe"), left = [], got = 0, lost = 0, end = null, d = null; fr.hidden = true; fr.src = OLD + "/carry.html"; fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1;
  var wait = function () { clearTimeout(end); end = setTimeout(stop, 20000); }, stop = function () { clearTimeout(end); removeEventListener("message", hear); fr.remove(); };
  function done() { stop(); if (!lost) P.setItem.call(LS, FLAG, "1"); if (got) location.reload(); }
  function next() { if (!left.length) return done(); wait(); fr.contentWindow.postMessage({ carry: "file", id: left[0] }, OLD); }
  function hear(e) {
    if (e.origin !== OLD || e.source !== fr.contentWindow || !e.data) return; var m = e.data; wait();
    if (m.carry === "ready") fr.contentWindow.postMessage({ carry: "all" }, OLD);
    if (m.carry === "items") {
      var stamps = {}, mine = {}; try { stamps = JSON.parse(m.items["sync:meta"]) || {}; } catch (x) {} try { mine = JSON.parse(LS.getItem("sync:meta")) || {}; } catch (x) {}
      Object.keys(m.items).forEach(function (k) { if (k === "sync:meta" || SKIP.test(k) || typeof m.items[k] !== "string" || LS.getItem(k) !== null || mine[k]) return; try { P.setItem.call(LS, k, m.items[k]); if (stamps[k]) mine[k] = stamps[k]; got++; } catch (x) { lost++; } });
      try { P.setItem.call(LS, "sync:meta", JSON.stringify(mine)); } catch (x) {}
      if (!m.files || !m.files.length) return done();
      db(true).then(function (x) { d = x; if (!d) { lost++; return done(); } return ask(store(d, "readonly").getAllKeys()).then(function (have) { left = m.files.filter(function (id) { return have.indexOf(id) < 0; }); next(); }); }).catch(function () { lost++; done(); });
    }
    if (m.carry === "file" && m.id === left[0]) { left.shift(); (m.file ? ask(store(d, "readwrite").put(m.file)).then(function () { got++; }, function () { lost++; }) : Promise.resolve()).then(next); }
  }
  addEventListener("message", hear); wait(); (document.body || document.documentElement).appendChild(fr);
})();
