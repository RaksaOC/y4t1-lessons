/* A link that isn't open to this person: they can ask to be let in. And the owner's side of that, from the email (?ask=<request>).
   The server's side is app/api/share/people. */
(function () {
  "use strict";
  var LOCK = '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>', SENT = '<path d="M20.5 3.5L10 14M20.5 3.5L14 20.500l-4-6.500-6.500-4z"/>'.replace(/\.500/g, ".5"), IN = '<path d="M5 12.5l4.5 4.5L19 7.5"/>', PERSON = '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.500 5.500"/>'.replace(/\.500/g, ".5");
  var $ = function (s) { return document.querySelector(s); };
  function card(icon, title, text, buttons) {
    var ed = $("#ed"), c = document.createElement("div"); $("#title").hidden = true; $("#when").textContent = ""; $(".tools").hidden = true; ed.removeAttribute("aria-busy"); document.title = title + " \u00b7 Spacebar";
    c.className = "ask"; c.innerHTML = '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icon + "</svg></i><h1></h1><p></p><div></div><small role=\"status\"></small>"; c.querySelector("h1").textContent = title; c.querySelector("p").textContent = text;
    (buttons || []).forEach(function (b) { var x = document.createElement("button"); x.type = "button"; x.textContent = b[0]; x.className = "key" + (b[2] ? " " + b[2] : ""); x.addEventListener("click", function () { b[1](c); }); c.querySelector("div").appendChild(x); }); ed.replaceChildren(c); return c;
  }
  function post(b) { return fetch("/api/share/people", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw Object.assign(new Error(j.error || ""), { status: r.status }); return j; }); }); }
  function signIn() { location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search); }
  function off(c, v) { [].forEach.call(c.querySelectorAll("button"), function (b) { b.disabled = v; }); }
  function bad(c) { return function (e) { off(c, false); c.querySelector("small").textContent = e.status === 429 && e.message ? e.message : "That didn\u2019t work. Try again in a moment."; }; }

  /* ---------- someone who came to the link ---------- */
  function show(id, j) {
    if (j.asked === "no") return card(LOCK, "Not shared with you", "The owner said no to your request.");
    if (j.asked) return wait(id);
    if (!j.me) return card(LOCK, "Only for people who were invited", "Sign in with the address the invitation went to, or to ask the owner.", [["Sign in", signIn]]);
    var c = card(LOCK, "You need access", "Ask the owner to let you in. They\u2019ll see your name and " + j.me + ".", [["Ask for access", function (c) { off(c, true); post({ do: "ask", id: id }).then(function (r) { if (r.in) location.reload(); else wait(id); }, bad(c)); }]]); c.querySelector("button").focus();
  }
  function wait(id) {
    card(SENT, "Request sent", "You\u2019ll get an email when the owner says yes. This page opens by itself.");
    var t = setInterval(function () { if (document.hidden) return; fetch("/api/share?id=" + encodeURIComponent(id), { cache: "no-store" }).then(function (r) { if (r.ok || r.status === 404) return location.reload(); if (r.status === 403) return r.json().then(function (j) { if (j.asked !== "yes") { clearInterval(t); show(id, j); } }); }).catch(function () {}); }, 12000);
  }

  /* ---------- the owner, with a request to answer ---------- */
  function answer(ask) {
    fetch("/api/share/people?ask=" + encodeURIComponent(ask), { credentials: "same-origin", cache: "no-store" }).then(function (r) {
      if (r.status === 401) return card(PERSON, "Someone asks to come in", "Sign in to answer.", [["Sign in", signIn]]); if (r.status === 404) return card(IN, "Nothing to answer", "This request was answered already, or it was sent to another account.", [["Go to Spacebar", function () { location.href = "/projects"; }]]); if (!r.ok) throw 0;
      return r.json().then(function (j) {
        var who = j.ask.name || j.ask.email, say = function (edit) { return function (c) { off(c, true); post({ do: "answer", item: j.item, kind: j.kind, ask: j.ask.id, edit: edit }).then(function () { card(IN, edit === null ? "Not let in" : who + (edit ? " can edit now" : " can read now"), edit === null ? "They can\u2019t open it." : "They get an email with the link.", [["Go to Spacebar", function () { location.href = "/projects"; }]]); }, bad(c)); }; };
        card(PERSON, who + " asks to open \u201c" + j.title + "\u201d", j.ask.email, [["Can read", say(false)], ["Can edit", say(true)], ["No", say(null), "no"]]);
      });
    }).catch(function () { card(LOCK, "It couldn\u2019t be opened", "Check your connection.", [["Try again", function () { location.reload(); }]]); });
  }
  window.ShareAsk = { show: show, answer: answer };
})();
