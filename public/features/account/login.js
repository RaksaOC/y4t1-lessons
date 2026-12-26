/* /login: Google, or an email address and a password (the server's side is src/app/api/auth/email). ?next=/page is where to go afterwards,
   ?new=1 opens on making an account, #reset=… comes from the "new password" email,
   ?desktop=… from the desktop app: signed in here, one press signs in there too (src/app/api/auth/desktop). */
(function () {
  "use strict";
  var M = document.getElementById("m"), Q = new URLSearchParams(location.search), next = Q.get("next") || "/projects", email = "", google = true, mail = true;
  if (!/^\/(?!\/)[^\s\\]*$/.test(next)) next = "/projects";
  var desk = (/^[\w-]{43}$/.exec(Q.get("desktop") || "") || [])[0]; if (desk) next = "/login?desktop=" + desk;
  var reset = (/^#reset=([\w-]{20,80})$/.exec(location.hash) || [])[1]; if (location.hash) history.replaceState(null, "", location.pathname + location.search); /* the link's secret doesn't stay in the address bar */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { [].slice.call(arguments, 1).forEach(function (c) { if (c) p.appendChild(c); }); return p; }
  function send(b) { return fetch("/api/auth/email", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(typeof j.error === "string" && r.status !== 403 ? j.error : "That didn\u2019t work. Try again."); e.gone = j.gone; throw e; } return j; }); }, function () { throw new Error("No connection. Check your internet."); }); }
  function done() { location.replace(next); }
  function link(text, fn) { var b = el("button", "", text); b.type = "button"; b.addEventListener("click", function () { fn(b); }); return b; }
  function links() { return add.apply(null, [el("div", "ln")].concat([].slice.call(arguments))); }
  /* one field: [name, label, type, autocomplete] */
  function field(f) {
    var l = el("label", "", f[1]), i = el("input"); i.name = f[0]; i.type = f[2]; i.autocomplete = f[3]; i.required = f[0] !== "name"; i.maxLength = f[2] === "password" ? 200 : f[0] === "name" ? 60 : 200; if (f[0] === "email") { i.value = email; i.autocapitalize = "off"; i.spellcheck = false; i.addEventListener("input", function () { email = i.value; }); }
    if (f[2] !== "password") return add(l, i);
    var b = el("button", "", "Show"), w = el("span", "pw"); b.type = "button"; b.addEventListener("click", function () { var s = i.type === "password"; i.type = s ? "text" : "password"; b.textContent = s ? "Hide" : "Show"; i.focus(); }); return add(l, add(w, i, b));
  }
  /* a form: its fields, what its key says, and what to do with the answers */
  function form(fields, label, go) {
    var f = el("form"), err = el("p", "err"), k = el("button", "keycap l", label); f.noValidate = true; err.setAttribute("role", "alert"); fields.forEach(function (x) { f.appendChild(x.nodeType ? x : field(x)); }); add(f, err, k);
    f.addEventListener("submit", function (e) {
      e.preventDefault(); if (k.disabled) return; var v = {}, empty = null; [].forEach.call(f.querySelectorAll("input"), function (i) { v[i.name] = i.value; var no = i.required && !i.value.trim(); i.setAttribute("aria-invalid", no); if (no && !empty) empty = i; }); if (empty) { empty.focus(); return; }
      k.disabled = true; err.textContent = ""; go(v).catch(function (x) { k.disabled = false; err.textContent = x.message; if (x.gone && x.then) x.then(); });
    }); return f;
  }
  function page(title, note) { M.textContent = ""; document.title = title + " \u00b7 Spacebar"; add(M, el("h1", "", title)); if (note) M.appendChild(note); }
  function focus() { var i = M.querySelector("input:not([value]),input"); if (i && matchMedia("(hover:hover)").matches) (i.value ? M.querySelectorAll("input")[1] || i : i).focus(); }
  function para() { var p = el("p"); [].forEach.call(arguments, function (x) { p.appendChild(x.nodeType ? x : document.createTextNode(x)); }); return p; }
  var G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  function withGoogle() { if (!google) return; var a = el("a", "keycap l k2"); a.href = "/api/auth/login?next=" + encodeURIComponent(next); a.innerHTML = G + "Continue with Google"; add(M, a, el("div", "or", "or")); }

  function signIn() {
    page("Sign in"); withGoogle();
    add(M, form([["email", "Email", "email", "username"], ["password", "Password", "password", "current-password"]], "Sign in", function (v) { return send({ do: "in", email: v.email, password: v.password }).then(done); }),
      links(mail ? link("Forgot password?", forgot) : null, mail ? link("Create an account", signUp) : null)); focus();
  }
  function signUp() {
    page("Create an account"); withGoogle(); var last;
    var again = function () { return send({ do: "up", email: last.email, name: last.name, password: last.password }); };
    var legal = el("p", "legal"); [["By going on you agree to the "], ["Terms", "/terms"], [" and "], ["Privacy", "/privacy"], [" pages."]].forEach(function (x) { if (!x[1]) return legal.appendChild(document.createTextNode(x[0])); var a = el("a", "", x[0]); a.href = x[1]; a.target = "_blank"; legal.appendChild(a); });
    add(M, form([["name", "Name", "text", "name"], ["email", "Email", "email", "username"], ["password", "Password, 8 characters or more", "password", "new-password"]], "Create account", function (v) { last = v; return again().then(function (j) { code(j.id, v.email, again); }); }), links(link("I have an account", signIn)), legal); focus();
  }
  function code(id, to, again) {
    page("Check your email", para("We sent a code to ", el("b", "", to))); var i = el("input", "code"), l = el("label"); i.name = "code"; i.required = true; i.inputMode = "numeric"; i.autocomplete = "one-time-code"; i.maxLength = 7; i.setAttribute("aria-label", "The 6 digits from the email");
    var f = form([add(l, i)], "Continue", function (v) { return send({ do: "code", id: id, code: v.code }).then(done, function (e) { i.select(); throw e; }); });
    i.addEventListener("input", function () { i.value = i.value.replace(/\D/g, "").slice(0, 6); if (i.value.length === 6) f.requestSubmit(); });
    add(M, f, links(link("Send a new code", function (b) { b.disabled = true; again().then(function (j) { id = j.id; i.value = ""; f.querySelector(".err").textContent = ""; b.textContent = "Sent"; setTimeout(function () { b.textContent = "Send a new code"; b.disabled = false; }, 20000); }, function (e) { b.disabled = false; f.querySelector(".err").textContent = e.message; }); }), link("Change email", signUp))); i.focus();
  }
  function forgot() {
    page("Forgot password", para("We\u2019ll email you a link to choose a new one."));
    add(M, form([["email", "Email", "email", "username"]], "Send link", function (v) { return send({ do: "forgot", email: v.email, next: next }).then(function () { page("Check your email", para("If ", el("b", "", v.email), " has an account, a link is on its way. It works for 30 minutes.")); add(M, links(link("Back to sign in", signIn))); }); }), links(link("Back to sign in", signIn))); focus();
  }
  function fresh() {
    send({ do: "link", token: reset }).then(function (j) {
      var u = el("input"); u.type = "email"; u.name = "username"; u.autocomplete = "username"; u.value = j.email; u.hidden = true; /* so a password manager knows whose it is */
      page("New password", para("For ", el("b", "", j.email))); add(M, form([u, ["password", "New password, 8 characters or more", "password", "new-password"]], "Save and sign in", function (v) { return send({ do: "reset", token: reset, password: v.password }).then(done); })); M.querySelector(".pw input").focus();
    }, function (e) { page("That link is old", para(e.message)); add(M, links(link("Send a new link", forgot))); });
  }

  /* the desktop app asked: a code for it, which only works there */
  function toApp(me) {
    page("Open the app", para("Signed in as ", el("b", "", me.email))); var err = el("p", "err"), k = el("button", "keycap l", "Open Spacebar"); k.type = "button"; err.setAttribute("role", "alert");
    k.addEventListener("click", function () {
      if (k.disabled) return; k.disabled = true; err.textContent = "";
      fetch("/api/auth/desktop", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "ticket", challenge: desk }) }).then(function (r) { if (!r.ok) throw r; return r.json(); })
        .then(function (j) { location.href = "spacebar://signin?code=" + j.code; k.disabled = false; k.textContent = "Open it again"; }, function () { k.disabled = false; err.textContent = "That didn\u2019t work. Try again."; });
    });
    add(M, add(el("form"), err, k), links(link("Use another account", function (b) { b.disabled = true; fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).then(signIn, function () { b.disabled = false; }); }))); k.focus();
  }

  /* what this server offers, and whether someone is signed in already */
  fetch("/api/auth/me", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (me) {
    if (me.google === false) google = false; if (me.mail === false) mail = false;
    if (reset) return fresh(); if (me.user) return desk ? toApp(me.user) : done();
    if (Q.get("new") && mail) signUp(); else signIn();
    if (Q.get("signin") === "failed") { var e = M.querySelector(".err"); e.textContent = "Google sign-in didn\u2019t finish. Try again."; }
  });
})();
