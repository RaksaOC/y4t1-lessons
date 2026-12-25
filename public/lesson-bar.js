/* The bar on top of an open lesson in Studio: every tool to mark it with, laid out like a note's formatting bar. The tools themselves work inside the sealed
   lesson (annotate.js); this side only asks for one and shows how things stand.
   LessonBar.make(el, { ic, pop(anchor, node, opt), run(what), esc, small, fit() }) -> { paint(state), more(), pop(anchor), fit } */
(function () {
  "use strict";
  var A = window.AnnTools, by = function (l, id) { return l.filter(function (x) { return x.id === id; })[0]; };
  var GROUPS = [["select", "highlight", "@style"], ["pen", "marker", "eraser"], ["text", "note"], ["line", "arrow", "rect", "ellipse"], ["@undo", "@redo"], ["@hide", "@notes", "@search"]];
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), KZ = MAC ? "\u2318Z" : "Ctrl+Z", KY = MAC ? "\u21e7\u2318Z" : "Ctrl+Y";
  var MORE = { style: ["", "Colour and size", "", "For the pens, shapes, text and highlighter"], undo: ["undo", "Undo", KZ, ""], redo: ["redo", "Redo", KY, ""], hide: ["eye", "Hide your marks", "", "They stay saved"], notes: ["list", "My notes", "", "Everything you marked in this lesson"], search: ["", "Search this lesson", "/", "Headings and text"] };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + A.ICON[k] + "</svg>"; }
  function make(bar, X) {
    var S = { tool: "select", ink: "red", hl: "yellow", size: 1, style: "hl" };
    var btn = function (k) {
      var own = k.charAt(0) === "@", id = own ? k.slice(1) : k, t = own ? MORE[id] : by(A.TOOLS, id), name = own ? t[1] : t.n, key = own ? t[2] : t.k, hint = own ? t[3] : t.d;
      return '<button type="button" class="tb-b" data-lb="' + k + '" title="' + X.esc(name + (key ? " (" + key + ")" : "")) + '" aria-label="' + X.esc(name) + '"' + (hint ? ' data-hint="' + X.esc(hint) + '"' : "") + (id === "style" && own ? ' aria-haspopup="menu"' : ' aria-pressed="false"') + ">" + (id === "style" ? '<i class="lb-cur"></i>' : id === "search" ? X.ic("search") : svg(own ? t[0] : id)) + "</button>";
    };
    bar.innerHTML = GROUPS.map(function (g, i) { return '<span class="tb-g">' + (i ? '<span class="tb-sep"></span>' : "") + g.map(btn).join("") + "</span>"; }).join("");
    function press(k, at) {
      if (k === "@style") return style(at); if (k.charAt(0) === "@") return X.run({ k: k.slice(1) }); X.run({ k: "tool", v: k });
    }
    function colour(l, id) { return (by(l, id) || l[0]).v; }
    function paint(s) {
      if (s) S = { tool: String(s.tool), ink: String(s.ink), hl: String(s.hl), size: +s.size || 0, style: String(s.style), off: !!s.off, undo: !!s.undo, redo: !!s.redo, list: !!s.list };
      [].forEach.call(bar.querySelectorAll("[data-lb]"), function (b) {
        var k = b.getAttribute("data-lb"), on = k === S.tool || (k === "@notes" && S.list) || (k === "@hide" && S.off); b.classList.toggle("on", on); if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", String(on));
        if (k === "@undo" || k === "@redo") b.disabled = !S[k.slice(1)]; if (k === "@hide") { b.innerHTML = svg(S.off ? "eyeoff" : "eye"); b.setAttribute("aria-label", S.off ? "Show your marks" : "Hide your marks"); b.title = S.off ? "Show your marks" : "Hide your marks"; }
      });
      bar.style.setProperty("--ann-cur", S.tool === "highlight" || S.tool === "note" ? colour(A.HL, S.hl) : colour(A.INK, S.ink));
    }
    function style(at) {
      var d = document.createElement("div"); d.className = "menu lb-pop";
      var row = function (name, l) { return '<div class="mh">' + name + '</div><div class="lb-r">' + l + "</div>"; }, one = function (k, v, name, on, inner) { return '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-label="' + name + '" data-tip="' + name + '" aria-pressed="' + on + '">' + inner + "</button>"; };
      var draw = function () {
        d.innerHTML = row("Pen", A.INK.map(function (c) { return one("ink", c.id, c.n, c.id === S.ink, '<i class="lb-sw" style="background:' + c.v + '"></i>'); }).join("")) +
          row("Size", A.SIZES.map(function (z, i) { return one("size", i, z.n, i === S.size, '<i class="lb-sz" style="height:' + Math.max(2, z.w) + 'px"></i>'); }).join("")) +
          row("Highlighter", A.HL.map(function (c) { return one("hl", c.id, c.n, c.id === S.hl, '<i class="lb-sw" style="background:' + c.v + '"></i>'); }).join("") ) +
          '<div class="lb-r">' + A.STYLES.map(function (y) { return one("style", y.id, y.n, y.id === S.style, svg(y.id)); }).join("") + "</div>";
      };
      draw(); d.addEventListener("mousedown", function (e) { e.preventDefault(); });
      d.addEventListener("click", function (e) { var b = e.target.closest("[data-k]"); if (!b) return; var k = b.dataset.k, v = k === "size" ? +b.dataset.v : b.dataset.v; S[k] = v; X.run({ k: k, v: v }); draw(); paint(); });
      X.pop(at, d, {});
    }
    bar.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("click", function (e) { var b = e.target.closest("[data-lb]"); if (b && !b.disabled) press(b.getAttribute("data-lb"), b); });
    /* what doesn't fit goes to the top of the ... menu, last groups first */
    function fit() { if (!bar.offsetParent) return; var g = [].slice.call(bar.children); g.forEach(function (x) { x.hidden = false; }); if (!X.small()) for (var i = g.length - 1; i > 0 && bar.scrollWidth > bar.clientWidth + 1; i--) g[i].hidden = true; }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(bar);
    function more() {
      var hid = [].filter.call(bar.children, function (g) { return g.hidden; }); if (!hid.length) return null; var box = document.createElement("div"); box.className = "tb-ovf";
      box.innerHTML = '<div class="mh">Tools</div>' + hid.map(function (g) { return '<div class="tb-ovf-g">' + [].map.call(g.querySelectorAll(".tb-b"), function (b) { return b.outerHTML; }).join("") + "</div>"; }).join("") + '<div class="msep"></div>';
      box.addEventListener("mousedown", function (e) { e.preventDefault(); }); return box;
    }
    paint(); return { paint: paint, fit: fit, more: more, press: press };
  }
  window.LessonBar = { make: make };
})();
