/* Tidy's sorter: puts loose notes into folders by what the notes say.
   There is no list of subjects. A group is a folder you already have, or a few notes that share the same words, named after those words.
   Adapted from Tidy (https://github.com/cheyrotana/tidy), MIT licence, (c) 2026 Chey Rotana: see tidy-license.txt.
   TidySort.sortNotes(notes [{ id, title, text, folder }], folders [{ id, name, parent }])
     -> { groups: [{ folder: id or null for a new one, name, notes: [ids] }], left: [ids] } */
var TidySort = (function () {
  "use strict";
  var ALIKE = 0.07, CLEAR = 0.04, FEW = 5, TITLE = 3;
  var set = function (s) { return new Set(s.split(" ")); };
  var STOP = set("the and for from with your you our this that are was were not all has have had can will would should could may might must they them their its his her him she which when what who how where why than then there here been being into onto over under also more most some any each other such only about after before between because while these those does did done doing use used using but out one two three four five new per via etc very just like get got make made need needs want take see say said come came goes going went lot let still even much many every both same too own off yes now today tomorrow yesterday well good best better first last next back way thing things really always never maybe");
  /* words that say what kind of page it is, or when, not what it is about */
  var DULL = set("note notes untitled title page part chapter chapters lesson lessons lecture lectures session week weekly day daily month year date time morning evening january february march april june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday old copy draft final version updated edited rev file files document documents image photo picture screenshot link video audio page example examples sample test demo summary question questions answer answers key idea ideas term terms topic topics point points step steps list lists todo task tasks item items checklist goal goals action plan result results finding findings member members decision decisions concept important info detail details introduction overview conclusion review data work project stuff misc other general random personal private school university class course subject study student students teacher read write learn learnt understand explain simply help show add set put keep start end work works working call called give given find mean means include includes including different number kind type several write wrote");
  var cap = function (s) { return s.replace(/(^|\s)\p{L}/gu, function (c) { return c.toUpperCase(); }); };
  var one = function (w) { return w.length > 4 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; };
  var key = function (s) { return s.normalize("NFC").toLowerCase().replace(/^\s*\d+[\s.)_-]+(?=\p{L})/u, "").split(/[^\p{L}\p{M}\p{N}+#]+/u).filter(Boolean).map(one).join(" "); };
  var dull = function (w) { return STOP.has(w) || DULL.has(w) || DULL.has(w + "s"); };
  var empty = function (name) { return key(name).split(" ").every(function (w) { return !w || dull(w) || /^\d+$/.test(w); }); };

  /* word -> how often, the title counting for more */
  function wordsOf(n) {
    var m = new Map(), add = function (s, k) { (s.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}]{3,}/gu) || []).forEach(function (w) { w = one(w); if (!dull(w)) m.set(w, (m.get(w) || 0) + k); }); };
    add(n.title, TITLE); add(n.text, 1);
    return new Map(Array.from(m).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 400));
  }
  /* rare words weigh more than common ones; every note ends up the same length */
  function weigher(all) {
    var df = new Map(); all.forEach(function (m) { m.forEach(function (_, w) { df.set(w, (df.get(w) || 0) + 1); }); });
    return function (m) {
      var v = new Map(), sum = 0;
      m.forEach(function (n, w) { var x = (1 + Math.log(n)) * Math.log(1 + all.length / (df.get(w) || 1)); v.set(w, x); sum += x * x; });
      sum = Math.sqrt(sum) || 1; v.forEach(function (x, w) { v.set(w, x / sum); }); return v;
    };
  }
  /* how alike two notes are. One shared word is only enough when it is in a title */
  function alike(a, b) {
    var s = 0, n = 0, t = false; if (a.v.size > b.v.size) { var x = a; a = b; b = x; }
    a.v.forEach(function (p, w) { var q = b.v.get(w); if (q) { s += p * q; n++; if (a.t.has(w) || b.t.has(w)) t = true; } });
    return n > 1 || t ? s : 0;
  }
  /* the closest groups join, again and again, until none are close enough on average */
  function cluster(list) {
    var n = list.length, S = new Float32Array(n * n), pairs = [], own = list.map(function (_, i) { return i; }), sets = list.map(function (_, i) { return [i]; });
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) { var s = alike(list[i], list[j]); S[i * n + j] = S[j * n + i] = s; if (s >= ALIKE) pairs.push([s, i, j]); }
    pairs.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (p) {
      var a = own[p[1]], b = own[p[2]]; if (a === b || S[a * n + b] < ALIKE * sets[a].length * sets[b].length) return;
      for (var k = 0; k < n; k++) S[k * n + a] = S[a * n + k] = S[a * n + k] + S[b * n + k];
      sets[b].forEach(function (x) { own[x] = a; sets[a].push(x); }); sets[b] = [];
    });
    return sets.filter(function (x) { return x.length > 1; }).map(function (x) { return x.map(function (i) { return list[i]; }); });
  }
  /* one to three words in a row that most of the notes have. When no words fit most of them, the best ones, and only the notes that have them */
  function nameOf(list) {
    var seen = new Map();
    list.forEach(function (x) {
      var mine = new Map(), scan = function (s, k) {
        s.split(/[.,;:!?()\[\]"\n\r|/]+/).forEach(function (part) {
          var w = part.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean).map(one);
          for (var i = 0; i < w.length; i++) for (var l = 1; l < 4 && i + l <= w.length; l++) { if (w[i + l - 1].length < 3 || dull(w[i + l - 1])) break; var p = w.slice(i, i + l).join(" "); mine.set(p, (mine.get(p) || 0) + k); }
        });
      };
      scan(x.n.title, 4); scan(x.n.text, 1);
      mine.forEach(function (c, p) { var e = seen.get(p) || { has: [], score: 0 }; e.has.push(x); e.score += Math.min(c, 8); seen.set(p, e); });
    });
    var rank = Array.from(seen).filter(function (e) { return e[1].has.length > 1; }).map(function (e) {
      return { p: e[0], has: e[1].has, score: e[1].score * (e[1].has.length / list.length) * (0.6 + 0.4 * e[0].split(" ").length) };
    }).sort(function (a, b) { return b.score - a.score || b.p.length - a.p.length; });
    var best = rank.filter(function (r) { return r.has.length >= list.length * 0.6; })[0] || rank[0]; if (!best) return null;
    return { name: spell(best.p, list), notes: best.has.length >= list.length * 0.6 ? list : best.has };
  }
  /* as the notes write it: DevOps stays DevOps */
  function spell(p, list) {
    var re = new RegExp("(?<!\\p{L})" + p.split(" ").map(function (w) { return w + "s?"; }).join("[^\\p{L}\\p{N}]+") + "(?!\\p{L})", "giu"), n = new Map();
    list.forEach(function (x) { ((x.n.title + "\n" + x.n.text).normalize("NFKC").match(re) || []).forEach(function (s) { s = cap(s.replace(/\s+/g, " ")); n.set(s, (n.get(s) || 0) + 1); }); });
    var top = Array.from(n).sort(function (a, b) { return b[1] - a[1]; })[0]; return top ? top[0] : cap(p);
  }

  function sortNotes(notes, folders) {
    var byId = new Map(folders.map(function (f) { return [f.id, f]; })), into = new Map(), names = new Map();
    var depth = function (f) { for (var d = 0; f.parent && byId.has(f.parent) && d < 50; d++) f = byId.get(f.parent); return d; };
    folders.slice().sort(function (a, b) { return depth(a) - depth(b); }).forEach(function (f) { var k = key(f.name); if (!empty(f.name) && !names.has(k)) names.set(k, f); });
    /* a folder called "Week 2" says nothing: its notes speak for the folder around it */
    var home = function (id) { var f = byId.get(id); for (var i = 0; f && empty(f.name) && byId.has(f.parent) && i < 50; i++) f = byId.get(f.parent); return f ? f.id : id; };
    var all = notes.map(function (n) { return { n: n, w: wordsOf(n), t: new Set(wordsOf({ title: n.title, text: "" }).keys()) }; }), weigh = weigher(all.map(function (x) { return x.w; }));
    all.forEach(function (x) { x.v = weigh(x.w); });
    var filed = function (x) { return x.n.folder && byId.has(x.n.folder); }, loose = all.filter(function (x) { return !filed(x); });
    var known = all.filter(function (x) { return filed(x) && x.w.size >= FEW; }).map(function (x) { return { x: x, to: home(x.n.folder) }; });
    /* 1. the note names a folder: in its title, or more than once in its text */
    loose.forEach(function (x) {
      var t = " " + key(x.n.title) + " ", b = " " + key(x.n.text) + " ", best = null;
      names.forEach(function (f, k) { var s = (t.indexOf(" " + k + " ") >= 0 ? 10 : 0) + Math.min(b.split(" " + k + " ").length - 1, 5); if (s > 1 && (!best || s > best.s || (s === best.s && k.length > best.k.length))) best = { s: s, k: k, f: f }; });
      if (best) { into.set(x, best.f.id); if (best.s >= 10 && x.w.size >= FEW) known.push({ x: x, to: best.f.id }); }
    });
    /* 2. it reads like what one folder already holds, and clearly more than the others */
    loose.forEach(function (x) {
      if (into.has(x) || x.w.size < FEW) return;
      var by = new Map(); known.forEach(function (k) { if (!by.has(k.to)) by.set(k.to, []); by.get(k.to).push(alike(x, k.x)); });
      var r = Array.from(by).map(function (e) { var top = e[1].sort(function (a, b) { return b - a; }).slice(0, 3); return [e[0], top.reduce(function (a, b) { return a + b; }, 0) / top.length]; }).sort(function (a, b) { return b[1] - a[1]; });
      if (r[0] && r[0][1] >= ALIKE && r[0][1] - (r[1] ? r[1][1] : 0) >= CLEAR) into.set(x, r[0][0]);
    });
    /* 3. the rest make groups of their own */
    var groups = new Map(), put = function (id, name, xs) { var k = id ? "f:" + id : "n:" + key(name); if (!groups.has(k)) groups.set(k, { folder: id || null, name: name, notes: [] }); xs.forEach(function (x) { into.set(x, id || name); groups.get(k).notes.push(x.n.id); }); };
    into.forEach(function (id, x) { put(id, byId.get(id).name, [x]); });
    cluster(loose.filter(function (x) { return !into.has(x); })).forEach(function (list) { var g = nameOf(list), f = g && names.get(key(g.name)); if (g) put(f ? f.id : null, f ? f.name : g.name, g.notes); });
    /* 4. a note left over joins a new group when it has the group's name and one more of its words */
    loose.forEach(function (x) {
      if (into.has(x)) return; var t = " " + key(x.n.title + " " + x.n.text) + " ", best = null;
      groups.forEach(function (g) { if (g.folder || t.indexOf(" " + key(g.name) + " ") < 0) return; var s = 0; all.forEach(function (y) { if (g.notes.indexOf(y.n.id) >= 0) s = Math.max(s, alike(x, y)); }); if (s && (!best || s > best.s)) best = { s: s, g: g }; });
      if (best) { into.set(x, best.g.name); best.g.notes.push(x.n.id); }
    });
    return {
      groups: Array.from(groups.values()).sort(function (a, b) { return (a.folder === null) - (b.folder === null) || b.notes.length - a.notes.length || a.name.localeCompare(b.name); }),
      left: loose.filter(function (x) { return !into.has(x); }).map(function (x) { return x.n.id; })
    };
  }
  return { sortNotes: sortNotes };
})();
