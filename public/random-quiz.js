/* Random quiz on the home page: a round button right of the light/dark button opens a dialog in the current theme.
   - First pick the subjects and how many questions: the Year 4 / Fast Track tabs down the left, that course's subjects
     stacked beside them, and a vertical slider for the count on the right, in steps of 5 (5 to 50). The subjects you read most recently
     are ticked for you (localStorage "hub-seen", written by search.js on every lesson page; "hub-progress-<page>" as
     a fallback).
   - Questions come straight from the chapter quiz banks (quizzes/<page>.js), drawn at random each time and weighted
     towards the chapters you've read, the more recently the more often. Unread chapters only fill in when needed.
   - Every question is asked as multiple choice with the answer shown at once: true/false statements as True/False,
     fill-ins with near-miss values, match/bucket/order as "which goes here". The last choice of subjects and count is kept in localStorage "hub-rq".
   - At the end: every question grouped under its subject, with your answer, right or wrong, the right one, why, and a
     link to the lesson. "Save result" keeps it (localStorage "hub-rq-saved", newest first, up to 40); "Saved results"
     on the setup screen lists them to open again or delete. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var get = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  var DAY = 864e5, NMIN = 5, NMAX = 50, NSTEP = 5;
  var snapN = function (n) { return Math.max(NMIN, Math.min(NMAX, Math.round((+n || 10) / NSTEP) * NSTEP)); };
  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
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
    "dialog.rq{width:min(880px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;border:var(--bw2,2px) solid var(--box,var(--ink,#000));border-radius:var(--r-card,0);background:var(--card,var(--bg,#fff));color:var(--ink,#000);box-shadow:var(--pop,0 24px 70px rgba(0,0,0,.35));overflow:hidden;font-family:var(--f-body,inherit)}" +
    "dialog.rq[open]{display:flex;flex-direction:column;animation:rq-in .22s cubic-bezier(.2,.9,.3,1.12)}@keyframes rq-in{from{opacity:0;scale:.96}}" +
    "dialog.rq::backdrop{background:color-mix(in srgb,var(--bg,#fff) 35%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}" +
    ".rq-top{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid color-mix(in srgb,var(--ink,#000) 14%,transparent);flex:none}" +
    ".rq-top h2{margin:0;font-family:var(--f-display,inherit);font-weight:var(--dw,400);font-size:clamp(1.4rem,3vw,1.8rem);letter-spacing:var(--d3,0);line-height:1.05;flex:1;min-width:0}" +
    ".rq-x{font-size:20px;line-height:1;width:38px;height:38px;padding:0!important;display:grid;place-items:center}" +
    ".rq-body{padding:18px 20px 20px;display:grid;gap:16px;overflow-y:auto;overscroll-behavior:contain;flex:1 1 auto;min-height:0}" +
    ".rq-lbl{font-size:11.5px;font-weight:var(--w-lbl,800);letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#666);margin:0 0 8px;display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    /* setup: course tabs | subjects stacked | the count on a vertical slider */
    ".rq-setup{grid-template-columns:auto minmax(0,1fr) auto;align-items:stretch;gap:0}" +
    ".rq-setup.one{grid-template-columns:minmax(0,1fr) auto}" +
    ".rq-col{display:flex;flex-direction:column;min-width:0;padding:0 20px}.rq-col:first-child{padding-left:0}.rq-col:last-child{padding-right:0}" +
    ".rq-col+.rq-col{border-left:1px solid color-mix(in srgb,var(--ink,#000) 14%,transparent)}" +
    ".rq-tabs{display:flex;flex-direction:column;gap:8px;min-width:150px}.rq-tabs .btn{justify-content:flex-start;text-align:left;width:100%}" +
    ".rq-chips{display:flex;flex-direction:column;gap:8px}" +
    "dialog.rq .rq-chips .btn{display:flex;align-items:center;gap:10px;width:100%;justify-content:flex-start;text-align:left;white-space:normal;height:auto;padding:10px 14px!important}" +
    ".rq-chk{flex:none;width:18px;height:18px;border-radius:min(var(--r-in,0px),5px);border:1.5px solid currentColor;display:grid;place-items:center;opacity:.8}" +
    ".rq-chk svg{width:12px;height:12px;opacity:0}.btn.on .rq-chk svg{opacity:1}" +
    ".rq-pick{text-transform:none;letter-spacing:0}" +
    ".rq-setup .rq-lbl{min-height:34px;margin-bottom:10px}" +
    ".rq-count{align-items:center;text-align:center;--th:26px;--len:250px}" +
    ".rq-count .rq-lbl{justify-content:center}" +
    ".rq-n{font-family:var(--f-display,inherit);font-size:40px;line-height:1;font-variant-numeric:tabular-nums;margin:2px 0 14px}" +
    ".rq-vs{display:flex;align-items:stretch;gap:12px;height:var(--len)}" +
    /* the native range turned upright (writing-mode): 5 at the bottom, 50 at the top; the track is its background */
    ".rq-vs input{-webkit-appearance:none;appearance:none;writing-mode:vertical-lr;direction:rtl;width:var(--th);height:100%;margin:0;padding:0;cursor:pointer;background:" +
      "linear-gradient(to top,var(--fill,var(--ink,#000)) calc(var(--th)/2 + (100% - var(--th)) * var(--p)),var(--faint,#ddd) 0) center/6px calc(100% - var(--th)) no-repeat}" +
    ".rq-vs input:focus-visible{outline:2px solid var(--hi,var(--ink,#000));outline-offset:4px;border-radius:20px}" +
    ".rq-vs input::-webkit-slider-runnable-track{background:none;border:0}" +
    ".rq-vs input::-webkit-slider-thumb{-webkit-appearance:none;width:var(--th);height:var(--th);border-radius:50%;background:var(--card,var(--bg,#fff));border:3px solid var(--fill,var(--ink,#000));box-shadow:0 2px 8px rgba(0,0,0,.25);transition:scale .12s}" +
    ".rq-vs input:active::-webkit-slider-thumb{scale:1.12}" +
    ".rq-vs input::-moz-range-track{background:none;border:0}" +
    ".rq-vs input::-moz-range-thumb{width:var(--th);height:var(--th);box-sizing:border-box;border-radius:50%;background:var(--card,var(--bg,#fff));border:3px solid var(--fill,var(--ink,#000));box-shadow:0 2px 8px rgba(0,0,0,.25)}" +
    /* a mark per step beside it, lined up with where the thumb stops; click one to jump there */
    ".rq-ticks{list-style:none;margin:0;padding:calc(var(--th)/2) 0;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start}" +
    ".rq-ticks li{height:0;display:flex;align-items:center}" +
    ".rq-ticks button{all:unset;cursor:pointer;display:flex;align-items:center;gap:7px;font-size:12.5px;line-height:1;color:var(--muted,#666);font-variant-numeric:tabular-nums;padding:3px 4px;border-radius:4px}" +
    ".rq-ticks button::before{content:'';width:8px;height:1.5px;background:currentColor;opacity:.6}" +
    ".rq-ticks button:hover{color:var(--ink,#000)}.rq-ticks button.on{color:var(--ink,#000);font-weight:800}.rq-ticks button.on::before{width:12px;opacity:1}" +
    ".rq-ticks button:focus-visible{outline:2px solid var(--hi,var(--ink,#000))}" +
    /* phones: the three stack, the slider lies down */
    "@media (max-width:640px){.rq-setup,.rq-setup.one{grid-template-columns:1fr;gap:18px}.rq-col{padding:0!important;border:0!important}" +
      ".rq-tabs{flex-direction:row;min-width:0}.rq-tabs .btn{flex:1 1 0;justify-content:center;text-align:center}" +
      ".rq-count{--len:100%}.rq-vs{flex-direction:column;height:auto;width:100%;gap:6px}" +
      ".rq-vs input{writing-mode:horizontal-tb;direction:ltr;width:100%;height:var(--th);background:linear-gradient(to right,var(--fill,var(--ink,#000)) calc(var(--th)/2 + (100% - var(--th)) * var(--p)),var(--faint,#ddd) 0) center/calc(100% - var(--th)) 6px no-repeat}" +
      ".rq-ticks{flex-direction:row-reverse;padding:0 calc(var(--th)/2)}.rq-ticks li{width:0;height:auto;justify-content:center}.rq-ticks button{flex-direction:column;gap:4px}.rq-ticks button::before{width:1.5px;height:7px}.rq-ticks button.on::before{width:1.5px;height:10px}}" +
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
    ".rq-end{align-content:start}.rq-sum{display:grid;justify-items:center;text-align:center;gap:8px}.rq-big{font-family:var(--f-display,inherit);font-size:clamp(2.6rem,8vw,3.6rem);line-height:1}" +
    ".rq-filter{display:flex;gap:6px;margin-top:4px}" +
    /* the review: a section per subject, a card per question */
    ".rq-groups{display:grid;gap:22px}" +
    ".rq-gh{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:0 0 8px;margin:0 0 10px;border-bottom:var(--bw2,2px) solid var(--box,var(--ink,#000))}" +
    ".rq-gh h3{margin:0;font-family:var(--f-display,inherit);font-weight:var(--dw,400);font-size:clamp(1.1rem,2.4vw,1.35rem);line-height:1.15}" +
    ".rq-gs{font-size:13px;font-weight:700;color:var(--muted,#666);white-space:nowrap;font-variant-numeric:tabular-nums}" +
    ".rq-rows{list-style:none;margin:0;padding:0;display:grid;gap:10px}" +
    ".rq-r{display:grid;gap:8px;padding:12px 14px;border:1px solid var(--ctl,var(--box,#000));border-left:4px solid var(--ok,#2e9e5b);border-radius:min(var(--r-in,0px),10px);text-align:left}" +
    ".rq-r.bad{border-left-color:var(--bad,#d64545)}" +
    ".rq-rq{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:start}" +
    ".rq-rn{font-size:12px;font-variant-numeric:tabular-nums;color:var(--muted,#666);padding-top:3px;min-width:1.6em}" +
    ".rq-rt{font-size:15px;line-height:1.5;font-weight:600}" +
    ".rq-mk{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--ok,#2e9e5b)}.rq-r.bad .rq-mk{background:var(--bad,#d64545)}.rq-mk svg{width:14px;height:14px}" +
    ".rq-ans{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 12px;align-items:baseline;font-size:14.5px;line-height:1.45;padding-left:calc(1.6em + 10px)}" +
    ".rq-k2{font-size:11.5px;font-weight:var(--w-lbl,800);letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#666);white-space:nowrap}" +
    ".rq-you{padding:4px 9px;border-radius:min(var(--r-in,0px),8px);border:1px solid var(--ok,#2e9e5b);background:color-mix(in srgb,var(--ok,#2e9e5b) 16%,var(--card,var(--bg,#fff)))}" +
    ".rq-you.bad{border-color:var(--bad,#d64545);background:color-mix(in srgb,var(--bad,#d64545) 16%,var(--card,var(--bg,#fff)))}" +
    ".rq-you b{display:inline-grid;place-items:center;min-width:1.5em;margin-right:4px;font-size:12px;opacity:.8}" +
    ".rq-why{margin:0;font-size:13.5px;line-height:1.5;color:var(--muted,#666);padding-left:calc(1.6em + 10px)}" +
    ".rq-open{justify-self:start;margin-left:calc(1.6em + 10px);font-size:13px;font-weight:700;color:var(--link,inherit)}" +
    ".rq-groups.only-bad .rq-r.ok,.rq-groups.only-bad .rq-g.clean{display:none}" +
    /* saved results */
    ".rq-saved{display:grid;gap:8px}.rq-sv{display:flex;align-items:stretch;gap:8px}" +
    ".rq-svo{all:unset;box-sizing:border-box;flex:1;min-width:0;cursor:pointer;display:flex;align-items:center;gap:14px;padding:10px 14px;border:1px solid var(--ctl,var(--box,#000));border-radius:min(var(--r-in,0px),10px)}" +
    ".rq-svo:hover{background:var(--surface-2,#f4f4f4)}.rq-svo:focus-visible{outline:2px solid var(--hi,var(--ink,#000))}" +
    ".rq-svs{font-family:var(--f-display,inherit);font-size:22px;line-height:1;font-variant-numeric:tabular-nums;min-width:3.6ch}" +
    ".rq-svt{display:grid;gap:2px;min-width:0}.rq-svt b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rq-svt small{font-size:12px;color:var(--muted,#666)}" +
    "@media (max-width:640px){.rq-ans{grid-template-columns:1fr;padding-left:0}.rq-why{padding-left:0}.rq-open{margin-left:0}.rq-foot{flex-wrap:wrap}}" +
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
    if (keep && keep.n && !S.touchedN) S.n = keep.n;
    S.n = snapN(S.n);
    /* Year 4 and Fast Track tabs; picks are kept across tabs. It opens on the tab with most of your picks. */
    var TABS = [["y4", "Year 4"], ["ft", "Fast Track"]].filter(function (t) { return SUBJECTS.some(function (s) { return s.group === t[0]; }); });
    if (!S.tab || !TABS.some(function (t) { return t[0] === S.tab; })) {
      var most = TABS.map(function (t) { return [t[0], SUBJECTS.filter(function (s) { return s.group === t[0] && S.picked.indexOf(s.page) > -1; }).length]; }).sort(function (a, b) { return b[1] - a[1]; });
      S.tab = most.length ? most[0][0] : "";
    }
    var tabs = TABS.length > 1 ? '<div class="rq-tabs" role="tablist" aria-orientation="vertical">' + TABS.map(function (t) {
      return '<button type="button" role="tab" class="btn sm' + (t[0] === S.tab ? " on" : "") + '" data-tab="' + t[0] + '" aria-selected="' + (t[0] === S.tab) + '">' + t[1] + "</button>";
    }).join("") + "</div>" : "";
    var chips = SUBJECTS.filter(function (s) { return !tabs || s.group === S.tab; }).map(function (s) {
      var on = S.picked.indexOf(s.page) > -1;
      return '<button type="button" class="btn sm' + (on ? " on" : "") + '" data-s="' + s.page + '" aria-pressed="' + on + '"><i class="rq-chk" aria-hidden="true">' + TICK + "</i>" + esc(s.name) + "</button>";
    }).join("");
    var steps = [];
    for (var v = NMAX; v >= NMIN; v -= NSTEP) steps.push(v);
    dlg.innerHTML = top() + '<div class="rq-body rq-setup' + (tabs ? "" : " one") + '">' +
      (tabs ? '<div class="rq-col"><p class="rq-lbl"><span>Course</span></p>' + tabs + "</div>" : "") +
      '<div class="rq-col rq-subj"><p class="rq-lbl"><span>Subjects</span><button type="button" class="btn sm rq-pick" data-a="suggest">Pick for me</button></p><div class="rq-chips" role="tabpanel">' + chips + "</div></div>" +
      '<div class="rq-col rq-count"><p class="rq-lbl"><span>Questions</span></p><output class="rq-n" aria-hidden="true">' + S.n + "</output>" +
      '<div class="rq-vs"><input type="range" min="' + NMIN + '" max="' + NMAX + '" step="' + NSTEP + '" value="' + S.n + '" aria-label="Number of questions" style="--p:' + ((S.n - NMIN) / (NMAX - NMIN)) + '">' +
      '<ol class="rq-ticks">' + steps.map(function (v) { return '<li><button type="button" tabindex="-1" data-n="' + v + '"' + (v === S.n ? ' class="on"' : "") + ">" + v + "</button></li>"; }).join("") + "</ol></div></div>" +
      "</div>" + '<div class="rq-foot">' + (saved().length ? '<button type="button" class="btn rq-l" data-a="saved">Saved results (' + saved().length + ")</button>" : "") +
      '<button type="button" class="btn primary rq-go" data-a="start"' + (S.picked.length ? "" : " disabled") + ">Start</button></div>";
  }
  /* the slider moves without redrawing the dialog (that would drop the drag) */
  function showN(n) {
    S.n = snapN(n); S.touchedN = true;
    var r = $(".rq-vs input", dlg), o = $(".rq-n", dlg);
    if (r) { r.value = S.n; r.style.setProperty("--p", (S.n - NMIN) / (NMAX - NMIN)); }
    if (o) o.textContent = S.n;
    dlg.querySelectorAll(".rq-ticks button").forEach(function (t) { t.classList.toggle("on", +t.dataset.n === S.n); });
  }
  dlg.addEventListener("input", function (e) { if (e.target.matches(".rq-vs input")) showN(e.target.value); });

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
          b.chapters[ch].forEach(function (q) { var m = asMCQ(q); if (m.length) pool.push({ w: w, m: m, src: src, subj: subj.name, ch: subj.chapters[ch] || "Chapter " + ch, href: subj.page + ".html#ch" + ch }); });
        });
      });
      var qs = draw(pool, S.n).map(function (x) { var m = pick(x.m); m.src = x.src; m.subj = x.subj; m.ch = x.ch; m.href = x.href; return m; });
      if (!qs.length) { dlg.innerHTML = top() + '<div class="rq-body"><p class="rq-note">No questions for those subjects yet.</p></div><div class="rq-foot"><button class="btn" type="button" data-a="setup">Back</button></div>'; return; }
      R = { qs: qs, at: 0, chose: qs.map(function () { return -1; }), t: Date.now(), saved: false };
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
  /* ---------- results: grouped by subject ---------- */
  var SAVE_KEY = "hub-rq-saved", SAVE_MAX = 40;
  var saved = function () { return get(SAVE_KEY, []); };
  /* a run as plain data, the same shape whether it was just played or saved */
  function record() {
    return { id: R.t, t: R.t, items: R.qs.map(function (m, i) { return { q: m.q, opts: m.opts, a: m.a, c: R.chose[i], why: m.why || "", subj: m.subj || (m.src || "").split(" · ")[0], ch: m.ch || "", href: m.href }; }) };
  }
  var dateOf = function (t) { return new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); };
  var MARK = { ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>' };
  function review(rec) {
    var groups = [], by = {};
    rec.items.forEach(function (it, i) { if (!by[it.subj]) { by[it.subj] = { name: it.subj, rows: [] }; groups.push(by[it.subj]); } by[it.subj].rows.push([it, i]); });
    var right = rec.items.filter(function (it) { return it.c === it.a; }).length, wrongN = rec.items.length - right;
    return '<div class="rq-sum"><span class="rq-big">' + right + " / " + rec.items.length + "</span>" +
      '<p class="rq-note">' + (wrongN ? wrongN + (wrongN === 1 ? " to look at again" : " to look at again") : "All right. Nice.") + " · " + esc(dateOf(rec.t)) + "</p>" +
      (wrongN ? '<div class="rq-filter" role="group" aria-label="Show"><button type="button" class="btn sm on" data-f="all" aria-pressed="true">All</button><button type="button" class="btn sm" data-f="bad" aria-pressed="false">Mistakes only</button></div>' : "") + "</div>" +
      '<div class="rq-groups">' + groups.map(function (g) {
        var ok = g.rows.filter(function (r) { return r[0].c === r[0].a; }).length;
        return '<section class="rq-g' + (ok === g.rows.length ? " clean" : "") + '"><header class="rq-gh"><h3>' + esc(g.name) + '</h3><span class="rq-gs">' + ok + " / " + g.rows.length + " right</span></header><ol class=\"rq-rows\">" +
          g.rows.map(function (r) {
            var it = r[0], good = it.c === it.a, mine = it.c > -1 ? it.opts[it.c] : null;
            return '<li class="rq-r ' + (good ? "ok" : "bad") + '"><div class="rq-rq"><b class="rq-rn">' + (r[1] + 1) + '</b><div class="rq-rt">' + it.q + '</div><i class="rq-mk" aria-label="' + (good ? "Right" : "Wrong") + '">' + MARK[good ? "ok" : "bad"] + "</i></div>" +
              '<div class="rq-ans"><span class="rq-k2">Your answer</span><span class="rq-you ' + (good ? "ok" : "bad") + '">' + (mine != null ? "<b>" + LET[it.c] + "</b> " + mine : "No answer") + "</span>" +
              (good ? "" : '<span class="rq-k2">Right answer</span><span class="rq-you ok"><b>' + LET[it.a] + "</b> " + it.opts[it.a] + "</span>") + "</div>" +
              (it.why ? '<p class="rq-why">' + it.why + "</p>" : "") +
              '<a class="rq-open" href="' + esc(it.href) + '">' + (it.ch ? esc(it.ch) + " · " : "") + "Open lesson →</a></li>";
          }).join("") + "</ol></section>";
      }).join("") + "</div>";
  }
  function end() {
    var rec = record();
    dlg.innerHTML = top() + '<div class="rq-body rq-end">' + review(rec) + "</div>" +
      '<div class="rq-foot"><button class="btn rq-l" type="button" data-a="setup">Change subjects</button>' +
      '<button class="btn" type="button" data-a="save"' + (R.saved ? " disabled" : "") + ">" + (R.saved ? "Saved ✓" : "Save result") + "</button>" +
      '<button class="btn primary" type="button" data-a="start">New quiz</button></div>';
    typeset();
  }
  function saveRun() {
    if (!R || R.saved) return;
    var list = saved().filter(function (x) { return x.id !== R.t; });
    list.unshift(record());
    set(SAVE_KEY, list.slice(0, SAVE_MAX));
    R.saved = true;
    var b = $("[data-a=save]", dlg); if (b) { b.textContent = "Saved ✓"; b.disabled = true; }
  }
  /* the saved results: newest first; open one to see it again, or delete it */
  function savedList() {
    var list = saved();
    dlg.innerHTML = top() + '<div class="rq-body"><p class="rq-lbl"><span>Saved results</span></p>' +
      (list.length ? '<div class="rq-saved">' + list.map(function (r) {
        var right = r.items.filter(function (it) { return it.c === it.a; }).length, subs = [];
        r.items.forEach(function (it) { if (subs.indexOf(it.subj) < 0) subs.push(it.subj); });
        return '<div class="rq-sv"><button type="button" class="rq-svo" data-open="' + r.id + '"><span class="rq-svs">' + right + " / " + r.items.length + "</span><span class=\"rq-svt\"><b>" + esc(subs.join(", ")) + "</b><small>" + esc(dateOf(r.t)) + "</small></span></button>" +
          '<button type="button" class="btn sm rq-del" data-del="' + r.id + '" aria-label="Delete this result">Delete</button></div>';
      }).join("") + "</div>" : '<p class="rq-note">Nothing saved yet. Finish a quiz and press “Save result”.</p>') + "</div>" +
      '<div class="rq-foot"><button class="btn rq-l" type="button" data-a="setup">Back</button></div>';
  }
  function openSaved(id) {
    var rec = saved().filter(function (r) { return String(r.id) === String(id); })[0];
    if (!rec) return savedList();
    dlg.innerHTML = top() + '<div class="rq-body rq-end">' + review(rec) + "</div>" +
      '<div class="rq-foot"><button class="btn rq-l" type="button" data-a="saved">All saved results</button><button class="btn" type="button" data-del="' + rec.id + '">Delete</button><button class="btn primary" type="button" data-a="setup">New quiz</button></div>';
    typeset();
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
    var b = e.target.closest("[data-a],[data-s],[data-n],[data-tab],[data-o],[data-f],[data-open],[data-del]");
    if (!b || !dlg.contains(b)) return;
    if (b.dataset.o) { answer(+b.dataset.o); return; }
    if (b.dataset.f) { var g = $(".rq-groups", dlg); if (g) g.classList.toggle("only-bad", b.dataset.f === "bad"); dlg.querySelectorAll("[data-f]").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); return; }
    if (b.dataset.open) { openSaved(b.dataset.open); return; }
    if (b.dataset.del) { var id = b.dataset.del; set(SAVE_KEY, saved().filter(function (x) { return String(x.id) !== String(id); })); if (R && String(R.t) === id) R.saved = false; savedList(); return; }
    if (b.dataset.s) { var p = b.dataset.s, i = S.picked.indexOf(p); if (i > -1) S.picked.splice(i, 1); else S.picked.push(p); setup(); return; }
    if (b.dataset.n) { showN(b.dataset.n); return; }
    if (b.dataset.tab) { S.tab = b.dataset.tab; setup(); return; }
    var a = b.dataset.a;
    if (a === "close") dlg.close();
    else if (a === "suggest") { S.picked = suggested(); setup(); }
    else if (a === "start") start();
    else if (a === "setup") setup();
    else if (a === "next") { R.at++; ask(); }
    else if (a === "save") saveRun();
    else if (a === "saved") savedList();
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
