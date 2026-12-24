/* Spacebar accounts: sign in (login.html) and everything this site keeps in the browser follows you (lesson
   progress, notes and highlights, quiz answers, exam runs, saved quiz results, theme, read-aloud settings...).
   Load it first, before the other scripts, so it sees every write.
   - Every localStorage write is stamped (sync:meta, key -> ms). Signed out, nothing leaves the device (guest.js says how much a guest can keep).
   - Signed in: changed keys are sent to /api/sync a moment later (and on leaving the page); each page load asks for
     what changed elsewhere since the last time. The newer copy of a key wins. If another device changed something,
     the page reloads once so it shows it. Spacebar doesn't reload: it listens for changes (note-live.js) and shows them as they come
     (StudyHubSync.hook), and a note changed in two places at once is put together from both.
   - The first sync after signing in merges: what's only here goes up, what's only in the account comes down.
   - Signing out removes this device's copy (it stays in the account), so the next person here starts clean.
   - Never synced: read-aloud's own Gemini key, the running focus timer, and this file's bookkeeping (sync:*). */
(function () {
  var LS; try { LS = window.localStorage; LS.getItem("x"); } catch (e) { return; }
  var P = Storage.prototype, raw = { get: P.getItem, set: P.setItem, rem: P.removeItem, clear: P.clear, key: P.key };
  var META = "sync:meta", DIRTY = "sync:dirty", USER = "sync:user", SINCE = "sync:since", WHEN = "sync:when";
  var SKIP = /^sync:|^hub-focus-run|^hub-web-|gemini-key|token|secret|password/i;
  var API = "/api/", api = window.StudyHubSync = { push: function (k) { return push(k); }, pull: function () { return pull(); }, user: function () { return user; }, hook: null };

  function rd(k) { return raw.get.call(LS, k); }
  function jget(k, d) { try { var v = rd(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { raw.set.call(LS, k, JSON.stringify(v)); } catch (e) {} }
  var user = jget(USER, null);
  /* the first visit after the site's address changed: bring over what this browser saved at the old one (carry.js) */
  if ((location.hostname === "app.spacebar.chanraksa.com" || window.HUB_CARRY) && window.top === window.self && rd("sync:carried") !== "1") addEventListener("load", function () { var c = document.createElement("script"); c.src = "/carry.js"; document.head.appendChild(c); });

  /* ---------- stamp every write ---------- */
  /* notes: the version the server had when this page started changing one, so two sets of changes can be put together (note-live.js) */
  var base = {}, quick = false, NOTE = /^hub-note-/;
  window.HUB_PAGE = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20);
  function touch(k, was) {
    var meta = jget(META, {}), t = Date.now();
    if (user && NOTE.test(k) && was && meta[k] && !jget(DIRTY, {})[k]) base[k] = { v: was, t: meta[k] };
    if (meta[k] >= t) t = meta[k] + 1;
    meta[k] = t; jset(META, meta);
    if (user) { var d = jget(DIRTY, {}); d[k] = 1; jset(DIRTY, d); later(); }
  }
  P.setItem = function (k, v) {
    if (this !== LS) return raw.set.call(this, k, v);
    k = String(k); v = String(v);
    var was = rd(k), same = was === v;
    raw.set.call(this, k, v);
    if (!same && !SKIP.test(k)) touch(k, was);
  };
  P.removeItem = function (k) {
    if (this !== LS) return raw.rem.call(this, k);
    k = String(k);
    var had = rd(k) !== null;
    raw.rem.call(this, k);
    if (had && !SKIP.test(k)) touch(k);
  };
  P.clear = function () {
    if (this !== LS) return raw.clear.call(this);
    keys().forEach(function (k) { LS.removeItem(k); });
  };
  function keys() { var out = []; for (var i = 0; i < LS.length; i++) { var k = raw.key.call(LS, i); if (k != null && !SKIP.test(k)) out.push(k); } return out; }

  /* ---------- talking to the server ---------- */
  function req(method, path, body, keep) {
    return fetch(API + path, { method: method, credentials: "same-origin", keepalive: !!keep, cache: "no-store",
      headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  }
  /* put the server's copy here when it's newer; answers with the keys that changed */
  function take(items) {
    var names = Object.keys(items || {}).filter(function (k) { return !SKIP.test(k); }), hook = api.hook, changed = [];
    if (hook && names.length) hook.before(names); /* what is being typed right now is saved first, so it counts */
    var meta = jget(META, {}), dirty = jget(DIRTY, {});
    names.forEach(function (k) {
      var it = items[k], b = base[k], mine = rd(k);
      if (it.t !== meta[k] && b && dirty[k] && it.v !== null && mine !== null && window.NoteMerge) {
        if (it.t === b.t) return; var both = NoteMerge.note(b.v, mine, it.v); base[k] = { v: it.v, t: it.t }; meta[k] = Math.max(Date.now(), it.t + 1);
        if (both !== mine) { try { raw.set.call(LS, k, both); changed.push(k); } catch (e) {} } return;
      }
      if (!(it.t > (meta[k] || 0))) return; delete base[k];
      if (it.v === null) { if (rd(k) !== null) { raw.rem.call(LS, k); changed.push(k); } }
      else if (rd(k) !== it.v) { try { raw.set.call(LS, k, it.v); changed.push(k); } catch (e) { return; } }
      meta[k] = it.t;
    });
    jset(META, meta);
    return changed;
  }
  /* show what changed: Spacebar does it in place, the other pages reload once */
  function show(keys) { if (!keys.length) return; if (api.hook) keys = api.hook.after(keys); else if (onWs && !window.StudyHubNotes) return; if (keys.length) soon(); }
  var timer = 0, busy = false, again = false;
  function later() { clearTimeout(timer); timer = setTimeout(push, quick ? 250 : 1200); }
  /* send what changed here, in parts of up to ~3 MB */
  function push(keep) {
    if (!user) return Promise.resolve();
    if (busy) { again = true; return Promise.resolve(); }
    var dirty = jget(DIRTY, {}), meta = jget(META, {}), names = Object.keys(dirty);
    if (!names.length) return Promise.resolve();
    var parts = [], cur = {}, size = 0;
    names.forEach(function (k) {
      var v = rd(k), n = (v ? v.length : 0) + k.length + 40;
      if (size && size + n > 3e6) { parts.push(cur); cur = {}; size = 0; }
      cur[k] = { v: v, t: meta[k] || 1 }; if (v !== null && base[k]) cur[k].b = base[k].t; size += n;
    });
    parts.push(cur);
    busy = true;
    return parts.reduce(function (p, items) {
      return p.then(function () {
        return req("POST", "sync", { items: items, c: window.HUB_PAGE }, keep).then(function (r) {
          if (r.status === 401) { signedOut(); throw 0; }
          if (r.status === 429) { clearTimeout(timer); timer = setTimeout(push, (Math.min(300, +r.headers.get("retry-after") || 60) + Math.random() * 5) * 1000); }
          if (!r.ok) throw 0;
          return r.json();
        }).then(function (res) {
          var d = jget(DIRTY, {}), m = jget(META, {});
          Object.keys(items).forEach(function (k) {
            var no = res.refused && res.refused[k]; if (no && no.b) { again = true; return; } /* changed by someone else meanwhile: put together below, then sent again */
            if ((m[k] || 1) === items[k].t) { delete d[k]; delete base[k]; } else if (NOTE.test(k) && items[k].v !== null && !no) base[k] = { v: items[k].v, t: items[k].t };
          });
          jset(DIRTY, d);
          show(take(res.refused));
          raw.set.call(LS, WHEN, String(Date.now())); paint();
        });
      });
    }, Promise.resolve()).catch(function () {}).then(function () { busy = false; if (again) { again = false; later(); } });
  }
  /* get what changed elsewhere; the first time (since 0) every key, then send everything newer here */
  function pull() {
    var since = +(rd(SINCE) || 0), first = !since;
    return req("GET", "sync?since=" + since).then(function (r) {
      if (r.status === 401) { signedOut(); throw 0; }
      if (!r.ok) throw 0;
      return r.json();
    }).then(function (res) {
      var changed = take(res.items);
      if (first) {
        /* merge: everything here the account doesn't have newer goes up */
        var meta = jget(META, {}), d = jget(DIRTY, {});
        keys().forEach(function (k) { var it = res.items[k]; if (!it || (meta[k] || 1) > it.t) d[k] = 1; });
        Object.keys(meta).forEach(function (k) { if (rd(k) === null && !(res.items[k] && res.items[k].t >= meta[k])) d[k] = 1; });
        jset(DIRTY, d);
      }
      raw.set.call(LS, SINCE, String(res.now));
      raw.set.call(LS, WHEN, String(Date.now()));
      if (api.hook) { show(changed); changed = []; } /* before anything else is typed */
      return push().then(function () { show(changed); paint(); });
    }).catch(function () {});
  }
  /* another device changed what this page shows: reload once (not while typing) */
  function soon() {
    try { if (sessionStorage.getItem("sync:reloaded") === location.pathname) return; sessionStorage.setItem("sync:reloaded", location.pathname); } catch (e) {}
    var go = function () { var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) || (a && a.isContentEditable)) return setTimeout(go, 3000); location.reload(); };
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
  }
  function signedOut() { user = null; [USER, SINCE, DIRTY, WHEN].forEach(function (k) { raw.rem.call(LS, k); }); paint(); }
  /* <html data-signed-in>, for pages that show something else to guests */
  var onWs = document.documentElement.getAttribute("data-app") === "notes";
  function mark() { document.documentElement.toggleAttribute("data-signed-in", !!user); if (window.HubGuest) HubGuest.paint(); }
  mark();

  addEventListener("pagehide", function () { push(true); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") push(true); else if (user) pull(); });
  addEventListener("online", function () { if (user) pull(); }); /* what was written offline goes up as soon as the internet is back */
  addEventListener("storage", function (e) { if (e.key === USER) { user = jget(USER, null); paint(); } });

  /* who is signed in: the saved copy first (so the button shows at once), then the server's answer */
  var enabled = !!user;
  req("GET", "auth/me").then(function (r) { return r.ok ? r.json() : null; }).then(function (me) {
    if (!me) return;
    enabled = !!me.enabled;
    if (me.user) {
      /* someone else signed in here: the last one's copy goes (it stays in their account), so two people's notes never mix */
      if (user && user.email !== me.user.email) { keys().forEach(function (k) { raw.rem.call(LS, k); }); [META, SINCE, DIRTY, WHEN].forEach(function (k) { raw.rem.call(LS, k); }); jset(USER, me.user); location.reload(); return; }
      var fresh = !user;
      user = me.user; jset(USER, user);
      if (fresh) { raw.rem.call(LS, SINCE); flash = "Signed in. Your progress is saved to your account."; }
      if (flash && box) { toast(flash); flash = ""; }
      pull();
    } else if (user) signedOut();
    paint();
  }).catch(function () {});

  function signIn() { location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search); }
  function signOut(del) {
    (del ? req("POST", "auth/delete") : push().then(function () { return req("POST", "auth/logout"); })).catch(function () {}).then(function () {
      keys().forEach(function (k) { raw.rem.call(LS, k); });
      [META, USER, SINCE, DIRTY, WHEN].forEach(function (k) { raw.rem.call(LS, k); });
      location.reload();
    });
  }

  /* ---------- the account button, next to the theme buttons ---------- */
  var flash = /[?&]signin=failed/.test(location.search) ? "Sign-in didn't finish. Try again." : "";
  var box, btn, menu;
  var G = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>';
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function build() {
    if (box) return;
    var tb = document.getElementById("theme-btn"); if (!tb) return;
    var st = document.createElement("style");
    st.textContent =
      ".acct{position:relative;display:inline-flex}" +
      ".acct-btn{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}" +
      /* lesson pages: pinned to the bottom of the sidebar, the menu opens upwards */
      ".toc>.acct{position:sticky;bottom:0;z-index:3;display:flex;margin-top:18px;padding:12px 0 calc(env(safe-area-inset-bottom,0px) + 6px);background:var(--bg,#fff);border-top:var(--bw2,2px) solid var(--box,var(--ink,#000))}" +
      ".toc>.acct .acct-btn{width:100%;justify-content:flex-start}" +
      ".toc .acct-menu{top:auto;bottom:calc(100% + 6px);left:0;right:0;min-width:0;max-width:none}" +
      ".acct-btn svg{width:16px;height:16px;flex:none}" +
      ".acct{gap:8px;align-items:stretch}.acct .notes-btn{flex:none;width:auto;min-width:40px;aspect-ratio:1;padding:0!important;margin:0;display:inline-grid;place-items:center;text-decoration:none;color:var(--ink,#000)}.acct .notes-btn svg{width:19px;height:19px;display:block}" +
      ".slidebar .acct .notes-btn{border-radius:50%!important}" +
      ".toc>.acct .acct-btn{flex:1 1 auto;min-width:0}" +
      ".acct-av{width:22px;height:22px;border-radius:50%;flex:none;object-fit:cover;background:var(--ink,#000);color:var(--bg,#fff);display:inline-grid;place-items:center;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0}" +
      ".acct-nm{overflow:hidden;text-overflow:ellipsis;max-width:14ch}" +
      ".acct-menu{position:absolute;z-index:60;top:calc(100% + 6px);right:0;min-width:300px;max-width:min(340px,92vw);padding:14px;display:grid;gap:10px;background:var(--bg,#fff);color:var(--ink,#000);border:var(--bw2,2px) solid var(--box,var(--ink,#000));border-radius:var(--r-in,0);box-shadow:var(--sh-pop,0 12px 32px rgba(0,0,0,.28));text-transform:none;letter-spacing:normal;font-weight:400}" +
      ".acct-menu a,.acct-menu a:link{display:inline;padding:0;margin:0;border:0;background:none;font:inherit;color:inherit;text-decoration:underline}" +
      ".acct-menu[hidden]{display:none}.acct-who{position:relative;display:grid;gap:2px;font-size:14px;padding-right:104px}.acct-who b,.acct-who small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acct-wr{position:absolute;right:0;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 13px 0 10px;border:0;border-radius:99px;background:linear-gradient(120deg,#7c5cff,#ff5d8f);color:#fff;font:700 12.5px Inter,system-ui,sans-serif;cursor:pointer}.acct-wr:hover{filter:brightness(1.1)}.acct-wr svg{width:14px;height:14px}.acct-who b{font-size:15px}.acct-who small,.acct-st{font-size:12.5px;color:var(--muted,#666)}" +
      ".acct-ic{display:flex;gap:8px}.acct-ic .btn{flex:1;display:grid!important;place-items:center;min-width:0;height:40px;padding:0!important;margin:0}.acct-ic .btn svg{width:18px;height:18px}.acct-ic .btn[aria-busy=true] svg{animation:acct-b 1s infinite alternate ease-in-out}@keyframes acct-b{to{opacity:.3}}" +
      ".acct-menu .btn{justify-content:center}.acct-menu a{color:inherit}" +
      ".acct-del{all:unset;cursor:pointer;text-decoration:underline;color:var(--muted,#666)}.acct-del[data-sure]{color:#d64545;font-weight:700}" +
      ".acct-toast{position:fixed;z-index:80;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 20px);transform:translateX(-50%);max-width:min(440px,92vw);padding:10px 16px;font-size:14px;background:var(--ink,#111);color:var(--bg,#fff);border-radius:var(--r-in,0);box-shadow:0 10px 30px rgba(0,0,0,.3);text-transform:none;letter-spacing:normal}";
    document.head.appendChild(st);
    box = document.createElement("span"); box.className = "acct";
    btn = document.createElement("button"); btn.type = "button"; btn.className = "btn acct-btn";
    menu = document.createElement("div"); menu.className = "acct-menu"; menu.hidden = true; menu.id = "acct-menu";
    btn.setAttribute("aria-controls", "acct-menu");
    box.appendChild(btn);
    /* the Workspace button sits right of the account button (not on the workspace itself) */
    if (!onWs) {
      var ws = document.createElement("a"); ws.className = "btn notes-btn"; ws.target = "studyhub-notes";
      var pg = (location.pathname.split("/").pop() || "").replace(/\.html?$/, "").replace(/^lessons$/, "index").replace(/^exam-/, "");
      ws.href = "notes" + (pg && pg !== "index" ? "?subject=" + encodeURIComponent(pg) : "");
      ws.setAttribute("aria-label", "Notes");
      if (!tb.closest(".toc")) ws.title = "Notes";
      ws.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
      box.appendChild(ws);
    }
    box.appendChild(menu);
    /* lesson pages: the foot of the sidebar; elsewhere just before the theme picker
       (themes.js may already have wrapped the theme button in it) */
    var toc = tb.closest(".toc"), at = tb.closest(".look") || tb;
    if (toc) {
      toc.appendChild(box);
      /* sit flush on the sidebar's bottom edge, over its bottom padding (the phone drawer has some) */
      var flush = function () { var pb = parseFloat(getComputedStyle(toc).paddingBottom) || 0; box.style.bottom = -pb + "px"; box.style.marginBottom = -pb + "px"; box.style.paddingBottom = "calc(env(safe-area-inset-bottom,0px) + " + (6 + pb) + "px)"; };
      flush(); addEventListener("resize", flush);
    } else at.parentNode.insertBefore(box, at);
    btn.addEventListener("click", function () { if (!user) return signIn(); open(menu.hidden); });
    menu.addEventListener("click", function (e) {
      var a = e.target.closest("[data-acct]"); if (!a) return;
      if (a.dataset.acct === "out") { a.disabled = true; a.style.opacity = 0.5; signOut(); }
      if (a.dataset.acct === "agents") { open(false); api.agents(); }
      if (a.dataset.acct === "privacy") { open(false); need("HubInfo", "/info.js", function () { HubInfo.open("/privacy"); }); }
      if (a.dataset.acct === "wrap") { open(false); wrapped(); }
      if (a.dataset.acct === "del") {
        if (!a.dataset.sure) { a.dataset.sure = 1; a.textContent = "Click again to delete everything"; return; }
        a.disabled = true; a.textContent = "Deleting…"; signOut(true);
      }
    });
    /* composedPath: opening redraws the button, so the clicked element may no longer be inside it */
    document.addEventListener("click", function (e) { if (!menu.hidden && (e.composedPath ? e.composedPath().indexOf(box) < 0 : !box.contains(e.target))) open(false); });
    box.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
    paint();
    if (flash) { toast(flash); flash = ""; if (/signin=failed/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash); }
  }
  /* the year as a story (wrapped.js): fetched the first time it's asked for on pages that don't have it */
  function wrapped() {
    if (window.HubWrapped) return HubWrapped.open(); var need = [["NoteClean", "note-clean.js"], ["PetArt", "pet-art.js"], ["HubWrapped", "wrapped.js"]].filter(function (x) { return !window[x[0]]; });
    need.reduce(function (p, x) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = x[1]; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }); }, Promise.resolve()).then(function () { HubWrapped.open(); }, function () { toast("That didn\u2019t load. Check your connection."); });
  }
  /* the agents that can use the notes (connect.js), over whatever is open */
  api.agents = function () { need("HubConnect", "/connect.js", function () { HubConnect.open(); }); };
  function need(has, src, then) { if (window[has]) return then(); var s = document.createElement("script"); s.src = src; s.onload = then; s.onerror = function () { s.remove(); toast("That didn\u2019t load. Check your connection."); }; document.head.appendChild(s); }
  function open(v) { menu.hidden = !v; btn.setAttribute("aria-expanded", v ? "true" : "false"); if (v) paint(); }
  function paint() {
    mark();
    if (!box) return;
    box.hidden = !enabled && !user;
    if (!user) { btn.innerHTML = G + "<span>Sign in</span>"; btn.setAttribute("aria-label", "Sign in to save your work"); btn.removeAttribute("aria-expanded"); menu.hidden = true; return; }
    var first = (user.name || user.email || "?").split(" ")[0];
    var av = user.picture ? '<img class="acct-av" alt="" referrerpolicy="no-referrer" src="' + esc(user.picture) + '">' : '<span class="acct-av">' + esc(first[0]) + "</span>";
    btn.innerHTML = av + '<span class="acct-nm">' + esc(first) + "</span>";
    btn.setAttribute("aria-label", "Account: " + (user.name || user.email));
    btn.setAttribute("aria-expanded", menu.hidden ? "false" : "true");
    menu.innerHTML = '<div class="acct-who"><b>' + esc(user.name) + "</b><small>" + esc(user.email) + '</small><button type="button" class="acct-wr" data-acct="wrap" title="Your year in study"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.3 6.2 6.2 2.3-6.2 2.3L12 19.5l-2.3-6.2L3.5 11l6.2-2.3z"/></svg>Wrapped</button></div>' +
      (window.HubFocus ? HubFocus.stats() : "") +
      '<div class="acct-ic"><button type="button" class="btn" data-acct="out" aria-label="Sign out" title="Sign out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M15 8l4 4-4 4M19 12H9.5"/></svg></button></div>' +
      '<p class="acct-st" style="margin:0"><button type="button" class="acct-del" data-acct="agents">Agents</button> · <button type="button" class="acct-del" data-acct="privacy">Privacy</button> · <button type="button" class="acct-del" data-acct="del">Delete account</button></p>';
    if (window.HubApp) HubApp.paint(); /* install and offline (offline.js) */
  }
  function toast(t) {
    var d = document.createElement("div"); d.className = "acct-toast"; d.setAttribute("role", "status"); d.textContent = t;
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", build); else build();
  if (location.hash === "#agents") { history.replaceState(null, "", location.pathname + location.search); if (document.body) api.agents(); else addEventListener("DOMContentLoaded", api.agents); }

  api.quick = function (v) { quick = v; };
})();
