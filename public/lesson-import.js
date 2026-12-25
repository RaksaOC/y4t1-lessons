/* Reads an HTML page into a lesson (lesson-format.js). A page written like Spacebar's lessons (main, header.hero, section.chapter, section.sub, .call, .fig, .lab …)
   comes in whole: each part becomes a block only if drawing that block gives the same HTML back, and stays as it was (a block of type html) if not.
   Any other page is read by its headings, takes the look of Spacebar's lessons, and keeps its scripts.
   LessonImport.read(html, { get(url) -> Promise<text>, image(url) -> Promise<name> }) -> Promise<{ lesson, kept: how many blocks stayed html, blocks, missing: [urls] }> */
(function () {
  "use strict";
  var F = window.LessonFormat, all = function (r, s) { return [].slice.call(r.querySelectorAll(s)); };
  var KINDS = ["key", "real", "warn", "analogy", "use"], SZ = ["xs", "sm", "md", "lg"];
  var INLINE = /^(A|ABBR|B|BR|CODE|EM|I|KBD|MARK|S|SMALL|SPAN|STRONG|SUB|SUP|U|WBR)$/;
  /* one way to write some HTML, so two pieces can be compared: attributes in order, spaces between blocks gone */
  function canon(node) {
    var out = "";
    (function go(n, pre) {
      if (n.nodeType === 3) { out += pre ? n.nodeValue : n.nodeValue.replace(/\s+/g, " "); return; } if (n.nodeType !== 1) return;
      out += "<" + n.localName + [].map.call(n.attributes, function (a) { return a.name; }).sort().map(function (a) { var v = n.getAttribute(a); if (a === "class") v = v.trim().split(/\s+/).sort().join(" "); if (a === "loading" || a === "decoding" || (a === "class" && !v)) return ""; return " " + a + "=" + JSON.stringify(v); }).join("") + ">";
      [].forEach.call(n.childNodes, function (k) { go(k, pre || n.localName === "pre"); }); out += "</" + n.localName + ">";
    })(node, false);
    return out.replace(/> | </g, function (m) { return m.trim(); }).replace(/ +/g, " ").trim();
  }
  function parse(h) { var t = document.createElement("template"); t.innerHTML = h; return t.content; }
  /* a block with blocks in it is judged by its own shell: what is inside has been judged already */
  function same(b, el) { if (b.blocks) { var sh = el.cloneNode(false), f = el.firstElementChild; if (f && (b.type === "box" ? b.label : b.type === "section" || b.type === "recap" ? b.title : "")) sh.appendChild(f.cloneNode(true)); el = sh; b = Object.assign({}, b, { blocks: [] }); } var c = parse(F.one(b)), k = [].filter.call(c.childNodes, function (n) { return n.nodeType === 1 || (n.nodeType === 3 && n.nodeValue.trim()); }); return k.length === 1 && canon(k[0]) === canon(el); }
  var kids = function (el) { return [].filter.call(el.childNodes, function (n) { return n.nodeType === 1 || (n.nodeType === 3 && n.nodeValue.trim()); }); }, txt = function (el) { return el.innerHTML.trim(); };
  function common(b, el, own) { var c = (el.getAttribute("class") || "").split(/\s+/).filter(function (x) { return x && own.indexOf(x) < 0; }).join(" "); if (c) b["class"] = c; if (el.id) b.anchor = el.id; if (el.getAttribute("style")) b.style = el.getAttribute("style"); return b; }
  var cellOf = function (c) { var o = {}; ["class", "style", "colspan", "rowspan"].forEach(function (k) { if (c.getAttribute(k)) o[k] = c.getAttribute(k); }); if (!Object.keys(o).length) return txt(c); o.text = txt(c); return o; };
  function pic(i) { var o = { image: i.getAttribute("src"), alt: i.getAttribute("alt") || "" }; if (i.getAttribute("width")) o.w = +i.getAttribute("width"); if (i.getAttribute("height")) o.h = +i.getAttribute("height"); return o; }
  /* the block an element could be; null: it stays html */
  function guess(el, S) {
    var t = el.tagName, c = el.classList, h = function (x) { return c.contains(x); }, f;
    if (t === "P") { if (el.querySelector('a[href^="exam-"]')) { S.exam = 1; return { type: "exam", _ok: 1 }; } var look = h("lede") ? "lede" : h("small") && h("muted") ? "small" : ""; return common(look ? { type: "paragraph", look: look, text: txt(el) } : { type: "paragraph", text: txt(el) }, el, look === "lede" ? ["lede"] : look ? ["small", "muted"] : []); }
    if (t === "H3" || t === "H4") return common({ type: "heading", level: +t[1], text: txt(el) }, el, []);
    if (t === "UL" || t === "OL") return common(Object.assign({ type: "list" }, t === "OL" ? { ordered: true } : {}, { items: [].map.call(el.children, txt) }), el, []);
    if (t === "SECTION" && h("sub")) { f = el.firstElementChild; var s = { type: "section" }; if (el.id) s.anchor = el.id; var hd = f && f.tagName === "H3" && !f.attributes.length ? f : null; if (hd) s.title = txt(hd); s.blocks = list(el, S, hd ? [hd] : []); return s; }
    if (h("tbl")) { var tb = el.querySelector("table"), hr = tb && tb.tHead && tb.tHead.rows[0], bd = tb && tb.tBodies[0]; if (!bd) return null; var b = common({ type: "table" }, el, ["tbl"]); if (hr) b.head = [].map.call(hr.cells, cellOf); b.rows = [].map.call(bd.rows, function (r) { return [].map.call(r.cells, cellOf); }); return b; }
    if (t === "DIV" && h("call")) { var k = KINDS.filter(h)[0] || ""; f = el.firstElementChild; var tag = f && f.matches("span.tag") && !f.id && !f.getAttribute("style") ? f : null; return common({ type: "box", kind: k, label: tag ? txt(tag) : "", blocks: list(el, S, tag ? [tag] : []) }, el, ["call", k]); }
    if (t === "DIV" && h("recap")) { f = el.firstElementChild; var rh = f && f.tagName === "H3" && !f.attributes.length ? f : null; return common({ type: "recap", title: rh ? txt(rh) : "", blocks: list(el, S, rh ? [rh] : []) }, el, ["recap"]); }
    if (t === "FIGURE" && h("fig")) {
      var im = all(el, ".frame>img"), size = SZ.filter(h)[0] || "", cap = el.querySelector("figcaption"), rf = cap && cap.querySelector(":scope>.ref"), fb = common({}, el, ["fig", size]); if (!im.length) return null;
      if (size) fb.size = size; if (rf) fb.ref = txt(rf);
      if (el.hasAttribute("data-flip")) { var caps = (el.getAttribute("data-caps") || "").split("||"); fb.type = "slides"; fb.images = im.map(function (i, n) { return Object.assign(pic(i), { caption: caps[n] || "" }); }); if (cap && cap.querySelector("[data-cap]")) { var c3 = cap.cloneNode(true); [].forEach.call(c3.querySelectorAll(":scope>.ref,:scope>[data-cap]"), function (x) { x.remove(); }); if (txt(c3)) fb.caption = txt(c3); } fb._ok = !!el.querySelector(".flipnav"); return fb; }
      fb.type = "figure"; Object.assign(fb, pic(im[0])); if (cap) { var cc = cap.cloneNode(true), r2 = cc.querySelector(":scope>.ref"); if (r2) r2.remove(); var ct = txt(cc); if (ct) fb.caption = ct; } return fb;
    }
    if (t === "DIV" && h("math")) return common({ type: "formula", text: txt(el) }, el, ["math"]);
    if (t === "PRE" && (h("code") || h("out"))) { var o = h("out"); return common(Object.assign({ type: "code" }, o ? { look: "output" } : {}, el.children.length ? { html: el.innerHTML } : { text: el.textContent }), el, [o ? "out" : "code"]); }
    if (t === "DIV" && h("refs")) return { type: "refs", items: [].map.call(el.children, function (r) { return r.classList.contains("g") ? { text: txt(r), kind: "general" } : txt(r); }) };
    if (t === "DIV" && h("kpis") && el.children.length && !el.id) return common({ type: "numbers", items: [].map.call(el.children, function (x) { return { value: x.querySelector("b") ? txt(x.querySelector("b")) : "", label: x.querySelector("span") ? txt(x.querySelector("span")) : "" }; }) }, el, ["kpis"]);
    if (t === "DIV" && h("lab")) { var lh = el.querySelector(":scope>.lab-head"), lb = el.querySelector(":scope>.lab-body"), lt = lh && lh.querySelector(".tag"), h4 = lh && lh.querySelector("h4"); if (!lh || !lb || !h4) return null; var d = common({ type: "demo" }, el, ["lab", "nb"]); if (h("nb")) d.look = "notebook"; if (lt) d.label = txt(lt); d.title = txt(h4); d.html = lb.innerHTML.replace(/^\n/, "").replace(/\s+$/, ""); return d; }
    if (t === "DIV" && el.hasAttribute("data-xq")) return common({ type: "quiz", quiz: el.getAttribute("data-xq") }, el, []);
    if (t === "DIV" && h("grid2")) return common({ type: "columns", blocks: list(el, S, []) }, el, ["grid2"]);
    if (t === "DIV" && !el.className && !el.id && [].every.call(el.attributes, function (a) { return a.name === "style"; }) && el.children.length && ![].some.call(el.children, function (x) { return INLINE.test(x.tagName); })) return common({ type: "group", blocks: list(el, S, []) }, el, []);
    return null;
  }
  function list(el, S, skip) {
    var out = [], loose = null, flush = function () { if (loose && loose.html.trim()) { loose.html = loose.html.trim(); S.n++; S.kept++; out.push(loose); } loose = null; };
    [].forEach.call(el.childNodes, function (n) {
      if (skip.indexOf(n) >= 0 || n.nodeType === 8) return;
      if (n.nodeType === 3 || (n.nodeType === 1 && INLINE.test(n.tagName))) { if (n.nodeType === 3 && !n.nodeValue.trim() && !loose) return; loose = loose || { type: "html", id: F.newId(), html: "" }; loose.html += n.nodeType === 3 ? F.esc(n.nodeValue) : n.outerHTML; return; }
      if (n.nodeType !== 1) return; flush(); if (/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(n.tagName)) return;
      var was = [S.n, S.kept], b = guess(n, S); S.n = b ? S.n : was[0]; if (b) { b = Object.assign({ type: b.type, id: F.newId() }, b); var ok = b._ok || same(b, n); delete b._ok; if (!ok) { b = null; S.n = was[0]; S.kept = was[1]; } }
      if (!b) { b = { type: "html", id: F.newId(), html: n.outerHTML }; S.kept++; (S.why = S.why || []).push(n.tagName + "." + n.className); } S.n++; out.push(b);
    });
    flush(); return out;
  }

  /* ================================================================ its scripts */
  /* a script that is one big (function(){ … })() around everything is opened up, so its parts can be told apart */
  function unwrap(s) { var m = /^\s*(?:\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)*(?:"use strict";|'use strict';)?\s*\(function\s*\(\)\s*\{\s*\n([\s\S]*)\n\}\)\(\);?\s*$/.exec(s); return m && !/\n\}\)\(\);?\s*\n[^\s]/.test(m[1].slice(0, 400)) && (m[1].match(/^\(function/gm) || []).length > 1 ? m[1].replace(/^\s*['"]use strict['"];?/, "").replace(/^(const|let) /gm, "var ") : s; }
  var PAGE = /^\/\*[-= ]*\s*(Theme|TOC|theme switch|reading progress|Figures: tap|Phones and tablets|Course materials|figure zoom|zoom)/i;
  /* the pieces of a script: a function that runs once and only touches one demo belongs to that demo, the rest is shared */
  function pieces(src) {
    var L = unwrap(src).split("\n"), out = [], buf = [], head = "", i = 0;
    var push = function (p) { if (p.text.trim()) out.push(p); };
    while (i < L.length) {
      if (/^\(function\s*\w*\s*\(\)\s*\{/.test(L[i])) {
        while (buf.length && /^\s*$/.test(buf[buf.length - 1])) buf.pop(); if (buf.length && /^\/\*.*\*\/\s*$/.test(buf[buf.length - 1])) head = buf.pop(); push({ text: buf.join("\n") }); buf = [];
        var a = i; if (!/\}\)\(\);?\s*$/.test(L[i])) while (++i < L.length && !/^\}\)\(\);?/.test(L[i])); var body = L.slice(a, i + 1).join("\n"); out.push({ head: head, once: true, text: body.replace(/^\(function\s*\w*\s*\(\)\s*\{\n?/, "").replace(/\n?\}\)\(\);?\s*(\/\/.*)?$/, ""), whole: body }); head = ""; i++;
      } else buf.push(L[i++]);
    }
    push({ text: buf.join("\n") }); return out;
  }
  function fns(q) { return JSON.parse(JSON.stringify(q, function (k, v) { return typeof v === "function" ? { $fn: v.toString() } : v; })); }
  function bankOf(src) { var w = {}; new Function("window", src)(w); return w.QUIZ_BANK || null; }

  function read(html, o) {
    o = o || {}; var doc = new DOMParser().parseFromString(html, "text/html"), S = { n: 0, kept: 0 }, missing = [], main = doc.querySelector("main") || doc.body, ours = !!main.querySelector("section.chapter .chapter-head");
    all(doc, 'meta,base,noscript').forEach(function (x) { x.remove(); });
    /* its scripts, in the order they run: taken before the text is moved about */
    var run = all(doc, "script").filter(function (s) { return !s.type || /javascript|^module$/.test(s.type); });
    var L = { format: "spacebar-lesson", v: 1, title: "", course: "", label: "", intro: [], chapters: [], quiz: {} };
    if (ours) {
      var hero = main.querySelector("header.hero"), bar = hero && hero.querySelector(".slidebar"), h1 = main.querySelector("h1"); L.title = h1 ? txt(h1) : F.esc(doc.title);
      if (bar) { var sp = bar.querySelectorAll("span"); L.course = sp[0] ? txt(sp[0]) : ""; L.label = sp[1] ? txt(sp[1]) : ""; } if (hero) L.intro = list(hero, S, [bar, h1]);
      all(main, ":scope>section.chapter").forEach(function (c) { var hd = c.querySelector(":scope>.chapter-head"), h3 = hd ? null : c.querySelector(":scope>h3"), num = hd && hd.querySelector(".num"), h2 = hd && hd.querySelector("h2"), rf = hd && hd.nextElementSibling; rf = rf && rf.matches(".refs") ? rf : null; L.chapters.push(Object.assign({ id: c.id, num: num ? txt(num) : "", title: h2 ? txt(h2) : h3 ? txt(h3) : c.id }, rf ? { refs: guess(rf, S).items } : {}, { blocks: list(c, S, [hd, rf, h3]) })); });
      /* names in the contents list that aren't simply the heading */
      var menu = {}; all(doc, "#toc-nav a[href^='#']").forEach(function (a) { menu[a.getAttribute("href").slice(1)] = txt(a); }); if (Object.keys(menu).length) {
        if (menu.start) L.startMenu = menu.start; var plain = parse(F.menu(L)), auto = {}; all(plain, "a").forEach(function (a) { auto[a.getAttribute("href").slice(1)] = txt(a); });
        L.chapters.forEach(function (c) { if (menu[c.id] && menu[c.id] !== auto[c.id]) c.menu = menu[c.id]; }); F.each(L, function (b) { var k = b.anchor; if (!k || (b.type !== "section" && b.type !== "heading")) return; if (menu[k] == null) b.menu = ""; else if (menu[k] !== auto[k]) b.menu = menu[k]; });
      }
      var css = all(doc, "style").map(function (s) { return s.textContent; }).join("\n");
      L._css = css;
    } else { run.forEach(function (x) { x.remove(); }); generic(main, L, S, doc); }
    if (S.exam) S.exam = 1;

    return run.reduce(function (p, s) {
      return p.then(function (acc) { var u = s.getAttribute("src"); if (!u) { acc.push({ text: s.textContent }); return acc; } if (o.known && o.known(u)) return acc; if (!o.get) { missing.push(u); return acc; } return o.get(u).then(function (t) { acc.push({ url: u, text: t }); return acc; }, function () { missing.push(u); return acc; }); });
    }, Promise.resolve([])).then(function (scripts) {
      var demos = []; F.each(L, function (b) { if (b.type === "demo") { var ids = {}; all(parse(b.html || ""), "[id]").forEach(function (x) { ids[x.id] = 1; }); if (b.anchor) ids[b.anchor] = 1; demos.push({ b: b, ids: ids }); } });
      var share = [];
      scripts.forEach(function (s) {
        if (/QUIZ_BANK\s*=/.test(s.text)) { var B = bankOf(s.text); if (B) { if (B.chapters) Object.keys(B.chapters).forEach(function (k) { L.quiz[k] = fns(B.chapters[k]); }); if (B.exam) L.exam = fns(B.exam); } return; }
        if (/window\.MathJax\s*=|getItem\(["']qc-theme/.test(s.text) && s.text.length < 1500) return; /* the page's own set-up */
        pieces(s.text).forEach(function (p) {
          if (p.once && (PAGE.test(p.head || "") || /toc-nav|theme-btn|theme-lbl|data-flip|data-dl/.test(p.whole))) return;
          if (!p.once) { share.push(p.text.trim()); return; }
          var lits = {}; p.text.replace(/["'`]#?([A-Za-z][\w-]*)["'`]/g, function (_, k) { lits[k] = 1; return _; }); p.text.replace(/["'`][^"'`\n]*#([A-Za-z][\w-]*)/g, function (_, k) { lits[k] = 1; return _; });
          var hit = demos.filter(function (d) { return Object.keys(lits).some(function (k) { return d.ids[k]; }); });
          if (hit.length === 1) { var b = hit[0].b; b.js = (b.js ? b.js + "\n\n" : "") + p.text.replace(/^\n+|\s+$/g, ""); } else share.push((p.head ? p.head + "\n" : "") + p.whole);
        });
      });
      var code = share.filter(Boolean).join("\n\n"); if (code) L.code = code;
      /* pictures: each gets the name it has in Spacebar */
      var urls = {}; F.each(L, function (b) { if (b.image) urls[b.image] = 1; (b.images || []).forEach(function (x) { urls[x.image] = 1; }); if (b.html) all(parse(b.html), "img[src]").forEach(function (i) { urls[i.getAttribute("src")] = 1; }); if (b.js) (b.js.match(/["'][^"'\s]+\.(webp|png|jpe?g|gif|svg)["']/g) || []).forEach(function (x) { urls[x.slice(1, -1)] = 1; }); });
      var names = Object.keys(urls).filter(function (u) { return u && !/^image:/.test(u); }); if (!o.image) return {};
      return names.reduce(function (p, u) { return p.then(function (m) { return o.image(u).then(function (n) { if (n) m[u] = "image:" + n; else missing.push(u); return m; }, function () { missing.push(u); return m; }); }); }, Promise.resolve({}));
    }).then(function (map) {
      var swap = function (s) { Object.keys(map).forEach(function (u) { s = s.split('"' + u + '"').join('"' + map[u] + '"').split("'" + u + "'").join("'" + map[u] + "'"); }); return s; };
      F.each(L, function (b) { if (map[b.image]) b.image = map[b.image]; (b.images || []).forEach(function (x) { if (map[x.image]) x.image = map[x.image]; }); if (b.html) b.html = swap(b.html); if (b.js) b.js = swap(b.js); if (b.code) b.code = swap(b.code); }); if (L.code) L.code = swap(L.code);
      var css = L._css || ""; delete L._css; if (!Object.keys(L.quiz).length) delete L.quiz; if (!L.exam) F.each(L, function (b, at, i) { if (b.type === "exam") at[i] = { type: "paragraph", id: b.id, text: "The final exam isn\u2019t in this lesson." }; }); if (!L.quiz) F.each(L, function (b, at, i) { if (b.type === "quiz") at.splice(i, 1); });
      return { lesson: L, css: css, blocks: S.n, kept: S.kept, why: S.why || [], missing: missing };
    });
  }
  /* any other page: h1 is the title, each h2 a chapter, each h3 a section */
  function generic(main, L, S, doc) {
    all(main, "nav,style,link").forEach(function (x) { x.remove(); }); var h1 = main.querySelector("h1"), one = h1 ? main.querySelectorAll("h1").length === 1 : true; L.title = h1 && one ? h1.innerHTML.trim() : F.esc(doc.title || "Untitled lesson"); if (h1 && one) h1.remove();
    var top = one ? "H2" : "H1", sub = one ? "H3" : "H2", flat = []; /* wrappers around headings are opened, everything else stays whole */
    (function go(el) { [].forEach.call(el.childNodes, function (n) { if (n.nodeType === 1 && !/^H[1-6]$/.test(n.tagName) && n.querySelector(top + "," + sub)) go(n); else flat.push(n); }); })(main);
    var ch = null, sec = null, holder = doc.createElement("div"), k = 0, m = 0, target = L.intro, flush = function () { var b = list(holder, S, []); b.forEach(function (x) { target.push(x); }); holder = doc.createElement("div"); };
    flat.forEach(function (n) {
      if (n.nodeType === 1 && n.tagName === top) { flush(); k++; m = 0; ch = { id: "ch" + k, num: "Chapter " + k, title: n.innerHTML.trim(), blocks: [] }; L.chapters.push(ch); target = ch.blocks; }
      else if (n.nodeType === 1 && n.tagName === sub && ch) { flush(); m++; var t = n.innerHTML.trim(); sec = { type: "section", id: F.newId(), title: /^\d/.test(F.bare(t)) ? t : k + "." + m + " " + t, blocks: [] }; ch.blocks.push(sec); target = sec.blocks; }
      else { if (n.nodeType === 1) { if (n.tagName === "TABLE") { var w = doc.createElement("div"); w.className = "tbl"; n.removeAttribute("class"); n.removeAttribute("border"); if (n.rows[0] && !n.tHead && n.rows[0].querySelector("th")) { var th = n.createTHead(); th.appendChild(n.rows[0]); } w.appendChild(n); n = w; } else if (n.tagName === "PRE") { n.className = "code"; var co = n.querySelector("code"); if (co) n.textContent = co.textContent; } else if (n.tagName === "BLOCKQUOTE") { var q = doc.createElement("div"); q.className = "call key"; q.innerHTML = '<span class="tag">Note</span>' + n.innerHTML; n = q; } else if (n.tagName === "IMG" || (n.tagName === "FIGURE" && n.querySelector("img"))) { var i = n.tagName === "IMG" ? n : n.querySelector("img"), c = n.querySelector && n.querySelector("figcaption"), fg = doc.createElement("figure"); fg.className = "fig md"; fg.innerHTML = '<span class="frame"></span>' + (c ? "<figcaption>" + c.innerHTML + "</figcaption>" : ""); ["class", "style", "id", "srcset", "sizes"].forEach(function (a) { i.removeAttribute(a); }); fg.firstChild.appendChild(i); n = fg; } else if (/^(P|UL|OL|H4)$/.test(n.tagName)) { n.removeAttribute("class"); n.removeAttribute("style"); } } holder.appendChild(n.cloneNode ? n : n); }
    });
    flush(); if (!L.chapters.length) { L.chapters.push({ id: "ch1", num: "Chapter 1", title: L.title, blocks: L.intro }); L.intro = []; }
  }
  window.LessonImport = { read: read, canon: canon };
})();
