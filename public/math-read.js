/* Reads maths that didn't come from our own box and gives back LaTeX:
   - fromNode(el): an equation copied from another site (KaTeX, MathJax, MathML, Wikipedia)
   - guess(text): maths typed or pasted as plain text, like "d/dt (mv) = mv' + m'v"
   - lines(text): the same for several lines, set under each other
   - steps(tex): a long run of equals signs or arrows, set out one step under the other. steps(tex, true) only says if there is one */
(function () {
  "use strict";
  var CH = { "\u2212": "-", "\u2013": "-", "\u2032": "'", "\u2033": "''", "\u2019": "'", "\u00d7": "\\times ", "\u00b7": "\\cdot ", "\u22c5": "\\cdot ", "\u2217": "*", "\u00f7": "\\div ", "\u2264": "\\le ", "\u2265": "\\ge ", "\u2a7d": "\\le ", "\u2a7e": "\\ge ", "\u2260": "\\ne ", "\u2248": "\\approx ", "\u2261": "\\equiv ", "\u223c": "\\sim ", "\u221d": "\\propto ", "\u00b1": "\\pm ", "\u2213": "\\mp ", "\u221e": "\\infty ", "\u2192": "\\to ", "\u27f6": "\\to ", "\u2190": "\\leftarrow ", "\u21d2": "\\implies ", "\u27f9": "\\implies ", "\u21d4": "\\iff ", "\u27fa": "\\iff ", "\u2234": "\\therefore ", "\u2235": "\\because ", "\u222b": "\\int ", "\u222c": "\\iint ", "\u222e": "\\oint ", "\u2211": "\\sum ", "\u220f": "\\prod ", "\u2202": "\\partial ", "\u2207": "\\nabla ", "\u2208": "\\in ", "\u2209": "\\notin ", "\u2282": "\\subset ", "\u2286": "\\subseteq ", "\u222a": "\\cup ", "\u2229": "\\cap ", "\u2205": "\\emptyset ", "\u2200": "\\forall ", "\u2203": "\\exists ", "\u00ac": "\\neg ", "\u2227": "\\land ", "\u2228": "\\lor ", "\u22a5": "\\perp ", "\u2225": "\\parallel ", "\u2220": "\\angle ", "\u00b0": "^{\\circ}", "\u2026": "\\ldots ", "\u22ef": "\\cdots ", "\u211d": "\\mathbb{R}", "\u2115": "\\mathbb{N}", "\u2124": "\\mathbb{Z}", "\u211a": "\\mathbb{Q}", "\u2102": "\\mathbb{C}", "\u210f": "\\hbar ", "\u2113": "\\ell ", "\u21cc": "\\rightleftharpoons ", "\u2061": "", "\u2062": "", "\u2063": "", "\u200b": "", "\ufeff": "", "\u00a0": " ", "\u2009": " ", "\u202f": " " };
  "alpha \u03b1 beta \u03b2 gamma \u03b3 delta \u03b4 epsilon \u03b5 zeta \u03b6 eta \u03b7 theta \u03b8 iota \u03b9 kappa \u03ba lambda \u03bb mu \u03bc nu \u03bd xi \u03be pi \u03c0 rho \u03c1 sigma \u03c3 tau \u03c4 upsilon \u03c5 phi \u03c6 varphi \u03d5 chi \u03c7 psi \u03c8 omega \u03c9 Gamma \u0393 Delta \u0394 Theta \u0398 Lambda \u039b Xi \u039e Pi \u03a0 Sigma \u03a3 Phi \u03a6 Psi \u03a8 Omega \u03a9".split(" ").forEach(function (w, i, a) { if (i % 2) CH[w] = "\\" + a[i - 1] + " "; }); CH["\u00b5"] = "\\mu ";
  var SUP = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079\u207a\u207b\u207c\u207d\u207e\u207f\u2071", SUPT = "0123456789+-=()ni", SUB = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089\u208a\u208b\u208c\u208d\u208e", SUBT = "0123456789+-=()";
  var FN = /^(sin|cos|tan|cot|sec|csc|sinh|cosh|tanh|arcsin|arccos|arctan|ln|log|exp|lim|max|min|gcd|det)$/, GK = /^(alpha|beta|gamma|delta|epsilon|zeta|eta|theta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Sigma|Phi|Psi|Omega|infty|partial|nabla)$/;
  function small(s, from, to, mark) { return s.replace(new RegExp("[" + from + "]+", "g"), function (m) { return mark + "{" + m.split("").map(function (c) { return to[from.indexOf(c)]; }).join("") + "}"; }); }
  function chars(s) { return s.replace(/[^\x00-\x7f]/g, function (c) { return CH[c] != null ? CH[c] : c; }); }
  function guess(t) {
    var s = String(t || "").trim(); if (!s) return "";
    if (/\\[a-zA-Z]{2,}/.test(s)) return s.replace(/^\$+|\$+$/g, "").replace(/^\\[[(]|\\[\])]$/g, "").trim(); /* it is LaTeX already */
    s = small(small(s, SUP, SUPT, "^"), SUB, SUBT, "_").replace(/[\ud835][\udc00-\udfff]/g, function (c) { return c.normalize("NFKC"); });
    s = s.replace(/\u221a\s*\(([^()]*)\)/g, "\\sqrt{$1}").replace(/\u221a\s*([A-Za-z0-9.]+)/g, "\\sqrt{$1}").replace(/=>|==>/g, "\\implies ").replace(/<=>/g, "\\iff ").replace(/->/g, "\\to ").replace(/<=/g, "\\le ").replace(/>=/g, "\\ge ").replace(/!=/g, "\\ne ").replace(/\+-|\+\/-/g, "\\pm ");
    s = chars(s).replace(/\bsqrt\s*\(([^()]*)\)/g, "\\sqrt{$1}");
    /* words: functions, Greek letters by name, short runs of letters are symbols, the rest is plain words */
    s = s.replace(/(\\[a-zA-Z]+|\\mathbb\{\w\})|([A-Za-z]{2,}(?: (?:of|in|is|to|by|at|on|so|as|an|or|be|[A-Za-z]{3,})(?![A-Za-z]))*)/g, function (m, cmd, w, at, all) { if (cmd) return cmd; if (FN.test(w)) return "\\" + w + " "; if (GK.test(w)) return "\\" + w + " "; return w.replace(/ /g, "").length >= 4 || / /.test(w) || /^(if|and|for|the|or|so|of|in|is|to|by|at|on|as|an|be)$/.test(w) ? "\\text{" + (/[\w)]\s$/.test(all.slice(0, at)) ? " " : "") + w + (/^\s[\w(\\]/.test(all.slice(at + m.length)) ? " " : "") + "}" : w; });
    s = s.replace(/\^\(([^()]*)\)/g, "^{$1}").replace(/_\(([^()]*)\)/g, "_{$1}").replace(/([\^_])(-?\d{2,}|-\d)/g, "$1{$2}");
    /* fractions: (a+b)/(c), dv/dt, 1/2 */
    var A = "(?:\\\\(?:sin|cos|tan|ln|log|exp|sinh|cosh|tanh) ?\\([^()]*\\)|\\\\sqrt\\{[^{}]*\\}|\\\\[a-zA-Z]+ ?[A-Za-z]?|\\([^()]*\\)|[A-Za-z0-9.]+'*(?:[\\^_](?:\\{[^{}]*\\}|\\w))*)";
    s = s.replace(new RegExp("(" + A + ")\\s?/\\s?(" + A + ")", "g"), function (m, a, b) { var un = function (x) { x = x.trim(); return /^\([^()]*\)$/.test(x) ? x.slice(1, -1) : x; }; return "\\frac{" + un(a) + "}{" + un(b) + "}"; });
    return s.replace(/\s*\*\s*/g, " \\cdot ").replace(/%/g, "\\%").replace(/#/g, "\\#").replace(/ {2,}/g, " ").trim();
  }

  /* ---------- MathML ---------- */
  function kids(n) { return [].map.call(n.children, ml); }
  function one(s) { return s == null ? "" : /^(\\?[a-zA-Z0-9]|\{.*\})$/.test(s) && !/\}.*\{/.test(s) ? s : "{" + s + "}"; }
  function ml(n) {
    var t = n.tagName.toLowerCase().replace(/^.*:/, ""), x, tx;
    if (/^(annotation|annotation-xml|mphantom|none|mprescripts)$/.test(t)) return "";
    if (/^(mi|mo|mn|mtext|ms)$/.test(t)) { tx = (n.textContent || "").trim().replace(/[\ud835][\udc00-\udfff]/g, function (c) { return c.normalize("NFKC"); }); if (t === "mtext") return tx ? "\\text{" + tx + "}" : "\\ "; if (t === "mi" && tx.length > 1 && /^[a-z]+$/i.test(tx)) return FN.test(tx) ? "\\" + tx + " " : "\\mathrm{" + tx + "}"; tx = chars(tx).replace(/([{}%#&])/g, "\\$1"); return CH[n.textContent.trim()] != null ? CH[n.textContent.trim()] : tx; }
    x = kids(n);
    switch (t) {
      case "mfrac": return "\\frac{" + x[0] + "}{" + x[1] + "}";
      case "msqrt": return "\\sqrt{" + x.join("") + "}";
      case "mroot": return "\\sqrt[" + x[1] + "]{" + x[0] + "}";
      case "msup": return /^'+$/.test(x[1]) ? x[0] + x[1] : one(x[0]) + "^" + "{" + x[1] + "}";
      case "msub": return one(x[0]) + "_{" + x[1] + "}";
      case "msubsup": return one(x[0]) + "_{" + x[1] + "}^{" + x[2] + "}";
      case "munderover": return x[0].trim() + "_{" + x[1] + "}^{" + x[2] + "}";
      case "munder": return /\\(sum|prod|lim|int|max|min)/.test(x[0]) ? x[0].trim() + "_{" + x[1] + "}" : "\\underset{" + x[1] + "}{" + x[0] + "}";
      case "mover": return ({ "\u2192": "\\vec{", "\u20d7": "\\vec{", "^": "\\hat{", "\u02c6": "\\hat{", "\u00af": "\\overline{", "\u203e": "\\overline{", "_": "\\overline{", "~": "\\tilde{", "\u02d9": "\\dot{", ".": "\\dot{", "\u00a8": "\\ddot{" }[(n.children[1].textContent || "").trim()] || "\\overset{" + x[1] + "}{") + x[0] + "}";
      case "mfenced": return "\\left" + (n.getAttribute("open") || "(") + x.join(",") + "\\right" + (n.getAttribute("close") || ")");
      case "mtable": return "\\begin{matrix}" + x.join(" \\\\ ") + "\\end{matrix}";
      case "mtr": return x.join(" & ");
      case "semantics": return x[0] || "";
      default: return x.length ? x.join("") : "";
    }
  }
  /* an element that is an equation on the page it came from: { tex, block }, or null */
  function fromNode(n) {
    var c = " " + (n.getAttribute("class") || "") + " ", t = n.tagName.toLowerCase(); if (!/ (katex|katex-display|mwe-math-element|MathJax|mjx-chtml) /.test(c) && !/^(math|mjx-container)$/.test(t)) return null;
    var m = t === "math" ? n : n.querySelector("math"), a = n.querySelector('annotation[encoding="application/x-tex"]'), im = n.querySelector("img[alt]"), tex = a ? a.textContent : m && m.getAttribute("alttext") || (m ? ml(m) : im ? im.getAttribute("alt") : n.getAttribute("data-tex") || "");
    tex = (tex || "").trim().replace(/^\{\\displaystyle\s*([\s\S]*)\}$/, "$1").replace(/\s+/g, " ").trim(); if (!tex) return null;
    return { tex: tex, block: / katex-display /.test(c) || !!(n.closest && n.closest(".katex-display")) || (m && m.getAttribute("display") === "block") || n.getAttribute("display") === "true" };
  }

  /* ---------- one step per line ---------- */
  function cut(tex) { /* the pieces of a run, each with the sign in front of it; signs inside brackets don't count */
    var out = [{ op: "", s: "" }], d = 0, i = 0, m;
    while (i < tex.length) {
      if ((m = /^\\(begin|left)\b/.exec(tex.slice(i)))) d++; else if ((m = /^\\(end|right)\b/.exec(tex.slice(i)))) d--; else m = null;
      if (m) { out[out.length - 1].s += m[0]; i += m[0].length; continue; }
      if (!d && (m = /^(\\implies|\\iff|\\Rightarrow|\\Longrightarrow|\\therefore)(?![a-zA-Z])\s*/.exec(tex.slice(i)))) { out.push({ op: m[1], s: "" }); i += m[0].length; continue; }
      if (tex[i] === "\\") { m = /^\\([a-zA-Z]+|.)/.exec(tex.slice(i)); out[out.length - 1].s += m ? m[0] : "\\"; i += m ? m[0].length : 1; continue; }
      if (/[{([]/.test(tex[i])) d++; if (/[})\]]/.test(tex[i])) d--;
      if (tex[i] === "=" && !d) out.push({ op: "=", s: "" }); else out[out.length - 1].s += tex[i]; i++;
    }
    return out;
  }
  function steps(tex, ask) {
    tex = String(tex || "").trim(); if (/\\begin\{(aligned|align|cases|gathered|array)/.test(tex)) return ask ? false : tex;
    var p = cut(tex), arrows = p.some(function (x) { return x.op && x.op !== "="; }), long = p.length >= 4 || (arrows && p.length >= 3); if (ask) return long; if (p.length < 3) return tex;
    var rows = [], fresh = true;
    p.forEach(function (x, i) { var s = x.s.trim(); if (!i) { rows.push(s); return; } if (x.op !== "=") { rows.push(x.op + "\\ " + s); fresh = true; return; } if (fresh) { rows[rows.length - 1] += " &= " + s; fresh = false; } else rows.push("&= " + s); });
    return "\\begin{aligned} " + rows.join(" \\\\ ") + " \\end{aligned}";
  }
  /* several lines typed as plain text: each stays a line, lined up on its equals sign */
  function lines(t) {
    var L = String(t || "").split(/\n+/).map(guess).filter(Boolean); if (L.length < 2) return L[0] || ""; if (/^\\begin\{/.test(L[0])) return guess(t);
    return "\\begin{aligned} " + L.map(function (x) { var p = cut(x); return p[1] && p[1].op === "=" ? p.map(function (y, i) { return (i === 1 ? "&= " : i ? y.op + " " : "") + y.s.trim(); }).join(" ") : "& " + x; }).join(" \\\\ ") + " \\end{aligned}";
  }
  window.MathRead = { guess: guess, fromNode: fromNode, steps: steps, lines: lines };
})();
