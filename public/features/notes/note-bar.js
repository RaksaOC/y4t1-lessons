/* What the formatting bar looks like: its buttons and their order, icons, colours, sizes and menus.
   Spacebar (notes/app) and share links that can be edited (share-bar.js) both build their bar from this, with note-bar.css, so the two are always the same. */
(function () {
  "use strict";
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), MOD = MAC ? "\u2318" : "Ctrl+";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var icons = {
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" stroke-width="2.4"/>',
    italic: '<path d="M15 5h-5M14 19H9M14 5l-4 14"/>',
    underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    strike: '<path d="M4.5 12h15M16 7c-.8-1.5-2.3-2.5-4.2-2.5-2.4 0-4 1.3-4 3.1 0 1.2.7 2 1.9 2.6M8 17c.9 1.6 2.4 2.5 4.3 2.5 2.4 0 4-1.3 4-3.2 0-.6-.2-1.2-.5-1.6"/>',
    color: '<path d="M6.5 16L11 4.5h2L17.5 16M8.3 11.5h7.4"/>',
    hl: '<path d="M15 4.5l4.5 4.5-8 8H7v-4.5zM4.5 20h7"/>',
    ul: '<path d="M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5"/><circle cx="4.8" cy="6" r="1.1" fill="currentColor"/><circle cx="4.8" cy="12" r="1.1" fill="currentColor"/><circle cx="4.8" cy="18" r="1.1" fill="currentColor"/>',
    ol: '<path d="M10.5 6H20M10.5 12H20M10.5 18H20"/><path d="M4 4.5h1.5V9M3.8 9h3.2M3.8 14.3c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>',
    check: '<rect x="3.5" y="4" width="6.5" height="6.5" rx="1.5"/><path d="M5.2 7.3l1.2 1.2 2.1-2.3"/><rect x="3.5" y="13.5" width="6.5" height="6.5" rx="1.5"/><path d="M13.5 7.3h7M13.5 16.8h7"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    alignJ: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    spacing: '<path d="M10 6h10M10 12h10M10 18h10M5 4v16M3 6.5L5 4l2 2.5M3 17.5L5 20l2-2.5"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 10h17M3.5 15h17M10 4.5v15"/>',
    callout: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14" /><path d="M11.5 10h5.5M11.5 14h3.5"/>',
    codeblock: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.5 10l-2 2 2 2M14.5 10l2 2-2 2"/>',
    sigma: '<path d="M17.5 7.5V5H6l6.5 7L6 19h11.5v-2.5"/>',
    diagram: '<rect x="8.5" y="3.5" width="7" height="5" rx="1.2"/><rect x="3" y="15.5" width="7" height="5" rx="1.2"/><rect x="14" y="15.5" width="7" height="5" rx="1.2"/><path d="M12 8.5V12M6.5 15.5V12h11v3.5"/>',
    hr: '<path d="M3.5 12h17"/><path d="M7 7h10M7 17h10" opacity=".35"/>',
    canvas: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7 15l3-4 3 3 2-2 3 3"/><circle cx="9" cy="8.5" r="1.2"/>',
    attach: '<path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.3 3.3 0 0 1 4.7 4.7l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    quote: '<path d="M7 17c-1.7 0-3-1.2-3-3 0-3.6 2.2-6.4 5.5-7.5M16 17c-1.7 0-3-1.2-3-3 0-3.6 2.2-6.4 5.5-7.5"/>',
    heading: '<path d="M6 5v14M18 5v14M6 12h12"/>',
    notes: '<path d="M14.5 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14.5 3v4.5H19M8.5 12.5h7M8.5 16h4.5"/>',
    indent: '<path d="M21 5H11M21 12h-8M21 19H11M4 8.5L7.5 12 4 15.5"/>',
    outdent: '<path d="M21 5H11M21 12h-8M21 19H11M7.5 8.5L4 12l3.5 3.5"/>',
    sub: '<path d="M4 6l7 9M11 6l-7 9M15.5 15.5c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>',
    sup: '<path d="M4 9l7 9M11 9l-7 9M15.5 5.5c.4-.6 1-.9 1.6-.9.8 0 1.4.5 1.4 1.2 0 1.3-3 2.1-3 3.9h3.1" stroke-width="1.6"/>',
    clear: '<path d="M6 5.5h11M11.5 5.5L9 13M13.5 14.5l6 6M19.5 14.5l-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    expand: '<path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5l-6 6M4.5 19.5l6-6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    yt: '<rect x="3" y="5.5" width="18" height="13" rx="3.5"/><path d="M10.5 9.5l4.5 2.5-4.5 2.5z" fill="currentColor"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    more: '<circle cx="5.5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'
  };
  function ic(n, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + (icons[n] || "") + "</svg>"; }
  var TB = [
    "type", "|",
    ["bold", "bold", "Bold", MOD + "B"], ["italic", "italic", "Italic", MOD + "I"], ["underline", "underline", "Underline", MOD + "U"], ["strike", "strike", "Strike through", MOD + "\u21e7X"], "|",
    ["color", "color", "Text colour", ""], ["hl", "hl", "Highlight", MOD + "\u21e7H"], "|",
    ["list", "ul", "List", ""], ["align", "alignL", "Align", ""], ["spacing", "spacing", "Spacing", ""], "|",
    ["table", "table", "Table", ""], ["callout", "callout", "Callout box", ""], ["codeblock", "codeblock", "Code block", ""], ["math", "sigma", "Equation", MAC ? "\u2325=" : "Alt+="], ["diagram", "diagram", "Diagram or chart", ""], ["hr", "hr", "Divider", ""], "|",
    ["canvas", "canvas", "Canvas", ""], ["attach", "attach", "Add a file", ""]
  ], MENUS = { color: 1, hl: 1, spacing: 1, callout: 1, table: 1 }, NAMES = ["", "Text style", "Colour", "Lists and layout", "Insert", "Canvas and files"];
  /* hl: the highlight colour used last. names: other words for some buttons, { attach: "Add a picture" } */
  function html(hl, names) {
    var h = '<span class="tb-g" data-g="0">', g = 0;
    TB.forEach(function (b) {
      if (b === "|") { g++; h += '</span><span class="tb-g" data-g="' + g + '"><span class="tb-sep"></span>'; return; }
      if (b === "type") { h += '<span class="tb-type" id="tb-type"></span>'; return; }
      var name = names && names[b[0]] || b[2];
      h += '<button type="button" class="tb-b" data-cmd="' + b[0] + '" title="' + esc(name + (b[3] ? " (" + b[3] + ")" : "")) + '" aria-label="' + esc(name) + '"' + (MENUS[b[0]] ? ' aria-haspopup="menu"' : "") + ">" + ic(b[1]) +
        (b[0] === "color" ? '<span class="sw" id="sw-color" style="background:var(--ink)"></span>' : b[0] === "hl" ? '<span class="sw" id="sw-hl" style="background:' + hl + '"></span>' : "") + "</button>";
    });
    return h + "</span>";
  }
  function type() {
    return '<span id="font-slot"></span><span class="ft-sz"><button type="button" class="tb-b" data-ty="smaller" data-tip="Smaller text" aria-label="Smaller text">\u2212</button>' +
      '<input id="ft-size" class="ft-size" inputmode="numeric" maxlength="3" aria-label="Text size" data-tip="Text size" autocomplete="off">' +
      '<button type="button" class="tb-b" data-ty="bigger" data-tip="Bigger text" aria-label="Bigger text">+</button></span>';
  }
  /* the groups that didn't fit in the bar, for the top of the ... menu */
  function more(hid) {
    return '<div class="mh">Tools</div>' + hid.map(function (g) {
      return '<div class="tb-ovf-g" title="' + esc(NAMES[+g.getAttribute("data-g")] || "") + '">' + [].map.call(g.querySelectorAll(".tb-b"), function (b) { return b.outerHTML.replace(/ id="[^"]*"/g, ""); }).join("") + "</div>";
    }).join("") + '<div class="msep"></div>';
  }
  /* v: { ls, lh } as they are now; cols: how many columns the cursor is in */
  function spacing(v, cols) {
    var row = function (key, label, min, max, step) { return '<div class="spc-l">' + label + '</div><div class="spc-r"><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v[key] + '" data-spc="' + key + '" aria-label="' + label + '"><input class="spc-n" inputmode="decimal" value="' + v[key] + '" data-spn="' + key + '" aria-label="' + label + '"></div>'; };
    return row("ls", "Letter spacing", -100, 400, 10) + row("lh", "Line spacing", 0.8, 2.6, 0.05) +
      '<div class="spc-sep"></div><div class="spc-l">Text position</div><div class="seg" role="radiogroup" aria-label="Text position">' +
      [["none", "A2", "Normal"], ["sup", "A<sup>2</sup>", "Superscript"], ["sub", "A<sub>2</sub>", "Subscript"]].map(function (o) { return '<button type="button" role="radio" data-pos="' + o[0] + '" aria-label="' + o[2] + '" data-tip="' + o[2] + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<div class="spc-sep"></div><div class="spc-l">Columns</div><div class="seg" role="radiogroup" aria-label="Columns for the selected text">' + [1, 2, 3].map(function (n) { return '<button type="button" role="radio" data-cl="' + n + '" aria-checked="' + (cols === n) + '" aria-label="' + n + (n > 1 ? " columns" : " column") + '" data-tip="' + (n > 1 ? n + " columns" : "One column") + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + ['<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>', '<path d="M4 6h6M4 10h6M4 14h6M4 18h6M14 6h6M14 10h6M14 14h6M14 18h6"/>', '<path d="M3 6h4M3 10h4M3 14h4M3 18h4M10 6h4M10 10h4M10 14h4M10 18h4M17 6h4M17 10h4M17 14h4M17 18h4"/>'][n - 1] + "</svg></button>"; }).join("") + "</div>";
  }
  window.NoteBar = {
    MAC: MAC, MOD: MOD, icons: icons, ic: ic, html: html, type: type, more: more, spacing: spacing,
    SIZES: [6, 8, 10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 42, 48, 56, 64, 72, 80, 96, 120, 144],
    COLORS: [["", "Default"], ["#868e96", "Grey"], ["#e03131", "Red"], ["#e8590c", "Orange"], ["#f08c00", "Amber"], ["#2f9e44", "Green"], ["#0c8599", "Teal"], ["#1c7ed6", "Blue"], ["#7048e8", "Purple"], ["#d6336c", "Pink"]],
    HIGHLIGHTS: [["", "None"], ["rgba(255, 212, 59, 0.5)", "Yellow"], ["rgba(105, 219, 124, 0.45)", "Green"], ["rgba(116, 192, 252, 0.45)", "Blue"], ["rgba(247, 131, 172, 0.45)", "Pink"], ["rgba(255, 169, 77, 0.5)", "Orange"], ["rgba(177, 151, 252, 0.45)", "Purple"], ["rgba(134, 142, 150, 0.3)", "Grey"]],
    CALLOUTS: [["key", "Key idea"], ["warn", "Careful"], ["tip", "Tip"], ["q", "Question"]],
    LISTS: { none: ["ul", "List"], ul: ["ul", "Bullets"], ol: ["ol", "Numbers"], check: ["check", "Checklist"] },
    ALIGNS: [["L", "justifyLeft", "alignL", "Align left"], ["C", "justifyCenter", "alignC", "Centre"], ["R", "justifyRight", "alignR", "Align right"], ["J", "justifyFull", "alignJ", "Justify"]]
  };
})();
