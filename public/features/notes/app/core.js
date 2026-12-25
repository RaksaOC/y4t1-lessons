/* Spacebar: a full note-taking page (notes.html). It is made of the files in this folder; notes.html loads them in this order, and each says what
   it takes from the ones before (the list on top) and what it gives to the others. What is shared between them is on one object, App.
   - Each note is one localStorage entry, "hub-note-<id>", so sync.js carries notes to every device when you sign in
     and two devices editing different notes never clash. Old versions: "hub-notehist-<id>" (up to 20 snapshots).
   - The editor is a contenteditable page using the browser's own editing commands, so Ctrl+Z works for everything.
   - AI (/api/notes-ai on the hub's server) works on the note or the selected part; the result is shown first and only goes in when you take it.
   This file: the parts of the page, icons, small helpers and tooltips */
NotesApp.part(function (App) {
  "use strict";
  /* for the other files */
  App.ago = ago; App.busy = busy; App.debounce = debounce; App.download = download; App.el = el; App.esc = esc; App.forever = forever;
  App.fullDate = fullDate; App.hideTip = hideTip; App.ic = ic; App.jget = jget; App.jset = jset; App.plural = plural; App.slug = slug; App.toast = toast;
  App.uid = uid;

  var $ = App.$ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = App.$$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var LS = App.LS = window.localStorage;
  var app = App.app = $("#app"), paper = App.paper = $("#paper"), scroller = App.scroller = $("#scroller"), titleEl = App.titleEl = $("#title"); App.ed = $("#ed");
  var PFX = App.PFX = "hub-note-", HPFX = App.HPFX = "hub-notehist-", DPFX = App.DPFX = "hub-deck-", UIK = App.UIK = "hub-notes-ui", FK = App.FK = "hub-notes-folders", HOMEK = App.HOMEK = "hub-project-home", GROUPK = "hub-project-folders";
  var MAC = App.MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var MOD = App.MOD = MAC ? "⌘" : "Ctrl+";

  /* ================================================================ icons */
  var I = App.I = {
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
  var safeUrl = App.safeUrl = NoteClean.safeUrl, clean = App.clean = NoteClean.clean, textOf = App.textOf = NoteClean.textOf;
});
