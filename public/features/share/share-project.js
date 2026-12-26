/* A shared project (/s/<link>): what is in it on the left, with the people who are here now and your account at the bottom; what is open on
   the right, as the page of its own link ("/s/<link>.<note>", share.js) in a frame. #<note> in the address says which. */
(function () {
  "use strict";
  var root = document.documentElement, P = null, id = "", at = "", shut = {}, here = [], frame = null, side = null, retry = 0, busy = false;
  var $ = function (s) { return side.querySelector(s); };
  function need(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function find(i) { return P.items.filter(function (x) { return x.id === i; })[0]; }
  function order(a, b) { return (b.kind === "folder") - (a.kind === "folder") || a.n.localeCompare(b.n, undefined, { numeric: true }); }

  function tree() {
    var esc = HubHere.esc, I = HubShare.icons, kids = {}, h = ""; P.items.slice().sort(order).forEach(function (x) { (kids[x.parent] = kids[x.parent] || []).push(x); });
    (function level(p, d) { (kids[p] || []).forEach(function (x) { var fold = x.kind === "folder", open = fold && !shut[x.id]; h += '<div class="sp-l' + (x.id === at ? " on" : "") + '" style="--d:' + d + '"><button type="button" role="treeitem" data-i="' + esc(x.id) + '"' + (fold ? ' aria-expanded="' + open + '"' : x.id === at ? ' aria-current="page"' : "") + '><i class="tw">' + (fold && kids[x.id] ? I.right : "") + '</i><i class="ki"' + (x.c ? ' style="color:' + esc(x.c) + '"' : "") + ">" + (I[x.kind] || I.note) + "</i><span>" + esc(x.n) + "</span></button>" + (fold && x.can === 2 ? '<button type="button" class="sp-b" data-new="' + esc(x.id) + '" aria-label="New note in ' + esc(x.n) + '" title="New note">' + PLUS + "</button>" : "") + "</div>"; if (open) level(x.id, d + 1); }); })("", 0);
    var T = $(".sp-t"), y = T.scrollTop; T.innerHTML = h || '<p class="shd-e">Nothing here yet.</p>'; T.scrollTop = y; $(".sp-h b").textContent = P.title; $(".sp-h>i").style.background = P.color || "var(--acc)"; $("[data-new='']").hidden = P.can !== 2; $("[data-log]").hidden = !P.log; document.querySelector(".sp-m b").textContent = (find(at) || { n: P.title }).n; document.title = (find(at) ? find(at).n + " \u00b7 " : "") + P.title + " \u00b7 Spacebar"; people();
  }
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', LOG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4.5l3 2"/></svg>', MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  function people() { HubHere.paint($(".hh"), here, { title: function (i) { var x = find(i); return x ? x.n : ""; }, open: function (i) { go(i); } }); }
  function account() {
    var a = $(".sp-a"); if (P.me) { a.innerHTML = HubHere.face(P.me) + "<span><b></b><small></small></span>"; a.querySelector("b").textContent = P.me.name; a.querySelector("small").textContent = P.me.email; a.href = "/projects"; a.title = "My Spacebar"; }
    else { a.className = "sp-a key"; a.textContent = "Sign in"; a.href = "/login?next=" + encodeURIComponent(location.pathname); }
  }
  function go(i, keep) {
    var x = find(i); if (!x || x.kind === "folder") return; at = i; root.classList.remove("sp-open"); for (var p = find(x.parent); p; p = find(p.parent)) delete shut[p.id];
    if (!keep) history.replaceState(null, "", "#" + i);
    var f = document.createElement("iframe"); f.title = x.n; f.allow = "fullscreen; clipboard-write"; f.src = "/s/" + id + "." + i; f.addEventListener("load", function () { try { f.contentWindow.addEventListener("hub-wrote", HubLive.wrote); } catch (e) {} });
    leave(frame); frame = f; [].forEach.call(document.querySelectorAll(".sp-f>:not(iframe)"), function (e) { e.remove(); }); document.querySelector(".sp-f").appendChild(f); HubLive.project({ share: id, item: i }); tree();
  }
  /* what was just typed goes to the server first; the page stays, out of sight, until it has */
  function leave(f) { if (!f) return; f.hidden = true; var n = 0, t; (function look() { var more = false; try { more = f.contentWindow.hubSave && f.contentWindow.hubSave(); } catch (e) {} if (!more || n++ > 60) return f.remove(); t = setTimeout(look, 250); })(); }
  function first() { var L = P.items.filter(function (x) { return x.kind !== "folder"; }), N = L.filter(function (x) { return x.kind !== "file"; }); if (N.length) L = N; return (L.filter(function (x) { return !x.parent; }).sort(order)[0] || L.sort(order)[0] || {}).id; }
  function none() { at = ""; leave(frame); frame = null; document.querySelector(".sp-f").append(HubStates.empty({ title: P.items.length ? "Pick something on the left" : "Nothing here yet" })); HubLive.project({ share: id, item: "" }); tree(); }
  function load() {
    return fetch("/api/share/project?id=" + encodeURIComponent(id), { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (r.status === 403 || r.status === 404) return location.reload(); if (!r.ok) throw 0; return r.json().then(function (j) { retry = 0; P = j; }); });
  }
  /* something in it changed, or who may see it */
  function again() { if (busy) return; busy = true; load().then(function () { busy = false; if (!P) return; if (at && !find(at)) none(); else if (!at && first()) go(first()); else tree(); }, function () { busy = false; if (retry++ < 5) setTimeout(again, 3000 * retry); }); }
  function create(folder) {
    if (!P.me) return void (location.href = "/login?next=" + encodeURIComponent(location.pathname)); if (busy) return; busy = true;
    fetch("/api/share/project?id=" + encodeURIComponent(id), { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "note", folder: folder }) }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { return load().then(function () { busy = false; go(j.note); }); }).catch(function () { busy = false; say("The note couldn\u2019t be made."); });
  }
  function say(t) { var d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function log() {
    var d = document.createElement("dialog"); d.className = "shd sp-log"; d.setAttribute("aria-label", "Activity"); d.innerHTML = '<div class="dlg-h"><h3>Activity</h3><button type="button" class="sp-b" aria-label="Close">' + HubShare.icons.x + '</button></div><div class="dlg-b"></div>'; document.body.appendChild(d); d.showModal(); HubHere.log(d.querySelector(".dlg-b"), id); d.addEventListener("close", function () { d.remove(); }); d.addEventListener("click", function (e) { if (e.target === d || e.target.closest(".sp-b")) d.close(); });
  }
  function open(link) {
    id = link; root.classList.add("proj"); side = document.createElement("aside"); side.className = "sp-s"; side.setAttribute("aria-label", "Project");
    side.innerHTML = '<div class="sp-h"><i></i><b></b><button type="button" class="sp-b" data-log aria-label="Activity" title="Activity" hidden>' + LOG + '</button><button type="button" class="sp-b" data-new="" aria-label="New note" title="New note" hidden>' + PLUS + '</button></div><nav class="sp-t" role="tree" aria-label="Notes and files"></nav><div class="sp-foot"><div class="hh" hidden></div><a class="sp-a"></a></div>';
    var hub = document.querySelector(".top .hub"); side.prepend(hub); var m = document.createElement("div"), f = document.createElement("div"); m.className = "sp-m"; m.innerHTML = '<button type="button" class="sp-b" aria-label="Notes and files">' + MENU + "</button><b></b>"; f.className = "sp-f"; f.appendChild(HubStates.skeleton("page")); document.querySelector(".top").remove(); document.getElementById("paper").remove(); document.body.append(side, m, f);
    m.addEventListener("click", function (e) { if (e.target.closest("button")) { root.classList.add("sp-open"); } }); document.addEventListener("click", function (e) { if (root.classList.contains("sp-open") && !e.target.closest(".sp-s,.sp-m")) root.classList.remove("sp-open"); }); document.addEventListener("keydown", function (e) { if (e.key === "Escape") root.classList.remove("sp-open"); });
    side.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.hasAttribute("data-log")) return log(); if (b.hasAttribute("data-new")) return create(b.dataset.new); if (!b.dataset.i) return; var x = find(b.dataset.i); if (x.kind === "folder") { if (shut[x.id]) delete shut[x.id]; else shut[x.id] = 1; tree(); } else if (x.id !== at) go(x.id); });
    addEventListener("hashchange", function () { var h = location.hash.slice(1); if (h !== at && find(h)) go(h, true); });
    need("/features/share/share-here.js").then(function () { return need("/features/share/share-dialog.js"); }).then(load).then(function () {
      if (!P) return; account(); var h = location.hash.slice(1), i = find(h) && find(h).kind !== "folder" ? h : first(); if (i) go(i); else none(); var hello = 0;
      HubLive.open({ share: id, on: function (m) { if (m.t === "here") { here = m.list; people(); } if (m.t === "task") { var to = String(m.url || "").split("#")[1] || ""; if (to !== at) say(m.name + (m.what === "who" ? " gave you \u201c" : m.what === "at" ? " named you in \u201c" : " wrote in \u201c") + (String(m.title).slice(0, 40) || "Untitled") + "\u201d"); } if (m.t === "tree" || m.t === "link" || (m.t === "hello" && hello++)) again(); } });
    }).catch(function () { f.replaceChildren(HubStates.error({ icon: "offline", title: "It couldn\u2019t be opened", text: "Check your connection.", go: ["Try again", function () { location.reload(); }] })); });
  }
  window.ShareProject = { open: open };
})();
