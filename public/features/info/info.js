/* About, Questions, Privacy, Terms and Credits as a dialog over the page you're on. Each is still a page of its own (for links from outside,
   a new tab, or no JavaScript): the dialog shows that page's <main>. Loaded by the landing page, by sync.js when asked for, and by privacy.html
   for its figures. */
(function () {
  "use strict";
  var PAGE = /^\/(about|faq|privacy|terms|credits)(\.html)?$/, D = null, body, turn = 0;
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  /* Privacy: what this browser has, and a button to save it. Reads this browser only; nothing here is sent */
  function figures(root) {
    var $ = function (x) { return root.getElementById(x); }; if (!$("dev")) return;
    try {
      var n = 0, l = 0, size = 0, all = {}, i, k, v;
      for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); v = localStorage.getItem(k) || ""; if (/^sync:|gemini-key|token|secret|password/i.test(k)) continue; all[k] = v; size += (k.length + v.length) * 2; if (/^hub-note-/.test(k)) { try { if (!JSON.parse(v).trashed) n++; } catch (e) {} } if (/^hub-progress-/.test(k) && +v > 0) l++; }
      if (!Object.keys(all).length) return;
      $("d-n").textContent = n; $("d-l").textContent = l; $("d-s").textContent = size > 1048576 ? (size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(size / 1024)) + " KB"; if (n === 1) $("d-n").nextSibling.textContent = "note"; if (l === 1) $("d-l").nextSibling.textContent = "lesson started"; $("dev").hidden = false;
      $("d-b").addEventListener("click", function () { var a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "Spacebar", saved: new Date().toISOString(), data: all }, null, 1)], { type: "application/json" })); a.download = "spacebar-data.json"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5e3); });
    } catch (e) {}
  }
  if (document.querySelector("main > nav.ft")) return figures(document); /* one of the pages itself */

  function wanted(e) {
    var a = e.composedPath().filter(function (x) { return x.tagName === "A"; })[0]; if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.origin !== location.origin) return;
    if (PAGE.test(a.pathname)) { e.preventDefault(); open(a.pathname); }
    else if (D && a.pathname === "/connect" && window.StudyHubSync && StudyHubSync.agents) { e.preventDefault(); D.close(); StudyHubSync.agents(); }
  }
  /* in a shadow root, so the page's styles and these stay apart; the colours and letters are the page's (info.css, :host) */
  var SHEET = null, HREF = "/features/info/info.css", kept = {};
  if (window.CSSStyleSheet && "replaceSync" in CSSStyleSheet.prototype) fetch(HREF).then(function (r) { if (!r.ok) throw r; return r.text(); }).then(function (t) { var s = new CSSStyleSheet(); s.replaceSync(t); SHEET = s; }).catch(function () { /* the link does it */ });
  function page(path) { return kept[path] || (kept[path] = fetch(path).then(function (r) { if (!r.ok) throw r; return r.text(); }).catch(function (e) { delete kept[path]; throw e; })); }
  function build() {
    var host = el("div"), root = host.attachShadow({ mode: "open" }), css = el("link"), d = D = el("dialog"), x = el("button", "x");
    css.rel = "stylesheet"; css.href = HREF; x.type = "button"; x.title = "Close"; x.setAttribute("aria-label", "Close"); x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    body = el("div", "in"); body.tabIndex = -1; d.append(x, body); if (SHEET) root.adoptedStyleSheets = [SHEET]; else root.append(css); root.append(d); document.body.appendChild(host);
    x.addEventListener("click", function () { d.close(); }); d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { D = null; turn++; host.remove(); });
    host.addEventListener("keydown", function (e) { e.stopPropagation(); }); /* the space bar scrolls the dialog, not the page's sections */
    var up = function () { if (D === d && !d.open) d.showModal(); }; if (SHEET) up(); else css.onload = css.onerror = up;
  }
  function open(path) {
    var mine = ++turn; if (!D) build(); var d = D; body.innerHTML = '<div class="sk" role="status" aria-label="Loading">' + "<i></i>".repeat(9) + "</div>"; d.setAttribute("aria-label", "Loading");
    page(path).then(function (t) {
      if (mine !== turn || D !== d) return; var m = new DOMParser().parseFromString(t, "text/html").querySelector("main"); m.querySelector(".back").remove();
      body.replaceChildren(document.importNode(m, true)); d.setAttribute("aria-label", m.querySelector("h1").textContent); figures(d.getRootNode()); body.scrollTop = 0; body.focus();
    }).catch(function () { location.href = path; });
  }
  document.addEventListener("click", wanted);
  document.addEventListener("pointerover", function (e) { var a = e.target.closest && e.target.closest("a"); if (a && a.origin === location.origin && PAGE.test(a.pathname)) page(a.pathname).catch(function () { /* the click says so */ }); }, { passive: true });
  window.HubInfo = { open: open };
})();
