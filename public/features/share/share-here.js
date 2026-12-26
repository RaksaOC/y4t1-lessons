/* The people who have a shared project open right now, above the account: which note they are on, and if they are writing in it.
   HubHere.paint(box, list, { title(item) -> name or "", open(item) })     HubHere.face(person)     HubHere.log(box, share)   what they did lately */
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var all = false, DID = { opened: "opened", edited: "edited", added: "added", joined: "can come in now", came: "came by" };
  if (!document.querySelector('link[href="/features/share/share-dialog.css"]')) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/features/share/share-dialog.css"; document.head.appendChild(l); }
  function face(p) { var n = p.name || p.email || "?"; return '<i class="hh-f" style="--pc:' + esc(p.color || "var(--muted)") + '" aria-hidden="true">' + (/^https:\/\//.test(p.picture || "") ? '<img src="' + esc(p.picture) + '" alt="" referrerpolicy="no-referrer">' : esc(n[0])) + "</i>"; }
  function ago(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }); }
  function paint(box, list, o) {
    box.hidden = !list.length; if (!list.length) { all = false; box.replaceChildren(); return; } var L = all ? list : list.slice(0, list.length > 4 ? 3 : 4);
    var h = L.map(function (p) { var t = p.item && o.title(p.item); return '<button type="button" class="hh-r" ' + (t ? 'data-go="' + esc(p.item) + '"' : "disabled") + ">" + face(p) + "<span><b>" + esc(p.name) + "</b><small>" + (t ? (p.does === "write" ? '<em class="hh-w" aria-hidden="true"><i></i><i></i><i></i></em>writing in ' : "on ") + esc(t) : "looking around") + "</small></span></button>"; }).join("") + (L.length < list.length ? '<button type="button" class="hh-m">' + (list.length - L.length) + " more</button>" : "");
    if (box._h !== h) { box._h = h; box.innerHTML = h; } box.setAttribute("aria-label", "Here now"); box.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; if (b.classList.contains("hh-m")) { all = true; paint(box, list, o); } else if (b.dataset.go) o.open(b.dataset.go); };
  }
  function log(box, share) {
    box.innerHTML = '<p class="shd-e">Loading</p>'; return fetch("/api/share/project?log&id=" + encodeURIComponent(share), { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      box.innerHTML = j.log.length ? j.log.map(function (l) { return '<div class="shd-r">' + face(l) + '<span class="lg"><b>' + esc(l.name) + "</b> " + DID[l.what] + (l.title ? " <b>" + esc(l.title) + "</b>" : "") + "</span><small>" + ago(l.t) + "</small></div>"; }).join("") : '<p class="shd-e">Nothing yet.</p>';
    }).catch(function () { box.innerHTML = '<p class="shd-e">It couldn\u2019t be loaded.</p>'; });
  }
  window.HubHere = { paint: paint, face: face, log: log, esc: esc };
})();
