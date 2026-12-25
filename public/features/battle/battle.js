/* Class battle: make a game or join one with a code, then answer together, one against one (a duel) or a whole class (multiplayer). The server runs the game (src/server/battle/battle.ts); this page
   draws whatever it says and sends the taps back. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, app = $("#app"), leaveBtn = $("#leave");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var get = function (s, k, d) { try { var v = JSON.parse(s.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var set = function (s, k, v) { try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  var KEEP = "hub-battle", SEAT = "battle-seat", LET = "ABCDEFGH", root = document.documentElement, fx = $("#fx"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hit = function (n, a) { BattleSound.hit(n, a); }, timers = [], after = function (ms, f) { timers.push(setTimeout(f, ms)); }, say = function (t) { $("#say").textContent = t; };
  var opts = Object.assign({ name: "", mode: "duel", pick: {}, n: 10, secs: 30, rounds: 5, pace: 15 }, get(localStorage, KEEP, {})); /* pick: lesson -> true, or some of its chapters */
  if (Array.isArray(opts.subjects)) opts.subjects.forEach(function (x) { opts.pick[x] = true; }); delete opts.subjects;
  var info = null, seat = get(sessionStorage, SEAT, null), es = null, G = null, ends = 0, raf = 0, sig = "", err = "", busy = false;
  var cards = null, asked = new URLSearchParams(location.search), wantCode = (asked.get("c") || "").toUpperCase().slice(0, 5), openL = "", seenL = "", look = "";

  /* inside the landing page (features/landing/battle-demo.html): the same game, in a room of its own (/battle3d/demo.js) */
  var DEMO = root.hasAttribute("data-demo"), room = null;
  function post(body, wait) {
    return fetch("/api/battle", { method: "POST", signal: wait && AbortSignal.timeout ? AbortSignal.timeout(wait) : undefined, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "That didn't work. Try again."); return j; }); },
        function () { throw new Error("No connection."); });
  }
  /* sent again when the connection drops it or hangs; the server takes each answer only once */
  function act(what, extra, tried) {
    if (room) return room.act(what, extra || {}); if (!seat) return; var s = seat, n = tried || 0;
    post(Object.assign({ do: what, c: s.c, k: s.k }, extra), 2500).catch(function (e) { if (e.message === "No connection." && n < 5 && seat === s) setTimeout(function () { if (seat === s) act(what, extra, n + 1); }, 300 + 300 * n); });
  }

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
    es.onmessage = function (e) { hear(JSON.parse(e.data)); };
    es.onerror = function () { if (es && es.readyState === 2) check(es, seat); };
  }
  function hear(v) {
    if (v.gone) return out("That game is over."); if (v.tick) return counted(v.tick); [v.q, v.game && v.game.q].forEach(function (q) { if (q) { q.q = QuizMCQ.safe(q.q); q.opts = q.opts.map(QuizMCQ.safe); q.why = QuizMCQ.safe(q.why || ""); } }); if (v.q) { if (!/^\/notes\?/.test(v.q.href || "")) v.q.href = ""; } var was = G; G = v; ends = performance.now() + v.left; draw(was);
  }
  /* a closed stream can also mean a reload or a server hiccup, so the seat is given up only when the server says the game is gone */
  function check(was, s) {
    fetch("/api/battle?c=" + encodeURIComponent(s.c) + "&k=" + encodeURIComponent(s.k) + "&check=1").then(function (r) { return r.status === 404 ? r.json() : {}; }, function () { return {}; }).then(function (j) {
      if (es !== was) return;
      if (j.error === "gone") out(G ? "That game is over." : ""); else setTimeout(function () { if (es === was) connect(); }, 1500);
    });
  }
  function out(why) {
    if (es) es.close(); es = null; G = null; sig = ""; quiet(); away(); delete root.dataset.phase; delete root.dataset.look; music("theme");
    if (seat) wantCode = why ? "" : seat.c;
    seat = null; try { sessionStorage.removeItem(SEAT); } catch (e) { /* storage blocked */ }
    err = why || ""; home();
  }
  leaveBtn.addEventListener("click", function () { if (DEMO) return rest(); act("leave"); out(""); wantCode = ""; history.replaceState(null, "", location.pathname); home(); });

  /* ---------- new game or join ---------- */
  var ARROW = '<svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  function go(what, label, off) { return '<button type="button" class="go" data-do="' + what + '"' + (off ? " disabled" : "") + ">" + label + ARROW + "</button>"; }
  function pickOne(name, list, now) { return '<div class="opt-row" role="group">' + list.map(function (x) { return '<button type="button" class="' + (x === now ? "on" : "") + '" data-' + name + '="' + x + '" aria-pressed="' + (x === now) + '">' + x + "</button>"; }).join("") + "</div>"; }
  /* what to ask: every lesson with a quiz, by project; a lesson opens to choose its chapters */
  var CARDS = '<svg viewBox="0 0 44 26" aria-hidden="true"><path d="M3.5 6.6 14 2.3l7 17.2-10.5 4.3z"/><path d="M23.4 1.6h12.2a1.8 1.8 0 0 1 1.8 1.8v19.2a1.8 1.8 0 0 1-1.8 1.8H23.4a1.8 1.8 0 0 1-1.8-1.8V3.4a1.8 1.8 0 0 1 1.8-1.8zm6.1 6.2-1.5 3.4-3.6.3 2.8 2.4-.9 3.6 3.2-1.9 3.2 1.9-.9-3.6 2.8-2.4-3.6-.3z" fill-rule="evenodd"/></svg>';
  var HAT = '<g transform="translate(X 0)"><ellipse cx="0" cy="8" rx="8" ry="2.2"/><path d="M-4 7.5L-3 2q3 1.5 6 0L4 7.5zM-3.2 10.5a3.2 3.2 0 0 0 6.4 0zM-7 26c0-7 3-10 7-10s7 3 7 10z"/></g>', DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>', TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function lesson(id) { return info.lessons.filter(function (l) { return l.id === id; })[0]; }
  function chosen(l) { var p = opts.pick[l.id]; return !p ? [] : p === true ? l.chapters : l.chapters.filter(function (c) { return p.indexOf(c.id) > -1; }); }
  function count1(cs) { return cs.reduce(function (n, c) { return n + c.n; }, 0); }
  function total() { return info.lessons.reduce(function (n, l) { return n + count1(chosen(l)); }, 0); }
  function setPick(l, ids) { if (!ids.length) delete opts.pick[l.id]; else opts.pick[l.id] = ids.length === l.chapters.length ? true : ids; }
  function found() { var W = look.toLowerCase().split(/\s+/).filter(Boolean); return info.lessons.filter(function (l) { var t = [l.title, l.course, l.folder, l.project.name].concat(l.chapters.map(function (c) { return c.name; })).join(" ").toLowerCase(); return W.every(function (w) { return t.indexOf(w) > -1; }); }); }
  function groups(L) { var out = [], by = {}; L.forEach(function (l) { var g = by[l.project.id]; if (!g) out.push(g = by[l.project.id] = { p: l.project, list: [] }); g.list.push(l); }); return out; }
  function rowsOf() {
    var G2 = groups(found()); if (!G2.length) return HubStates.empty({ title: "Nothing found", small: true }).outerHTML;
    return G2.map(function (g) {
      var all = g.list.every(function (l) { return chosen(l).length === l.chapters.length; });
      return '<section><h3 style="--c:' + (/^#[0-9a-f]{3,8}$/i.test(g.p.color) ? g.p.color : "#54a9ff") + '"><i></i><span>' + esc(g.p.name) + '</span><button type="button" data-g="' + esc(g.p.id) + '">' + (all ? "None" : "All") + "</button></h3>" + g.list.map(function (l) {
        var c = chosen(l), full = c.length === l.chapters.length, on = c.length > 0, wide = openL === l.id, sub = [l.course && l.course !== l.title ? l.course : "", l.folder].filter(Boolean).join(" \u00b7 ");
        return '<div class="ls' + (on ? " on" : "") + (wide ? " open" : "") + '"><button type="button" class="pickl" data-s="' + esc(l.id) + '" role="checkbox" aria-checked="' + (full ? "true" : on ? "mixed" : "false") + '"><span class="ck">' + (full ? TICK : on ? "<u></u>" : "") + '</span><span class="tt"><b>' + esc(l.title) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + '</span></button><button type="button" class="chs" data-x="' + esc(l.id) + '" aria-expanded="' + wide + '" aria-label="Chapters of ' + esc(l.title) + '">' + (on && !full ? c.length + " of " + l.chapters.length : l.chapters.length + (l.chapters.length === 1 ? " chapter" : " chapters")) + DOWN + "</button>"
          + (wide ? '<div class="chl">' + l.chapters.map(function (x, i) { var y = c.indexOf(x) > -1; return '<button type="button" data-l="' + esc(l.id) + '" data-ch="' + esc(x.id) + '" role="checkbox" aria-checked="' + y + '"><span class="ck">' + (y ? TICK : "") + "</span><span>" + esc(x.name) + "</span><em>" + x.n + "</em></button>"; }).join("") + "</div>" : "") + "</div>";
      }).join("") + "</section>";
    }).join("");
  }
  function picker() { return '<div class="pick">' + (info.lessons.length > 6 ? '<input id="look" type="search" placeholder="Search lessons" aria-label="Search lessons" autocomplete="off" value="' + esc(look) + '">' : "") + '<div class="pk" role="group" aria-label="Lessons">' + rowsOf() + "</div></div>"; }
  var tab = wantCode ? "join" : "new";
  function home() {
    leaveBtn.hidden = true;
    if (!info) return;
    var form = $("#form"), first = !form;
    var side = first && $(".side[data-first]"); if (side) { side.removeAttribute("data-first"); side.replaceChildren(); side.id = "form"; form = side; }
    else if (first) { app.innerHTML = '<div class="split"><div class="art"><h1>Class battle</h1></div><div class="side" id="form"></div></div>'; form = $("#form"); idle(); }
    var name = '<div class="row"><label for="name">Your name</label><input id="name" maxlength="20" autocomplete="nickname" value="' + esc(opts.name) + '"></div>';
    var body = tab === "join" ? '<input class="code" id="code" aria-label="Code" placeholder="CODE" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(wantCode) + '"><div class="rows">' + name + "</div>" + go("join", "Join")
      : !info.lessons.length ? HubStates.empty(info.signed ? { title: "No quizzes yet", text: "The questions come from the quizzes in your lessons.", go: ["Lessons", "/lessons"] } : { title: "Sign in to make a game", text: "The questions come from your lessons.", go: ["Sign in", "/login?next=/battle"] }).outerHTML
      : '<div class="modes" role="group" aria-label="Players">' + [["duel", "Duel", "One against one"], ["cards", "Last Hand", "Cards, 3 to " + info.seats.cards], ["multi", "Standoff", "Up to " + info.seats.multi]].map(function (m) { var y = opts.mode === m[0], two = m[0] === "duel"; return '<button type="button" class="m-' + m[0] + (y ? " on" : "") + '" data-m="' + m[0] + '" aria-pressed="' + y + '">' + (m[0] === "cards" ? CARDS + '<em>Best for 3+</em>' : '<svg viewBox="0 0 ' + (two ? 40 : 64) + ' 26" aria-hidden="true">' + (two ? [10, 30] : [8, 24, 40, 56]).map(function (x) { return HAT.replace("X", x); }).join("") + "</svg>") + "<b>" + m[1] + "</b><small>" + m[2] + "</small></button>"; }).join("") + "</div>" + picker()
      + '<div class="rows">' + name + '' + (opts.mode === "cards" ? '<div class="row"><span>Rounds</span>' + pickOne("r", info.rounds, opts.rounds) + '</div><div class="row"><span>Seconds each</span>' + pickOne("p", info.pace, opts.pace) : (opts.mode === "duel" ? "" : '<div class="row"><span>Questions' + (total() ? ' <small id="of">of ' + total() + "</small>" : "") + "</span>" + pickOne("n", info.counts, opts.n) + "</div>") + '<div class="row"><span>Seconds each</span>' + pickOne("t", info.seconds, opts.secs)) + "</div></div>" + go("create", "Create game", !total());
    form.classList.toggle("still", !first && form.dataset.tab === tab);
    if (form.dataset.tab !== tab) { var old = $(".slab", form); form.innerHTML = '<div class="tabs" role="tablist"><span class="slab' + (old ? (tab === "join" ? " b" : "") : tab === "new" ? " b" : "") + '"></span><button type="button" role="tab" data-tab="join">Join</button><button type="button" role="tab" data-tab="new">New game</button></div><div id="err"></div><div id="body" style="display:contents"></div>'; form.dataset.tab = tab; void form.offsetWidth; $(".slab", form).classList.toggle("b", tab === "new"); }
    [].forEach.call(form.querySelectorAll("[data-tab]"), function (b) { b.setAttribute("aria-selected", b.dataset.tab === tab); });
    $("#err").outerHTML = '<div id="err"' + (err ? ' class="err" role="alert">' + esc(err) : " hidden>") + "</div>";
    var had = $("#body"), pk = $(".pk", had), top = pk ? pk.scrollTop : 0, at = document.activeElement, key = at && had.contains(at) && ["m", "n", "t", "r", "p", "s", "x", "ch", "g"].map(function (k) { return at.dataset[k] !== undefined ? "[data-" + k + '="' + CSS.escape(at.dataset[k]) + '"]' + (at.dataset.l ? '[data-l="' + CSS.escape(at.dataset.l) + '"]' : "") : ""; }).join(""); had.innerHTML = body; pk = $(".pk", had); if (pk) { pk.scrollTop = top; var wide = openL !== seenL && $(".ls.open", pk); seenL = openL; if (wide) { var y0 = pk.getBoundingClientRect().top, y = wide.getBoundingClientRect(); if (y.top < y0 + 44 || y.bottom > y0 + pk.clientHeight) pk.scrollTop += y.top - y0 - 44; } } if (key && $(key, had)) $(key, had).focus({ preventScroll: true });
  }
  function needName() { if (opts.name.trim()) return false; err = "Add your name first."; home(); $("#name").focus(); return true; }
  function join() { var c = $("#code").value.trim().toUpperCase(); wantCode = c; if (needName()) return; if (c.length !== 5) { err = "The code has 5 characters."; home(); return $("#code").focus(); } enter({ do: "join", c: c, name: opts.name }); }
  app.addEventListener("input", function (e) { if (e.target.id === "look") { look = e.target.value; $(".pk").innerHTML = rowsOf(); } if (e.target.id === "name") opts.name = e.target.value; if (e.target.id === "code") wantCode = e.target.value.toUpperCase(); });
  app.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.target.id === "code" || (e.target.id === "name" && wantCode))) join(); });

  /* ---------- the game ---------- */
  /* What the winner says. The server picks which (LAST_WORDS in src/server/battle/battle.ts), so everyone reads the same one */
  var LINES = ["Class dismissed.", "Don\u2019t bring a guess to a gunfight.", "Gravity always wins. So do I.", "This galaxy ain\u2019t big enough for wrong answers.", "Should\u2019ve read the chapter, partner.", "Fastest brain this side of Saturn.", "One small step for me. One long nap for you.", "In space, no one can hear you guess.", "I don\u2019t miss deadlines either.", "School\u2019s out, partner.", "Tell the moon I said howdy.", "That\u2019s going on your permanent record."];
  function many() { return G.mode !== "duel"; }
  function hand() { return G.mode === "cards"; }
  function byId(id) { return G.players.filter(function (p) { return p.id === id; })[0]; }
  function mine() { return byId(G.me); }
  function game() { return G.players.filter(function (p) { return p.state !== "watch"; }); }
  function ranked() { return game().sort(function (a, b) { return a.place - b.place || a.name.localeCompare(b.name); }); }
  /* on the left you, or when you only watch, the first who plays; on the right whoever is best off of the rest */
  function lead() { var me = mine(); return me.state === "watch" ? game()[0] : me; }
  function rival() { var l = lead(); return game().filter(function (p) { return p !== l; }).sort(function (a, b) { return b.hpWas - a.hpWas || a.place - b.place || b.on - a.on; })[0]; }
  /* three or more stand in a circle for the whole game, also when somebody leaves */
  var circled = false;
  function ring() { if (G.phase === "lobby" || G.phase === "count" || G.at < 1 || !circled) circled = many() && (G.phase === "lobby" ? G.players : game()).length > 2; return circled; }
  function num(n) { return Math.round(n).toLocaleString("en-US"); }
  function pct(n) { return n / G.full * 100; }
  function fighter(side, p, hp) { if (!p) return "<span></span>"; var t = '<span class="n">' + esc(p.name) + '</span><span class="m">' + num(p[hp]) + "</span>", lag = '<div class="lag"></div>'; return '<div class="gs ' + side + (pct(p[hp]) <= 25 ? " low" : "") + (p[hp] ? "" : " down") + '" data-p="' + p.id + '" style="--hp:' + pct(p[hp]) + '%">' + t + lag + '<div class="top" aria-hidden="true">' + t + "</div></div>"; }
  /* everyone else at a glance: a small tile each, filled as high as their health */
  function posse(hp) {
    var l = lead(), list = game().filter(function (p) { return p !== l; }), n = list.length, rows = n < 6 ? 1 : n < 19 ? 2 : 3;
    return '<div class="posse' + (n < 6 ? " few" : "") + '" style="--n:' + Math.ceil(n / rows) + '">' + list.map(function (p) { return '<i class="' + (pct(p[hp]) <= 25 ? "low" : "") + (p[hp] ? "" : " down") + (p.on ? "" : " off") + '" data-p="' + p.id + '" title="' + esc(p.name) + '" style="--hp:' + pct(p[hp]) + '%"><b>' + esc(n < 6 ? p.name : p.name.slice(0, n < 19 ? 2 : 1)) + "</b></i>"; }).join("") + "</div>";
  }
  function against(hp) { return ring() ? posse(hp) : fighter("r", rival(), hp); }
  var drained = {};
  function drain(p) {
    if (!p || drained[p.id] === G.at) return; drained[p.id] = G.at; var el = $('.duel [data-p="' + p.id + '"]'); if (!el) return; el.style.setProperty("--hp", pct(p.hp) + "%"); el.classList.toggle("low", pct(p.hp) <= 25); el.classList.toggle("down", !p.hp); if (p.hp === p.hpWas) return;
    el.classList.add("ouch"); if (!el.classList.contains("gs")) return; [].forEach.call(el.querySelectorAll(".m"), function (m) { countUp(m, p.hpWas, p.hp, 900); }); var d = document.createElement("em"); d.className = "dmg"; d.textContent = "\u2212" + num(p.hpWas - p.hp); el.after(d); d.style.left = el.offsetLeft + el.offsetWidth / 2 + "px"; setTimeout(function () { d.remove(); }, 1900);
  }
  function shoot() { G.players.forEach(drain); }
  /* a duel shows how a hit came to be, like GeoGuessr: both scores, what lies between them, times the damage of this round, and only then the health drops */
  function sums() { return G.mode === "duel" && !!G.round && !!rival(); }
  function tally() {
    var l = lead(), r = rival(), gap = Math.abs(l.pts - r.pts), side = function (p, s, o) { return '<div class="ts ' + s + (p.pts > o.pts ? " top" : p.pts < o.pts ? " less" : "") + '"><span>' + esc(p.name) + "</span><b>" + num(p.pts) + "</b></div>"; };
    return '<div class="tally" aria-label="' + esc(l.name + " " + num(l.pts) + ", " + r.name + " " + num(r.pts) + (gap ? ", damage " + num(gap * G.times) : ", no damage")) + '">' + side(l, "l", r) + '<div class="tm' + (l.pts > r.pts ? " to-r" : "") + '">' + (gap ? (G.times > 1 ? '<span class="df">' + num(gap) + "<i>\u00d7" + G.times + "</i></span>" : "") + "<strong>\u2212" + num(gap * G.times) + "</strong>" : "<strong>=</strong>") + "</div>" + side(r, "r", l) + "</div>";
  }
  function addUp() {
    if (calm) return shoot(); var t = $(".tally"), at = G.at, l = lead(), r = rival(), hurts = l.pts !== r.pts; t.classList.add("run"); countUp($(".l b", t), 0, l.pts, 700); countUp($(".r b", t), 0, r.pts, 700);
    var step = function (ms, f) { after(ms, function () { if (G && G.at === at && t.isConnected) f(); }); };
    if (!hurts) return step(800, function () { t.classList.add("s1", "s3"); shoot(); }); step(850, function () { t.classList.add("s1"); hit("step", 1); }); if (G.times > 1) step(1500, function () { t.classList.add("s2"); hit("step", 2); }); step(G.times > 1 ? 2150 : 1350, function () { t.classList.add("s3"); shoot(); jolt(); });
  }

  /* ---------- the film (src/bundles/battle3d/film.js): only on screens that can draw it ---------- */
  var film = null;
  function loadFilm() { return calm ? Promise.reject() : new Promise(function (f) { requestAnimationFrame(function () { setTimeout(f, 350); }); }).then(function () { return import("/battle3d/film.js"); }).then(function (m) { return m.prepare().then(function () { return (film = m); }); }); }
  function idle() { var a = $(".art"); stage(false); document.body.classList.toggle("on-art", !!a); if (!a) return; if (G && hand()) { if (film) film.stop(); loadCards().then(function () { if (a.isConnected && G && G.phase === "lobby") cards.waiting(a, G); }).catch(function () { /* the plain dusk stays */ }); return; } if (film) street(a); else loadFilm().then(function () { if (a.isConnected) street(a); }).catch(function () { /* the plain dusk stays */ }); }
  /* Last Hand has its own scene (src/bundles/battle3d/cards.js), and a plain page for screens that cannot draw it */
  var plain = false;
  function loadCards() { return cards ? Promise.resolve(cards) : import("/battle3d/cards.js").then(function (m) { return m.prepare().then(function () { return (cards = m); }); }); }
  function away(lobby) { document.body.classList.remove("on-cards"); if (cards && !lobby) cards.stop(); }
  function table(was) {
    if (sig !== "play") {
      sig = "play"; stage(false); tagged(); if (film) film.stop(); if (cards) cards.stop(); app.innerHTML = ""; scrollTo(0, 0); document.body.classList.add("on-cards"); plain = false;
      loadCards().then(function () { if (!G || G.phase !== "play") return; cards.play(scene, app, { send: act, say: say, typeset: typeset, music: BattleSound.music, line: function () { return LINES[G.line % LINES.length]; } }); cards.show(G); }).catch(function (e) { console.warn(e); plain = true; if (G && G.phase === "play") flat(); });
    } else if (plain) flat(); else if (cards) cards.show(G);
  }
  var SUIT = { star: "\u2605", moon: "\u263e", planet: "\u25c9", rocket: "\u25b2" };
  function flat() {
    var g = G.game, me = g.me, inRound = g.stage === "ask" || g.stage === "act", pic = function (c) { return '<i class="fc ' + (c ? c[1] : "back") + '">' + (c ? c[0] + SUIT[c[1]] : "") + "</i>"; }, q = g.q, aim = g.aim && g.gun === G.me, dodge = g.stage === "dodge";
    music(g.stage === "ask" ? "duel" : "");
    app.innerHTML = '<div class="flat"><p><b>' + (g.stage === "cut" || ["hush", "draw", "tense", "drawn", "won"].indexOf(g.stage) > -1 ? "Final draw" : "Round " + g.round + " of " + g.rounds + (inRound ? " \u00b7 Question " + (g.turn + 1) + " of 3" : g.stage === "deal" ? "" : " \u00b7 Showdown")) + "</b></p><ul>" + g.seats.map(function (s) { var p = byId(s.id) || { name: "" }, cs = s.hand || Array(s.n).fill(null); return '<li class="' + (s.id === G.me ? "me" : "") + (g.hits.indexOf(s.id) > -1 ? " hit" : "") + (g.gun === s.id ? " gun" : "") + (s.alive ? "" : " gone") + '"><b>' + esc(p.name) + "</b><span>" + (s.alive ? "\u25cf".repeat(s.lives) : "Out") + "</span><p>" + cs.map(pic).join("") + "</p>" + (aim && s.id !== G.me && s.alive && g.hits.indexOf(s.id) < 0 ? '<button type="button" class="ib" data-who="' + esc(s.id) + '" title="Shoot" aria-label="Shoot">\u271b</button>' : s.fate ? "<em>" + (s.fate === "hit" ? "Hit" : "Dodged") + "</em>" : "") + "</li>"; }).join("") + "</ul>"
      + (me && (me.offer || me.drop) ? '<div class="deal"><b>' + (me.drop ? "Throw one back" : "Take one") + "</b>" + (me.offer || g.seats.filter(function (s) { return s.id === G.me; })[0].hand).map(function (c, i) { return '<button type="button" data-k="' + i + '">' + pic(c) + "</button>"; }).join("") + (me.offer ? '<button type="button" class="ib" data-k="-1" title="Leave" aria-label="Leave">\u2715</button>' : "") + "</div>" : "")
      + (q ? "<h3>" + (dodge ? "Dodge! " : "") + q.q + '</h3><div class="lh-an">' + q.opts.map(function (o, i) { return '<button type="button" data-f="' + i + '"' + (me && q.pick < 0 && q.a === undefined ? "" : " disabled") + ' class="' + (q.a === i ? "ok" : q.pick === i ? (q.a === undefined ? "mine" : "no") : "") + '"><s>' + LET[i] + "</s><span>" + o + "</span></button>"; }).join("") + "</div>" : "") + (g.stage === "cut" ? "<h2>Final draw: " + esc(names(g.pair.map(byId))) + "</h2>" : "") + (!me && mine().state !== "watch" ? "<h2>You\u2019re out</h2>" : "") + (g.stage === "won" ? "<h2>" + esc(g.gun === G.me ? "You win" : (byId(g.gun) || { name: "" }).name + " wins") + "</h2><h2>" + esc(LINES[G.line % LINES.length]) + "</h2>" : "") + "</div>"; typeset();
  }
  /* behind the first screens: the two of the duel, or everyone who joined, in their circle */
  function street(a) { tagged(); if (G && G.phase === "lobby" && ring()) { stand("lobby"); film.lobby(a); } else film.idle(a); }
  /* who stands in the circle. how: which health counts, before or after the shots */
  function stand(how) { film.circle((how === "lobby" ? G.players : game()).map(function (p) { var hp = how === "lobby" ? G.full : p[how]; return { id: p.id, up: hp > 0, hurt: 1 - hp / G.full }; }), G.me).catch(function () { /* fewer of them then */ }); }
  /* names above the heads, and what a hit cost */
  var tagBox = null;
  function tagged(on) {
    if (tagBox) tagBox.remove(); tagBox = null; if (!film) return; film.names(null); if (!on) return; var by = {};
    tagBox = document.createElement("div"); tagBox.className = "tags"; game().forEach(function (p) { var b = document.createElement("b"); b.innerHTML = "<span>" + esc(p.name) + "</span>"; b.hidden = true; by[p.id] = b; tagBox.append(b); }); tagBox.by = by; scene.append(tagBox);
    film.names(function (at) {
      if (!tagBox) return; var w = innerWidth, h = innerHeight, used = [];
      Object.keys(by).sort(function (x, y) { return by[y].classList.contains("hit") - by[x].classList.contains("hit") || (at[x] ? at[x][2] : 9) - (at[y] ? at[y][2] : 9); }).forEach(function (id) { var a = at[id], b = by[id], hide = !a || used.some(function (u) { return Math.abs(u[0] - a[0]) * w < 84 && Math.abs(u[1] - a[1]) * h < 28; }); b.hidden = hide; if (!hide) { used.push(a); b.style.transform = "translate(" + (a[0] * w).toFixed(1) + "px," + (a[1] * h).toFixed(1) + "px) translate(-50%,-100%)"; } });
    });
  }
  function tagHit(p) { var b = tagBox && tagBox.by[p.id]; if (!b || p.hp === p.hpWas || $("em", b)) return; b.classList.add("hit"); b.insertAdjacentHTML("beforeend", "<em>\u2212" + num(p.hpWas - p.hp) + "</em>"); }
  /* one scene for the whole game: it plays behind the question, and when the sheet of answers drops it carries on into the shot */
  var scene = $("#stage");
  function stage(on) { document.body.classList.toggle("on-scene", on); if (!on) document.body.classList.remove("acting", "cut"); }
  function hurt(k) { var f = rival(); if (film) film.scars(1 - lead()[k || "hp"] / G.full, f ? 1 - f[k || "hp"] / G.full : 0); }
  function open(now) { var h = innerHeight, s = $(".sheet"); if (!film) return; if (document.body.classList.contains("acting")) { var r = Math.min(1, innerWidth / h / (innerWidth > h ? 2.39 : document.body.classList.contains("cut") ? 1.34 : 1.2)); film.frame((1 - r) / 2, r, now); } else if (s) { var from = ($(".duel").getBoundingClientRect().top + scrollY) / h; film.frame(from, Math.min(1, ($(".gap").getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(root).getPropertyValue($(".shown") ? "--gap-s" : "--gap")) * h / 100) / h) - from, now); } }
  function face(chain) {
    stage(true); if (calm) return; var go = function () { tagged(); open(!chain); if (ring()) { stand("hp"); film.stand(scene, chain); } else { hurt(); film.face(scene, chain); } };
    if (film) go(); else loadFilm().then(function () { if (G && $(".sheet") && !document.body.classList.contains("acting")) { chain = false; go(); } }).catch(function () { /* the plain dusk stays */ });
  }
  function acting(on) { document.body.classList.toggle("acting", on); if (!on) document.body.classList.remove("cut"); if (on) scrollTo(0, 0); open(); }
  addEventListener("resize", function () { if (document.body.classList.contains("on-scene")) open(); });
  function movie(title, at) { document.body.classList.add("cut"); acting(true); fx.innerHTML = '<div class="movie fin' + (film ? "" : " plain") + '"><h2 style="animation-delay:' + (at || 0).toFixed(2) + 's">' + esc(title) + "</h2></div>"; }
  function caption(t) { if (!t) return; fx.insertAdjacentHTML("beforeend", '<h2 class="call">' + esc(t) + "</h2>"); say(t); }
  function names(list) { var f = list.slice(0, 3).map(function (p) { return p.name; }), r = list.length - f.length; return r ? f.join(", ") + " and " + r + " more" : f.length > 1 ? f.slice(0, -1).join(", ") + " and " + f[f.length - 1] : f[0]; }
  function fell() { return G.players.filter(function (p) { return p.hpWas && !p.hp && p.id !== G.me; }); }
  function sole() { return G.win.length === 1 ? byId(G.win[0]) : null; }
  function quip(win, at) { after(at * 1000, function () { var h = $(".movie h2", fx); if (!h) return; h.remove(); $(".movie", fx).insertAdjacentHTML("beforeend", '<blockquote class="quip">\u201c' + esc(LINES[G.line % LINES.length]) + "\u201d<cite>" + esc(win.name) + "</cite></blockquote>"); say(win.name + ": " + LINES[G.line % LINES.length]); }); }
  /* What a question came to, as the server says (round.kind), for two in the street */
  function shootout(done) {
    var k = G.round.kind, l = lead(), foe = rival(), took = k === "shot" && G.round.best.indexOf(l.id) < 0, name = k === "shot" ? (took ? "took" : "hit") : k, f = film.TIMES[name], both = took ? foe : l, close = k === "shot" && G.q.counts[G.q.a] > 1;
    caption(k === "miss" ? "You both missed" : k === "even" ? "Dead even" : close ? (both.id === G.me ? "You were faster" : both.name + " was faster") : "");
    if (k === "shot") hit("fire", { me: took, fire: f.fire, impact: f.impact }); else hit("volley", { shots: [f.fire, f.fire + 0.04], hits: [], whine: k === "miss" ? [f.impact - 0.2, f.impact] : [], clash: k === "even" ? f.impact : 0 });
    after(f.fire * 1000, function () { flash("#ffe9c0"); }); after(f.impact * 1000, function () { if (!sums()) shoot(); if (took && l.id === G.me) splatter(); });
    film.shootout(scene, name, done);
  }
  /* The same for a circle. o: kind, best, hurt; with win, that one puts the guns away at the end */
  function volley(o, done) {
    var p = film.plan(o), me = p.meHit(), win = o.win && byId(o.win), down = fell(), dead = o.hurt.some(function (h) { return h.fall && h.id === G.me; }), title = dead ? "You bit the dust" : o.kind === "miss" ? "Everyone missed" : o.kind === "even" ? "Dead even" : win ? (win.id === G.me ? "Last one standing" : win.name + " got everyone") : down.length ? names(down) + (down.length > 1 ? " are down" : " is down") : "";
    if (win) movie(title, p.last - 0.4); else caption(title); tagged(true);
    p.shots.forEach(function (x) { if (o.kind === "shot") after(x.land * 1000, function () { var q = byId(x.to.id); if (!q) return; drain(q); tagHit(q); if (q.id === G.me) splatter(); }); });
    after(p.shots.length ? p.shots[0].t * 1000 : 0, function () { flash("#ffe9c0"); });
    hit("volley", { shots: p.shots.map(function (x) { return x.t; }), hits: o.kind === "shot" ? p.shots.map(function (x) { return x.land; }) : [], me: me < 99 ? me : 0, falls: p.shots.filter(function (x) { return x.fall; }).map(function (x) { return x.land; }), whine: o.kind === "miss" ? [1, 1.3, 1.5] : [], clash: o.kind === "even" ? 0.96 : 0, show: win ? p.F : 0 });
    if (win) { after((p.F - 0.05) * 1000, function () { tagged(); }); quip(win, p.F + 0.5); }
    film.volley(scene, p, function () { fx.textContent = ""; done(); });
  }
  /* the last shot of a duel. seen from behind me, or from behind the winner when I am only watching */
  var filmed = -1;
  function finisher(win, lose, done) {
    var lost = lose === lead(), title = lose.id === G.me ? "You bit the dust" : win.id === G.me ? "You got " + lose.name : win.name + " got " + lose.name, end = function () { fx.textContent = ""; done(); }; if (film) film.scars(1 - lead().hpWas / G.full, 1 - rival().hpWas / G.full); tagged(); say(title);
    var f = film && film.TIMES[lost ? "lost" : "won"]; movie(title, f && f.knees - 0.5);
    if (!film) { quip(win, 1.2); hit(lost ? "wrong" : "right"); return after(4200, end); }
    var sheath = lost ? f.sheath[1] : f.sheath[0]; hit("finish", { me: lost, fire: f.fire, impact: f.impact, knees: f.knees, thud: f.thud, blow: f.flourish + 2.42, spin: sheath - 0.75 }); quip(win, f.flourish + 0.5);
    after(f.fire * 1000, function () { flash("#ffe9c0"); }); after(f.impact * 1000, function () { if (!sums()) shoot(); if (lose.id === G.me) splatter(); }); film.finish(scene, !lost, end);
  }
  /* the end of the game in pictures: the winner takes everyone who still stands */
  function finale(done) {
    var win = sole(), rest = game().filter(function (p) { return p !== win && p.hp; }); if (!win || !rest.length) return done(); if (!film || !ring()) return finisher(win, rest[0], done);
    stand("hp"); volley({ kind: "shot", best: [win.id], hurt: rest.map(function (p) { return { id: p.id, fall: true }; }), win: win.id }, done);
  }
  function quiet() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; root.style.setProperty("--heat", 0); root.classList.remove("hot"); fx.textContent = ""; tagged(); if (film) film.stop(); }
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
  function countUp(el, from, to, ms) { if (calm || from === to) { el.textContent = num(to); return; } var t0 = performance.now(); (function f() { var x = Math.min(1, (performance.now() - t0) / ms); el.textContent = num(from + (to - from) * (1 - Math.pow(1 - x, 3))); if (x < 1 && el.isConnected) requestAnimationFrame(f); })(); }

  /* the health before this question first; then the damage lands and players slide past each other */
  function board(ol) {
    var all = ranked(), list = all.slice(0, 5), me = mine(); if (list.indexOf(me) < 0 && me.place) list.push(me);
    ol.innerHTML = list.slice().sort(function (a, b) { return b.hpWas - a.hpWas || a.place - b.place; }).map(function (p) { return '<li data-id="' + p.id + '" class="' + (p.id === G.me ? "me" : "") + (p.on ? "" : " off") + (p.hpWas ? "" : " down") + '" style="--w:' + pct(p.hpWas) + '%"><span class="p"></span><span class="n">' + esc(p.name) + '</span><span class="t"><i></i><u></u></span><span class="s">' + num(p.hpWas) + "</span></li>"; }).join("");
    after(calm ? 0 : 900, function () {
      var rows = {}, y = {}; [].forEach.call(ol.children, function (li) { rows[li.dataset.id] = li; y[li.dataset.id] = li.offsetTop; });
      list.forEach(function (p) { var li = rows[p.id]; ol.append(li); li.style.setProperty("--w", pct(p.hp) + "%"); $(".p", li).textContent = p.place; li.classList.toggle("low", pct(p.hp) <= 25); li.classList.toggle("down", !p.hp); $("u", li).textContent = p.hp < p.hpWas ? "\u2212" + num(p.hpWas - p.hp) : ""; $(".t", li).classList.toggle("full", pct(p.hp) > 88); countUp($(".s", li), p.hpWas, p.hp, 700); });
      if (list.some(function (p) { return rows[p.id].offsetTop < y[p.id]; })) hit("pass");
      if (!calm) list.forEach(function (p) { var li = rows[p.id], d = y[p.id] - li.offsetTop; if (!d) return; li.style.zIndex = d > 0 ? 2 : 1; li.animate([{ transform: "translateY(" + d + "px)" }, { transform: "translateY(" + d + "px) scale(" + (d > 0 ? 1.04 : 0.97) + ")", offset: 0.2 }, { transform: "none" }], { duration: 750, easing: "cubic-bezier(.3,.9,.3,1)" }); });
    });
  }
  /* how each game is played: one thing at a time, with a picture. Behind the button in the bar, and once by itself for whoever has not played it yet */
  function gc(v, how) { var n = v ? v.slice(0, -1) : "", s = v ? { s: "star", m: "moon", p: "planet", r: "rocket" }[v.slice(-1)] : ""; return '<i class="gc ' + (v ? s : "back") + (how ? " " + how : "") + '">' + (v ? "<b>" + n + "</b><u>" + SUIT[s] + "</u>" : "") + "</i>"; }
  function gh(cs, sum, how) { return '<div class="gh ' + (how || "") + '"><p>' + cs.map(function (c) { return typeof c === "string" ? gc(c) : gc(c[0], c[1]); }).join("") + "</p>" + (sum ? "<strong>" + sum + "</strong>" : "") + "</div>"; }
  function gm(i, t, how, dots) { return '<div class="gm ' + (how || "") + '">' + Outlaws.mug(i) + (dots === undefined ? "" : '<s>' + "\u25cf".repeat(dots) + "\u25cb".repeat(3 - dots) + "</s>") + "<strong>" + t + "</strong></div>"; }
  function gb(n, hp, side, cost) { return '<div class="gb ' + side + '" style="--hp:' + hp / 60 + '%"><i></i><span>' + n + "</span><b>" + num(hp) + "</b>" + (cost ? "<em>\u2212" + cost + "</em>" : "") + "</div>"; }
  var TO = '<svg class="gt" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>', GUN = '<svg class="gg" viewBox="0 0 120 40"><path d="M4 20h70M88 20h12" stroke-dasharray="14 9"/><path d="M98 9l14 11-14 11z"/></svg>';
  var POINTS = ["Right and fast", '<div class="gs2"><b class="y">1,800</b><b class="y">1,200</b><b class="n">0</b><span>Fast</span><span>Slow</span><span>Wrong</span></div>', "A right answer is 1,000 to 2,000 points. Faster is more."], GROWS = ["Hits get bigger", '<div class="gx">' + [1, 1, 1, 1.5, 2, 2.5].map(function (x, i) { return '<b style="--h:' + x + '"' + (x > 1 ? ' class="n"' : "") + ">\u00d7" + x + "<i>" + (i + 1) + "</i></b>"; }).join("") + "</div>", "From question 4, every hit is multiplied."];
  var GUIDE = {
    cards: [
      ["Get close to 21", gh(["Ks", "8m"], "18", "y") + gh(["Ks", "8m", "6p"], "24", "n"), "But never over. J, Q and K count 10. An ace counts 1 or 11."],
      ["Right: you choose", gh(["9s", "5r"], "14") + TO + gh([["6m", "new"]], "20", "y"), "You see the next card. Take it or leave it. Answer fast and you see two."],
      ["Wrong: you must take it", gh(["9s", "5r"], "14") + TO + gh([["", "new"]], "?", "n"), "A hidden card goes into your hand. It can push you over 21."],
      ["Over 21? Fix it", gh(["Ks", "8m", ["6p", "out"]], "24", "n") + TO + gh(["Ks", "8m"], "18", "y"), "Your next right answer throws one card back."],
      ["Then the shootout", gm(0, "20", "y") + GUN + gm(2, "24", "n") + gm(3, "15"), "After 3 questions, closest to 21 shoots everyone over 21, or else the lowest hand. Exactly 21 shoots one more."],
      ["Shot at? Dodge", '<div class="gd"><b class="y">Right</b>' + gm(1, "Dodged", "y", 3) + '</div><div class="gd"><b class="n">Wrong</b>' + gm(1, "\u22121 life", "n", 2) + "</div>", "You get one question. You have 3 lives."],
      ["Last one alive wins", gm(1, "Out", "gone", 0) + gm(0, "Wins", "y win", 2) + gm(2, "Out", "gone", 0), "Rounds over? The best two draw: first right answer wins."]
    ],
    duel: [POINTS, ["The lower score gets hit", '<div class="gq"><p><b>1,800</b><i>\u2212</i><b>1,200</b><i>=</i><b class="n">600</b></p>' + gb("You", 6000, "l") + gb("Lin", 5400, "r", 600) + "</div>", "You lose the difference in health. Same score or both wrong: nobody is hurt."], GROWS, ["Zero health loses", '<div class="gq">' + gb("You", 2350, "l") + gb("Lin", 0, "r") + "</div>", "Both start with 6,000. The questions go on until someone is out."]],
    multi: [POINTS, ["Beat the best, or get hit", '<div class="gq">' + gb("Maya", 6000, "l") + gb("You", 5400, "r", 600) + gb("Lin", 4200, "r", "1,800") + "</div>", "Everyone loses what they scored less than the best."], GROWS, ["Last one standing wins", gm(1, "Out", "gone") + gm(0, "Wins", "y win") + gm(2, "Out", "gone"), "Or the most health after the last question."]]
  }, TITLE = { cards: "Last Hand", duel: "Duel", multi: "Standoff" }, guide = null, leaf = 0;
  function rules() {
    var m = G ? G.mode : opts.mode; leaf = 0;
    if (!guide) {
      guide = document.createElement("dialog"); guide.className = "rules"; guide.tabIndex = -1; document.body.append(guide);
      guide.addEventListener("click", function (e) { var b = e.target.closest("button"); if (e.target === guide || b && b.dataset.go === "x") return guide.close(); if (b) turn(b.dataset.go === "+" ? leaf + 1 : b.dataset.go === "-" ? leaf - 1 : +b.dataset.go); });
      guide.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" && leaf < GUIDE[guide.dataset.m].length - 1) turn(leaf + 1); if (e.key === "ArrowLeft" && leaf) turn(leaf - 1); });
    }
    guide.dataset.m = m; guide.setAttribute("aria-label", TITLE[m]); turn(0); if (!guide.open) guide.showModal(); guide.focus(); (opts.read = opts.read || {})[m] = 2; if (!DEMO) set(localStorage, KEEP, opts);
  }
  function turn(n) {
    var l = GUIDE[guide.dataset.m], back = n < leaf; if (n >= l.length) return guide.close(); leaf = n; var p = l[n], end = n === l.length - 1, had = document.activeElement && document.activeElement.dataset.go;
    guide.innerHTML = '<header><span>' + TITLE[guide.dataset.m] + '</span><button type="button" class="ib" data-go="x" title="Close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><section class="' + (back ? "back" : "") + '"><div class="pic" aria-hidden="true">' + p[1] + "</div><h2>" + p[0] + "</h2><p>" + p[2] + '</p></section><footer><button type="button" class="ib" data-go="-" title="Back" aria-label="Back"' + (n ? "" : " disabled") + '><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><span class="dots">' + l.map(function (x, i) { return '<button type="button" data-go="' + i + '" title="' + x[0] + '" aria-label="' + x[0] + '"' + (i === n ? ' aria-current="step"' : "") + "></button>"; }).join("") + '</span><button type="button" class="ib go2" data-go="+" title="' + (end ? "Got it" : "Next") + '" aria-label="' + (end ? "Got it" : "Next") + '"><svg viewBox="0 0 24 24"><path d="' + (end ? "M5 12.5l4.5 4.5L19 7.5" : "M5 12h14M13 6l6 6-6 6") + '"/></svg></button></footer>';
    if (had) { var b = $('[data-go="' + (had === "-" && !n ? "+" : had) + '"]', guide); if (b) b.focus(); }
  }
  $("#rules").addEventListener("click", rules);
  function music(m) { BattleSound.music(m); }
  function draw(was) {
    leaveBtn.hidden = false;
    if (was && was.phase !== G.phase) { quiet(); if (guide && guide.open && was.phase === "lobby") guide.close(); }
    root.dataset.phase = G.phase; root.dataset.look = ring() || hand() ? "moon" : "eclipse"; if (G.phase !== "play") away(G.phase === "lobby"); if (G.phase !== "lobby") document.body.classList.remove("on-art");
    if (G.phase === "play") return table(was);
    if (G.phase !== "end") music(G.phase === "lobby" ? "theme" : G.phase === "ask" ? "duel" : "");
    if (G.phase === "lobby") lobby(was); else if (G.phase === "count") count(); else if (G.phase === "end") end(was); else question(was);
  }
  function lobby(was) {
    var hostName = (G.players.filter(function (p) { return p.host; })[0] || {}).name || "the host";
    if (sig !== "lobby") {
      sig = "lobby"; loadMath(); if ((opts.read || {})[G.mode] !== 2) after(600, function () { if (G && G.phase === "lobby") rules(); });
      app.innerHTML = '<div class="split lob"><div class="art"><h1>Class battle</h1></div><div class="side"><div class="join"><div><b>' + G.code + "</b><small>" + esc(location.host) + '/battle</small></div><div class="qr"></div></div><p class="wait">' + esc(G.subjects.join(", ")) + " · " + (G.n ? G.n + (hand() ? " rounds" : " questions") + " · " : "") + G.secs + " s</p>" + (many() ? '<p class="wait num" id="num"></p>' : "") + '<ul class="who' + (many() ? " many" : "") + '"></ul><div class="act"></div></div></div>'; idle();
      import("/viewers/qr.js").then(function (m) { var q = $(".qr"); if (q) q.innerHTML = m.svg(location.origin + "/battle?c=" + G.code); }).catch(function () { var q = $(".qr"); if (q) q.remove(); });
    }
    if (was && G.players.length > was.players.length) hit("join");
    if (was && was.phase === "lobby" && was.players.length !== G.players.length) { if (hand()) { if (cards) cards.waiting($(".art"), G); } else if (film) street($(".art")); }
    var here = $("#num"); if (here) here.textContent = G.players.length + " of " + G.seats;
    var ul = $(".who"), ids = {};
    G.players.forEach(function (p) { ids[p.id] = 1; var li = ul.querySelector('[data-id="' + p.id + '"]'); if (!li) { li = document.createElement("li"); li.dataset.id = p.id; li.innerHTML = "<b>" + esc(p.name) + "</b>"; ul.append(li); } li.className = (p.id === G.me ? "me" : "") + (p.on ? "" : " off"); });
    [].slice.call(ul.children).forEach(function (li) { if (!ids[li.dataset.id]) li.remove(); });
    var a = G.players.filter(function (p) { return p.on; }).length < G.need ? '<p class="wait">' + (many() ? "Waiting for players" : "Waiting for a rival") + "</p>" : G.host ? go("start", "Start") : '<p class="wait">Waiting for ' + esc(hostName) + "</p>";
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
  /* in a full class only the number of answers comes while they are thinking */
  function counted(t) { if (!G || G.phase !== "ask" || G.at !== t[0]) return; var more = t[1] > G.in; G.in = t[1]; G.of = t[2]; var c = $("#cnt"); if (c) c.textContent = G.in + " of " + G.of + " in"; if (more) hit("other"); }
  var shotAt = null; /* where on the poster the last click was */
  function playing() { return mine().state === "in"; }
  function options() {
    var q = G.q; return '<div class="opts ' + Outlaws.size(q.opts) + '" style="--n:' + q.opts.length + '" role="group" aria-label="Answers">' + q.opts.map(function (o, i) { return '<button type="button" class="opt' + (i === q.pick ? " on" : "") + '" style="' + Outlaws.vars(i) + '" data-o="' + i + '"' + (G.phase === "reveal" || q.pick >= 0 || !playing() ? " disabled" : "") + '><div class="in"><b>' + LET[i] + "</b>" + Outlaws.mug(i) + "<span>" + o + "</span><em></em></div></button>"; }).join("") + "</div>";
  }
  function pierce(fresh) { var b = G.q.pick >= 0 && $('[data-o="' + G.q.pick + '"]'); if (!b) return; var small = G.phase === "reveal", at = shotAt && shotAt.at === G.at ? shotAt : { x: 50, y: 45 }, h = Outlaws.hole(small ? $(".ol-mug", b) : b, small ? 50 : at.x, small ? 48 : at.y); if (fresh) { h.classList.add("new"); Outlaws.flash(); } }
  function who() { return game().map(function (p) { return p.id + p.on; }).join(); }
  function question(was) {
    var q = G.q, shown = G.phase === "reveal", key = G.phase + G.at + ":" + q.pick;
    var count = G.in + " of " + G.of + " in";
    if (sig === key) { if (!shown) { if ($("#cnt").textContent !== count) { if (was && was.at === G.at && G.in > was.in) hit("other"); $("#cnt").textContent = count; } if ($(".duel").dataset.who !== who()) { $(".duel").dataset.who = who(); $(".duel").lastChild.outerHTML = against("hpWas"); } } else paintHost(); return; }
    var before = sig, same = before.indexOf("ask" + G.at + ":") === 0; sig = key;
    app.innerHTML = '<div class="ask' + (same ? " still" : "") + (q.pick >= 0 && !shown ? " picked" : "") + (playing() || shown ? "" : " out") + '"><div class="duel' + (ring() ? " crowded" : "") + '" data-who="' + who() + '">' + fighter("l", lead(), "hpWas") + '<div class="clock"><b></b></div>' + against("hpWas") + '</div><div class="gap"></div><div class="sheet"><div class="bar"><i></i></div><div class="meta"><span>' + (G.n ? G.at + 1 + " of " + G.n : "Round " + (G.at + 1)) + " · " + esc(q.src) + '</span><span id="cnt">' + (shown ? "" : count) + '</span></div><div class="q">' + (playing() || shown ? "" : '<b class="dbl gone">' + (mine().state === "out" ? "You\u2019re out" : "Watching") + "</b>") + (G.times > 1 && playing() ? '<b class="dbl">\u00d7' + G.times + " damage</b>" : "") + "<div>" + q.q + '</div></div><div id="after"></div>' + options() + "</div></div>";
    pierce(same && !shown); typeset(); if (!shown && document.documentElement.scrollHeight > innerHeight) $(".ask").classList.add("tight");
    if (!shown) { if (!same) { drained = {}; acting(false); hit("slam"); scrollTo(0, 0); face(before !== "count" && film); } tick(); return; }
    $(".bar").style.visibility = "hidden";
    if (same && !calm) {
      var rv = rival(), next = function () {
        fx.textContent = ""; var back = function () { fx.textContent = ""; reveal(true); }, win = G.over ? sole() : null; if (win) filmed = G.at;
        if (film && ring()) volley({ kind: G.round.kind, best: G.round.best, hurt: G.players.filter(function (p) { return p.hp < p.hpWas; }).map(function (p) { return { id: p.id, fall: !p.hp }; }), win: win && win.id }, back);
        else if (win && rv) finisher(win, win === rv ? lead() : rv, back); else if (film && rv && G.round) shootout(back); else reveal();
      };
      hit("drum"); if (film) { if (ring()) { stand("hpWas"); tagged(true); } else { hurt("hpWas"); tagged(); } acting(true); (ring() ? film.stare : film.standoff)(scene, next); } else after(900, next);
    } else { drained = {}; reveal(); }
  }
  function reveal(shot) {
    var q = G.q, me = mine(), good = q.pick === q.a, k = G.round ? G.round.kind : "", was = me.state !== "watch" && me.hpWas > 0, lost = me.hpWas - me.hp, top = G.round && G.round.best.indexOf(me.id) > -1;
    $(".ask").classList.add("shown");
    [].forEach.call(app.querySelectorAll(".opt"), function (b, i) { b.classList.remove("on"); if (i === q.a) { b.classList.add("ok"); Outlaws.star($(".in", b)); } else if (i === q.pick) b.classList.add("bad"); $("em", b).textContent = q.counts[i] || ""; });
    shot = shot === true; if (!sums()) shoot(); if (was) hit(good ? "right" : "wrong", shot); if (was && lost && !shot) splatter(); if (!shot) jolt(); acting(false); face(shot);
    var word = !was ? (me.state === "watch" ? "Watching" : "You\u2019re out") : k === "miss" ? (game().filter(function (p) { return p.hpWas; }).length > 2 ? "Everyone missed" : "Both missed") : !me.hp ? "You\u2019re out" : k === "even" ? "Dead even" : top ? "Bullseye" : good ? "Grazed" : q.pick >= 0 ? "Missed" : "Too slow"; say(word + (lost ? ", minus " + lost : ""));
    $("#after").innerHTML = '<div class="said' + (good && was ? "" : " no") + (word.length > 9 ? " long" : "") + '"><b>' + word + (lost && !sums() ? '<i class="cost">\u2212' + num(lost) + "</i>" : "") + (me.streak > 1 ? "<i>" + me.streak + " in a row</i>" : "") + (many() && me.place ? '<i class="pl">' + nth(me.place) + "</i>" : "") + '</b><span id="host"></span></div>' + (sums() ? tally() : '<ol class="board"></ol>') + '<p class="why">' + (q.why ? q.why + " " : "") + (q.href ? '<a href="' + esc(q.href) + '" target="_blank" rel="noopener">Open lesson</a>' : "") + "</p>";
    paintHost(); typeset(); if (sums()) addUp(); else board($(".board")); scrollTo(0, 0);
  }
  function nth(n) { var t = n % 100; return n + (t > 10 && t < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); }
  function paintHost() { var h = $("#host"), t = G.over || G.at === G.n - 1 ? "Results" : "Next question"; if (h && !!h.firstChild !== G.host) h.innerHTML = G.host ? '<button type="button" class="go next" data-do="next" title="' + t + '" aria-label="' + t + '">' + ARROW + "</button>" : ""; }
  function end(was) {
    var again = G.host && G.players.filter(function (p) { return p.on; }).length >= G.need ? go("start", "Play again") : "";
    if (sig === "end") { if ($(".act").innerHTML !== again && $(".act").dataset.on) $(".act").innerHTML = again; return; }
    sig = "end";
    var list = ranked(), win = sole(), live = was && (was.phase === "reveal" || was.phase === "play") && !calm, score = function (p) { return hand() ? "\u25cf".repeat(p.hp) + "\u25cb".repeat(G.full - p.hp) : num(p.hp); };
    var title = win ? (win.id === G.me ? "You win" : win.name + " wins") : G.win.indexOf(G.me) > -1 ? "You tied" : names(G.win.map(byId)) + " tied";
    app.innerHTML = '<div class="end"><h2></h2><ol class="board"></ol><div class="act"></div><div class="podium">' + [1, 0, 2].map(function (i) { var p = list[i]; return p ? '<div class="p' + (i + 1) + '"><section><small>' + p.place + "</small><strong>" + esc(p.name) + "</strong><b>" + score(p) + "</b></section></div>" : ""; }).join("") + "</div></div>";
    scrollTo(0, 0);
    if (live && win && !hand() && filmed !== was.at) { app.firstChild.style.visibility = "hidden"; return finale(podium); }
    podium();
    function podium() {
    app.firstChild.style.visibility = ""; stage(false); if (film) film.stop(); music("win");
    var t = 300;
    [3, 2, 1].forEach(function (n) { if (!list[n - 1]) return; after(live ? t : 0, function () { $(".podium .p" + n).classList.add("up"); if (live) { hit("step", n); jolt(); } }); t += n === 2 ? 1500 : 1000; });
    after(live ? t - 550 : 0, function () {
      $(".end h2").textContent = title; say(title); if (live) hit("win"); if (win && !calm) confetti();
      $(".board").innerHTML = list.slice(3).map(function (p) { return '<li class="' + (p.id === G.me ? "me" : "") + '" style="--w:' + pct(p.hp) + '%"><span class="p">' + p.place + '</span><span class="n">' + esc(p.name) + '</span><span class="t"><i></i></span><span class="s">' + score(p) + "</span></li>"; }).join("");
      $(".act").dataset.on = 1; $(".act").innerHTML = G.host && G.players.filter(function (p) { return p.on; }).length >= G.need ? go("start", "Play again") : "";
    });
    }
  }
  function confetti() {
    var c = document.createElement("canvas"), x = c.getContext("2d"), w = c.width = innerWidth, h = c.height = innerHeight, bits = [], look = getComputedStyle(root), cols = ["--fill", "--hi", "--ink", "--bad", "--link"].map(function (n) { return look.getPropertyValue(n).trim() || look.getPropertyValue("--ink").trim(); }), t0 = performance.now(), last = t0; fx.append(c);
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
  function choose(i) { if (!G || G.phase !== "ask" || !playing() || G.q.pick >= 0 || i >= G.q.opts.length) return; G.q.pick = i; act("answer", { at: G.at, pick: i }); hit("bang"); if (navigator.vibrate) navigator.vibrate(30); question(); }

  var mj = null;
  function loadMath() {
    if (!mj) mj = new Promise(function (ok) {
      window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]] }, svg: { fontCache: "global" }, startup: { typeset: false, ready: function () { MathJax.startup.defaultReady(); ok(); } } };
      var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"; s.async = true; document.head.appendChild(s);
    });
    return mj;
  }
  function typeset(el) {
    el = el || app; if (!/\\\(|\\\[/.test(el.innerHTML)) return;
    loadMath().then(function () { return MathJax.typesetPromise([el]); }).catch(function () { /* the formula stays as text */ });
  }

  app.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.o) { var r = b.getBoundingClientRect(); shotAt = e.clientX ? { at: G.at, x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 } : null; return choose(+d.o); }
    if (d.f) { act("answer", { at: G.game.sid, pick: +d.f }); G.game.q.pick = +d.f; return flat(); }
    if (d.k) return act("choose", { at: G.game.sid, pick: +d.k });
    if (d.who) return act("target", { at: G.game.sid, who: d.who });
    if (d.m) { opts.mode = d.m; return home(); }
    if (d.s) { var L = lesson(d.s); setPick(L, chosen(L).length ? [] : L.chapters.map(function (c) { return c.id; })); return home(); }
    if (d.x) { openL = openL === d.x ? "" : d.x; return home(); }
    if (d.ch) { var l2 = lesson(d.l), ids = chosen(l2).map(function (c) { return c.id; }), k = ids.indexOf(d.ch); if (k > -1) ids.splice(k, 1); else ids.push(d.ch); setPick(l2, ids); return home(); }
    if (d.g) { var L3 = found().filter(function (l) { return l.project.id === d.g; }), full = L3.every(function (l) { return chosen(l).length === l.chapters.length; }); L3.forEach(function (l) { setPick(l, full ? [] : l.chapters.map(function (c) { return c.id; })); }); return home(); }
    if (d.n) { opts.n = +d.n; return home(); }
    if (d.t) { opts.secs = +d.t; return home(); }
    if (d.r) { opts.rounds = +d.r; return home(); }
    if (d.p) { opts.pace = +d.p; return home(); }
    if (d.tab) { tab = d.tab; err = ""; return home(); }
    if (d.do === "join") return join();
    if (d.do === "create") { if (!needName()) enter({ do: "create", mode: opts.mode, lessons: info.lessons.filter(function (l) { return opts.pick[l.id]; }).map(function (l) { return { id: l.id, ch: chosen(l).map(function (c) { return c.id; }) }; }), n: opts.mode === "cards" ? opts.rounds : opts.n, secs: opts.mode === "cards" ? opts.pace : opts.secs, name: opts.name }); return; }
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
  music(DEMO ? "" : "theme");
  snd.addEventListener("click", function () { BattleSound.toggle(); paintSound(); }); $("#vol").addEventListener("input", function () { BattleSound.level(this.value / 100); paintSound(); }); paintSound();

  if (DEMO) seat = null; if (seat && wantCode && seat.c !== wantCode) seat = null;
  /* what the landing page sees: it says which game, and hears when one is on and when it is over */
  function tellPage(t) { parent.postMessage({ battle: t }, location.origin); }
  function rest() {
    if (room) room.stop(); room = null; G = null; sig = ""; quiet(); away(); if (guide && guide.open) guide.close(); leaveBtn.hidden = true; delete root.dataset.phase; delete root.dataset.look; music("");
    app.innerHTML = '<div class="split"><div class="art"></div></div>'; idle(); tellPage("rest");
  }
  function visit() {
    addEventListener("message", function (e) {
      if (e.source !== parent || e.origin !== location.origin || !e.data || !/^(duel|cards)$/.test(e.data.play)) return;
      import("/battle3d/demo.js").then(function (m) { if (room) room.stop(); opts.mode = e.data.play; quiet(); tellPage("play"); room = m.room(e.data.play, hear); }).catch(function () { tellPage("fail"); });
    });
    rest();
  }
  function start() {
    if (DEMO) return visit(); var side = $(".side[data-first]"); if (!side) { app.innerHTML = '<div class="split"><div class="art"><h1>Class battle</h1></div><div class="side" data-first></div></div>'; side = $(".side"); idle(); }
    side.replaceChildren(HubStates.skeleton("list", 5));
    HubStates.fetch("/api/battle").then(ready, function (e) { side.replaceChildren(HubStates.problem(e, start)); });
  }
  start();
  function ready(j) {
    info = j; var kept = opts.pick, one = asked.get("lesson"); opts.pick = {}; j.lessons.forEach(function (l) { if (one ? l.id === one : kept[l.id]) { opts.pick[l.id] = one ? true : kept[l.id]; if (!chosen(l).length) delete opts.pick[l.id]; } });
    if (one) { if (opts.pick[one]) openL = one; else if (j.signed) err = "That lesson has no quiz yet."; } if (j.counts.indexOf(opts.n) < 0) opts.n = 10; if (asked.has("lesson")) { seat = null; history.replaceState(null, "", location.pathname); }
    if (seat) connect(); else home();
  }
})();
