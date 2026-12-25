/* Spacebar: a full note-taking page (notes.html).
   - Each note is one localStorage entry, "hub-note-<id>", so sync.js carries notes to every device when you sign in
     and two devices editing different notes never clash. Old versions: "hub-notehist-<id>" (up to 20 snapshots).
   - The editor is a contenteditable page using the browser's own editing commands, so Ctrl+Z works for everything.
     Markdown shortcuts as you type (# , - , 1. , [] , > , ```, **bold**, `code`), a / menu, a bubble bar over a
     selection, checklists, tables, callouts, images (shrunk before saving), links, find and replace, an outline,
     version history, import and export (Markdown, HTML, text, PDF) and a backup file.
   - AI (/api/notes-ai on the hub's server) fixes, rewrites, formats, summarises, quizzes and translates the note or
     the selected part; the result is shown first and only goes in when you press Replace or Insert. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var LS = window.localStorage;
  var app = $("#app"), paper = $("#paper"), scroller = $("#scroller"), titleEl = $("#title"), ed = $("#ed");
  var PFX = "hub-note-", HPFX = "hub-notehist-", DPFX = "hub-deck-", UIK = "hub-notes-ui", FK = "hub-notes-folders", HOMEK = "hub-project-home", GROUPK = "hub-project-folders";
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var MOD = MAC ? "⌘" : "Ctrl+";

  /* ================================================================ icons */
  var I = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    code: '<path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4"/>',
    speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-9 8.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    pin: '<path d="M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10zM12 13.5v7"/>',
    restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    cut: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.2 15.8L19 4M15.8 15.8L5 4"/>',
    pet: '<ellipse cx="7" cy="9" rx="2" ry="2.6"/><ellipse cx="12" cy="6.500" rx="2" ry="2.600"/><ellipse cx="17" cy="9" rx="2" ry="2.600"/><path d="M12 11.500c-3 0-5.500 3-5.500 5.300 0 1.700 1.300 2.700 2.800 2.700 1.100 0 1.700-.5 2.700-.5s1.600.5 2.700.5c1.500 0 2.800-1 2.800-2.700 0-2.300-2.500-5.300-5.500-5.300z"/>'.replace(/\.(\d)00/g, ".$1"), scene: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><circle cx="15.500" cy="9.500" r="1.800"/><path d="M4 16.500l5-5 4 4 2.500-2 4.500 4"/>'.replace(/\.(\d)00/g, ".$1"), present: '<rect x="3.500" y="4" width="17" height="11.500" rx="1.800"/><path d="M12 15.500V20M8 20.500h8M10.500 7.500l4 2.300-4 2.300z"/>'.replace(/\.(\d)00/g, ".$1"), phone: '<rect x="6.500" y="3" width="11" height="18" rx="2.500"/><path d="M11 18h2"/>'.replace(/\.(\d)00/g, ".$1"), wrap: '<path d="M12 3l1.900 4.900L19 9.500l-4.200 3 .7 5.500L12 15l-3.500 3 .7-5.500L5 9.500l5.100-1.600z"/><path d="M4 20.500h16"/>'.replace(/\.(\d)00/g, ".$1"),
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
      music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',  crop: '<path d="M7 2.5V17h14.5M2.5 7H17v14.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', camera: '<path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.6"/>',
    map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="6" r="2"/><circle cx="19.5" cy="6" r="2"/><circle cx="4.5" cy="18" r="2"/><circle cx="19.5" cy="18" r="2"/><path d="M6.2 7.2l3.5 2.8M17.8 7.2L14.3 10M6.2 16.8l3.5-2.8M17.8 16.8L14.3 14"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5M12 3v3"/>', share: '<path d="M12 15V4M8 7.5L12 3.5l4 4"/><path d="M6 11.5H5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 5 20.5h14a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5h-1"/>',
    paste: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 9h6M9 13h6M9 17h3"/>',
    battle: '<path d="M8 4.5h8v5a4 4 0 0 1-8 0zM8 6H4.8c0 3 1.2 4.6 3.4 4.8M16 6h3.2c0 3-1.2 4.6-3.4 4.8M12 13.5V20M8.5 20h7"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 4v16"/>',
    selall: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
    reload: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    fit: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M9 9.5L6.5 12 9 14.5M15 9.5l2.5 2.5-2.5 2.5"/>',
    filters: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
    print: '<path d="M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4.5l3 2"/>',
    vdock: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14.5 5v14"/>', vside: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M13 5v14M15.5 9h3M15.5 12h3"/>', vfloat: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="11.5" y="11" width="7" height="5.5" rx="1"/>',
    diff: '<path d="M7 4v10M2 9h10M14 19h8"/><path d="M17 4l-6 16"/>',
    focus: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    keys: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9"/>',
    dotsv: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2v.1a2 2 0 1 1-4 0V21a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.9l.1-.1A1.7 1.7 0 0 0 3 14h-.1a2 2 0 1 1 0-4H3a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.9-2.8l.1.1A1.7 1.7 0 0 0 10 3v-.1a2 2 0 1 1 4 0V3a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.9l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z"/>',
    sort: '<path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"/>',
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
    chev: '<path d="M9.5 6l6 6-6 6"/>', chevL: '<path d="M14.5 6l-6 6 6 6"/>',
    folderOpen: '<path d="M3.5 18.5V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h7a1.5 1.5 0 0 1 1.5 1.5v1.5"/><path d="M3.5 18.5l2.6-7.3a1.5 1.5 0 0 1 1.4-1h12.4a1 1 0 0 1 .9 1.4l-2.6 6.9H3.5z"/>',
    folderPlus: '<path d="M3.5 18V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/><path d="M12 10.5v6M9 13.5h6"/>',
    collapse: '<path d="M7 4.5l5 4.5 5-4.5M7 19.5l5-4.5 5 4.5"/>', fileplus: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>', 
    file: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/>',
    fimg: '<rect x="4" y="4.5" width="16" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="M20 15.5l-4.5-4.5L6 19.5"/>',
    fvid: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/>',
    faud: '<path d="M9 18V6.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    fdoc: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5M8.5 12.5h7M8.5 16h5"/>',
    f3d: '<path d="M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7z"/><path d="M4.5 7.7L12 12l7.5-4.3M12 12v8.5"/>',
    fsheet: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 15h16M10 4v16"/>',
    fslide: '<rect x="3.5" y="4.5" width="17" height="12" rx="1.5"/><path d="M12 16.5v3.5M8.5 20h7"/>',
    fzip: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M11 5v1.5M12.5 7v1.5M11 9v1.5M12.5 11v1.5M10.5 14h3v3h-3z"/>',
    fcode: '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M10 12l-2 2 2 2M14 12l2 2-2 2"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    chart: '<path d="M4 20h16"/><rect x="5.5" y="11" width="3.4" height="6" rx=".8"/><rect x="10.4" y="5" width="3.4" height="12" rx=".8"/><rect x="15.3" y="8.500" width="3.4" height="8.500" rx=".8"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    spark: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor" stroke="none"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" stroke="none" opacity=".7"/>',
    font: '<path d="M4 19L9.5 5h1L16 19M6.2 14h7.6M18 10v9M15.5 12.5h5"/>',
  };
  Object.assign(I, NoteBar.icons); /* the toolbar's own icons are in note-bar.js, which the share page uses too */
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
    var old = $(".toast:not(.busy)"); if (old) old.remove(); clearTimeout(toastT);
    var t = el("div", "toast"); t.setAttribute("role", "status"); t.appendChild(document.createTextNode(msg));
    if (action) { var b = el("button", "", esc(action)); b.type = "button"; b.addEventListener("click", function () { t.remove(); fn(); }); t.appendChild(b); }
    document.body.appendChild(t); toastT = setTimeout(function () { t.remove(); }, action ? 6000 : 3000);
  }
  /* something that takes a while: a spinner, what it's doing and a bar. b.set(0..1, text), then b.done(text) or b.fail(text) */
  function busy(msg) {
    var old = $(".toast.busy"); if (old) old.remove();
    var t = el("div", "toast busy any", "<i></i><span></span><small></small><u><s></s></u>"), at = Date.now(), over = false; t.setAttribute("role", "status"); $("span", t).textContent = msg; document.body.appendChild(t);
    var end = function (m, action, fn) { if (over) return; over = true; setTimeout(function () { t.remove(); if (m) toast(m, action, fn); }, Math.max(0, 350 - (Date.now() - at))); };
    return { set: function (p, m) { if (over) return; t.classList.toggle("any", p == null); if (p != null) { $("s", t).style.width = Math.round(p * 100) + "%"; $("small", t).textContent = Math.round(p * 100) + "%"; } if (m) $("span", t).textContent = m; }, done: end, fail: end };
  }
  /* gone at once, with a few seconds to take it back: no "are you sure" */
  var dying = null;
  function forever(msg, undo, really) { if (dying) dying(); var on = true, go = function () { if (!on) return; on = false; clearTimeout(tm); if (dying === go) dying = null; really(); }, tm = setTimeout(go, 6200); dying = go; toast(msg, "Undo", function () { if (!on) return; on = false; clearTimeout(tm); if (dying === go) dying = null; undo(); }); }
  addEventListener("pagehide", function () { if (dying) dying(); });
  function download(name, text, type) {
    var b = text instanceof Blob ? text : new Blob([text], { type: type || "text/plain" }), a = el("a"); a.href = URL.createObjectURL(b); a.download = name;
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
    outdent: "Move the list item left", indent: "Move the list item right, under the one above", align: "Click to switch: left, centre, right, justified",
    link: "Link the selected words to a web page", image: "Add a picture (or paste or drop one)", table: "Rows and columns, pick the size",
    callout: "A coloured box for key ideas, warnings and tips", codeblock: "A block that keeps code's spacing", quote: "Set a quote or aside apart",
    hr: "A line across the page", clear: "Remove bold, colours and headings", find: "Find words in this note and replace them",
    list: "Click again to switch between bullets, numbers, a checklist and no list", canvas: "A board to draw on, with shapes, arrows and sticky notes",
    attach: "Pictures, GIFs, videos, 3D models, PDFs, Office files or anything else"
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
    var label = t, key = e.getAttribute("data-key") || (e.closest(".cv") ? e.getAttribute("data-k") || "" : ""), m = t.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    if (!key && m && /⌘|⇧|⌥|Ctrl|Shift|Alt|Tab|Esc|Enter|^[A-Z0-9/\\.]$/.test(m[2])) { label = m[1]; key = m[2]; }
    var hint = "";
    tipEl.innerHTML = "<b>" + esc(label) + "</b>" + (key ? "<kbd>" + esc(key) + "</kbd>" : "") + (hint ? "<small>" + esc(hint) + "</small>" : "");
    tipEl.hidden = false; tipFor = e;
    var r = e.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var y = r.bottom + 8; if (y + h > innerHeight - 6) y = r.top - h - 8;
    var x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 6));
    if (e.closest(".cv-rail") && r.right + w + 16 < innerWidth) { x = r.right + 10; y = r.top + r.height / 2 - h / 2; } /* canvas tools: beside the button */
    tipEl.style.left = x + "px"; tipEl.style.top = Math.max(6, y) + "px";
  }
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    var t = e.target.closest && e.target.closest("[title],[data-tip]");
    if (!t || t === tipFor) return;
    if (t.closest(".ed") && !t.closest(".cv")) return; /* nothing inside the note itself, except a canvas's buttons */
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
    if (!t || (t.closest(".ed") && !t.closest(".cv"))) return;
    var fv = false; try { fv = t.matches(":focus-visible"); } catch (x) {}
    if (fv) { hideTip(); showTip(t); }
  });
  document.addEventListener("focusout", function () { hideTip(); });

  /* ================================================================ sanitising: what a note may contain (note-clean.js, shared with the read-only page) */
  var safeUrl = NoteClean.safeUrl, clean = NoteClean.clean, textOf = NoteClean.textOf;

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
      if (t === "DIV" && c.getAttribute("data-kind") === "yt") { flushInl(); s += "https://www.youtube.com/watch?v=" + c.getAttribute("data-id") + "\n\n"; continue; }
      if (t === "DIV" && c.getAttribute("data-kind") === "diagram") { flushInl(); s += "```mermaid\n" + c.getAttribute("data-src") + "\n```\n\n"; continue; }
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
      if (c.classList.contains("math")) { var dd = c.hasAttribute("data-block") ? "$$" : "$"; s += dd + c.getAttribute("data-tex") + dd; }
      else if (t === "STRONG" || t === "B") s += wrapMd("**", inner());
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
  /* a canvas is a note whose one block is a board: search, links and agents see it as they see any note */
  function boardId(n) { var m = /class="emb" data-kind="board" data-board="([\w-]+)"/.exec(n.html); return m ? m[1] : ""; }
  function validNote(n) { return n && typeof n === "object" && typeof n.id === "string"; }
  function tidyNote(n) {
    n.title = String(n.title || ""); n.html = String(n.html || ""); n.tags = Array.isArray(n.tags) ? n.tags : [];
    n.created = +n.created || Date.now(); n.updated = +n.updated || n.created; n.trashed = +n.trashed || 0; n.subject = n.subject || ""; n.folder = n.folder || ""; return n;
  }
  function loadAll() {
    N = {};
    for (var i = 0; i < LS.length; i++) {
      var k = LS.key(i);
      if (!k || k.indexOf(PFX) !== 0) continue;
      var n = jget(k, null);
      if (!validNote(n)) continue;
      tidyNote(n);
      if (n.kind === "canvas" && !boardId(n)) { var bk = uid(); n.boards = {}; n.boards[bk] = n.canvas || null; n.html = '<div class="emb" data-kind="board" data-board="' + bk + '"></div>'; delete n.canvas; }
      if (n.boards && typeof n.boards !== "object") n.boards = {};
      N[n.id] = n;
    }
    /* trash keeps notes for 30 days */
    Object.keys(N).forEach(function (id) { if (N[id].trashed && Date.now() - N[id].trashed > 30 * 864e5) { dropNote(id); } });
  }
  function persist(n) {
    if (!jset(PFX + n.id, n)) { toast("Your browser is out of room. Delete some images or old notes, or download a backup."); return false; }
    return true;
  }
  function dropNote(id) { LS.removeItem(PFX + id); LS.removeItem(HPFX + id); LS.removeItem(DPFX + id); if (N[id] && N[id].kind === "lesson") LessonStore.drop(id); delete N[id]; delete txtCache[id]; }
  var txtCache = {};
  function noteText(n) { var c = txtCache[n.id]; if (c && c.u === n.updated && c.h === n.html.length) return c.t; var t = n.kind === "canvas" && n.boards && n.boards[boardId(n)] ? NoteCanvas.textOf(n.boards[boardId(n)]) : textOf(n.html); txtCache[n.id] = { u: n.updated, h: n.html.length, t: t }; return t; }
  function isBlank(n) { if (n && n.kind === "canvas") { var b = (n.boards || {})[boardId(n)]; return !n.title.trim() && !(b && b.items && b.items.length); } return n && n.kind !== "lesson" && !n.title.trim() && !noteText(n) && !/<(img|table|hr)\b|class="emb"/i.test(n.html); }
  function words(t) { return (t.match(/\S+/g) || []).length; }

  /* ================================================================ ui state */
  var U = Object.assign({ folder: "all", tag: "", sort: "edited", sel: null, side: true, wide: false, font: "sans", size: 16.5, outline: false, ai: false, focus: false }, jget(UIK, {}));
  if (typeof U.size !== "number" || U.size < 6 || U.size > 144) U.size = 16.5;
  /* the split view belongs to the tab that last changed it: other tabs saving their own settings leave it alone */
  var layoutMine = false, LAYOUT = ["split", "panes", "splitW"];
  function saveLayout() { layoutMine = true; saveU(); }
  /* this page inside a panel of the split view shows one note, and leaves how the app is set up to the page around it */
  var PANE = window.top !== window.self ? new URLSearchParams(location.search).get("pane") || "" : "", PANE_NEW = PANE && /[?&]fresh=1/.test(location.search); if (PANE) { app.classList.add("pane"); U.side = U.split = U.ai = false; U.panes = []; U.sel = null; }
  function saveU() { if (PANE) return; var o = uiObj(); if (!layoutMine) { var old = jget(UIK, {}); LAYOUT.forEach(function (k) { o[k] = old[k]; }); } jset(UIK, o); }
  function uiObj() { return ({ folder: U.folder, sort: U.sort, sel: U.sel, side: U.side, wide: U.wide, hLine: U.hLine || undefined, font: U.font, size: U.size, ai: U.ai, open: U.open, cwd: U.cwd, proj: U.proj, last: U.last, pinOnly: U.pinOnly, sideW: U.sideW, aiW: U.aiW,
    zoom: U.zoom, recent: U.recent, recentOpen: U.recentOpen, aiView: U.aiView, aiFloat: U.aiFloat, ls: U.ls, lh: U.lh, spell: U.spell, gram: U.gram,
    split: U.split, sideTab: U.sideTab, pinH: U.pinH, splitW: U.splitW, panes: Array.isArray(U.panes) ? U.panes.map(function (p) { return { k: p.k, t: p.t, id: p.id, url: p.url, tabs: p.t === "web" && Array.isArray(p.tabs) && p.tabs.length > 1 ? p.tabs.map(function (x) { return { url: x.url, z: x.z }; }) : undefined, at: p.t === "web" && p.tabs && p.tabs.length > 1 ? p.at : undefined, c: p.c || undefined, p: p.p || undefined, z: p.z || undefined, h: p.h || undefined, text: p.t === "text" ? String(p.text || "").slice(0, 200000) : undefined, name: p.name || undefined, y: p.y || undefined }; }) : undefined }); }
  U.outline = false; if (U.folder !== "trash") U.folder = "all";
  var cur = null, dirty = false, firstEdit = true;
  function small() { return matchMedia("(max-width:900px)").matches; }
  /* spelling and grammar (note-spell.js). On from the start, except on a phone, where the keyboard has its own and the engine is 8 MB */
  var spellOn = function (k) { return PANE ? false : U[k] == null ? !matchMedia("(pointer:coarse)").matches && !(navigator.connection && navigator.connection.saveData) : !!U[k]; };
  var SPELL = window.NoteSpell ? NoteSpell.mount({ ed: ed, toast: toast, on: function () { return { sp: spellOn("spell"), gr: spellOn("gram") }; }, native: function () { return U.spell == null && !spellOn("spell"); }, replace: function (r, x) { stay(function () { replaceAt(r, x); }); }, menu: function (rect, items) { hideBubble(); var p = menuAt(rect, items), h = p && $(".mh", p); if (h && items[0] !== "Spelling") h.classList.add("say"); } }) : null;
  function spellItems() {
    if (!SPELL || !SPELL.can) return []; var one = function (k, icon, name) { return [icon, name, function () { U[k] = !spellOn(k); saveU(); SPELL.set(U[k]); return U[k]; }, "", spellOn(k)]; };
    return [one("spell", "spell", "Spelling"), one("gram", "edit", "Grammar")];
  }

  /* ================================================================ sidebar: the workspace tree (folders in folders, notes, files) */
  var treeEl = $("#tree"), qEl = $("#q");
  function inFolder(n, f) {
    if (f === "trash") return !!n.trashed;
    if (n.trashed) return false;
    if (f === "pinned") return !!n.pinned;
    return true;
  }
  /* folders sync with everything else; a note or file sits in at most one, folders can sit inside folders */
  var FOLDERS = [];
  function loadFolders() {
    var a = jget(FK, []);
    FOLDERS = Array.isArray(a) ? a.filter(function (f) { return f && f.id && typeof f.n === "string"; }) : [];
    FOLDERS.forEach(function (f) { f.parent = f.parent || ""; if (f.parent && !FOLDERS.some(function (x) { return x.id === f.parent; })) f.parent = ""; if (f.parent) delete f.p; });
  }
  function saveFolders() { jset(FK, FOLDERS); }
  function folderById(id) { for (var i = 0; i < FOLDERS.length; i++) if (FOLDERS[i].id === id) return FOLDERS[i]; return null; }
  function folderPath(id) { var out = [], f = folderById(id), guard = 0; while (f && !f.p && guard++ < 50) { out.unshift(f); f = folderById(f.parent); } return out; }
  /* projects (projects.html makes and sorts them): a folder at the top marked p, and everything of one project is inside it. What is in none
     belongs to the first project, "home", which has no folder of its own. The sidebar shows one project at a time, U.proj */
  function root() { var f = folderById(U.proj); return f && f.p ? f.id : ""; }
  function projOf(fid) { var f = folderById(fid), guard = 0; while (f && f.parent && guard++ < 50) f = folderById(f.parent); return f && f.p ? f.id : ""; }
  function here(x) { return projOf(x.folder) === root(); }
  function spot(id) { return id === "home" ? "" : liveFolder(id) || root(); } /* where something goes: the folder asked for, or the top of the open project */
  function projName(id) { var f = folderById(id), h = jget(HOMEK, null); return f ? f.n : (h && h.n) || "My notes"; }
  function toProject(id) { id = id || ""; if (id === root()) { U.proj = id; return; } U.proj = id; U.cwd = id; U.pinOnly = false; qEl.value = ""; }
  function isInside(fid, maybeParent) { var f = folderById(fid), guard = 0; while (f && guard++ < 50) { if (f.id === maybeParent) return true; f = folderById(f.parent); } return false; }
  var F_COLORS = ["#4c6ef5", "#12b886", "#fab005", "#f76707", "#e64980", "#7950f2", "#15aabf", "#82c91e"];
  var fEdit = null; /* { id: "new" or a folder id, parent } while a name is being typed */
  if (!U.open || typeof U.open !== "object") U.open = {};
  function liveFolder(id) { return id && folderById(id) ? id : ""; }
  function moveNode(k, id, to) {
    to = spot(to); var from = k === "folder" ? id : ((k === "note" ? N : FILES)[id] || {}).folder, away = projOf(from) !== projOf(to);
    if (k === "note") { var n = N[id]; if (!n || n.folder === to) return; n.folder = to; persist(n); }
    else if (k === "file") { var fm = FILES[id]; if (!fm || fm.folder === to) return; fm.folder = to; fileMeta(fm); }
    else if (k === "folder") {
      var f = folderById(id); if (!f || f.parent === to || id === to || isInside(to, id)) { if (f && (id === to || isInside(to, id))) toast("A folder can't go inside itself."); return; }
      f.parent = to; saveFolders();
    }
    if (to) U.open[to] = true;
    saveU(); renderSide(); paintFoot();
    var t = folderById(to); toast(away ? "Moved to " + projName(projOf(to)) : t && !t.p ? "Moved to " + t.n : "Moved to the top level");
  }
  function moveToFolder(id, fid) { moveNode("note", id, fid); }
  function noteSort(x, y) {
    if (!!x.pinned !== !!y.pinned) return x.pinned ? -1 : 1;
    if (U.sort === "title") return (x.title || "\uffff").localeCompare(y.title || "\uffff");
    if (U.sort === "created") return y.created - x.created;
    return y.updated - x.updated;
  }
  function filtered() {
    var q = qEl.value.trim().toLowerCase(), qs = q ? q.split(/\s+/) : [];
    return Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) {
      if (!inFolder(n, U.folder === "trash" ? "trash" : U.pinOnly ? "pinned" : "all") || (U.folder !== "trash" && !here(n))) return false;
      if (qs.length) { var hay = (n.title + " " + noteText(n)).toLowerCase(); for (var i = 0; i < qs.length; i++) if (hay.indexOf(qs[i]) < 0) return false; }
      return true;
    }).sort(noteSort);
  }
  function kids(pid) {
    var fo = FOLDERS.filter(function (f) { return f.parent === pid && !f.p; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    var no = Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) { return !n.trashed && liveFolder(n.folder) === pid; }).sort(noteSort);
    var fi = Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return !f.att && !f.trashed && liveFolder(f.folder) === pid; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    return { fo: fo, no: no, fi: fi };
  }
  function countIn(fid) { var k = kids(fid); return k.fo.length + k.no.length + k.fi.length; }
  function pathText(fid) { return folderPath(fid).map(function (f) { return f.n; }).join(" / "); }
  function snippet(n, q) {
    var t = noteText(n);
    if (!q) return esc(t.slice(0, 160));
    var lo = t.toLowerCase(), w = q.toLowerCase().split(/\s+/)[0], at = lo.indexOf(w);
    var start = Math.max(0, at - 50), part = (start ? "…" : "") + t.slice(start, start + 170);
    return esc(part).replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
  }
  function iconOf(n) { return noteIcon(n.kind === "deck" || n.kind === "lesson" ? n.kind : /class="emb" data-kind="board"/.test(n.html)); }
  function noteIcon(board) {
    if (board === "deck") return '<svg class="ni ni-dk" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3.5" width="20" height="13.5" rx="3" class="ni-pg"/><path d="M6.500 8h7M6.500 11.500h4.500" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/><path d="M12 17v2M8 21.200l4-2.600 4 2.600" fill="none" class="ni-ring" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (board === "lesson") return '<svg class="ni ni-ls" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 5.500A3 3 0 0 1 7.500 2.500H20v15H7.500a3 3 0 0 0-3 2.600z" class="ni-pg"/><path d="M4.500 20A2.500 2.500 0 0 0 7 21.500h13v-4H7A2.500 2.500 0 0 0 4.500 20z" fill="#fff" stroke="none" class="ni-pp"/><path d="M9.500 7h6.500M9.500 10.500h4.500" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/></svg>';
    return board
      ? '<svg class="ni ni-cv" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5" class="ni-pg"/><circle cx="9" cy="9.5" r="3" fill="#fff"/><path d="M13 17.5l3.2-6 3.3 6z" fill="#fff" fill-opacity=".85"/><path d="M5.5 17.5c1.6-2.6 3.4-2.6 5 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>'
      : '<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="15.5" height="19" rx="3.4" class="ni-pg"/><path d="M9.5 8h7M9.5 11.5h7M9.5 15h4.2" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><path d="M3.2 7h3.6M3.2 12h3.6M3.2 17h3.6" class="ni-ring" stroke-width="1.9" stroke-linecap="round"/></svg>';
  }
  function noteRow(n, d, q, withPath) {
    var title = n.title.trim(), acts = n.trashed
      ? '<button type="button" data-act="restore" data-tip="Restore">' + ic("restore") + '</button><button type="button" data-act="purge" data-tip="Delete forever">' + ic("x") + "</button>"
      : '<button type="button" data-act="nmenu" aria-label="More" aria-haspopup="menu">' + ic("more") + "</button>";
    var path = withPath && n.folder ? pathText(n.folder) : "";
    return '<div class="tr-row tr-note' + (cur && cur.id === n.id ? " on" : "") + '" role="treeitem" tabindex="-1" data-k="note" data-id="' + n.id + '" style="--d:' + d + '"' + (n.trashed ? "" : ' draggable="true"') + ">" +
      (n.pinned && !n.trashed ? ic("pin", ' class="pin"') : "") +
      '<div class="t' + (title ? "" : " untitled") + '">' + iconOf(n) + (title ? esc(title) : "Untitled") + "</div>" +
      (q && snippet(n, q) ? '<div class="s">' + snippet(n, q) + "</div>" : "") + /* only while searching: the words that match */
      (path ? '<div class="m"><span>' + ic("folder", ' width="11" height="11"') + " " + esc(path) + "</span></div>" : "") +
      '<div class="acts">' + acts + "</div></div>";
  }
  function fileRow(f, d, withPath) {
    var K = fileKind(f.name, f.type);
    return '<div class="tr-row tr-file' + (U.sel === "file:" + f.id ? " on" : "") + '" role="treeitem" tabindex="-1" data-k="file" data-id="' + f.id + '" style="--d:' + d + '"' + (f.trashed ? "" : ' draggable="true"') + ' data-tip="' + esc(f.name) + '" data-hint="' + esc(KIND_NAME[K] + " · " + bytes(f.size) + (withPath && pathText(f.folder) ? " · " + pathText(f.folder) : "")) + '">' +
      fileIcon(K, "fi") + '<span class="nm">' + esc(f.name) + "</span>" +
      '<span class="tr-tools">' + (f.trashed ? '<button type="button" data-act="frestore" aria-label="Restore">' + ic("restore") + '</button><button type="button" data-act="fpurge" aria-label="Delete forever">' + ic("x") + "</button>" : '<button type="button" data-act="fmenu" aria-label="More">' + ic("more") + "</button>") + "</span></div>";
  }
  function editRow(id, parent, d, val) {
    var nf = id === "newfile";
    return '<div class="tr-ed' + (nf || id === "new" ? "" : " ren") + '" style="--d:' + d + '">' + (nf ? ic("fcode") : ic("folder")) + '<input data-fname="' + id + '" data-parent="' + esc(parent) + '" value="' + esc(val || "") + '" placeholder="' + (nf ? "File name, like main.py" : "Folder name") + '" maxlength="' + (nf ? 120 : 60) + '" aria-label="' + (nf ? "File name" : "Folder name") + '" spellcheck="false"></div>';
  }
  function level(pid, d) {
    var k = kids(pid), h = "";
    if (fEdit && (fEdit.id === "new" || fEdit.id === "newfile") && fEdit.parent === pid) h += editRow(fEdit.id, pid, d);
    k.fo.forEach(function (f) {
      if (fEdit && fEdit.id === f.id) { h += editRow(f.id, f.parent, d, f.n); return; }
      var open = !!U.open[f.id], c = countIn(f.id);
      h += '<div class="tr-row tr-fold" role="treeitem" tabindex="-1" aria-expanded="' + open + '" data-k="folder" data-id="' + f.id + '" style="--d:' + d + '" draggable="true">' +
        ic("chev", ' class="chev"') + ic(open ? "folderOpen" : "folder", ' class="fi" style="color:' + f.c + '"') + '<span class="nm">' + esc(f.n) + '</span><span class="ct">' + (c || "") + "</span>" +
        '<span class="tr-tools"><button type="button" data-act="fnote" aria-haspopup="menu" aria-label="New in ' + esc(f.n) + '" data-tip="New here">' + ic("plus") + '</button><button type="button" data-act="folder" aria-label="More for ' + esc(f.n) + '" data-tip="More">' + ic("more") + "</button></span></div>";
      if (open) h += '<div class="tr-kids" role="group" style="--d:' + d + '">' + level(f.id, d + 1) + "</div>";
    });
    k.no.forEach(function (n) { h += noteRow(n, d, ""); });
    k.fi.forEach(function (f) { h += fileRow(f, d); });
    return h;
  }
  /* recently opened notes and files, like VS Code's open editors */
  function addRecent(k) { var r = (U.recent || []).filter(function (x) { return x !== k; }); r.unshift(k); U.recent = r.slice(0, 12); }
  function renderRecent() {
    var box = $("#recent"); if (!box) return;
    var items = (U.recent || []).map(function (k) {
      var id = k.slice(5);
      if (k.indexOf("note:") === 0) { var n = N[id]; return n && !n.trashed && here(n) ? { k: k, on: cur && cur.id === id, icon: iconOf(n), name: n.title.trim() || "Untitled" } : null; }
      var f = FILES[id]; return f && !f.trashed && !f.att && here(f) ? { k: k, on: U.sel === k, icon: fileIcon(fileKind(f.name, f.type), "fi"), name: f.name } : null;
    }).filter(Boolean).slice(0, 6);
    box.hidden = !items.length || U.folder === "trash" || !!qEl.value.trim();
    if (box.hidden) return;
    var open = U.recentOpen !== false;
    box.innerHTML = '<button type="button" class="rc-head" aria-expanded="' + open + '">' + ic("chev", ' class="chev"') + "Recent</button>" +
      (open ? '<div class="rc-list">' + items.map(function (it) { return '<button type="button" class="rc-it' + (it.on ? " on" : "") + '" data-rc="' + it.k + '">' + it.icon + '<span class="nm">' + esc(it.name) + "</span></button>"; }).join("") + "</div>" : "");
  }
  $("#recent").addEventListener("click", function (e) {
    if (e.target.closest(".rc-head")) { U.recentOpen = U.recentOpen === false; saveU(); renderRecent(); return; }
    var it = e.target.closest("[data-rc]"); if (!it) return;
    var k = it.getAttribute("data-rc"), id = k.slice(5);
    if (k.indexOf("note:") === 0) openNote(id); else openFile(id);
    if (small()) app.classList.remove("side-open");
  });
  function renderTreeHead() {
    var th = $("#tree-head");
    if (U.folder === "trash") {
      th.innerHTML = '<span class="th-l"><button type="button" class="th-back" data-th="back">' + ic("chevL", ' width="14" height="14"') + "Notes</button><span>· Trash</span></span>" +
        (trashCount() ? '<button type="button" class="ib" data-th="empty" data-tip="Empty the trash" data-hint="Deletes everything in it for good">' + ic("trash") + "</button>" : "");
      return;
    }
    th.innerHTML = '<span class="th-l">' + (qEl.value.trim() ? "Results" : '<b class="th-p">' + esc(projName(root())) + "</b>") + '</span>' +
      '<button type="button" class="ib" data-th="new" aria-haspopup="menu" aria-label="New note" data-tip="New note" data-hint="Blank or from a template, inside the folder you have open. Drag files from your computer onto the list to add them">' + ic("fileplus") + "</button>" +
      '<button type="button" class="ib" data-th="folder" aria-label="New folder" data-tip="New folder" data-hint="Inside the folder you have open">' + ic("folderPlus") + "</button>" +
      '<span id="sort"></span>';
    mountSort();
  }
  function trashCount() { return Object.keys(N).filter(function (k) { return N[k].trashed; }).length + Object.keys(FILES).filter(function (k) { return FILES[k].trashed && !FILES[k].att; }).length; }
  function renderPinRow() {
    var pr = $("#pin-row"), c = Object.keys(N).filter(function (k) { return N[k].pinned && !N[k].trashed && here(N[k]); }).length;
    if (!c || U.folder === "trash") { pr.hidden = true; if (U.pinOnly && !c) U.pinOnly = false; return; }
    pr.hidden = false;
    pr.innerHTML = '<button type="button" class="pin-tg" aria-pressed="' + !!U.pinOnly + '" data-tip="Only pinned notes" data-hint="Switch on to show just the notes you pinned">' + ic("pin") + 'Pinned <span class="ct">' + c + '</span><span class="sw-tg"></span></button>';
  }
  function renderTree() {
    if (fEdit && treeEl.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; /* don't wipe a name being typed */
    renderTreeHead(); renderPinRow();
    var q = qEl.value.trim(), h = "";
    treeEl.classList.toggle("lv", U.folder !== "trash" && !q && !U.pinOnly); /* folders with arrows, not a flat list of results */
    if (U.folder === "trash") {
      var tn = filtered(), tf = Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return f.trashed && !f.att; });
      h = tn.map(function (n) { return noteRow(n, 0, q); }).join("") + tf.map(function (f) { return fileRow(f, 0); }).join("");
      treeEl.innerHTML = h || '<div class="tr-empty">The trash is empty.<br>Deleted things stay here for 30 days.</div>';
      return;
    }
    if (q || U.pinOnly) {
      var ns = filtered(), lq = q.toLowerCase();
      var fs = q ? Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return !f.att && !f.trashed && here(f) && f.name.toLowerCase().indexOf(lq) >= 0; }) : [];
      var fos = q ? FOLDERS.filter(function (f) { return !f.p && projOf(f.id) === root() && f.n.toLowerCase().indexOf(lq) >= 0; }) : [];
      h = fos.map(function (f) { return '<div class="tr-row tr-fold" role="treeitem" tabindex="-1" data-k="folder" data-id="' + f.id + '" data-jump="1" style="--d:0">' + ic("folder", ' class="fi" style="color:' + f.c + '"') + '<span class="nm">' + esc(pathText(f.id)) + "</span></div>"; }).join("") +
        ns.map(function (n) { return noteRow(n, 0, q, true); }).join("") + fs.map(function (f) { return fileRow(f, 0, true); }).join("");
      treeEl.innerHTML = h || '<div class="tr-empty">' + (q ? "Nothing matches “" + esc(q) + "”." : "No pinned notes.") + "</div>";
      return;
    }
    h = level(root(), 0);
    treeEl.innerHTML = h || '<div class="tr-empty">Nothing here yet.<br><button type="button" data-th="newnote">Write a note</button>, make a <button type="button" data-th="folder">folder</button> or drop files here.</div>';
  }
  function renderSide() { if (PANE) return; HubGuest.paint(); renderTree(); renderRecent(); paneNames(); }
  function finishFolderEdit(inp, keep) {
    var id = inp.getAttribute("data-fname"), parent = spot(inp.getAttribute("data-parent")), name = inp.value.replace(/\s+/g, " ").trim().slice(0, id === "newfile" ? 120 : 60);
    fEdit = null;
    if (id === "newfile") { renderSide(); if (keep && name) createFile(name, parent); return; }
    if (keep && name) {
      if (id === "new") { var f = { id: uid(), n: name, c: F_COLORS[FOLDERS.length % F_COLORS.length], parent: parent }; FOLDERS.push(f); saveFolders(); U.cwd = f.id; if (parent) U.open[parent] = true; saveU(); }
      else { var fo = folderById(id); if (fo) { fo.n = name; saveFolders(); } }
    }
    renderSide(); paintFoot();
  }
  function newFolder(parent, kind) {
    parent = spot(parent == null ? U.cwd : parent);
    if (parent) U.open[parent] = true;
    U.folder = "all"; qEl.value = ""; U.pinOnly = false;
    fEdit = { id: kind || "new", parent: parent }; renderSide();
    var i = $("[data-fname]", treeEl); if (i) { i.focus(); i.scrollIntoView({ block: "nearest" }); }
  }
  /* a file or a note takes its new name right in the list, or in the bar of an open file: Enter keeps it, Esc doesn't */
  function setName(k, id, v) {
    v = v.trim(); if (k === "note") { var n = N[id]; if (!n || v === n.title) return; v = v.slice(0, 300); if (cur && cur.id === id) { titleEl.value = v; onEdit(); save(); } else { n.title = v; n.updated = Date.now(); persist(n); } if (n.kind === "lesson") LessonStudio.rename(id, v); }
    else { var f = FILES[id]; if (!f || !v || v === f.name) return; var was = extOf(f.name); if (was && !/\.[a-z0-9]{1,8}$/i.test(v)) v += "." + was; f.name = v.slice(0, 200); fileMeta(f); if (U.sel === "file:" + id) { var h = $(".fv-head h2"); if (h) h.textContent = f.name; } $$('.emb[data-file="' + id + '"]', ed).forEach(function (x) { x.setAttribute("data-name", f.name); var b = $(".emb-bar b", x); if (b) b.textContent = f.name; }); }
  }
  function nameBox(k, id, host, done) {
    var x = k === "note" ? N[id] : FILES[id], name = k === "note" ? x.title : x.name, i = el("input", "nm-in"), over = false; i.value = name; i.placeholder = k === "note" ? "Untitled" : "File name"; i.maxLength = 200; i.spellcheck = false; i.setAttribute("aria-label", "New name");
    var end = function (keep) { if (over) return; over = true; i.remove(); if (keep) setName(k, id, i.value); done(); };
    i.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); end(true); } if (e.key === "Escape") { e.preventDefault(); end(false); } }); i.addEventListener("blur", function () { end(true); });
    ["click", "dblclick", "pointerdown", "mousedown", "contextmenu"].forEach(function (t) { i.addEventListener(t, function (e) { e.stopPropagation(); }); });
    host.replaceChildren(i); i.focus({ preventScroll: true }); var dot = k === "file" ? name.lastIndexOf(".") : -1; i.setSelectionRange(0, dot > 0 ? dot : name.length);
  }
  function renameHere(k, id) {
    var x = k === "note" ? N[id] : FILES[id]; if (!x || x.trashed) return; var find = function () { return $$(".tr-" + k, treeEl).filter(function (r) { return r.getAttribute("data-id") === id; })[0]; }, r = find(); if (!r || !r.offsetParent) { reveal(k, id); r = find(); } if (!r) return;
    var t = $(k === "note" ? ".t" : ".nm", r), svg = $("svg", t); r.draggable = false; r.classList.add("naming"); r.scrollIntoView({ block: "nearest" }); nameBox(k, id, t, function () { renderSide(); }); if (svg) t.prepend(svg);
  }
  function renameFolder(id) { var f = folderById(id); if (!f) return; fEdit = { id: id, parent: f.parent }; renderSide(); var i = $("[data-fname]", treeEl); if (i) { i.focus(); i.select(); } }
  function deleteFolder(id) {
    var f = folderById(id); if (!f) return;
    var to = f.parent, moved = { fo: [], no: [], fi: [] };
    FOLDERS.forEach(function (x) { if (x.parent === id) { x.parent = to; moved.fo.push(x.id); } });
    Object.keys(N).forEach(function (k) { if (N[k].folder === id) { N[k].folder = to; persist(N[k]); moved.no.push(k); } });
    Object.keys(FILES).forEach(function (k) { if (FILES[k].folder === id) { FILES[k].folder = to; fileMeta(FILES[k]); moved.fi.push(k); } });
    FOLDERS = FOLDERS.filter(function (x) { return x.id !== id; }); saveFolders();
    if (U.cwd === id) U.cwd = to;
    saveU(); renderSide(); paintFoot();
    toast("Folder “" + f.n + "” deleted. What was in it moved up a level.", "Undo", function () {
      FOLDERS.push(f); moved.fo.forEach(function (x) { var g = folderById(x); if (g) g.parent = id; });
      moved.no.forEach(function (k) { if (N[k]) { N[k].folder = id; persist(N[k]); } });
      moved.fi.forEach(function (k) { if (FILES[k]) { FILES[k].folder = id; fileMeta(FILES[k]); } });
      saveFolders(); renderSide();
    });
  }
  /* Tidy, in the sort menu: loose notes into folders by what they say. note-sort.js shows the plan and the sorting, this moves what was left ticked */
  function tidyUp() {
    save();
    NoteSort.open({
      el: el, esc: esc, ic: ic, plural: plural, path: pathText, move: moveSorted, show: openNote, toast: toast, colors: F_COLORS,
      folders: FOLDERS.filter(function (f) { return !f.p && projOf(f.id) === root(); }).map(function (f) { return { id: f.id, name: f.n, parent: f.parent === root() ? "" : f.parent, color: f.c }; }),
      notes: Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) { return !n.trashed && here(n); }).map(function (n) { return { id: n.id, title: n.title, text: noteText(n), folder: spot(n.folder) === root() ? "" : n.folder, html: n.html, deck: n.kind === "deck" }; })
    });
  }
  /* gives back which notes moved, whether the browser ran out of room, and undo() */
  function moveSorted(groups) {
    save();
    var made = [], moved = [], full = false;
    groups.forEach(function (g) {
      var ids = g.notes.filter(function (id) { return N[id] && !N[id].trashed && liveFolder(N[id].folder) === root(); }), to = g.folder;
      if (!ids.length || full || (to && !folderById(to))) return;
      if (!to) {
        var same = FOLDERS.filter(function (f) { return f.parent === root() && !f.p && f.n.toLowerCase() === g.name.toLowerCase(); })[0];
        if (same) to = same.id;
        else { var f = { id: uid(), n: g.name, c: g.color || F_COLORS[FOLDERS.length % F_COLORS.length], parent: root() }; FOLDERS.push(f); made.push(f.id); to = f.id; saveFolders(); }
      }
      ids.forEach(function (id) {
        if (full) return;
        var was = N[id].folder; N[id].folder = to;
        if (persist(N[id])) moved.push({ id: id, was: was, to: to }); else { N[id].folder = was; full = true; }
      });
      folderPath(to).forEach(function (f) { U.open[f.id] = true; });
    });
    var paint = function () { saveU(); renderSide(); paintMeta(); paintCrumb(); paintFoot(); };
    paint();
    return { moved: moved.map(function (m) { return m.id; }), full: full, undo: function () {
      save();
      moved.forEach(function (m) { var n = N[m.id]; if (n && n.folder === m.to) { n.folder = m.was; persist(n); } });
      FOLDERS = FOLDERS.filter(function (f) { var k = kids(f.id); return made.indexOf(f.id) < 0 || k.fo.length + k.no.length + k.fi.length; }); saveFolders();
      paint();
    } };
  }
  function folderMenu(anchor, id) {
    var f = folderById(id); if (!f) return;
    menuAt(anchor, [f.n,
      ["plus", "New note here", function () { newNote("blank", { folder: id }); }],
      ["folderPlus", "New folder inside", function () { newFolder(id); }],
      ["fcode", "New file here", function () { newFolder(id, "newfile"); }],
      ["upload", "Add files here", function () { pickFiles(id); }],
      null,
      ["edit", "Rename", function () { renameFolder(id); }, "F2"],
      ["color", "Colour", function () { f.c = F_COLORS[(F_COLORS.indexOf(f.c) + 1) % F_COLORS.length]; saveFolders(); renderSide(); }],
      f.parent === projOf(id) ? 0 : ["upload", "Move to the top level", function () { moveNode("folder", id, projOf(id) || "home"); }],
      otherProjects(projOf(id)).length ? ["folder", "Move to a project\u2026", function () { menuAt(anchor, ["Move to project"].concat(otherProjects(projOf(id)).map(function (p) { return ["folder", p[1], function () { moveNode("folder", id, p[0]); }]; })), { right: true, focus: true }); }] : 0,
      null,
      ["trash", "Delete folder", function () { deleteFolder(id); }]
    ].filter(function (x) { return x !== 0; }), { right: true });
  }
  function fileMenu(anchor, id) {
    var f = FILES[id]; if (!f) return;
    menuAt(anchor, [f.name,
      ["notes", "Open", function () { openFile(id); }],
      ["split", "Open in split view", function () { openSide("file", id); }],
      ["attach", "Put in the open note", function () { if (!cur) return toast("Open a note first."); embedFile(id); }],
      ["download", "Download", function () { downloadFile(id); }],
      ["edit", "Rename", function () { renameHere("file", id); }, "F2"],
      null,
      ["trash", "Move to trash", function () { trashFile(id); }]
    ], { right: true });
  }
  treeEl.addEventListener("keydown", function (e) {
    var inp = e.target.closest("[data-fname]");
    if (inp) {
      if (e.key === "Enter") { e.preventDefault(); finishFolderEdit(inp, true); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finishFolderEdit(inp, false); }
      return;
    }
    var row = e.target.closest(".tr-row"); if (!row) return;
    var rows = $$(".tr-row", treeEl), i = rows.indexOf(row), k = row.getAttribute("data-k"), id = row.getAttribute("data-id");
    if (e.key === "ArrowDown" && rows[i + 1]) { rows[i + 1].focus(); e.preventDefault(); }
    else if (e.key === "ArrowUp" && rows[i - 1]) { rows[i - 1].focus(); e.preventDefault(); }
    else if (k === "folder" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { U.open[id] = e.key === "ArrowRight"; saveU(); renderSide(); var r2 = $('.tr-row[data-id="' + id + '"]', treeEl); if (r2) r2.focus(); e.preventDefault(); }
    else if (e.key === "Enter") { row.click(); e.preventDefault(); }
    else if (e.key === "F2") { if (k === "folder") renameFolder(id); else renameHere(k, id); e.preventDefault(); }
    else if (e.key === "Delete" && k === "note") trashNote(id);
    else if (e.key === "Delete" && k === "file") trashFile(id);
  });
  treeEl.addEventListener("focusout", function (e) { var inp = e.target.closest("[data-fname]"); if (inp && fEdit) setTimeout(function () { if (fEdit && inp.isConnected) finishFolderEdit(inp, true); }, 0); });
  treeEl.addEventListener("dblclick", function (e) { var o = e.target.closest(".tr-note,.tr-file"); if (o && !e.target.closest(".acts,.tr-tools,input")) { var ox = o.getAttribute("data-k") === "note" ? N[o.getAttribute("data-id")] : FILES[o.getAttribute("data-id")]; if (ox && !ox.trashed) return renameHere(o.getAttribute("data-k"), o.getAttribute("data-id")); } var r = e.target.closest('.tr-fold[data-id]'); if (r && !e.target.closest(".tr-tools") && !r.hasAttribute("data-jump")) renameFolder(r.getAttribute("data-id")); });
  treeEl.addEventListener("contextmenu", function (e) {
    var r = e.target.closest(".tr-row"); if (!r) return;
    var k = r.getAttribute("data-k"), id = r.getAttribute("data-id");
    e.preventDefault();
    var anchor = { getBoundingClientRect: function () { return { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }; } };
    if (k === "folder") folderMenu(r, id);
    else if (k === "file" && !FILES[id].trashed) fileMenu(r, id);
    else if (k === "note" && N[id] && !N[id].trashed) menuAt(r, noteMenuItems(id, r));
    void anchor;
  });
  treeEl.addEventListener("click", function (e) {
    var th = e.target.closest("[data-th]"); if (th) return headAct(th.getAttribute("data-th"));
    var row = e.target.closest(".tr-row");
    if (!row) { if (e.target === treeEl) U.cwd = ""; return; }
    var k = row.getAttribute("data-k"), id = row.getAttribute("data-id"), act = e.target.closest("[data-act]");
    if (act) {
      e.stopPropagation();
      var a = act.getAttribute("data-act");
      if (a === "nmenu") menuAt(act, noteMenuItems(id, act), { right: true });
      if (a === "restore") { N[id].trashed = 0; persist(N[id]); renderSide(); toast("Note restored"); if (cur && cur.id === id) openNote(id); }
      if (a === "purge") purgeNote(id, act);
      if (a === "fnote") newMenu(act, id);
      if (a === "folder") folderMenu(act, id);
      if (a === "fmenu") fileMenu(act, id);
      if (a === "frestore") { FILES[id].trashed = 0; fileMeta(FILES[id]); renderSide(); toast("File restored"); }
      if (a === "fpurge") purgeFile(id, act);
      return;
    }
    if (k === "folder") {
      if (row.hasAttribute("data-jump")) { qEl.value = ""; folderPath(id).forEach(function (f) { U.open[f.id] = true; }); }
      else U.open[id] = !U.open[id];
      U.cwd = id; saveU(); renderSide();
      var r2 = $('.tr-row[data-k="folder"][data-id="' + id + '"]', treeEl); if (r2) r2.focus({ preventScroll: true });
      return;
    }
    if (k === "file") { if (FILES[id] && !FILES[id].trashed) { if (U.sel !== "file:" + id) openFile(id); else if (small()) app.classList.remove("side-open"); } return; }
    if (!cur || cur.id !== id) openNote(id); /* already open: leave it as it is (a double-click renames it) */
    if (small()) app.classList.remove("side-open");
  });
  function headAct(a) {
    if (a === "folder") newFolder();
    if (a === "newnote") newNote("blank");
    if (a === "upload") pickFiles(U.cwd);
    if (a === "collapse") { U.open = {}; saveU(); renderSide(); }
    if (a === "back") { U.folder = "all"; saveU(); renderSide(); }
    if (a === "empty") emptyTrash();
  }
  $("#tree-head").addEventListener("click", function (e) { var b = e.target.closest("[data-th]"); if (!b) return; if (b.getAttribute("data-th") === "new") return newMenu(b); headAct(b.getAttribute("data-th")); });
  $("#pin-row").addEventListener("click", function (e) { if (e.target.closest(".pin-tg")) { U.pinOnly = !U.pinOnly; saveU(); renderSide(); } });
  /* dragging: notes, files and folders onto folders (or the empty space for the top level); files from the computer too */
  var dragNode = null;
  treeEl.addEventListener("dragstart", function (e) {
    var r = e.target.closest(".tr-row[draggable]"); if (!r) return;
    dragNode = { k: r.getAttribute("data-k"), id: r.getAttribute("data-id") };
    e.dataTransfer.setData("text/x-node", JSON.stringify(dragNode));
    if (dragNode.k === "note") e.dataTransfer.setData("text/x-note", dragNode.id);
    e.dataTransfer.effectAllowed = "copyMove";
    r.classList.add("dragging"); app.classList.add("dragging-note");
  });
  treeEl.addEventListener("dragend", function () { dragNode = null; app.classList.remove("dragging-note"); $$(".dragging,.drop-in", treeEl).forEach(function (x) { x.classList.remove("dragging", "drop-in"); }); treeEl.classList.remove("drop-root"); });
  function dropTarget(e) {
    var r = e.target.closest(".tr-row");
    if (r) { var k = r.getAttribute("data-k"), id = r.getAttribute("data-id"); if (k === "folder") return { el: r, to: id }; var p = k === "note" ? (N[id] && N[id].folder) : (FILES[id] && FILES[id].folder); var pr = p && $('.tr-fold[data-id="' + p + '"]', treeEl); return { el: pr || null, to: liveFolder(p) === root() ? "" : liveFolder(p) }; }
    return { el: null, to: "" };
  }
  function dragKinds(e) { var t = [].slice.call(e.dataTransfer.types || []); return { node: t.indexOf("text/x-node") >= 0, files: t.indexOf("Files") >= 0 }; }
  treeEl.addEventListener("dragover", function (e) {
    var dk = dragKinds(e); if ((!dk.node && !dk.files) || U.folder === "trash" || qEl.value.trim()) return;
    e.preventDefault(); e.dataTransfer.dropEffect = dk.files ? "copy" : "move";
    var t = dropTarget(e);
    $$(".drop-in", treeEl).forEach(function (x) { if (x !== t.el) x.classList.remove("drop-in"); });
    if (t.el) t.el.classList.add("drop-in");
    treeEl.classList.toggle("drop-root", !t.to);
  });
  treeEl.addEventListener("dragleave", function (e) { if (!treeEl.contains(e.relatedTarget)) { $$(".drop-in", treeEl).forEach(function (x) { x.classList.remove("drop-in"); }); treeEl.classList.remove("drop-root"); } });
  treeEl.addEventListener("drop", function (e) {
    var dk = dragKinds(e); if (!dk.node && !dk.files) return;
    e.preventDefault();
    var t = dropTarget(e);
    $$(".drop-in", treeEl).forEach(function (x) { x.classList.remove("drop-in"); }); treeEl.classList.remove("drop-root"); app.classList.remove("dragging-note", "dropping-files");
    if (dk.files && e.dataTransfer.files.length) return addFiles(e.dataTransfer.files, t.to);
    var d = null; try { d = JSON.parse(e.dataTransfer.getData("text/x-node")); } catch (x) {}
    if (d) moveNode(d.k, d.id, t.to);
  });
  qEl.addEventListener("input", debounce(renderSide, 120));
  qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") { var f = filtered()[0]; if (f) openNote(f.id); } if (e.key === "Escape") { qEl.value = ""; renderSide(); } });
  var sortDD = null;
  function mountSort() {
    var slot = $("#sort"); if (!slot) return;
    sortDD = Dropdown({ items: [{ v: "edited", l: "Last edited" }, { v: "created", l: "Created" }, { v: "title", l: "Title" },
        { v: "find", l: "Search", icon: "search", cls: "dd-find", run: findHere }, { v: "tidy", l: "Tidy", img: "tidy.svg", cls: "dd-tidy", run: tidyUp }],
      value: U.sort, label: "Sort, search or tidy", tip: "Sort, search or tidy", hint: "Tidy puts loose notes into folders", cls: "dd-sm dd-icon", icon: "dotsv", right: true,
      onChange: function (v) { U.sort = v; saveU(); renderSide(); } });
    slot.replaceWith(sortDD.el);
  }
  /* Search in that menu: the open project's folders, notes and files, and an answer from them (find.js) */
  function findHere() {
    var all = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).filter(function (x) { return !x.trashed && !x.att && here(x); }); }, side = function (x) { var p = folderPath(liveFolder(x.folder)); return p.length ? p[p.length - 1].n : ""; }, name = projName(root());
    var note = function (n) { return { icon: iconOf(n), name: n.title.trim() || "Untitled", side: side(n), go: function () { if (!cur || cur.id !== n.id) openNote(n.id); if (small()) app.classList.remove("side-open"); } }; };
    save(); HubFind.open({ name: name, only: function (id) { return !!N[id] && !N[id].trashed && here(N[id]); }, go: function (s) { if (s.at || !cur || cur.id !== s.id) openNote(s.id, false, s.at ? { at: s.at } : undefined); if (small()) app.classList.remove("side-open"); },
      rows: function (v) {
        var ns = all(N).sort(function (a, b) { return b.updated - a.updated; }), W = v.toLowerCase().split(" "), has = function (t) { t = t.toLowerCase(); return W.every(function (w) { return t.indexOf(w) >= 0; }); }; if (!v) return ns.filter(function (n) { return !isBlank(n); }).slice(0, 6).map(note);
        var top = ns.filter(function (n) { return has(n.title); }), rest = ns.filter(function (n) { return top.indexOf(n) < 0 && has(n.title + " " + noteText(n)); });
        return FOLDERS.filter(function (f) { return !f.p && projOf(f.id) === root() && has(f.n); }).slice(0, 4).map(function (f) { return { icon: ic("folder"), name: f.n, side: "Folder", go: function () { app.classList.remove("no-side"); if (small()) app.classList.add("side-open"); U.folder = "all"; qEl.value = ""; folderPath(f.id).forEach(function (x) { U.open[x.id] = true; }); U.cwd = f.id; saveU(); renderSide(); var e = $('.tr-row[data-k="folder"][data-id="' + f.id + '"]', treeEl); if (e) { e.scrollIntoView({ block: "nearest" }); e.focus(); } } }; })
          .concat(top.concat(rest).slice(0, 8).map(note), all(FILES).filter(function (f) { return has(f.name); }).slice(0, 5).map(function (f) { return { icon: fileIcon(fileKind(f.name, f.type), "fi"), name: f.name, side: side(f) || "File", go: function () { openFile(f.id); if (small()) app.classList.remove("side-open"); } }; }), [{ icon: ic("plus"), name: "New note \u201c" + v + "\u201d", go: function () { newNote("blank", { title: v }); } }]);
      } });
  }
  /* bottom of the sidebar: trash, adding things */
  $("#sf-more").addEventListener("click", function (e) {
    var t = trashCount();
    menuAt(e.currentTarget, [
      ["trash", "Trash" + (t ? " (" + t + ")" : ""), function () { U.folder = "trash"; qEl.value = ""; saveU(); renderSide(); }],
      null,
      ["upload", "Add files", function () { pickFiles(U.cwd); }],
      ["upload", "Import Markdown or text as notes", function () { $("#file-imp").click(); }],
    ], { up: true });
  });
  function emptyTrash() {
    var ns = {}, fs = {}; Object.keys(N).forEach(function (k) { if (N[k].trashed) { ns[k] = N[k]; delete N[k]; } }); Object.keys(FILES).forEach(function (k) { if (FILES[k].trashed && !FILES[k].att) { fs[k] = FILES[k]; delete FILES[k]; } });
    if (cur && !N[cur.id]) { cur = null; pickNext(); } renderSide();
    forever("Trash emptied", function () { Object.assign(N, ns); Object.assign(FILES, fs); renderSide(); }, function () { Object.keys(ns).forEach(function (k) { N[k] = ns[k]; dropNote(k); }); Object.keys(fs).forEach(fileDel); renderSide(); });
  }

  /* ================================================================ resizable sidebar and AI panel */
  function resizer(handle, read, write, min, max, dir, fold) {
    handle.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.classList.add("on"); document.body.classList.add("resizing");
      var x0 = e.clientX, w0 = read();
      var mv = function (ev) {
        var raw = w0 + (ev.clientX - x0) * dir;
        if (fold && raw < min - 70) { write(w0); upF(); holdNoSelect(); fold(); return; } /* dragged well past the smallest size: fold it away */
        handle.classList.toggle("fold", !!fold && raw < min - 20);
        write(clamp(raw, min, max));
      };
      var upF = function () { handle.removeEventListener("pointermove", mv); handle.removeEventListener("pointerup", upF); handle.removeEventListener("pointercancel", upF); handle.classList.remove("on"); handle.classList.remove("fold"); document.body.classList.remove("resizing"); saveU(); };
      handle.addEventListener("pointermove", mv); handle.addEventListener("pointerup", upF); handle.addEventListener("pointercancel", upF);
    });
    handle.addEventListener("dblclick", function () { write(null); saveU(); });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /* after a panel folds mid-drag the mouse is still down: don't let it select the page */
  function holdNoSelect() {
    document.body.classList.add("resizing");
    var stop = function (e) { e.preventDefault(); };
    document.addEventListener("selectstart", stop, true);
    document.addEventListener("pointerup", function () { document.removeEventListener("selectstart", stop, true); document.body.classList.remove("resizing"); var s0 = window.getSelection(); if (s0 && !rangeIn()) s0.removeAllRanges(); }, { once: true, capture: true });
  }
  function applyWidths() {
    if (U.sideW) app.style.setProperty("--side-w", U.sideW + "px"); else app.style.removeProperty("--side-w");
    var a = $("#ai"); if (a) a.style.width = U.aiW ? U.aiW + "px" : "";
  }
  resizer($("#rz-side"), function () { return $("#side").getBoundingClientRect().width; }, function (w) { U.sideW = w; applyWidths(); }, 220, 520, 1, function () { U.side = false; app.classList.add("no-side"); saveU(); toast("Sidebar hidden. Press " + MOD + "\\ to bring it back."); });
  function aiResizer() {
    var a = $("#ai"); if (!a || $(".rz-ai", a)) return;
    var h = el("div", "rz rz-ai"); h.setAttribute("aria-hidden", "true"); a.appendChild(h);
    resizer(h, function () { return a.getBoundingClientRect().width; }, function (w) { U.aiW = w; applyWidths(); }, 300, 720, -1, function () { togglePane("ai", false); });
  }

  /* ================================================================ files (file-store.js: here and in the account), shown in the tree and inside notes */
  var FILES = {};
  function fileGet(id) { return HubFiles.get(id); }
  function fileDel(id) { return HubFiles.del(id); }
  function fileMeta(m) { m.updated = Date.now(); return HubFiles.meta(m.id, m).catch(function () {}); }
  function loadFiles() { return HubFiles.all().then(function (all) { FILES = {}; all.forEach(function (m) { FILES[m.id] = m; }); }).catch(function () { FILES = {}; }); }
  /* something came from another device, or arrived in the account */
  HubFiles.say = function (t, b, fn) { if (!PANE) toast(t, b, fn); };
  HubFiles.on = function () {
    if (!filesReady) return; var was = FILES; loadFiles().then(function () {
      renderSide(); $$('.emb[data-kind="file"]', ed).forEach(function (x) { var id = x.getAttribute("data-file"), a = was[id], b = FILES[id]; if (!!a !== !!b || (a && b && b.away && a.v !== b.v)) { unhydrate(x); x.innerHTML = ""; hydrate(x); } });
      var s = String(U.sel || ""), id = s.indexOf("file:") === 0 && s.slice(5); if (id && was[id] && !FILES[id] && !$("#viewer").hidden) { closeViewer(); pickNext(); }
    });
  };
  var EXT = {
    image: "png jpg jpeg gif webp avif bmp ico svg apng jfif", video: "mp4 webm mov m4v ogv mkv", audio: "mp3 wav ogg oga m4a aac flac opus weba",
    pdf: "pdf", model: "glb gltf obj stl ply fbx 3mf dae usdz", word: "docx", sheet: "xlsx xlsm xlsb xls ods csv tsv numbers", slides: "pptx", zip: "zip",
    md: "md markdown", code: "txt json js mjs cjs ts tsx jsx py java c cpp cc h hpp cs go rs rb php html htm css scss xml yaml yml toml ini cfg conf sh bash zsh sql log tex r m swift kt dart lua pl vue svelte bat ps1 ipynb srt vtt env"
  };
  var EXT_KIND = {}; Object.keys(EXT).forEach(function (k) { EXT[k].split(" ").forEach(function (e) { EXT_KIND[e] = k; }); });
  var KIND_NAME = { image: "Picture", video: "Video", audio: "Audio", pdf: "PDF", model: "3D model", word: "Word document", sheet: "Spreadsheet", slides: "Slides", zip: "Zip archive", md: "Markdown", code: "Text", other: "File" };
  var KIND_COLOR = { image: "#12b886", video: "#e64980", audio: "#f59f00", pdf: "#e03131", model: "#7950f2", word: "#1c7ed6", sheet: "#2f9e44", slides: "#f76707", zip: "#868e96", md: "#15aabf", code: "#15aabf", other: "currentColor" };
  var KIND_ICON = { image: "fimg", video: "fvid", audio: "faud", pdf: "fdoc", model: "f3d", word: "fdoc", sheet: "fsheet", slides: "fslide", zip: "fzip", md: "fcode", code: "fcode", other: "file" };
  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ""); return m ? m[1].toLowerCase() : ""; }
  function fileKind(name, type) {
    var k = EXT_KIND[extOf(name)]; if (k) return k;
    type = type || "";
    if (/^image\//.test(type)) return "image"; if (/^video\//.test(type)) return "video"; if (/^audio\//.test(type)) return "audio";
    if (type === "application/pdf") return "pdf"; if (/^text\//.test(type)) return "code";
    return "other";
  }
  function fileIcon(k, cls) { return ic(KIND_ICON[k] || "file", ' class="' + (cls || "") + '" style="color:' + KIND_COLOR[k] + '"'); }
  function bytes(n) { n = +n || 0; if (n < 1024) return n + " B"; if (n < 1048576) return Math.round(n / 1024) + " KB"; if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB"; return (n / 1073741824).toFixed(1) + " GB"; }
  var askedPersist = false;
  function saveBlob(f, extra) {
    if (!askedPersist && navigator.storage && navigator.storage.persist) { askedPersist = true; navigator.storage.persist().catch(function () {}); }
    var now = Date.now(), rec = Object.assign({ id: uid(), name: (f.name || "file").slice(0, 200), type: f.type || "", size: f.size, folder: "", created: now, updated: now, att: false, trashed: 0 }, extra || {});
    rec.blob = f;
    return HubFiles.put(rec).then(function () { var m = {}; for (var k in rec) if (k !== "blob") m[k] = rec[k]; FILES[rec.id] = m; return m; });
  }
  var MAX_FILE = 1024 * 1048576;
  function addFiles(list, folder) {
    var arr = [].slice.call(list || []), big = arr.filter(function (f) { return f.size > MAX_FILE; });
    arr = arr.filter(function (f) { return f.size <= MAX_FILE; });
    if (big.length) toast(plural(big.length, "file") + " over 1 GB " + (big.length > 1 ? "were" : "was") + " skipped.");
    if (!arr.length || !HubGuest.room("files", arr.length)) return;
    folder = spot(folder); var bz = null, tm = setTimeout(function () { bz = busy(arr.length > 1 ? "Adding " + plural(arr.length, "file") : "Adding " + arr[0].name.slice(0, 40)); }, 250), n = 0;
    Promise.all(arr.map(function (f) { return saveBlob(f, { folder: folder }).then(function (m) { n++; if (bz && arr.length > 1) bz.set(n / arr.length); return m; }); })).finally(function () { clearTimeout(tm); if (bz) bz.done(); }).then(function (ms) {
      if (folder) U.open[folder] = true;
      U.folder = "all"; saveU(); renderSide();
      if (ms.length === 1) openFile(ms[0].id); else toast("Added " + plural(ms.length, "file"));
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  var pickFolder = "";
  function pickFiles(folder) { pickFolder = spot(folder); $("#file-up").click(); }
  $("#file-up").addEventListener("change", function (e) { addFiles(e.target.files, pickFolder); e.target.value = ""; });
  function downloadFile(id) {
    var m = FILES[id]; if (!m) return;
    fileGet(id).then(function (r) { if (!r || !r.blob) return toast(fileAway()); var a = document.createElement("a"); a.href = URL.createObjectURL(r.blob); a.download = m.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); });
  }
  function fileAway() { return (navigator.onLine === false ? "You\u2019re offline, and this file hasn\u2019t been opened on this device yet." : "This file is still only in the browser it was added in. Open Spacebar there and it will come here by itself."); }
  function trashFile(id) {
    var m = FILES[id]; if (!m) return;
    m.trashed = Date.now(); fileMeta(m);
    if (U.sel === "file:" + id) { closeViewer(); pickNext(); }
    renderSide();
    toast("Moved to trash", "Undo", function () { m.trashed = 0; fileMeta(m); renderSide(); });
  }
  function purgeFile(id, btn) {
    var m = FILES[id]; if (!m) return; delete FILES[id]; renderSide(); forever("Deleted for good", function () { FILES[id] = m; renderSide(); }, function () { fileDel(id); if (m.agent) fetch("/api/files", { method: "DELETE", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: id }) }).catch(function () {}); });
  }

  /* render any file into a box. Returns a function that frees what it used */
  /* a friendly card for a file we can't show: what it is, why, and what you can do */
  function fvCard(host, K, m, url, title, msg) {
    var ext = extOf(m.name);
    host.innerHTML = '<div class="fv-card"><div class="fvc-ic">' + fileIcon(K) + (ext ? "<span>" + esc(ext.slice(0, 5).toUpperCase()) + "</span>" : "") + "</div>" +
      "<b>" + esc(title) + "</b><p>" + esc(msg) + "</p>" +
      '<div class="fvc-meta">' + esc(m.name) + " \u00b7 " + bytes(m.size) + "</div>" +
      '<div class="fvc-acts"><a class="fvc-b pri" href="' + url + '" download="' + esc(m.name) + '">' + ic("download") + "Download</a>" +
      (m.att ? "" : '<button type="button" class="fvc-b" data-fvc="reveal">' + ic("folderOpen") + "Show in files</button>") + "</div></div>";
    var rb = host.querySelector('[data-fvc="reveal"]'); if (rb) rb.addEventListener("click", function (e) { e.stopPropagation(); revealFile(m.id); });
  }
  function renderFile(host, m, compact) {
    var dead = false, kills = [];
    var kill = function () { dead = true; kills.forEach(function (f) { try { f(); } catch (e) {} }); kills = []; };
    host.innerHTML = '<div class="fv-load">Opening…</div>';
    if (!m) { host.innerHTML = '<div class="fv-gone">' + fileAway() + "</div>"; return kill; }
    var K = fileKind(m.name, m.type), ext = extOf(m.name);
    fileGet(m.id).then(function (r) {
      if (dead) return;
      if (!r || !r.blob) { host.innerHTML = '<div class="fv-gone">' + fileAway() + "</div>"; return; }
      var blob = r.blob, url = URL.createObjectURL(blob); kills.push(function () { URL.revokeObjectURL(url); });
      var fail = function () { if (dead) return; fvCard(host, K, m, url, "This " + KIND_NAME[K].toLowerCase() + " couldn\u2019t be opened here", "It may be damaged, or made by an app this browser can\u2019t read. You can still download it and open it on your computer."); };
      if (K === "image") host.innerHTML = '<img class="fv-media" src="' + url + '" alt="' + esc(m.name) + '">';
      else if (K === "video") kills.push(HubPlayer.mount(host, { url: url, kind: "video", title: m.name, onError: fail }));
      else if (K === "audio") kills.push(HubPlayer.mount(host, { url: url, kind: "audio", title: m.name, onError: fail }));
      else if (K === "pdf") {
        host.innerHTML = '<div class="fv-pdf"><div class="fv-load">Opening…</div></div>';
        import("./viewers/pdf.js").then(function (v) { if (dead) return; return v.mount($(".fv-pdf", host), blob, { compact: !!compact, name: m.name, onError: fail }).then(function (p) { if (dead) p.destroy(); else kills.push(p.destroy); }); }).catch(fail);
      }
      else if (K === "model") {
        host.innerHTML = '<div class="fv-model"><span class="fv-hint">' + (compact ? "Drag to turn · right-drag to move · open full size to zoom" : "Drag to turn · scroll to zoom · right-drag to move") + "</span></div>";
        var box = host.firstChild;
        Promise.all([import("./viewers/model.js"), blob.arrayBuffer()]).then(function (a) { if (dead) return; return a[0].mount(box, a[1], ext, { wheel: !compact }).then(function (v) { if (dead) return v.destroy(); kills.push(v.destroy); }); }).catch(fail);
      } else if (K === "word") {
        Promise.all([import("./viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].docx(a[1]); }).then(function (h) { if (dead) return; host.innerHTML = '<div class="fv-doc ed">' + clean(h) + "</div>"; }).catch(fail);
      } else if (K === "sheet") {
        Promise.all([import("./viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].sheets(a[1]); }).then(function (sh) {
          if (dead) return;
          var show = function (i) { host.innerHTML = '<div class="fv-sheet">' + (sh.length > 1 ? '<div class="fv-tabs">' + sh.map(function (s, j) { return '<button type="button" data-sheet="' + j + '" class="' + (j === i ? "on" : "") + '">' + esc(s.name) + "</button>"; }).join("") + "</div>" : "") + '<div class="fv-doc">' + clean(sh[i].html) + "</div></div>"; };
          show(0);
          host.addEventListener("click", function (e) { var b = e.target.closest("[data-sheet]"); if (b) show(+b.getAttribute("data-sheet")); });
        }).catch(fail);
      } else if (K === "slides") {
        Promise.all([import("./viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].slides(a[1]); }).then(function (sl) {
          if (dead) return;
          sl.forEach(function (s) { s.images.forEach(function (u) { kills.push(function () { URL.revokeObjectURL(u); }); }); });
          host.innerHTML = '<div class="fv-slides">' + (sl.map(function (s, i) { return '<section class="fv-slide"><h4>Slide ' + (i + 1) + "</h4>" + s.texts.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + (s.images.length ? '<div class="ims">' + s.images.map(function (u) { return '<img src="' + u + '" alt="">'; }).join("") + "</div>" : "") + "</section>"; }).join("") || '<div class="fv-load">No slides found.</div>') + "</div>";
        }).catch(fail);
      } else if (K === "zip") {
        Promise.all([import("./viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].zipList(a[1]); }).then(function (ls) {
          if (dead) return;
          host.innerHTML = '<ul class="fv-zip">' + ls.slice(0, 2000).map(function (f) { return "<li><span>" + esc(f.name) + "</span><small>" + bytes(f.size) + "</small></li>"; }).join("") + "</ul>";
        }).catch(fail);
      } else if (K === "md" || K === "code") {
        blob.slice(0, 2e6).text().then(function (t) {
          if (dead) return;
          if (K === "md") host.innerHTML = '<div class="fv-doc ed">' + clean(mdToHtml(t, true)) + "</div>";
          else if (ext === "csv" || ext === "tsv") host.innerHTML = '<pre class="fv-code"></pre>', host.firstChild.textContent = t;
          else { host.innerHTML = '<pre class="fv-code"></pre>'; host.firstChild.textContent = t + (blob.size > 2e6 ? "\n\n… (only the first 2 MB is shown)" : ""); }
        }).catch(fail);
      } else {
        /* an unknown kind: if it is really text (a .log, .ini, .env…), show the text; otherwise a clear card with what you can do */
        blob.slice(0, 4096).arrayBuffer().then(function (ab) {
          if (dead) return;
          var b = new Uint8Array(ab), bin = 0; for (var i = 0; i < b.length; i++) if (b[i] === 0 || (b[i] < 9) || (b[i] > 13 && b[i] < 32)) bin++;
          if (b.length && bin / b.length < 0.02) return blob.slice(0, 2e6).text().then(function (t) { if (dead) return; host.innerHTML = '<pre class="fv-code"></pre>'; host.firstChild.textContent = t + (blob.size > 2e6 ? "\n\n\u2026 (only the first 2 MB is shown)" : ""); });
          fvCard(host, K, m, url, "No preview for " + (ext ? "." + ext + " files" : "this kind of file"), "It\u2019s saved in your files. Download it to open it with an app on your computer.");
        }).catch(fail);
      }
      if (compact && (K === "word" || K === "md" || K === "code" || K === "zip" || K === "slides")) host.classList.add("fv-clip");
    }).catch(function () { if (!dead) host.innerHTML = '<div class="fv-gone">This file couldn\u2019t be read.</div>'; });
    return kill;
  }

  /* new code or text files, made from the tree */
  var TEXT_TYPE = { json: "application/json", html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", md: "text/markdown", csv: "text/csv", xml: "application/xml", svg: "image/svg+xml" };
  function createFile(name, parent) {
    if (!HubGuest.room("files")) return;
    name = name.replace(/[\\/:*?"<>|]/g, "-");
    if (!/\.[a-z0-9]+$/i.test(name)) name += ".txt";
    var type = TEXT_TYPE[extOf(name)] || "text/plain";
    saveBlob(new Blob([""], { type: type }), { name: name, type: type, folder: parent }).then(function (m) {
      if (parent) U.open[parent] = true;
      U.folder = "all"; saveU(); renderSide(); openFile(m.id);
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  /* Monaco (the VS Code editor), loaded the first time a code file opens */
  var MONACO = "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min", monacoP = null;
  function loadMonaco() {
    if (monacoP) return monacoP;
    monacoP = new Promise(function (ok, no) {
      window.MonacoEnvironment = { getWorkerUrl: function () { return URL.createObjectURL(new Blob(["self.MonacoEnvironment={baseUrl:'" + MONACO + "/'};importScripts('" + MONACO + "/vs/base/worker/workerMain.js');"], { type: "text/javascript" })); } };
      var sc = document.createElement("script"); sc.src = MONACO + "/vs/loader.js";
      sc.onload = function () {
        window.require.config({ paths: { vs: MONACO + "/vs" } });
        window.require(["vs/editor/editor.main"], function () {
          /* the AMD loader's define.amd would make the file viewers' bundled libraries register with it instead of loading */
          if (window.define && window.define.amd) window.define.amd = undefined;
          ok(window.monaco);
        }, no);
      };
      sc.onerror = no; document.head.appendChild(sc);
    });
    monacoP.catch(function () { monacoP = null; });
    return monacoP;
  }
  function darkUi() { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
  /* the code editor wears the page's theme: same background, text and code colours as the notes */
  function hubTheme(M) {
    var p = el("i"); p.style.display = "none"; document.body.appendChild(p); var cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    var hex = function (v) { p.style.color = ""; p.style.color = v; cv.clearRect(0, 0, 1, 1); cv.fillStyle = getComputedStyle(p).color; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return "#" + [d[0], d[1], d[2]].map(function (x) { return x.toString(16).padStart(2, "0"); }).join(""); };
    var c = function (n) { return hex("var(--" + n + ")").slice(1); }, mix = function (a, n, b) { return hex("color-mix(in srgb," + a + " " + n + "%," + b + ")"); }, bg = hex("var(--bg)"), ink = hex("var(--ink)"), acc = "var(--acc)", R = [];
    [["keyword", "hl-kw"], ["tag", "hl-kw"], ["type", "hl-typ"], ["string", "hl-str"], ["attribute.value", "hl-str"], ["number", "hl-num"], ["constant", "hl-num"], ["comment", "hl-com"], ["attribute.name", "hl-fn"], ["key", "hl-fn"], ["function", "hl-fn"], ["predefined", "hl-fn"], ["delimiter", "hl-op"], ["operator", "hl-op"], ["variable", "ink"], ["identifier", "ink"], ["", "ink"]].forEach(function (x) { R.push({ token: x[0], foreground: c(x[1]) }); }); R.push({ token: "comment", foreground: c("hl-com"), fontStyle: "italic" });
    M.editor.defineTheme("hub", { base: darkUi() ? "vs-dark" : "vs", inherit: true, rules: R, colors: { "editor.background": bg, "editor.foreground": ink, "editorLineNumber.foreground": mix("var(--ink)", 34, "var(--bg)"), "editorLineNumber.activeForeground": ink, "editor.lineHighlightBackground": mix("var(--ink)", 5, "var(--bg)"), "editor.lineHighlightBorder": mix("var(--ink)", 5, "var(--bg)"), "editorCursor.foreground": hex(acc), "editor.selectionBackground": mix(acc, 32, "var(--bg)"), "editor.inactiveSelectionBackground": mix(acc, 18, "var(--bg)"), "editorIndentGuide.background1": mix("var(--ink)", 12, "var(--bg)"), "editorIndentGuide.activeBackground1": mix("var(--ink)", 30, "var(--bg)"), "editorGutter.background": bg, "minimap.background": bg, "editorWidget.background": hex("var(--surface-2)"), "editorWidget.border": hex("var(--nb)"), "editorSuggestWidget.background": hex("var(--surface-2)"), "editorSuggestWidget.selectedBackground": mix(acc, 30, "var(--surface-2)"), "editorHoverWidget.background": hex("var(--surface-2)"), "input.background": bg, "input.foreground": ink, "focusBorder": hex(acc), "scrollbarSlider.background": mix("var(--ink)", 20, "var(--bg)") + "99", "scrollbarSlider.hoverBackground": mix("var(--ink)", 34, "var(--bg)") + "aa", "editorOverviewRuler.border": bg, "editorBracketMatch.background": mix(acc, 26, "var(--bg)"), "editorBracketMatch.border": hex(acc), "editorBracketHighlight.foreground1": mix(acc, 70, "var(--ink)"), "editorBracketHighlight.foreground2": hex("var(--hl-typ)"), "editorBracketHighlight.foreground3": hex("var(--hl-num)") } });
    p.remove(); M.editor.setTheme("hub");
  }
  function editFile(host, m, K) {
    var dead = false, mon = null, edr = null, model = null, t0 = 0, pending = null, ob = null;
    host.classList.add("fv-edit");
    host.innerHTML = '<div class="fv-load">Opening…</div>';
    var state = function (t) { var x = $("#viewer .fv-state"); if (x) x.textContent = t; };
    function write(text) {
      return HubFiles.write(m.id, new Blob([text], { type: m.type || "text/plain" })).then(function (r) {
          if (!r) return; var f = FILES[m.id]; if (f) { f.size = r.size; f.updated = r.updated; f.v = r.v; }
          var sz = $('.tr-file[data-id="' + m.id + '"] .sz', treeEl); if (sz) sz.textContent = bytes(r.size);
          var sm = $("#viewer .fv-head small"); if (sm && !dead) sm.textContent = KIND_NAME[K] + " · " + bytes(r.size) + (pathText(m.folder) ? " · " + pathText(m.folder) : "");
          if (!dead) state("Saved");
      }).catch(function () { state("Couldn\u2019t save"); });
    }
    function changed(get) { state("Saving…"); clearTimeout(t0); pending = get; t0 = setTimeout(function () { pending = null; write(get()); }, 600); }
    function flush() { if (pending) { clearTimeout(t0); var g = pending; pending = null; write(g()); } }
    fileGet(m.id).then(function (r) { if (!r || !r.blob) throw 0; return r.blob.text(); }).then(function (text) {
      if (dead) return;
      loadMonaco().then(function (M) {
        if (dead) return;
        mon = M; hubTheme(M); host.innerHTML = '<div class="fv-mon"></div>';
        model = M.editor.createModel(text, undefined, M.Uri.parse("file:///" + m.id + "/" + encodeURIComponent(m.name)));
        edr = M.editor.create(host.firstChild, { model: model, theme: "hub", automaticLayout: true, fontSize: 13.5, fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace', minimap: { enabled: true }, scrollBeyondLastLine: false, wordWrap: K === "md" ? "on" : "off", tabSize: 4, padding: { top: 12 }, smoothScrolling: true });
        edr.onDidChangeModelContent(function () { changed(function () { return model.getValue(); }); });
        edr.addCommand(M.KeyMod.CtrlCmd | M.KeyCode.KeyS, function () { flush(); state("Saved"); });
        ob = new MutationObserver(function () { requestAnimationFrame(function () { if (!dead) hubTheme(M); }); });
        ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });
        edr.focus();
      }).catch(function () {
        if (dead) return;
        host.innerHTML = '<textarea class="fv-ta" spellcheck="false" aria-label="' + esc(m.name) + '"></textarea>';
        var ta = host.firstChild; ta.value = text;
        ta.addEventListener("input", function () { changed(function () { return ta.value; }); });
        ta.addEventListener("keydown", function (e) { if (e.key === "Tab") { e.preventDefault(); document.execCommand("insertText", false, "    "); } });
      });
    }).catch(function () { if (!dead) host.innerHTML = '<div class="fv-gone">' + fileAway() + "</div>"; });
    return function () { flush(); dead = true; if (ob) ob.disconnect(); if (edr) edr.dispose(); if (model) model.dispose(); };
  }

  /* a file opened from the tree fills the page */
  var viewerKill = null, backNote = null;
  function leaveFile() { var b = backNote; closeViewer(); if (b && N[b] && !N[b].trashed) openNote(b); else pickNext(); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && app.classList.contains("file-mode") && !pops.length && !document.fullscreenElement && !document.querySelector("dialog[open],.hp.fs") && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !e.target.closest(".fv-edit")) { e.preventDefault(); leaveFile(); } });
  function closeViewer() {
    if (viewerKill) { viewerKill(); viewerKill = null; }
    var v = $("#viewer"); if (!v.hidden) { v.hidden = true; v.innerHTML = ""; }
    app.classList.remove("file-mode");
  }
  function openFile(id) {
    var m = FILES[id]; if (!m) return; if (cur) backNote = cur.id;
    if (cur) leaveCurrent();
    cur = null; teardownEmbeds(); closeViewer(); closeFind && closeFind();
    addRecent("file:" + id); U.sel = "file:" + id; if (!m.att && !m.trashed) toProject(projOf(m.folder)); lastIn("file:" + id); U.cwd = spot(m.folder); folderPath(m.folder).forEach(function (f) { U.open[f.id] = true; }); saveU();
    $("#blank").hidden = true; app.classList.remove("no-note"); app.classList.add("file-mode");
    var K = fileKind(m.name, m.type), v = $("#viewer");
    v.hidden = false;
    v.innerHTML = '<div class="fv-head">' + fileIcon(K, "fi") + '<h2 data-fv="name" data-tip="Rename">' + esc(m.name) + "</h2><small>" + esc(KIND_NAME[K]) + " · " + bytes(m.size) + (pathText(m.folder) ? " · " + esc(pathText(m.folder)) : "") + (HubFiles.only(m) ? " · " + HubFiles.only(m) : "") + '</small><span class="sp"></span>' +
            '<button type="button" class="ib" data-fv="download" aria-label="Download" data-tip="Download">' + ic("download") + "</button>" +
      '<button type="button" class="ib" data-fv="more" aria-label="More" data-tip="More">' + ic("more") + '</button><button type="button" class="ib" data-fv="close" aria-label="Close" data-tip="Close (Esc)">' + ic("x") + '</button></div><div class="fv-body"></div>';
    var editable = (K === "code" || K === "md") && m.size < 5e6;
    if (editable) {
      $(".fv-head .sp", v).insertAdjacentHTML("afterend", '<span class="fv-state"></span>' + (K === "md" ? '<button type="button" class="btn" data-fv="mdview" data-tip="Preview">' + ic("notes") + "Preview</button>" : ""));
      viewerKill = editFile($(".fv-body", v), m, K);
    } else viewerKill = renderFile($(".fv-body", v), m, false);
    renderSide(); paintStatus();
    if (small()) app.classList.remove("side-open");
  }
  $("#viewer").addEventListener("click", function (e) {
    var b = e.target.closest("[data-fv]"); if (!b) return;
    var id = String(U.sel || "").replace(/^file:/, ""), a = b.getAttribute("data-fv");
    if (a === "close") return leaveFile();
    if (a === "download") downloadFile(id);
    if (a === "more") fileMenu(b, id);
    if (a === "name") { var h2 = b, nm = FILES[id]; if (nm && !nm.trashed) nameBox("file", id, h2, function () { h2.textContent = (FILES[id] || nm).name; renderSide(); }); return; }
    if (a === "mdview") {
      var body = $("#viewer .fv-body"), prev = b.dataset.on === "1";
      if (viewerKill) viewerKill();
      body.className = "fv-body";
      b.dataset.on = prev ? "" : "1"; b.innerHTML = prev ? ic("notes") + "Preview" : ic("edit") + "Edit";
      viewerKill = prev ? editFile(body, FILES[id], "md") : renderFile(body, FILES[id], false);
    }
    if (a === "embed") {
      var notes = Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) { return !n.trashed; }).sort(noteSort).slice(0, 12);
      menuAt(b, ["Put it in"].concat([["plus", "A new note", function () { var n = newNote("blank", { title: FILES[id].name.replace(/\.[^.]+$/, ""), folder: FILES[id].folder }); if (n) setTimeout(function () { if (cur && cur.id === n.id) embedFile(id); }, 0); }]]).concat(notes.map(function (n) { return ["notes", n.title || "Untitled", function () { openNote(n.id); embedFile(id); }]; })), { right: true });
    }
  });

  /* ---------- blocks inside a note: canvases and files ---------- */
  var BOARD_H = 520;
  function embedFile(id) {
    if (!cur || cur.trashed) return;
    if (!rangeIn()) placeCaret(ed, false);
    insertBlockHTML('<div class="emb" data-kind="file" data-file="' + id + '"></div>');
    onEdit();
  }
  function insertBoard() {
    if (!cur || cur.trashed) return;
    if (!rangeIn()) placeCaret(ed, false);
    insertBlockHTML('<div class="emb" data-kind="board" data-board="' + uid() + '" data-h="' + BOARD_H + '"></div>');
    onEdit();
  }
  /* files picked with the paperclip: small pictures go straight into the note, everything else is kept as a file */
  function attachFiles(list, range) {
    if (!cur || cur.trashed) return;
    var arr = [].slice.call(list || []), pics = [], rest = [];
    arr.forEach(function (f) { if (/^image\/(png|jpe?g|webp|avif|bmp)$/.test(f.type) || (f.type === "image/gif" && f.size < 3e6)) pics.push(f); else rest.push(f); });
    if (pics.length) addImages(pics, range);
    if (!rest.length || !HubGuest.room("files", rest.length)) return;
    var noteId = cur.id;
    Promise.all(rest.filter(function (f) { return f.size <= MAX_FILE; }).map(function (f) { return saveBlob(f, { att: true, note: noteId }); })).then(function (ms) {
      if (!cur || cur.id !== noteId) return;
      ed.focus();
      if (range) { sel().removeAllRanges(); sel().addRange(range); } else if (!rangeIn()) placeCaret(ed, false);
      insertBlockHTML(ms.map(function (m) { return '<div class="emb" data-kind="file" data-file="' + m.id + '"></div>'; }).join(""));
      onEdit();
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  $("#file-att").addEventListener("change", function (e) { attachFiles(e.target.files); e.target.value = ""; });
  var EMB_STOP = ["keydown", "keyup", "keypress", "beforeinput", "input", "paste", "cut", "copy", "drop", "dragover", "dragenter", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "selectstart", "focusin"];
  var boardsDirty = false;
  function hydrate(el) {
    if (el._h) return; el._h = true;
    setTimeout(function () { var eb = el.querySelector(":scope > .emb-bar"); if (eb) { eb.draggable = true; eb.classList.add("emb-grab"); if (!eb.getAttribute("data-tip")) eb.setAttribute("data-hint", "Drag to move"); } }, 0);
    el.contentEditable = "false";
    EMB_STOP.forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }); });
    var kind = el.getAttribute("data-kind"), noteId = cur && cur.id;
    var bar = '<span class="sp"></span>';
    var del = '<button type="button" data-emb="del" aria-label="Remove from the note" data-tip="Remove from the note">' + ic("trash") + "</button>";
    if (kind === "board") {
      var bid = el.getAttribute("data-board") || uid(); el.setAttribute("data-board", bid);
      var h = parseInt(el.getAttribute("data-h"), 10) || BOARD_H;
      el.innerHTML = '<div class="emb-bar">' + ic("canvas", ' class="fi"') + "<b>Canvas</b>" + bar + '<button type="button" data-emb="full" aria-label="Open the canvas" data-tip="Open to edit" data-hint="Esc to come back">' + ic("expand", ' class="i-open"') + ic("x", ' class="i-close"') + "</button>" + del + '</div><div class="emb-body" style="--h:' + h + 'px"></div><div class="emb-rz" data-emb="rz" title="Drag to resize"></div>';
      if (!window.NoteCanvas) { $(".emb-body", el).innerHTML = '<div class="fv-gone">The canvas didn\u2019t load. Refresh the page.</div>'; return; }
      var boards = cur ? (cur.boards = cur.boards || {}) : {};
      var inst = window.NoteCanvas.mount($(".emb-body", el), boards[bid] || null, {
        embedded: true, preview: !el.classList.contains("full"), readOnly: !!(cur && cur.trashed), toast: toast, ai: askDiagram, askAi: boxAsk, onPick: boxPick, spell: SPELL && SPELL.box,
        onChange: function (doc) { if (!cur || cur.id !== noteId) return; cur.boards = cur.boards || {}; cur.boards[bid] = doc; boardsDirty = true; onEdit(); }
      });
      el._kill = function () { inst.destroy(); };
      el._inst = inst; sizeBoard(el);
      $(".emb-body", el).addEventListener("click", function () { if (!el.classList.contains("full")) toggleFull(el); });
    } else if (kind === "yt") {
      var yid = el.getAttribute("data-id"); el.innerHTML = '<div class="emb-bar">' + ic("yt", ' class="fi"') + "<b>YouTube</b>" + bar + '<button type="button" data-emb="ytopen" aria-label="Open on YouTube" data-tip="Open on YouTube">' + ic("ext") + "</button>" + (cur && cur.trashed ? "" : del) + '</div><div class="emb-body"></div>';
      $(".emb-body", el).appendChild(HubPlayer.ytFrame(yid, el.getAttribute("data-t")));
    } else if (kind === "diagram") {
      el.innerHTML = '<div class="emb-bar">' + ic("diagram", ' class="fi"') + "<b>Diagram</b>" + bar + (cur && cur.trashed ? "" : '<button type="button" data-emb="dgedit" aria-label="Edit the diagram" data-tip="Edit">' + ic("edit") + "</button>") + del + '</div><div class="emb-body dg"></div>';
      HubDiagram.draw($(".dg", el), el.getAttribute("data-src") || "");
      $(".dg", el).addEventListener("dblclick", function () { if (cur && !cur.trashed) editDiagram(el); });
    } else if (FILES[el.getAttribute("data-file")] && fileKind(FILES[el.getAttribute("data-file")].name, FILES[el.getAttribute("data-file")].type) === "image") {
      var im0 = FILES[el.getAttribute("data-file")], dead = false, url = "";
      el.classList.add("emb-img"); el.setAttribute("data-name", im0.name);
      el.innerHTML = '<div class="emb-body"><div class="ei-wrap">' + (im0.att ? "" : '<button type="button" class="emb-rev" data-emb="reveal" aria-label="Show in files" data-tip="Show in files">' + ic("file") + "</button>") + "</div></div>";
      fileGet(im0.id).then(function (r) {
        if (dead || !r || !r.blob) return;
        url = URL.createObjectURL(r.blob);
        var pic = document.createElement("img"); pic.src = url; pic.alt = im0.name; pic.draggable = true;
        NoteClean.look(pic, el); var pw = parseInt(el.getAttribute("data-pw"), 10), wrap = $(".ei-wrap", el); if (pw) { wrap.style.width = pw + "%"; el.style.setProperty("--pw", pw + "%"); }
        wrap.insertBefore(pic, wrap.firstChild);
      });
      el.addEventListener("click", function (e) { if (e.target.tagName === "IMG") pickImg(e.target); });
      el._kill = function () { dead = true; if (url) URL.revokeObjectURL(url); };
    } else {
      var fid = el.getAttribute("data-file"), m = FILES[fid], K = m ? fileKind(m.name, m.type) : "other";
      el.innerHTML = '<div class="emb-bar">' + fileIcon(K, "fi") + "<b>" + esc(m ? m.name : el.getAttribute("data-name") || "File") + "</b><span>" + (m ? bytes(m.size) : "") + "</span>" + bar +
        (m ? '<button type="button" data-emb="open" aria-label="Open" data-tip="Open full size">' + ic("expand") + '</button><button type="button" data-emb="download" aria-label="Download" data-tip="Download">' + ic("download") + "</button>" : "") + del + '</div><div class="emb-body"></div>';
      if (m) el.setAttribute("data-name", m.name);
      el._kill = renderFile($(".emb-body", el), m, true);
    }
  }
  /* show a file in the files list: open its folders and flash its row, without opening it */
  function revealFile(id) { reveal("file", id); }
  /* shows a folder, note or file in the list on the left and lights it up */
  function reveal(k, id) {
    var x = k === "folder" ? folderById(id) : k === "note" ? N[id] : FILES[id]; if (!x) return;
    if (!x.trashed) toProject(k === "folder" ? projOf(id) : projOf(x.folder));
    folderPath(k === "folder" ? x.parent : x.folder).forEach(function (f) { U.open[f.id] = true; });
    U.folder = "all"; qEl.value = ""; U.pinOnly = false; saveU();
    if (small()) app.classList.add("side-open"); else if (!U.side) toggleSide();
    renderSide();
    var r = $$(".tr-" + (k === "folder" ? "fold" : k), treeEl).filter(function (e) { return e.getAttribute("data-id") === id; })[0];
    if (r) { $$(".flash", treeEl).forEach(function (e) { e.classList.remove("flash"); }); r.scrollIntoView({ block: "nearest", behavior: "smooth" }); void r.offsetWidth; r.classList.add("flash"); setTimeout(function () { r.classList.remove("flash"); }, 1800); }
  }
  /* in the note a canvas is just its drawing, as tall as the drawing needs */
  function sizeBoard(el) {
    if (!el._inst || !el._inst.ratio || el.classList.contains("full")) return;
    var body = $(".emb-body", el), w = body.clientWidth || 640, r = el._inst.ratio();
    body.style.setProperty("--h", (r ? clamp(Math.round(w * r), 140, 760) : 170) + "px");
  }
  function toggleFull(el) {
    var on = !el.classList.contains("full");
    el.classList.toggle("full", on);
    var fb = $('[data-emb="full"]', el); if (fb) { fb.setAttribute("aria-label", on ? "Close" : "Open the canvas"); fb.setAttribute("data-tip", on ? "Close" : "Open to edit"); fb.setAttribute("data-hint", on ? "Esc" : "Esc to come back"); }
    if (!on) boardAi(false);
    if (el._inst && el._inst.preview) { el._inst.preview(!on); if (!on) sizeBoard(el); }
    if (on) { el._esc = function (e) { if (e.key === "Escape" && !(el._inst && el._inst.busy && el._inst.busy())) { toggleFull(el); } }; document.addEventListener("keydown", el._esc, true); }
    else if (el._esc) { document.removeEventListener("keydown", el._esc, true); el._esc = null; }
  }
  function unhydrate(el) { if (el._kill) { try { el._kill(); } catch (e) {} } el._kill = null; el._h = false; if (el._esc) { document.removeEventListener("keydown", el._esc, true); el._esc = null; } }
  function hydrateEmbeds() { $$(".emb", ed).forEach(hydrate); }
  function teardownEmbeds() { closeDeck(); if (embObs) { embObs.disconnect(); embObs = null; } $$(".emb", ed).forEach(unhydrate); }
  var embObs = null;
  function watchEmbeds() {
    if (embObs) embObs.disconnect();
    embObs = new MutationObserver(function (ms) {
      code.refresh(); if (IMG) { IMG.place(); TBL.refresh(); COL.refresh(); }
      ms.forEach(function (m) {
        [].forEach.call(m.addedNodes, function (n) { if (n.nodeType !== 1 || (m.target.closest && m.target.closest(".math"))) return; (n.classList.contains("math") ? [n] : $$(".math", n)).forEach(function (x) { HubMath.draw(x); HubMath.pad(x); }); });
        [].forEach.call(m.addedNodes, function (n) { if (n.nodeType !== 1) return; if (n.classList.contains("emb")) hydrate(n); else $$(".emb", n).forEach(hydrate); });
        [].forEach.call(m.removedNodes, function (n) { if (n.nodeType !== 1) return; var list = n.classList.contains("emb") ? [n] : $$(".emb", n); list.forEach(function (x) { setTimeout(function () { if (!x.isConnected) unhydrate(x); }, 0); }); });
      });
    });
    embObs.observe(ed, { childList: true, subtree: true, characterData: true });
  }
  /* buttons and the resize handle on a block */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-emb]"); if (!b || b.getAttribute("data-emb") === "rz") return;
    var el = b.closest(".emb"); if (!el || !ed.contains(el)) return;
    var a = b.getAttribute("data-emb");
    if (a === "full") toggleFull(el);
    if (a === "dgedit") editDiagram(el);
    if (a === "ytopen") window.open("https://www.youtube.com/watch?v=" + el.getAttribute("data-id"), "_blank", "noopener");
    if (a === "open") openFile(el.getAttribute("data-file"));
    if (a === "reveal") revealFile(el.getAttribute("data-file"));
    if (a === "download") downloadFile(el.getAttribute("data-file"));
    if (a === "del") {
      var parent = el.parentNode, next = el.nextSibling;
      if (el.classList.contains("full")) toggleFull(el);
      el.remove(); onEdit();
      toast("Removed from the note", "Undo", function () { if (parent.isConnected) { parent.insertBefore(el, next && next.parentNode === parent ? next : null); onEdit(); } });
    }
  }, true);
  document.addEventListener("pointerdown", function (e) {
    var hnd = e.target.closest && e.target.closest('[data-emb="rz"]'); if (!hnd) return;
    var el = hnd.closest(".emb"), body = $(".emb-body", el); if (!body) return;
    e.preventDefault(); hnd.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
    var y0 = e.clientY, h0 = body.getBoundingClientRect().height;
    var mv = function (ev) { var h = clamp(Math.round(h0 + ev.clientY - y0), 280, 1400); body.style.setProperty("--h", h + "px"); el.setAttribute("data-h", h); };
    var upF = function () { hnd.removeEventListener("pointermove", mv); hnd.removeEventListener("pointerup", upF); document.body.classList.remove("resizing"); onEdit(); };
    hnd.addEventListener("pointermove", mv); hnd.addEventListener("pointerup", upF);
  }, true);

  /* ================================================================ notes: create, open, save, trash */
  var TPL = [
    { id: "blank", g: "Start", n: "Note", d: "An empty page", icon: "notes", html: "" },
    { id: "canvas", g: "Start", n: "Canvas", d: "One big space to draw in", icon: "canvas", title: "", html: '<div class="emb" data-kind="board" data-board="NEW"></div>' },
    { id: "lesson", g: "Start", n: "Lesson", d: "Chapters, demos and quizzes", icon: "book", html: "" },
    { id: "deck", g: "Start", n: "Presentation", d: "Slides, from a blank page", icon: "present", html: "" },
    { id: "lecture", g: "Class", n: "Lecture notes", d: "Ideas, terms, summary", icon: "book", title: "Lecture notes",
      html: '<h2>Key ideas</h2><ul><li><br></li></ul><h2>Terms</h2><ul><li><strong>Term</strong>: what it means</li></ul><h2>Examples</h2><p><br></p><div class="callout" data-kind="q"><p>Questions to ask in class</p></div><h2>Summary</h2><p><br></p>' },
    { id: "cornell", g: "Class", n: "Cornell notes", d: "Cues, notes, summary", icon: "table", title: "Cornell notes",
      html: "<table><thead><tr><th>Cues and questions</th><th>Notes</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><h3>Summary</h3><p><br></p>" },
    { id: "lab", g: "Class", n: "Lab or practical", d: "Aim, steps, results", icon: "wand", title: "Lab",
      html: "<h2>Aim</h2><p><br></p><h2>Steps</h2><ol><li><br></li></ol><h2>Results</h2><p><br></p><h2>What I learnt</h2><p><br></p>" },
    { id: "paper", g: "Class", n: "Research paper", d: "Question, method, findings, critique", icon: "fdoc", title: "Paper notes",
      html: "<p><strong>Citation</strong>: Author (year). Title. Journal.</p><h2>Research question</h2><p><br></p><h2>Method</h2><ul><li><br></li></ul><h2>Key findings</h2><ul><li><br></li></ul><h2>Strengths and limits</h2><table><thead><tr><th>Strengths</th><th>Limits</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table><h2>How I can use it</h2><p><br></p><div class=\"callout\" data-kind=\"key\"><p>One sentence summary</p></div>" },
    { id: "feynman", g: "Study methods", n: "Feynman technique", d: "Explain it simply, find gaps", icon: "spark", title: "Feynman technique",
      html: "<div class=\"callout\" data-kind=\"tip\"><p>Explain the idea as if teaching a 12-year-old. Where you get stuck is what to study next.</p></div><h2>The concept</h2><p><br></p><h2>Explain it simply</h2><p><br></p><h2>Gaps and where I got stuck</h2><ul><li><br></li></ul><h2>Back to the source</h2><p><br></p><h2>Simpler again, with an analogy</h2><p><br></p>" },
    { id: "sq3r", g: "Study methods", n: "SQ3R reading", d: "Survey, question, read, recite, review", icon: "book", title: "Reading notes",
      html: "<h2>Survey</h2><p>Skim the headings, pictures and summary first. What is this chapter about?</p><h2>Questions</h2><ol><li>Turn each heading into a question<br></li></ol><h2>Read</h2><p>Answer the questions as you read.</p><ul><li><br></li></ul><h2>Recite</h2><p>Close the book and answer from memory.</p><p><br></p><h2>Review</h2><ul class=\"checklist\"><li data-checked=\"false\">Same day</li><li data-checked=\"false\">After 3 days</li><li data-checked=\"false\">After a week</li></ul>" },
    { id: "recall", g: "Study methods", n: "Active recall Q&A", d: "Questions to test yourself", icon: "quiz", title: "Self-test",
      html: "<div class=\"callout\" data-kind=\"tip\"><p>Cover the right column and answer out loud. Mark the ones you missed and come back to them first.</p></div><table><thead><tr><th>Question</th><th>Answer</th><th>Got it?</th></tr></thead><tbody><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>" },
    { id: "revision", g: "Study methods", n: "Exam revision", d: "Formulas and weak spots", icon: "quiz", title: "Exam revision",
      html: '<h2>What\'s on the exam</h2><ul><li><br></li></ul><h2>Formulas and facts</h2><ul><li><br></li></ul><h2>Weak spots</h2><div class="callout" data-kind="warn"><p>What I keep getting wrong</p></div><h2>Checklist</h2><ul class="checklist"><li data-checked="false">Read the chapter notes</li><li data-checked="false">Do the chapter quiz</li><li data-checked="false">Do a practice exam</li></ul>' },
    { id: "polya", g: "Study methods", n: "Problem solving", d: "Understand, plan, solve, check", icon: "wand", title: "Problem",
      html: "<h2>1. Understand the problem</h2><p><strong>Given</strong>: </p><p><strong>Find</strong>: </p><p><strong>Rules or limits</strong>: </p><h2>2. Make a plan</h2><p>Similar problem I've solved? Draw it? Work backwards? Try a smaller case?</p><ul><li><br></li></ul><h2>3. Carry it out</h2><pre><code><br></code></pre><h2>4. Look back</h2><ul class=\"checklist\"><li data-checked=\"false\">Does the answer make sense?</li><li data-checked=\"false\">Checked it another way</li><li data-checked=\"false\">Could I solve it faster next time?</li></ul>" },
    { id: "week", g: "Plan", n: "Weekly plan", d: "Goals and days of the week", icon: "date", title: "This week",
      html: "<h2>Top 3 goals</h2><ol><li><br></li><li><br></li><li><br></li></ol><table><thead><tr><th>Day</th><th>Classes and deadlines</th><th>Study</th></tr></thead><tbody><tr><td><strong>Mon</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Tue</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Wed</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Thu</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Fri</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Sat</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Sun</strong></td><td><br></td><td><br></td></tr></tbody></table><h2>End of week</h2><p>What went well, what to change next week</p>" },
    { id: "matrix", g: "Plan", n: "Priority matrix", d: "Urgent vs important", icon: "cards", title: "Priorities",
      html: "<table><thead><tr><th><br></th><th>Urgent</th><th>Not urgent</th></tr></thead><tbody><tr><td><strong>Important</strong></td><td><strong>Do now</strong><br></td><td><strong>Schedule</strong><br></td></tr><tr><td><strong>Not important</strong></td><td><strong>Delegate or do quickly</strong><br></td><td><strong>Drop</strong><br></td></tr></tbody></table><p><br></p>" },
    { id: "todo", g: "Plan", n: "To-do list", d: "Things to tick off", icon: "check", title: "To do",
      html: '<ul class="checklist"><li data-checked="false"><br></li></ul>' },
    { id: "group", g: "Plan", n: "Group work", d: "Roles and next steps", icon: "cards", title: "Group work",
      html: '<h2>Members</h2><ul><li><br></li></ul><h2>Decisions</h2><ul><li><br></li></ul><h2>Next steps</h2><ul class="checklist"><li data-checked="false"><br></li></ul>' },
    { id: "reflect", g: "Plan", n: "Reflection", d: "Gibbs cycle: what happened, what next", icon: "edit", title: "Reflection",
      html: "<h2>What happened</h2><p><br></p><h2>What I thought and felt</h2><p><br></p><h2>What was good and bad</h2><table><thead><tr><th>Good</th><th>Bad</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table><h2>Why it went that way</h2><p><br></p><h2>What I could have done differently</h2><p><br></p><h2>Action plan</h2><ul class=\"checklist\"><li data-checked=\"false\"><br></li></ul>" }
  ];
  function newNote(tplId, opt) {
    opt = opt || {};
    var t = TPL.filter(function (x) { return x.id === tplId; })[0] || TPL[0], now = Date.now();
    var sj = opt.subject != null ? opt.subject : "";
    var fid = spot(opt.folder != null ? opt.folder : U.cwd);
    if (!HubGuest.room("notes")) return null;
    if (t.id === "lesson") { LessonStudio.start({ folder: fid, title: opt.title, side: opt.side }); return null; }
    var html = (opt.html != null ? opt.html : t.html).replace(/data-board="NEW"/g, function () { return 'data-board="' + uid() + '"'; });
    var n = { id: uid(), title: opt.title != null ? opt.title : (t.title || ""), html: html, subject: sj, folder: fid, tags: [], pinned: false, created: now, updated: now, trashed: 0 };
    if (t.id === "canvas") n.kind = "canvas";
    if (t.id === "deck") { var lk = jget("hub-present", {}) || {}; n.kind = "deck"; jset(DPFX + n.id, HubDeck.fresh(lk.tpl, lk.dark)); }
    if (fid) U.open[fid] = true;
    U.folder = "all"; U.pinOnly = false; qEl.value = "";
    N[n.id] = n; persist(n); if (opt.side) { addPane(n.id, opt.side, true); renderSide(); return n; }
    openNote(n.id, true);
    if (small()) app.classList.remove("side-open");
    return n;
  }
  var copyId = "";
  /* the note of a lesson that is already in the store */
  function makeNote(id, x, o) { var now = Date.now(); N[id] = { id: id, kind: "lesson", title: x.title, html: x.html, subject: "", folder: spot(o.folder != null ? o.folder : U.cwd), tags: [], pinned: false, created: now, updated: now, trashed: 0 }; persist(N[id]); U.folder = "all"; U.pinOnly = false; qEl.value = ""; if (o.side) { addPane(id, o.side, o.edit); renderSide(); return N[id]; } openNote(id, true, { edit: o.edit }); if (small()) app.classList.remove("side-open"); return N[id]; }
  /* is this note (also) in a panel of the split view? An empty one there is about to be written in */
  function beside(id) { return !!PANE || panes().some(function (p) { return p.t === "note" && p.id === id; }); }
  function leaveCurrent() {
    if (!cur) return;
    closeDeck(); save();
    if (isBlank(cur) && N[cur.id] && !beside(cur.id)) dropNote(cur.id);
  }
  /* each project comes back at what was open in it */
  function lastIn(sel) { if (!U.last || typeof U.last !== "object") U.last = {}; var was = U.last; U.last = {}; Object.keys(was).forEach(function (k) { if (k === "home" || folderById(k)) U.last[k] = was[k]; }); U.last[root() || "home"] = sel; }
  function openProject(id) {
    toProject(id); U.folder = "all"; saveU(); var s = String((U.last || {})[id || "home"] || ""), n = N[s];
    if (n && !n.trashed && here(n)) return openNote(s);
    if (s.indexOf("file:") === 0) { U.sel = s; if (filesReady) { var m = FILES[s.slice(5)]; if (m && !m.trashed && here(m)) return openFile(m.id); } else if (!filtered().length) { showBlank(); U.sel = s; return; } }
    pickNext();
  }
  function openNote(id, fresh, opt) {
    sugClose(); lastSpot = null; if (!cur || cur.id !== id) { DOM.u = []; DOM.r = []; } if (IMG) IMG.pick(null); if (TBL) TBL.clear();
    if (cur && cur.id !== id) leaveCurrent();
    var n = N[id]; if (!n) return showBlank();
    if (PANE && id !== PANE) { PANE = id; try { parent.StudyHubNotes.paneTo(window, id); } catch (x) {} }
    cur = n; U.sel = id; if (!n.trashed) { toProject(projOf(n.folder)); lastIn(id); } saveU(); dirty = false; firstEdit = true;
    $("#blank").hidden = true; app.classList.remove("no-note");
    teardownEmbeds(); closeViewer(); boardsDirty = false;
    U.cwd = spot(n.folder); folderPath(n.folder).forEach(function (f) { U.open[f.id] = true; }); addRecent("note:" + id);
    closeFind(); closePops();
    titleEl.value = n.title; sizeTitle();
    var fr = ed.cloneNode(false); ed.replaceWith(fr); ed = fr; if (SPELL) SPELL.at(ed); /* a fresh editor: the undo history starts with this note */
    ed.innerHTML = clean(n.html, true) || "<p><br></p>";
    HubMath.close(); HubMath.drawAll(ed, !n.trashed); if (!isCanvas(n)) hydrateEmbeds(); watchEmbeds(); code.clear(); if (IMG) { IMG.refresh(); TBL.refresh(); }
    $$("[data-font]", ed).forEach(function (x) { loadFont(fontOf(x.getAttribute("data-font"))); });
    ed.contentEditable = n.trashed ? "false" : "true";
    titleEl.readOnly = !!n.trashed;
    applyEdPrefs();
    paintMeta(); paintCrumb(); paintEmpty(); paintFoot(); renderOutline(); renderSide(); paintStatus();
    scroller.scrollTop = 0;
    if (isDeck()) openDeck(fresh); else if (isCanvas()) openCanvas(); else if (isLesson()) openLesson(opt); else if (fresh) { if (n.title) placeCaret(ed, true); else titleEl.focus(); }
    liveRoom(); if (AI.note !== id) { if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false; AI.msgs = []; AI.histId = null; AI.note = id; renderChat(); }
    if (U.ai) paintScope(); if (window.HubPhone && HubPhone.on() && !HubPresent.on()) HubPhone.state();
  }
  /* ================================================================ a presentation: a note whose page is the slide editor (deck.js). The slides are kept beside it, and their words in its html */
  function isDeck(n) { n = n || cur; return !!n && n.kind === "deck" && !n.trashed; }
  /* a canvas and a lesson take the whole page too, in the same place */
  function isCanvas(n) { n = n || cur; return !!n && n.kind === "canvas" && !n.trashed; }
  function isLesson(n) { n = n || cur; return !!n && n.kind === "lesson" && !n.trashed; }
  var cvInst = null;
  function closeDeck() {
    if (!app.classList.contains("deck-mode")) return; boardAi(false); if (cvInst) { cvInst.destroy(); cvInst = null; } LessonStudio.close();
    if (app.classList.contains("cv-mode") || app.classList.contains("ls-mode")) app.classList.remove("cv-mode", "ls-mode"); else HubDeck.leave();
    app.classList.remove("deck-mode"); $$("#deck>:not(.ls-room)").forEach(function (x) { x.remove(); }); $("#deck").hidden = true;
  }
  function stage(mode) { var box = $("#deck"); closeAsides(); app.classList.add("deck-mode", mode); box.hidden = false; return box; }
  function openCanvas() {
    var n = cur, b = boardId(n), host = el("div", "cv-host"); stage("cv-mode").appendChild(host); n.boards = n.boards || {};
    cvInst = NoteCanvas.mount(host, n.boards[b] || null, { title: n.title, toast: toast, ai: askDiagram, askAi: boxAsk, onPick: boxPick, spell: SPELL && SPELL.box,
      onTitle: function (v) { titleEl.value = v; titleEl.dispatchEvent(new Event("input")); }, onChange: function (d) { if (cur !== N[n.id]) return; cur.boards = cur.boards || {}; cur.boards[b] = d; boardsDirty = true; onEdit(); } });
    cvInst.focus();
  }
  function openLesson(o) { LessonStudio.open(cur, stage("ls-mode"), o); }
  /* the lesson changed: its note keeps the title and the words, for the list and for search */
  function keepLesson(id, x) { var n = N[id]; if (!n || (n.title === x.title && n.html === x.html)) return; n.title = x.title; n.html = x.html; n.updated = Date.now(); persist(n); if (cur && cur.id === id) { titleEl.value = n.title; ed.innerHTML = clean(n.html, true) || "<p><br></p>"; paintCrumb(); } sideSoon(); }
  function openDeck(fresh, at) {
    var n = cur, d = jget(DPFX + n.id, null), box = $("#deck"); closeAsides(); app.classList.add("deck-mode"); box.hidden = false; $$("#deck>:not(.ls-room)").forEach(function (x) { x.remove(); });
    if (!d) { if (n.html) { box.innerHTML = '<p class="deck-w">The slides are still on their way to this device.</p>'; return; } d = HubDeck.fresh(); jset(DPFX + n.id, d); }
    pagesOf(n, at || 0, { host: box, name: n.title, fresh: fresh, rename: function (v) { titleEl.value = v; titleEl.dispatchEvent(new Event("input")); } });
  }
  function closeAsides() { closeFind(); hideBubble(); }
  function keepDeck(n, d) {
    n = N[n.id]; if (!n) return; keepPages(n, d); n.html = clean(HubDeck.text(d), true); n.updated = Date.now(); persist(n);
    if (cur && cur.id === n.id) { ed.innerHTML = n.html || "<p><br></p>"; paintStatus(); } sideSoon();
  }
  var sideSoon = debounce(function () { renderSide(); }, 500);
  function showBlank() {
    if (cur) leaveCurrent();
    teardownEmbeds(); closeViewer();
    cur = null; U.sel = null; saveU(); liveRoom();
    var b = $("#blank"); b.hidden = false; app.classList.add("no-note");
    var any = Object.keys(N).some(function (k) { return !N[k].trashed && here(N[k]); });
    b.innerHTML = '<div class="blank-in"><h2>' + (any ? "Pick a note" : esc(projName(root()))) + "</h2><p>" +
      (any ? "Choose one from the list, or start a new one." : "Write lecture notes, revision sheets and to-do lists. AI can tidy, fix and quiz you on them.") +
      '</p><div class="tpl-grid">' + TPL.map(function (t) { return '<button type="button" class="tpl" data-tpl="' + t.id + '">' + ic(t.icon) + "<b>" + esc(t.n) + "</b><small>" + esc(t.d) + "</small></button>"; }).join("") + "</div></div>";
    renderSide(); paintCrumb();
  }
  $("#blank").addEventListener("click", function (e) { var t = e.target.closest("[data-tpl]"); if (t) newNote(t.getAttribute("data-tpl")); });

  function serialize() { return bare(ed.cloneNode(true)); }
  /* a copy of the note (or part of it) as it is saved: none of the editor's own bits */
  function bare(c) {
    $$(".ai-sug", c).forEach(function (x) { x.remove(); }); $$(".ai-old,.ai-dim", c).forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); });
    $$(".sel", c).forEach(function (x) { x.classList.remove("sel"); if (!x.className) x.removeAttribute("class"); });
    $$(".cur", c).forEach(function (x) { x.classList.remove("cur"); if (!x.className) x.removeAttribute("class"); });
    $$(".emb", c).forEach(function (x) { x.innerHTML = ""; x.removeAttribute("contenteditable"); x.classList.remove("full", "on", "picked", "emb-img"); if (!x.className) x.className = "emb"; });
    $$("[data-ph]", c).forEach(function (x) { x.removeAttribute("data-ph"); x.classList.remove("ph"); if (!x.className) x.removeAttribute("class"); });
    $$("colgroup", c).forEach(function (x) { x.remove(); }); $$(".nt-sel,.ni-out", c).forEach(function (x) { x.classList.remove("nt-sel", "ni-out"); if (!x.className) x.removeAttribute("class"); });
    $$(".pics", c).forEach(function (x) { x.removeAttribute("contenteditable"); x.removeAttribute("style"); [].forEach.call(x.children, function (y) { y.style.removeProperty("--ar"); if (!y.getAttribute("style")) y.removeAttribute("style"); }); });
    $$(".cols[style]", c).forEach(function (x) { x.removeAttribute("style"); });
    HubMath.undraw(c); $$("pre[style]", c).forEach(function (x) { x.removeAttribute("style"); }); /* the space a code block keeps for its output */
    var h = c.innerHTML.replace(/\u200b/g, "");
    if (/^(<p>(<br>)?<\/p>|<br>)?$/.test(h.trim())) h = "";
    return h;
  }
  function save() {
    if (!cur || !dirty) return;
    var html = serialize(), title = titleEl.value.replace(/\s+/g, " ").trim();
    if (html !== cur.html || title !== cur.title || boardsDirty) {
      boardsDirty = false;
      if (firstEdit) { snapshot(cur, true); firstEdit = false; }
      cur.html = html; cur.title = title; cur.updated = Date.now();
      persist(cur); snapshot(cur, false); if (SHARED && SHARED[cur.id]) shareSoon();
    }
    dirty = false; paintStatus();
    renderSide(); paintMeta();
  }
  var saveSoon = debounce(save, 600);
  /* tables and pictures have their own tools (note-table.js, note-image.js); they change the note through change(), so each step can be undone */
  var IMG = null, TBL = null, COL = null, EQ = null, LISTS = NoteLists.attach(function () { return ed; });
  setTimeout(function () {
    var base = { ed: function () { return ed; }, paper: $("#paper"), scroller: scroller, esc: esc, toast: toast, change: change, before: serialize, done: done, bare: bare, lists: LISTS, locked: function () { return !cur || !!cur.trashed; } };
    IMG = NoteImage.attach(Object.assign({}, base, { align: imgAlign, setAlign: setImgAlign, wrap: setImgWrap, width: imgWidth, blob: function (id) { return fileGet(id).then(function (r) { return r && r.blob; }); }, cropped: imgCropped, open: openFile, onPick: function (im) { selImg = im; setTimeout(paintImgTools, 0); } }));
    TBL = NoteTable.attach(Object.assign({}, base, { cell: function () { var r = rangeIn(); return r ? cellOf(r.startContainer) : null; }, caret: placeCaret, bar: tableBar, closeBar: barOff, hush: hideBubble, pop: function (a, n, k) { popAt(a, n, { keep: k }); }, menu: function (a, i, k) { menuAt(a, i, { keep: k }); } }));
    COL = NoteCols.attach(Object.assign({}, base, { block: function (c) { var r = rangeIn(), n = r && nodeEl(r.startContainer); while (n && n.parentNode !== c) n = n === ed ? null : n.parentNode; return n; } })); NoteCols.watch(paper);
    EQ = NoteEq.attach(Object.assign({}, base, { edit: function (m) { editMath(m); }, caret: placeCaret }));
    IMG.refresh(); TBL.refresh();
  }, 0);
  /* code blocks: a bar with Run on each one, output underneath (coderun.js) */
  var code = HubCode.attach({ ed: function () { return ed; }, paper: $("#paper"), toast: toast, onLang: function () { onEdit(); } });
  function onEdit() { if (!cur || cur.trashed) return; if (!DOM.on) { DOM.u = []; DOM.r = []; } liftLists(); liftImages(); dirty = true; paintStatus(); saveSoon(); paintEmpty(); paintFootSoon(); outlineSoon(); }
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
    var n = N[id]; if (!n) return; delete N[id]; if (cur && cur.id === id) { cur = null; pickNext(); } renderSide();
    forever("Deleted for good", function () { N[id] = n; renderSide(); }, function () { N[id] = n; dropNote(id); renderSide(); });
  }
  function pickNext() { var f = filtered()[0]; if (f) openNote(f.id); else showBlank(); }
  function duplicate() {
    if (!cur || !HubGuest.room("notes")) return; save();
    if (cur.kind === "lesson") { var was = cur; return LessonStore.copy(cur.id, copyId = uid()).then(function (r) { var L = JSON.parse(JSON.stringify(r.lesson)); L.title += " (copy)"; return LessonStore.put(copyId, L); }).then(function () { makeNote(copyId, { title: (was.title || "Untitled") + " (copy)", html: was.html }, { folder: was.folder }); toast("Duplicated"); }, function () { toast("This lesson isn\u2019t on this device yet."); }); }
    var n = JSON.parse(JSON.stringify(cur)); n.id = uid(); n.title = (cur.title || "Untitled") + " (copy)"; n.created = n.updated = Date.now(); n.pinned = false; HubDeck.flush();
    var dk = LS.getItem(DPFX + cur.id); if (dk) LS.setItem(DPFX + n.id, dk);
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
    if (!cur) { var fl = U.folder === "trash" ? "Trash" : U.folder && U.folder !== "all" && folderById(U.folder) ? folderById(U.folder).n : "Spacebar"; c.innerHTML = "<span>" + esc(fl) + "</span>"; return; }
    var fo = cur.folder ? folderById(cur.folder) : null; if (fo && fo.p) fo = null;
    c.innerHTML = (fo ? '<button type="button" class="crumb-b" data-crumb="f:' + fo.id + '" data-tip="' + esc(fo.n) + '" data-hint="Show every note in this folder">' + ic("folder", ' width="14" height="14" style="color:' + fo.c + '"') + esc(fo.n) + '</button><span aria-hidden="true">/</span>' : "") +
      '<span class="crumb-t">' + esc(cur.title || "Untitled") + "</span>"; if (isDeck()) HubDeck.retitle(cur.title);
  }
  $("#crumb").addEventListener("click", function (e) { var b = e.target.closest("[data-crumb]"); if (b) { U.folder = b.getAttribute("data-crumb"); U.tag = ""; saveU(); renderSide(); if (small()) app.classList.add("side-open"); else if (!U.side) toggleSide(); } });
  function paintMeta() {
    var m = $("#meta");
    if (!cur) { m.innerHTML = ""; return; }
    m.innerHTML = (cur.trashed ? '<span class="chip" style="padding:3px 10px;border-color:#e03131;color:#e03131">In the trash · <button type="button" data-meta="restore" style="border:0;background:none;color:inherit;font-weight:800;cursor:pointer;text-decoration:underline;padding:0">Restore</button></span>' : "") +
      '<span id="fo-slot"></span>' +
      '<span class="tag-ed">' + cur.tags.map(function (t) { return '<span class="tg">#' + esc(t) + '<button type="button" data-untag="' + esc(t) + '" aria-label="Remove tag ' + esc(t) + '" data-tip="Remove #' + esc(t) + '">×</button></span>'; }).join("") +
      '<input data-meta="tag" placeholder="' + (cur.tags.length ? "+ tag" : "+ Add a tag") + '" aria-label="Add a tag" maxlength="24" data-tip="Add a tag" data-hint="Type a word and press Enter. Tags group notes across folders"></span>' +
      '<span title="Created ' + esc(fullDate(cur.created)) + '">Edited ' + esc(ago(cur.updated)) + "</span>" + (cur.pinned ? "<span>· Pinned</span>" : "");
    var mineF = FOLDERS.filter(function (f) { return !f.p && projOf(f.id) === projOf(cur.folder); }); if (cur.trashed || !mineF.length) { $("#fo-slot").remove(); return; }
    var id = cur.id;
    var fd = Dropdown({ items: [{ v: "", l: "No folder", icon: "folder" }].concat(mineF.map(function (f) { return { v: f.id, l: f.n, c: f.c }; })),
      value: folderPath(cur.folder).length ? cur.folder : "", label: "Folder", tip: "Folder", hint: "Which of your folders this note is in", cls: "dd-chip",
      onChange: function (v) { moveToFolder(id, v || projOf(N[id].folder) || "home"); } });
    $("#fo-slot").replaceWith(fd.el);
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
  /* the note's typeface: its own list (note-fonts.js), never taken from the site theme */
  var FONTS = NoteFonts.list, fontOf = NoteFonts.of, loadFont = NoteFonts.load;
  loadFont({ v: "khmer", css: "Noto+Sans+Khmer:wght@400;700" });
  /* in a list of fonts, each one downloads only when its row scrolls into view */
  function lazyFonts(box) {
    var rows = $$("[data-fv]", box); if (!window.IntersectionObserver) return rows.forEach(function (x) { loadFont(fontOf(x.getAttribute("data-fv"))); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); loadFont(fontOf(e.target.getAttribute("data-fv"))); } }); }, { rootMargin: "120px" });
    rows.forEach(function (x) { io.observe(x); });
  }
  window.NotesFonts = { list: FONTS, of: fontOf, load: loadFont, lazy: lazyFonts }; /* the canvas uses the same fonts */
  var fontDD = null, fsel = null;
  function buildType() {
    var box = $("#tb-type");
    box.innerHTML = NoteBar.type();
    fontDD = Dropdown({ items: FONTS.map(function (f) { return { v: f.v, l: f.l, g: f.g, html: '<span data-fv="' + f.v + '" style="font-family:' + f.stack.replace(/"/g, "&quot;") + ';font-size:15px">' + esc(f.l) + "</span>" }; }),
      value: fontOf(U.font).v, label: "Font", tip: "Font", hint: "The typeface for this notebook", cls: "dd-ft dd-tb", keepSel: true, always: true, filter: "Search " + FONTS.length + " fonts", onList: lazyFonts,
      onOpen: function () { var r = rangeIn(); fsel = r && !r.collapsed && r.toString().trim() ? { r: r.cloneRange(), on: false } : null; },
      onHover: function (v) {
        if (!fsel) return;
        var f = fontOf(v); loadFont(f); ed.style.setProperty("--fpv", f.stack);
        if (!fsel.on) { ed.focus(); sel().removeAllRanges(); sel().addRange(fsel.r); document.execCommand("styleWithCSS", false, false); document.execCommand("fontName", false, "fpv-x"); fsel.on = true; }
      },
      onClose: function (chose) { if (fsel && fsel.on && !chose) { document.execCommand("undo"); } if (!chose) { fsel = null; ed.style.removeProperty("--fpv"); } },
      onChange: function (v) {
        if (fsel) {
          var f = fontOf(v), els = $$('font[face="fpv-x"]', ed);
          if (!fsel.on) { ed.focus(); sel().removeAllRanges(); sel().addRange(fsel.r); document.execCommand("styleWithCSS", false, false); document.execCommand("fontName", false, "fpv-x"); els = $$('font[face="fpv-x"]', ed); }
          els.forEach(function (x) { x.removeAttribute("face"); $$("[data-font]", x).forEach(function (y) { y.removeAttribute("data-font"); }); x.setAttribute("data-font", f.v); });
          if (els.length) { var r = document.createRange(); r.setStartBefore(els[0]); r.setEndAfter(els[els.length - 1]); sel().removeAllRanges(); sel().addRange(r); }
          fsel = null; ed.style.removeProperty("--fpv"); fontDD.set(fontOf(U.font).v); onEdit(); return;
        }
        if (v === fontOf(U.font).v) return;
        U.font = v; saveU(); applyEdPrefs();
      } });
    /* each font's own class, for text that has a font of its own */
    var fcss = el("style"); fcss.textContent = NoteFonts.css() + '.ed font[face="fpv-x"]{font-family:var(--fpv)!important}';
    document.head.appendChild(fcss);
    $("#font-slot").replaceWith(fontDD.el);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ty]"); if (!b) return;
      var a = b.getAttribute("data-ty");
      if (a === "smaller" || a === "bigger") { textSize(sizeNow() + (a === "bigger" ? 1 : -1)); return; }
      if (a === "wide") U.wide = !U.wide;
      saveU(); applyEdPrefs();
    });
    var sz = $("#ft-size");
    var setSize = function (v, stay) { v = parseInt(v, 10); if (v >= 6 && v <= 144) textSize(v, stay); sz.value = v >= 6 && v <= 144 ? v : sizeNow(); };
    sz.addEventListener("focus", function () { sz.select(); });
    sz.addEventListener("click", function () {
      if (isOpenFor(sz)) return;
      /* like Canva: the usual sizes, the current one highlighted with a tick on the right and scrolled into view */
      var now = sizeNow(), list = NoteBar.SIZES.slice();
      if (list.indexOf(now) < 0) { list.push(now); list.sort(function (a, b) { return a - b; }); }
      var p = menuAt(sz, list.map(function (v) { return ["", String(v), function () { setSize(v); }]; }), { cls: "sz-menu" });
      if (p) $$(".mi", p).forEach(function (b) {
        if (b.textContent.trim() !== String(now)) return;
        b.classList.add("on"); b.insertAdjacentHTML("beforeend", ic("tick", ' class="sz-tick"'));
        var m = b.parentNode; m.scrollTop = b.offsetTop - m.clientHeight / 2 + b.offsetHeight / 2;
      });
    });
    sz.addEventListener("input", function () { sz.value = sz.value.replace(/\D/g, ""); });
    sz.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); closePops(); setSize(sz.value); }
      else if (e.key === "Escape") { paintType(); closePops(); sz.blur(); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setSize(sizeNow() + (e.key === "ArrowUp" ? 1 : -1), true); sz.select(); }
    });
    sz.addEventListener("blur", function () { setTimeout(paintType, 0); }); /* only Enter, the arrows or the list change the size */
    paintType();
  }
  function paintType() {
    if (!fontDD) return;
    var szi = $("#ft-size"); if (document.activeElement !== szi) szi.value = sizeNow();
    fontDD.set(fontOf(U.font).v);
  }
  function buildFoot() {
    var f = $("#foot");
    f.innerHTML = '<span id="ft-stats"></span><span class="sp"></span>' +
      '<span class="ft-zoom"><button type="button" data-foot="zoom-" aria-label="Smaller page" title="Smaller page (' + MOD + '\u2212)">' + ic("minus", ' width="13" height="13"') + '</button>' +
      '<input type="range" id="ft-zr" min="50" max="200" step="5" aria-label="Page size">' +
      '<button type="button" data-foot="zoom+" aria-label="Bigger page" title="Bigger page (' + MOD + '+)">' + ic("plus", ' width="13" height="13"') + '</button>' +
      '<button type="button" data-foot="zoom0" class="ft-zv" title="Back to 100% (' + MOD + '0)"></button></span>';
    var zr = $("#ft-zr", f);
    zr.addEventListener("input", function () { U.zoom = +zr.value / 100; applyEdPrefs(); paintZoom(); });
    zr.addEventListener("change", function () { saveU(); $$(".ed .emb[data-kind=board]").forEach(function (b) { sizeBoard(b); }); });
    paintZoom();
  }
  var footBuilt = false;
  function notePath(n) { return ic("folder") + folderPath(n.folder).map(function (f) { return '<button type="button" data-path="folder" data-id="' + esc(f.id) + '">' + esc(f.n) + "</button><i>/</i>"; }).join("") + '<button type="button" data-path="note" data-id="' + esc(n.id) + '"><b>' + esc(n.title || "Untitled") + "</b></button>"; }
  function paintFoot() {
    var f = $("#foot");
    if (!cur) { f.hidden = true; return; }
    f.hidden = false;
    if (!footBuilt) { buildFoot(); footBuilt = true; }
    var t = textOf(serialize()), w = words(t), s = window.getSelection(), sw = 0;
    if (s && s.rangeCount && !s.isCollapsed && ed.contains(s.anchorNode)) sw = words(s.toString());
    $("#ft-stats").innerHTML = "<span>" + plural(w, "word") + "</span><span>" + plural(t.replace(/\s/g, "").length, "character") + "</span><span>" + '</span><span class="ft-path">' + notePath(cur) + "</span>" +
      (sw ? "<span><b>" + plural(sw, "word") + " selected</b></span>" : "");
  }
  var paintFootSoon = debounce(paintFoot, 250);
  $("#foot").addEventListener("click", function (e) {
    var p = e.target.closest("[data-path]"); if (p) return reveal(p.getAttribute("data-path"), p.getAttribute("data-id"));
    var b = e.target.closest("[data-foot]"); if (!b) return;
    var a = b.getAttribute("data-foot");
    if (a === "keys") return showKeys();
    if (a === "zoom-") return zoomPage(-1, true);
    if (a === "zoom+") return zoomPage(1, true);
    if (a === "zoom0") return zoomPage(0, true);
  });
  function paintZoom() {
    var z = Math.round((U.zoom || 1) * 100), zr = $("#ft-zr"), zv = $(".ft-zv");
    if (zr) { zr.value = z; zr.style.setProperty("--p", ((z - 50) / 150 * 100) + "%"); }
    if (zv) zv.textContent = z + "%";
  }
  function applyEdPrefs() {
    var f = fontOf(U.font); loadFont(f);
    var paper = $("#paper");
    paper.style.setProperty("--ed-font", f.stack);
    paper.style.setProperty("--ed-size", U.size + "px");
    if (U.ls != null) paper.style.setProperty("--ed-ls", U.ls / 1000 + "em"); else paper.style.removeProperty("--ed-ls");
    if (U.lh != null) paper.style.setProperty("--ed-lh", U.lh); else paper.style.removeProperty("--ed-lh");
    app.classList.toggle("wide", !!U.wide);
    paper.classList.toggle("h-line", !!U.hLine);
    paper.style.zoom = U.zoom && U.zoom !== 1 ? U.zoom : ""; paper.style.setProperty("--pz", U.zoom || 1);
    paintType();
  }
  /* Ctrl/Cmd A selects the note, never the whole app (text boxes and the canvas keep their own) */
  document.addEventListener("keydown", function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key !== "a" && e.key !== "A")) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest(".cv,.emb.full,.fv,.split")))) return;
    e.preventDefault();
    var ed2 = $("#ed"); if (!ed2 || !ed2.isConnected || !cur) return;
    ed2.focus({ preventScroll: true });
    var r = document.createRange(); r.selectNodeContents(ed2); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(r);
  }, true);
  /* Ctrl/Cmd + and - make the page bigger or smaller (the note, not the whole app); Ctrl/Cmd 0 puts it back */
  var ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  function zoomPage(d, quiet) {
    var z = U.zoom || 1, nz = 1;
    if (d > 0) nz = ZOOMS.filter(function (v) { return v > z + 0.001; })[0] || ZOOMS[ZOOMS.length - 1];
    else if (d < 0) nz = ZOOMS.filter(function (v) { return v < z - 0.001; }).pop() || ZOOMS[0];
    U.zoom = nz; saveU(); applyEdPrefs(); paintZoom(); if (!quiet) toast("Page size " + Math.round(nz * 100) + "%");
    document.querySelectorAll(".ed .emb[data-kind=board]").forEach(function (b) { if (typeof sizeBoard === "function") sizeBoard(b); });
  }
  document.addEventListener("keydown", function (e) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    var k = e.key, d = k === "=" || k === "+" ? 1 : k === "-" || k === "_" ? -1 : k === "0" ? 0 : null;
    if (d === null || document.querySelector(".emb.full")) return;
    e.preventDefault(); e.stopPropagation(); zoomPage(d);
  }, true);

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
  /* taking an AI answer or an undo puts the cursor somewhere, and the browser would scroll there: the page stays where it is */
  function stay(fn, list) {
    /* list: the blocks on screen now, which come back as the note's own. A version with its changes marked is taller than the text it becomes, so the paragraph you see is held, not the distance from the top */
    var y = scroller.scrollTop, top = scroller.getBoundingClientRect().top, k = list ? [].findIndex.call(list, function (x) { return x.getBoundingClientRect().bottom > top + 60; }) : -1, at = k >= 0 ? list[k].getBoundingClientRect().top : 0;
    var back = function () { var x = k >= 0 && ed.children[k], to = x ? scroller.scrollTop + x.getBoundingClientRect().top - at : y; if (Math.abs(scroller.scrollTop - to) > 1) scroller.scrollTo({ top: to, behavior: "instant" }); };
    try { return fn(); } finally { back(); requestAnimationFrame(function () { back(); requestAnimationFrame(back); }); }
  }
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
  var TEXT_COLORS = NoteBar.COLORS, HL_COLORS = NoteBar.HIGHLIGHTS;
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
  /* text size: the selected words, or what you type next where the cursor is. The rest of the note keeps its size */
  var nextFs = 0;
  function sizeSpot() { var r = rangeIn(); if (r) return r; return lastSpot && ed.contains(lastSpot.startContainer) ? lastSpot : null; }
  function sizeNow() { if (nextFs) return nextFs; var r = sizeSpot(), n = r && r.startContainer; if (n && !r.collapsed && n.nodeType === 3 && r.startOffset === n.length) { var w = document.createTreeWalker(ed, 4); w.currentNode = n; n = w.nextNode() || n; } n = n && nodeEl(n); return Math.round(n && ed.contains(n) ? parseFloat(getComputedStyle(n).fontSize) : U.size); }
  function setFs(x, v) { x.removeAttribute("size"); x.setAttribute("data-fs", v); x.style.fontSize = v + "px"; $$("[data-fs]", x).forEach(function (y) { y.removeAttribute("data-fs"); y.style.fontSize = ""; if (!y.getAttribute("style")) y.removeAttribute("style"); }); }
  function textSize(v, stay) {
    v = clamp(Math.round(v), 6, 144); if (!cur || cur.trashed) return; var r = sizeSpot(), inBox = stay && document.activeElement === $("#ft-size"); if (!r) { placeCaret(ed, false); r = rangeIn(); }
    r = r.cloneRange(); ed.focus({ preventScroll: true }); sel().removeAllRanges(); sel().addRange(r); try { document.execCommand("styleWithCSS", false, false); } catch (e) {}
    document.execCommand("fontSize", false, "7"); var made = $$('font[size="7"]', ed);
    if (r.collapsed || !made.length) nextFs = v; else { nextFs = 0; made.forEach(function (x) { setFs(x, v); }); var q = document.createRange(); q.setStartBefore(made[0]); q.setEndAfter(made[made.length - 1]); sel().removeAllRanges(); sel().addRange(q); lastSpot = q.cloneRange(); onEdit(); }
    $("#ft-size").value = v; if (inBox) $("#ft-size").focus();
  }
  /* the words typed after picking a size */
  function sizeTyped() { var f = $$('font[size="7"]', ed); if (f.length) f.forEach(function (x) { setFs(x, nextFs || U.size); }); if (f.length) nextFs = 0; }
  /* two or three columns for the selected blocks; 1 puts them back */
  function colsNow() { var r = sizeSpot(), c = r && closestIn(".cols", r.startContainer); return c ? +c.getAttribute("data-n") || 2 : 1; }
  function setCols(n) {
    var r = sizeSpot(); if (!r || !cur || cur.trashed) return; var c = closestIn(".cols", r.startContainer);
    if (c) return change(function () { if (n > 1) c.setAttribute("data-n", n); else { var f = c.firstChild; $$("[data-br]", c).forEach(function (x) { x.removeAttribute("data-br"); }); while (c.firstChild) c.before(c.firstChild); c.remove(); if (f && f.nodeType === 1) placeCaret(f, true); } });
    if (n < 2) return; if (r.collapsed) return change(function () { /* nothing selected: empty columns, ready to write in */
      var w = el("div", "cols", "<p><br></p>" + '<p data-br="1"><br></p>'.repeat(n - 1)), t = topBlock(r.startContainer); w.setAttribute("data-n", n); if (t && t.tagName === "P" && !t.textContent.replace(/\u200b/g, "").trim() && !t.querySelector("img,.math,.emb")) t.replaceWith(w); else if (t) t.after(w); else ed.appendChild(w); if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.firstElementChild, true); lastSpot = rangeIn() && rangeIn().cloneRange(); });
    var a = topBlock(r.startContainer) || ed.children[r.startOffset], b = topBlock(r.endContainer) || ed.children[r.endOffset - 1] || a; if (!a) return;
    change(function () { var w = el("div", "cols"); w.setAttribute("data-n", n); a.before(w); for (var x = a; x;) { var nx = x.nextElementSibling; if (x.classList.contains("cols")) { while (x.firstChild) w.appendChild(x.firstChild); x.remove(); } else w.appendChild(x); if (x === b) break; x = nx; } if (!w.nextElementSibling) w.after(el("p", "", "<br>")); placeCaret(w.lastElementChild, false); lastSpot = rangeIn() && rangeIn().cloneRange(); });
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
    var tail = r && LISTS.put(h, r); if (tail) { HubMath.drawAll(ed, true); placeCaret(tail, false); onEdit(); return; }
    var bul = r && nodeEl(r.startContainer).closest("li"), tb = r && topBlock(r.startContainer); if (tb && tb.classList.contains("cols")) { var inn = nodeEl(r.startContainer); while (inn && inn.parentNode !== tb && inn !== tb) inn = inn.parentNode; if (inn && inn !== tb) tb = inn; }
    var empty = tb && tb.tagName === "P" && !tb.textContent.trim() && !tb.querySelector("img");
    var nx = tb && tb.nextElementSibling, on = nx && /^(P|H1|H2|H3|UL|OL|BLOCKQUOTE)$/.test(nx.tagName) && !nx.querySelector("img") ? nx : null, hold = document.createElement("div"); hold.innerHTML = h + (on ? "" : "<p><br></p>");
    var nodes = [].slice.call(hold.childNodes);
    if (tb && empty) { tb.replaceWith.apply(tb, nodes); }
    else if (tb) { var after = tb.nextSibling; nodes.forEach(function (n) { tb.parentNode.insertBefore(n, after); }); }
    else nodes.forEach(function (n) { ed.appendChild(n); });
    placeCaret(on || nodes[nodes.length - 1], true); if (bul && bul.isConnected && ed.contains(bul)) LISTS.sweep(bul);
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
  /* equations: the box opens where the caret is and puts the equation there */
  function insertMath() {
    if (!cur || cur.trashed) return;
    if (!rangeIn()) placeCaret(ed, false);
    var r = rangeIn().cloneRange(), tb = topBlock(r.startContainer), pf = document.createElement("div"); pf.appendChild(r.cloneContents()); $$(".math", pf).forEach(function (m) { m.textContent = m.getAttribute("data-tex"); }); var picked = r.collapsed ? "" : pf.textContent.replace(/\u200b/g, "").trim();
    if (picked.length > 400) picked = "";
    HubMath.edit({ onSmart: function (v) { ed.focus(); if (ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } insertSmart(v !== MathRead.guess(picked) ? v : undefined); }, tex: MathRead.guess(picked), block: !!(tb && tb.tagName === "P" && !tb.textContent.replace(/\u200b/g, "").trim()), onDone: function (tex, block) {
      ed.focus(); if (ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } else placeCaret(ed, false);
      if (block) insertBlockHTML("<p>" + HubMath.span(tex, true) + "</p>"); else { insertHTML(HubMath.span(tex) + "&nbsp;"); onEdit(); }
    }, onCancel: function () { ed.focus(); if (ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } } });
  }
  /* a smart equation (smart-eq.js): a box in the note for maths in your own words. What is selected becomes its text */
  function insertSmart(src) {
    if (!cur || cur.trashed) return; if (!rangeIn()) placeCaret(ed, false); var r = rangeIn();
    if (!r.collapsed) { if (typeof src !== "string") { var pf = document.createElement("div"); pf.appendChild(r.cloneContents()); $$(".math", pf).forEach(function (m) { m.textContent = m.getAttribute("data-src") || m.getAttribute("data-tex"); }); pf.innerHTML = pf.innerHTML.replace(/<br[^>]*>|<\/(p|li|h\d|div|tr|pre)>/gi, "\n"); src = pf.textContent.replace(/\u200b/g, "").replace(/\n{2,}/g, "\n").trim().slice(0, 2000); } document.execCommand("delete", false, null); }
    src = typeof src === "string" ? src : ""; insertBlockHTML('<p><span class="math" data-new="1" data-block="1" data-tex="' + esc(MathRead.lines(src)) + '" data-src="' + esc(src) + '"></span></p>');
    var m = $(".math[data-new]", ed); if (m) { m.removeAttribute("data-new"); editSmart(m); }
  }
  function editSmart(m) {
    var ctrl = null, near = m.closest("p,li,td") || m;
    SmartEq.open(m, {
      ask: function (text, bad) {
        ctrl = new AbortController(); var q = { out: "", last: { action: "smarteq" } }, i = [].indexOf.call(ed.children, topBlock(m)), about = [].slice.call(ed.children, Math.max(0, i - 4), i).map(function (x) { return textOf(HubMath.toAi(bare(x).outerHTML || "")); }).join("\n").slice(-1200);
        return aiFetch(q, ctrl, "/api/notes-ai", { action: "smarteq", html: text, title: titleEl.value, ask: about, bad: bad }).then(function () { return q.out; });
      },
      stop: function () { if (ctrl) ctrl.abort(); }, save: function () { onEdit(); },
      gone: function (x) { var p = x.parentNode; x.remove(); if (p && p.tagName === "P" && !p.textContent.replace(/\u200b/g, "").trim() && !p.children.length) p.innerHTML = "<br>"; onEdit(); ed.focus(); if (p && p.isConnected) placeCaret(p, true); },
      after: function () { var tb = topBlock(m), nx = near.nextElementSibling || tb && tb.nextElementSibling; ed.focus({ preventScroll: true }); if (near.tagName === "LI") placeCaret(near, false); else if (nx && !nx.matches(".emb,.pics,table,hr")) placeCaret(nx, true); },
      keys: function (x, cl) { if (cl) cl(); if (x.isConnected) editMath(x, true); else insertMath(); }
    });
  }
  function editMath(m, keys) {
    if (m.hasAttribute("data-src") && !keys) return editSmart(m);
    HubMath.edit({ onSmart: function (v) { change(function () { m.setAttribute("data-tex", v); if (!m.getAttribute("data-src")) m.setAttribute("data-src", v); m.setAttribute("data-block", "1"); }); editSmart(m); }, tex: m.getAttribute("data-tex"), block: m.hasAttribute("data-block"), target: m,
      onDone: function (tex, block) { if (!m.isConnected) return; if (tex !== m.getAttribute("data-tex")) m.removeAttribute("data-src"); m.setAttribute("data-tex", tex); if (block) m.setAttribute("data-block", "1"); else m.removeAttribute("data-block"); HubMath.draw(m); HubMath.pad(m); onEdit(); },
      onDelete: function () { var mp = m.parentNode; change(function () { m.remove(); LISTS.sweep(mp); }); ed.focus(); } });
    m.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function insertYt(v) { if (!cur || cur.trashed) return; change(function () { insertBlockHTML('<div class="emb" data-kind="yt" data-id="' + v.id + '"' + (v.t ? ' data-t="' + v.t + '"' : "") + "></div>"); }); }
  function askYt() {
    var r = rangeIn() && rangeIn().cloneRange(), box = el("div", "linkp"), inp = el("input"), ok = el("button", "btn primary", "Add"); inp.type = "url"; inp.placeholder = "Paste a YouTube link"; ok.type = "button"; box.append(inp, ok);
    var go = function () { var v = HubPlayer.yt(inp.value); if (!v) { toast("That isn't a link to a YouTube video."); return inp.focus(); } closePops(); ed.focus(); if (r) { sel().removeAllRanges(); sel().addRange(r); } insertYt(v); };
    ok.addEventListener("click", go); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } if (e.key === "Escape") closePops(); }); var p = popAt(r ? rangeRect(r) : ed, box); p.dataset.float = 1; setTimeout(function () { inp.focus(); }, 0);
  }
  /* the round AI button in the diagram window: what they ask for, on top of what is there. A mistake in it goes back once */
  function askDiagram(ask, now, signal) {
    var m = { last: { action: "diagram" }, out: "" }, body = { action: "diagram", ask: ask, now: now.slice(0, 4000), html: forAi(cur && isDeck(cur) ? cur.html : serialize(), m).slice(0, 59000), title: titleEl.value }, get = function () { m.out = ""; return aiFetch(m, { signal: signal }, "/api/notes-ai", body).then(function () { return HubDiagram.check(dgSrc(m)); }); };
    return get().then(function (bad) { if (!bad) return ""; body.bad = dgSrc(m).slice(0, 4000) + "\n\nERROR: " + bad; return get(); }).then(function (bad) { if (bad || !dgSrc(m)) throw new Error("That didn\u2019t come out right. Try saying it another way."); return dgSrc(m); });
  }
  function insertDiagram(kind) {
    if (!cur || cur.trashed) return;
    if (!rangeIn()) placeCaret(ed, false); var r = rangeIn().cloneRange();
    HubDiagram.edit({ kind: typeof kind === "string" ? kind : "", ai: askDiagram, onDone: function (src) { ed.focus(); if (ed.contains(r.startContainer)) { sel().removeAllRanges(); sel().addRange(r); } insertBlockHTML('<div class="emb" data-kind="diagram" data-src="' + esc(src) + '"></div>'); onEdit(); } });
  }
  function editDiagram(x) { HubDiagram.edit({ src: x.getAttribute("data-src"), ai: askDiagram, onDone: function (src) { if (!x.isConnected) return; x.setAttribute("data-src", src); HubDiagram.draw($(".dg", x), src); onEdit(); } }); }
  paper.addEventListener("click", function (e) { var m = e.target.closest && e.target.closest(".math"); if (m && !m.classList.contains("smart-on") && ed.contains(m) && cur && !cur.trashed) { e.preventDefault(); editMath(m); } });
  function insertDate() { insertHTML(esc(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))); }
  function clearFormat() { exec("removeFormat"); var b = curBlock(); if (b && /^H[1-3]$|^PRE$|^BLOCKQUOTE$/.test(b.tagName)) exec("formatBlock", "<p>"); }

  /* ================================================================ toolbar */
  /* the buttons, their order and their icons: note-bar.js. The share page has the same bar (share-bar.js) */
  function buildToolbar() { $("#toolbar").innerHTML = NoteBar.html(lastHl); buildType(); }
  /* when the bar is too narrow, whole groups move (last first) into the ... menu */
  function fitToolbar() {
    var tb = $("#toolbar"); if (!tb || !tb.offsetParent) return;
    var gs = $$(".tb-g", tb); gs.forEach(function (x) { x.hidden = false; });
    if (!small()) for (var i = gs.length - 1; i >= 1 && tb.scrollWidth > tb.clientWidth + 1; i--) gs[i].hidden = true;
    $("#more-btn").classList.toggle("has-ovf", gs.some(function (x) { return x.hidden; }));
  }
  if (window.ResizeObserver) { var tbRO = new ResizeObserver(function () { fitToolbar(); }); tbRO.observe($("#toolbar")); if ($("#tb-type")) tbRO.observe($("#tb-type")); }
  window.addEventListener("resize", fitToolbar);
  function addToolOverflow(p) {
    var hid = $$("#toolbar .tb-g[hidden]"); if (!p || !hid.length) return;
    var box = el("div", "tb-ovf"); box.innerHTML = NoteBar.more(hid);
    var m = $(".menu", p); m.insertBefore(box, m.firstChild);
    box.addEventListener("mousedown", function (e) { e.preventDefault(); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".tb-b"); if (!b) return;
      var r = b.getBoundingClientRect(), at = { getBoundingClientRect: function () { return r; } };
      closePops(); tbRun(b.getAttribute("data-cmd"), at);
    });
    var pr = p.getBoundingClientRect(); if (pr.bottom > innerHeight - 8) p.style.top = Math.max(8, innerHeight - pr.height - 8) + "px";
  }
  var blkDD = null;
  buildToolbar();
  var CMD = {
    bold: function () { exec("bold"); }, italic: function () { exec("italic"); }, underline: function () { exec("underline"); }, strike: function () { exec("strikeThrough"); },
    code: inlineCode, sub: function () { exec("subscript"); }, sup: function () { exec("superscript"); },
    ul: function () { exec("insertUnorderedList"); }, ol: function () { exec("insertOrderedList"); }, check: toggleChecklist,
    list: cycleList, align: cycleAlign, spacing: function () { spacingPop($('#toolbar [data-cmd="spacing"]')); },
    link: function () { openLink(); }, image: function () { $("#file-img").click(); },
    codeblock: function () { setBlock("pre"); }, quote: function () { setBlock("blockquote"); }, hr: function () { insertBlockHTML("<hr>"); },
    find: function () { openFind(); },
    math: insertMath, diagram: insertDiagram, canvas: insertBoard, attach: function () { $("#file-att").click(); }
  };
  $("#toolbar").addEventListener("mousedown", function (e) { if (e.target.closest(".tb-b")) e.preventDefault(); });
  $("#toolbar").addEventListener("click", function (e) { var b = e.target.closest(".tb-b"); if (b) tbRun(b.getAttribute("data-cmd"), b); });
  function tbRun(c, b) {
    if (!cur || cur.trashed) return;
    if (c === "spacing") return spacingPop(b);
    if (!rangeIn() && c !== "find" && c !== "undo" && c !== "redo") placeCaret(ed, false);
    if (CMD[c]) return CMD[c]();
    if (c === "color" || c === "hl") return swatchMenu(b, c);
    if (c === "callout") return menuAt(b, NoteBar.CALLOUTS.map(function (x) { return ["callout", x[1], function () { insertCallout(x[0]); }]; }));
    if (c === "table") return tableMenu(b);
  }
  /* one list button: none → bullets → numbers → checklist → none */
  var LIST_STEPS = NoteBar.LISTS;
  /* one align button too: left → centre → right → justified → left */
  var ALIGNS = NoteBar.ALIGNS;
  function alignNow() { for (var i = 1; i < ALIGNS.length; i++) { try { if (document.queryCommandState(ALIGNS[i][1])) return i; } catch (e) {} } return 0; }
  function cycleAlign() {
    if (selImg && ed.contains(selImg)) { /* a picked picture: in line it moves left / centre / right, wrapped it swaps sides */
      var w = imgWrap(selImg);
      if (w) setImgWrap(selImg, w === "left" ? "right" : "left");
      else { var order = ["left", "center", "right"]; setImgAlign(selImg, order[(order.indexOf(imgAlign(selImg)) + 1) % 3]); }
      return;
    }
    var a = ALIGNS[(alignNow() + 1) % ALIGNS.length]; exec(a[1]); paintTools();
  }
  /* pictures follow the text alignment of their line, or wrap with the text beside them */
  function imgHost(im) { return im.closest(".emb") || im; }
  function imgWrap(im) { return imgHost(im).getAttribute("data-wrap") || ""; }
  function imgAlign(im) {
    var h = imgHost(im); if (h !== im) return h.getAttribute("data-al") || "left";
    var b = im.parentNode, a = b && b !== ed ? getComputedStyle(b).textAlign : "left";
    return a === "center" ? "center" : a === "right" || a === "end" ? "right" : "left";
  }
  function setImgAlign(im, a) {
    var h = imgHost(im);
    if (h !== im) { if (a === "left") h.removeAttribute("data-al"); else h.setAttribute("data-al", a); }
    else { var b = im.parentNode; if (b && b !== ed && /^(P|DIV|H1|H2|H3|LI|TD|TH)$/.test(b.tagName)) b.style.textAlign = a === "left" ? "" : a; }
    h.removeAttribute("data-wrap");
    paintImgTools();
  }
  function setImgWrap(im, side) {
    var h = imgHost(im);
    if (side) {
      h.setAttribute("data-wrap", side);
      var pw = parseInt(h.getAttribute("data-pw"), 10) || (h === im ? Math.round(im.getBoundingClientRect().width / ed.getBoundingClientRect().width * 100) : 78);
      if (pw > 60) { pw = 45; if (h !== im) { im.parentNode.style.width = pw + "%"; h.setAttribute("data-pw", pw); h.style.setProperty("--pw", pw + "%"); } else { im.style.width = pw + "%"; im.setAttribute("data-pw", pw); im.removeAttribute("data-w"); } }
    } else h.removeAttribute("data-wrap");
    paintImgTools();
  }
  function paintImgTools() {
    var ab = $('#toolbar [data-cmd="align"]'); if (!ab || !selImg) return;
    var w = imgWrap(selImg), a = w || imgAlign(selImg), A = ALIGNS[a === "center" ? 1 : a === "right" ? 2 : 0];
    ab.dataset.k = "img"; ab.innerHTML = ic(A[2]); ab.title = w ? "Picture wraps on the " + w + ". Click to swap sides" : "Picture: " + A[3]; ab.classList.toggle("on", a !== "left");
  }
  /* spacing: letter and line spacing for the note, and the text position of the selection */
  function spacingPop(anchor) {
    if (toggleOff(anchor)) return;
    var wrap = el("div", "spc"), pos = function () { var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } }; return q("superscript") ? "sup" : q("subscript") ? "sub" : "none"; };
    wrap.innerHTML = NoteBar.spacing({ ls: U.ls != null ? U.ls : 0, lh: U.lh != null ? U.lh : 1.72 }, colsNow());
    wrap.addEventListener("mousedown", function (e) { if (e.target.closest("[data-cl]")) e.preventDefault(); });
    wrap.addEventListener("click", function (e) { var b = e.target.closest("[data-cl]"); if (!b) return; setCols(+b.getAttribute("data-cl")); $$("[data-cl]", wrap).forEach(function (x) { x.setAttribute("aria-checked", colsNow() === +x.getAttribute("data-cl")); }); });
    var lim = { ls: [-100, 400, 0], lh: [0.8, 2.6, 1.72] };
    var set = function (key, v, from) {
      v = parseFloat(v); if (isNaN(v)) return;
      v = clamp(v, lim[key][0], lim[key][1]); v = key === "lh" ? Math.round(v * 100) / 100 : Math.round(v);
      U[key] = v === lim[key][2] ? undefined : v; saveUSoon(); applyEdPrefs();
      if (from !== "r") $('[data-spc="' + key + '"]', wrap).value = v;
      if (from !== "n") $('[data-spn="' + key + '"]', wrap).value = v;
    };
    var paintPos = function () { var p = pos(); $$("[data-pos]", wrap).forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-pos") === p); }); };
    wrap.addEventListener("input", function (e) { var k = e.target.getAttribute("data-spc"); if (k) set(k, e.target.value, "r"); });
    wrap.addEventListener("change", function (e) { var k = e.target.getAttribute("data-spn"); if (k) set(k, e.target.value, "x"); });
    wrap.addEventListener("keydown", function (e) { var k = e.target.getAttribute("data-spn"); if (k && e.key === "Enter") { e.preventDefault(); set(k, e.target.value, "x"); } });
    wrap.addEventListener("mousedown", function (e) { if (e.target.closest("[data-pos]")) e.preventDefault(); });
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pos]"); if (!b) return;
      var want = b.getAttribute("data-pos"), now = pos();
      if (now !== "none") exec(now === "sup" ? "superscript" : "subscript");
      if (want !== "none" && want !== now) exec(want === "sup" ? "superscript" : "subscript");
      paintPos();
    });
    popAt(anchor, wrap, { cls: "spc-pop" }); paintPos();
  }
  function listKind() {
    var b = curBlock(), li = b && b.closest && b.closest("li"), lst = li && li.parentElement;
    if (!lst || !ed.contains(lst)) return "none";
    return lst.classList.contains("checklist") ? "check" : lst.tagName === "OL" ? "ol" : "ul";
  }
  function cycleList() {
    var k = listKind();
    if (k === "none") exec("insertUnorderedList");
    else if (k === "ul") exec("insertOrderedList");
    else if (k === "ol") { exec("insertUnorderedList"); toggleChecklist(); }
    else { toggleChecklist(); exec("insertUnorderedList"); }
    paintTools();
  }
  function paintTools() {
    if (!cur) return;
    var q = function (c) { try { return document.queryCommandState(c); } catch (e) { return false; } };
    var on = function (c, v) { var b = $('#toolbar [data-cmd="' + c + '"]'); if (b) b.classList.toggle("on", !!v); };
    var r = rangeIn(), b = curBlock();
    var inChk = !!(b && b.closest && b.closest("ul.checklist"));
    on("bold", r && q("bold") && !(b && /^H[1-3]$/.test(b.tagName))); on("italic", r && q("italic")); on("underline", r && q("underline")); on("strike", r && q("strikeThrough"));
    var lb = $('#toolbar [data-cmd="list"]');
    if (lb) { var lk = r ? listKind() : "none", st = LIST_STEPS[lk]; if (lb.dataset.k !== lk) { lb.dataset.k = lk; lb.innerHTML = ic(st[0]); } lb.classList.toggle("on", lk !== "none"); lb.title = st[1]; lb.setAttribute("aria-label", "List style: " + st[1]); }
    var ab = $('#toolbar [data-cmd="align"]');
    if (ab) { var ai = r ? alignNow() : 0, A = ALIGNS[ai]; if (ab.dataset.k !== A[0]) { ab.dataset.k = A[0]; ab.innerHTML = ic(A[2]); } ab.title = A[3]; ab.setAttribute("aria-label", "Align: " + A[3]); ab.classList.toggle("on", ai > 0); }
    on("code", r && closestIn("code", r.startContainer) && !closestIn("pre", r.startContainer));
    on("link", r && closestIn("a", r.startContainer));
    on("quote", b && closestIn("blockquote", b)); on("codeblock", b && b.tagName === "PRE");
    var swc = $("#sw-color"); if (swc && r) { var col = getComputedStyle(nodeEl(r.startContainer)).color; swc.style.background = col; }
  }

  /* ================================================================ popovers and menus */
  var pops = [];
  function dropPop(p) { p.remove(); if (p._onClose) { var f = p._onClose; p._onClose = null; f(); } if (p._anchor && p._anchor.setAttribute) p._anchor.setAttribute("aria-expanded", "false"); }
  function closePops(except) { pops = pops.filter(function (p) { if (p === except) return true; dropPop(p); return false; }); }
  /* a second click on the button that opened a menu closes it */
  function toggleOff(anchor) {
    var p = pops.filter(function (x) { return x._anchor === anchor; })[0];
    if (!p) return false;
    dropPop(p); pops = pops.filter(function (x) { return x !== p; });
    return true;
  }
  function isOpenFor(anchor) { return pops.some(function (x) { return x._anchor === anchor; }); }
  /* clicking the button that opened a menu again closes it, everywhere (not only where the button asked for it) */
  var justShut = null, justShutAt = 0;
  function popAt(anchor, node, opt) {
    opt = opt || {};
    var ev = window.event;
    if (anchor && anchor.nodeType === 1 && ev && /^(click|pointerup|mouseup)$/.test(ev.type) && ev.target && anchor.contains(ev.target) &&
        (isOpenFor(anchor) || (justShut === anchor && Date.now() - justShutAt < 600))) {
      toggleOff(anchor); justShut = null;
      var dummy = el("div", "pop " + (opt.cls || "")); dummy.appendChild(node); return dummy;
    }
    closePops(opt.keep);
    hideTip();
    var p = el("div", "pop " + (opt.cls || "")); p.appendChild(node);
    if (anchor && anchor.nodeType === 1) p._anchor = anchor;
    (anchor && anchor.closest && anchor.closest("dialog[open]") || document.body).appendChild(p); pops.push(p); /* a dialog covers the page, so its menus go inside it */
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
      var tog = typeof it[4] === "boolean";
      var b = el("button", "mi" + (tog ? " mi-tog" : ""), (it[0] ? ic(it[0]) : "") + "<span>" + esc(it[1]) + "</span>" + (it[3] ? '<span class="k">' + esc(it[3]) + "</span>" : "") + (tog ? '<span class="sw" aria-hidden="true"></span>' : ""));
      b.type = "button"; b.setAttribute("role", tog ? "menuitemcheckbox" : "menuitem");
      if (tog) b.setAttribute("aria-checked", it[4] ? "true" : "false");
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () { if (tog) { var v = it[2](); b.setAttribute("aria-checked", v ? "true" : "false"); return; } closePops(); it[2](); });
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
     o: { items: [{ v, l, g (group), c (colour dot), icon, hint, k (shortcut), html, short, img, cls, run() (does something instead of being chosen) }], value, onChange(v),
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
      api.chose = true;
      toggleOff(b);
      if (saved) { ed.focus(); sel().removeAllRanges(); sel().addRange(saved); saved = null; }
      var pick = find(v); if (pick && pick.run) return pick.run();
      var changed = v !== api.value; api.value = v; paint();
      if (changed || o.always) o.onChange(v);
      if (!o.keepSel) b.focus();
    }
    function open(kb) {
      if (toggleOff(b)) return;
      saved = o.keepSel && rangeIn() ? rangeIn().cloneRange() : null;
      api.chose = false; if (o.onOpen) o.onOpen();
      var list = el("div", "menu dd-list"), opts = [], g = null; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", o.label);
      api.items.forEach(function (it) {
        if (it.g != null && it.g !== g) { g = it.g; if (g) list.appendChild(el("div", "mh", esc(g))); }
        var on = it.v === api.value;
        var x = el("button", "mi dd-opt" + (on ? " on" : "") + (it.cls ? " " + it.cls : ""), (it.img ? '<img src="' + it.img + '" alt="">' : "") + (it.c ? '<i class="dd-dot" style="background:' + it.c + '"></i>' : "") + (it.icon ? ic(it.icon) : "") +
          '<span class="dd-ol">' + (it.html || esc(it.l)) + (it.hint ? "<small>" + esc(it.hint) + "</small>" : "") + "</span>" + (it.k ? '<span class="k">' + esc(it.k) + "</span>" : "") + '<span class="dd-ck">' + ic("tick") + "</span>");
        x.type = "button"; x.tabIndex = -1; x.setAttribute("role", "option"); x.setAttribute("aria-selected", on ? "true" : "false");
        x.addEventListener("mousedown", function (e) { e.preventDefault(); });
        x.addEventListener("click", function () { choose(it.v); });
        x.addEventListener("mousemove", function () { act(opts.indexOf(x), false); });
        opts.push(x); list.appendChild(x);
      });
      if (o.filter) { /* a search box on top of a long list */
        var fq = el("input", "dd-q ta-plain"); fq.type = "search"; fq.placeholder = o.filter; fq.setAttribute("aria-label", o.filter); fq.autocomplete = "off"; list.insertBefore(fq, list.firstChild);
        fq.addEventListener("input", function () {
          var q = fq.value.trim().toLowerCase(), first = -1; opts.forEach(function (x, j) { var it = api.items[j], hit = (it.l + " " + (it.g || "")).toLowerCase().indexOf(q) >= 0; x.hidden = !hit; if (hit && first < 0) first = j; });
          $$(".mh", list).forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && !n.classList.contains("mh")) { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
          if (first >= 0) act(first, "init");
        });
      }
      var p = popAt(b, list, { right: o.right, keep: o.keep }); p.dataset.dd = 1; if (o.onList) o.onList(list);
      p._onClose = function () { if (o.onClose) o.onClose(api.chose); };
      list.style.minWidth = b.offsetWidth + "px";
      if (o.right) { var rr = b.getBoundingClientRect(); p.style.left = Math.max(8, rr.right - p.offsetWidth) + "px"; }
      var idx = 0;
      function act(i, focus) { idx = (i + opts.length) % opts.length; if (o.onHover && focus !== "init") o.onHover(api.items[idx].v); opts.forEach(function (x, j) { x.classList.toggle("act", j === idx); }); if (focus !== false) { opts[idx].scrollIntoView({ block: "nearest" }); if (kb && !(o.filter && document.activeElement === fq)) opts[idx].focus({ preventScroll: true }); } }
      act(Math.max(0, api.items.indexOf(find(api.value))), "init");
      var typed = "", typedT = 0;
      nav = function (e) {
        var k = e.key, inQ = e.target.classList && e.target.classList.contains("dd-q"), go = function (d) { var n = idx; do { n = (n + d + opts.length) % opts.length; } while (opts[n].hidden && n !== idx); act(n, inQ ? "init" : undefined); };
        if (inQ && k !== "ArrowDown" && k !== "ArrowUp" && k !== "Enter" && k !== "Escape" && k !== "Tab") { e.stopPropagation(); return; }
        if (k === "ArrowDown") { e.preventDefault(); go(1); }
        else if (k === "ArrowUp") { e.preventDefault(); go(-1); }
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
  function swatchMenu(anchor, kind, keepPop) {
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
    popAt(anchor, g, { keep: keepPop });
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
  document.addEventListener("mousedown", function (e) {
    if (!pops.length || e.target.closest(".pop")) return;
    var own = pops.filter(function (p) { return p._anchor && p._anchor.contains && p._anchor.contains(e.target); })[0];
    if (own) { justShut = own._anchor; justShutAt = Date.now(); }
    if (!e.target.closest("[aria-haspopup]")) closePops();
  });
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
  function addImages(files, range, done) {
    files = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length || !cur || cur.trashed) return false;
    Promise.all(files.map(function (f) { return f.type === "image/gif" ? new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(f); }) : shrink(f); })).then(function (urls) { /* GIFs stay animated */
      ed.focus();
      if (range) { sel().removeAllRanges(); sel().addRange(range); } else if (!rangeIn()) placeCaret(ed, false);
      if (urls.length > 1) { /* several at once: side by side, three to a row */
        var h = ""; for (var i = 0; i < urls.length; i += 3) { var g = urls.slice(i, i + 3); h += g.length > 1 ? '<div class="pics">' + g.map(function (u) { return '<img src="' + u + '" alt="">'; }).join("") + "</div>" : '<p><img src="' + g[0] + '" alt="" data-w="l"></p>'; }
        change(function () { insertBlockHTML(h); }); return IMG.refresh();
      }
      insertHTML('<img src="' + urls[0] + '" alt="" data-w="l">'); if (done) done(urls[0]);
    }).catch(function () { toast("That image couldn't be read."); });
    return true;
  }
  $("#file-img").addEventListener("change", function (e) { addImages(e.target.files); e.target.value = ""; });
  var selImg = null;
  /* a picked picture: note-image.js draws its bar and corners. Delete or Backspace removes it */
  function pickImg(img) { if (img) closePops(); IMG.pick(img); }
  /* drag a picture to move it: drop it where the caret lands. On the scroller: opening a note swaps in a fresh editor */
  var dragImg = null;
  var dropLine = null;
  function dropSpot(e) {
    var t = document.elementFromPoint(e.clientX, e.clientY), b = t && ed.contains(t) ? topBlock(t) : null;
    if (!b) { var kids = [].slice.call(ed.children); b = kids.filter(function (k) { return k.getBoundingClientRect().top < e.clientY; }).pop() || kids[0]; if (!b) return null; }
    var r = b.getBoundingClientRect();
    return { b: b, before: e.clientY < r.top + r.height / 2, r: r };
  }
  function imgBlock(im) {
    var em = im.closest(".emb"); if (em) return em;
    var p = im.parentNode;
    if (p && p.parentNode === ed && !p.textContent.replace(/\u200b/g, "").trim() && p.querySelectorAll("img").length === 1) return p;
    return null;
  }
  scroller.addEventListener("dragstart", function (e) {
    var eb = e.target.closest && e.target.closest(".emb-bar");
    if (eb && ed.contains(eb) && !eb.closest(".emb.full")) {
      dragImg = eb.parentNode; pickImg(null); closePops();
      e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/x-img", "1");
      try { e.dataTransfer.setDragImage(dragImg, 24, 16); } catch (x) {}
      dragImg.classList.add("emb-moving");
      if (!dropLine) { dropLine = el("div", "img-drop"); document.body.appendChild(dropLine); }
      return;
    }
  });
  scroller.addEventListener("dragend", function () { if (dragImg && dragImg.classList) dragImg.classList.remove("emb-moving"); dragImg = null; if (dropLine) dropLine.hidden = true; });
  scroller.addEventListener("dragover", function (e) {
    if (!dragImg) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    var sp = dropSpot(e); if (!sp || !dropLine) return;
    var er = ed.getBoundingClientRect();
    dropLine.hidden = false; dropLine.style.left = er.left + "px"; dropLine.style.width = er.width + "px";
    dropLine.style.top = ((sp.before ? sp.r.top : sp.r.bottom) - 2) + "px";
  }, true);
  scroller.addEventListener("drop", function (e) {
    if (!dragImg) return;
    e.preventDefault(); e.stopPropagation();
    var im = dragImg; dragImg = null; if (dropLine) dropLine.hidden = true; im.classList.remove("emb-moving");
    var sp = dropSpot(e); if (!sp) return;
    var mv = imgBlock(im), from = im.parentNode;
    if (mv && (sp.b === mv || mv.contains(sp.b))) return;
    if (!mv) { mv = el("p"); mv.appendChild(im); }
    ed.insertBefore(mv, sp.before ? sp.b : sp.b.nextSibling);
    if (from && from !== ed && from !== mv && from.isConnected && !from.textContent.trim() && !from.querySelector("img,.emb")) from.remove();
    if (im.tagName === "IMG") pickImg(im); else if (im._inst && typeof sizeBoard === "function") sizeBoard(im);
    onEdit();
  }, true);
  /* browsers put a new list inside the paragraph it was made in; saved like that it comes back with empty lines around it. It goes next to the paragraph */
  function liftLists() {
    var bad = $$("p>ul,p>ol", ed); if (!bad.length) return; var q = sel(), keep = q.rangeCount && ed.contains(q.anchorNode) ? [q.anchorNode, q.anchorOffset, q.focusNode, q.focusOffset] : null;
    bad.forEach(function (l) { var p = l.parentNode, tail = el("p"); while (l.nextSibling) tail.appendChild(l.nextSibling); p.after(l); if (tail.textContent.trim() || tail.querySelector("img,.math")) l.after(tail); if (!p.textContent.replace(/\u200b/g, "").trim() && !p.querySelector("img,.math,.emb")) p.remove(); });
    if (keep && keep[0].isConnected && keep[2].isConnected) try { q.setBaseAndExtent(keep[0], keep[1], keep[2], keep[3]); } catch (e) {}
  }
  function imgDo(fn, im, v) { change(function () { fn(im, v); }); IMG.refresh(); }
  function imgWidth(im, pw) { var h = im.closest(".emb"); if (h) { im.parentNode.style.width = pw + "%"; h.setAttribute("data-pw", pw); h.style.setProperty("--pw", pw + "%"); } else { im.style.width = pw + "%"; im.setAttribute("data-pw", pw); im.removeAttribute("data-w"); } }
  /* a crop: the note gets the cut-out part, the whole picture stays on this device */
  function imgCropped(im, u, o) {
    var file = u !== im, keep = o.orig || !o.blob ? Promise.resolve(o.orig) : saveBlob(new File([o.blob], "picture", { type: o.blob.type }), { att: true, note: cur.id }).then(function (m) { return m.id; });
    return keep.then(function (oid) {
      var mark = function () { if (o.whole) { u.removeAttribute("data-orig"); u.removeAttribute("data-crop"); } else { u.setAttribute("data-orig", oid); u.setAttribute("data-crop", o.crop); } };
      if (!file) return (o.whole ? shrink(new File([o.blob], "p", { type: o.blob.type })) : Promise.resolve((function () { var q = 0.86, d = o.canvas.toDataURL("image/webp", q); while (d.length > 700e3 && q > 0.4) { q -= 0.12; d = o.canvas.toDataURL("image/webp", q); } return d; })())).then(function (src) { change(function () { im.src = src; mark(); }); return im; });
      return (o.whole ? Promise.resolve({ id: oid }) : new Promise(function (ok, no) { o.canvas.toBlob(function (b) { if (b) ok(b); else no(); }, "image/webp", 0.93); }).then(function (b) { return saveBlob(new File([b], u.getAttribute("data-name") || "picture", { type: "image/webp" }), { att: true, note: cur.id }); })).then(function (m) {
        change(function () { u.setAttribute("data-file", m.id); mark(); unhydrate(u); hydrate(u); }); return new Promise(function (ok) { setTimeout(function () { ok(u.querySelector("img")); }, 250); });
      });
    });
  }
  /* a picture never sits inside a line of text: it moves to its own line, in front of the text */
  function liftImages() {
    $$("img", ed).forEach(function (im) {
      var b = im.parentNode; if (!b || im.closest(".emb") || im.hasAttribute("data-wrap")) return;
      if (b === ed) { var w = el("p"); ed.insertBefore(w, im); w.appendChild(im); return; }
      if (b.parentNode !== ed || !/^(P|H1|H2|H3)$/.test(b.tagName) || !b.textContent.replace(/\u200b/g, "").trim()) return;
      var p = el("p"); ed.insertBefore(p, b); p.appendChild(im);
    });
  }

  /* ================================================================ table tools */
  function cellOf(n) { return closestIn("td,th", n); }
  function tableTools(cell) {
    $$(".cur", ed).forEach(function (x) { x.classList.remove("cur"); });
    if (!cell || !TBL) return;
    cell.classList.add("cur"); TBL.at(cell);
  }
  function tableBar(t, box) {
    hideTip(); var p = popAt(t.getBoundingClientRect(), box, { above: true, keep: null }); p.dataset.float = 1; p.dataset.table = 1;
    var r = t.getBoundingClientRect(), s = scroller.getBoundingClientRect(); p.style.left = Math.max(s.left + 6, Math.min(r.left + r.width / 2 - p.offsetWidth / 2, s.right - p.offsetWidth - 6)) + "px"; p.style.top = Math.max(s.top + 6, r.top - p.offsetHeight - 24) + "px"; return p;
  }
  var barOff = function () { pops = pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); };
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
    ["math", "Equation", "sigma", "Maths, with its own keyboard", insertMath, "math formula latex equation"],
    ["smarteq", "Smart equation", "spark", "Type maths your own way", function () { insertSmart(); }, "math formula ai words equation smart"],
    ["diagram", "Diagram", "diagram", "Flowchart, timeline, mind map and more", insertDiagram, "mermaid flowchart mindmap"],
    ["chart", "Chart", "chart", "Bars, lines, a pie or a radar", function () { insertDiagram("Bar chart"); }, "graph bar line pie radar plot data"],
    ["yt", "YouTube video", "yt", "Or just paste its link", askYt, "video embed"],
    ["cols2", "2 columns", "wide", "Side by side", function () { ed.focus(); setCols(2); }, "columns split layout"],
    ["cols3", "3 columns", "wide", "Side by side", function () { ed.focus(); setCols(3); }, "columns split layout"],
    ["hr", "Divider", "hr", "A line across", function () { insertBlockHTML("<hr>"); }, "line rule separator"],
    ["image", "Image", "image", "Upload a picture", function () { $("#file-img").click(); }, "picture photo"],
    ["link", "Link", "link", "Add a web link", function () { openLink(); }, "url"],
    ["date", "Today's date", "date", "Insert the date", insertDate, "time now"],
    ["ai-sum", "AI: create summary", "spark", "A summary section at the bottom", function () { aiRun("summary"); }, "ai"],
    ["ai-fmt", "AI: tidy into study notes", "spark", "Headings, lists, terms", function () { aiRun("format"); }, "ai format"],
    ["ai-dg", "AI: create a diagram", "spark", "A picture of what the note says", function () { aiRun("diagram"); }, "ai mermaid flowchart chart"],
    ["ai-map", "AI: concept map", "spark", "The note as a mind map", function () { aiRun("conceptmap"); }, "ai mind map"],
    ["ai-eq", "AI: clean up equations", "spark", "Typed maths to real equations", function () { aiRun("equations"); }, "ai math latex"],
    ["voice", "Voice note", "mic", "Record, get the words and a summary", function () { openAi(); recordVoice(); }, "audio lecture transcript"],
    ["photo", "Photo to text", "camera", "Read a whiteboard or handwriting", function () { openAi(); $("#file-ocr").click(); }, "ocr scan picture"],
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
    var items = SLASH.filter(function (it) { return !q || (it[1] + " " + it[5] + " " + it[0]).toLowerCase().indexOf(q) >= 0; }); if (q) { var first = function (it) { return it[1].toLowerCase().indexOf(q) === 0 ? 0 : 1; }; items.sort(function (a, b) { return first(a) - first(b); }); }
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
    var cb = B("color", "color", "Text colour", function () { swatchMenu(cb, "color", bubble); }), hb = B("hl", "hl", "Highlight", function () { swatchMenu(hb, "hl", bubble); });
    B("link", "link", "Link", function () { hideBubble(); openLink(); });
    var mb = B("more", "more", "More", function () {
      var blk = function (t) { return function () { exec("formatBlock", "<" + t + ">"); hideBubble(); }; };
      menuAt(mb, [
        ["heading", "Heading 1", blk("h1"), MOD + (MAC ? "⌥" : "Alt+") + "1"], ["heading", "Heading 2", blk("h2"), MOD + (MAC ? "⌥" : "Alt+") + "2"], ["heading", "Heading 3", blk("h3"), MOD + (MAC ? "⌥" : "Alt+") + "3"], ["notes", "Normal text", blk("p"), MOD + (MAC ? "⌥" : "Alt+") + "0"],
        null,
        ["quote", "Quote", function () { setBlock("blockquote"); hideBubble(); }], ["codeblock", "Code block", function () { setBlock("pre"); hideBubble(); }],
        ["indent", "Indent", function () { exec("indent"); }, "Tab"], ["outdent", "Outdent", function () { exec("outdent"); }, "⇧Tab"],
        ["sub", "Subscript", function () { exec("subscript"); }], ["sup", "Superscript", function () { exec("superscript"); }],
        null,
        ["clear", "Clear formatting", function () { clearFormat(); hideBubble(); }]
      ], { keep: bubble });
    });
    mb.setAttribute("aria-haspopup", "menu");
    bar.appendChild(el("span", "tb-sep"));
    var ai = el("button", "tb-b ai-mini", ic("spark") + "<span>Ask AI</span>" + ic("down", ' class="car"')); ai.type = "button"; ai.setAttribute("aria-haspopup", "menu");
    ai.addEventListener("mousedown", function (e) { e.preventDefault(); });
    ai.addEventListener("click", function () {
      captureAiRange();
      menuAt(ai, ["Selected text"].concat(aiMenu(), [null, ["send", "Ask AI to\u2026", function () { openAi(); setTimeout(function () { var t = $("#ai-ask"); if (t) t.focus(); }, 30); }]]), { keep: bubble });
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
    if (img && ed.contains(img)) { pickImg(img); return; } /* no preventDefault: that would stop the picture being dragged */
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
    sizeTyped();
    if (/^insert(Text|CompositionText|ReplacementText)$/.test(e.inputType || "") && !e.isComposing) { var q = sel(), qn = q.anchorNode, last = qn && qn.nodeType === 3 && q.anchorOffset ? qn.nodeValue.charAt(q.anchorOffset - 1) : e.data; if (last) mdShortcuts(last === "\u00a0" ? " " : last); }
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
    if (selImg && (k === "Backspace" || k === "Delete")) { IMG.remove(selImg); closePops(); e.preventDefault(); return; }
    if (mod && !e.altKey) {
      var lk = k.toLowerCase();
      if (lk === "k") { e.preventDefault(); openLink(); return; }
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
      var eqs = b && b.tagName === "P" && $$(".math[data-block]", b); if (eqs && eqs.length === 1 && LISTS.hollow(b, eqs[0])) { EQ.tab(eqs[0], e.shiftKey); return; }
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
      if (b.tagName === "P" && /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(b.textContent)) { e.preventDefault(); var hr = document.createElement("hr"), np = b.nextElementSibling; b.replaceWith(hr); if (!np || !/^(P|H1|H2|H3|UL|OL)$/.test(np.tagName)) { np = el("p", "", "<br>"); hr.after(np); } placeCaret(np, true); onEdit(); return; }
      if (/^H[1-3]$/.test(b.tagName) && r.collapsed && caretAtEnd(b, r)) { e.preventDefault(); var np2 = el("p", "", "<br>"); b.after(np2); placeCaret(np2, true); onEdit(); return; }
      var cl = b.closest(".callout,.cols");
      if (cl && b.tagName === "P" && !b.textContent.trim() && b === cl.lastElementChild && cl.children.length > 1) { e.preventDefault(); b.remove(); var np3 = el("p", "", "<br>"); cl.after(np3); placeCaret(np3, true); onEdit(); return; }
      var li = b.closest("li");
      if (li && li.parentElement.classList.contains("checklist")) setTimeout(function () { var nb = curBlock(), nl = nb && nb.closest("li"); if (nl && nl !== li && nl.parentElement.classList.contains("checklist")) nl.setAttribute("data-checked", "false"); }, 0);
    }
    if (k === "Backspace" && b && r.collapsed && caretAtStart(b, r)) {
      /* in front of a picture, an equation or a file: only the bullet goes, the thing stays */
      var bl = b.closest("li"), th = bl && $("img,.math,.emb,.pics", bl); if (th && !th.matches(".math") && th.closest(".emb,.pics")) th = th.closest(".pics") || th.closest(".emb");
      if (th && LISTS.own(th) && th.compareDocumentPosition(r.startContainer) !== 0 && beforeIt(r, th)) { e.preventDefault(); change(function () { LISTS.undot(th); var c = document.createRange(); c.setStartBefore(th); c.collapse(true); sel().removeAllRanges(); sel().addRange(c); }); return; }
      if (/^H[1-3]$|^PRE$/.test(b.tagName)) { e.preventDefault(); exec("formatBlock", "<p>"); return; }
      if (closestIn("blockquote", b) && b.tagName !== "LI") { e.preventDefault(); setBlock("blockquote"); return; }
      var cl2 = b.closest(".callout,.cols");
      if (cl2 && b === cl2.firstElementChild) { e.preventDefault(); while (cl2.firstChild) cl2.parentNode.insertBefore(cl2.firstChild, cl2); cl2.remove(); placeCaret(b, true); onEdit(); return; }
    }
    if (k === "Escape") { hideBubble(); closePops(); }
  });
  function beforeIt(r, th) { var t = document.createRange(); t.selectNode(th); return r.compareBoundaryPoints(Range.START_TO_START, t) <= 0; }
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
    var top = (b.tagName === "P" || (b.tagName === "DIV" && !b.querySelector("div,p,ul,ol,table"))) && (b.parentNode === ed || b.parentNode.matches(".callout,.cols"));
    var strip = function () { var r = document.createRange(); r.selectNodeContents(b); r.setEnd(n, off); s.removeAllRanges(); s.addRange(r); document.execCommand("delete", false, null); };
    /* "# ", "- ", "1. ", "[] " and "> " at the start of any line: paragraphs, headings, boxes, columns, table cells, after a soft line break */
    if (/^\s$/.test(ch)) {
      var brs = $$("br", b).filter(function (x) { return x.compareDocumentPosition(n) & 4; }), lastBr = brs.pop(), ln = document.createRange(); if (lastBr) ln.setStartAfter(lastBr); else ln.setStart(b, 0); ln.setEnd(n, off);
      var h2 = ln.toString().replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " "), m = h2.match(/^\s*(#{1,6}|[-*+\u2022\u2013]|\d{1,3}[.)]|\[(?: |x|X)?\]|>)\s$/), tn = b.tagName, li0 = tn === "LI" ? b : null;
      if (m && !(li0 && li0.closest(".checklist")) && !(li0 && /^[#>[]/.test(m[1]))) {
        var k = m[1], num = /^\d/.test(k), want = num ? "OL" : "UL";
        if (li0 && (li0.parentNode.tagName === want)) { /* already that kind of list: leave the text alone */ }
        else {
          s.removeAllRanges(); s.addRange(ln); document.execCommand("delete", false, null);
          if (lastBr) { document.execCommand("delete", false, null); document.execCommand("insertParagraph", false, null); }
          if (k[0] === "#") { exec("formatBlock", "<h" + Math.min(3, k.length) + ">"); return; }
          if (k === ">") { exec("formatBlock", "<blockquote>"); return; }
          if (/^H[1-3]$/.test(tn)) exec("formatBlock", "<p>");
          if (k[0] === "[") { toggleChecklist(); if (/x/i.test(k)) { var cl0 = curBlock() && curBlock().closest("li"); if (cl0) cl0.setAttribute("data-checked", "true"); } return; }
          exec(num ? "insertOrderedList" : "insertUnorderedList"); var st0 = parseInt(k, 10), ol0 = num && curBlock() && curBlock().closest("ol"); if (ol0 && st0 > 1 && ol0.children.length === 1) ol0.setAttribute("start", st0); return;
        }
      }
    }
    var dm = ch === "$" && /(\$\$?)([^\s$](?:[^$]*[^\s$])?)\1$/.exec(head); /* $x^2$ in the line, $$x^2$$ on its own */
    if (dm && head.charAt(head.length - dm[0].length - 1) !== "$" && /[a-zA-Z=\\]/.test(dm[2]) && off >= dm[0].length) {
      var dr = document.createRange(); dr.setStart(n, off - dm[0].length); dr.setEnd(n, off); s.removeAllRanges(); s.addRange(dr);
      if (dm[1] === "$$" && (top || b.tagName === "LI") && b.textContent.replace(/\u200b/g, "").trim() === dm[0]) { document.execCommand("delete", false, null); insertBlockHTML("<p>" + HubMath.span(MathRead.guess(dm[2]), true) + "</p>"); } else insertHTML(HubMath.span(MathRead.guess(dm[2])) + "\u200b"); onEdit(); return;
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
    var ps = NoteClean.pics(cd).concat([].filter.call(cd.files || [], function (f) { return !/^image\//.test(f.type); }));
    if (ps.length) { e.preventDefault(); attachFiles(ps); return; }
    var r = rangeIn(), inPre = r && closestIn("pre", r.startContainer);
    var html = cd.getData("text/html"), text = cd.getData("text/plain"), vid = !inPre && (!r || r.collapsed) && HubPlayer.yt(text), cell0 = r && cellOf(r.startContainer);
    e.preventDefault();
    if (vid) return insertYt(vid);
    if (!inPre && TBL) { /* a table, from a spreadsheet, a PDF, Markdown or plain columns */
      var hasT = /<table[\s>]/i.test(html), rich = /<(p|li|h[1-6]|pre|code)[\s>]/i.test(html), rows = hasT || (rich && text.indexOf("\t") < 0) ? null : TBL.rowsOf(text);
      if (hasT && cell0) { var td = document.createElement("div"); td.innerHTML = clean(html); var tt = td.querySelector("table"); rows = tt && [].map.call(tt.rows, function (x) { return [].map.call(x.cells, function (y) { return y.textContent.replace(/\s+/g, " ").trim(); }); }); }
      if (rows && cell0) return TBL.fill(rows);
      if (rows) return change(function () { insertBlockHTML(TBL.html(rows)); });
    }
    if (inPre || (!html && !text)) { document.execCommand("insertText", false, text || ""); onEdit(); return; }
    if (html && !/^\s*<meta[^>]*>\s*$/i.test(html)) {
      var own = /class="(callout|checklist)"/.test(html) && /data-(kind|checked)/.test(html);
      var c = clean(html.replace(/<!--[\s\S]*?-->/g, ""), own);
      if (/<table/.test(c)) { /* first row of plain cells that reads like headings */
        var hd = document.createElement("div"); hd.innerHTML = c; $$("table", hd).forEach(function (t) { if (t.tHead || t.querySelector("th") || t.querySelector("[rowspan],[colspan]")) return; if (NoteTable.headed([].map.call(t.rows, function (x) { return [].map.call(x.cells, function (y) { return y.textContent.trim(); }); }))) { var f = t.rows[0], h = t.createTHead(); [].slice.call(f.cells).forEach(function (y) { var n = document.createElement("th"); n.innerHTML = y.innerHTML; y.replaceWith(n); }); h.appendChild(f); } }); c = hd.innerHTML;
        if (hd.children.length === 1 && hd.firstElementChild.tagName === "TABLE") return change(function () { insertBlockHTML(c); });
      }
      if (c.trim()) { document.execCommand("insertHTML", false, c); onEdit(); return; }
      if (/<img[\s>]/i.test(html)) return toast(NoteClean.noPic);
    }
    if (/\\\(|\\\[|\$\$|\$[^$\n]*[\\^_=][^$\n]*\$/.test(text)) { document.execCommand("insertHTML", false, clean(HubMath.fromAi(mdToHtml(text, true)))); onEdit(); return; }
    var lines = text.split(/\r?\n/), mdish = lines.filter(function (l) { return /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>\s|```|\|.*\|)/.test(l) || /\*\*[^*]+\*\*/.test(l); }).length;
    if (mdish >= 2 || (mdish >= 1 && lines.length >= 3)) { document.execCommand("insertHTML", false, clean(mdToHtml(text, true))); onEdit(); return; }
    if (/^https?:\/\/\S+$/.test(text.trim()) && r && !r.collapsed) { exec("createLink", text.trim()); return; }
    document.execCommand("insertText", false, text); onEdit();
  });
  /* a picture pasted while nothing is being typed in, or in the title, still goes into the note */
  document.addEventListener("paste", function (e) {
    if (e.defaultPrevented || !cur || cur.trashed || !e.clipboardData || app.classList.contains("file-mode") || document.querySelector("dialog[open]")) return;
    if (e.target !== titleEl && e.target !== document.body && !(paper.contains(e.target) && !e.target.closest("input,textarea,select"))) return;
    var ps = NoteClean.pics(e.clipboardData); if (!ps.length) return; e.preventDefault(); attachFiles(ps, noteSpot());
  });
  /* dropping files into a note: no big overlay, just a caret where the file will land */
  var fileDrag = false, dropCaret = null;
  function isFileDrag(e) { var ty = [].slice.call(e.dataTransfer && e.dataTransfer.types || []); return ty.indexOf("Files") >= 0 || !!(dragNode && dragNode.k === "file"); }
  function dropAt(e) { var at = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null; return at && ed.contains(at.startContainer) ? at : null; }
  function hideDropCaret() { fileDrag = false; if (dropCaret) dropCaret.hidden = true; }
  scroller.addEventListener("dragover", function (e) {
    if (dragImg || !cur || cur.trashed || !isFileDrag(e)) return;
    e.preventDefault(); try { e.dataTransfer.dropEffect = "copy"; } catch (x) {}
    fileDrag = true;
    if (!dropCaret) { dropCaret = el("div", "drop-caret"); document.body.appendChild(dropCaret); }
    var at = dropAt(e), r = null;
    if (at) { var rs = at.getClientRects(); r = rs.length ? rs[0] : null; if (!r || (!r.height && !r.top)) { var b = topBlock(nodeEl(at.startContainer) || ed); r = b && b.getBoundingClientRect(); if (r) r = { left: r.left, top: r.top, height: Math.min(r.height, 28) }; } }
    if (!r) { var last = ed.lastElementChild, lr = last ? last.getBoundingClientRect() : ed.getBoundingClientRect(); r = { left: lr.left, top: lr.bottom + 4, height: 22 }; }
    dropCaret.hidden = false; dropCaret.style.left = (r.left - 1) + "px"; dropCaret.style.top = r.top + "px"; dropCaret.style.height = Math.max(16, r.height) + "px";
  });
  scroller.addEventListener("dragleave", function (e) { if (!e.relatedTarget || !scroller.contains(e.relatedTarget)) hideDropCaret(); });
  document.addEventListener("dragend", hideDropCaret, true);
  document.addEventListener("drop", function () { setTimeout(hideDropCaret, 0); }, true);
  scroller.addEventListener("drop", function (e) {
    if (!fileDrag || dragImg) return; e.preventDefault(); hideDropCaret();
    var fs = [].slice.call(e.dataTransfer.files || []), at = dropAt(e);
    if (!fs.length && dragNode && dragNode.k === "file") { if (at) { sel().removeAllRanges(); sel().addRange(at); } embedFile(dragNode.id); return; }
    if (fs.length) attachFiles(fs, at);
  });

  /* ================================================================ selection watching */
  var lastSpot = null; /* where the cursor was last: AI answers go there */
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
    var r = rangeIn(); if (r && closestIn(".ai-sug", r.startContainer)) return; /* reading a suggestion doesn't move the spot it's for */
    if (r) {
      if (!lastSpot || lastSpot.startContainer !== r.startContainer || lastSpot.startOffset !== r.startOffset) nextFs = 0;
      lastSpot = r.cloneRange(); captureAiRange(); if (U.ai) paintScope();
      var cell = cellOf(r.startContainer);
      if (cell && !cell.classList.contains("cur")) tableTools(cell);
      if (!cell && TBL && !TBL.picked()) TBL.leave(); if (!cell && $(".cur", ed)) { $$(".cur", ed).forEach(function (x) { x.classList.remove("cur"); }); pops = pops.filter(function (p) { if (p.dataset.table) { p.remove(); return false; } return true; }); }
    }
    if (!mouseDown) { if (r && !r.collapsed && !(SUG && closestIn(".ai-old,.ai-dim", r.startContainer))) showBubble(); else hideBubble(); }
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
    if (!cur || isDeck()) return;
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
    if (which === "ai" && overBoard()) return boardAi(v == null ? !app.classList.contains("ai-over") : v);
    setPane(which, v);
  }
  function setPane(which, v) {
    var pane = $("#" + which), btn = which === "ai" ? $("#ai-btn") : $("#ol-btn");
    if (v == null) { if (which === "ai" && app.classList.contains("ai-tab") && U.sideTab !== "ai") return sideTab("ai"); v = pane.hidden; }
    if (which === "ai" && v && ready) U.sideTab = "ai";
    if (v && small()) { var other = which === "ai" ? "outline" : "ai"; if (!$("#" + other).hidden) setPane(other, false); }
    pane.hidden = !v; btn.setAttribute("aria-pressed", v ? "true" : "false");
    if (which === "ai") { U.ai = v; if (v) { buildAi(); aiResizer(); applyWidths(); applyAiView(); paintScope(); } } else { U.outline = v; if (v) renderOutline(); }
    saveU(); if (which === "ai") syncTabs();
  }
  /* split view and a docked AI panel share one column, as two tabs. Only when both are open; the panels stay where they are in the page */
  var ready = false; setTimeout(function () { ready = true; }, 0);
  function syncTabs() {
    var on = !!U.split && !!$("#split") && !$("#ai").hidden && (U.aiView || "dock") === "dock" && !small(), ai = on && U.sideTab === "ai"; app.classList.toggle("ai-tab", on); app.classList.toggle("tab-ai", ai);
    $$("#split .sp-tabs button").forEach(function (b) { b.setAttribute("aria-selected", (b.getAttribute("data-sp") === "tab-ai") === ai); }); var x = $('#split .sp-top [data-sp="close"]'); if (x) { x.setAttribute("aria-label", ai ? "Close AI" : "Close split view"); x.setAttribute("data-tip", ai ? "Close AI" : "Close split view"); }
  }
  function sideTab(t) { U.sideTab = t; saveU(); syncTabs(); if (t === "ai") { paintScope(); var a = $("#ai-ask"); if (a) a.focus({ preventScroll: true }); } }
  addEventListener("resize", syncTabs);
  $("#ol-btn").addEventListener("click", function () { togglePane("outline"); });
  document.addEventListener("click", function (e) { var c = e.target.closest("[data-close]"); if (c) togglePane(c.getAttribute("data-close"), false); });

  /* ================================================================ AI */
  var aiEl = $("#ai"), AI = { busy: false, ctrl: null, out: "", last: null };
  var AI_ACTS = [
    ["voice", "mic", "Voice note"], ["photo", "camera", "Photo to text"], ["fix", "spell", "Fix spelling & grammar"], ["layout", "spark", "Format"], ["format", "wand", "Tidy into study notes"], ["conceptmap", "map", "Concept map"], ["equations", "sigma", "Clean up equations"], ["simplify", "smile", "Explain simply"],
    ["shorter", "shorter", "Make shorter"], ["longer", "longer", "Make longer"], ["summary", "summary", "Create summary"], ["keyterms", "book", "Key terms"],
    ["quiz", "quiz", "Practice questions"], ["flashcards", "cards", "Flashcards"], ["table", "table", "Turn into a table"], ["diagram", "diagram", "Create diagram"]
  ];
  var AI_HINT = { voice: "Record a lecture or a thought: you get the words and a summary", photo: "Reads a whiteboard, handwriting or a slide into the note", conceptmap: "The main ideas as a mind map you can put on a canvas", equations: "Finds maths typed as plain text and turns it into real equations", fix: "Corrects mistakes and changes nothing else", layout: "Your exact words, laid out well: headings, bullets, tables, real equations, code blocks", format: "Headings, bullet lists and bold terms", simplify: "Plain words a first-year student gets",
    shorter: "About half as long, keeps the key facts", longer: "More explanation and a short example", summary: "Reads the whole note and adds a summary section at the bottom", keyterms: "Each term with a one-line definition",
    quiz: "Questions with answers to test yourself", flashcards: "A front-and-back table to revise from", table: "Puts the facts in rows and columns", diagram: "A flowchart, timeline or other picture of it. Type what you want first, or it draws the note", continue: "Writes the next paragraph or two" };
  var REWRITES = { fix: 1, improve: 1, layout: 1, format: 1, simplify: 1, shorter: 1, longer: 1, equations: 1, table: 1, translate: 1 }; /* the answer is a new version of the text; anything else is added at the cursor */
  var AI_NAME = { voice: "Voice note", photo: "Text from the photo", conceptmap: "Concept map", equations: "Equations",  fix: "Fixed", improve: "Improved", layout: "Formatted", format: "Tidied", simplify: "Simpler", shorter: "Shorter", longer: "Longer", summary: "Summary", keyterms: "Key terms", quiz: "Practice questions", flashcards: "Flashcards", table: "Table", diagram: "Diagram", outline: "Outline", continue: "Next part", translate: "Translation", code: "Code", custom: "Result" };
  var LANGS = ["Khmer", "English", "French", "Chinese", "Japanese", "Korean", "Vietnamese", "Spanish"], lastLang = "Khmer";
  var LANG_NATIVE = { Khmer: "ភាសាខ្មែរ", English: "English", French: "Français", Chinese: "中文", Japanese: "日本語", Korean: "한국어", Vietnamese: "Tiếng Việt", Spanish: "Español" };
  /* turn into code: the languages a code block knows. The first lets the AI choose from what the text is about */
  var CODES = [["", "Best fit"], ["py", "Python"], ["js", "JavaScript"], ["ts", "TypeScript"], ["java", "Java"], ["c", "C"], ["cpp", "C++"], ["go", "Go"], ["rust", "Rust"], ["php", "PHP"], ["sql", "SQL"], ["sh", "Terminal"], ["html", "HTML"], ["css", "CSS"]], lastCode = "";
  function codeName(k) { return k ? (CODES.filter(function (c) { return c[0] === k; })[0] || [])[1] || "" : ""; }
  function codeMenu() { return ["Turn into code"].concat(CODES.map(function (c) { return [c[0] === lastCode ? "tick" : c[0] ? "" : "spark", c[1], function () { lastCode = c[0]; aiRun("code", { lang: c[0] }); }]; })); }
  function atSelection() { var r = rangeIn(); return r ? rangeRect(r) : ed; }
  function actLabel(L) {
    if (L.label) return L.label;
    if (L.action === "custom" || isL(L)) return L.ask;
    if (L.action === "translate") return "Translate into " + L.lang; if (L.action === "code") return "Turn into " + (codeName(L.lang) || "code");
    if (L.action === "diagram" && L.ask) return "Diagram: " + L.ask;
    for (var i = 0; i < AI_ACTS.length; i++) if (AI_ACTS[i][0] === L.action) return AI_ACTS[i][2];
    return AI_NAME[L.action] || "Result";
  }
  /* every tool that works on a selection, for the bar over selected text and the right-click menu */
  function aiMenu() {
    return AI_ACTS.filter(function (a) { return !{ voice: 1, photo: 1, summary: 1 }[a[0]]; }).map(function (a) { return [a[1], a[2], function () { aiRun(a[0]); }]; })
      .concat([["code", "Turn into code\u2026", function () { menuAt(atSelection(), codeMenu()); }], ["translate", "Translate into " + lastLang, function () { aiRun("translate", { lang: lastLang }); }], ["translate", "Another language\u2026", function () { var r = rangeIn(); menuAt(r ? rangeRect(r) : ed, ["Translate into"].concat(LANGS.map(function (l) { return ["", l, function () { aiRun("translate", { lang: l }); }, LANG_NATIVE[l] !== l ? LANG_NATIVE[l] : ""]; }))); }]]);
  }
  AI.msgs = []; AI.note = null;
  function buildAi() {
    if (aiEl.dataset.built) return; aiEl.dataset.built = 1;
    aiEl.innerHTML = '<div class="pane-h"><span>' + ic("spark") + 'AI assistant</span><span class="ph-r">' +
      '<button class="ib" type="button" data-chat="menu" aria-label="Chat menu" data-tip="Chat" aria-haspopup="menu">' + ic("more") + "</button>" +
      '<button class="ib" type="button" data-close="ai" aria-label="Close AI" title="Close AI (' + MOD + 'J)">' + ic("x") + "</button></span></div>" +
      '<div class="ai-chat" id="ai-chat" aria-live="polite"></div>' +
      '<div class="ai-comp">' +
      '<div class="ai-tools" role="toolbar" aria-label="AI tools">' + AI_ACTS.map(function (a) { return '<button type="button" class="ai-a"' + (/^(fix|simplify|shorter|longer)$/.test(a[0]) ? " data-box" : "") + ' data-ai="' + a[0] + '" data-tip="' + esc(a[2]) + '" data-hint="' + esc(AI_HINT[a[0]]) + '">' + ic(a[1]) + "<span>" + esc(a[2]) + "</span></button>"; }).join("") +
      '<button type="button" class="ai-a" data-box data-lang-menu data-tip="Translate" data-hint="Pick a language. Keeps the formatting, numbers and technical terms">' + ic("translate") + '<span>Translate</span></button><button type="button" class="ai-a" data-box="code" data-code-menu data-tip="Turn into code" data-hint="Steps, pseudocode or a description become working code. Pick a language, or let it choose">' + ic("code") + "<span>Turn into code</span></button></div>" +
      '<div class="ai-tools ai-ls" role="toolbar" aria-label="AI tools for this lesson">' + LessonAsk.map(function (t, i) { return '<button type="button" class="ai-a" data-ls="' + i + '" data-tip="' + esc(t[0]) + '" data-hint="' + esc(t[4] || t[2]) + '">' + ic(t[1]) + "<span>" + esc(t[0]) + "</span></button>"; }).join("") + "</div>" +
      '<div class="ai-box"><div class="ai-scope" id="ai-scope" hidden></div><div class="ai-inp">' +
      '<button type="button" class="ai-tg" data-tools aria-label="AI tools" data-tip="AI tools" aria-pressed="' + (U.aiTools !== false) + '">' + ic("wand") + "</button>" +
      '<textarea id="ai-ask" class="ta-plain" rows="1" placeholder="Ask anything about this note…" maxlength="600" aria-label="Ask the AI"></textarea>' +
      '<button type="button" class="ai-send" data-ai="custom" aria-label="Send" data-tip="Send (Enter)" data-hint="Shift+Enter starts a new line">' + ic("send") + "</button></div></div></div>";
    var tools = $(".ai-tools", aiEl);
    aiEl.addEventListener("wheel", function (e) { /* never scroll the note behind the panel */
      var sc = e.target.closest(".ai-chat,textarea,.ai-tools,.menu"); if (sc && sc.classList.contains("ai-tools")) return;
      if (!sc || sc.scrollHeight <= sc.clientHeight + 1) e.preventDefault();
    }, { passive: false });
    $$(".ai-tools", aiEl).forEach(function (tools) { tools.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tools.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); });
    aiEl.addEventListener("mousedown", function (e) { if (e.target.closest("button") && !e.target.closest("textarea,.dd")) e.preventDefault(); });
    aiEl.addEventListener("click", function (e) {
      var lm = e.target.closest("[data-lang-menu]");
      if (lm) return menuAt(lm, ["Translate into"].concat(LANGS.map(function (l) { return [l === lastLang ? "tick" : "", l, function () { aiRun("translate", { lang: l }); }, LANG_NATIVE[l] !== l ? LANG_NATIVE[l] : ""]; })), { focus: true });
      var cdm = e.target.closest("[data-code-menu]"); if (cdm) return menuAt(cdm, codeMenu(), { focus: true });
      var mp = e.target.closest(".mm-box"); if (mp) return bigMap(mp.getAttribute("data-m"));
      var lt = e.target.closest("[data-ls]"); if (lt) return isLesson() && lessonRun({ tool: LessonAsk[+lt.getAttribute("data-ls")] });
      var b = e.target.closest("[data-ai]"), ba = b && b.getAttribute("data-ai");
      if (ba === "voice") return recordVoice();
      if (ba === "photo") return photoMenu(b);
      if (b) return aiRun(ba);
      var r = e.target.closest("[data-res]"); if (r) return aiResult(r.getAttribute("data-res"), r.getAttribute("data-m"));
      var cm = e.target.closest('[data-chat="menu"]');
      if (cm) {
        aiChatMenu(cm);
        return;
      }
      var hb = e.target.closest("[data-hist]");
      if (hb) { var hk = hb.getAttribute("data-hist"); if (hk === "back") { AI.showHist = false; renderChat(); } else if (e.target.closest("[data-hdel]")) { dropHist(hk); renderChat(); } else openHist(hk); return; }
      if (e.target.closest('[data-scope="clear"]')) { aiRange = null; aiBox = null; if (isLesson()) LessonStudio.run({ k: "unselect" }); paintScope(); }
      var tg = e.target.closest("[data-tools]"); if (tg) { U.aiTools = U.aiTools === false; saveU(); tg.setAttribute("aria-pressed", U.aiTools !== false); aiEl.classList.toggle("tools-off", U.aiTools === false); }
    });
    var ask = $("#ai-ask");
    typewriter(ask, ["Ask anything about this note…", "Summarise this in 5 bullet points", "Make a quiz from this note", "Explain the hardest part simply", "Turn this into flashcards", "What\u2019s missing from my notes?"],
      function () { return isLesson() ? (LessonStudio.sel() ? "Ask about the selected text\u2026" : "") : !cur ? "Open a note first" : aiBox ? "Ask about this text\u2026" : app.classList.contains("ai-over") ? "Select some text on the page" : aiRange && ed.contains(aiRange.commonAncestorContainer) ? "Ask about the selected text\u2026" : ""; });
    var grow = function () { ask.style.height = "auto"; ask.style.height = Math.min(160, ask.scrollHeight) + "px"; };
    ask.addEventListener("input", grow);
    aiEl.addEventListener("keydown", function (e) { if (e.target.id === "ai-ask" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); aiRun("custom"); } });
    aiEl.classList.toggle("tools-off", U.aiTools === false);
    /* floating: drag it by its header */
    $(".pane-h", aiEl).addEventListener("pointerdown", function (e) {
      if ((U.aiView || "dock") !== "float" || e.target.closest("button")) return;
      e.preventDefault(); var r = aiEl.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top, h = e.currentTarget;
      h.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
      var mv = function (ev) { var f = U.aiFloat || {}; f.x = clamp(ev.clientX - x0, 0, innerWidth - 120); f.y = clamp(ev.clientY - y0, 0, innerHeight - 60); U.aiFloat = f; placeFloat(); };
      var up = function () { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); document.body.classList.remove("resizing"); saveU(); };
      h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up);
    });
    aiGrip = HubResize(aiEl, { on: function () { return U.aiView === "float" && !small(); }, min: [300, 280], change: function (b) { U.aiFloat = { x: b.x, y: b.y, w: b.w, h: b.h }; placeFloat(); }, done: saveU });
    if (window.ResizeObserver) new ResizeObserver(function () {
      if ((U.aiView || "dock") !== "float" || aiEl.hidden) return;
      var r = aiEl.getBoundingClientRect(); if (!r.width) return;
      var f = U.aiFloat || {}; if (Math.abs((f.w || 0) - r.width) > 2 || Math.abs((f.h || 0) - r.height) > 2) { f.w = Math.round(r.width); f.h = Math.round(r.height); U.aiFloat = f; saveUSoon(); }
    }).observe(aiEl);
    renderChat();
  }
  /* text picked on a canvas: the assistant opens beside it, or over it when it covers the screen */
  var aiBox = null;
  function overBoard() { return isDeck() || isCanvas() || !!$(".dck:not(.in)") || !!$('.emb.full[data-kind="board"]', ed); }
  var aiAt = null; /* the last canvas it worked on: its page is fitted again when the panel comes or goes */
  function boxAsk(T) { aiBox = aiAt = T; aiRange = null; boardAi(true); paintScope(); if (!AI.msgs.length) renderChat(); setTimeout(function () { if (aiBox === T) T.look(); }, 120); var a = $("#ai-ask"); if (a) a.focus({ preventScroll: true }); }
  function boxPick(T) {
    if (!app.classList.contains("ai-over")) return; if (T && aiBox && aiBox.id === T.id && aiBox.part && !T.part && aiBox.alive()) return; /* the words picked in it stay picked while you type to the AI */
    if (!T && aiEl.contains(document.activeElement) && aiBox && aiBox.alive()) return; aiBox = T; paintScope();
  }
  var aiLent = false; /* the panel was closed before the canvas asked for it */
  function boardAi(v, keep) {
    var full = !isDeck() && !isCanvas(); if (v) { if ($("#ai").hidden) { aiLent = true; setPane("ai", true); U.ai = false; saveU(); } if (app.classList.contains("ai-tab")) { U.sideTab = "ai"; syncTabs(); } app.classList.add("ai-over"); app.classList.toggle("ai-board", full); if (AI.showHist) { AI.showHist = false; renderChat(); } boardRoom(); if (!AI.msgs.length) renderChat(); paintScope(); return; }
    if (!app.classList.contains("ai-over")) return; app.classList.remove("ai-over", "ai-board"); aiBox = null; if (!keep && SUG && SUG.box) sugClose(); if (!AI.msgs.length) renderChat(); if (aiLent) { aiLent = false; setPane("ai", false); } else paintScope(); boardRoom(); if (aiAt) setTimeout(function () { if (aiAt.host.closest(".dck")) aiAt.look(); }, 60);
  }
  /* a docked panel takes its width from the canvas; on a small screen it lies over it */
  function boardRoom() { var dock = app.classList.contains("ai-board") && (U.aiView || "dock") === "dock" && !small(); document.documentElement.style.setProperty("--ai-room", dock ? Math.round(aiEl.getBoundingClientRect().width) + "px" : "0px"); }
  addEventListener("resize", boardRoom);
  function paintScope() {
    var s = $("#ai-scope"); if (!s) return;
    if (aiBox && !aiBox.alive()) aiBox = null; aiEl.classList.toggle("box-on", !!aiBox || app.classList.contains("ai-over")); aiEl.classList.toggle("box-code", !!aiBox && aiBox.type === "code");
    if (aiBox) { s.hidden = false; s.innerHTML = '<span class="sc-chip">' + ic(aiBox.type === "table" ? "table" : aiBox.type === "code" ? "code" : "text") + esc(aiBox.name) + " \u00b7 " + plural(words(aiBox.text()), "word") + '<button type="button" data-scope="clear" aria-label="Clear" data-tip="Clear">' + ic("x") + "</button></span>"; $("#ai-ask").placeholder = "Ask about this text\u2026"; return; }
    if (isLesson()) { var ln = LessonStudio.sel(); s.hidden = !ln; if (ln) s.innerHTML = '<span class="sc-chip">' + ic("cont") + "Selection \u00b7 " + plural(ln, "word") + '<button type="button" data-scope="clear" aria-label="Ask about the whole lesson" data-tip="Ask about the whole lesson">' + ic("x") + "</button></span>"; return; }
    var on = cur && aiRange && ed.contains(aiRange.commonAncestorContainer);
    s.hidden = !on;
    if (on) s.innerHTML = '<span class="sc-chip">' + ic("cont") + "Selection · " + plural(words(aiRange.toString()), "word") + '<button type="button" data-scope="clear" aria-label="Use the whole note instead" data-tip="Use the whole note">' + ic("x") + "</button></span>";
    var a = $("#ai-ask"); if (a && (!cur || on)) a.placeholder = !cur ? "Open a note first" : "Ask about the selected text…";
  }
  function aiChatMenu(cm) {
    var V = U.aiView || "dock", vi = function (v, icon, name) { return [icon, name, function () { setAiView(v); }, V === v ? "\u2713" : ""]; };
    menuAt(cm, [["plus", "New chat", newChat], ["history", "History", function () { AI.showHist = true; renderChat(); }, allHist().length ? String(allHist().length) : ""], null, "View",
      vi("dock", "vdock", "Docked"), vi("side", "vside", "Side panel"), vi("float", "vfloat", "Floating")], { right: true });
  }
  function openAi() { if (overBoard()) return boardAi(true); if ($("#ai").hidden) togglePane("ai", true); else if (app.classList.contains("ai-tab") && U.sideTab !== "ai") { U.sideTab = "ai"; saveU(); syncTabs(); } }
  /* three ways to show the panel: docked (the note makes room), a side panel over the note, or a floating window */
  var saveUSoon = debounce(saveU, 400);
  function setAiView(v) { U.aiView = v; saveU(); applyAiView(); }
  var aiGrip = null;
  function applyAiView() {
    if (aiGrip) aiGrip();
    var v = U.aiView || "dock";
    app.classList.toggle("ai-side", v === "side"); app.classList.toggle("ai-float", v === "float");
    if (v === "float") placeFloat(); else { aiEl.style.left = aiEl.style.top = aiEl.style.height = ""; applyWidths(); }
    syncTabs(); if (app.classList.contains("ai-over")) boardRoom();
  }
  function placeFloat() {
    var f = U.aiFloat || {}, w = clamp(f.w || 400, 300, innerWidth - 16), h = clamp(f.h || Math.min(620, innerHeight - 100), 280, innerHeight - 16);
    var x = f.x != null ? f.x : innerWidth - w - 24, y = f.y != null ? f.y : innerHeight - h - 24;
    aiEl.style.width = w + "px"; aiEl.style.height = h + "px";
    aiEl.style.left = clamp(x, 0, innerWidth - 120) + "px"; aiEl.style.top = clamp(y, 0, innerHeight - 60) + "px";
  }
  addEventListener("resize", function () { if ((U.aiView || "dock") === "float" && !aiEl.hidden) placeFloat(); });
  /* past chats, in this browser (and synced with the rest): localStorage "hub-ai-history" */
  var AIH = "hub-ai-history";
  function aiHist() { return jget(AIH, []); }
  function saveAiHist(a) { jset(AIH, a.slice(0, 50)); }
  function archiveChat() {
    var done = AI.msgs.filter(function (m) { return !m.busy && (m.out || m.err); });
    if (!done.length) return;
    var first = done[0].last, n = N[AI.note] || cur;
    var e = { id: AI.histId || (AI.histId = uid()), t: Date.now(), note: n ? n.id : "", nt: n ? (n.title.trim() || "Untitled") : "", title: shortTitle(actLabel(first)),
      msgs: done.map(function (m) { var L = m.last; return { a: L.action, k: m.kind, label: L.label || undefined, ask: L.action === "voice" ? "" : L.ask || "", lang: L.lang || "", part: !!L.part, out: String(m.out || "").slice(0, 40000), err: m.err || "" }; }) };
    saveAiHist([e].concat(aiHist().filter(function (x) { return x.id !== e.id; })));
  }
  function newChat() {
    if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false;
    archiveChat(); AI.msgs = []; AI.histId = null; AI.showHist = false; AI.note = cur && cur.id;
    renderChat(); var a = $("#ai-ask"); if (a) a.focus();
  }
  function openHist(id) {
    var e = allHist().filter(function (x) { return x.id === id; })[0]; if (!e) return;
    if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false;
    archiveChat();
    AI.msgs = e.msgs.map(function (x) { return { id: uid(), last: { action: x.a, label: x.label, part: false, wasPart: x.part, range: null, orig: "", ask: x.ask, lang: x.lang, opt: {} }, out: x.out, busy: false, err: x.err, kind: x.k }; });
    AI.histId = e.id; AI.note = e.note; AI.showHist = false;
    renderChat();
  }
  addEventListener("beforeunload", function () { try { archiveChat(); } catch (x) {} });
  /* the header: "AI assistant", or a back arrow while the history is open */
  function paintAiHead() {
    var h = $(".pane-h > span:first-child", aiEl); if (!h) return;
    var want = AI.showHist ? "hist" : "chat"; if (h.dataset.v === want) return; h.dataset.v = want;
    h.innerHTML = AI.showHist ? '<button type="button" class="ph-back" data-hist="back" aria-label="Back to the chat" data-tip="Back to the chat">' + ic("chevL") + "History</button>" : ic("spark") + "AI assistant";
  }
  /* a short title for a chat: no "can you please", no question mark, cut at a word */
  function shortTitle(s) {
    var t = String(s || "").replace(/\s+/g, " ").trim()
      .replace(/^(hey|hi|hello)[,!.\s]+/i, "").replace(/^(can|could|would|will) you (please )?/i, "").replace(/^please /i, "")
      .replace(/^(i want you to|i need you to|help me( to)?|tell me) /i, "").replace(/[?!.]+$/, "");
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (t.length > 46) { var c = t.slice(0, 46), sp = c.lastIndexOf(" "); t = (sp > 20 ? c.slice(0, sp) : c).replace(/[,.;:\s]+$/, "") + "\u2026"; }
    return t || "Chat";
  }
  /* a placeholder that types out ideas, one after another; a fixed one when there is one (no note, a selection) */
  var LIDEAS = ["Ask anything about this lesson\u2026", "Explain this section like I\u2019m new", "Quiz me on what I just read", "Why does this matter in real life?", "What would an exam ask here?", "Give me an example of this"];
  function typewriter(ta, ideas, fixed) {
    if (!ta || ta._tw) return; ta._tw = 1;
    var i = 0, j = 0, back = false;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { (function still() { ta.placeholder = (fixed && fixed()) || (isLesson() ? LIDEAS : ideas)[0]; setTimeout(still, 1000); })(); return; }
    (function tick() {
      var f = fixed && fixed();
      if (f) { ta.placeholder = f; j = 0; back = false; return setTimeout(tick, 500); }
      if (ta.value || !ta.offsetParent) return setTimeout(tick, 700);
      var L = isLesson() ? LIDEAS : ideas, s = L[i % L.length];
      if (!back) { j++; ta.placeholder = s.slice(0, j); if (j >= s.length) { back = true; return setTimeout(tick, 2200); } return setTimeout(tick, 40 + Math.random() * 45); }
      j = Math.max(0, j - 2); ta.placeholder = s.slice(0, j); if (!j) { back = false; i++; return setTimeout(tick, 300); } setTimeout(tick, 18);
    })();
  }
  function msgOf(id) { for (var i = 0; i < AI.msgs.length; i++) if (AI.msgs[i].id === id) return AI.msgs[i]; return null; }
  /* the conversation: one question bubble and one answer bubble per run */
  /* ---------- a lesson: the same assistant, answering from the lesson (api/lesson-ai). Its answers stay in the panel */
  function isL(L) { return /^lesson/.test(L.action); }
  function lessonRun(o) {
    var askEl = $("#ai-ask"), T = o.tool, ask = T ? T[2] : o.ask != null ? o.ask : (askEl.value || "").trim(); openAi(); if (!ask) { askEl.focus(); return; } if (AI.busy) return;
    if (!T && o.ask == null) { askEl.value = ""; askEl.style.height = "auto"; } var n = cur;
    var hist = AI.msgs.filter(function (x) { return isL(x.last) && x.out && !x.err && !x.busy; }).slice(-6).map(function (x) { return { q: x.last.ask.slice(0, 800), a: textOf(clean(x.out)).slice(0, 4000) }; });
    var q = aiMsg({ action: (T ? T[3] === "map" : o.map) ? "lessonmap" : "lesson", ask: ask, label: T ? T[0] : o.label || "", sel: o.sel || "", part: !!o.sel || LessonStudio.sel() > 0 }), m = q.m;
    LessonStudio.want().then(function (v) {
      if (q.ctrl && q.ctrl.signal.aborted) throw new DOMException("Stopped", "AbortError"); if (!v) throw new Error("The lesson is still opening. Try again."); var sel = m.last.sel = o.sel || v.sel; m.last.part = !!sel; if (T && !sel && v.name && T[3] !== "map" && /section/.test(T[2])) m.last.label += " \u00b7 " + v.name; repaintMsg(m);
      return aiFetch(m, q.ctrl, "/api/lesson-ai", { title: n.title, page: v.page, focus: sel || (v.name ? "Section: " + v.name + "\n" + v.text : ""), focusKind: sel ? "selection" : "section", ask: ask, history: hist });
    }).then(function () { aiEnd(m, q.ctrl); }, function (e) { aiEnd(m, q.ctrl, e); }).then(function () { if (AI.msgs.indexOf(m) >= 0) archiveChat(); });
  }
  function lessonPaint(m) { var c = $("#ai-chat"), o = $('[data-mo="' + m.id + '"]'); if (!o || m.last.action === "lessonmap") return; var low = c.scrollHeight - c.scrollTop - c.clientHeight < 60; answerInto(o, m); if (low) c.scrollTop = c.scrollHeight; }
  /* what was asked about lessons before they shared this assistant: the old chats, and Ask first while listening */
  function oldHist() {
    var out = [], c = jget("hub-lesson-ai", []), name = function (p) { var n = N["lesson" + p] || N[p]; return n ? n.title : p; };
    if (Array.isArray(c)) c.forEach(function (x) { if (x && x.id && Array.isArray(x.msgs)) out.push({ id: x.id, old: 1, t: x.t || 0, note: "", nt: name(String(x.page || "")), title: x.name || "Chat", msgs: x.msgs.map(function (m) { return { a: m.map ? "lessonmap" : "lesson", ask: m.q || "", label: m.map ? "Concept map" : "", part: !!m.sel, out: m.a || "" }; }) }); });
    for (var i = 0; i < LS.length; i++) { var k = LS.key(i), l = k && k.indexOf("tts-history:/") === 0 ? jget(k, []) : []; if (Array.isArray(l)) l.forEach(function (x, j) { if (x && x.q) out.push({ id: "ask:" + j + ":" + k, old: 1, t: x.t || 0, note: "", nt: name(k.slice(13).replace(/\.html$/, "")), title: x.q, msgs: [{ a: "lesson", ask: x.q, label: "", out: "<p>" + esc(x.a || "") + "</p>" }] }); }); }
    return out;
  }
  function allHist() { return aiHist().concat(oldHist()).sort(function (a, b) { return b.t - a.t; }); }
  function dropHist(id) {
    if (id.indexOf("ask:") === 0) { var p = id.split(":"), k = p.slice(2).join(":"), l = jget(k, []); l.splice(+p[1], 1); return jset(k, l); }
    var c = jget("hub-lesson-ai", []); if (Array.isArray(c) && c.some(function (x) { return x && x.id === id; })) return jset("hub-lesson-ai", c.filter(function (x) { return x.id !== id; })); saveAiHist(aiHist().filter(function (x) { return x.id !== id; }));
  }
  function renderChat() {
    var c = $("#ai-chat"); if (!c) return;
    if (AI.showHist) {
      var hs = allHist();
      paintAiHead();
      c.innerHTML = '<div class="ai-hist">' +
        (hs.length ? hs.map(function (h) { return '<div class="ah-it" role="button" tabindex="0" data-hist="' + h.id + '" title="' + esc(h.title) + '"><div class="ah-t">' + esc(shortTitle(h.title)) + '</div><div class="ah-m">' + esc(h.nt || "") + " · " + ago(h.t) + " · " + plural(h.msgs.length, "answer") + '</div><button type="button" class="ah-x" data-hdel="1" aria-label="Delete this chat" data-tip="Delete">' + ic("x") + "</button></div>"; }).join("")
          : '<div class="ah-none">No past chats yet. Start a new chat and the one before it is kept here.</div>') + "</div>";
      return;
    }
    paintAiHead();
    if (!AI.msgs.length) {
      c.innerHTML = '<div class="ai-hello">' + ic("spark") + "<b>How can I help with this " + (app.classList.contains("ai-over") ? "text" : isLesson() ? "lesson" : "note") + "?</b></div>";
      return;
    }
    c.innerHTML = AI.msgs.map(msgHtml).join("");
    AI.msgs.forEach(paintMsgOut);
    c.scrollTop = c.scrollHeight;
  }
  /* in the panel: your question, and where its answer is. The answer itself is in the note (older chats show theirs here) */
  function msgHtml(m) {
    var L = m.last, id = ' data-m="' + m.id + '"', les = isL(L), full = les || (!m.live && !m.err);
    var btn = function (k, icon, label, primary) { return '<button type="button" class="ai-rb' + (primary ? " pri" : "") + '" data-res="' + k + '"' + id + ">" + ic(icon) + "<span>" + label + "</span></button>"; };
    var ibtn = function (k, icon, tip) { return '<button type="button" class="ai-ib" data-res="' + k + '"' + id + ' aria-label="' + tip + '" data-tip="' + tip + '">' + ic(icon) + "</button>"; };
    var st, tail = '<span class="sp"></span>' + (m.out && !m.err ? ibtn("copy", "copy", "Copy") : "") + (m.live && (L.action !== "voice" || L.ask) ? ibtn("retry", "restore", "Try again") : "") + ibtn("discard", "trash", "Remove from the chat");
    if (les) st = m.busy ? '<span class="ai-st"><span class="typing"><i></i><i></i><i></i></span></span><span class="sp"></span>' + btn("stop", "x", "Stop") : (L.action === "lessonmap" && !m.err && mapOf(m) ? btn("canvas", "canvas", "Open on a canvas", true) + ibtn("mappng", "download", "Download as a picture") : "") + '<span class="sp"></span>' + (m.out && !m.err ? ibtn("copy", "copy", "Copy") : "") + (isLesson() ? ibtn("retry", "restore", "Try again") : "") + ibtn("discard", "trash", "Remove from the chat");
    else if (isLesson() && !m.busy) st = tail;
    else if (m.busy) st = '<span class="ai-st"><span class="typing"><i></i><i></i><i></i></span>' + (L.box ? "Writing" : "Writing in your note") + '</span><span class="sp"></span>' + btn("stop", "x", "Stop");
    else if (m.err) st = (m.rec ? btn("keeprec", "attach", "Keep the recording") : "") + tail;
    else if (m.applied) st = '<span class="ai-done">' + ic("tick") + esc(m.applied) + "</span>" + tail;
    else if (SUG && SUG.m === m) st = btn("show", "edit", L.box ? "See it on the page" : "See it in the note", true) + tail;
    else st = btn("show", "edit", m.live ? "Not used. Show it again" : "Put it in the note", !m.live) + tail;
    return '<div class="msg-u"><div class="bub-u">' + (m.thumb ? '<img class="bu-pic" alt="" src="' + esc(m.thumb) + '">' : "") + (L.part || L.wasPart || L.boxName ? '<span class="bu-sc">' + esc(L.boxName && !L.part ? L.boxName : "Selection") + "</span>" : "") + esc(actLabel(L)) + "</div></div>" +
      '<div class="msg-a">' + (full || m.err ? '<div class="ai-out ed' + (m.err ? " ai-err" : "") + '" data-mo="' + m.id + '"></div>' : '<div data-mo="' + m.id + '" hidden></div>') + '<div class="ai-acts">' + st + "</div></div>";
  }
  function paintMsgOut(m) {
    var o = $('[data-mo="' + m.id + '"]'); if (!o || o.hidden) return;
    if (m.err) { o.textContent = m.err; return; } if (m.busy && !m.out) return;
    answerInto(o, m);
  }
  /* draws an answer into a box: text, a map or a diagram */
  function answerInto(o, m, html) {
    var a = m.last.action;
    if (a === "conceptmap" || a === "lessonmap") { if (m.busy) return; var t = mapOf(m); if (t) o.innerHTML = '<button type="button" class="mm-box" data-m="' + m.id + '" aria-label="Open the map full size">' + MindMap.svg(t, isDark()) + "</button>"; return; }
    if (a === "diagram") { o.innerHTML = '<div class="dg"></div>'; HubDiagram.draw(o.firstChild, dgSrc(m)); return; }
    if (html == null) html = fromAi(m.out, m); o.innerHTML = html;
    $$(".emb", o).forEach(function (x) { var k = x.getAttribute("data-kind"), c = el("div", "sug-emb", ic(k === "board" ? "canvas" : k === "diagram" ? "diagram" : "file") + "<span>Your " + (k === "board" ? "canvas" : k === "diagram" ? "diagram" : "file") + " stays here</span>"); x.replaceWith(c); });
    HubMath.drawAll(o);
  }
  function dgSrc(m) {
    var t = m.out.replace(/^[\s\S]*?```(?:mermaid)?[ \t]*\n/i, "").replace(/\n?```[\s\S]*$/, ""); if (/&(gt|lt|amp|quot);/.test(t)) { var x = document.createElement("textarea"); x.innerHTML = t; t = x.value; }
    return t.trim();
  }

  /* ================================================================ AI answers in the note
     The answer is written where the cursor is (or over the text it rewrites), as a suggestion: new words green, removed ones struck
     through. Nothing in the note changes until you take it. The buttons sit at the bottom of it. */
  var SUG = null;
  function sugClose() {
    if (!SUG) return; var S = SUG; SUG = null;
    if (S.m.busy && AI.ctrl) AI.ctrl.abort();
    S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); }); if (S.box) S.box.show(null); S.el.remove(); code.refresh();
    if ($("#ai-chat") && !AI.showHist) repaintMsg(S.m);
  }
  var isRewrite = function (m) { return !!REWRITES[m.last.action] || m.kind === "whole" || (m.last.action === "code" && !!(m.last.part || m.last.box)); }; /* code takes the place of selected text, but never of a whole note */
  function sugOpen(m) {
    if (!cur || cur.trashed) return; sugClose(); if (m.last.box) return boxOpen(m);
    var e = el("div", "ai-sug"); e.contentEditable = "false"; e.setAttribute("role", "group"); e.setAttribute("aria-label", "AI suggestion"); e.innerHTML = '<div class="sug-b"></div><div class="sug-bar"></div>';
    SUG = { m: m, el: e, olds: [], range: null, marks: null };
    hideBubble(); sugPlace(); sugPaint(true);
  }
  /* the same for the words of a canvas item (a text box, a shape, a table): its answer lies over it. T is what canvas.js gives (target) */
  function boxOpen(m) {
    var T = m.last.box, home = T.host.closest(".emb"); if (!T.alive()) return toast("That text isn\u2019t on this page any more.");
    if (home && !home.classList.contains("full")) toggleFull(home);
    var e = el("div", "", '<div class="sug-b"></div><div class="sug-bar"></div>'); e.setAttribute("role", "group"); e.setAttribute("aria-label", "AI suggestion");
    ["pointerdown", "mousedown", "dblclick", "wheel", "contextmenu"].forEach(function (k) { e.addEventListener(k, function (x) { x.stopPropagation(); if (k === "mousedown" && x.target.closest("button")) x.preventDefault(); }, { passive: true }); });
    e.addEventListener("click", function (x) { x.stopPropagation(); var b = x.target.closest("[data-sg]"), k = b && b.getAttribute("data-sg"); if (!k || !SUG || SUG.m !== m) return; hideTip(); if (k === "stop") { if (AI.ctrl) AI.ctrl.abort(); } else if (k === "no") sugClose(); else if (k === "marks") { SUG.marks = !SUG.marks; sugPaint(); } else if (k === "retry") aiResult("retry", m.id); else sugTake(k); });
    SUG = { m: m, el: e, olds: [], range: null, marks: null, box: T, rewrite: isRewrite(m) }; T.show(e, function () { if (SUG && SUG.m === m) sugClose(); }); sugPaint();
  }
  function boxHtml(m) { return clean(m.out.replace(/^\s*```(?:html)?\s*/i, "").replace(/\s*```\s*$/i, "").replace(/\\[()[\]]/g, "")); }
  function boxPaint() {
    var S = SUG, m = S.m, b = $(".sug-b", S.el), bar = $(".sug-bar", S.el), html = boxHtml(m); S.el.classList.toggle("busy", !!m.busy);
    if (m.busy) { b.className = "sug-b new"; if (m.out.trim()) b.innerHTML = html; else b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; bar.innerHTML = '<span class="sug-t">' + ic("spark") + "Writing\u2026</span>" + sbtn("stop", "x", "Stop"); return S.box.show(S.el); }
    var N0 = S.rewrite ? S.box.build(html) : null; if (S.rewrite && !N0) S.rewrite = false; b.className = "sug-b"; b.innerHTML = N0 ? N0.html : html;
    if (N0 && S.marks !== false) { var was = el("div", "", S.box.was()), test = b.cloneNode(true), like = NoteDiff.mark(was, test); if (S.marks == null) S.marks = like >= 0.3; if (S.marks && like >= 0) b.replaceChildren.apply(b, [].slice.call(test.childNodes)); }
    bar.innerHTML = (N0 ? sbtn("ok", "tick", "Replace", 1) : S.box.build(html, true) && S.box.type !== "table" && S.box.type !== "code" ? sbtn("below", "plus", "Add to it", 1) : "") + (S.box.type === "code" ? "" : sbtn("beside", "text", "New text box")) +
      '<span class="sug-i">' + (N0 ? sib("marks", "diff", S.marks ? "Hide the changes" : "Show the changes", S.marks) : "") + sib("retry", "restore", "Try again") + sib("no", "x", "Discard (Esc)") + "</span>"; S.box.show(S.el);
  }
  function boxTake(how) {
    var S = SUG, m = S.m, T = S.box, html = boxHtml(m); if (m.busy) return; if (how === "ok" && !S.rewrite) how = "below"; var x = how === "beside" ? null : T.build(html, how === "below");
    SUG = null; T.show(null); if (!(how === "beside" ? T.beside(html) : x && T.put(x.data))) { if ($("#ai-chat")) repaintMsg(m); return toast("That didn\u2019t fit there."); }
    m.applied = how === "ok" ? "Text replaced" : how === "beside" ? "Added as a text box" : "Text added"; toast(m.applied + ". " + MOD + "Z undoes it."); paintScope(); if ($("#ai-chat") && !AI.showHist) repaintMsg(m);
  }
  function sugPlace() {
    if (SUG.box) { SUG.rewrite = isRewrite(SUG.m); return; }
    var S = SUG, L = S.m.last, ok = function (r) { return r && ed.contains(r.startContainer) && ed.contains(r.endContainer); }, sel1 = L.part && ok(L.range) ? L.range : null;
    S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); }); S.olds = []; S.range = null; S.el.remove(); S.empty = null; S.rewrite = isRewrite(S.m);
    var kids = [].slice.call(ed.children);
    if (S.rewrite && sel1) {
      S.range = sel1.cloneRange(); var a = topBlock(sel1.startContainer) || kids[sel1.startOffset], b = topBlock(sel1.endContainer) || kids[sel1.endOffset - 1] || a;
      for (var x = a; x; x = x.nextElementSibling) { S.olds.push(x); if (x === b) break; }
      S.olds[S.olds.length - 1].after(S.el);
    } else if (S.rewrite) { S.olds = kids; ed.prepend(S.el); }
    else {
      var spot = L.action === "summary" ? null : sel1 || (ok(lastSpot) ? lastSpot : null), at = null, before = false;
      if (spot) { at = topBlock(spot.endContainer) || ed.children[Math.max(0, spot.endOffset - 1)] || null; before = !sel1 && at && spot.collapsed && !!at.textContent.trim() && /^(P|H1|H2|H3)$/.test(at.tagName) && caretAtStart(at, spot); }
      if (!at) at = ed.lastElementChild;
      if (at && at.tagName === "P" && !at.textContent.replace(/\u200b/g, "").trim() && !at.querySelector("img,.math,.emb")) S.empty = at;
      if (!at) ed.append(S.el); else if (before) at.before(S.el); else at.after(S.el);
    }
    S.olds.forEach(function (x) { x.classList.add("ai-dim"); }); code.refresh();
  }
  /* the blocks as they will be once it's taken */
  function sugBuild(S) {
    var html = fromAi(S.m.out, S.m), box = el("div");
    if (!S.rewrite) { box.innerHTML = html; return box; }
    if (!S.range) { box.innerHTML = html + leftOut(S.m, html); return box; }
    var r = S.range, first = S.olds[0], path = function (n) { var p = []; while (n && n.parentNode && n.parentNode !== ed) { p.unshift([].indexOf.call(n.parentNode.childNodes, n)); n = n.parentNode; } return n === ed || !n ? null : [S.olds.indexOf(n)].concat(p); };
    S.olds.forEach(function (x) { box.append(x.cloneNode(true)); });
    var find = function (p) { return p.reduce(function (n, i) { return n.childNodes[i]; }, box); }, pa = r.startContainer === ed ? null : path(r.startContainer), pb = r.endContainer === ed ? null : path(r.endContainer), q = document.createRange();
    if (pa) q.setStart(find(pa), r.startOffset); else q.setStart(box, 0);
    if (pb) q.setEnd(find(pb), r.endOffset); else q.setEnd(box, box.childNodes.length);
    var inl = first && oneBlock(r) ? inlineOf(html) : null, t = el("div");
    if (inl != null && !/<(p|ul|ol|h[1-3]|table|pre|blockquote|div|hr)\b/i.test(inl)) { t.innerHTML = inl; q.deleteContents(); var f = document.createDocumentFragment(); while (t.firstChild) f.append(t.firstChild); q.insertNode(f); }
    else {
      var tailR = document.createRange(); tailR.setStart(q.endContainer, q.endOffset); tailR.setEnd(box, box.childNodes.length); var tail = tailR.extractContents(); q.deleteContents();
      var cut = document.createRange(); cut.setStart(q.startContainer, q.startOffset); cut.setEnd(box, box.childNodes.length); cut.deleteContents();
      var hollow = function (n) { return n && n.nodeType === 1 && !n.textContent.replace(/\u200b/g, "").trim() && !n.querySelector("img,.emb,.math,hr") && !n.matches(".emb,hr"); };
      /* no empty paragraph, bullet or row where the text was cut */
      var trim = function (n, end) { for (var c = n && n[end]; c && c.nodeType === 1 && !c.matches(".emb,.math"); c = n[end]) { if (hollow(c)) { c.remove(); continue; } if (/^(UL|OL|LI|BLOCKQUOTE|DIV)$/.test(c.tagName)) trim(c, end); break; } };
      trim(box, "lastElementChild"); trim(tail, "firstElementChild");
      t.innerHTML = html + leftOut(S.m, html); while (t.firstChild) box.append(t.firstChild); box.append(tail);
    }
    bare(box); return box;
  }
  function sugPaint(jump) {
    var S = SUG; if (!S) return; if (S.box) return boxPaint(); var m = S.m, b = $(".sug-b", S.el), bar = $(".sug-bar", S.el), a = m.last.action, pic = a === "conceptmap" || a === "diagram";
    S.el.classList.toggle("busy", !!m.busy);
    if (m.busy) {
      if (!m.out.trim() || pic) b.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; else answerInto(b, m);
      b.className = "sug-b new"; bar.innerHTML = '<span class="sug-t">' + ic("spark") + (a === "diagram" ? "Drawing" : "Writing") + "\u2026</span>" + sbtn("stop", "x", "Stop");
    } else {
      var rng = S.range || (m.last.part && !S.rewrite), like = 1; b.className = "sug-b new";
      if (S.rewrite) {
        var box = sugBuild(S), was = el("div"); answerInto(b, m, box.innerHTML);
        if (S.marks !== false) {
          S.olds.forEach(function (x) { was.append(x.cloneNode(true)); }); bare(was); var test = b.cloneNode(true); like = NoteDiff.mark(was, test);
          if (S.marks == null) S.marks = like >= 0.35 && a !== "layout"; /* a completely new text is easier to read without the old one mixed in */
          if (S.marks && like >= 0) { b.replaceChildren.apply(b, [].slice.call(test.childNodes)); b.className = "sug-b"; }
        }
      } else answerInto(b, m);
      S.olds.forEach(function (x) { x.classList.remove("ai-dim"); x.classList.add("ai-old"); });
      bar.innerHTML = (S.rewrite ? sbtn("ok", "tick", S.range ? "Replace" : "Replace note", 1) + sbtn("below", "plus", "Add below") : sbtn("ok", "tick", "Insert", 1) + (a === "custom" && !m.last.part ? sbtn("swap", "edit", "Replace note") : "")) +
        '<span class="sug-i">' + (S.rewrite ? sib("marks", "diff", S.marks ? "Hide the changes" : "Show the changes", S.marks) : "") + (a === "diagram" ? sib("dgtext", "edit", "Edit its text") : "") + (a === "conceptmap" ? sib("png", "download", "Download as a picture") : "") + (m.rec ? sib("rec", "attach", "Keep the recording") : "") + (a !== "voice" || m.last.ask ? sib("retry", "restore", "Try again") : "") + sib("no", "x", "Discard (Esc)") + "</span>";
    }
    code.refresh();
    if (jump) { var r = S.el.getBoundingClientRect(), s = scroller.getBoundingClientRect(); if (r.top < s.top + 40 || r.top > s.bottom - 160) scroller.scrollTo({ top: scroller.scrollTop + r.top - s.top - 90, behavior: "smooth" }); }
  }
  function sbtn(k, icon, label, pri) { return '<button type="button" class="sug-k' + (pri ? " pri" : "") + '" data-sg="' + k + '">' + ic(icon) + label + "</button>"; }
  function sib(k, icon, tip, on) { return '<button type="button" class="sug-ib' + (on ? " on" : "") + '" data-sg="' + k + '" data-tip="' + tip + '" aria-label="' + tip + '">' + ic(icon) + "</button>"; }
  /* take it: how = ok (as suggested), below (keep the old text too), swap (use it instead of the whole note) */
  function sugTake(how) { return SUG && SUG.box ? boxTake(how) : stay(function () { return noteTake(how); }, SUG && SUG.rewrite && !SUG.range && how === "ok" ? $(".sug-b", SUG.el).children : null); }
  function noteTake(how) {
    var S = SUG, m = S && S.m; if (!S || m.busy || !cur || cur.trashed) return; var a = m.last.action, was = serialize(), box = el("div"), wide = S.rewrite && !S.range;
    save(); snapshot(cur, true, true);
    if (how === "swap") { var h = fromAi(m.out, m); h += leftOut(m, h); m.applied = "Note replaced"; SUG = null; S.el.remove(); wholeNote(h); return sugDone(m); }
    if (a === "conceptmap") { var bid = uid(); cur.boards = cur.boards || {}; cur.boards[bid] = MindMap.board(mapOf(m), isDark()); boardsDirty = true; box.innerHTML = '<div class="emb" data-kind="board" data-board="' + bid + '" data-h="' + BOARD_H + '"></div>'; }
    else if (a === "diagram") { var g = el("div", "emb"); g.setAttribute("data-kind", "diagram"); g.setAttribute("data-src", dgSrc(m)); box.append(g); }
    else if (how === "below") box.innerHTML = fromAi(m.out, m); else box = sugBuild(S);
    /* loose words become a paragraph */
    var p = null; [].slice.call(box.childNodes).forEach(function (n) { if (n.nodeType === 3 && !n.nodeValue.trim()) return n.remove(); if (n.nodeType === 3 || /^(STRONG|EM|U|S|CODE|A|SPAN|MARK|BR|SUB|SUP|IMG)$/.test(n.tagName)) { if (!p) { p = el("p"); n.before(p); } p.append(n); } else p = null; });
    if (S.rewrite && !S.range && how === "ok") { m.applied = "Note replaced"; SUG = null; S.el.remove(); wholeNote(box.innerHTML); return sugDone(m); }
    var nodes = [].slice.call(box.childNodes), last = nodes[nodes.length - 1]; if (wide) ed.append(S.el);
    nodes.forEach(function (n) { S.el.before(n); });
    if (how === "ok" && S.rewrite) S.olds.forEach(function (x) { x.remove(); }); if (S.empty) S.empty.remove();
    SUG = null; S.olds.forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); }); S.el.remove();
    if (last && (last === ed.lastElementChild) && !/^(P|H1|H2|H3)$/.test(last.tagName)) last.after(el("p", "", "<br>"));
    m.applied = S.rewrite && how === "ok" ? "Text replaced" : "Added to the note"; done(was);
    if (last) { placeCaret(/^(P|H1|H2|H3|UL|OL|BLOCKQUOTE)$/.test(last.tagName) ? last : last.nextElementSibling || last, false); lastSpot = rangeIn() && rangeIn().cloneRange(); }
    sugDone(m);
  }
  function sugDone(m) { toast(m.applied + ". " + MOD + "Z undoes it."); paintFoot(); aiRange = null; paintScope(); code.refresh(); if ($("#ai-chat") && !AI.showHist) repaintMsg(m); }
  paper.addEventListener("mousedown", function (e) { if (e.target.closest(".ai-sug button")) e.preventDefault(); });
  paper.addEventListener("click", function (e) {
    var b = e.target.closest(".ai-sug [data-sg]"), S = SUG; if (!S) return;
    var mp = e.target.closest(".ai-sug .mm-box"); if (mp) return bigMap(mp.getAttribute("data-m")); if (!b) return; hideTip(); var k = b.getAttribute("data-sg"), m = S.m;
    if (k === "ok" || k === "below" || k === "swap") return sugTake(k);
    if (k === "stop") { if (AI.ctrl) AI.ctrl.abort(); return; }
    if (k === "no") { sugClose(); ed.focus({ preventScroll: true }); return; }
    if (k === "marks") { S.marks = !S.marks; return sugPaint(); }
    if (k === "dgtext") return HubDiagram.edit({ src: dgSrc(m), ai: askDiagram, onDone: function (src) { m.out = src; if (SUG && SUG.m === m) sugPaint(); } });
    aiResult(k === "png" ? "mappng" : k === "rec" ? "keeprec" : k, m.id);
  });
  /* Ctrl/Cmd+Enter takes it, Esc leaves it */
  document.addEventListener("keydown", function (e) {
    if (!SUG || pops.length || document.querySelector("dialog[open]") || HubMath.isOpen()) return; var t = e.target, here = t === document.body || ed.contains(t) || aiEl.contains(t) || (SUG.box && SUG.box.host.contains(t)); if (!here) return;
    if (e.key === "Escape") { e.preventDefault(); e[SUG.box ? "stopImmediatePropagation" : "stopPropagation"](); sugClose(); }
    else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !SUG.m.busy) { e.preventDefault(); e.stopPropagation(); sugTake("ok"); }
  }, true);

  function repaintMsg(m) {
    var c = $("#ai-chat"); if (!c) return;
    var o = $('[data-mo="' + m.id + '"]', c); if (!o) return renderChat();
    var a = o.closest(".msg-a"), u = a.previousElementSibling, d = document.createElement("div");
    d.innerHTML = msgHtml(m);
    u.replaceWith(d.firstChild); a.replaceWith(d.lastChild);
    paintMsgOut(m);
  }
  /* images become <img data-ref> placeholders so the AI never gets (or loses) them */
  function forAi(html, m) {
    var d = document.createElement("div"), refs = m.refs = {}, n = 0; d.innerHTML = HubMath.toAi(html);
    $$("img,.emb", d).forEach(function (x) { var k = "i" + (n++), im = document.createElement("img"); refs[k] = x.outerHTML; im.setAttribute("data-ref", k); x.replaceWith(im); });
    return d.innerHTML;
  }
  function fromAi(html, m) {
    html = html.replace(/^\s*```(?:html)?\s*/i, "").replace(/\s*```\s*$/i, "");
    html = clean(HubMath.fromAi(html));
    /* a long run of equals signs in one line is set out step by step, whatever the AI did */
    if (/class="math"/.test(html) && !(m && m.last && /^(fix|layout)$/.test(m.last.action))) { var md = document.createElement("div"); md.innerHTML = html; $$(".math", md).forEach(function (x) { var t = x.getAttribute("data-tex"); if (MathRead.steps(t, true) && !x.closest("td,th,li,h1,h2,h3")) { x.setAttribute("data-tex", MathRead.steps(t)); x.setAttribute("data-block", "1"); } }); html = md.innerHTML; }
    return html.replace(/<img data-ref="(i\d+)"[^>]*>/g, function (x, k) { return (m && m.refs && m.refs[k]) || ""; });
  }
  /* pictures, canvases, files and diagrams the AI left out of its answer: they go back at the end, never lost */
  function leftOut(m, html) {
    var d = document.createElement("div"), key = function (x) { return x.getAttribute("data-board") || x.getAttribute("data-file") || x.getAttribute("data-src") || x.getAttribute("src"); }, have = {}; d.innerHTML = html; $$("img,.emb", d).forEach(function (x) { have[key(x)] = 1; });
    var now = document.createElement("div"); now.innerHTML = m.last.part ? Object.keys(m.refs || {}).map(function (k) { return m.refs[k]; }).join("") : serialize(); /* the whole note: whatever is in it right now */
    return $$("img,.emb", now).filter(function (x) { return !have[key(x)]; }).map(function (x) { return x.outerHTML; }).join("");
  }
  function rangeHtml(r) { var d = document.createElement("div"); d.appendChild(r.cloneContents()); return d.innerHTML; }
  function boxRun(action, opt, T) {
    var askEl = $("#ai-ask"), ask = action !== "custom" ? "" : opt.ask != null ? opt.ask : (askEl.value || "").trim(), lang = action === "translate" ? opt.lang || lastLang : action === "code" ? opt.lang || "" : "";
    if (!T.alive()) return toast("That text isn\u2019t on this page any more."); if (action === "custom" && !ask) { openAi(); askEl.focus(); return; } if (!T.text().trim()) return toast("Write something in it first.");
    if (action === "translate") lastLang = lang; if (action === "custom" && opt.ask == null) { askEl.value = ""; askEl.style.height = "auto"; }
    var q = aiMsg({ action: action, part: T.part, box: T, boxName: T.name, orig: T.text(), ask: ask, lang: lang, opt: opt }), m = q.m; if (small()) boardAi(false, true); /* on a phone the panel covers the page: it steps aside for the answer */
    aiFetch(m, q.ctrl, "/api/notes-ai", { action: action, html: T.html(), ask: ask, lang: lang, title: titleEl.value, part: T.part, box: T.type }).then(function () { if (action === "code") m.out = oneCode(m.out, lang); }).then(function () { aiEnd(m, q.ctrl); }, function (e) { aiEnd(m, q.ctrl, e); });
  }
  function aiRun(action, opt) {
    if (!cur) return toast("Open a note first.");
    if (cur.trashed) return toast("Restore this note to use AI on it.");
    opt = opt || {}; buildAi(); if (isLesson()) return lessonRun(opt);
    if (AI.showHist) AI.showHist = false; if (!AI.msgs.length) AI.note = cur.id;
    sugClose();
    var box = opt.box !== undefined ? opt.box : aiBox && aiBox.alive() ? aiBox : null; if (!box && overBoard()) { openAi(); return toast("Select some text on the page first."); }
    if (box) return boxRun(action, opt, box);
    if (action === "summary") opt.part = false; /* always the whole note */
    var part = opt.part != null ? opt.part : !!(aiRange && ed.contains(aiRange.commonAncestorContainer) && action !== "continue");
    var range = opt.range || (part && aiRange ? aiRange.cloneRange() : null);
    if (part && (!range || !ed.contains(range.commonAncestorContainer))) part = false;
    var html = part ? rangeHtml(range) : serialize(), askEl = $("#ai-ask"), typed = action === "custom" || action === "diagram";
    var ask = !typed ? "" : opt.ask != null ? opt.ask : (askEl.value || "").trim();
    if (action === "custom" && !ask) { openAi(); askEl.focus(); return; }
    if (!textOf(html) && !ask && action !== "continue") return toast("There's nothing to work on yet. Write something first.");
    /* the AI is told where the cursor is */
    if (!part && (action === "custom" || action === "continue") && lastSpot && ed.contains(lastSpot.startContainer)) { var sb = topBlock(lastSpot.startContainer), d = el("div", "", html), k = sb ? [].indexOf.call(ed.children, sb) : -1; if (k >= 0 && d.children[k]) { d.children[k].after(el("p", "", "[[cursor]]")); html = d.innerHTML; } }
    var lang = action === "translate" ? (opt.lang || lastLang) : action === "code" ? opt.lang || "" : "";
    if (lang && action === "translate") lastLang = lang;
    if (typed && opt.ask == null) { askEl.value = ""; askEl.style.height = "auto"; }
    var q = aiMsg({ action: action, part: part, range: range, orig: textOf(html), ask: ask, lang: lang, opt: opt }), m = q.m, ctrl = q.ctrl, L0 = html;
    var body = { action: action, html: forAi(html, m), ask: ask, lang: lang, title: titleEl.value, part: part, line: part && oneBlock(range) ? (blockOf(range.startContainer) || {}).tagName : "" };
    var get = function () { return aiFetch(m, ctrl, "/api/notes-ai", body); };
    get().then(function () { if (cutOff(m.out) && action !== "diagram") { m.out = ""; m.kind = ""; return get(); } }).then(function () {
      if (action === "layout" && wordsKept(L0, m) < 0.9) { m.out = ""; body.strict = true; return get(); } /* it must not touch the words: once more, more firmly */
    }).then(function () {
      if (action === "code") m.out = oneCode(m.out, lang);
      if (action !== "diagram") return;
      /* a diagram with a mistake in it goes back once, with what was wrong */
      return HubDiagram.check(dgSrc(m)).then(function (bad) { if (!bad) return; body.bad = dgSrc(m).slice(0, 4000) + "\n\nERROR: " + bad; m.out = ""; return aiFetch(m, ctrl, "/api/notes-ai", body).then(function () { return HubDiagram.check(dgSrc(m)); }).then(function (b2) { if (b2) throw new Error("The diagram didn't come out right. Try again, or say what it should show."); }); });
    }).then(function () { aiEnd(m, ctrl); }, function (e) { aiEnd(m, ctrl, e); });
  }
  /* the answer as one code block in the right language, also when the AI forgot to write < as &lt; or added a fence */
  function oneCode(t, lang) {
    var m = t.match(/<pre\b([^>]*)>([\s\S]*?)(<\/pre>|$)/i), c = m ? m[2] : t, id = lang || (m && (m[1].match(/data-lang="(\w+)"/) || [])[1]) || "";
    c = c.replace(/^\s*<code\b[^>]*>/i, "").replace(/<\/code>\s*$/i, "").replace(/^\s*```\w*\n/, "").replace(/\n```\s*$/, "").replace(/^\n+|\s+$/g, "").replace(/<br\s*\/?>/gi, "\n"); if (!/&lt;|&gt;/.test(c)) c = c.replace(/</g, "&lt;").replace(/>/g, "&gt;"); if (!c) throw new Error("There was nothing to turn into code.");
    return '<pre' + (/^\w+$/.test(id) ? ' data-lang="' + id + '"' : "") + ">" + c + "</pre>";
  }
  /* how many of the note's words are still there, in order (marks like - and * don't count, nor does maths, which changes its spelling) */
  function wordsKept(was, m) {
    var w = function (h) { return textOf(h).toLowerCase().replace(/[^\p{L}\p{M}\s]+/gu, " ").split(/\s+/).filter(function (x) { return x.length > 2; }); }, d = document.createElement("div"); d.innerHTML = fromAi(m.out, m); $$(".math", d).forEach(function (x) { x.remove(); });
    var a = w(HubMath.toAi(was).replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, " ")), b = w(d.innerHTML), have = {}, hit = 0; b.forEach(function (x) { have[x] = (have[x] || 0) + 1; }); a.forEach(function (x) { if (have[x] > 0) { have[x]--; hit++; } }); return a.length ? hit / a.length : 1;
  }
  /* the AI sometimes stops halfway: inside a tag, or with a list or table still open */
  function cutOff(t) {
    if (/<[^>]*$/.test(t)) return true; var n = function (re) { return (t.match(re) || []).length; };
    return ["ul", "ol", "table", "pre"].some(function (x) { return n(new RegExp("<" + x + "\\b", "gi")) > n(new RegExp("</" + x + ">", "gi")); });
  }
  /* one streamed answer, added to m.out as it arrives */
  function aiFetch(m, ctrl, url, body) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal, body: JSON.stringify(body) }).then(function (r) {
      if (r.status === 401 && HubGuest.on()) HubGuest.gate("ai");
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || (r.status === 404 ? "AI only works on the Spacebar site." : "AI didn't answer (" + r.status + ").")); });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
      var pump = function () {
        return rd.read().then(function (x) {
          if (x.done) return;
          buf += dec.decode(x.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (l) {
            if (l.indexOf("data:") !== 0) return;
            try { var j = JSON.parse(l.slice(5)); var c = j.candidates && j.candidates[0]; if (c && c.content && c.content.parts) c.content.parts.forEach(function (p) { if (p.text && !p.thought) m.out += p.text; }); } catch (e) {}
          });
          kindOf(m); if (isL(m.last)) lessonPaint(m); if (SUG && SUG.m === m && !(m.last.action === "custom" && !m.kind)) sugPaint();
          return pump();
        });
      };
      return pump();
    });
  }
  /* an answer to your own words starts by saying what it is: a new version of the text, or something to add */
  function kindOf(m, end) {
    if (m.last.action !== "custom" || m.kind) return; var t = m.out.replace(/^\s*```(?:html)?\s*/i, ""), x = t.match(/^\s*(?:<p>)?\s*\[\[(whole|add)\]\]\s*(?:<\/p>)?/i);
    if (x) { m.kind = x[1].toLowerCase(); m.out = t.slice(x[0].length); if (m.kind === "whole" && SUG && SUG.m === m) sugPlace(); } else if (end || t.length > 40) m.kind = "add";
  }
  function aiEnd(m, ctrl, e) {
    kindOf(m, true); if (m.last.action !== "diagram") m.out = m.out.replace(/<\/?[a-z]*$/i, ""); m.out = m.out.replace(/<p>\s*\[\[cursor\]\]\s*<\/p>|\[\[cursor\]\]/g, "");
    m.busy = false; if (AI.ctrl === ctrl) { AI.ctrl = null; AI.busy = false; }
    if (e && e.name === "AbortError") { if (!m.out.trim() || m.last.action === "diagram" || m.last.action === "conceptmap") m.err = "Stopped."; }
    else if (e) m.err = !navigator.onLine ? "You're offline. AI needs the internet." : e.message && !/fetch|network/i.test(e.message) ? e.message : "AI isn't reachable right now.";
    else if (!m.out.trim()) m.err = "AI sent back nothing. Try again.";
    else if (m.last.action === "conceptmap" && !mapOf(m)) m.err = "That didn't come out as a map. Try again.";
    var mine = SUG && SUG.m === m;
    if (m.err) { if (mine) sugClose(); if (!$("#ai-chat") || aiEl.hidden) toast(m.err); } else if (mine) sugPaint();
    if ($("#ai-chat") && !AI.showHist) repaintMsg(m);
  }
  /* a new question and its empty answer, opened in the note */
  function aiMsg(last, extra) {
    buildAi(); AI.showHist = false; if (!AI.msgs.length && cur) AI.note = cur.id;
    sugClose(); if (AI.ctrl) AI.ctrl.abort(); AI.msgs.forEach(function (x) { x.busy = false; });
    var m = Object.assign({ id: uid(), last: Object.assign({ part: false, range: null, orig: "", ask: "", lang: "", opt: {} }, last), out: "", busy: true, err: "", live: true }, extra || {});
    var ctrl = window.AbortController ? new AbortController() : null; AI.ctrl = ctrl; AI.busy = true; AI.msgs.push(m); renderChat(); if (!isL(m.last)) sugOpen(m);
    return { m: m, ctrl: ctrl };
  }
  var isDark = function () { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };

  /* ---------- concept map ---------- */
  function mapOf(m) { if (m._mapOf !== m.out) { m._mapOf = m.out; m._map = MindMap.parse(m.out.replace(/```(html)?/g, ""), (cur && cur.title) || "Concept map"); } return m._map; }
  function bigMap(id) {
    var m = msgOf(id), t = m && mapOf(m); if (!t) return;
    var d = el("dialog", "dlg mm-dlg", '<div class="dlg-h"><h3>' + esc(t.t) + '</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' + MindMap.svg(t, isDark()) + "</div>");
    document.body.appendChild(d); d.showModal(); d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-x]")) d.close(); }); d.addEventListener("close", function () { d.remove(); });
  }

  /* ---------- voice note: record, then the words and a summary ---------- */
  function recordVoice() {
    if (!cur || cur.trashed) return toast("Open a note first.");
    openAi(); AI.showHist = false; renderChat();
    NoteMedia.record({ host: $(".ai-comp", aiEl), toast: toast, onDone: function (r) { voiceNotes(r.text, "Voice note \u00b7 " + NoteMedia.time(r.secs), r.blob, r.missing); } });
  }
  function voiceNotes(text, label, blob, missing) {
    var q = aiMsg({ action: "voice", ask: text, label: label }, { rec: blob && blob.size ? blob : null }), m = q.m;
    if (!text || (missing && !text.replace(/\[a part is missing here\]/g, "").trim())) { m.busy = false; m.err = missing ? "The recording couldn't be turned into text right now. Keep the recording and try again later." : "No speech was heard in that recording."; AI.ctrl = null; AI.busy = false; sugClose(); return renderChat(); }
    var full = "<h3>Transcript</h3>" + (text.match(/[^.!?\u17d4]+[.!?\u17d4]*\s*/g) || [text]).reduce(function (a, x) { var l = a.length - 1; if (l >= 0 && a[l].length < 420) a[l] += x; else a.push(x); return a; }, []).map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
    if (words(text) < 40) { m.out = "<p>" + esc(text) + "</p>"; return aiEnd(m, q.ctrl); }
    var parts = []; for (var i = 0; i < text.length; i += 45000) parts.push(text.slice(i, i + 45000));
    parts.reduce(function (p, t, i) { return p.then(function () { if (parts.length > 1) m.out += "<h2>Part " + (i + 1) + "</h2>"; return aiFetch(m, q.ctrl, "/api/notes-ai", { action: "voice", html: "<p>" + esc(t) + "</p>", title: titleEl.value }); }); }, Promise.resolve())
      .then(function () { m.out += full; aiEnd(m, q.ctrl); }, function (e) { if (e && e.name === "AbortError") return aiEnd(m, q.ctrl, e); m.out = full; aiEnd(m, q.ctrl); toast("The summary didn't work this time. Your transcript is here."); });
  }

  /* ---------- photo to text ---------- */
  function photoMenu(b) {
    if (!cur || cur.trashed) return toast("Open a note first.");
    var pic = selImg && ed.contains(selImg) ? selImg : null;
    if (!pic && !matchMedia("(pointer: coarse)").matches && !(navigator.clipboard && navigator.clipboard.read)) return $("#file-ocr").click();
    menuAt(b, [pic ? ["image", "The picture I picked", function () { fetch(pic.src).then(function (r) { return r.blob(); }).then(readPhoto, function () { toast("That picture couldn't be read."); }); }] : null,
      matchMedia("(pointer: coarse)").matches ? ["camera", "Take a photo", function () { $("#file-cam").click(); }] : null, ["image", "Choose a picture", function () { $("#file-ocr").click(); }],
      navigator.clipboard && navigator.clipboard.read ? ["paste", "Paste a picture", function () { navigator.clipboard.read().then(function (its) { for (var i = 0; i < its.length; i++) { var t = its[i].types.filter(function (x) { return /^image\//.test(x); })[0]; if (t) return its[i].getType(t).then(readPhoto); } toast("There's no picture on the clipboard."); }, function () { toast("The browser didn't allow pasting."); }); }] : null].filter(Boolean), { focus: true });
  }
  function readPhoto(file) {
    if (!file) return;
    NoteMedia.photo(file).then(function (p) { sendPhoto(p); }, function (e) { toast(e.message); });
  }
  function sendPhoto(p) { var q = aiMsg({ action: "photo", label: "Photo to text" }, { photo: p, thumb: p.thumb }); aiFetch(q.m, q.ctrl, "/api/photo-text", { data: p.data, mime: p.mime }).then(function () { aiEnd(q.m, q.ctrl); }, function (e) { aiEnd(q.m, q.ctrl, e); }); }
  ["#file-ocr", "#file-cam"].forEach(function (k) { $(k).addEventListener("change", function (e) { readPhoto(e.target.files[0]); e.target.value = ""; }); });

  function aiResult(a, id) {
    var m = msgOf(id); if (!m) return; var L = m.last;
    if (a === "stop") { if (AI.ctrl) AI.ctrl.abort(); return; }
    if (a === "show") { if (!cur || cur.trashed) return toast("Open a note first."); if (SUG && SUG.m === m) { if (!SUG.box) SUG.el.scrollIntoView({ block: "center", behavior: "smooth" }); } else sugOpen(m); if (small() && SUG && SUG.m === m) { if (SUG.box) boardAi(false, true); else togglePane("ai", false); } return repaintMsg(m); }
    if (a === "discard") { if (SUG && SUG.m === m) sugClose(); AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); renderChat(); return; }
    if (a === "mappng") { MindMap.png(mapOf(m), isDark()).then(function (b) { var l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = slug(mapOf(m).t) + ".png"; l.click(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 5e3); }, function () { toast("That didn't work. Try adding it as a canvas."); }); return; }
    if (a === "canvas") { archiveChat(); return mapNote({ title: (cur && cur.title) || "Lesson", html: m.out, dark: isDark() }); }
    if (a === "retry" && isL(L)) { if (AI.busy) return; AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return lessonRun({ ask: L.ask, label: L.label, map: L.action === "lessonmap", sel: L.sel }); }
    if (a === "retry" && L.action === "voice") { AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return voiceNotes(L.ask, L.label, m.rec, 0); }
    if (a === "retry" && L.action === "photo") { if (!m.photo) return toast("Pick the photo again."); AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return sendPhoto(m.photo); }
    if (a === "keeprec") {
      if (!cur || cur.trashed) return; var ext = /mp4/.test(m.rec.type) ? "m4a" : /ogg/.test(m.rec.type) ? "ogg" : "webm", nid = cur.id;
      return saveBlob(new File([m.rec], "Voice note " + new Date().toISOString().slice(0, 16).replace("T", " ").replace(":", ".") + "." + ext, { type: m.rec.type.replace("video/", "audio/").split(";")[0] }), { att: true, note: nid }).then(function (f) {
        if (!cur || cur.id !== nid) return; var x = el("div", "emb"); x.setAttribute("data-kind", "file"); x.setAttribute("data-file", f.id); if (SUG && SUG.m === m) SUG.el.after(x); else ed.append(x); if (!x.nextElementSibling) x.after(el("p", "", "<br>"));
        onEdit(); m.rec = null; if (SUG && SUG.m === m) sugPaint(); repaintMsg(m); toast("The recording is in the note.");
      }, function () { toast("Your browser wouldn't save that. It may be out of space."); });
    }
    if (a === "retry") { AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); aiRun(L.action, { lang: L.lang || undefined, ask: L.action === "custom" || L.action === "diagram" ? L.ask : undefined, part: L.part, range: L.range, box: L.box || null }); return; }
    var html = fromAi(m.out, m);
    if (a === "copy") {
      var txt = textOf(html);
      if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]).then(function () { toast("Copied"); }, function () { navigator.clipboard.writeText(txt); toast("Copied"); });
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Copied"); });
      return;
    }
  }
  /* changes made without typing (tables, pictures, columns, AI answers): the browser can't undo those, so we keep what was there.
     change(fn) is one step; Ctrl/Cmd+Z brings it back, with Shift it's done again. Typing starts a new history */
  var DOM = { u: [], r: [], on: false };
  function change(fn) { if (!cur || cur.trashed) return; var was = serialize(); DOM.on = true; try { fn(); } finally { DOM.on = false; } done(was); }
  function done(was) { if (serialize() === was) return; DOM.on = true; try { onEdit(); } finally { DOM.on = false; } DOM.u.push(was); if (DOM.u.length > 60) DOM.u.shift(); DOM.r = []; }
  /* puts another version of the note on screen, touching only the blocks that differ */
  function morph(html) {
    var d = document.createElement("div"); d.innerHTML = clean(html, true) || "<p><br></p>"; var key = function (x) { return x.outerHTML; }, A = [].slice.call(ed.children), B = [].slice.call(d.children), a = A.map(function (x) { var c = document.createElement("div"); c.appendChild(x.cloneNode(true)); bare(c); return clean(c.innerHTML, true); }), b = B.map(key), i = 0, j = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    var ref = A[a.length - j] || null; A.slice(i, a.length - j).forEach(function (x) { x.remove(); }); B.slice(i, b.length - j).forEach(function (x) { ed.insertBefore(x, ref); }); [].slice.call(ed.childNodes).forEach(function (n) { if (n.nodeType === 3 && !n.nodeValue.trim()) n.remove(); });
    HubMath.drawAll(ed, true); if (IMG) { IMG.pick(null); IMG.refresh(); } if (TBL) TBL.refresh(); var at = ed.children[Math.min(i, ed.children.length - 1)]; if (at && !at.matches(".emb,.pics,table,hr")) placeCaret(at, false); else ed.focus({ preventScroll: true });
  }
  function wholeNote(html) { change(function () { morph(html); }); if (SHARED && SHARED[cur.id]) shareSoon(); }
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), redo = (k === "z" && e.shiftKey) || (k === "y" && !MAC); if (!(e.metaKey || e.ctrlKey) || e.altKey || (k !== "z" && !redo) || !cur || (e.target !== document.body && !ed.contains(e.target)) || (e.target.closest && e.target.closest(".cv,.emb.full"))) return;
    var from = redo ? DOM.r : DOM.u; if (!from.length) return; e.preventDefault(); e.stopPropagation(); var now = serialize(), h = from.pop(); (redo ? DOM.u : DOM.r).push(now);
    DOM.on = true; try { closePops(); if (TBL) TBL.clear(); stay(function () { morph(h); }); onEdit(); } finally { DOM.on = false; }
  }, true);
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
  $("#ai-btn").addEventListener("click", function () { captureAiRange(); togglePane("ai"); });

  /* ================================================================ version history */
  function versions(id) { var h; try { h = JSON.parse(StudyHubSync.whole(LS.getItem(HPFX + id))); } catch (e) {} return Array.isArray(h) ? h : []; }
  function snapshot(n, force, label) {
    if (StudyHubSync.missed(HPFX + n.id)) return; /* its versions are in the account only: writing here would replace them */
    var h = versions(n.id), s;
    var last = h[0], now = Date.now();
    if (!n.html && !n.title) return;
    if (last && last.html === n.html && last.title === n.title) return;
    if (!force && last && now - last.t < 10 * 60e3) return;
    h.unshift({ t: now, title: n.title, html: n.html, ai: label ? 1 : 0 });
    h = h.slice(0, 20);
    while ((s = StudyHubSync.slim(JSON.stringify(h))).length > 1.5e6 && h.length > 1) h.pop();
    try { LS.setItem(HPFX + n.id, s); } catch (e) {}
  }
  function showHistory() {
    if (!cur) return; if (isLesson()) return LessonStudio.history(cur); save();
    /* newest first; the note as it is now comes on top */
    var h = versions(cur.id), me = cur; if (!h.length || h[0].html !== cur.html || h[0].title !== cur.title) h = [{ t: Math.max(cur.updated, h.length ? h[0].t + 1000 : 0), title: cur.title, html: cur.html }].concat(h); h[0] = Object.assign({ now: 1 }, h[0]); h = h.filter(function (v, i) { return !i || textOf(v.html) || /<(img|table|div)/.test(v.html); });
    var d = el("dialog", "dlg hist-dlg"), n = h.length, any = textOf(h[0].html) || h.length > 1;
    d.innerHTML = '<div class="dlg-h"><h3>Version history</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' + (any ? '<div class="hist"><ul>' + h.map(function (v, i) { return '<li><button type="button" data-v="' + i + '"><b>' + (v.now ? "Now" : esc(ago(v.t))) + "</b><small>" + esc(fullDate(v.t)) + " \u00b7 " + plural(words(textOf(v.html)), "word") + (v.ai ? " \u00b7 before AI" : "") + "</small></button></li>"; }).join("") + '</ul><div class="hist-r"><div class="pv" id="hv"></div><div class="hist-t"></div><div class="hist-f"><button type="button" class="btn primary" data-restore>Restore this version</button></div></div></div>' : "<p>Nothing to look back on yet. Versions are kept as you write.</p>") + "</div>";
    document.body.appendChild(d); d.showModal(); var pick = 0, tm = null, rb = $("[data-restore]", d);
    if (any) tm = NoteTime.attach($("#hv", d), $(".hist-t", d), { versions: h.slice().reverse(), clean: function (x) { return clean(x, true); }, onAt: function (i, exact) { pick = n - 1 - i; $$("[data-v]", d).forEach(function (b) { var on = +b.getAttribute("data-v") === pick; if (on && !b.classList.contains("on")) { var ul = b.closest("ul"), y = b.parentNode.offsetTop - ul.offsetTop; if (y < ul.scrollTop || y + b.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = y - ul.clientHeight / 2; } b.classList.toggle("on", on); }); rb.disabled = !!h[pick].now; rb.textContent = h[pick].now ? "This is the note now" : exact ? "Restore this version" : "Restore the version from " + new Date(h[pick].t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); } });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close();
      var v = e.target.closest("[data-v]"); if (v) tm.to(n - 1 - +v.getAttribute("data-v"));
      if (e.target.closest("[data-restore]") && !h[pick].now && cur === me) { snapshot(cur, true); var ver = h[pick]; cur.html = ver.html; cur.title = ver.title; cur.updated = Date.now(); persist(cur); d.close(); openNote(cur.id); toast("Version restored. The one you had is in the history."); }
    });
    d.addEventListener("close", function () { if (tm) tm.stop(); d.remove(); });
  }

  /* ================================================================ a link to a note, to read or to edit */
  var SHARED = null, SHEDIT = {}; /* note id -> link id, for my notes that have one; and which of them people can edit */
  function api(method, path, body) { return fetch("/api/share" + path, { method: method, credentials: "same-origin", headers: body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}, body: body ? (body instanceof Blob ? body : JSON.stringify(body)) : undefined }).then(function (r) { if (!r.ok) { var e = new Error(String(r.status)); e.status = r.status; throw e; } return r.json(); }); }
  function loadShared() { return SHARED ? Promise.resolve(SHARED) : api("GET", "").then(function (j) { SHARED = {}; j.links.forEach(function (l) { SHARED[l.note] = l.id; SHEDIT[l.note] = !!l.edit; }); return SHARED; }); }
  /* pictures picked from the files list live only in this browser: the link needs small copies of them */
  function sharePics(n, id, have) {
    var d = document.createElement("div"); d.innerHTML = n.html;
    var ids = $$('.emb[data-kind="file"]', d).map(function (x) { return x.getAttribute("data-file"); }).filter(function (f, i, a) { return a.indexOf(f) === i && have.indexOf(f) < 0 && FILES[f] && fileKind(FILES[f].name, FILES[f].type) === "image"; });
    return ids.reduce(function (p, f) { return p.then(function () { return fileGet(f).then(function (r) { return r && r.blob ? shrink(r.blob).then(function (u) { return fetch(u); }).then(function (x) { return x.blob(); }).then(function (b) { return api("POST", "?id=" + id + "&file=" + f, b); }).then(function () { have.push(f); }) : null; }).catch(function () {}); }); }, Promise.resolve());
  }
  function makeLink(n, tries) {
    save(); var push = window.StudyHubSync ? StudyHubSync.push() : Promise.resolve();
    return push.then(function () { return api("POST", "", { note: n.id }); }).catch(function (e) { if (e.status === 409 && tries > 0) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return makeLink(n, tries - 1); }); throw e; });
  }
  var shareSoon = debounce(function () { var n = cur; if (n && SHARED && SHARED[n.id] && /data-kind="file"/.test(n.html)) api("POST", "", { note: n.id }).then(function (j) { return sharePics(n, j.id, j.files); }).catch(function () {}); }, 4000);
  /* "Only you" until the link is created; then one menu says what people can do with it */
  function shareNote() {
    if (HubGuest.on()) return HubGuest.gate("share");
    if (isDeck()) return toast("Presentations can\u2019t be shared by link yet. Use PDF.");
    if (isLesson()) LessonStore.sync(cur.id);
    var n = cur; if (!n || n.trashed) return; var wait = false, making = false;
    var d = el("dialog", "dlg sh-dlg", '<div class="dlg-h"><h3>Share</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b"><div class="sh-w"><i>' + ic("globe") + '</i><span></span></div><div class="sh-l"><input readonly aria-label="Link" placeholder="Making the link\u2026"><a class="ib" target="_blank" rel="noopener" aria-label="Open the link" title="Open the link">' + ic("ext") + "</a>" + (navigator.share ? '<button type="button" class="ib" data-s="send" aria-label="Send" title="Send">' + ic("share") + "</button>" : "") + '</div><button type="button" class="btn primary sh-c" data-s="copy"></button><p class="sh-n" aria-live="polite"></p></div>');
    var inp = $("input", d), copy = $("[data-s=copy]", d), note = $(".sh-n", d), other = $$('.emb[data-kind="file"]', el("div", "", n.html)).some(function (x) { var f = FILES[x.getAttribute("data-file")]; return f && fileKind(f.name, f.type) !== "image"; });
    var dd = Dropdown({ items: [{ v: "read", l: "Can read" }, { v: "edit", l: "Can edit" }], value: "read", label: "People with the link", cls: "sh-dd", right: true, onChange: set }); $(".sh-w", d).appendChild(dd.el);
    function paint() {
      var id = SHARED && SHARED[n.id], off = !id && !making; inp.value = id ? location.origin + "/s/" + id : ""; $(".sh-w span", d).textContent = !SHARED ? "" : off ? "Only you" : "Anyone with the link"; $(".sh-w i", d).innerHTML = ic(off ? "lock" : "globe"); dd.set(SHEDIT[n.id] ? "edit" : "read"); dd.el.hidden = off; dd.el.disabled = wait; $(".sh-l", d).hidden = off; copy.innerHTML = ic("link") + (off ? "Create link" : "Copy link"); copy.disabled = wait;
      var a = $(".sh-l a", d); if (id) a.href = inp.value; else a.removeAttribute("href"); note.textContent = !off && other ? "PDFs and other files aren\u2019t included." : "";
    }
    function fail(e) { wait = making = false; paint(); note.textContent = e && e.status === 401 ? "Sign in again to share notes." : !navigator.onLine ? "You\u2019re offline. Sharing needs the internet." : e && e.status === 409 ? "This note hasn\u2019t been saved to your account yet. Try again in a moment." : "That didn\u2019t work. Try again in a moment."; }
    function done() { wait = making = false; paint(); liveRoom(); }
    function create() { wait = true; paint(); return loadShared().then(function (S) { if (S[n.id]) return done(); making = true; return set("read"); }).catch(fail).then(function () { if (d.isConnected) copy.focus(); }); }
    function set(v) {
      wait = true; paint(); dd.set(v);
      return (SHARED[n.id] ? Promise.resolve() : makeLink(n, 4).then(function (j) { return sharePics(n, j.id, j.files).then(function () { SHARED[n.id] = j.id; SHEDIT[n.id] = !!j.edit; }); })).then(function () { if ((v === "edit") !== !!SHEDIT[n.id]) return api("POST", "", { note: n.id, edit: v === "edit" }).then(function (j) { SHEDIT[n.id] = !!j.edit; }); }).then(done, fail);
    }
    document.body.appendChild(d); d.showModal(); d.addEventListener("close", function () { closePops(); d.remove(); }); wait = true; paint();
    loadShared().then(function () { wait = false; paint(); }).catch(fail).then(function () { if (d.isConnected && !copy.disabled) copy.focus(); });
    inp.addEventListener("focus", function () { inp.select(); });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var x = e.target.closest("[data-s]"); if (!x) return; if (x === copy && !inp.value) return create(); if (!inp.value) return;
      if (x.dataset.s === "copy") { var ok = function () { x.innerHTML = ic("tick") + "Copied"; setTimeout(function () { x.innerHTML = ic("link") + "Copy link"; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(inp.value).then(ok, function () { inp.focus(); inp.select(); }); else inp.select(); }
      if (x.dataset.s === "send") navigator.share({ title: n.title || "Note", url: inp.value }).catch(function () {});
    });
  }

  /* ================================================================ export, import, backup */
  /* printing (and Save as PDF): the note alone, on a clean white page of its own, never the workspace around it */
  function printNote() {
    if (!cur) return; noteSheet("print").then(function (o) { var was = document.title, w = o.fr.contentWindow, end = function () { document.title = was; setTimeout(function () { o.fr.remove(); }, 500); }; document.title = o.title; w.addEventListener("afterprint", end, { once: true }); w.focus(); if (window.__noPrint) return window.__noPrint(o.fr); w.print(); setTimeout(end, 120000); });
  }
  function savePdf() {
    if (!cur) return; var b = busy("Making the PDF"), fr = null;
    noteSheet("pdf").then(function (o) { fr = o.fr; return HubPdf.fromPage(fr.contentDocument, { title: o.title, onStep: function (i, n) { b.set(i / n, n > 1 ? "Page " + Math.min(n, i + 1) + " of " + n : "Making the PDF"); } }).then(function (blob) { download((o.title.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 90) || "note") + ".pdf", blob); b.done("PDF saved"); }); })
      .catch(function (e) { console.error(e); b.fail("The PDF couldn't be made", "Print instead", printNote); }).then(function () { if (fr) fr.remove(); });
  }
  /* the note laid out on white paper in a hidden frame, ready to be printed or drawn */
  function noteSheet(how) {
    save(); var title = cur.title.trim() || "Untitled", f = fontOf(U.font), fr = document.createElement("iframe"), c = ed.cloneNode(true), live = $$(".emb", ed); fr.style.cssText = "position:fixed;left:-10000px;top:0;width:" + (how === "pdf" ? 794 : 800) + "px;height:1100px;border:0"; fr.setAttribute("aria-hidden", "true");
    $$(".emb", c).forEach(function (x, i) {
      var k = x.getAttribute("data-kind"), L = live[i], cv = L && L.querySelector("canvas"), g = L && L.querySelector(".dg svg"), im = L && L.querySelector(".ei-wrap img"), o = null;
      if (k === "board" && cv) { o = new Image(); try { o.src = cv.toDataURL("image/png"); } catch (e) {} o.style.width = "100%"; } else if (k === "diagram" && g) { o = el("div", "emb dg"); o.appendChild(g.cloneNode(true)); }
      else if (im) { o = new Image(); o.src = im.src; NoteClean.look(o, x); if (!x.closest(".pics")) { o.style.width = (x.getAttribute("data-pw") || 78) + "%"; if (x.getAttribute("data-wrap")) o.setAttribute("data-wrap", x.getAttribute("data-wrap")); } else o.style.setProperty("--ar", x.style.getPropertyValue("--ar")); }
      else { o = el("p", "fc"); o.textContent = k === "yt" ? "Video: https://www.youtube.com/watch?v=" + x.getAttribute("data-id") : "File: " + (x.getAttribute("data-name") || "attachment"); } x.replaceWith(o);
    });
    $$(".ai-sug,colgroup._", c).forEach(function (x) { x.remove(); }); $$(".ai-old,.ai-dim,.nt-sel,.cur,.sel", c).forEach(function (x) { x.classList.remove("ai-old", "ai-dim", "nt-sel", "cur", "sel"); }); $$("pre", c).forEach(function (x) { x.style.marginBottom = ""; }); $$("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); });
    var base = location.href.replace(/[^/]*([?#].*)?$/, ""), fonts = [f].concat($$("[data-font]", c).map(function (x) { return fontOf(x.getAttribute("data-font")); })).filter(function (x, i, a) { return a.indexOf(x) === i; });
    fr.srcdoc = '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>' + esc(title) + '</title><base href="' + esc(base) + '"><link rel="stylesheet" href="share.css"><link rel="stylesheet" href="note-extra.css"><link rel="stylesheet" href="viewers/katex/katex.min.css">' + fonts.map(function (x) { return '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + esc(x.css) + '&display=swap">'; }).join("") +
      "<style>@page{margin:18mm 16mm}html,body{background:#fff}main{max-width:none;padding:" + (how === "pdf" ? "0 60px" : "0") + "}.ed{font-family:" + f.stack + ";font-size:" + U.size * 0.8 + "px;line-height:" + (U.lh || 1.6) + (U.ls ? ";letter-spacing:" + U.ls / 1000 + "em" : "") + "}h1#title{font-size:26px;margin-bottom:18px}.math{display:inline-block}.math[data-block]{display:block;text-align:center}.ed pre{white-space:pre-wrap;font-size:11.5px}.ed table{display:table;table-layout:fixed}.fc{padding:8px 12px}" + fonts.map(function (x) { return '[data-font="' + x.v + '"]{font-family:' + x.stack + "}"; }).join("") + (U.hLine ? ".ed h2{padding-bottom:.2em;border-bottom:1px solid #ddd}" : "") + '</style></head><body><main><h1 id="title">' + esc(title) + '</h1><article class="ed">' + c.innerHTML + "</article></main></body></html>";
    var p = new Promise(function (ready) { fr.addEventListener("load", function () {
      var d = fr.contentDocument, w = fr.contentWindow, wait = $$("img", d).map(function (im) { return im.complete ? null : new Promise(function (ok) { im.onload = im.onerror = ok; }); }); if (d.fonts) wait.push(d.fonts.ready); if (window.HubHl) HubHl.paint($$("pre", d), HubCode.langOf, w); $$(".cols", d).forEach(function (x) { x.removeAttribute("style"); }); NoteCols.fit(d); Promise.all(wait).then(function () { NoteCols.fit(d); });
      Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(function () { NoteCols.fit(d); ready({ fr: fr, title: title }); });
    }, { once: true }); });
    document.body.appendChild(fr); return p;
  }
  /* a page that stands on its own: equations as MathML and diagrams as pictures, which browsers show without our scripts */
  function exportHtml() {
    var d = document.createElement("div"); d.innerHTML = serialize();
    $$(".math", d).forEach(function (m) { m.innerHTML = HubMath.mathml(m.getAttribute("data-tex"), m.hasAttribute("data-block")); });
    var live = $$('.emb[data-kind="diagram"] .dg', ed); $$('.emb[data-kind="diagram"]', d).forEach(function (x, i) { x.innerHTML = live[i] ? live[i].innerHTML : ""; x.removeAttribute("data-src"); });
    return d.innerHTML;
  }
  function exportAs(kind) {
    if (!cur || isCanvas() || isLesson()) return; if (isDeck() && /^(pdf|print)$/.test(kind)) return HubDeck.press("pdf"); save();
    var name = slug(cur.title || "note"), title = cur.title || "Untitled";
    if (kind === "md") download(name + ".md", "# " + title + "\n\n" + toMd(ed), "text/markdown");
    if (kind === "txt") download(name + ".txt", title + "\n\n" + (ed.innerText || ""), "text/plain");
    if (kind === "html") download(name + ".html", '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.7 system-ui,sans-serif;color:#111}h1,h2,h3{line-height:1.25}h2{border-bottom:1px solid #ddd;padding-bottom:.2em}pre{background:#f4f4f4;padding:12px 14px;border-radius:6px;overflow:auto}code{background:#f4f4f4;padding:.1em .3em;border-radius:4px}blockquote{border-left:3px solid #999;margin:1em 0;padding-left:1em;color:#555}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 9px;text-align:left}th{background:#f4f4f4}img{max-width:100%}ul.checklist{list-style:none;padding-left:.2em}ul.checklist li::before{content:"☐ "}ul.checklist li[data-checked=true]::before{content:"☑ "}.callout{border:1px solid #cfd8e3;background:#f3f7fb;border-radius:6px;padding:10px 14px;margin:1em 0}</style></head><body><h1>' + esc(title) + "</h1>" + exportHtml() + "</body></html>", "text/html");
    if (kind === "pdf") savePdf(); if (kind === "print") printNote();
    if (kind === "copy") { var md = "# " + title + "\n\n" + toMd(ed); (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject()).then(function () { toast("Copied as Markdown"); }, function () { toast("Couldn't copy"); }); }
  }
  function showParts() {
    if (cur) NoteParts.open({ ed: function () { return ed; }, esc: esc, ic: ic, toast: toast, bytes: bytes, file: function (id) { return FILES[id]; }, kind: function (m) { return fileKind(m.name, m.type); }, kindName: function (k) { return KIND_NAME[k]; }, fileIcon: fileIcon, openFile: openFile, download: downloadFile, savePic: function (im) { IMG.save(im); }, openBoard: toggleFull, openDiagram: function (x) { if (!cur.trashed) editDiagram(x); }, boardPng: function (x) { x._inst.exportPng(); } });
  }
  function importFiles(files) {
    var list = [].slice.call(files || []); if (!list.length || !HubGuest.room("notes", list.length)) return;
    var les = list.filter(LessonStudio.is); if (les.length) { LessonStudio.files(les); list = list.filter(function (f) { return les.indexOf(f) < 0; }); if (!list.length) return; }
    var made = 0, lastId = null;
    Promise.all(list.map(function (f) { return f.text().then(function (t) { return { f: f, t: t }; }); })).then(function (rs) {
      rs.forEach(function (x) {
        var html, title = x.f.name.replace(/\.[^.]+$/, "");
        if (/\.html?$/i.test(x.f.name)) { var tm = x.t.match(/<title>([^<]*)<\/title>/i); if (tm) title = tm[1]; var bm = x.t.match(/<body[^>]*>([\s\S]*)<\/body>/i); html = clean(bm ? bm[1] : x.t); }
        else { var md = x.t, h1 = md.match(/^\s*#\s+(.+)\n/); if (h1) { title = h1[1].trim(); md = md.replace(/^\s*#\s+.+\n/, ""); } html = clean(mdToHtml(md, /\.txt$/i.test(x.f.name))); }
        var hd = document.createElement("div"); hd.innerHTML = html; var h1e = hd.firstElementChild; if (h1e && h1e.tagName === "H1" && h1e.textContent.trim() === title.trim()) { h1e.remove(); html = hd.innerHTML; }
        var now = Date.now(), n = { id: uid(), title: title.slice(0, 200), html: html, subject: U.folder.indexOf("s:") === 0 ? U.folder.slice(2) : "", folder: root(), tags: [], pinned: false, created: now, updated: now, trashed: 0 };
        N[n.id] = n; if (persist(n)) { made++; lastId = n.id; }
      });
      if (lastId) openNote(lastId);
      toast("Imported " + plural(made, "note"));
    });
  }
  $("#file-imp").addEventListener("change", function (e) { importFiles(e.target.files); e.target.value = ""; });
  /* ================================================================ more menu, templates, shortcuts */
  /* in a panel the ... has only what is about the note itself */
  var NOT_IN_PANE = { "Pin to top": 1, Unpin: 1, Duplicate: 1, "Import files": 1, "Focus mode": 1, "Leave focus mode": 1, "Full screen": 1, "Leave full screen": 1, "Move to trash": 1 };
  function moreMenu(b, items) { if (PANE) items = items.filter(function (x) { return !x || !NOT_IN_PANE[x[1]]; }).filter(function (x, i, a) { return x || (i && a[i - 1] && i < a.length - 1); }); return menuAt(b, items, { right: true }); }
  $("#more-btn").addEventListener("click", function (e) {
    var b = e.currentTarget;
    if (!cur) { addHubTools(menuAt(b, [["upload", "Import Markdown or text files", function () { $("#file-imp").click(); }], ["download", "Backup", function () { StudyHubSync.settings("data"); }], ["keys", "Keyboard shortcuts", showKeys]], { right: true })); return; }
    if (isCanvas() || isLesson()) { var ln = cur, lp = moreMenu(b, (isLesson() ? (PANE && LessonStudio.listen() ? [LessonStudio.listen().slice(0, 3)] : []).concat(LessonStudio.items(), [null]) : []).concat([["pin", ln.pinned ? "Unpin" : "Pin to top", function () { ln.pinned = !ln.pinned; persist(ln); renderSide(); }], ["copy", "Duplicate", duplicate], ["share", "Share", shareNote], isLesson() ? ["history", "Version history", showHistory] : 0, isLesson() ? ["download", "Export lesson file", function () { LessonStudio.save(ln); }] : 0, ["keys", "Keyboard shortcuts", showKeys, MOD + "/"], null, ["trash", "Move to trash", function () { trashNote(ln.id); }]]).filter(function (x) { return x !== 0; })); addHubTools(lp); var ov = lp && isLesson() && LessonStudio.over(); if (ov) { $(".menu", lp).prepend(ov); ov.addEventListener("click", function (e) { var t = e.target.closest("[data-lb]"); if (!t) return; var r = t.getBoundingClientRect(); closePops(); LessonStudio.press(t.getAttribute("data-lb"), { getBoundingClientRect: function () { return r; } }); }); } return; }
    if (isDeck()) { addHubTools(moreMenu(b, [["pin", cur.pinned ? "Unpin" : "Pin to top", function () { cur.pinned = !cur.pinned; persist(cur); renderSide(); }], ["copy", "Duplicate", duplicate], ["download", "PDF (.pdf)", function () { exportAs("pdf"); }], ["keys", "Keyboard shortcuts", showKeys, MOD + "/"], null].concat(spellItems(), [null, ["trash", "Move to trash", function () { trashNote(cur.id); }]]))); return; }
    var mp = moreMenu(b, [
      ["pin", cur.pinned ? "Unpin" : "Pin to top", function () { cur.pinned = !cur.pinned; persist(cur); renderSide(); paintMeta(); }],
      ["copy", "Duplicate", duplicate],
      ["share", "Share", shareNote],
      ["history", "Version history", showHistory],
      ["search", "Find and replace", function () { openFind(true); }, MOD + "F"],
      ["grid", "Files in this note", showParts],
      null, "Export",
      ["download", "PDF (.pdf)", function () { exportAs("pdf"); }],
      ["download", "Markdown (.md)", function () { exportAs("md"); }],
      ["download", "Web page (.html)", function () { exportAs("html"); }],
      ["download", "Plain text (.txt)", function () { exportAs("txt"); }],
      ["print", "Print", function () { exportAs("print"); }, MOD + "P"],
      ["copy", "Copy as Markdown", function () { exportAs("copy"); }],
      ["upload", "Import files", function () { $("#file-imp").click(); }],
      null,
      ["wide", U.wide ? "Narrow page" : "Full width page", function () { U.wide = !U.wide; saveU(); applyEdPrefs(); paintFoot(); }],
      ["heading", "Lines under headings", function () { U.hLine = !U.hLine; saveU(); applyEdPrefs(); return U.hLine; }, "", !!U.hLine],
      ["focus", app.classList.contains("focus") ? "Leave focus mode" : "Focus mode", toggleFocus, MAC ? "⇧⌘." : "Ctrl+Shift+."],
      ["keys", "Keyboard shortcuts", showKeys, MOD + "/"],
      null].concat(spellItems(), [
      null,
      ["trash", "Move to trash", function () { trashNote(cur.id); }]
    ]));
    addHubTools(mp); addToolOverflow(mp);
  });
  /* the tools, as tiles on top of the ... menu */
  function addHubTools(p) {
    var m = p && $(".menu", p); if (!m || PANE) return; var hear = isLesson() && LessonStudio.listen(), T = (hear ? [hear] : []).concat([["present", "Present", presentNote], ["phone", "Phone", openPhone], ["timer", "Timer", function () { HubFocus.open($("#more-btn")); }], ["battle", "Battle", function () { save(); location.href = "battle?lesson=" + encodeURIComponent(cur.id); }], ["music", "Music", function () { HubMusic.open(); }], ["pet", "Pets", function () { HubPet.open(); }], ["scene", "Background", function () { HubAmbience.open(); }], ["calc", "Calculator", openCalc, HubCalc.on()], ["split", "Split view", function () { setSplit(!U.split); }, U.split]]).filter(function (t) { return t[1] === "Battle" ? isLesson() : cur && !isCanvas() && !isLesson() || !{ Present: 1, Phone: 1 }[t[1]]; });
    var box = el("div", "hub-tools", T.map(function (t, i) { return '<button type="button" role="menuitem" data-i="' + i + '"' + (t[3] ? ' class="on"' : "") + ">" + ic(t[0]) + "<span>" + t[1] + "</span></button>"; }).join("")); m.insertBefore(box, m.firstChild); box.after(el("div", "msep")); m.classList.add("has-tools");
    box.addEventListener("mousedown", function (e) { e.preventDefault(); }); box.addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (!b) return; closePops(); T[+b.dataset.i][2](); });
    var r = p.getBoundingClientRect(); p.style.left = Math.max(8, $("#more-btn").getBoundingClientRect().right - r.width) + "px";
  }
  /* a copy of the note that stands on its own: canvases, diagrams and pictures as they look now */
  function stillCopy(html) { /* html: another version of this note, with the same pictures */
    var c = html ? el("div") : ed.cloneNode(true), live = $$(".emb", ed), key = function (x) { return ["data-board", "data-file", "data-src", "data-id"].map(function (a) { return x.getAttribute(a) || ""; }).join("|"); }; if (html) { c.innerHTML = clean(html, true); HubMath.drawAll(c, false); }
    $$(".emb", c).forEach(function (x, i) {
      var k = x.getAttribute("data-kind"), L = html ? live.filter(function (y) { return key(y) === key(x); })[0] : live[i], cv = L && L.querySelector("canvas"), g = L && L.querySelector(".dg svg"), im = L && L.querySelector(".ei-wrap img"), o = null;
      if (k === "board" && cv) { o = new Image(); try { o.src = cv.toDataURL("image/png"); } catch (e) {} } else if (k === "diagram" && g) { o = el("div", "dg"); o.appendChild(g.cloneNode(true)); } else if (k === "yt") o = HubPlayer.ytFrame(x.getAttribute("data-id"), x.getAttribute("data-t")); else if (im) { o = new Image(); o.src = im.src; if (x.style.getPropertyValue("--ar")) o.style.setProperty("--ar", x.style.getPropertyValue("--ar")); }
      else { o = el("p", "fc"); o.textContent = "File: " + (x.getAttribute("data-name") || "attachment"); } x.replaceWith(o);
    });
    $$(".ai-sug", c).forEach(function (x) { x.remove(); }); $$(".ai-old,.ai-dim,.nt-sel,.cur,.sel", c).forEach(function (x) { x.classList.remove("ai-old", "ai-dim", "nt-sel", "cur", "sel"); }); $$("pre", c).forEach(function (x) { x.style.marginBottom = ""; }); $$("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); }); $$("img", c).forEach(function (x) { if (!x.closest(".pics")) x.style.width = ""; x.removeAttribute("data-w"); x.removeAttribute("data-wrap"); }); return c;
  }
  /* a note's slides as pages to edit (deck.js). They are kept beside the note, so the note itself stays as it is */
  function pagesOf(n, at, more) {
    HubDeck.open(Object.assign({ title: n.title.trim() || "Untitled", deck: jget(DPFX + n.id, null), at: at || 0, toast: toast, ai: askDiagram, askAi: boxAsk, onPick: boxPick, spell: SPELL && SPELL.box, onClose: function () { if (!isDeck()) boardAi(false); }, busy: busy, file: function (b, name) { download(name, b); }, save: function (d) { if (more) keepDeck(n, d); else keepPages(n, d); },
      present: function (d, i) { HubDeck.pages(d).then(function (p) { if (isDeck()) hideBubble(); HubPresent.play({ title: n.title.trim() || "Untitled", pages: p, at: i, notes: Object.assign({}, n.pn || {}), save: function (pn) { keepPn(n, pn); }, onEnd: function () { HubPhone.state(); } }); }); }, again: function () { slidesOf(n); } }, more || {}));
  }
  function keepPn(n, pn) { if (!N[n.id]) return; Object.keys(pn).forEach(function (k) { if (!pn[k]) delete pn[k]; }); N[n.id].pn = pn; persist(N[n.id]); }
  /* Enhance with AI: the note written again for slides (headings, short points, columns). The note itself stays as it is; the answer is kept until the note changes */
  var BETTER = {};
  function enhance(n, signal) {
    var h = serialize(); if (BETTER.id === n.id && BETTER.h === h) { BETTER.on = 1; return Promise.resolve(stillCopy(BETTER.html)); }
    var m = { last: { action: "slides" }, out: "" }; if (!textOf(h).trim()) return Promise.reject(new Error("Write something in the note first."));
    return aiFetch(m, { signal: signal }, "/api/notes-ai", { action: "slides", html: forAi(h, m), title: n.title }).then(function () {
      var x = fromAi(m.out, m); if (!textOf(x).trim()) throw new Error("AI didn\u2019t answer. Try again."); x += leftOut(m, x); BETTER = { id: n.id, h: h, html: x, on: 1 }; return stillCopy(x);
    });
  }
  function keepPages(n, d) { if (N[n.id] && !jset(DPFX + n.id, d)) toast("Your browser is out of room. Use fewer or smaller pictures."); }
  function presentNote() {
    if (!cur || isCanvas() || isLesson()) return; save(); closePops(); hideBubble(); if (isDeck()) return HubDeck.press("go"); var n = cur, d = jget(DPFX + n.id, null); if (!d) return slidesOf(n);
    HubDeck.view(d, function (x) { keepPages(n, x); }).then(function (v) { slidesOf(n, v); }, function () { pagesOf(n); });
  }
  /* the small window with the looks. deck: the pages made earlier, shown instead of the note's own slides */
  function slidesOf(n, deck) {
    var me = {}; try { me = window.StudyHubSync && StudyHubSync.user() || {}; } catch (e) {}
    HubPresent.start({ title: n.title.trim() || "Untitled", by: me.name || "", date: new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }), root: stillCopy(), deck: deck, better: BETTER.id === n.id && BETTER.on && BETTER.h === serialize() ? stillCopy(BETTER.html) : null, enhance: function (sig) { return enhance(n, sig); }, pr: n.pr, savePr: function (q) { if (!N[n.id]) return; if (Object.keys(q).length) N[n.id].pr = q; else delete N[n.id].pr; persist(N[n.id]); }, notes: Object.assign({}, n.pn || {}), langOf: HubCode.langOf,
      edit: function (slides, look, tidy) { if (typeof slides === "number") return pagesOf(n, slides); var J = busy("Making the pages"), old = jget(DPFX + n.id, null); HubDeck.make(slides, look, tidy, function (p) { J.set(p); }).then(function (d) { if (!N[n.id]) return J.done(); if (!jset(DPFX + n.id, d)) return J.fail("There\u2019s no room for the pages. Use fewer or smaller pictures."); pagesOf(n); if (old) J.done("New pages made from the note", "Undo", function () { HubDeck.drop(); jset(DPFX + n.id, old); pagesOf(n); }); else J.done(); }, function () { J.fail("The pages couldn\u2019t be made."); }); },
      save: function (pn) { keepPn(n, pn); }, onEnd: function () { HubPhone.state(); if (window.HubHl && cur) HubHl.paint($$("pre", ed), HubCode.langOf); } });
  }
  /* take a photo out again when the phone asks: from the open note (it can be undone), or from the note it went to */
  var PHONED = {};
  function phoneUndo(n) {
    var p = PHONED[n], q = p && N[p.id]; if (!q || !p.src) return; delete PHONED[n];
    var cutOut = function (root) { var im = $$("img", root).filter(function (x) { return x.getAttribute("src") === p.src; }).pop(); if (!im) return; var e = im.closest(".emb") || im, up = e.parentNode; e.remove(); if (up !== root && /^P$/.test(up.tagName) && !up.textContent.trim() && !up.querySelector("img,.emb,.math")) up.remove(); };
    if (cur && cur.id === p.id) change(function () { cutOut(ed); }); else { var d = el("div"); d.innerHTML = clean(q.html, true); cutOut(d); q.html = d.innerHTML; q.updated = Date.now(); persist(q); } toast("Photo removed");
  }
  /* go to something the phone sent, in the note it went to */
  function phoneShow(n) {
    var p = PHONED[n]; if (!p || !N[p.id] || N[p.id].trashed) return toast("That note is gone."); var same = cur && cur.id === p.id; if (!same) openNote(p.id);
    setTimeout(function () {
      var x = p.src ? $$("img", ed).filter(function (i) { return i.getAttribute("src") === p.src; })[0] : p.text ? $$("p,li,h1,h2,h3,td,blockquote,div", ed).filter(function (b) { return b.textContent.indexOf(p.text.split("\n")[0]) >= 0; }).pop() : null; if (!x) return;
      x.scrollIntoView({ block: "center", behavior: "smooth" }); if (x.animate) x.animate([{ outline: "3px solid var(--acc)", outlineOffset: "3px" }, { outline: "3px solid transparent", outlineOffset: "8px" }], { duration: 1500, easing: "ease-in" });
    }, same ? 30 : 450);
  }
  /* where something from outside goes: the last place the cursor was, else the end of the note */
  function noteSpot() { if (lastSpot && ed.contains(lastSpot.startContainer)) return lastSpot.cloneRange(); if (!ed.lastElementChild || !/^P$/.test(ed.lastElementChild.tagName) || ed.lastElementChild.textContent.trim()) ed.appendChild(el("p", "", "<br>")); var r = document.createRange(); r.selectNodeContents(ed.lastElementChild); r.collapse(true); return r; }
  var calcLast = "";
  function openCalc() {
    HubCalc.open({ ready: function () { if (cur && !cur.trashed) return true; toast("Open a note first."); return false; }, picture: function (f) { addImages([f], noteSpot()); },
      text: function (t) { var r = noteSpot(); ed.focus(); sel().removeAllRanges(); sel().addRange(r);
        /* one result after another: each on its own line. In a sentence: just a space before it */
        var b = r.cloneRange(), top = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; top = top.closest("p,li,h1,h2,h3,td,th,blockquote,.ed") || ed; b.setStart(top, 0); var before = b.toString(); if (calcLast && before.slice(-calcLast.length) === calcLast) document.execCommand("insertParagraph"); else if (before && !/\s$/.test(before)) t = " " + t;
        document.execCommand("insertText", false, t); calcLast = t; onEdit(); toast("Added to your note"); } });
  }
  function openPhone() {
    if (HubGuest.on()) return HubGuest.gate("phone"); HubPhone.open({ title: function () { return cur && !cur.trashed ? cur.title.trim() || "Untitled" : ""; }, undo: phoneUndo, toast: toast, cmd: function (c) { if (HubPresent.on()) HubPresent.act(c); },
      photo: function (f, read, n) { if (!cur || cur.trashed) { toast("Open a note to put the photo in."); return false; } var id = cur.id; PHONED[n] = { id: id }; if (read) readPhoto(f); else { addImages([f], noteSpot(), function (src) { PHONED[n] = { id: id, src: src }; }); toast("Photo from your phone"); } return true; }, show: phoneShow,
      text: function (t, n) { if (!cur || cur.trashed) { toast("Open a note to put the text in."); return false; } PHONED[n] = { id: cur.id, text: t.trim() }; var v = HubPlayer.yt(t), r = noteSpot(); ed.focus(); if (r) { sel().removeAllRanges(); sel().addRange(r); } else placeCaret(ed, false); if (v) insertYt(v); else if (/^https?:\/\/\S+$/.test(t.trim())) insertHTML('<a href="' + esc(t.trim()) + '">' + esc(t.trim()) + "</a>&nbsp;"); else document.execCommand("insertText", false, t); onEdit(); toast("Text from your phone"); return true; } });
  }
  /* ================================================================ split view: a column of panels beside the note
     (Spacebar pages and files), all in one scroll, with + at the bottom to add another */
  function panes() {
    if (!Array.isArray(U.panes)) U.panes = [];
    return U.panes;
  }
  var spInput = null;
  function spPick(cb) {
    if (!spInput) { spInput = el("input"); spInput.type = "file"; spInput.multiple = true; spInput.hidden = true; document.body.appendChild(spInput); }
    spInput.value = ""; spInput.onchange = function () { cb(spInput.files); }; spInput.click();
  }
  function spSave(list, slot) {
    var all = [].slice.call(list || []), arr = all.filter(function (f) { return f.size <= MAX_FILE; });
    if (arr.length < all.length) toast((all.length - arr.length === 1 ? "\u201c" + all.filter(function (f) { return f.size > MAX_FILE; })[0].name + "\u201d is" : (all.length - arr.length) + " files are") + " over " + bytes(MAX_FILE) + ", too big to keep in the browser.");
    if (!arr.length || !HubGuest.room("files", arr.length)) return;
    Promise.all(arr.map(function (f) { return saveBlob(f, { name: f.name, type: f.type, folder: root() }); })).then(function (ms) {
      ms.forEach(function (m, i) { if (i === 0 && slot) { slot.t = "file"; slot.id = m.id; } else panes().push({ k: uid(), t: "file", id: m.id }); });
      saveLayout(); renderSide(); renderPanes(); toast(ms.length > 1 ? ms.length + " files added to your files" : "Added to your files");
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  /* open the side view; kind: "hub", "drop" (an empty panel to drop a file in) or "file" with an id */
  function openSide(kind, id) {
    var P = panes(), hit = null;
    if (kind === "hub") hit = P.filter(function (x) { return x.t === "hub"; })[0];
    if (kind === "file" || kind === "note") hit = P.filter(function (x) { return x.t === kind && x.id === id; })[0];
    if (!hit) { hit = { k: uid(), t: kind }; if (id) hit.id = id; P.push(hit); }
    U.sideTab = "split"; setSplit(true);
    var c = $('#split .sp-card[data-k="' + hit.k + '"]'); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  /* a note, canvas, presentation or lesson in a panel. at: the key of the empty panel to fill, or true for a new one */
  function addPane(id, at, fresh) {
    var P = panes(), it = P.filter(function (x) { return x.k === at && x.t === "drop"; })[0] || (P.length === 1 && P[0].t === "drop" ? P[0] : null); if (!it) { it = { k: uid() }; P.push(it); } it.t = "note"; it.id = id; if (fresh) freshPane = it.k;
    U.sideTab = "split"; if (U.split) { saveLayout(); renderPanes(); syncTabs(); } else setSplit(true); var c = $('#split .sp-card[data-k="' + it.k + '"]'); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  var freshPane = "";
  function kindIcon(n) { return n.kind === "deck" ? "present" : n.kind === "canvas" ? "canvas" : n.kind === "lesson" ? "book" : "notes"; }
  function paneNames() { $$("#split .spt-note").forEach(function (c) { var it = panes().filter(function (x) { return x.k === c.getAttribute("data-k"); })[0], n = it && N[it.id], b = $(".sp-tn", c), t = n ? n.title.trim() || "Untitled" : "Not here any more"; if (b.textContent !== t) b.textContent = t; }); }
  function paneLook(f) { try { var r = f.contentDocument.documentElement, a = document.documentElement; ["data-theme", "data-look"].forEach(function (k) { var v = a.getAttribute(k); if (v == null) r.removeAttribute(k); else r.setAttribute(k, v); }); } catch (x) {} }
  function paneGone() { var b = $("#blank"); cur = null; closeDeck(); b.hidden = false; app.classList.add("no-note"); b.innerHTML = '<div class="blank-in"><h2>This note isn\u2019t here any more</h2></div>'; }
  /* what to open beside the note: one of yours, or a new one from a template */
  function panePick(at) {
    var d = el("dialog", "dlg sp-pk"), home = root(), L = Object.keys(N).map(function (k) { return N[k]; }).filter(function (n) { return !n.trashed && !(cur && cur.id === n.id) && !isBlank(n); }).sort(function (a, b) { var x = projOf(a.folder) === home, y = projOf(b.folder) === home; return x !== y ? (x ? -1 : 1) : b.updated - a.updated; });
    d.innerHTML = '<div class="dlg-h"><h3>Open in split view</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b"><label class="srch"><span class="sr">Search</span>' + ic("search") + '<input type="search" placeholder="Search" autocomplete="off"></label><div class="pk-b"></div></div>';
    var q = $("input", d), b = $(".pk-b", d), draw = function () {
      var w = q.value.trim().toLowerCase(), hit = function (t) { return !w || t.toLowerCase().indexOf(w) >= 0; }, T = TPL.filter(function (t) { return hit(t.n + " " + t.d); }), M = L.filter(function (n) { return hit(n.title); }); if (w && !M.length) M = L.filter(function (n) { return noteText(n).toLowerCase().indexOf(w) >= 0; });
      var one = function (t) { return '<button type="button" class="btn" data-t="' + t.id + '">' + ic(t.icon) + "<span>" + esc(t.n) + "</span></button>"; }, start = '<div class="pk-h">New</div><div class="pk-new">' + T.filter(function (t) { return w || t.g === "Start"; }).map(one).join("") + (w ? "" : '<button type="button" class="btn" data-all>' + ic("grid") + "<span>Templates</span></button>") + "</div>";
      if (all && !w) start = '<div class="pk-h">New</div><div class="pk-new">' + T.map(one).join("") + "</div>";
      b.innerHTML = (T.length ? start : "") + (M.length ? '<div class="pk-h">Yours</div><div class="pk-l">' + M.slice(0, 80).map(function (n) { var p = projOf(n.folder), path = [p === home ? "" : projName(p), pathText(n.folder)].filter(Boolean).join(" / "); return '<button type="button" data-n="' + esc(n.id) + '">' + ic(kindIcon(n)) + "<b>" + esc(n.title.trim() || "Untitled") + "</b><small>" + esc(path) + "</small></button>"; }).join("") + "</div>" : T.length ? "" : '<div class="pk-none">Nothing found</div>');
    }, all = false;
    draw(); q.addEventListener("input", draw); q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var f = $(".pk-l button", b) || $(".pk-new button", b); if (f) f.click(); } });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var t = e.target.closest("[data-t]"), n = e.target.closest("[data-n]"); if (e.target.closest("[data-all]")) { all = true; return draw(); }
      if (n) { d.close(); addPane(n.dataset.n, at); } if (t) { d.close(); newNote(t.dataset.t, { side: at }); }
    });
    d.addEventListener("close", function () { d.remove(); }); document.body.appendChild(d); d.showModal(); q.focus();
  }
  function setSplit(on) {
    if (on && !U.split) U.sideTab = "split"; if (bigPanel) bigPanel(); U.split = !!on;
    if (on && !panes().length) panes().push({ k: uid(), t: "drop" });
    saveLayout();
    var pane = $("#split");
    if (on && !pane) {
      pane = el("section", "split"); pane.id = "split"; pane.setAttribute("aria-label", "Split view");
      pane.innerHTML = '<div class="rz rz-split" aria-hidden="true"></div><header class="sp-top"><b>' + ic("split") + 'Split view</b><div class="sp-tabs" role="tablist"><button type="button" role="tab" data-sp="tab-split">' + ic("split") + 'Split view</button><button type="button" role="tab" data-sp="tab-ai">' + ic("spark") + 'AI</button></div><span class="sp"></span>' +
        '<button type="button" class="ib" data-sp="aimenu" aria-label="Chat menu" data-tip="Chat">' + ic("more") + '</button>' +
        '<button type="button" class="ib" data-sp="addtop" aria-label="Add a panel" data-tip="Add a panel">' + ic("plus") + '</button>' +
        '<button type="button" class="ib" data-sp="close" aria-label="Close split view" data-tip="Close">' + ic("x") + '</button></header>' +
        '<div class="sp-body"><div class="sp-pin" hidden></div><div class="rz-pin" hidden aria-hidden="true"></div><div class="sp-scroll"><div class="sp-list"></div><button type="button" class="sp-add" data-sp="add">' + ic("plus") + '<span>Add a panel</span></button></div></div>';
      $("#main").after(pane);
      pane.addEventListener("click", function (e) {
        if (Date.now() - sorted < 250) return; /* the click that ends a drag */
        var hd = e.target.closest(".sp-ch"); if (hd && !e.target.closest("button")) { if (hd.closest(".sp-full")) return; var fb0 = $(".sp-fold", hd); if (fb0) fb0.click(); return; }
        var b = e.target.closest("[data-sp]"); if (!b) return;
        var a = b.getAttribute("data-sp"), card = b.closest(".sp-card"), P = panes(), it = card && P.filter(function (x) { return x.k === card.getAttribute("data-k"); })[0];
        if (a === "tab-split" || a === "tab-ai") return sideTab(a.slice(4)); if (a === "aimenu") return aiChatMenu(b);
        if (a === "close") return app.classList.contains("tab-ai") ? togglePane("ai", false) : setSplit(false);
        if (a === "add" || a === "addtop") return menuAt(b, [
          ["notes", "A note, lesson or template", function () { panePick(true); }],
          ["globe", "Browser", function () { var w = { k: uid(), t: "web" }; P.push(w); saveLayout(); renderPanes(true); setTimeout(function () { var q = $('#split .sp-card[data-k="' + w.k + '"] .sp-url'); if (q) q.focus({ preventScroll: true }); }, 60); }],
          ["file", "A file (drop it in)", function () { P.push({ k: uid(), t: "drop" }); saveLayout(); renderPanes(true); }],
          ["upload", "Upload from this computer", function () { spPick(function (fl) { spSave(fl); }); }],
          ["notes", "Notepad", function () { P.push({ k: uid(), t: "text", text: "" }); saveLayout(); renderPanes(true); setTimeout(function () { var l = $("#split .sp-list"); var ta = l && l.lastElementChild && $("textarea", l.lastElementChild); if (ta) ta.focus(); }, 60); }],
          ["paste", "Paste", function () { spPasteClipboard(); }, MOD + "V"]
        ], a === "addtop" ? { right: true } : { above: true });
        if (!it) return;
        if (a === "fold") { it.c = !it.c; saveLayout(); renderPanes(); var ff = $("iframe.sp-frame", card); if (!it.c && ff && ff._go) setTimeout(ff._go, 60); return; }
        if (a === "more") return menuAt(b, spMenu(it, card), { right: true });
        if (a === "small") return bigPanel && bigPanel(); if (a === "pin") return spPin(it, false);
        if (a === "x") { if (it.p) return; P.splice(P.indexOf(it), 1); saveLayout(); if (!P.length) setSplit(false); else renderPanes(); }
        if (a === "pick") return panePick(it.k); if (a === "up") spPick(function (fl) { spSave(fl, it); });
        if (a === "choose") {
          var fl = Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return !f.trashed && !f.att; }).sort(function (x, y) { return (y.updated || 0) - (x.updated || 0); }).slice(0, 14);
          if (!fl.length) return toast("No files yet. Drop one in, or upload it.");
          menuAt(b, ["Your files"].concat(fl.map(function (f) { return [null, f.name, function () { it.t = "file"; it.id = f.id; saveLayout(); renderPanes(); }]; })));
        }
      });
      /* drop files: on an empty panel it fills that panel, anywhere else it adds a new one */
      var over = function (e) { var dt = e.dataTransfer; if (!dt || !(dt.types.indexOf("Files") >= 0 || dt.types.indexOf("text/x-node") >= 0)) return; e.preventDefault(); dt.dropEffect = "copy"; pane.classList.add("sp-over"); var c = e.target.closest(".sp-drop"); $$(".sp-drop.on", pane).forEach(function (x) { if (x !== c) x.classList.remove("on"); }); if (c) c.classList.add("on"); };
      pane.addEventListener("dragover", over); pane.addEventListener("dragenter", over);
      pane.addEventListener("dragleave", function (e) { if (!pane.contains(e.relatedTarget)) { pane.classList.remove("sp-over"); $$(".sp-drop.on", pane).forEach(function (x) { x.classList.remove("on"); }); } });
      pane.addEventListener("drop", function (e) {
        var dt = e.dataTransfer; if (!dt) return;
        pane.classList.remove("sp-over"); $$(".sp-drop.on", pane).forEach(function (x) { x.classList.remove("on"); });
        var card = e.target.closest(".sp-card"), P = panes(), slot = card && P.filter(function (x) { return x.k === card.getAttribute("data-k") && x.t === "drop"; })[0];
        var node = null; try { node = JSON.parse(dt.getData("text/x-node") || "null"); } catch (x) {}
        if (node || (dt.files && dt.files.length)) { e.preventDefault(); e.stopPropagation(); }
        if (node && node.k === "file" && FILES[node.id]) { if (slot) { slot.t = "file"; slot.id = node.id; } else P.push({ k: uid(), t: "file", id: node.id }); saveLayout(); renderPanes(true); return; }
        if (node && node.k === "note" && N[node.id]) return cur && cur.id === node.id ? toast("This note is already open on the left") : addPane(node.id, slot ? slot.k : true); if (node) return toast("Drop a note or a file here.");
        if (dt.files && dt.files.length) spSave(dt.files, slot);
      });
      $(".rz-split", pane).addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        e.preventDefault(); var rz = e.currentTarget; rz.setPointerCapture(e.pointerId); document.body.classList.add("resizing"); pane.classList.add("sp-drag");
        var right = pane.getBoundingClientRect().right, w0 = pane.offsetWidth, mainMin = 380;
        var maxW = function () { return Math.max(320, right - ($("#main").getBoundingClientRect().left) - mainMin); };
        var done = false;
        var mv = function (ev) {
          if (done) return;
          var w = right - ev.clientX;
          if (w < 240) { done = true; app.style.setProperty("--split-w", w0 + "px"); U.splitW = w0; up(); holdNoSelect(); setSplit(false); return; }
          rz.classList.toggle("fold", w < 300);
          w = clamp(w, 320, maxW()); app.style.setProperty("--split-w", w + "px"); U.splitW = w;
        };
        var up = function () { rz.removeEventListener("pointermove", mv); rz.removeEventListener("pointerup", up); rz.removeEventListener("pointercancel", up); rz.classList.remove("fold"); document.body.classList.remove("resizing"); pane.classList.remove("sp-drag"); saveLayout(); };
        rz.addEventListener("pointermove", mv); rz.addEventListener("pointerup", up); rz.addEventListener("pointercancel", up);
      });
      pane.addEventListener("pointerdown", spSort); pane.addEventListener("pointerdown", spTall); pane.addEventListener("dblclick", function (e) { var c = e.target.closest(".rz-card"), it = c && spOf(c); if (!it) return; delete it.h; saveLayout(); spHeight(c.parentNode, it); });
      /* the pinned panel: drag the bar under it to make it taller or shorter, double-click for half */
      $(".rz-pin", pane).addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return; e.preventDefault(); var rz = e.currentTarget, body = $(".sp-body", pane), box = $(".sp-pin", pane); rz.setPointerCapture(e.pointerId); document.body.classList.add("resizing-y"); pane.classList.add("sp-drag"); rz.classList.add("on");
        var dy = e.clientY - box.getBoundingClientRect().bottom, mv = function (ev) { var r = body.getBoundingClientRect(); U.pinH = Math.round(clamp((ev.clientY - dy - r.top) / r.height * 100, Math.min(60, 130 / r.height * 100), 100 - Math.min(40, 90 / r.height * 100)) * 10) / 10; box.style.flexBasis = U.pinH + "%"; };
        var up = function () { rz.removeEventListener("pointermove", mv); rz.removeEventListener("pointerup", up); rz.removeEventListener("pointercancel", up); document.body.classList.remove("resizing-y"); pane.classList.remove("sp-drag"); rz.classList.remove("on"); saveLayout(); }; rz.addEventListener("pointermove", mv); rz.addEventListener("pointerup", up); rz.addEventListener("pointercancel", up);
      });
      $(".rz-pin", pane).addEventListener("dblclick", function () { delete U.pinH; $(".sp-pin", pane).style.flexBasis = "50%"; saveLayout(); });
      $(".rz-split", pane).addEventListener("dblclick", function () { U.splitW = 0; app.style.removeProperty("--split-w"); saveLayout(); });
    }
    if (U.splitW) app.style.setProperty("--split-w", U.splitW + "px");
    if (pane) { pane.hidden = !on; if (on) renderPanes(); }
    app.classList.toggle("split-on", !!on); syncTabs();
  }
  /* drag a panel by its title to put the panels in another order. They fold while you drag, so a long one is easy to move past; Esc leaves the order as it was */
  var sorted = 0;
  function spSort(e) {
    var hd = e.target.closest(".sp-list .sp-ch"); if (!hd || bigPanel || e.button || e.pointerType === "touch" || e.target.closest("button")) return;
    var pane = $("#split"), list = $(".sp-list", pane), card = hd.parentNode, y0 = e.clientY, rows = null, from = 0, to = 0, step = 0, base = 0, go = false;
    var begin = function () {
      go = true; pane.classList.add("sp-sort", "sp-drag"); document.body.classList.add("sorting"); card.classList.add("lift"); rows = $$(".sp-card", list); from = to = rows.indexOf(card); var a = card.getBoundingClientRect(), b = (rows[from + 1] || rows[from - 1] || card).getBoundingClientRect(); step = rows.length > 1 ? Math.abs(b.top - a.top) : a.height; base = a.top + a.height / 2;
    };
    var mv = function (ev) {
      if (!go) { if (Math.abs(ev.clientY - y0) < 6) return; if ($$(".sp-card", list).length < 2) return end(); begin(); } ev.preventDefault();
      var lo = -from * step, hi = (rows.length - 1 - from) * step, d = clamp(ev.clientY - base, lo - 14, hi + 14); to = clamp(from + Math.round(d / step), 0, rows.length - 1); card.style.transform = "translateY(" + d + "px)";
      rows.forEach(function (c, i) { if (c !== card) c.style.transform = i > from && i <= to ? "translateY(" + -step + "px)" : i < from && i >= to ? "translateY(" + step + "px)" : ""; });
    };
    var end = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", end); removeEventListener("keydown", key, true); if (!go) return; pane.classList.remove("sp-sort", "sp-drag"); document.body.classList.remove("sorting"); card.classList.remove("lift"); rows.forEach(function (c) { c.style.transform = ""; }); };
    var up = function () { var did = go; end(); if (!did) return; sorted = Date.now(); spPlace(card.getAttribute("data-k"), to); };
    var key = function (ev) { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); end(); } };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", end); addEventListener("keydown", key, true);
  }
  function spPlace(k, to) { if (bigPanel) bigPanel(); var P = panes(), pin = P.filter(function (x) { return x.p; }), L = P.filter(function (x) { return !x.p; }), it = L.filter(function (x) { return x.k === k; })[0]; if (!it || L.indexOf(it) === to) return; L.splice(L.indexOf(it), 1); L.splice(to, 0, it); [].splice.apply(P, [0, P.length].concat(pin, L)); saveLayout(); renderPanes(); var c = $('#split .sp-card[data-k="' + k + '"]'); if (c) c.scrollIntoView({ block: "nearest" }); }
  /* a panel, large in the middle with the rest faded. It stays where it is in the page (only its style changes), so a site or a PDF doesn't load again */
  var bigPanel = null;
  function spFull(card, it) {
    if (bigPanel) bigPanel(); if (it.c) { it.c = false; saveLayout(); renderPanes(); } var pane = $("#split"), sc = $(".sp-scroll", pane), y = sc.scrollTop, bd = el("div", "sp-fade"); pane.appendChild(bd); card.classList.add("sp-full"); card.setAttribute("role", "dialog"); hideBubble();
    var key = function (e) { if (e.key !== "Escape" || pops.length) return; e.preventDefault(); e.stopPropagation(); shut(); };
    var shut = function () { bigPanel = null; bd.remove(); card.classList.remove("sp-full"); card.removeAttribute("role"); document.removeEventListener("keydown", key, true); sc.scrollTop = y; };
    bd.addEventListener("click", shut); document.addEventListener("keydown", key, true); bigPanel = shut; var f = $('[data-sp="small"]', card); if (f) f.focus({ preventScroll: true });
  }
  function spOf(x) { var k = x.closest(".sp-card").getAttribute("data-k"); return panes().filter(function (p) { return p.k === k; })[0]; }
  /* how tall a panel is: its own size until you drag the edge under it; a double-click there gives that back */
  function spHeight(card, it) { var b = $(".sp-cb", card); card.classList.toggle("sp-sized", !!it.h); b.style.height = it.h ? it.h + "px" : ""; b.style.minHeight = it.h ? "0" : ""; if (!it.h && card._fit) card._fit(); }
  function spTall(e) {
    var rz = e.target.closest(".rz-card"); if (!rz || e.button) return; e.preventDefault(); e.stopPropagation(); var pane = $("#split"), sc = $(".sp-scroll", pane), card = rz.parentNode, it = spOf(rz), y0 = e.clientY, s0 = sc.scrollTop, h0 = $(".sp-cb", card).offsetHeight; if (!it) return;
    rz.setPointerCapture(e.pointerId); pane.classList.add("sp-drag", "sp-tall"); document.body.classList.add("resizing-y"); rz.classList.add("on"); var y = y0, roll = 0;
    var set = function () { var h = Math.round(clamp(h0 + y - y0 + sc.scrollTop - s0, 90, 3000)); if (h !== h0 || it.h) { it.h = h; spHeight(card, it); } }, mv = function (ev) { y = ev.clientY; set(); };
    /* held at the bottom of the window, it keeps growing */
    roll = setInterval(function () { var b = sc.getBoundingClientRect().bottom; if (y > b - 26 && y !== y0) { it.h = (it.h || h0) + 10; spHeight(card, it); sc.scrollTop += 10; } }, 16);
    var up = function () { clearInterval(roll); rz.removeEventListener("pointermove", mv); rz.removeEventListener("pointerup", up); rz.removeEventListener("pointercancel", up); pane.classList.remove("sp-drag", "sp-tall"); document.body.classList.remove("resizing-y"); rz.classList.remove("on"); saveLayout(); }; rz.addEventListener("pointermove", mv); rz.addEventListener("pointerup", up); rz.addEventListener("pointercancel", up);
  }
  /* the ... of a panel */
  function spMenu(it, card) {
    var pin = [it.p ? "x" : "pin", it.p ? "Unpin" : "Pin to the top", function () { spPin(it, !it.p); }], fr = $("iframe", card), L = panes().filter(function (x) { return !x.p; }), at = L.indexOf(it), full = card.classList.contains("sp-full") ? ["expand", "Leave full screen", function () { if (bigPanel) bigPanel(); }] : ["expand", "Full screen", function () { spFull(card, it); }];
    pin = [pin]; if (at > 0) pin.push(["up", "Move up", function () { spPlace(it.k, at - 1); }]); if (at >= 0 && at < L.length - 1) pin.push(["down", "Move down", function () { spPlace(it.k, at + 1); }]);
    if (it.t === "file") return pin.concat([null, full, ["folderOpen", "Show in files", function () { revealFile(it.id); }]]);
    if (it.t === "note") return pin.concat([null, full, ["notes", "Open on the left", function () { var id = it.id, P = panes(); if (card._kill) { card._kill(); card._kill = null; } P.splice(P.indexOf(it), 1); saveLayout(); renderPanes(); loadAll(); if (N[id]) openNote(id); if (!P.length) setSplit(false); }]]);
    if (it.t === "hub") return pin.concat([null, full, ["reload", "All lessons", function () { it.url = ""; fr.src = "lessons"; }], ["ext", "Open in a new tab", function () { var u = "lessons"; try { u = fr.contentWindow.location.href; } catch (x) {} window.open(u, "_blank", "noopener"); }]]);
    if (it.t === "web") return pin.concat([null, full, ["plus", "New tab", function () { card._newTab(); }], ["history", "History", function () { card._hist(); }], ["search", "Search suggestions", function () { return NoteWeb.hints(!NoteWeb.hints()); }, "", NoteWeb.hints()]], it.url ? [["grid", "Start page", function () { card._home(); }], ["ext", "Open in a new tab", function () { window.open(it.url, "_blank", "noopener"); }], ["copy", "Copy the link", function () { if (navigator.clipboard) navigator.clipboard.writeText(it.url).then(function () { toast("Copied"); }); }]] : []);
    return pin.concat([null, full, ["copy", "Copy the text", function () { if (navigator.clipboard) navigator.clipboard.writeText(it.text || "").then(function () { toast("Copied"); }); }],
      ["notes", "Save as a note", function () { var body = String(it.text || ""); if (newNote("blank")) setTimeout(function () { if (!cur) return; var lines = body.split("\n"); $("#title").value = (it.name || lines[0] || "Pasted text").slice(0, 80); $("#title").dispatchEvent(new Event("input", { bubbles: true })); ed.innerHTML = body.split(/\n{2,}/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("") || "<p><br></p>"; onEdit(); toast("Saved as a note"); }, 80); }]]);
  }
  /* one panel can be pinned: it stays on top (half the height, or as tall as you drag it), can fold but not close, and the rest scrolls under it */
  function spPin(it, on) { if (bigPanel) bigPanel(); panes().forEach(function (x) { delete x.p; }); if (on) { it.p = 1; it.c = false; } saveLayout(); renderPanes(); }
  /* moving a frame in the page makes it load again; newer browsers can move it without that */
  function spMove(box, card, ref) { if (card.isConnected && box.moveBefore) try { box.moveBefore(card, ref); return; } catch (x) {} box.insertBefore(card, ref); }

  /* ---------- a small browser in a panel. Some sites refuse to be shown inside another page: the server looks at that first (api/frame) */
  var WEB = [["https://www.google.com/webhp?igu=1", "Google"], ["https://en.wikipedia.org/wiki/Main_Page", "Wikipedia"], ["https://www.desmos.com/calculator", "Desmos"], ["https://www.geogebra.org/calculator", "GeoGebra"], ["https://excalidraw.com/", "Excalidraw"], ["https://docs.python.org/3/", "Python docs"]];
  function webAddr(t) {
    t = String(t || "").trim(); if (!t) return ""; if (/^(https?:\/\/)?(www\.)?google\.com\/?$/i.test(t)) return WEB[0][0]; if (/^https?:\/\//i.test(t)) { try { return new URL(t).href; } catch (x) { return ""; } }
    if (/^(localhost|127\.0\.0\.1)(:\d+)?([\/?#]|$)/i.test(t)) return "http://" + t; if (!/\s/.test(t) && /^[^\s\/?#@]+\.[a-z\u0080-\uffff]{2,}(:\d+)?([\/?#]|$)/i.test(t)) { try { return new URL("https://" + t).href; } catch (x) {} }
    return webFind(t);
  }
  function webFind(q) { return "https://www.google.com/search?igu=1&q=" + encodeURIComponent(q); }
  function webSays(u) { try { var x = new URL(u), q = /(^|\.)google\./.test(x.hostname) && x.searchParams.get("q"); return { q: q || "", bar: q || (/igu=1/.test(x.search) ? "" : x.host.replace(/^www\./, "") + (x.pathname === "/" ? "" : x.pathname) + x.search), name: q || x.hostname.replace(/^www\./, "") }; } catch (e) { return { q: "", bar: "", name: "Browser" }; } }
  /* the browser: tabs, each with its own page, history and size. it.tabs = [{ url, z }], it.at = the one in front (its url and size are also it.url, it.z) */
  function webPanel(card, it) {
    var bar = $(".sp-url", card), wrap = $(".sp-page", card), nm = $(".sp-tn", card), bk = $('[data-web="back"]', card), ZS = [30, 40, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200], strip = el("div", "sp-tabs"), T = [], at = 0;
    strip.setAttribute("role", "tablist"); $(".sp-nav", card).before(strip);
    var keep = function () { var a = T[at]; it.tabs = T.map(function (t) { return t.d; }); it.at = at; it.url = a ? a.d.url : ""; it.z = a ? a.d.z : undefined; saveLayout(); };
    /* a smaller page also gets more room, so a site can show its wide layout in a narrow panel */
    var scale = function () { var t = T[at], z = (t.d.z || 100) / 100, f = $("iframe", t.box); $(".sp-zoom .z", card).textContent = Math.round(z * 100) + "%"; $(".sp-zoom", card).hidden = !t.d.url; if (f) { f.style.width = f.style.height = 100 / z + "%"; f.style.transform = z === 1 ? "" : "scale(" + z + ")"; } };
    var zoom = function (d) { var t = T[at], z = t.d.z || 100, n = d ? ZS.filter(function (x) { return d > 0 ? x > z : x < z; }) : [100]; if (!n.length) return; t.d.z = d < 0 ? n[n.length - 1] : n[0]; if (t.d.z === 100) delete t.d.z; scale(); keep(); };
    var name = function (t) { return t.d.url ? webSays(t.d.url).name : t.hist ? "History" : "New tab"; };
    var tabs = function () { var h = T.map(function (t, i) { return '<div class="sp-tb' + (i === at ? " on" : "") + (t.busy ? " busy" : "") + '" role="tab" tabindex="0" aria-selected="' + (i === at) + '" data-tab="' + i + '" data-tip="' + esc(name(t)) + '"><span>' + esc(name(t)) + '</span><button type="button" data-shut="' + i + '" aria-label="Close this tab">' + ic("x") + "</button></div>"; }).join("") + '<button type="button" class="ib" data-web="new" aria-label="New tab" data-tip="New tab">' + ic("plus") + "</button>"; if (h !== strip._h) strip.innerHTML = strip._h = h; /* the same strip stays: a click that takes the focus off the address must still land */ };
    var head = function () { var t = T[at]; if (!t) return; if (document.activeElement !== bar) bar.value = webSays(t.d.url).bar; nm.textContent = T.length > 1 || !t.d.url ? "Browser" : name(t); bk.disabled = !t.past.length && t.loads < 2 && !t.hist; card.classList.toggle("sp-busy", t.busy); scale(); tabs(); };
    var front = function (i) { at = clamp(i, 0, T.length - 1); T.forEach(function (t, k) { t.box.hidden = k !== at; }); if (!T[at].fresh) { T[at].fresh = true; T[at].go(T[at].d.url || "", true); } head(); keep(); };
    var open = function (u, z) {
      var t = { d: { url: u || "", z: z }, past: [], loads: 0, busy: false, fresh: false, box: el("div", "sp-one") }, box = t.box, turn = 0; box.hidden = true; wrap.appendChild(box); T.push(t);
      var paint = function () { if (T[at] === t) head(); else tabs(); };
      var say = function (h, b, u) { box.innerHTML = '<div class="sp-say">' + ic("globe") + "<b>" + esc(h) + "</b><span>" + esc(b) + "</span>" + (u ? '<button type="button" class="btn primary" data-web="out">Open in a new tab</button>' : "") + "</div>"; };
      var show = function (src) { var f = document.createElement("iframe"); f.className = "sp-frame"; f.title = "Web page"; f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-presentation"); f.allow = "fullscreen; clipboard-write; encrypted-media; picture-in-picture"; f.src = src; t.loads = 0; f.addEventListener("load", function () { t.loads++; t.busy = false; paint(); }); box.replaceChildren(f); paint(); };
      t.go = function (u, back) {
        var my = ++turn, log = !back || t.log; t.log = t.hist = false; if (u === "history") { if (t.d.url) t.past.push(t.d.url); t.hist = true; t.d.url = ""; t.loads = 0; t.busy = false; NoteWeb.page(box, { ic: ic, esc: esc, says: webSays, toast: toast, menu: menuAt }); keep(); return paint(); }
        if (!u) { t.d.url = ""; t.loads = 0; t.busy = false; box.innerHTML = '<div class="sp-home">' + WEB.map(function (w) { return '<button type="button" data-url="' + esc(w[0]) + '"><i>' + esc(w[1][0]) + "</i><span>" + esc(w[1]) + "</span></button>"; }).join("") + "</div>"; keep(); return paint(); }
        var x = new URL(u), local = /^(localhost|127\.0\.0\.1)$/.test(x.hostname); if (x.host === location.host) { if (T.length > 1) return show(u); it.t = "hub"; it.url = x.pathname.replace(/^\//, "") + x.search; delete it.tabs; saveLayout(); return renderPanes(); }
        if (x.protocol === "http:" && !local && location.protocol === "https:") { x.protocol = "https:"; u = x.href; } if (!back && t.d.url && t.d.url !== u) t.past.push(t.d.url); t.d.url = u; t.loads = 0; t.busy = true; keep(); paint(); if (log && x.host !== location.host) NoteWeb.visit(u);
        var yt = window.HubPlayer && HubPlayer.yt(u); if (yt) return show("https://www.youtube-nocookie.com/embed/" + encodeURIComponent(yt.id) + (yt.t ? "?start=" + parseInt(yt.t, 10) : "")); if (local) return show(u);
        box.replaceChildren(); fetch("/api/frame", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: u }) }).then(function (r) { return r.ok ? r.json() : { ok: true }; }, function () { return navigator.onLine ? { ok: true } : { ok: false, why: "off" }; }).then(function (r) {
          if (my !== turn) return; if (r.ok) return show(u); t.busy = false; paint(); if (r.why === "off") say("You\u2019re offline", "Pages need the internet."); else if (r.why === "missing") say("That address can\u2019t be found", "Check the spelling."); else say(webSays(u).name + " can\u2019t be shown here", "The site doesn\u2019t allow being opened inside other pages.", 1);
        });
      };
      return T.length - 1;
    };
    var shut = function (i) { var t = T.splice(i, 1)[0]; t.box.remove(); if (!T.length) open(""); front(i < at ? at - 1 : Math.min(at, T.length - 1)); }, fresh = function (u) { if (T.length >= 12) return toast("That's a lot of tabs. Close one first."); var n = open(u || ""); T[n].log = !!u; front(n); if (!u) bar.focus({ preventScroll: true }); };
    card.addEventListener("click", function (e) {
      var x = e.target.closest("[data-shut]"), g = e.target.closest("[data-tab]"), t = e.target.closest("[data-url]"), b = e.target.closest("[data-web]"), c = T[at]; if (x) return shut(+x.getAttribute("data-shut")); if (g) return front(+g.getAttribute("data-tab")); if (t) return e.metaKey || e.ctrlKey ? fresh(t.getAttribute("data-url")) : c.go(t.getAttribute("data-url")); if (!b) return;
      var w = b.getAttribute("data-web"); if (w === "new") fresh(); if (w === "back") { if (c.hist) return c.go(c.past.pop() || "", true); if (c.loads > 1) c.go(c.d.url, true); else c.go(c.past.pop() || "", true); } if (w === "again") c.go(c.hist ? "history" : c.d.url, true); if (w === "out-") zoom(-1); if (w === "in+") zoom(1); if (w === "z1") zoom(0); if (w === "out") window.open(c.d.url, "_blank", "noopener");
    });
    strip.addEventListener("auxclick", function (e) { var g = e.target.closest("[data-tab]"); if (g && e.button === 1) { e.preventDefault(); shut(+g.getAttribute("data-tab")); } });
    strip.addEventListener("keydown", function (e) { var g = e.target.closest("[data-tab]"); if (!g || e.target !== g) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); front(+g.getAttribute("data-tab")); } if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); front(at + (e.key === "ArrowRight" ? 1 : -1)); var n = $('[data-tab="' + at + '"]', strip); if (n) n.focus(); } if (e.key === "Delete") { e.preventDefault(); shut(+g.getAttribute("data-tab")); } });
    NoteWeb.box(bar, $(".sp-nav", card), {
      ic: ic, esc: esc, addr: webAddr, find: webFind, says: webSays, sites: WEB, now: function () { return webSays(T[at].d.url).bar; }, tabs: function () { return T.map(function (t, i) { return { i: i, url: t.d.url, name: name(t) }; }).filter(function (x) { return x.i !== at; }); },
      go: function (u, more) { if (more) fresh(u); else T[at].go(u); }, front: front, reset: function (sel) { bar.value = webSays(T[at].d.url).bar; if (sel) bar.select(); else head(); }
    });
    card._home = function () { var c = T[at]; if (c.d.url) c.past.push(c.d.url); c.go(""); }; card._newTab = fresh; card._hist = function () { T[at].go("history"); };
    var had = Array.isArray(it.tabs) ? it.tabs.filter(function (x) { return x && typeof x.url === "string"; }).slice(0, 12) : []; if (!had.length) had = [{ url: it.url || "", z: it.z }];
    had.forEach(function (x) { open(/^https?:/.test(x.url) ? x.url : "", x.z); }); front(+it.at || 0);
  }
  /* draw the panels, keeping the ones already there (a Spacebar page keeps its place) */
  function renderPanes(scrollEnd) {
    var pane = $("#split"); if (!pane) return;
    var list = $(".sp-list", pane), pinBox = $(".sp-pin", pane), P = panes(), keep = {}, at = 0;
    $$(".sp-card", pane).forEach(function (c) { if (!P.some(function (x) { return x.k === c.getAttribute("data-k"); })) { if (c._kill) c._kill(); c.remove(); } });
    P.forEach(function (it) {
      if (it.t === "file" && !FILES[it.id]) { if (!filesReady) return; it.t = "drop"; delete it.id; delete it.p; saveLayout(); }
      var sig = it.t + ":" + (it.id || ""), card = $('.sp-card[data-k="' + it.k + '"]', pane);
      if (card && card.getAttribute("data-sig") !== sig) { if (card._kill) card._kill(); card.remove(); card = null; }
      if (!card) {
        card = el("div", "sp-card spt-" + it.t); card.setAttribute("data-k", it.k); card.setAttribute("data-sig", sig);
        var tools = (it.t === "drop" ? "" : '<button type="button" class="ib" data-sp="more" aria-label="Panel menu" aria-haspopup="menu">' + ic("more") + "</button>") + '<button type="button" class="ib sp-unpin" data-sp="pin" aria-label="Unpin" data-tip="Unpin">' + ic("pin") + '</button><button type="button" class="ib sp-small" data-sp="small" aria-label="Close full screen" data-tip="Close full screen">' + ic("x") + '</button><button type="button" class="ib" data-sp="x" aria-label="Close this panel" data-tip="Close">' + ic("x") + "</button>";
        var chev = '<button type="button" class="ib sp-fold" data-sp="fold" aria-label="Collapse or expand" data-tip="Collapse">' + ic("chev") + "</button>";
        if (it.t === "hub") {
          card.innerHTML = '<div class="sp-ch">' + chev + ic("split") + '<b>Lessons</b><span class="sp"></span>' + tools + '</div><div class="sp-cb"><iframe class="sp-frame" title="Lessons" src="' + esc(it.url || "lessons") + '"></iframe></div>';
          (function (it, fr) {
            var t0 = 0, note = function () { try { if (!fr.offsetHeight) return; var w = fr.contentWindow, l = w.location; if (!/^https?:$/.test(l.protocol)) return; var u = l.pathname.replace(/^\//, "") + l.search, y = Math.round(w.scrollY); if (it.url === u && it.y === y) return; it.url = u; it.y = y; saveLayout(); } catch (x) {} };
            var soon = function () { clearTimeout(t0); t0 = setTimeout(note, 400); };
            fr.addEventListener("load", function () {
              try {
                var w = fr.contentWindow, loc = w.location, u = loc.pathname.replace(/^\//, "") + loc.search;
                if (/\/notes(\.html)?$/.test(loc.pathname)) { var to = new URLSearchParams(loc.search).get("note"); if (to && N[to]) { it.t = "note"; it.id = to; delete it.url; delete it.y; saveLayout(); return renderPanes(); } fr.src = "lessons"; toast("Your notes are already open here"); return; }
                /* back where you were: the page gets taller while pictures and formulas load, so keep at it for a moment, unless you scroll */
                var y = it.url === u ? it.y || 0 : 0, tries = 0, mine = false, go = function () { if (mine || !y || !fr.isConnected || !fr.offsetHeight) return; w.scrollTo({ top: y, behavior: "instant" }); if (Math.abs(w.scrollY - y) > 4 || tries < 6) { if (tries++ < 30) return setTimeout(go, 200); } w.addEventListener("scroll", soon, { passive: true }); };
                fr._go = function () { y = it.url === u ? it.y || 0 : 0; mine = false; tries = 0; go(); }; /* a folded panel is opened again */
                ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (n) { w.addEventListener(n, function () { if (!mine) { mine = true; w.addEventListener("scroll", soon, { passive: true }); soon(); } }, { passive: true }); });
                w.addEventListener("pagehide", note); if (y && !loc.hash) go(); else { it.url = u; it.y = 0; saveLayout(); w.addEventListener("scroll", soon, { passive: true }); }
              } catch (x) {}
            });
          })(it, $("iframe", card));
        } else if (it.t === "note") {
          var nn = N[it.id]; card.innerHTML = '<div class="sp-ch">' + chev + ic(nn ? kindIcon(nn) : "notes") + '<b class="sp-tn"></b><span class="sp"></span>' + tools + '</div><div class="sp-cb"><iframe class="sp-frame" aria-label="Note" allow="fullscreen; clipboard-write; clipboard-read; microphone" src="notes?pane=' + encodeURIComponent(it.id) + (freshPane === it.k ? "&fresh=1" : "") + '"></iframe></div>'; if (freshPane === it.k) freshPane = "";
          (function (f) { f.addEventListener("load", function () { paneLook(f); }); card._kill = function () { try { f.contentWindow.StudyHubNotes.flush(); } catch (x) {} }; })($("iframe", card));
        } else if (it.t === "file") {
          var m = FILES[it.id], K = fileKind(m.name, m.type);
          card.classList.add("sp-k-" + K);
          card.innerHTML = '<div class="sp-ch">' + chev + fileIcon(K, "fi") + "<b>" + esc(m.name) + '</b><span class="sp"></span>' + tools + '</div><div class="sp-cb"></div>';
          card._kill = renderFile($(".sp-cb", card), m, false);
        } else if (it.t === "web") {
          card.innerHTML = '<div class="sp-ch">' + chev + ic("globe") + '<b class="sp-tn">Browser</b><span class="sp"></span>' + tools + '</div><div class="sp-cb"><div class="sp-nav"><button type="button" class="ib" data-web="back" aria-label="Back" data-tip="Back">' + ic("left") + '</button><button type="button" class="ib" data-web="again" aria-label="Reload" data-tip="Reload">' + ic("reload") + '</button><input class="sp-url ta-plain" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search or type an address" aria-label="Search or type an address"><span class="sp-zoom" role="group" aria-label="Size of the page"><button type="button" data-web="out-" aria-label="Smaller" data-tip="Smaller">\u2212</button><button type="button" class="z" data-web="z1" data-tip="Back to 100%"></button><button type="button" data-web="in+" aria-label="Bigger" data-tip="Bigger">+</button></span></div><div class="sp-page"></div></div>';
          webPanel(card, it);
        } else if (it.t === "text") {
          card.innerHTML = '<div class="sp-ch">' + chev + ic("notes") + '<b class="sp-tn"></b><span class="sp"></span>' +
            tools + '</div>' +
            '<div class="sp-cb"><textarea class="sp-pad ta-plain" spellcheck="true" placeholder="Type or paste anything here. It stays in this panel." aria-label="Notepad"></textarea></div>';
          (function (it, ta, tn) {
            var name = function () { var l = String(it.text || "").split("\n").filter(function (x) { return x.trim(); })[0] || ""; tn.textContent = it.name || (l ? l.trim().slice(0, 48) : "Notepad"); };
            var fit = function () { ta.style.height = "auto"; ta.style.height = Math.max(220, Math.min(ta.scrollHeight + 4, innerHeight * 0.7)) + "px"; };
            var later = debounce(function () { saveLayout(); }, 500);
            ta.value = it.text || ""; name(); requestAnimationFrame(fit); ta.closest(".sp-card")._fit = fit;
            ta.addEventListener("input", function () { it.text = ta.value; name(); fit(); later(); });
          })(it, $("textarea", card), $(".sp-tn", card));
        } else {
          card.innerHTML = '<div class="sp-ch">' + chev + ic("file") + '<b>Empty panel</b><span class="sp"></span>' + tools + '</div><div class="sp-cb"><div class="sp-drop" data-sp="up">' + ic("upload") + "<b>" + (matchMedia("(hover:none)").matches ? "Choose a file" : "Drop a file here") + "</b><span>PDF, pictures, slides, Word, spreadsheets, code and more</span><button type=\"button\" class=\"btn\" data-sp=\"pick\">Open a note, lesson or template</button></div></div>";
        }
      }
      if (!$(".rz-card", card)) card.appendChild(el("div", "rz-card")); spHeight(card, it);
      card.classList.toggle("sp-shut", !!it.c); var fb = $(".sp-fold", card); if (fb) fb.setAttribute("aria-expanded", it.c ? "false" : "true");
      /* a frame that is moved in the page loads again from its first address: leave a panel alone when it's already in its place */
      if (it.p) { if (card.parentNode !== pinBox) spMove(pinBox, card, null); } else { if (list.children[at] !== card) spMove(list, card, list.children[at] || null); at++; } keep[it.k] = 1;
    });
    paneNames(); if (bigPanel && !$(".sp-full", pane)) bigPanel();
    var pinned = P.filter(function (x) { return x.p; })[0]; pinBox.hidden = !pinned; pinBox.classList.toggle("shut", !!(pinned && pinned.c)); $(".rz-pin", pane).hidden = !pinned || !!pinned.c; pinBox.style.flexBasis = (U.pinH || 50) + "%";
    $$(".sp-card", pane).forEach(function (c) { if (!keep[c.getAttribute("data-k")]) { if (c._kill) c._kill(); c.remove(); } });
    if (scrollEnd) { var last = list.lastElementChild; if (last) last.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  var filesReady = false;
  /* paste into split view: files and pictures become file panels, text opens in a notepad panel.
     It counts as pasting "into split view" after a click in it (not in a text box or a page inside it) */
  var spHot = false;
  document.addEventListener("pointerdown", function (e) { var sp = $("#split"); spHot = !!(sp && !sp.hidden && sp.contains(e.target) && !e.target.closest("textarea,input,iframe,[contenteditable=true]")); }, true);
  function spAddText(text, name) {
    text = String(text || ""); if (!text.trim()) return;
    var P = panes(), slot = P.filter(function (x) { return x.t === "drop"; })[0];
    if (slot) { slot.t = "text"; slot.text = text; if (name) slot.name = name; } else P.push({ k: uid(), t: "text", text: text, name: name || undefined });
    if (!U.split) setSplit(true); else { saveLayout(); renderPanes(!slot); }
    toast("Pasted into a notepad panel");
  }
  function spAddFiles(files) {
    var P = panes(), slot = P.filter(function (x) { return x.t === "drop"; })[0];
    if (!U.split) setSplit(true);
    spSave(files, slot);
  }
  function spPasteClipboard() {
    if (!navigator.clipboard) return toast("Click in split view, then press " + MOD + "V");
    if (navigator.clipboard.read) navigator.clipboard.read().then(function (items) {
      var files = [], texts = [];
      return Promise.all(items.map(function (it) {
        var img = it.types.filter(function (t) { return /^image\/|^application\/pdf/.test(t); })[0];
        if (img) return it.getType(img).then(function (b) { files.push(new File([b], "pasted-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + "." + (img.split("/")[1] || "bin").replace("jpeg", "jpg"), { type: img })); });
        if (it.types.indexOf("text/plain") >= 0) return it.getType("text/plain").then(function (b) { return b.text(); }).then(function (t) { texts.push(t); });
      })).then(function () { if (files.length) spAddFiles(files); else if (texts.join("").trim()) spAddText(texts.join("\n")); else toast("Nothing to paste"); });
    }).catch(function () { toast("Click in split view, then press " + MOD + "V"); });
    else navigator.clipboard.readText().then(function (t) { spAddText(t); }).catch(function () { toast("Click in split view, then press " + MOD + "V"); });
  }
  document.addEventListener("paste", function (e) {
    var sp = $("#split"); if (!sp || sp.hidden) return;
    var t = e.target, inside = sp.contains(t) || (spHot && (t === document.body || t === document.documentElement || sp.contains(document.activeElement) || document.activeElement === document.body));
    if (!inside || (t.closest && t.closest("textarea,input,[contenteditable=true]"))) return;
    var cd = e.clipboardData; if (!cd) return;
    var files = [].slice.call(cd.files || []);
    if (files.length) { e.preventDefault(); e.stopPropagation(); spAddFiles(files); return; }
    var text = cd.getData("text/plain"); if (!text || !text.trim()) return;
    e.preventDefault(); e.stopPropagation(); spAddText(text);
  }, true);

  /* ================================================================ right-click: our own menu everywhere */
  function ctxAt(e, items) {
    var x = e.clientX, y = e.clientY;
    var pt = { left: x, right: x, top: y, bottom: y - 6, width: 0, height: 0, getBoundingClientRect: function () { return pt; } };
    closePops();
    var p = menuAt(pt, items.filter(function (it, i, a) { return it !== null || (i > 0 && a[i - 1] !== null && i < a.length - 1); }), { cls: "ctx" });
    if (p) { var h = p.offsetHeight, top = y + 2; if (top + h > innerHeight - 8) top = y - h - 2 >= 8 ? y - h - 2 : Math.max(8, innerHeight - h - 8); p.style.top = top + "px"; var w = p.offsetWidth; p.style.left = Math.max(8, Math.min(x + 2, innerWidth - w - 8)) + "px"; }
    return p;
  }
  function slashItem(id) { var s0 = SLASH.filter(function (x) { return x[0] === id; })[0]; return s0 ? [s0[2] && s0[2].length > 2 ? s0[2] : (id === "h1" || id === "h2" ? "heading" : s0[2]), s0[1], function () { ed.focus(); s0[4](); onEdit(); }] : null; }
  function pasteNow() {
    ed.focus();
    var go = function (html, text) { try { var dt = new DataTransfer(); if (html) dt.setData("text/html", html); dt.setData("text/plain", text || ""); ed.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); } catch (x) { document.execCommand("insertText", false, text || ""); onEdit(); } };
    if (!navigator.clipboard) return toast("Use " + MOD + "V to paste here.");
    if (navigator.clipboard.read) navigator.clipboard.read().then(function (items) {
      var it = items[0]; if (!it) return;
      var img = it.types.filter(function (t) { return /^image\//.test(t); })[0];
      if (img) return it.getType(img).then(function (b) { attachFiles([new File([b], "pasted." + img.split("/")[1], { type: img })]); });
      var getT = function (t) { return it.types.indexOf(t) >= 0 ? it.getType(t).then(function (b) { return b.text(); }) : Promise.resolve(""); };
      return Promise.all([getT("text/html"), getT("text/plain")]).then(function (r) { go(r[0], r[1]); });
    }).catch(function () { toast("Use " + MOD + "V to paste here."); });
    else navigator.clipboard.readText().then(function (t) { go("", t); }).catch(function () { toast("Use " + MOD + "V to paste here."); });
  }
  /* [id or "home", name] of every project but this one */
  function otherProjects(but) { return [["home", projName("")]].concat(FOLDERS.filter(function (f) { return f.p; }).map(function (f) { return [f.id, f.n]; })).filter(function (p) { return p[0] !== (but || "home"); }); }
  function noteMenuItems(id, at) {
    var n = N[id]; if (!n) return [];
    if (n.trashed) return [n.title || "Untitled", ["restore", "Restore", function () { n.trashed = 0; persist(n); renderSide(); toast("Note restored"); }]];
    /* most of these work on the open note: open it first, and give its pictures and canvases a moment to draw */
    var on = function (fn) { return function () { var same = cur && cur.id === id; if (!same) openNote(id); setTimeout(function () { if (cur && cur.id === id) fn(); }, same ? 0 : 450); }; };
    var r = at && at.getBoundingClientRect(), spot = { getBoundingClientRect: function () { return r; } }, next = function (items) { return function () { menuAt(at ? spot : $("#more-btn"), items, { focus: true }); }; };
    var np = projOf(n.folder), into = FOLDERS.filter(function (f) { return !f.p && f.id !== n.folder && projOf(f.id) === np; }).map(function (f) { return ["folder", pathText(f.id), function () { moveNode("note", id, f.id); }]; }); if (folderPath(n.folder).length) into.unshift(["upload", "Top level", function () { moveNode("note", id, np || "home"); }]);
    var oth = otherProjects(np).map(function (p) { return ["folder", p[1], function () { moveNode("note", id, p[0]); }]; }); if (oth.length) into = into.concat(into.length ? [null] : [], [["folder", "Another project\u2026", next(["Move to project"].concat(oth))]]);
    return [n.title || "Untitled",
      ["notes", "Open", function () { openNote(id); }],
      cur && cur.id !== id ? ["split", "Open in split view", function () { openSide("note", id); }] : 0,
      ["edit", "Rename", function () { renameHere("note", id); }, "F2"],
      ["pin", n.pinned ? "Unpin" : "Pin to top", function () { n.pinned = !n.pinned; persist(n); renderSide(); if (cur === n) paintMeta(); }],
      ["copy", "Duplicate", on(duplicate)],
      into.length ? ["folder", "Move to\u2026", next(["Move to"].concat(into))] : 0,
      null,
      n.kind === "canvas" || n.kind === "lesson" ? ["share", "Share", on(shareNote)] : ["present", "Present", on(presentNote)], n.kind === "lesson" ? ["history", "Version history", on(showHistory)] : 0, n.kind === "lesson" ? ["download", "Export lesson file", function () { LessonStudio.save(n); }] : 0,
      n.kind === "deck" ? ["download", "PDF (.pdf)", on(function () { exportAs("pdf"); })] : 0].concat(n.kind ? [] : [
      ["share", "Share", on(shareNote)],
      ["history", "Version history", on(showHistory)],
      ["grid", "Files in this note", on(showParts)],
      ["print", "Print", on(function () { exportAs("print"); })],
      ["download", "Export\u2026", next(["Export", ["download", "PDF (.pdf)", on(function () { exportAs("pdf"); })], ["download", "Markdown (.md)", on(function () { exportAs("md"); })], ["download", "Web page (.html)", on(function () { exportAs("html"); })], ["download", "Plain text (.txt)", on(function () { exportAs("txt"); })], ["copy", "Copy as Markdown", on(function () { exportAs("copy"); })]])]]).concat([
      null, ["trash", "Move to trash", function () { trashNote(id); }]]).filter(function (x) { return x !== 0; });
  }
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (!t.closest || e.shiftKey) return; /* Shift + right-click still gives the browser's menu */
    if (t.closest("input,textarea,select,.cv,iframe,.pop")) return; /* text boxes keep spell check; the canvas has its own */
    if (t.closest("#tree .tr-row")) return; /* rows: the tree's own menu */
    e.preventDefault();
    var embEl = t.closest(".emb"), inEd = ed && (ed.contains(t) || t === ed || paper.contains(t) && t.closest(".ed"));
    var ro = !cur || cur.trashed, r = rangeIn(), has = r && !r.collapsed && r.toString().trim();
    /* sidebar: recent rows and empty space */
    var rc = t.closest("[data-rc]");
    if (rc) { var k = rc.getAttribute("data-rc"), rid = k.slice(5); return ctxAt(e, k.indexOf("note:") === 0 ? noteMenuItems(rid).concat([["x", "Remove from Recent", function () { U.recent = U.recent.filter(function (x) { return x !== k; }); saveU(); renderRecent(); }]]) : [["file", "Open", function () { openFile(rid); }], ["split", "Open in split view", function () { openSide("file", rid); }], ["folderOpen", "Show in files", function () { revealFile(rid); }], ["x", "Remove from Recent", function () { U.recent = U.recent.filter(function (x) { return x !== k; }); saveU(); renderRecent(); }]]); }
    if (t.closest("aside, .side")) return ctxAt(e, [
      ["notes", "New note", function () { newNote("blank"); }],
      ["folderPlus", "New folder", function () { newFolder(U.cwd); }],
      ["upload", "Add files", function () { pickFiles(U.cwd); }],
      null, ["collapse", "Collapse all folders", function () { U.open = {}; saveU(); renderSide(); }],
      ["split", U.split ? "Close split view" : "Open split view", function () { setSplit(!U.split); }]]);
    /* the AI panel */
    if (t.closest("#ai")) {
      var msg = t.closest(".msg-a, .msg"), wsel = String(window.getSelection() || "").trim();
      return ctxAt(e, [
        wsel ? ["copy", "Copy", function () { document.execCommand("copy"); }] : null,
        msg ? ["copy", "Copy this answer", function () { navigator.clipboard && navigator.clipboard.writeText(msg.innerText.trim()).then(function () { toast("Copied"); }); }] : null,
        null, ["plus", "New chat", function () { $('[data-chat="menu"]') && newChat(); }],
        ["x", "Close AI", function () { $("#ai-btn").click(); }]].filter(function (x, i, a) { return x !== null || i > 0; }));
    }
    /* a picture in the note */
    var img = t.tagName === "IMG" && inEd ? t : null;
    if (img && !ro) {
      pickImg(img);
      var host = img.closest(".emb"), fidI = host && host.getAttribute("data-file");
      var size = function (pw) { return function () { imgDo(imgWidth, img, pw); IMG.pick(img); }; };
      return ctxAt(e, ["Picture",
        ["copy", "Copy picture", function () { IMG.copy(img); }, MOD + "C"],
        fidI ? ["folderOpen", "Show in files", function () { revealFile(fidI); }] : null,
        null, "Text wrap",
        [imgWrap(img) ? "" : "tick", "In line with text", function () { imgDo(setImgWrap, img, ""); }],
        [imgWrap(img) === "left" ? "tick" : "alignL", "Wrap text, picture on the left", function () { imgDo(setImgWrap, img, "left"); }],
        [imgWrap(img) === "right" ? "tick" : "alignR", "Wrap text, picture on the right", function () { imgDo(setImgWrap, img, "right"); }],
        imgWrap(img) ? null : "Align",
        imgWrap(img) ? null : ["alignL", "Left", function () { imgDo(setImgAlign, img, "left"); }],
        imgWrap(img) ? null : ["alignC", "Centre", function () { imgDo(setImgAlign, img, "center"); }],
        imgWrap(img) ? null : ["alignR", "Right", function () { imgDo(setImgAlign, img, "right"); }],
        null, "Size",
        ["minus", "Small", size(33)], ["wide", "Medium", size(60)], ["expand", "Full width", size(100)],
        ["fit", "Its own shape", function () { IMG.shape(img); }],
        null, ["crop", "Crop", function () { IMG.crop(img); }], ["filters", "Filters", function () { IMG.filters(img); }], ["download", "Download picture", function () { IMG.save(img); }], ["trash", "Delete picture", function () { IMG.remove(img); }]].filter(function (x, i, a) { return x !== null || (a[i - 1] !== null); }));
    }
    /* an equation */
    var mt = t.closest(".math"); if (mt && inEd && !ro) {
      var mtx = mt.getAttribute("data-tex"), mb = mt.hasAttribute("data-block"), redo = function (tex, blk) { change(function () { mt.setAttribute("data-tex", tex); var nxt = mt.nextSibling; if (blk && nxt && nxt.nodeType === 3) nxt.nodeValue = nxt.nodeValue.replace(/^[\s\u200b]+/, ""); if (blk) mt.setAttribute("data-block", "1"); else mt.removeAttribute("data-block"); HubMath.draw(mt); HubMath.pad(mt); }); };
      return ctxAt(e, ["Equation", ["edit", "Edit", function () { editMath(mt); }], mt.hasAttribute("data-src") ? ["sigma", "Maths keyboard", function () { editMath(mt, true); }] : ["spark", "Smart equation", function () { mt.setAttribute("data-src", mtx); editSmart(mt); }], ["copy", "Copy as LaTeX", function () { navigator.clipboard && navigator.clipboard.writeText(mtx).then(function () { toast("Copied"); }); }],
      ].concat(EQ.menu(mt), [MathRead.steps(mtx) !== mtx ? ["ol", "One step per line", function () { redo(MathRead.steps(mtx), true); }] : null, ["trash", "Delete", function () { var mp = mt.parentNode; change(function () { mt.remove(); LISTS.sweep(mp); }); }]]).filter(Boolean));
    }
    /* a file or canvas card in the note */
    if (embEl && inEd && !ro) {
      var fidE = embEl.getAttribute("data-file"), isB = embEl.getAttribute("data-kind") === "board", isD = embEl.getAttribute("data-kind") === "diagram", isY = embEl.getAttribute("data-kind") === "yt";
      var click = function (a) { return function () { var b = embEl.querySelector('[data-emb="' + a + '"]'); if (b) b.click(); }; };
      if (isY) return ctxAt(e, ["YouTube", ["ext", "Open on YouTube", click("ytopen")], null, ["trash", "Remove from the note", click("del")]]);
      return ctxAt(e, isD ? ["Diagram", ["edit", "Edit", function () { editDiagram(embEl); }], ["copy", "Copy its text", function () { navigator.clipboard && navigator.clipboard.writeText(embEl.getAttribute("data-src")).then(function () { toast("Copied"); }); }], null, ["trash", "Remove from the note", click("del")]] : isB ? ["Canvas", ["expand", "Open to edit", click("full")], null, ["trash", "Remove from the note", click("del")]]
        : [FILES[fidE] ? FILES[fidE].name : "File", ["expand", "Open", function () { openFile(fidE); }], ["folderOpen", "Show in files", function () { revealFile(fidE); }], null, ["trash", "Remove from the note", click("del")]]);
    }
    /* the note's text */
    if (inEd && cur) {
      var link = t.closest("a[href]"), cell = t.closest("td,th"), items = !ro && !has && SPELL && SPELL.hit(e.clientX, e.clientY) || []; if (items.length) items.push(null);
      if (link) items.push(["ext", "Open link", function () { window.open(link.href, "_blank", "noopener"); }], ["copy", "Copy link", function () { navigator.clipboard && navigator.clipboard.writeText(link.href).then(function () { toast("Link copied"); }); }]);
      if (link && !ro) items.push(["link", "Edit link", function () { var rg = document.createRange(); rg.selectNodeContents(link); sel().removeAllRanges(); sel().addRange(rg); openLink(); }], ["x", "Remove link", function () { var rg = document.createRange(); rg.selectNodeContents(link); sel().removeAllRanges(); sel().addRange(rg); exec("unlink"); }], null);
      if (has && !ro) items.push(["cut", "Cut", function () { ed.focus(); document.execCommand("cut"); onEdit(); }, MOD + "X"]);
      if (has) items.push(["copy", "Copy", function () { document.execCommand("copy"); }, MOD + "C"]);
      if (!ro) items.push(["paste", "Paste", pasteNow, MOD + "V"]);
      items.push(["selall", "Select all", function () { ed.focus(); var rg = document.createRange(); rg.selectNodeContents(ed); sel().removeAllRanges(); sel().addRange(rg); }, MOD + "A"]);
      if (ro) return ctxAt(e, items);
      if (has) {
        items.push(null, "Format",
          ["bold", "Bold", function () { exec("bold"); }, MOD + "B"], ["italic", "Italic", function () { exec("italic"); }, MOD + "I"],
          ["hl", "Highlight", function () { colorSel("bg", lastHl); }], ["link", "Link", function () { openLink(); }, MOD + "K"],
          ["clear", "Clear formatting", clearFormat],
          null, "Ask AI",
          ["spark", "Choose a tool\u2026", function () { captureAiRange(); var r = rangeIn(); menuAt(r ? rangeRect(r) : ed, ["Selected text"].concat(aiMenu())); }]);
      }
      if (cell) {
        items.push(null, "Table");
        items = items.concat(TBL.menu(cell));
      } else if (!has) {
        items.push(null, "Turn into");
        ["text", "h1", "h2", "ul", "check"].forEach(function (id) { var it = slashItem(id); if (it) items.push(it); });
        items.push(null, "Insert");
        ["table", "math", "diagram", "image", "hr", "date"].forEach(function (id) { var it = slashItem(id); if (it) items.push(it); });
        items.splice(items.length - 2, 0, ["canvas", "Canvas", function () { ed.focus(); insertBoard(); }]);
      }
      return ctxAt(e, items);
    }
    /* anywhere else: page-wide actions */
    ctxAt(e, [
      ["notes", "New note", function () { newNote("blank"); }],
      cur && !ro ? ["search", "Find and replace", function () { openFind(true); }, MOD + "F"] : null,
      ["split", U.split ? "Close split view" : "Open split view", function () { setSplit(!U.split); }],
      ["focus", app.classList.contains("focus") ? "Leave focus mode" : "Focus mode", toggleFocus],
      ["keys", "Keyboard shortcuts", showKeys, MOD + "/"]].filter(Boolean));
  }, true); /* capture: embedded blocks stop right-clicks from bubbling */
  function toggleFocus() { app.classList.toggle("focus"); toast(app.classList.contains("focus") ? "Focus mode. Press Esc to leave." : "Focus mode off"); }
  /* what a new note can be: a canvas, a blank one or a template */
  function newMenu(at, folder) { menuAt(at, TPL.reduce(function (acc, t, i) { if (!i || TPL[i - 1].g !== t.g) acc.push(t.g === "Start" ? "New" : t.g); acc.push([t.icon, t.n, function () { newNote(t.id, folder ? { folder: folder } : undefined); }, t.id === "blank" && !folder ? (MAC ? "⌥N" : "Alt+N") : ""]); return acc; }, [])); }
  function showKeys() { StudyHubSync.settings("keys", isLesson() ? "les" : "note"); }

  /* ================================================================ app-wide keys and layout */
  document.addEventListener("keydown", function (e) {
    var mod = e.metaKey || e.ctrlKey, lk = (e.key || "").toLowerCase();
    if (e.target && e.target.closest && e.target.closest(".fv-edit") && !(mod && (lk === "j" || e.key === "\\"))) return;
    if (e.key === "Escape" && pops.length && !slash) {
      var top = pops[pops.length - 1], anc = top._anchor;
      if (top === bubble) hideBubble(); else { toggleOff(anc) || closePops(); if (anc && anc.focus && !anc.closest(".ed")) anc.focus({ preventScroll: true }); }
      e.preventDefault(); return;
    }
    if (mod && lk === "f" && !e.shiftKey && cur) { e.preventDefault(); if (isLesson()) return LessonStudio.run({ k: "search" }); openFind(); return; }
    if (mod && lk === "h" && !e.shiftKey && !MAC && cur) { e.preventDefault(); openFind(true); return; }
    if (mod && lk === "j") { e.preventDefault(); captureAiRange(); togglePane("ai"); return; }
    if (mod && lk === "p" && !e.shiftKey && cur) { e.preventDefault(); printNote(); return; }
    if (mod && lk === "s") { e.preventDefault(); dirty = true; save(); toast("Saved"); return; }
    if (mod && e.key === "\\") { e.preventDefault(); toggleSide(); return; }
    if (mod && e.key === "/") { e.preventDefault(); showKeys(); return; }
    if (mod && e.shiftKey && (e.key === "." || e.key === ">")) { e.preventDefault(); toggleFocus(); return; }
    if (e.altKey && !mod && e.code === "Equal" && cur && !cur.trashed && ed.contains(document.activeElement)) { e.preventDefault(); insertMath(); return; }
    if (e.altKey && !mod && e.code === "KeyN") { e.preventDefault(); newNote("blank"); return; }
    if (e.key === "Escape") { if (app.classList.contains("focus") && !pops.length && !slash) { app.classList.remove("focus"); return; } if (small() && app.classList.contains("side-open")) app.classList.remove("side-open"); }
  });
  function toggleSide() {
    if (small()) { app.classList.toggle("side-open"); return; }
    U.side = !U.side; app.classList.toggle("no-side", !U.side); saveU();
  }
  $("#side-btn").addEventListener("click", toggleSide);
  $("#scrim").addEventListener("click", function () { app.classList.remove("side-open"); });
  window.addEventListener("beforeunload", function () { HubDeck.flush(); save(); if (cur && isBlank(cur) && !beside(cur.id)) dropNote(cur.id); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { HubDeck.flush(); save(); } });
  /* another tab changed notes */
  window.addEventListener("storage", function (e) {
    if (PANE && e.key === UIK) return;
    if (e.key === UIK && e.newValue) { var o = null; try { o = JSON.parse(e.newValue); } catch (x) {} if (o) if ("split" in o) layoutMine = false; ["split", "panes", "splitW", "recent", "recentOpen", "aiView", "aiFloat", "ls", "lh"].forEach(function (k) { if (k in o) U[k] = o[k]; }); return; }
    if (e.key === FK || e.key === HOMEK) { loadFolders(); renderSide(); paintMeta(); return; }
    if (cur && e.key === DPFX + cur.id && e.newValue) return deckArrived();
    if (!e.key || e.key.indexOf(PFX) !== 0) return;
    var id = e.key.slice(PFX.length);
    if (e.newValue === null) return arrived(id, null);
    var v = e.newValue; if (cur && cur.id === id && dirty) { var mine = Object.assign({}, cur, { html: serialize(), title: titleEl.value.replace(/\s+/g, " ").trim(), updated: Date.now() }); v = NoteMerge.note(JSON.stringify(cur), JSON.stringify(mine), v); }
    arrived(id, v); if (v !== e.newValue && N[id]) persist(N[id]);
  });

  /* ================================================================ other devices, people and agents, as they write (note-live.js) */
  function deckArrived() { if (isDeck() && !HubDeck.busy()) { var at = HubDeck.at(); HubDeck.drop(); openDeck(false, at); } }
  function savedForm(x) { var c = document.createElement("div"); c.appendChild(x.cloneNode(true)); bare(c); return clean(c.innerHTML, true); }
  /* a note was saved somewhere else (null: deleted). What is typed here has been put together with it already */
  function arrived(id, str) {
    var on = cur && cur.id === id, n = null; if (str === null) { if (!N[id]) return; delete N[id]; if (on) { cur = null; if (PANE) paneGone(); else pickNext(); toast(PANE ? "This note was deleted" : "This note was deleted on another device"); } renderSide(); return; }
    try { n = JSON.parse(str); } catch (x) {} if (!validNote(n)) return; tidyNote(n); var old = N[id]; N[id] = n; renderSide(); if (PANE && !cur && id === PANE) return openNote(id); if (!on) return;
    if (!!n.trashed !== !!old.trashed) { cur = n; dirty = false; return openNote(id); }
    var was = cur.html, bs = cur.boards || {}, sc = scroller.scrollTop; cur = n; dirty = false;
    if (titleEl.value.replace(/\s+/g, " ").trim() !== n.title) { var a = titleEl.selectionStart, act = document.activeElement === titleEl; titleEl.value = n.title; sizeTitle(); if (act) titleEl.setSelectionRange(a, a); }
    if (was !== n.html && (isDeck(n) || isCanvas(n) || isLesson(n))) ed.innerHTML = clean(n.html, true) || "<p><br></p>"; else if (was !== n.html) {
      var made = NoteMerge.patch(ed, n.html, { key: savedForm, draw: function (L) { L.forEach(function (x) { (x.classList.contains("math") ? [x] : $$(".math", x)).forEach(function (m) { HubMath.draw(m); HubMath.pad(m); }); (x.classList.contains("emb") ? [x] : $$(".emb", x)).forEach(hydrate); }); } });
      if (made.length && made.length < 40 && !matchMedia("(prefers-reduced-motion:reduce)").matches) made.forEach(function (x) { if (x.animate) x.animate([{ backgroundColor: "color-mix(in srgb,var(--acc) 16%,transparent)" }, { backgroundColor: "transparent" }], { duration: 1400, easing: "ease-out" }); });
      if (DOM.u.length + DOM.r.length <= 30 && n.html.length < 200000) [DOM.u, DOM.r].forEach(function (q) { q.forEach(function (h, i) { q[i] = NoteMerge.html(was, h, n.html); }); }); else { DOM.u = []; DOM.r = []; }
      if (IMG) { IMG.refresh(); TBL.refresh(); } code.refresh(); $$("[data-font]", ed).forEach(function (x) { loadFont(fontOf(x.getAttribute("data-font"))); }); sharedPics();
    }
    if (isCanvas(n)) { if (JSON.stringify(bs) !== JSON.stringify(n.boards || {})) { closeDeck(); openCanvas(); } } else Object.keys(n.boards || {}).forEach(function (k) { if (JSON.stringify(bs[k]) !== JSON.stringify(n.boards[k])) $$('.emb[data-board="' + k + '"]', ed).forEach(function (x) { unhydrate(x); x.innerHTML = ""; hydrate(x); }); });
    scroller.scrollTop = sc; paintStatus(); paintMeta(); paintCrumb(); paintEmpty(); paintFootSoon(); outlineSoon(); HubLive.redraw();
  }
  if (window.StudyHubSync) StudyHubSync.hook = {
    before: function (keys) { if (cur && keys.indexOf(PFX + cur.id) >= 0) save(); },
    after: function (keys) {
      return keys.filter(function (k) {
        if (k.indexOf(PFX) === 0) { arrived(k.slice(PFX.length), LS.getItem(k)); return false; }
        if (cur && k === DPFX + cur.id) { deckArrived(); return false; }
        if (k === FK || k === HOMEK) { loadFolders(); renderSide(); paintMeta(); paintCrumb(); return false; }
        return k !== UIK && k.indexOf(HPFX) !== 0 && k.indexOf(DPFX) !== 0;
      });
    }
  };
  /* who is in the note: only for notes with an edit link */
  var liveEl = el("span", "live"), agentT = 0, faces = "", agent = ""; $(".top-r").prepend(liveEl);
  function liveShow() { liveEl.innerHTML = (agent ? '<span class="live-a">' + ic("spark") + "<span>" + esc(agent) + "</span></span>" : "") + faces; }
  function liveRoom() {
    if (!window.HubLive) return; var on = cur && !cur.trashed && SHARED && SHARED[cur.id] && SHEDIT[cur.id];
    if (on) { HubLive.join({ note: cur.id }); HubLive.carets(function () { return ed; }, paper); sharedPics(); } else { HubLive.leave(); HubLive.who([]); faces = ""; liveShow(); if (window.StudyHubSync) StudyHubSync.quick(false); }
  }
  document.addEventListener("selectionchange", function () { if (HubLive.here() && ed.contains(document.activeElement)) HubLive.at(NoteMerge.spot(ed)); });
  /* pictures other people put in a shared note, and files an agent added: this device keeps its own copy */
  var fetching = {};
  function bring(url, name, extra) { if (fetching[extra.id] || FILES[extra.id]) return Promise.resolve(); fetching[extra.id] = 1; return fetch(url, { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return saveBlob(new File([b], name, { type: extra.type || b.type }), extra); }).then(function () { $$('.emb[data-file="' + extra.id + '"]', ed).forEach(function (x) { unhydrate(x); x.innerHTML = ""; hydrate(x); }); renderSide(); }).catch(function () {}).then(function () { delete fetching[extra.id]; }); }
  function sharedPics() { if (!filesReady || !cur || !SHARED || !SHARED[cur.id]) return; var id = SHARED[cur.id]; $$('.emb[data-kind="file"]', ed).forEach(function (x) { var f = x.getAttribute("data-file"); if (!FILES[f]) bring("/api/share?id=" + id + "&file=" + f, "Picture", { id: f, att: true }); }); }
  function agentFiles() {
    if (!filesReady) return; fetch("/api/files", { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var have = {}; j.files.forEach(function (f) { have[f.id] = 1; }); Object.keys(FILES).forEach(function (k) { if (FILES[k].agent && !have[k]) { delete FILES[k]; fileDel(k); renderSide(); } });
      return j.files.reduce(function (p, f) { return p.then(function () { return bring("/api/files?id=" + f.id, f.name, { id: f.id, type: f.type, folder: f.folder || "", created: f.created, agent: 1 }); }); }, Promise.resolve());
    }).catch(function () {});
  }
  var pullSoon = debounce(function () { StudyHubSync.pull(); }, 80), filesSoon = debounce(function () { HubFiles.sync(); }, 600), hello = 0;
  function liveMsg(m) {
    if (m.t === "hello") { pullSoon(); if (hello++) { agentFiles(); filesSoon(); } }
    if (m.t === "keys" && m.by !== HubLive.id) pullSoon();
    if (m.t === "files") { if (m.agent || !m.by) agentFiles(); if (m.by !== HubLive.id) filesSoon(); }
    if (m.t === "lesson" && m.by !== HubLive.id) LessonStore.sync(m.id);
    if (m.t === "who" && cur && m.note === cur.id) { var L = HubLive.who(m.list); faces = HubLive.faces(L); StudyHubSync.quick(L.length > 0); liveShow(); }
    if (m.t === "agent") { agent = m.name + (m.does ? " " + m.does : ""); liveShow(); clearTimeout(agentT); agentT = setTimeout(function () { agent = ""; liveShow(); }, 7000); if (m.made && (!cur || cur.id !== m.made)) setTimeout(function () { if (N[m.made]) toast(m.name + " made \u201c" + (N[m.made].title.trim() || "Untitled").slice(0, 40) + "\u201d", "Open", function () { openNote(m.made); }); }, 900); }
  }
  setTimeout(function () { if (!window.StudyHubSync || !StudyHubSync.user()) return; HubLive.open({ on: liveMsg }); loadShared().then(liveRoom, function () {}); }, 0);
  /* once a minute: keep "edited 3 min ago" honest */
  setInterval(function () { if (!document.hidden && !pops.length) { renderSide(); } }, 60e3);

  /* ================================================================ start */
  mountSort();
  LessonStudio.attach({ bar: $(".top-r"), id: uid, ic: ic, esc: esc, ago: ago, slug: slug, toast: toast, busy: busy, download: download, keep: keepLesson, make: makeNote,
    map: mapNote, pop: popAt, small: small, row: $("#ls-bar"), full: lessonFull, picked: function () { if (!aiEl.hidden) paintScope(); }, askAi: function () { openAi(); paintScope(); var a = $("#ai-ask"); if (a) a.focus(); },
    copy: function (html, text) { var c = navigator.clipboard, done = function () { toast("Copied the lesson. Paste it anywhere."); }, no = function () { toast("Your browser wouldn\u2019t copy. Try again."); }; if (!c) return no(); if (!window.ClipboardItem) return c.writeText(text).then(done, no); c.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]).then(done, function () { c.writeText(text).then(done, no); }); } });
  /* a concept map as a canvas of its own */
  function mapNote(m) { var t = MindMap.parse(clean(m.html, true), m.title); if (!t) return; var b = uid(), q = {}; q[b] = MindMap.board(t, m.dark); var n = newNote("canvas", { title: "Concept map: " + m.title, html: '<div class="emb" data-kind="board" data-board="' + b + '"></div>' }); if (n) { n.boards = q; persist(n); openNote(n.id); } }
  /* full screen: the lesson with its bar, without the list */
  function lessonFull() { var r = document.documentElement, on = !!document.fullscreenElement; if (!r.requestFullscreen) return 0; return ["expand", on ? "Leave full screen" : "Full screen", function () { if (on) document.exitFullscreen(); else r.requestFullscreen().then(function () { app.classList.add("no-side"); }, function () { toast("This browser did not allow full screen."); }); }]; }
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) app.classList.toggle("no-side", !U.side && !small()); });
  /* clicking into the lesson closes what is open over it, like clicking anywhere else */
  addEventListener("blur", function () { var a = document.activeElement; if (a && a.classList && a.classList.contains("lesson-f") && pops.length) closePops(); });
  if (MAC) $$("[title],[data-tip]").forEach(function (e) { ["title", "data-tip"].forEach(function (k) { var v = e.getAttribute(k); if (v) e.setAttribute(k, v.replace(/Ctrl\+/g, "⌘").replace(/Alt\+/g, "⌥")); }); });
  setTimeout(function () {
    var ab = $(".acct-btn"); if (ab) { ab.setAttribute("data-tip", "Account"); ab.setAttribute("data-hint", "Signed in, your notes follow you to every device"); }
  }, 0);
  loadAll(); loadFolders(); applyWidths();
  HubGuest.start(function () {
    var u = { notes: 0, files: Object.keys(FILES).filter(function (k) { return !FILES[k].trashed; }).length, chars: 0 };
    Object.keys(N).forEach(function (k) { var n = N[k], me = cur && cur.id === k && !isDeck(); if (n.trashed || (me ? !ed.textContent.trim() && !titleEl.value.trim() && isBlank(n) : isBlank(n))) return; u.notes++; u.chars += me ? ed.textContent.length : noteText(n).length; }); return u;
  }, function (x) { return x === titleEl || (x && ed.contains(x)); });
  loadFiles().then(function () {
    filesReady = true; if (U.split) setSplit(true);
    renderSide();
    var fs = String(U.sel || ""); if (!cur && fs.indexOf("file:") === 0 && FILES[fs.slice(5)]) openFile(fs.slice(5));
    if (!HubGuest.on()) agentFiles(); sharedPics(); if (!PANE) setTimeout(HubFiles.sync, 1500);
    $$('.emb[data-kind="file"]', ed).forEach(function (x) { unhydrate(x); hydrate(x); }); /* the files were still loading when the note opened */
  });
  if (U.folder.indexOf("s:") === 0 || U.folder === "") U.folder = "all"; /* subjects are no longer shown: folders do the grouping */
  Object.keys(N).forEach(function (id) { if (isBlank(N[id]) && Date.now() - N[id].updated > 60e3 && !beside(id)) dropNote(id); });
  app.classList.toggle("no-side", !U.side && !small());
  if (U.outline) togglePane("outline", true);
  if (U.ai && !small()) togglePane("ai", true); else U.ai = false;
  var params = new URLSearchParams(location.search), wantNote = params.get("note"), wantP = params.get("project"), wantNew = params.get("new"), wantFile = params.get("file");
  if (PANE) { if (N[PANE]) openNote(PANE, PANE_NEW, PANE_NEW ? { edit: true } : undefined); else paneGone(); }
  else if (wantNote && N[wantNote]) { openNote(wantNote, false, N[wantNote].kind === "lesson" && location.hash.length > 1 ? { at: decodeURIComponent(location.hash.slice(1)) } : undefined); history.replaceState(null, "", location.pathname); }
  else if (wantNew && TPL.some(function (t) { return t.id === wantNew; })) { history.replaceState(null, "", location.pathname); toProject(projOf(wantP)); var ttl = (params.get("title") || "").slice(0, 200); if (!newNote(wantNew, ttl ? { title: ttl, folder: root() || "home" } : { folder: root() || "home" })) openProject(root()); }
  else if (wantFile) { history.replaceState(null, "", location.pathname); showBlank(); U.sel = "file:" + wantFile; } /* it opens when the files are read */
  else if (wantP && (wantP === "home" || projOf(wantP) === wantP)) { history.replaceState(null, "", location.pathname); openProject(wantP === "home" ? "" : wantP); }
  else if (U.sel && N[U.sel] && inFolder(N[U.sel], U.folder)) openNote(U.sel);
  else { var first = filtered()[0]; if (first) openNote(first.id); else showBlank(); }
  paintTools();
  if (window.ResizeObserver) new ResizeObserver(function () { var p = $("#paper"); p.classList.toggle("narrow", p.clientWidth < 600); }).observe($("#paper"));
  /* the panels of the split view have the same look as the page */
  new MutationObserver(function () { $$("#split .spt-note iframe,#split .spt-hub iframe").forEach(paneLook); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });
  /* what Settings shows and changes, under Notes */
  function pref(k, v) {
    var get = function () { return k === "spell" || k === "gram" ? spellOn(k) : !!U[k]; }; if (v == null) return get();
    U[k] = v; saveU(); if (k === "wide" || k === "hLine") { applyEdPrefs(); paintFoot(); } else if (SPELL && SPELL.can) SPELL.set(v); return get();
  }
  window.StudyHubNotes = { pref: pref, open: openNote, all: function () { return N; }, flush: function () { HubDeck.flush(); save(); }, paneTo: function (w, id) { var P = panes(); $$("#split .spt-note").forEach(function (c) { if ($("iframe", c).contentWindow !== w) return; var it = P.filter(function (x) { return x.k === c.getAttribute("data-k"); })[0]; if (it) { it.id = id; c.setAttribute("data-sig", "note:" + id); saveLayout(); loadAll(); renderSide(); } }); } };
})();
