/* Markdown to a note and back */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var esc = App.esc, safeUrl = App.safeUrl;
  /* for the other files */
  App.mdToHtml = mdToHtml; App.toMd = toMd;

  function mdInline(s) {
    var codes = [];
    s = s.replace(/`([^`]+)`/g, function (m, c) { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, a, u) { u = u.replace(/&amp;/g, "&"); return safeUrl(u, true) ? '<img src="' + esc(u) + '" alt="' + a + '">' : m; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, u) { u = u.replace(/&amp;/g, "&"); return safeUrl(u) ? '<a href="' + esc(u) + '">' + t + "</a>" : m; });
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '$1<a href="$2">$2</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>")
      .replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
    return s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return "<code>" + esc(codes[+i]) + "</code>"; });
  }
  function mdToHtml(md, breaks) {
    var L = String(md).replace(/\r\n?/g, "\n").split("\n"), out = [], i = 0, para = [];
    function flush() { if (para.length) { out.push("<p>" + para.map(mdInline).join(breaks ? "<br>" : " ") + "</p>"); para = []; } }
    var listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    while (i < L.length) {
      var ln = L[i], m;
      if (/^\s*```/.test(ln)) { flush(); var code = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) code.push(L[i++]); i++; out.push("<pre>" + esc(code.join("\n")) + "</pre>"); continue; }
      if ((m = ln.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { flush(); var n = Math.min(3, m[1].length); out.push("<h" + n + ">" + mdInline(m[2]) + "</h" + n + ">"); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)) { flush(); out.push("<hr>"); i++; continue; }
      if (/^\s*>/.test(ln)) { flush(); var q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, "")); out.push("<blockquote>" + mdToHtml(q.join("\n"), breaks) + "</blockquote>"); continue; }
      if (/\|/.test(ln) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i + 1])) {
        flush();
        var cells = function (r) { return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return mdInline(c.trim()); }); };
        var hd = cells(ln), rows = []; i += 2;
        while (i < L.length && /\|/.test(L[i]) && L[i].trim()) rows.push(cells(L[i++]));
        out.push("<table><thead><tr>" + hd.map(function (c) { return "<th>" + (c || "<br>") + "</th>"; }).join("") + "</tr></thead><tbody>" +
          rows.map(function (r) { return "<tr>" + hd.map(function (_, j) { return "<td>" + (r[j] || "<br>") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>");
        continue;
      }
      if (listRe.test(ln)) {
        flush(); var items = [];
        while (i < L.length && (listRe.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && items.length))) {
          var mm = L[i].match(listRe);
          if (!mm) { items[items.length - 1].text += " " + L[i].trim(); i++; continue; }
          var txt = mm[3], ck = null, cm = txt.match(/^\[( |x|X)\]\s+(.*)$/);
          if (cm) { ck = cm[1] !== " "; txt = cm[2]; }
          items.push({ ind: mm[1].replace(/\t/g, "    ").length, ord: /\d/.test(mm[2]), text: txt, check: ck }); i++;
        }
        out.push(listHtml(items)); continue;
      }
      if (!ln.trim()) { flush(); i++; continue; }
      para.push(ln.trim()); i++;
    }
    flush();
    return out.join("");
  }
  function listHtml(items) {
    var h = "", st = [];
    items.forEach(function (it) {
      while (st.length && it.ind < st[st.length - 1].ind) h += "</li></" + st.pop().tag + ">";
      var top = st[st.length - 1];
      if (!top || it.ind > top.ind) { var tag = it.ord ? "ol" : "ul"; h += "<" + tag + (it.check != null && !it.ord ? ' class="checklist"' : "") + ">"; st.push({ ind: it.ind, tag: tag }); }
      else h += "</li>";
      h += "<li" + (it.check != null ? ' data-checked="' + it.check + '"' : "") + ">" + mdInline(it.text);
    });
    while (st.length) h += "</li></" + st.pop().tag + ">";
    return h;
  }
  var CALLOUT_NAME = { key: "Key idea", warn: "Careful", tip: "Tip", q: "Question" };
  function toMd(root) { return mdBlocks(root, 0).replace(/\n{3,}/g, "\n\n").trim() + "\n"; }
  function mdBlocks(node, depth) {
    var s = "", inl = "";
    var flushInl = function () { if (inl.trim()) s += inl.trim() + "\n\n"; inl = ""; };
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { inl += c.nodeValue; continue; }
      if (c.nodeType !== 1) continue;
      var t = c.tagName;
      if (t === "DIV" && c.getAttribute("data-kind") === "yt") { flushInl(); s += "https://www.youtube.com/watch?v=" + c.getAttribute("data-id") + "\n\n"; continue; }
      if (t === "DIV" && c.getAttribute("data-kind") === "diagram") { flushInl(); s += "```mermaid\n" + c.getAttribute("data-src") + "\n```\n\n"; continue; }
      if (/^H[1-3]$/.test(t)) { flushInl(); s += "#".repeat(+t[1]) + " " + mdInl(c).trim() + "\n\n"; }
      else if (t === "P") { flushInl(); var p = mdInl(c).trim(); if (p) s += p + "\n\n"; }
      else if (t === "UL" || t === "OL") { flushInl(); s += mdList(c, depth) + "\n"; }
      else if (t === "BLOCKQUOTE") { flushInl(); s += mdBlocks(c, depth).trim().split("\n").map(function (l) { return "> " + l; }).join("\n") + "\n\n"; }
      else if (t === "DIV" && c.classList.contains("callout")) { flushInl(); s += ("**" + (CALLOUT_NAME[c.getAttribute("data-kind")] || "Note") + ":** " + mdBlocks(c, depth).trim()).split("\n").map(function (l) { return "> " + l; }).join("\n") + "\n\n"; }
      else if (t === "PRE") { flushInl(); s += "```\n" + c.textContent.replace(/\n$/, "") + "\n```\n\n"; }
      else if (t === "HR") { flushInl(); s += "---\n\n"; }
      else if (t === "TABLE") { flushInl(); s += mdTable(c) + "\n\n"; }
      else if (t === "IMG") { flushInl(); s += "![" + (c.getAttribute("alt") || "") + "](" + (c.getAttribute("src") || "") + ")\n\n"; }
      else if (t === "DIV") { flushInl(); s += mdBlocks(c, depth); }
      else inl += mdInl({ firstChild: c, nextSibling: null, childNodes: [c] }, true);
    }
    flushInl();
    return s;
  }
  function mdInl(node, single) {
    var s = "", kids = single ? [node.firstChild] : node.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.nodeType === 3) { s += c.nodeValue.replace(/\s+/g, " "); continue; }
      if (c.nodeType !== 1) continue;
      var t = c.tagName, inner = function () { return mdInl(c); };
      if (c.classList.contains("math")) { var dd = c.hasAttribute("data-block") ? "$$" : "$"; s += dd + c.getAttribute("data-tex") + dd; }
      else if (t === "STRONG" || t === "B") s += wrapMd("**", inner());
      else if (t === "EM" || t === "I") s += wrapMd("*", inner());
      else if (t === "S" || t === "STRIKE" || t === "DEL") s += wrapMd("~~", inner());
      else if (t === "CODE") s += "`" + c.textContent + "`";
      else if (t === "A") s += "[" + inner() + "](" + (c.getAttribute("href") || "") + ")";
      else if (t === "BR") s += "  \n";
      else if (t === "IMG") s += "![" + (c.getAttribute("alt") || "") + "](" + (c.getAttribute("src") || "") + ")";
      else if (t === "MARK" || (t === "SPAN" && c.style.backgroundColor && !/transparent/.test(c.style.backgroundColor))) s += wrapMd("==", inner());
      else if (t === "UL" || t === "OL") s += "\n" + mdList(c, 1);
      else s += inner();
    }
    return s;
  }
  function wrapMd(m, x) { var a = x.match(/^\s*/)[0], b = x.match(/\s*$/)[0], core = x.trim(); return core ? a + m + core + m + b : x; }
  function mdList(list, depth) {
    var s = "", n = parseInt(list.getAttribute("start"), 10) || 1, chk = list.classList.contains("checklist");
    [].forEach.call(list.children, function (li) {
      if (li.tagName !== "LI") return;
      var nested = "", text = "";
      [].forEach.call(li.childNodes, function (c) {
        if (c.nodeType === 1 && (c.tagName === "UL" || c.tagName === "OL")) nested += mdList(c, depth + 1);
        else if (c.nodeType === 1 && c.tagName === "P") text += mdInl(c) + " ";
        else text += c.nodeType === 3 ? c.nodeValue.replace(/\s+/g, " ") : mdInl({ childNodes: [c] });
      });
      var mark = list.tagName === "OL" ? (n++) + ". " : chk ? "- [" + (li.getAttribute("data-checked") === "true" ? "x" : " ") + "] " : "- ";
      s += "  ".repeat(depth) + mark + text.trim() + "\n" + nested;
    });
    return s;
  }
  function mdTable(t) {
    var rows = [].slice.call(t.rows).map(function (r) { return [].slice.call(r.cells).map(function (c) { return mdInl(c).trim().replace(/\|/g, "\\|").replace(/\n/g, " "); }); });
    if (!rows.length) return "";
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var line = function (r) { var a = []; for (var i = 0; i < w; i++) a.push(r[i] || ""); return "| " + a.join(" | ") + " |"; };
    return [line(rows[0]), "| " + new Array(w).fill("---").join(" | ") + " |"].concat(rows.slice(1).map(line)).join("\n");
  }
});
