/* /connect: an agent asks to get into Studio (it sends the person here with ?client_id=…), or, opened on its own, the agents that already
   can, and how to add one. The agent's name and address are its own words: always shown as text, never as markup. */
(function () {
  "use strict";
  var M = document.getElementById("m"), Q = location.search, asking = /[?&]client_id=/.test(Q);
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { [].slice.call(arguments, 1).forEach(function (c) { if (c) p.appendChild(c); }); return p; }
  function button(text, fn, cls) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", function () { fn(b); }); return b; }
  function face(user) { if (user.picture && /^https:/.test(user.picture)) { var i = el("img"); i.src = user.picture; i.alt = ""; i.referrerPolicy = "no-referrer"; return i; } return el("i", "", (user.name || "?")[0].toUpperCase()); }
  function signIn() { location.href = "/api/auth/login?next=" + encodeURIComponent(location.pathname + Q.replace(/&signin=failed/, "")); }
  function get(u, o) { return fetch(u, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "That didn\u2019t work. Try again."); e.status = r.status; e.body = j; throw e; } return j; }); }); }
  function send(u, method, body) { return get(u, { method: method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  function home(text) { var a = el("a", "b", text || "Go to Studio"); a.href = "/notes.html"; a.style.marginTop = "20px"; return a; }
  function stop(title, text) { M.textContent = ""; add(M, el("h1", "", title), el("p", "", text), home()); }

  /* ---------- the question ---------- */
  function ask(a) {
    M.textContent = ""; document.title = "Connect " + a.name + " \u00b7 Spacebar";
    var pair = el("div", "pair"), me = el("img"), arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); me.src = "/favicon.svg"; me.alt = "";
    arrow.setAttribute("viewBox", "0 0 24 24"); arrow.setAttribute("fill", "none"); arrow.setAttribute("stroke", "currentColor"); arrow.setAttribute("stroke-width", "2"); arrow.setAttribute("stroke-linecap", "round"); arrow.setAttribute("stroke-linejoin", "round"); arrow.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M4 9h15l-4-4M20 15H5l4 4"); arrow.appendChild(path);
    add(M, add(pair, el("i", "", a.name[0].toUpperCase()), arrow, me), el("h1", "", a.name + " wants to use your Studio"));
    add(M, el("p", "", a.place.kind === "local" ? "It runs on this computer." : a.place.kind === "app" ? "You\u2019ll go back to the app \u201c" + a.place.name + "\u201d." : "You\u2019ll go back to " + a.place.name + "."));
    if (!a.user) { add(M, button("Sign in with Google", signIn, "big"), el("p", "note", "Only go on if you started this yourself.")); return; }
    var set = el("fieldset", "opt"); set.setAttribute("aria-label", "What it can do");
    [["write", "Read and change", "Notes, folders and files it adds. Changes can be taken back."], ["read", "Only read", "Look at notes and folders, change nothing."]].forEach(function (o) { if (o[0] === "write" && a.scope === "read") return; var l = el("label"), i = el("input"); i.type = "radio"; i.name = "s"; i.value = o[0]; i.checked = !set.firstChild; add(set, add(l, i, add(el("span"), el("b", "", o[1]), el("small", "", o[2])))); }); add(M, set);
    add(M, add(el("div", "who"), face(a.user), add(el("span"), el("b", "", a.user.name), el("small", "", a.user.email)), button("Switch", signIn)));
    var err = el("p", "note err"), go = el("div", "go"), decide = function (yes) { [].forEach.call(go.children, function (b) { b.disabled = true; }); err.textContent = "";
      send("/api/oauth/ask" + Q, "POST", { yes: yes, scope: (set.querySelector(":checked") || {}).value, user: a.user.id }).then(function (j) { location.replace(j.to); setTimeout(function () { stop(yes ? "Connected" : "Not connected", a.place.kind === "app" ? "You can close this page and go back to the app." : "You can close this page."); }, 2500); }, function (e) { err.textContent = e.message; [].forEach.call(go.children, function (b) { b.disabled = false; }); }); };
    add(M, add(go, button("Cancel", function () { decide(false); }), button("Connect", function () { decide(true); })), err, el("p", "note", "Only connect if you started this yourself. You can remove it at any time."));
  }

  /* ---------- the ones that can get in ---------- */
  function copy(text) { var d = el("div", "copy"); return add(d, el("code", "", text), button("Copy", function (b) { navigator.clipboard.writeText(text).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); }); })); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 2 ? "now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  function list(j) {
    M.className = "wide"; M.textContent = ""; var back = el("a", "back", "\u2190 Studio"); back.href = "/notes.html"; add(M, back, el("h1", "", "Agents"), el("p", "", "Let Claude or another AI agent write notes, make folders and add files in your Studio."));
    if (!j.agents) add(M, button("Sign in with Google", signIn, "big"));
    else if (j.agents.length) {
      add(M, el("h2", "", "Connected"));
      j.agents.forEach(function (a) { var r = el("div", "ag"); add(M, add(r, el("i", "", a.name[0].toUpperCase()), add(el("span"), el("b", "", a.name), el("small", "", (/write/.test(a.scope) ? "Reads and changes" : "Only reads") + " \u00b7 used " + ago(a.used))), button("Remove", function (b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Remove?"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Remove"; }, 3500); return; } b.disabled = true; send("/api/agents", "DELETE", { id: a.id }).then(load, function (e) { b.disabled = false; b.textContent = e.message; }); }))); });
    }
    add(M, el("h2", "", "Claude Code"), copy("claude mcp add --transport http spacebar " + j.address), el("h2", "", "Claude, and other apps"), copy(j.address), el("p", "note", "In Claude: Settings, Connectors, Add custom connector, then paste this address. A page here will ask you before anything is connected."));
  }
  function load() { return get("/api/agents").then(list, function (e) { if (e.status === 401) list(e.body); else stop("That didn\u2019t load", e.message); }); }
  if (asking) get("/api/oauth/ask" + Q).then(ask, function (e) { stop("This can\u2019t be connected", e.message); }); else load();
})();
