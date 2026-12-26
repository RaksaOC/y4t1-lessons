/* Makes a PDF file without the print window. HubPdf.fromPage(doc, o) takes a page laid out in a hidden frame (white paper, W wide) and
   returns a PDF Blob: each sheet is drawn by the browser from the page's own CSS, so fonts, maths and pictures match the note, and the
   words go on top as invisible text, so they can be selected, searched and copied. Links and headings (as bookmarks) work too.
   HubPdf.fromSheets(list, o): sheets that are canvases already, like slides. */
(function () {
  "use strict";
  var WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);
  var pause = function (n) { return new Promise(function (ok) { setTimeout(ok, n); }); }, all = function (q, r) { return [].slice.call(r.querySelectorAll(q)); };
  function dataUrl(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(b); }); }); }

  /* ---------- the page as one self-contained picture ---------- */
  async function styles(doc) {
    var out = "", faces = [], have = [], same = function (s) { return String(s || "").replace(/["'\s]/g, "").toLowerCase(); }; doc.fonts.forEach(function (f) { if (f.status === "loaded") have.push([same(f.family), same(f.weight).replace("normal", "400").replace("bold", "700"), same(f.style), same(f.unicodeRange)].join("|")); });
    for (var i = 0; i < doc.styleSheets.length; i++) {
      var s = doc.styleSheets[i], base = s.href || doc.baseURI, css = "";
      try { css = [].map.call(s.cssRules, function (r) { return r.cssText; }).join("\n"); } catch (e) { css = await fetch(s.href).then(function (r) { return r.text(); }).catch(function () { return ""; }); }
      css = css.replace(/@font-face\s*\{[^}]*\}/g, function (m) { var g = function (k) { var x = new RegExp(k + "\\s*:\\s*([^;}]+)", "i").exec(m); return x ? x[1].trim() : ""; }, u = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(m), id = [same(g("font-family")), same(g("font-weight") || "400").replace("normal", "400").replace("bold", "700"), same(g("font-style") || "normal"), same(g("unicode-range") || "U+0-10FFFF")].join("|"); if (u && have.indexOf(id) >= 0) faces.push({ url: new URL(u[1], base).href, css: "@font-face{font-family:" + g("font-family") + ";font-weight:" + (g("font-weight") || "400") + ";font-style:" + (g("font-style") || "normal") + ";" + (g("unicode-range") ? "unicode-range:" + g("unicode-range") + ";" : "") + "src:url(@@)}" }); return ""; }).replace(/@import[^;]+;/g, "");
      out += css + "\n";
    }
    var fs = await Promise.all(faces.map(function (f) { return dataUrl(f.url).then(function (d) { return f.css.replace("@@", d); }, function () { return ""; }); })); return fs.join("\n") + out;
  }
  /* code colours are painted by the browser and don't come along: turn them into real colours */
  function inkCode(doc) { var hl = doc.defaultView.CSS && doc.defaultView.CSS.highlights; if (!hl) return; var by = new Map(); hl.forEach(function (h, name) { if (!/^hl-/.test(name)) return; h.forEach(function (r) { var t = r.startContainer; if (t !== r.endContainer || t.nodeType !== 3) return; if (!by.has(t)) by.set(t, []); by.get(t).push([r.startOffset, r.endOffset, name]); }); }); by.forEach(function (l, t) { l.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (x) { var e = t.splitText(x[0]); e.splitText(x[1] - x[0]); var s = doc.createElement("span"); s.style.color = "var(--" + x[2] + ")"; e.replaceWith(s); s.appendChild(e); }); }); }

  /* ---------- where the sheets end: never through a line, a picture or a table row, and never right under a heading ---------- */
  function cuts(doc, H, total) {
    var win = doc.defaultView, oy = win.scrollY, atoms = [], add = function (r, keep) { if (r.height > 0 && r.width > 0) atoms.push([r.top + oy, r.bottom + oy, keep ? 1 : 0]); }, w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())) { if (!t.nodeValue.trim() || t.parentElement.closest(".math,svg,style,.cols")) continue; var r = doc.createRange(); r.selectNodeContents(t); [].forEach.call(r.getClientRects(), function (x) { add(x); }); }
    all("img,.math,.pics,svg,canvas,tr,.cols,.fc", doc.body).forEach(function (x) { add(x.getBoundingClientRect()); }); all("h1,h2,h3", doc.body).forEach(function (x) { var q = x.getBoundingClientRect(); atoms.push([q.top + oy, q.bottom + oy + 34, 0]); }); all("pre,.callout,blockquote", doc.body).forEach(function (x) { var q = x.getBoundingClientRect(); if (q.height < H * 0.4) add(q); });
    var out = [0], y = 0; while (y + H < total) { var c = y + H, n = 0, moved = true; while (moved && n++ < 60) { moved = false; for (var i = 0; i < atoms.length; i++) { var a = atoms[i]; if (a[0] < c - 0.5 && a[1] > c + 0.5 && a[1] - a[0] < H * 0.95 && a[0] > y + H * 0.15) { c = a[0]; moved = true; } } } c = Math.floor(c); out.push(c); y = c; } return out;
  }
  function words(doc) {
    var oy = doc.defaultView.scrollY, out = [], w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), t, put = function (s, r) { if (r && r.width > 0.5 && r.height > 1) out.push({ s: s, x: r.left, y: r.top + oy, w: r.width, h: r.height }); };
    while ((t = w.nextNode())) { if (t.parentElement.closest(".math,style")) continue; var re = /\S+/g, m; while ((m = re.exec(t.nodeValue))) { var r = doc.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); var q = r.getClientRects(); if (q.length === 1) put(m[0], q[0]); else if (q.length) { var last = null, s = "", i, c; for (i = 0; i < m[0].length; i++) { c = doc.createRange(); c.setStart(t, m.index + i); c.setEnd(t, m.index + i + 1); c = c.getBoundingClientRect(); if (last && Math.abs(c.top - last.top) > 2) { put(s, last); last = null; s = ""; } s += m[0][i]; last = last ? new DOMRect(last.left, last.top, c.right - last.left, last.height) : c; } if (last) put(s, last); } } }
    all(".math", doc.body).forEach(function (x) { put(x.getAttribute("data-tex") || "", (x.querySelector(".katex") || x).getBoundingClientRect()); }); return out;
  }

  /* ---------- the file ---------- */
  function hex(s) { var h = ""; for (var i = 0; i < s.length; i++) h += ("000" + s.charCodeAt(i).toString(16)).slice(-4); return h; }
  function txt(s) { return "<FEFF" + hex(s) + ">"; }
  function blobOf(c, type, q) { return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error("memory")); }, type, q); }); }
  /* text and lines stay sharp without loss; a sheet with photos is smaller as a JPEG */
  async function picture(c) {
    var j = await blobOf(c, "image/jpeg", 0.93), out = { data: j, f: "/DCTDecode" }; if (!window.CompressionStream) return out;
    var d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, o = new Uint8Array(n * 3); for (var i = 0, k = 0; i < n * 4; i += 4) { o[k++] = d[i]; o[k++] = d[i + 1]; o[k++] = d[i + 2]; }
    var z = await new Response(new Blob([o]).stream().pipeThrough(new CompressionStream("deflate"))).blob(); return z.size < j.size * 1.5 ? { data: z, f: "/FlateDecode" } : out;
  }
  function Writer(title) {
    var parts = [], pos = 0, offs = [], n = 4, W = { id: function () { return n++; }, obj: function (id, body, stream) { offs[id] = pos; W.put(id + " 0 obj\n" + body + "\n"); if (stream != null) { W.put("stream\n"); W.put(stream); W.put("\nendstream\n"); } W.put("endobj\n"); }, put: function (p) { parts.push(p); pos += typeof p === "string" ? p.length : p.size; } };
    /* the invisible letters: a font of empty shapes, each about as wide as the real letter, with a table that says which letter each one is */
    var ruler = document.createElement("canvas").getContext("2d"), wide = {}, used = {}; ruler.font = "100px Inter,system-ui,sans-serif"; W.wide = function (ch) { if (wide[ch] == null) { wide[ch] = Math.max(40, Math.min(1400, Math.round(ruler.measureText(ch).width / 4) * 40)); used[wide[ch]] = 1; } return wide[ch]; };
    var codes = {}, fonts = []; W.code = function (ch) { if (codes[ch] == null) { if (!fonts.length || fonts[fonts.length - 1].list.length > 250) fonts.push({ id: W.id(), list: [] }); var f = fonts[fonts.length - 1]; codes[ch] = [fonts.length - 1, f.list.length]; f.list.push(ch); } return codes[ch]; };
    W.fontRes = function () { return "/Font << " + fonts.map(function (f, i) { return "/T" + i + " " + f.id + " 0 R"; }).join(" ") + " >>"; };
    W.end = function (pages, marks) {
      var glyph = {}, h2 = function (v) { return ("0" + v.toString(16)).slice(-2); }; Object.keys(used).forEach(function (w) { glyph[w] = W.id(); W.obj(glyph[w], "<< /Length " + (w.length + 5) + " >>", w + " 0 d0"); });
      fonts.forEach(function (f) { var u = W.id(), cm = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange\n"; for (var i = 0; i < f.list.length; i += 100) { var s = f.list.slice(i, i + 100); cm += s.length + " beginbfchar\n" + s.map(function (c, k) { return "<" + h2(i + k) + "> <" + hex(c) + ">"; }).join("\n") + "\nendbfchar\n"; } cm += "endcmap end end"; W.obj(u, "<< /Length " + cm.length + " >>", cm); W.obj(f.id, "<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 1000] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << " + Object.keys(used).map(function (w) { return "/g" + w + " " + glyph[w] + " 0 R"; }).join(" ") + " >> /Encoding << /Type /Encoding /Differences [0 " + f.list.map(function (c) { return "/g" + W.wide(c); }).join(" ") + "] >> /FirstChar 0 /LastChar " + (f.list.length - 1) + " /Widths [" + f.list.map(W.wide).join(" ") + "] /Resources << >> /ToUnicode " + u + " 0 R >>"); });
      var first = marks.length ? n : 0, root = 0; if (first) { n += marks.length; root = W.id(); marks.forEach(function (m, i) { W.obj(first + i, "<< /Title " + txt(m.t) + " /Parent " + root + " 0 R" + (i ? " /Prev " + (first + i - 1) + " 0 R" : "") + (i < marks.length - 1 ? " /Next " + (first + i + 1) + " 0 R" : "") + " /Dest [" + pages[m.p] + " 0 R /XYZ 0 " + m.y.toFixed(1) + " null] >>"); }); W.obj(root, "<< /Type /Outlines /Count " + marks.length + " /First " + first + " 0 R /Last " + (first + marks.length - 1) + " 0 R >>"); }
      W.obj(1, "<< /Type /Catalog /Pages 2 0 R" + (root ? " /Outlines " + root + " 0 R" : "") + " >>"); W.obj(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pages.map(function (p) { return p + " 0 R"; }).join(" ") + "] >>"); W.obj(3, "<< /Title " + txt(title || "") + " /Producer (Spacebar) >>");
      var x = "xref\n0 " + n + "\n0000000000 65535 f \n", at = pos; for (var i = 1; i < n; i++) x += ("000000000" + (offs[i] || 0)).slice(-10) + " 00000 n \n"; W.put(x + "trailer\n<< /Size " + n + " /Root 1 0 R /Info 3 0 R >>\nstartxref\n" + at + "\n%%EOF\n"); return new Blob(parts, { type: "application/pdf" });
    };
    W.put("%PDF-1.5\n%~~~~\n"); return W;
  }
  /* one sheet: its picture, the invisible words and the links. All sizes in px on the sheet, k turns them into points */
  async function sheet(W, c, pw, ph, k, list, links) {
    var im = await picture(c), I = W.id(), C = W.id(), P = W.id(), s = "q " + pw.toFixed(2) + " 0 0 " + ph.toFixed(2) + " 0 0 cm /I Do Q\n";
    if (list && list.length) { s += "BT 3 Tr\n"; list.forEach(function (w) { var size = Math.max(1, w.h * 0.8 * k), str = w.s + " ", run = "", font = -1, y = ph - (w.y + w.h * 0.8) * k; s += "1 0 0 1 " + (w.x * k).toFixed(2) + " " + y.toFixed(2) + " Tm " + Math.max(1, Math.min(2000, w.w * k / (w.s.split("").reduce(function (n, c) { return n + W.wide(c); }, 0) / 1000 * size) * 100)).toFixed(1) + " Tz\n"; for (var i = 0; i < str.length; i++) { var q = W.code(str[i]); W.wide(str[i]); if (q[0] !== font) { if (run) s += "<" + run + "> Tj\n"; run = ""; font = q[0]; s += "/T" + font + " " + size.toFixed(2) + " Tf\n"; } run += ("0" + q[1].toString(16)).slice(-2); } if (run) s += "<" + run + "> Tj\n"; }); s += "ET\n"; }
    var body = new Blob([s]), enc = ""; if (window.CompressionStream) { body = await new Response(body.stream().pipeThrough(new CompressionStream("deflate"))).blob(); enc = " /Filter /FlateDecode"; }
    W.obj(I, "<< /Type /XObject /Subtype /Image /Width " + c.width + " /Height " + c.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter " + im.f + " /Length " + im.data.size + " >>", im.data); W.obj(C, "<< /Length " + body.size + enc + " >>", body);
    return { id: P, make: function () { W.obj(P, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw.toFixed(2) + " " + ph.toFixed(2) + "] /Resources << /XObject << /I " + I + " 0 R >> " + W.fontRes() + " >> /Contents " + C + " 0 R" + (links && links.length ? " /Annots [" + links.map(function (l) { return "<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [" + [l.x * k, ph - (l.y + l.h) * k, (l.x + l.w) * k, ph - l.y * k].map(function (v) { return v.toFixed(1); }).join(" ") + "] /A << /S /URI /URI (" + l.u.replace(/[^\x21-\x7e]/g, encodeURIComponent).replace(/[()\\]/g, "\\$&") + ") >> >>"; }).join(" ") + "]" : "") + " >>"); } };
  }

  /* o: { title, W, H (the sheet in px), top, bottom, bg, onStep(done, of) } */
  async function fromPage(doc, o) {
    var W0 = o.W || 794, H0 = o.H || 1123, top = o.top == null ? 64 : o.top, bot = o.bottom == null ? 60 : o.bottom, SC = 2.2, step = o.onStep || function () {}; inkCode(doc); step(0, 1);
    var total = Math.ceil(doc.documentElement.scrollHeight), H = H0 - top - bot, last = all("body *", doc).reduce(function (m, x) { return Math.max(m, x.getBoundingClientRect().bottom); }, 0); total = Math.min(total, Math.ceil(last + 2)) || total;
    var cs = cuts(doc, H, total), ws = words(doc), css = await styles(doc), body = doc.body.cloneNode(true); all("script,link,style", body).forEach(function (x) { x.remove(); });
    await Promise.all(all("img", body).map(function (im) { var u = im.getAttribute("src"); im.removeAttribute("loading"); im.removeAttribute("srcset"); if (!u || /^data:/.test(u)) return null; return dataUrl(new URL(u, doc.baseURI).href).then(function (d) { im.setAttribute("src", d); }, function () { im.removeAttribute("src"); }); }));
    var bs = doc.defaultView.getComputedStyle(doc.body); body.setAttribute("style", (body.getAttribute("style") || "") + ";margin:0;width:" + W0 + "px;background:none;font-size:" + bs.fontSize);
    var xml = new XMLSerializer().serializeToString(body), attrs = [].map.call(doc.documentElement.attributes, function (a) { return /^(data-|class)/.test(a.name) ? " " + a.name + '="' + a.value.replace(/[<&"]/g, "") + '"' : ""; }).join("");
    var svg = function (y, h) { return '<svg xmlns="http://www.w3.org/2000/svg"' + attrs + ' width="' + W0 + '" height="' + h + '" viewBox="0 ' + y + " " + W0 + " " + h + '"><style>' + css.replace(/&/g, "&amp;").replace(/</g, "&lt;") + '</style><foreignObject x="0" y="0" width="' + W0 + '" height="' + (total + 40) + '">' + xml + "</foreignObject></svg>"; };
    var k = (o.pw || 595.28) / W0, ph = H0 * k, W = Writer(o.title), pages = [], N = cs.length;
    for (var i = 0; i < N; i++) {
      var y = cs[i], h = (i + 1 < N ? cs[i + 1] : Math.min(total, y + H)) - y; if (h < 1) h = 1; var im = new Image(); await new Promise(function (ok, no) { im.onload = ok; im.onerror = function () { no(new Error("draw")); }; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(y, h)); }); if (im.decode) await im.decode().catch(function () {});
      var c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), draw = function () { g.fillStyle = o.bg || "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, top * SC, W0 * SC, h * SC); }; c.width = Math.round(W0 * SC); c.height = Math.round(H0 * SC); draw(); if (WEBKIT) { await pause(150); draw(); await pause(100); draw(); }
      var inY = function (r) { return r.y + r.h / 2 >= y && r.y + r.h / 2 < y + h; }, mv = function (r) { return Object.assign({}, r, { y: r.y - y + top }); }, oy = doc.defaultView.scrollY, links = []; all("a[href]", doc.body).forEach(function (a) { if (!/^(https?:|mailto:)/.test(a.href)) return; [].forEach.call(a.getClientRects(), function (r) { links.push({ x: r.left, y: r.top + oy, w: r.width, h: r.height, u: a.href }); }); });
      pages.push(await sheet(W, c, W0 * k, ph, k, ws.filter(inY).map(mv), links.filter(inY).map(mv))); c.width = 1; step(i + 1, N); await pause(0);
    }
    pages.forEach(function (p) { p.make(); }); var marks = all("h1,h2,h3", doc.body).map(function (x) { var r = x.getBoundingClientRect(), t = r.top + doc.defaultView.scrollY, p = 0; cs.forEach(function (v, j) { if (t >= v - 1) p = j; }); return { t: x.textContent.replace(/\u200b/g, "").trim().slice(0, 120), p: p, y: ph - (t - cs[p] + top - 8) * k }; }).filter(function (m) { return m.t; });
    return W.end(pages.map(function (p) { return p.id; }), marks);
  }
  /* sheets drawn already: [{ canvas, title }], all the same shape */
  async function fromSheets(list, o) { var W = Writer(o && o.title), pages = [], marks = []; for (var i = 0; i < list.length; i++) { var it = typeof list[i] === "function" ? await list[i]() : list[i], pw = (o && o.pw) || 960, ph = pw * it.canvas.height / it.canvas.width; pages.push(await sheet(W, it.canvas, pw, ph, 1, [], [])); if (it.title) marks.push({ t: it.title, p: i, y: ph }); if (o && o.onStep) o.onStep(i + 1, list.length); await pause(0); } pages.forEach(function (p) { p.make(); }); return W.end(pages.map(function (p) { return p.id; }), marks); }
  /* one element of this page, w by h, drawn on a see-through canvas (css: what styles() gave) */
  async function shot(el, css, w, h, sc) {
    var b = el.cloneNode(true), im = new Image(); all(".dc,script", b).forEach(function (x) { x.remove(); }); b.style.background = "none"; b.style.transform = "none"; await Promise.all(all("img", b).map(function (i) { var u = i.src; if (!u || /^data:/.test(u)) return null; return dataUrl(u).then(function (d) { i.setAttribute("src", d); }, function () { i.removeAttribute("src"); }); }));
    var attrs = [].map.call(document.documentElement.attributes, function (a) { return /^(data-|class)/.test(a.name) ? " " + a.name + '="' + a.value.replace(/[<&"]/g, "") + '"' : ""; }).join("");
    var s = '<svg xmlns="http://www.w3.org/2000/svg"' + attrs + ' width="' + w + '" height="' + h + '"><style>' + css.replace(/&/g, "&amp;").replace(/</g, "&lt;") + '</style><foreignObject width="' + w + '" height="' + h + '">' + new XMLSerializer().serializeToString(b) + "</foreignObject></svg>";
    await new Promise(function (ok, no) { im.onload = ok; im.onerror = no; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s); }); if (im.decode) await im.decode().catch(function () {}); if (WEBKIT) await pause(200);
    var c = document.createElement("canvas"); c.width = w * sc; c.height = h * sc; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c;
  }
  window.HubPdf = { fromPage: fromPage, fromSheets: fromSheets, styles: styles, shot: shot };
})();
