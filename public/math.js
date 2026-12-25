/* Equations in notes.
   - HubMath.drawAll(root): draws every <span class="math" data-tex="…"> (KaTeX, loaded the first time one is needed).
   - HubMath.edit({ tex, block, onDone(tex, block), onDelete }): the equation box. What you type looks like maths at once
     (type / for a fraction, ^ for a power, sqrt, pi, int…), and the keyboard under it is laid out like a calculator.
   - HubMath.fromAi / toAi: \( \) and \[ \] in AI text <-> equations in the note. */
(function () {
  "use strict";
  var base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var K = null, kP = null, mP = null;
  function css(href) { if (document.querySelector('link[href="' + href + '"]')) return; var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  function load() { if (!kP) { css(base + "viewers/katex/katex.min.css"); kP = import(base + "viewers/katex.js").then(function (m) { K = m; return m; }); kP.catch(function () { kP = null; }); } return kP; }

  /* ---------- drawing ---------- */
  function draw(m) {
    var tex = m.getAttribute("data-tex") || "", block = m.hasAttribute("data-block"), key = (block ? "1" : "0") + tex;
    if (m.classList.contains("smart-on")) return; /* its words are being typed (smart-eq.js) */
    if (m._drawn === key && m.querySelector(".katex,.katex-error")) return;
    m.contentEditable = "false"; m.setAttribute("role", "math"); m.setAttribute("aria-label", tex);
    if (!K) { load().then(function () { draw(m); }, function () {}); return; }
    m._drawn = key; m.innerHTML = K.html(tex, block);
  }
  /* the caret needs some text on both sides of an equation to stand on */
  function pad(m) {
    if (m.hasAttribute("data-block") || !m.parentNode) return;
    if (!m.nextSibling || m.nextSibling.nodeType !== 3) m.after(document.createTextNode("\u200b"));
    if (!m.previousSibling || m.previousSibling.nodeType !== 3) m.before(document.createTextNode("\u200b"));
  }
  function drawAll(root, editable) { [].forEach.call(root.querySelectorAll(".math"), function (m) { draw(m); if (editable) pad(m); }); }
  /* An equation as drawing steps, for the canvas: KaTeX lays it out off screen, big, and every letter, line and curve is written down with its
     place. pic(tex, then) gives { ok, bad, w, h, em, ready }; not there yet: then() is called when it is. paint() draws it, sharp at any size. */
  var PIC = {}, BIG = 160, pen = document.createElement("canvas").getContext("2d");
  function sheet() { var l = document.querySelector('link[href="' + base + 'viewers/katex/katex.min.css"]'); return !l || l.sheet ? Promise.resolve() : new Promise(function (ok) { l.addEventListener("load", ok, { once: true }); l.addEventListener("error", ok, { once: true }); }); }
  function pic(tex, then) {
    var e = PIC[tex];
    if (!e) {
      e = PIC[tex] = { on: [] };
      e.ready = load().then(sheet).then(function () { return steps(tex); }).then(function (r) { Object.assign(e, r); e.ok = true; }, function () { e.bad = true; if (!kP) delete PIC[tex]; }).then(function () { e.on.forEach(function (f) { f(); }); e.on = []; });
    }
    if (!e.ok && !e.bad && then && e.on.indexOf(then) < 0) e.on.push(then); return e;
  }
  async function steps(tex) {
    var host = document.createElement("div"), ops = []; host.setAttribute("aria-hidden", "true"); host.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;width:max-content;white-space:nowrap;line-height:1.2;letter-spacing:0;color:rgb(1,2,3);font-size:" + BIG + "px";
    host.innerHTML = K.html(tex, true); [].forEach.call(host.querySelectorAll(".katex-html > .katex-tag"), function (t) { t.style.cssText += ";position:static;margin-left:2em"; }); document.body.appendChild(host);
    try {
      var words = [], tw = document.createTreeWalker(host, 4), fontOf = function (c) { return c.fontStyle + " " + c.fontWeight + " " + c.fontSize + " " + c.fontFamily; };
      while (tw.nextNode()) if (tw.currentNode.nodeValue.replace(/[\u200b\u2060\ufeff]/g, "").trim()) words.push(tw.currentNode);
      await Promise.all(words.map(function (n) { return document.fonts.load(fontOf(getComputedStyle(n.parentNode)), n.nodeValue).catch(function () {}); }));
      /* a base is as wide as its part of the equation, and its strut as tall */
      var B = [].slice.call(host.querySelectorAll(".katex-html > .katex-base,.katex-html > .katex-tag")).map(function (x) { var r = x.getBoundingClientRect(), t = x.querySelector(".katex-strut"), q = t ? t.getBoundingClientRect() : r; return { left: r.left, right: r.right, top: q.top, bottom: q.bottom }; }); if (!B.length) B = [host.getBoundingClientRect()];
      var P = BIG * 0.08, X = Math.min.apply(null, B.map(function (r) { return r.left; })) - P, Y = Math.min.apply(null, B.map(function (r) { return r.top; })) - P, W = Math.max.apply(null, B.map(function (r) { return r.right; })) + P - X, H = Math.max.apply(null, B.map(function (r) { return r.bottom; })) + P - Y;
      var col = function (c) { return c === "rgb(1, 2, 3)" ? "" : c; }, clear = function (c) { return c === "transparent" || /^rgba\(.*, 0\)$/.test(c); }, box = function (r, c) { if (r[2] > 0 && r[3] > 0 && !clear(c)) ops.push({ r: [r[0] - X, r[1] - Y, r[2], r[3]], c: col(c) }); };
      var walk = function (n, clip) {
        if (n.nodeType === 3) {
          var s = n.nodeValue.replace(/[\u200b\u2060\ufeff]/g, ""); if (!s.trim()) return; var c = getComputedStyle(n.parentNode), g = document.createRange(); if (clear(c.color)) return; g.selectNodeContents(n); var q = g.getBoundingClientRect();
          pen.font = fontOf(c); var m = pen.measureText("x"), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent; ops.push({ t: s, f: pen.font, x: q.left - X, y: q.top + (q.height - up - dn) / 2 + up - Y, c: col(c.color) }); return;
        }
        if (n.nodeType !== 1) return; var r = n.getBoundingClientRect(), cs = getComputedStyle(n);
        if (n.tagName.toLowerCase() === "svg") {
          var vb = n.viewBox.baseVal, cl = { l: Math.max(r.left, clip.l), t: Math.max(r.top, clip.t), r: Math.min(r.right, clip.r), b: Math.min(r.bottom, clip.b) }, has = vb && vb.width > 0, sx = has ? r.width / vb.width : 1, sy = has ? r.height / vb.height : 1, ar = n.getAttribute("preserveAspectRatio") || "xMidYMid meet", ox = r.left, oy = r.top;
          if (has && !/none/.test(ar)) { var k = /slice/.test(ar) ? Math.max(sx, sy) : Math.min(sx, sy); sx = sy = k; ox += (r.width - vb.width * k) * (/xMin/.test(ar) ? 0 : /xMax/.test(ar) ? 1 : 0.5); oy += (r.height - vb.height * k) * (/YMin/.test(ar) ? 0 : /YMax/.test(ar) ? 1 : 0.5); }
          [].forEach.call(n.querySelectorAll("path,line"), function (p) {
            var o = { k: [cl.l - X, cl.t - Y, cl.r - cl.l, cl.b - cl.t], c: col(cs.color) };
            if (p.tagName === "path") { o.p = new Path2D(p.getAttribute("d")); o.m = [sx, sy, ox - (has ? vb.x * sx : 0) - X, oy - (has ? vb.y * sy : 0) - Y]; } else o.l = [p.x1.baseVal.value + r.left - X, p.y1.baseVal.value + r.top - Y, p.x2.baseVal.value + r.left - X, p.y2.baseVal.value + r.top - Y, parseFloat(getComputedStyle(p).strokeWidth) || 2];
            ops.push(o);
          }); return;
        }
        if (n.classList.contains("katex-mathml")) return; if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clip = { l: cs.overflowX === "visible" ? clip.l : Math.max(clip.l, r.left), t: cs.overflowY === "visible" ? clip.t : Math.max(clip.t, r.top), r: cs.overflowX === "visible" ? clip.r : Math.min(clip.r, r.right), b: cs.overflowY === "visible" ? clip.b : Math.min(clip.b, r.bottom) };
        box([r.left, r.top, r.width, r.height], cs.backgroundColor); var bw = function (q) { return cs["border" + q + "Style"] === "none" ? 0 : parseFloat(cs["border" + q + "Width"]) || 0; }, T = bw("Top"), R = bw("Right"), D = bw("Bottom"), L = bw("Left");
        if (T) box([r.left, r.top, r.width, T], cs.borderTopColor); if (D) box([r.left, r.bottom - D, r.width, D], cs.borderBottomColor); if (L) box([r.left, r.top, L, r.height], cs.borderLeftColor); if (R) box([r.right - R, r.top, R, r.height], cs.borderRightColor);
        [].forEach.call(n.childNodes, function (x) { walk(x, clip); });
      };
      walk(host, { l: -1e6, t: -1e6, r: 1e6, b: 1e6 }); return { ops: ops, w: W, h: H, em: BIG };
    } finally { host.remove(); }
  }
  function paint(c, e, x, y, k, color) {
    c.save(); c.translate(x, y); c.scale(k, k); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.setLineDash([]);
    e.ops.forEach(function (o) {
      c.fillStyle = c.strokeStyle = o.c || color; if (o.r) return c.fillRect(o.r[0], o.r[1], o.r[2], o.r[3]); if (o.t) { c.font = o.f; return c.fillText(o.t, o.x, o.y); }
      c.save(); c.beginPath(); c.rect(o.k[0], o.k[1], o.k[2], o.k[3]); c.clip(); if (o.p) { c.translate(o.m[2], o.m[3]); c.scale(o.m[0], o.m[1]); c.fill(o.p); } else { c.lineWidth = o.l[4]; c.beginPath(); c.moveTo(o.l[0], o.l[1]); c.lineTo(o.l[2], o.l[3]); c.stroke(); } c.restore();
    }); c.restore();
  }
  /* back to the plain span that is saved */
  function undraw(root) {
    [].forEach.call(root.querySelectorAll(".math"), function (m) {
      ["contenteditable", "role", "aria-label", "style", "title"].forEach(function (a) { m.removeAttribute(a); });
      m.className = "math"; m.textContent = m.getAttribute("data-tex") || "";
    });
  }

  /* ---------- AI text ---------- */
  function decode(s) { var t = document.createElement("textarea"); t.innerHTML = s.replace(/<\/?(em|i|strong|b)>/gi, ""); return t.value.trim(); }
  function span(tex, block) { return '<span class="math" data-tex="' + esc(tex) + '"' + (block ? ' data-block="1"' : "") + ">" + esc(tex) + "</span>"; }
  function fromAi(html) {
    return String(html).split(/(<pre[\s\S]*?(?:<\/pre>|$)|<code[\s\S]*?(?:<\/code>|$))/i).map(function (part, i) {
      if (i % 2) return part;
      return part.replace(/\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g, function (m, a, b) { var t = decode(a || b); return t ? span(t, true) : m; })
        .replace(/\\\(([\s\S]+?)\\\)/g, function (m, a) { var t = decode(a); return t ? span(t) : m; })
        .replace(/\$([^$\n<>]{1,240}?)\$/g, function (m, a) { return /[\\^_=]/.test(a) ? span(decode(a)) : m; });
    }).join("");
  }
  function toAi(html) {
    if (html.indexOf('class="math"') < 0) return html;
    var d = document.createElement("div"); d.innerHTML = html;
    [].forEach.call(d.querySelectorAll(".math"), function (m) { var b = m.hasAttribute("data-block"), t = m.getAttribute("data-tex") || ""; m.replaceWith(b ? "\\[" + t + "\\]" : "\\(" + t + "\\)"); });
    return d.innerHTML;
  }

  /* ---------- the keyboard ---------- */
  /* each key: [what it shows (LaTeX, or "t:" plain text), what it types, its name]. #@ takes what's left of the caret, #0 the selection, #? is a box to fill */
  var B = "\\square", NUM = function (n) { return [n, n, n, "n"]; }, OP = function (l, i, n) { return [l, i, n, "o"]; };
  var TABS = [
    ["Basic", [
      ["x", "x", "x"], ["y", "y", "y"], [B + "^2", "#@^{2}", "Squared"], [B + "^{" + B + "}", "#@^{#?}", "Power"], NUM("7"), NUM("8"), NUM("9"), OP("\\div", "\\div ", "Divide"),
      ["\\frac{" + B + "}{" + B + "}", "\\frac{#@}{#?}", "Fraction"], ["\\sqrt{" + B + "}", "\\sqrt{#0}", "Square root"], ["\\sqrt[" + B + "]{" + B + "}", "\\sqrt[#?]{#0}", "Any root"], ["|" + B + "|", "\\left|#0\\right|", "Absolute value"], NUM("4"), NUM("5"), NUM("6"), OP("\\times", "\\times ", "Times"),
      ["\\pi", "\\pi ", "Pi"], ["e", "e", "e"], [B + "_{" + B + "}", "#@_{#?}", "Subscript"], ["\\pm", "\\pm ", "Plus or minus"], NUM("1"), NUM("2"), NUM("3"), OP("-", "-", "Minus"),
      ["a", "a", "a"], ["b", "b", "b"], ["\\infty", "\\infty ", "Infinity"], ["\\%", "\\%", "Percent"], NUM("0"), NUM("."), OP("=", "=", "Equals"), OP("+", "+", "Plus")]],
    ["f(x)", [
      ["f(x)", "f\\left(x\\right)", "f of x"], ["\\sin", "\\sin\\left(#0\\right)", "Sine"], ["\\cos", "\\cos\\left(#0\\right)", "Cosine"], ["\\tan", "\\tan\\left(#0\\right)", "Tangent"], ["\\sin^{-1}", "\\sin^{-1}\\left(#0\\right)", "Inverse sine"], ["\\cos^{-1}", "\\cos^{-1}\\left(#0\\right)", "Inverse cosine"], ["\\tan^{-1}", "\\tan^{-1}\\left(#0\\right)", "Inverse tangent"], [B + "^\\circ", "#@^{\\circ}", "Degrees"],
      ["\\ln", "\\ln\\left(#0\\right)", "Natural log"], ["\\log", "\\log\\left(#0\\right)", "Log"], ["\\log_{" + B + "}", "\\log_{#?}\\left(#0\\right)", "Log with a base"], ["e^{" + B + "}", "e^{#?}", "e to a power"], ["10^{" + B + "}", "10^{#?}", "10 to a power"], [B + "!", "#@!", "Factorial"], ["\\binom{n}{k}", "\\binom{#?}{#?}", "n choose k"], [B + "^{-1}", "#@^{-1}", "Inverse"],
      ["\\sinh", "\\sinh\\left(#0\\right)", "Hyperbolic sine"], ["\\cosh", "\\cosh\\left(#0\\right)", "Hyperbolic cosine"], ["\\tanh", "\\tanh\\left(#0\\right)", "Hyperbolic tangent"], ["\\max", "\\max\\left(#0\\right)", "Max"], ["\\min", "\\min\\left(#0\\right)", "Min"], ["\\lfloor " + B + "\\rfloor", "\\lfloor#0\\rfloor", "Floor"], ["\\lceil " + B + "\\rceil", "\\lceil#0\\rceil", "Ceiling"], ["\\gcd", "\\gcd\\left(#0\\right)", "Greatest common divisor"],
      ["z", "z", "z"], ["n", "n", "n"], ["t", "t", "t"], ["i", "i", "i"], ["\\theta", "\\theta ", "Theta"], [",", ",", "Comma"], [":", ":", "Colon"], ["\\text{abc}", "\\text{#?}", "Words"]]],
    ["\u2211 \u222b", [
      ["\\int", "\\int #0\\,dx", "Integral"], ["\\int_{" + B + "}^{" + B + "}", "\\int_{#?}^{#?}#0\\,dx", "Integral from a to b"], ["\\iint", "\\iint ", "Double integral"], ["\\oint", "\\oint ", "Closed integral"], ["\\frac{d}{dx}", "\\frac{d}{dx}#0", "Derivative"], ["\\frac{dy}{dx}", "\\frac{dy}{dx}", "dy by dx"], ["\\frac{\\partial}{\\partial x}", "\\frac{\\partial #0}{\\partial x}", "Partial derivative"], ["f'", "#@'", "Prime"],
      ["\\sum", "\\sum #0", "Sum"], ["\\sum_{" + B + "}^{" + B + "}", "\\sum_{#?}^{#?}#0", "Sum from a to b"], ["\\prod_{" + B + "}^{" + B + "}", "\\prod_{#?}^{#?}#0", "Product"], ["\\lim_{" + B + "}", "\\lim_{#?\\to #?}#0", "Limit"], ["\\nabla", "\\nabla ", "Nabla"], ["\\partial", "\\partial ", "Partial"], ["\\Delta", "\\Delta ", "Delta"], ["dx", "\\,dx", "dx"],
      ["\\vec{v}", "\\vec{#0}", "Vector"], ["\\hat{x}", "\\hat{#0}", "Hat"], ["\\bar{x}", "\\overline{#0}", "Bar"], ["\\dot{x}", "\\dot{#0}", "Dot"], ["\\ddot{x}", "\\ddot{#0}", "Two dots"], ["\\tilde{x}", "\\tilde{#0}", "Tilde"], ["\\to", "\\to ", "Goes to"], ["\\infty", "\\infty ", "Infinity"],
      ["\\cdot", "\\cdot ", "Dot product"], ["\\times", "\\times ", "Cross product"], ["\\langle\\,\\rangle", "\\langle#0\\rangle", "Angle brackets"], ["|\\psi\\rangle", "|#0\\rangle", "Ket"], ["\\langle\\psi|", "\\langle#0|", "Bra"], ["\\hbar", "\\hbar ", "h bar"], ["\\otimes", "\\otimes ", "Tensor product"], ["^{\\dagger}", "#@^{\\dagger}", "Dagger"]]],
    ["\u03b1 \u03b2 \u03b3", "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau phi chi psi omega varphi varepsilon Gamma Delta Theta Lambda Sigma Phi Psi Omega".split(" ").map(function (g) { return ["\\" + g, "\\" + g + " ", g]; })],
    ["\u2264 \u2208 \u2192", "leq,Less or equal;geq,More or equal;neq,Not equal;approx,About equal;equiv,Identical;sim,Similar;propto,Proportional to;ll,Much less;in,In;notin,Not in;subset,Subset;subseteq,Subset or equal;cup,Union;cap,Intersection;emptyset,Empty set;setminus,Minus set;forall,For all;exists,There exists;neg,Not;land,And;lor,Or;Rightarrow,Implies;Leftrightarrow,If and only if;therefore,Therefore;rightarrow,Right arrow;leftarrow,Left arrow;rightleftharpoons,Balance arrows;perp,Perpendicular;parallel,Parallel;angle,Angle;mathbb{R},Real numbers;mathbb{Z},Whole numbers"
      .split(";").map(function (x) { var p = x.split(","); return ["\\" + p[0], "\\" + p[0] + " ", p[1]]; })],
    ["Matrix", [
      ["\\begin{bmatrix}\\cdot&\\cdot\\\\\\cdot&\\cdot\\end{bmatrix}", "\\begin{bmatrix}#?&#?\\\\#?&#?\\end{bmatrix}", "2 by 2 matrix", "w"], ["\\begin{bmatrix}\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\\\\\cdot&\\cdot&\\cdot\\end{bmatrix}", "\\begin{bmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{bmatrix}", "3 by 3 matrix", "w"], ["\\begin{bmatrix}\\cdot\\\\\\cdot\\end{bmatrix}", "\\begin{bmatrix}#?\\\\#?\\end{bmatrix}", "Column of 2", "w"], ["\\begin{bmatrix}\\cdot\\\\\\cdot\\\\\\cdot\\end{bmatrix}", "\\begin{bmatrix}#?\\\\#?\\\\#?\\end{bmatrix}", "Column of 3", "w"],
      ["\\begin{vmatrix}\\cdot&\\cdot\\\\\\cdot&\\cdot\\end{vmatrix}", "\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}", "Determinant", "w"], ["\\begin{cases}\\cdot\\\\\\cdot\\end{cases}", "\\begin{cases}#?&#?\\\\#?&#?\\end{cases}", "Cases or a system", "w"], ["t:+ Row", "!addRowAfter", "Add a row", "w"], ["t:+ Column", "!addColumnAfter", "Add a column", "w"],
      ["\\det", "\\det\\left(#0\\right)", "Determinant of", "w"], [B + "^{T}", "#@^{T}", "Transpose", "w"], [B + "^{-1}", "#@^{-1}", "Inverse", "w"], ["\\cdots", "\\cdots ", "Dots", "w"]]]
  ];
  var NAV = [["(", "\\left(#0\\right)", "Brackets"], [")", ")", "Close bracket"], ["<", "<", "Less than"], [">", ">", "More than"], ["i:left", "!moveToPreviousChar", "Move left"], ["i:right", "!moveToNextChar", "Move right"], ["i:del", "!deleteBackward", "Delete", "del"]];
  var IC = { left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', del: '<path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', spark: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor" stroke="none"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>' };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; }

  function style() {
    if (document.getElementById("mk-css")) return;
    var s = document.createElement("style"); s.id = "mk-css";
    s.textContent = ".mk{--ln:var(--nb,rgba(128,128,128,.35));position:fixed;z-index:120;left:50%;bottom:0;transform:translateX(-50%);width:min(760px,100vw);max-height:92vh;overflow:auto;box-sizing:border-box;background:var(--bg,#fff);color:var(--ink,#111);border:1px solid var(--ln);border-bottom:0;border-radius:20px 20px 0 0;box-shadow:0 -12px 48px rgba(0,0,0,.28);padding:12px 14px calc(env(safe-area-inset-bottom,0px) + 14px);font-family:var(--f-body,system-ui)}" +
      "@media (prefers-reduced-motion:no-preference){.mk{animation:mk-up .18s ease-out}@keyframes mk-up{from{transform:translate(-50%,24px);opacity:0}}}" +
      ".mk button{font:inherit;color:inherit;cursor:pointer}.mk svg{width:20px;height:20px}" +
      ".mk-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}.mk-top b{font-size:14px;margin-right:auto}" +
      ".mk-seg{display:inline-flex;padding:3px;border-radius:10px;background:var(--surface-2,#eee)}.mk-seg button{border:0;background:none;padding:5px 11px;border-radius:8px;font-size:12.5px;font-weight:650}.mk-seg button[aria-pressed=true]{background:var(--bg,#fff);box-shadow:0 1px 3px rgba(0,0,0,.2)}" +
      ".mk-sm{border:0;background:color-mix(in srgb,var(--acc,#06c) 15%,transparent);color:var(--acc,#06c)!important;border-radius:10px;height:34px;padding:0 12px 0 9px;font-size:12.5px!important;font-weight:650!important;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.mk-sm svg{width:16px;height:16px}@media (max-width:600px){.mk-top{flex-wrap:wrap}.mk-top{gap:5px}.mk-top b{display:none}.mk-seg button{padding:5px 8px;font-size:12px}.mk-sm{padding:0 9px 0 6px}.mk-top [data-x]{margin-left:auto}}" +
      ".mk-ib{width:34px;height:34px;border:0;border-radius:10px;background:none;display:grid;place-items:center;padding:0}.mk-ib:hover{background:var(--surface-2,#eee)}" +
      ".mk-box{display:flex;align-items:center;gap:8px;border:2px solid var(--acc,#06c);border-radius:14px;padding:6px 6px 6px 12px;min-height:62px;box-sizing:border-box}" +
      ".mk-f{flex:1;min-width:0;overflow-x:auto}.mk math-field{display:block;width:100%;font-size:26px;border:0;outline:none;background:transparent;color:inherit;--caret-color:var(--acc,#06c);--selection-background-color:color-mix(in srgb,var(--acc,#06c) 30%,transparent);--selection-color:inherit;--contains-highlight-background-color:transparent;--placeholder-color:var(--acc,#06c);--smart-fence-color:currentColor}" +
      ".mk math-field::part(menu-toggle),.mk math-field::part(virtual-keyboard-toggle){display:none}" +
      ".mk-tex{display:none;width:100%;box-sizing:border-box;border:0!important;outline:none;background:transparent!important;color:inherit!important;font:15px/1.5 var(--f-mono,monospace);resize:none;padding:6px 0}" +
      ".mk.raw .mk-tex{display:block}.mk.raw math-field{display:none}.mk-pv{display:none;padding:10px 4px 0;min-height:30px;overflow-x:auto;text-align:center}.mk.raw .mk-pv{display:block}.mk.raw .mk-kb,.mk.raw .mk-tabs{display:none}" +
      ".mk-ok{border:0;border-radius:11px;background:var(--acc,#06c);color:var(--on-acc,#fff)!important;font-weight:700!important;font-size:14px!important;padding:12px 18px;flex:none}.mk-ok:disabled{opacity:.45;cursor:default}" +
      ".mk-tabs{display:flex;gap:4px;margin:12px 0 8px;overflow-x:auto;scrollbar-width:none}.mk-tabs button{flex:1 0 auto;border:0;background:none;border-radius:10px;padding:8px 12px;font-size:13.5px;font-weight:650;color:var(--muted,#666);white-space:nowrap}.mk-tabs button:hover{background:var(--surface-2,#eee)}.mk-tabs button[aria-selected=true]{background:color-mix(in srgb,var(--acc,#06c) 15%,transparent);color:var(--acc,#06c)}" +
      ".mk-kb{display:flex;gap:10px}.mk-g{flex:1;min-width:0;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-auto-rows:46px;gap:6px}.mk-nav{flex:0 0 19%;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:46px;gap:6px;align-content:start}" +
      ".mk-k{border:0;border-radius:11px;background:var(--surface-2,#eee);display:grid;place-items:center;padding:0;font-size:16px;overflow:hidden;touch-action:manipulation;user-select:none;-webkit-user-select:none}.mk-k:hover{background:color-mix(in srgb,var(--ink,#000) 12%,var(--surface-2,#eee))}.mk-k:active{transform:scale(.95)}" +
      ".mk-k .katex{font-size:1.06em}.mk-k.n{background:color-mix(in srgb,var(--ink,#000) 14%,var(--bg,#fff));font-size:19px}.mk-k.o{background:color-mix(in srgb,var(--acc,#06c) 20%,var(--bg,#fff));font-size:19px}.mk-k.w{grid-column:span 2;grid-row:span 1;font-size:13px}.mk-k.w .katex{font-size:.8em}.mk-k.del{grid-column:span 2;background:color-mix(in srgb,#e03131 16%,var(--bg,#fff))}" +
      "@media (max-width:600px){.mk{padding:10px 8px calc(env(safe-area-inset-bottom,0px) + 10px)}.mk-g{grid-auto-rows:42px;gap:4px}.mk-nav{grid-auto-rows:42px;gap:4px;flex-basis:20%}.mk-kb{gap:6px}.mk-k{font-size:14px;border-radius:9px}.mk-ok{padding:12px 13px}}" +
      ".math{display:inline-block;max-width:100%;cursor:default;border-radius:5px;vertical-align:baseline}.math[data-block]{display:block;text-align:center;overflow-x:auto;overflow-y:hidden;padding:4px 0}.math .katex-display{margin:.5em 0}li .math[data-block],.math[data-in],li .math .katex-display,.math[data-in] .katex-display,li .math .katex-display>.katex,.math[data-in] .katex-display>.katex{text-align:left}" + [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return ".math[data-block][data-in=\"" + n + "\"]{padding-left:" + n * 2 + "em}"; }).join("") + "[contenteditable=true] .math{cursor:pointer}[contenteditable=true] .math:hover,.math.on{background:color-mix(in srgb,var(--acc,#06c) 14%,transparent)}";
    document.head.appendChild(s);
  }
  style();

  var open = null;
  function close() { if (!open) return; var o = open; open = null; o.el.remove(); document.removeEventListener("pointerdown", o.out, true); if (o.target) o.target.classList.remove("on"); }
  function tidy(t) {
    return String(t || "").replace(/\\placeholder(\[[^\]]*\])?\{([^{}]*)\}/g, "$2").replace(/\\differentialD\b/g, "d").replace(/\\exponentialE\b/g, "e").replace(/\\imaginaryI\b/g, "i").replace(/\\mleft/g, "\\left").replace(/\\mright/g, "\\right").trim();
  }
  function edit(o) {
    close();
    var box = document.createElement("div"); box.className = "mk"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Equation");
    var block = !!o.block, raw = false, tab = 0, field = null;
    box.innerHTML = '<div class="mk-top"><b>Equation</b>' + (o.alone ? "" : '<span class="mk-seg" role="group" aria-label="Where it goes"><button type="button" data-b="0">In the line</button><button type="button" data-b="1">On its own line</button></span>') +
      '<span class="mk-seg"><button type="button" data-raw aria-pressed="false" title="Type LaTeX code instead">LaTeX</button></span>' + (o.onSmart ? '<button type="button" class="mk-sm" data-sm title="Type it in your own words, the AI writes it">' + svg("spark") + "Smart</button>" : "") +
      (o.onDelete ? '<button type="button" class="mk-ib" data-del aria-label="Delete the equation" title="Delete">' + svg("trash") + "</button>" : "") + '<button type="button" class="mk-ib" data-x aria-label="Close" title="Close (Esc)">' + svg("x") + "</button></div>" +
      '<div class="mk-box"><div class="mk-f"><textarea class="mk-tex ta-plain" rows="2" spellcheck="false" aria-label="LaTeX" placeholder="\\frac{a}{b}"></textarea></div><button type="button" class="mk-ok">' + (o.tex ? "Done" : "Insert") + "</button></div>" +
      '<div class="mk-pv"></div><div class="mk-tabs" role="tablist">' + TABS.map(function (t, i) { return '<button type="button" role="tab" data-t="' + i + '">' + t[0] + "</button>"; }).join("") + "</div>" +
      '<div class="mk-kb"><div class="mk-g"></div><div class="mk-nav"></div></div>';
    document.body.appendChild(box);
    var ta = box.querySelector(".mk-tex"), pv = box.querySelector(".mk-pv"), ok = box.querySelector(".mk-ok");
    var val = function () { return tidy(raw || !field ? ta.value : field.getValue("latex")); };
    var sync = function () { ok.disabled = !val(); if (raw && K) pv.innerHTML = val() ? K.html(val(), true) : ""; };
    var key = function (k) {
      var l = k[0], face = l.slice(0, 2) === "i:" ? svg(l.slice(2)) : l.slice(0, 2) === "t:" ? esc(l.slice(2)) : K ? K.html(l) : esc(l);
      return '<button type="button" class="mk-k ' + (k[3] || "") + '" data-k="' + esc(k[1]) + '" aria-label="' + esc(k[2]) + '" title="' + esc(k[2]) + '">' + face + "</button>";
    };
    var paint = function () {
      box.querySelectorAll("[data-t]").forEach(function (b) { b.setAttribute("aria-selected", +b.dataset.t === tab); });
      box.querySelectorAll("[data-b]").forEach(function (b) { b.setAttribute("aria-pressed", (b.dataset.b === "1") === block); });
      box.querySelector(".mk-g").innerHTML = TABS[tab][1].map(key).join(""); box.querySelector(".mk-nav").innerHTML = NAV.map(key).join("");
    };
    var done = function () { var t = val(); if (!t) return; close(); o.onDone(t, block); };
    box.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t != null) { tab = +b.dataset.t; paint(); }
      else if (b.dataset.b != null) { block = b.dataset.b === "1"; paint(); }
      else if (b.hasAttribute("data-raw")) { var v = val(); raw = !raw; b.setAttribute("aria-pressed", raw); box.classList.toggle("raw", raw); if (raw) { ta.value = v; ta.focus(); } else if (field) { field.setValue(v); field.focus(); } sync(); }
      else if (b.dataset.k != null && field) { var c = b.dataset.k; if (c.charAt(0) === "!") field.executeCommand(c.slice(1)); else field.insert(c, { focus: true, format: "latex", selectionMode: "placeholder" }); field.focus(); sync(); }
      else if (b.classList.contains("mk-ok")) done();
      else if (b.hasAttribute("data-sm")) { var sv = val(); close(); o.onSmart(sv); }
      else if (b.hasAttribute("data-del")) { close(); o.onDelete(); }
      else if (b.hasAttribute("data-x")) { close(); if (o.onCancel) o.onCancel(); }
    });
    /* the workspace's own shortcuts stay out of this box */
    box.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); done(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); if (o.onCancel) o.onCancel(); }
    }, true);
    ["keydown", "keyup", "keypress", "paste", "copy", "cut", "input", "beforeinput"].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
    ta.addEventListener("input", sync);
    var out = function (e) { if (!box.contains(e.target) && !(e.target.closest && e.target.closest(".math"))) { if (val() && val() !== tidy(o.tex)) done(); else { close(); } } };
    open = { el: box, out: out, target: o.target };
    if (o.target) o.target.classList.add("on");
    setTimeout(function () { if (open && open.el === box) document.addEventListener("pointerdown", out, true); }, 0);
    ta.value = o.tex || ""; paint(); sync();
    load().then(function () { if (open && open.el === box) { paint(); sync(); } }, function () {});
    if (!mP) { mP = import(base + "viewers/mathlive.js"); mP.catch(function () { mP = null; }); }
    mP.then(function (m) {
      if (!open || open.el !== box) return;
      field = m.create(); box.querySelector(".mk-f").prepend(field);
      field.setValue(o.tex || ""); field.addEventListener("input", sync); if (!raw) field.focus(); sync();
    }, function () { box.querySelector("[data-raw]").click(); });
  }
  window.HubMath = { pic: pic, paint: paint, load: load, draw: draw, pad: pad, drawAll: drawAll, undraw: undraw, fromAi: fromAi, toAi: toAi, edit: edit, close: close, span: span, isOpen: function () { return !!open; }, html: function (t, b) { return K ? K.html(t, b) : ""; }, mathml: function (t, b) { return K ? K.mathml(t, b) : esc(t); } };
})();
