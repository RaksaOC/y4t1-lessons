/* Search this lesson, Spotlight style, plus keyboard shortcuts for the panel's tools.
   - A search button sits to the right of "All subjects". It (or Space, or /) opens a blurred overlay with one search box.
     Every heading, paragraph, list item, table cell and caption on the page is searchable; all the words typed must
     appear. Results show their section and a snippet; Enter or a click scrolls there and highlights the words.
   - Recent searches are kept per page in this browser (localStorage "hub-search:<page>").
   - Shortcuts (no modifier keys, not while typing, and paused while the Annotate toolbar is open, since it has its
     own single-letter keys): Space or / search · B all subjects · C contents · T theme · D light/dark · S download ·
     F full screen · L listen · V voice · A annotate · N my notes. They're not listed anywhere: each tool's tooltip
     shows its key, like "Listen (L)". */
(function () {
  "use strict";
  var PAGE = window.LESSON_PAGE || (location.pathname.split("/").pop() || "").replace(/\.html?$/, "").replace(/^lessons$/, "index") || "index";
  var HKEY = "hub-search:" + PAGE, MAXH = 10;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var norm = function (s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';

  var css = document.createElement("style");
  css.textContent =
    ".hub-row .hub-back.btn{flex:1 1 auto;min-width:0;margin:0;display:flex;align-items:center;justify-content:flex-start;gap:6px}" +
    ".hub-row{margin:0 0 10px}" +
    ".srch{position:fixed;inset:0;z-index:9000}" +
    ".srch[hidden]{display:none}" +
    ".srch-scrim{position:absolute;inset:0;background:color-mix(in srgb,var(--bg,#fff) 30%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);animation:srch-fade .18s ease}" +
    ".srch-panel{position:absolute;left:50%;top:max(12px,13vh);width:min(680px,calc(100vw - 24px));max-height:min(620px,calc(100dvh - max(12px,13vh) - 16px));display:flex;flex-direction:column;translate:-50% 0;" +
    "background:color-mix(in srgb,var(--card,var(--bg,#fff)) 84%,transparent);-webkit-backdrop-filter:blur(26px) saturate(1.7);backdrop-filter:blur(26px) saturate(1.7);" +
    "border:1px solid color-mix(in srgb,var(--ink,#000) 16%,transparent);border-radius:max(14px,min(var(--r-card,16px),24px));box-shadow:0 28px 90px rgba(0,0,0,.34),0 2px 8px rgba(0,0,0,.12);overflow:hidden;color:var(--ink,#000);animation:srch-pop .2s cubic-bezier(.2,.9,.3,1.15)}" +
    ".srch-bar{display:flex;align-items:center;gap:12px;padding:16px 18px}" +
    ".srch-bar svg{width:24px;height:24px;flex:none;opacity:.6}" +
    ".srch-bar input{flex:1;min-width:0;font:400 clamp(19px,2.4vw,23px)/1.2 var(--f-body,inherit);border:0!important;outline:0;background:transparent!important;color:inherit;padding:2px 0!important;box-shadow:none!important;border-radius:0!important}" +
    ".srch-bar input:focus,.srch-bar input:focus-visible{outline:0!important;box-shadow:none!important}" +
    ".srch-bar input::placeholder{color:var(--muted,#777);opacity:.8}" +
    ".srch-bar input::-webkit-search-cancel-button{display:none}" +
    ".srch-n{font-size:12px;color:var(--muted,#777);white-space:nowrap}" +
    ".srch-body{overflow-y:auto;overscroll-behavior:contain;border-top:1px solid color-mix(in srgb,var(--ink,#000) 12%,transparent);padding:6px}" +
    ".srch-body:empty{display:none}" +
    ".srch-lbl{font-size:11px;font-weight:var(--w-lbl,800);letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#777);padding:10px 12px 4px;display:flex;justify-content:space-between;align-items:center}" +
    ".srch-lbl button{font:inherit;text-transform:none;letter-spacing:0;font-weight:600;background:none;border:0;color:var(--muted,#777);cursor:pointer;padding:0}" +
    ".srch-lbl button:hover{color:var(--ink,#000);text-decoration:underline}" +
    ".srch-it{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 10px;padding:9px 12px;border-radius:max(8px,min(var(--r-in,10px),14px));cursor:pointer;scroll-margin:6px}" +
    ".srch-it .t{font-size:12px;font-weight:700;color:var(--muted,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".srch-it .s{grid-column:1/-1;font-size:14.5px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}" +
    ".srch-it .h{font-size:15px;font-weight:600}" +
    ".srch-it .x{grid-row:1;grid-column:2;font:inherit;font-size:15px;line-height:1;background:none;border:0;color:var(--muted,#777);cursor:pointer;padding:2px 4px;border-radius:6px;opacity:0}" +
    ".srch-it:hover .x,.srch-it.on .x{opacity:1}" +
    ".srch-it mark{background:color-mix(in srgb,var(--hi,#ffd54a) 55%,transparent);color:inherit;border-radius:3px;padding:0 1px}" +
    ".srch-it.on{background:color-mix(in srgb,var(--ink,#000) 12%,transparent)}" +
    ".srch-empty{padding:18px 14px;color:var(--muted,#777);font-size:14.5px}" +
    "@keyframes srch-fade{from{opacity:0}}@keyframes srch-pop{from{opacity:0;scale:.97}}" +
    ".srch-flash{animation:srch-flash 2.4s ease}" +
    "@keyframes srch-flash{0%,30%{background:color-mix(in srgb,var(--hi,#ffd54a) 28%,transparent);box-shadow:0 0 0 6px color-mix(in srgb,var(--hi,#ffd54a) 28%,transparent)}}" +
    "::highlight(hub-search){background-color:var(--hi,#ffd54a);color:var(--on-hi,#000)}" +
    ".hub-tip{position:fixed;z-index:9500;pointer-events:none;padding:5px 9px;font:600 12px/1.3 var(--f-body,inherit);color:var(--on-fill,#fff);background:var(--fill,#000);border-radius:min(var(--r-in,6px),8px);box-shadow:0 6px 18px rgba(0,0,0,.25);white-space:nowrap;opacity:0;translate:-4px 0;transition:opacity .12s,translate .12s}" +
    ".hub-tip.on{opacity:1;translate:0 0}" +
    ".hub-tip b{font-weight:800;opacity:.8;margin-left:4px}" +
    "@media (prefers-reduced-motion: reduce){.srch-scrim,.srch-panel,.srch-flash{animation:none}.hub-tip{transition:none}}";
  document.head.appendChild(css);

  /* ---------- the search overlay ---------- */
  var box = document.createElement("div");
  box.className = "srch"; box.hidden = true;
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Search this lesson");
  var title = (($(".hero h1") || {}).textContent || document.title.split("·")[0]).trim();
  box.innerHTML = '<div class="srch-scrim"></div><div class="srch-panel"><div class="srch-bar">' + ICON +
    '<input type="search" autocomplete="off" spellcheck="false" aria-label="Search this lesson" aria-controls="srch-list" placeholder="Search ' + esc(title) + '"><span class="srch-n" aria-live="polite"></span></div>' +
    '<div class="srch-body" id="srch-list" role="listbox"></div></div>';
  document.body.appendChild(box);
  var input = $("input", box), list = $(".srch-body", box), count = $(".srch-n", box), lastFocus = null;

  var hist = function () { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch (e) { return []; } };
  var saveHist = function (h) { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0, MAXH))); } catch (e) { /* storage blocked */ } };
  function remember(q) { q = q.trim(); if (q.length < 2) return; var h = hist().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); }); h.unshift(q); saveHist(h); }

  /* The index: built when first opened (formulas and demos have drawn by then) */
  var INDEX = null;
  function build() {
    var main = $("main") || document.body, out = [];
    main.querySelectorAll("h1,h2,h3,h4,p,li,td,th,figcaption,dt,dd,blockquote").forEach(function (el) {
      if (el.closest("[data-xq],.xq,.srch,.tts-ui,.ann-ui,script,style,.kpis,.readout,.msg,.race,svg")) return;
      if (el.closest(".lab") && !/^(H4|P)$/.test(el.tagName)) return;
      if (/^(LI|TD|DD|BLOCKQUOTE)$/.test(el.tagName) && el.querySelector("p,ul,ol,table")) return;
      var text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (text.length < 2) return;
      var sub = el.closest("section.sub"), ch = el.closest("section.chapter"), where = "";
      var h3 = sub && $("h3", sub), h2 = ch && $("h2", ch), num = ch && $(".num", ch);
      if (h3) where = h3.textContent.trim();
      else if (h2) where = ((num ? num.textContent.trim() + " · " : "") + h2.textContent.trim());
      else where = title;
      if (h3 && num && !/^\d/.test(where)) where = num.textContent.trim() + " · " + where;
      out.push({ el: el, text: text, low: norm(text), where: where, head: /^H[1-4]$/.test(el.tagName) });
    });
    return out;
  }

  var shown = [], at = 0;
  function search(q) {
    var terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var phrase = norm(q.trim());
    /* every word in the block first; if no block has them all, the blocks with the most of them */
    function pass(need) {
      var res = [];
      INDEX.forEach(function (b, i) {
        var score = 0, hit = 0;
        for (var k = 0; k < terms.length; k++) {
          var t = terms[k], p = b.low.indexOf(t);
          if (p < 0) continue;
          hit++;
          while (p > -1) { score += /[a-z0-9]/.test(b.low[p - 1] || " ") ? 1 : 3; p = b.low.indexOf(t, p + t.length); }
        }
        if (hit < need) return;
        if (terms.length > 1 && b.low.indexOf(phrase) > -1) score += 8;
        score += hit * 10;
        if (b.head) score *= 4;
        res.push({ b: b, score: score, i: i, part: hit < terms.length });
      });
      return res;
    }
    var res = pass(terms.length);
    if (!res.length && terms.length > 1) res = pass(1);
    res.sort(function (a, c) { return c.score - a.score || a.i - c.i; });
    return res.slice(0, 50);
  }
  function snippet(text, terms) {
    var low = norm(text), first = text.length;
    terms.forEach(function (t) { var p = low.indexOf(t); if (p > -1 && p < first) first = p; });
    var start = Math.max(0, first - 50), end = Math.min(text.length, start + 190), s = text.slice(start, end);
    var lowS = low.slice(start, end), marks = [];
    terms.forEach(function (t) { var p = lowS.indexOf(t); while (p > -1) { marks.push([p, p + t.length]); p = lowS.indexOf(t, p + t.length); } });
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var html = "", pos = 0;
    marks.forEach(function (m) { if (m[0] < pos) return; html += esc(s.slice(pos, m[0])) + "<mark>" + esc(s.slice(m[0], m[1])) + "</mark>"; pos = m[1]; });
    html += esc(s.slice(pos));
    return (start > 0 ? "…" : "") + html + (end < text.length ? "…" : "");
  }
  function paint() {
    var q = input.value, terms = norm(q).split(/\s+/).filter(Boolean);
    at = 0;
    if (!terms.length) {
      var h = hist();
      shown = h.map(function (x) { return { q: x }; });
      count.textContent = "";
      list.innerHTML = h.length ? '<div class="srch-lbl"><span>Recent</span><button type="button" data-clear>Clear</button></div>' +
        h.map(function (x, i) { return '<div class="srch-it" role="option" data-i="' + i + '"><span class="h">' + esc(x) + '</span><button type="button" class="x" data-del="' + i + '" aria-label="Remove ' + esc(x) + '">×</button></div>'; }).join("") : "";
    } else {
      var r = search(q);
      shown = r;
      var secs = {}; r.forEach(function (x) { secs[x.b.where] = 1; });
      count.textContent = r.length && r[0].part ? "No exact match · closest" : r.length ? (r.length >= 50 ? "50+" : r.length) + (r.length === 1 ? " match" : " matches") + (Object.keys(secs).length > 1 ? " · " + Object.keys(secs).length + " sections" : "") : "";
      list.innerHTML = r.length ? r.map(function (x, i) {
        return '<div class="srch-it" role="option" data-i="' + i + '"><span class="t">' + esc(x.b.where) + '</span><span class="s">' + snippet(x.b.text, terms) + "</span></div>";
      }).join("") : '<div class="srch-empty">Nothing on this page matches "' + esc(q.trim()) + '".</div>';
    }
    mark();
  }
  function mark() {
    list.querySelectorAll(".srch-it").forEach(function (el, i) { el.classList.toggle("on", i === at); el.setAttribute("aria-selected", i === at ? "true" : "false"); });
    var on = list.querySelector(".srch-it.on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function choose(i) {
    var x = shown[i]; if (!x) return;
    if (x.q !== undefined) { input.value = x.q; paint(); input.focus(); return; }
    remember(input.value);
    var terms = norm(input.value).split(/\s+/).filter(Boolean);
    close(false);
    go(x.b.el, terms);
  }
  var HL = null;
  function go(el, terms) {
    for (var d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true;
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.classList.remove("srch-flash"); void el.offsetWidth; el.classList.add("srch-flash");
    setTimeout(function () { el.classList.remove("srch-flash"); }, 2600);
    if (window.CSS && CSS.highlights && window.Highlight) {
      var ranges = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while ((n = walk.nextNode())) {
        var low = norm(n.nodeValue);
        if (low.length !== n.nodeValue.length) continue;
        terms.forEach(function (t) { var p = low.indexOf(t); while (p > -1) { var r = new Range(); r.setStart(n, p); r.setEnd(n, p + t.length); ranges.push(r); p = low.indexOf(t, p + t.length); } });
      }
      HL = new Highlight(); ranges.forEach(function (r) { HL.add(r); }); CSS.highlights.set("hub-search", HL);
      clearTimeout(go.t); go.t = setTimeout(function () { CSS.highlights.delete("hub-search"); }, 6000);
    }
  }
  function open() {
    if (!box.hidden) { input.select(); return; }
    if (!INDEX) INDEX = build();
    lastFocus = document.activeElement;
    box.hidden = false;
    document.documentElement.style.overflow = "hidden";
    paint();
    input.focus(); input.select();
  }
  function close(refocus) {
    box.hidden = true;
    document.documentElement.style.overflow = "";
    if (refocus !== false && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  input.addEventListener("input", paint);
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (shown.length) { at = (at + 1) % shown.length; mark(); } }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (shown.length) { at = (at - 1 + shown.length) % shown.length; mark(); } }
    else if (e.key === "Enter") { e.preventDefault(); choose(at); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  });
  list.addEventListener("mousemove", function (e) { var it = e.target.closest(".srch-it"); if (it && +it.dataset.i !== at) { at = +it.dataset.i; mark(); } });
  list.addEventListener("click", function (e) {
    if (e.target.closest("[data-clear]")) { saveHist([]); paint(); input.focus(); return; }
    var del = e.target.closest("[data-del]");
    if (del) { var h = hist(); h.splice(+del.dataset.del, 1); saveHist(h); paint(); input.focus(); return; }
    var it = e.target.closest(".srch-it"); if (it) choose(+it.dataset.i);
  });
  $(".srch-scrim", box).addEventListener("click", function () { close(); });
  box.addEventListener("keydown", function (e) { if (e.key === "Tab") { e.preventDefault(); input.focus(); } });

  /* ---------- "All subjects" gets the buttons' look, and a search button beside it ---------- */
  function setupRow() {
    var back = $(".toc .hub-back");
    if (back) back.classList.add("btn");
    if ($(".srch-btn")) return;
    /* themes.js builds the theme bar when the page finishes parsing, which may be after this runs */
    var bar = $(".toc .look-bar");
    if (!bar && document.readyState !== "complete" && !setupRow.wait) { setupRow.wait = 1; document.addEventListener("DOMContentLoaded", setupRow); addEventListener("load", setupRow); return; }
    if (!bar && !back) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn srch-btn"; b.setAttribute("aria-label", "Search this lesson"); b.innerHTML = ICON;
    b.addEventListener("click", open);
    if (bar) bar.appendChild(b); else back.after(b);
  }

  /* ---------- shortcuts and their tooltips ---------- */
  var exportBox = function () { var d = $(".dl-btn"); return d && d.closest(".dl"); };
  var KEYS = [
    { k: " ", show: "Space", el: function () { return $(".srch-btn"); }, label: "Search", run: open },
    { k: "/", el: function () { return null; }, run: open },
    { k: "b", el: function () { return window.LESSON ? null : $(".toc .hub-back"); }, label: "All subjects" },
    { k: "c", el: function () { return null; }, run: function () { var pp = $("#pp"); if (matchMedia("(max-width:960px)").matches && pp) pp.click(); else { var d = $("#toc-d"); if (d) { d.open = true; var a = d.querySelector("a.active") || d.querySelector("a"); if (a) a.focus(); } } } },
    { k: "t", el: function () { return $("#look-btn"); }, label: "Theme" },
    { k: "d", el: function () { return null; }, run: function () { var t = $("#theme-btn"); if (t) t.click(); } },
    { k: "s", el: function () { return $(".dl-btn"); }, label: "Download" },
    { k: "f", el: function () { var d = exportBox(); return (d && $(".dl-fs", d)) || $(".dl-fs-only .dl-fs"); }, label: "Full screen" },
    { k: "l", el: function () { return $(".tts-go"); }, label: null },
    { k: "a", el: function () { return $(".ann-go"); }, label: "Annotate" },
    { k: "n", el: function () { return $(".ann-listbtn"); }, label: "My notes" },
    { k: "w", el: function () { var w = $(".toc .notes-btn"); return w && w.offsetParent ? w : null; }, label: "Notes" }
  ];
  /* the button you last clicked: Space shouldn't press it again (moving with Tab hands Space back to buttons) */
  var clicked = null;
  document.addEventListener("pointerdown", function (e) { clicked = e.target.closest ? e.target.closest("button,summary,[role=button],a.btn") : null; }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Tab" || /^Arrow/.test(e.key)) clicked = null; }, true);
  var typing = function (t) { return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  var annOpen = function () { if (window.LESSON && !LESSON.edit && document.documentElement.classList.contains("in-app")) return true; /* Studio: always there */ var d = $(".ann-dock"); return !!d && !d.hidden; };
  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    var key = e.key.length === 1 ? e.key.toLowerCase() : e.key, find = key === " " || key === "/" || e.code === "Slash";
    if (find && key !== " ") key = "/";
    if (e.defaultPrevented && !find) return;
    /* Space and / open search even while Annotate is open (its keys are letters) */
    if (!box.hidden || typing(e.target) || (annOpen() && !find) || $("dialog[open]")) return;
    if (e.shiftKey && key !== "/") return;
    if (key === " " && e.target.closest) {
      var fb = e.target.closest("button,summary,[role=button],a.btn");
      /* Space presses a button you moved to with the keyboard; a button that only has focus because you clicked it doesn't keep Space */
      if (fb) { if (fb !== clicked) return; fb.blur(); }
    }
    for (var i = 0; i < KEYS.length; i++) {
      var s = KEYS[i];
      if (s.k !== key) continue;
      var el = s.el();
      if (s.run) { e.preventDefault(); s.run(); return; }
      if (el && !el.disabled && el.offsetParent !== null) { e.preventDefault(); el.click(); }
      return;
    }
  }, true);

  var tip = document.createElement("div"); tip.className = "hub-tip"; tip.setAttribute("aria-hidden", "true"); document.body.appendChild(tip);
  var tipFor = null;
  function labelOf(s, el) {
    if (s.label) return s.label;
    var t = el.dataset.hubTitle || el.getAttribute("aria-label") || el.textContent || "";
    return t.replace(/\s+/g, " ").trim();
  }
  function showTip(el) {
    var s = el._hubKey; if (!s) return;
    if (el.title) { el.dataset.hubTitle = el.title; el.removeAttribute("title"); } /* our tip replaces the slow native one */
    tip.innerHTML = esc(labelOf(s, el)) + "<b>(" + esc(s.show || s.k.toUpperCase()) + ")</b>";
    var r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, x = r.right + 8, y = r.top + r.height / 2 - h / 2;
    if (x + w > innerWidth - 6) { x = Math.max(6, r.left + r.width / 2 - w / 2); y = r.bottom + 6; }
    tip.style.left = Math.round(x) + "px"; tip.style.top = Math.round(Math.max(6, y)) + "px";
    tip.classList.add("on"); tipFor = el;
  }
  function hideTip() { tip.classList.remove("on"); tipFor = null; }
  function tag() {
    KEYS.forEach(function (s) { var el = s.el(); if (el && !el._hubKey) { el._hubKey = s; el.setAttribute("aria-keyshortcuts", s.show || s.k.toUpperCase()); } });
  }
  document.addEventListener("pointerover", function (e) { if (e.pointerType === "touch") return; var el = e.target.closest && e.target.closest("*"); while (el && !el._hubKey) el = el.parentElement; if (el && el !== tipFor) showTip(el); else if (!el && tipFor) hideTip(); });
  document.addEventListener("focusin", function (e) { var el = e.target; if (el && el._hubKey && el.matches(":focus-visible")) showTip(el); });
  document.addEventListener("focusout", hideTip);
  addEventListener("scroll", hideTip, { passive: true, capture: true });
  document.addEventListener("pointerdown", hideTip);

  /* the other tools build their buttons as they load: keep tagging for a few seconds */
  function ready() { setupRow(); tag(); var n = 0, iv = setInterval(function () { tag(); if (++n > 20) clearInterval(iv); }, 300); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  /* ---------- reading history, for the flashcards on the home page ---------- */
  /* localStorage "hub-seen": { page: { t: last visit, ch: { chapter number: last time it was on screen } } } */
  (function () {
    var KEY = "hub-seen", chs = [].slice.call(document.querySelectorAll("section.chapter[id^=ch]")), timer = 0, dwell = {};
    function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function save(fn) { var d = load(); d[PAGE] = d[PAGE] || { t: 0, ch: {} }; fn(d[PAGE]); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage blocked */ } }
    save(function (p) { p.t = Date.now(); });
    function tick() {
      timer = 0;
      var mid = innerHeight * 0.45, cur = null;
      chs.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) cur = c; });
      if (!cur) return;
      var n = cur.id.slice(2);
      dwell[n] = (dwell[n] || 0) + 1;
      if (dwell[n] >= 3) save(function (p) { p.ch[n] = Date.now(); }); /* about 6 s of reading counts */
    }
    setInterval(function () { if (!document.hidden && !timer) timer = setTimeout(tick, 0); }, 2000);
  })();

  window.StudyHubSearch = { open: open }; if (window.LessonCmd) LessonCmd.search = open;
})();
