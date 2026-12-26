/* "Download Spacebar": the desktop app (desktop/) or the web app, in a dialog in the middle. Opened by the landing page, by Settings under Data,
   and by /projects?install=1, which is where the landing page's web app button goes: a browser installs the site you're on, and that one is the app's.
   In a shadow root, so the page's styles and these stay apart; the colours and letters are the page's (download.css, :host). */
(function () {
  "use strict";
  var AT = "https://github.com/RaksaOC/Spacebar/releases/latest/download/", HREF = "/features/download/download.css", D = null;
  var UA = navigator.userAgent, iOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), phone = iOS || /Android/.test(UA);
  var FILES = { mac: ["Mac", "Spacebar-mac-arm64.dmg"], intel: ["Mac with Intel", "Spacebar-mac-x64.dmg"], win: ["Windows", "Spacebar-windows.exe"], linux: ["Linux", "Spacebar-linux.AppImage"] };
  var mine = phone ? "" : /Mac/.test(UA) ? "mac" : /Windows/.test(UA) ? "win" : /Linux|X11/.test(UA) ? "linux" : "mac";
  /* only some browsers say which Mac it is */
  if (mine === "mac" && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) navigator.userAgentData.getHighEntropyValues(["architecture"]).then(function (v) { if (v.architecture === "x86") mine = "intel"; }, function () {});
  /* what the system says before the first start, as the app isn't signed yet */
  var FIRST = {
    mac: "The first time, your Mac stops it. Open System Settings, Privacy & Security, scroll down and press Open Anyway.",
    win: "The first time, Windows may stop it. Press More info, then Run anyway.",
    linux: "Make the file executable, then open it."
  }; FIRST.intel = FIRST.mac;
  var DESK = '<svg viewBox="0 0 96 72" aria-hidden="true"><rect x="4" y="4" width="88" height="64" rx="9" class="a"/><path d="M4 20h88" class="l"/><circle cx="14" cy="12" r="2.6" fill="#ff5f57"/><circle cx="23" cy="12" r="2.6" fill="#febc2e"/><circle cx="32" cy="12" r="2.6" fill="#28c840"/><image href="/logo.svg" x="24" y="27" width="48" height="33"/></svg>';
  var WEB = '<svg viewBox="0 0 96 72" aria-hidden="true"><rect x="4" y="4" width="88" height="64" rx="9" class="a"/><path d="M4 20h88" class="l"/><rect x="12" y="8.5" width="52" height="7" rx="3.5" class="f"/><path d="M78 7.5v6M75 11l3 3 3-3" class="l"/><image href="/logo.svg" x="24" y="27" width="48" height="33"/></svg>';

  /* how each browser does it when it doesn't ask by itself */
  function how() {
    if (iOS) return "Tap the Share button, then Add to Home Screen.";
    if (/Firefox/.test(UA)) return "Firefox can’t install it. Open this page in Chrome or Edge.";
    if (/Mac/.test(UA) && !/Chrom|Edg/.test(UA)) return "In the menu bar, choose File, then Add to Dock.";
    if (phone) return "Open the browser’s menu, then Install app.";
    return "Press the install icon at the right of the address bar. If it isn’t there, Spacebar may be installed already.";
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function get(k, cls, text) { var a = el("a", cls, text); a.href = AT + FILES[k][1]; a.addEventListener("click", function () { note(".d", FIRST[k]); }); return a; }
  function note(card, text) { var n = D.querySelector(card + " .n"); n.textContent = text; n.hidden = false; }
  function card(cls, pic, name, text) { var c = el("section", cls), n = el("p", "n"); c.innerHTML = pic; n.hidden = true; n.setAttribute("role", "status"); c.append(el("h3", "", name), el("p", "", text)); c._n = n; return c; }

  function open() {
    if (D) return;
    var host = el("div"), root = host.attachShadow({ mode: "open" }), css = el("link"), d = D = el("dialog"), x = el("button", "x"), two = el("div", "two"); css.rel = "stylesheet"; css.href = HREF; var kc = el("link"); kc.rel = "stylesheet"; kc.href = "/shared/styles/keycap.css"; root.appendChild(kc);
    x.type = "button"; x.title = "Close"; x.setAttribute("aria-label", "Close"); x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    var a = card("d", DESK, "Desktop app", "Its own window, and a shortcut to start a note from anywhere."), rest = el("p", "o");
    if (mine) a.append(get(mine, "keycap m", "Download for " + (mine === "intel" ? "Mac" : FILES[mine][0])));
    Object.keys(FILES).forEach(function (k) { if (k !== mine) rest.append(get(k, "", FILES[k][0])); }); a.append(rest, a._n);
    var w = card("w", WEB, "Web app", "Installs from your browser in a second. Works on phones too."), app = window.HubApp, b = el("button", "keycap m k2", app && app.installed() ? "Installed" : "Install"); b.type = "button"; b.disabled = !!(app && app.installed());
    b.addEventListener("click", function () { if (!app) { location.href = "/projects?install=1"; return; } if (!app.install()) note(".w", how()); });
    w.append(b, w._n); two.append.apply(two, phone ? [w, a] : [a, w]);
    var h = el("h2", "", "Download Spacebar"); h.id = "h"; d.setAttribute("aria-labelledby", "h"); d.append(h, x, two); root.append(css, d); document.body.appendChild(host);
    x.addEventListener("click", function () { d.close(); }); d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    d.addEventListener("close", function () { D = null; host.remove(); }); host.addEventListener("keydown", function (e) { e.stopPropagation(); }); /* the page has keys of its own */
    css.onload = css.onerror = function () { if (D === d && !d.open) d.showModal(); };
  }
  window.HubDownload = { open: open };
})();
