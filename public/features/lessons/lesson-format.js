/* The lesson format: what a lesson is made of, and the one place that knows how to draw it, check it and read an HTML page into it.
   lesson = { format: "spacebar-lesson", v: 1, title, course, label, intro: [block], chapters: [{ id, num, title, menu?, refs?, blocks: [block] }],
              quiz: { "1": [question] }, exam?: { ... }, code?, css?, key? }
   A block is { type, id, ... }; what each type holds is in TYPES below (and, for agents, in src/server/lessons/lesson-guide.ts). Text is short HTML: <b>, <i>, <code>, links,
   and maths between \( and \).
   code   JavaScript every demo of this lesson may use        css   extra styles        a demo's own html, js and css are in its block
   key    the name reading progress, highlights and quiz answers are kept under (without it, the note's id)
   Drawing, checking and the plain words need no page: the server runs this file too (src/server/lessons/lesson.ts). Lessons only ever run inside lesson-frame.html,
   which has no origin, so nothing in one can reach the app; the check is about lessons that work, not about safety. */
(function () {
  "use strict";
  var W = window, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var arr = function (a) { return Array.isArray(a) ? a : []; }, n36 = 0;
  function newId() { return "b" + (Date.now() + n36++).toString(36).slice(-5) + Math.random().toString(36).slice(2, 5); }

  /* ================================================================ drawing */
  var BOX = { key: "Key idea", real: "Real world", warn: "Careful", analogy: "Think of it like\u2026", use: "Where it\u2019s used", "": "" };
  var SIZES = { xs: 1, sm: 1, md: 1, lg: 1 };
  /* what every block may also carry: style, class (added to its own), anchor (its id on the page) */
  function at(b, cls, more) { var c = [cls, b["class"]].filter(Boolean).join(" "); return (c ? ' class="' + esc(c) + '"' : "") + (b.anchor ? ' id="' + esc(b.anchor) + '"' : "") + (b.style ? ' style="' + esc(b.style) + '"' : "") + (more || "") + (b.id && DRAW.marks ? ' data-b="' + esc(b.id) + '"' : ""); }
  function cell(t, c) { if (typeof c !== "object" || !c) return "<" + t + ">" + (c == null ? "" : c) + "</" + t + ">"; return "<" + t + ["class", "style", "colspan", "rowspan"].map(function (k) { return c[k] ? " " + k + '="' + esc(c[k]) + '"' : ""; }).join("") + ">" + (c.text == null ? "" : c.text) + "</" + t + ">"; }
  function img(src, b, i) { return '<img src="' + esc(src) + '"' + (b.w ? ' width="' + esc(b.w) + '"' : "") + (b.h ? ' height="' + esc(b.h) + '"' : "") + (i ? " hidden" : "") + ' loading="lazy" alt="' + esc(b.alt || "") + '">'; }
  function refs(list) { return '<div class="refs">' + arr(list).map(function (r) { var g = r && r.kind === "general"; return '<span class="ref' + (g ? " g" : "") + '">' + (r && r.text != null ? r.text : r) + "</span>"; }).join("") + "</div>"; }
  var D = {
    paragraph: function (b) { return "<p" + at(b, b.look === "lede" ? "lede" : b.look === "small" ? "small muted" : "") + ">" + b.text + "</p>"; },
    heading: function (b) { var h = "h" + (b.level === 3 ? 3 : 4); return "<" + h + at(b) + ">" + b.text + "</" + h + ">"; },
    list: function (b) { var t = b.ordered ? "ol" : "ul"; return "<" + t + at(b) + ">" + arr(b.items).map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</" + t + ">"; },
    table: function (b) { return "<div" + at(b, "tbl") + "><table>" + (b.head ? "<thead><tr>" + arr(b.head).map(function (c) { return cell("th", c); }).join("") + "</tr></thead>" : "") + "<tbody>" + arr(b.rows).map(function (r) { return "<tr>" + arr(r).map(function (c) { return cell("td", c); }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"; },
    box: function (b) { return "<div" + at(b, "call" + (b.kind ? " " + b.kind : "")) + ">" + (b.label === "" ? "" : '<span class="tag">' + (b.label || BOX[b.kind] || "Note") + "</span>") + draw(b.blocks) + "</div>"; },
    recap: function (b) { return "<div" + at(b, "recap") + ">" + (b.title ? "<h3>" + b.title + "</h3>" : "") + draw(b.blocks) + "</div>"; },
    figure: function (b) { return "<figure" + at(b, "fig" + (SIZES[b.size] ? " " + b.size : "")) + '><span class="frame">' + img(b.image, b) + "</span>" + (b.caption || b.ref ? "<figcaption>" + (b.ref ? '<span class="ref">' + b.ref + "</span>" : "") + (b.caption || "") + "</figcaption>" : "") + "</figure>"; },
    /* pictures to flip through, one caption each */
    slides: function (b) { return "<figure" + at(b, "fig" + (SIZES[b.size] ? " " + b.size : ""), ' data-flip data-caps="' + esc(arr(b.images).map(function (x) { return x.caption || ""; }).join("||")) + '"') + '><span class="frame">' + arr(b.images).map(function (x, i) { return img(x.image, x, i); }).join("") + '</span><div class="flipnav"><button class="btn" type="button" data-d="-1" aria-label="Previous slide">\u2190</button><span></span><button class="btn" type="button" data-d="1" aria-label="Next slide">\u2192</button></div><figcaption>' + (b.ref ? '<span class="ref">' + b.ref + "</span>" : "") + '<span data-cap></span>' + (b.caption || "") + "</figcaption></figure>"; },
    formula: function (b) { return "<div" + at(b, "math") + ">" + (b.text != null ? b.text : "\\[" + esc(b.tex) + "\\]") + "</div>"; },
    code: function (b) { return "<pre" + at(b, b.look === "output" ? "out" : "code") + ">" + (b.html != null ? b.html : esc(b.text)) + "</pre>"; },
    refs: function (b) { return refs(b.items).replace('<div class="refs"', function (m) { return b.id && DRAW.marks ? m + ' data-b="' + esc(b.id) + '"' : m; }); },
    columns: function (b) { return "<div" + at(b, "grid2") + ">" + draw(b.blocks) + "</div>"; },
    group: function (b) { return "<div" + at(b) + ">" + draw(b.blocks) + "</div>"; },
    numbers: function (b) { return "<div" + at(b, "kpis") + ">" + arr(b.items).map(function (x) { return '<div class="kpi"><b>' + x.value + "</b><span>" + x.label + "</span></div>"; }).join("") + "</div>"; },
    demo: function (b) { return "<div" + at(b, "lab" + (b.look === "notebook" ? " nb" : "")) + '><div class="lab-head"><span class="tag">' + (b.label || "Try it") + "</span><h4>" + b.title + '</h4></div><div class="lab-body">' + (b.html || "") + "</div></div>"; },
    quiz: function (b) { return "<div" + at(b, "", ' data-xq="' + esc(b.quiz) + '"') + "></div>"; },
    exam: function (b) { return "<p" + at(b) + '><button class="btn primary" type="button" data-exam-open>' + (b.text || "Open the final exam") + "</button></p>"; },
    section: function (b) { return '<section class="sub"' + (b.anchor || b.id ? ' id="' + esc(b.anchor || b.id) + '"' : "") + (DRAW.marks && b.id ? ' data-b="' + esc(b.id) + '"' : "") + ">" + (b.title ? "<h3>" + b.title + "</h3>" : "") + draw(b.blocks) + "</section>"; },
    html: function (b) { return DRAW.marks && b.id ? String(b.html || "").replace(/^\s*<([a-z][a-z0-9]*)/i, function (m) { return m + ' data-b="' + esc(b.id) + '"'; }) : b.html || ""; }
  };
  var DRAW = { marks: false };
  function draw(list) { return arr(list).map(function (b) { return b && D[b.type] ? D[b.type](b) : ""; }).join("\n"); }
  function chapter(c) { return '<section class="chapter" id="' + esc(c.id) + '"' + (DRAW.marks ? ' data-c="' + esc(c.id) + '"' : "") + '><div class="chapter-head">' + (c.num ? '<span class="num">' + c.num + "</span>" : "") + "<h2>" + c.title + "</h2></div>" + (c.refs && c.refs.length ? refs(c.refs) : "") + draw(c.blocks) + "</section>"; }
  function head(L) { return '<header class="hero" id="start"' + (DRAW.marks ? ' data-c="start"' : "") + '><div class="slidebar"><span>' + (L.course || "") + "</span><span>" + (L.label || "") + "</span></div><h1>" + L.title + "</h1>" + draw(L.intro) + "</header>"; }
  var bare = function (h) { return String(h || "").replace(/<[^>]*>/g, "").trim(); }, unnum = function (h) { return bare(h).replace(/^\d+(\.\d+)*\s+/, ""); };
  function menu(L) {
    var out = '<li class="chap"><a href="#start">' + (L.startMenu || "Before we begin") + "</a></li>", num = 0;
    arr(L.chapters).forEach(function (c) {
      var kids = [], m = /(\d+)\s*$/.exec(bare(c.num)); num = m ? m[1] : "";
      (function walk(list) { arr(list).forEach(function (b) { if (!b) return; if (b.type === "section") { if (b.menu !== "") kids.push([b.anchor || b.id, b.menu || unnum(b.title)]); } else if (b.type === "heading" && b.anchor && b.menu !== "") kids.push([b.anchor, b.menu || unnum(b.text)]); }); })(c.blocks);
      out += '<li class="chap"><a href="#' + esc(c.id) + '">' + (c.menu || (num ? num + " \u00b7 " : "") + bare(c.title)) + "</a>" + (kids.length ? "<ol>" + kids.map(function (k) { return '<li><a href="#' + esc(k[0]) + '">' + k[1] + "</a></li>"; }).join("") + "</ol>" : "") + "</li>";
    });
    return out;
  }
  /* marks: every block says which one it is (data-b), so the page can be changed block by block */
  function render(L, marks) { DRAW.marks = !!marks; try { return { menu: menu(L), main: head(L) + arr(L.chapters).map(chapter).join("\n") }; } finally { DRAW.marks = false; } }
  function one(b, marks) { DRAW.marks = !!marks; try { return draw([b]); } finally { DRAW.marks = false; } }

  /* ================================================================ going through it */
  /* every block with the list it is in, its place there and its chapter */
  function each(L, fn) {
    var go = function (list, c) { for (var i = 0; i < arr(list).length; i++) { var b = list[i]; if (!b) continue; if (fn(b, list, i, c) === false) return false; if (b.blocks && go(b.blocks, c) === false) return false; } };
    if (go(L.intro, null) === false) return; for (var i = 0; i < arr(L.chapters).length; i++) if (go(L.chapters[i].blocks, L.chapters[i]) === false) return;
  }
  function find(L, id) { var r = null; each(L, function (b, list, i, c) { if (b.id === id) { r = { block: b, list: list, at: i, chapter: c }; return false; } }); return r; }
  function images(L) { var s = {}; each(L, function (b) { if (b.image) s[b.image] = 1; arr(b.images).forEach(function (x) { if (x.image) s[x.image] = 1; }); (String(b.html || "") + String(b.js || "")).replace(/image:[a-z0-9]{8,40}/gi, function (m) { s[m] = 1; return m; }); }); (String(L.code || "") + String(L.css || "") + JSON.stringify(L.quiz || "") + JSON.stringify(L.exam || "")).replace(/image:[a-z0-9]{8,40}/gi, function (m) { s[m] = 1; return m; }); return Object.keys(s); }
  /* the words of it, for search and for the list of notes: simple HTML, the same the rest of Studio reads */
  function words(L, max) {
    var out = [], n = 0; max = max || 60000;
    var put = function (t, h) { h = bare(h).replace(/\s+/g, " "); if (!h || n > max) return; n += h.length; out.push("<" + t + ">" + h + "</" + t + ">"); };
    var go = function (list) { arr(list).forEach(function (b) {
      if (!b) return; if (b.type === "section") put("h3", b.title); else if (b.type === "heading") put("h4", b.text); else if (b.type === "paragraph") put("p", b.text); else if (b.type === "recap") put("h4", b.title);
      else if (b.type === "list") arr(b.items).forEach(function (x) { put("p", x); }); else if (b.type === "table") [b.head].concat(arr(b.rows)).forEach(function (r) { put("p", arr(r).map(function (c) { return c && typeof c === "object" ? c.text : c; }).join(" \u00b7 ")); });
      else if (b.type === "figure") put("p", b.caption || b.alt); else if (b.type === "demo") put("p", b.title); else if (b.type === "html") put("p", b.html);
      else if (b.type === "numbers") put("p", arr(b.items).map(function (x) { return x.value + " " + x.label; }).join(", "));
      go(b.blocks);
    }); };
    go(L.intro); arr(L.chapters).forEach(function (c) { put("h2", c.title); go(c.blocks); }); return out.join("");
  }
  /* the slides a lesson says it came from, in words for one chapter */
  function chapterText(c) { return words({ chapters: [c] }, 40000).replace(/<\/(p|h\d)>/g, "\n").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"); }

  /* ================================================================ checking */
  var TYPES = {
    paragraph: ["text"], heading: ["text"], list: ["items[]"], table: ["rows[]"], box: ["blocks[]"], recap: ["blocks[]"], figure: ["image"], slides: ["images[]"], formula: [], code: [], refs: ["items[]"],
    columns: ["blocks[]"], group: ["blocks[]"], numbers: ["items[]"], demo: ["title"], quiz: ["quiz"], exam: [], section: ["blocks[]"], html: ["html"]
  };
  var Q = { mc: 1, ms: 1, tf: 1, match: 1, bucket: 1, order: 1, fill: 1, spot: 1, circuit: 1, tune: 1 };
  function question(q, where, bad) {
    var no = function (m) { bad.push(where + ": " + m); }, idx = function (v, n) { return Number.isInteger(v) && v >= 0 && v < n; };
    if (!q || !Q[q.t]) return no('t must be one of ' + Object.keys(Q).join(", ")); if (typeof q.q !== "string" || !q.q.trim()) no("q (the question) is missing"); if (q.why != null && typeof q.why !== "string") no("why must be text");
    if (q.t === "mc" || q.t === "ms") { if (!Array.isArray(q.o) || q.o.length < 2) return no("o needs at least two answers"); if (q.t === "mc" ? !idx(q.a, q.o.length) : !Array.isArray(q.a) || !q.a.length || !q.a.every(function (i) { return idx(i, q.o.length); })) no(q.t === "mc" ? "a must be the place of the right answer in o, from 0" : "a must be a list of places in o, from 0"); if (new Set(q.o.map(String)).size < q.o.length) no("two answers are the same"); }
    if (q.t === "tf" && (!arr(q.s).length || !arr(q.s).every(function (x) { return Array.isArray(x) && typeof x[1] === "boolean"; }))) no("s must be [[statement, true or false], …]");
    if (q.t === "match" && (arr(q.pairs).length < 2 || !q.pairs.every(function (x) { return Array.isArray(x) && x.length === 2; }))) no("pairs must be [[left, right], …], at least two");
    if (q.t === "bucket" && (arr(q.buckets).length < 2 || !arr(q.items).length || !q.items.every(function (x) { return Array.isArray(x) && idx(x[1], q.buckets.length); }))) no("needs buckets (names) and items [[text, place in buckets], …]");
    if (q.t === "order" && arr(q.items).length < 3) no("items needs at least three, in the right order");
    if (q.t === "fill" && !q.text && /\{0\}/.test(q.q || "")) { q.text = q.q; q.q = "Fill in the gaps."; } /* the sentence was put in the wrong place */
    if (q.t === "fill") { var n = (String(q.text || "").match(/\{\d+\}/g) || []).length; if (!n || arr(q.blanks).length !== n) no("text needs {0}, {1}, … and blanks one entry for each"); else q.blanks.forEach(function (b, i) { if (!b || (typeof b.num !== "number" && !arr(b.ans).length && !arr(b.opts).length)) no("blanks[" + i + "] needs num (with tol), ans (accepted answers) or opts (choices, with a)"); }); }
  }
  /* -> { errors, warnings }; also gives blocks and chapters an id where one is missing. has(name): whether a picture is there */
  function check(L, has) {
    var bad = [], soft = [], ids = {}, anchors = {}, n = 0;
    var no = function (m) { if (bad.length < 40) bad.push(m); };
    if (!L || typeof L !== "object" || Array.isArray(L)) return { errors: ["The lesson must be an object."], warnings: [] };
    if (typeof L.title !== "string" || !bare(L.title)) no("title is missing"); if (!Array.isArray(L.chapters)) no("chapters must be a list"); if (L.intro != null && !Array.isArray(L.intro)) no("intro must be a list of blocks");
    ["code", "css", "course", "label", "key"].forEach(function (k) { if (L[k] != null && typeof L[k] !== "string") no(k + " must be text"); });
    var js = function (s, where) { if (!s) return; try { new Function(s); } catch (e) { if (e && e.name === "SyntaxError") no(where + ": the JavaScript doesn't parse (" + e.message + ")"); } };
    var blocks = function (list, where, depth) {
      if (depth > 8) return no(where + ": blocks are nested too deep");
      arr(list).forEach(function (b, i) {
        var w = where + "[" + i + "]"; if (!b || typeof b !== "object") return no(w + " must be a block"); if (typeof b.text === "string") { if (!b.type) b.type = "paragraph"; else if ((b.type === "box" || b.type === "recap") && !b.blocks) { b.blocks = [{ type: "paragraph", text: b.text }]; delete b.text; } } if (++n > 6000) return n === 6001 ? no("too many blocks") : 0; if (!TYPES[b.type]) return no(w + ': there is no block type "' + b.type + '". Use ' + Object.keys(TYPES).join(", "));
        w += " (" + b.type + (b.id ? " " + b.id : "") + ")"; if (!b.id || ids[b.id]) b.id = newId(); ids[b.id] = 1; var a = b.anchor || (b.type === "section" ? b.id : ""); if (a) { if (anchors[a]) no(w + ": two parts of the lesson are called " + a); anchors[a] = 1; }
        TYPES[b.type].forEach(function (f) { var l = f.slice(-2) === "[]", k = l ? f.slice(0, -2) : f, v = b[k]; if (l ? !Array.isArray(v) : v == null || (typeof v !== "string" && typeof v !== "number")) no(w + ": " + k + (l ? " must be a list" : " is missing")); });
        if (b.type === "list" && !arr(b.items).every(function (x) { return typeof x === "string"; })) no(w + ": every item must be text"); if (b.type === "table" && !arr(b.rows).every(Array.isArray)) no(w + ": every row must be a list of cells");
        if (b.type === "formula" && b.tex == null && b.text == null) no(w + ": tex is missing"); if (b.type === "code" && b.text == null && b.html == null) no(w + ": text is missing");
        if (b.type === "quiz" && L.quiz && !L.quiz[b.quiz]) no(w + ': there is no quiz "' + b.quiz + '" in the lesson'); if (b.type === "exam" && !L.exam) no(w + ": the lesson has no exam");
        if (b.type === "demo") { js(b.js, w); if (!b.js && !b.html) no(w + ": a demo needs html, js or both"); }
        (b.type === "figure" ? [b] : arr(b.images)).forEach(function (x) { var p = /^image:([a-z0-9]{4,40})$/i.exec(x.image || ""); if (p && has && !has(p[1])) no(w + ": the picture " + x.image + " isn't in this lesson"); if (!x.alt) soft.push(w + ": describe the picture in alt"); });
        blocks(b.blocks, w + ".blocks", depth + 1);
      });
    };
    blocks(L.intro, "intro", 0);
    arr(L.chapters).forEach(function (c, i) { var w = "chapters[" + i + "]"; if (!c || typeof c !== "object") return no(w + " must be a chapter"); if (!c.id) c.id = "ch" + (i + 1); if (!/^[A-Za-z][\w-]{0,60}$/.test(c.id)) no(w + ": id can hold letters, digits and dashes"); if (anchors[c.id]) no(w + ": two parts of the lesson are called " + c.id); anchors[c.id] = 1; if (typeof c.title !== "string" || !bare(c.title)) no(w + ": title is missing"); if (!Array.isArray(c.blocks)) no(w + ": blocks must be a list"); blocks(c.blocks, w + ".blocks", 0); });
    js(L.code, "code");
    if (L.quiz != null) { if (typeof L.quiz !== "object" || Array.isArray(L.quiz)) no('quiz must be { "1": [questions], … }'); else Object.keys(L.quiz).forEach(function (k) { if (!Array.isArray(L.quiz[k]) || !L.quiz[k].length) return no("quiz " + k + " must be a list of questions"); L.quiz[k].forEach(function (q, i) { question(q, "quiz " + k + "[" + i + "]", bad); }); }); }
    if (L.exam != null) { if (typeof L.exam !== "object" || !Array.isArray(L.exam.sections)) no("exam needs sections: [{ name, ch, q: [questions] }]"); else L.exam.sections.forEach(function (s, i) { if (!s || !Array.isArray(s.q) || !s.q.length) return no("exam section " + (i + 1) + " needs q, a list of questions"); s.q.forEach(function (q, j) { question(q, "exam section " + (i + 1) + "[" + j + "]", bad); }); }); }
    return { errors: bad.slice(0, 40), warnings: soft.slice(0, 40) };
  }
  function blank(title) { return { format: "spacebar-lesson", v: 1, title: esc(title || "Untitled lesson"), course: "", label: "", intro: [{ type: "paragraph", id: newId(), look: "lede", text: "What this lesson is about." }], chapters: [{ id: "ch1", num: "Chapter 1", title: "First chapter", blocks: [{ type: "section", id: newId(), title: "1.1 First section", blocks: [{ type: "paragraph", id: newId(), text: "Start writing here." }] }] }], quiz: {} }; }

  W.LessonFormat = { v: 1, TYPES: TYPES, BOX: BOX, render: render, one: one, menu: menu, each: each, find: find, images: images, words: words, chapterText: chapterText, check: check, question: question, blank: blank, newId: newId, bare: bare, esc: esc };
})();
