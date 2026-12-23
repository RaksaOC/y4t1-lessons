/* Marks what changed between two pieces of note HTML, word by word, inside the new one:
   NoteDiff.mark(oldElement, newElement) wraps new words in <ins>, puts removed ones back as <del>, and returns how alike they
   are (0 to 1), or -1 when they are too long to compare. Equations count as one word. */
(function () {
  "use strict";
  var NOSPACE = /[\u1780-\u17ff\u0e00-\u0e7f\u3040-\u30ff\u4e00-\u9fff]/, seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
  function words(root) {
    var out = [];
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          var re = /[^\s\u200b]+/g, m;
          while ((m = re.exec(c.nodeValue))) {
            var end = m.index + m[0].length, sp = /\s/.test(c.nodeValue.charAt(end)) ? " " : "";
            if (seg && NOSPACE.test(m[0])) { var parts = Array.from(seg.segment(m[0])); parts.forEach(function (p, i) { out.push({ k: p.segment, n: c, s: m.index + p.index, e: m.index + p.index + p.segment.length, sp: i === parts.length - 1 ? sp : "" }); }); }
            else out.push({ k: m[0], n: c, s: m.index, e: end, sp: sp });
          }
        } else if (c.nodeType === 1) {
          if (c.classList.contains("math")) out.push({ k: "$" + c.getAttribute("data-tex"), n: c, math: 1, sp: " " });
          else if (!c.classList.contains("emb") && !c.classList.contains("sug-emb")) walk(c);
        }
      }
    })(root);
    return out;
  }
  function mark(oldRoot, newRoot) {
    var A = words(oldRoot), B = words(newRoot), a0 = 0, a1 = A.length, b0 = 0, b1 = B.length;
    while (a0 < a1 && b0 < b1 && A[a0].k === B[b0].k) { B[b0].ok = 1; a0++; b0++; }
    while (a1 > a0 && b1 > b0 && A[a1 - 1].k === B[b1 - 1].k) { B[b1 - 1].ok = 1; a1--; b1--; }
    var n = a1 - a0, m = b1 - b0; if (n * m > 9e6 || n > 65000 || m > 65000) return -1;
    var W = m + 1, T = new Uint16Array((n + 1) * W), i, j;
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) T[i * W + j] = A[a0 + i].k === B[b0 + j].k ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    var gone = {}, put = function (at, t) { (gone[at] = gone[at] || []).push(t); }; i = j = 0;
    while (i < n && j < m) { if (A[a0 + i].k === B[b0 + j].k) { B[b0 + j].ok = 1; i++; j++; } else if (T[(i + 1) * W + j] >= T[i * W + j + 1]) put(b0 + j, A[a0 + i++]); else j++; }
    while (i < n) put(b1, A[a0 + i++]);
    var text = function (l) { return l.map(function (t) { return (t.math ? t.k.slice(1) : t.k) + t.sp; }).join("").trim(); };
    var del = function (l) { var d = document.createElement("del"); d.textContent = text(l); return d; };
    /* rebuild each run of text with its marks */
    var at = 0;
    while (at < B.length) {
      var node = B[at].n, from = at; while (at < B.length && B[at].n === node) at++;
      if (B[from].math) { if (gone[from]) { node.before(del(gone[from]), " "); } if (!B[from].ok) node.classList.add("sug-new"); continue; }
      var f = document.createDocumentFragment(), v = node.nodeValue, pos = 0, ins = null;
      for (var x = from; x < at; x++) {
        var t = B[x], g = v.slice(pos, t.s);
        if (ins && !t.ok && !gone[x]) ins.append(g + v.slice(t.s, t.e));
        else {
          f.append(g); ins = null; if (gone[x]) f.append(del(gone[x]), " ");
          if (t.ok) f.append(v.slice(t.s, t.e)); else { ins = document.createElement("ins"); ins.append(v.slice(t.s, t.e)); f.append(ins); }
        }
        pos = t.e;
      }
      f.append(v.slice(pos)); node.replaceWith(f);
    }
    if (gone[B.length]) { var last = newRoot; while (last.lastElementChild && !/^(INS|DEL|BR|IMG|HR|TABLE)$/.test(last.lastElementChild.tagName) && !last.lastElementChild.matches(".math,.sug-emb,strong,em,u,s,code,a,span")) last = last.lastElementChild; last.append(" ", del(gone[B.length])); }
    var same = B.filter(function (t) { return t.ok; }).length; return A.length + B.length ? 2 * same / (A.length + B.length) : 1;
  }
  window.NoteDiff = { mark: mark };
})();
