/* Sharing a note or a whole project: people by email, or anyone with the link. For a project also what of it they get to see, and what they did.
   HubShare.open({ kind: "note" | "project", item, title, ready() -> promise (saved to the account), made(state) -> promise, changed(state) })
   The server's side is app/api/share/people. Used by the notes (notes/app/sharing.js) and the projects page. */
(function () {
  "use strict";
  var esc = HubHere.esc, face = HubHere.face, LS = window.localStorage;
  var svg = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; };
  var I = { x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), down: svg('<path d="M7 10l5 5 5-5"/>'), right: svg('<path d="M9 6l6 6-6 6"/>'), lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'), globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>'), link: svg('<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6"/>'), tick: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), agent: svg('<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.5M9 13h.01M15 13h.01M2.5 12.5v3M21.5 12.5v3"/>'),
    folder: svg('<path d="M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7L10 4.5H5a2 2 0 0 0-2 2z"/>'), note: svg('<path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 3v4.5h4.5M9 13h6M9 16.5h4"/>'), canvas: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7 15l3.5-4 3 3 2-2 2 3"/>'), tasks: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M7 9l1.500 1.500L11 7.500M7 15.500L8.500 17 11 14M13.500 9H17M13.500 15.500H17"/>'.replace(/\.500/g, ".5")), deck: svg('<path d="M3.5 5h17v11h-17zM12 16v4M8 20h8"/>'), lesson: svg('<path d="M12 6.5C10 5 7 4.500 3.500 4.500v13c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2v-13C17 4.500 14 5 12 6.500zM12 6.500v13"/>'.replace(/\.500/g, ".5")), file: svg('<path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 3v4.5h4.5"/>') };
  var ROLE = [[0, "Can read"], [1, "Can edit"]], el = function (t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  function jget(k, d) { try { var v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }

  /* a small choice: L = [[value, name]], the last ones after null under a line */
  function pick(now, L, label, done, cls) {
    var b = el("button", "shd-p " + (cls || "")), cur = L.filter(function (x) { return x && x[0] === now; })[0]; b.type = "button"; b.innerHTML = "<span>" + esc(cur ? cur[1] : "") + "</span>" + I.down; b.setAttribute("aria-label", label + ": " + (cur ? cur[1] : "")); b.setAttribute("aria-haspopup", "menu");
    b.addEventListener("click", function () {
      var old = document.querySelector(".shd-menu"); if (old) { var same = old._b === b; old.remove(); if (same) return; }
      var m = el("div", "shd-menu"); m._b = b; m.setAttribute("role", "menu"); L.forEach(function (x) { if (!x) return m.appendChild(el("hr")); var i = el("button", "", "<span>" + esc(x[1]) + "</span>" + (x[0] === now ? I.tick : "")); i.type = "button"; i.setAttribute("role", "menuitemradio"); i.setAttribute("aria-checked", x[0] === now); i.addEventListener("click", function () { end(); if (x[0] !== now) done(x[0]); }); m.appendChild(i); });
      b.closest("dialog").appendChild(m); var r = b.getBoundingClientRect(), h = m.offsetHeight; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + "px"; m.style.top = (r.bottom + h + 10 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + "px"; (m.querySelector('[aria-checked=true]') || m.firstChild).focus();
      function end() { m.remove(); removeEventListener("pointerdown", away, true); b.focus(); } function away(e) { if (!m.isConnected) return removeEventListener("pointerdown", away, true); if (!m.contains(e.target) && !b.contains(e.target)) { m.remove(); removeEventListener("pointerdown", away, true); } } addEventListener("pointerdown", away, true);
      m.addEventListener("keydown", function (e) { var B = [].slice.call(m.querySelectorAll("button")), i = B.indexOf(document.activeElement); if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); } if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); B[(i + (e.key === "ArrowDown" ? 1 : B.length - 1)) % B.length].focus(); } });
    }); return b;
  }

  /* everything in a project, from what this device has */
  function inside(project) {
    var F = jget("hub-notes-folders", []).filter(function (f) { return f && f.id; }), by = {}, L = []; F.forEach(function (f) { by[f.id] = f; });
    var top = function (id) { var f = by[id], i = 0; while (f && by[f.parent] && i++ < 60) f = by[f.parent]; return f && f.p ? f.id : "home"; }, at = function (id) { return !by[id] || id === project ? "" : id; };
    F.forEach(function (f) { if (f.id !== project && top(f.id) === project) L.push({ id: f.id, kind: "folder", n: f.n, parent: at(f.parent), c: f.c }); });
    for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf("hub-note-")) continue; var n = jget(k, null); if (n && n.id && !n.trashed && top(n.folder) === project) L.push({ id: n.id, kind: I[n.kind] ? n.kind : "note", n: String(n.title || "").trim() || "Untitled", parent: at(n.folder) }); }
    return (window.HubFiles ? HubFiles.all() : Promise.resolve([])).then(function (a) { a.forEach(function (f) { if (!f.att && !f.trashed && top(f.folder) === project) L.push({ id: f.id, kind: "file", n: f.name || "File", parent: at(f.folder) }); }); }, function () {}).then(function () { return L.sort(function (a, b) { return (b.kind === "folder") - (a.kind === "folder") || a.n.localeCompare(b.n, undefined, { numeric: true }); }); });
  }

  function open(o) {
    var S = null, tab = "who", busy = 0, role = 0, big = o.kind === "project", shut = {}, items = null, d = el("dialog", "dlg shd"), typed = "";
    d.setAttribute("aria-label", "Share " + o.title); d.innerHTML = '<div class="dlg-h"><h3>Share <span></span></h3><button class="ib" type="button" data-x aria-label="Close">' + I.x + "</button></div>" + (big ? '<div class="shd-t" role="tablist">' + [["who", "People"], ["see", "What they see"], ["did", "Activity"]].map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>" : "") + '<div class="dlg-b"></div><p class="shd-s" role="status"></p>';
    var body = d.querySelector(".dlg-b"), line = d.querySelector(".shd-s"), url = function () { return S && S.id ? location.origin + "/s/" + S.id : ""; }; d.querySelector("h3 span").textContent = o.title;
    var say = function (t) { line.textContent = t || ""; };
    function call(m, q, b) { return fetch("/api/share/people" + q, { method: m, credentials: "same-origin", cache: "no-store", headers: b ? { "content-type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw Object.assign(new Error(j.error || ""), { status: r.status }); return j; }); }); }
    function failed(e) { say(e.status === 401 ? "Sign in again to share." : !navigator.onLine ? "You\u2019re offline. Sharing needs the internet." : e.status === 409 ? "This hasn\u2019t been saved to your account yet. Try again in a moment." : e.status === 400 || e.status === 429 ? e.message : "That didn\u2019t work. Try again in a moment."); }
    /* a note that was just written may still be on its way to the account */
    function send(b, tries) { return call("POST", "", Object.assign({ item: o.item, kind: o.kind }, b)).catch(function (e) { if (e.status !== 409 || !(tries > 0)) throw e; return new Promise(function (ok) { setTimeout(ok, 1300); }).then(function () { return send(b, tries - 1); }); }); }
    function put(b) {
      if (busy) return Promise.resolve(false); busy = 1; d.classList.add("busy"); say(""); var fresh = !S || !S.id;
      return (o.ready ? o.ready() : Promise.resolve()).then(function () { return send(b, 4); }).then(function (j) { S = j; return fresh && o.made ? o.made(j) : null; }).then(function () { if (o.changed) o.changed(S); return true; }, function (e) { failed(e); return false; }).then(function (ok) { busy = 0; d.classList.remove("busy"); paint(); return ok; });
    }
    function person(p, right) { var r = el("div", "shd-r", face(p) + "<span><b>" + esc(p.name || p.email) + "</b>" + (p.name ? "<small>" + esc(p.email) + "</small>" : "") + "</span>"); right.forEach(function (x) { r.appendChild(typeof x === "string" ? el("small", "", x) : x); }); return r; }

    function who() {
      var f = el("form", "shd-a"), box = el("div", "shd-i"), i = el("input"), go = el("button", "btn primary", "Invite"); i.type = "text"; i.inputMode = "email"; i.autocomplete = "off"; i.autocapitalize = "none"; i.spellcheck = false; i.placeholder = "Email"; i.setAttribute("aria-label", "Invite people by email"); i.value = typed; go.type = "submit"; box.append(i, pick(role, ROLE, "They", function (v) { role = v; paint(); })); f.append(box, go);
      i.addEventListener("input", function () { typed = i.value; }); f.addEventListener("submit", function (e) { e.preventDefault(); var L = i.value.split(/[\s,;]+/).filter(Boolean); if (!L.length) return i.focus(); put({ do: "invite", emails: L, edit: !!role }).then(function (ok) { if (!ok) return; typed = ""; paint(); say(S.unsent ? "Added, but the email couldn\u2019t be sent. Send them the link." : L.length > 1 ? "Invited" : L[0] + " is invited"); var n = d.querySelector(".shd-i input"); if (n) n.focus(); }); });
      body.append(f);
      if (S.asks.length) { body.append(el("h4", "", "Asking to come in")); S.asks.forEach(function (a) { var no = el("button", "ib", I.x); no.type = "button"; no.title = "Say no"; no.setAttribute("aria-label", "Say no to " + (a.name || a.email)); no.addEventListener("click", function () { put({ do: "answer", ask: a.id, edit: null }); }); body.append(person(a, [pick(null, ROLE, "Let " + (a.name || a.email) + " in", function (v) { put({ do: "answer", ask: a.id, edit: !!v }); }, "go"), no])); body.lastChild.querySelector(".shd-p span").textContent = "Let in"; }); body.append(el("h4", "", "Shared with")); }
      body.append(person(S.me, ["Owner"])); S.people.forEach(function (p) { body.append(person(p, [pick(p.edit, ROLE.concat([null, [-1, "Remove"]]), p.name || p.email, function (v) { put({ do: "role", email: p.email, edit: v < 0 ? null : !!v }); })])); });
      var w = el("div", "shd-r shd-w", '<i class="hh-f">' + (S.open ? I.globe : I.lock) + "</i>"), many = S.people.length; w.append(pick(S.open, [[0, many ? "Only people invited" : "Only you"], [1, "Anyone with the link"]], "Who can open the link", function (v) { put({ do: "link", open: !!v, edit: !!S.edit }); }, "wide")); if (S.open) w.append(pick(S.edit, ROLE, "Anyone with the link", function (v) { put({ do: "link", open: true, edit: !!v }); })); body.append(w);
      /* what they can read or edit, the agents they connected can too (src/server/agents/kit.ts) */
      if (many || S.open) { var g = el("div", "shd-r", '<i class="hh-f">' + I.agent + "</i>"); g.append(pick(S.agents, [[0, "Their AI agents can\u2019t use it"], [1, "Their AI agents can use it too"]], "AI agents", function (v) { put({ do: "agents", agents: !!v }); }, "wide")); body.append(g); }
      var c = el("button", "btn shd-c", I.link + "<span>Copy link</span>"); c.type = "button"; c.addEventListener("click", function () { (S.id ? Promise.resolve(true) : put({ do: "link", open: false, edit: false })).then(function (ok) { if (!ok) return; var u = url(), t = d.querySelector(".shd-c span"), done = function () { t.textContent = "Copied"; setTimeout(function () { t.textContent = "Copy link"; }, 1600); if (!S.open && !S.people.length) say("Nobody can open it yet: invite someone, or let anyone with the link in."); }; navigator.clipboard ? navigator.clipboard.writeText(u).then(done, function () { say(u); }) : say(u); }); }); body.append(c);
    }

    /* the tree. A folder or note without a choice of its own follows the folder it is in */
    var WORD = { 0: "Hidden", 1: "Can read", 2: "By role" };
    function see() {
      if (!items) { body.append(el("p", "shd-e", "Loading")); inside(o.item).then(function (L) { items = L; paint(); }); return; }
      var kids = {}; items.forEach(function (x) { (kids[x.parent] = kids[x.parent] || []).push(x); }); var own = function (id) { return S.rules[id]; }, T = el("div", "shd-tree"); T.setAttribute("role", "tree");
      var row = function (x, lv, from) {
        var mine = own(x.id), v = mine === undefined ? from : mine, r = el("div", "shd-r" + (v ? "" : " off") + (mine === undefined ? " as" : "")), K = kids[x.id], open = !shut[x.id]; r.style.setProperty("--d", lv); r.setAttribute("role", "treeitem"); r.setAttribute("aria-level", lv + 1);
        var a = el("button", "shd-n", '<i class="tw">' + (x.kind === "folder" && K ? I.right : "") + "</i>" + (x.c ? '<i class="ki" style="color:' + esc(x.c) + '">' : '<i class="ki">') + I[x.kind] + "</i><b>" + esc(x.n) + "</b>"); a.type = "button"; if (K) { r.setAttribute("aria-expanded", open); a.addEventListener("click", function () { shut[x.id] = open; var y = body.scrollTop; paint(); body.scrollTop = y; }); } else a.tabIndex = -1;
        var L = [[2, WORD[2]], [1, WORD[1]], [0, WORD[0]]]; if (x.kind === "file" || x.kind === "deck") { L.splice(1, 1); if (v === 1) L[0] = [1, WORD[1]]; } if (lv && mine !== undefined) L.push(null, [-1, "Same as its folder"]);
        r.append(a, pick(v, L, x.n, function (n) { var y = body.scrollTop; put({ do: "see", of: x.id, can: n < 0 || (!lv && n === 2) ? null : n }).then(function () { body.scrollTop = y; }); })); T.append(r); if (K && open) K.forEach(function (k) { row(k, lv + 1, v); });
      };
      kids[o.item] = kids[""] || []; row({ id: o.item, kind: "folder", n: o.title }, 0, 2); body.append(T);
    }
    function paint() {
      var at = document.activeElement, back = at && at.closest && at.closest(".shd-i") && at.tagName === "INPUT"; [].forEach.call(d.querySelectorAll("[data-t]"), function (b) { b.setAttribute("aria-selected", b.dataset.t === tab); }); body.replaceChildren(); if (!S) return void body.append(el("p", "shd-e", "Loading"));
      if (tab === "who") who(); else if (tab === "see") see(); else if (S.id) { var L = el("div"); body.append(L); HubHere.log(L, S.id); } else body.append(el("p", "shd-e", "Nothing yet.")); if (back) { var i = d.querySelector(".shd-i input"); if (i) i.focus(); }
    }
    document.body.appendChild(d); d.showModal(); paint(); d.addEventListener("close", function () { d.remove(); });
    d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-x]")) return d.close(); var t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; say(""); paint(); } });
    d.addEventListener("cancel", function (e) { var m = d.querySelector(".shd-menu"); if (m) { e.preventDefault(); m.remove(); } });
    call("GET", "?item=" + encodeURIComponent(o.item) + "&kind=" + o.kind).then(function (j) { S = j; paint(); var i = d.querySelector(".shd-i input"); if (i && matchMedia("(pointer:fine)").matches) i.focus(); }, function (e) { body.replaceChildren(); failed(e); }); return d;
  }
  window.HubShare = { open: open, icons: I };
})();
