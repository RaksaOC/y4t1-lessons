/* Random quiz on the home page: a round button right of the light/dark button opens a dialog in the current theme.
   - First pick the subjects (Year 4 and Fast Track tabs) and how many questions. The subjects you read most recently
     are ticked for you (localStorage "hub-seen", written by search.js on every lesson page; "hub-progress-<page>" as
     a fallback).
   - Questions come straight from the chapter quiz banks (quizzes/<page>.js), drawn at random each time and weighted
     towards the chapters you've read, the more recently the more often. Unread chapters only fill in when needed.
   - Every question is asked as multiple choice with the answer shown at once: true/false statements as True/False,
     fill-ins with near-miss values, match/bucket/order as "which goes here". The last choice of subjects and count is kept in localStorage "hub-rq". */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var get = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  var DAY = 864e5, COUNTS = [5, 10, 20, 30], NMIN = 1, NMAX = 50;
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 16.9v.1"/></svg>';

  /* the subjects on this page, with their chapter titles (from the subject cards) */
  var SUBJECTS = [].slice.call(document.querySelectorAll("article.subj a.head[href$='.html']")).map(function (a) {
    var page = a.getAttribute("href").replace(/\.html$/, ""), art = a.closest("article"), chapters = {};
    art.querySelectorAll(".chapters a[href*='#ch']").forEach(function (c) { chapters[c.getAttribute("href").split("#ch")[1]] = c.textContent.trim(); });
    return { page: page, name: ($(".eyebrow", a) || a).textContent.trim(), chapters: chapters, group: art.closest(".group") ? art.closest(".group").id : "" };
  });

  var banks = {};
  function loadBank(page) {
    if (banks[page]) return banks[page];
    return (banks[page] = new Promise(function (ok) {
      var prev = window.QUIZ_BANK, s = document.createElement("script");
      s.src = "quizzes/" + page + ".js";
      s.onload = function () { var b = window.QUIZ_BANK; window.QUIZ_BANK = prev; ok(b && b.chapters ? b : null); };
      s.onerror = function () { window.QUIZ_BANK = prev; ok(null); };
      document.head.appendChild(s);
    }));
  }
  /* formulas: MathJax only when a question has one */
  var mj = null;
  function loadMath() {
    if (!mj) mj = new Promise(function (ok) {
      if (window.MathJax && MathJax.typesetPromise) return ok();
      window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]] }, svg: { fontCache: "global" }, startup: { ready: function () { MathJax.startup.defaultReady(); ok(); } } };
      var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"; s.async = true; document.head.appendChild(s);
    });
    return mj;
  }

  /* ---------- what you've read ---------- */
  function readInfo(page, nCh) {
    var seen = get("hub-seen", {})[page] || null, prog = parseInt(get("hub-progress-" + page, 0), 10) || 0;
    return { seen: seen, prog: prog, last: seen ? seen.t : 0, n: nCh };
  }
  /* how much a chapter should show up: read recently > read a while ago > probably read (scroll progress) > unread */
  function weight(info, ch, idx) {
    var t = info.seen && info.seen.ch && info.seen.ch[ch];
    if (t) { var age = (Date.now() - t) / DAY; return 4 + 6 / (1 + age); }
    if (info.prog && (idx + 0.5) / info.n * 100 <= info.prog) return 3;
    return 0.25;
  }
  function suggested() {
    var list = SUBJECTS.map(function (s) { var i = readInfo(s.page, 1); return { page: s.page, last: i.last, prog: i.prog }; });
    var recent = list.filter(function (x) { return x.last && Date.now() - x.last < 21 * DAY; }).sort(function (a, b) { return b.last - a.last; }).slice(0, 3);
    if (recent.length) return recent.map(function (x) { return x.page; });
    var read = list.filter(function (x) { return x.prog > 0; }).sort(function (a, b) { return b.prog - a.prog; }).slice(0, 3);
    return (read.length ? read : list.slice(0, 2)).map(function (x) { return x.page; });
  }
  /* weighted draw without replacement */
  function draw(pool, n) {
    var out = [];
    pool = pool.slice();
    while (out.length < n && pool.length) {
      var total = pool.reduce(function (a, c) { return a + c.w; }, 0), r = Math.random() * total, i = 0;
      while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  /* ---------- the dialog ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".rq-sep{align-self:center;opacity:.45;font-weight:300;font-size:22px;line-height:1;margin:0 2px;user-select:none}" +
    ".hub-ctl:has(.rq-btn){display:inline-flex;align-items:stretch;gap:8px}" +
    ".slidebar .rq-btn{flex:none;width:auto;min-width:40px;aspect-ratio:1;padding:0!important;margin:0;display:inline-grid;place-items:center;border-radius:50%!important}" +
    ".rq-btn svg{width:20px;height:20px}" +
    "dialog.rq{width:min(760px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;border:var(--bw2,2px) solid var(--box,var(--ink,#000));border-radius:var(--r-card,0);background:var(--card,var(--bg,#fff));color:var(--ink,#000);box-shadow:var(--pop,0 24px 70px rgba(0,0,0,.35));overflow:hidden;font-family:var(--f-body,inherit)}" +
    "dialog.rq[open]{display:flex;flex-direction:column;animation:rq-in .22s cubic-bezier(.2,.9,.3,1.12)}@keyframes rq-in{from{opacity:0;scale:.96}}" +
    "dialog.rq::backdrop{background:color-mix(in srgb,var(--bg,#fff) 35%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}" +
    ".rq-top{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid color-mix(in srgb,var(--ink,#000) 14%,transparent);flex:none}" +
    ".rq-top h2{margin:0;font-family:var(--f-display,inherit);font-weight:var(--dw,400);font-size:clamp(1.4rem,3vw,1.8rem);letter-spacing:var(--d3,0);line-height:1.05;flex:1;min-width:0}" +
    ".rq-x{font-size:20px;line-height:1;width:38px;height:38px;padding:0!important;display:grid;place-items:center}" +
    ".rq-body{padding:18px 20px 20px;display:grid;gap:16px;overflow-y:auto;overscroll-behavior:contain;flex:1 1 auto;min-height:0}" +
    ".rq-lbl{font-size:11.5px;font-weight:var(--w-lbl,800);letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#666);margin:0 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    ".rq-tabs{display:flex;gap:6px;margin:0 0 10px}.rq-tabs .btn{flex:1 1 0;justify-content:center;text-align:center}" +
    ".rq-chips,.rq-seg{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}" +
    ".rq-sec{display:grid;justify-items:center;text-align:center;gap:0}.rq-sec .rq-lbl{justify-content:center}.rq-sec .rq-tabs{width:100%}" +
    ".rq-subj .rq-lbl{width:100%;justify-content:space-between!important}" +
    ".rq-pick{text-transform:none;letter-spacing:0}" +
    ".rq-step{display:flex;align-items:center;gap:10px;margin-top:12px}" +
    ".rq-step .btn{width:40px;height:40px;padding:0!important;display:grid;place-items:center;font-size:20px;line-height:1;border-radius:50%!important}" +
    ".rq-step output{min-width:2.6ch;text-align:center;font-family:var(--f-display,inherit);font-size:28px;line-height:1;font-variant-numeric:tabular-nums}" +
    ".rq-note{font-size:13.5px;color:var(--muted,#666);margin:0}" +
    ".rq-foot{display:flex;justify-content:flex-end;gap:8px;padding:14px 20px;border-top:1px solid color-mix(in srgb,var(--ink,#000) 14%,transparent);flex:none}" +
    ".rq-foot .rq-l{margin-right:auto}" +
    ".rq-go{font-size:15px!important;padding:10px 26px!important}" +
    "dialog.rq .btn.on,dialog.rq .btn.primary{background:var(--fill,var(--ink,#000));color:var(--on-fill,var(--bg,#fff));border-color:var(--fill,var(--ink,#000))}" +
    "dialog.rq .btn:disabled{opacity:.45}" +
    ".rq-meta{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--muted,#666)}" +
    ".rq-bar{height:4px;background:var(--faint,#e3e3e3);border-radius:4px;overflow:hidden}.rq-bar s{display:block;height:100%;background:var(--hi,var(--ink,#000));text-decoration:none;transition:width .3s}" +
    ".rq-q{font-size:clamp(17px,2.3vw,20px);line-height:1.5;font-weight:600}" +
    ".rq-k{display:block;font-size:13px;font-weight:600;color:var(--muted,#666);margin-bottom:6px}" +
    ".rq-fill{display:block;margin-top:8px;font-weight:400}" +
    ".rq-under{margin:8px 0 0}" +
    ".rq-blank{display:inline-block;min-width:3em;border-bottom:2px solid currentColor;text-align:center;opacity:.6}" +
    ".rq-opts{display:grid;gap:8px}" +
    "dialog.rq .rq-opt{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;padding:11px 14px!important;font-size:15.5px;line-height:1.45;font-weight:500;white-space:normal;height:auto}" +
    ".rq-let{flex:none;display:inline-grid;place-items:center;width:1.7em;height:1.7em;border-radius:min(var(--r-in,0px),8px);border:1px solid currentColor;font-size:12px;opacity:.75}" +
    "dialog.rq .rq-opt:disabled{opacity:1;cursor:default}" +
    "dialog.rq .rq-opt.ok{background:color-mix(in srgb,var(--ok,#2e9e5b) 22%,var(--card,var(--bg,#fff)));border-color:var(--ok,#2e9e5b)}" +
    "dialog.rq .rq-opt.bad{background:color-mix(in srgb,var(--bad,#d64545) 22%,var(--card,var(--bg,#fff)));border-color:var(--bad,#d64545)}" +
    "dialog.rq .rq-opt.dim{opacity:.55}" +
    ".rq-fb{font-size:14.5px;line-height:1.5;padding:10px 14px;background:var(--surface-2,#f4f4f4);border-radius:min(var(--r-in,0px),10px)}" +
    ".rq-fb a{color:inherit;font-weight:700;white-space:nowrap}" +
    ".rq-end{text-align:center;justify-items:center}.rq-big{font-family:var(--f-display,inherit);font-size:clamp(2.6rem,8vw,3.6rem);line-height:1}" +
    ".rq-miss{text-align:left;width:100%;display:grid;gap:6px}" +
    ".rq-miss a{display:grid;gap:2px;padding:9px 12px;border:1px solid var(--ctl,var(--box,#000));border-radius:min(var(--r-in,0px),10px);color:inherit;text-decoration:none;font-size:14px}" +
    ".rq-miss a:hover{background:var(--surface-2,#f4f4f4)}.rq-miss small{font-size:12px;color:var(--muted,#666)}" +
    "@media (prefers-reduced-motion: reduce){dialog.rq[open]{animation:none}}";
  document.head.appendChild(css);

  var dlg = document.createElement("dialog");
  dlg.className = "rq"; dlg.setAttribute("aria-label", "Random quiz");
  document.body.appendChild(dlg);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); }); /* click outside */

  var S = { picked: null, n: 10, tab: null };
  function top() { return '<div class="rq-top"><h2>Random quiz</h2><button class="btn rq-x" type="button" data-a="close" aria-label="Close">×</button></div>'; }

  function setup() {
    var keep = get("hub-rq", null), sug = suggested();
    if (!S.picked) S.picked = keep && keep.p && keep.p.length ? keep.p.filter(function (p) { return SUBJECTS.some(function (s) { return s.page === p; }); }) : sug;
    if (!S.picked.length) S.picked = sug;
    if (keep && keep.n >= NMIN && keep.n <= NMAX && !S.touchedN) S.n = keep.n;
    /* Year 4 and Fast Track tabs; picks are kept across tabs. It opens on the tab with most of your picks. */
    var TABS = [["y4", "Year 4"], ["ft", "Fast Track"]].filter(function (t) { return SUBJECTS.some(function (s) { return s.group === t[0]; }); });
    if (!S.tab || !TABS.some(function (t) { return t[0] === S.tab; })) {
      var most = TABS.map(function (t) { return [t[0], SUBJECTS.filter(function (s) { return s.group === t[0] && S.picked.indexOf(s.page) > -1; }).length]; }).sort(function (a, b) { return b[1] - a[1]; });
      S.tab = most.length ? most[0][0] : "";
    }
    var tabs = TABS.length > 1 ? '<div class="rq-tabs" role="tablist">' + TABS.map(function (t) {
      return '<button type="button" role="tab" class="btn sm' + (t[0] === S.tab ? " on" : "") + '" data-tab="' + t[0] + '" aria-selected="' + (t[0] === S.tab) + '">' + t[1] + "</button>";
    }).join("") + "</div>" : "";
    var chips = SUBJECTS.filter(function (s) { return !tabs || s.group === S.tab; }).map(function (s) {
      var on = S.picked.indexOf(s.page) > -1;
      return '<button type="button" class="btn sm' + (on ? " on" : "") + '" data-s="' + s.page + '" aria-pressed="' + on + '">' + esc(s.name) + "</button>";
    }).join("");
    dlg.innerHTML = top() + '<div class="rq-body">' +
      '<div class="rq-sec rq-subj"><p class="rq-lbl"><span>Subjects</span><button type="button" class="btn sm rq-pick" data-a="suggest">Pick for me</button></p>' + tabs + '<div class="rq-chips" role="tabpanel">' + chips + '</div></div>' +
      '<div class="rq-sec"><p class="rq-lbl"><span>Questions</span></p><div class="rq-seg">' + COUNTS.map(function (c) { return '<button type="button" class="btn sm' + (c === S.n ? " on" : "") + '" data-n="' + c + '" aria-pressed="' + (c === S.n) + '">' + c + "</button>"; }).join("") + "</div>" +
      '<div class="rq-step" role="group" aria-label="Number of questions"><button type="button" class="btn" data-step="-1" aria-label="One fewer"' + (S.n <= NMIN ? " disabled" : "") + '>−</button><output aria-live="polite">' + S.n + '</output><button type="button" class="btn" data-step="1" aria-label="One more"' + (S.n >= NMAX ? " disabled" : "") + ">+</button></div></div>" +
      "</div>" + '<div class="rq-foot"><button type="button" class="btn primary rq-go" data-a="start"' + (S.picked.length ? "" : " disabled") + ">Start</button></div>";
  }

  /* ---------- every question as multiple choice ---------- */
  var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var plain = function (h) { var d = document.createElement("div"); d.innerHTML = h; return d.textContent.replace(/\s+/g, " ").trim(); };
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
  function asMCQ(q) {
    var why = q.why || "", out = [];
    switch (q.t) {
      case "mc": out.push({ q: q.q, opts: q.o.slice(), a: q.a, why: why }); break;
      case "ms": {
        var bad = q.o.filter(function (o, i) { return q.a.indexOf(i) < 0; });
        q.a.forEach(function (i) { out.push(mcq(q.q, q.o[i], bad, why)); });
        break;
      }
      case "tf": q.s.forEach(function (x) { out.push({ q: x[0], opts: ["True", "False"], a: x[1] ? 0 : 1, why: why }); }); break;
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
        q.pairs.forEach(function (p) { out.push(mcq(p[0], p[1], rights, why)); });
        break;
      }
      case "bucket": q.items.forEach(function (it) { out.push(mcq(it[0], q.buckets[it[1]], q.buckets, why)); }); break;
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

  var R = null; /* the run: { qs, at, picked: [chosen index per question] } */
  function start() {
    set("hub-rq", { p: S.picked, n: S.n });
    dlg.innerHTML = top() + '<div class="rq-body"><p class="rq-note">Picking questions…</p></div>';
    Promise.all(S.picked.map(loadBank)).then(function (bs) {
      var pool = [];
      bs.forEach(function (b, k) {
        if (!b) return;
        var subj = SUBJECTS.filter(function (s) { return s.page === S.picked[k]; })[0], chs = Object.keys(b.chapters), info = readInfo(subj.page, chs.length);
        chs.forEach(function (ch, idx) {
          var w = weight(info, ch, idx), src = subj.name + " · " + (subj.chapters[ch] || "Chapter " + ch);
          b.chapters[ch].forEach(function (q) { var m = asMCQ(q); if (m.length) pool.push({ w: w, m: m, src: src, href: subj.page + ".html#ch" + ch }); });
        });
      });
      var qs = draw(pool, S.n).map(function (x) { var m = pick(x.m); m.src = x.src; m.href = x.href; return m; });
      if (!qs.length) { dlg.innerHTML = top() + '<div class="rq-body"><p class="rq-note">No questions for those subjects yet.</p></div><div class="rq-foot"><button class="btn" type="button" data-a="setup">Back</button></div>'; return; }
      R = { qs: qs, at: 0, chose: qs.map(function () { return -1; }) };
      ask();
    });
  }
  var LET = "ABCD";
  function ask() {
    var m = R.qs[R.at], done = R.chose[R.at] > -1, score = R.chose.filter(function (c, i) { return c === R.qs[i].a; }).length;
    if (!m) return end();
    dlg.innerHTML = top() + '<div class="rq-body">' +
      '<div class="rq-meta"><span>Question ' + (R.at + 1) + " of " + R.qs.length + " · " + esc(m.src) + '</span><span>' + score + " right</span></div>" +
      '<div class="rq-bar"><s style="width:' + Math.round(R.at / R.qs.length * 100) + '%"></s></div>' +
      '<div class="rq-q">' + m.q + "</div>" +
      '<div class="rq-opts" role="group">' + m.opts.map(function (o, i) {
        var cls = !done ? "" : i === m.a ? " ok" : i === R.chose[R.at] ? " bad" : " dim";
        return '<button type="button" class="btn rq-opt' + cls + '" data-o="' + i + '"' + (done ? " disabled" : "") + '><b class="rq-let">' + LET[i] + "</b><span>" + o + "</span></button>";
      }).join("") + "</div>" +
      (done ? '<div class="rq-fb ' + (R.chose[R.at] === m.a ? "ok" : "bad") + '"><b>' + (R.chose[R.at] === m.a ? "Right." : "Not quite.") + "</b> " + (m.why ? m.why + " " : "") + '<a href="' + m.href + '">Open lesson →</a></div>' : "") +
      "</div>" +
      '<div class="rq-foot"><button class="btn rq-l" type="button" data-a="setup">Change subjects</button>' +
      (done ? '<button class="btn primary" type="button" data-a="next">' + (R.at === R.qs.length - 1 ? "See results" : "Next") + "</button>" : "") + "</div>";
    typeset();
    var f = $(done ? "[data-a=next]" : ".rq-opt", dlg); if (f) f.focus({ preventScroll: true });
  }
  function answer(i) { if (R.chose[R.at] > -1) return; R.chose[R.at] = i; ask(); }
  function end() {
    var right = R.chose.filter(function (c, i) { return c === R.qs[i].a; }).length, miss = R.qs.filter(function (m, i) { return R.chose[i] !== m.a; });
    dlg.innerHTML = top() + '<div class="rq-body rq-end"><span class="rq-big">' + right + " / " + R.qs.length + "</span>" +
      '<p class="rq-note">' + (miss.length ? "Worth another look:" : "All right. Nice.") + "</p>" +
      (miss.length ? '<div class="rq-miss">' + miss.map(function (m) { return '<a href="' + m.href + '">' + esc(plain(m.q.replace(/<span class="rq-/g, ' <span class="rq-')).slice(0, 120)) + '<small>' + esc(m.src) + "</small></a>"; }).join("") + "</div>" : "") + "</div>" +
      '<div class="rq-foot"><button class="btn rq-l" type="button" data-a="setup">Change subjects</button><button class="btn primary" type="button" data-a="start">New quiz</button></div>';
  }
  function typeset() {
    if (!/\\\(|\\\[/.test(dlg.innerHTML)) return;
    loadMath().then(function () { MathJax.typesetPromise([dlg]).catch(function () {}); });
  }
  dlg.addEventListener("keydown", function (e) {
    if (!R || !$(".rq-q", dlg) || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toUpperCase(), i = LET.indexOf(k) > -1 ? LET.indexOf(k) : "1234".indexOf(e.key);
    if (i > -1 && i < R.qs[R.at].opts.length && R.chose[R.at] < 0) { e.preventDefault(); answer(i); }
    else if ((e.key === "ArrowRight" || e.key === "Enter") && R.chose[R.at] > -1 && !e.target.closest("a")) { e.preventDefault(); R.at++; ask(); }
  });

  dlg.addEventListener("click", function (e) {
    var b = e.target.closest("[data-a],[data-s],[data-n],[data-tab],[data-o],[data-step]");
    if (!b || !dlg.contains(b)) return;
    if (b.dataset.o) { answer(+b.dataset.o); return; }
    if (b.dataset.s) { var p = b.dataset.s, i = S.picked.indexOf(p); if (i > -1) S.picked.splice(i, 1); else S.picked.push(p); setup(); return; }
    if (b.dataset.n) { S.n = +b.dataset.n; S.touchedN = true; setup(); return; }
    if (b.dataset.step) { S.n = Math.max(NMIN, Math.min(NMAX, S.n + +b.dataset.step)); S.touchedN = true; setup(); var f = $('[data-step="' + b.dataset.step + '"]', dlg); if (f && !f.disabled) f.focus(); return; }
    if (b.dataset.tab) { S.tab = b.dataset.tab; setup(); return; }
    var a = b.dataset.a;
    if (a === "close") dlg.close();
    else if (a === "suggest") { S.picked = suggested(); setup(); }
    else if (a === "start") start();
    else if (a === "setup") setup();
    else if (a === "next") { R.at++; ask(); }
  });

  function openDlg() { S.picked = null; S.tab = null; S.touchedN = false; setup(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }

  /* the button: right of the light/dark button, after a divider (themes.js builds that bar) */
  function mount() {
    var mode = $(".slidebar .look-bar #theme-btn"), look = mode && mode.closest(".look");
    if (!look || $(".rq-btn")) return !!look;
    var sep = document.createElement("span"); sep.className = "rq-sep"; sep.textContent = "|"; sep.setAttribute("aria-hidden", "true");
    var b = document.createElement("button"); b.type = "button"; b.className = "btn rq-btn"; b.innerHTML = ICON;
    b.setAttribute("aria-label", "Random quiz"); b.title = "Random quiz";
    b.addEventListener("click", openDlg);
    look.after(sep, b);
    return true;
  }
  if (!mount()) { var n = 0, iv = setInterval(function () { if (mount() || ++n > 40) clearInterval(iv); }, 100); }
  window.StudyHubQuiz = { open: openDlg };
})();
