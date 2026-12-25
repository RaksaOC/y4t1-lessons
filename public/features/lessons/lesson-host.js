/* The page's side of a lesson: puts lesson-frame.html on the page and answers it (lesson-boot.js has the other side).
   A lesson can hold anyone's code, so everything it asks for is checked here: only this lesson's own keys, only its own pictures, only the two AI
   questions a reader can ask, and those only after the person did something, and not too many.
   LessonHost.open(box, { page, lesson, edit, own, space, at, y, pic(name), file(id), share, on: { change, map, trouble, ready, scroll, ... } }) -> { do, want, go, y, close } */
(function () {
  "use strict";
  var LS = window.localStorage, LOOK = ["qc-theme", "hub-look"], UI = ["hub-ann-ui", "hub-lesson-ai-ui", "tts-settings", "sync:toc"];
  function jget(k, d) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function own(page) { var p = page.replace(/[^\w-]/g, ""), K = ["hub-ann-" + p, "hub-progress-" + p, "hub-exam-" + p, "hub-exam-run-" + p, "hub-search:" + p, "tts-history:/" + p + ".html", "hub-shut-" + p]; return function (k) { return K.indexOf(k) >= 0 || (k.indexOf("hub-quiz-" + p) === 0 && !/^[\w]/.test(k.slice(9 + p.length))); }; }
  function pageOf(c) { return String((c && c.page) || ""); }
  function start(page) {
    var mine = own(page), o = {}; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (mine(k) || LOOK.indexOf(k) >= 0 || UI.indexOf(k) >= 0) o[k] = LS.getItem(k); }
    var c = jget("hub-lesson-ai", []); o["hub-lesson-ai"] = JSON.stringify((Array.isArray(c) ? c : []).filter(function (x) { return pageOf(x) === page; })); var s = jget("hub-seen", {}) || {}, q = {}; if (s[page]) q[page] = s[page]; o["hub-seen"] = JSON.stringify(q); return o;
  }
  function save(page, k, v) {
    if (typeof k !== "string" || (v !== null && (typeof v !== "string" || v.length > 3e6))) return; var j;
    try {
      if (k === "hub-lesson-ai") { j = v ? JSON.parse(v) : []; if (!Array.isArray(j)) return; var c = jget(k, []); j = j.filter(function (x) { return x && pageOf(x) === page; }); return LS.setItem(k, JSON.stringify((Array.isArray(c) ? c : []).filter(function (x) { return pageOf(x) !== page; }).concat(j).slice(-150))); }
      if (k === "hub-seen") { j = v ? JSON.parse(v) : {}; var s = jget(k, {}) || {}; if (j[page]) s[page] = j[page]; return LS.setItem(k, JSON.stringify(s)); }
      if (UI.indexOf(k) >= 0) { if (v === null) return LS.removeItem(k); j = JSON.parse(v); return j && typeof j === "object" ? LS.setItem(k, v) : 0; }
      if (own(page)(k)) { if (v === null) LS.removeItem(k); else LS.setItem(k, v); }
    } catch (e) { /* no room */ }
  }
  var dark = function () { var r = document.documentElement, a = r.getAttribute("data-theme"); return (a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light"; };

  function open(box, o) {
    var f = document.createElement("iframe"), port = null, on = o.on || {}, y = o.y || 0, dead = false, touched = 0, asks = [], stops = [], copyTill = 0; /* the clipboard is only for what was asked for here */
    var wants = {}, wn = 0, see = function () { return space === "app" && document.documentElement.classList.contains("amb-on"); }, space = o.space || "app"; /* see: a living background shows through */
    f.className = "lesson-f"; f.setAttribute("aria-label", "Lesson"); f.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"); f.allow = "fullscreen; clipboard-write"; f.src = "/lesson-frame.html";
    var send = function (m, move) { if (port) port.postMessage(m, move || []); };
    /* a click or a key inside the frame counts for this page too, for a few seconds: that is how we know a person asked */
    var act = function () { if (!navigator.userActivation || navigator.userActivation.isActive) touched = Date.now(); }, poll = setInterval(act, 1500);
    function ai(d, p) {
      act(); var now = Date.now(); asks = asks.filter(function (t) { return now - t < 6e5; });
      if (["lesson-ai", "ask", "health"].indexOf(d.path) < 0 || (d.path !== "health" && (now - touched > 9e4 || asks.length >= 40 || typeof d.body !== "string" || d.body.length > 7e5))) return p.postMessage({ head: { status: 429, type: "application/json" } }), p.postMessage({ part: new TextEncoder().encode('{"error":{"message":"Too many questions. Wait a minute."}}') }), p.postMessage({ end: 1 });
      if (d.path !== "health") asks.push(now); var ctrl = new AbortController(); stops.push(ctrl); p.onmessage = function (e) { if (e.data === "stop") ctrl.abort(); };
      fetch("/api/" + d.path, { method: d.path === "health" ? "GET" : "POST", credentials: "same-origin", cache: "no-store", headers: d.path === "health" ? {} : { "content-type": "application/json" }, body: d.path === "health" ? undefined : d.body, signal: ctrl.signal }).then(function (r) {
        p.postMessage({ head: { status: r.status, type: r.headers.get("content-type") } }); var R = r.body.getReader(); return R.read().then(function step(x) { if (x.done) return p.postMessage({ end: 1 }); p.postMessage({ part: x.value }); return R.read().then(step); });
      }).catch(function () { p.postMessage({ fail: 1 }); });
    }
    /* a PDF or pictures: a second, hidden copy of the lesson at paper width makes the file and hands it over */
    var paper = null;
    function print(kind) {
      act(); var say = function (text, busy) { send({ t: "do", what: { k: "printing", v: { text: text, busy: busy } } }); }, last = "", stop = function (text) { if (!paper) return; var p = paper; paper = null; clearTimeout(p.t); p.H.close(); p.box.remove(); say(text, false); };
      if (kind === "stop") return stop("Download cancelled."); if (paper || space === "print" || ["pdf", "png"].indexOf(kind) < 0) return; if (Date.now() - touched > 9e4) return say("Click Download again.", false);
      var hide = document.createElement("div"), b = document.createElement("div"); hide.setAttribute("aria-hidden", "true"); hide.inert = true; hide.style.cssText = "position:fixed;inset:0;overflow:hidden;opacity:0;pointer-events:none;z-index:-1"; b.style.cssText = "width:820px;height:1160px"; hide.append(b); document.body.append(hide);
      var alive = function () { clearTimeout(me.t); me.t = setTimeout(function () { stop("The file could not be made. Please try again."); }, 12e4); }, me = paper = { box: hide };
      me.H = open(b, { page: o.page, lesson: o.lesson, space: "print", pic: o.pic, on: {
        ready: function () { alive(); me.H.do({ k: "download", v: kind }); }, status: function (t, busy) { alive(); if (t) last = t; if (busy) say(t, true); else stop(last); },
        file: function (blob, name) { if (paper !== me || !(blob instanceof Blob) || blob.size > 6e8) return; var a = document.createElement("a"), u = URL.createObjectURL(new Blob([blob], { type: kind === "pdf" ? "application/pdf" : "application/zip" })); a.href = u; a.download = (name.replace(/\.\w+$/, "").replace(/[^\w\u1780-\u17ff-]+/g, "-").slice(0, 80) || "lesson") + (kind === "pdf" ? ".pdf" : ".zip"); document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 12e4); }
      } }); me.H.frame.style.cssText = "width:820px;height:1160px;border:0;display:block"; alive();
    }
    /* a file the lesson links to: file(id) says where it is, and only what the lesson links to is given out there */
    function getFile(id) {
      act(); if (!o.file || !/^[a-z0-9]{4,40}$/i.test(id) || Date.now() - touched > 9e4) return; var u = o.file(id), say = function (t) { if (on.note) on.note({ text: t }); };
      fetch(u + "&info=1", { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (!r.ok) return say(r.status === 404 ? "This file isn\u2019t there any more." : "That didn\u2019t work. Try again in a minute."); var a = document.createElement("a"); a.href = u; a.download = ""; document.body.append(a); a.click(); a.remove(); }, function () { say("You\u2019re offline. Files download when you\u2019re back online."); });
    }
    function hear(e) {
      var d = e.data || {}; if (dead) return; if (d.t === "set") return space === "print" ? 0 : save(o.page, d.k, d.v); if (d.t === "print") return print(d.kind); if (d.t === "file") return on.file && on.file(d.blob, String(d.name || "")); if (d.t === "at") { y = +d.y || 0; return on.scroll && on.scroll(y); } if (d.t === "ai") return e.ports[0] && ai(d, e.ports[0]);
      if (d.t === "image") return o.pic(String(d.name).replace(/[^a-z0-9]/gi, "")).then(function (b) { send({ re: d.id, v: b || null }); }, function () { send({ re: d.id, v: null }); });
      if (d.t === "get-file") return getFile(String(d.id || "")); if (d.t === "got") { var w = wants[d.id], v = d.v || {}, S = function (x, n) { return String(x == null ? "" : x).slice(0, n); }; delete wants[d.id]; return w && w({ page: S(v.page, 90000), name: S(v.name, 200), text: S(v.text, 12000), sel: S(v.sel, 12000) }); }
      if (d.t === "ann" || d.t === "listen") return on[d.t] && on[d.t](d); if (d.t === "sel") return on.sel && on.sel(Math.max(0, +d.n || 0)); if (d.t === "status") return on.status && on.status(String(d.text || "").slice(0, 200), !!d.busy);
      if (d.t === "ask-ai") return on.askAi && Date.now() - touched < 9e4 && on.askAi(); if (d.t === "copy") { if (Date.now() < copyTill) { copyTill = 0; if (on.copy) on.copy(String(d.html || "").slice(0, 3e6), String(d.text || "").slice(0, 1e6)); } return; }
      if (d.t === "shown") { drawn(); f.classList.add("on"); return on.shown && on.shown(); }
      if (d.t === "ready") return on.ready && on.ready(d.trouble || {}); if (d.t === "trouble") return on.trouble && on.trouble(String(d.where), String(d.msg)); if (d.t === "map") return on.map && Date.now() - touched < 9e4 && on.map({ title: String(d.title || "").slice(0, 200), html: String(d.html || "").slice(0, 60000), dark: !!d.dark });
      if (o.edit && d.t === "change") return on.change && on.change(d.lesson); if (o.edit && d.t === "say") return on[d.what] && on[d.what](d);
      if (o.edit && d.t === "add-image") return on.image(d.blob).then(function (n) { send({ re: d.id, v: n }); }, function (x) { send({ re: d.id, err: (x && x.message) || "That picture can't be used." }); });
      if (o.edit && d.t === "add-file") return (on.attach && d.file instanceof Blob ? on.attach(d.file) : Promise.reject(new Error())).then(function (v) { send({ re: d.id, v: v }); }, function (x) { send({ re: d.id, err: (x && x.message) || "That file can't be added." }); });
      if (o.edit && d.t === "ask-edit") return Promise.resolve(Date.now() - touched < 9e4 ? on.ask(d) : Promise.reject(new Error("Click first."))).then(function (v) { send({ re: d.id, v: v }); }, function (x) { send({ re: d.id, err: (x && x.message) || "The AI didn't answer." }); });
    }
    function here(e) {
      if (e.source !== f.contentWindow || !e.data || e.data.t !== "lesson-here") return; var ch = new MessageChannel(); port = ch.port1; port.onmessage = hear;
      f.contentWindow.postMessage({ t: "lesson-open", lesson: o.lesson, page: o.page, store: start(o.page), theme: dark(), edit: !!o.edit, own: !!o.own, space: space, see: see(), at: o.at || "", y: y, past: o.past || null }, "*", [ch.port2]);
    }
    addEventListener("message", here); var look = new MutationObserver(function () { send({ t: "theme", theme: dark(), look: document.documentElement.getAttribute("data-look") || "", see: see() }); }); look.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look", "class"] });
    /* what was there while the lesson was fetched stays over the frame until the lesson is drawn in it */
    var wait = box.querySelector(":scope>.hs-sk"), drawn = function () { if (wait) { wait.remove(); wait = null; } }; box.replaceChildren(f); if (wait) { wait.classList.add("over"); box.appendChild(wait); setTimeout(function () { /* it still isn't there: say so, with a way to try again. If it comes after all, this goes */ if (!wait || dead) return; if (!o.again) return drawn(); var p = HubStates.problem(null, o.again); p.classList.add("over"); wait.replaceWith(p); wait = p; }, 25000); }
    return { frame: f, y: function () { return y; }, go: function (id) { send({ t: "go", id: id }); }, do: function (w) { act(); if (w && w.k === "copy") copyTill = Date.now() + 8000; if (w && w.k && ["ink", "hl", "size", "style", "copy", "download", "unselect"].indexOf(w.k) < 0) f.focus({ preventScroll: true }); send({ t: "do", what: w }); }, send: send,
      /* what the reader is looking at: { page, name, text (the section), sel (what is selected) } */
      want: function () { return new Promise(function (ok) { var id = ++wn, t = setTimeout(function () { delete wants[id]; ok(null); }, 6000); wants[id] = function (v) { clearTimeout(t); ok(v); }; send({ t: "want", id: id }); }); },
      close: function () { if (dead) return; if (paper) print("stop"); dead = true; clearInterval(poll); look.disconnect(); removeEventListener("message", here); stops.forEach(function (c) { c.abort(); }); if (port) port.close(); f.remove(); } };
  }
  window.LessonHost = { open: open };
})();
