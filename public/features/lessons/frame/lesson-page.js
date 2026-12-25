/* The page around a lesson: contents rail with the place you're at, progress, the menu on small screens, pictures that open large, slides to flip through,
   and the final exam, which takes the place of the lesson while it is open. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, body = document.body, PAGE = window.LESSON.page;
  var pp = $("pp"), nav = $("toc-nav"), scrim = $("toc-scrim"), det = $("toc-d"), mq = matchMedia("(max-width:960px)"), links = [], targets = [], K = "hub-progress-" + PAGE, best = parseInt(localStorage.getItem(K), 10) || 0, timer = null;
  function where() {
    var y = scrollY, h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? Math.min(100, Math.round(y / h * 100)) : 0, cur = -1;
    for (var i = 0; i < targets.length; i++) if (targets[i] && targets[i].getBoundingClientRect().top < 120) cur = i;
    links.forEach(function (a, i) { a.classList.toggle("active", i === cur); }); all("#toc-list>.shut").forEach(function (li) { li.firstElementChild.classList.toggle("active", !!li.querySelector("a.active")); }); $("pp-pct").textContent = p + "%"; $("pp-bar").style.width = p + "%"; $("pp-sec").textContent = cur >= 0 ? links[cur].textContent : "Contents"; pp.classList.toggle("show", y > 500);
    if (p > best && !timer && !body.classList.contains("exam-on")) timer = setTimeout(function () { timer = null; best = p; localStorage.setItem(K, String(p)); }, 500);
  }
  /* the chapters in the menu fold; which ones are shut is remembered with the lesson */
  var SHUT = "hub-shut-" + PAGE, shut = []; try { shut = JSON.parse(localStorage.getItem(SHUT)) || []; } catch (e) {} if (!Array.isArray(shut)) shut = [];
  function folds() {
    all("#toc-list>.chap").forEach(function (li, i) {
      var ol = li.querySelector(":scope>ol"), a = li.querySelector(":scope>a"); if (!ol || !a || li.querySelector(":scope>.fold")) return; var id = a.getAttribute("href").slice(1), b = document.createElement("button"); ol.id = "toc-ch-" + i; b.type = "button"; b.className = "fold"; b.setAttribute("aria-controls", ol.id);
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'; li.classList.add("folds");
      var set = function (v) { li.classList.toggle("shut", v); ol.hidden = v; b.setAttribute("aria-expanded", !v); b.title = v ? "Show" : "Hide"; b.setAttribute("aria-label", b.title + " " + a.textContent); };
      set(shut.indexOf(id) >= 0); b.addEventListener("click", function () { var v = !li.classList.contains("shut"); set(v); shut = shut.filter(function (x) { return x !== id; }); if (v) shut.push(id); localStorage.setItem(SHUT, JSON.stringify(shut)); });
      a.after(b);
    });
  }
  function list() { folds(); links = all(".toc a[href^='#']"); targets = links.map(function (a) { return $(decodeURIComponent(a.getAttribute("href").slice(1))); }); where(); }
  addEventListener("scroll", where, { passive: true }); if (mq.matches) det.open = false;

  /* small screens: the progress bar opens the menu */
  function isOpen() { return body.classList.contains("nav-open"); }
  function setOpen(o, back) {
    body.classList.toggle("nav-open", o); pp.setAttribute("aria-expanded", o ? "true" : "false");
    if (o) { var a = nav.querySelector("a.active"); if (a) { var r = a.getBoundingClientRect(), n = nav.getBoundingClientRect(); nav.scrollTop += r.top - n.top - (n.height + 110) / 2; } else nav.scrollTop = 0; nav.tabIndex = -1; nav.style.outline = "none"; nav.focus({ preventScroll: true }); } else if (back) pp.focus({ preventScroll: true });
  }
  function sync() { if (mq.matches) { pp.removeAttribute("tabindex"); pp.removeAttribute("aria-hidden"); pp.setAttribute("aria-label", "Open the contents"); det.open = true; } else { pp.tabIndex = -1; pp.setAttribute("aria-hidden", "true"); pp.removeAttribute("aria-label"); setOpen(false); } }
  pp.addEventListener("click", function () { if (mq.matches) setOpen(!isOpen()); }); scrim.addEventListener("click", function () { setOpen(false, true); });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen()) setOpen(false, true); }); mq.addEventListener("change", sync); sync();
  /* links to a place in the lesson: the frame has no address of its own to change */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.isContentEditable || a.closest("[contenteditable=true]")) return; var h = a.getAttribute("href");
    if (nav.contains(a) && mq.matches) setOpen(false); if (/^file:/i.test(h)) { e.preventDefault(); return window.LESSON && LESSON.tell({ t: "get-file", id: h.slice(5) }); } if (h.charAt(0) !== "#") return; e.preventDefault(); var t = $(decodeURIComponent(h.slice(1))); if (t) { examOff(); t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  });

  /* pictures and slides */
  var d = document.createElement("dialog"); d.className = "zoom"; d.innerHTML = '<img alt=""><button class="btn" type="button">Close</button>'; body.appendChild(d); var big = d.firstChild;
  function open(i) { if (!i.currentSrc && !i.src) return; big.src = i.currentSrc || i.src; big.alt = i.alt; d.showModal(); }
  document.addEventListener("click", function (e) { var i = e.target.closest && e.target.closest(".fig img"); if (i && !body.classList.contains("editing")) open(i); });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.matches && e.target.matches(".fig img")) open(e.target); }); d.addEventListener("click", function () { d.close(); });
  /* what a piece of the lesson needs once it is on the page; also for a block that was just changed */
  function dress(root) {
    all(".fig img", root).forEach(function (i) { i.tabIndex = 0; i.setAttribute("role", "button"); });
    all("[data-flip]", root).concat(root.matches && root.matches("[data-flip]") ? [root] : []).forEach(function (f) {
      if (f._flip) return; f._flip = 1; var im = all("img", f), caps = (f.dataset.caps || "").split("||"), at = 0, cap = f.querySelector("[data-cap]"), pos = f.querySelector(".flipnav span"), pv = f.querySelector("[data-d='-1']"), nx = f.querySelector("[data-d='1']");
      function draw() { im.forEach(function (x, k) { x.hidden = k !== at; }); if (cap) cap.innerHTML = caps[at] || ""; pos.textContent = "Slide " + (at + 1) + " of " + im.length; pv.disabled = at === 0; nx.disabled = at === im.length - 1; }
      f.addEventListener("click", function (e) { var b = e.target.closest("button[data-d]"); if (!b) return; at = Math.max(0, Math.min(im.length - 1, at + (+b.dataset.d))); draw(); }); draw();
    });
    if (window.LessonImages) LessonImages.watch(root);
  }

  /* the final exam (quiz.js draws it) */
  var y0 = 0;
  function examOn() {
    if (!window.QUIZ_BANK || !QUIZ_BANK.exam || !window.StudyQuiz) return; y0 = scrollY; var x = $("exam-run"); if (!x) { x = document.createElement("div"); x.id = "exam-run"; x.className = "xe-page"; x.innerHTML = '<div class="xe-top"><button type="button" class="btn" data-exam-close>\u2190 Back to the lesson</button></div><header class="xe-mast"><div class="eyebrow"></div><h1>Final exam</h1><p></p></header><div data-exam-host></div>'; body.appendChild(x); x.querySelector(".eyebrow").textContent = LessonFormat.bare(window.LESSON.lesson.course || window.LESSON.lesson.title).replace(/&amp;/g, "&"); x.querySelector("header p").textContent = QUIZ_BANK.exam.intro || ""; StudyQuiz.exam(x.querySelector("[data-exam-host]"), QUIZ_BANK.exam); }
    body.classList.add("exam-on"); scrollTo(0, 0);
  }
  function examOff() { if (!body.classList.contains("exam-on")) return; body.classList.remove("exam-on"); scrollTo({ top: y0, behavior: "instant" }); }
  document.addEventListener("click", function (e) { if (e.target.closest("[data-exam-open]")) examOn(); else if (e.target.closest("[data-exam-close]")) examOff(); });

  window.LessonPage = { list: list, dress: dress, examOff: examOff }; dress(document.querySelector("main")); list();
})();
