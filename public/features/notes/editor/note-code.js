/* Colours for code blocks. The words are coloured by the browser's highlight API, so the note's text itself is never touched:
   nothing extra is saved, copied or undone. HubHl.paint(list of <pre>, langOf, window) colours them; the colours are in note-extra.css. */
(function () {
  "use strict";
  var C = "abstract as async await break case catch class const continue debugger default delete do else enum export extends finally for from function if implements import in instanceof interface let new of package private protected public return static super switch this throw throws try typeof var void while with yield";
  var KW = {
    py: "and as assert async await break class continue def del elif else except finally for from global if import in is lambda match case nonlocal not or pass raise return try while with yield None True False self",
    js: C + " null undefined true false NaN", ts: C + " null undefined true false type readonly keyof declare namespace satisfies string number boolean any unknown never",
    java: C + " null true false int long double float boolean char byte short final native synchronized transient volatile record var String",
    c: "auto break case char const continue default do double else enum extern float for goto if inline int long register return short signed sizeof static struct switch typedef union unsigned void volatile while include define ifdef ifndef endif NULL bool true false",
    sql: "select from where insert into values update set delete create table drop alter add primary key foreign references not null unique default index view join left right inner outer full on group by order having limit offset as and or in is like between distinct union all case when then else end exists count sum avg min max with asc desc int integer text varchar date boolean",
    sh: "if then else elif fi for while do done in case esac function return exit export local echo cd ls mkdir rm cp mv sudo npm npx node git docker pip python python3 curl ssh cat grep sed awk chmod source set",
    php: C + " echo null true false array foreach endforeach endif use namespace require require_once include isset empty fn match",
    go: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false string int int64 float64 bool byte rune error make new append len",
    rust: "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while i32 i64 u8 u32 u64 usize f64 bool str String Vec Option Some None Result Ok Err",
    json: "true false null"
  };
  KW.cpp = KW.c + " class namespace using template typename public private protected new delete this virtual override try catch throw nullptr std string vector cout cin endl auto constexpr";
  var SETS = {}; Object.keys(KW).forEach(function (k) { SETS[k] = new Set(KW[k].split(" ")); });
  var HASH = { py: 1, sh: 1, php: 1 }, SLASH = { js: 1, ts: 1, java: 1, c: 1, cpp: 1, php: 1, go: 1, rust: 1, css: 1, json: 1 };
  function tokens(l, s) {
    var out = [], m, re;
    if (l === "text" || s.length > 60000) return out;
    if (l === "html") {
      re = /(<!--[\s\S]*?(?:-->|$))|(<\/?)([\w:-]+)|([\w:-]+)(?==["'])|("[^"]*"|'[^']*')|(\/?>)|(&[\w#]+;)/g; var inTag = false;
      while ((m = re.exec(s))) {
        if (m[1]) out.push([m.index, re.lastIndex, "com"]); else if (m[2]) { inTag = true; out.push([m.index, m.index + m[2].length, "op"], [m.index + m[2].length, re.lastIndex, "kw"]); }
        else if (m[4] && inTag) out.push([m.index, re.lastIndex, "fn"]); else if (m[5] && inTag) out.push([m.index, re.lastIndex, "str"]); else if (m[6]) { inTag = false; out.push([m.index, re.lastIndex, "op"]); } else if (m[7]) out.push([m.index, re.lastIndex, "num"]);
      } return out;
    }
    if (l === "css") {
      re = /(\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"|'[^'\n]*')|(@[\w-]+)|(--?[\w-]+|[\w-]+)(?=\s*:[^{}]*[;}\n])|(#[\da-f]{3,8}\b|-?\d*\.?\d+(?:%|[a-z]+)?)|([.#]?[\w-]+)(?=[^{};]*\{)/gi;
      while ((m = re.exec(s))) out.push([m.index, re.lastIndex, m[1] ? "com" : m[2] ? "str" : m[3] ? "kw" : m[4] ? "fn" : m[5] ? "num" : "typ"]); return out;
    }
    var parts = ["(" + (l === "py" ? "\"\"\"[\\s\\S]*?(?:\"\"\"|$)|'''[\\s\\S]*?(?:'''|$)|" : "") + (l === "js" || l === "ts" ? "`(?:\\\\[\\s\\S]|[^`\\\\])*(?:`|$)|" : "") + "\"(?:\\\\.|[^\"\\\\\\n])*\"?|'(?:\\\\.|[^'\\\\\\n])*'?)"];
    var com = []; if (HASH[l]) com.push("#[^\\n]*"); if (SLASH[l]) com.push("\\/\\/[^\\n]*", "\\/\\*[\\s\\S]*?(?:\\*\\/|$)"); if (l === "sql") com.push("--[^\\n]*", "\\/\\*[\\s\\S]*?(?:\\*\\/|$)");
    parts.unshift("(" + (com.length ? com.join("|") : "(?!)") + ")"); parts.push("(\\b0x[\\da-f]+\\b|\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?\\w?\\b)", "([@$]?[A-Za-z_][\\w]*)", "([-+*/%=<>!&|^~?:]+)");
    re = new RegExp(parts.join("|"), "gi"); var set = SETS[l] || SETS.js, ci = l === "sql", last = "";
    while ((m = re.exec(s))) {
      var t = "", w = m[4], e = re.lastIndex;
      if (m[1]) t = "com"; else if (m[2]) t = l === "json" && /^\s*:/.test(s.slice(e, e + 20)) ? "fn" : "str"; else if (m[3]) t = "num"; else if (m[5]) t = "op";
      else if (set.has(ci ? w.toLowerCase() : w)) t = "kw"; else if (/^@/.test(w)) t = "typ"; else if (/^\$/.test(w)) t = "typ"; else if (last === "class" || last === "def" || last === "function" || last === "fn" || last === "func") t = last === "class" ? "typ" : "fn"; else if (/^\s*\(/.test(s.slice(e, e + 8))) t = "fn"; else if (/^[A-Z][a-z]\w*$/.test(w)) t = "typ";
      if (w) last = w; if (t) out.push([m.index, e, t]); if (re.lastIndex === m.index) re.lastIndex++;
    }
    return out;
  }
  var KINDS = ["kw", "fn", "str", "num", "com", "typ", "op"];
  function paint(list, langOf, win) {
    win = win || window; if (!(win.CSS && win.CSS.highlights && win.Highlight)) return; var by = {}; KINDS.forEach(function (k) { by[k] = []; });
    list.forEach(function (pre) {
      var nodes = [], text = "", w = pre.ownerDocument.createTreeWalker(pre, 5); /* text and elements */
      while (w.nextNode()) { var n = w.currentNode; if (n.nodeType === 3) { nodes.push([text.length, n]); text += n.nodeValue; } else if (n.tagName === "BR") text += "\n"; }
      if (!nodes.length) return; var i = 0;
      tokens(langOf(pre), text).forEach(function (t) {
        while (i < nodes.length - 1 && nodes[i + 1][0] <= t[0]) i++; var j = i; while (j < nodes.length - 1 && nodes[j + 1][0] < t[1]) j++;
        var a = nodes[i], b = nodes[j]; try { var r = pre.ownerDocument.createRange(); r.setStart(a[1], Math.min(t[0] - a[0], a[1].length)); r.setEnd(b[1], Math.min(t[1] - b[0], b[1].length)); by[t[2]].push(r); } catch (e) {}
      });
    });
    KINDS.forEach(function (k) { var h = new win.Highlight(); by[k].forEach(function (r) { h.add(r); }); win.CSS.highlights.set("hl-" + k, h); });
  }
  window.HubHl = { paint: paint, tokens: tokens };
})();
