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
   - A browser gives a site about 5 million characters. A note's old versions repeat its pictures, so each picture is kept once in them
     (slim). When it is full all the same, old versions make way for notes, and what didn't fit is remembered (sync:missed) and asked for again.
   - Never synced: read-aloud's own Gemini key, the running focus timer, and this file's bookkeeping (sync:*). */
(function () {
  var LS; try { LS = window.localStorage; LS.getItem("x"); } catch (e) { return; }
  var P = Storage.prototype, raw = { get: P.getItem, set: P.setItem, rem: P.removeItem, clear: P.clear, key: P.key };
  var META = "sync:meta", DIRTY = "sync:dirty", USER = "sync:user", SINCE = "sync:since", WHEN = "sync:when", MISS = "sync:missed", SLIM = "sync:slim";
  var SKIP = /^sync:|^hub-focus-run|^hub-web-|gemini-key|token|secret|password/i;
  var API = "/api/", api = window.StudyHubSync = { push: function (k) { return push(k); }, pull: function () { return pull(); }, user: function () { return user; }, first: function () { return first; }, hook: null,
    slim: function (s) { return slim(s); }, whole: function (s) { return whole(s); }, missed: function (k) { return !!jget(MISS, {})[k]; } };

  function rd(k) { return raw.get.call(LS, k); }
  function jget(k, d) { try { var v = rd(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { raw.set.call(LS, k, JSON.stringify(v)); } catch (e) {} }
  var user = jget(USER, null);
  /* a note's old versions (text of a JSON list, newest first): every picture stays where it comes first, and is a short name after that */
  var OLD = /^hub-notehist-/, PIC = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]{200,}/g;
  function nameOf(s) { var a = 0xdeadbeef, b = 0x41c6ce57, i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return "data:,=" + (a >>> 0).toString(36) + "." + (b >>> 0).toString(36) + "." + s.length.toString(36) + ";"; }
  function whole(s) { if (!s || s.indexOf("data:,=") < 0) return s; var by = {}; (s.match(PIC) || []).forEach(function (p) { by[nameOf(p)] = p; }); return s.replace(/data:,=[a-z0-9]+\.[a-z0-9]+\.[a-z0-9]+;/g, function (n) { return by[n] || n; }); }
  function slim(s) { if (!s) return s; var had = {}; return whole(s).replace(PIC, function (p) { var n = nameOf(p); if (had[n]) return n; had[n] = 1; return p; }); }
  var all = false, told = false; /* all: ask for everything once, not only what is new */
  if (rd(SLIM) !== "1") {
    keys().forEach(function (k) { if (!OLD.test(k)) return; var v = rd(k), s = slim(v); if (s !== v) try { raw.set.call(LS, k, s); } catch (e) {} });
    try { raw.set.call(LS, SLIM, "1"); all = true; } catch (e) {}
  }
  (function () { var m = jget(MISS, {}), n = Object.keys(m); if (n.some(function (k) { return !OLD.test(k); }) || (n.length && !(Date.now() - m[n[0]] < 864e5))) all = true; })();
  /* the first visit after the site's address changed: bring over what this browser saved at the old one (carry.js) */
  if ((location.hostname === "app.spacebar.chanraksa.com" || window.HUB_CARRY) && window.top === window.self && rd("sync:carried") !== "1") addEventListener("load", function () { var c = document.createElement("script"); c.src = "/shared/core/carry.js"; document.head.appendChild(c); });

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
    var meta = jget(META, {}), dirty = jget(DIRTY, {}), miss = jget(MISS, {}), had = JSON.stringify(miss);
    /* old versions that are safe in the account make way, the biggest first */
    function room() { var k = keys().filter(function (x) { return OLD.test(x) && !dirty[x] && meta[x] && user; }).sort(function (a, b) { return rd(b).length - rd(a).length; })[0]; if (!k) return false; raw.rem.call(LS, k); delete meta[k]; miss[k] = Date.now(); return true; }
    function fit(k, v) { for (;;) try { raw.set.call(LS, k, v); return true; } catch (e) { if (OLD.test(k) || !room()) return false; } }
    names.sort(function (a, b) { return OLD.test(a) - OLD.test(b); }).forEach(function (k) {
      var it = items[k], b = base[k], mine = rd(k);
      if (it.t !== meta[k] && b && dirty[k] && it.v !== null && mine !== null && window.NoteMerge) {
        if (it.t === b.t) return; var both = NoteMerge.note(b.v, mine, it.v); base[k] = { v: it.v, t: it.t }; meta[k] = Math.max(Date.now(), it.t + 1);
        if (both !== mine) { if (fit(k, both)) changed.push(k); } return;
      }
      if (!(it.t > (meta[k] || 0))) { delete miss[k]; return; } delete base[k]; var v = OLD.test(k) ? slim(it.v) : it.v;
      if (it.v === null) { if (rd(k) !== null) { raw.rem.call(LS, k); changed.push(k); } }
      else if (rd(k) !== v) { if (!fit(k, v)) { miss[k] = Date.now(); return; } changed.push(k); }
      meta[k] = it.t; delete miss[k];
    });
    jset(META, meta); take.ok = true; if (JSON.stringify(miss) !== had) try { raw.set.call(LS, MISS, JSON.stringify(miss)); } catch (e) { take.ok = false; }
    var out = Object.keys(miss).filter(function (k) { return NOTE.test(k); }).length;
    if (out && !told && document.body && window.top === window.self) { told = true; toast("This browser is out of room. " + (out > 1 ? out + " notes are" : "One note is") + " only in your account for now."); }
    return changed;
  }
  /* show what changed: Spacebar does it in place, the other pages reload once */
  function show(keys) { if (!keys.length) return; if (api.hook) keys = api.hook.after(keys); else if (onWs && !window.StudyHubNotes) return; if (keys.length) soon(); }
  var timer = 0, busy = false, again = false, guest = false, FOLDERS = "hub-notes-folders";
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
  /* Whether everything from the account has been here once: "wait" (on its way), "failed", or "" (it has, or nobody is signed in).
     A page with nothing to show asks this before it says that there is nothing; the event "hub-first" tells it when that changes. */
  var first = rd(SINCE) ? "" : "wait";
  function firstIs(v) { if (first === v || (v !== "" && user && rd(SINCE))) return; first = v; dispatchEvent(new Event("hub-first")); }
  api.again = function () { firstIs("wait"); return askWho(); };
  /* get what changed elsewhere; the first time (since 0) every key, then send everything newer here */
  function pull() {
    var since = +(rd(SINCE) || 0), all0 = !since;
    var ask = all ? 0 : since; all = false;
    return req("GET", "sync?since=" + ask).then(function (r) {
      if (r.status === 401) { signedOut(); throw 0; }
      if (!r.ok) throw 0;
      return r.json();
    }).then(function (res) {
      var mine = guest && all0 ? jget(FOLDERS, []) : []; guest = false;
      var changed = take(res.items);
      /* what a guest made keeps its folders next to the ones the account has */
      if (mine.length) { var theirs = jget(FOLDERS, []), more = mine.filter(function (f) { return f && f.id && !theirs.some(function (x) { return x.id === f.id; }); }); if (more.length) LS.setItem(FOLDERS, JSON.stringify(theirs.concat(more))); }
      if (all0) {
        /* merge: everything here the account doesn't have newer goes up */
        var meta = jget(META, {}), d = jget(DIRTY, {});
        keys().forEach(function (k) { var it = res.items[k]; if (!it || (meta[k] || 1) > it.t) d[k] = 1; });
        Object.keys(meta).forEach(function (k) { if (rd(k) === null && !(res.items[k] && res.items[k].t >= meta[k])) d[k] = 1; });
        jset(DIRTY, d);
      }
      if (take.ok) raw.set.call(LS, SINCE, String(res.now));
      raw.set.call(LS, WHEN, String(Date.now()));
      if (api.hook) { show(changed); changed = []; } /* before anything else is typed */
      firstIs("");
      return push().then(function () { show(changed); paint(); });
    }).catch(function () { firstIs(user ? "failed" : ""); });
  }
  /* another device changed what this page shows: reload once (not while typing) */
  function soon() {
    try { if (sessionStorage.getItem("sync:reloaded") === location.pathname) return; sessionStorage.setItem("sync:reloaded", location.pathname); } catch (e) {}
    var go = function () { var a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) || (a && a.isContentEditable)) return setTimeout(go, 3000); location.reload(); };
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
  }
  function signedOut() { if (user) try { raw.set.call(LS, "sync:was", user.email); } catch (e) {} user = null; [USER, SINCE, DIRTY, WHEN, MISS].forEach(function (k) { raw.rem.call(LS, k); }); paint(); }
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
  function askWho() { return req("GET", "auth/me").then(function (r) { return r.ok ? r.json() : null; }).then(function (me) {
    if (!me) { firstIs(user ? "failed" : ""); return; }
    enabled = !!me.enabled;
    if (me.user) {
      /* someone else signed in here: the last one's copy goes (it stays in their account), so two people's notes never mix */
      if (user && user.email !== me.user.email) { forget(); keys().forEach(function (k) { raw.rem.call(LS, k); }); [META, SINCE, DIRTY, WHEN, MISS].forEach(function (k) { raw.rem.call(LS, k); }); jset(USER, me.user); location.reload(); return; }
      var fresh = !user; guest = fresh && !rd("sync:was");
      user = me.user; jset(USER, user); raw.rem.call(LS, "sync:was");
      if (fresh) { raw.rem.call(LS, SINCE); flash = "Signed in. Your progress is saved to your account."; }
      if (flash && box) { toast(flash); flash = ""; }
      pull();
    } else { if (user) signedOut(); firstIs(""); }
    paint();
  }).catch(function () { firstIs(user ? "failed" : ""); }); }
  askWho(); if (!user) setTimeout(function () { if (!user) firstIs(""); }, 4000); /* a guest on a slow line isn't kept waiting */

  function signIn() { location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search); }
  /* lessons are kept in a database of their own (lesson-store.js) */
  function forget() { try { indexedDB.deleteDatabase("hub-lessons"); indexedDB.deleteDatabase("hub-tasks"); } catch (e) {} }
  /* files too (file-store.js): what the account has goes from here */
  function files(all) { return new Promise(function (ok) { var go = function () { HubFiles.leave(all === true).then(ok, ok); }; if (window.HubFiles) return go(); var s = document.createElement("script"); s.src = "/shared/core/file-store.js"; s.onload = go; s.onerror = ok; document.head.appendChild(s); }); }
  function signOut(del) {
    (del ? req("POST", "auth/delete").then(function (r) { if (r.ok) return files(true); }) : push().then(files).then(function () { return req("POST", "auth/logout"); })).catch(function () {}).then(function () {
      forget(); keys().forEach(function (k) { raw.rem.call(LS, k); });
      [META, USER, SINCE, DIRTY, WHEN, MISS, "sync:was"].forEach(function (k) { raw.rem.call(LS, k); });
      location.reload();
    });
  }

  /* ---------- the account button and its menu ---------- */
  var flash = /[?&]signin=failed/.test(location.search) ? "Sign-in didn't finish. Try again." : "";
  var box, btn, menu, gear, SV = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; };
  var MI = { gear: SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2v.1a2 2 0 1 1-4 0V21a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.9l.1-.1A1.7 1.7 0 0 0 3 14h-.1a2 2 0 1 1 0-4H3a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.9-2.8l.1.1A1.7 1.7 0 0 0 10 3v-.1a2 2 0 1 1 4 0V3a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.9l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z"/>'), wrap: SV('<path d="M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z"/>'), out: SV('<path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M15 8l4 4-4 4M19 12H9.5"/>') };
  var G = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>';
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function build() {
    if (box) return;
    var ctl = document.querySelector(".hub-ctl"); if (!ctl) return;
    var st = document.createElement("style");
    st.textContent =
      ".acct{position:relative;display:inline-flex;gap:8px;align-items:stretch}" +
      ".acct-btn{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}.acct-btn svg{width:16px;height:16px;flex:none}" +
      ".hub-ctl .acct-gear{display:inline-grid;place-items:center;flex:none;width:40px;min-width:40px;padding:0}.hub-ctl .acct-gear svg{width:18px;height:18px}.acct-gear[hidden]{display:none!important}" +
      ".acct .notes-btn{flex:none;width:auto;min-width:40px;aspect-ratio:1;padding:0!important;margin:0;display:inline-grid;place-items:center;text-decoration:none;color:var(--ink,#000)}.acct .notes-btn svg{width:19px;height:19px;display:block}.slidebar .acct .notes-btn{border-radius:var(--kr,7px)!important}" +
      ".acct-av{width:22px;height:22px;border-radius:50%;flex:none;object-fit:cover;background:var(--ink,#000);color:var(--bg,#fff);display:inline-grid;place-items:center;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0}" +
      ".acct-nm{overflow:hidden;text-overflow:ellipsis;max-width:14ch}" +
      ".acct-menu{position:absolute;z-index:60;top:calc(100% + 6px);right:0;width:272px;max-width:92vw;padding:6px;background:var(--pop-bg,var(--bg,#fff));color:var(--ink,#000);border:1px solid var(--nb,var(--line,#ccc));border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.28);font:400 14px/1.4 var(--f-body,system-ui);text-transform:none;letter-spacing:normal;text-align:left}.acct-menu[hidden]{display:none}" +
      ".acct-who{display:grid;gap:1px;padding:8px 10px 10px}.acct-who b,.acct-who small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acct-who b{font-size:14.5px}.acct-who small{font-size:12.5px;color:var(--muted,#666)}" +
      ".acct-menu button{display:flex;align-items:center;gap:11px;width:100%;min-height:38px;margin:0;padding:0 10px;border:0;border-radius:9px;background:none;color:inherit;font:500 14px/1.2 var(--f-body,system-ui);text-align:left;cursor:pointer}.acct-menu button:hover,.acct-menu button:focus-visible{background:var(--surface-2,#eee);outline:none}.acct-menu button svg{width:17px;height:17px;flex:none;opacity:.8}.acct-menu hr{height:1px;margin:5px 8px;border:0;background:var(--nb,var(--line,#ddd))}" +
      ".acct-menu .acct-cr{display:grid;grid-template-columns:1fr auto;gap:7px 10px;padding:9px 10px;font-size:13px}.acct-cr:empty{display:none!important}.acct-cr span{color:var(--muted,#666)}.acct-cr b{font-weight:600}.acct-cr i{grid-column:1/3;height:5px;border-radius:9px;background:var(--nb,var(--line,#ddd));overflow:hidden}.acct-cr s{display:block;height:100%;border-radius:9px;background:var(--hi,var(--ink,#111))}" +
      ".acct-toast{position:fixed;z-index:80;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 20px);transform:translateX(-50%);max-width:min(440px,92vw);padding:10px 16px;font-size:14px;background:var(--ink,#111);color:var(--bg,#fff);border-radius:var(--r-in,0);box-shadow:0 10px 30px rgba(0,0,0,.3);text-transform:none;letter-spacing:normal}";
    document.head.appendChild(st);
    box = document.createElement("span"); box.className = "acct";
    btn = document.createElement("button"); btn.type = "button"; btn.className = "btn acct-btn";
    menu = document.createElement("div"); menu.className = "acct-menu"; menu.hidden = true; menu.id = "acct-menu";
    btn.setAttribute("aria-controls", "acct-menu");
    box.appendChild(btn);
    /* the Workspace button sits right of the account button (not on the workspace itself) */
    if (!onWs) {
      var ws = document.createElement("a"); ws.className = "btn notes-btn"; ws.target = "studyhub-notes"; ws.href = "notes"; ws.title = "Notes"; ws.setAttribute("aria-label", "Notes");
      ws.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
      box.appendChild(ws);
    }
    box.appendChild(menu); ctl.prepend(box);
    /* someone who isn't signed in has no menu: Settings is a button beside Sign in */
    gear = document.createElement("button"); gear.type = "button"; gear.className = "btn acct-gear"; gear.title = "Settings"; gear.setAttribute("aria-label", "Settings"); gear.innerHTML = MI.gear; gear.addEventListener("click", function () { api.settings("look"); }); box.after(gear);
    btn.addEventListener("click", function () { if (!user) return signIn(); open(menu.hidden); });
    menu.addEventListener("click", function (e) {
      var a = e.target.closest("[data-acct]"); if (!a) return; var k = a.dataset.acct;
      if (k === "out") { a.disabled = true; a.style.opacity = 0.5; return signOut(); }
      open(false); if (k === "set") api.settings(); if (k === "ai") api.settings("ai");
    });
    /* composedPath: opening redraws the button, so the clicked element may no longer be inside it */
    document.addEventListener("click", function (e) { if (!menu.hidden && (e.composedPath ? e.composedPath().indexOf(box) < 0 : !box.contains(e.target))) open(false); });
    box.addEventListener("keydown", function (e) {
      if (menu.hidden) return; if (e.key === "Escape") { open(false); btn.focus(); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var L = [].slice.call(menu.querySelectorAll("button")).filter(function (b) { return b.offsetWidth; }), i = L.indexOf(document.activeElement), d = e.key === "ArrowDown" ? 1 : -1; L[i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length].focus(); }
    });
    paint();
    if (flash) { toast(flash); flash = ""; if (/signin=failed/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash); }
  }
  /* the year as a story (wrapped.js): fetched the first time it's asked for on pages that don't have it */
  function wrapped() {
    if (window.HubWrapped) return HubWrapped.open(); var need = [["NoteClean", "/features/notes/note-clean.js"], ["PetArt", "/features/focus/pet-art.js"], ["HubWrapped", "/features/focus/wrapped.js"]].filter(function (x) { return !window[x[0]]; });
    wait(need.reduce(function (p, x) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = x[1]; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }); }, Promise.resolve())).then(function () { HubWrapped.open(); }, function () { toast("That didn\u2019t load. Check your connection."); });
  }
  /* Settings (settings.js), at a section: me, look, ai, act, write, keys, agents, data or about */
  api.settings = function (k, o) { need("HubStates", "/shared/ui/states.js", function () { need("HubSettings", "/features/settings/settings.js", function () { HubSettings.open(k, o); }); }); };
  /* the scripts and styles of Settings, before anyone asks, so it opens at once */
  addEventListener("load", function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(function () { if (window.top === window.self && !document.hidden) need("HubStates", "/shared/ui/states.js", function () { need("HubSettings", "/features/settings/settings.js", function () {}, true); }, true); }, { timeout: 6000 }); });
  /* a new name: kept on the server, then shown everywhere here */
  api.rename = function (name) {
    return fetch("/api/auth/name", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name }) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.user) throw new Error(j.error || "That didn\u2019t save. Try again."); user = j.user; jset(USER, user); paint(); return user; }); }, function () { throw new Error("That didn\u2019t save. Check your connection."); });
  };
  api.agents = function () { api.settings("agents"); };
  api.signIn = signIn; api.signOut = signOut; api.wrapped = wrapped;
  /* a line along the top while something that was pressed is still on its way; nothing when it comes at once */
  var waits = 0, line = null;
  function wait(p) {
    var t = setTimeout(function () { t = 0; waits++; if (!line) { line = document.createElement("div"); line.setAttribute("role", "progressbar"); line.setAttribute("aria-label", "Loading"); line.style.cssText = "position:fixed;top:0;left:0;height:3px;width:36%;z-index:2147483000;border-radius:0 3px 3px 0;background:var(--acc,var(--ink,#54a9ff));pointer-events:none"; } document.body.appendChild(line);
      if (line.animate) line.animate(matchMedia("(prefers-reduced-motion:reduce)").matches ? [{ opacity: .4 }, { opacity: 1 }] : [{ transform: "translateX(-100%)" }, { transform: "translateX(280%)" }], { duration: 1100, iterations: Infinity, easing: "ease-in-out" }); }, 180);
    var end = function () { if (t) clearTimeout(t); else if (!--waits) line.remove(); }; p.then(end, end); return p;
  }
  function hold(c) { wait(new Promise(function (r) { c.ok.unshift(r); c.no = r; })); }
  var coming = {}; function need(has, src, then, quiet) {
    if (window[has]) return then(); var c = coming[src]; if (c) { c.ok.push(then); if (!quiet) { c.say = true; if (!c.no) hold(c); } return; } c = coming[src] = { ok: [then], say: !quiet }; if (!quiet) hold(c); var s = document.createElement("script"); s.src = src; s.onload = function () { delete coming[src]; c.ok.forEach(function (f) { f(); }); }; s.onerror = function () { delete coming[src]; s.remove(); if (c.no) c.no(); if (c.say) toast("That didn\u2019t load. Check your connection."); }; document.head.appendChild(s);
  }
  function open(v) { menu.hidden = !v; btn.setAttribute("aria-expanded", v ? "true" : "false"); if (v) { paint(); credits(); } }
  /* this month's AI credits (src/server/ai/credits.ts) */
  var cr = null;
  function crRow() { return "<span>AI credits</span><b>" + cr.left.toLocaleString("en") + " left</b><i><s style=\"width:" + Math.round(100 * cr.left / (cr.limit || 1)) + '%"></s></i>'; }
  function credits() { fetch("/api/credits", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (!j) return; cr = j; var e = menu.querySelector(".acct-cr"); if (e) e.innerHTML = crRow(); }).catch(function () { /* offline: nothing to show */ }); }
  function paint() {
    mark();
    if (!box) return;
    box.hidden = !enabled && !user; gear.hidden = !!user;
    if (!user) { btn.innerHTML = G + "<span>Sign in</span>"; btn.setAttribute("aria-label", "Sign in to save your work"); btn.removeAttribute("aria-expanded"); menu.hidden = true; return; }
    var first = (user.name || user.email || "?").split(" ")[0];
    var av = user.picture ? '<img class="acct-av" alt="" referrerpolicy="no-referrer" src="' + esc(user.picture) + '">' : '<span class="acct-av">' + esc(first[0]) + "</span>";
    btn.innerHTML = av + '<span class="acct-nm">' + esc(first) + "</span>";
    btn.setAttribute("aria-label", "Account: " + (user.name || user.email));
    btn.setAttribute("aria-expanded", menu.hidden ? "false" : "true");
    var it = function (k, t) { return '<button type="button" data-acct="' + k + '">' + MI[k === "set" ? "gear" : k] + t + "</button>"; };
    menu.innerHTML = '<div class="acct-who"><b>' + esc(user.name) + "</b><small>" + esc(user.email) + '</small></div><button type="button" class="acct-cr" data-acct="ai">' + (cr ? crRow() : "") + "</button><hr>" + it("set", "Settings") + "<hr>" + it("out", "Sign out");
  }
  function toast(t) {
    var d = document.createElement("div"); d.className = "acct-toast"; d.setAttribute("role", "status"); d.textContent = t;
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", build); else build();
  if (location.hash === "#agents") { history.replaceState(null, "", location.pathname + location.search); if (document.body) api.agents(); else addEventListener("DOMContentLoaded", api.agents); }

  api.quick = function (v) { quick = v; };
})();
