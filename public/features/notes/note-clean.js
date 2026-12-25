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
  /* the pictures in a paste. Words win only when what came with them is a picture of those words (Word, Excel) */
  function pics(cd) {
    var f = [].slice.call(cd.files || []), h = cd.getData("text/html"), t = cd.getData("text/plain").trim(), m;
    if (!f.length) f = [].filter.call(cd.items || [], function (x) { return x.kind === "file"; }).map(function (x) { return x.getAsFile(); }).filter(Boolean); f = f.filter(function (x) { return /^image\//.test(x.type); });
    if (!f.length && (m = /^data:(image\/(?:png|jpe?g|gif|webp|avif));base64,([a-z0-9+\/=\s]+)$/i.exec(t))) { try { f = [new File([Uint8Array.from(atob(m[2].replace(/\s/g, "")), function (c) { return c.charCodeAt(0); })], "pasted." + m[1].split("/")[1], { type: m[1].toLowerCase() })]; } catch (e) {} return f; }
    if (f.length && h && !/<img[\s>]|v:imagedata/i.test(h)) { var d = new DOMParser().parseFromString(h, "text/html"); [].forEach.call(d.querySelectorAll("style,script,title"), function (x) { x.remove(); }); var w = d.body.textContent.trim(); if (w && !/^(https?|file):\S+$/i.test(w) && !f.some(function (x) { return x.name === w; })) return []; }
    return f;
  }
  /* own: content from this editor (keep its colours and alignment). Otherwise (paste, import, AI) drop colours. */
  /* a cropped picture remembers the whole one (a file on this device) and the part that is showing */
  function orig(from, to) {
    var o = from.getAttribute("data-orig"), k = from.getAttribute("data-crop"); if (!/^[a-z0-9]{4,40}$/i.test(o || "")) return;
    to.setAttribute("data-orig", o); if (/^(0|1|0?\.\d+)(,(0|1|0?\.\d+)){3}$/.test(k || "")) to.setAttribute("data-crop", k);
  }
  /* how a picture is shown: data-ra is its height for 100 of width when it was stretched, data-fx its filters */
  var RA = /^\d{1,4}(\.\d)?$/, FX = /^((br|ct|sa|se|gr|hu|bl|iv):-?\d{1,3})(;(br|ct|sa|se|gr|hu|bl|iv):-?\d{1,3}){0,7}$/;
  function shown(from, to) { var a = from.getAttribute("data-ra") || "", f = from.getAttribute("data-fx") || ""; if (RA.test(a) && +a >= 3 && +a <= 3000) to.setAttribute("data-ra", a); if (FX.test(f)) to.setAttribute("data-fx", f); }
  function fxCss(f) { var F = { br: ["brightness", "%"], ct: ["contrast", "%"], sa: ["saturate", "%"], se: ["sepia", "%"], gr: ["grayscale", "%"], hu: ["hue-rotate", "deg"], bl: ["blur", "px"], iv: ["invert", "%"] }; return FX.test(f || "") ? f.split(";").map(function (x) { var q = x.split(":"), k = F[q[0]]; return k[0] + "(" + (q[0] === "bl" ? +q[1] / 10 : +q[1]) + k[1] + ")"; }).join(" ") : ""; }
  function look(im, from) { from = from || im; var a = +from.getAttribute("data-ra") || 0; im.style.aspectRatio = a ? "100 / " + a : ""; im.style.objectFit = a ? "fill" : ""; im.style.filter = fxCss(from.getAttribute("data-fx")); if (!im.getAttribute("style")) im.removeAttribute("style"); return im; }
  /* a block that starts a new column */
  function br(from, to) { if (from.hasAttribute("data-br") && from.parentNode && from.parentNode.classList && from.parentNode.classList.contains("cols")) to.setAttribute("data-br", "1"); }
  function mathNode(tex, block, src) { var m = document.createElement("span"); m.className = "math"; m.setAttribute("data-tex", tex); if (block) m.setAttribute("data-block", "1"); if (src) m.setAttribute("data-src", src.slice(0, 2000)); m.textContent = tex; return m; }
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
      if (window.MathRead && !c.classList.contains("math")) { /* an equation from another site: read back into LaTeX */
        var eq = MathRead.fromNode(c); if (eq) { dst.appendChild(mathNode(eq.tex.slice(0, 4000), eq.block)); continue; }
      }
      if (DROP.test(tag)) continue;
      var t = MAP[tag], st = c.getAttribute("style") || "";
      if (!t) { walk(c, dst, own); continue; }
      /* Google Docs wraps a whole paste in <b style="font-weight:normal"> */
      if (t === "STRONG" && /font-weight\s*:\s*(normal|[1-5]00)\b/i.test(st)) { walk(c, dst, own); continue; }
      if (t === "DIV") {
        if (c.classList.contains("ai-sug")) continue; /* an AI suggestion nobody took yet */
        if (c.classList.contains("emb")) { /* a canvas or file block: only its own attributes, never content */
          var kd = c.getAttribute("data-kind"), eb = document.createElement("div"); eb.className = "emb";
          if (kd === "board" && /^[a-z0-9]{4,40}$/i.test(c.getAttribute("data-board") || "")) { eb.setAttribute("data-kind", "board"); eb.setAttribute("data-board", c.getAttribute("data-board")); var hh = parseInt(c.getAttribute("data-h"), 10); if (hh >= 200 && hh <= 2000) eb.setAttribute("data-h", hh); }
          else if (kd === "file" && /^[a-z0-9]{4,40}$/i.test(c.getAttribute("data-file") || "")) { eb.setAttribute("data-kind", "file"); eb.setAttribute("data-file", c.getAttribute("data-file")); var epw = parseInt(c.getAttribute("data-pw"), 10); if (epw >= 8 && epw <= 100) eb.setAttribute("data-pw", epw); var ewr = c.getAttribute("data-wrap"); if (ewr === "left" || ewr === "right") eb.setAttribute("data-wrap", ewr); var eal = c.getAttribute("data-al"); if (eal === "center" || eal === "right") eb.setAttribute("data-al", eal); var nm = c.getAttribute("data-name"); if (nm) eb.setAttribute("data-name", nm.slice(0, 200)); }
          else if (kd === "yt" && /^[\w-]{11}$/.test(c.getAttribute("data-id") || "")) { eb.setAttribute("data-kind", "yt"); eb.setAttribute("data-id", c.getAttribute("data-id")); var yt = parseInt(c.getAttribute("data-t"), 10); if (yt > 0 && yt < 1e6) eb.setAttribute("data-t", yt); }
          else if (kd === "diagram") { var ds = (c.getAttribute("data-src") || "").slice(0, 20000); if (!ds.trim()) continue; eb.setAttribute("data-kind", "diagram"); eb.setAttribute("data-src", ds); }
          else continue;
          if (kd === "file") { orig(c, eb); shown(c, eb); }
          br(c, eb); dst.appendChild(eb); continue;
        }
        if (c.classList.contains("pics")) { /* pictures side by side: nothing else goes in a row */
          var hold = document.createElement("div"), row = document.createElement("div"); walk(c, hold, own); row.className = "pics";
          [].forEach.call(hold.querySelectorAll("img,.emb"), function (x) { if (x.tagName === "IMG") { x.removeAttribute("data-pw"); x.removeAttribute("data-w"); x.style.width = ""; } x.removeAttribute("data-wrap"); x.removeAttribute("style"); row.appendChild(x); });
          var rpw = parseInt(c.getAttribute("data-pw"), 10); if (rpw >= 20 && rpw < 100) row.setAttribute("data-pw", rpw); br(c, row); if (row.firstChild) dst.appendChild(row); continue;
        }
        if (c.classList.contains("cols")) {
          var co = document.createElement("div"); co.className = "cols"; co.setAttribute("data-n", c.getAttribute("data-n") === "3" ? "3" : "2"); var ch0 = parseInt(c.getAttribute("data-h"), 10); if (ch0 >= 40 && ch0 <= 3000) co.setAttribute("data-h", ch0); if (c.getAttribute("data-line") === "off") co.setAttribute("data-line", "off"); walk(c, co, own); if (co.firstChild) dst.appendChild(co); continue;
        }
        if (c.classList.contains("callout")) {
          var cd = document.createElement("div"); cd.className = "callout"; var k = c.getAttribute("data-kind"); cd.setAttribute("data-kind", KINDS[k] ? k : "key"); br(c, cd);
          walk(c, cd, own); if (!cd.firstChild) cd.innerHTML = "<p><br></p>"; dst.appendChild(cd); continue;
        }
        var hasBlock = false; for (var g = c.firstElementChild; g; g = g.nextElementSibling) if (BLOCK.test(g.tagName.toUpperCase())) { hasBlock = true; break; }
        if (hasBlock) { walk(c, dst, own); continue; }
        t = "P";
      }
      if (t === "SPAN" && c.classList.contains("math")) { /* an equation: only its LaTeX is kept, it is drawn again when shown */
        var tex = (c.getAttribute("data-tex") || "").slice(0, 4000); if (!tex.trim()) continue;
        var mn = mathNode(tex, c.hasAttribute("data-block"), c.getAttribute("data-src")), ind = c.getAttribute("data-in"); if (/^[0-8]$/.test(ind || "") && c.hasAttribute("data-block")) mn.setAttribute("data-in", ind); dst.appendChild(mn); continue;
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
        var fz = own && parseInt(c.getAttribute("data-fs"), 10); if (fz >= 6 && fz <= 144) { add("span"); inner.setAttribute("data-fs", fz); inner.style.fontSize = fz + "px"; }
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
        shown(c, e); look(e); orig(c, e); dst.appendChild(e); continue;
      }
      br(c, e);
      if (t === "LI") { var ch = c.getAttribute("data-checked"); if (ch === "true" || ch === "false") e.setAttribute("data-checked", ch); }
      if (t === "UL" && c.classList.contains("checklist")) e.className = "checklist";
      if (t === "PRE") { var lg = c.getAttribute("data-lang"); if (/^(py|js|ts|html|css|json|sql|java|c|cpp|sh|php|go|rust|text)$/.test(lg || "")) e.setAttribute("data-lang", lg); }
      if (t === "OL") { var stt = parseInt(c.getAttribute("start"), 10); if (stt > 1 && stt < 10000) e.setAttribute("start", stt); }
      if (t === "TABLE") { var tc = c.getAttribute("data-cols"), tl = c.getAttribute("data-lines"); if (/^\d{1,3}(\.\d)?(,\d{1,3}(\.\d)?){0,39}$/.test(tc || "")) e.setAttribute("data-cols", tc); if (/^(none|rows|outer|bold)$/.test(tl || "")) e.setAttribute("data-lines", tl); }
      if (t === "TR") { var rh = parseInt(c.getAttribute("data-rh"), 10); if (rh >= 20 && rh <= 1200) { e.setAttribute("data-rh", rh); e.style.height = rh + "px"; } }
      if (t === "TD" || t === "TH") { var fl = c.getAttribute("data-fill"), va = c.getAttribute("data-va"); if (/^(grey|red|orange|yellow|green|teal|blue|purple|pink|acc)$/.test(fl || "")) e.setAttribute("data-fill", fl); if (va === "middle" || va === "bottom") e.setAttribute("data-va", va); }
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
  window.NoteClean = { pics: pics, noPic: "That picture can\u2019t be pasted. Right-click it and choose Copy image.", clean: clean, textOf: textOf, safeUrl: safeUrl, mathNode: mathNode, look: look, fxCss: fxCss };
})();
