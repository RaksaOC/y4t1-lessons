/* What a note may contain. Every bit of note HTML goes through clean() before it is shown: the editor, pastes, imports,
   AI answers, and notes other people shared (share.js), so a note can never carry a script. */
(function () {
  "use strict";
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
  function mathNode(tex, block) { var m = document.createElement("span"); m.className = "math"; m.setAttribute("data-tex", tex); if (block) m.setAttribute("data-block", "1"); m.textContent = tex; return m; }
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
        if (c.classList.contains("code-out")) continue; /* what a code block printed: shown, never saved */
        if (c.classList.contains("emb")) { /* a canvas or file block: only its own attributes, never content */
          var kd = c.getAttribute("data-kind"), eb = document.createElement("div"); eb.className = "emb";
          if (kd === "board" && /^[a-z0-9]{4,40}$/i.test(c.getAttribute("data-board") || "")) { eb.setAttribute("data-kind", "board"); eb.setAttribute("data-board", c.getAttribute("data-board")); var hh = parseInt(c.getAttribute("data-h"), 10); if (hh >= 200 && hh <= 2000) eb.setAttribute("data-h", hh); }
          else if (kd === "file" && /^[a-z0-9]{4,40}$/i.test(c.getAttribute("data-file") || "")) { eb.setAttribute("data-kind", "file"); eb.setAttribute("data-file", c.getAttribute("data-file")); var epw = parseInt(c.getAttribute("data-pw"), 10); if (epw >= 8 && epw <= 100) eb.setAttribute("data-pw", epw); var ewr = c.getAttribute("data-wrap"); if (ewr === "left" || ewr === "right") eb.setAttribute("data-wrap", ewr); var eal = c.getAttribute("data-al"); if (eal === "center" || eal === "right") eb.setAttribute("data-al", eal); var nm = c.getAttribute("data-name"); if (nm) eb.setAttribute("data-name", nm.slice(0, 200)); }
          else if (kd === "diagram") { var ds = (c.getAttribute("data-src") || "").slice(0, 20000); if (!ds.trim()) continue; eb.setAttribute("data-kind", "diagram"); eb.setAttribute("data-src", ds); }
          else continue;
          dst.appendChild(eb); continue;
        }
        if (c.classList.contains("callout")) {
          var cd = document.createElement("div"); cd.className = "callout"; var k = c.getAttribute("data-kind"); cd.setAttribute("data-kind", KINDS[k] ? k : "key");
          walk(c, cd, own); if (!cd.firstChild) cd.innerHTML = "<p><br></p>"; dst.appendChild(cd); continue;
        }
        var hasBlock = false; for (var g = c.firstElementChild; g; g = g.nextElementSibling) if (BLOCK.test(g.tagName.toUpperCase())) { hasBlock = true; break; }
        if (hasBlock) { walk(c, dst, own); continue; }
        t = "P";
      }
      if (t === "SPAN" && c.classList.contains("math")) { /* an equation: only its LaTeX is kept, it is drawn again when shown */
        var tex = (c.getAttribute("data-tex") || "").slice(0, 4000); if (!tex.trim()) continue;
        dst.appendChild(mathNode(tex, c.hasAttribute("data-block"))); continue;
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
        var dfv = own && c.getAttribute("data-font");
        if (dfv && /^[a-z0-9-]{1,40}$/i.test(dfv)) { add("span"); inner.setAttribute("data-font", dfv); }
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
        var pw = parseInt(c.getAttribute("data-pw"), 10); if (pw >= 8 && pw <= 100) { e.setAttribute("data-pw", pw); e.style.width = pw + "%"; e.removeAttribute("data-w"); }
        var wr = c.getAttribute("data-wrap"); if (wr === "left" || wr === "right") e.setAttribute("data-wrap", wr);
        dst.appendChild(e); continue;
      }
      if (t === "LI") { var ch = c.getAttribute("data-checked"); if (ch === "true" || ch === "false") e.setAttribute("data-checked", ch); }
      if (t === "UL" && c.classList.contains("checklist")) e.className = "checklist";
      if (t === "PRE") { var lg = c.getAttribute("data-lang"); if (/^(py|js|text)$/.test(lg || "")) e.setAttribute("data-lang", lg); }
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
  window.NoteClean = { clean: clean, textOf: textOf, safeUrl: safeUrl, mathNode: mathNode };
})();
