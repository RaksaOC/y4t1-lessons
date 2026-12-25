/* The phone side of "Phone as a remote" (/p/<code>): photos and text go to the note open on the computer; while it presents, this turns the slides. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, id = location.pathname.split("/").pop(), url = "/api/phone?id=" + encodeURIComponent(id), v = 0, dead = false;
  function gone() { dead = true; document.body.classList.add("gone"); $("#st").textContent = "This code has ended"; $("#ttl").textContent = "Scan a new one on your computer"; }
  function paint(s) {
    $("#st").textContent = s.of ? "Presenting" : "Sending to"; var no = !s.title && !s.of; $("#ttl").textContent = s.title || "No note open"; $("#none").hidden = !no; document.body.classList.toggle("idle", no); $("#slides").hidden = !s.of; $("#cnt").textContent = s.at + " / " + s.of + (s.black ? " \u00b7 screen is black" : ""); $("#sn").textContent = s.notes;
  }
  function listen() {
    if (dead) return; fetch(url + "&v=" + v, { cache: "no-store" }).then(function (r) { if (r.status === 404) { gone(); throw 0; } if (!r.ok) throw 1; return r.json(); }).then(function (j) { v = j.v; got = j.got || 0; paint(j.state); landed(); listen(); }, function () { if (!dead) { $("#st").textContent = "Reconnecting\u2026"; setTimeout(listen, 2500); } });
  }
  /* ---------- what was sent: up (sending) -> wait (on its way) -> in (the computer has put it in the note), or bad (tap to try again) ---------- */
  var SENT = [], KEY = "phone:" + id, TICK = '<span class="m"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>', got = 0;
  function keep() { try { sessionStorage.setItem(KEY, JSON.stringify(SENT.filter(function (x) { return x.n; }).slice(0, 30).map(function (x) { return { n: x.n, th: x.th, t: x.t, rd: x.rd }; }))); } catch (e) {} }
  function mark(x, st) { x.st = st; x.el.className = "it " + (x.th ? "ph" : "tx") + " " + st; count(); }
  function count() { $("#sent").hidden = !SENT.length; var n = SENT.filter(function (x) { return x.st === "in"; }).length; $("#num").textContent = n || ""; }
  function card(x, st) {
    var b = document.createElement(x.th ? "button" : "div"); x.el = b; if (x.th) { b.type = "button"; b.setAttribute("aria-label", x.rd ? "Photo turned into text" : "Photo"); b.innerHTML = '<img alt=""><span class="r"></span><span class="e">Tap to<br>try again</span>' + (x.rd ? '<span class="k">Text</span>' : "") + TICK; b.firstChild.src = x.th; b.onclick = function () { if (x.st === "bad") return x.go(); view(x); }; }
    else { b.innerHTML = '<span class="t"></span><span class="e">Tap to try again</span>' + TICK; b.firstChild.textContent = x.t; b.onclick = function () { if (x.st === "bad") x.go(); }; } SENT.unshift(x); $("#log").prepend(b); mark(x, st);
  }
  function landed() { SENT.forEach(function (x) { if (x.st === "wait" && x.n <= got) mark(x, "in"); }); }
  function sentAs(x, n) { x.n = n; mark(x, n <= got ? "in" : "wait"); keep(); }
  function post(body, type, extra, prog) {
    return new Promise(function (ok, no) { var q = new XMLHttpRequest(); q.open("POST", url); q.setRequestHeader("content-type", type); Object.keys(extra || {}).forEach(function (k) { q.setRequestHeader(k, extra[k]); }); if (prog) q.upload.onprogress = function (e) { if (e.lengthComputable) prog(e.loaded / e.total); }; q.onload = function () { if (q.status === 404) gone(); if (q.status !== 200) return no(new Error(q.status)); var j = {}; try { j = JSON.parse(q.responseText); } catch (e) {} ok(j.n || 0); }; q.onerror = q.ontimeout = function () { no(new Error("net")); }; q.timeout = 90000; q.send(body); });
  }
  function small(file) {
    return new Promise(function (ok, no) {
      var im = new Image(), u = URL.createObjectURL(file); im.onerror = function () { no(new Error("open")); };
      im.onload = function () { var pic = function (m, sq) { var k = Math.min(1, m / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c; }; pic(2400).toBlob(function (b) { if (b) ok({ blob: b, url: u, th: pic(360).toDataURL("image/jpeg", 0.7) }); else no(new Error("open")); }, "image/jpeg", 0.85); }; im.src = u;
    });
  }
  function send(files) {
    [].slice.call(files).reduce(function (p, f) {
      return p.then(function () { return small(f).then(function (s) { var x = { th: s.th, full: s.url, rd: $("#read").checked }; x.go = function () { mark(x, "up"); x.el.style.setProperty("--p", "0%"); return post(s.blob, "image/jpeg", { "x-read": x.rd ? "1" : "0" }, function (k) { x.el.style.setProperty("--p", Math.round(k * 100) + "%"); }).then(function (n) { sentAs(x, n); }, function () { mark(x, "bad"); }); }; card(x, "up"); $("#sent").scrollIntoView({ block: "nearest", behavior: "smooth" }); return x.go(); }, function () { $("#st").textContent = "That picture couldn\u2019t be opened"; }); });
    }, Promise.resolve());
  }
  var seeing = null; function view(x) { seeing = x; var v = $("#view"); v.hidden = false; v.querySelector("img").src = x.full || x.th; v.querySelector("[data-v=rm]").hidden = x.rd || x.st !== "in"; }
  $("#view").addEventListener("click", function (e) { var b = e.target.closest("[data-v]"), x = seeing; if (b && b.dataset.v === "rm") { b.disabled = true; return post(JSON.stringify({ do: "cmd", cmd: "undo", of: x.n }), "application/json").then(function () { b.disabled = false; x.el.remove(); SENT.splice(SENT.indexOf(x), 1); keep(); count(); $("#view").hidden = true; }, function () { b.disabled = false; $("#view").hidden = true; }); } $("#view").hidden = true; });
  try { (JSON.parse(sessionStorage.getItem(KEY)) || []).reverse().forEach(function (x) { card(x, "wait"); }); } catch (e) {}
  ["#cam", "#lib"].forEach(function (s) { $(s).addEventListener("change", function (e) { send(e.target.files); e.target.value = ""; }); });
  var tx = $("#tx"); tx.addEventListener("input", function () { tx.style.height = "auto"; tx.style.height = tx.scrollHeight + "px"; });
  $("#tf").addEventListener("submit", function (e) { e.preventDefault(); var t = tx.value.trim(); if (!t) return; tx.value = ""; tx.style.height = "auto"; var x = { t: t }; x.go = function () { mark(x, "wait"); return post(JSON.stringify({ do: "text", text: t }), "application/json").then(function (n) { sentAs(x, n); }, function () { mark(x, "bad"); }); }; card(x, "wait"); x.go(); });
  document.querySelector(".nav").addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (!b) return; if (navigator.vibrate) navigator.vibrate(12); post(JSON.stringify({ do: "cmd", cmd: b.dataset.c }), "application/json").catch(function () {}); });
  /* the screen stays on while presenting */
  document.addEventListener("click", function wl() { if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(function () {}); }, { once: true });
  if (/^[\w-]{16,40}$/.test(id)) listen(); else gone();
})();
