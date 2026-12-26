/* Spacebar canvas: a free-form board inside the notes app. Shapes, lines and arrows, text, sticky notes,
   freehand pen and highlighter, images; move, resize, rotate, snap, layers, align, undo, zoom and PNG export.
   Drawn on a single 2D canvas, so what you see is exactly what gets exported.
   NoteCanvas.mount(host, doc, { onChange(doc), title, onTitle(t), readOnly, toast(msg), ai (writes diagrams, see diagram.js) }) -> { destroy(), doc() }
   With page: { w, h } it edits one page of a fixed size instead of an endless board (the slide editor, deck.js): the page has its own colour (doc.bg)
   and backdrop picture (doc.bgi), things snap to its margins, middle and grid, and load(doc) changes to another page. */
(function () {
  "use strict";
  var DPR = function () { return Math.min(2, window.devicePixelRatio || 1); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  var INK = ["#1e1e1e", "#ffffff", "#868e96", "#e03131", "#f76707", "#f59f00", "#2f9e44", "#0c8599", "#1971c2", "#6741d9", "#c2255c", "#8d5a3b"];
  var FILL = ["none", "#ffc9c9", "#ffd8a8", "#ffec99", "#b2f2bb", "#99e9f2", "#a5d8ff", "#d0bfff", "#fcc2d7", "#e9ecef", "#1e1e1e", "#ffffff", "#e03131", "#f59f00", "#2f9e44", "#1971c2", "#6741d9"];
  var STICKY = ["#fff3a3", "#ffd6e7", "#c8f7c5", "#cfe8ff", "#e5dbff", "#ffe0b8"];
  var BOARDS = [
    { v: "white", l: "White", bg: "#ffffff", dark: false }, { v: "paper", l: "Paper", bg: "#f8f5ee", dark: false },
    { v: "dark", l: "Night", bg: "#1b1c20", dark: true }, { v: "chalk", l: "Chalkboard", bg: "#20302a", dark: true }
  ];
  var WIDTHS = { s: 2, m: 4, l: 8, xl: 14 }, HL_WIDTHS = { s: 12, m: 20, l: 30, xl: 44 };
  var SHAPES = ["rect", "ellipse", "tri", "diamond", "star", "hex"];
  var BOXY = { rect: 1, ellipse: 1, tri: 1, diamond: 1, star: 1, hex: 1, text: 1, sticky: 1, image: 1, chart: 1, table: 1, callout: 1, code: 1, math: 1, diagram: 1 };
  var TEXTY = { text: 1, sticky: 1, callout: 1, code: 1, rect: 1, ellipse: 1, tri: 1, diamond: 1, star: 1, hex: 1 };
  var LH = 1.3, MOD = /Mac|iP(hone|ad|od)/.test(navigator.platform || "") ? "\u2318" : "Ctrl+";
  /* boxes that are as big as what's in them, words that start at the top left, and things with a text colour */
  var FITS = { text: 1, callout: 1, code: 1, math: 1 }, TOPS = { text: 1, sticky: 1, callout: 1, code: 1 }, inky = function (it) { return (TEXTY[it.type] && it.type !== "code") || it.type === "math"; };
  /* the note's coloured boxes and code colours, the same here */
  var CALLS = [["key", "Key idea", "#1c7ed6", "\u2605"], ["warn", "Careful", "#e8590c", "!"], ["tip", "Tip", "#2f9e44", "\u2713"], ["q", "Question", "#7048e8", "?"]], callOf = function (k) { return CALLS.filter(function (c) { return c[0] === k; })[0] || CALLS[0]; };
  var CODE = { light: { bg: "#f4f5f7", line: "#dee2e6", ink: "#212529", kw: "#7048e8", fn: "#1864ab", str: "#2b8a3e", num: "#d9480f", com: "#868e96", typ: "#0c8599", op: "#495057" }, dark: { bg: "#26272d", line: "#3b3d45", ink: "#e9ecef", kw: "#b197fc", fn: "#74c0fc", str: "#8ce99a", num: "#ffa94d", com: "#909296", typ: "#66d9e8", op: "#ced4da" } };
  var langOf = function (it) { return window.HubCode ? HubCode.langOf({ getAttribute: function () { return it.lang || ""; }, textContent: it.text || "" }) : it.lang || "text"; };
  function mix(a, b, t) { var p = function (h) { h = /^#[0-9a-f]{6}/i.test(h) ? h : "#ffffff"; return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }, A = p(a), B = p(b); return "rgb(" + A.map(function (v, i) { return Math.round(v * t + B[i] * (1 - t)); }).join(",") + ")"; }
  /* the colour panel's default grid, seven across */
  var DEF_COLORS = ["#000000", "#545454", "#737373", "#a6a6a6", "#d9d9d9", "#f1f3f5", "#ffffff",
    "#e03131", "#ff6b6b", "#f06595", "#cc5de8", "#845ef7", "#5c7cfa", "#3b5bdb",
    "#0c8599", "#15aabf", "#3bc9db", "#4dabf7", "#1c7ed6", "#1864ab", "#0b2e6b",
    "#2f9e44", "#69db7c", "#c0eb75", "#ffd43b", "#ffa94d", "#fd7e14", "#e8590c"];
  var CHART_COLORS = ["#4c6ef5", "#20c997", "#fab005", "#fa5252", "#be4bdb", "#15aabf", "#fd7e14", "#82c91e"];
  var CHARTS = [["bar", "chart", "Columns"], ["hbar", "hbar", "Bars"], ["line", "lineChart", "Line"], ["pie", "pie", "Pie"], ["donut", "donut", "Donut"]];
  var HEADS = ["none", "arrow", "circ", "sq", "dia", "bar", "tri", "dot", "sqf", "diaf"];
  var HEAD_NAMES = { none: "None", arrow: "Arrow", circ: "Circle", sq: "Square", dia: "Diamond", bar: "Bar", tri: "Triangle", dot: "Dot", sqf: "Filled square", diaf: "Filled diamond" };
  function headSvg(k, flip) {
    var g = { none: '<circle cx="12" cy="12" r="7"/><path d="M7 17L17 7"/>', arrow: '<path d="M3 12h17M15 7l5 5-5 5"/>', tri: '<path d="M3 12h11"/><path d="M13 7l8 5-8 5z" fill="currentColor"/>',
      circ: '<path d="M3 12h10"/><circle cx="17" cy="12" r="3.8"/>', dot: '<path d="M3 12h10"/><circle cx="17" cy="12" r="3.8" fill="currentColor"/>',
      sq: '<path d="M3 12h10"/><rect x="13.5" y="8.5" width="7" height="7"/>', sqf: '<path d="M3 12h10"/><rect x="13.5" y="8.5" width="7" height="7" fill="currentColor"/>',
      dia: '<path d="M3 12h9"/><path d="M16.5 7.5L21 12l-4.5 4.5L12 12z"/>', diaf: '<path d="M3 12h9"/><path d="M16.5 7.5L21 12l-4.5 4.5L12 12z" fill="currentColor"/>', bar: '<path d="M3 12h17M20 7v10"/>' };
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (flip && k !== "none" ? ' style="transform:scaleX(-1)"' : "") + ">" + g[k] + "</svg>";
  }

  /* ---------- icons ---------- */
  var P = {
    select: '<path d="M5 3.5l13 7-5.6 1.6L10 18z"/>', hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V13a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3.2 14a1.6 1.6 0 0 1 2.6-1.8L8 14.5"/>',
    pen: '<path d="M4 20l1.2-4.6L16.5 4.1a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14.5 6l3.5 3.5"/>', hl: '<path d="M9 14l-4 4v2h4l4-4"/><path d="M9 14l7-9 3 3-9 7z"/><path d="M3 21h18" opacity=".5"/>',
    eraser: '<path d="M8.5 20H20"/><path d="M5.6 14.6l8.9-8.9a2 2 0 0 1 2.8 0l2.5 2.5a2 2 0 0 1 0 2.8L12 18.8H7.8l-2.2-2.2a1.4 1.4 0 0 1 0-2z"/><path d="M9.5 10.7l5.3 5.3"/>',
    rect: '<rect x="4" y="5.5" width="16" height="13" rx="1.5"/>', ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>', tri: '<path d="M12 4.5l8.5 15h-17z"/>',
    diamond: '<path d="M12 3.5l8.5 8.5-8.5 8.5L3.5 12z"/>', star: '<path d="M12 3.5l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.8l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7z"/>', hex: '<path d="M7.5 4.5h9L21 12l-4.5 7.5h-9L3 12z"/>',
    spark: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor" stroke="none"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" stroke="none" opacity=".7"/>',
    line: '<path d="M5 19L19 5"/>', arrow: '<path d="M5 19L19 5M10 5h9v9"/>', text: '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
    sticky: '<path d="M4.5 4.5h15v10l-5 5h-10z"/><path d="M14.5 19.5v-5h5"/>', image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M20.5 16l-5-5-9 8.5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>', unlock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 7.7-1.5"/>',
    layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" opacity=".6"/>', align: '<path d="M4 4v16M8 7h12M8 12h7M8 17h10"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', board: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><circle cx="8" cy="8" r=".8"/><circle cx="12" cy="8" r=".8"/><circle cx="16" cy="8" r=".8"/><circle cx="8" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="16" cy="12" r=".8"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>', italic: '<path d="M14 5h-4M14 19h-4M14.5 5l-5 14"/>',
    under: '<path d="M7 4.5v6.500a5 5 0 0 0 10 0V4.500M5.500 20h13"/>', strike: '<path d="M4 12h16M16.500 7.500C16 5.500 14.300 4.500 12 4.500c-2.600 0-4.500 1.300-4.500 3.400 0 1.700 1.100 2.700 2.800 3.300M7.500 16.200c.4 2 2.200 3.300 4.600 3.300 2.700 0 4.700-1.400 4.700-3.600 0-.6-.1-1.100-.4-1.600"/>',
    flip: '<path d="M4 8.500h15M15.500 5l3.500 3.500-3.500 3.500M20 15.500H5M8.500 12L5 15.500 8.500 19"/>', slides: '<rect x="3.500" y="4.500" width="17" height="11.500" rx="1.500"/><path d="M12 16v3.500M8.500 20h7"/><path d="M10.300 7.900l4.200 2.400-4.200 2.400z" fill="currentColor"/>', back2: '<rect x="3.500" y="3.500" width="17" height="17" rx="3"/><path d="M3.500 15l11.500-11.500M8 20.500L20.500 8M3.500 9L9 3.500M14 20.500l6.500-6.500" opacity=".7"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    opacity: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>', more: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8 1c0 1.6-2.4 2-2.4 3.5M12 17h.01"/>',
    listU: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>', listO: '<path d="M10 6h10M10 12h10M10 18h10M4 4.5l1.5-.8V9M4 14h2.5L4 18h2.5"/>',
    aL: '<path d="M4 4v16M8 7h10v4H8zM8 14h6v4H8z"/>', aC: '<path d="M12 4v16M6 7h12v4H6zM8.5 14h7v4h-7z"/>', aR: '<path d="M20 4v16M6 7h10v4H6zM10 14h6v4h-6z"/>',
    aT: '<path d="M4 4h16M7 8v10h4V8zM14 8v6h4V8z"/>', aM: '<path d="M4 12h16M7 6v12h4V6zM14 8.5v7h4v-7z"/>', aB: '<path d="M4 20h16M7 6v10h4V6zM14 10v6h4v-6z"/>',
    dH: '<path d="M4 4v16M20 4v16M9 8h2v8H9zM13 8h2v8h-2z"/>', dV: '<path d="M4 4h16M4 20h16M8 9h8v2H8zM8 13h8v2H8z"/>',
    strokes: '<path d="M4 6h16" stroke-width="1.3"/><path d="M4 11.5h16" stroke-width="2.4"/><path d="M4 18h16" stroke-width="3.8"/>',
    corners: '<path d="M5 19v-6a8 8 0 0 1 8-8h6"/><circle cx="19" cy="5" r="1.4" fill="currentColor"/><circle cx="5" cy="19" r="1.4" fill="currentColor"/>',
    r_straight: '<path d="M6 18L18 6"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>', r_elbow: '<path d="M5 19v-5a2 2 0 0 1 2-2h10a2 2 0 0 0 2-2V5"/>', r_curve: '<path d="M5 19C5 10 19 14 19 5"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>', lineChart: '<path d="M4 20h16"/><path d="M5 15l4-4 4 3 6-7"/>', hbar: '<path d="M4 4v16"/><path d="M8 7h8M8 12h11M8 17h5"/>',
    pie: '<path d="M11 4.1A8 8 0 1 0 19.9 13H11z"/><path d="M14 3.6A8 8 0 0 1 20.4 10H14z"/>', donut: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 4v4.5M19.6 14.2l-4.3-1.1"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
    rowAdd: '<rect x="3.5" y="4.5" width="17" height="9" rx="1.5"/><path d="M3.5 9h17M12 16.5v5M9.5 19h5"/>',
    rowDel: '<rect x="3.5" y="4.5" width="17" height="9" rx="1.5"/><path d="M3.5 9h17M9.5 19h5"/>',
    colAdd: '<rect x="4.5" y="3.5" width="9" height="17" rx="1.5"/><path d="M9 3.5v17M16.5 12h5M19 9.5v5"/>',
    colDel: '<rect x="4.5" y="3.5" width="9" height="17" rx="1.5"/><path d="M9 3.5v17M16.5 12h5"/>',
    tHead: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17" stroke-width="4"/><path d="M3.5 14.5h17M9.5 9.5v10"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.6a9.6 9.6 0 0 1 1.4-.1c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.6 6.6C4 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.3 9.3 0 0 0 4.2-1"/>',
    grip: '<circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
    pick: '<path d="M4 20l1-4 9.5-9.5 3 3L8 19z"/><path d="M13.5 5.5l1.8-1.8a2.1 2.1 0 0 1 3 3L16.5 8.5"/>',
    dupl: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/><path d="M14 11.5v5M11.5 14h5"/>',
    front: '<rect x="8" y="8" width="11" height="11" rx="1.5" fill="currentColor" fill-opacity=".25"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>', back: '<rect x="5" y="5" width="11" height="11" rx="1.5"/><path d="M19 9v9a1 1 0 0 1-1 1H9" opacity=".6"/>'
  };
  var ico = function (n, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 18) + '" height="' + (s || 18) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || (window.NoteBar && NoteBar.icons[n]) || "") + "</svg>"; };

  var CSS = '' +
    '.cv{position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;font-family:var(--f-body,system-ui)}' +
    '.cv canvas.cv-c{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}' +
    '.cv-fl{position:absolute;z-index:3;display:flex;align-items:center;gap:2px;padding:4px;background:color-mix(in srgb,var(--bg) 94%,transparent);color:var(--ink);border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.14);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}' +
    '.cv-rail{left:12px;top:50%;transform:translateY(-50%);flex-direction:column}.cv .cv-rail.slim .cv-b{width:32px;height:32px}.cv-rail.slim .cv-sep{margin:2px 0}.cv-rail.two{display:grid;grid-template-columns:auto auto;max-height:none}.cv-rail.two .cv-sep{grid-column:1/-1;width:auto;margin:3px 5px}' +
    '.cv-b{width:36px;height:36px;border:0;background:transparent;color:inherit;border-radius:8px;display:grid;place-items:center;cursor:pointer;position:relative;padding:0;flex:none}' +
    '.cv-b:hover{background:var(--surface-2,rgba(128,128,128,.15))}' +
    '.cv-b.on{background:var(--acc,#ff7a45);color:var(--on-acc,#fff)}' +
    '.cv-b:disabled{opacity:.35;cursor:default;background:transparent}' +
    '.cv-b .kb{position:absolute;right:3px;bottom:1px;font-size:8.5px;font-weight:800;opacity:.55}' +
    '.cv-b.has-pop::after{content:"";position:absolute;right:4px;bottom:4px;border:3px solid transparent;border-right-color:currentColor;border-bottom-color:currentColor;opacity:.55}' +
    '.cv-ci{width:18px;height:18px;border-radius:50%;color:#fff;font:800 11px/18px system-ui,sans-serif;text-align:center;flex:none}' +
    '.cv-sep{width:1px;height:22px;background:var(--nb,rgba(128,128,128,.3));margin:0 4px;flex:none}.cv-rail .cv-sep{width:22px;height:1px;margin:4px 0}' +
    '.cv-props{left:50%;top:12px;transform:translateX(-50%);max-width:calc(100% - 120px);overflow-x:auto;scrollbar-width:none}.cv-props::-webkit-scrollbar{display:none}.cv-props>*{flex-shrink:0}.cv-props:empty{display:none}' +
    '.cv-sw{width:22px;height:22px;border-radius:50%;border:2px solid var(--bg);box-shadow:0 0 0 1px var(--nb,rgba(128,128,128,.4))}' +
    '.cv-sw.none{background:linear-gradient(135deg,transparent 45%,#e03131 45%,#e03131 55%,transparent 55%),var(--bg)}' +
    '.cv-sw.fill{border-radius:6px}' +
    '.cv-seg{display:flex;gap:1px;background:var(--surface-2,rgba(128,128,128,.12));border-radius:8px;padding:2px}.cv-seg .cv-b{width:30px;height:30px;border-radius:6px;font-size:11.5px;font-weight:800}.cv-seg.wide .cv-b{width:auto;flex:1;padding:0 10px}' +
    '.cv-num{display:flex;align-items:center}.cv-num input{width:42px;height:30px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:6px;background:var(--bg);color:var(--ink);text-align:center;font-size:12.5px;font-weight:700;padding:0;-moz-appearance:textfield}' +
    '.cv-num input::-webkit-inner-spin-button{display:none}' +
    '.cv-font{height:32px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:8px;background:var(--bg);color:var(--ink);padding:0 26px 0 10px;font-size:13px;cursor:pointer;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative;text-align:left}' +
    '.cv-font::after{content:"";position:absolute;right:10px;top:12px;border:4px solid transparent;border-top-color:currentColor}' +
    '.cv-title{left:12px;top:12px;padding:2px 4px;max-width:max(230px,calc(50% - 330px))}.cv-title input{border:0;background:transparent;color:var(--ink);font-size:15px;font-weight:800;padding:6px 8px;width:220px;max-width:100%;text-overflow:ellipsis;outline:none;border-radius:8px}.cv-title input:focus{background:var(--surface-2,rgba(128,128,128,.12))}@supports (field-sizing:content){.cv-title input{field-sizing:content;width:auto;min-width:220px}}' +
    '.cv-br{right:12px;bottom:12px}.cv-zoom{min-width:52px;height:32px;border:0;background:transparent;color:inherit;font-size:12.5px;font-weight:800;cursor:pointer;border-radius:8px;font-variant-numeric:tabular-nums}.cv-zoom:hover{background:var(--surface-2,rgba(128,128,128,.15))}' +
    '.cv-hint{position:absolute;z-index:2;left:72px;bottom:18px;font-size:12.5px;color:var(--muted);background:color-mix(in srgb,var(--bg) 85%,transparent);padding:5px 12px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:calc(100% - 560px);overflow:hidden;text-overflow:ellipsis;transition:opacity .2s}' +
    '.cv-pop{position:absolute;z-index:10;background:var(--bg);color:var(--ink);border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.22);padding:10px;display:grid;gap:8px;min-width:180px;max-height:70vh;overflow-y:auto}' +
    '.cv-pop[hidden]{display:none}.cv-pop h6{margin:0;font-size:10.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}' +
    '.cv-grid{display:grid;grid-template-columns:repeat(6,26px);gap:6px}.cv-grid button{width:26px;height:26px;border-radius:50%;border:2px solid var(--bg);box-shadow:0 0 0 1px var(--nb,rgba(128,128,128,.35));cursor:pointer;padding:0}' +
    '.cv-grid button.on{box-shadow:0 0 0 2px var(--acc,#ff7a45)}.cv-grid.sq button{border-radius:7px}' +
    '.cv-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.cv-row input[type=range]{flex:1;min-width:120px;accent-color:var(--acc)}' +
    '.cv-item{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:inherit;padding:7px 9px;border-radius:8px;cursor:pointer;font-size:13.5px;text-align:left}.cv-item:hover,.cv-item.on{background:var(--surface-2,rgba(128,128,128,.15))}.cv-item small{margin-left:auto;color:var(--muted);font-size:11.5px}' +
    '.cv-custom{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);cursor:pointer}.cv-custom input{width:28px;height:26px;border:0;padding:0;background:none;cursor:pointer}' +
    '.cv-cell{position:absolute;left:0;top:0;z-index:4;margin:0;border:0;outline:2px solid var(--acc,#ff7a45);outline-offset:-1px;background:var(--cv-bg,transparent);padding:0 4px;box-sizing:border-box;transform-origin:0 0;caret-color:var(--acc,#ff7a45)}.cv-cell[hidden]{display:none}' +
    '.cv-tpick{display:grid;gap:3px;padding:2px}.cv-tpick i{width:18px;height:18px;border-radius:3px;border:1px solid var(--nb,rgba(128,128,128,.35));cursor:pointer}.cv-tpick i.on{background:color-mix(in srgb,var(--acc,#ff7a45) 30%,transparent);border-color:var(--acc,#ff7a45)}.cv-tsz{font-size:12px;text-align:center;opacity:.75;padding-top:6px}' +
    '.cv-ta{position:absolute;z-index:4;margin:0;border:0;outline:none;resize:none;overflow:hidden;background:transparent;padding:0;transform-origin:0 0;white-space:pre-wrap;word-break:break-word;caret-color:var(--acc,#ff7a45)}' +
    '.cv-keys{display:grid;grid-template-columns:auto auto;gap:4px 14px;font-size:12.5px}.cv-keys kbd{font:700 11px var(--f-mono,monospace);background:var(--surface-2,rgba(128,128,128,.15));padding:2px 6px;border-radius:5px;justify-self:start}' +
    '.cv-tb{height:32px;display:inline-flex;align-items:center;gap:6px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:inherit;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap;flex:none}' +
    '.cv-tb:hover{background:var(--surface-2,rgba(128,128,128,.15))}' +
    '.cv-tc{display:inline-block;font-weight:800;font-size:15px;line-height:1;padding:0 2px 2px;border-bottom:3.5px solid var(--c)}' +
    '.cv-pop h6{margin:2px 0 0}' +
    '.cv-cgrid{display:grid;grid-template-columns:repeat(7,28px);gap:8px}' +
    '.cv-cgrid button,.cv-cgrid label{width:28px;height:28px;border-radius:50%;border:0;box-shadow:inset 0 0 0 1px rgba(128,128,128,.4);cursor:pointer;padding:0;position:relative;display:grid;place-items:center;color:var(--ink)}' +
    '.cv-cgrid button:hover{transform:scale(1.08)}' +
    '.cv-cgrid button.on{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--acc,#ff7a45)}' +
    '.cv-rainbow{background:conic-gradient(#f03e3e,#fab005,#40c057,#15aabf,#4c6ef5,#be4bdb,#f03e3e)}' +
    '.cv-rainbow2{background:conic-gradient(#f03e3e,#fab005,#40c057,#15aabf,#4c6ef5,#be4bdb,#f03e3e)}' +
    '.cv-rainbow input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;padding:0;border:0}' +
    '.cv-rainbow::after{content:"+";color:#fff;font-weight:800;font-size:16px;line-height:1;text-shadow:0 1px 2px rgba(0,0,0,.45);pointer-events:none}' +
    '.cv-cgrid .cv-tool{background:var(--surface-2,rgba(128,128,128,.15))}' +
    '.cv-nonesw{background:linear-gradient(135deg,transparent 45%,#e03131 45%,#e03131 55%,transparent 55%),repeating-conic-gradient(#d0d0d0 0 25%,#fff 0 50%) 0 0/10px 10px}' +
    '.cv-hex{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:10px}' +
    '.cv-hex:focus-within{border-color:var(--acc,#ff7a45)}' +
    '.cv-hexsw{width:18px;height:18px;border-radius:5px;box-shadow:inset 0 0 0 1px rgba(128,128,128,.45);flex:none}' +
    '.cv-hex input{flex:1;border:0;background:none;color:var(--ink);font:600 13px var(--f-mono,monospace);outline:0;min-width:0;padding:0}' +
    '.cv-dash{display:flex;gap:6px}' +
    '.cv-dash button{width:48px;height:40px;border-radius:10px;border:1px solid var(--nb,rgba(128,128,128,.3));background:transparent;color:var(--ink);display:grid;place-items:center;cursor:pointer;padding:0}' +
    '.cv-dash button:hover{background:var(--surface-2,rgba(128,128,128,.12))}' +
    '.cv-dash button.on{border-color:var(--acc,#ff7a45);box-shadow:inset 0 0 0 1px var(--acc,#ff7a45)}' +
    '.cv-sl{display:grid;gap:6px;min-width:250px}' +
    '.cv-sl>span{font-size:12.5px;color:var(--muted);font-weight:600}' +
    '.cv-sl .cv-row{flex-wrap:nowrap;gap:12px}' +
    '.cv-sl input[type=range]{min-width:0}' +
    '.cv-nb{width:50px;height:34px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:9px;background:var(--bg);color:var(--ink);text-align:center;font-weight:700;font-size:13px;outline:0;flex:none}' +
    '.cv-nb:focus{border-color:var(--acc,#ff7a45)}' +
    '.cv-tog{display:flex;align-items:center;justify-content:space-between;font-size:13px;cursor:pointer;gap:10px}' +
    '.cv-tog input{display:none}' +
    '.cv-tog i{width:36px;height:21px;border-radius:99px;background:var(--surface-2,rgba(128,128,128,.35));position:relative;transition:background .15s;flex:none}' +
    '.cv-tog i::after{content:"";position:absolute;left:2.5px;top:2.5px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.3)}' +
    '.cv-tog input:checked+i{background:var(--acc,#ff7a45)}' +
    '.cv-tog input:checked+i::after{transform:translateX(15px)}' +
    '.cv-heads{display:grid;grid-template-columns:repeat(5,42px);gap:4px}' +
    '.cv-heads button{width:42px;height:38px;border:0;border-radius:9px;background:transparent;color:var(--ink);display:grid;place-items:center;cursor:pointer;padding:0}' +
    '.cv-heads button:hover{background:var(--surface-2,rgba(128,128,128,.15))}' +
    '.cv-heads button.on{background:color-mix(in srgb,var(--acc,#ff7a45) 22%,transparent);color:var(--acc,#ff7a45)}' +
    '.cv-pill{left:0;top:0;padding:3px;border-radius:999px;gap:1px;will-change:transform}' +
    '.cv-pill[hidden]{display:none}' +
    '.cv-pill .cv-b{width:32px;height:32px;border-radius:50%}' +
    '.cv-layers{position:absolute;z-index:6;right:12px;top:12px;bottom:62px;width:272px;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.22);overflow:hidden}' +
    '.cv-layers[hidden]{display:none}' +
    '.cv-lh{display:flex;align-items:center;gap:6px;padding:6px 6px 0 14px;border-bottom:1px solid var(--nb,rgba(128,128,128,.25))}' +
    '.cv-tabs{display:flex;gap:16px;flex:1}' +
    '.cv-tabs button{border:0;background:none;color:var(--muted);font-weight:700;font-size:13px;padding:9px 2px;border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer}' +
    '.cv-tabs button.on{color:var(--ink);border-bottom-color:var(--acc,#ff7a45)}' +
    '.cv-lbody{flex:1;overflow-y:auto;padding:10px 10px 12px;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:8px}' +
    '.cv-lbody h6{margin:4px 0 0;font-size:12px;font-weight:700;color:var(--ink)}' +
    '.cv-seg2{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;border-radius:10px;background:var(--surface-2,rgba(128,128,128,.14))}' +
    '.cv-seg2 button{height:28px;border:0;border-radius:7px;background:transparent;color:var(--muted);font-weight:650;font-size:12.5px;cursor:pointer}' +
    '.cv-seg2 button.on{background:var(--bg);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.2)}' +
    '.cv-seg2 button:disabled{opacity:.45;cursor:default}' +
    '.cv-ll{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;position:relative}' +
    '.cv-lr{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:10px;background:var(--surface-2,rgba(128,128,128,.12));border:1.5px solid transparent;cursor:pointer;touch-action:none;user-select:none}' +
    '.cv-lr:hover{border-color:color-mix(in srgb,var(--acc,#ff7a45) 45%,transparent)}' +
    '.cv-lr.on{border-color:var(--acc,#ff7a45)}' +
    '.cv-lr.off .cv-thw,.cv-lr.off .cv-ln{opacity:.4}' +
    '.cv-lr.drag{opacity:.5}' +
    '.cv-grip{color:var(--muted);cursor:grab;display:grid;flex:none}' +
    '.cv-thw{width:72px;height:44px;border-radius:6px;flex:none;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(128,128,128,.25)}' +
    '.cv-th{width:72px;height:44px;display:block}' +
    '.cv-ln{flex:1;min-width:0;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cv-lb{width:26px;height:26px;border:0;border-radius:7px;background:transparent;color:var(--muted);display:grid;place-items:center;cursor:pointer;opacity:0;flex:none;padding:0}' +
    '.cv-lr:hover .cv-lb,.cv-lb.act{opacity:1}' +
    '.cv-lb:hover{background:var(--bg);color:var(--ink)}' +
    '.cv-ldrop{position:absolute;left:0;right:0;height:3px;background:var(--acc,#ff7a45);border-radius:2px;pointer-events:none}' +
    '.cv-lnone{font-size:13px;color:var(--muted);text-align:center;padding:16px 0;margin:0}' +
    '.cv-agrid{display:grid;grid-template-columns:1fr 1fr;gap:6px}' +
    '.cv-agrid button{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:9px;background:transparent;color:var(--ink);font-size:12.5px;font-weight:600;cursor:pointer}' +
    '.cv-agrid button:hover{background:var(--surface-2,rgba(128,128,128,.12))}' +
    '.cv-agrid button:disabled{opacity:.4;cursor:default;background:transparent}' +
    '.cv-tbl-wrap{max-height:300px;overflow:auto}' +
    '.cv .cv-tbl{border-collapse:separate!important;border-spacing:3px;width:auto!important;margin:0!important;table-layout:auto!important;background:none!important;border:0!important;font-size:13px}' +
    '.cv .cv-tbl th,.cv .cv-tbl td,.cv .cv-tbl tr{border:0!important;background:transparent!important;padding:0!important;min-width:0!important;width:auto!important;vertical-align:middle}' +
    '.cv-tbl th{position:relative;font-weight:400}' +
    '.cv-tbl input{width:96px;height:30px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:7px;background:var(--bg);color:var(--ink);padding:0 8px;font-size:13px;outline:0}' +
    '.cv-tbl input:focus{border-color:var(--acc,#ff7a45)}' +
    '.cv-tbl th input{font-weight:700;padding-right:22px}' +
    '.cv-tbl td input[inputmode]{width:70px;text-align:right;font-variant-numeric:tabular-nums}' +
    '.cv-x{width:22px;height:22px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer;font-size:15px;line-height:1;padding:0}' +
    '.cv-x:hover{background:var(--surface-2,rgba(128,128,128,.15));color:var(--ink)}' +
    '.cv-tbl th .cv-x{position:absolute;right:4px;top:7px}' +
    '.cv-pill-b{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;border:1px solid var(--nb,rgba(128,128,128,.3));border-radius:999px;background:transparent;color:var(--ink);font-size:12.5px;font-weight:650;cursor:pointer}' +
    '.cv-pill-b:hover{background:var(--surface-2,rgba(128,128,128,.12))}' +
    '.cv-note{margin-left:auto;color:var(--muted);font-size:11.5px}' +
    '.cv-emb .cv-layers{top:8px;bottom:52px;right:8px;width:250px}' +
    /* the AI's version of an item's words, laid over it; and the marks under wrong words while typing */
    '.cv-sug{position:absolute;left:0;top:0;z-index:7;display:flex;flex-direction:column;box-sizing:border-box;max-height:calc(100% - 24px);padding:12px 14px 10px;border-radius:14px;background:color-mix(in srgb,#2f9e44 7%,var(--bg));color:var(--ink);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,#2f9e44 45%,transparent),0 14px 40px rgba(0,0,0,.28)}.cv-sug.busy{background:color-mix(in srgb,var(--acc) 6%,var(--bg));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--acc) 40%,transparent),0 14px 40px rgba(0,0,0,.28)}' +
    '.cv-sug .sug-b{overflow:auto;min-height:0;overscroll-behavior:contain;line-height:1.4;user-select:text;-webkit-user-select:text}.cv-sug p{margin:0 0 .5em}.cv-sug ul,.cv-sug ol{margin:0;padding-left:1.3em}.cv-sug li{margin:.15em 0}.cv-sug pre{margin:0;white-space:pre-wrap;font:13px/1.5 var(--f-mono,ui-monospace,monospace)}.cv-sug table{border-collapse:collapse;width:100%;font-size:14px}.cv-sug td,.cv-sug th{border:1px solid var(--nb);padding:5px 8px;text-align:left}.cv-sug .sug-bar{position:static;flex:none;box-shadow:none;margin-top:10px}' +
    '.cv-sp{position:absolute;z-index:3;margin:0;padding:0;overflow:hidden;pointer-events:none;color:transparent;transform-origin:0 0;white-space:pre-wrap;word-break:break-word}.cv-sp[hidden]{display:none}.cv-sp u{text-decoration:underline wavy #e03131;text-decoration-thickness:1.5px;text-underline-offset:.14em;text-decoration-skip-ink:none}.cv-sp u.g{text-decoration-color:#3b8cff}' +
    '.cv-ro .cv-rail,.cv-ro .cv-props{display:none}' +
    '.cv-cx{min-width:210px;display:grid}.cv-cx hr{border:0;border-top:1px solid var(--cv-line,rgba(128,128,128,.25));margin:4px 2px}.cv-cx .cv-item{padding:6px 9px}' +
    '.cv-pv .cv-rail,.cv-pv .cv-props,.cv-pv .cv-br,.cv-pv .cv-pill,.cv-pv .cv-layers,.cv-pv .cv-hint,.cv-pv .cv-title,.cv-pv .cv-pop,.cv-pv .cv-ta,.cv-pv .cv-cell{display:none!important}.cv-pv canvas.cv-c{pointer-events:none}' +
    '.cv-emb .cv-title{display:none}.cv-emb .cv-rail{left:8px;max-height:calc(100% - 16px);overflow-y:auto;scrollbar-width:none}.cv-emb .cv-rail .cv-b{width:32px;height:32px}.cv-emb .cv-props{top:8px}.cv-emb .cv-br{right:8px;bottom:8px}.cv-emb .cv-hint{display:none}' +
    '@media (max-width:700px){.cv-rail{top:auto;bottom:62px;left:50%;transform:translateX(-50%);flex-direction:row;max-width:calc(100% - 20px);overflow-x:auto}.cv-rail .cv-sep{width:1px;height:22px;margin:0 3px}.cv-props{top:58px;max-width:calc(100% - 20px)}.cv-title{max-width:170px}.cv-title input{width:150px;min-width:0}.cv-hint{display:none}.cv-br{bottom:10px;right:10px}.cv-br [data-b=zout],.cv-br [data-b=zin]{display:none}.cv-br .cv-b{width:32px}}';

  var measureCtx = document.createElement("canvas").getContext("2d");
  function fontStack(id) { var F = window.NotesFonts; if (!F) return "system-ui,sans-serif"; var f = F.of(id || "inter"); F.load(f); return f.stack; }
  var lhOf = function (it) { return it.lh || LH; }, spaced = "letterSpacing" in measureCtx, space = function (c, it) { if (spaced) c.letterSpacing = it.ls ? (it.ls * it.size).toFixed(2) + "px" : "0px"; };
  /* pictures are shared by every canvas on the page */
  var PICS = {}; function picOf(src, then) { var im = PICS[src]; if (!im) { im = PICS[src] = new Image(); im.src = src; } if (then && !im.complete) im.addEventListener("load", then, { once: true }); return im; }
  function fontStr(it, z) { return (it.italic ? "italic " : "") + (it.bold ? "700 " : "400 ") + (it.size * (z || 1)) + "px " + fontStack(it.font); }
  /* wrap text to a width (in world units); maxW null means no wrapping */
  function wrap(text, it, maxW) {
    measureCtx.font = fontStr(it); space(measureCtx, it);
    var out = [];
    String(text || "").split("\n").forEach(function (para) {
      if (maxW == null) { out.push(para); return; }
      var words = para.split(/(\s+)/), line = "";
      words.forEach(function (w) {
        if (!w) return;
        var t = line + w;
        if (measureCtx.measureText(t).width > maxW && line.trim()) { out.push(line.replace(/\s+$/, "")); line = w.replace(/^\s+/, ""); }
        else line = t;
        while (measureCtx.measureText(line).width > maxW && line.length > 1) { /* a very long word: break it */
          var k = line.length; while (k > 1 && measureCtx.measureText(line.slice(0, k)).width > maxW) k--;
          out.push(line.slice(0, k)); line = line.slice(k);
        }
      });
      out.push(line);
    });
    return out;
  }
  function textWidth(lines, it) { measureCtx.font = fontStr(it); space(measureCtx, it); var w = 0; lines.forEach(function (l) { w = Math.max(w, measureCtx.measureText(l).width); }); return w; }

  function mount(host, doc, opt) {
    opt = opt || {};
    if (!document.getElementById("cv-css")) { var st = document.createElement("style"); st.id = "cv-css"; st.textContent = CSS; document.head.appendChild(st); }
    doc = doc && Array.isArray(doc.items) ? doc : { v: 1, board: null, grid: "dots", items: [] };
    if (!doc.board) { var th = document.documentElement.getAttribute("data-theme"); doc.board = (th ? th === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "white"; }
    if (!doc.grid) doc.grid = "dots";
    var ro = !!opt.readOnly, emb = !!opt.embedded, pv = !!opt.preview, PG = opt.page || null;
    var isFull = function () { return emb && !!host.closest(".full"); };

    host.innerHTML = '<div class="cv' + (ro ? " cv-ro" : "") + (emb ? " cv-emb" : "") + (pv ? " cv-pv" : "") + '">' +
      '<canvas class="cv-c" tabindex="0" aria-label="Canvas. Use the tools on the left to draw, add shapes and text."></canvas>' +
      '<div class="cv-fl cv-title"><input type="text" placeholder="Untitled canvas" aria-label="Canvas title" maxlength="200"></div>' +
      '<div class="cv-fl cv-rail" role="toolbar" aria-label="Tools"></div>' +
      '<div class="cv-fl cv-props" role="toolbar" aria-label="Style"></div>' +
      '<div class="cv-fl cv-br"></div>' +
      '<div class="cv-hint"></div>' +
      '<div class="cv-fl cv-pill" hidden role="toolbar" aria-label="Selection"></div>' +
      '<div class="cv-layers" hidden role="dialog" aria-label="Layers"><div class="cv-lh"><div class="cv-tabs"><button type="button" data-lt="layers">Layers</button><button type="button" data-lt="arrange">Arrange</button></div><button type="button" class="cv-b" data-lclose aria-label="Close" data-tip="Close">' + ico("plus", 16).replace("<svg", '<svg style="transform:rotate(45deg)"') + "</button></div><div class=\"cv-lbody\"></div></div>" +
      '<div class="cv-pop" hidden></div>' +
      '<div class="cv-sp" hidden aria-hidden="true"></div><textarea class="cv-ta" hidden spellcheck="' + !opt.spell + '"></textarea>' +
      '<input type="file" accept="image/*" multiple hidden></div>';
    var root = host.firstChild, cv = root.querySelector("canvas"), ctx = cv.getContext("2d");
    var rail = root.querySelector(".cv-rail"), props = root.querySelector(".cv-props"), br = root.querySelector(".cv-br"), hintEl = root.querySelector(".cv-hint");
    var pill = root.querySelector(".cv-pill"), layersEl = root.querySelector(".cv-layers");
    var pop = root.querySelector(".cv-pop"), ta = root.querySelector(".cv-ta"), spEl = root.querySelector(".cv-sp"), fileIn = root.querySelector("input[type=file]"), titleIn = root.querySelector(".cv-title input");
    titleIn.value = opt.title || "";
    titleIn.readOnly = ro;
    titleIn.addEventListener("input", function () { if (opt.onTitle) opt.onTitle(titleIn.value); });
    titleIn.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); cv.focus(); } });

    var view = { x: 0, y: 0, z: 1 }, W = 0, H = 0;
    var sel = [], tool = "select", shapeKind = "rect", spaceDown = false, editing = null, guides = [], hover = null;
    var style = { stroke: null, fill: "none", sw: 4, dash: "solid", op: 1, font: "inter", size: 28, bold: false, italic: false, align: "left", rad: 12, sticky: STICKY[0], hlColor: "#ffd43b", hlw: 20, pw: 3, cap: "round", route: "straight" };
    /* new words look like the last ones you made, also after a reload. Pages have sizes of their own */
    var TEXTK = "hub-canvas-text"; if (!PG && !ro) try { var tx0 = JSON.parse(localStorage.getItem(TEXTK)); if (tx0) { style.size = clamp(+tx0.size || 28, 8, 400); style.font = String(tx0.font || "inter"); } } catch (e) {}
    function keepText() { if (!PG && !ro) try { localStorage.setItem(TEXTK, JSON.stringify({ size: style.size, font: style.font })); } catch (e) {} }
    var undo = [], redo = [], imgs = {}, clip = null, drag = null, pointers = {}, pinch = null, raf = 0;
    var board = function () { if (PG) return { v: "page", bg: doc.bg || "#ffffff", dark: isDark(doc.bg || "#ffffff") }; if (doc.board === "custom" && doc.bg) return { v: "custom", bg: doc.bg, dark: isDark(doc.bg) }; for (var i = 0; i < BOARDS.length; i++) if (BOARDS[i].v === doc.board) return BOARDS[i]; return BOARDS[0]; };
    var inkDefault = function () { return board().dark ? "#f1f3f5" : "#1e1e1e"; };
    var acc = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || "#ff7a45", acc0 = acc;
    /* a white accent on a white board can't be seen: blue there */
    function accent() { var h = /^#[0-9a-f]{3}$/i.test(acc0) ? "#" + acc0.slice(1).replace(/./g, "$&$&") : acc0; acc = /^#[0-9a-f]{6}/i.test(h) && isDark(h) === board().dark && Math.min.apply(null, [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); })) + 40 > Math.max.apply(null, [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); })) ? "#3b8cff" : acc0; }
    var items = function () { return doc.items; };
    var byId = function (id) { for (var i = 0; i < doc.items.length; i++) if (doc.items[i].id === id) return doc.items[i]; return null; };
    var selItems = function () { return sel.map(byId).filter(Boolean); };

    /* ---------- history ---------- */
    var snap = function () { return doc.items.map(function (it) { var c = Object.assign({}, it); if (it.pts) c.pts = it.pts.map(function (p) { return p.slice(); }); if (it.cells) c.cells = it.cells.map(function (r) { return r.slice(); }); if (it.labels) c.labels = it.labels.slice(); if (it.series) c.series = it.series.map(function (s) { return Object.assign({}, s, { values: s.values.slice() }); }); return c; }); };
    var base = snap();
    function commit() {
      undo.push(base); if (undo.length > 120) undo.shift(); redo = []; base = snap();
      changed(); paintBar(); if (typeof layersSoon === "function") layersSoon();
    }
    function restore(state) { doc.items = state; base = snap(); sel = sel.filter(byId); changed(); paintProps(); paintBar(); }
    function settle() { if (editing) endEdit(); if (cellEd) saveCell(true); }
    function doUndo() { settle(); if (!undo.length) return; redo.push(snap()); restore(undo.pop()); }
    function doRedo() { settle(); if (!redo.length) return; undo.push(snap()); restore(redo.pop()); }
    var saveT = 0;
    function changed() { draw(); clearTimeout(saveT); saveT = setTimeout(function () { saveT = 0; if (opt.onChange) opt.onChange(doc); }, 350); }

    /* ---------- geometry ---------- */
    var toWorld = function (sx, sy) { return { x: (sx - view.x) / view.z, y: (sy - view.y) / view.z }; };
    var toScreen = function (x, y) { return { x: x * view.z + view.x, y: y * view.z + view.y }; };
    function ptsBox(pts, pad) { var a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; pts.forEach(function (p) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); }); pad = pad || 0; return { x: a - pad, y: b - pad, w: c - a + 2 * pad, h: d - b + 2 * pad }; }
    function corners(it) {
      var cx = it.x + it.w / 2, cy = it.y + it.h / 2, c = Math.cos(it.rot || 0), s = Math.sin(it.rot || 0);
      return [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]].map(function (p) { var dx = p[0] - cx, dy = p[1] - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; });
    }
    var isLine = function (it) { return it.type === "line" || it.type === "arrow"; };
    function bbox(it) { return it.pts ? ptsBox(isLine(it) ? linePts(it) : it.pts, (it.sw || 2) / 2) : ptsBox(corners(it)); }
    /* ---------- connectors: a line end can stick to a shape's edge dot (n, e, s, w) and follows it ---------- */
    function anchorPt(t, side) { var c = corners(t), m = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }; return side === "n" ? m(c[0], c[1]) : side === "e" ? m(c[1], c[2]) : side === "s" ? m(c[2], c[3]) : side === "w" ? m(c[3], c[0]) : [t.x + t.w / 2, t.y + t.h / 2]; }
    function sideVec(t, side) { var r = t.rot || 0, v = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side] || [0, 0]; return [v[0] * Math.cos(r) - v[1] * Math.sin(r), v[0] * Math.sin(r) + v[1] * Math.cos(r)]; }
    /* the outline of a thing, in parts of its box (0 to 1), and the four places on it that pull hardest */
    function rim(it) {
      var P = [], i, a, k;
      if (it.type === "ellipse") { for (i = 0; i < 72; i++) { a = i * Math.PI / 36; P.push([0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2]); } return P; }
      if (it.type === "tri") return [[0.5, 0], [1, 1], [0, 1]]; if (it.type === "diamond") return [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]; if (it.type === "hex") return [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]];
      if (it.type === "star") { for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; k = i % 2 ? 0.21 : 0.5; P.push([0.5 + Math.cos(a) * k, 0.54 + Math.sin(a) * k]); } return P; }
      var r = it.type === "rect" || it.type === "image" ? radOf(it) : 0, rx = r / (it.w || 1), ry = r / (it.h || 1); if (!r) return [[0, 0], [1, 0], [1, 1], [0, 1]];
      [[1 - rx, ry, -90], [1 - rx, 1 - ry, 0], [rx, 1 - ry, 90], [rx, ry, 180]].forEach(function (c) { for (var j = 0; j <= 6; j++) { var q = (c[2] + j * 15) * Math.PI / 180; P.push([c[0] + Math.cos(q) * rx, c[1] + Math.sin(q) * ry]); } }); return P;
    }
    function dotsOf(t) { return t.type === "tri" ? { n: [0.5, 0], e: [0.75, 0.5], s: [0.5, 1], w: [0.25, 0.5] } : t.type === "star" ? { n: [0.5, 0.04], e: [0.9755, 0.3855], s: [0.5, 0.75], w: [0.0245, 0.3855] } : { n: [0.5, 0], e: [1, 0.5], s: [0.5, 1], w: [0, 0.5] }; }
    function uvPt(t, u, v) { var cx = t.x + t.w / 2, cy = t.y + t.h / 2, dx = (u - 0.5) * t.w, dy = (v - 0.5) * t.h, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0); return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }
    function linkPt(t, L) { return L.u == null ? anchorPt(t, L.side) : uvPt(t, L.u, L.v); }
    function syncLinks() {
      doc.items.forEach(function (it) {
        if (!it.pts || !isLine(it)) return;
        ["a", "b"].forEach(function (k) { var L = it[k]; if (!L) return; var t = byId(L.id); if (!t || !BOXY[t.type]) { delete it[k]; return; } if (!t.hidden) it.pts[k === "a" ? 0 : it.pts.length - 1] = linkPt(t, L); });
      });
    }
    /* the closest place on a path. With other (where the line starts), a place close by that makes the line dead straight up or across wins */
    function onPath(P, closed, p, other) {
      var best = null, al = null, z = view.z;
      for (var i = closed ? 0 : 1; i < P.length; i++) {
        var A = P[closed ? i : i - 1], B = P[closed ? (i + 1) % P.length : i], dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy, t = l ? clamp(((p.x - A[0]) * dx + (p.y - A[1]) * dy) / l, 0, 1) : 0, q = [A[0] + dx * t, A[1] + dy * t], d = Math.hypot(q[0] - p.x, q[1] - p.y);
        if (!best || d < best.d) best = { pt: q, d: d, n: [dy, -dx] };
        if (other) [0, 1].forEach(function (k) { var len = k ? dy : dx, f = (other[k] - A[k]) / len; if (Math.abs(len) < 0.01 || f < 0 || f > 1) return; var w = [A[0] + dx * f, A[1] + dy * f], e = Math.hypot(w[0] - p.x, w[1] - p.y); if (!al || e < al.e) al = { pt: w, e: e, n: [dy, -dx] }; });
      }
      if (al && Math.hypot(al.pt[0] - best.pt[0], al.pt[1] - best.pt[1]) * z < 9) { best.pt = al.pt; best.n = al.n; } return best;
    }
    /* a box with other things in it: only its edge pulls, not everything inside it */
    function holds(t) { var b = bbox(t); return doc.items.some(function (o) { if (o === t || o.hidden || o.pts || o.type === "text") return false; var q = bbox(o); return q.x >= b.x && q.y >= b.y && q.x + q.w <= b.x + b.w && q.y + q.h <= b.y + b.h && q.w * q.h < b.w * b.h * 0.9; }); }
    function linkAt(p, line, other, skip) {
      var best = null, z = view.z, far = 24 / z;
      for (var i = doc.items.length - 1; i >= 0; i--) {
        var t = doc.items[i]; if (t === line || t.id === skip || t.hidden || !BOXY[t.type]) continue; var b = bbox(t); if (p.x < b.x - far || p.y < b.y - far || p.x > b.x + b.w + far || p.y > b.y + b.h + far) continue;
        var body = hit(t, p, 0) && !holds(t), q = onPath(rim(t).map(function (u) { return uvPt(t, u[0], u[1]); }), true, p, other), D = dotsOf(t), dot = null;
        ["n", "e", "s", "w"].forEach(function (sd) { var c = uvPt(t, D[sd][0], D[sd][1]), d = Math.hypot(c[0] - p.x, c[1] - p.y), lim = clamp((sd === "n" || sd === "s" ? t.w : t.h) * z * 0.2, 6, 22) / z; if (d < lim && (!dot || d < dot.d)) dot = { side: sd, pt: c, d: d }; });
        if (!body && !dot && q.d > (t.type === "text" ? 5 : 14) / z) continue; var score = Math.min(q.d, 14 / z); if (best && score >= best.d) { if (body) break; continue; }
        if (dot) { best = { id: t.id, side: dot.side, pt: dot.pt, d: score, t: t }; if (t.type === "tri" || t.type === "star") { best.u = D[dot.side][0]; best.v = D[dot.side][1]; } }
        else {
          var lp = toLocal(t, { x: q.pt[0], y: q.pt[1] }), r = -(t.rot || 0), nx = q.n[0] * Math.cos(r) - q.n[1] * Math.sin(r), ny = q.n[0] * Math.sin(r) + q.n[1] * Math.cos(r);
          best = { id: t.id, side: Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? "e" : "w") : ny > 0 ? "s" : "n", u: Math.round((lp.x - t.x) / (t.w || 1) * 1e4) / 1e4, v: Math.round((lp.y - t.y) / (t.h || 1) * 1e4) / 1e4, pt: q.pt, d: score, t: t };
        }
        if (body) break;
      }
      return best;
    }
    function linkOf(L) { return L.u == null ? { id: L.id, side: L.side } : { id: L.id, side: L.side, u: L.u, v: L.v }; }
    /* where the end of a line goes: a thing's edge (and it stays on it), else the end of another line, so corners meet, else that line, else straight up or across from its other end */
    function magnet(p, line, other, skip) {
      var o = other && (line.route || "straight") === "straight" ? other : null, L = linkAt(p, line, o, skip), best = null, tip = null, z = view.z; if (L) return L;
      doc.items.forEach(function (t) { if (t === line || t.hidden || !isLine(t)) return; var P = linePts(t); [P[0], P[P.length - 1]].forEach(function (e) { var d = Math.hypot(e[0] - p.x, e[1] - p.y) * z; if (d < 9 && (!tip || d < tip.d)) tip = { pt: e.slice(), d: d }; }); }); if (tip) return { pt: tip.pt };
      doc.items.forEach(function (t) { if (t === line || t.hidden || !isLine(t)) return; var q = onPath(linePts(t), false, p, o); if (q && q.d * z < 9 && (!best || q.d < best.d)) best = q; }); if (best) return { pt: best.pt };
      if (o) { var dx = Math.abs(p.x - o[0]) * z, dy = Math.abs(p.y - o[1]) * z; if (dx < 7 && dy > 20) return { pt: [o[0], p.y] }; if (dy < 7 && dx > 20) return { pt: [p.x, o[1]] }; }
      return null;
    }
    /* the path a line is drawn along: straight, elbowed or curved */
    function endDirs(it) {
      var a = it.pts[0], b = it.pts[it.pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], hor = Math.abs(dx) >= Math.abs(dy);
      var ta = it.a && byId(it.a.id), tb = it.b && byId(it.b.id), sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
      return { a: a, b: b, da: ta ? sideVec(ta, it.a.side) : hor ? [sx, 0] : [0, sy], db: tb ? sideVec(tb, it.b.side) : hor ? [-sx, 0] : [0, -sy], linked: !!(ta || tb) };
    }
    function linePts(it) {
      if (!it.route || it.route === "straight" || it.pts.length !== 2) return it.pts;
      var E = endDirs(it), a = E.a, b = E.b;
      if (it.route === "curve") {
        var d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(30, d * 0.45), c1 = [a[0] + E.da[0] * k, a[1] + E.da[1] * k], c2 = [b[0] + E.db[0] * k, b[1] + E.db[1] * k], out = [];
        for (var i = 0; i <= 32; i++) { var t = i / 32, u = 1 - t; out.push([u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1]]); }
        return out;
      }
      var st = E.linked ? 22 : 0, a1 = [a[0] + E.da[0] * st, a[1] + E.da[1] * st], b1 = [b[0] + E.db[0] * st, b[1] + E.db[1] * st];
      var ha = Math.abs(E.da[0]) > Math.abs(E.da[1]), hb = Math.abs(E.db[0]) > Math.abs(E.db[1]), mid;
      if (ha && hb) { var mx = (a1[0] + b1[0]) / 2; mid = [[mx, a1[1]], [mx, b1[1]]]; }
      else if (!ha && !hb) { var my = (a1[1] + b1[1]) / 2; mid = [[a1[0], my], [b1[0], my]]; }
      else if (ha) mid = [[b1[0], a1[1]]];
      else mid = [[a1[0], b1[1]]];
      var all = [a, a1].concat(mid, [b1, b]), clean = [];
      all.forEach(function (q) { var l = clean[clean.length - 1]; if (!l || Math.abs(l[0] - q[0]) > 0.01 || Math.abs(l[1] - q[1]) > 0.01) clean.push(q); });
      var res = [clean[0]];
      for (var j = 1; j < clean.length - 1; j++) { var p0 = res[res.length - 1], p1 = clean[j], p2 = clean[j + 1]; if (Math.abs((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])) > 0.01) res.push(p1); }
      if (clean.length > 1) res.push(clean[clean.length - 1]);
      return res;
    }
    function unionBox(list) { var all = []; list.forEach(function (it) { var b = bbox(it); all.push([b.x, b.y], [b.x + b.w, b.y + b.h]); }); return all.length ? ptsBox(all) : null; }
    function toLocal(it, p) { var cx = it.x + it.w / 2, cy = it.y + it.h / 2, c = Math.cos(-(it.rot || 0)), s = Math.sin(-(it.rot || 0)), dx = p.x - cx, dy = p.y - cy; return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c }; }
    function segDist(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l, 0, 1) : 0; var x = a[0] + t * dx - p.x, y = a[1] + t * dy - p.y; return Math.sqrt(x * x + y * y); }
    function hit(it, p, tol) {
      if (it.pts) { var P2 = isLine(it) ? linePts(it) : it.pts; for (var i = 1; i < P2.length; i++) if (segDist(p, P2[i - 1], P2[i]) <= tol + (it.sw || 2) / 2) return true; return P2.length === 1 && Math.hypot(p.x - P2[0][0], p.y - P2[0][1]) < tol + it.sw; }
      var l = toLocal(it, p);
      return l.x >= it.x - tol && l.x <= it.x + it.w + tol && l.y >= it.y - tol && l.y <= it.y + it.h + tol;
    }
    /* does the drag box (a..b) touch the item anywhere? Lines and drawings by their stroke, everything else by its (turned) box */
    function touches(it, a, b) {
      var line = !!it.pts, P = line ? (isLine(it) ? linePts(it) : it.pts) : corners(it), t = line ? (it.sw || 2) / 2 : 0, x0 = a.x - t, y0 = a.y - t, x1 = b.x + t, y1 = b.y + t;
      var inBox = function (q) { return q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1; }; if (P.some(inBox)) return true;
      for (var i = line ? 1 : 0; i < P.length; i++) { /* does this edge pass through the box? */
        var A = P[i], B = P[line ? i - 1 : (i + 1) % P.length], dx = B[0] - A[0], dy = B[1] - A[1], lo = 0, hi = 1, ok = true;
        [[-dx, A[0] - x0], [dx, x1 - A[0]], [-dy, A[1] - y0], [dy, y1 - A[1]]].forEach(function (e) { if (!e[0]) { if (e[1] < 0) ok = false; return; } var r = e[1] / e[0]; if (e[0] < 0) lo = Math.max(lo, r); else hi = Math.min(hi, r); });
        if (ok && lo <= hi) return true;
      }
      return !line && hit(it, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, 0); /* the box is wholly inside it */
    }
    function topAt(p) { var tol = 5 / view.z; for (var i = doc.items.length - 1; i >= 0; i--) if (!doc.items[i].hidden && hit(doc.items[i], p, tol)) return doc.items[i]; return null; }
    function textLayout(it) {
      if (it.type === "code") { var cl = String(it.text || "").replace(/\t/g, "  ").split("\n"); return { lines: cl, ind: 0, pad: it.size * 0.95, h: cl.length * it.size * lhOf(it), w: textWidth(cl, it) }; }
      if (it.type === "callout") { var cp = it.size * 0.85, ci = it.size * 1.75, cw = wrap(it.text, it, Math.max(10, it.w - cp * 2 - ci)); return { lines: cw, ind: ci, pad: cp, h: cw.length * it.size * lhOf(it), w: textWidth(cw, it) + ci }; }
      var pad = it.type === "sticky" ? 16 : TEXTY[it.type] && it.type !== "text" ? 10 : 0;
      var maxW = it.type === "text" ? (it.auto ? null : it.w) : Math.max(10, it.w - pad * 2);
      /* bullets and numbers hang to the left of the words */
      if (it.list) { var ind = it.size * (it.list === "ol" ? 1.5 : 1.1), ls = [], mk = [], n = 0; String(it.text || "").split("\n").forEach(function (q) { var w = wrap(q, it, maxW == null ? null : Math.max(10, maxW - ind)); if (q.trim()) n++; w.forEach(function (l, i) { ls.push(l); mk.push(i || !q.trim() ? "" : it.list === "ol" ? n + "." : "\u2022"); }); }); return { lines: ls, marks: mk, ind: ind, pad: pad, h: ls.length * it.size * lhOf(it), w: textWidth(ls, it) + ind }; }
      var lines = wrap(it.text, it, maxW);
      return { lines: lines, ind: 0, pad: pad, h: lines.length * it.size * lhOf(it), w: textWidth(lines, it) };
    }
    function fitText(it) {
      if (it.type === "math") { var e = window.HubMath && it.tex ? HubMath.pic(it.tex, draw) : null; if (e && e.ok) { it.w = e.w * it.size / e.em; it.h = e.h * it.size / e.em; } return; }
      if (it.type === "code" || it.type === "callout") { var q = textLayout(it); if (it.type === "code") it.w = Math.max(it.size * 16, q.w + q.pad * 2 + 2); it.h = q.h + q.pad * 2; return; }
      if (it.type !== "text") return; var L = textLayout(it); if (it.auto) it.w = Math.max(it.size * 0.6, L.w + 2); it.h = Math.max(it.size * lhOf(it), L.h); }

    /* ---------- drawing ---------- */
    function resize() {
      var r = root.getBoundingClientRect(); W = r.width; H = r.height;
      var d = DPR(); cv.width = Math.round(W * d); cv.height = Math.round(H * d); draw(); railFit(); seat(); hintEl.style.display = W < 960 ? "none" : "";
    }
    /* not tall enough for all the tools in one column: two */
    /* a short window: smaller buttons first, then two columns */
    function railFit() { var over = function () { return W > 700 && H > 0 && rail.scrollHeight > H - 24; }; rail.classList.remove("two", "slim"); if (over()) rail.classList.add("slim"); if (over()) { rail.classList.remove("slim"); rail.classList.add("two"); } }
    function draw() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; render(); }); }
    function dashOf(it) { var w = it.sw || 2; return it.dash === "dash" ? [w * 3.2, w * 2.4] : it.dash === "sdash" ? [w * 1.4, w * 1.7] : it.dash === "dot" ? [0.01, w * 2.2] : []; }
    function radOf(it) { var m = Math.min(Math.abs(it.w), Math.abs(it.h)); return Math.min(it.rad != null ? it.rad : it.r ? m * 0.16 : 0, m / 2); }
    function shapePath(c, it) {
      var x = it.x, y = it.y, w = it.w, h = it.h, cx = x + w / 2, cy = y + h / 2;
      c.beginPath();
      if (it.type === "rect") { var r = radOf(it); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
      else if (it.type === "ellipse") c.ellipse(cx, cy, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      else if (it.type === "tri") { c.moveTo(cx, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); }
      else if (it.type === "diamond") { c.moveTo(cx, y); c.lineTo(x + w, cy); c.lineTo(cx, y + h); c.lineTo(x, cy); c.closePath(); }
      else if (it.type === "hex") { c.moveTo(x + w * 0.25, y); c.lineTo(x + w * 0.75, y); c.lineTo(x + w, cy); c.lineTo(x + w * 0.75, y + h); c.lineTo(x + w * 0.25, y + h); c.lineTo(x, cy); c.closePath(); }
      else if (it.type === "star") { for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 0.42 : 1; var px = cx + Math.cos(a) * (w / 2) * rr, py = cy + Math.sin(a) * (h / 2) * rr + h * 0.04; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); }
    }
    function head(c, from, to, kind, w) {
      if (!kind || kind === "none") return;
      var ang = Math.atan2(to[1] - from[1], to[0] - from[0]), s = Math.max(9, w * 3.2), r = s * 0.45;
      c.save(); c.setLineDash([]); c.lineJoin = "round"; c.lineCap = "round";
      c.translate(to[0], to[1]); c.rotate(ang); c.beginPath();
      if (kind === "arrow") { c.moveTo(-s, -s * 0.55); c.lineTo(0, 0); c.lineTo(-s, s * 0.55); c.stroke(); }
      else if (kind === "tri") { c.moveTo(0, 0); c.lineTo(-s * 1.1, -s * 0.55); c.lineTo(-s * 1.1, s * 0.55); c.closePath(); c.fill(); }
      else if (kind === "bar") { c.moveTo(0, -s * 0.6); c.lineTo(0, s * 0.6); c.stroke(); }
      else {
        if (kind === "circ" || kind === "dot") c.arc(-r, 0, r, 0, Math.PI * 2);
        else if (kind === "sq" || kind === "sqf") c.rect(-2 * r, -r, 2 * r, 2 * r);
        else { c.moveTo(0, 0); c.lineTo(-r * 1.2, -r); c.lineTo(-r * 2.4, 0); c.lineTo(-r * 1.2, r); c.closePath(); }
        if (kind === "dot" || kind === "sqf" || kind === "diaf") c.fill(); else { c.fillStyle = board().bg; c.fill(); c.stroke(); }
      }
      c.restore();
    }
    /* ---------- charts ---------- */
    function niceMax(v) { if (v <= 0) return 1; var e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
    function fmtNum(v) { var a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : a >= 1e4 ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : String(Math.round(v * 100) / 100); }
    function rrect(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2))); else c.rect(x, y, w, h); c.fill(); }
    function drawChart(c, it) {
      var dk = board().dark, ink = dk ? "#e9ecef" : "#343a40", soft = dk ? "rgba(255,255,255,.13)" : "rgba(0,0,0,.1)", mut = dk ? "rgba(255,255,255,.62)" : "rgba(0,0,0,.56)";
      var x = it.x, y = it.y, w = it.w, h = it.h, fs = clamp(Math.min(w, h) / 20, 9, 20), S = it.series || [], Lb = it.labels || [], ff = fontStack("inter");
      var col = function (i) { return (it.colors && it.colors[i]) || CHART_COLORS[i % CHART_COLORS.length]; };
      var font = function (wt, k) { c.font = wt + " " + fs * (k || 1) + "px " + ff; };
      c.save(); font(500); c.textBaseline = "middle";
      var top = y + 2, round = it.kind === "pie" || it.kind === "donut";
      if (it.title) { c.fillStyle = ink; font(700, 1.25); c.textAlign = "left"; c.fillText(it.title, x, top + fs * 0.7, w); top += fs * 2; font(500); }
      if (round) {
        var vals = ((S[0] && S[0].values) || []).map(function (v) { return Math.max(0, +v || 0); }), tot = vals.reduce(function (a, b) { return a + b; }, 0) || 1;
        var legW = Math.min(w * 0.45, Math.max.apply(null, Lb.map(function (l) { return c.measureText(l).width; }).concat([0])) + fs * 2.2);
        var R = Math.max(4, Math.min((w - legW - fs) / 2, (y + h - top) / 2) - 2), cx = x + R + 2, cy = top + (y + h - top) / 2, a0 = -Math.PI / 2, hole = it.kind === "donut" ? R * 0.58 : 0;
        vals.forEach(function (v, i) {
          var a1 = a0 + v / tot * Math.PI * 2;
          c.beginPath(); if (hole) { c.arc(cx, cy, R, a0, a1); c.arc(cx, cy, hole, a1, a0, true); } else { c.moveTo(cx, cy); c.arc(cx, cy, R, a0, a1); } c.closePath();
          c.fillStyle = col(i); c.fill(); c.strokeStyle = board().bg; c.lineWidth = Math.max(1, R * 0.02); c.stroke();
          if (v / tot > 0.06) { var am = (a0 + a1) / 2, rr = hole ? (R + hole) / 2 : R * 0.62; c.fillStyle = "#fff"; c.textAlign = "center"; font(700, 0.9); c.fillText(Math.round(v / tot * 100) + "%", cx + Math.cos(am) * rr, cy + Math.sin(am) * rr); font(500); }
          a0 = a1;
        });
        var lx = cx + R + fs * 1.2, ly = cy - (Lb.length - 1) * fs * 0.8; c.textAlign = "left";
        Lb.forEach(function (l, i) { c.fillStyle = col(i); c.beginPath(); c.arc(lx + fs * 0.35, ly + i * fs * 1.6, fs * 0.35, 0, 7); c.fill(); c.fillStyle = mut; c.fillText(l, lx + fs * 1.1, ly + i * fs * 1.6, Math.max(10, x + w - lx - fs * 1.1)); });
        c.restore(); return;
      }
      if (S.length > 1) { var gx0 = x; c.textAlign = "left"; S.forEach(function (sr, i) { c.fillStyle = col(i); c.beginPath(); c.arc(gx0 + fs * 0.35, top + fs * 0.5, fs * 0.35, 0, 7); c.fill(); c.fillStyle = mut; c.fillText(sr.name, gx0 + fs * 1.05, top + fs * 0.52); gx0 += fs * 1.9 + c.measureText(sr.name).width; }); top += fs * 1.9; }
      var all = [0]; S.forEach(function (sr) { (sr.values || []).forEach(function (v) { all.push(+v || 0); }); });
      var mx = niceMax(Math.max.apply(null, all)), mn = Math.min.apply(null, all); mn = mn < 0 ? -niceMax(-mn) : 0;
      var range = mx - mn || 1, ticks = 4, hor = it.kind === "hbar";
      var axisW = Math.max(c.measureText(fmtNum(mx)).width, c.measureText(fmtNum(mn)).width) + fs * 0.7;
      var labW = hor ? Math.min(w * 0.32, Math.max.apply(null, Lb.map(function (l) { return c.measureText(l).width; }).concat([0])) + fs * 0.8) : 0;
      var px0 = x + (hor ? labW : axisW), px1 = x + w - fs * 0.3, py0 = top + fs * 0.4, py1 = y + h - fs * 1.7;
      for (var t = 0; t <= ticks; t++) {
        var v = mn + range * t / ticks; c.strokeStyle = soft; c.lineWidth = 1; c.beginPath(); c.fillStyle = mut;
        if (hor) { var gx = px0 + (px1 - px0) * t / ticks; c.moveTo(gx, py0); c.lineTo(gx, py1); c.stroke(); c.textAlign = "center"; c.fillText(fmtNum(v), gx, py1 + fs * 0.9); }
        else { var gy = py1 - (py1 - py0) * t / ticks; c.moveTo(px0, gy); c.lineTo(px1, gy); c.stroke(); c.textAlign = "right"; c.fillText(fmtNum(v), px0 - fs * 0.45, gy); }
      }
      var n = Math.max(1, Lb.length), band = (hor ? py1 - py0 : px1 - px0) / n, zero = hor ? px0 + (px1 - px0) * (0 - mn) / range : py1 - (py1 - py0) * (0 - mn) / range;
      if (it.kind === "line") {
        S.forEach(function (sr, si) {
          var pts = []; c.strokeStyle = col(si); c.fillStyle = col(si); c.lineWidth = Math.max(2, fs * 0.18); c.lineJoin = "round"; c.beginPath();
          for (var i = 0; i < n; i++) { var vv = +((sr.values || [])[i]) || 0, qx = px0 + band * (i + 0.5), qy = py1 - (py1 - py0) * (vv - mn) / range; pts.push([qx, qy]); if (i) c.lineTo(qx, qy); else c.moveTo(qx, qy); }
          c.stroke(); pts.forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], Math.max(3, fs * 0.24), 0, 7); c.fill(); });
        });
      } else {
        var gw = band * 0.7, bw = gw / Math.max(1, S.length);
        for (var i2 = 0; i2 < n; i2++) S.forEach(function (sr, si) {
          var vv = +((sr.values || [])[i2]) || 0; c.fillStyle = col(si);
          if (hor) { var by = py0 + band * i2 + (band - gw) / 2 + bw * si, vx = px0 + (px1 - px0) * (vv - mn) / range; rrect(c, Math.min(zero, vx), by + bw * 0.06, Math.abs(vx - zero), bw * 0.88, Math.min(5, bw * 0.2)); }
          else { var bx = px0 + band * i2 + (band - gw) / 2 + bw * si, vy = py1 - (py1 - py0) * (vv - mn) / range; rrect(c, bx + bw * 0.06, Math.min(zero, vy), bw * 0.88, Math.abs(vy - zero), Math.min(5, bw * 0.2)); }
        });
      }
      c.fillStyle = mut;
      for (var j2 = 0; j2 < n; j2++) { var lab = Lb[j2] == null ? "" : String(Lb[j2]); if (hor) { c.textAlign = "right"; c.fillText(lab, px0 - fs * 0.45, py0 + band * (j2 + 0.5), labW - fs * 0.6); } else { c.textAlign = "center"; c.fillText(lab, px0 + band * (j2 + 0.5), py1 + fs * 0.9, band * 0.96); } }
      c.restore();
    }
    function drawText(c, it, color) {
      if (editing && editing.id === it.id) return;
      if (!it.text) return;
      var L = textLayout(it), x = it.x + L.pad, top;
      c.font = fontStr(it); space(c, it); c.fillStyle = color; c.textBaseline = "top"; var rise = 0; if (it.under || it.strike) { rise = -c.measureText("x").fontBoundingBoxAscent; c.textBaseline = "alphabetic"; rise += c.measureText("x").fontBoundingBoxAscent; c.textBaseline = "top"; } x += L.ind; var lh = lhOf(it);
      var inner = (it.type === "text" ? it.w : it.w - L.pad * 2) - L.ind, align = it.align || (TOPS[it.type] ? "left" : "center");
      if (it.type === "text") top = it.y; else if (TOPS[it.type]) top = it.y + L.pad; else top = it.y + (it.h - L.h) / 2;
      c.save(); c.beginPath(); c.rect(it.x - 2, it.y - 2, Math.max(it.w, L.w) + 4, Math.max(it.h, L.h) + 4); if (it.type !== "text") c.clip();
      L.lines.forEach(function (ln, i) {
        var lw = c.measureText(ln).width, lx = align === "center" ? x + (inner - lw) / 2 : align === "right" ? x + inner - lw : x;
        c.fillText(ln, lx, top + i * it.size * lh + it.size * (lh - 1) / 2);
        if (it.under || it.strike) { var by = top + i * it.size * lh + it.size * (lh - 1) / 2 + rise, th = Math.max(1, it.size / 14); if (it.under && lw) c.fillRect(lx, by + it.size * 0.1, lw, th); if (it.strike && lw) c.fillRect(lx, by - it.size * 0.3, lw, th); }
        if (L.marks && L.marks[i]) { c.fillStyle = it.mark || color; c.fillText(L.marks[i], lx - L.ind + it.size * 0.12, top + i * it.size * lh + it.size * (lh - 1) / 2); c.fillStyle = color; }
      });
      if (spaced) c.letterSpacing = "0px";
      c.restore();
    }
    /* what a note can hold too: coloured boxes, code, equations and diagrams */
    function drawCallout(c, it) {
      var k = callOf(it.kind), L = textLayout(it), z = it.size, x = it.x + L.pad + z * 0.55, y = it.y + L.pad + z * lhOf(it) / 2;
      c.beginPath(); if (c.roundRect) c.roundRect(it.x, it.y, it.w, it.h, z * 0.7); else c.rect(it.x, it.y, it.w, it.h); c.fillStyle = mix(k[2], board().bg, board().dark ? 0.2 : 0.11); c.fill(); c.strokeStyle = mix(k[2], board().bg, 0.45); c.lineWidth = Math.max(1, z / 15); c.setLineDash([]); c.stroke();
      c.beginPath(); c.arc(x, y, z * 0.6, 0, 7); c.fillStyle = k[2]; c.fill(); c.fillStyle = "#fff"; c.font = "800 " + z * 0.74 + "px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(k[3], x, y + z * 0.04); c.textAlign = "left";
      drawText(c, it, it.color || inkDefault());
    }
    var HL = new WeakMap(); function marks(it) { var l = langOf(it), k = l + "|" + it.text, m = HL.get(it); if (!m || m.k !== k) HL.set(it, m = { k: k, t: window.HubHl ? HubHl.tokens(l, String(it.text || "").replace(/\t/g, "  ")) : [] }); return m.t; }
    function drawCode(c, it) {
      if (it !== editing) fitText(it); var K = CODE[board().dark ? "dark" : "light"], L = textLayout(it), z = it.size, lh = z * lhOf(it), x = it.x + L.pad, y = it.y + L.pad;
      c.beginPath(); if (c.roundRect) c.roundRect(it.x, it.y, it.w, it.h, z * 0.7); else c.rect(it.x, it.y, it.w, it.h); c.fillStyle = K.bg; c.fill(); c.strokeStyle = K.line; c.lineWidth = Math.max(1, z / 15); c.setLineDash([]); c.stroke(); if (editing && editing.id === it.id) return;
      var T = marks(it), at = 0, i = 0; c.font = fontStr(it); c.textBaseline = "top"; c.textAlign = "left";
      L.lines.forEach(function (ln, n) {
        var end = at + ln.length, p = at, w = 0, put = function (to, col) { if (to <= p) return; var s = ln.slice(p - at, to - at); c.fillStyle = col; c.fillText(s, x + w, y + n * lh + (lh - z) / 2); w += c.measureText(s).width; p = to; };
        while (i < T.length && T[i][1] <= at) i++;
        for (var j = i; j < T.length && T[j][0] < end; j++) { put(Math.max(p, T[j][0]), K.ink); put(Math.min(end, T[j][1]), K[T[j][2]] || K.ink); } put(end, K.ink); at = end + 1;
      });
    }
    function drawPic(c, it) {
      var e = it.type === "math" ? window.HubMath && HubMath.pic(it.tex || "", draw) : window.HubDiagram && HubDiagram.pic(it.code || "", board().dark, draw);
      if (e && e.ok) { var k = Math.min(it.w / e.w, it.h / e.h), x = it.x + (it.w - e.w * k) / 2, y = it.y + (it.h - e.h * k) / 2; if (it.type === "math") HubMath.paint(c, e, x, y, k, it.color || inkDefault()); else c.drawImage(e.im, x, y, e.w * k, e.h * k); return; }
      c.fillStyle = "rgba(128,128,128,.14)"; c.fillRect(it.x, it.y, it.w, it.h); if (e && e.bad) { c.fillStyle = inkDefault(); c.font = "600 " + Math.min(16, it.h / 3) + "px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(it.type === "math" ? "Equation" : "This diagram has a mistake in it", it.x + it.w / 2, it.y + it.h / 2, it.w * 0.94); }
    }
    /* a frame waiting for a picture */
    var still = false; function holder(c, it) { var s = Math.min(64, it.w / 3, it.h / 3), x = it.x + it.w / 2, y = it.y + it.h / 2; c.save(); c.translate(x - s / 2, y - s / 2); c.scale(s / 24, s / 24); c.strokeStyle = board().dark ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.42)"; c.lineWidth = 1.5; c.lineJoin = c.lineCap = "round"; c.stroke(new Path2D("M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM20.5 16l-5-5-9 8.5")); c.beginPath(); c.arc(9, 9.5, 1.6, 0, 7); c.stroke(); c.restore(); }
    function drawItem(c, it) {
      c.save();
      c.globalAlpha = it.op == null ? 1 : it.op;
      if (BOXY[it.type] && it.rot) { var cx = it.x + it.w / 2, cy = it.y + it.h / 2; c.translate(cx, cy); c.rotate(it.rot); c.translate(-cx, -cy); }
      c.lineCap = "round"; c.lineJoin = "round";
      if (SHAPES.indexOf(it.type) >= 0) {
        shapePath(c, it);
        if (it.fill && it.fill !== "none") { c.fillStyle = it.fill; c.fill(); }
        if (it.sw > 0 && it.stroke !== "none") { c.strokeStyle = it.stroke; c.lineWidth = it.sw; c.setLineDash(dashOf(it)); c.stroke(); }
        c.setLineDash([]); drawText(c, it, it.color || it.stroke);
      } else if (it.type === "line" || it.type === "arrow") {
        var p = linePts(it), n = p.length, dp = p.map(function (q) { return q.slice(); });
        c.strokeStyle = it.stroke; c.fillStyle = it.stroke; c.lineWidth = it.sw; c.setLineDash(dashOf(it));
        if (it.cap === "butt" && it.dash !== "dot") c.lineCap = "butt";
        var trim = function (i0, i1, k) { if (k !== "tri") return; var A = dp[i0], B = dp[i1], L = Math.hypot(A[0] - B[0], A[1] - B[1]); if (!L) return; var cut = Math.min(L * 0.9, Math.max(9, it.sw * 3.2) * 0.8); A[0] += (B[0] - A[0]) / L * cut; A[1] += (B[1] - A[1]) / L * cut; };
        if (n > 1) { trim(n - 1, n - 2, it.end); trim(0, 1, it.start); }
        c.beginPath(); c.moveTo(dp[0][0], dp[0][1]);
        if (it.route === "elbow" && n > 2) { for (var i = 1; i < n - 1; i++) { var rr = Math.min(10, Math.hypot(dp[i][0] - dp[i - 1][0], dp[i][1] - dp[i - 1][1]) / 2, Math.hypot(dp[i + 1][0] - dp[i][0], dp[i + 1][1] - dp[i][1]) / 2); c.arcTo(dp[i][0], dp[i][1], dp[i + 1][0], dp[i + 1][1], rr); } c.lineTo(dp[n - 1][0], dp[n - 1][1]); }
        else for (var i3 = 1; i3 < n; i3++) c.lineTo(dp[i3][0], dp[i3][1]);
        c.stroke();
        if (n > 1) { head(c, p[1], p[0], it.start, it.sw); head(c, p[n - 2], p[n - 1], it.end, it.sw); }
      } else if (it.type === "pen") {
        var q = it.pts; c.strokeStyle = it.stroke; c.fillStyle = it.stroke; c.lineWidth = it.sw;
        if (it.hl) { c.globalAlpha *= 0.38; c.lineCap = "butt"; c.lineJoin = "round"; }
        if (q.length < 3) { c.beginPath(); c.arc(q[0][0], q[0][1], it.sw / 2, 0, Math.PI * 2); c.fill(); }
        else { c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (var j = 1; j < q.length - 1; j++) { var mx = (q[j][0] + q[j + 1][0]) / 2, my = (q[j][1] + q[j + 1][1]) / 2; c.quadraticCurveTo(q[j][0], q[j][1], mx, my); } c.lineTo(q[q.length - 1][0], q[q.length - 1][1]); c.stroke(); }
      } else if (it.type === "text") {
        drawText(c, it, it.color);
      } else if (it.type === "sticky") {
        c.save(); c.shadowColor = "rgba(0,0,0,.18)"; c.shadowBlur = 14; c.shadowOffsetY = 4; c.fillStyle = it.fill; c.fillRect(it.x, it.y, it.w, it.h); c.restore();
        c.fillStyle = "rgba(0,0,0,.05)"; c.fillRect(it.x, it.y, it.w, 10);
        drawText(c, it, it.color || "#1e1e1e");
      } else if (it.type === "image") {
        var im = it.src ? picOf(it.src, imgs[it.src] ? null : draw) : null; if (it.src) imgs[it.src] = 1;
        var irad = radOf(it), ipath = function () { c.beginPath(); if (c.roundRect) c.roundRect(it.x, it.y, it.w, it.h, irad); else c.rect(it.x, it.y, it.w, it.h); };
        c.save(); if (irad) { ipath(); c.clip(); }
        if (im && im.complete && im.naturalWidth) { if (it.cover) { var k0 = Math.max(it.w / im.naturalWidth, it.h / im.naturalHeight), sw0 = it.w / k0, sh0 = it.h / k0; c.drawImage(im, (im.naturalWidth - sw0) * (it.cx == null ? 0.5 : it.cx), (im.naturalHeight - sh0) * (it.cy == null ? 0.5 : it.cy), sw0, sh0, it.x, it.y, it.w, it.h); } else c.drawImage(im, it.x, it.y, it.w, it.h); }
        else if (!im) { c.fillStyle = it.fill || "rgba(128,128,128,.16)"; c.fillRect(it.x, it.y, it.w, it.h); if (!still) holder(c, it); }
        else { c.fillStyle = "rgba(128,128,128,.2)"; c.fillRect(it.x, it.y, it.w, it.h); }
        c.restore();
        if (it.sw > 0 && it.stroke && it.stroke !== "none") { c.strokeStyle = it.stroke; c.lineWidth = it.sw; c.setLineDash(dashOf(it)); ipath(); c.stroke(); }
      } else if (it.type === "chart") {
        drawChart(c, it);
      } else if (it.type === "table") {
        drawTable(c, it);
      } else if (it.type === "callout") drawCallout(c, it); else if (it.type === "code") drawCode(c, it); else if (it.type === "math" || it.type === "diagram") drawPic(c, it);
      c.restore();
    }
    function drawGrid(c) {
      if (doc.grid === "none") return;
      if (PG) { var o0 = toScreen(0, 0), gs = 40 * view.z; c.save(); c.beginPath(); c.rect(o0.x, o0.y, PG.w * view.z, PG.h * view.z); c.clip(); c.beginPath(); for (var i0 = 1; i0 * 40 < PG.w; i0++) { c.moveTo(o0.x + i0 * gs, o0.y); c.lineTo(o0.x + i0 * gs, o0.y + PG.h * view.z); } for (var j0 = 1; j0 * 40 < PG.h; j0++) { c.moveTo(o0.x, o0.y + j0 * gs); c.lineTo(o0.x + PG.w * view.z, o0.y + j0 * gs); } c.strokeStyle = board().dark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.08)"; c.lineWidth = 1; c.stroke();
        c.strokeStyle = acc; c.globalAlpha = 0.4; c.strokeRect(o0.x + 80 * view.z, o0.y + 60 * view.z, (PG.w - 160) * view.z, (PG.h - 120) * view.z); c.restore(); return; }
      var b = board(), step = 24 * view.z; while (step < 12) step *= 2; while (step > 48) step /= 2;
      var ox = ((view.x % step) + step) % step, oy = ((view.y % step) + step) % step;
      c.fillStyle = c.strokeStyle = b.dark ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.13)";
      if (doc.grid === "dots") { for (var x = ox; x < W; x += step) for (var y = oy; y < H; y += step) c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); }
      else { c.lineWidth = 1; c.beginPath(); for (var gx = ox; gx < W; gx += step) { c.moveTo(Math.round(gx) + 0.5, 0); c.lineTo(Math.round(gx) + 0.5, H); } for (var gy = oy; gy < H; gy += step) { c.moveTo(0, Math.round(gy) + 0.5); c.lineTo(W, Math.round(gy) + 0.5); } c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1; }
    }
    function render() {
      var d = DPR(); accent();
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (PG) { var o1 = toScreen(0, 0); ctx.clearRect(0, 0, W, H); ctx.save(); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 26 * d; ctx.shadowOffsetY = 6 * d; ctx.fillStyle = board().bg; ctx.fillRect(o1.x, o1.y, PG.w * view.z, PG.h * view.z); ctx.restore(); ctx.save(); ctx.translate(o1.x, o1.y); ctx.scale(view.z, view.z); backdrop(ctx); ctx.restore(); }
      else { ctx.fillStyle = board().bg; ctx.fillRect(0, 0, W, H); }
      if (!pv && !PG) drawGrid(ctx);
      if (cellEd) placeCell();
      else if (!PG && !doc.items.some(function (it) { return !it.hidden; })) { ctx.fillStyle = board().dark ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.4)"; ctx.font = "500 14px " + fontStack("inter"); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("Empty canvas \u00b7 click to draw", W / 2, H / 2); ctx.textAlign = "left"; }
      ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.z, view.z); if (PG) { ctx.beginPath(); ctx.rect(0, 0, PG.w, PG.h); ctx.clip(); }
      syncLinks();
      doc.items.forEach(function (it) { if (!it.hidden) drawItem(ctx, it); });
      if (drag && drag.mode === "draw" && drag.item) drawItem(ctx, drag.item);
      ctx.restore(); if (PG && !pv) drawGrid(ctx);
      if (pv) pill.hidden = true; else drawOverlay();
    }
    function backdrop(c) { c.fillStyle = board().bg; c.fillRect(0, 0, PG.w, PG.h); if (!doc.bgi) return; var im = picOf(doc.bgi, imgs[doc.bgi] ? null : draw); imgs[doc.bgi] = 1; if (im.complete && im.naturalWidth) c.drawImage(im, 0, 0, PG.w, PG.h); }
    function screenPoly(pts) { return pts.map(function (p) { var s = toScreen(p[0], p[1]); return [s.x, s.y]; }); }
    function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
    function handlesFor() {
      var list = selItems(); if (!list.length || ro) return null;
      if (list.length === 1 && list[0].pts && list[0].type !== "pen") return { line: list[0], pts: screenPoly(list[0].pts) };
      if (list.length === 1 && BOXY[list[0].type]) {
        var it = list[0], c = screenPoly(corners(it)), mid = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
        var hs = { nw: c[0], ne: c[1], se: c[2], sw: c[3], n: mid(c[0], c[1]), e: mid(c[1], c[2]), s: mid(c[2], c[3]), w: mid(c[3], c[0]) };
        if (FITS[it.type] || it.type === "diagram") { delete hs.n; delete hs.s; } if (it.type === "code" || it.type === "math" || it.type === "diagram") { delete hs.e; delete hs.w; }
        var dn = [-Math.sin(it.rot || 0), Math.cos(it.rot || 0)], bm = mid(c[3], c[2]);
        hs.rot = [bm[0] + dn[0] * 28, bm[1] + dn[1] * 28];
        return { box: c, hs: hs, item: it };
      }
      var b = unionBox(list); if (!b) return null;
      var s0 = toScreen(b.x, b.y), s1 = toScreen(b.x + b.w, b.y + b.h);
      var bx = [[s0.x, s0.y], [s1.x, s0.y], [s1.x, s1.y], [s0.x, s1.y]];
      return { box: bx, hs: { nw: bx[0], ne: bx[1], se: bx[2], sw: bx[3] }, group: b };
    }
    function drawOverlay() {
      var c = ctx;
      if (hover && sel.indexOf(hover.id) < 0 && tool === "select" && !drag) { c.save(); c.strokeStyle = acc; c.globalAlpha = 0.5; c.lineWidth = 1.5; outline(c, hover); c.restore(); }
      var list = selItems();
      c.save(); c.strokeStyle = acc; c.lineWidth = 1.5;
      if (list.length > 1) list.forEach(function (it) { c.globalAlpha = 0.6; outline(c, it); });
      c.globalAlpha = 1;
      var H2 = handlesFor();
      if (H2 && !editing) {
        if (H2.line) { H2.pts.forEach(function (p, i) { var lk = i === 0 ? H2.line.a : i === H2.pts.length - 1 ? H2.line.b : null; if (lk) { c.save(); c.fillStyle = acc; c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 6.5, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore(); } else knob(c, p[0], p[1], 6, true); }); }
        else {
          poly(c, H2.box); c.stroke();
          if (!(H2.item && H2.item.lock)) Object.keys(H2.hs).forEach(function (k) { var p = H2.hs[k]; if (k === "rot") { c.beginPath(); c.moveTo((H2.box[2][0] + H2.box[3][0]) / 2, (H2.box[2][1] + H2.box[3][1]) / 2); c.lineTo(p[0], p[1]); c.stroke(); knob(c, p[0], p[1], 6, true); } else knob(c, p[0], p[1], 4.5); });
        }
      }
      if (H2 && H2.item && H2.item.lock) { var lp = H2.box[1]; c.fillStyle = acc; c.font = "700 11px system-ui"; c.fillText("Locked", lp[0] + 6, lp[1] - 6); }
      if (drag && drag.mode === "marquee") {
        var a = drag.s, b = drag.e; c.fillStyle = acc; c.globalAlpha = 0.08; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); c.globalAlpha = 1; c.setLineDash([4, 3]); c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); c.setLineDash([]);
      }
      if (guides.length) { c.strokeStyle = "#e64980"; c.lineWidth = 1; c.setLineDash([3, 3]); guides.forEach(function (g) { c.beginPath(); if (g.x != null) { var sx = toScreen(g.x, 0).x; c.moveTo(sx, 0); c.lineTo(sx, H); } else { var sy = toScreen(0, g.y).y; c.moveTo(0, sy); c.lineTo(W, sy); } c.stroke(); }); c.setLineDash([]); }
      /* edge dots a line can stick to */
      var dotsFor = drag && (drag.mode === "end" || (drag.mode === "create" && drag.item && drag.item.pts)) ? drag.near : (!drag && (tool === "line" || tool === "arrow") ? hover : null);
      if (dotsFor && BOXY[dotsFor.type] && !dotsFor.hidden) {
        var spot = function (q, r, on) { var sp = toScreen(q[0], q[1]); c.beginPath(); c.arc(sp.x, sp.y, r, 0, Math.PI * 2); c.fillStyle = on ? acc : "#fff"; c.strokeStyle = on ? "#fff" : acc; c.lineWidth = 1.8; c.fill(); c.stroke(); }, DT = dotsOf(dotsFor), hot = drag && drag.link;
        c.save(); c.globalAlpha = 0.6; poly(c, screenPoly(rim(dotsFor).map(function (u) { return uvPt(dotsFor, u[0], u[1]); }))); c.stroke(); c.globalAlpha = 1; c.setLineDash([]);
        ["n", "e", "s", "w"].forEach(function (sd) { spot(uvPt(dotsFor, DT[sd][0], DT[sd][1]), 4); }); if (hot) spot(hot.pt, 6.5, true);
        c.restore();
      }
      if (drag && drag.mode === "erase" && drag.cur) { c.strokeStyle = board().dark ? "#fff" : "#000"; c.globalAlpha = 0.5; c.beginPath(); c.arc(drag.cur.x, drag.cur.y, 10, 0, Math.PI * 2); c.stroke(); }
      c.restore();
      placePill(); placeCard();
    }
    /* a small floating bar above the selection: lock, duplicate, delete, more */
    function placePill() {
      var list = selItems();
      if (ro || !list.length || drag || editing || card || tool !== "select") { pill.hidden = true; return; }
      var locked = list.some(function (x) { return x.lock; }), key = sel.join(",") + (locked ? ":L" : "");
      if (pill._k !== key) {
        pill._k = key;
        pill.innerHTML = locked ? '<button type="button" class="cv-b on" data-a="lock" data-tip="Unlock" aria-label="Unlock">' + ico("lock", 16) + "</button>" :
          '<button type="button" class="cv-b" data-a="lock" data-tip="Lock" aria-label="Lock">' + ico("unlock", 16) + '</button><button type="button" class="cv-b" data-a="dup" data-tip="Duplicate" data-k="' + MOD + 'D" aria-label="Duplicate">' + ico("dupl", 16) +
          '</button><button type="button" class="cv-b" data-a="save" data-tip="Download" aria-label="Download">' + ico("download", 16) + '</button><button type="button" class="cv-b" data-a="del" data-tip="Delete" data-k="Del" aria-label="Delete">' + ico("trash", 16) + '</button><button type="button" class="cv-b" data-a="more" data-tip="More" aria-label="More">' + ico("more", 16) + "</button>";
      }
      pill.hidden = false;
      var b = unionBox(list), s0 = toScreen(b.x, b.y), s1 = toScreen(b.x + b.w, b.y + b.h), pw = pill.offsetWidth, ph = pill.offsetHeight;
      var x = clamp((s0.x + s1.x) / 2 - pw / 2, 8, Math.max(8, W - pw - 8)), y = s0.y - ph - 12;
      /* above it, or below when it would cover something there and nothing here. A box around the place doesn't count */
      var low = Math.min(H - ph - 8, s1.y + 46), covers = function (t) { return doc.items.some(function (o) { if (o.hidden || sel.indexOf(o.id) >= 0) return false; var q = bbox(o), a = toScreen(q.x, q.y), z = toScreen(q.x + q.w, q.y + q.h); return a.x < x + pw && z.x > x && a.y < t + ph && z.y > t && !(a.x <= x && a.y <= t && z.x >= x + pw && z.y >= t + ph && (!o.fill || o.fill === "none")); }); };
      if (y < 58 || (low > s1.y + 40 && covers(y) && !covers(low))) y = low;
      pill.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    }
    function outline(c, it) { if (it.pts) { var b = bbox(it), s = toScreen(b.x, b.y); c.strokeRect(s.x, s.y, b.w * view.z, b.h * view.z); } else { poly(c, screenPoly(corners(it))); c.stroke(); } }
    function knob(c, x, y, r, round) { c.save(); c.setLineDash([]); c.fillStyle = "#fff"; c.strokeStyle = acc; c.lineWidth = 1.6; c.beginPath(); if (round || c.roundRect) { if (round) c.arc(x, y, r, 0, Math.PI * 2); else c.roundRect(x - r, y - r, r * 2, r * 2, 2); } else c.rect(x - r, y - r, r * 2, r * 2); c.fill(); c.stroke(); c.restore(); }

    /* ---------- creating items ---------- */
    function newItem(type, p) {
      var ink = style.stroke || inkDefault(), it = { id: uid(), type: type, op: style.op };
      if (SHAPES.indexOf(type) >= 0) Object.assign(it, { x: p.x, y: p.y, w: 1, h: 1, rot: 0, stroke: ink, fill: style.fill, sw: style.dash === "none" ? 0 : style.sw, dash: style.dash === "none" ? "solid" : style.dash, rad: type === "rect" ? style.rad : undefined, text: "", font: style.font, size: 20, align: "center", color: ink });
      else if (type === "line" || type === "arrow") Object.assign(it, { pts: [[p.x, p.y], [p.x, p.y]], stroke: ink, sw: style.sw, dash: style.dash === "none" ? "solid" : style.dash, start: "none", end: type === "arrow" ? "arrow" : "none", route: style.route, cap: style.cap });
      else if (type === "pen") Object.assign(it, { pts: [[p.x, p.y]], stroke: ink, sw: style.pw });
      else if (type === "hl") Object.assign(it, { type: "pen", hl: true, pts: [[p.x, p.y]], stroke: style.hlColor, sw: style.hlw });
      else if (type === "text") Object.assign(it, { x: p.x, y: p.y, w: 10, h: style.size * LH, rot: 0, text: "", font: style.font, size: style.size, bold: style.bold, italic: style.italic, align: style.align, color: ink, auto: true });
      else if (type === "sticky") Object.assign(it, { x: p.x - 110, y: p.y - 110, w: 220, h: 220, rot: 0, fill: style.sticky, text: "", font: style.font === "inter" ? "patrick" : style.font, size: 24, align: "left", color: "#1e1e1e" });
      return it;
    }
    function newChart(kind, p) { var w = 440, h = 290; return { id: uid(), type: "chart", kind: kind, x: p.x - w / 2, y: p.y - h / 2, w: w, h: h, rot: 0, op: 1, labels: ["Item 1", "Item 2", "Item 3", "Item 4"], series: [{ name: "Series 1", values: [12, 19, 8, 15] }] }; }
    /* copies keep their links to each other, and drop links to things that weren't copied */
    function cloneItems(list, dx, dy) {
      var map = {}, out = list.map(function (x) { var c = JSON.parse(JSON.stringify(x)); c.id = uid(); c.lock = false; c.hidden = false; map[x.id] = c.id; if (dx || dy) move(c, dx, dy); return c; });
      out.forEach(function (c) { ["a", "b"].forEach(function (k) { if (c[k]) { if (map[c[k].id]) c[k].id = map[c[k].id]; else delete c[k]; } }); });
      return out;
    }
    function addImages(files, at, into) {
      [].forEach.call(files || [], function (f, k) {
        if (!/^image\//.test(f.type)) return;
        var fr = new FileReader();
        fr.onload = function () {
          var im = new Image();
          im.onload = function () {
            var max = 1400, s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
            c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
            var src = f.type === "image/gif" || f.type === "image/svg+xml" ? fr.result : c.toDataURL("image/webp", 0.82);
            var fr0 = !k && into && byId(into); if (fr0) { fr0.src = src; fr0.cover = true; delete fr0.cx; delete fr0.cy; sel = [fr0.id]; setTool("select"); commit(); paintProps(); return; }
            var w = Math.min(520 / (PG ? 1 : view.z), c.width), h = w * c.height / c.width, p = at || (PG ? { x: PG.w / 2, y: PG.h / 2 } : toWorld(W / 2, H / 2));
            var it = { id: uid(), type: "image", x: p.x - w / 2 + k * 24, y: p.y - h / 2 + k * 24, w: w, h: h, rot: 0, src: src, op: 1, sw: 0, stroke: "none" };
            doc.items.push(it); sel = [it.id]; setTool("select"); commit(); paintProps();
          };
          im.src = fr.result;
        };
        fr.readAsDataURL(f);
      });
    }

    /* ---------- tools and hints ---------- */
    var TOOLS = [
      ["select", "select", "Select", "V", "Click to pick, drag to move. Shift-click adds to the selection"],
      ["hand", "hand", "Pan", "H", "Drag to move around. Or hold Space, or scroll"], "|",
      ["pen", "pen", "Pen", "P", "Draw freehand"], ["hl", "hl", "Highlighter", "M", "See-through strokes for marking things"], ["eraser", "eraser", "Eraser", "E", "Drag over anything to erase it"], "|",
      ["shape", "rect", "Shapes", "R", "Hold R and drag to draw one"], ["line", "line", "Line", "L", "Hold L and drag to draw one. Two things picked: it joins them"], ["arrow", "arrow", "Arrow", "A", "Hold A and drag to draw one. Two things picked: it joins them"], "|",
      ["text", "text", "Text", "T", "Type at once, or click where it should go"], ["image", "image", "Picture", "I", "Choose a picture, paste one or drop it here"], ["sticky", "sticky", "Sticky note", "S", "Adds a sticky note"], ["table", "table", "Table", "B", "Pick a size. Double-click a cell to type"], ["chart", "chart", "Chart", "G", "Columns, bars, lines, pies and donuts"], "|",
      ["math", "sigma", "Equation", "Q", "Maths, with its own keyboard"], ["callout", "callout", "Callout", "C", "A coloured box for what matters"], ["code", "codeblock", "Code", "K", "Coloured the way your notes are"], ["diagram", "diagram", "Diagram", "D", "Flowchart, timeline, mind map and more"]
    ];
    var HINTS = { select: "Drag to select several · Double-click to edit text · Scroll to pan, " + MOD.replace("+", "") + " and scroll to zoom", hand: "Drag to move around the board", pen: "Draw freehand. Pick a colour and size above", hl: "Mark things up with see-through ink",
      eraser: "Drag over a stroke or shape to erase it", shape: "Drag to draw · Shift keeps it even · Click for a standard size", line: "Drag to draw · Shift snaps the angle", arrow: "Drag to draw · Shift snaps the angle", text: "Click to type · Enter for a new line · Esc to finish", sticky: "Click to place a sticky note, then type", image: "Choose a picture, paste one or drop it on the board" };
    function buildRail() {
      rail.innerHTML = TOOLS.map(function (t) {
        if (t === "|") return '<span class="cv-sep"></span>';
        return '<button type="button" class="cv-b' + (t[0] === "shape" || t[0] === "chart" || t[0] === "table" || t[0] === "callout" ? " has-pop" : "") + '" data-tool="' + t[0] + '" aria-label="' + t[2] + '" data-tip="' + t[2] + '" data-k="' + t[3] + '" data-hint="' + esc(t[4]) + '">' + ico(t[0] === "shape" ? shapeKind : t[1]) + "</button>";
      }).join(""); railFit();
    }
    /* ---------- equations, coloured boxes, code and diagrams ---------- */
    /* a free place for something new: the middle of what you see, or right beside it when that's taken. A box around the place doesn't count */
    function room(w, h) {
      var a = PG ? { x: 40, y: 40 } : toWorld(70, 64), z = PG ? { x: PG.w - 40, y: PG.h - 40 } : toWorld(W - 20, H - 60), mx = PG ? PG.w / 2 : toWorld(W / 2, 0).x, my = PG ? PG.h / 2 : toWorld(0, H / 2).y, B = doc.items.filter(function (o) { return !o.hidden; }).map(function (o) { var b = bbox(o); return { x: b.x, y: b.y, w: b.w, h: b.h, in: o.type === "rect" && !o.text }; }), sx = w + 28, sy = Math.max(h, 40) + 28, x0 = mx - w / 2, y0 = my - h / 2;
      var free = function (x, y) { return !B.some(function (b) { var over = b.x < x + w + 6 && b.x + b.w > x - 6 && b.y < y + h + 6 && b.y + b.h > y - 6; return over && !(b.in && b.x <= x && b.y <= y && b.x + b.w >= x + w && b.y + b.h >= y + h && b.w > w * 1.8 && b.h > h * 1.8); }); };
      var T = [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]]; for (var i = 0; i < T.length; i++) { var x = x0 + T[i][0] * sx, y = y0 + T[i][1] * sy; if (i && (x < a.x || y < a.y || x + w > z.x || y + h > z.y)) continue; if (free(x, y)) return { x: x, y: y }; }
      /* no room in what you see: the nearest free place, and the view goes along */
      if (!PG) for (var n = 1; n < 40; n++) { var c = [[0, n], [n, 0], [-n, 0], [0, -n]].filter(function (d) { return free(x0 + d[0] * sx / 2, y0 + d[1] * sy / 2); })[0]; if (!c) continue; var px = x0 + c[0] * sx / 2, py = y0 + c[1] * sy / 2; view.x -= (px < a.x || w > z.x - a.x ? px - a.x : Math.max(0, px + w - z.x)) * view.z; view.y -= (py < a.y || h > z.y - a.y ? py - a.y : Math.max(0, py + h - z.y)) * view.z; return { x: px, y: py }; }
      while (B.some(function (b) { return Math.abs(b.x - x0) < 4 && Math.abs(b.y - y0) < 4; })) { x0 += 24; y0 += 24; } return { x: x0, y: y0 };
    }
    function place(it) { var q = room(it.w, it.h); it.x = q.x; it.y = q.y; doc.items.push(it); setTool("select"); sel = [it.id]; commit(); paintProps(); cv.focus({ preventScroll: true }); return it; }
    /* a tool that makes a thing puts it on the board at once, ready to move or to type in. at: its middle, when it was dragged there */
    var MAKES = { shape: 1, line: 1, arrow: 1, text: 1, sticky: 1 };
    function fresh(t) {
      var k = PG ? 1.3 : 1 / clamp(view.z, 0.5, 2), it = newItem(t === "shape" ? shapeKind : t, { x: 0, y: 0 });
      if (t === "shape") { it.w = 170 * k; it.h = (/^(rect|ellipse|hex)$/.test(it.type) ? 115 : 150) * k; } if (it.pts) it.pts[1] = [180 * k, 0]; return it;
    }
    var made = ""; /* a text box that just came and is still empty: the first click says where it goes */
    function middle(it, x, y) { var b = it.pts ? ptsBox(it.pts) : { x: it.x, y: it.y, w: it.type === "text" ? 160 : it.w, h: it.h }; move(it, x - b.x - b.w / 2, y - b.y - b.h / 2); }
    function spawn(t, at) {
      if (editing) endEdit(); var it = fresh(t), two = it.pts && !at ? selItems() : [];
      if (two.length === 2 && two.every(function (x) { return BOXY[x.type]; })) { /* two things picked: the line joins them */
        var A = bbox(two[0]), B = bbox(two[1]), gx = Math.max(B.x - A.x - A.w, A.x - B.x - B.w), gy = Math.max(B.y - A.y - A.h, A.y - B.y - B.h), right = B.x + B.w / 2 >= A.x + A.w / 2, down = B.y + B.h / 2 >= A.y + A.h / 2;
        it.a = { id: two[0].id, side: gx >= gy ? (right ? "e" : "w") : down ? "s" : "n" }; it.b = { id: two[1].id, side: gx >= gy ? (right ? "w" : "e") : down ? "n" : "s" }; it.pts = [linkPt(two[0], it.a), linkPt(two[1], it.b)];
      } else { var b = it.pts ? ptsBox(it.pts) : it, w = it.type === "text" ? 160 : b.w, q = at || room(w, b.h); middle(it, at ? q.x : q.x + w / 2, at ? q.y : q.y + b.h / 2); }
      doc.items.push(it); setTool("select"); sel = [it.id]; hintEl.style.opacity = 0; if (it.type === "text" && !at) { made = it.id; hintEl.textContent = "Type, or click where it should go"; hintEl.style.opacity = 1; } if (it.type === "text" || it.type === "sticky") startEdit(it); else { commit(); paintProps(); cv.focus({ preventScroll: true }); } return it;
    }
    function mathEdit(it) {
      if (ro || !window.HubMath || (it && it.lock)) return; var back = function () { cv.focus({ preventScroll: true }); };
      HubMath.edit({ tex: it ? it.tex : "", block: true, alone: true, onCancel: back, onDelete: it ? function () { doc.items = doc.items.filter(function (x) { return x.id !== it.id; }); sel = []; commit(); paintProps(); back(); } : null, onDone: function (tex) {
        HubMath.pic(tex).ready.then(function () { if (!root.isConnected) return; var o = it && byId(it.id); if (o) { o.tex = tex; fitText(o); commit(); paintProps(); } else if (!it) { o = { id: uid(), type: "math", tex: tex, x: 0, y: 0, w: 200, h: 60, rot: 0, op: 1, size: PG ? 40 : 30, color: inkDefault() }; fitText(o); place(o); } back(); });
      } });
    }
    function diagramEdit(it) {
      if (ro || !window.HubDiagram || (it && it.lock)) return;
      HubDiagram.edit({ src: it ? it.code : "", ai: opt.ai, onDone: function (src) {
        HubDiagram.pic(src, board().dark).ready.then(function () { if (!root.isConnected) return; var e = HubDiagram.pic(src, board().dark), o = it && byId(it.id), bw = PG ? 900 : 620, bh = PG ? 480 : 460; if (o) { o.code = src; if (e.ok) o.h = o.w * e.h / e.w; commit(); paintProps(); } else if (!it) { var k = e.ok ? Math.min(PG ? 2 : 1.3, bw / e.w, bh / e.h) : 1; place({ id: uid(), type: "diagram", code: src, x: 0, y: 0, w: e.ok ? e.w * k : 320, h: e.ok ? e.h * k : 180, rot: 0, op: 1 }); } cv.focus({ preventScroll: true }); });
      } });
    }
    function calloutPop(b, cur, pick, side) {
      openPop(b, function (p) {
        p.innerHTML = "<h6>Callout</h6>" + CALLS.map(function (c) { return '<button type="button" class="cv-item' + (c[0] === cur ? " on" : "") + '" data-call="' + c[0] + '"><span class="cv-ci" style="background:' + c[2] + '">' + c[3] + "</span>" + c[1] + "</button>"; }).join("");
        p.onclick = function (e) { var x = e.target.closest("[data-call]"); if (x) { closePop(); pick(x.getAttribute("data-call")); } };
      }, side);
    }
    function addCallout(b) { calloutPop(b, "", function (k) { var o = { id: uid(), type: "callout", kind: k, text: "", x: 0, y: 0, w: PG ? 520 : 340, h: 50, rot: 0, op: 1, font: style.font, size: PG ? 24 : 17, align: "left", color: inkDefault(), lh: 1.5 }; fitText(o); startEdit(place(o)); }, "right"); }
    function addCode() { var o = { id: uid(), type: "code", text: "", x: 0, y: 0, w: 260, h: 50, rot: 0, op: 1, font: "jetbrains", size: PG ? 22 : 15, lh: 1.55 }; fitText(o); startEdit(place(o)); }
    function setTool(t) {
      if (editing) endEdit();
      tool = t; hover = null; if (t !== "select" && t !== "hand") { sel = []; }
      [].forEach.call(rail.querySelectorAll("[data-tool]"), function (b) { b.classList.toggle("on", b.getAttribute("data-tool") === t); });
      cv.style.cursor = t === "hand" ? "grab" : t === "select" ? "var(--cur,default)" : t === "text" ? "text" : t === "eraser" ? "cell" : "crosshair";
      hintEl.textContent = HINTS[t] || ""; hintEl.style.opacity = 1;
      paintProps(); draw();
    }
    rail.addEventListener("click", function (e) {
      var b = e.target.closest("[data-tool]"); if (!b) return;
      var t = b.getAttribute("data-tool");
      if (t === "image") { fileIn.click(); return; }
      if (t === "chart") { chartPick(b); return; }
      if (t === "math") return mathEdit(); if (t === "callout") return addCallout(b); if (t === "code") return addCode(); if (t === "diagram") return diagramEdit();
      if (t === "table") { tablePick(b); return; }
      if (t === "shape") { /* the last shape you used, and the others to swap it for */
        closePop(); var made = spawn("shape").id;
        openPop(b, function (p) {
          p.innerHTML = "<h6>Shapes</h6>" + SHAPES.map(function (s) { return '<button type="button" class="cv-item' + (s === shapeKind ? " on" : "") + '" data-shape="' + s + '">' + ico(s) + { rect: "Rectangle", ellipse: "Circle", tri: "Triangle", diamond: "Diamond", star: "Star", hex: "Hexagon" }[s] + "<small>" + (s === "rect" ? "R" : s === "ellipse" ? "O" : "") + "</small></button>"; }).join("");
          p.onclick = function (ev) { var s = ev.target.closest("[data-shape]"); if (!s) return; shapeKind = s.getAttribute("data-shape"); buildRail(); setTool("select"); closePop(); var o = byId(made); if (o) { if (o.type !== shapeKind) { o.type = shapeKind; var hh = o.w * (/^(rect|ellipse|hex)$/.test(shapeKind) ? 115 : 150) / 170; o.y += (o.h - hh) / 2; o.h = hh; if (shapeKind === "rect") o.rad = style.rad; else delete o.rad; } sel = [o.id]; commit(); paintProps(); } else spawn("shape"); cv.focus({ preventScroll: true }); };
        }, "right");
        return;
      }
      if (MAKES[t]) spawn(t); else setTool(t);
    });
    /* or drag it from the bar to where it should go */
    var pulled = 0;
    rail.addEventListener("click", function (e) { if (Date.now() - pulled < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
    rail.addEventListener("pointerdown", function (e) {
      var b = e.target.closest("[data-tool]"), t = b && b.getAttribute("data-tool"); if (!t || !MAKES[t] || e.button || ro) return; var x0 = e.clientX, y0 = e.clientY, it = null;
      var mv = function (ev) { if (!it && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; var r = rail.getBoundingClientRect(), s = local(ev), p = toWorld(s.x, s.y); if (!it) { if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) return; if (editing) endEdit(); closePop(); it = fresh(t); doc.items.push(it); setTool("select"); sel = [it.id]; } middle(it, p.x, p.y); draw(); };
      var end = function (ev) { removeEventListener("pointermove", mv); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); if (!it) return; pulled = Date.now(); if (ev.type === "pointercancel") { doc.items = doc.items.filter(function (o) { return o !== it; }); sel = []; draw(); return; } if (it.type === "text" || it.type === "sticky") startEdit(it); else { commit(); paintProps(); cv.focus({ preventScroll: true }); } };
      addEventListener("pointermove", mv); addEventListener("pointerup", end); addEventListener("pointercancel", end);
    });
    var putIn = ""; fileIn.addEventListener("change", function () { addImages(fileIn.files, null, putIn); putIn = ""; fileIn.value = ""; }); fileIn.addEventListener("cancel", function () { putIn = ""; });
    function chartTypePop(anchor, cur, onPick, side) {
      openPop(anchor, function (p) {
        p.innerHTML = "<h6>Chart</h6>" + CHARTS.map(function (c) { return '<button type="button" class="cv-item' + (c[0] === cur ? " on" : "") + '" data-chart="' + c[0] + '">' + ico(c[1], 17) + c[2] + "</button>"; }).join("");
        p.onclick = function (e) { var b = e.target.closest("[data-chart]"); if (b) { closePop(); onPick(b.getAttribute("data-chart")); } };
      }, side);
    }
    /* ---------- tables ---------- */
    function newTable(rows, cols, p) {
      var w = Math.max(240, cols * 120), h = rows * 40, cells = [];
      for (var r = 0; r < rows; r++) { var row = []; for (var c = 0; c < cols; c++) row.push(""); cells.push(row); }
      return { id: uid(), type: "table", x: p.x - w / 2, y: p.y - h / 2, w: w, h: h, rot: 0, op: 1, cells: cells, head: true, size: 15, font: "inter", stroke: board().dark ? "#868e96" : "#adb5bd", color: board().dark ? "#e9ecef" : "#212529" };
    }
    function tablePick(b) {
      openPop(b, function (p) {
        var R = 8, C = 8, cur = [3, 3];
        var cellsHtml = ""; for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) cellsHtml += '<i data-r="' + r + '" data-c="' + c + '"></i>';
        p.innerHTML = '<h6>Table</h6><div class="cv-tpick" style="grid-template-columns:repeat(' + C + ',18px)">' + cellsHtml + '</div><div class="cv-tsz">3 \u00d7 3</div>';
        var paint = function () { [].forEach.call(p.querySelectorAll(".cv-tpick i"), function (x) { x.classList.toggle("on", +x.getAttribute("data-r") < cur[0] && +x.getAttribute("data-c") < cur[1]); }); p.querySelector(".cv-tsz").textContent = cur[0] + " rows \u00d7 " + cur[1] + " columns"; };
        paint();
        p.onmouseover = function (e) { var x = e.target.closest(".cv-tpick i"); if (!x) return; cur = [+x.getAttribute("data-r") + 1, +x.getAttribute("data-c") + 1]; paint(); };
        p.onclick = function (e) {
          if (!e.target.closest(".cv-tpick i")) return;
          closePop(); place(newTable(cur[0], cur[1], { x: 0, y: 0 }));
        };
      }, "right");
    }
    function tGeo(it) { var R = it.cells.length || 1, C = (it.cells[0] || []).length || 1; return { R: R, C: C, cw: it.w / C, rh: it.h / R }; }
    function cellAt(it, p) { var l = toLocal(it, p), g = tGeo(it); return { r: clamp(Math.floor((l.y - it.y) / g.rh), 0, g.R - 1), c: clamp(Math.floor((l.x - it.x) / g.cw), 0, g.C - 1) }; }
    function drawTable(c, it) {
      var g = tGeo(it), fs = it.size || 15, line = it.stroke || "#adb5bd", ff = fontStack(it.font || "inter");
      c.save();
      c.fillStyle = board().bg; c.fillRect(it.x, it.y, it.w, it.h);
      if (it.head) { c.globalAlpha *= 0.14; c.fillStyle = line; c.fillRect(it.x, it.y, it.w, g.rh); c.globalAlpha /= 0.14; }
      c.strokeStyle = line; c.lineWidth = 1.2; c.beginPath();
      for (var r = 1; r < g.R; r++) { c.moveTo(it.x, it.y + r * g.rh); c.lineTo(it.x + it.w, it.y + r * g.rh); }
      for (var k = 1; k < g.C; k++) { c.moveTo(it.x + k * g.cw, it.y); c.lineTo(it.x + k * g.cw, it.y + it.h); }
      c.stroke(); c.lineWidth = 1.6; c.strokeRect(it.x, it.y, it.w, it.h);
      c.fillStyle = it.color || "#212529"; c.textBaseline = "middle"; c.textAlign = "left";
      for (var r2 = 0; r2 < g.R; r2++) for (var c2 = 0; c2 < g.C; c2++) {
        if (cellEd && cellEd.it === it && cellEd.r === r2 && cellEd.c === c2) continue;
        var tx = String(it.cells[r2][c2] || ""); if (!tx) continue;
        c.font = (it.head && r2 === 0 ? "700 " : "400 ") + fs + "px " + ff;
        var x0 = it.x + c2 * g.cw, y0 = it.y + r2 * g.rh;
        c.save(); c.beginPath(); c.rect(x0 + 2, y0 + 1, g.cw - 4, g.rh - 2); c.clip();
        var tl = wrap(tx, { size: fs, font: it.font || "inter", bold: it.head && r2 === 0 }, g.cw - 2 * Math.min(10, g.cw * 0.12)); tl.forEach(function (l, li) { c.fillText(l, x0 + Math.min(10, g.cw * 0.12), y0 + g.rh / 2 + (li - (tl.length - 1) / 2) * fs * 1.25); }); c.restore();
      }
      c.restore();
    }
    /* typing in a cell: an input over it. Tab / Shift+Tab move along, Enter goes down, Esc stops */
    var cellIn = document.createElement("input"); cellIn.className = "cv-cell"; cellIn.hidden = true; cellIn.setAttribute("aria-label", "Table cell");
    ta.parentNode.appendChild(cellIn);
    var cellEd = null;
    function editCell(it, r, c) {
      if (ro || it.lock) return;
      if (cellEd) saveCell(true);
      cellEd = { it: it, r: r, c: c, was: it.cells[r][c] || "" }; tableAt = { id: it.id, r: r, c: c }; sel = [it.id];
      cellIn.hidden = false; cellIn.value = it.cells[r][c] || ""; placeCell(); draw(); paintProps();
      var f = function () { if (cellEd && cellEd.it === it) { cellIn.focus({ preventScroll: true }); cellIn.select(); } }; f(); requestAnimationFrame(f);
    }
    function placeCell() {
      if (!cellEd) return; var it = cellEd.it, g = tGeo(it), s2 = toScreen(it.x, it.y), cx = it.w / 2, cy = it.h / 2;
      cellIn.style.width = g.cw + "px"; cellIn.style.height = g.rh + "px";
      cellIn.style.font = (it.head && cellEd.r === 0 ? "700 " : "400 ") + (it.size || 15) + "px " + fontStack(it.font || "inter");
      cellIn.style.color = it.color || "#212529"; cellIn.style.background = board().bg; cellIn.style.paddingLeft = Math.min(10, g.cw * 0.12) + "px";
      cellIn.style.transform = "translate(" + s2.x + "px," + s2.y + "px) scale(" + view.z + ") translate(" + cx + "px," + cy + "px) rotate(" + (it.rot || 0) + "rad) translate(" + (-cx + cellEd.c * g.cw) + "px," + (-cy + cellEd.r * g.rh) + "px)";
    }
    function saveCell(quiet) {
      if (!cellEd) return; var e2 = cellEd; cellEd = null; cellIn.hidden = true;
      if (e2.it.cells[e2.r]) e2.it.cells[e2.r][e2.c] = cellIn.value;
      if (cellIn.value !== e2.was) commit(); else draw();
      if (!quiet) paintProps();
    }
    cellIn.addEventListener("input", function () { if (cellEd) cellEd.it.cells[cellEd.r][cellEd.c] = cellIn.value; });
    cellIn.addEventListener("keydown", function (e) {
      e.stopPropagation(); if (!cellEd) return;
      var it = cellEd.it, g = tGeo(it), r = cellEd.r, c = cellEd.c;
      if (e.key === "Escape") { e.preventDefault(); saveCell(); cv.focus(); return; }
      if (e.key === "Tab") {
        e.preventDefault(); var i = r * g.C + c + (e.shiftKey ? -1 : 1);
        if (i < 0) return;
        if (i >= g.R * g.C) { saveCell(true); tableOp(it, "addRow", g.R - 1); }
        else saveCell(true);
        editCell(it, Math.floor(i / g.C), i % g.C); return;
      }
      if (e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); var nr = r + (e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey) ? -1 : 1);
        if (nr < 0) return;
        if (nr >= g.R) { if (e.key !== "Enter") return; saveCell(true); tableOp(it, "addRow", g.R - 1); } else saveCell(true);
        editCell(it, nr, c);
      }
    });
    cellIn.addEventListener("blur", function () { setTimeout(function () { if (cellEd && document.activeElement !== cellIn) saveCell(); }, 120); });
    function tableOp(it, op, at) {
      /* what is being typed is kept first, where it belongs; after adding, typing goes on in the same cell */
      var on = cellEd && cellEd.it === it && !/^del/.test(op) ? { r: cellEd.r, c: cellEd.c } : null; if (cellEd) saveCell(true);
      var g = tGeo(it), cells = it.cells; at = clamp(at, -1, (/Row/.test(op) ? g.R : g.C) - 1);
      if (op === "addRow") { var row = []; for (var c = 0; c < g.C; c++) row.push(""); cells.splice(at + 1, 0, row); it.h += g.rh; }
      else if (op === "addCol") { cells.forEach(function (rw) { rw.splice(at + 1, 0, ""); }); it.w += g.cw; }
      else if (op === "delRow" && g.R > 1) { cells.splice(at, 1); it.h -= g.rh; }
      else if (op === "delCol" && g.C > 1) { cells.forEach(function (rw) { rw.splice(at, 1); }); it.w -= g.cw; }
      else if (op === "head") it.head = !it.head;
      else return;
      if (tableAt && tableAt.id === it.id) { tableAt.r = Math.min(tableAt.r, cells.length - 1); tableAt.c = Math.min(tableAt.c, cells[0].length - 1); }
      commit(); paintProps(); draw(); if (on) editCell(it, on.r + (op === "addRow" && at < on.r ? 1 : 0), on.c + (op === "addCol" && at < on.c ? 1 : 0));
    }
    var tableAt = null; /* the cell last clicked or right-clicked, for row / column actions */
    function chartPick(b) { chartTypePop(b, null, function (k) { place(newChart(k, { x: 0, y: 0 })); }, "right"); }

    /* ---------- popovers ---------- */
    var popFor = null;
    function openPop(anchor, fill, side) {
      if (popFor === anchor && !pop.hidden) return closePop();
      if (anchor.isConnected === false && anchor.getAttribute("data-b")) anchor = br.querySelector('[data-b="' + anchor.getAttribute("data-b") + '"]') || anchor; /* the bar was drawn again */
      popFor = anchor; pop.onclick = null; pop.oninput = null; pop.onchange = null; pop.onpaste = null; fill(pop); pop.hidden = false;
      var r = anchor.getBoundingClientRect(), R = root.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, x, y;
      if (side === "at") { x = clamp(r.left - R.left, 8, R.width - pw - 8); y = clamp(r.top - R.top, 8, R.height - ph - 8); }
      else if (side === "right") { x = r.right - R.left + 8; y = clamp(r.top - R.top - 10, 8, R.height - ph - 8); }
      else if (side === "up") { x = clamp(r.right - R.left - pw, 8, R.width - pw - 8); y = r.top - R.top - ph - 8; }
      else { x = clamp(r.left - R.left + r.width / 2 - pw / 2, 8, R.width - pw - 8); y = r.bottom - R.top + 8; }
      pop.style.left = x + "px"; pop.style.top = Math.max(8, Math.min(y, R.height - ph - 8)) + "px";
    }
    function closePop() { pop.hidden = true; popFor = null; }
    root.addEventListener("pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target) && !(popFor && popFor.contains(e.target))) closePop(); }, true);

    /* ---------- the style bar (works like Canva's: a colour panel, and pop-ups with sliders) ---------- */
    function boardColors() { var seen = {}, out = []; doc.items.forEach(function (it) { [it.fill, it.stroke, it.color].forEach(function (c) { if (c && c[0] === "#" && !seen[c.toLowerCase()]) { seen[c.toLowerCase()] = 1; out.push(c); } }); }); return out.slice(0, 14); }
    function colorPop(anchor, title, cur, apply, o) {
      o = o || {};
      openPop(anchor, function (p) {
        var lc = String(cur || "").toLowerCase(), hex = lc[0] === "#" ? lc : "";
        var sw = function (c0) { var c = esc(c0); return '<button type="button" data-c="' + c + '" class="' + (c.toLowerCase() === lc ? "on" : "") + '" style="background:' + c + '" aria-label="' + c + '" data-tip="' + c + '"></button>'; };
        var bc = boardColors();
        p.innerHTML = "<h6>" + esc(title) + "</h6>" +
          '<div class="cv-hex"><span class="cv-hexsw" style="background:' + esc(hex || "transparent") + '"></span><input type="text" value="' + esc(hex) + '" placeholder="#4c6ef5" maxlength="7" aria-label="Colour code" spellcheck="false"></div>' +
          '<div class="cv-cgrid"><label class="cv-rainbow" data-tip="Custom colour"><input type="color" value="' + (hex.length === 7 ? hex : "#4c6ef5") + '" aria-label="Custom colour"></label>' +
          (window.EyeDropper ? '<button type="button" class="cv-tool" data-eye aria-label="Pick a colour from the screen" data-tip="Pick from the screen">' + ico("pick", 16) + "</button>" : "") +
          (o.none ? '<button type="button" data-c="none" class="cv-nonesw' + (lc === "none" ? " on" : "") + '" aria-label="None" data-tip="None"></button>' : "") + "</div>" +
          (o.preset ? "<h6>" + o.preset[0] + '</h6><div class="cv-cgrid">' + o.preset[1].map(sw).join("") + "</div>" : "") +
          (bc.length ? '<h6>On this board</h6><div class="cv-cgrid">' + bc.map(sw).join("") + "</div>" : "") +
          '<h6>Default colours</h6><div class="cv-cgrid">' + DEF_COLORS.map(sw).join("") + "</div>";
        var hexIn = p.querySelector(".cv-hex input"), hexSw = p.querySelector(".cv-hexsw");
        var parse = function () { var v = hexIn.value.trim(); if (v && v[0] !== "#") v = "#" + v; return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v.toLowerCase() : null; };
        p.onclick = function (e) {
          var b = e.target.closest("[data-c]"); if (b) { apply(b.getAttribute("data-c")); closePop(); return; }
          if (e.target.closest("[data-eye]")) { closePop(); new window.EyeDropper().open().then(function (r) { apply(r.sRGBHex); }, function () {}); }
        };
        p.oninput = function (e) {
          if (e.target.type === "color") { hexIn.value = e.target.value; hexSw.style.background = e.target.value; apply(e.target.value, true); }
          else if (e.target === hexIn) { var v = parse(); if (v) { hexSw.style.background = v; apply(v, true); } }
        };
        p.onchange = function (e) { if (e.target.type === "color") apply(e.target.value); else if (e.target === hexIn) { var v = parse(); if (v) apply(v); } };
      }, o.side);
    }
    function sliderHtml(label, min, max, val) { return '<div class="cv-sl"><span>' + label + '</span><div class="cv-row"><input type="range" min="' + min + '" max="' + max + '" step="1" value="' + val + '" aria-label="' + label + '"><input class="cv-nb" inputmode="numeric" value="' + val + '" aria-label="' + label + '"></div></div>'; }
    function wireSlider(box, min, max, apply) {
      var r = box.querySelector("input[type=range]"), n = box.querySelector(".cv-nb");
      var set = function (v, live) { v = clamp(Math.round(+v || 0), min, max); r.value = v; if (!live || document.activeElement !== n) n.value = v; apply(v, live); };
      r.addEventListener("input", function () { set(r.value, true); });
      r.addEventListener("change", function () { set(r.value, false); });
      n.addEventListener("change", function () { set(n.value, false); });
      n.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); set(n.value, false); } else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); set(+n.value + (e.key === "ArrowUp" ? 1 : -1), false); } });
      return set;
    }
    function sliderPop(anchor, title, min, max, val, apply) { openPop(anchor, function (p) { p.innerHTML = sliderHtml(title, min, max, val); wireSlider(p, min, max, apply); }); }
    /* what the bar edits: the selection, or the defaults for the tool in hand */
    function targets() { var s = selItems().filter(function (it) { return !it.lock; }); return s; }
    function setProp(fn, live) {
      var t = targets();
      if (t.length) { t.forEach(function (it) { fn(it); fitText(it); }); if (live) draw(); else commit(); }
      if (!live) paintProps();
    }
    function kindOf(it) { return it.type === "pen" && it.hl ? "hl" : it.type; }
    function strokePop(anchor) {
      var t = targets(), one = t[0], kind = one ? kindOf(one) : (tool === "shape" ? shapeKind : tool);
      var isPen = kind === "pen" || kind === "hl", lineish = kind === "line" || kind === "arrow", shapeish = !isPen && !lineish;
      var sw = one ? (one.sw || 0) : (kind === "pen" ? style.pw : kind === "hl" ? style.hlw : style.dash === "none" ? 0 : style.sw);
      var dash = sw ? ((one ? one.dash : style.dash) || "solid") : "none"; if (lineish && dash === "none") dash = "solid";
      var max = kind === "hl" ? 80 : 40, min = shapeish ? 0 : 1;
      openPop(anchor, function (p) {
        var dashes = (shapeish ? [["none", '<circle cx="12" cy="12" r="7"/><path d="M7 17L17 7"/>', "No border"]] : []).concat([["solid", '<path d="M3 12h18"/>', "Solid"], ["dash", '<path d="M3 12h6.5M14 12h7"/>', "Long dashes"], ["sdash", '<path d="M3 12h3.5M10 12h4M18 12h3"/>', "Dashes"], ["dot", '<path d="M3 12h.1M7.5 12h.1M12 12h.1M16.5 12h.1M21 12h.1"/>', "Dots"]]);
        p.innerHTML = (isPen ? "" : '<div class="cv-dash">' + dashes.map(function (d) { return '<button type="button" class="' + (dash === d[0] ? "on" : "") + '" data-dash="' + d[0] + '" aria-label="' + d[2] + '" data-tip="' + d[2] + '"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="' + (d[0] === "dot" ? 2.8 : 2) + '" stroke-linecap="round">' + d[1] + "</svg></button>"; }).join("") + "</div>") +
          (lineish ? '<label class="cv-tog"><span>Rounded ends</span><input type="checkbox" data-cap' + ((one ? one.cap : style.cap) !== "butt" ? " checked" : "") + "><i></i></label>" : "") +
          sliderHtml("Stroke weight", min, max, Math.round(sw));
        var paintDash = function (d) { [].forEach.call(p.querySelectorAll("[data-dash]"), function (b) { b.classList.toggle("on", b.getAttribute("data-dash") === d); }); };
        var setW = wireSlider(p.querySelector(".cv-sl"), min, max, function (v, live) {
          if (kind === "pen") style.pw = v; else if (kind === "hl") style.hlw = v; else if (v) { style.sw = v; if (style.dash === "none") style.dash = "solid"; } else style.dash = "none";
          setProp(function (it) { if (it.type === "text" || it.type === "sticky" || it.type === "chart") return; it.sw = v; if (v > 0 && (it.type === "image" || SHAPES.indexOf(it.type) >= 0) && (!it.stroke || it.stroke === "none")) it.stroke = inkDefault(); }, live);
          if (!isPen) paintDash(v ? (dash === "none" ? "solid" : dash) : "none");
        });
        p.onclick = function (e) {
          var b = e.target.closest("[data-dash]"); if (!b) return;
          var d = b.getAttribute("data-dash"); dash = d;
          if (d === "none") { setW(0, false); return; }
          style.dash = d; var cur = +p.querySelector(".cv-nb").value;
          setProp(function (it) { if (it.type === "text" || it.type === "sticky" || it.type === "chart") return; it.dash = d; });
          if (!cur) setW(style.sw || 4, false); else paintDash(d);
        };
        p.onchange = function (e) { if (e.target.hasAttribute("data-cap")) { var cap = e.target.checked ? "round" : "butt"; style.cap = cap; setProp(function (it) { if (isLine(it)) it.cap = cap; }); } };
      });
    }
    function headPop(anchor, which) {
      var one = targets()[0], cur = one ? (one[which] || "none") : (which === "end" && tool === "arrow" ? "arrow" : "none");
      openPop(anchor, function (p) {
        p.innerHTML = '<div class="cv-heads">' + HEADS.map(function (k) { return '<button type="button" class="' + (cur === k ? "on" : "") + '" data-head="' + k + '" aria-label="' + HEAD_NAMES[k] + '" data-tip="' + HEAD_NAMES[k] + '">' + headSvg(k, which === "start") + "</button>"; }).join("") + "</div>";
        p.onclick = function (e) { var b = e.target.closest("[data-head]"); if (!b) return; var k = b.getAttribute("data-head"); setProp(function (it) { if (isLine(it)) it[which] = k; }); closePop(); };
      });
    }
    function routePop(anchor) {
      var one = targets()[0], cur = (one ? one.route : style.route) || "straight";
      openPop(anchor, function (p) {
        p.innerHTML = [["straight", "Straight"], ["elbow", "Elbowed"], ["curve", "Curved"]].map(function (r) { return '<button type="button" class="cv-item' + (cur === r[0] ? " on" : "") + '" data-route="' + r[0] + '">' + ico("r_" + r[0], 17) + r[1] + (cur === r[0] ? "<small>\u2713</small>" : "") + "</button>"; }).join("");
        p.onclick = function (e) { var b = e.target.closest("[data-route]"); if (!b) return; var v = b.getAttribute("data-route"); style.route = v; setProp(function (it) { if (isLine(it)) it.route = v; }); closePop(); };
      });
    }
    function dataPop(anchor, it) {
      openPop(anchor, function (p) {
        var paint = function () {
          var S = it.series, L = it.labels, round = it.kind === "pie" || it.kind === "donut", SS = round ? S.slice(0, 1) : S;
          p.innerHTML = "<h6>Data</h6>" + '<div class="cv-tbl-wrap"><table class="cv-tbl"><thead><tr><th></th>' +
            SS.map(function (sr, si) { return '<th><input value="' + esc(sr.name) + '" data-sn="' + si + '" aria-label="Series name">' + (SS.length > 1 ? '<button type="button" class="cv-x" data-ds="' + si + '" aria-label="Remove this series" data-tip="Remove">\u00d7</button>' : "") + "</th>"; }).join("") + "<th></th></tr></thead><tbody>" +
            L.map(function (l, i) { return '<tr><td><input value="' + esc(l) + '" data-lb="' + i + '" aria-label="Label"></td>' + SS.map(function (sr, si) { var v = sr.values[i]; return '<td><input inputmode="decimal" value="' + esc(v == null ? "" : v) + '" data-v="' + si + "," + i + '" aria-label="Value"></td>'; }).join("") + "<td>" + (L.length > 1 ? '<button type="button" class="cv-x" data-dr="' + i + '" aria-label="Remove this row" data-tip="Remove">\u00d7</button>' : "") + "</td></tr>"; }).join("") +
            "</tbody></table></div>" +
            '<div class="cv-row"><button type="button" class="cv-pill-b" data-add="row">' + ico("plus", 14) + "Row</button>" + (round ? "" : '<button type="button" class="cv-pill-b" data-add="col">' + ico("plus", 14) + "Series</button>") + '<small class="cv-note">You can paste from a spreadsheet</small></div>';
        };
        paint();
        p.oninput = function (e) {
          var t = e.target, v;
          if ((v = t.getAttribute("data-lb")) != null) it.labels[+v] = t.value;
          else if ((v = t.getAttribute("data-sn")) != null) it.series[+v].name = t.value;
          else if ((v = t.getAttribute("data-v")) != null) { var q = v.split(","), num = parseFloat(t.value.replace(/,/g, "")); it.series[+q[0]].values[+q[1]] = isNaN(num) ? 0 : num; }
          draw();
        };
        p.onchange = function () { commit(); };
        p.onclick = function (e) {
          var b = e.target.closest("button"); if (!b) return;
          if (b.getAttribute("data-add") === "row") { it.labels.push("Item " + (it.labels.length + 1)); it.series.forEach(function (sr) { sr.values.push(0); }); }
          else if (b.getAttribute("data-add") === "col") it.series.push({ name: "Series " + (it.series.length + 1), values: it.labels.map(function () { return 0; }) });
          else if (b.hasAttribute("data-dr")) { var i = +b.getAttribute("data-dr"); it.labels.splice(i, 1); it.series.forEach(function (sr) { sr.values.splice(i, 1); }); }
          else if (b.hasAttribute("data-ds")) it.series.splice(+b.getAttribute("data-ds"), 1);
          else return;
          commit(); paint();
        };
        p.onpaste = function (e) {
          var txt = e.clipboardData && e.clipboardData.getData("text/plain"); if (!txt || !/[\t\n]/.test(txt.trim())) return;
          e.preventDefault();
          var rows = txt.replace(/\r/g, "").trim().split("\n").map(function (r) { return r.split("\t"); });
          var hd = rows.length > 1 && rows[0].slice(1).some(function (c) { return c.trim() && isNaN(parseFloat(c)); }) ? rows.shift() : null;
          var cols = Math.max(1, Math.max.apply(null, rows.map(function (r) { return r.length; })) - 1);
          it.labels = rows.map(function (r) { return r[0]; }); it.series = [];
          for (var k = 0; k < cols; k++) it.series.push({ name: hd && hd[k + 1] ? hd[k + 1] : "Series " + (k + 1), values: rows.map(function (r) { var n = parseFloat(String(r[k + 1] || "").replace(/,/g, "")); return isNaN(n) ? 0 : n; }) });
          commit(); paint();
        };
      });
    }
    /* in the middle, but never over the title: beside it, or under it when there is no room */
    function seat() {
      props.style.left = props.style.top = props.style.transform = props.style.maxWidth = ""; var t = titleIn.parentNode, r = t.offsetLeft + t.offsetWidth + 10, w = props.offsetWidth; if (!t.offsetWidth || !w || W < 700 || (W - w) / 2 >= r) return;
      if (r + w <= W - 12) { props.style.left = r + "px"; props.style.transform = "none"; } else { props.style.top = t.offsetTop + t.offsetHeight + 8 + "px"; props.style.left = Math.max(70, (W - w) / 2) + "px"; props.style.transform = "none"; props.style.maxWidth = "calc(100% - 82px)"; }
    }
    function paintProps() {
      layersSoon(); picked();
      if (ro) { props.innerHTML = ""; return; }
      var t = targets(), types = {}, one = t[0];
      t.forEach(function (it) { types[kindOf(it)] = 1; });
      var kinds = Object.keys(types), drawingTool = !t.length && ["pen", "hl", "shape", "line", "arrow", "text", "sticky"].indexOf(tool) >= 0;
      if (!t.length && !drawingTool) { props.innerHTML = ""; return; }
      var k = t.length ? kinds : [tool === "shape" ? shapeKind : tool];
      var has = function (list) { return list.some(function (x) { return k.indexOf(x) >= 0; }); }, only = function (list) { return k.every(function (x) { return list.indexOf(x) >= 0; }); };
      var sep = '<span class="cv-sep"></span>', h = "";
      var swatch = function (p, tip, color, square) { return '<button type="button" class="cv-b" data-p="' + p + '" data-tip="' + tip + '" aria-label="' + tip + '"><span class="cv-sw' + (square ? " fill" : "") + (!color || color === "none" ? " none" : "") + '" style="' + (color && color !== "none" ? "background:" + esc(color) : "") + '"></span></button>'; };
      var KEYS = { bold: MOD + "B", italic: MOD + "I", under: MOD + "U", strike: MOD + (MOD === "Ctrl+" ? "Shift+X" : "\u21e7X") };
      var ib = function (p, icon, tip, on) { return '<button type="button" class="cv-b' + (on ? " on" : "") + '" data-p="' + p + '" data-tip="' + tip + '"' + (KEYS[p] ? ' data-k="' + KEYS[p] + '"' : "") + ' aria-label="' + tip + '">' + icon + "</button>"; };
      var csw = one ? (one.sw || 0) : (tool === "pen" ? style.pw : tool === "hl" ? style.hlw : style.dash === "none" ? 0 : style.sw);
      if (has(["chart"]) && k.length === 1 && one) {
        var cn = CHARTS.filter(function (c) { return c[0] === one.kind; })[0] || CHARTS[0];
        h += '<button type="button" class="cv-tb" data-p="ctype" data-tip="Chart type">' + ico(cn[1], 17) + "<span>" + cn[2] + '</span></button><button type="button" class="cv-tb" data-p="cdata" data-tip="Change the numbers and labels">' + ico("table", 16) + "<span>Edit data</span></button>";
      }
      if (has(["table"]) && k.length === 1 && one) {
        h += ib("t-addRow", ico("rowAdd", 18), "Add a row") + ib("t-addCol", ico("colAdd", 18), "Add a column") + ib("t-delRow", ico("rowDel", 18), "Delete a row") + ib("t-delCol", ico("colDel", 18), "Delete a column") +
          ib("t-head", ico("tHead", 18), one.head ? "Header row: on" : "Header row: off", one.head) + sep + swatch("stroke", "Line colour", one.stroke) +
          '<div class="cv-num"><button type="button" class="cv-b" data-p="size-" data-tip="Smaller text" aria-label="Smaller text">' + ico("minus", 15) + '</button><input type="number" min="8" max="400" value="' + Math.round(one.size || 15) + '" data-p="size" aria-label="Text size"><button type="button" class="cv-b" data-p="size+" data-tip="Bigger text" aria-label="Bigger text">' + ico("plus", 15) + "</button></div>" +
          '<button type="button" class="cv-b" data-p="tcolor" data-tip="Text colour" aria-label="Text colour"><span class="cv-tc" style="--c:' + esc(one.color || "#212529") + '">A</span></button>';
      }
      if (one && k.length === 1) {
        if (k[0] === "callout") h += '<button type="button" class="cv-tb" data-p="call" data-tip="Kind of box"><span class="cv-ci" style="background:' + callOf(one.kind)[2] + '">' + callOf(one.kind)[3] + "</span><span>" + callOf(one.kind)[1] + "</span></button>";
        if (k[0] === "math" || k[0] === "diagram") h += '<button type="button" class="cv-tb" data-p="editit">' + ico("pick", 16) + "<span>Edit</span></button>";
        if (k[0] === "code") h += '<button type="button" class="cv-tb" data-p="lang" data-tip="Language">' + ico("codeblock", 16) + "<span>" + esc(window.HubCode ? HubCode.names[langOf(one)] : "Code") + "</span></button>";
        if (k[0] === "math" || k[0] === "code") h += '<div class="cv-num"><button type="button" class="cv-b" data-p="size-" data-tip="Smaller" aria-label="Smaller">' + ico("minus", 15) + '</button><input type="number" min="8" max="400" value="' + Math.round(one.size) + '" data-p="size" aria-label="Size"><button type="button" class="cv-b" data-p="size+" data-tip="Bigger" aria-label="Bigger">' + ico("plus", 15) + "</button></div>";
        if (k[0] === "math") h += '<button type="button" class="cv-b" data-p="tcolor" data-tip="Colour" aria-label="Colour"><span class="cv-tc" style="--c:' + esc(one.color || inkDefault()) + '">A</span></button>';
      }
      if (has(SHAPES)) h += swatch("fill", "Fill colour", one && SHAPES.indexOf(one.type) >= 0 ? one.fill : style.fill, true);
      if (has(["sticky"])) h += swatch("sticky", "Note colour", one ? one.fill : style.sticky, true);
      if (has(["line", "arrow", "pen"])) h += swatch("stroke", "Colour", one ? one.stroke : style.stroke || inkDefault());
      else if (has(SHAPES.concat(["image"])) && csw > 0) h += swatch("stroke", "Border colour", one ? one.stroke : style.stroke || inkDefault());
      if (has(["hl"])) h += swatch("hlc", "Highlighter colour", one ? one.stroke : style.hlColor);
      if (has(SHAPES.concat(["image", "line", "arrow", "pen", "hl"]))) h += ib("sstyle", ico("strokes", 18), only(["pen", "hl"]) ? "Stroke weight" : "Stroke style");
      if (only(["rect", "image"])) h += ib("corners", ico("corners", 18), "Corners");
      if (only(["line", "arrow"])) {
        var s0 = one ? one.start || "none" : "none", e0 = one ? one.end || "none" : (tool === "arrow" ? "arrow" : "none");
        h += ib("start", headSvg(s0 === "none" ? "bar" : s0, true).replace('width="22" height="22"', 'width="20" height="20"'), "Line start") + ib("flip", ico("flip", 18), "Reverse") + ib("end", headSvg(e0 === "none" ? "bar" : e0).replace('width="22" height="22"', 'width="20" height="20"'), "Line end") +
          ib("route", ico("r_" + ((one ? one.route : style.route) || "straight"), 18), "Line type");
      }
      if (has(["text", "sticky", "callout"]) || (one && TEXTY[one.type] && one.type !== "code" && (one.text || editing === one))) {
        var src = one && TEXTY[one.type] ? one : style, F = window.NotesFonts, fname = F ? F.of(src.font).l : "Font", tc = one && TEXTY[one.type] ? (one.color || "#1e1e1e") : style.stroke || inkDefault();
        h += sep + '<button type="button" class="cv-font" data-p="font" data-tip="Font" style="font-family:' + esc(fontStack(src.font)) + '">' + esc(fname) + "</button>" +
          '<div class="cv-num"><button type="button" class="cv-b" data-p="size-" data-tip="Smaller" aria-label="Smaller">' + ico("minus", 15) + '</button><input type="number" min="8" max="400" value="' + Math.round(src.size) + '" data-p="size" aria-label="Text size"><button type="button" class="cv-b" data-p="size+" data-tip="Bigger" aria-label="Bigger">' + ico("plus", 15) + "</button></div>" +
          '<button type="button" class="cv-b" data-p="tcolor" data-tip="Text colour" aria-label="Text colour"><span class="cv-tc" style="--c:' + esc(tc) + '">A</span></button>' +
          ib("bold", ico("bold", 16), "Bold", src.bold) + ib("italic", ico("italic", 16), "Italic", src.italic) + ib("under", ico("under", 16), "Underline", src.under) + ib("strike", ico("strike", 16), "Strikethrough", src.strike) +
          ib("align", ico(src.align === "center" ? "alignC" : src.align === "right" ? "alignR" : "alignL", 16), "Align text") + (one && one.type === "text" ? ib("list", ico(one.list === "ol" ? "listO" : "listU", 16), one.list === "ol" ? "Numbers" : one.list ? "Bullets" : "List", one.list) : "");
      }
      if (opt.askAi && t.length === 1 && wordy(one) && !one.lock) h = '<button type="button" class="cv-b cv-ask" data-p="askai" data-tip="Ask AI" aria-label="Ask AI">' + ico("spark", 18) + "</button>" + (h.indexOf(sep) ? sep : "") + h;
      h += sep + ib("opacity", ico("opacity", 17), "Transparency");
      if (t.length) {
        if (one && one.type === "image") h += sep + '<button type="button" class="cv-tb" data-p="pic">' + (one.src ? "Replace" : "Choose picture") + "</button>";
        if (t.length > 1 || PG) h += '<button type="button" class="cv-b" data-a="align" data-tip="Align and spread out" aria-label="Align">' + ico("align", 17) + "</button>";
        h += '<button type="button" class="cv-tb" data-p="position" data-tip="Layers and arrange">Position</button>';
      }
      props.innerHTML = h; seat();
    }
    /* ---------- AI on an item's words (notes/app runs the chat). It gets this: what the item says as simple HTML, a way to build and put back a new version, and a place over the item to show it ---------- */
    var NAMES = { text: "Text box", sticky: "Sticky note", callout: "Callout", code: "Code", table: "Table" }, card = null;
    function wordy(it) { return !!it && (!!TEXTY[it.type] || it.type === "table") && !it.pn && (editing === it || (it.type === "table" ? it.cells.some(function (r) { return r.some(function (c) { return String(c || "").trim(); }); }) : !!String(it.text || "").trim())); }
    function htmlOf(it, text) {
      if (it.type === "table") return "<table>" + it.cells.map(function (r, i) { var g = it.head && !i ? "th" : "td"; return "<tr>" + r.map(function (c) { return "<" + g + ">" + esc(c || "") + "</" + g + ">"; }).join("") + "</tr>"; }).join("") + "</table>";
      if (it.type === "code") return '<pre data-lang="' + esc(it.lang || langOf(it)) + '">' + esc(text) + "</pre>";
      if (it.list) return "<" + it.list + ">" + text.split("\n").filter(function (l) { return l.trim(); }).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</" + it.list + ">";
      return text.split(/\n[ \t]*\n+/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
    }
    /* HTML to what an item can hold: plain lines, or one list, or a table's cells */
    function plainOf(html, it, was) {
      var d = new DOMParser().parseFromString("<body>" + html, "text/html").body, tb = d.querySelector("table"), pre = d.querySelector("pre"), one = d.children.length === 1 && /^(UL|OL)$/.test(d.firstElementChild.tagName) ? d.firstElementChild.tagName.toLowerCase() : null;
      if (it.type === "table") { if (!tb) return null; var R = [].map.call(tb.rows, function (r) { return [].map.call(r.cells, function (c) { return c.textContent.replace(/\s+/g, " ").trim(); }); }), n = Math.max.apply(null, R.map(function (r) { return r.length; }).concat(1)); R.forEach(function (r) { while (r.length < n) r.push(""); }); return R.length ? { cells: R } : null; }
      if (it.type === "code") return { text: (pre || d).textContent.replace(/^\n+|\s+$/g, ""), lang: pre && pre.getAttribute("data-lang") };
      if (one && it.type !== "text") one = null;
      var out = [], cur = null, gap = /\n[ \t]*\n/.test(was || "") ? "\n\n" : "\n", push = function (t, g) { out.push([t, g]); }, end = function () { if (cur != null && cur.trim()) push(cur.trim(), 0); cur = null; };
      (function walk(n, dep) {
        [].forEach.call(n.childNodes, function (c) {
          if (c.nodeType === 3) { var t = c.nodeValue.replace(/\s+/g, " "); if (cur != null || t.trim()) cur = (cur || "") + t; return; }
          if (c.nodeType !== 1) return;
          if (c.tagName === "BR") { push((cur || "").trim(), 0); cur = null; return; }
          var li = c.tagName === "LI", blk = li || /^(P|H[1-6]|DIV|BLOCKQUOTE|TR|PRE|UL|OL|TABLE)$/.test(c.tagName); if (!blk) return /^T[DH]$/.test(c.tagName) ? (walk(c, dep), cur = (cur || "") + "  ") : walk(c, dep);
          end(); var at = out.length; if (li) cur = one ? "" : (new Array(dep)).join("  ") + (n.tagName === "OL" ? [].indexOf.call(n.children, c) + 1 + ". " : "\u2022 "); walk(c, /^(UL|OL)$/.test(c.tagName) ? dep + 1 : dep); end(); if (!li && out[at] && /^(P|DIV|UL|OL|BLOCKQUOTE|TABLE)$/.test(c.tagName)) out[at][1] = 1;
        });
        if (n === d) end();
      })(d, 0);
      return { text: out.map(function (l, i) { return (i ? (l[1] && !one ? gap : "\n") : "") + l[0]; }).join("").replace(/\s+$/, ""), list: one };
    }
    function target(it) {
      if (!wordy(it)) return null;
      var id = it.id, live = function () { return root.isConnected ? byId(id) : null; }, a = 0, z = 0, whole = function () { var x = live(); return x ? (editing === x ? ta.value : String(x.text || "")) : ""; };
      if (editing === it && ta.selectionEnd > ta.selectionStart && ta.value.slice(ta.selectionStart, ta.selectionEnd).trim()) { a = ta.selectionStart; z = ta.selectionEnd; }
      var bit = z ? whole().slice(a, z) : "", T = {
        id: id, type: it.type, host: host, name: NAMES[it.type] || "Shape", part: !!z,
        alive: function () { var x = live(); return !!x && (!z || whole().slice(a, z) === bit); },
        all: function () { a = z = 0; T.part = false; },
        text: function () { var x = live(); return !x ? "" : z ? bit : x.type === "table" ? x.cells.map(function (r) { return r.join(" "); }).join("\n") : whole(); },
        html: function () { var x = live(); return !x ? "" : z ? "<p>" + esc(bit).replace(/\n/g, "<br>") + "</p>" : htmlOf(x, whole()); },
        was: function () { var x = live(); return x ? htmlOf(x, whole()) : ""; },
        /* the item as it would be with this answer in it: { html, data }, or null when it doesn't fit there. add: the answer goes under what is there */
        build: function (html, add) {
          var x = live(); if (!x) return null; var t = whole(), p = plainOf(html, x, z ? bit : t); if (!p) return null; if (p.cells) return { html: htmlOf(Object.assign({}, x, p)), data: p };
          var c = Object.assign({}, x), d = { text: p.text };
          if (x.type === "code") { if (p.lang) d.lang = p.lang; } else if (z) d.text = t.slice(0, a) + (/^\s*/.exec(bit)[0]) + p.text + (/\s*$/.exec(bit)[0]) + t.slice(z); else if (x.type === "text") d.list = add ? x.list : p.list || null;
          if (add) d.text = t.replace(/\s+$/, "") + (x.list ? "\n" : "\n\n") + p.text; return { html: htmlOf(Object.assign(c, d), d.text), data: d };
        },
        put: function (d) {
          var x = live(); if (!x) return false; if (editing === x) endEdit(); if (cellEd) saveCell(true); x = live(); if (!x) return false;
          if (d.cells) { var g = tGeo(x); x.cells = d.cells; x.h = g.rh * d.cells.length; x.w = g.cw * d.cells[0].length; }
          else { x.text = d.text; if (d.lang) x.lang = d.lang; if ("list" in d) { if (d.list && !x.list && x.auto) { x.auto = false; x.w += x.size * 1.6; } if (d.list) x.list = d.list; else delete x.list; } if (x.type === "text" && x.auto && x.w * 1 && textWidth(d.text.split("\n"), x) > Math.max(520, x.w * 1.6)) { x.auto = false; x.w = Math.max(520, x.w); } }
          fitText(x); if (!z) sel = [id]; T.all(); commit(); paintProps(); cv.focus({ preventScroll: true }); return true;
        },
        /* move the board until the item is in the middle of what is left beside the panel, if it isn't there already */
        look: function () { if (PG) { fit(); if (editing) placeTa(); return; } var x = live(); if (!x) return; var b = bbox(x), s = toScreen(b.x, b.y), w = b.w * view.z, h = b.h * view.z; if (s.x >= 8 && s.x + w <= W - 8 && s.y >= 56 && s.y + h <= H - 8) return; view.x += W / 2 - (s.x + w / 2); view.y += H / 2 - (s.y + h / 2); draw(); if (editing) placeTa(); },
        /* the answer as a text box of its own, under this item */
        beside: function (html) {
          var x = live(); if (!x) return false; var p = plainOf(html, { type: "text" }, "\n\n"), b = bbox(x), n = newItem("text", { x: b.x, y: b.y + b.h + 18 }); if (!p.text) return false;
          n.text = p.text; if (p.list) n.list = p.list; n.size = x.type === "text" ? x.size : 20; if (x.type === "text") { n.font = x.font; n.color = x.color; } n.auto = false; n.w = Math.max(300, Math.min(620, b.w)); fitText(n); if (PG) { n.y = Math.min(n.y, Math.max(0, PG.h - n.h - 20)); n.x = Math.min(n.x, Math.max(0, PG.w - n.w - 20)); }
          doc.items.push(n); sel = [n.id]; setTool("select"); commit(); paintProps(); cv.focus({ preventScroll: true }); return true;
        },
        show: function (e, gone) { if (card && card.el !== e) card.el.remove(); card = e ? { el: e, id: id, gone: gone } : null; if (e) { e.classList.add("cv-sug"); if (e.parentNode !== root) root.appendChild(e); } draw(); }
      };
      return T;
    }
    function placeCard() {
      if (!card) return; var it = byId(card.id), e = card.el; if (!it || !root.isConnected) { var g = card.gone; card = null; e.remove(); if (g) setTimeout(g, 0); return; }
      var b = bbox(it), s = toScreen(b.x, b.y), w = Math.min(W - 24, Math.max(390, Math.min(620, b.w * view.z + 28))); e.style.width = Math.round(w) + "px";
      var big = clamp((it.size || 15) * view.z, 14, 26); if (it.type !== "table" && it.type !== "code") { e.firstChild.style.fontSize = big + "px"; e.firstChild.style.fontFamily = fontStack(it.font || "inter"); }
      var top = 62, x = clamp(s.x + b.w * view.z / 2 - w / 2, 12, Math.max(12, W - w - 12)), y = clamp(s.y - 12, Math.min(top, Math.max(12, H - e.offsetHeight - 12)), Math.max(12, H - e.offsetHeight - 12));
      e.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    }
    var pickT = 0; function picked() { if (!opt.onPick || pickT) return; pickT = setTimeout(function () { pickT = 0; if (!root.isConnected) return; var t = selItems(); opt.onPick(t.length === 1 && !t[0].lock ? target(t[0]) : null); }, 0); }
    if (opt.onPick) ["keyup", "mouseup", "select"].forEach(function (k) { ta.addEventListener(k, picked); });
    props.addEventListener("mousedown", function (e) { if (e.target.tagName !== "INPUT") e.preventDefault(); });
    /* bold, italic, underline and the rest, from the bar or the keys: for everything picked, or the box being typed in */
    var fmt = function (it) { return TEXTY[it.type] && it.type !== "code"; };
    function format(p) { var t = targets().filter(fmt), on = t.length ? !t.every(function (it) { return it[p]; }) : !style[p]; if (!t.length) style[p] = on; setProp(function (it) { if (fmt(it)) it[p] = on; }); if (editing) styleTa(); }
    function listAs(v) { setProp(function (it) { if (it.type !== "text") return; if (!v || it.list === v) { delete it.list; return; } if (!it.list && it.auto) { it.auto = false; it.w += it.size * 1.6; } it.list = v; }); if (editing) styleTa(); }
    function bigger(d) { var step = function (v) { return clamp(Math.round(v + d * Math.max(1, v * 0.1)), 8, 400); }, t = targets(), w = t.filter(function (it) { return it.type === "text"; })[0]; setProp(function (it) { if (TEXTY[it.type] || it.type === "table" || it.type === "math") it.size = step(it.size || 15); }); if (w || !t.length) { style.size = w ? w.size : step(style.size); keepText(); } if (editing) styleTa(); }
    function textKey(e) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || !targets().some(fmt)) return false; var k = e.key.toLowerCase(), c = e.code, al = { KeyL: "left", KeyE: "center", KeyR: "right" }[c];
      if (!e.shiftKey) { k = { b: "bold", i: "italic", u: "under" }[k]; if (!k) return false; format(k); }
      else if (c === "KeyX") format("strike"); else if (c === "Period" || c === "Comma") bigger(c === "Period" ? 1 : -1); else if (c === "Digit8" || c === "Digit7") listAs(c === "Digit8" ? "ul" : "ol");
      else if (al) { style.align = al; setProp(function (it) { if (fmt(it)) it.align = al; }); if (editing) styleTa(); } else return false;
      e.preventDefault(); return true;
    }
    props.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var p = b.getAttribute("data-p"), a = b.getAttribute("data-a"), t = targets(), one = t[0];
      if (p === "fill") return colorPop(b, "Fill colour", one ? one.fill : style.fill, function (c, live) { if (!live) style.fill = c; setProp(function (it) { if (SHAPES.indexOf(it.type) >= 0) { it.fill = c; if (c !== "none" && it.text && it.color === it.stroke && isDark(c) !== isDark(board().bg)) it.color = isDark(c) ? "#ffffff" : "#1e1e1e"; } }, live); }, { none: true });
      if (p === "stroke") return colorPop(b, one && (SHAPES.indexOf(one.type) >= 0 || one.type === "image") ? "Border colour" : "Colour", one ? one.stroke : style.stroke || inkDefault(), function (c, live) { if (!live) style.stroke = c; setProp(function (it) { if (it.type === "text" || it.type === "sticky" || it.type === "chart") return; if (SHAPES.indexOf(it.type) >= 0 && (!it.color || it.color === it.stroke)) it.color = c; it.stroke = c; }, live); });
      if (p && p.indexOf("t-") === 0 && one && one.type === "table") { var tg = tGeo(one), ta2 = tableAt && tableAt.id === one.id ? tableAt : { r: tg.R - 1, c: tg.C - 1 }; tableOp(one, p.slice(2), /Row/.test(p) ? ta2.r : ta2.c); return; }
      if (p === "tcolor") return colorPop(b, "Text colour", one && (inky(one) || one.type === "table") ? one.color : style.stroke || inkDefault(), function (c, live) { if (!live && !t.length) style.stroke = c; setProp(function (it) { if (inky(it) || it.type === "table") it.color = c; }, live); if (editing) styleTa(); });
      if (p === "hlc") return colorPop(b, "Highlighter colour", one ? one.stroke : style.hlColor, function (c, live) { if (!live) style.hlColor = c; setProp(function (it) { it.stroke = c; }, live); }, { preset: ["Highlighters", ["#ffd43b", "#ff922b", "#ff8787", "#f783ac", "#b197fc", "#74c0fc", "#63e6be", "#a9e34b"]] });
      if (p === "sticky") return colorPop(b, "Note colour", one ? one.fill : style.sticky, function (c, live) { if (!live) style.sticky = c; setProp(function (it) { if (it.type === "sticky") it.fill = c; }, live); }, { preset: ["Sticky notes", STICKY] });
      if (p === "sstyle") return strokePop(b);
      if (p === "corners") return sliderPop(b, "Corner rounding", 0, 200, Math.round(one ? radOf(one) : style.rad), function (v, live) { style.rad = v; setProp(function (it) { if (it.type === "rect" || it.type === "image") { it.rad = v; delete it.r; } }, live); });
      if (p === "start" || p === "end") return headPop(b, p);
      if (p === "flip") return setProp(function (it) { if (!isLine(it)) return; var h0 = it.start || "none"; it.start = it.end || "none"; it.end = h0; });
      if (p === "route") return routePop(b);
      if (p === "askai") { var tg0 = target(one); if (!tg0) return; if (!tg0.text().trim()) return opt.toast && opt.toast("Write something in it first."); return opt.askAi(tg0); }
      if (p === "editit" && one) return one.type === "math" ? mathEdit(one) : diagramEdit(one);
      if (p === "call" && one) return calloutPop(b, one.kind, function (k2) { setProp(function (it) { if (it.type === "callout") it.kind = k2; }); });
      if (p === "lang" && one) return openPop(b, function (pp) { var cur = langOf(one); pp.innerHTML = "<h6>Language</h6>" + Object.keys(HubCode.names).map(function (l) { return '<button type="button" class="cv-item' + (l === cur ? " on" : "") + '" data-lang="' + l + '">' + esc(HubCode.names[l]) + "</button>"; }).join(""); pp.onclick = function (ev) { var x = ev.target.closest("[data-lang]"); if (!x) return; closePop(); setProp(function (it) { if (it.type === "code") it.lang = x.getAttribute("data-lang"); }); }; });
      if (p === "ctype" && one) return chartTypePop(b, one.kind, function (k2) { one.kind = k2; commit(); paintProps(); });
      if (p === "cdata" && one) return dataPop(b, one);
      if (p === "position") return toggleLayers(!layersOpen, "layers");
      if (p === "bold" || p === "italic" || p === "under" || p === "strike") return format(p);
      if (p === "list") { var nl = one.list === "ul" ? "ol" : one.list ? null : "ul"; setProp(function (it) { if (it.type !== "text") return; if (nl) { it.list = nl; if (it.auto) { it.auto = false; it.w += it.size * 1.6; } } else delete it.list; }); if (editing) styleTa(); return; }
      if (p === "pic") { putIn = one.id; fileIn.click(); return; }
      if (p === "align") { var order = ["left", "center", "right"], cur = (one && one.align) || style.align, nx = order[(order.indexOf(cur) + 1) % 3]; style.align = nx; setProp(function (it) { if (TEXTY[it.type]) it.align = nx; }); if (editing) styleTa(); return; }
      if (p === "size-" || p === "size+") return bigger(p === "size+" ? 1 : -1);
      if (p === "font") {
        var F = window.NotesFonts; if (!F) return;
        var curF = (one && one.font) || style.font;
        return openPop(b, function (pp) {
          pp.innerHTML = "<h6>Font</h6>" + F.list.map(function (f) { return '<button type="button" class="cv-item' + (f.v === curF ? " on" : "") + '" data-font="' + f.v + '" data-fv="' + f.v + '" style="font-family:' + esc(f.stack) + ';font-size:15px">' + esc(f.l) + "<small>" + esc(f.g) + "</small></button>"; }).join(""); F.lazy(pp);
          pp.onclick = function (ev) { var fb = ev.target.closest("[data-font]"); if (!fb) return; var v = fb.getAttribute("data-font"); style.font = v; keepText(); setProp(function (it) { if (TEXTY[it.type] && it.type !== "code") it.font = v; }); if (editing) styleTa(); closePop(); setTimeout(draw, 400); setTimeout(draw, 1500); };
        });
      }
      if (p === "opacity") return sliderPop(b, "Transparency", 5, 100, Math.round((one ? (one.op == null ? 1 : one.op) : style.op) * 100), function (v, live) { style.op = v / 100; setProp(function (it) { it.op = v / 100; }, live); });
      if (a) action(a, b);
    });
    props.addEventListener("change", function (e) { if (e.target.getAttribute("data-p") === "size") { var v = clamp(+e.target.value || 16, 8, 400), t = targets(); if (!t.length || t.some(function (it) { return it.type === "text"; })) { style.size = v; keepText(); } setProp(function (it) { if (TEXTY[it.type] || it.type === "table" || it.type === "math") it.size = v; }); if (editing) styleTa(); } });
    pill.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); });
    pill.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "more") return openPop(b, function (p) {
        p.innerHTML = [["fwd", "front", "Bring forward", "]"], ["bwd", "back", "Send backward", "["], ["front", "front", "Bring to front", MOD + "]"], ["back", "back", "Send to back", MOD + "["]].map(function (x) { return '<button type="button" class="cv-item" data-l="' + x[0] + '">' + ico(x[1], 16) + x[2] + "<small>" + x[3] + "</small></button>"; }).join("") +
          '<button type="button" class="cv-item" data-lp>' + ico("layers", 16) + "Show layers</button>";
        p.onclick = function (ev) { var l = ev.target.closest("[data-l]"); if (l) { layer(l.getAttribute("data-l")); return; } if (ev.target.closest("[data-lp]")) { closePop(); toggleLayers(true, "layers"); } };
      });
      if (a === "save") return savePop(b, true);
      action(a, b); pill._k = ""; draw();
    });

    /* ---------- layers panel: every item with a preview; drag to reorder, hide, lock ---------- */
    var layersOpen = false, layTab = "layers", layFilter = "all", layRaf = 0;
    function itemName(it) { if (it.text && it.text.trim()) return it.text.trim().split("\n")[0].slice(0, 40); if (it.type === "table") return "Table"; if (it.type === "chart") return ((CHARTS.filter(function (c) { return c[0] === it.kind; })[0] || CHARTS[0])[2]) + " chart"; return { rect: "Rectangle", ellipse: "Circle", tri: "Triangle", diamond: "Diamond", star: "Star", hex: "Hexagon", line: "Line", arrow: "Arrow", pen: it.hl ? "Highlight" : "Drawing", text: "Text", sticky: "Sticky note", image: "Image", callout: "Callout", code: "Code", math: "Equation", diagram: "Diagram" }[it.type] || "Item"; }
    function thumb(it) {
      var cw = 72, ch = 44, d = 2, c = document.createElement("canvas"); c.width = cw * d; c.height = ch * d; c.className = "cv-th";
      var g = c.getContext("2d"), b = bbox(it), pad = 5, sc = Math.min((cw - pad * 2) / Math.max(1, b.w), (ch - pad * 2) / Math.max(1, b.h), 3);
      g.scale(d, d); g.translate(cw / 2 - (b.x + b.w / 2) * sc, ch / 2 - (b.y + b.h / 2) * sc); g.scale(sc, sc);
      var was = editing; editing = null; try { drawItem(g, it); } catch (x) {} editing = was;
      return c;
    }
    function toggleLayers(v, tab) { layersOpen = v == null ? !layersOpen : !!v; if (tab) layTab = tab; layersEl.hidden = !layersOpen; paintLayers(); paintBar(); }
    function layersSoon() { if (!layersOpen || layRaf) return; layRaf = requestAnimationFrame(function () { layRaf = 0; paintLayers(); }); }
    function paintLayers() {
      if (!layersOpen) return;
      [].forEach.call(layersEl.querySelectorAll("[data-lt]"), function (b) { b.classList.toggle("on", b.getAttribute("data-lt") === layTab); });
      var body = layersEl.querySelector(".cv-lbody"), st = body.scrollTop;
      if (layTab === "arrange") {
        var no = sel.length ? "" : " disabled", two = sel.length > 1 ? "" : " disabled", three = sel.length > 2 ? "" : " disabled";
        body.innerHTML = '<h6>Order</h6><div class="cv-agrid">' + [["fwd", "front", "Forward"], ["bwd", "back", "Backward"], ["front", "front", "To front"], ["back", "back", "To back"]].map(function (x) { return '<button type="button" data-l="' + x[0] + '"' + no + ">" + ico(x[1], 16) + x[2] + "</button>"; }).join("") + "</div>" +
          '<h6>Align</h6><div class="cv-agrid">' + [["aT", "Top"], ["aL", "Left"], ["aM", "Middle"], ["aC", "Centre"], ["aB", "Bottom"], ["aR", "Right"]].map(function (x) { return '<button type="button" data-al="' + x[0] + '"' + two + ">" + ico(x[0], 16) + x[1] + "</button>"; }).join("") + "</div>" +
          '<h6>Spread out</h6><div class="cv-agrid"><button type="button" data-al="dH"' + three + ">" + ico("dH", 16) + 'Across</button><button type="button" data-al="dV"' + three + ">" + ico("dV", 16) + "Down</button></div>" +
          (sel.length ? "" : '<p class="cv-lnone">Pick something on the board first.</p>');
        return;
      }
      var list = doc.items.slice().reverse();
      if (layFilter === "over" && sel.length) { var U = unionBox(selItems()); list = list.filter(function (it) { var q = bbox(it); return sel.indexOf(it.id) >= 0 || !(q.x > U.x + U.w || q.x + q.w < U.x || q.y > U.y + U.h || q.y + q.h < U.y); }); }
      body.innerHTML = '<div class="cv-seg2"><button type="button" data-lf="all" class="' + (layFilter === "all" || !sel.length ? "on" : "") + '">All</button><button type="button" data-lf="over" class="' + (layFilter === "over" && sel.length ? "on" : "") + '"' + (sel.length ? "" : " disabled") + ">Overlapping</button></div><div class=\"cv-ll\"></div>";
      var ll = body.querySelector(".cv-ll"), bg = esc(board().bg);
      if (!list.length) ll.innerHTML = '<p class="cv-lnone">Nothing on the board yet.</p>';
      list.forEach(function (it) {
        var row = document.createElement("div"); row.className = "cv-lr" + (sel.indexOf(it.id) >= 0 ? " on" : "") + (it.hidden ? " off" : ""); row.setAttribute("data-lid", it.id);
        row.innerHTML = '<span class="cv-grip">' + ico("grip", 14) + '</span><span class="cv-thw" style="background:' + bg + '"></span><span class="cv-ln">' + esc(itemName(it)) + "</span>" +
          '<button type="button" class="cv-lb' + (it.hidden ? " act" : "") + '" data-lv aria-label="' + (it.hidden ? "Show" : "Hide") + '" data-tip="' + (it.hidden ? "Show" : "Hide") + '">' + ico(it.hidden ? "eyeOff" : "eye", 15) + "</button>" +
          '<button type="button" class="cv-lb' + (it.lock ? " act" : "") + '" data-lk aria-label="' + (it.lock ? "Unlock" : "Lock") + '" data-tip="' + (it.lock ? "Unlock" : "Lock") + '">' + ico(it.lock ? "lock" : "unlock", 15) + "</button>";
        row.querySelector(".cv-thw").appendChild(thumb(it)); ll.appendChild(row);
      });
      body.scrollTop = st;
    }
    layersEl.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-lclose")) return toggleLayers(false);
      var lt = b.getAttribute("data-lt"); if (lt) { layTab = lt; paintLayers(); return; }
      var lf = b.getAttribute("data-lf"); if (lf) { layFilter = lf; paintLayers(); return; }
      if (ro) return;
      var l = b.getAttribute("data-l"); if (l) { if (sel.length) { layer(l); paintLayers(); } return; }
      var al = b.getAttribute("data-al"); if (al) { alignSel(al); return; }
      var row = b.closest("[data-lid]"), it = row && byId(row.getAttribute("data-lid")); if (!it) return;
      if (b.hasAttribute("data-lv")) { it.hidden = !it.hidden; if (it.hidden) sel = sel.filter(function (x) { return x !== it.id; }); commit(); paintProps(); }
      if (b.hasAttribute("data-lk")) { it.lock = !it.lock; commit(); paintProps(); }
    });
    layersEl.addEventListener("pointerover", function (e) { var r = e.target.closest && e.target.closest("[data-lid]"), it = r ? byId(r.getAttribute("data-lid")) : null; if (it !== hover) { hover = it; draw(); } });
    layersEl.addEventListener("pointerleave", function () { if (hover) { hover = null; draw(); } });
    layersEl.addEventListener("pointerdown", function (e) {
      var row = e.target.closest(".cv-lr"); if (!row || e.target.closest("button") || e.button !== 0) return;
      e.preventDefault();
      var id = row.getAttribute("data-lid"), y0 = e.clientY, ll = row.parentNode, moved = false, line = null, target = -1;
      var rows = [].slice.call(ll.querySelectorAll(".cv-lr"));
      row.setPointerCapture(e.pointerId);
      var mv = function (ev) {
        if (ro || (!moved && Math.abs(ev.clientY - y0) < 4)) return;
        moved = true; row.classList.add("drag");
        if (!line) { line = document.createElement("div"); line.className = "cv-ldrop"; ll.appendChild(line); }
        var lr = ll.getBoundingClientRect(); target = rows.length;
        for (var i = 0; i < rows.length; i++) { var r = rows[i].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { target = i; break; } }
        var at = rows[target] ? rows[target].getBoundingClientRect().top - 4 : rows[rows.length - 1].getBoundingClientRect().bottom + 2;
        line.style.top = (at - lr.top) + "px";
        var body = layersEl.querySelector(".cv-lbody"), brc = body.getBoundingClientRect(); if (ev.clientY < brc.top + 28) body.scrollTop -= 10; else if (ev.clientY > brc.bottom - 28) body.scrollTop += 10;
      };
      var fin = function (ev) {
        row.removeEventListener("pointermove", mv); row.removeEventListener("pointerup", fin); row.removeEventListener("pointercancel", fin);
        if (line) line.remove(); row.classList.remove("drag");
        if (!moved) { if (!byId(id)) return; if (ev.shiftKey) { if (sel.indexOf(id) >= 0) sel = sel.filter(function (x) { return x !== id; }); else sel.push(id); } else sel = [id]; if (tool !== "select") setTool("select"); paintProps(); draw(); return; }
        var shown = rows.map(function (r) { return r.getAttribute("data-lid"); }), from = shown.indexOf(id);
        if (target < 0 || target === from || target === from + 1) return;
        var ns = shown.slice(); ns.splice(from, 1); ns.splice(target > from ? target - 1 : target, 0, id);
        var map = {}; doc.items.forEach(function (x) { map[x.id] = x; });
        var idxs = shown.map(function (x) { return doc.items.indexOf(map[x]); }).sort(function (p1, p2) { return p1 - p2; }), bf = ns.slice().reverse();
        idxs.forEach(function (ix, k) { doc.items[ix] = map[bf[k]]; });
        commit();
      };
      row.addEventListener("pointermove", mv); row.addEventListener("pointerup", fin); row.addEventListener("pointercancel", fin);
    });
    function isDark(c) { if (!c || c[0] !== "#") return false; var n = parseInt(c.slice(1, 7), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140; }

    /* ---------- actions ---------- */
    function action(a, anchor) {
      var list = selItems();
      if (a === "del") { if (!list.length) return; var gone = {}; list.forEach(function (x) { if (!x.lock) gone[x.id] = 1; }); doc.items = doc.items.filter(function (x) { return !gone[x.id]; }); sel = sel.filter(function (id) { return !gone[id]; }); commit(); paintProps(); return; }
      if (a === "dup") { if (!list.length) return; var copies = cloneItems(list, 24, 24); doc.items = doc.items.concat(copies); sel = copies.map(function (c) { return c.id; }); commit(); paintProps(); return; }
      if (a === "lock") { var to = !list.some(function (x) { return x.lock; }); list.forEach(function (x) { x.lock = to; }); commit(); paintProps(); return; }
      if (a === "layers") return openPop(anchor, function (p) {
        p.innerHTML = "<h6>Layer</h6>" + [["front", "Bring to front", MOD + "]"], ["fwd", "Bring forward", "]"], ["bwd", "Send backward", "["], ["back", "Send to back", MOD + "["]].map(function (x) { return '<button type="button" class="cv-item" data-l="' + x[0] + '">' + ico(x[0] === "front" || x[0] === "fwd" ? "front" : "back", 16) + x[1] + "<small>" + x[2] + "</small></button>"; }).join("");
        p.onclick = function (e) { var b = e.target.closest("[data-l]"); if (b) { layer(b.getAttribute("data-l")); } };
      });
      if (a === "align") return openPop(anchor, function (p) {
        p.innerHTML = "<h6>Align</h6><div class=\"cv-row\">" + [["aL", "Left"], ["aC", "Centre"], ["aR", "Right"], ["aT", "Top"], ["aM", "Middle"], ["aB", "Bottom"]].map(function (x) { return '<button type="button" class="cv-b" data-al="' + x[0] + '" data-tip="Align ' + x[1].toLowerCase() + '">' + ico(x[0]) + "</button>"; }).join("") + "</div>" +
          (list.length > 2 ? "<h6>Spread out evenly</h6><div class=\"cv-row\">" + '<button type="button" class="cv-b" data-al="dH" data-tip="Across">' + ico("dH") + '</button><button type="button" class="cv-b" data-al="dV" data-tip="Down">' + ico("dV") + "</button></div>" : "");
        p.onclick = function (e) { var b = e.target.closest("[data-al]"); if (b) alignSel(b.getAttribute("data-al")); };
      });
    }
    function move(it, dx, dy) { if (it.pts) it.pts.forEach(function (p) { p[0] += dx; p[1] += dy; }); else { it.x += dx; it.y += dy; } }
    function layer(how) {
      var ids = {}; sel.forEach(function (id) { ids[id] = 1; });
      var a = doc.items, picked = a.filter(function (x) { return ids[x.id]; }), rest = a.filter(function (x) { return !ids[x.id]; });
      if (how === "front") doc.items = rest.concat(picked);
      else if (how === "back") doc.items = picked.concat(rest);
      else if (how === "fwd") { for (var i = a.length - 2; i >= 0; i--) if (ids[a[i].id] && !ids[a[i + 1].id]) { var t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
      else if (how === "bwd") { for (var j = 1; j < a.length; j++) if (ids[a[j].id] && !ids[a[j - 1].id]) { var u = a[j]; a[j] = a[j - 1]; a[j - 1] = u; } }
      commit();
    }
    function alignSel(how) {
      var list = selItems().filter(function (x) { return !x.lock; }); if (!list.length || (list.length < 2 && !PG)) return;
      var U = list.length < 2 ? { x: how[0] === "a" && /[LR]/.test(how[1]) ? 80 : 0, y: /[TB]/.test(how[1]) ? 60 : 0, w: PG.w - (/[LR]/.test(how[1]) ? 160 : 0), h: PG.h - (/[TB]/.test(how[1]) ? 120 : 0) } : unionBox(list);
      if (how === "dH" || how === "dV") {
        var hor = how === "dH", sorted = list.slice().sort(function (p, q) { return hor ? bbox(p).x - bbox(q).x : bbox(p).y - bbox(q).y; });
        var total = 0; sorted.forEach(function (it) { total += hor ? bbox(it).w : bbox(it).h; });
        var gap = ((hor ? U.w : U.h) - total) / (sorted.length - 1), at = hor ? U.x : U.y;
        sorted.forEach(function (it) { var b = bbox(it); if (hor) move(it, at - b.x, 0); else move(it, 0, at - b.y); at += (hor ? b.w : b.h) + gap; });
      } else list.forEach(function (it) {
        var b = bbox(it);
        if (how === "aL") move(it, U.x - b.x, 0); if (how === "aR") move(it, U.x + U.w - b.x - b.w, 0); if (how === "aC") move(it, U.x + U.w / 2 - b.x - b.w / 2, 0);
        if (how === "aT") move(it, 0, U.y - b.y); if (how === "aB") move(it, 0, U.y + U.h - b.y - b.h); if (how === "aM") move(it, 0, U.y + U.h / 2 - b.y - b.h / 2);
      });
      commit();
    }

    /* ---------- bottom bar: undo, zoom, board, export, help ---------- */
    function paintBar() {
      br.innerHTML = '<button type="button" class="cv-b" data-b="undo" data-tip="Undo" data-k="' + MOD + 'Z"' + (undo.length && !ro ? "" : " disabled") + ">" + ico("undo") + "</button>" +
        '<button type="button" class="cv-b" data-b="redo" data-tip="Redo" data-k="' + MOD + 'Shift+Z"' + (redo.length && !ro ? "" : " disabled") + ">" + ico("redo") + '</button><span class="cv-sep"></span>' +
        '<button type="button" class="cv-b" data-b="zout" data-tip="Zoom out" data-k="' + MOD + '−">' + ico("minus") + '</button><button type="button" class="cv-zoom" data-b="z100" data-tip="Zoom to 100%" data-k="' + MOD + '0">' + Math.round(view.z * 100) + '%</button><button type="button" class="cv-b" data-b="zin" data-tip="Zoom in" data-k="' + MOD + '=">' + ico("plus") + "</button>" +
        '<button type="button" class="cv-b" data-b="fit" data-tip="Show everything" data-k="Shift+1">' + ico("fit") + '</button><span class="cv-sep"></span>' +
        (ro ? "" : '<button type="button" class="cv-b' + (layersOpen ? " on" : "") + '" data-b="layers" data-tip="Layers" aria-pressed="' + layersOpen + '">' + ico("layers") + "</button>") +
        '<button type="button" class="cv-b" data-b="board" data-tip="' + (PG ? "Page colour and grid" : "Background") + '">' + ico(PG ? "board" : "back2") + "</button>" +
        '<button type="button" class="cv-b" data-b="export" data-tip="Download">' + ico("download") + "</button>" +
        (opt.onDeck && !ro ? '<button type="button" class="cv-b" data-b="deck" data-tip="Change to presentation" data-hint="Makes slides from this canvas. The canvas stays">' + ico("slides") + "</button>" : "") +
        '<button type="button" class="cv-b" data-b="help" data-tip="Shortcuts">' + ico("help") + "</button>" +
        (emb && opt.onFull ? '<button type="button" class="cv-b" data-b="full" data-tip="' + (isFull() ? "Exit full screen" : "Full screen") + '" data-hint="Esc to come back">' + ico("fit") + "</button>" : "");
    }
    br.addEventListener("click", function (e) {
      var b = e.target.closest("[data-b]"); if (!b) return;
      var k = b.getAttribute("data-b");
      if (k === "undo") doUndo(); if (k === "redo") doRedo();
      if (k === "layers") { toggleLayers(); return; }
      if (k === "full") { opt.onFull(); setTimeout(function () { paintBar(); fit(); }, 50); return; }
      if (k === "zin") zoomAt(W / 2, H / 2, view.z * 1.25); if (k === "zout") zoomAt(W / 2, H / 2, view.z / 1.25); if (k === "z100") zoomAt(W / 2, H / 2, 1); if (k === "fit") fit();
      if (k === "board" && PG) return openPop(b, function (p) {
        p.innerHTML = '<h6>Page</h6><button type="button" class="cv-item" data-pg="bg"><span class="cv-sw fill" style="background:' + esc(board().bg) + '"></span>Colour</button><button type="button" class="cv-item' + (doc.grid === "none" ? "" : " on") + '" data-pg="grid">' + ico("board", 17) + "Grid and margins</button>" + (doc.bgi ? '<button type="button" class="cv-item" data-pg="bgi">' + ico("trash", 17) + "Remove the backdrop</button>" : "");
        p.onclick = function (ev) { var g = ev.target.closest("[data-pg]"); if (!g) return; var w = g.getAttribute("data-pg"); if (w === "bg") { closePop(); return colorPop(b, "Page colour", board().bg, function (c) { doc.bg = c; changed(); paintProps(); }, { side: "up" }); } if (w === "grid") { doc.grid = doc.grid === "none" ? "grid" : "none"; if (opt.onGrid) opt.onGrid(doc.grid); g.classList.toggle("on", doc.grid !== "none"); draw(); } if (w === "bgi") { delete doc.bgi; closePop(); changed(); } };
      }, "up");
      if (k === "board") {
        var was0 = board().dark, colour = function (v, c, live) { doc.board = v; if (c) doc.bg = c; else delete doc.bg; if (live) return draw(); var d = board().dark; if (d !== was0) { recolorInk(was0); was0 = d; } changed(); paintProps(); };
        openPop(b, function (p) {
          var paint = function () {
            p.innerHTML = '<h6>Pattern</h6><div class="cv-seg">' + [["dots", "Dots"], ["grid", "Grid"], ["none", "Blank"]].map(function (g) { return '<button type="button" class="cv-b' + (doc.grid === g[0] ? " on" : "") + '" style="width:auto;flex:1;padding:0 12px" aria-pressed="' + (doc.grid === g[0]) + '" data-grid="' + g[0] + '">' + g[1] + "</button>"; }).join("") + "</div>" +
              "<h6>Colour</h6>" + BOARDS.map(function (x) { return '<button type="button" class="cv-item' + (x.v === doc.board ? " on" : "") + '" data-board="' + x.v + '"><span class="cv-sw fill" style="background:' + x.bg + '"></span>' + x.l + "</button>"; }).join("") +
              '<button type="button" class="cv-item' + (doc.board === "custom" ? " on" : "") + '" data-any><span class="cv-sw fill' + (doc.board === "custom" ? "" : " cv-rainbow2") + '" style="' + (doc.board === "custom" ? "background:" + esc(doc.bg) : "") + '"></span>Any colour</button>';
          }; paint();
          p.onclick = function (ev) {
            var bb = ev.target.closest("[data-board]"), gg = ev.target.closest("[data-grid]");
            if (ev.target.closest("[data-any]")) { closePop(); return colorPop(b, "Background", board().bg, function (c, live) { colour("custom", c.length === 4 ? "#" + c.slice(1).replace(/./g, "$&$&") : c, live); }, { side: "up" }); }
            if (bb) colour(bb.getAttribute("data-board")); if (gg) { doc.grid = gg.getAttribute("data-grid"); changed(); } if (bb || gg) paint();
          };
        }, "up");
      }
      if (k === "export") savePop(b, false, "up");
      if (k === "deck") opt.onDeck(doc, titleIn.value);
      if (k === "help") openPop(b, function (p) {
        p.innerHTML = '<h6>Shortcuts</h6><div class="cv-keys">' + [["V H", "Select, pan"], ["P M E", "Pen, highlighter, eraser"], ["R O L A", "Add a rectangle, circle, line, arrow"], ["Hold it + drag", "Draw it there instead"], ["T S I", "Text, sticky note, image"], ["G", "Chart"], ["Q C", "Equation, callout"], ["K D", "Code, diagram"], [MOD.replace("+", "") + " + drag", "Move freely, nothing snaps"], [MOD + "B / I / U", "Bold, italic, underline"], [MOD + (MOD === "Ctrl+" ? "Shift+" : "\u21e7") + "X", "Strikethrough"], [MOD + (MOD === "Ctrl+" ? "Shift+" : "\u21e7") + "> <", "Bigger, smaller text"], [MOD + (MOD === "Ctrl+" ? "Shift+" : "\u21e7") + "L E R", "Text left, middle, right"], [MOD + (MOD === "Ctrl+" ? "Shift+" : "\u21e7") + "8 / 7", "Bullets, numbers"], ["Space + drag", "Pan"], [MOD.replace("+", "") + " + scroll", "Zoom"], ["Shift", "Even shapes, snap angles, add to selection"], ["Alt + drag", "Duplicate while moving"],
          [MOD + "D", "Duplicate"], [MOD + "C / V", "Copy, paste"], ["Del", "Delete"], ["[ ]", "Send back, bring forward"], ["Arrows", "Nudge (Shift: 10)"], [MOD + "Z", "Undo"], ["Shift+1", "Show everything"], ["Esc", "Back to Select"]].map(function (r) { return "<kbd>" + r[0] + "</kbd><span>" + r[1] + "</span>"; }).join("") + "</div>";
      }, "up");
    });
    function recolorInk(wasDark) {
      /* only what the new colour would hide: words in a filled box, or on top of one, go by that box */
      var from = wasDark ? "#f1f3f5" : "#1e1e1e", F = function (o) { return o.fill && o.fill !== "none" && (SHAPES.indexOf(o.type) >= 0 || o.type === "sticky") ? o.fill : o.type === "image" ? "pic" : null; };
      var under = function (i) { var b = bbox(doc.items[i]), x = b.x + b.w / 2, y = b.y + b.h / 2; while (i--) { var o = doc.items[i], q = !o.hidden && F(o) && bbox(o); if (q && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h) return F(o); } return board().bg; };
      var inkOn = function (f) { return f === "pic" ? from : isDark(f) ? "#f1f3f5" : "#1e1e1e"; };
      doc.items.forEach(function (it, i) { if (it.stroke === from) it.stroke = inkOn(under(i)); if (it.color === from && it.type !== "sticky") it.color = inkOn(SHAPES.indexOf(it.type) >= 0 && F(it) || under(i)); });
      if (style.stroke === from) style.stroke = null;
      commit();
    }
    function zoomAt(sx, sy, z) { z = clamp(z, 0.1, 8); var w = toWorld(sx, sy); view.z = z; view.x = sx - w.x * z; view.y = sy - w.y * z; draw(); paintBar(); if (editing) placeTa(); }
    function fit(list) {
      if (PG && !list) { var pd = pv ? 0 : W < 700 ? 24 : rail.classList.contains("two") ? 230 : 150, z1 = clamp(Math.min((W - pd) / PG.w, (H - (pv ? 0 : 140)) / PG.h), 0.05, 4); view = { z: z1, x: (W - PG.w * z1) / 2, y: (H - PG.h * z1) / 2 }; draw(); paintBar(); return; }
      var b = unionBox((list || doc.items).filter(function (it) { return !it.hidden; })); if (!b) { view = { x: W / 2, y: H / 2, z: 1 }; draw(); paintBar(); return; }
      var pad = pv ? 40 : 160, z = clamp(Math.min((W - pad) / Math.max(1, b.w), (H - pad) / Math.max(1, b.h)), 0.1, pv ? 1.5 : 2);
      view.z = z; view.x = W / 2 - (b.x + b.w / 2) * z; view.y = H / 2 - (b.y + b.h / 2) * z; draw(); paintBar();
    }
    /* kind: png, clear (see-through), pdf, pptx or copy. picked: only what is selected, or the whole board. shape: as big as the drawing, or room added around it for a wide slide or an A4 page */
    function need(have, src) { return window[have] ? Promise.resolve() : new Promise(function (ok, no) { var x = document.createElement("script"); x.src = src; x.onload = ok; x.onerror = no; document.head.appendChild(x); }); }
    var shape = "fit";
    function exportPng(kind, picked) {
      if (editing) endEdit(); syncLinks(); var say = opt.toast || function () {}, list = doc.items.filter(function (it) { return !it.hidden && (!picked || sel.indexOf(it.id) >= 0); }), whole = PG && !picked;
      var b = whole ? { x: 0, y: 0, w: PG.w, h: PG.h } : unionBox(list); if (!b) return say("The board is empty.");
      /* a very big board is drawn a little smaller, or the browser gives nothing back */
      var pad = whole ? 0 : picked ? 20 : 32, bw = b.w + pad * 2, bh = b.h + pad * 2, a4 = !whole && shape === "a4" && kind !== "pptx", R = kind === "pptx" || (!whole && shape === "wide") ? 16 / 9 : a4 ? (bw < bh ? Math.SQRT1_2 : Math.SQRT2) : 0, ox = 0, oy = 0;
      if (R && bw < bh * R) { ox = (bh * R - bw) / 2; bw = bh * R; } else if (R) { oy = (bw / R - bh) / 2; bh = bw / R; }
      var s = Math.min(picked ? 3 : 2, 14000 / Math.max(bw, bh), Math.sqrt(6e7 / (bw * bh))), c = document.createElement("canvas"); c.width = Math.ceil(bw * s); c.height = Math.ceil(bh * s);
      var g = c.getContext("2d"); g.scale(s, s);
      if (kind !== "clear") { g.fillStyle = board().bg; g.fillRect(0, 0, bw + 1, bh + 1); }
      g.translate(pad + ox - b.x, pad + oy - b.y); if (whole && kind !== "clear") backdrop(g);
      still = true; try { list.forEach(function (it) { drawItem(g, it); }); } finally { still = false; }
      var title = titleIn.value.trim() || (PG && opt.title) || "canvas", name = (picked && list.length === 1 ? itemName(list[0]) : title).replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 80) || "canvas", bad = function () { say("That couldn\u2019t be saved. Try a smaller part of the board."); };
      var save = function (blob, ext) { if (!blob) return bad(); var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name + ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); };
      if (kind === "pptx") return need("HubPptx", "/features/notes/pptx-make.js").then(function () { return HubPptx.fromSheets([{ canvas: c, title: title }], { title: title, bg: board().bg }); }).then(function (f) { save(f, ".pptx"); }).catch(bad);
      if (kind === "pdf") return need("HubPdf", "/features/notes/pdf-make.js").then(function () { return HubPdf.fromSheets([{ canvas: c }], { title: title, pw: a4 ? (R > 1 ? 841.89 : 595.28) : 0 }); }).then(function (f) { save(f, ".pdf"); }).catch(bad);
      c.toBlob(function (blob) {
        if (kind !== "copy") return save(blob, ".png");
        if (blob && navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function () { say("Copied as an image"); }, function () { say("Your browser didn't allow copying images."); });
      });
    }
    function savePop(b, picked, side) {
      openPop(b, function (p) {
        p.innerHTML = "<h6>" + (picked ? "Download selection" : PG ? "Download this page" : "Download") + "</h6>" + (PG && !picked ? "" : '<div class="cv-seg wide" role="group" aria-label="Shape">' + [["fit", "Fit"], ["wide", "16:9"], ["a4", "A4"]].map(function (x) { return '<button type="button" class="cv-b' + (x[0] === shape ? " on" : "") + '" data-shape="' + x[0] + '" aria-pressed="' + (x[0] === shape) + '">' + x[1] + "</button>"; }).join("") + "</div>") + [["png", "download", "PNG", ""], ["clear", "download", "PNG", "No background"], ["pdf", "download", "PDF", ""], ["pptx", "slides", "PowerPoint", "16:9"], ["copy", "copy", "Copy as image", ""]].map(function (x) { return '<button type="button" class="cv-item" data-x="' + x[0] + '">' + ico(x[1], 16) + x[2] + (x[3] ? "<small>" + x[3] + "</small>" : "") + "</button>"; }).join("");
        p.onclick = function (ev) { var x = ev.target.closest("[data-x]"), sh = ev.target.closest("[data-shape]"); if (sh) { shape = sh.getAttribute("data-shape"); [].forEach.call(p.querySelectorAll("[data-shape]"), function (q) { q.classList.toggle("on", q === sh); q.setAttribute("aria-pressed", q === sh); }); } if (x) { closePop(); exportPng(x.getAttribute("data-x"), picked); } };
      }, side);
    }

    /* ---------- text editing ---------- */
    function startEdit(it) {
      if (ro || it.lock || !TEXTY[it.type]) return;
      editing = it; sel = [it.id]; ta.hidden = false; ta.value = it.text || "";
      styleTa(); placeTa(); draw(); paintProps();
      var focusTa = function () { if (editing !== it || document.activeElement === ta) return; ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); };
      focusTa(); requestAnimationFrame(focusTa); setTimeout(focusTa, 60); typing = false; spell();
    }
    function styleTa() {
      var it = editing; if (!it) return;
      ta.style.font = fontStr(it); ta.style.lineHeight = lhOf(it); ta.style.letterSpacing = it.ls ? it.ls + "em" : ""; ta.style.color = it.type === "code" ? CODE[board().dark ? "dark" : "light"].ink : it.type === "text" ? it.color : (it.color || "#1e1e1e"); ta.style.whiteSpace = it.type === "code" ? "pre" : ""; ta.spellcheck = it.type !== "code" && !opt.spell;
      ta.style.textDecoration = [it.under && "underline", it.strike && "line-through"].filter(Boolean).join(" ") || "none"; ta.style.textAlign = it.align || (TOPS[it.type] ? "left" : "center");
      placeTa();
    }
    function placeTa() {
      var it = editing; if (!it) return;
      fitText(it);
      var L = textLayout(it), pad = L.pad, s = toScreen(it.x, it.y), w = it.type === "text" ? (it.auto ? Math.max(L.w + it.size, 20) : it.w) : it.w - pad * 2; w -= L.ind; pad += L.ind;
      var topPad = it.type === "text" ? 0 : TOPS[it.type] ? L.pad : Math.max(0, (it.h - Math.max(L.h, it.size * lhOf(it))) / 2);
      ta.style.width = w + "px"; ta.style.height = (it.type === "text" ? Math.max(L.h, it.size * lhOf(it)) : Math.max(it.h - topPad - (TOPS[it.type] ? L.pad : 0), it.size * lhOf(it))) + "px";
      ta.style.paddingTop = (it.type === "text" ? 0 : 0) + "px";
      var cx = it.w / 2, cy = it.h / 2;
      ta.style.transform = spEl.style.transform = "translate(" + s.x + "px," + s.y + "px) scale(" + view.z + ") translate(" + cx + "px," + cy + "px) rotate(" + (it.rot || 0) + "rad) translate(" + (-cx + pad) + "px," + (-cy + topPad) + "px)";
    }
    /* wrong words are underlined on a copy of the text that lies under the box; a click on one opens what it could be */
    var spT = 0, spMs = [];
    function spell() { clearTimeout(spT); if (!opt.spell || !editing || editing.type === "code") { spEl.hidden = true; spMs = []; return; } spMs = []; paintSp(); spT = setTimeout(function () { var it = editing, t = ta.value; if (!it) return; opt.spell.check(t, function (ms) { if (editing !== it || ta.value !== t) return; spMs = ms; paintSp(); }); }, 260); }
    function paintSp() {
      var t = ta.value, at = 0, f = document.createDocumentFragment(), c = document.activeElement === ta && ta.selectionStart === ta.selectionEnd ? ta.selectionStart : -1; spEl.hidden = !spMs.length;
      ["font", "lineHeight", "letterSpacing", "textAlign", "width", "height"].forEach(function (k) { spEl.style[k] = ta.style[k]; });
      spMs.forEach(function (m, i) { if (m.s < at || (typing && c === m.e)) return; f.append(t.slice(at, m.s)); var u = document.createElement("u"); if (m.g) u.className = "g"; u.dataset.i = i; u.textContent = t.slice(m.s, m.e); f.append(u); at = m.e; }); f.append(t.slice(at) + "\u200b"); spEl.replaceChildren(f);
    }
    var typing = false;
    ta.addEventListener("click", function () {
      typing = false; if (!opt.spell || ta.selectionStart !== ta.selectionEnd) return; paintSp(); var c = ta.selectionStart, i = -1; spMs.forEach(function (m, k) { if (i < 0 && c >= m.s && c <= m.e) i = k; }); var u = i < 0 ? null : spEl.querySelector('[data-i="' + i + '"]'), m = spMs[i]; if (!u) return;
      opt.spell.menu(u.getBoundingClientRect(), m, function (rep) { ta.focus({ preventScroll: true }); ta.setSelectionRange(m.s, m.e); if (!document.execCommand(rep ? "insertText" : "delete", false, rep || null)) { ta.setRangeText(rep, m.s, m.e, "end"); ta.dispatchEvent(new Event("input")); } }, spell);
    });
    ta.addEventListener("input", function () { if (!editing) return; typing = true; editing.text = ta.value; fitText(editing); placeTa(); draw(); spell(); });
    ta.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); endEdit(); cv.focus(); return; }
      if (textKey(e)) return;
      if (editing && editing.type === "code" && !e.metaKey && !e.ctrlKey && !e.isComposing && ((e.key === "Tab" && !e.shiftKey) || e.key === "Enter")) { e.preventDefault(); var ind = e.key === "Tab" ? "  " : "\n" + (/(^|\n)([ \t]*)[^\n]*$/.exec(ta.value.slice(0, ta.selectionStart))[2]) + (/[:{(\[]\s*$/.test(ta.value.slice(0, ta.selectionStart).split("\n").pop()) ? "  " : ""); if (!document.execCommand("insertText", false, ind)) { ta.setRangeText(ind, ta.selectionStart, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); } } });
    ta.addEventListener("blur", function () { setTimeout(function () { if (editing && document.activeElement !== ta && !props.contains(document.activeElement) && pop.hidden) endEdit(); }, 120); });
    function endEdit() {
      var it = editing; if (!it) return;
      editing = null; if (it.id === made) { made = ""; hintEl.style.opacity = 0; } ta.hidden = spEl.hidden = true; clearTimeout(spT); spMs = [];
      it.text = ta.value.replace(/\s+$/, "");
      if (it.type === "text" && !it.text.trim()) { doc.items = doc.items.filter(function (x) { return x !== it; }); sel = []; }
      else fitText(it);
      commit(); paintProps();
      if (tool === "text") setTool("select");
    }

    /* ---------- pointer input ---------- */
    function local(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function handleAt(s) {
      var H2 = handlesFor(); if (!H2) return null;
      if (H2.line) { for (var i = 0; i < H2.pts.length; i++) if (Math.hypot(s.x - H2.pts[i][0], s.y - H2.pts[i][1]) < 10) return { kind: "end", idx: i, item: H2.line }; return null; }
      if (H2.item && H2.item.lock) return null;
      var keys = Object.keys(H2.hs);
      for (var k = 0; k < keys.length; k++) { var p = H2.hs[keys[k]]; if (Math.hypot(s.x - p[0], s.y - p[1]) < 9) return { kind: keys[k] === "rot" ? "rot" : "resize", h: keys[k], H: H2 }; }
      return null;
    }
    var CURSORS = { n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize" };
    cv.addEventListener("pointerdown", function (e) {
      e.preventDefault(); /* we move focus ourselves; the browser's own focus would steal it from the text box */
      if (editing && editing.id === made && !ta.value && !e.button) { var mp = local(e), mw = toWorld(mp.x, mp.y); made = ""; hintEl.style.opacity = 0; editing.x = mw.x; editing.y = mw.y - editing.size * LH / 2; placeTa(); draw(); ta.focus({ preventScroll: true }); return; }
      if (editing) { endEdit(); if (tool !== "select") return; }
      closePop(); cv.focus({ preventScroll: true });
      pointers[e.pointerId] = local(e);
      var ids = Object.keys(pointers);
      if (ids.length === 2) { /* two fingers: pinch to zoom, drag to pan */
        if (drag && drag.mode === "draw") drag = null; else if (drag && drag.orig) { restoreItems(drag.orig); drag = null; }
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, vx: view.x, vy: view.y }; return;
      }
      cv.setPointerCapture(e.pointerId);
      var s = local(e), p = toWorld(s.x, s.y);
      if (e.button === 1 || spaceDown || tool === "hand" || (ro && e.button === 0)) { drag = { mode: "pan", s: s, vx: view.x, vy: view.y }; cv.style.cursor = "grabbing"; return; }
      if (e.button !== 0) return;
      hintEl.style.opacity = 0;
      if (ro) return; drawHeld();
      if (tool === "select") {
        var hnd = handleAt(s);
        if (hnd && hnd.kind === "end") { drag = { mode: "end", item: hnd.item, idx: hnd.idx, orig: snapItems([hnd.item]) }; return; }
        if (hnd && hnd.kind === "rot") { var it = hnd.H.item, c = { x: it.x + it.w / 2, y: it.y + it.h / 2 }; drag = { mode: "rot", item: it, c: c, a0: Math.atan2(p.y - c.y, p.x - c.x) - (it.rot || 0), orig: snapItems([it]) }; return; }
        if (hnd && hnd.kind === "resize") { drag = { mode: "resize", h: hnd.h, H: hnd.H, s: p, orig: snapItems(selItems()) }; return; }
        var top = topAt(p);
        if (top) {
          if (e.shiftKey) { if (sel.indexOf(top.id) >= 0) sel = sel.filter(function (x) { return x !== top.id; }); else sel.push(top.id); paintProps(); draw(); return; }
          if (sel.indexOf(top.id) < 0) sel = [top.id];
          if (e.altKey) { var copies = cloneItems(selItems(), 0, 0); doc.items = doc.items.concat(copies); sel = copies.map(function (x) { return x.id; }); }
          var movable = selItems().filter(function (x) { return !x.lock; });
          drag = { mode: "move", s: p, orig: snapItems(movable), box: unionBox(movable) };
          paintProps(); draw(); return;
        }
        if (!e.shiftKey) sel = [];
        drag = { mode: "marquee", s: s, e: s, add: e.shiftKey, base: sel.slice() }; paintProps(); draw(); return;
      }
      if (tool === "pen" || tool === "hl") { drag = { mode: "draw", item: newItem(tool, p) }; draw(); return; }
      if (tool === "eraser") { drag = { mode: "erase", gone: {}, cur: s }; eraseAt(p); return; }
      if (tool === "text") { var tt = topAt(p); if (tt && TEXTY[tt.type]) { startEdit(tt); return; } var ti = newItem("text", { x: p.x, y: p.y - style.size * LH / 2 }); doc.items.push(ti); startEdit(ti); return; }
      if (tool === "sticky") { var si = newItem("sticky", p); doc.items.push(si); setTool("select"); startEdit(si); return; }
      if (tool === "shape" || tool === "line" || tool === "arrow") {
        var ni = newItem(tool === "shape" ? shapeKind : tool, p), s0 = p;
        if (ni.pts) { var L0 = loose(e) ? null : magnet(p, ni); if (L0) { if (L0.id) ni.a = linkOf(L0); ni.pts = [L0.pt.slice(), L0.pt.slice()]; s0 = { x: L0.pt[0], y: L0.pt[1] }; } }
        doc.items.push(ni); sel = [ni.id];
        drag = { mode: "create", item: ni, s: s0 }; draw(); return;
      }
    });
    /* the Command key (Ctrl elsewhere): nothing pulls */
    function loose(e) { return e.metaKey || e.ctrlKey || e.altKey; }
    function snapItems(list) { return list.map(function (it) { return { it: it, c: JSON.parse(JSON.stringify(it)) }; }); }
    function restoreItems(orig) { orig.forEach(function (o) { var src = o.c; Object.keys(src).forEach(function (k) { o.it[k] = JSON.parse(JSON.stringify(src[k])); }); }); }
    function eraseAt(p) {
      var tol = 10 / view.z;
      for (var i = doc.items.length - 1; i >= 0; i--) { var it = doc.items[i]; if (!it.lock && !it.hidden && hit(it, p, tol)) { drag.gone[it.id] = 1; doc.items.splice(i, 1); } }
      draw();
    }
    function snapMove(dx, dy) {
      guides = [];
      var b = drag.box; if (!b) return [dx, dy];
      var thr = 6 / view.z, moving = {}; drag.orig.forEach(function (o) { moving[o.it.id] = 1; });
      var xs = [], ys = [];
      doc.items.forEach(function (it) { if (moving[it.id] || it.hidden || (it.a && moving[it.a.id]) || (it.b && moving[it.b.id])) return; var q = bbox(it); xs.push(q.x, q.x + q.w / 2, q.x + q.w); ys.push(q.y, q.y + q.h / 2, q.y + q.h); });
      if (PG) { xs.push(0, 80, PG.w / 2, PG.w - 80, PG.w); ys.push(0, 60, PG.h / 2, PG.h - 60, PG.h); }
      var bx = [b.x + dx, b.x + dx + b.w / 2, b.x + dx + b.w], by = [b.y + dy, b.y + dy + b.h / 2, b.y + dy + b.h];
      var best = function (src, dst) { var m = null; src.forEach(function (s) { dst.forEach(function (d) { var dd = d - s; if (Math.abs(dd) < thr && (!m || Math.abs(dd) < Math.abs(m.d))) m = { d: dd, at: d }; }); }); return m; };
      var sx = best(bx, xs), sy = best(by, ys);
      /* nothing to line up with: the page's own grid */
      if (PG && doc.grid !== "none") { var gr = 20, near = function (v) { var d = Math.round(v / gr) * gr - v; return Math.abs(d) < Math.min(gr / 2, thr * 1.4) ? d : 0; }; if (!sx) dx += near(b.x + dx); if (!sy) dy += near(b.y + dy); }
      if (sx) { dx += sx.d; guides.push({ x: sx.at }); }
      if (sy) { dy += sy.d; guides.push({ y: sy.at }); }
      return [dx, dy];
    }
    cv.addEventListener("pointermove", function (e) {
      var s = local(e);
      if (pointers[e.pointerId]) pointers[e.pointerId] = s;
      if (pinch) {
        var ids = Object.keys(pointers); if (ids.length < 2) return;
        var a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        var z = clamp(pinch.z * d / pinch.d, 0.1, 8), w = { x: (pinch.m.x - pinch.vx) / pinch.z, y: (pinch.m.y - pinch.vy) / pinch.z };
        view.z = z; view.x = m.x - w.x * z; view.y = m.y - w.y * z; draw(); paintBar(); return;
      }
      var p = toWorld(s.x, s.y);
      if (!drag) {
        if (tool === "select" && !ro) {
          var hnd = handleAt(s), top = hnd ? null : topAt(p);
          cv.style.cursor = hnd ? (hnd.kind === "rot" ? "grab" : hnd.kind === "end" ? "move" : CURSORS[hnd.h]) : top ? (top.lock ? "not-allowed" : "move") : "var(--cur,default)";
          if (top !== hover) { hover = top; draw(); }
        } else if ((tool === "line" || tool === "arrow") && !ro) { var hv = topAt(p); hv = hv && BOXY[hv.type] ? hv : null; if (hv !== hover) { hover = hv; draw(); } }
        return;
      }
      if (drag.mode === "pan") { view.x = drag.vx + s.x - drag.s.x; view.y = drag.vy + s.y - drag.s.y; draw(); if (editing) placeTa(); return; }
      if (drag.mode === "draw") {
        var pts = drag.item.pts, last = pts[pts.length - 1];
        if (Math.hypot(p.x - last[0], p.y - last[1]) * view.z > 1.5) {
          if (e.shiftKey && pts.length > 1) pts.length = 1;
          if (e.shiftKey) pts.push([p.x, p.y]); else pts.push([p.x, p.y]);
        }
        draw(); return;
      }
      if (drag.mode === "erase") { drag.cur = s; eraseAt(p); return; }
      if (drag.mode === "marquee") {
        drag.e = s;
        var a0 = toWorld(Math.min(drag.s.x, s.x), Math.min(drag.s.y, s.y)), a1 = toWorld(Math.max(drag.s.x, s.x), Math.max(drag.s.y, s.y));
        var inside = doc.items.filter(function (it) { return !it.hidden && !it.lock && touches(it, a0, a1); }).map(function (it) { return it.id; });
        sel = drag.add ? drag.base.concat(inside.filter(function (id) { return drag.base.indexOf(id) < 0; })) : inside;
        draw(); return;
      }
      if (drag.mode === "move") {
        var dx = p.x - drag.s.x, dy = p.y - drag.s.y;
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        var sn = e.ctrlKey || e.metaKey ? [dx, dy] : snapMove(dx, dy);
        restoreItems(drag.orig); drag.orig.forEach(function (o) { move(o.it, sn[0], sn[1]); });
        var mvd = {}; drag.orig.forEach(function (o) { mvd[o.it.id] = 1; });
        drag.orig.forEach(function (o) { var it = o.it; if (it.a && !mvd[it.a.id]) delete it.a; if (it.b && !mvd[it.b.id]) delete it.b; });
        drag.moved = true; draw(); return;
      }
      if (drag.mode === "create") {
        var it = drag.item, x0 = drag.s.x, y0 = drag.s.y, w = p.x - x0, hh = p.y - y0;
        if (it.pts) {
          if (e.shiftKey) { var ang = Math.round(Math.atan2(hh, w) / (Math.PI / 12)) * (Math.PI / 12), len = Math.hypot(w, hh); w = Math.cos(ang) * len; hh = Math.sin(ang) * len; }
          it.pts[1] = [x0 + w, y0 + hh];
          var L1 = loose(e) || e.shiftKey ? null : magnet(p, it, it.pts[0], it.a && it.a.id);
          if (L1) it.pts[1] = L1.pt.slice(); if (L1 && L1.id) it.b = linkOf(L1); else delete it.b;
          drag.link = L1; drag.near = L1 && L1.t || null;
        } else {
          if (e.shiftKey) { var m2 = Math.max(Math.abs(w), Math.abs(hh)); w = m2 * Math.sign(w || 1); hh = m2 * Math.sign(hh || 1); }
          it.x = Math.min(x0, x0 + w); it.y = Math.min(y0, y0 + hh); it.w = Math.abs(w); it.h = Math.abs(hh);
        }
        draw(); return;
      }
      if (drag.mode === "end") {
        var li = drag.item, q = [p.x, p.y], other = li.pts[1 - drag.idx];
        if (e.shiftKey) { var a2 = Math.round(Math.atan2(q[1] - other[1], q[0] - other[0]) / (Math.PI / 12)) * (Math.PI / 12), l2 = Math.hypot(q[0] - other[0], q[1] - other[1]); q = [other[0] + Math.cos(a2) * l2, other[1] + Math.sin(a2) * l2]; }
        var key = drag.idx === 0 ? "a" : "b", oth = li[key === "a" ? "b" : "a"], L2 = loose(e) || e.shiftKey || !isLine(li) ? null : magnet(p, li, other, oth && oth.id);
        if (L2) q = L2.pt.slice(); if (L2 && L2.id) li[key] = linkOf(L2); else delete li[key];
        drag.link = L2; drag.near = L2 && L2.t || null;
        li.pts[drag.idx] = q; draw(); return;
      }
      if (drag.mode === "rot") {
        var r = Math.atan2(p.y - drag.c.y, p.x - drag.c.x) - drag.a0;
        var stepA = Math.PI / 12; if (e.shiftKey) r = Math.round(r / stepA) * stepA; else if (!loose(e) && Math.abs(r - Math.round(r / (Math.PI / 2)) * (Math.PI / 2)) < 0.05) r = Math.round(r / (Math.PI / 2)) * (Math.PI / 2);
        drag.item.rot = r; draw(); return;
      }
      if (drag.mode === "resize") { doResize(p, e.shiftKey); draw(); return; }
    });
    function doResize(p, shift) {
      var h = drag.h, H2 = drag.H;
      restoreItems(drag.orig);
      if (H2.item) { /* one item, possibly rotated: work in its own frame */
        var it = H2.item, o = drag.orig[0].c, lp = toLocal(o, p);
        var x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
        if (h.indexOf("w") >= 0) x0 = lp.x; if (h.indexOf("e") >= 0) x1 = lp.x; if (h.indexOf("n") >= 0) y0 = lp.y; if (h.indexOf("s") >= 0) y1 = lp.y;
        var keep = ((it.type === "image" && !it.cover && it.src) || FITS[it.type] || it.type === "diagram") ? !shift || it.type !== "text" : shift;
        if (keep && h.length === 2) {
          var ratio = o.w / o.h, nw = Math.abs(x1 - x0), nh = Math.abs(y1 - y0);
          if (nw / ratio > nh) nh = nw / ratio; else nw = nh * ratio;
          if (h.indexOf("w") >= 0) x0 = x1 - nw; else x1 = x0 + nw;
          if (h.indexOf("n") >= 0) y0 = y1 - nh; else y1 = y0 + nh;
        }
        var minS = 8 / view.z;
        if (x1 - x0 < minS) { if (h.indexOf("w") >= 0) x0 = x1 - minS; else x1 = x0 + minS; }
        if (y1 - y0 < minS) { if (h.indexOf("n") >= 0) y0 = y1 - minS; else y1 = y0 + minS; }
        /* the fixed corner must stay put on screen: rotate the new centre back */
        var ncx = (x0 + x1) / 2, ncy = (y0 + y1) / 2, ocx = o.x + o.w / 2, ocy = o.y + o.h / 2, c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
        var dx = ncx - ocx, dy = ncy - ocy, wcx = ocx + dx * c - dy * s, wcy = ocy + dx * s + dy * c;
        var nw2 = x1 - x0, nh2 = y1 - y0;
        if (FITS[it.type]) {
          if (h.length === 2) { var f = nw2 / o.w; it.size = clamp(o.size * f, 6, 600); it.auto = o.auto; it.w = o.auto ? nw2 : nw2; }
          else { it.auto = false; it.w = nw2; }
          fitText(it); nh2 = it.h; nw2 = it.w;
        }
        it.x = wcx - nw2 / 2; it.y = wcy - nh2 / 2; it.w = nw2; it.h = nh2;
        return;
      }
      /* several items: scale them all from the opposite corner */
      var g = H2.group, ax = h.indexOf("w") >= 0 ? g.x + g.w : g.x, ay = h.indexOf("n") >= 0 ? g.y + g.h : g.y;
      var sx = Math.abs(p.x - ax) / g.w, sy = Math.abs(p.y - ay) / g.h, sc = Math.max(0.05, shift ? Math.max(sx, sy) : Math.max(sx, sy));
      drag.orig.forEach(function (o) {
        var it = o.it, src = o.c;
        if (it.pts) it.pts = src.pts.map(function (q) { return [ax + (q[0] - ax) * sc, ay + (q[1] - ay) * sc]; });
        else { it.x = ax + (src.x - ax) * sc; it.y = ay + (src.y - ay) * sc; it.w = src.w * sc; it.h = src.h * sc; if (TEXTY[it.type] || it.type === "math") it.size = clamp(src.size * sc, 6, 600); }
        if (it.sw && !it.hl) it.sw = src.sw;
      });
    }
    function up(e) {
      delete pointers[e.pointerId];
      if (pinch) { if (Object.keys(pointers).length < 2) pinch = null; return; }
      if (!drag) return;
      var d = drag; drag = null; guides = [];
      if (d.mode === "pan") { cv.style.cursor = tool === "hand" ? "grab" : "var(--cur,default)"; return; }
      if (d.mode === "draw") { doc.items.push(d.item); commit(); return; }
      if (d.mode === "erase") { if (Object.keys(d.gone).length) { sel = sel.filter(byId); commit(); } else draw(); return; }
      if (d.mode === "marquee") { paintProps(); draw(); return; }
      if (d.mode === "create") {
        var it = d.item;
        if (it.pts) { if (Math.hypot(it.pts[1][0] - it.pts[0][0], it.pts[1][1] - it.pts[0][1]) * view.z < 6) { var ta0 = it.a && byId(it.a.id), dv = ta0 ? sideVec(ta0, it.a.side) : [1, 0]; it.pts[1] = [it.pts[0][0] + dv[0] * 160 / view.z, it.pts[0][1] + dv[1] * 160 / view.z]; } }
        else if (it.w * view.z < 6 && it.h * view.z < 6) { var w = 170 / view.z, hh = (it.type === "rect" || it.type === "ellipse" || it.type === "hex" ? 115 : 150) / view.z; it.x -= w / 2; it.y -= hh / 2; it.w = w; it.h = hh; }
        setTool("select"); sel = [it.id]; commit(); paintProps(); return;
      }
      if (d.mode === "move" && !d.moved) { draw(); return; }
      commit(); paintProps();
    }
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", function () { if (hover) { hover = null; draw(); } });
    /* right-click: our own menu for the item under the pointer (or the board) */
    cv.addEventListener("contextmenu", function (e) {
      e.preventDefault(); if (pv) return;
      if (editing) endEdit();
      var lp = local(e), wp = toWorld(lp.x, lp.y), it = topAt(wp);
      if (it && sel.indexOf(it.id) < 0) sel = [it.id]; else if (!it) sel = [];
      if (tool !== "select") setTool("select");
      paintProps(); draw();
      var at = { getBoundingClientRect: function () { return { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }; } };
      var list = selItems(), one = list.length === 1 ? list[0] : null, locked = list.some(function (x) { return x.lock; });
      var row = function (k, icon, label, key) { return '<button type="button" class="cv-item" data-cx="' + k + '">' + (icon ? ico(icon, 16) : '<span style="width:16px"></span>') + "<span style=\"flex:1\">" + label + "</span>" + (key ? '<small style="opacity:.55">' + key + "</small>" : "") + "</button>"; };
      var M = (navigator.platform || "").indexOf("Mac") >= 0 ? "\u2318" : "Ctrl+", h = [];
      if (list.length) {
        if (!ro) h.push(row("cut", "", "Cut", M + "X"));
        h.push(row("copy", "copy", "Copy", M + "C"), row("save", "download", "Download\u2026"));
        if (!ro && clip) h.push(row("paste", "", "Paste", M + "V"));
        if (!ro) {
          h.push(row("dup", "dupl", "Duplicate", M + "D"), row("del", "trash", "Delete", "Del"), "<hr>");
          if (one && one.type === "chart") h.push(row("data", "table", "Edit data")); if (one && !locked && /^(math|diagram|callout|code)$/.test(one.type)) h.push(row("editit", "pick", "Edit", "Enter"));
          if (one && one.type === "table") { var tc = cellAt(one, wp); tableAt = { id: one.id, r: tc.r, c: tc.c }; h.push(row("t-edit", "text", "Edit cell", "Enter"), row("t-addRowUp", "rowAdd", "Add row above"), row("t-addRow", "rowAdd", "Add row below"), row("t-addColL", "colAdd", "Add column left"), row("t-addCol", "colAdd", "Add column right"), row("t-delRow", "rowDel", "Delete row"), row("t-delCol", "colDel", "Delete column"), row("t-head", "tHead", one.head ? "Header row off" : "Header row on"), "<hr>"); }
          h.push(row("front", "", "Bring to front", M + "]"), row("fwd", "", "Bring forward", "]"), row("bwd", "", "Send backward", "["), row("back", "", "Send to back", M + "["));
          if (list.length > 1) h.push(row("align", "align", "Align\u2026"));
          h.push("<hr>", row("lock", locked ? "unlock" : "lock", locked ? "Unlock" : "Lock"));
        }
      } else {
        if (!ro && clip) h.push(row("paste", "", "Paste", M + "V"));
        if (doc.items.length) h.push(row("all", "", "Select all", M + "A"));
        h.push(row("fit", "fit", "Zoom to fit"), row("layers", "layers", layersOpen ? "Hide layers" : "Show layers"));
      }
      popFor = null;
      openPop(at, function (pp) {
        pp.innerHTML = '<div class="cv-cx">' + h.join("") + "</div>";
        pp.onclick = function (ev) {
          var b = ev.target.closest("[data-cx]"); if (!b) return;
          var k = b.getAttribute("data-cx"); closePop();
          if (k === "copy" || k === "cut") { clip = JSON.parse(JSON.stringify(selItems())); if (k === "cut") action("del"); }
          else if (k === "paste" && clip) { var copies = cloneItems(clip, 0, 0), cb = unionBox(copies); if (cb) copies.forEach(function (c) { move(c, wp.x - cb.x, wp.y - cb.y); }); doc.items = doc.items.concat(copies); sel = copies.map(function (c) { return c.id; }); commit(); paintProps(); }
          else if (k === "dup" || k === "del" || k === "lock") action(k);
          else if (k === "front" || k === "back" || k === "fwd" || k === "bwd") layer(k);
          else if (k === "align") action("align", at); else if (k === "save") savePop(at, true, "at");
          else if (k.indexOf("t-") === 0 && one && tableAt) {
            if (k === "t-edit") editCell(one, tableAt.r, tableAt.c);
            else if (k === "t-addRowUp") tableOp(one, "addRow", tableAt.r - 1);
            else if (k === "t-addColL") tableOp(one, "addCol", tableAt.c - 1);
            else tableOp(one, k.slice(2), /Row/.test(k) ? tableAt.r : tableAt.c);
          }
          else if (k === "editit" && one) { if (one.type === "math") mathEdit(one); else if (one.type === "diagram") diagramEdit(one); else startEdit(one); }
          else if (k === "data" && one) { var db = props.querySelector('[data-p="cdata"]'); setTimeout(function () { dataPop(db || at, one); }, 0); }
          else if (k === "all") { sel = doc.items.filter(function (x) { return !x.hidden; }).map(function (x) { return x.id; }); paintProps(); }
          else if (k === "fit") fit();
          else if (k === "layers") toggleLayers();
          draw();
        };
      }, "at");
    });
    cv.addEventListener("dblclick", function (e) {
      if (ro) return;
      var s = local(e), p = toWorld(s.x, s.y), it = topAt(p);
      if (it && TEXTY[it.type]) { setTool("select"); startEdit(it); return; }
      if (it && it.type === "image" && !it.lock && (!it.src || it.cover)) { setTool("select"); sel = [it.id]; paintProps(); putIn = it.id; fileIn.click(); return; }
      if (it && it.type === "table") { setTool("select"); var ce = cellAt(it, p); tableAt = { id: it.id, r: ce.r, c: ce.c }; editCell(it, ce.r, ce.c); return; }
      if (it && (it.type === "math" || it.type === "diagram")) { setTool("select"); sel = [it.id]; paintProps(); if (it.type === "math") mathEdit(it); else diagramEdit(it); return; }
      if (it && it.type === "chart") { setTool("select"); sel = [it.id]; paintProps(); var cb = props.querySelector('[data-p="cdata"]'); if (cb) dataPop(cb, it); return; }
      if (!it && tool === "select") { var ti = newItem("text", { x: p.x, y: p.y - style.size * LH / 2 }); doc.items.push(ti); startEdit(ti); }
    });
    cv.addEventListener("wheel", function (e) {
      if (emb && !isFull() && !(e.ctrlKey || e.metaKey)) return; /* let the page scroll */
      e.preventDefault();
      var s = local(e);
      if (e.ctrlKey || e.metaKey) zoomAt(s.x, s.y, view.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)));
      else { view.x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; view.y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY; draw(); if (editing) placeTa(); }
    }, { passive: false });

    /* ---------- keyboard, clipboard, drop ---------- */
    var KEYTOOL = { v: "select", h: "hand", p: "pen", m: "hl", e: "eraser", l: "line", a: "arrow", t: "text", s: "sticky", r: "shape", o: "shape" };
    function onKey(e) {
      if (!root.isConnected) return;
      if (editing) { /* typing while the text box lost focus: send it back there */
        if (e.target !== ta && e.target === cv) { if (e.key === "Escape") { e.preventDefault(); endEdit(); } else if (!e.metaKey && !e.ctrlKey) ta.focus({ preventScroll: true }); }
        return;
      }
      var inUi = e.target.closest && (e.target.closest("input,textarea,[contenteditable=true]") && e.target !== cv);
      if (inUi) return;
      var mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (e.key === " " && !spaceDown) { spaceDown = true; cv.style.cursor = "grab"; e.preventDefault(); return; }
      if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
      if (mod && k === "y") { e.preventDefault(); doRedo(); return; }
      if (mod && (k === "=" || k === "+")) { e.preventDefault(); zoomAt(W / 2, H / 2, view.z * 1.25); return; }
      if (mod && k === "-") { e.preventDefault(); zoomAt(W / 2, H / 2, view.z / 1.25); return; }
      if (mod && k === "0") { e.preventDefault(); zoomAt(W / 2, H / 2, 1); return; }
      if (e.shiftKey && (e.key === "!" || e.code === "Digit1")) { e.preventDefault(); fit(); return; }
      if (ro) return;
      if (mod && textKey(e)) return;
      if (mod && k === "a") { e.preventDefault(); sel = doc.items.map(function (x) { return x.id; }); setTool("select"); return; }
      if (mod && k === "d") { e.preventDefault(); action("dup"); return; }
      if (mod && k === "c") { if (sel.length) { clip = JSON.parse(JSON.stringify(selItems())); e.preventDefault(); } return; }
      if (mod && k === "x") { if (sel.length) { clip = JSON.parse(JSON.stringify(selItems())); action("del"); e.preventDefault(); } return; }
      if (mod && e.key === "]") { e.preventDefault(); layer("front"); return; }
      if (mod && e.key === "[") { e.preventDefault(); layer("back"); return; }
      if (mod) return;
      if (e.key === "]") { layer("fwd"); return; }
      if (e.key === "[") { layer("bwd"); return; }
      if (e.key === "Delete" || e.key === "Backspace") { if (sel.length) { e.preventDefault(); action("del"); } return; }
      if (e.key === "Escape") { if (!pop.hidden) closePop(); else if (layersOpen && !sel.length) toggleLayers(false); else if (sel.length) { sel = []; paintProps(); draw(); } else setTool("select"); return; }
      if (e.key === "Enter" && sel.length === 1) { var one = byId(sel[0]); if (one && TEXTY[one.type]) { e.preventDefault(); startEdit(one); } else if (one && one.type === "table") { e.preventDefault(); editCell(one, 0, 0); } else if (one && one.type === "math") { e.preventDefault(); mathEdit(one); } else if (one && one.type === "diagram") { e.preventDefault(); diagramEdit(one); } return; }
      if (/^Arrow/.test(e.key) && sel.length) {
        e.preventDefault(); var n = e.shiftKey ? 10 : 1, dx = e.key === "ArrowLeft" ? -n : e.key === "ArrowRight" ? n : 0, dy = e.key === "ArrowUp" ? -n : e.key === "ArrowDown" ? n : 0;
        selItems().forEach(function (it) { if (!it.lock) move(it, dx, dy); }); clearTimeout(drag && drag.t); commitSoon(); draw(); return;
      }
      if (KEYTOOL[k] && !e.altKey) { e.preventDefault(); if (e.repeat || drag) return; if (k === "r") shapeKind = "rect"; if (k === "o") shapeKind = "ellipse"; if (k === "r" || k === "o") buildRail(); if (!MAKES[KEYTOOL[k]]) return setTool(KEYTOOL[k]); closePop(); var mk = spawn(KEYTOOL[k]); held = mk.type === "text" || mk.type === "sticky" ? null : { k: k, tool: KEYTOOL[k] }; return; }
      if (k === "i") { fileIn.click(); }
      if (k === "q") { e.preventDefault(); return mathEdit(); } if (k === "d") { e.preventDefault(); return diagramEdit(); } if (k === "k") { e.preventDefault(); return addCode(); } if (k === "c") { var cb0 = rail.querySelector('[data-tool="callout"]'); if (cb0) return addCallout(cb0); }
      if (k === "g") { var gb = rail.querySelector('[data-tool="chart"]'); if (gb) chartPick(gb); }
      if (k === "b") { var tbb = rail.querySelector('[data-tool="table"]'); if (tbb) tablePick(tbb); }
    }
    /* the key is still down and a drag starts: draw it there instead, from edge to edge */
    var held = null; function drawHeld() { if (!held) return; var t = held.tool; held = null; doUndo(); redo.pop(); setTool(t); }
    var cT = 0; function commitSoon() { clearTimeout(cT); cT = setTimeout(function () { cT = 0; commit(); }, 400); }
    function onKeyUp(e) { if (held && e.key.toLowerCase() === held.k) held = null; if (e.key === " ") { spaceDown = false; cv.style.cursor = tool === "hand" ? "grab" : "var(--cur,default)"; } }
    function onPaste(e) {
      if (ro || editing || !root.isConnected) return;
      if (e.target.closest && e.target.closest("input,textarea") && e.target !== cv) return;
      var dt = e.clipboardData; if (!dt) return;
      var files = [].filter.call(dt.files || [], function (f) { return /^image\//.test(f.type); });
      if (files.length) { e.preventDefault(); addImages(files); return; }
      var txt = dt.getData("text/plain");
      if (clip && (!txt || txt === clip._txt)) {
        e.preventDefault();
        var copies = cloneItems(clip, 24, 24);
        clip = JSON.parse(JSON.stringify(copies));
        doc.items = doc.items.concat(copies); sel = copies.map(function (c) { return c.id; }); commit(); paintProps(); return;
      }
      if (txt && txt.trim()) {
        e.preventDefault();
        var p = toWorld(W / 2, H / 2), ti = newItem("text", p); ti.text = txt.slice(0, 5000); fitText(ti); ti.x -= ti.w / 2; ti.y -= ti.h / 2;
        doc.items.push(ti); sel = [ti.id]; setTool("select"); commit(); paintProps();
      }
    }
    root.addEventListener("keydown", onKey);
    root.addEventListener("keyup", onKeyUp);
    root.addEventListener("paste", onPaste);
    root.addEventListener("dragover", function (e) { if (!ro && [].indexOf.call(e.dataTransfer.types, "Files") >= 0) e.preventDefault(); });
    root.addEventListener("drop", function (e) { if (ro) return; var f = e.dataTransfer.files; if (f && f.length) { e.preventDefault(); var s = local(e); var dp = toWorld(s.x, s.y), fr1 = topAt(dp); addImages(f, dp, fr1 && fr1.type === "image" && !fr1.lock && (!fr1.src || fr1.cover) ? fr1.id : ""); } });

    var ro2 = new ResizeObserver(function () { resize(); if (pv) fit(); }); ro2.observe(root);
    var themeObs = new MutationObserver(function () { acc0 = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim() || acc0; draw(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look", "class", "style"] });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { doc.items.forEach(fitText); draw(); });

    buildRail(); paintBar(); resize();
    if (doc.items.length || PG) fit(); else { view = { x: W / 2 - 400, y: H / 2 - 260, z: 1 }; }
    setTool("select");
    if (!doc.items.length && !ro) hintEl.textContent = emb ? "Pick a tool on the left · double-click to type" : "Pick a tool on the left, or double-click anywhere to type";
    draw();

    /* undo stays with the page it belongs to */
    var PAST = new WeakMap();
    return {
      doc: function () { return doc; },
      view: function () { return { x: view.x, y: view.y, z: view.z }; },
      load: function (d) {
        if (d === doc) return; if (editing) endEdit(); if (cellEd) saveCell(true); if (cT) { clearTimeout(cT); cT = 0; commit(); } if (saveT) { clearTimeout(saveT); saveT = 0; if (opt.onChange) opt.onChange(doc); }
        PAST.set(doc, [undo, redo, base]); doc = d; if (!doc.grid) doc.grid = "none"; var h = PAST.get(d); undo = h ? h[0] : []; redo = h ? h[1] : []; base = h ? h[2] : snap(); sel = []; hover = null; drag = null; closePop(); if (typeof layersSoon === "function") layersSoon(); doc.items.forEach(fitText); setTool("select"); paintBar(); draw();
      },
      /* everything a page needs, ready: then paint() can draw it at once */
      warm: function (d) {
        var fonts = []; d.items.forEach(function (it) { if (it.font || it.type === "table" || it.type === "chart") { var F = window.NotesFonts, go = function () { return document.fonts.load(fontStr({ font: it.font, size: 20, bold: it.bold || it.head, italic: it.italic }), it.text || "a"); }; fonts.push((F ? Promise.resolve(F.load(F.of(it.font || "inter"))) : Promise.resolve()).then(go)); } });
        var dk = isDark(PG ? d.bg || "#ffffff" : board().bg); d.items.forEach(function (it) { if (it.type === "math" && window.HubMath) fonts.push(HubMath.pic(it.tex || "").ready); if (it.type === "diagram" && window.HubDiagram) fonts.push(HubDiagram.pic(it.code || "", dk).ready); });
        return Promise.all(d.items.map(function (it) { return it.type === "image" && it.src; }).concat(d.bgi || "").filter(Boolean).map(function (s) { var im = picOf(s); return im.decode ? im.decode().catch(function () {}) : 0; }).concat(fonts.map(function (f) { return f.catch(function () {}); })));
      },
      paint: function (d, w) {
        var c = document.createElement("canvas"), k = w / PG.w, g = c.getContext("2d"), was = [doc, editing, cellEd]; c.width = Math.round(w); c.height = Math.round(PG.h * k); g.scale(k, k); doc = d; editing = cellEd = null; still = true;
        try { d.items.forEach(fitText); syncLinks(); backdrop(g); d.items.forEach(function (it) { if (!it.hidden) drawItem(g, it); }); } finally { doc = was[0]; editing = was[1]; cellEd = was[2]; still = false; } return c;
      },
      put: function (list, first) { list.forEach(function (it) { it.id = it.id || uid(); }); doc.items = doc.items.concat(list); sel = list.map(function (x) { return x.id; }); setTool("select"); commit(); paintProps(); },
      redraw: function () { base = snap(); draw(); paintBar(); }, fit: fit, focus: function () { cv.focus({ preventScroll: true }); },
      exportPng: exportPng,
      /* how big the words of an item come out, for making pages (deck.js) */
      size: function (it) { fitText(it); var L = textLayout(it); return { w: L.w, h: L.h, pad: L.pad, lines: L.lines }; },
      /* preview: only the finished drawing, no tools; the note shows this until the canvas is opened */
      preview: function (on) {
        pv = !!on;
        if (pv) { if (editing) endEdit(); sel = []; closePop(); if (layersOpen) toggleLayers(false); setTool("select"); hintEl.style.opacity = 0; }
        root.classList.toggle("cv-pv", pv); resize(); fit(); paintProps(); draw();
      },
      ratio: function () { var b = unionBox(doc.items.filter(function (it) { return !it.hidden; })); return b ? (b.h + 40) / (b.w + 40) : 0; },
      respell: function () { if (editing) spell(); },
      busy: function () { return !!card || !!editing || sel.length > 0 || !pop.hidden || tool !== "select"; },
      setTitle: function (t) { if (document.activeElement !== titleIn) titleIn.value = t || ""; },
      destroy: function () {
        if (editing) endEdit(); if (card) { var cg = card.gone; card = null; if (cg) cg(); } clearTimeout(pickT);
        if (saveT) { clearTimeout(saveT); saveT = 0; if (opt.onChange) opt.onChange(doc); }
        ro2.disconnect(); themeObs.disconnect(); cancelAnimationFrame(raf);
        host.innerHTML = "";
      }
    };
  }
  /* plain text of a board, for search and the note list */
  function textOf(doc) { return doc && doc.items ? doc.items.filter(function (it) { return it.text; }).map(function (it) { return it.text; }).join("\n") : ""; }
  window.NoteCanvas = { mount: mount, textOf: textOf };
})();
