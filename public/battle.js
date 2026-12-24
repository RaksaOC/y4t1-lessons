/* Class battle: make a game or join one with a code, then answer together. The server runs the game (lib/battle.ts); this page
   draws whatever it says and sends the taps back. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, app = $("#app"), leaveBtn = $("#leave");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var get = function (s, k, d) { try { var v = JSON.parse(s.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var set = function (s, k, v) { try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  var KEEP = "hub-battle", SEAT = "battle-seat", LET = "ABCDEFGH", root = document.documentElement, fx = $("#fx"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hit = function (n, a) { BattleSound.hit(n, a); }, timers = [], after = function (ms, f) { timers.push(setTimeout(f, ms)); }, say = function (t) { $("#say").textContent = t; };
  var opts = Object.assign({ name: "", subjects: [], n: 10, secs: 30 }, get(localStorage, KEEP, {}));
  var info = null, seat = get(sessionStorage, SEAT, null), es = null, G = null, ends = 0, raf = 0, sig = "", err = "", busy = false;
  var wantCode = (new URLSearchParams(location.search).get("c") || "").toUpperCase().slice(0, 5);

  function post(body) {
    return fetch("/api/battle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "That didn't work. Try again."); return j; }); },
        function () { throw new Error("No connection."); });
  }
  function act(what, extra) { if (seat) post(Object.assign({ do: what, c: seat.c, k: seat.k }, extra)).catch(function () { /* the stream shows where the game really is */ }); }

  /* ---------- in and out ---------- */
  function enter(body) {
    if (busy) return; busy = true; err = "";
    set(localStorage, KEEP, opts);
    post(body).then(function (s) { seat = { c: s.c, k: s.k }; set(sessionStorage, SEAT, seat); connect(); }, function (e) { err = e.message; home(); }).finally(function () { busy = false; });
  }
  function connect() {
    if (es) es.close();
    history.replaceState(null, "", "?c=" + seat.c);
    es = new EventSource("/api/battle?c=" + encodeURIComponent(seat.c) + "&k=" + encodeURIComponent(seat.k));
    es.onmessage = function (e) { var v = JSON.parse(e.data); if (v.gone) return out("That game is over."); var was = G; G = v; ends = performance.now() + v.left; draw(was); };
    es.onerror = function () { if (es && es.readyState === 2) check(es, seat); };
  }
  /* a closed stream can also mean a reload or a server hiccup, so the seat is given up only when the server says the game is gone */
  function check(was, s) {
    fetch("/api/battle?c=" + encodeURIComponent(s.c) + "&k=" + encodeURIComponent(s.k) + "&check=1").then(function (r) { return r.status === 404 ? r.json() : {}; }, function () { return {}; }).then(function (j) {
      if (es !== was) return;
      if (j.error === "gone") out(G ? "That game is over." : ""); else setTimeout(function () { if (es === was) connect(); }, 1500);
    });
  }
  function out(why) {
    if (es) es.close(); es = null; G = null; sig = ""; quiet(); delete root.dataset.phase; music("theme");
    if (seat) wantCode = why ? "" : seat.c;
    seat = null; try { sessionStorage.removeItem(SEAT); } catch (e) { /* storage blocked */ }
    err = why || ""; home();
  }
  leaveBtn.addEventListener("click", function () { act("leave"); out(""); wantCode = ""; history.replaceState(null, "", location.pathname); home(); });

  /* ---------- new game or join ---------- */
  var ARROW = '<svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  function go(what, label, off) { return '<button type="button" class="go" data-do="' + what + '"' + (off ? " disabled" : "") + ">" + label + ARROW + "</button>"; }
  function pickOne(name, list, now) { return '<div class="opt-row" role="group">' + list.map(function (x) { return '<button type="button" class="' + (x === now ? "on" : "") + '" data-' + name + '="' + x + '" aria-pressed="' + (x === now) + '">' + x + "</button>"; }).join("") + "</div>"; }
  var tab = wantCode ? "join" : "new";
  function home() {
    leaveBtn.hidden = true;
    if (!info) return;
    var form = $("#form"), first = !form;
    if (first) { app.innerHTML = '<div class="split"><div class="art"><h1>Class battle</h1></div><div class="side" id="form"></div></div>'; form = $("#form"); idle(); }
    var name = '<div class="row"><label for="name">Your name</label><input id="name" maxlength="20" autocomplete="nickname" value="' + esc(opts.name) + '"></div>';
    var body = tab === "join" ? '<input class="code" id="code" aria-label="Code" placeholder="CODE" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(wantCode) + '"><div class="rows">' + name + "</div>" + go("join", "Join")
      : '<div class="subs" role="group" aria-label="Subjects">' + info.subjects.map(function (x, i) { var y = opts.subjects.indexOf(x.id) > -1; return '<button type="button" class="' + (y ? "on" : "") + '" data-s="' + x.id + '" aria-pressed="' + y + '">' + esc(x.name) + "</button>"; }).join("") + '</div><div class="rows">' + name + '<div class="row"><span>Questions</span>' + pickOne("n", info.counts, opts.n) + '</div><div class="row"><span>Seconds each</span>' + pickOne("t", info.seconds, opts.secs) + "</div></div>" + go("create", "Create game", !opts.subjects.length);
    form.classList.toggle("still", !first && form.dataset.tab === tab);
    if (form.dataset.tab !== tab) { var old = $(".slab", form); form.innerHTML = '<div class="tabs" role="tablist"><span class="slab' + (old ? (tab === "join" ? " b" : "") : tab === "new" ? " b" : "") + '"></span><button type="button" role="tab" data-tab="join">Join</button><button type="button" role="tab" data-tab="new">New game</button></div><div id="err"></div><div id="body" style="display:contents"></div>'; form.dataset.tab = tab; void form.offsetWidth; $(".slab", form).classList.toggle("b", tab === "new"); }
    [].forEach.call(form.querySelectorAll("[data-tab]"), function (b) { b.setAttribute("aria-selected", b.dataset.tab === tab); });
    $("#err").outerHTML = '<div id="err"' + (err ? ' class="err" role="alert">' + esc(err) : " hidden>") + "</div>";
    var had = $("#body"); had.innerHTML = body;
  }
  function needName() { if (opts.name.trim()) return false; err = "Add your name first."; home(); $("#name").focus(); return true; }
  function join() { var c = $("#code").value.trim().toUpperCase(); wantCode = c; if (needName()) return; if (c.length !== 5) { err = "The code has 5 characters."; home(); return $("#code").focus(); } enter({ do: "join", c: c, name: opts.name }); }
  app.addEventListener("input", function (e) { if (e.target.id === "name") opts.name = e.target.value; if (e.target.id === "code") wantCode = e.target.value.toUpperCase(); });
  app.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.target.id === "code" || (e.target.id === "name" && wantCode))) join(); });

  /* ---------- the game ---------- */
  function ranked() { return G.players.slice().sort(function (a, b) { return b.score - a.score || a.name.localeCompare(b.name); }); }
  function placeOf(p) { return 1 + G.players.filter(function (x) { return x.score > p.score; }).length; }
  function mine() { return G.players.filter(function (p) { return p.id === G.me; })[0]; }
  /* you on the left; on the right whoever leads, or the one closest behind you */
  function rival() { var f = G.foe && G.players.filter(function (p) { return p.id === G.foe; })[0]; if (f) return f; var me = mine(), o = G.players.filter(function (p) { return p !== me; }); return o.sort(function (a, b) { return (b.hpWas > 0) - (a.hpWas > 0) || b.was - a.was || b.on - a.on || a.name.localeCompare(b.name); })[0]; }
  function fighter(side, p, hp, score) { if (!p) return "<span></span>"; var t = '<span class="n">' + esc(p.name) + '</span><span class="m">' + money(p[score]) + "</span>"; return '<div class="gs ' + side + (p[hp] <= 34 ? " low" : "") + (p[hp] ? "" : " down") + '" style="--hp:' + p[hp] + '%">' + t + '<div class="top" aria-hidden="true">' + t + "</div></div>"; }
  var drained = -1;
  function shoot() {
    if (drained === G.at) return; drained = G.at;
    [["l", mine()], ["r", rival()]].forEach(function (x) { var el = $(".gs." + x[0]), p = x[1]; if (!el || !p) return; el.style.setProperty("--hp", p.hp + "%"); el.classList.toggle("low", p.hp <= 34); el.classList.toggle("down", !p.hp); if (p.hp < p.hpWas) el.classList.add("ouch"); [].forEach.call(el.querySelectorAll(".m"), function (m) { countUp(m, p.was, p.score, 900); }); });
  }

  /* ---------- the film (battle3d/film.js): only on screens that can draw it ---------- */
  var film = null;
  function loadFilm() { return calm ? Promise.reject() : new Promise(function (f) { requestAnimationFrame(function () { setTimeout(f, 350); }); }).then(function () { return import("./battle3d/film.js"); }).then(function (m) { return m.prepare().then(function () { return (film = m); }); }); }
  function idle() { var a = $(".art"); stage(false); document.body.classList.toggle("on-art", !!a); if (!a) return; if (film) film.idle(a); else loadFilm().then(function () { if (a.isConnected) film.idle(a); }).catch(function () { /* the plain sunset stays */ }); }
  /* one scene for the whole game: it plays behind the question, and when the sheet of answers drops it carries on into the shot */
  var scene = $("#stage");
  function stage(on) { document.body.classList.toggle("on-scene", on); if (!on) document.body.classList.remove("acting", "cut"); }
  function hurt() { var f = rival(); if (film) film.scars(1 - mine().hp / 100, f ? 1 - f.hp / 100 : 0); }
  function open(now) { var h = innerHeight, s = $(".sheet"); if (!film) return; if (document.body.classList.contains("acting")) { var r = Math.min(1, innerWidth / h / (innerWidth > h ? 2.39 : document.body.classList.contains("cut") ? 1.34 : 1.2)); film.frame((1 - r) / 2, r, now); } else if (s) { var from = ($(".duel").getBoundingClientRect().top + scrollY) / h; film.frame(from, Math.min(1, ($(".gap").getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(root).getPropertyValue($(".shown") ? "--gap-s" : "--gap")) * h / 100) / h) - from, now); } }
  function face(chain) {
    stage(true); if (calm) return; var go = function () { hurt(); open(!chain); film.face(scene, chain); };
    if (film) go(); else loadFilm().then(function () { if (G && $(".sheet") && !document.body.classList.contains("acting")) { chain = false; go(); } }).catch(function () { /* the plain sunset stays */ });
  }
  function acting(on) { document.body.classList.toggle("acting", on); if (!on) document.body.classList.remove("cut"); if (on) scrollTo(0, 0); open(); }
  addEventListener("resize", function () { if (document.body.classList.contains("on-scene")) open(); });
  function movie(title) { document.body.classList.add("cut"); acting(true); fx.innerHTML = '<div class="movie fin' + (film ? "" : " plain") + '"><h2>' + esc(title) + "</h2></div>"; }
  function shootout(done) {
    var me = mine(), foe = rival(), took = G.shot === "took", f = film.TIMES[took ? "took" : "hit"], close = me.gain && foe.gain;
    if (close) { fx.innerHTML = '<h2 class="call">' + esc(took ? foe.name + " was faster" : "You were faster") + "</h2>"; say($(".call").textContent); }
    hit("fire", { me: took, fire: f.fire, impact: f.impact }); after(f.fire * 1000, function () { flash("#ffe9c0"); }); after(f.impact * 1000, function () { shoot(); if (took) splatter(); });
    film.shootout(scene, took ? "took" : "hit", done);
  }
  /* someone goes down. seen from behind me, or from behind the winner when I am only watching */
  var filmed = -1;
  function finisher(win, lose, done) {
    filmed = G.phase === "reveal" ? G.at : -1;
    var lost = lose === mine(), title = lost ? "You bit the dust" : win === mine() ? "You got " + lose.name : win.name + " got " + lose.name, end = function () { fx.textContent = ""; done(); }; if (film) film.scars(0, 0); say(lose.name + " is down");
    movie(title); var f = film && film.TIMES[lost ? "lost" : "won"];
    if (!film) { $("h2", fx).style.animationDelay = "0s"; hit(lost ? "wrong" : "right"); return after(2200, end); }
    hit("finish", { me: lost, fire: f.fire, impact: f.impact, knees: f.knees, thud: f.thud, spin: (lost ? f.sheath[1] : f.sheath[0]) - 0.42 });
    after(f.fire * 1000, function () { flash("#ffe9c0"); }); after(f.impact * 1000, shoot); film.finish(scene, !lost, end);
  }
  function quiet() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; root.style.setProperty("--heat", 0); root.classList.remove("hot"); fx.textContent = ""; if (film) film.stop(); }
  var money = function (n) { return "$" + n; };
  function flash(c) { if (calm) return; var i = document.createElement("i"); i.style.background = c; fx.append(i); setTimeout(function () { i.remove(); }, 700); }
  /* shot: blood across the edges of the screen, thinning out in the middle so the answer stays readable */
  function splatter() {
    var w = innerWidth, h = innerHeight, m = Math.min(w, h), r = Math.random, s = "", i, a, x, y, z;
    for (i = 0; i < 46; i++) { a = r() * 6.28; z = m * (0.008 + 0.06 * Math.pow(r(), 3)); x = w / 2 + Math.cos(a) * w * (0.4 + 0.13 * r()); y = h / 2 + Math.sin(a) * h * (0.4 + 0.13 * r());
      s += '<ellipse cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" rx="' + (z * (1 + r() * 0.7)).toFixed(1) + '" ry="' + z.toFixed(1) + '" transform="rotate(' + (a * 57.3).toFixed(0) + " " + x.toFixed(0) + " " + y.toFixed(0) + ')"/>';
      if (z > m * 0.024) s += '<rect class="run" x="' + (x - z * 0.14).toFixed(1) + '" y="' + y.toFixed(0) + '" width="' + (z * 0.28).toFixed(1) + '" height="' + (z * (2 + 3 * r())).toFixed(0) + '" rx="' + (z * 0.14).toFixed(1) + '"/>'; }
    var b = document.createElement("div"); b.className = "blood"; b.innerHTML = '<svg viewBox="0 0 ' + w + " " + h + '"><filter id="wet"><feTurbulence baseFrequency=".035" numOctaves="2"/><feDisplacementMap in="SourceGraphic" scale="' + (m * 0.03).toFixed(0) + '"/></filter><g filter="url(#wet)">' + s + "</g></svg>"; fx.append(b); setTimeout(function () { b.remove(); }, 3200);
  }
  function jolt() { app.classList.remove("jolt"); void app.offsetWidth; app.classList.add("jolt"); }
  function countUp(el, from, to, ms) { if (calm || from === to) { el.textContent = money(to); return; } var t0 = performance.now(); (function f() { var x = Math.min(1, (performance.now() - t0) / ms); el.textContent = money(Math.round(from + (to - from) * (1 - Math.pow(1 - x, 3)))); if (x < 1 && el.isConnected) requestAnimationFrame(f); })(); }

  /* the scores before this question first; then points land and players slide past each other */
  function board(ol) {
    var list = ranked().slice(0, 5), me = mine(), max = Math.max(1, ranked()[0].score); if (list.indexOf(me) < 0) list.push(me);
    var place = function (p, k) { return 1 + G.players.filter(function (x) { return x[k] > p[k]; }).length; };
    ol.innerHTML = list.slice().sort(function (a, b) { return b.was - a.was || a.name.localeCompare(b.name); }).map(function (p) { return '<li data-id="' + p.id + '" class="' + (p.id === G.me ? "me" : "") + (p.on ? "" : " off") + '" style="--w:' + p.was / max * 100 + '%"><span class="p">' + place(p, "was") + '</span><span class="n">' + esc(p.name) + '</span><span class="t"><i></i><u></u><span class="hp' + (p.hp <= 34 ? " low" : "") + '"><s style="--hp:' + p.hpWas + '%"></s></span></span><span class="s">' + money(p.was) + "</span></li>"; }).join("");
    after(calm ? 0 : 900, function () {
      var rows = {}, y = {}; [].forEach.call(ol.children, function (li) { rows[li.dataset.id] = li; y[li.dataset.id] = li.offsetTop; });
      list.forEach(function (p) { var li = rows[p.id]; ol.append(li); li.style.setProperty("--w", p.score / max * 100 + "%"); $(".p", li).textContent = place(p, "score"); $(".hp s", li).style.setProperty("--hp", p.hp + "%"); li.classList.toggle("down", !p.hp); $("u", li).textContent = p.gain ? "+" + money(p.gain) : ""; $(".t", li).classList.toggle("full", p.score / max > 0.9); countUp($(".s", li), p.was, p.score, 700); });
      if (list.some(function (p) { return rows[p.id].offsetTop < y[p.id]; })) hit("pass");
      if (!calm) list.forEach(function (p) { var li = rows[p.id], d = y[p.id] - li.offsetTop; if (!d) return; li.style.zIndex = d > 0 ? 2 : 1; li.animate([{ transform: "translateY(" + d + "px)" }, { transform: "translateY(" + d + "px) scale(" + (d > 0 ? 1.04 : 0.97) + ")", offset: 0.2 }, { transform: "none" }], { duration: 750, easing: "cubic-bezier(.3,.9,.3,1)" }); });
    });
  }
  function music(m) { BattleSound.music(m); }
  function draw(was) {
    leaveBtn.hidden = false;
    if (was && was.phase !== G.phase) quiet();
    root.dataset.phase = G.phase; if (G.phase !== "lobby") document.body.classList.remove("on-art");
    if (G.phase !== "end") music(G.phase === "lobby" ? "theme" : G.phase === "ask" ? "duel" : "");
    if (G.phase === "lobby") lobby(was); else if (G.phase === "count") count(); else if (G.phase === "end") end(was); else question(was);
  }
  function lobby(was) {
    var hostName = (G.players.filter(function (p) { return p.host; })[0] || {}).name || "the host";
    if (sig !== "lobby") {
      sig = "lobby"; loadMath();
      app.innerHTML = '<div class="split lob"><div class="art"><h1>Class battle</h1></div><div class="side"><div class="join"><div><b>' + G.code + "</b><small>" + esc(location.host) + '/battle.html</small></div><div class="qr"></div></div><p class="wait">' + esc(G.subjects.join(", ")) + " · " + G.n + " questions · " + G.secs + ' s</p><ul class="who"></ul><div class="act"></div></div></div>'; idle();
      import("./viewers/qr.js").then(function (m) { var q = $(".qr"); if (q) q.innerHTML = m.svg(location.origin + "/battle.html?c=" + G.code); }).catch(function () { var q = $(".qr"); if (q) q.remove(); });
    }
    if (was && G.players.length > was.players.length) hit("join");
    var ul = $(".who"), ids = {};
    G.players.forEach(function (p) { ids[p.id] = 1; var li = ul.querySelector('[data-id="' + p.id + '"]'); if (!li) { li = document.createElement("li"); li.dataset.id = p.id; li.innerHTML = "<b>" + esc(p.name) + "</b>"; ul.append(li); } li.className = (p.id === G.me ? "me" : "") + (p.on ? "" : " off"); });
    [].slice.call(ul.children).forEach(function (li) { if (!ids[li.dataset.id]) li.remove(); });
    var a = G.players.length < 2 ? '<p class="wait">Waiting for a rival</p>' : G.host ? go("start", "Start") : '<p class="wait">Waiting for ' + esc(hostName) + "</p>";
    if ($(".act").dataset.v !== a) { $(".act").dataset.v = a; $(".act").innerHTML = a; }
  }
  function count() {
    if (sig === "count") return; sig = "count";
    stage(false); app.innerHTML = '<div class="clash"></div>'; var box = $(".clash");
    [[3, 3800, "--t2"], [2, 2850, "--t3"], [1, 1900, "--t4"], ["Draw!", 950, "--acc"]].forEach(function (s) {
      var wait = ends - performance.now() - s[1]; if (wait < -300) return;
      after(Math.max(0, wait), function () { while (box.children.length > 1) box.firstChild.remove(); box.insertAdjacentHTML("beforeend", '<b style="--c:var(' + s[2] + ')"' + (s[0] > 0 ? "" : ' class="word"') + "><span>" + s[0] + "</span></b>"); say(s[0]); if (s[0] > 0) hit("count"); else hit("go"); });
    });
  }
  function options() {
    var q = G.q; return '<div class="opts" role="group" aria-label="Answers">' + q.opts.map(function (o, i) { return '<button type="button" class="opt' + (i === q.pick ? " on" : "") + '" style="--i:' + i + '" data-o="' + i + '"' + (G.phase === "reveal" || q.pick >= 0 ? " disabled" : "") + '><div class="in"><b>' + LET[i] + "</b><span>" + o + "</span><em></em></div></button>"; }).join("") + "</div>";
  }
  function question(was) {
    var q = G.q, shown = G.phase === "reveal", key = G.phase + G.at + ":" + q.pick;
    var on = G.players.filter(function (p) { return p.on; }), n = on.filter(function (p) { return p.done; }).length, count = n + " of " + on.length + " in";
    if (sig === key) { if (!shown) { if ($("#cnt").textContent !== count) { if (was && was.at === G.at && n > was.players.filter(function (p) { return p.on && p.done; }).length) hit("other"); $("#cnt").textContent = count; } if (!$(".gs.r") && rival()) $(".duel").lastChild.outerHTML = fighter("r", rival(), "hpWas", "was"); } else paintHost(); return; }
    var before = sig, same = before.indexOf("ask" + G.at + ":") === 0; sig = key;
    app.innerHTML = '<div class="ask' + (same ? " still" : "") + (q.pick >= 0 && !shown ? " picked" : "") + '"><div class="duel">' + fighter("l", mine(), "hpWas", "was") + '<div class="clock"><b></b></div>' + fighter("r", rival(), "hpWas", "was") + '</div><div class="gap"></div><div class="sheet"><div class="bar"><i></i></div><div class="meta"><span>' + (G.at + 1) + " of " + G.n + " · " + esc(q.src) + '</span><span id="cnt">' + (shown ? "" : count) + '</span></div><div class="q">' + (G.double ? '<b class="dbl">Final question ×2</b>' : "") + "<div>" + q.q + '</div></div><div id="after"></div>' + options() + "</div></div>";
    typeset();
    if (!shown) { if (!same) { drained = -1; acting(false); hit("slam"); scrollTo(0, 0); face(before !== "count" && film); } tick(); return; }
    $(".bar").style.visibility = "hidden";
    if (same && !calm) {
      var rv = rival(), next = function () {
        fx.textContent = ""; var me = mine(), ko = me.hpWas && !me.hp, got = rv && rv.hpWas && !rv.hp;
        if (rv && got && !ko) finisher(me, rv, reveal); else if (rv && ko && !got) finisher(rv, me, reveal); else if (film && rv && G.shot) shootout(function () { fx.textContent = ""; reveal(true); }); else reveal();
      };
      hit("drum"); if (film) { hurtWas(); acting(true); film.standoff(scene, next); } else after(900, next);
    } else { drained = -1; reveal(); }
  }
  function hurtWas() { var f = rival(); film.scars(1 - mine().hpWas / 100, f ? 1 - f.hpWas / 100 : 0); }
  function reveal(shot) {
    var q = G.q, me = mine(), good = q.pick === q.a;
    $(".ask").classList.add("shown");
    [].forEach.call(app.querySelectorAll(".opt"), function (b, i) { b.classList.remove("on"); if (i === q.a) b.classList.add("ok"); else if (i === q.pick) b.classList.add("bad"); $("em", b).textContent = q.counts[i] || ""; });
    shot = shot === true; shoot(); hit(good ? "right" : "wrong", shot || filmed === G.at); if (!good && !shot) splatter(); if (!shot) jolt(); acting(false); face(shot);
    var word = good ? "+" + money(me.gain) : q.pick >= 0 ? "Missed" : "Too slow"; say(good ? "Right, " + me.gain + " points" : word);
    $("#after").innerHTML = '<div class="said' + (good ? "" : " no") + '"><b>' + word + (me.streak > 1 ? "<i>" + me.streak + " in a row</i>" : "") + '</b><span id="host"></span></div><ol class="board"></ol><p class="why">' + (q.why ? q.why + " " : "") + '<a href="' + esc(q.href) + '" target="_blank" rel="noopener">Open lesson</a></p>';
    paintHost(); typeset(); board($(".board")); scrollTo(0, 0);
  }
  function paintHost() { var h = $("#host"), t = G.at === G.n - 1 ? "Results" : "Next question"; if (h && !!h.firstChild !== G.host) h.innerHTML = G.host ? '<button type="button" class="go next" data-do="next" title="' + t + '" aria-label="' + t + '">' + ARROW + "</button>" : ""; }
  function end(was) {
    var again = G.host && G.players.length > 1 ? go("start", "Play again") : "";
    if (sig === "end") { if ($(".act").innerHTML !== again && $(".act").dataset.on) $(".act").innerHTML = again; return; }
    sig = "end";
    var list = ranked(), top = list.filter(function (p) { return placeOf(p) === 1; }), me = mine(), live = was && was.phase === "reveal" && !calm;
    var title = !list[0].score ? "No points" : top.indexOf(me) > -1 ? (top.length > 1 ? "You tied" : "You win") : top.map(function (p) { return p.name; }).join(" and ") + (top.length > 1 ? " win" : " wins");
    app.innerHTML = '<div class="end"><h2></h2><ol class="board"></ol><div class="act"></div><div class="podium">' + [1, 0, 2].map(function (i) { var p = list[i]; return p ? '<div class="p' + (i + 1) + '"><section><small>' + placeOf(p) + "</small><strong>" + esc(p.name) + "</strong><b>" + money(p.score) + "</b></section></div>" : ""; }).join("") + "</div></div>";
    scrollTo(0, 0);
    var foe = list[1] && list[0].score > list[1].score ? (list[0] === me ? list[1] : list.indexOf(me) === 1 ? me : list[1]) : null;
    if (live && foe && filmed !== was.at) { app.firstChild.style.visibility = "hidden"; return finisher(list[0], foe, podium); }
    podium();
    function podium() {
    app.firstChild.style.visibility = ""; stage(false); if (film) film.stop(); music("win");
    var t = 300;
    [3, 2, 1].forEach(function (n) { if (!list[n - 1]) return; after(live ? t : 0, function () { $(".podium .p" + n).classList.add("up"); if (live) { hit("step", n); jolt(); } }); t += n === 2 ? 1500 : 1000; });
    after(live ? t - 550 : 0, function () {
      $(".end h2").textContent = title; say(title); if (live) hit("win"); if (list[0].score && !calm) confetti();
      $(".board").innerHTML = list.slice(3).map(function (p) { return '<li class="' + (p.id === G.me ? "me" : "") + '" style="--w:' + p.score / Math.max(1, list[0].score) * 100 + '%"><span class="p">' + placeOf(p) + '</span><span class="n">' + esc(p.name) + '</span><span class="t"><i></i></span><span class="s">' + money(p.score) + "</span></li>"; }).join("");
      $(".act").dataset.on = 1; $(".act").innerHTML = G.host && G.players.length > 1 ? go("start", "Play again") : "";
    });
    }
  }
  function confetti() {
    var c = document.createElement("canvas"), x = c.getContext("2d"), w = c.width = innerWidth, h = c.height = innerHeight, bits = [], look = getComputedStyle(root), cols = ["--fill", "--hi", "--ink", "--ok", "--muted"].map(function (n) { return look.getPropertyValue(n).trim() || look.getPropertyValue("--ink").trim(); }), t0 = performance.now(), last = t0; fx.append(c);
    for (var i = 0; i < 190; i++) { var side = i % 2; bits.push({ x: side ? w : 0, y: h * 0.8, vx: (side ? -1 : 1) * (0.15 + Math.random() * 0.85) * w * 0.9, vy: -(0.5 + Math.random() * 0.8) * h * 1.25, r: Math.random() * 6, s: 6 + Math.random() * 8, c: cols[i % 5] }); }
    (function f(now) { if (!c.isConnected) return; var d = Math.min(0.04, (now - last) / 1000); last = now; x.clearRect(0, 0, w, h);
      bits.forEach(function (b) { b.vy += h * 1.1 * d; b.vx *= 1 - 0.9 * d; b.vy = Math.min(b.vy, h * 0.42); b.x += b.vx * d; b.y += b.vy * d; b.r += 5 * d; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.scale(1, Math.cos(b.r * 1.7)); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 3, b.s, b.s / 1.5); x.restore(); });
      if (now - t0 < 6000) requestAnimationFrame(f); else c.remove(); })(last);
  }
  function tick() {
    cancelAnimationFrame(raf);
    var ring = $(".bar i"), num = $(".clock b"), next = 0;
    (function step() {
      if (!ring.isConnected || G.phase !== "ask") return;
      var now = performance.now(), left = Math.max(0, ends - now), heat = Math.max(0, Math.min(1, 1 - left / Math.min(12000, G.total * 0.7)));
      ring.style.transform = "scaleX(" + left / G.total + ")"; num.textContent = Math.ceil(left / 1000); root.style.setProperty("--heat", heat.toFixed(3)); root.classList.toggle("hot", left < 5000 && left > 0);
      if (now >= next && left) { hit("beat", heat); next = now + (left < 5000 ? 300 : left < 10000 ? 500 : 900); }
      if (left) raf = requestAnimationFrame(step);
    })();
  }
  function choose(i) { if (!G || G.phase !== "ask" || G.q.pick >= 0 || i >= G.q.opts.length) return; G.q.pick = i; act("answer", { at: G.at, pick: i }); hit("lock"); if (navigator.vibrate) navigator.vibrate(30); question(); }

  var mj = null;
  function loadMath() {
    if (!mj) mj = new Promise(function (ok) {
      window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]] }, svg: { fontCache: "global" }, startup: { typeset: false, ready: function () { MathJax.startup.defaultReady(); ok(); } } };
      var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"; s.async = true; document.head.appendChild(s);
    });
    return mj;
  }
  function typeset() {
    if (!/\\\(|\\\[/.test(app.innerHTML)) return;
    loadMath().then(function () { return MathJax.typesetPromise([app]); }).catch(function () { /* the formula stays as text */ });
  }

  app.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.o) return choose(+d.o);
    if (d.s) { var i = opts.subjects.indexOf(d.s); if (i > -1) opts.subjects.splice(i, 1); else opts.subjects.push(d.s); return home(); }
    if (d.n) { opts.n = +d.n; return home(); }
    if (d.t) { opts.secs = +d.t; return home(); }
    if (d.tab) { tab = d.tab; err = ""; return home(); }
    if (d.do === "join") return join();
    if (d.do === "create") { if (!needName()) enter({ do: "create", subjects: opts.subjects, n: opts.n, secs: opts.secs, name: opts.name }); return; }
    if (d.do === "start") return act("start");
    if (d.do === "next") return act("next", { at: G.at });
  });
  addEventListener("keydown", function (e) {
    if (!G || G.phase !== "ask" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input")) return;
    var i = LET.indexOf(e.key.toUpperCase()); if (i < 0) i = "12345678".indexOf(e.key); if (e.key.length === 1 && i > -1) { e.preventDefault(); choose(i); }
  });

  /* browsers allow sound only after a tap or a key */
  ["pointerdown", "keydown"].forEach(function (n) { addEventListener(n, BattleSound.wake, { capture: true, passive: true }); });
  var snd = $("#snd");
  function paintSound() { var m = BattleSound.muted(); $("#vol").value = m ? 0 : BattleSound.level() * 100; snd.title = m ? "Sound on" : "Sound off"; snd.setAttribute("aria-label", snd.title); snd.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>' + (m ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11"/>') + "</svg>"; }
  music("theme");
  snd.addEventListener("click", function () { BattleSound.toggle(); paintSound(); }); $("#vol").addEventListener("input", function () { BattleSound.level(this.value / 100); paintSound(); }); paintSound();

  if (seat && wantCode && seat.c !== wantCode) seat = null;
  fetch("/api/battle").then(function (r) { return r.json(); }).then(function (j) {
    info = j; opts.subjects = opts.subjects.filter(function (s) { return j.subjects.some(function (x) { return x.id === s; }); });
    if (seat) connect(); else home();
  }).catch(function () { app.innerHTML = '<p class="wait">No connection.</p>'; });
})();
