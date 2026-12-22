/* Study Hub Notes: a full note-taking page (notes.html).
   - Each note is one localStorage entry, "hub-note-<id>", so sync.js carries notes to every device when you sign in
     and two devices editing different notes never clash. Old versions: "hub-notehist-<id>" (up to 20 snapshots).
   - The editor is a contenteditable page using the browser's own editing commands, so Ctrl+Z works for everything.
     Markdown shortcuts as you type (# , - , 1. , [] , > , ```, **bold**, `code`), a / menu, a bubble bar over a
     selection, checklists, tables, callouts, images (shrunk before saving), links, find and replace, an outline,
     version history, import and export (Markdown, HTML, text, PDF) and a backup file.
   - AI (/api/notes-ai on the hub's server) fixes, rewrites, formats, summarises, quizzes and translates the note or
     the selected part; the result is shown first and only goes in when you press Replace or Insert.
   - Opened from a lesson as notes.html?subject=<page>: shows that subject's notes and opens the latest one. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var LS = window.localStorage;
  var app = $("#app"), paper = $("#paper"), scroller = $("#scroller"), titleEl = $("#title"), ed = $("#ed");
  var PFX = "hub-note-", HPFX = "hub-notehist-", UIK = "hub-notes-ui";
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var MOD = MAC ? "⌘" : "Ctrl+";

  /* ================================================================ icons */
  var I = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" stroke-width="2.4"/>',
    italic: '<path d="M15 5h-5M14 19H9M14 5l-4 14"/>',
    underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    strike: '<path d="M4.5 12h15M16 7c-.8-1.5-2.3-2.5-4.2-2.5-2.4 0-4 1.3-4 3.1 0 1.2.7 2 1.9 2.6M8 17c.9 1.6 2.4 2.5 4.3 2.5 2.4 0 4-1.3 4-3.2 0-.6-.2-1.2-.5-1.6"/>',
    code: '<path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4"/>',
    codeblock: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.5 10l-2 2 2 2M14.5 10l2 2-2 2"/>',
    color: '<path d="M6.5 16L11 4.5h2L17.5 16M8.3 11.5h7.4"/>',
    hl: '<path d="M15 4.5l4.5 4.5-8 8H7v-4.5zM4.5 20h7"/>',
    ul: '<path d="M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5"/><circle cx="4.8" cy="6" r="1.1" fill="currentColor"/><circle cx="4.8" cy="12" r="1.1" fill="currentColor"/><circle cx="4.8" cy="18" r="1.1" fill="currentColor"/>',
    ol: '<path d="M10.5 6H20M10.5 12H20M10.5 18H20"/><path d="M4 4.5h1.5V9M3.8 9h3.2M3.8 14.3c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>',
    check: '<rect x="3.5" y="4" width="6.5" height="6.5" rx="1.5"/><path d="M5.2 7.3l1.2 1.2 2.1-2.3"/><rect x="3.5" y="13.5" width="6.5" height="6.5" rx="1.5"/><path d="M13.5 7.3h7M13.5 16.8h7"/>',
    outdent: '<path d="M21 5H11M21 12h-8M21 19H11M7.5 8.5L4 12l3.5 3.5"/>',
    indent: '<path d="M21 5H11M21 12h-8M21 19H11M4 8.5L7.5 12 4 15.5"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 10h17M3.5 15h17M10 4.5v15"/>',
    callout: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14" /><path d="M11.5 10h5.5M11.5 14h3.5"/>',
    quote: '<path d="M7 17c-1.7 0-3-1.2-3-3 0-3.6 2.2-6.4 5.5-7.5M16 17c-1.7 0-3-1.2-3-3 0-3.6 2.2-6.4 5.5-7.5"/>',
    hr: '<path d="M3.5 12h17"/><path d="M7 7h10M7 17h10" opacity=".35"/>',
    clear: '<path d="M6 5.5h11M11.5 5.5L9 13M13.5 14.5l6 6M19.5 14.5l-6 6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    pin: '<path d="M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10zM12 13.5v7"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
    print: '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4.5l3 2"/>',
    focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    keys: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9"/>',
    notes: '<path d="M14.5 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14.5 3v4.5H19M8.5 12.5h7M8.5 16h4.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    sort: '<path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    wand: '<path d="M4.5 19.5l10-10M14 4v2.5M19.5 9.5H17M17.8 5.7l1.7-1.7M17.5 13.5l1.5 1.5M12.5 6.5l5 5"/>',
    spell: '<path d="M3.5 15l4-10h1l4 10M5 11.5h6M13.5 16l3 3 5-6.5"/>',
    shorter: '<path d="M4 7h16M4 12h10M4 17h5"/>',
    longer: '<path d="M4 6h16M4 10.5h16M4 15h16M4 19.5h10"/>',
    smile: '<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0"/>',
    summary: '<path d="M5 5h14M5 9.5h14M5 14h9M5 18.5h5"/>',
    book: '<path d="M4 19.5V6a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2v0a1.5 1.5 0 0 0 1.5 1.5H19M8.5 8h6"/>',
    quiz: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8h.01"/>',
    cards: '<rect x="3" y="7.5" width="13" height="12" rx="2"/><path d="M8 7.5V6a1.5 1.5 0 0 1 1.5-1.5h10A1.5 1.5 0 0 1 21 6v9a1.5 1.5 0 0 1-1.5 1.5H16"/>',
    cont: '<path d="M4 12h11M11 7l5 5-5 5M20 5v14"/>',
    translate: '<path d="M4 5h9M8.5 3v2M6 5c.5 3 2.6 5.8 6 7.5M11 5c-.6 3.6-3 6.6-7 8.5M13 20l4-9 4 9M14.4 17h5.2"/>',
    send: '<path d="M4.5 12L20 4.5 14 20l-2.5-6z"/><path d="M11.5 14L20 4.5"/>',
    date: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    spark: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor" stroke="none"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" stroke="none" opacity=".7"/>',
    font: '<path d="M4 19L9.5 5h1L16 19M6.2 14h7.6M18 10v9M15.5 12.5h5"/>',
    sub: '<path d="M4 6l7 9M11 6l-7 9M15.5 15.5c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>',
    sup: '<path d="M4 9l7 9M11 9l-7 9M15.5 5.5c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>'
  };
  function ic(n, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + (I[n] || "") + "</svg>"; }

  /* ================================================================ small helpers */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function jget(k, d) { try { var v = LS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function ago(t) {
    var s = (Date.now() - t) / 1000;
    if (s < 45) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 6) return Math.round(s / 86400) + " d ago";
    var d = new Date(t), now = new Date();
    return d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  }
  function fullDate(t) { return new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); }
  var toastT;
  function toast(msg, action, fn) {
    var old = $(".toast"); if (old) old.remove(); clearTimeout(toastT);
    var t = el("div", "toast"); t.setAttribute("role", "status"); t.appendChild(document.createTextNode(msg));
    if (action) { var b = el("button", "", esc(action)); b.type = "button"; b.addEventListener("click", function () { t.remove(); fn(); }); t.appendChild(b); }
    document.body.appendChild(t); toastT = setTimeout(function () { t.remove(); }, action ? 6000 : 3000);
  }
  function download(name, text, type) {
    var b = new Blob([text], { type: type || "text/plain" }), a = el("a"); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function slug(s) { return (String(s || "note").toLowerCase().replace(/[^\w\u1780-\u17ff]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)) || "note"; }

  /* ================================================================ tooltips
     Every control's title becomes a styled tip: the name, its shortcut, and a short hint underneath.
     "Bold (⌘B)" shows "Bold" with ⌘B as a key; data-hint (or HINT below, by data-cmd) adds the line under it. */
  var HINT = {
    undo: "Take back the last change", redo: "Bring back what you undid", bold: "Make words stand out", italic: "Slant words for emphasis",
    underline: "Underline words", strike: "Cross words out", code: "Monospace, for code and commands", color: "Change the colour of the text",
    hl: "Mark text like a highlighter pen", ul: "A list with dots", ol: "A list with numbers", check: "A list you can tick off",
    outdent: "Move the list item left", indent: "Move the list item right, under the one above", align: "Left, centre or right, sub and superscript",
    link: "Link the selected words to a web page", image: "Add a picture (or paste or drop one)", table: "Rows and columns, pick the size",
    callout: "A coloured box for key ideas, warnings and tips", codeblock: "A block that keeps code's spacing", quote: "Set a quote or aside apart",
    hr: "A line across the page", clear: "Remove bold, colours and headings", find: "Find words in this note and replace them"
  };
  var tipEl = null, tipFor = null, tipT = 0, tipWarm = 0;
  function tipData(e) {
    if (e.hasAttribute("title")) {
      var t = e.getAttribute("title"); e.setAttribute("data-tip", t); e.removeAttribute("title");
      if (!e.hasAttribute("aria-label") && !e.textContent.trim()) e.setAttribute("aria-label", t.replace(/\s*\([^()]*\)\s*$/, ""));
    }
    return e.getAttribute("data-tip");
  }
  function hideTip() { clearTimeout(tipT); if (tipEl && !tipEl.hidden) { tipEl.hidden = true; tipWarm = Date.now(); } tipFor = null; }
  function showTip(e) {
    var t = tipData(e); if (!t || !e.isConnected) return;
    if (e.getAttribute("aria-expanded") === "true" || e.disabled) return;
    if (!tipEl) { tipEl = el("div", "tip"); tipEl.setAttribute("role", "tooltip"); tipEl.id = "tip"; tipEl.hidden = true; document.body.appendChild(tipEl); }
    var label = t, key = e.getAttribute("data-key") || "", m = t.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    if (!key && m && /⌘|⇧|⌥|Ctrl|Shift|Alt|Tab|Esc|Enter|^[A-Z0-9/\\.]$/.test(m[2])) { label = m[1]; key = m[2]; }
    var hint = e.getAttribute("data-hint") || HINT[e.getAttribute("data-cmd")] || "";
    tipEl.innerHTML = "<b>" + esc(label) + "</b>" + (key ? "<kbd>" + esc(key) + "</kbd>" : "") + (hint ? "<small>" + esc(hint) + "</small>" : "");
    tipEl.hidden = false; tipFor = e;
    var r = e.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var y = r.bottom + 8; if (y + h > innerHeight - 6) y = r.top - h - 8;
    var x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 6));
    tipEl.style.left = x + "px"; tipEl.style.top = Math.max(6, y) + "px";
  }
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    var t = e.target.closest && e.target.closest("[title],[data-tip]");
    if (!t || t === tipFor) return;
    if (t.closest(".ed")) return; /* nothing inside the note itself */
    hideTip(); tipFor = t;
    var wait = Date.now() - tipWarm < 400 ? 0 : 450;
    tipT = setTimeout(function () { if (tipFor === t) showTip(t); }, wait);
  });
  document.addEventListener("pointerout", function (e) { if (tipFor && (!e.relatedTarget || !tipFor.contains(e.relatedTarget))) hideTip(); });
  document.addEventListener("pointerdown", hideTip, true);
  document.addEventListener("keydown", function (e) { if (e.key !== "Tab" && e.key !== "Shift") hideTip(); }, true);
  addEventListener("scroll", hideTip, { capture: true, passive: true });
  document.addEventListener("focusin", function (e) {
    var t = e.target.closest && e.target.closest("[title],[data-tip]");
    if (!t || t.closest(".ed")) return;
    var fv = false; try { fv = t.matches(":focus-visible"); } catch (x) {}
    if (fv) { hideTip(); showTip(t); }
  });
  document.addEventListener("focusout", function () { hideTip(); });

  /* ================================================================ subjects */
  var SUBJ = [
    { id: "", n: "General", c: "#868e96", g: "" },
    { id: "quantum", n: "Quantum Computing", c: "#7048e8", g: "Year 4" },
    { id: "ir", n: "Information Retrieval", c: "#1c7ed6", g: "Year 4" },
    { id: "ml", n: "Machine Learning", c: "#0ca678", g: "Year 4" },
    { id: "devops", n: "DevOps", c: "#f76707", g: "Year 4" },
    { id: "rs", n: "Remote Sensing and GIS", c: "#2f9e44", g: "Fast Track" },
    { id: "aero", n: "Aerospace Engineering", c: "#e03131", g: "Fast Track" },
    { id: "prog", n: "Programming for Space Science", c: "#f59f00", g: "Fast Track" },
    { id: "reg", n: "Space Operation and Regulation", c: "#d6336c", g: "Fast Track" },
    { id: "sit", n: "Satellite Integration Theory", c: "#1098ad", g: "Fast Track" }
  ];
  function subj(id) { for (var i = 0; i < SUBJ.length; i++) if (SUBJ[i].id === (id || "")) return SUBJ[i]; return SUBJ[0]; }
  var SUBJ_ITEMS = SUBJ.map(function (s) { return { v: s.id, l: s.n, g: s.g, c: s.c }; });

  /* ================================================================ sanitising: what a note may contain */
  var MAP = { P: "P", H1: "H1", H2: "H2", H3: "H3", H4: "H3", H5: "H3", H6: "H3", UL: "UL", OL: "OL", LI: "LI", STRONG: "STRONG", B: "STRONG", EM: "EM", I: "EM", U: "U", INS: "U", S: "S", STRIKE: "S", DEL: "S", CODE: "CODE", KBD: "CODE", SAMP: "CODE", TT: "CODE", PRE: "PRE", BLOCKQUOTE: "BLOCKQUOTE", A: "A", HR: "HR", BR: "BR", MARK: "MARK", TABLE: "TABLE", THEAD: "THEAD", TBODY: "TBODY", TFOOT: "TBODY", TR: "TR", TH: "TH", TD: "TD", IMG: "IMG", SUB: "SUB", SUP: "SUP", SPAN: "SPAN", FONT: "SPAN", DIV: "DIV", SECTION: "DIV", ARTICLE: "DIV", MAIN: "DIV", FIGURE: "DIV", ASIDE: "DIV", HEADER: "DIV", FOOTER: "DIV", NAV: "DIV", DETAILS: "DIV", CENTER: "DIV", FIGCAPTION: "P", CAPTION: "P", SUMMARY: "P", DT: "P", DD: "P", DL: "DIV", ADDRESS: "P" };
  var DROP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|NOSCRIPT|TEMPLATE|META|LINK|SVG|MATH|CANVAS|VIDEO|AUDIO|FORM|INPUT|BUTTON|SELECT|TEXTAREA|HEAD|TITLE|COLGROUP|COL|MJX-CONTAINER|DIALOG)$/;
  var BLOCK = /^(P|H1|H2|H3|H4|H5|H6|UL|OL|LI|PRE|BLOCKQUOTE|TABLE|HR|DIV|SECTION|ARTICLE|FIGURE|ASIDE|HEADER|FOOTER|NAV|DL|DT|DD|DETAILS|MAIN|CENTER|ADDRESS)$/;
  var KINDS = { key: 1, warn: 1, tip: 1, q: 1 };
  function safeUrl(u, img) {
    u = String(u || "").trim();
    if (img) return /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+\/=\s]+$/i.test(u) || /^https?:\/\//i.test(u);
    return /^(https?:|mailto:|#)/i.test(u);
  }
  /* own: content from this editor (keep its colours and alignment). Otherwise (paste, import, AI) drop colours. */
  function clean(html, own) {
    var doc = new DOMParser().parseFromString("<!doctype html><body>" + html, "text/html");
    var out = document.createElement("div");
    walk(doc.body, out, own);
    return out.innerHTML.replace(/\u200b/g, "");
  }
  function walk(src, dst, own) {
    for (var c = src.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { dst.appendChild(document.createTextNode(c.nodeValue)); continue; }
      if (c.nodeType !== 1) continue;
      var tag = c.tagName.toUpperCase();
      if (DROP.test(tag)) continue;
      var t = MAP[tag], st = c.getAttribute("style") || "";
      if (!t) { walk(c, dst, own); continue; }
      /* Google Docs wraps a whole paste in <b style="font-weight:normal"> */
      if (t === "STRONG" && /font-weight\s*:\s*(normal|[1-5]00)\b/i.test(st)) { walk(c, dst, own); continue; }
      if (t === "DIV") {
        if (c.classList.contains("callout")) {
          var cd = document.createElement("div"); cd.className = "callout"; var k = c.getAttribute("data-kind"); cd.setAttribute("data-kind", KINDS[k] ? k : "key");
          walk(c, cd, own); if (!cd.firstChild) cd.innerHTML = "<p><br></p>"; dst.appendChild(cd); continue;
        }
        var hasBlock = false; for (var g = c.firstElementChild; g; g = g.nextElementSibling) if (BLOCK.test(g.tagName.toUpperCase())) { hasBlock = true; break; }
        if (hasBlock) { walk(c, dst, own); continue; }
        t = "P";
      }
      if (t === "SPAN") {
        /* keep meaning from styled spans (Google Docs, Word): bold, italic, underline, strike; colours only from this editor */
        var wrap = dst, inner;
        var outer = null;
        var add = function (tg) { var n = document.createElement(tg); if (!outer) outer = n; else inner.appendChild(n); inner = n; };
        if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(st)) add("strong");
        if (/font-style\s*:\s*italic/i.test(st)) add("em");
        if (/text-decoration[^;]*underline/i.test(st)) add("u");
        if (/text-decoration[^;]*line-through/i.test(st)) add("s");
        if (/vertical-align\s*:\s*super/i.test(st)) add("sup");
        if (/vertical-align\s*:\s*sub/i.test(st)) add("sub");
        if (own) {
          var col = (st.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i) || [])[1] || c.getAttribute("color");
          var bg = (st.match(/background(?:-color)?\s*:\s*([^;]+)/i) || [])[1];
          if (col || bg) { var sp = document.createElement("span"); if (col) sp.style.color = col.trim(); if (bg) sp.style.backgroundColor = bg.trim(); add("span"); inner.setAttribute("style", sp.getAttribute("style") || ""); }
        }
        if (!outer) { walk(c, dst, own); continue; }
        walk(c, inner, own); wrap.appendChild(outer); continue;
      }
      var e = document.createElement(t);
      if (t === "A") { var h = c.getAttribute("href"); if (!safeUrl(h)) { walk(c, dst, own); continue; } e.setAttribute("href", h.trim()); }
      if (t === "IMG") {
        var s = c.getAttribute("src") || "", ref = c.getAttribute("data-ref");
        if (ref && /^i\d+$/.test(ref)) { e.setAttribute("data-ref", ref); }
        else if (!safeUrl(s, true)) continue;
        else e.setAttribute("src", s.trim());
        var alt = c.getAttribute("alt"); if (alt) e.setAttribute("alt", alt.slice(0, 300));
        var w = c.getAttribute("data-w"); if (/^[smlf]$/.test(w || "")) e.setAttribute("data-w", w);
        dst.appendChild(e); continue;
      }
      if (t === "LI") { var ch = c.getAttribute("data-checked"); if (ch === "true" || ch === "false") e.setAttribute("data-checked", ch); }
      if (t === "UL" && c.classList.contains("checklist")) e.className = "checklist";
      if (t === "OL") { var stt = parseInt(c.getAttribute("start"), 10); if (stt > 1 && stt < 10000) e.setAttribute("start", stt); }
      if (t === "TD" || t === "TH") ["colspan", "rowspan"].forEach(function (a) { var v = parseInt(c.getAttribute(a), 10); if (v > 1 && v <= 20) e.setAttribute(a, v); });
      if (own && /^(P|H1|H2|H3|LI|TD|TH|BLOCKQUOTE)$/.test(t)) { var al = (st.match(/text-align\s*:\s*(left|center|right|justify)/i) || [])[1]; if (al) e.style.textAlign = al.toLowerCase(); }
      if (t === "MARK" && own) { var mb = (st.match(/background(?:-color)?\s*:\s*([^;]+)/i) || [])[1]; if (mb) e.style.backgroundColor = mb.trim(); }
      if (t !== "BR" && t !== "HR") walk(c, e, own);
      dst.appendChild(e);
    }
  }
  /* plain text of some note HTML, with spaces between blocks */
  function textOf(html) {
    if (!html) return "";
    var d = new DOMParser().parseFromString("<body>" + html.replace(/<\/(p|h[1-6]|li|div|pre|blockquote|td|th|tr)>|<br\s*\/?>/gi, " $&"), "text/html");
    return (d.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  /* ================================================================ Markdown in and out */
  function mdInline(s) {
    var codes = [];
    s = s.replace(/`([^`]+)`/g, function (m, c) { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, a, u) { u = u.replace(/&amp;/g, "&"); return safeUrl(u, true) ? '<img src="' + esc(u) + '" alt="' + a + '">' : m; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, u) { u = u.replace(/&amp;/g, "&"); return safeUrl(u) ? '<a href="' + esc(u) + '">' + t + "</a>" : m; });
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '$1<a href="$2">$2</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>")
      .replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
    return s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return "<code>" + esc(codes[+i]) + "</code>"; });
  }
  function mdToHtml(md, breaks) {
    var L = String(md).replace(/\r\n?/g, "\n").split("\n"), out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push("<p>" + para.map(mdInline).join(breaks ? "<br>" : " ") + "</p>"); para = []; } }
    var listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    while (i < L.length) {
      var ln = L[i], m;
      if (/^\s*```/.test(ln)) { flush(); var code = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) code.push(L[i++]); i++; out.push("<pre>" + esc(code.join("\n")) + "</pre>"); continue; }
      if ((m = ln.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { flush(); var n = Math.min(3, m[1].length); out.push("<h" + n + ">" + mdInline(m[2]) + "</h" + n + ">"); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)) { flush(); out.push("<hr>"); i++; continue; }
      if (/^\s*>/.test(ln)) { flush(); var q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, "")); out.push("<blockquote>" + mdToHtml(q.join("\n"), breaks) + "</blockquote>"); continue; }
      if (/\|/.test(ln) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i + 1])) {
        flush();
        var cells = function (r) { return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return mdInline(c.trim()); }); };
        var hd = cells(ln), rows = []; i += 2;
        while (i < L.length && /\|/.test(L[i]) && L[i].trim()) rows.push(cells(L[i++]));
        out.push("<table><thead><tr>" + hd.map(function (c) { return "<th>" + (c || "<br>") + "</th>"; }).join("") + "</tr></thead><tbody>" +
          rows.map(function (r) { return "<tr>" + hd.map(function (_, j) { return "<td>" + (r[j] || "<br>") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>");
        continue;
      }
      if (listRe.test(ln)) {
        flush(); var items = [];
        while (i < L.length && (listRe.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && items.length))) {
          var mm = L[i].match(listRe);
          if (!mm) { items[items.length - 1].text += " " + L[i].trim(); i++; continue; }
          var txt = mm[3], ck = null, cm = txt.match(/^\[( |x|X)\]\s+(.*)$/);
          if (cm) { ck = cm[1] !== " "; txt = cm[2]; }
          items.push({ ind: mm[1].replace(/\t/g, "    ").length, ord: /\d/.test(mm[2]), text: txt, check: ck }); i++;
        }
        out.push(listHtml(items)); continue;
      }
      if (!ln.trim()) { flush(); i++; continue; }
      para.push(ln.trim()); i++;
    }
    flush();
    return out.join("");
  }
  function listHtml(items) {
    var h = "", st = [];
    items.forEach(function (it) {
      while (st.length && it.ind < st[st.length - 1].ind) h += "</li></" + st.pop().tag + ">";
      var top = st[st.length - 1];
      if (!top || it.ind > top.ind) { var tag = it.ord ? "ol" : "ul"; h += "<" + tag + (it.check != null && !it.ord ? ' class="checklist"' : "") + ">"; st.push({ ind: it.ind, tag: tag }); }
      else h += "</li>";
      h += "<li" + (it.check != null ? ' data-checked="' + it.check + '"' : "") + ">" + mdInline(it.text);
    });
    while (st.length) h += "</li></" + st.pop().tag + ">";
    return h;
  }
  var CALLOUT_NAME = { key: "Key idea", warn: "Careful", tip: "Tip", q: "Question" };
  function toMd(root) { return mdBlocks(root, 0).replace(/\n{3,}/g, "\n\n").trim() + "\n"; }
  function mdBlocks(node, depth) {
    var s = "", inl = "";
    var flushInl = function () { if (inl.trim()) s += inl.trim() + "\n\n"; inl = ""; };
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { inl += c.nodeValue; continue; }
      if (c.nodeType !== 1) continue;
      var t = c.tagName;
      if (/^H[1-3]$/.test(t)) { flushInl(); s += "#".repeat(+t[1]) + " " + mdInl(c).trim() + "\n\n"; }
      else if (t === "P") { flushInl(); var p = mdInl(c).trim(); if (p) s += p + "\n\n"; }
      else if (t === "UL" || t === "OL") { flushInl(); s += mdList(c, depth) + "\n"; }
      else if (t === "BLOCKQUOTE") { flushInl(); s += mdBlocks(c, depth).trim().split("\n").map(function (l) { return "> " + l; }).join("\n") + "\n\n"; }
      else if (t === "DIV" && c.classList.contains("callout")) { flushInl(); s += ("**" + (CALLOUT_NAME[c.getAttribute("data-kind")] || "Note") + ":** " + mdBlocks(c, depth).trim()).split("\n").map(function (l) { return "> " + l; }).join("\n") + "\n\n"; }
      else if (t === "PRE") { flushInl(); s += "```\n" + c.textContent.replace(/\n$/, "") + "\n```\n\n"; }
      else if (t === "HR") { flushInl(); s += "---\n\n"; }
      else if (t === "TABLE") { flushInl(); s += mdTable(c) + "\n\n"; }
      else if (t === "IMG") { flushInl(); s += "![" + (c.getAttribute("alt") || "") + "](" + (c.getAttribute("src") || "") + ")\n\n"; }
      else if (t === "DIV") { flushInl(); s += mdBlocks(c, depth); }
      else inl += mdInl({ firstChild: c, nextSibling: null, childNodes: [c] }, true);
    }
    flushInl();
    return s;
  }
  function mdInl(node, single) {
    var s = "", kids = single ? [node.firstChild] : node.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.nodeType === 3) { s += c.nodeValue.replace(/\s+/g, " "); continue; }
      if (c.nodeType !== 1) continue;
      var t = c.tagName, inner = function () { return mdInl(c); };
      if (t === "STRONG" || t === "B") s += wrapMd("**", inner());
      else if (t === "EM" || t === "I") s += wrapMd("*", inner());
      else if (t === "S" || t === "STRIKE" || t === "DEL") s += wrapMd("~~", inner());
      else if (t === "CODE") s += "`" + c.textContent + "`";
      else if (t === "A") s += "[" + inner() + "](" + (c.getAttribute("href") || "") + ")";
      else if (t === "BR") s += "  \n";
      else if (t === "IMG") s += "![" + (c.getAttribute("alt") || "") + "](" + (c.getAttribute("src") || "") + ")";
      else if (t === "MARK" || (t === "SPAN" && c.style.backgroundColor && !/transparent/.test(c.style.backgroundColor))) s += wrapMd("==", inner());
      else if (t === "UL" || t === "OL") s += "\n" + mdList(c, 1);
      else s += inner();
    }
    return s;
  }
  function wrapMd(m, x) { var a = x.match(/^\s*/)[0], b = x.match(/\s*$/)[0], core = x.trim(); return core ? a + m + core + m + b : x; }
  function mdList(list, depth) {
    var s = "", n = parseInt(list.getAttribute("start"), 10) || 1, chk = list.classList.contains("checklist");
    [].forEach.call(list.children, function (li) {
      if (li.tagName !== "LI") return;
      var nested = "", text = "";
      [].forEach.call(li.childNodes, function (c) {
        if (c.nodeType === 1 && (c.tagName === "UL" || c.tagName === "OL")) nested += mdList(c, depth + 1);
        else if (c.nodeType === 1 && c.tagName === "P") text += mdInl(c) + " ";
        else text += c.nodeType === 3 ? c.nodeValue.replace(/\s+/g, " ") : mdInl({ childNodes: [c] });
      });
      var mark = list.tagName === "OL" ? (n++) + ". " : chk ? "- [" + (li.getAttribute("data-checked") === "true" ? "x" : " ") + "] " : "- ";
      s += "  ".repeat(depth) + mark + text.trim() + "\n" + nested;
    });
    return s;
  }
  function mdTable(t) {
    var rows = [].slice.call(t.rows).map(function (r) { return [].slice.call(r.cells).map(function (c) { return mdInl(c).trim().replace(/\|/g, "\\|").replace(/\n/g, " "); }); });
    if (!rows.length) return "";
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var line = function (r) { var a = []; for (var i = 0; i < w; i++) a.push(r[i] || ""); return "| " + a.join(" | ") + " |"; };
    return [line(rows[0]), "| " + new Array(w).fill("---").join(" | ") + " |"].concat(rows.slice(1).map(line)).join("\n");
  }

  /* ================================================================ storage */
  var N = {};
  function validNote(n) { return n && typeof n === "object" && typeof n.id === "string"; }
  function loadAll() {
    N = {};
    for (var i = 0; i < LS.length; i++) {
      var k = LS.key(i);
      if (!k || k.indexOf(PFX) !== 0) continue;
      var n = jget(k, null);
      if (!validNote(n)) continue;
      n.title = String(n.title || ""); n.html = String(n.html || ""); n.tags = Array.isArray(n.tags) ? n.tags : [];
      n.created = +n.created || Date.now(); n.updated = +n.updated || n.created; n.trashed = +n.trashed || 0; n.subject = n.subject || "";
      N[n.id] = n;
    }
    /* trash keeps notes for 30 days */
    Object.keys(N).forEach(function (id) { if (N[id].trashed && Date.now() - N[id].trashed > 30 * 864e5) { dropNote(id); } });
  }
  function persist(n) {
    if (!jset(PFX + n.id, n)) { toast("Your browser is out of room. Delete some images or old notes, or download a backup."); return false; }
    return true;
  }
  function dropNote(id) { LS.removeItem(PFX + id); LS.removeItem(HPFX + id); delete N[id]; delete txtCache[id]; }
  var txtCache = {};
  function noteText(n) { var c = txtCache[n.id]; if (c && c.u === n.updated && c.h === n.html.length) return c.t; var t = textOf(n.html); txtCache[n.id] = { u: n.updated, h: n.html.length, t: t }; return t; }
  function isBlank(n) { return n && !n.title.trim() && !noteText(n) && !/<(img|table|hr)\b/i.test(n.html); }
  function words(t) { return (t.match(/\S+/g) || []).length; }

  /* ================================================================ ui state */
  var U = Object.assign({ folder: "all", tag: "", sort: "edited", sel: null, side: true, wide: false, font: "sans", size: 16.5, outline: false, ai: false, focus: false }, jget(UIK, {}));
  if (typeof U.size !== "number" || U.size < 13 || U.size > 24) U.size = 16.5;
  function saveU() { jset(UIK, { folder: U.folder, tag: U.tag, sort: U.sort, sel: U.sel, side: U.side, wide: U.wide, font: U.font, size: U.size, outline: U.outline, ai: U.ai }); }
  var cur = null, dirty = false, firstEdit = true;
  function small() { return matchMedia("(max-width:900px)").matches; }

  /* ================================================================ sidebar: folders, tags, list */
  var listEl = $("#list"), foldersEl = $("#folders"), qEl = $("#q");
  function inFolder(n, f) {
    if (f === "trash") return !!n.trashed;
    if (n.trashed) return false;
    if (f === "all") return true;
    if (f === "pinned") return !!n.pinned;
    if (f.indexOf("s:") === 0) return (n.subject || "") === f.slice(2);
    return true;
  }
  function filtered() {
    var q = qEl.value.trim().toLowerCase(), qs = q ? q.split(/\s+/) : [];
    var a = Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) {
      if (!inFolder(n, U.folder)) return false;
      if (U.tag && n.tags.indexOf(U.tag) < 0) return false;
      if (qs.length) { var hay = (n.title + " " + noteText(n) + " " + n.tags.join(" ")).toLowerCase(); for (var i = 0; i < qs.length; i++) if (hay.indexOf(qs[i]) < 0) return false; }
      return true;
    });
    a.sort(function (x, y) {
      if (U.folder !== "trash" && !!x.pinned !== !!y.pinned) return x.pinned ? -1 : 1;
      if (U.sort === "title") return (x.title || "\uffff").localeCompare(y.title || "\uffff");
      if (U.sort === "created") return y.created - x.created;
      return y.updated - x.updated;
    });
    return a;
  }
  var FOLD_HINT = { all: "Every note except the trash", pinned: "Notes you pinned to the top", trash: "Deleted notes stay here for 30 days" };
  function folderBtn(f, icon, name, count, color) {
    var tip = ' data-tip="' + esc(name) + '" data-hint="' + esc(FOLD_HINT[f] || plural(count, "note") + " in this subject") + '"';
    return '<button type="button" class="fold' + (U.folder === f ? " on" : "") + '" data-folder="' + f + '"' + tip + ">" + (color ? '<span class="dot" style="background:' + color + '"></span>' : ic(icon)) +
      '<span class="nm">' + esc(name) + '</span><span class="ct">' + (count || "") + "</span></button>";
  }
  function renderFolders() {
    var all = Object.keys(N).map(function (k) { return N[k]; }), live = all.filter(function (n) { return !n.trashed; });
    var cnt = function (f) { return all.filter(function (n) { return inFolder(n, f); }).length; };
    var h = folderBtn("all", "notes", "All notes", live.length) + folderBtn("pinned", "pin", "Pinned", cnt("pinned"));
    var g = null;
    SUBJ.forEach(function (s) {
      var c = cnt("s:" + s.id);
      if (!c && U.folder !== "s:" + s.id && s.id) return;
      if (s.id && s.g !== g) { g = s.g; h += '<div class="grp">' + esc(g) + "</div>"; }
      if (!s.id) { h += '<div class="grp">Subjects</div>'; g = ""; }
      h += folderBtn("s:" + s.id, "", s.n, c, s.c);
    });
    var tags = {}; live.forEach(function (n) { n.tags.forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
    var tk = Object.keys(tags).sort();
    if (tk.length) {
      h += '<div class="grp">Tags' + (U.tag ? '<button type="button" data-tag="" data-tip="Clear the tag filter">Clear</button>' : "") + '</div><div class="tags">' +
        tk.map(function (t) { return '<button type="button" class="tagc' + (U.tag === t ? " on" : "") + '" data-tag="' + esc(t) + '" data-tip="' + (U.tag === t ? "Show all notes" : "Only notes tagged #" + esc(t)) + '">#' + esc(t) + "</button>"; }).join("") + "</div>";
    }
    h += '<div class="grp"></div>' + folderBtn("trash", "trash", "Trash", cnt("trash"));
    foldersEl.innerHTML = h;
    $("#count").textContent = plural(live.length, "note");
  }
  function folderName(f) {
    if (f === "all") return "All notes"; if (f === "pinned") return "Pinned"; if (f === "trash") return "Trash";
    return subj(f.slice(2)).n;
  }
  function snippet(n, q) {
    var t = noteText(n);
    if (!q) return esc(t.slice(0, 160));
    var lo = t.toLowerCase(), w = q.toLowerCase().split(/\s+/)[0], at = lo.indexOf(w);
    var start = Math.max(0, at - 50), part = (start ? "…" : "") + t.slice(start, start + 170);
    return esc(part).replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
  }
  function renderList() {
    var a = filtered(), q = qEl.value.trim();
    $("#list-title").textContent = (q ? "Results" : folderName(U.folder)) + (U.tag ? " · #" + U.tag : "");
    if (!a.length) {
      listEl.innerHTML = '<li class="empty-list">' + (q ? "No notes match “" + esc(q) + "”." : U.folder === "trash" ? "Trash is empty." : "No notes here yet.") + "</li>";
      return;
    }
    listEl.innerHTML = a.map(function (n) {
      var s = subj(n.subject), title = n.title.trim();
      var acts = n.trashed
        ? '<button type="button" data-act="restore" title="Restore" aria-label="Restore">' + ic("restore") + '</button><button type="button" data-act="purge" title="Delete forever" aria-label="Delete forever">' + ic("x") + "</button>"
        : '<button type="button" data-act="pin" title="' + (n.pinned ? "Unpin" : "Pin") + '" aria-label="' + (n.pinned ? "Unpin" : "Pin") + '">' + ic("pin") + '</button><button type="button" data-act="trash" title="Move to trash" aria-label="Move to trash">' + ic("trash") + "</button>";
      return '<li class="item' + (cur && cur.id === n.id ? " on" : "") + '" data-id="' + n.id + '" tabindex="0">' +
        (n.pinned && !n.trashed ? ic("pin", ' class="pin"') : "") +
        '<div class="t' + (title ? "" : " untitled") + '">' + (title ? esc(title) : "Untitled") + "</div>" +
        '<div class="s">' + (snippet(n, q) || "<i>Empty</i>") + "</div>" +
        '<div class="m"><span>' + ago(n.updated) + '</span><span class="sj"><i style="background:' + s.c + '"></i>' + esc(s.n) + "</span>" + (n.tags.length ? "<span>#" + esc(n.tags.slice(0, 2).join(" #")) + "</span>" : "") + "</div>" +
        '<div class="acts">' + acts + "</div></li>";
    }).join("");
  }
  function renderSide() { renderFolders(); renderList(); }
  foldersEl.addEventListener("click", function (e) {
    var f = e.target.closest("[data-folder]"), t = e.target.closest("[data-tag]");
    if (f) { U.folder = f.getAttribute("data-folder"); U.tag = ""; saveU(); renderSide(); var first = filtered()[0]; if (first && (!cur || !inFolder(cur, U.folder))) openNote(first.id); else if (!first && U.folder !== "trash") showBlank(); }
    if (t) { U.tag = t.getAttribute("data-tag"); saveU(); renderSide(); }
  });
  listEl.addEventListener("click", function (e) {
    var li = e.target.closest(".item"); if (!li) return;
    var id = li.getAttribute("data-id"), act = e.target.closest("[data-act]");
    if (act) {
      e.stopPropagation();
      var a = act.getAttribute("data-act");
      if (a === "pin") { N[id].pinned = !N[id].pinned; persist(N[id]); renderSide(); paintMeta(); }
      if (a === "trash") trashNote(id);
      if (a === "restore") { N[id].trashed = 0; persist(N[id]); renderSide(); toast("Note restored"); if (cur && cur.id === id) openNote(id); }
      if (a === "purge") purgeNote(id, act);
      return;
    }
    openNote(id);
    if (small()) app.classList.remove("side-open");
  });
  listEl.addEventListener("keydown", function (e) {
    var li = e.target.closest(".item"); if (!li) return;
    if (e.key === "Enter") { openNote(li.getAttribute("data-id")); e.preventDefault(); }
    if (e.key === "ArrowDown" && li.nextElementSibling) { li.nextElementSibling.focus(); e.preventDefault(); }
    if (e.key === "ArrowUp" && li.previousElementSibling) { li.previousElementSibling.focus(); e.preventDefault(); }
  });
  qEl.addEventListener("input", debounce(renderList, 120));
  qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") { var f = filtered()[0]; if (f) openNote(f.id); } if (e.key === "Escape") { qEl.value = ""; renderList(); } });
  var sortDD = null;
  function mountSort() {
    sortDD = Dropdown({ items: [{ v: "edited", l: "Last edited", hint: "Newest changes first" }, { v: "created", l: "Created", hint: "Newest notes first" }, { v: "title", l: "Title", hint: "A to Z" }],
      value: U.sort, label: "Sort notes", tip: "Sort notes", hint: "Pinned notes always stay on top", cls: "dd-sm", icon: "sort", right: true,
      onChange: function (v) { U.sort = v; saveU(); renderList(); } });
    $("#sort").replaceWith(sortDD.el);
  }

  /* ================================================================ notes: create, open, save, trash */
  var TPL = [
    { id: "blank", n: "Blank", d: "An empty page", icon: "notes", html: "" },
    { id: "lecture", n: "Lecture notes", d: "Key ideas, terms, examples, questions and a summary", icon: "book", title: "Lecture notes",
      html: '<h2>Key ideas</h2><ul><li><br></li></ul><h2>Terms</h2><ul><li><strong>Term</strong>: what it means</li></ul><h2>Examples</h2><p><br></p><div class="callout" data-kind="q"><p>Questions to ask in class</p></div><h2>Summary</h2><p><br></p>' },
    { id: "cornell", n: "Cornell notes", d: "Cues on the left, notes on the right, a summary below", icon: "table", title: "Cornell notes",
      html: "<table><thead><tr><th>Cues and questions</th><th>Notes</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><h3>Summary</h3><p><br></p>" },
    { id: "revision", n: "Exam revision", d: "What's on the exam, formulas, weak spots and a checklist", icon: "quiz", title: "Exam revision",
      html: '<h2>What\'s on the exam</h2><ul><li><br></li></ul><h2>Formulas and facts</h2><ul><li><br></li></ul><h2>Weak spots</h2><div class="callout" data-kind="warn"><p>What I keep getting wrong</p></div><h2>Checklist</h2><ul class="checklist"><li data-checked="false">Read the chapter notes</li><li data-checked="false">Do the chapter quiz</li><li data-checked="false">Do a practice exam</li></ul>' },
    { id: "lab", n: "Lab or practical", d: "Aim, steps, results and what you learnt", icon: "wand", title: "Lab",
      html: "<h2>Aim</h2><p><br></p><h2>Steps</h2><ol><li><br></li></ol><h2>Results</h2><p><br></p><h2>What I learnt</h2><p><br></p>" },
    { id: "todo", n: "To-do list", d: "A checklist for the week", icon: "check", title: "To do",
      html: '<ul class="checklist"><li data-checked="false"><br></li></ul>' },
    { id: "group", n: "Group work", d: "Who does what, decisions and next steps", icon: "cards", title: "Group work",
      html: '<h2>Members</h2><ul><li><br></li></ul><h2>Decisions</h2><ul><li><br></li></ul><h2>Next steps</h2><ul class="checklist"><li data-checked="false"><br></li></ul>' }
  ];
  function newNote(tplId, opt) {
    opt = opt || {};
    var t = TPL.filter(function (x) { return x.id === tplId; })[0] || TPL[0], now = Date.now();
    var sj = opt.subject != null ? opt.subject : (U.folder.indexOf("s:") === 0 ? U.folder.slice(2) : "");
    var n = { id: uid(), title: opt.title != null ? opt.title : (t.title || ""), html: opt.html != null ? opt.html : t.html, subject: sj, tags: U.tag ? [U.tag] : [], pinned: false, created: now, updated: now, trashed: 0 };
    if (U.folder === "trash" || U.folder === "pinned") U.folder = sj ? "s:" + sj : "all";
    N[n.id] = n; persist(n);
    openNote(n.id, true);
    if (small()) app.classList.remove("side-open");
    return n;
  }
  function leaveCurrent() {
    if (!cur) return;
    save();
    if (isBlank(cur) && N[cur.id]) dropNote(cur.id);
  }
  function openNote(id, fresh) {
    if (cur && cur.id !== id) leaveCurrent();
    var n = N[id]; if (!n) return showBlank();
    cur = n; U.sel = id; saveU(); dirty = false; firstEdit = true;
    $("#blank").hidden = true;
    closeFind(); closePops();
    titleEl.value = n.title; sizeTitle();
    var fr = ed.cloneNode(false); ed.replaceWith(fr); ed = fr; /* a fresh editor: the undo history starts with this note */
    ed.innerHTML = clean(n.html, true) || "<p><br></p>";
    ed.contentEditable = n.trashed ? "false" : "true";
    titleEl.readOnly = !!n.trashed;
    applyEdPrefs();
    paintMeta(); paintCrumb(); paintEmpty(); paintFoot(); renderOutline(); renderSide(); paintStatus();
    scroller.scrollTop = 0;
    if (fresh) { if (n.title) placeCaret(ed, true); else titleEl.focus(); }
    if (U.ai) paintScope();
  }
  function showBlank() {
    if (cur) leaveCurrent();
    cur = null; U.sel = null; saveU();
    var b = $("#blank"); b.hidden = false;
    var any = Object.keys(N).some(function (k) { return !N[k].trashed; });
    var inSj = U.folder.indexOf("s:") === 0 ? subj(U.folder.slice(2)).n : "";
    b.innerHTML = '<div class="blank-in"><h2>' + (any ? "Pick a note" : "Your notes") + "</h2><p>" +
      (any ? "Choose one from the list, or start a new one" + (inSj ? " for " + esc(inSj) : "") + "." : "Write lecture notes, revision sheets and to-do lists. They're kept in this browser, and on every device when you sign in. AI can tidy, fix and quiz you on them.") +
      '</p><div class="tpl-grid">' + TPL.map(function (t) { return '<button type="button" class="tpl" data-tpl="' + t.id + '">' + ic(t.icon) + "<b>" + esc(t.n) + "</b><small>" + esc(t.d) + "</small></button>"; }).join("") + "</div></div>";
    renderSide(); paintCrumb();
  }
  $("#blank").addEventListener("click", function (e) { var t = e.target.closest("[data-tpl]"); if (t) newNote(t.getAttribute("data-tpl")); });

  function serialize() {
    var c = ed.cloneNode(true);
    $$(".sel", c).forEach(function (x) { x.classList.remove("sel"); if (!x.className) x.removeAttribute("class"); });
    $$(".cur", c).forEach(function (x) { x.classList.remove("cur"); if (!x.className) x.removeAttribute("class"); });
    $$("[data-ph]", c).forEach(function (x) { x.removeAttribute("data-ph"); x.classList.remove("ph"); if (!x.className) x.removeAttribute("class"); });
    var h = c.innerHTML.replace(/\u200b/g, "");
    if (/^(<p>(<br>)?<\/p>|<br>)?$/.test(h.trim())) h = "";
    return h;
  }
  function save() {
    if (!cur || !dirty) return;
    var html = serialize(), title = titleEl.value.replace(/\s+/g, " ").trim();
    if (html !== cur.html || title !== cur.title) {
      if (firstEdit) { snapshot(cur, true); firstEdit = false; }
      cur.html = html; cur.title = title; cur.updated = Date.now();
      persist(cur); snapshot(cur, false);
    }
    dirty = false; paintStatus();
    renderSide(); paintMeta();
  }
  var saveSoon = debounce(save, 600);
  function onEdit() { if (!cur || cur.trashed) return; dirty = true; paintStatus(); saveSoon(); paintEmpty(); paintFootSoon(); outlineSoon(); }
  function paintStatus() { var s = $("#status"); s.classList.toggle("dirty", dirty); s.querySelector("span").textContent = !cur ? "" : dirty ? "Saving…" : "Saved"; s.hidden = !cur; }
  function trashNote(id) {
    var n = N[id]; if (!n) return;
    if (cur && cur.id === id) save();
    if (isBlank(n)) { dropNote(id); if (cur && cur.id === id) { cur = null; pickNext(); } renderSide(); return; }
    n.trashed = Date.now(); persist(n);
    if (cur && cur.id === id) { cur = null; pickNext(); }
    renderSide();
    toast("Moved to trash", "Undo", function () { n.trashed = 0; persist(n); renderSide(); openNote(id); });
  }
  function purgeNote(id, btn) {
    if (btn && !btn.dataset.sure) { btn.dataset.sure = 1; btn.title = "Click again to delete forever"; btn.style.color = "#e03131"; toast("Click again to delete it forever. This can't be undone."); return; }
    dropNote(id); if (cur && cur.id === id) { cur = null; pickNext(); } renderSide();
  }
  function pickNext() { var f = filtered()[0]; if (f) openNote(f.id); else showBlank(); }
  function duplicate() {
    if (!cur) return; save();
    var n = JSON.parse(JSON.stringify(cur)); n.id = uid(); n.title = (cur.title || "Untitled") + " (copy)"; n.created = n.updated = Date.now(); n.pinned = false;
    N[n.id] = n; persist(n); openNote(n.id); toast("Duplicated");
  }

  /* ================================================================ title, crumb, meta, footer */
  function sizeTitle() { titleEl.style.height = "auto"; titleEl.style.height = titleEl.scrollHeight + "px"; }
  titleEl.addEventListener("input", function () { sizeTitle(); onEdit(); var t = $(".crumb-t"); if (t) t.textContent = titleEl.value.trim() || "Untitled"; });
  titleEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || (e.key === "ArrowDown" && titleEl.selectionStart === titleEl.value.length)) { e.preventDefault(); placeCaret(ed, false); }
  });
  function paintCrumb() {
    var c = $("#crumb");
    if (!cur) { c.innerHTML = "<span>" + esc(folderName(U.folder)) + "</span>"; return; }
    var s = subj(cur.subject);
    c.innerHTML = '<button type="button" class="crumb-b" data-crumb="s:' + s.id + '" data-tip="' + esc(s.n) + '" data-hint="Show every note in this subject"><i style="background:' + s.c + '"></i>' + esc(s.n) + '</button><span aria-hidden="true">/</span><span class="crumb-t">' + esc(cur.title || "Untitled") + "</span>";
  }
  $("#crumb").addEventListener("click", function (e) { var b = e.target.closest("[data-crumb]"); if (b) { U.folder = b.getAttribute("data-crumb"); U.tag = ""; saveU(); renderSide(); if (small()) app.classList.add("side-open"); else if (!U.side) toggleSide(); } });
  function setSubject(v) { if (!cur) return; cur.subject = v; cur.updated = Date.now(); persist(cur); if (U.folder.indexOf("s:") === 0) U.folder = "s:" + v; saveU(); paintMeta(); paintCrumb(); renderSide(); }
  function paintMeta() {
    var m = $("#meta");
    if (!cur) { m.innerHTML = ""; return; }
    var s = subj(cur.subject);
    m.innerHTML = (cur.trashed ? '<span class="chip" style="padding:3px 10px;border-color:#e03131;color:#e03131">In the trash · <button type="button" data-meta="restore" style="border:0;background:none;color:inherit;font-weight:800;cursor:pointer;text-decoration:underline;padding:0">Restore</button></span>' : "") +
      '<span id="sj-slot"></span>' +
      '<span class="tag-ed">' + cur.tags.map(function (t) { return '<span class="tg">#' + esc(t) + '<button type="button" data-untag="' + esc(t) + '" aria-label="Remove tag ' + esc(t) + '" data-tip="Remove #' + esc(t) + '">×</button></span>'; }).join("") +
      '<input data-meta="tag" placeholder="' + (cur.tags.length ? "+ tag" : "+ Add a tag") + '" aria-label="Add a tag" maxlength="24" data-tip="Add a tag" data-hint="Type a word and press Enter. Tags group notes across subjects"></span>' +
      '<span title="Created ' + esc(fullDate(cur.created)) + '">Edited ' + esc(ago(cur.updated)) + "</span>" + (cur.pinned ? "<span>· Pinned</span>" : "");
    if (cur.trashed) { $("#sj-slot").innerHTML = '<span class="chip"><i style="background:' + s.c + '"></i>' + esc(s.n) + "</span>"; return; }
    var dd = Dropdown({ items: SUBJ_ITEMS, value: cur.subject || "", label: "Subject", tip: "Subject", hint: "Which course this note belongs to", cls: "dd-chip", onChange: setSubject });
    $("#sj-slot").replaceWith(dd.el);
  }
  var metaEl = $("#meta");
  metaEl.addEventListener("click", function (e) {
    var u = e.target.closest("[data-untag]");
    if (u && cur) { var t = u.getAttribute("data-untag"); cur.tags = cur.tags.filter(function (x) { return x !== t; }); cur.updated = Date.now(); persist(cur); paintMeta(); renderSide(); }
    if (e.target.closest('[data-meta="restore"]') && cur) { cur.trashed = 0; persist(cur); openNote(cur.id); toast("Note restored"); }
  });
  metaEl.addEventListener("keydown", function (e) {
    var inp = e.target; if (inp.getAttribute("data-meta") !== "tag" || !cur) return;
    if (e.key === "Enter" || e.key === "," || (e.key === " " && inp.value.trim())) {
      e.preventDefault();
      var t = inp.value.replace(/^#+/, "").trim().toLowerCase().replace(/\s+/g, "-").slice(0, 24);
      if (t && cur.tags.indexOf(t) < 0 && cur.tags.length < 12) { cur.tags.push(t); cur.updated = Date.now(); persist(cur); paintMeta(); renderSide(); var ni = $('[data-meta="tag"]', metaEl); if (ni) ni.focus(); }
      else inp.value = "";
    }
    if (e.key === "Backspace" && !inp.value && cur.tags.length) { cur.tags.pop(); persist(cur); paintMeta(); renderSide(); var nj = $('[data-meta="tag"]', metaEl); if (nj) nj.focus(); }
  });
  function paintEmpty() {
    var h = ed.innerHTML.trim(), empty = !h || h === "<p><br></p>" || h === "<br>" || h === "<p></p>";
    ed.setAttribute("data-empty", empty ? "true" : "false");
  }
  var fontDD = null;
  function buildFoot() {
    var f = $("#foot");
    f.innerHTML = '<span id="ft-stats"></span><span class="sp"></span><span class="opt" id="ft-opt">' +
      '<span id="font-slot"></span><button type="button" data-foot="smaller" title="Smaller text" data-hint="Shrink the note text" aria-label="Smaller text">A−</button>' +
      '<span id="ft-size" class="ft-size"></span><button type="button" data-foot="bigger" title="Bigger text" data-hint="Enlarge the note text" aria-label="Bigger text">A+</button>' +
      '<button type="button" data-foot="wide" id="ft-wide" title="Page width" data-hint="Narrow reading column or the full window"></button></span>' +
      '<button type="button" data-foot="keys" title="Keyboard shortcuts (' + MOD + '/)" data-hint="Every shortcut and Markdown trick">' + ic("keys", ' width="14" height="14" style="vertical-align:-2px"') + " Shortcuts</button>";
    fontDD = Dropdown({ items: [
      { v: "sans", l: "Sans", hint: "Clean and modern", html: '<span style="font-family:var(--f-body)">Sans</span>' },
      { v: "serif", l: "Serif", hint: "Like a printed book", html: '<span style="font-family:\'Source Serif 4\',Georgia,serif;font-size:15px">Serif</span>' },
      { v: "mono", l: "Mono", hint: "Every letter the same width", html: '<span style="font-family:var(--f-mono);font-size:12.5px">Mono</span>' }
    ], value: U.font, label: "Font", tip: "Font", hint: "The typeface for writing", cls: "dd-ft", onChange: function (v) { U.font = v; saveU(); applyEdPrefs(); } });
    $("#font-slot").replaceWith(fontDD.el);
  }
  function paintFoot() {
    var f = $("#foot");
    if (!cur) { f.hidden = true; return; }
    f.hidden = false;
    if (!fontDD) buildFoot();
    var t = ed.innerText || "", w = words(t), s = window.getSelection(), sw = 0;
    if (s && s.rangeCount && !s.isCollapsed && ed.contains(s.anchorNode)) sw = words(s.toString());
    $("#ft-stats").innerHTML = "<span>" + plural(w, "word") + "</span><span>" + plural(t.replace(/\s/g, "").length, "character") + "</span><span>" + Math.max(1, Math.round(w / 220)) + " min read</span>" +
      (sw ? "<span><b>" + plural(sw, "word") + " selected</b></span>" : "");
    $("#ft-size").textContent = Math.round(U.size) + "px";
    $("#ft-wide").textContent = U.wide ? "Narrow" : "Wide";
    fontDD.set(U.font);
  }
  var paintFootSoon = debounce(paintFoot, 250);
  $("#foot").addEventListener("click", function (e) {
    var b = e.target.closest("[data-foot]"); if (!b) return;
    var a = b.getAttribute("data-foot");
    if (a === "smaller") U.size = Math.max(13, U.size - 1);
    if (a === "bigger") U.size = Math.min(24, U.size + 1);
    if (a === "wide") U.wide = !U.wide;
    if (a === "keys") return showKeys();
    saveU(); applyEdPrefs(); paintFoot();
  });
  function applyEdPrefs() {
    ed.classList.toggle("serif", U.font === "serif"); ed.classList.toggle("mono", U.font === "mono");
    ed.style.setProperty("--ed-size", U.size + "px");
    app.classList.toggle("wide", !!U.wide);
  }

  /* ================================================================ selection helpers */
  function sel() { return window.getSelection(); }
  function rangeIn() { var s = sel(); if (!s.rangeCount) return null; var r = s.getRangeAt(0); return ed.contains(r.commonAncestorContainer) ? r : null; }
  function nodeEl(n) { return n && (n.nodeType === 1 ? n : n.parentElement); }
  function curBlock() {
    var r = rangeIn(); if (!r) return null;
    var e = nodeEl(r.startContainer);
    if (e === ed) { var ch = ed.childNodes[r.startOffset] || ed.childNodes[r.startOffset - 1]; e = nodeEl(ch) || ed; }
    var b = e && e.closest("p,h1,h2,h3,li,blockquote,pre,td,th,div.callout");
    return b && ed.contains(b) ? b : null;
  }
  function topBlock(n) { n = nodeEl(n); while (n && n.parentNode && n.parentNode !== ed) n = n.parentNode; return n && n.parentNode === ed ? n : null; }
  function placeCaret(node, atStart) {
    node.focus && node !== ed && ed.focus();
    if (node === ed) ed.focus();
    var r = document.createRange(), s = sel();
    r.selectNodeContents(node); r.collapse(!!atStart);
    s.removeAllRanges(); s.addRange(r);
  }
  function exec(c, v) { if (document.activeElement !== ed) ed.focus(); try { document.execCommand(c, false, v == null ? null : v); } catch (e) {} onEdit(); paintTools(); }
  function insertHTML(h) { exec("insertHTML", h); }
  function closestIn(sel_, n) { var e = nodeEl(n); var r = e && e.closest(sel_); return r && ed.contains(r) ? r : null; }
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}

  /* ================================================================ formatting commands */
  var TEXT_COLORS = [["", "Default"], ["#868e96", "Grey"], ["#e03131", "Red"], ["#e8590c", "Orange"], ["#f08c00", "Amber"], ["#2f9e44", "Green"], ["#0c8599", "Teal"], ["#1c7ed6", "Blue"], ["#7048e8", "Purple"], ["#d6336c", "Pink"]];
  var HL_COLORS = [["", "None"], ["rgba(255, 212, 59, 0.5)", "Yellow"], ["rgba(105, 219, 124, 0.45)", "Green"], ["rgba(116, 192, 252, 0.45)", "Blue"], ["rgba(247, 131, 172, 0.45)", "Pink"], ["rgba(255, 169, 77, 0.5)", "Orange"], ["rgba(177, 151, 252, 0.45)", "Purple"], ["rgba(134, 142, 150, 0.3)", "Grey"]];
  var lastHl = HL_COLORS[1][0];
  /* colour the selection: run the browser's command with a marker colour, then set the real value (or none) on what it made */
  function colorSel(prop, val) {
    var marker = prop === "color" ? "rgb(1, 2, 3)" : "rgb(3, 2, 1)";
    try { document.execCommand("styleWithCSS", false, true); } catch (e) {}
    exec(prop === "color" ? "foreColor" : "hiliteColor", marker);
    try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
    $$("[style]", ed).forEach(function (x) {
      var cs = prop === "color" ? x.style.color : x.style.backgroundColor;
      if (cs !== marker) return;
      if (prop === "color") x.style.color = val || ""; else x.style.backgroundColor = val || "";
      if (!x.getAttribute("style")) x.removeAttribute("style");
      if (x.tagName === "SPAN" && !x.attributes.length) { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); }
    });
    $$("font[color]", ed).forEach(function (f) { if (/^#010203$/i.test(f.getAttribute("color"))) { var sp = document.createElement("span"); if (val) sp.style.color = val; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); } });
    if (prop === "bg" && val) lastHl = val;
    onEdit();
  }
  function inlineCode() {
    var r = rangeIn(); if (!r) return;
    var c = closestIn("code", r.startContainer);
    if (c && !closestIn("pre", c)) { var t = document.createTextNode(c.textContent); c.replaceWith(t); var nr = document.createRange(); nr.selectNodeContents(t); sel().removeAllRanges(); sel().addRange(nr); onEdit(); return; }
    if (r.collapsed) { insertHTML("<code>\u200bcode</code>\u200b"); return; }
    insertHTML("<code>" + esc(r.toString()) + "</code>\u200b");
  }
  function setBlock(tag) {
    var b = curBlock();
    if (tag === "blockquote") {
      if (b && closestIn("blockquote", b)) { exec("formatBlock", "<p>"); var bq = curBlock() && closestIn("blockquote", curBlock()); if (bq) { while (bq.firstChild) bq.parentNode.insertBefore(bq.firstChild, bq); bq.remove(); onEdit(); } return; }
      exec("formatBlock", "<blockquote>"); return;
    }
    if (b && b.tagName.toLowerCase() === tag && tag !== "p") tag = "p";
    exec("formatBlock", "<" + tag + ">");
  }
  function toggleChecklist() {
    var b = curBlock(), li = b && b.closest("li"), list = li && li.parentElement;
    if (list && list.tagName === "UL" && list.classList.contains("checklist")) { list.classList.remove("checklist"); if (!list.className) list.removeAttribute("class"); [].forEach.call(list.children, function (l) { l.removeAttribute("data-checked"); }); onEdit(); paintTools(); return; }
    if (!(list && list.tagName === "UL")) { exec("insertUnorderedList"); b = curBlock(); li = b && b.closest("li"); list = li && li.parentElement; }
    if (list && list.tagName === "UL") { list.classList.add("checklist"); [].forEach.call(list.children, function (l) { if (!l.hasAttribute("data-checked")) l.setAttribute("data-checked", "false"); }); onEdit(); paintTools(); }
  }
  function insertTable(rows, cols) {
    rows = rows || 3; cols = cols || 3;
    var h = "<table><thead><tr>"; for (var c = 0; c < cols; c++) h += "<th><br></th>"; h += "</tr></thead><tbody>";
    for (var r = 0; r < rows - 1; r++) { h += "<tr>"; for (var c2 = 0; c2 < cols; c2++) h += "<td><br></td>"; h += "</tr>"; }
    insertBlockHTML(h + "</tbody></table>");
    var t = $$("table", ed).filter(function (x) { return !x.dataset.seen; }).pop();
    $$("table", ed).forEach(function (x) { x.dataset.seen = 1; });
    if (t) { var th = t.querySelector("th"); if (th) placeCaret(th, true); }
    $$("table[data-seen]", ed).forEach(function (x) { x.removeAttribute("data-seen"); });
  }
  /* put block HTML after the current top-level block (or replace it when it's empty) and keep a paragraph after it */
  function insertBlockHTML(h) {
    var r = rangeIn(); if (!r) { placeCaret(ed, false); r = rangeIn(); }
    var tb = r && topBlock(r.startContainer);
    var empty = tb && tb.tagName === "P" && !tb.textContent.trim() && !tb.querySelector("img");
    var hold = document.createElement("div"); hold.innerHTML = h + "<p><br></p>";
    var nodes = [].slice.call(hold.childNodes);
    if (tb && empty) { tb.replaceWith.apply(tb, nodes); }
    else if (tb) { var after = tb.nextSibling; nodes.forEach(function (n) { ed.insertBefore(n, after); }); }
    else nodes.forEach(function (n) { ed.appendChild(n); });
    var last = nodes[nodes.length - 1]; if (last && last.nextSibling && last.tagName === "P" && !last.textContent.trim() && last.nextSibling.tagName === "P") { /* keep it */ }
    placeCaret(nodes[nodes.length - 1], true);
    onEdit();
  }
  function insertCallout(kind) {
    var r = rangeIn(); if (!r) { placeCaret(ed, false); r = rangeIn(); }
    var tb = r && topBlock(r.startContainer);
    var c = document.createElement("div"); c.className = "callout"; c.setAttribute("data-kind", kind);
    if (tb && tb.tagName === "P") { tb.replaceWith(c); c.appendChild(tb); if (!c.nextSibling) ed.appendChild(el("p", "", "<br>")); placeCaret(tb, false); onEdit(); return; }
    if (tb && tb.classList && tb.classList.contains("callout")) { tb.setAttribute("data-kind", kind); onEdit(); return; }
    c.innerHTML = "<p><br></p>";
    insertBlockHTML(c.outerHTML);
    var all = $$(".callout", ed); var mine = all.filter(function (x) { return x.getAttribute("data-kind") === kind && !x.textContent.trim(); }).pop();
    if (mine) placeCaret(mine.querySelector("p") || mine, true);
  }
  function insertDate() { insertHTML(esc(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))); }
  function clearFormat() { exec("removeFormat"); var b = curBlock(); if (b && /^H[1-3]$|^PRE$|^BLOCKQUOTE$/.test(b.tagName)) exec("formatBlock", "<p>"); }

  /* ================================================================ toolbar */
  var TB = [
    ["undo", "undo", "Undo", MOD + "Z"], ["redo", "redo", "Redo", MAC ? "⇧⌘Z" : "Ctrl+Y"], "|", "block", "|",
    ["bold", "bold", "Bold", MOD + "B"], ["italic", "italic", "Italic", MOD + "I"], ["underline", "underline", "Underline", MOD + "U"], ["strike", "strike", "Strike through", MOD + "⇧X"], ["code", "code", "Inline code", MOD + "E"], "|",
    ["color", "color", "Text colour", ""], ["hl", "hl", "Highlight", MOD + "⇧H"], "|",
    ["ul", "ul", "Bullet list", MOD + "⇧8"], ["ol", "ol", "Numbered list", MOD + "⇧7"], ["check", "check", "Checklist", MOD + "⇧9"], ["outdent", "outdent", "Outdent", "⇧Tab"], ["indent", "indent", "Indent", "Tab"], ["align", "alignL", "Align", ""], "|",
    ["link", "link", "Link", MOD + "K"], ["image", "image", "Image", ""], ["table", "table", "Table", ""], ["callout", "callout", "Callout box", ""], ["codeblock", "codeblock", "Code block", ""], ["quote", "quote", "Quote", ""], ["hr", "hr", "Divider", ""], "|",
    ["clear", "clear", "Clear formatting", ""], "sp", ["find", "search", "Find and replace", MOD + "F"]
  ];
  function buildToolbar() {
    var h = "";
    TB.forEach(function (b) {
      if (b === "|") { h += '<span class="tb-sep"></span>'; return; }
      if (b === "sp") { h += '<span class="tb-sp"></span>'; return; }
      if (b === "block") { h += '<span id="blk-slot"></span>'; return; }
      var menu = b[0] === "color" || b[0] === "hl" || b[0] === "align" || b[0] === "callout" || b[0] === "table";
      h += '<button type="button" class="tb-b" data-cmd="' + b[0] + '" title="' + esc(b[2] + (b[3] ? " (" + b[3] + ")" : "")) + '" aria-label="' + esc(b[2]) + '"' + (menu ? ' aria-haspopup="menu"' : "") + ">" + ic(b[1]) +
        (b[0] === "color" ? '<span class="sw" id="sw-color" style="background:var(--ink)"></span>' : b[0] === "hl" ? '<span class="sw" id="sw-hl" style="background:' + lastHl + '"></span>' : "") + "</button>";
    });
    $("#toolbar").innerHTML = h;
    var ALT = MAC ? "⌥" : "Alt+";
    blkDD = Dropdown({
      items: [
        { v: "p", l: "Text", k: MOD + ALT + "0", html: '<span>Text</span>' },
        { v: "h1", l: "Heading 1", k: MOD + ALT + "1", html: '<span style="font-size:19px;font-weight:800;line-height:1.2">Heading 1</span>' },
        { v: "h2", l: "Heading 2", k: MOD + ALT + "2", html: '<span style="font-size:16.5px;font-weight:800">Heading 2</span>' },
        { v: "h3", l: "Heading 3", k: MOD + ALT + "3", html: '<span style="font-size:14.5px;font-weight:800">Heading 3</span>' },
        { v: "blockquote", l: "Quote", k: "> space", html: '<span style="font-style:italic;border-left:3px solid var(--acc);padding-left:8px">Quote</span>' },
        { v: "pre", l: "Code block", k: "```", html: '<span style="font-family:var(--f-mono);font-size:12.5px">Code block</span>' }
      ],
      value: "p", label: "Text style", tip: "Text style", hint: "Turn this line into a heading, quote or code", cls: "dd-tb", keepSel: true, always: false,
      onChange: function (v) { if (!rangeIn()) placeCaret(ed, false); if (v === "blockquote") setBlock("blockquote"); else exec("formatBlock", "<" + v + ">"); }
    });
    $("#blk-slot").replaceWith(blkDD.el);
  }
  var blkDD = null;
  buildToolbar();
  var CMD = {
    undo: function () { exec("undo"); }, redo: function () { exec("redo"); },
    bold: function () { exec("bold"); }, italic: function () { exec("italic"); }, underline: function () { exec("underline"); }, strike: function () { exec("strikeThrough"); },
    code: inlineCode, sub: function () { exec("subscript"); }, sup: function () { exec("superscript"); },
    ul: function () { exec("insertUnorderedList"); }, ol: function () { exec("insertOrderedList"); }, check: toggleChecklist,
    outdent: function () { exec("outdent"); }, indent: function () { exec("indent"); },
    link: function () { openLink(); }, image: function () { $("#file-img").click(); },
    codeblock: function () { setBlock("pre"); }, quote: function () { setBlock("blockquote"); }, hr: function () { insertBlockHTML("<hr>"); },
    clear: clearFormat, find: function () { openFind(); }
  };
  $("#toolbar").addEventListener("mousedown", function (e) { if (e.target.closest(".tb-b")) e.preventDefault(); });
  $("#toolbar").addEventListener("click", function (e) {
    var b = e.target.closest(".tb-b"); if (!b || !cur || cur.trashed) return;
    var c = b.getAttribute("data-cmd");
    if (!rangeIn() && c !== "find" && c !== "undo" && c !== "redo") placeCaret(ed, false);
    if (CMD[c]) return CMD[c]();
    if (c === "color" || c === "hl") return swatchMenu(b, c);
    if (c === "align") return menuAt(b, [["alignL", "Align left", function () { exec("justifyLeft"); }], ["alignC", "Centre", function () { exec("justifyCenter"); }], ["alignR", "Align right", function () { exec("justifyRight"); }], null, ["sub", "Subscript", CMD.sub], ["sup", "Superscript", CMD.sup]]);
    if (c === "callout") return menuAt(b, [["callout", "Key idea", function () { insertCallout("key"); }], ["callout", "Careful", function () { insertCallout("warn"); }], ["callout", "Tip", function () { insertCallout("tip"); }], ["callout", "Question", function () { insertCallout("q"); }]]);
    if (c === "table") return tableMenu(b);
  });
  function paintTools() {
    if (!cur) return;
    var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    var on = function (c, v) { var b = $('#toolbar [data-cmd="' + c + '"]'); if (b) b.classList.toggle("on", !!v); };
    var r = rangeIn(), b = curBlock();
    var inChk = !!(b && b.closest && b.closest("ul.checklist"));
    on("bold", r && q("bold") && !(b && /^H[1-3]$/.test(b.tagName))); on("italic", r && q("italic")); on("underline", r && q("underline")); on("strike", r && q("strikeThrough"));
    on("ul", r && q("insertUnorderedList") && !inChk); on("ol", r && q("insertOrderedList")); on("check", inChk);
    on("code", r && closestIn("code", r.startContainer) && !closestIn("pre", r.startContainer));
    on("link", r && closestIn("a", r.startContainer));
    on("quote", b && closestIn("blockquote", b)); on("codeblock", b && b.tagName === "PRE");
    if (blkDD && b && !isOpenFor(blkDD.el)) { var t = b.tagName.toLowerCase(); blkDD.set(/^(h1|h2|h3|pre)$/.test(t) ? t : closestIn("blockquote", b) ? "blockquote" : "p"); }
    var un = $('#toolbar [data-cmd="undo"]'), re = $('#toolbar [data-cmd="redo"]');
    try { un.disabled = !document.queryCommandEnabled("undo"); re.disabled = !document.queryCommandEnabled("redo"); } catch (e) {}
    var swc = $("#sw-color"); if (swc && r) { var col = getComputedStyle(nodeEl(r.startContainer)).color; swc.style.background = col; }
  }

  /* ================================================================ popovers and menus */
  var pops = [];
  function dropPop(p) { p.remove(); if (p._anchor && p._anchor.setAttribute) p._anchor.setAttribute("aria-expanded", "false"); }
  function closePops(except) { pops = pops.filter(function (p) { if (p === except) return true; dropPop(p); return false; }); }
  /* a second click on the button that opened a menu closes it */
  function toggleOff(anchor) {
    var p = pops.filter(function (x) { return x._anchor === anchor; })[0];
    if (!p) return false;
    dropPop(p); pops = pops.filter(function (x) { return x !== p; });
    return true;
  }
  function isOpenFor(anchor) { return pops.some(function (x) { return x._anchor === anchor; }); }
  function popAt(anchor, node, opt) {
    opt = opt || {};
    closePops(opt.keep);
    hideTip();
    var p = el("div", "pop " + (opt.cls || "")); p.appendChild(node);
    if (anchor && anchor.nodeType === 1) p._anchor = anchor;
    document.body.appendChild(p); pops.push(p);
    var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
    var w = p.offsetWidth, h = p.offsetHeight, x = opt.right ? r.right - w : r.left, y = r.bottom + 6;
    if (opt.above || y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    p.style.left = x + "px"; p.style.top = y + "px";
    if (anchor.setAttribute) anchor.setAttribute("aria-expanded", "true");
    return p;
  }
  function menuAt(anchor, items, opt) {
    if (toggleOff(anchor)) return null;
    var m = el("div", "menu"); m.setAttribute("role", "menu");
    items.forEach(function (it) {
      if (!it) { m.appendChild(el("div", "msep")); return; }
      if (typeof it === "string") { m.appendChild(el("div", "mh", esc(it))); return; }
      var b = el("button", "mi", (it[0] ? ic(it[0]) : "") + "<span>" + esc(it[1]) + "</span>" + (it[3] ? '<span class="k">' + esc(it[3]) + "</span>" : ""));
      b.type = "button"; b.setAttribute("role", "menuitem");
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () { closePops(); it[2](); });
      m.appendChild(b);
    });
    var p = popAt(anchor, m, opt);
    m.addEventListener("keydown", function (e) {
      var its = $$(".mi", m), i = its.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); its[(i + (e.key === "ArrowDown" ? 1 : -1) + its.length) % its.length].focus(); }
      if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); toggleOff(anchor); if (anchor.focus) anchor.focus(); }
    });
    var f = m.querySelector(".mi"); if (f && opt && opt.focus) f.focus();
    return p;
  }
  /* ================================================================ dropdown: the app's own select
     o: { items: [{ v, l, g (group), c (colour dot), icon, hint, k (shortcut), html, short }], value, onChange(v),
          label, tip, hint, cls, keepSel (keep the editor's selection, for the toolbar), right, keep } */
  function Dropdown(o) {
    var b = el("button", "dd " + (o.cls || "")); b.type = "button";
    b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false");
    if (o.tip) b.setAttribute("data-tip", o.tip);
    if (o.hint) b.setAttribute("data-hint", o.hint);
    var api = { el: b, value: o.value, items: o.items }, saved = null, nav = null;
    var find = function (v) { for (var i = 0; i < api.items.length; i++) if (api.items[i].v === v) return api.items[i]; return null; };
    function paint() {
      var it = find(api.value);
      b.innerHTML = (it && it.c ? '<i class="dd-dot" style="background:' + it.c + '"></i>' : "") + (o.icon ? ic(o.icon, ' class="dd-ic"') : it && it.icon ? ic(it.icon, ' class="dd-ic"') : "") +
        '<span class="dd-l">' + esc(it ? (it.short || it.l) : "") + "</span>" + ic("down", ' class="dd-car"');
      b.setAttribute("aria-label", o.label + ": " + (it ? it.l : "none"));
    }
    api.set = function (v) { if (api.value !== v) { api.value = v; paint(); } };
    function choose(v) {
      toggleOff(b);
      if (saved) { ed.focus(); sel().removeAllRanges(); sel().addRange(saved); saved = null; }
      var changed = v !== api.value; api.value = v; paint();
      if (changed || o.always) o.onChange(v);
      if (!o.keepSel) b.focus();
    }
    function open(kb) {
      if (toggleOff(b)) return;
      saved = o.keepSel && rangeIn() ? rangeIn().cloneRange() : null;
      var list = el("div", "menu dd-list"), opts = [], g = null; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", o.label);
      api.items.forEach(function (it) {
        if (it.g != null && it.g !== g) { g = it.g; if (g) list.appendChild(el("div", "mh", esc(g))); }
        var on = it.v === api.value;
        var x = el("button", "mi dd-opt" + (on ? " on" : ""), (it.c ? '<i class="dd-dot" style="background:' + it.c + '"></i>' : "") + (it.icon ? ic(it.icon) : "") +
          '<span class="dd-ol">' + (it.html || esc(it.l)) + (it.hint ? "<small>" + esc(it.hint) + "</small>" : "") + "</span>" + (it.k ? '<span class="k">' + esc(it.k) + "</span>" : "") + '<span class="dd-ck">' + ic("tick") + "</span>");
        x.type = "button"; x.tabIndex = -1; x.setAttribute("role", "option"); x.setAttribute("aria-selected", on ? "true" : "false");
        x.addEventListener("mousedown", function (e) { e.preventDefault(); });
        x.addEventListener("click", function () { choose(it.v); });
        x.addEventListener("mousemove", function () { act(opts.indexOf(x), false); });
        opts.push(x); list.appendChild(x);
      });
      var p = popAt(b, list, { right: o.right, keep: o.keep }); p.dataset.dd = 1;
      list.style.minWidth = b.offsetWidth + "px";
      if (o.right) { var rr = b.getBoundingClientRect(); p.style.left = Math.max(8, rr.right - p.offsetWidth) + "px"; }
      var idx = 0;
      function act(i, focus) { idx = (i + opts.length) % opts.length; opts.forEach(function (x, j) { x.classList.toggle("act", j === idx); }); if (focus !== false) { opts[idx].scrollIntoView({ block: "nearest" }); if (kb) opts[idx].focus({ preventScroll: true }); } }
      act(Math.max(0, api.items.indexOf(find(api.value))));
      var typed = "", typedT = 0;
      nav = function (e) {
        var k = e.key;
        if (k === "ArrowDown") { e.preventDefault(); act(idx + 1); }
        else if (k === "ArrowUp") { e.preventDefault(); act(idx - 1); }
        else if (k === "Home") { e.preventDefault(); act(0); }
        else if (k === "End") { e.preventDefault(); act(opts.length - 1); }
        else if (k === "Enter" || k === " ") { e.preventDefault(); choose(api.items[idx].v); }
        else if (k === "Escape" || k === "Tab") { e.preventDefault(); toggleOff(b); if (!o.keepSel) b.focus(); else if (saved) { ed.focus(); sel().removeAllRanges(); sel().addRange(saved); } }
        else if (k.length === 1 && /\S/.test(k)) {
          clearTimeout(typedT); typed += k.toLowerCase(); typedT = setTimeout(function () { typed = ""; }, 700);
          for (var n = 1; n <= opts.length; n++) { var j = (idx + (typed.length > 1 ? 0 : n)) % opts.length; if (api.items[j].l.toLowerCase().indexOf(typed) === 0) { act(j); break; } }
        } else return;
        e.stopPropagation();
      };
      list.addEventListener("keydown", nav);
    }
    b.addEventListener("mousedown", function (e) { if (o.keepSel) e.preventDefault(); });
    b.addEventListener("click", function (e) { open(e.detail === 0); });
    b.addEventListener("keydown", function (e) {
      if (isOpenFor(b) && nav) return nav(e);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(true); }
    });
    paint();
    return api;
  }
  function swatchMenu(anchor, kind) {
    if (toggleOff(anchor)) return;
    var list = kind === "color" ? TEXT_COLORS : HL_COLORS, g = el("div", "sw-grid");
    var saved = rangeIn() && rangeIn().cloneRange();
    list.forEach(function (c) {
      var b = el("button", "sw-b"); b.type = "button"; b.title = c[1]; b.setAttribute("aria-label", c[1]);
      if (kind === "color") { b.style.color = c[0] || "var(--ink)"; b.textContent = "A"; }
      else { b.style.background = c[0] || "var(--bg)"; if (!c[0]) b.textContent = "∅"; }
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () {
        closePops(); if (saved) { sel().removeAllRanges(); sel().addRange(saved); }
        colorSel(kind === "color" ? "color" : "bg", c[0]);
        if (kind === "hl" && c[0]) { var s = $("#sw-hl"); if (s) s.style.background = c[0]; }
      });
      g.appendChild(b);
    });
    popAt(anchor, g);
  }
  function tableMenu(anchor) {
    if (toggleOff(anchor)) return;
    var wrap = el("div", ""), grid = el("div", ""), lab = el("div", "mh", "Insert table");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(8,18px);gap:3px;padding:6px 10px 10px";
    var cells = [];
    for (var r = 1; r <= 6; r++) for (var c = 1; c <= 8; c++) (function (r, c) {
      var d = el("button", ""); d.type = "button"; d.style.cssText = "width:18px;height:18px;border:1px solid var(--nb);border-radius:3px;background:var(--bg);cursor:pointer;padding:0";
      d.setAttribute("aria-label", r + " by " + c);
      d.addEventListener("mouseenter", function () { lab.textContent = r + " × " + c; cells.forEach(function (x) { x.el.style.background = x.r <= r && x.c <= c ? "color-mix(in srgb,var(--acc) 45%,var(--bg))" : "var(--bg)"; }); });
      d.addEventListener("mousedown", function (e) { e.preventDefault(); });
      d.addEventListener("click", function () { closePops(); insertTable(r, c); });
      cells.push({ el: d, r: r, c: c }); grid.appendChild(d);
    })(r, c);
    wrap.appendChild(lab); wrap.appendChild(grid);
    popAt(anchor, wrap);
  }
  document.addEventListener("mousedown", function (e) { if (pops.length && !e.target.closest(".pop") && !e.target.closest("[aria-haspopup]")) closePops(); });
  window.addEventListener("resize", function () { closePops(); });
  scroller.addEventListener("scroll", function () { pops.forEach(function (p) { if (p.dataset.float) p.remove(); }); pops = pops.filter(function (p) { return p.isConnected; }); hideBubble(); });

  /* ================================================================ links */
  function openLink(anchorRect) {
    var r = rangeIn(); if (!r) return;
    var saved = r.cloneRange(), a = closestIn("a", r.startContainer);
    var box = el("div", "linkp"), inp = el("input"); inp.type = "url"; inp.placeholder = "Paste or type a link"; inp.value = a ? a.getAttribute("href") : "";
    var ok = el("button", "btn primary", "Apply"); ok.type = "button";
    box.appendChild(inp); box.appendChild(ok);
    if (a) { var rm = el("button", "btn", "Remove"); rm.type = "button"; box.appendChild(rm); rm.addEventListener("click", function () { closePops(); sel().removeAllRanges(); var rr = document.createRange(); rr.selectNodeContents(a); sel().addRange(rr); exec("unlink"); }); }
    var apply = function () {
      var u = inp.value.trim(); closePops(); ed.focus(); sel().removeAllRanges(); sel().addRange(saved);
      if (!u) return;
      if (!/^(https?:|mailto:|#)/i.test(u)) u = (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u) ? "mailto:" : "https://") + u;
      if (a) { a.setAttribute("href", u); onEdit(); return; }
      if (saved.collapsed) insertHTML('<a href="' + esc(u) + '">' + esc(u.replace(/^mailto:/, "")) + "</a>"); else exec("createLink", u);
    };
    ok.addEventListener("click", apply);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") { closePops(); ed.focus(); sel().removeAllRanges(); sel().addRange(saved); } });
    var rect = anchorRect || rangeRect(saved);
    var p = popAt(rect, box); p.dataset.float = 1;
    setTimeout(function () { inp.focus(); inp.select(); }, 0);
  }
  function rangeRect(r) {
    var rs = r.getClientRects(); if (rs.length) return rs[rs.length - 1];
    var b = r.getBoundingClientRect(); if (b.width || b.height) return b;
    var e = nodeEl(r.startContainer); return e ? e.getBoundingClientRect() : ed.getBoundingClientRect();
  }
  function linkPeek(a) {
    var box = el("div", "linkp"), href = a.getAttribute("href");
    box.innerHTML = '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(href) + " ↗</a>";
    var e = el("button", "tb-b", "Edit"), rm = el("button", "tb-b", "Remove"); e.type = rm.type = "button";
    e.addEventListener("click", function () { closePops(); openLink(); });
    rm.addEventListener("click", function () { closePops(); var rr = document.createRange(); rr.selectNodeContents(a); sel().removeAllRanges(); sel().addRange(rr); exec("unlink"); });
    box.appendChild(e); box.appendChild(rm);
    var p = popAt(a, box); p.dataset.float = 1;
  }

  /* ================================================================ images */
  function shrink(file) {
    return new Promise(function (res, rej) {
      if (file.type === "image/gif" && file.size < 900e3) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); return; }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement("canvas"); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        var q = 0.82, out = cv.toDataURL("image/webp", q);
        while (out.length > 700e3 && q > 0.4) { q -= 0.12; out = cv.toDataURL("image/webp", q); }
        if (out.indexOf("data:image/webp") !== 0) out = cv.toDataURL("image/jpeg", 0.8);
        res(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("bad image")); };
      img.src = url;
    });
  }
  function addImages(files, range) {
    files = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length || !cur || cur.trashed) return false;
    Promise.all(files.map(shrink)).then(function (urls) {
      ed.focus();
      if (range) { sel().removeAllRanges(); sel().addRange(range); } else if (!rangeIn()) placeCaret(ed, false);
      insertHTML(urls.map(function (u) { return '<img src="' + u + '" alt="" data-w="l">'; }).join(""));
    }).catch(function () { toast("That image couldn't be read."); });
    return true;
  }
  $("#file-img").addEventListener("change", function (e) { addImages(e.target.files); e.target.value = ""; });
  var selImg = null;
  function pickImg(img) {
    if (selImg) selImg.classList.remove("sel");
    selImg = img; if (!img) return;
    img.classList.add("sel");
    var box = el("div", "tbl-tools");
    [["s", "Small"], ["m", "Medium"], ["l", "Large"], ["f", "Full"]].forEach(function (z) {
      var b = el("button", "tb-b" + ((img.getAttribute("data-w") || "l") === z[0] ? " on" : ""), z[1]); b.type = "button"; b.setAttribute("data-tip", z[1] + " image");
      b.addEventListener("click", function () { img.setAttribute("data-w", z[0]); onEdit(); pickImg(img); });
      box.appendChild(b);
    });
    box.appendChild(el("span", "tb-sep"));
    var alt = el("button", "tb-b", "Caption"); alt.type = "button"; alt.title = "Describe the image (alt text)";
    alt.addEventListener("click", function () {
      var inp = el("input"); inp.value = img.getAttribute("alt") || ""; inp.placeholder = "Describe the image"; inp.style.cssText = "border:1px solid var(--nb);border-radius:6px;padding:5px 8px;background:var(--bg);width:230px";
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { img.setAttribute("alt", inp.value.trim()); onEdit(); pickImg(img); } });
      box.innerHTML = ""; box.appendChild(inp); inp.focus();
    });
    var del = el("button", "tb-b", ic("trash")); del.type = "button"; del.title = "Delete image"; del.setAttribute("aria-label", "Delete image");
    del.addEventListener("click", function () { img.remove(); selImg = null; closePops(); onEdit(); });
    box.appendChild(alt); box.appendChild(del);
    var p = popAt(img, box, { above: true }); p.dataset.float = 1;
  }

  /* ================================================================ table tools */
  function cellOf(n) { return closestIn("td,th", n); }
  function tableTools(cell) {
    $$(".cur", ed).forEach(function (x) { x.classList.remove("cur"); });
    if (!cell) return;
    cell.classList.add("cur");
    var t = cell.closest("table"), box = el("div", "tbl-tools");
    var act = function (lbl, fn, title) { var b = el("button", "tb-b", lbl); b.type = "button"; if (title) b.title = title; b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.addEventListener("click", function () { fn(); onEdit(); var c2 = cellOf(sel().anchorNode) || t.querySelector("td,th"); if (t.isConnected) tableTools(c2); else closePops(); }); box.appendChild(b); };
    var idx = function () { return [].indexOf.call(cell.parentNode.cells, cell); };
    act("+ Row", function () { var tr = cell.parentNode, nr = document.createElement("tr"); for (var i = 0; i < tr.cells.length; i++) nr.appendChild(el("td", "", "<br>")); if (tr.parentNode.tagName === "THEAD") { var tb = t.tBodies[0] || t.appendChild(document.createElement("tbody")); tb.insertBefore(nr, tb.firstChild); } else tr.after(nr); placeCaret(nr.cells[idx()] || nr.cells[0], true); }, "Add a row below");
    act("+ Column", function () { var i = idx(); [].forEach.call(t.rows, function (r) { var c = el(r.parentNode.tagName === "THEAD" ? "th" : "td", "", "<br>"); var ref = r.cells[i]; if (ref) ref.after(c); else r.appendChild(c); }); }, "Add a column to the right");
    act("− Row", function () { var tr = cell.parentNode; if (t.rows.length <= 1) { t.remove(); return; } var nxt = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); if (nxt && nxt.cells) placeCaret(nxt.cells[0], true); }, "Delete this row");
    act("− Column", function () { var i = idx(); if (t.rows[0].cells.length <= 1) { t.remove(); return; } [].forEach.call(t.rows, function (r) { if (r.cells[i]) r.deleteCell(i); }); var c0 = t.querySelector("td,th"); if (c0) placeCaret(c0, true); }, "Delete this column");
    act("Header", function () { var th = t.tHead; if (th) { var tb = t.tBodies[0] || t.appendChild(document.createElement("tbody")); [].slice.call(th.rows).forEach(function (r) { [].slice.call(r.cells).forEach(function (c) { var d = el("td", "", c.innerHTML); c.replaceWith(d); }); tb.insertBefore(r, tb.firstChild); }); th.remove(); } else { var first = t.rows[0]; var nh = t.createTHead(); [].slice.call(first.cells).forEach(function (c) { var h = el("th", "", c.innerHTML); c.replaceWith(h); }); nh.appendChild(first); } }, "Turn the header row on or off");
    act(ic("trash"), function () { var nx = t.nextElementSibling; t.remove(); if (nx) placeCaret(nx, true); }, "Delete table");
    var p = popAt(t.getBoundingClientRect(), box, { above: true, keep: null }); p.dataset.float = 1; p.dataset.table = 1;
    var tr0 = t.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(tr0.right - p.offsetWidth, innerWidth - p.offsetWidth - 8)) + "px"; p.style.top = Math.max(8, tr0.top - p.offsetHeight - 6) + "px";
  }
  function moveCell(cell, back) {
    var cells = $$("td,th", cell.closest("table")), i = cells.indexOf(cell) + (back ? -1 : 1);
    if (i >= cells.length) { var tr = cell.parentNode, nr = document.createElement("tr"); for (var k = 0; k < tr.cells.length; k++) nr.appendChild(el("td", "", "<br>")); (cell.closest("table").tBodies[0] || tr.parentNode).appendChild(nr); onEdit(); placeCaret(nr.cells[0], true); return; }
    if (i < 0) return;
    var r = document.createRange(); r.selectNodeContents(cells[i]); sel().removeAllRanges(); sel().addRange(r);
  }

  /* ================================================================ slash menu */
  var SLASH = [
    ["text", "Text", "notes", "Plain paragraph", function () { exec("formatBlock", "<p>"); }, "p paragraph"],
    ["h1", "Heading 1", "H1", "Big section title", function () { exec("formatBlock", "<h1>"); }, "title"],
    ["h2", "Heading 2", "H2", "Medium heading", function () { exec("formatBlock", "<h2>"); }, "subtitle"],
    ["h3", "Heading 3", "H3", "Small heading", function () { exec("formatBlock", "<h3>"); }, ""],
    ["ul", "Bullet list", "ul", "A simple list", function () { exec("insertUnorderedList"); }, "bullets unordered"],
    ["ol", "Numbered list", "ol", "Steps in order", function () { exec("insertOrderedList"); }, "ordered numbers"],
    ["check", "Checklist", "check", "Tick things off", toggleChecklist, "todo to-do task checkbox"],
    ["quote", "Quote", "quote", "Quote or aside", function () { setBlock("blockquote"); }, "blockquote"],
    ["code", "Code block", "codeblock", "Code with spacing kept", function () { exec("formatBlock", "<pre>"); }, "pre snippet"],
    ["key", "Key idea", "callout", "A blue box for what matters", function () { insertCallout("key"); }, "callout important box"],
    ["warn", "Careful", "callout", "An orange warning box", function () { insertCallout("warn"); }, "callout warning box"],
    ["tip", "Tip", "callout", "A green tip box", function () { insertCallout("tip"); }, "callout box"],
    ["q", "Question", "callout", "A purple question box", function () { insertCallout("q"); }, "callout ask box"],
    ["table", "Table", "table", "3 × 3 table", function () { insertTable(3, 3); }, "grid"],
    ["hr", "Divider", "hr", "A line across", function () { insertBlockHTML("<hr>"); }, "line rule separator"],
    ["image", "Image", "image", "Upload a picture", function () { $("#file-img").click(); }, "picture photo"],
    ["link", "Link", "link", "Add a web link", function () { openLink(); }, "url"],
    ["date", "Today's date", "date", "Insert the date", insertDate, "time now"],
    ["ai-cont", "AI: continue writing", "spark", "Write the next part", function () { aiRun("continue"); }, "ai"],
    ["ai-sum", "AI: summary", "spark", "Summarise this note", function () { aiRun("summary"); }, "ai"],
    ["ai-fmt", "AI: tidy into study notes", "spark", "Headings, lists, terms", function () { aiRun("format"); }, "ai format"],
    ["ai-quiz", "AI: practice questions", "spark", "Test yourself on it", function () { aiRun("quiz"); }, "ai quiz"]
  ];
  var slash = null;
  function slashCheck() {
    var s = sel();
    if (!s.rangeCount || !s.isCollapsed) return slashClose();
    var n = s.anchorNode, off = s.anchorOffset;
    if (!n || n.nodeType !== 3 || !ed.contains(n) || closestIn("pre,code", n)) return slashClose();
    var before = n.nodeValue.slice(0, off), m = before.match(/(^|\s)\/([\w\- ]{0,24})$/);
    if (!m) return slashClose();
    var q = m[2].toLowerCase().trim(), start = off - m[2].length - 1;
    var items = SLASH.filter(function (it) { return !q || (it[1] + " " + it[5] + " " + it[0]).toLowerCase().indexOf(q) >= 0; });
    if (!items.length || (/\s$/.test(m[2]) && m[2].trim().split(" ").length > 2)) return slashClose();
    if (slash && slash.node === n && slash.start === start && slash.q === q) return;
    slash = { node: n, start: start, end: off, q: q, items: items, i: 0 };
    slashPaint();
  }
  function slashPaint() {
    var m = el("div", "menu"); m.style.width = "290px";
    m.appendChild(el("div", "mh", slash.q ? "Blocks" : "Insert a block"));
    slash.items.forEach(function (it, i) {
      var b = el("button", "mi" + (i === slash.i ? " act" : ""), '<span class="ic">' + (I[it[2]] ? ic(it[2]) : esc(it[2])) + "</span><span>" + esc(it[1]) + "<small>" + esc(it[3]) + "</small></span>");
      b.type = "button"; b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.addEventListener("click", function () { slash.i = i; slashApply(); });
      m.appendChild(b);
    });
    var r = document.createRange(); r.setStart(slash.node, slash.start); r.setEnd(slash.node, slash.end);
    var old = pops.filter(function (p) { return p.dataset.slash; })[0];
    var p = popAt(rangeRect(r), m); p.dataset.slash = 1; p.dataset.float = 1;
    if (old) old.remove();
    var act = m.querySelector(".act"); if (act) act.scrollIntoView({ block: "nearest" });
  }
  function slashClose() { if (!slash) return; slash = null; pops = pops.filter(function (p) { if (p.dataset.slash) { p.remove(); return false; } return true; }); }
  function slashApply() {
    var it = slash.items[slash.i], s = slash; slashClose();
    var r = document.createRange();
    try { r.setStart(s.node, s.start); r.setEnd(s.node, Math.min(s.node.nodeValue.length, s.end + 0)); } catch (e) { return; }
    var cur2 = sel(); cur2.removeAllRanges(); cur2.addRange(r);
    document.execCommand("delete", false, null);
    it[4]();
  }

  /* ================================================================ bubble bar over a selection */
  var bubble = null;
  function hideBubble() { if (bubble) { bubble.remove(); pops = pops.filter(function (p) { return p !== bubble; }); bubble = null; } }
  function showBubble() {
    var r = rangeIn();
    if (!r || r.collapsed || !cur || cur.trashed || !r.toString().trim()) return hideBubble();
    if (pops.some(function (p) { return p !== bubble && !p.dataset.table; })) return;
    var bar = el("div", "bubble");
    var B = function (cmd, icon, title, fn) { var b = el("button", "tb-b", ic(icon)); b.type = "button"; b.title = title; b.setAttribute("aria-label", title); b.setAttribute("data-b", cmd); b.addEventListener("mousedown", function (e) { e.preventDefault(); }); b.addEventListener("click", fn); bar.appendChild(b); return b; };
    var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    B("bold", "bold", "Bold", function () { exec("bold"); showBubble(); }).classList.toggle("on", q("bold"));
    B("italic", "italic", "Italic", function () { exec("italic"); showBubble(); }).classList.toggle("on", q("italic"));
    B("underline", "underline", "Underline", function () { exec("underline"); showBubble(); }).classList.toggle("on", q("underline"));
    B("strike", "strike", "Strike through", function () { exec("strikeThrough"); showBubble(); }).classList.toggle("on", q("strikeThrough"));
    B("code", "code", "Inline code", function () { inlineCode(); hideBubble(); });
    B("hl", "hl", "Highlight", function () { colorSel("bg", lastHl); hideBubble(); });
    B("link", "link", "Link", function () { hideBubble(); openLink(); });
    bar.appendChild(el("span", "tb-sep"));
    var ai = el("button", "tb-b ai-mini", ic("spark") + "<span>Ask AI</span>" + ic("down", ' class="car"')); ai.type = "button"; ai.setAttribute("aria-haspopup", "menu");
    ai.addEventListener("mousedown", function (e) { e.preventDefault(); });
    ai.addEventListener("click", function () {
      captureAiRange();
      menuAt(ai, ["Selected text", ["spell", "Fix spelling and grammar", function () { aiRun("fix"); }], ["spark", "Improve writing", function () { aiRun("improve"); }], ["smile", "Explain simply", function () { aiRun("simplify"); }], ["shorter", "Make shorter", function () { aiRun("shorter"); }], ["longer", "Make longer", function () { aiRun("longer"); }], ["wand", "Tidy into notes", function () { aiRun("format"); }], ["translate", "Translate to Khmer", function () { aiRun("translate", { lang: "Khmer" }); }], null, ["send", "Ask AI to…", function () { openAi(); setTimeout(function () { var t = $("#ai-ask"); if (t) t.focus(); }, 30); }]], { keep: bubble });
    });
    bar.appendChild(ai);
    var old = bubble; bubble = popAt(rangeRect(r), bar, { above: true, keep: null }); bubble.dataset.float = 1;
    var rr = r.getBoundingClientRect(); bubble.style.left = Math.max(8, Math.min(rr.left + rr.width / 2 - bubble.offsetWidth / 2, innerWidth - bubble.offsetWidth - 8)) + "px";
    bubble.style.top = Math.max(8, rr.top - bubble.offsetHeight - 8) + "px";
    if (old && old !== bubble) old.remove();
  }

  /* ================================================================ editor events (on the paper, so the editor can be swapped) */
  var mouseDown = false;
  paper.addEventListener("mousedown", function (e) {
    mouseDown = true; hideBubble();
    var img = e.target.closest && e.target.closest(".ed img");
    if (img && ed.contains(img)) { e.preventDefault(); pickImg(img); return; }
    if (selImg) pickImg(null);
  });
  document.addEventListener("mouseup", function () { if (!mouseDown) return; mouseDown = false; setTimeout(function () { onSel(true); }, 0); });
  paper.addEventListener("click", function (e) {
    if (!ed.contains(e.target)) return;
    var li = e.target.closest("ul.checklist > li");
    if (li && cur && !cur.trashed) {
      var r = li.getBoundingClientRect(), fs = parseFloat(getComputedStyle(li).fontSize) || 16;
      if (e.clientX - r.left < fs * 1.5 && e.clientY - r.top < fs * 1.7) { li.setAttribute("data-checked", li.getAttribute("data-checked") === "true" ? "false" : "true"); onEdit(); e.preventDefault(); return; }
    }
    var a = e.target.closest("a");
    if (a && ed.contains(a)) { if (e.metaKey || e.ctrlKey) { window.open(a.href, "_blank", "noopener"); e.preventDefault(); } else if (sel().isCollapsed) linkPeek(a); }
  });
  paper.addEventListener("input", function (e) {
    if (!ed.contains(e.target) && e.target !== ed) return;
    if (!ed.firstChild) ed.innerHTML = "<p><br></p>";
    if (e.inputType === "insertText" && e.data) mdShortcuts(e.data);
    onEdit(); slashCheck();
  });
  paper.addEventListener("keydown", function (e) {
    if (e.target !== ed && !ed.contains(e.target)) return;
    var mod = e.metaKey || e.ctrlKey, k = e.key;
    if (slash) {
      if (k === "ArrowDown") { slash.i = (slash.i + 1) % slash.items.length; slashPaint(); e.preventDefault(); return; }
      if (k === "ArrowUp") { slash.i = (slash.i - 1 + slash.items.length) % slash.items.length; slashPaint(); e.preventDefault(); return; }
      if (k === "Enter" || k === "Tab") { e.preventDefault(); slashApply(); return; }
      if (k === "Escape") { slashClose(); e.preventDefault(); return; }
    }
    if (selImg && (k === "Backspace" || k === "Delete")) { selImg.remove(); selImg = null; closePops(); onEdit(); e.preventDefault(); return; }
    if (mod && !e.altKey) {
      var lk = k.toLowerCase();
      if (lk === "k") { e.preventDefault(); openLink(); return; }
      if (lk === "e") { e.preventDefault(); inlineCode(); return; }
      if (e.shiftKey && lk === "x") { e.preventDefault(); exec("strikeThrough"); return; }
      if (e.shiftKey && lk === "h") { e.preventDefault(); colorSel("bg", lastHl); return; }
      if (e.shiftKey && e.code === "Digit7") { e.preventDefault(); exec("insertOrderedList"); return; }
      if (e.shiftKey && e.code === "Digit8") { e.preventDefault(); exec("insertUnorderedList"); return; }
      if (e.shiftKey && e.code === "Digit9") { e.preventDefault(); toggleChecklist(); return; }
      if (lk === "y" && !MAC) { e.preventDefault(); exec("redo"); return; }
      if (lk === "u" || lk === "b" || lk === "i") { setTimeout(function () { onEdit(); paintTools(); }, 0); }
    }
    if (mod && e.altKey && /^Digit[0-3]$/.test(e.code)) { e.preventDefault(); var d = e.code.slice(-1); exec("formatBlock", d === "0" ? "<p>" : "<h" + d + ">"); return; }
    var r = rangeIn(); if (!r) return;
    var b = curBlock();
    if (k === "Tab") {
      var cell = cellOf(r.startContainer);
      if (cell) { e.preventDefault(); moveCell(cell, e.shiftKey); return; }
      e.preventDefault();
      if (b && b.tagName === "PRE") { if (!e.shiftKey) document.execCommand("insertText", false, "  "); return; }
      if (b && b.closest("li")) { exec(e.shiftKey ? "outdent" : "indent"); return; }
      if (!e.shiftKey) document.execCommand("insertText", false, "\u00a0\u00a0\u00a0\u00a0");
      return;
    }
    if (k === "Enter" && !e.shiftKey && b) {
      if (b.tagName === "PRE") {
        e.preventDefault();
        var t = b.textContent, atEnd = r.collapsed && caretAtEnd(b, r);
        if (atEnd && /\n\n?$/.test(t)) {
          var lastText = lastTextNode(b); if (lastText) lastText.nodeValue = lastText.nodeValue.replace(/\n+$/, "");
          var p = el("p", "", "<br>"); b.after(p); placeCaret(p, true); onEdit(); return;
        }
        document.execCommand("insertText", false, atEnd && !/\n$/.test(t) ? "\n\n" : "\n");
        if (atEnd && !/\n$/.test(t)) { var s2 = sel(); s2.modify && s2.modify("move", "backward", "character"); }
        return;
      }
      if (b.tagName === "P" && /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(b.textContent)) { e.preventDefault(); var hr = document.createElement("hr"), np = el("p", "", "<br>"); b.replaceWith(hr); hr.after(np); placeCaret(np, true); onEdit(); return; }
      if (/^H[1-3]$/.test(b.tagName) && r.collapsed && caretAtEnd(b, r)) { e.preventDefault(); var np2 = el("p", "", "<br>"); b.after(np2); placeCaret(np2, true); onEdit(); return; }
      var cl = b.closest(".callout");
      if (cl && b.tagName === "P" && !b.textContent.trim() && b === cl.lastElementChild && cl.children.length > 1) { e.preventDefault(); b.remove(); var np3 = el("p", "", "<br>"); cl.after(np3); placeCaret(np3, true); onEdit(); return; }
      var li = b.closest("li");
      if (li && li.parentElement.classList.contains("checklist")) setTimeout(function () { var nb = curBlock(), nl = nb && nb.closest("li"); if (nl && nl !== li && nl.parentElement.classList.contains("checklist")) nl.setAttribute("data-checked", "false"); }, 0);
    }
    if (k === "Backspace" && b && r.collapsed && caretAtStart(b, r)) {
      if (/^H[1-3]$|^PRE$/.test(b.tagName)) { e.preventDefault(); exec("formatBlock", "<p>"); return; }
      if (closestIn("blockquote", b) && b.tagName !== "LI") { e.preventDefault(); setBlock("blockquote"); return; }
      var cl2 = b.closest(".callout");
      if (cl2 && b === cl2.firstElementChild) { e.preventDefault(); while (cl2.firstChild) cl2.parentNode.insertBefore(cl2.firstChild, cl2); cl2.remove(); placeCaret(b, true); onEdit(); return; }
    }
    if (k === "Escape") { hideBubble(); closePops(); }
  });
  function lastTextNode(n) { var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), last = null; while (w.nextNode()) last = w.currentNode; return last; }
  function caretAtEnd(b, r) { var t = document.createRange(); t.selectNodeContents(b); t.setStart(r.endContainer, r.endOffset); return !t.toString().replace(/\u200b/g, "").length && !t.cloneContents().querySelector("img"); }
  function caretAtStart(b, r) { var t = document.createRange(); t.selectNodeContents(b); t.setEnd(r.startContainer, r.startOffset); return !t.toString().replace(/\u200b/g, "").length; }
  /* Markdown as you type */
  function mdShortcuts(ch) {
    var s = sel(); if (!s.isCollapsed || !s.rangeCount) return;
    var n = s.anchorNode, off = s.anchorOffset; if (!n || n.nodeType !== 3) return;
    var b = curBlock(); if (!b || closestIn("pre,code", n)) return;
    var pre = document.createRange(); pre.selectNodeContents(b); pre.setEnd(n, off);
    var head = pre.toString();
    var top = b.tagName === "P" && (b.parentNode === ed || b.parentNode.classList.contains("callout"));
    var strip = function () { var r = document.createRange(); r.selectNodeContents(b); r.setEnd(n, off); s.removeAllRanges(); s.addRange(r); document.execCommand("delete", false, null); };
    if (ch === " " && top) {
      var m;
      if ((m = head.match(/^(#{1,3})\s$/))) { strip(); exec("formatBlock", "<h" + m[1].length + ">"); return; }
      if (/^[-*+]\s$/.test(head)) { strip(); exec("insertUnorderedList"); return; }
      if (/^1[.)]\s$/.test(head)) { strip(); exec("insertOrderedList"); return; }
      if ((m = head.match(/^\[( |x|X)?\]\s$/))) { strip(); toggleChecklist(); if (m[1] && m[1] !== " ") { var li = curBlock() && curBlock().closest("li"); if (li) li.setAttribute("data-checked", "true"); } return; }
      if (/^>\s$/.test(head)) { strip(); exec("formatBlock", "<blockquote>"); return; }
    }
    if (ch === "`" && top && /^```$/.test(head)) { strip(); exec("formatBlock", "<pre>"); return; }
    if (ch === " ") {
      var um = head.match(/(https?:\/\/[^\s]+[^\s.,;:!?)])\s$/);
      if (um && !closestIn("a", n)) {
        var len = um[1].length + 1, r0 = document.createRange();
        if (off - len >= 0) { r0.setStart(n, off - len); r0.setEnd(n, off - 1); s.removeAllRanges(); s.addRange(r0); document.execCommand("createLink", false, um[1]); var after = sel(); after.collapseToEnd(); }
        return;
      }
    }
    var txt = n.nodeValue.slice(0, off), mm, tag;
    if (ch === "*" && (mm = txt.match(/\*\*([^*\s][^*]*?)\*\*$/))) tag = "bold";
    else if (ch === "~" && (mm = txt.match(/~~([^~\s][^~]*?)~~$/))) tag = "strikeThrough";
    else if (ch === "_" && (mm = txt.match(/(?:^|\s)_([^_\s][^_]*?)_$/))) tag = "italic";
    else if (ch === "`" && (mm = txt.match(/`([^`\s][^`]*?)`$/))) tag = "code";
    else if (ch === "=" && (mm = txt.match(/==([^=\s][^=]*?)==$/))) tag = "mark";
    if (!tag) return;
    var full = mm[0].replace(/^\s/, ""), inner = mm[1], start = off - full.length;
    var rr = document.createRange(); rr.setStart(n, start); rr.setEnd(n, off); s.removeAllRanges(); s.addRange(rr);
    if (tag === "code") { document.execCommand("insertHTML", false, "<code>" + esc(inner) + "</code>\u200b"); return; }
    document.execCommand("insertText", false, inner);
    var s3 = sel(), an = s3.anchorNode, ao = s3.anchorOffset;
    var r3 = document.createRange(); r3.setStart(an, Math.max(0, ao - inner.length)); r3.setEnd(an, ao); s3.removeAllRanges(); s3.addRange(r3);
    if (tag === "mark") colorSel("bg", lastHl); else document.execCommand(tag, false, null);
    s3 = sel(); s3.collapseToEnd();
    if (tag !== "mark") { try { if (document.queryCommandState(tag)) document.execCommand(tag, false, null); } catch (e) {} }
  }
  /* paste and drop */
  paper.addEventListener("paste", function (e) {
    if (!ed.contains(e.target) && e.target !== ed) return;
    var cd = e.clipboardData; if (!cd) return;
    if (cd.files && cd.files.length && addImages(cd.files)) { e.preventDefault(); return; }
    var r = rangeIn(), inPre = r && closestIn("pre", r.startContainer);
    var html = cd.getData("text/html"), text = cd.getData("text/plain");
    e.preventDefault();
    if (inPre || (!html && !text)) { document.execCommand("insertText", false, text || ""); onEdit(); return; }
    if (html && !/^\s*<meta[^>]*>\s*$/i.test(html)) {
      var own = /class="(callout|checklist)"/.test(html) && /data-(kind|checked)/.test(html);
      var c = clean(html.replace(/<!--[\s\S]*?-->/g, ""), own);
      if (c.trim()) { document.execCommand("insertHTML", false, c); onEdit(); return; }
    }
    var lines = text.split(/\r?\n/), mdish = lines.filter(function (l) { return /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s|```|\|.*\|)/.test(l) || /\*\*[^*]+\*\*/.test(l); }).length;
    if (mdish >= 2 || (mdish >= 1 && lines.length >= 3)) { document.execCommand("insertHTML", false, clean(mdToHtml(text, true))); onEdit(); return; }
    if (/^https?:\/\/\S+$/.test(text.trim()) && r && !r.collapsed) { exec("createLink", text.trim()); return; }
    document.execCommand("insertText", false, text); onEdit();
  });
  var dropEl = null, dragN = 0;
  scroller.addEventListener("dragenter", function (e) { if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], "Files") < 0 || !cur) return; dragN++; if (!dropEl) { dropEl = el("div", "drop", "Drop images or Markdown files here"); scroller.appendChild(dropEl); } });
  scroller.addEventListener("dragleave", function () { if (--dragN <= 0 && dropEl) { dropEl.remove(); dropEl = null; dragN = 0; } });
  scroller.addEventListener("dragover", function (e) { if (dropEl) e.preventDefault(); });
  scroller.addEventListener("drop", function (e) {
    if (!dropEl) return; e.preventDefault(); dropEl.remove(); dropEl = null; dragN = 0;
    var fs = [].slice.call(e.dataTransfer.files || []), at = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    if (at && !ed.contains(at.startContainer)) at = null;
    var imgs = fs.filter(function (f) { return /^image\//.test(f.type); }), docs = fs.filter(function (f) { return /\.(md|markdown|txt|html?)$/i.test(f.name); });
    if (imgs.length) addImages(imgs, at);
    if (docs.length) importFiles(docs);
  });

  /* ================================================================ selection watching */
  var aiRange = null;
  function blockOf(n) { var e = nodeEl(n); var b = e && e.closest("p,h1,h2,h3,li,pre,td,th,blockquote"); return b && ed.contains(b) ? b : null; }
  /* a triple-click selects into the start of the next block: end it at the end of the first */
  function tidyRange(r) {
    var b1 = blockOf(r.startContainer), b2 = blockOf(r.endContainer);
    if (b1 && b2 && b1 !== b2 && !b1.contains(b2) && caretAtStart(b2, (function () { var c = r.cloneRange(); c.collapse(false); return c; })())) r.setEnd(b1, b1.childNodes.length);
    return r;
  }
  function oneBlock(r) { var b1 = blockOf(r.startContainer); return !!b1 && b1 === blockOf(r.endContainer); }
  function captureAiRange() { var r = rangeIn(); aiRange = r && !r.collapsed && r.toString().trim() ? tidyRange(r.cloneRange()) : null; }
  function onSel(fromMouse) {
    paintTools(); paintFootSoon();
    var r = rangeIn();
    if (r) {
      captureAiRange(); if (U.ai) paintScope();
      var cell = cellOf(r.startContainer);
      if (cell && !cell.classList.contains("cur")) tableTools(cell);
      if (!cell && $(".cur", ed)) { $$(".cur", ed).forEach(function (x) { x.classList.remove("cur"); }); pops = pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); }
    }
    if (!mouseDown) { if (r && !r.collapsed) showBubble(); else hideBubble(); }
  }
  var selT = 0;
  document.addEventListener("selectionchange", function () {
    clearTimeout(selT);
    selT = setTimeout(function () { if (document.activeElement === ed || rangeIn()) { onSel(); if (slash) slashCheck(); } }, 60);
  });

  /* ================================================================ find and replace */
  var findEl = $("#find"), F = { q: "", rep: "", cs: false, ms: [], i: 0 };
  var HAS_HL = !!(window.CSS && CSS.highlights && window.Highlight);
  function openFind(replace) {
    if (!cur) return;
    closePops(); hideBubble();
    if (findEl.hidden) {
      findEl.innerHTML = '<input id="f-q" placeholder="Find" aria-label="Find"><span class="cnt" id="f-n"></span>' +
        '<button type="button" class="tb-b" data-f="prev" title="Previous (Shift+Enter)" aria-label="Previous">' + ic("up") + '</button><button type="button" class="tb-b" data-f="next" title="Next (Enter)" aria-label="Next">' + ic("down") + "</button>" +
        '<button type="button" class="tb-b" data-f="case" title="Match case" aria-label="Match case">Aa</button><span class="tb-sep"></span>' +
        '<input id="f-r" placeholder="Replace with" aria-label="Replace with"><button type="button" class="tb-b" data-f="one">Replace</button><button type="button" class="tb-b" data-f="all">All</button>' +
        '<span class="tb-sp" style="flex:1"></span><button type="button" class="tb-b" data-f="close" title="Close (Esc)" aria-label="Close">' + ic("x") + "</button>";
      findEl.hidden = false;
    }
    var q = $("#f-q"), s = sel(), t = rangeIn() && !s.isCollapsed ? s.toString() : "";
    if (t && t.length < 80 && t.indexOf("\n") < 0) q.value = t;
    q.focus(); q.select(); runFind();
    if (replace) $("#f-r").focus();
  }
  function closeFind() { if (findEl.hidden) return; findEl.hidden = true; findEl.innerHTML = ""; if (HAS_HL) { CSS.highlights.delete("nf"); CSS.highlights.delete("nf-cur"); } }
  function runFind(keep) {
    var q = $("#f-q"); if (!q) return;
    F.q = q.value; F.ms = [];
    if (F.q) {
      var nodes = [], starts = [], text = "", w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { nodes.push(w.currentNode); starts.push(text.length); text += w.currentNode.nodeValue; }
      var hay = F.cs ? text : text.toLowerCase(), nd = F.cs ? F.q : F.q.toLowerCase(), at = hay.indexOf(nd);
      var pos = function (p) { var lo = 0, hi = nodes.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (starts[m] <= p) lo = m; else hi = m - 1; } return [nodes[lo], p - starts[lo]]; };
      while (at >= 0 && F.ms.length < 2000) { var a = pos(at), b = pos(at + nd.length); if (b[1] === 0 && b[0] !== a[0]) { var i2 = nodes.indexOf(b[0]) - 1; b = [nodes[i2], nodes[i2].nodeValue.length]; } var r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); F.ms.push(r); at = hay.indexOf(nd, at + Math.max(1, nd.length)); }
    }
    if (!keep) F.i = 0; F.i = Math.min(F.i, Math.max(0, F.ms.length - 1));
    paintFind(true);
  }
  function paintFind(scroll) {
    $("#f-n").textContent = F.q ? (F.ms.length ? (F.i + 1) + " of " + F.ms.length : "No results") : "";
    var cb = $('[data-f="case"]', findEl); if (cb) cb.classList.toggle("on", F.cs);
    if (HAS_HL) {
      CSS.highlights.set("nf", new Highlight(...F.ms));
      if (F.ms[F.i]) CSS.highlights.set("nf-cur", new Highlight(F.ms[F.i])); else CSS.highlights.delete("nf-cur");
    }
    var m = F.ms[F.i];
    if (m && scroll) { var rr = m.getBoundingClientRect(), sr = scroller.getBoundingClientRect(); if (rr.top < sr.top + 70 || rr.bottom > sr.bottom - 30) scroller.scrollTop += rr.top - sr.top - sr.height / 3; }
  }
  function replaceAt(m, rep) { ed.focus(); sel().removeAllRanges(); sel().addRange(m); if (rep) document.execCommand("insertText", false, rep); else document.execCommand("delete", false, null); }
  findEl.addEventListener("input", function (e) { if (e.target.id === "f-q") runFind(); });
  findEl.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeFind(); ed.focus(); return; }
    if (e.key === "Enter" && e.target.id === "f-q") { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    if (e.key === "Enter" && e.target.id === "f-r") { e.preventDefault(); findAct("one"); }
  });
  findEl.addEventListener("click", function (e) { var b = e.target.closest("[data-f]"); if (b) findAct(b.getAttribute("data-f")); });
  function step(d) { if (!F.ms.length) return; F.i = (F.i + d + F.ms.length) % F.ms.length; paintFind(true); }
  function findAct(a) {
    if (a === "next") step(1); if (a === "prev") step(-1);
    if (a === "case") { F.cs = !F.cs; runFind(); }
    if (a === "close") { closeFind(); ed.focus(); }
    var rep = ($("#f-r") || {}).value || "";
    if (a === "one" && F.ms[F.i]) { replaceAt(F.ms[F.i], rep); onEdit(); runFind(true); $("#f-r").focus(); }
    if (a === "all" && F.ms.length) { var n = F.ms.length; for (var i = F.ms.length - 1; i >= 0; i--) replaceAt(F.ms[i], rep); onEdit(); runFind(); toast("Replaced " + plural(n, "match").replace("matchs", "matches")); }
  }

  /* ================================================================ outline */
  var olEl = $("#ol");
  function renderOutline() {
    if (!U.outline || !cur) return;
    var hs = $$("h1,h2,h3", ed).filter(function (h) { return h.textContent.trim(); });
    olEl.innerHTML = hs.length ? hs.map(function (h, i) { return '<li><a href="#" class="l' + h.tagName[1] + '" data-h="' + i + '">' + esc(h.textContent.trim()) + "</a></li>"; }).join("") : '<li class="ol-empty">Headings you add show up here.</li>';
  }
  var outlineSoon = debounce(renderOutline, 400);
  olEl.addEventListener("click", function (e) {
    var a = e.target.closest("[data-h]"); if (!a) return; e.preventDefault();
    var h = $$("h1,h2,h3", ed).filter(function (x) { return x.textContent.trim(); })[+a.getAttribute("data-h")];
    if (h) { scroller.scrollTo({ top: h.offsetTop - 20, behavior: "smooth" }); placeCaret(h, false); }
    if (small()) togglePane("outline", false);
  });
  scroller.addEventListener("scroll", debounce(function () {
    if (!U.outline) return;
    var hs = $$("h1,h2,h3", ed).filter(function (x) { return x.textContent.trim(); }), on = 0, top = scroller.getBoundingClientRect().top + 90;
    hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < top) on = i; });
    $$("a", olEl).forEach(function (a, i) { a.classList.toggle("on", i === on); });
  }, 80));
  function togglePane(which, v) {
    var pane = $("#" + which), btn = which === "ai" ? $("#ai-btn") : $("#ol-btn");
    if (v == null) v = pane.hidden;
    if (v && small()) { var other = which === "ai" ? "outline" : "ai"; if (!$("#" + other).hidden) togglePane(other, false); }
    pane.hidden = !v; btn.setAttribute("aria-pressed", v ? "true" : "false");
    if (which === "ai") { U.ai = v; if (v) { buildAi(); paintScope(); } } else { U.outline = v; if (v) renderOutline(); }
    saveU();
  }
  $("#ol-btn").addEventListener("click", function () { togglePane("outline"); });
  document.addEventListener("click", function (e) { var c = e.target.closest("[data-close]"); if (c) togglePane(c.getAttribute("data-close"), false); });

  /* ================================================================ AI */
  var aiEl = $("#ai"), AI = { busy: false, ctrl: null, out: "", last: null, refs: {} };
  var AI_ACTS = [
    ["fix", "spell", "Fix spelling & grammar"], ["improve", "spark", "Improve writing"], ["format", "wand", "Tidy into study notes"], ["simplify", "smile", "Explain simply"],
    ["shorter", "shorter", "Make shorter"], ["longer", "longer", "Make longer"], ["summary", "summary", "Summarise"], ["keyterms", "book", "Key terms"],
    ["quiz", "quiz", "Practice questions"], ["flashcards", "cards", "Flashcards"], ["table", "table", "Turn into a table"], ["continue", "cont", "Continue writing"]
  ];
  var AI_HINT = { fix: "Corrects mistakes and changes nothing else", improve: "Clearer, smoother sentences, same points", format: "Headings, bullet lists and bold terms", simplify: "Plain words a first-year student gets",
    shorter: "About half as long, keeps the key facts", longer: "More explanation and a short example", summary: "3 to 6 key points to add at the end", keyterms: "Each term with a one-line definition",
    quiz: "Questions with answers to test yourself", flashcards: "A front-and-back table to revise from", table: "Puts the facts in rows and columns", continue: "Writes the next paragraph or two" };
  var AI_NAME = { fix: "Fixed", improve: "Improved", format: "Tidied", simplify: "Simpler", shorter: "Shorter", longer: "Longer", summary: "Summary", keyterms: "Key terms", quiz: "Practice questions", flashcards: "Flashcards", table: "Table", continue: "Next part", translate: "Translation", custom: "Result" };
  var INSERTS = { summary: 1, keyterms: 1, quiz: 1, flashcards: 1, continue: 1 };
  var DIFFS = { fix: 1, improve: 1, shorter: 1, simplify: 1 };
  var LANGS = ["Khmer", "English", "French", "Chinese", "Japanese", "Korean", "Thai", "Vietnamese", "Spanish"], langDD = null;
  var LANG_NATIVE = { Khmer: "ភាសាខ្មែរ", English: "English", French: "Français", Chinese: "中文", Japanese: "日本語", Korean: "한국어", Thai: "ไทย", Vietnamese: "Tiếng Việt", Spanish: "Español" };
  function buildAi() {
    if (aiEl.dataset.built) return; aiEl.dataset.built = 1;
    aiEl.innerHTML = '<div class="pane-h"><span>' + ic("spark") + 'AI assistant</span><button class="ib" type="button" data-close="ai" aria-label="Close AI" title="Close AI (' + MOD + 'J)">' + ic("x") + "</button></div>" +
      '<div class="ai-body"><div class="scope" id="ai-scope"></div><div id="ai-res"></div>' +
      '<div class="ai-lbl">Quick actions</div><div class="ai-acts">' + AI_ACTS.map(function (a) { return '<button type="button" class="ai-a" data-ai="' + a[0] + '" data-tip="' + esc(a[2]) + '" data-hint="' + esc(AI_HINT[a[0]]) + '">' + ic(a[1]) + "<span>" + esc(a[2]) + "</span></button>"; }).join("") + "</div>" +
      '<div class="ai-lbl">Translate</div><div class="ai-tr"><span id="lang-slot"></span><button type="button" class="btn" data-ai="translate" data-tip="Translate" data-hint="Keeps the formatting, numbers and technical terms">' + ic("translate", ' width="15" height="15"') + "Translate</button></div>" +
      '<div class="ai-lbl">Ask anything</div><div class="ai-ask"><textarea id="ai-ask" placeholder="e.g. Add an example for each term, or turn this into a comparison of TCP and UDP" maxlength="600"></textarea><button type="button" class="btn primary" data-ai="custom" data-tip="Ask AI (' + MOD + 'Enter)" data-hint="Does what you typed to the selection or the note">' + ic("send", ' width="15" height="15"') + "Ask AI</button></div>" +
      '<p class="ai-note">AI can get things wrong, so check facts against your lessons. Nothing changes in your note until you press Replace or Insert. Images stay in your browser.</p></div>';
    langDD = Dropdown({ items: LANGS.map(function (l) { return { v: l, l: l, hint: LANG_NATIVE[l] !== l ? LANG_NATIVE[l] : "" }; }), value: "Khmer", label: "Language", tip: "Language", hint: "What to translate the note into", cls: "dd-lang", onChange: function () {} });
    $("#lang-slot").replaceWith(langDD.el);
    aiEl.addEventListener("mousedown", function (e) { if (e.target.closest("button") && !e.target.closest("textarea,.dd")) e.preventDefault(); });
    aiEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ai]"); if (b) return aiRun(b.getAttribute("data-ai"));
      var r = e.target.closest("[data-res]"); if (r) aiResult(r.getAttribute("data-res"));
    });
    aiEl.addEventListener("keydown", function (e) { if (e.target.id === "ai-ask" && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); aiRun("custom"); } });
    aiEl.addEventListener("change", function (e) { if (e.target.id === "ai-diff") paintAiOut(); });
  }
  function paintScope() {
    var s = $("#ai-scope"); if (!s) return;
    if (!cur) { s.innerHTML = "Open a note first."; return; }
    if (aiRange && ed.contains(aiRange.commonAncestorContainer)) { var w = words(aiRange.toString()); s.innerHTML = "Working on <b>the selected text</b> (" + plural(w, "word") + "). Click in the note without selecting to use the whole note."; }
    else s.innerHTML = "Working on <b>the whole note</b> (" + plural(words(ed.innerText || ""), "word") + "). Select some text to work on just that part.";
  }
  function openAi() { if ($("#ai").hidden) togglePane("ai", true); }
  /* images become <img data-ref> placeholders so the AI never gets (or loses) them */
  function forAi(html) {
    AI.refs = {}; var n = 0;
    return html.replace(/<img\b[^>]*>/gi, function (tag) { var k = "i" + (n++); AI.refs[k] = tag; return '<img data-ref="' + k + '">'; });
  }
  function fromAi(html) {
    html = html.replace(/^\s*```(?:html)?\s*/i, "").replace(/\s*```\s*$/i, "");
    html = clean(html);
    return html.replace(/<img data-ref="(i\d+)"[^>]*>/g, function (m, k) { return AI.refs[k] || ""; });
  }
  function rangeHtml(r) { var d = document.createElement("div"); d.appendChild(r.cloneContents()); return d.innerHTML; }
  function aiRun(action, opt) {
    if (!cur) return toast("Open a note first.");
    if (cur.trashed) return toast("Restore this note to use AI on it.");
    opt = opt || {};
    openAi();
    if (AI.ctrl) AI.ctrl.abort();
    var part = !!(aiRange && ed.contains(aiRange.commonAncestorContainer) && action !== "continue");
    var html = part ? rangeHtml(aiRange) : serialize();
    if (!textOf(html) && action !== "continue") return aiError("There's nothing to work on yet. Write something first.");
    var ask = action === "custom" ? ($("#ai-ask").value || "").trim() : "";
    if (action === "custom" && !ask) { $("#ai-ask").focus(); return; }
    var lang = action === "translate" ? (opt.lang || (langDD ? langDD.value : "Khmer")) : "";
    if (opt.lang && langDD) langDD.set(opt.lang);
    AI.last = { action: action, part: part, range: part ? aiRange.cloneRange() : null, orig: textOf(html), ask: ask, lang: lang, opt: opt };
    AI.out = ""; AI.busy = true;
    paintAiBox(); var body = $(".ai-body", aiEl); if (body) body.scrollTop = 0;
    var ctrl = window.AbortController ? new AbortController() : null; AI.ctrl = ctrl;
    fetch("/api/notes-ai", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal, body: JSON.stringify({ action: action, html: forAi(html), ask: ask, lang: lang, title: titleEl.value, part: part }) })
      .then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || (r.status === 404 ? "AI only works on the Study Hub site." : "AI didn't answer (" + r.status + ").")); });
        var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
        var pump = function () {
          return rd.read().then(function (x) {
            if (x.done) return;
            buf += dec.decode(x.value, { stream: true });
            var lines = buf.split("\n"); buf = lines.pop();
            lines.forEach(function (l) {
              if (l.indexOf("data:") !== 0) return;
              try { var j = JSON.parse(l.slice(5)); var c = j.candidates && j.candidates[0]; if (c && c.content && c.content.parts) c.content.parts.forEach(function (p) { if (p.text && !p.thought) AI.out += p.text; }); } catch (e) {}
            });
            paintAiOut();
            return pump();
          });
        };
        return pump();
      })
      .then(function () { if (AI.ctrl !== ctrl) return; AI.busy = false; AI.ctrl = null; if (!AI.out.trim()) return aiError("AI sent back nothing. Try again."); paintAiBox(); })
      .catch(function (e) { if (e && e.name === "AbortError") return; AI.busy = false; AI.ctrl = null; aiError(e && e.message ? e.message : "AI isn't reachable right now."); });
  }
  function aiError(msg) { var r = $("#ai-res"); if (r) r.innerHTML = '<div class="ai-res"><div class="ai-out ai-err">' + esc(msg) + "</div></div>"; AI.busy = false; }
  var RB = {
    insert: '<button type="button" class="btn" data-res="insert" data-tip="Insert below" data-hint="Adds it after your selection, or at the end of the note">Insert below</button>',
    replace: function (scope) { return '<button type="button" class="btn" data-res="replace" data-tip="Replace ' + scope + '" data-hint="Swaps it in. ' + MOD + 'Z undoes it">Replace ' + scope + "</button>"; },
    copy: '<button type="button" class="btn" data-res="copy" data-tip="Copy" data-hint="With its formatting, to paste anywhere">Copy</button>',
    retry: '<button type="button" class="btn" data-res="retry" data-tip="Try again" data-hint="Ask for a different version">Try again</button>',
    discard: '<button type="button" class="btn" data-res="discard" data-tip="Discard" data-hint="Throw this result away">Discard</button>'
  };
  function paintAiBox() {
    var r = $("#ai-res"), L = AI.last; if (!r || !L) return;
    var ins = INSERTS[L.action], scope = L.part ? "selection" : "note";
    r.innerHTML = '<div class="ai-res"><div class="ai-res-h"><span>' + esc(AI_NAME[L.action] || "Result") + (AI.busy ? ' <span class="dots"><i></i><i></i><i></i></span>' : "") + "</span>" +
      (DIFFS[L.action] && !AI.busy ? '<label data-tip="Show changes" data-hint="Red was removed, green was added"><input type="checkbox" id="ai-diff"> Show changes</label>' : "") + "</div>" +
      '<div class="ai-out ed" id="ai-out"></div>' +
      (AI.busy ? '<div class="ai-res-f"><button type="button" class="btn" data-res="stop" data-tip="Stop" data-hint="Keep what came so far">Stop</button></div>' :
        '<div class="ai-res-f">' + (ins ? RB.insert.replace('class="btn"', 'class="btn primary"') + RB.replace(scope) : RB.replace(scope).replace('class="btn"', 'class="btn primary"') + RB.insert) + RB.copy + RB.retry + RB.discard + "</div>") + "</div>";
    paintAiOut();
  }
  function paintAiOut() {
    var o = $("#ai-out"); if (!o) return;
    var d = $("#ai-diff");
    if (d && d.checked) { o.innerHTML = diffHtml(AI.last.orig, textOf(fromAi(AI.out))); return; }
    o.innerHTML = fromAi(AI.out) || '<p style="color:var(--muted)">Thinking…</p>';
    if (AI.busy) o.scrollTop = o.scrollHeight;
  }
  function aiResult(a) {
    var L = AI.last; if (!L) return;
    if (a === "stop") { if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false; paintAiBox(); return; }
    if (a === "discard") { $("#ai-res").innerHTML = ""; AI.last = null; return; }
    if (a === "retry") { if (L.part && L.range) aiRange = L.range; aiRun(L.action, L.opt); return; }
    var html = fromAi(AI.out);
    if (a === "copy") {
      var txt = textOf(html);
      if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]).then(function () { toast("Copied"); }, function () { navigator.clipboard.writeText(txt); toast("Copied"); });
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Copied"); });
      return;
    }
    if (!cur || cur.trashed) return;
    snapshot(cur, true, true);
    ed.focus();
    if (a === "replace") {
      var r = L.part && L.range && ed.contains(L.range.startContainer) ? L.range : null;
      if (!r) { r = document.createRange(); r.selectNodeContents(ed); }
      sel().removeAllRanges(); sel().addRange(r);
      if (L.part && oneBlock(r)) html = inlineOf(html);
      document.execCommand("insertHTML", false, html);
      toast(L.part ? "Selection replaced. " + MOD + "Z undoes it." : "Note replaced. " + MOD + "Z undoes it.");
    }
    if (a === "insert") {
      var end = L.part && L.range && ed.contains(L.range.endContainer) ? topBlock(L.range.endContainer) : null;
      var at = document.createRange();
      if (end) at.setStartAfter(end); else at.setStart(ed, ed.childNodes.length);
      at.collapse(true); sel().removeAllRanges(); sel().addRange(at);
      document.execCommand("insertHTML", false, html);
      toast("Added. " + MOD + "Z undoes it.");
    }
    onEdit(); paintFoot(); $("#ai-res").innerHTML = ""; AI.last = null; aiRange = null; paintScope();
  }
  /* the AI often wraps a phrase in <p> or a one-item list: going back into a line, keep just the words */
  function inlineOf(html) {
    var d = document.createElement("div"); d.innerHTML = html;
    var node = d;
    for (;;) {
      var els = [].filter.call(node.childNodes, function (c) { return c.nodeType === 1 || (c.nodeType === 3 && c.nodeValue.trim()); });
      if (els.length !== 1 || els[0].nodeType !== 1 || !/^(P|UL|OL|LI|H1|H2|H3|BLOCKQUOTE|DIV)$/.test(els[0].tagName)) break;
      node = els[0];
    }
    if ([].some.call(node.children, function (c) { return /^(P|UL|OL|LI|H1|H2|H3|BLOCKQUOTE|DIV|TABLE|PRE|HR)$/.test(c.tagName); })) return html;
    return node.innerHTML;
  }
  /* word-level differences between two texts */
  function diffHtml(a, b) {
    var A = a.split(/(\s+)/).filter(Boolean), B = b.split(/(\s+)/).filter(Boolean);
    if (A.length * B.length > 4e6) return "<p>" + esc(b) + "</p><p class='ai-note'>Too long to compare word by word.</p>";
    var n = A.length, m = B.length, W = m + 1, T = new Uint16Array((n + 1) * W);
    for (var i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) T[i * W + j] = A[i] === B[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    var out = "", x = 0, y = 0;
    while (x < n && y < m) {
      if (A[x] === B[y]) { out += esc(A[x]); x++; y++; }
      else if (T[(x + 1) * W + y] >= T[x * W + y + 1]) { if (/\S/.test(A[x])) out += "<del>" + esc(A[x]) + "</del>"; else out += esc(A[x]); x++; }
      else { if (/\S/.test(B[y])) out += "<ins>" + esc(B[y]) + "</ins>"; else out += esc(B[y]); y++; }
    }
    while (x < n) { out += /\S/.test(A[x]) ? "<del>" + esc(A[x]) + "</del>" : ""; x++; }
    while (y < m) { out += /\S/.test(B[y]) ? "<ins>" + esc(B[y]) + "</ins>" : esc(B[y]); y++; }
    return "<p>" + out.replace(/<\/del>(\s*)<del>/g, "$1").replace(/<\/ins>(\s*)<ins>/g, "$1") + "</p>";
  }
  $("#ai-btn").addEventListener("click", function () { captureAiRange(); togglePane("ai"); });

  /* ================================================================ version history */
  function snapshot(n, force, label) {
    var h = jget(HPFX + n.id, []); if (!Array.isArray(h)) h = [];
    var last = h[0], now = Date.now();
    if (!n.html && !n.title) return;
    if (last && last.html === n.html && last.title === n.title) return;
    if (!force && last && now - last.t < 10 * 60e3) return;
    h.unshift({ t: now, title: n.title, html: n.html, ai: label ? 1 : 0 });
    h = h.slice(0, 20);
    while (h.length > 1 && JSON.stringify(h).length > 1.5e6) h.pop();
    jset(HPFX + n.id, h);
  }
  function showHistory() {
    if (!cur) return; save();
    var h = jget(HPFX + cur.id, []);
    var d = el("dialog", "dlg");
    d.innerHTML = '<div class="dlg-h"><h3>Version history</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' +
      (h.length ? '<div class="hist"><ul>' + h.map(function (v, i) { return '<li><button type="button" data-v="' + i + '"' + (i === 0 ? ' class="on"' : "") + "><b>" + esc(ago(v.t)) + "</b><small>" + esc(fullDate(v.t)) + " · " + plural(words(textOf(v.html)), "word") + (v.ai ? " · before AI" : "") + "</small></button></li>"; }).join("") +
        '</ul><div><div class="pv" id="hv"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button type="button" class="btn primary" data-restore>Restore this version</button></div></div></div>'
        : "<p>No older versions yet. A version is kept when you start editing a note, every 10 minutes while you write, and before AI changes it.</p>") + "</div>";
    document.body.appendChild(d); d.showModal();
    var pick = 0, show = function () { var v = h[pick]; $("#hv", d).innerHTML = '<h2 style="margin:0 0 12px;font-family:var(--f-display);font-weight:var(--dw,400)">' + esc(v.title || "Untitled") + '</h2><div class="ed">' + clean(v.html, true) + "</div>"; $$("[data-v]", d).forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-v") === pick); }); };
    if (h.length) show();
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) d.close();
      var v = e.target.closest("[data-v]"); if (v) { pick = +v.getAttribute("data-v"); show(); }
      if (e.target.closest("[data-restore]")) { snapshot(cur, true); var ver = h[pick]; cur.html = ver.html; cur.title = ver.title; cur.updated = Date.now(); persist(cur); d.close(); openNote(cur.id); toast("Version restored. The one you had is in the history."); }
    });
    d.addEventListener("close", function () { d.remove(); });
  }

  /* ================================================================ export, import, backup */
  function exportAs(kind) {
    if (!cur) return; save();
    var name = slug(cur.title || "note"), title = cur.title || "Untitled";
    if (kind === "md") download(name + ".md", "# " + title + "\n\n" + toMd(ed), "text/markdown");
    if (kind === "txt") download(name + ".txt", title + "\n\n" + (ed.innerText || ""), "text/plain");
    if (kind === "html") download(name + ".html", '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.7 system-ui,sans-serif;color:#111}h1,h2,h3{line-height:1.25}h2{border-bottom:1px solid #ddd;padding-bottom:.2em}pre{background:#f4f4f4;padding:12px 14px;border-radius:6px;overflow:auto}code{background:#f4f4f4;padding:.1em .3em;border-radius:4px}blockquote{border-left:3px solid #999;margin:1em 0;padding-left:1em;color:#555}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 9px;text-align:left}th{background:#f4f4f4}img{max-width:100%}ul.checklist{list-style:none;padding-left:.2em}ul.checklist li::before{content:"☐ "}ul.checklist li[data-checked=true]::before{content:"☑ "}.callout{border:1px solid #cfd8e3;background:#f3f7fb;border-radius:6px;padding:10px 14px;margin:1em 0}</style></head><body><h1>' + esc(title) + "</h1>" + serialize() + "</body></html>", "text/html");
    if (kind === "pdf") { setTimeout(function () { window.print(); }, 50); }
    if (kind === "copy") { var md = "# " + title + "\n\n" + toMd(ed); (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject()).then(function () { toast("Copied as Markdown"); }, function () { toast("Couldn't copy"); }); }
  }
  function importFiles(files) {
    var list = [].slice.call(files || []); if (!list.length) return;
    var made = 0, lastId = null;
    Promise.all(list.map(function (f) { return f.text().then(function (t) { return { f: f, t: t }; }); })).then(function (rs) {
      rs.forEach(function (x) {
        var html, title = x.f.name.replace(/\.[^.]+$/, "");
        if (/\.html?$/i.test(x.f.name)) { var tm = x.t.match(/<title>([^<]*)<\/title>/i); if (tm) title = tm[1]; var bm = x.t.match(/<body[^>]*>([\s\S]*)<\/body>/i); html = clean(bm ? bm[1] : x.t); }
        else { var md = x.t, h1 = md.match(/^\s*#\s+(.+)\n/); if (h1) { title = h1[1].trim(); md = md.replace(/^\s*#\s+.+\n/, ""); } html = clean(mdToHtml(md, /\.txt$/i.test(x.f.name))); }
        var hd = document.createElement("div"); hd.innerHTML = html; var h1e = hd.firstElementChild; if (h1e && h1e.tagName === "H1" && h1e.textContent.trim() === title.trim()) { h1e.remove(); html = hd.innerHTML; }
        var now = Date.now(), n = { id: uid(), title: title.slice(0, 200), html: html, subject: U.folder.indexOf("s:") === 0 ? U.folder.slice(2) : "", tags: [], pinned: false, created: now, updated: now, trashed: 0 };
        N[n.id] = n; if (persist(n)) { made++; lastId = n.id; }
      });
      if (lastId) openNote(lastId);
      toast("Imported " + plural(made, "note"));
    });
  }
  $("#file-imp").addEventListener("change", function (e) { importFiles(e.target.files); e.target.value = ""; });
  $("#backup-btn").addEventListener("click", function () {
    save();
    var all = Object.keys(N).map(function (k) { return N[k]; });
    download("study-hub-notes-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify({ app: "study-hub-notes", v: 1, saved: Date.now(), notes: all }, null, 1), "application/json");
    toast("Backup downloaded: " + plural(all.length, "note"));
  });
  $("#restore-btn").addEventListener("click", function () { $("#file-bak").click(); });
  $("#file-bak").addEventListener("change", function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f) return;
    f.text().then(function (t) {
      var j; try { j = JSON.parse(t); } catch (x) { return toast("That isn't a notes backup file."); }
      if (!j || j.app !== "study-hub-notes" || !Array.isArray(j.notes)) return toast("That isn't a notes backup file.");
      var added = 0, kept = 0;
      j.notes.forEach(function (n) {
        if (!validNote(n) || !/^[\w-]{4,40}$/.test(n.id)) return;
        n.html = clean(String(n.html || ""), true); n.title = String(n.title || "").slice(0, 300); n.tags = Array.isArray(n.tags) ? n.tags.map(String).slice(0, 12) : [];
        if (N[n.id] && N[n.id].updated >= (+n.updated || 0)) { kept++; return; }
        N[n.id] = n; persist(n); added++;
      });
      renderSide(); toast("Restored " + plural(added, "note") + (kept ? " (" + kept + " newer here kept)" : ""));
    });
  });

  /* ================================================================ more menu, templates, shortcuts */
  $("#more-btn").addEventListener("click", function (e) {
    var b = e.currentTarget;
    if (!cur) return menuAt(b, [["upload", "Import Markdown or text files", function () { $("#file-imp").click(); }], ["download", "Download a backup of all notes", function () { $("#backup-btn").click(); }], ["keys", "Keyboard shortcuts", showKeys]], { right: true });
    menuAt(b, [
      ["pin", cur.pinned ? "Unpin" : "Pin to top", function () { cur.pinned = !cur.pinned; persist(cur); renderSide(); paintMeta(); }],
      ["copy", "Duplicate", duplicate],
      ["history", "Version history", showHistory],
      ["search", "Find and replace", function () { openFind(true); }, MOD + "F"],
      null, "Export",
      ["download", "Markdown (.md)", function () { exportAs("md"); }],
      ["download", "Web page (.html)", function () { exportAs("html"); }],
      ["download", "Plain text (.txt)", function () { exportAs("txt"); }],
      ["print", "Print or save as PDF", function () { exportAs("pdf"); }, MOD + "P"],
      ["copy", "Copy as Markdown", function () { exportAs("copy"); }],
      ["upload", "Import files", function () { $("#file-imp").click(); }],
      null,
      ["wide", U.wide ? "Narrow page" : "Full width page", function () { U.wide = !U.wide; saveU(); applyEdPrefs(); paintFoot(); }],
      ["focus", app.classList.contains("focus") ? "Leave focus mode" : "Focus mode", toggleFocus, MAC ? "⇧⌘." : "Ctrl+Shift+."],
      ["keys", "Keyboard shortcuts", showKeys, MOD + "/"],
      null,
      ["trash", "Move to trash", function () { trashNote(cur.id); }]
    ], { right: true });
  });
  function toggleFocus() { app.classList.toggle("focus"); toast(app.classList.contains("focus") ? "Focus mode. Press Esc to leave." : "Focus mode off"); }
  $("#tpl-btn").addEventListener("click", function (e) { menuAt(e.currentTarget, ["New from a template"].concat(TPL.map(function (t) { return [t.icon, t.n, function () { newNote(t.id); }]; }))); });
  $("#new-btn").addEventListener("click", function () { newNote("blank"); });
  function showKeys() {
    var K = [["Bold", MOD + "B"], ["Italic", MOD + "I"], ["Underline", MOD + "U"], ["Strike through", MOD + "Shift+X"], ["Inline code", MOD + "E"], ["Link", MOD + "K"], ["Highlight", MOD + "Shift+H"],
      ["Heading 1, 2, 3", MOD + (MAC ? "⌥" : "Alt+") + "1 / 2 / 3"], ["Text", MOD + (MAC ? "⌥" : "Alt+") + "0"], ["Bullet list", MOD + "Shift+8"], ["Numbered list", MOD + "Shift+7"], ["Checklist", MOD + "Shift+9"],
      ["Indent / outdent in lists", "Tab / Shift+Tab"], ["Next table cell", "Tab"], ["Undo / redo", MOD + "Z / " + (MAC ? "⇧⌘Z" : "Ctrl+Y")], ["Find and replace", MOD + "F"], ["AI assistant", MOD + "J"], ["New note", "Alt+N"],
      ["Show or hide the list", MOD + "\\"], ["Focus mode", MOD + "Shift+."], ["Blocks menu", "/"], ["Heading", "# then space"], ["Bullet list", "- then space"], ["Numbered list", "1. then space"], ["Checklist", "[] then space"],
      ["Quote", "> then space"], ["Code block", "```"], ["Divider", "--- then Enter"], ["Bold / italic", "**text** / _text_"], ["Code / highlight", "`text` / ==text=="]];
    var d = el("dialog", "dlg");
    d.innerHTML = '<div class="dlg-h"><h3>Keyboard shortcuts</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b"><div class="keys">' + K.map(function (k) { return "<div><span>" + esc(k[0]) + "</span><kbd>" + esc(k[1]) + "</kbd></div>"; }).join("") + "</div></div>";
    document.body.appendChild(d); d.showModal();
    d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-x]")) d.close(); });
    d.addEventListener("close", function () { d.remove(); });
  }

  /* ================================================================ app-wide keys and layout */
  document.addEventListener("keydown", function (e) {
    var mod = e.metaKey || e.ctrlKey, lk = (e.key || "").toLowerCase();
    if (e.key === "Escape" && pops.length && !slash) {
      var top = pops[pops.length - 1], anc = top._anchor;
      if (top === bubble) hideBubble(); else { toggleOff(anc) || closePops(); if (anc && anc.focus && !anc.closest(".ed")) anc.focus({ preventScroll: true }); }
      e.preventDefault(); return;
    }
    if (mod && lk === "f" && !e.shiftKey && cur) { e.preventDefault(); openFind(); return; }
    if (mod && lk === "h" && !e.shiftKey && !MAC && cur) { e.preventDefault(); openFind(true); return; }
    if (mod && lk === "j") { e.preventDefault(); captureAiRange(); togglePane("ai"); return; }
    if (mod && lk === "s") { e.preventDefault(); dirty = true; save(); toast("Saved"); return; }
    if (mod && e.key === "\\") { e.preventDefault(); toggleSide(); return; }
    if (mod && e.key === "/") { e.preventDefault(); showKeys(); return; }
    if (mod && e.shiftKey && (e.key === "." || e.key === ">")) { e.preventDefault(); toggleFocus(); return; }
    if (e.altKey && !mod && e.code === "KeyN") { e.preventDefault(); newNote("blank"); return; }
    if (e.key === "Escape") { if (app.classList.contains("focus") && !pops.length && !slash) { app.classList.remove("focus"); return; } if (small() && app.classList.contains("side-open")) app.classList.remove("side-open"); }
  });
  function toggleSide() {
    if (small()) { app.classList.toggle("side-open"); return; }
    U.side = !U.side; app.classList.toggle("no-side", !U.side); saveU();
  }
  $("#side-btn").addEventListener("click", toggleSide);
  $("#scrim").addEventListener("click", function () { app.classList.remove("side-open"); });
  window.addEventListener("beforeunload", function () { save(); if (cur && isBlank(cur)) dropNote(cur.id); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) save(); });
  /* another tab changed notes */
  window.addEventListener("storage", function (e) {
    if (!e.key || e.key.indexOf(PFX) !== 0) return;
    var id = e.key.slice(PFX.length);
    if (e.newValue === null) { delete N[id]; if (cur && cur.id === id) { cur = null; pickNext(); } renderSide(); return; }
    var n = null; try { n = JSON.parse(e.newValue); } catch (x) {}
    if (!validNote(n)) return;
    N[id] = n; renderSide();
    if (cur && cur.id === id && !dirty && document.activeElement !== ed && document.activeElement !== titleEl) openNote(id);
  });
  /* once a minute: keep "edited 3 min ago" honest */
  setInterval(function () { if (!document.hidden && !pops.length) { renderList(); paintMeta(); } }, 60e3);

  /* ================================================================ start */
  mountSort();
  if (MAC) $$("[title],[data-tip]").forEach(function (e) { ["title", "data-tip"].forEach(function (k) { var v = e.getAttribute(k); if (v) e.setAttribute(k, v.replace(/Ctrl\+/g, "⌘").replace(/Alt\+/g, "⌥")); }); });
  setTimeout(function () {
    var lb = $("#look-btn"); if (lb) { lb.setAttribute("data-tip", "Theme"); lb.setAttribute("data-hint", "15 looks. Dark mode is the switch at the bottom of the list"); }
    var ab = $(".acct-btn"); if (ab) { ab.setAttribute("data-tip", "Account"); ab.setAttribute("data-hint", "Signed in, your notes follow you to every device"); }
  }, 0);
  loadAll();
  Object.keys(N).forEach(function (id) { if (isBlank(N[id]) && Date.now() - N[id].updated > 60e3) dropNote(id); });
  app.classList.toggle("no-side", !U.side && !small());
  if (U.outline) togglePane("outline", true);
  if (U.ai && !small()) togglePane("ai", true); else U.ai = false;
  var params = new URLSearchParams(location.search), want = params.get("subject"), wantNote = params.get("note");
  if (want != null && SUBJ.some(function (s) { return s.id === want; })) {
    U.folder = "s:" + want; U.tag = "";
    var mine = Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) { return !n.trashed && (n.subject || "") === want; }).sort(function (a, b) { return b.updated - a.updated; });
    if (mine.length) openNote(mine[0].id); else newNote("blank", { subject: want });
    history.replaceState(null, "", location.pathname);
  } else if (wantNote && N[wantNote]) { openNote(wantNote); history.replaceState(null, "", location.pathname); }
  else if (U.sel && N[U.sel] && inFolder(N[U.sel], U.folder)) openNote(U.sel);
  else { var first = filtered()[0]; if (first) openNote(first.id); else showBlank(); }
  paintTools();
  window.StudyHubNotes = { open: openNote, all: function () { return N; } };
})();
