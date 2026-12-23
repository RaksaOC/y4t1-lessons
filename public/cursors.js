/* A mouse pointer for each theme: an arrow, and a hand (or something like one) over things you can click. themes.js loads this where there is a mouse.
   Text keeps the usual text cursor. Every shape has a fill and an edge that contrast, so it shows on any background.
   Pages say "cursor:pointer" in many places; those rules are pointed at the theme's own (--cur-p) as style sheets load. */
(function () {
  "use strict";
  if (!window.matchMedia || matchMedia("(forced-colors:active)").matches || matchMedia("(prefers-contrast:more)").matches) return;
  var root = document.documentElement;
  var P = function (d, f, e, w, o) { return '<path d="' + d + '" fill="' + f + '"' + (e ? ' stroke="' + e + '" stroke-width="' + w + '" paint-order="stroke" stroke-linejoin="' + ((o || {}).sharp ? "miter" : "round") + '" stroke-linecap="round"' : "") + ((o || {}).a || "") + "/>"; };
  var ARROW = "M5 3.5V24l5.3-4.9 3.5 8 3.9-1.7-3.5-7.7h7.3z", NOTCH = "M4 4l22 8.5-9.3 3.5L13 25.5z", SLIM = "M4 4l20 9.5-8.3 2.2L13 24z";
  var HAND = "M11 15V5.8a2.3 2.3 0 0 1 4.6 0v6.9l7 1.6c2 .5 3.2 2 2.9 4.1l-.8 5.7c-.4 2.5-2.1 4.3-4.7 4.3h-4.9c-1.8 0-3.1-.7-4.1-2.1L6 19.9c-.8-1.2-.5-2.6.6-3.3 1-.7 2.3-.5 3.1.4z", LINES = "M15.6 13.5v4M19 14.3v3.4M22.2 15.2v2.8";
  var hand = function (f, e, w, o) { return P(HAND, f, e, w, o) + '<path d="' + LINES + '" fill="none" stroke="' + e + '" stroke-width="1.2" stroke-linecap="round" opacity=".65"/>'; };
  var bits = function (rows, on, edge) { var a = "", b = "", y = 0; rows.forEach(function (r) { for (var x = 0; x < r.length; x++) { if (r[x] === "o") a += "M" + x * 2 + " " + y + "h2v2h-2z"; if (r[x] === "#") b += "M" + x * 2 + " " + y + "h2v2h-2z"; } y += 2; }); return '<g shape-rendering="crispEdges"><path d="' + b + '" fill="' + edge + '"/><path d="' + a + '" fill="' + on + '"/></g>'; };
  var PXA = ["##", "#o#", "#oo#", "#ooo#", "#oooo#", "#ooooo#", "#oooooo#", "#ooooooo#", "#oooooooo#", "#ooooo####", "#oo#oo#", "#o# #oo#", "##  #oo#", "     #oo#", "     ###"], PXH = ["    ##", "   #oo#", "   #oo#", "   #oo#", "   #oo###", "   #oo#oo###", " ###oo#oo#oo#", "#oo#oooooooo#", "#ooooooooooo#", " #oooooooooo#", " #oooooooooo#", "  #ooooooooo#", "   #ooooooo#", "   #ooooooo#", "   #########"];
  var grad = function (a, b) { return '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs>'; };
  var rocket = function (lit) { return '<g transform="translate(4 4) rotate(-45)">' + (lit ? P("M-3.5 19Q0 31 3.5 19z", "#ffb02e", "#fff", 1.5) : "") + P("M-4.5 11l-4.5 6v4.5l5-3.5zM4.5 11l4.5 6v4.5l-5-3.5z", "#cf4500", "#fff", 2) + P("M0 0C5.5 4.5 6.5 11 5 19H-5C-6.5 11-5.5 4.5 0 0z", "#f3f0ee", "#141413", 1.6) + '<circle cx="0" cy="9.5" r="2.3" fill="#cf4500" stroke="#141413" stroke-width="1.2"/></g>'; };
  /* theme: function (dark) -> [arrow, x, y of its tip, hand, x, y of its tip] */
  var T = {
    "": function (d) { var f = d ? "#fff" : "#000", e = d ? "#000" : "#fff"; return [P(ARROW, f, e, 3, { sharp: 1 }), 5, 4, hand(f, e, 3, { sharp: 1 }), 13, 4]; },
    "reading-room": function () { return ['<g transform="translate(4 4) rotate(-45)">' + P("M0 0C3 6 6.5 9 5.5 16H-5.5C-6.5 9-3 6 0 0z", "#cc785c", "#fffaf0", 2.6) + P("M-4.5 17.5h9V29h-9z", "#4a3428", "#fffaf0", 2.2) + '<path d="M0 2v8" stroke="#4a2b1e" stroke-width="1.3"/><circle cx="0" cy="11" r="1.7" fill="#4a2b1e"/></g>', 4, 4, hand("#cc785c", "#fffaf0", 2.6), 13, 4]; },
    gallery: function (d) { return [P(SLIM, d ? "#fff" : "#1d1d1f", d ? "#1d1d1f" : "#fff", 2.6), 4, 4, hand(d ? "#2997ff" : "#0066cc", "#fff", 2.6), 13, 4]; },
    "open-house": function () { return [P(ARROW, "#ff385c", "#fff", 4.2), 5, 4, hand("#ff385c", "#fff", 4), 13, 4]; },
    machined: function () { return [P(NOTCH, "#1c69d4", "#fff", 2.8, { sharp: 1 }) + '<path d="M7.5 7.5l8 8" stroke="#fff" stroke-width="1.4"/>', 4, 4, hand("#1c69d4", "#fff", 2.6, { sharp: 1 }), 13, 4]; },
    "deep-lab": function () { return [P(NOTCH, "#0d3b2e", "#ff7759", 2.2, { sharp: 1 }) + '<circle cx="24.5" cy="24.5" r="3" fill="#ff7759" stroke="#0d3b2e" stroke-width="1.3"/>', 4, 4, hand("#ff7759", "#0d3b2e", 2.4), 13, 4]; },
    "neon-poster": function () { var g = grad("#19c2ff", "#a259ff"); return [g + P(NOTCH, "none", "#4aa8ff", 6.5, { a: ' opacity=".45"' }) + P(NOTCH, "url(#g)", "#fff", 2.2), 4, 4, g + P(HAND, "none", "#7d7bff", 6, { a: ' opacity=".45"' }) + hand("url(#g)", "#fff", 2.2), 13, 4]; },
    orbit: function () { return [rocket(0), 4, 4, rocket(1), 4, 4]; },
    "night-session": function () { return [P(ARROW, "#1ed760", "#0b0b0b", 3.8), 5, 4, hand("#1ed760", "#0b0b0b", 3.6), 13, 4]; },
    frosted: function () { var g = grad("#ffffff", "#b9dcff"); return [g + P(SLIM, "url(#g)", "#0a6fe0", 2.4, { a: ' fill-opacity=".9"' }) + '<path d="M7 6.5l11 5.3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>', 4, 4, g + hand("url(#g)", "#0a6fe0", 2.3), 13, 4]; },
    clay: function () { return [P(ARROW, "none", "#6b4a63", 6.2) + P(ARROW, "#f7a8c4", "#fff", 3.6) + '<path d="M8 9.5v8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>', 5, 4, P(HAND, "none", "#6b4a63", 5.6) + hand("#f7a8c4", "#fff", 3.2), 13, 4]; },
    "pop-block": function () { return ['<path d="' + ARROW + '" transform="translate(3 3)" fill="#000" stroke="#000" stroke-width="2.5"/>' + P(ARROW, "#ffd23f", "#000", 3.4, { sharp: 1 }), 5, 4, '<path d="' + HAND + '" transform="translate(2.5 2.5)" fill="#000"/>' + hand("#ff6bb5", "#000", 3.2), 13, 4]; },
    "neon-terminal": function () { return [bits(PXA, "#3dff7c", "#04140a"), 1, 1, bits(PXH, "#3dff7c", "#04140a"), 9, 2]; },
    "heads-up": function () { return [P("M4 4l17 7-7.2 2.8L11 21z", "#062028", "#23d9f2", 1.8, { sharp: 1 }) + '<path d="M20 26h6v-6" fill="none" stroke="#062028" stroke-width="4"/><path d="M20 26h6v-6" fill="none" stroke="#23d9f2" stroke-width="1.8"/>', 4, 4, ["#062028|5", "#23d9f2|2"].map(function (q) { q = q.split("|"); return '<path d="M5 11V5h6M21 5h6v6M27 21v6h-6M11 27H5v-6" fill="none" stroke="' + q[0] + '" stroke-width="' + q[1] + '"/><circle cx="16" cy="16" r="' + (q[1] > 3 ? 4.2 : 2.6) + '" fill="' + q[0] + '"/>'; }).join(""), 16, 16]; },
    "brass-works": function () { return ['<g transform="translate(3.5 3.5) rotate(-45)">' + P("M0 0L6 16H-6z", "#c08a2e", "#fff6dc", 2.6) + P("M-6 16H6L0 32z", "#3a2a1a", "#fff6dc", 2.6) + '<circle cx="0" cy="16" r="3" fill="#ffe3a0" stroke="#3a2a1a" stroke-width="1.3"/></g>', 4, 4, hand("#c08a2e", "#2f2114", 2.4), 13, 4]; }
  };
  var url = function (s) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' + s + "</svg>") + '")'; };
  function paint() {
    var a = root.getAttribute("data-theme"), dark = a ? a === "dark" : matchMedia("(prefers-color-scheme:dark)").matches, t = (T[root.getAttribute("data-look") || ""] || T[""])(dark);
    root.style.setProperty("--cur", url(t[0]) + " " + t[1] + " " + t[2] + ",default"); root.style.setProperty("--cur-p", url(t[3]) + " " + t[4] + " " + t[5] + ",pointer");
  }
  /* the pages' own rules */
  function rules(list) { for (var i = 0; i < list.length; i++) { var r = list[i], c = r.style && r.style.cursor; if (c === "pointer" || c === "default") r.style.setProperty("cursor", c === "pointer" ? "var(--cur-p,pointer)" : "var(--cur,default)", r.style.getPropertyPriority("cursor")); if (r.cssRules && r.cssRules.length) rules(r.cssRules); } }
  function sheets() { [].forEach.call(document.styleSheets, function (s) { if (s.hubCur) return; try { rules(s.cssRules); s.hubCur = 1; } catch (e) { /* still loading, or another site's */ } }); }
  var css = document.createElement("style"), off = ":not(:where(a,button,label,summary,[role=button],[contenteditable=true]) *)";
  css.textContent = ":where(html){cursor:var(--cur)}:where(a[href],summary,select,label[for],[role=button]:not([aria-disabled=true]),button:not(:disabled),input:is([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=file],[type=color])){cursor:var(--cur-p)}" +
    ":where([contenteditable=true],[contenteditable=plaintext-only],textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=password],[type=url],[type=number])){cursor:text}:where([contenteditable=false]){cursor:var(--cur)}:where(main,article) :where(p,h1,h2,h3,h4,pre,blockquote,dd,td)" + off + "{cursor:text}";
  document.head.prepend(css); paint(); sheets(); addEventListener("load", sheets);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-look", "data-theme"] });
  new MutationObserver(function (l) { if (l.some(function (m) { return [].some.call(m.addedNodes, function (n) { if (n.tagName === "LINK") n.addEventListener("load", sheets); return n.tagName === "STYLE"; }); })) sheets(); }).observe(document.head, { childList: true });
  window.HubCursors = { of: T, url: url };
})();
