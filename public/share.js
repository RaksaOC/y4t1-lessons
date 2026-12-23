/* The page behind a share link (/s/<id>): shows someone's note, read only. The note comes from /api/share as it was last saved, and goes
   through NoteClean before it is shown; the server also lets only this site's own script files run here.
   The admin panel opens the same page (/admin/note?user=&id=) to show a user's note. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, id = location.pathname.split("/").pop(), adm = location.pathname === "/admin/note", ed = $("#ed"), last = 0, code = null, insts = [];
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg>', MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
  var FILE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 3v4.5h4.5"/></svg>';
  function mode() { $("#mode").innerHTML = document.documentElement.getAttribute("data-theme") === "dark" ? SUN : MOON; }
  $("#mode").addEventListener("click", function () { document.documentElement.setAttribute("data-theme", document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"); mode(); [].forEach.call(document.querySelectorAll(".emb.dg"), function (x) { HubDiagram.draw(x, x.getAttribute("data-src")); }); }); mode();
  function toast(t) { var d = document.createElement("div"); d.setAttribute("role", "status"); d.textContent = t; d.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:99px;font-size:14px;z-index:99"; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2200); }
  function gone(t, p) { $("#title").hidden = true; $("#when").textContent = ""; ed.innerHTML = '<div class="gone"><h2></h2><p></p><a href="/">Go to Spacebar</a></div>'; $("h2", ed).textContent = t; $("p", ed).textContent = p; }
  function show(n) {
    insts.forEach(function (i) { i.destroy(); }); insts = [];
    var t = n.title.trim() || "Untitled"; document.title = t + " · Spacebar"; $("#title").textContent = t; $("#title").hidden = false;
    $("#when").textContent = n.updated ? "Last edited " + new Date(n.updated).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "";
    ed.innerHTML = NoteClean.clean(n.html, true) || '<p class="wait">This note is empty.</p>';
    [].forEach.call(ed.querySelectorAll("a[href^=http]"), function (a) { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    [].forEach.call(ed.querySelectorAll(".emb"), function (x) {
      var k = x.getAttribute("data-kind"), f = x.getAttribute("data-file");
      if (k === "yt") { x.className = "emb dg"; x.style.overflow = "hidden"; x.appendChild(HubPlayer.ytFrame(x.getAttribute("data-id"), x.getAttribute("data-t"))); }
      else if (k === "diagram") { x.classList.add("dg"); HubDiagram.draw(x, x.getAttribute("data-src")); }
      else if (k === "board") board(x, n.boards && Object.prototype.hasOwnProperty.call(n.boards, x.getAttribute("data-board")) ? n.boards[x.getAttribute("data-board")] : null);
      else if (n.files.indexOf(f) >= 0) { var im = document.createElement("img"), pw = parseInt(x.getAttribute("data-pw"), 10); im.alt = ""; im.loading = "lazy"; im.src = "/api/share?id=" + encodeURIComponent(id) + "&file=" + encodeURIComponent(f); if (pw) im.style.width = x.hasAttribute("data-wrap") ? "100%" : pw + "%"; if (pw && x.hasAttribute("data-wrap")) x.style.width = pw + "%"; x.appendChild(im); }
      else { x.className = "emb fc"; x.innerHTML = FILE; x.append("A file that stays on the writer\u2019s own device"); }
    });
    HubMath.drawAll(ed);
    [].forEach.call(ed.querySelectorAll("table"), NoteTable.fit);
    [].forEach.call(ed.querySelectorAll(".pics"), function (r) { if (r.hasAttribute("data-pw")) { r.style.width = parseInt(r.getAttribute("data-pw"), 10) + "%"; r.style.marginLeft = r.style.marginRight = "auto"; } [].forEach.call(r.children, function (u) { var im = u.tagName === "IMG" ? u : u.querySelector("img"); if (!im) return; var set = function () { if (im.naturalWidth) u.style.setProperty("--ar", (im.naturalWidth / im.naturalHeight).toFixed(3)); }; im.loading = "eager"; if (im.complete) set(); else im.addEventListener("load", set); }); });
    if (!code) code = HubCode.attach({ ed: function () { return ed; }, paper: $("#paper"), readOnly: true, toast: toast }); code.refresh();
  }
  function board(x, doc) {
    x.classList.add("bd"); if (!doc || !Array.isArray(doc.items)) { x.className = "emb fc"; x.textContent = "An empty canvas"; return; }
    var host = document.createElement("div"); host.style.cssText = "position:absolute;inset:0"; x.appendChild(host);
    var inst = NoteCanvas.mount(host, doc, { embedded: true, preview: true, readOnly: true, toast: toast }), r = inst.ratio(); insts.push(inst);
    if (r) x.style.height = Math.max(140, Math.min(760, Math.round(x.clientWidth * r))) + "px";
    var out = function () { x.classList.remove("full"); var b = $(".big", x); if (b) b.remove(); inst.preview(true); document.removeEventListener("keydown", esc, true); }, esc = function (e) { if (e.key === "Escape") out(); };
    x.addEventListener("click", function (e) { if (e.target.closest(".big")) return out(); if (x.classList.contains("full")) return; x.classList.add("full"); inst.preview(false); var b = document.createElement("button"); b.className = "big"; b.type = "button"; b.textContent = "Close"; x.appendChild(b); document.addEventListener("keydown", esc, true); });
  }
  function load(quiet) {
    if (adm) document.documentElement.classList.add("adm"); else if (!/^[\w-]{16,40}$/.test(id)) return gone("This link isn\u2019t complete", "Check that you copied all of it.");
    fetch(adm ? "/api/admin/note" + location.search : "/api/share?id=" + encodeURIComponent(id), { cache: "no-store" }).then(function (r) {
      if (adm && !r.ok) return gone(r.status === 401 ? "Sign in again" : "This note is gone", "");
      if (r.status === 404) return gone("This note isn\u2019t shared any more", "The person who shared it turned the link off or deleted the note.");
      if (!r.ok) throw 0; return r.json().then(function (n) { if (quiet && n.updated === last) return; last = n.updated; show(n); });
    }).catch(function () { if (!quiet) gone("The note couldn\u2019t be opened", "Check your connection and refresh the page."); });
  }
  load();
  document.addEventListener("visibilitychange", function () { if (!adm && !document.hidden && last && !document.querySelector(".emb.full,.cr-out")) load(true); }); /* back on the page: show the newest version */
})();
