/* Runs a lesson inside lesson-frame.html. The frame has no origin (it is sandboxed), so a lesson's own code can't reach the app, its storage, cookies or
   account, whoever wrote it. What the page's tools need comes over one channel from the page around it (lesson-host.js):
   - storage: the few keys that belong to this lesson (highlights, answers, progress) and how it looks, nothing else
   - AI: the two questions a reader can ask about a lesson
   - pictures, by name
   Then the lesson is drawn (lesson-format.js), its demos run one by one, so that one that fails doesn't take the others with it, and the same tools as
   always load: Listen, Annotate, Search, Download, quizzes, the assistant. */
(function () {
  "use strict";
  if (window.parent === window) return; var port = null, wait = {}, n = 0, real = window.fetch.bind(window), F = window.LessonFormat;
  function ask(m, move) { return new Promise(function (ok, no) { m.id = ++n; wait[m.id] = [ok, no]; port.postMessage(m, move || []); }); }
  function tell(m) { port.postMessage(m); }

  /* ---------- storage ---------- */
  function storage(start) {
    var M = new Map(Object.entries(start || {})), api = {
      getItem: function (k) { k = String(k); return M.has(k) ? M.get(k) : null; }, setItem: function (k, v) { k = String(k); v = String(v); if (M.get(k) === v) return; M.set(k, v); tell({ t: "set", k: k, v: v }); },
      removeItem: function (k) { k = String(k); if (M.delete(k)) tell({ t: "set", k: k, v: null }); }, clear: function () { M.clear(); }, key: function (i) { return Array.from(M.keys())[i] || null; }
    };
    Object.defineProperty(api, "length", { get: function () { return M.size; } }); Object.defineProperty(window, "localStorage", { value: api, configurable: true }); return M;
  }
  /* ---------- AI ---------- */
  window.fetch = function (u, o) {
    var url = String((u && u.url) || u), m = /^(?:https?:\/\/[^/]+)?\/api\/(lesson-ai|ask|health)$/.exec(url); if (!m) return /^(https?:)?\/api\//.test(url) ? Promise.reject(new TypeError("Not from a lesson")) : real(u, o);
    return new Promise(function (ok, no) {
      var ch = new MessageChannel(), p = ch.port1, ctrl, sig = o && o.signal; port.postMessage({ t: "ai", path: m[1], body: o && o.body != null ? String(o.body) : null }, [ch.port2]);
      if (sig) sig.addEventListener("abort", function () { p.postMessage("stop"); p.close(); var e = new DOMException("Aborted", "AbortError"); no(e); try { ctrl.error(e); } catch (x) {} });
      p.onmessage = function (e) { var d = e.data; if (d.head) ok(new Response(new ReadableStream({ start: function (c) { ctrl = c; } }), { status: d.head.status, headers: { "content-type": d.head.type || "application/json" } })); else if (d.part) ctrl.enqueue(d.part); else if (d.end) { try { ctrl.close(); } catch (x) {} p.close(); } else if (d.fail) no(new TypeError("Failed to fetch")); };
    });
  };
  /* ---------- pictures: shown as they come near, the rest a little later ---------- */
  var got = {}, LessonImages = window.LessonImages = (function () {
    var left = [], busy = 0, io = null;
    function url(name) { return got[name] = got[name] || ask({ t: "image", name: name.replace(/^image:/, "") }).then(function (b) { return b ? URL.createObjectURL(b) : ""; }, function () { return ""; }); }
    function show(i) { var k = i.getAttribute("data-img"); if (!k) return Promise.resolve(); i.removeAttribute("data-img"); if (io) io.unobserve(i); return url(k).then(function (u) { i.loading = "eager"; if (u) i.src = u; else { i.setAttribute("data-gone", k); i.alt = i.alt || "This picture is missing."; } return u && i.decode ? i.decode().catch(function () {}) : 0; }); }
    function pump() { while (busy < 4 && left.length) { var i = left.shift(); if (!i.isConnected || !i.hasAttribute("data-img")) continue; busy++; show(i).then(function () { busy--; pump(); }); } }
    return {
      url: url,
      watch: function (root) { if (!io) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) show(e.target); }); }, { rootMargin: "900px 0px" }); [].forEach.call(root.querySelectorAll("img[data-img]"), function (i) { io.observe(i); left.push(i); }); setTimeout(pump, 2500); },
      all: function () { return Promise.all([].map.call(document.querySelectorAll("img[data-img]"), show)); }
    };
  })();
  function hold(h) { return h.replace(/(<img\b[^>]*?)\ssrc="(image:[a-z0-9]+)"/gi, '$1 data-img="$2"'); }
  function names(s) { return s ? s.match(/image:[a-z0-9]{4,40}/gi) || [] : []; }
  function fill(s) { var N = names(s); return !N.length ? Promise.resolve(s) : Promise.all(N.map(LessonImages.url)).then(function (U) { N.forEach(function (k, i) { s = s.split(k).join(U[i]); }); return s; }); }

  /* ---------- scripts ---------- */
  function load(src) { return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.head.appendChild(s); }); }
  function inline(code, name) { var s = document.createElement("script"); s.textContent = code + "\n//# sourceURL=" + name; document.body.appendChild(s); s.remove(); }
  var broken = {}; function trouble(where, msg) { if (broken[where]) return; broken[where] = msg; tell({ t: "trouble", where: where, msg: String(msg).slice(0, 300) }); var b = document.querySelector('[data-b="' + where + '"]'); if (b && window.LESSON.edit) { b.setAttribute("data-trouble", String(msg).slice(0, 200)); } }
  addEventListener("error", function (e) { var m = /(?:^|\/)demo-([\w-]+)$/.exec(e.filename || "") || /demo-([\w-]+):\d/.exec((e.error && e.error.stack) || ""); /* or it broke in a helper the demo called */ if (m) trouble(m[1], e.message); else if (/lesson-code$/.test(e.filename || "")) trouble("code", e.message); });
  addEventListener("unhandledrejection", function (e) { var m = /demo-([\w-]+)/.exec((e.reason && e.reason.stack) || ""); if (m) trouble(m[1], e.reason.message || e.reason); });
  function runDemo(b) { if (!b.js) return Promise.resolve(); return fill(b.js).then(function (js) { inline("(function(root){\n" + js + "\n}).call(null, document.querySelector('[data-b=\"" + b.id + "\"]'));", "demo-" + b.id); }); }
  /* trying out what the AI wrote: every slider to its ends, every choice, every button once, so what only breaks when it is used shows too */
  function poke() {
    document.querySelectorAll(".lab[data-b]").forEach(function (b) {
      b.querySelectorAll("input,select").forEach(function (x) { var was = x.value, vs = x.tagName === "SELECT" ? [].map.call(x.options, function (y) { return y.value; }).slice(0, 12) : x.type === "range" || x.type === "number" ? [x.min, x.max].filter(Boolean) : []; vs.concat(was).forEach(function (v) { if (x.type === "file") return; x.value = v; ["input", "change"].forEach(function (k) { x.dispatchEvent(new Event(k, { bubbles: true })); }); }); });
      [].slice.call(b.querySelectorAll("button"), 0, 30).forEach(function (x) { if (x.isConnected && !x.disabled) x.click(); });
    });
    return new Promise(function (r) { setTimeout(r, 600); });
  }
  /* ---------- what Studio's bar and its assistant ask for ---------- */
  var LessonCmd = window.LessonCmd = {};
  function picked() { var s = getSelection(), m = document.querySelector("main"); return s && !s.isCollapsed && m && m.contains(s.anchorNode) ? String(s).trim().slice(0, 12000) : ""; }
  LessonCmd.unselect = function () { getSelection().removeAllRanges(); };
  function reading() {
    var m = document.querySelector("main"), c = m.cloneNode(true), at = null; [].forEach.call(c.querySelectorAll("script,style,svg,canvas,iframe,button,.quiz,.lab3d,.no-ai,.le-bar,.le-menu,[aria-hidden=true]"), function (x) { x.remove(); });
    [].forEach.call(c.querySelectorAll("h1,h2,h3,h4"), function (h) { h.textContent = "\n## " + h.textContent.trim() + "\n"; });
    [].forEach.call(m.querySelectorAll("section.sub[id],section[id]"), function (s) { var r = s.getBoundingClientRect(); if (r.top < innerHeight * 0.45 && r.bottom > 80) at = s; }); var h = at && at.querySelector("h2,h3,h4");
    return { page: (c.innerText || c.textContent || "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 90000), name: at ? (h ? h.textContent.trim() : at.id) : "", text: at ? (at.innerText || "").trim().slice(0, 12000) : "", sel: picked() };
  }
  function watchPick() { var t = 0, was = ""; document.addEventListener("selectionchange", function () { clearTimeout(t); t = setTimeout(function () { var s = picked(); if (s !== was) { was = s; tell({ t: "sel", n: (s.match(/\S+/g) || []).length }); } }, 150); }); }
  function math(el) { if (window.MathJax && MathJax.typesetPromise && /\\\(|\\\[/.test(el.innerHTML)) return MathJax.typesetPromise([el]).catch(function () {}); return Promise.resolve(); }
  function revive(q) { return JSON.parse(JSON.stringify(q), function (k, v) { return v && typeof v === "object" && typeof v.$fn === "string" ? new Function("return (" + v.$fn + ")")() : v; }); }

  function open(o) {
    var L = o.lesson, root = document.documentElement; storage(o.store); window.LESSON = { page: o.page, lesson: L, edit: !!o.edit, own: !!o.own, past: Array.isArray(o.past) ? o.past : [], port: port, ask: ask, tell: tell }; window.LESSON_PAGE = o.page;
    document.title = F.bare(L.title).replace(/&amp;/g, "&") + " \u00b7 Spacebar"; if (o.theme) root.setAttribute("data-theme", o.theme); root.classList.add("in-studio"); if (o.space) root.classList.add("in-" + o.space); if (o.see) root.classList.add("see"); if (o.space === "app") watchPick();
    if (L.css) { var st = document.createElement("style"); st.id = "lesson-css"; st.textContent = L.css; document.head.appendChild(st); }
    var R = F.render(L, true); document.getElementById("toc-list").innerHTML = R.menu; document.querySelector("main").innerHTML = hold(R.main);
    window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]], displayMath: [["\\[", "\\]"]] }, svg: { fontCache: "global" }, options: { skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code", "svg", "select", "button", "input"] } };
    if (L.quiz || L.exam) window.QUIZ_BANK = { subject: o.page, page: o.page, course: F.bare(L.course), chapters: revive(L.quiz || {}), exam: L.exam ? revive(L.exam) : undefined };
    load("/shared/ui/themes.js").then(function () { return load("/features/lessons/frame/lesson-page.js"); }).then(function () { document.body.classList.add("ready"); tell({ t: "shown" }); return fill(L.code || ""); }).then(function (code) {
      if (code) inline(code, "lesson-code"); var demos = []; F.each(L, function (b) { if (b.type === "demo") demos.push(b); }); return demos.reduce(function (p, b) { return p.then(function () { return runDemo(b); }).then(function () { return new Promise(function (r) { if (demos.length > 6 && !document.hidden) setTimeout(r, 0); else r(); }); }); }, Promise.resolve());
    }).then(function () {
      if (document.querySelector(".lab3d[data-scene]")) load("/lab3d/boot.js"); var T = ["/features/quiz/quiz.js", "/features/lessons/frame/export.js", "/features/lessons/frame/tts.js", "/features/lessons/frame/ann-tools.js", "/features/lessons/frame/annotate.js", "/features/lessons/frame/search.js"].concat(o.space === "app" ? [] : ["/features/notes/editor/mindmap.js", "/shared/ui/float-resize.js", "/features/lessons/frame/lesson-ask.js", "/features/lessons/frame/lesson-ai.js"], "/features/lessons/frame/side-menus.js"); /* in Studio the assistant is Studio's own */ if (o.space === "print") T = ["/features/quiz/quiz.js", "/features/lessons/frame/export.js"]; if (o.edit) T = ["/features/quiz/quiz.js", "/features/lessons/frame/side-menus.js", "/features/lessons/lesson-edit.js"]; /* writing in it: the reading tools would be in the way */
      return T.reduce(function (p, s) { return p.then(function () { return load(s); }); }, Promise.resolve());
    }).then(function () { return load("https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"); }).then(function () { return window.MathJax && MathJax.startup && MathJax.startup.promise; }).catch(function () {}).then(function () { LessonPage.list(); if (o.at) go(o.at); return o.page === "tryout" ? poke() : 0; }).then(function () { tell({ t: "ready", trouble: broken }); });
    if (o.y) requestAnimationFrame(function () { scrollTo({ top: o.y, behavior: "instant" }); });
    var last = 0; addEventListener("scroll", function () { var t = Date.now(); if (t - last > 400) { last = t; tell({ t: "at", y: scrollY }); } }, { passive: true });
  }
  function go(id) { var e = document.getElementById(id); if (e) e.scrollIntoView({ behavior: "instant" }); }
  window.LessonRun = { demo: runDemo, hold: hold, fill: fill, math: math, clear: function (id) { delete broken[id]; } };

  addEventListener("message", function first(e) {
    if (e.source !== window.parent || !e.data || e.data.t !== "lesson-open" || port) return; port = e.ports[0]; removeEventListener("message", first);
    port.onmessage = function (e) { var d = e.data; if (d.re) { var w = wait[d.re]; delete wait[d.re]; if (w) w[d.err ? 1 : 0](d.err ? new Error(d.err) : d.v); } else if (d.t === "theme") { if (d.theme) document.documentElement.setAttribute("data-theme", d.theme); if (d.look !== undefined) { if (d.look) document.documentElement.setAttribute("data-look", d.look); else document.documentElement.removeAttribute("data-look"); } document.documentElement.classList.toggle("see", !!d.see); } else if (d.t === "go") go(d.id); else if (d.t === "want") tell({ t: "got", id: d.id, v: reading() }); else if (d.t === "do") { var w2 = d.what; if (w2 && w2.k) { if (LessonCmd[w2.k]) LessonCmd[w2.k](w2.v); } else if (window.LessonDo) LessonDo(w2); } };
    open(e.data);
  });
  window.parent.postMessage({ t: "lesson-here" }, "*");
})();
