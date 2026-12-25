/* Quiz bank questions as multiple choice, for the random quiz and Class battle.
   lib/battle.ts runs this file on the server too, so it can't use the DOM. */
(function () {
  "use strict";
  var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };
  var plain = function (h) { return String(h).replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|nbsp);/g, function (m, e) { return ENT[e]; }).replace(/\s+/g, " ").trim(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  /* up to 3 wrong answers that differ from the right one (compared as text) */
  function wrong(right, cands) {
    var seen = {}, out = []; seen[plain(right).toLowerCase()] = 1;
    shuffle(cands).forEach(function (c) { var k = plain(c).toLowerCase(); if (!seen[k] && out.length < 3) { seen[k] = 1; out.push(c); } });
    return out;
  }
  function mcq(q, right, cands, why) {
    var w = wrong(right, cands);
    if (!w.length) return null;
    var opts = shuffle([right].concat(w));
    return { q: q, opts: opts, a: opts.indexOf(right), why: why };
  }
  /* believable wrong numbers: same number of decimals, near the right one, never equal to it */
  function numbers(x) {
    var dec = (String(x).split(".")[1] || "").length, f = function (v) { return Number(v.toFixed(dec)); }, out = [];
    [0.5, 0.75, 1.25, 1.5, 2, 0.9, 1.1, 10, 0.1].forEach(function (k) { var v = f(x * k); if (v !== x && out.indexOf(v) < 0) out.push(v); });
    if (x === 0) out = [1, -1, 0.5];
    if (Number.isInteger(x) && Math.abs(x) < 10) out = [x + 1, x - 1, x + 2, x * 2].filter(function (v) { return v !== x; });
    return out.map(function (v) { return v.toLocaleString("en-US", { maximumFractionDigits: dec }); });
  }
  var fmtNum = function (x) { var dec = (String(x).split(".")[1] || "").length; return Number(x).toLocaleString("en-US", { maximumFractionDigits: dec }); };
  var task = function (t) { return t ? '<span class="rq-k">' + t + "</span>" : ""; };
  /* true/false statements share one explanation, which may only be about some of them */
  function about(s, why) { var w = plain(why).toLowerCase(); return (plain(s).toLowerCase().match(/[\p{L}\p{N}-]{5,}/gu) || []).some(function (x) { return !/^(which|their|there|these|those|about|after|before|every|first|other|under|would|could|should)$/.test(x) && w.indexOf(x.slice(0, 7)) > -1; }); }
  function asMCQ(q) {
    var why = q.why || "", out = [];
    switch (q.t) {
      case "mc": out.push({ q: q.q, opts: q.o.slice(), a: q.a, why: why }); break;
      case "ms": {
        var bad = q.o.filter(function (o, i) { return q.a.indexOf(i) < 0; });
        q.a.forEach(function (i) { out.push(mcq(q.q, q.o[i], bad, why)); });
        break;
      }
      case "tf": q.s.forEach(function (x) { out.push({ q: task(q.q) + x[0], opts: ["True", "False"], a: x[1] ? 0 : 1, why: q.s.length < 2 || about(x[0], why) ? why : "" }); }); break;
      case "fill": {
        var vals = q.blanks.map(function (b) { return b.opts ? b.opts[b.a] : b.num !== undefined ? fmtNum(b.num) : (b.ans || [""])[0]; });
        q.blanks.forEach(function (b, k) {
          var text = q.text.replace(/\{(\d+)\}/g, function (m, n) { return +n === k ? '<span class="rq-blank">?</span>' : "<b>" + esc(vals[+n]) + "</b>"; });
          var cands = b.opts ? b.opts.filter(function (o, i) { return i !== b.a; }) : b.num !== undefined ? numbers(b.num) : vals.filter(function (v, i) { return i !== k; });
          out.push(mcq(q.q + '<span class="rq-fill">' + text + "</span>", esc(vals[k]), cands.map(function (c) { return esc(String(c)); }), why));
        });
        break;
      }
      case "match": {
        var rights = q.pairs.map(function (p) { return p[1]; });
        q.pairs.forEach(function (p) { out.push(mcq(task(q.q) + p[0], p[1], rights, why)); });
        break;
      }
      case "bucket": q.items.forEach(function (it) { out.push(mcq(task(q.q) + it[0], q.buckets[it[1]], q.buckets, why)); }); break;
      case "order": {
        var it = q.items, k = Math.floor(Math.random() * it.length);
        var topic = plain(q.q).replace(/^(put|arrange|order|sort)\s+/i, "").replace(/\s+in (the right |the correct |historical )?order.*$/i, "").replace(/[.:]\s*$/, "");
        var lead = k === 0 ? "What comes first" : k === it.length - 1 ? "What comes last" : "What comes right after “" + plain(it[k - 1]) + "”";
        var ask = /\.\s/.test(topic) || topic === plain(q.q).replace(/[.:]\s*$/, "") ? plain(q.q) + " " + lead + "?" : lead + " in " + topic.charAt(0).toLowerCase() + topic.slice(1) + "?";
        out.push(mcq(esc(ask), it[k], it, why));
        break;
      }
    }
    return out.filter(Boolean);
  }
  /* Questions are HTML, and a lesson can come from someone else: only plain formatting is left when they are shown on this site's own pages. */
  var KEEP = { B: 1, I: 1, EM: 1, STRONG: 1, CODE: 1, SUB: 1, SUP: 1, BR: 1, SPAN: 1, U: 1, P: 1, UL: 1, OL: 1, LI: 1, PRE: 1, SMALL: 1 };
  function safe(h) {
    var d = new DOMParser().parseFromString("<body>" + String(h == null ? "" : h), "text/html").body;
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return; if (c.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|SVG|MATH|NOSCRIPT|TEXTAREA|TITLE)$/i.test(c.tagName)) return c.remove();
        walk(c); if (!KEEP[c.tagName]) return c.replaceWith.apply(c, [].slice.call(c.childNodes));
        [].slice.call(c.attributes).forEach(function (a) { if (a.name !== "class" || !/^rq-[a-z]+$/.test(a.value)) c.removeAttribute(a.name); });
      });
    })(d);
    return d.innerHTML;
  }
  window.QuizMCQ = { safe: safe, from: asMCQ, pick: pick, shuffle: shuffle };
})();
