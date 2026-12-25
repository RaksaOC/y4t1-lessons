/* Concept maps. The AI answers with a nested bullet list; this lays it out as a map with the subject in the middle:
   MindMap.parse(html, title) -> tree, MindMap.svg(tree) -> a picture, MindMap.board(tree, dark) -> a canvas made of real shapes. */
(function () {
  "use strict";
  var COL = ["#1971c2", "#2f9e44", "#e8590c", "#7048e8", "#c2255c", "#0c8599", "#f08c00", "#5c940d"];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var g = document.createElement("canvas").getContext("2d");
  function own(li) { var s = ""; [].forEach.call(li.childNodes, function (c) { if (!(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName))) s += c.textContent; }); return s.replace(/\s+/g, " ").trim().replace(/[:.;,]+$/, "").slice(0, 90); }
  function parse(html, title) {
    var d = new DOMParser().parseFromString("<body>" + html, "text/html").body;
    var read = function (list, depth) { return [].filter.call(list.children, function (x) { return x.tagName === "LI"; }).map(function (li) { var kids = []; if (depth < 3) [].forEach.call(li.children, function (c) { if (/^(UL|OL)$/.test(c.tagName)) kids = kids.concat(read(c, depth + 1)); }); return { t: own(li), k: kids }; }).filter(function (n) { return n.t; }); };
    var top = []; [].forEach.call(d.querySelectorAll("ul,ol"), function (l) { if (!l.parentElement.closest("ul,ol")) top = top.concat(read(l, 0)); });
    if (!top.length) return null;
    if (top.length === 1 && top[0].k.length > 1) return top[0];
    return { t: (title || "Concept map").slice(0, 90), k: top };
  }
  var FS = [22, 18, 15, 14];
  function wrap(t, fs, bold, max) {
    g.font = (bold ? "700 " : "500 ") + fs + "px Inter, system-ui, sans-serif"; var L = [], cur = "";
    t.split(" ").forEach(function (w) { var n = cur ? cur + " " + w : w; if (cur && g.measureText(n).width > max) { L.push(cur); cur = w; } else cur = n; }); L.push(cur);
    return { L: L, w: Math.max.apply(null, L.map(function (x) { return g.measureText(x).width; })) };
  }
  /* places every node: x, y is its centre */
  function layout(root) {
    var all = [], GAPX = 64, GAPY = [0, 26, 14, 10];
    (function size(n, d, c) {
      n.d = d; n.c = c; n.fs = FS[Math.min(d, 3)]; var m = wrap(n.t, n.fs, d < 2, d ? 230 : 280); n.L = m.L; n.w = Math.ceil(m.w * 1.04) + (d === 0 ? 48 : 30); n.h = Math.ceil(n.L.length * n.fs * 1.3) + (d === 0 ? 34 : 18);
      all.push(n); n.k.forEach(function (x, i) { size(x, d + 1, d ? c : COL[i % COL.length]); });
      var s = n.k.reduce(function (a, x) { return a + x.span; }, 0) + Math.max(0, n.k.length - 1) * GAPY[Math.min(d + 1, 3)]; n.span = Math.max(n.h, s);
    })(root, 0, "#495057");
    var R = [], Lf = [], hr = 0, hl = 0; root.k.forEach(function (x) { if (hr <= hl) { R.push(x); hr += x.span + GAPY[1]; } else { Lf.push(x); hl += x.span + GAPY[1]; } }); Lf.reverse();
    root.x = 0; root.y = 0; root.side = 0;
    var put = function (list, px, dir, cy, d) {
      var tot = list.reduce(function (a, x) { return a + x.span; }, 0) + Math.max(0, list.length - 1) * GAPY[Math.min(d, 3)], y = cy - tot / 2;
      list.forEach(function (n) { n.side = dir; n.x = px + dir * (GAPX + n.w / 2); n.y = y + n.span / 2; y += n.span + GAPY[Math.min(d, 3)]; put(n.k, n.x + dir * n.w / 2, dir, n.y, d + 1); });
    };
    put(R, root.w / 2, 1, 0, 1); put(Lf, -root.w / 2, -1, 0, 1);
    var links = []; (function walk(n) { n.k.forEach(function (x) { links.push([n, x]); walk(x); }); })(root);
    var x0 = Math.min.apply(null, all.map(function (n) { return n.x - n.w / 2; })), x1 = Math.max.apply(null, all.map(function (n) { return n.x + n.w / 2; })), y0 = Math.min.apply(null, all.map(function (n) { return n.y - n.h / 2; })), y1 = Math.max.apply(null, all.map(function (n) { return n.y + n.h / 2; }));
    return { all: all, links: links, x: x0 - 24, y: y0 - 24, w: x1 - x0 + 48, h: y1 - y0 + 48 };
  }
  function mix(hex, dark) { var a = dark ? 0.32 : 0.14, b = dark ? [27, 28, 32] : [255, 255, 255]; return "#" + [1, 3, 5].map(function (i, k) { return Math.round(parseInt(hex.substr(i, 2), 16) * a + b[k] * (1 - a)).toString(16).padStart(2, "0"); }).join(""); }
  function svg(root, dark) {
    var m = layout(root), h = '<svg xmlns="http://www.w3.org/2000/svg" class="mm-svg" role="img" aria-label="Concept map: ' + esc(root.t) + '" viewBox="' + [m.x, m.y, m.w, m.h].map(Math.round).join(" ") + '" width="' + Math.round(m.w) + '" height="' + Math.round(m.h) + '" font-family="Inter, system-ui, sans-serif">';
    m.links.forEach(function (l) { var a = l[0], b = l[1], s = b.side, x1 = a.x + s * a.w / 2, x2 = b.x - s * b.w / 2, c = (x2 - x1) * 0.5; h += '<path d="M' + x1 + " " + a.y + "C" + (x1 + c) + " " + a.y + " " + (x2 - c) + " " + b.y + " " + x2 + " " + b.y + '" fill="none" stroke="' + b.c + '" stroke-width="' + (b.d === 1 ? 3 : 2) + '"/>'; });
    m.all.forEach(function (n) {
      var solid = n.d < 2, ink = solid ? "#fff" : dark ? "#f1f3f5" : "#1e1e1e";
      h += '<rect x="' + (n.x - n.w / 2) + '" y="' + (n.y - n.h / 2) + '" width="' + n.w + '" height="' + n.h + '" rx="' + (n.d ? 10 : 18) + '" fill="' + (solid ? n.c : mix(n.c, dark)) + '"/>';
      var lh = n.fs * 1.3, y = n.y - (n.L.length - 1) * lh / 2 + n.fs * 0.35;
      h += '<text text-anchor="middle" style="font:' + (solid ? 700 : 500) + " " + n.fs + "px Inter,system-ui,sans-serif;fill:" + ink + ';letter-spacing:0;text-transform:none">' + n.L.map(function (t, i) { return '<tspan x="' + n.x + '" y="' + (y + i * lh) + '">' + esc(t) + "</tspan>"; }).join("") + "</text>";
    });
    return h + "</svg>";
  }
  function board(root, dark) {
    var m = layout(root), items = [], R = function (v) { return Math.round(v * 10) / 10; };
    m.all.forEach(function (n) { n.id = uid(); });
    m.links.forEach(function (l) { var a = l[0], b = l[1], s = b.side; items.push({ id: uid(), type: "line", op: 1, pts: [[R(a.x + s * a.w / 2), R(a.y)], [R(b.x - s * b.w / 2), R(b.y)]], stroke: b.c, sw: b.d === 1 ? 4 : 2, dash: "solid", start: "none", end: "none", route: "curve", cap: "round", a: { id: a.id, side: s > 0 ? "e" : "w" }, b: { id: b.id, side: s > 0 ? "w" : "e" } }); });
    m.all.forEach(function (n) { var solid = n.d < 2; items.push({ id: n.id, type: "rect", op: 1, x: R(n.x - n.w / 2), y: R(n.y - n.h / 2), w: R(n.w), h: R(n.h), rot: 0, stroke: n.c, fill: solid ? n.c : mix(n.c, dark), sw: 0, dash: "solid", rad: n.d ? 10 : 18, text: n.L.join("\n"), font: "inter", size: n.fs, bold: solid, align: "center", color: solid ? "#ffffff" : dark ? "#f1f3f5" : "#1e1e1e" }); });
    return { v: 1, board: dark ? "dark" : "white", items: items };
  }
  function png(root, dark) {
    return new Promise(function (ok, no) {
      var s = svg(root, dark), m = layout(root), im = new Image(), k = Math.min(2, 6000 / Math.max(m.w, m.h));
      im.onload = function () { var c = document.createElement("canvas"); c.width = m.w * k; c.height = m.h * k; var x = c.getContext("2d"); x.fillStyle = dark ? "#1b1c20" : "#ffffff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); c.toBlob(ok, "image/png"); };
      im.onerror = no; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    });
  }
  window.MindMap = { parse: parse, svg: svg, board: board, png: png };
})();
