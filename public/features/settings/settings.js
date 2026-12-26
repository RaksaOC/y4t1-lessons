/* Settings: one dialog for what used to be spread over menus. HubSettings.open("look") opens it at a section; sync.js loads this file the
   first time someone asks for it. What a setting does stays where it was (themes.js, focus-timer.js, notes/app, offline.js, backup.js,
   connect.js): this file only shows it and changes the same saved values. */
(function () {
  "use strict";
  var LS = window.localStorage, A = window.StudyHubSync, D = null, root, main, now = "", turn = 0, MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), MOD = MAC ? "\u2318" : "Ctrl+", ALT = MAC ? "\u2325" : "Alt+";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var get = function (k, d) { try { var v = JSON.parse(LS.getItem(k)); return v && typeof v === "object" ? v : d; } catch (e) { return d; } }, str = function (k) { try { return LS.getItem(k) || ""; } catch (e) { return ""; } };
  var put = function (k, v) { try { if (v === "") LS.removeItem(k); else LS.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  var I = {
    me: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/>', look: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.6-2.2-.5-1.5.3-2.8 2-2.8h1.9c1.9 0 3-1.3 3-3.2 0-5-3.8-8.8-8.5-8.8z"/><path d="M8 11h.01M11 7.5h.01M15.5 8.5h.01" stroke-width="2.8"/>',
    ai: '<path d="M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z"/>', act: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 2.5v4M16 2.5v4M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" />',
    write: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', keys: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>', agents: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.5M9 13h.01M15 13h.01M2.5 12.5v3M21.5 12.5v3"/>',
    data: '<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>', about: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', moon: '<path d="M20.4 14.5A8.5 8.5 0 0 1 9.5 3.6a8.5 8.5 0 1 0 10.9 10.9z"/>', sys: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20h6"/>', to: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  var ic = function (n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + "</svg>"; };
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; if (t === "button") e.type = "button"; return e; }
  var asked = {}; function load(has, src) { return window[has] ? Promise.resolve() : asked[src] || (asked[src] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { delete asked[src]; no(); }; document.head.appendChild(s); })); }

  /* ---------- the controls ---------- */
  function row(name, sub, c) { var r = el("div", "r"), t = el("span", "", "<b>" + esc(name) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "")); r.appendChild(t); if (c) { r.appendChild(c); if (/^(select|button)$/i.test(c.tagName) && !c.textContent.trim() || c.tagName === "SELECT") c.setAttribute("aria-label", name); } main.appendChild(r); return r; }
  function btn(t, f, cls) { var b = el("button", "keycap" + (cls ? " " + cls : ""), esc(t)); b.addEventListener("click", function () { f(b); }); return b; }
  function toggle(on, f) { var b = el("button", "sw"); b.setAttribute("role", "switch"); b.setAttribute("aria-checked", !!on); b.addEventListener("click", function () { on = !on; b.setAttribute("aria-checked", on); var r = f(on); if (r && r.then) r.then(function (v) { on = !!v; b.setAttribute("aria-checked", on); }); }); return b; }
  function pick(list, v, f) { var s = el("select"); list.forEach(function (o) { var x = el("option"); x.value = o[0]; x.textContent = o[1]; x.selected = String(o[0]) === String(v); s.appendChild(x); }); s.addEventListener("change", function () { f(s.value); }); return s; }
  /* one of a few; arrow keys move between them */
  function group(box, name, v, f) {
    var B = [].slice.call(box.children), set = function (x) { v = x; B.forEach(function (b) { var on = b.dataset.v === v; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; }); }; box.setAttribute("role", "radiogroup"); box.setAttribute("aria-label", name); B.forEach(function (b) { b.setAttribute("role", "radio"); }); set(v);
    box.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) { set(b.dataset.v); f(v); } });
    box.addEventListener("keydown", function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], i = B.indexOf(root.activeElement); if (!d || i < 0) return; e.preventDefault(); var n = B[(i + d + B.length) % B.length]; n.focus(); n.click(); }); return box;
  }
  function seg(name, list, v, f) { return group(el("div", "seg", list.map(function (o) { return '<button type="button" data-v="' + o[0] + '">' + (o[2] ? ic(o[2]) : "") + esc(o[1]) + "</button>"; }).join("")), name, v, f); }
  function step(v, lo, hi, unit, f) { var b = el("div", "st", '<button type="button" aria-label="Less">\u2212</button><output></output><button type="button" aria-label="More">+</button>'), o = b.children[1], say = function () { o.textContent = v + " " + unit; }; say(); b.addEventListener("click", function (e) { var i = [].indexOf.call(b.children, e.target.closest("button")); if (i < 0) return; var d = i ? 1 : -1; v = Math.max(lo, Math.min(hi, v + d * (v + (d > 0 ? 0 : -1) >= 10 ? 5 : 1))); say(); f(v); }); return b; }
  function head(t) { main.appendChild(el("h3", "", esc(t))); }
  function toast(t) { var d = el("div", "acct-toast"); d.setAttribute("role", "status"); d.textContent = t; d.style.zIndex = 9; (root.querySelector("dialog") || document.body).appendChild(d); d.style.cssText += ";position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(440px,92vw);padding:10px 16px;border-radius:10px;font-size:14px;background:var(--ink);color:var(--bg);box-shadow:0 10px 30px rgba(0,0,0,.3)"; setTimeout(function () { d.remove(); }, 4200); }

  /* the name in the account, and a pencil that turns it into a text box */
  function myName(me, u) {
    var b = me.querySelector("b"), pen = el("button", "pen", ic("write")); pen.title = "Change name"; pen.setAttribute("aria-label", "Change name"); me.appendChild(pen);
    pen.addEventListener("click", function () {
      var i = el("input", "nm"), busy = false, over = false; i.type = "text"; i.maxLength = 60; i.value = u.name || ""; i.setAttribute("aria-label", "Your name"); i.autocomplete = "name"; b.hidden = pen.hidden = true; b.parentNode.insertBefore(i, b); i.focus(); i.select();
      function end(back) { if (over) return; over = true; i.remove(); b.hidden = pen.hidden = false; if (back) pen.focus(); }
      function save(back) {
        var v = i.value.replace(/\s+/g, " ").trim(); if (busy || over) return; if (!v || v === u.name) return end(back); busy = true; i.disabled = true; me.setAttribute("aria-busy", "true");
        A.rename(v).then(function (x) { u = x; b.textContent = x.name; me.removeAttribute("aria-busy"); var p = me.querySelector("i"); if (p) p.textContent = x.name[0]; end(back); }, function (e) { busy = false; i.disabled = false; me.removeAttribute("aria-busy"); toast(e.message); i.focus(); });
      }
      i.addEventListener("keydown", function (e) { if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); save(true); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(true); } }); i.addEventListener("blur", function () { if (!busy) save(); });
    });
  }

  /* ---------- the sections ---------- */
  var IN = function () { return !!A.user(); }, LABEL = { notes: "Notes AI", lesson: "Lesson AI", ask: "Ask first", voice: "Voice notes", photo: "Photo to text", all: "Ask all my notes", "lesson-make": "Making lessons" };
  var S = [
    ["me", "Account", function () {
      var u = A.user(); if (!u) { row("You\u2019re not signed in", "Your notes stay in this browser", btn("Sign in", function () { A.signIn(); }, "go")); return; }
      var me = el("div", "me", (/^https:/.test(u.picture || "") ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(u.picture) + '">' : "<i>" + esc((u.name || u.email || "?")[0]) + "</i>") + "<span><b>" + esc(u.name || "") + "</b><small>" + esc(u.email || "") + "</small></span>"); main.appendChild(me); myName(me, u);
      row("Wrapped", "Your year in study", btn("Open", function () { close(); A.wrapped(); }));
      row("Sign out", "Your notes stay in your account", btn("Sign out", function (b) { b.disabled = true; A.signOut(); }));
      row("Delete account", "Everything in it goes, for good", btn("Delete", function (b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Delete everything?"; b.classList.add("bad"); setTimeout(function () { if (b.disabled) return; delete b.dataset.sure; b.textContent = "Delete"; b.classList.remove("bad"); }, 4000); return; } b.disabled = true; b.textContent = "Deleting\u2026"; A.signOut(true); }));
    }],
    ["look", "Appearance", function () {
      var L = window.HubLooks; if (!L) return;
      row("Mode", "", seg("Mode", [["light", "Light", "sun"], ["dark", "Dark", "moon"], ["", "System", "sys"]], L.mode(), function (v) { L.setMode(v); paintLooks(); }));
      var g = el("div", "lk", L.list.map(function (l) { return '<button type="button" data-v="' + l.id + '" title="' + esc(l.note) + '"><i></i><span>' + esc(l.name) + "</span></button>"; }).join("")); head("Theme"); main.appendChild(group(g, "Theme", L.now(), function (v) { L.choose(v); }));
      function paintLooks() { ink(); [].forEach.call(g.children, function (b, i) { var c = L.list[i].sw[L.dark() ? "d" : "l"], s = b.firstChild.style; s.setProperty("--a", c[0]); s.setProperty("--b", c[1]); s.setProperty("--c", L.list[i].id ? c[2] : c[1]); }); } paintLooks();
      head("Lessons page"); row("Cards", "", pick([["", "Cards"], ["wide", "Wide"], ["compact", "Compact"], ["tiles", "Tiles"], ["list", "List"]], str("hub-cards"), function (v) { if (window.HubCards) HubCards.set(v); else put("hub-cards", v); }));
    }],
    ["ai", "AI usage", function () {
      var box = el("div"); main.appendChild(box);
      HubStates.load(box, { wait: "page", n: 6, small: true, get: function () { return HubStates.fetch("/api/credits"); }, show: function (j) {
        var n = function (x) { return x.toLocaleString("en"); }, by = j.by || [], top = by.length ? by[0].n : 1;
        box.innerHTML = '<p class="big"><b>' + n(j.left) + "</b><span>of " + n(j.limit) + ' credits left</span></p><i class="bar"><s style="width:' + Math.round(100 * j.left / (j.limit || 1)) + '%"></s></i><p class="sub">Starts again on ' + new Date(j.resets).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }) + "</p>" +
          (by.length ? '<h3>This month</h3><div class="by">' + by.map(function (x) { return "<span>" + esc(LABEL[x.tool] || x.tool) + '</span><i><s style="width:' + Math.max(3, Math.round(100 * x.n / top)) + '%"></s></i><b>' + n(x.n) + "</b>"; }).join("") + "</div>" : "");
      } });
    }, IN],
    ["act", "Activity", function () {
      need("HubFocus", "/features/focus/focus-timer.js", function () { var F = HubFocus, h = el("div", "heat", F.stats()), s = F.prefs(); if (!root.getElementById("ft-css")) { var c = document.getElementById("ft-css"); if (c) root.insertBefore(c.cloneNode(true), D); } main.appendChild(h);
        head("Focus timer"); [["f", "Focus"], ["s", "Short break"], ["l", "Long break"]].forEach(function (x) { row(x[1], "", step(s[x[0]], 1, 180, "min", function (v) { F.set(x[0], v); })); });
        row("Sound when time is up", "", toggle(s.sound, function (v) { F.set("sound", v); })); if (window.Notification) row("Notification when time is up", "", toggle(s.note, function (v) { return F.set("note", v); }));
      });
    }],
    ["write", "Notes", function () {
      var U = window.StudyHubNotes && StudyHubNotes.pref, u = get("hub-notes-ui", {}), val = function (k) { return U ? U(k) : u[k] == null ? /spell|gram/.test(k) && !matchMedia("(pointer:coarse)").matches : !!u[k]; }, set = function (k) { return function (v) { if (U) return void U(k, v); u = get("hub-notes-ui", {}); u[k] = v; put("hub-notes-ui", u); }; };
      row("Check spelling", "", toggle(val("spell"), set("spell"))); row("Check grammar", "", toggle(val("gram"), set("gram"))); row("Lines under headings", "", toggle(val("hLine"), set("hLine"))); row("Full width page", "", toggle(val("wide"), set("wide")));
      head("Voice"); row("Language you speak in voice notes", "", pick([["Auto", "Any language"], ["English", "English"], ["Khmer", "Khmer"]], str("hub-voice-lang") || "Auto", function (v) { put("hub-voice-lang", v); }));
      row("Speed when listening to a lesson", "From the next lesson you open", pick([.75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2].map(function (r) { return [r, r + "\u00d7"]; }), get("tts-settings", {}).rate || 1, function (v) { var t = get("tts-settings", {}); t.rate = +v; put("tts-settings", t); }));
    }],
    ["keys", "Shortcuts", function (o) {
      var N = [["Bold", MOD + "B"], ["Italic", MOD + "I"], ["Underline", MOD + "U"], ["Strike through", MOD + "Shift+X"], ["Link", MOD + "K"], ["Highlight", MOD + "Shift+H"], ["Heading 1, 2, 3", MOD + ALT + "1 / 2 / 3"], ["Text", MOD + ALT + "0"], ["Bullet list", MOD + "Shift+8"], ["Numbered list", MOD + "Shift+7"], ["Checklist", MOD + "Shift+9"],
        ["Indent / outdent in lists", "Tab / Shift+Tab"], ["Next table cell", "Tab"], ["Undo / redo", MOD + "Z / " + (MAC ? "\u21e7\u2318Z" : "Ctrl+Y")], ["Find and replace", MOD + "F"], ["AI assistant", MOD + "J"], ["New note", "Alt+N"], ["Show or hide the list", MOD + "\\"], ["Focus mode", MOD + "Shift+."], ["Blocks menu", "/"], ["Heading", "# then space"], ["Bullet list", "- then space"], ["Numbered list", "1. then space"], ["Checklist", "[] then space"],
        ["Quote", "> then space"], ["Code block", "```"], ["Run a code block", MOD + "Enter"], ["Equation", MAC ? "\u2325=" : "Alt+="], ["Divider", "--- then Enter"], ["Bold / italic", "**text** / _text_"], ["Code / highlight", "`text` / ==text=="], ["Equation while typing", "$x^2$"]];
      var box = el("div", "ks"), show = function (v) { (v === "les" ? load("AnnTools", "/features/lessons/frame/ann-tools.js") : Promise.resolve()).then(function () { var K = v === "les" ? AnnTools.TOOLS.map(function (t) { return [t.n, t.k]; }).concat([["Back to Select", "Esc"], ["Undo / redo", MOD + "Z / " + (MAC ? "\u21e7\u2318Z" : "Ctrl+Y")], ["Search this lesson", "Space or /"], ["AI assistant", MOD + "J"], ["Show or hide the list", MOD + "\\"], ["New note", "Alt+N"]]) : N; box.innerHTML = K.map(function (k) { return "<div><span>" + esc(k[0]) + "</span><kbd>" + esc(k[1]) + "</kbd></div>"; }).join(""); }, fail); };
      var s = seg("Shortcuts for", [["note", "Notes"], ["les", "Lessons"]], o || "note", show); s.style.width = "max-content"; main.appendChild(s); main.appendChild(box); show(o || "note");
    }],
    ["agents", "Agents", function () { need("HubConnect", "/features/account/connect.js", function () { var box = el("div"); main.appendChild(box); HubConnect.into(box); }); }],
    ["data", "Data", function () {
      var app = el("div"), more = [["LessonFormat", "/features/lessons/lesson-format.js"], ["LessonStore", "/features/lessons/lesson-store.js"], ["NoteClean", "/features/notes/note-clean.js"], ["HubBackup", "/shared/core/backup.js"]], ready = function (f) { return function () { more.reduce(function (p, x) { return p.then(function () { return load(x[0], x[1]); }); }, Promise.resolve()).then(f, function () { toast("That didn\u2019t load. Check your connection."); }); }; };
      row("Back up all notes", "Notes and folders in one file, without your files", btn("Download", ready(function () { HubBackup.save(toast); }))); var rs = btn("Choose a file", ready(function () { HubBackup.pick(toast); })); rs.addEventListener("pointerenter", ready(function () {}), { once: true }); row("Restore a backup", "Newer notes here are kept", rs);
      if (!window.spacebarDesktop) row("Get the app", "On your desktop, or from the browser", btn("Download", function () { load("HubDownload", "/features/download/download.js").then(function () { HubDownload.open(); }, fail); }));
      main.appendChild(app); var draw = function () { if (!app.isConnected) return; var was = main; main = app; app.textContent = ""; if (window.HubApp) HubApp.items().forEach(function (x) { row(x[1], "", btn(x[0] === "tick" ? "Update" : "Save", function () { x[2](); })); }); main = was; }; draw(); if (window.HubApp) HubApp.changed = draw;
      var n = 0, size = 0, k, v; for (var i = 0; i < LS.length; i++) { k = LS.key(i); v = LS.getItem(k) || ""; size += (k.length + v.length) * 2; if (/^hub-note-/.test(k)) try { if (!JSON.parse(v).trashed) n++; } catch (e) { /* a broken note isn't counted */ } }
      row("In this browser", n + (n === 1 ? " note, " : " notes, ") + (size > 1048576 ? (size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(size / 1024)) + " KB"));
      if (window.StudyHubSync && StudyHubSync.user()) { var fr = el("div"); main.appendChild(fr); var paintF = function () { HubStates.load(fr, { wait: "list", n: 1, small: true, get: function () { return load("HubFiles", "/shared/core/file-store.js").catch(function () { throw new TypeError("no script"); }).then(function () { return Promise.all([HubStates.fetch("/api/my-files"), HubFiles.loose()]); }); }, show: function (x) {
        var was = main, mb = function (b) { return b && b < 1048576 ? "under 1 MB" : Math.round(b / 1048576) + " MB"; }; main = fr; fr.textContent = ""; row("Files in your account", mb(x[0].used) + " of " + mb(x[0].max) + ", up to " + mb(x[0].one) + " each");
        if (x[1].length) { var b = btn("Save to my account", function () { b.disabled = true; HubFiles.claim().then(paintF); }); row(x[1].length + (x[1].length === 1 ? " file is" : " files are") + " only in this browser", "", b); } main = was; } }); }; paintF(); }
    }],
    ["about", "About", function () { var tr = el("button", "r lnk", "<span><b>Take the tour</b></span>" + ic("to")); tr.addEventListener("click", function () { try { sessionStorage.setItem("hub-tour", "{}"); } catch (e) { return fail(); } location.href = "/projects"; }); main.appendChild(tr); [["about", "About Spacebar"], ["faq", "Questions"], ["privacy", "Privacy"], ["terms", "Terms"], ["credits", "Credits"]].forEach(function (p) { var r = el("button", "r lnk", "<span><b>" + p[1] + "</b></span>" + ic("to")); r.addEventListener("click", function () { load("HubInfo", "/features/info/info.js").then(function () { HubInfo.open("/" + p[0]); }, fail); }); main.appendChild(r); }); }]
  ];
  /* a section that needs a script of its own: it shows that it's on its way, and has "Try again" when it doesn't come */
  function need(has, src, f) {
    var my = turn, box = el("div"); if (!window[has]) main.appendChild(box);
    HubStates.load(box, { wait: "page", n: 5, small: true, get: function () { return load(has, src).catch(function () { throw new TypeError("no script"); }); }, show: function () { if (my !== turn) return; box.remove(); f(); } });
  }
  function fail() { toast("That didn\u2019t load. Check your connection."); }

  /* ---------- the dialog ---------- */
  /* its styles, fetched with this file, so the dialog doesn't wait for them when it opens */
  var SHEET = null, HREF = "/features/settings/settings.css", KEYS = "/shared/styles/keycap.css"; if (window.CSSStyleSheet && "replaceSync" in CSSStyleSheet.prototype) Promise.all([KEYS, HREF].map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw r; return r.text(); }); })).then(function (t) { var s = new CSSStyleSheet(); s.replaceSync(t.join("\n")); SHEET = s; }).catch(function () { /* the link does it */ });
  function ink() { var h = root.host, d = window.HubLooks ? HubLooks.dark() : document.documentElement.getAttribute("data-theme") === "dark"; h.toggleAttribute("data-dark", d); h.toggleAttribute("data-ink", d && !getComputedStyle(document.documentElement).getPropertyValue("--hi").trim()); }
  function show(k, o) {
    var s = S.filter(function (x) { return x[0] === k && (!x[3] || x[3]()); })[0] || S[1]; now = s[0]; turn++; if (window.HubApp) HubApp.changed = null;
    [].forEach.call(root.querySelectorAll("nav button"), function (b) { if (b.dataset.s === now) { b.setAttribute("aria-current", "page"); b.scrollIntoView({ block: "nearest", inline: "center" }); } else b.removeAttribute("aria-current"); });
    main.textContent = ""; main.scrollTop = 0; main.appendChild(el("h2", "", s[1])); s[2](o);
  }
  function close() { if (D) D.close(); }
  function open(k, o) {
    if (D) return show(k || now, o);
    var host = el("div"), css = el("link"); root = host.attachShadow({ mode: "open" }); css.rel = "stylesheet"; css.href = HREF; if (!SHEET) { var kc = el("link"); kc.rel = "stylesheet"; kc.href = KEYS; root.append(kc); }
    D = el("dialog", "", '<nav aria-label="Settings"><h1>Settings</h1>' + S.filter(function (s) { return !s[3] || s[3](); }).map(function (s) { return '<button type="button" data-s="' + s[0] + '">' + ic(s[0]) + s[1] + "</button>"; }).join("") + '</nav><main tabindex="-1"></main><button type="button" class="x" aria-label="Close" title="Close">' + ic("x") + "</button>");
    D.setAttribute("aria-label", "Settings"); main = D.querySelector("main"); HubStates.dress(root); if (SHEET) { root.adoptedStyleSheets = [SHEET]; root.append(D); } else root.append(css, D); document.body.appendChild(host); var d = D;
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (b) return show(b.dataset.s); if (e.target === d || e.target.closest(".x")) d.close(); });
    d.addEventListener("close", function () { D = null; turn++; if (window.HubApp) HubApp.changed = null; host.remove(); }); host.addEventListener("keydown", function (e) { e.stopPropagation(); }); /* the page has keys of its own */
    var go = function () { if (D !== d || d.open) return; d.showModal(); ink(); show(k || (IN() ? "me" : "look"), o); main.focus(); }; if (SHEET) go(); else css.onload = css.onerror = go;
  }
  window.HubSettings = { open: open, close: close };
})();
