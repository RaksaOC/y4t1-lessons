/* An agent asks to get into Spacebar: it sends the person to the page /connect?client_id=…. And the agents that already can, and how to add
   one: a dialog over the app (HubConnect.open(), called by sync.js), which /connect on its own goes to. The agent's name and address are its own words: always shown as text, never as markup. */
(function () {
  "use strict";
  var M = document.getElementById("m"), Q = location.search, asking = /[?&]client_id=/.test(Q), D = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { [].slice.call(arguments, 1).forEach(function (c) { if (c) p.appendChild(c); }); return p; }
  function button(text, fn, cls) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", function () { fn(b); }); return b; }
  function face(user) { if (user.picture && /^https:/.test(user.picture)) { var i = el("img"); i.src = user.picture; i.alt = ""; i.referrerPolicy = "no-referrer"; return i; } return el("i", "", (user.name || "?")[0].toUpperCase()); }
  function signIn() { location.href = "/login?next=" + encodeURIComponent(D ? "/connect" : location.pathname + Q.replace(/&signin=failed/, "")); }
  function get(u, o) { return fetch(u, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "That didn\u2019t work. Try again."); e.status = r.status; e.body = j; throw e; } return j; }); }); }
  function send(u, method, body) { return get(u, { method: method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  function home(text) { var a = el("a", "b", text || "Go to Spacebar"); a.href = "/projects.html"; a.style.marginTop = "20px"; return a; }
  function stop(title, text) { M.textContent = ""; add(M, el("h1", "", title), el("p", "", text), D ? null : home()); }

  /* ---------- the question ---------- */
  function ask(a) {
    M.textContent = ""; document.title = "Connect " + a.name + " \u00b7 Spacebar";
    var pair = el("div", "pair"), me = el("img"), arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); me.src = "/logo.svg"; me.className = "me"; me.alt = "";
    arrow.setAttribute("viewBox", "0 0 24 24"); arrow.setAttribute("fill", "none"); arrow.setAttribute("stroke", "currentColor"); arrow.setAttribute("stroke-width", "2"); arrow.setAttribute("stroke-linecap", "round"); arrow.setAttribute("stroke-linejoin", "round"); arrow.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M4 9h15l-4-4M20 15H5l4 4"); arrow.appendChild(path);
    add(M, add(pair, el("i", "", a.name[0].toUpperCase()), arrow, me), el("h1", "", a.name + " wants to use your notes"));
    add(M, el("p", "", a.place.kind === "local" ? "It runs on this computer." : a.place.kind === "app" ? "You\u2019ll go back to the app \u201c" + a.place.name + "\u201d." : "You\u2019ll go back to " + a.place.name + "."));
    if (!a.user) { add(M, button("Sign in", signIn, "big"), el("p", "note", "Only go on if you started this yourself.")); return; }
    var set = el("fieldset", "opt"); set.setAttribute("aria-label", "What it can do");
    [["write", "Can edit"], ["read", "Can read"]].forEach(function (o) { if (o[0] === "write" && a.scope === "read") return; var l = el("label"), i = el("input"); i.type = "radio"; i.name = "s"; i.value = o[0]; i.checked = !set.firstChild; add(set, add(l, i, el("b", "", o[1]))); }); add(M, set);
    add(M, add(el("div", "who"), face(a.user), add(el("span"), el("b", "", a.user.name), el("small", "", a.user.email)), button("Switch", function () { fetch("/api/auth/logout", { method: "POST" }).then(signIn, signIn); })));
    var err = el("p", "note err"), go = el("div", "go"), decide = function (yes) { [].forEach.call(go.children, function (b) { b.disabled = true; }); err.textContent = "";
      send("/api/oauth/ask" + Q, "POST", { yes: yes, scope: (set.querySelector(":checked") || {}).value, user: a.user.id }).then(function (j) { location.replace(j.to); setTimeout(function () { stop(yes ? "Connected" : "Not connected", a.place.kind === "app" ? "You can close this page and go back to the app." : "You can close this page."); }, 2500); }, function (e) { err.textContent = e.message; [].forEach.call(go.children, function (b) { b.disabled = false; }); }); };
    add(M, add(go, button("Cancel", function () { decide(false); }), button("Connect", function () { decide(true); })), err, el("p", "note", "Only connect if you started this yourself."));
  }

  /* ---------- the ones that can get in ---------- */
  function copy(text) { var d = el("div", "copy"); return add(d, el("code", "", text), button("Copy", function (b) { navigator.clipboard.writeText(text).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); }); })); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 2 ? "now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  function list(j) {
    M.textContent = ""; add(M, el("h1", "", "Agents"));
    if (!j.agents) add(M, button("Sign in", signIn, "big"));
    else if (j.agents.length) {
      add(M, el("h2", "", "Connected"));
      j.agents.forEach(function (a) { var r = el("div", "ag"); add(M, add(r, el("i", "", a.name[0].toUpperCase()), add(el("span"), el("b", "", a.name), el("small", "", (/write/.test(a.scope) ? "Can edit" : "Can read") + " \u00b7 used " + ago(a.used))), button("Remove", function (b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Remove?"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Remove"; }, 3500); return; } b.disabled = true; send("/api/agents", "DELETE", { id: a.id }).then(load, function (e) { b.disabled = false; b.textContent = e.message; }); }))); });
    }
    add(M, el("h2", "", "Claude Code"), copy("claude mcp add --transport http spacebar " + j.address), el("h2", "", "Claude and other apps"), copy(j.address));
  }
  function load() { return get("/api/agents").then(list, function (e) { if (e.status === 401) list(e.body); else stop("That didn\u2019t load", e.message); }); }
  /* in a shadow root, so the page's styles and these stay apart; the colours and letters are the page's (connect.css, :host) */
  function open() {
    if (D) return; var host = el("div"), root = host.attachShadow({ mode: "open" }), css = el("link"), d = D = el("dialog"), x = button("", function () { d.close(); }, "x");
    css.rel = "stylesheet"; css.href = "/connect.css"; x.setAttribute("aria-label", "Close"); x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    d.setAttribute("aria-label", "Agents"); d.tabIndex = -1; d.autofocus = true; M = el("main"); add(root, css, add(d, x, M)); document.body.appendChild(host);
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { D = null; host.remove(); });
    Promise.all([load(), new Promise(function (ok) { css.onload = css.onerror = ok; })]).then(function () { d.showModal(); d.focus(); });
  }
  if (!M) window.HubConnect = { open: open }; else if (!asking) location.replace("/projects.html#agents"); else get("/api/oauth/ask" + Q).then(ask, function (e) { stop("This can\u2019t be connected", e.message); });
})();
