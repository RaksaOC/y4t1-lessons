/* The Lessons page: a card for each of your lessons, in the folder it is kept in. The random quiz and Class battle in the bar
   use the same lessons (LessonStore.mine). ?l=<name> is where the old address of a lesson leads: it opens that lesson, if you have it. */
(function () {
  "use strict";
  var F = LessonFormat, main = document.querySelector("main.groups"), root = document.documentElement, esc = F.esc, last = "";
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, url = function (l, at) { return "/notes?note=" + encodeURIComponent(l.id) + (at ? "#" + encodeURIComponent(at) : ""); };
  /* the drawing on a card. It is shown as a picture, so nothing in it can run, and gets the colours of the theme here */
  function cover(l) {
    var s = l.lesson.cover; if (typeof s !== "string" || !/^<svg[\s>]/.test(s) || s.length > 60000) return ""; var c = getComputedStyle(root), ink = c.getPropertyValue("--ink").trim() || "#000", bg = c.getPropertyValue("--bg").trim() || "#fff", d = new DOMParser().parseFromString(s, "text/html").querySelector("svg"); if (!d) return "";
    var alt = d.getAttribute("aria-label") || ""; d.setAttribute("xmlns", "http://www.w3.org/2000/svg"); d.setAttribute("color", ink); var st = document.createElementNS("http://www.w3.org/2000/svg", "style"); st.textContent = "text{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace;fill:currentColor}.w{stroke:currentColor;stroke-width:1.5;fill:none}.box{stroke:currentColor;stroke-width:1.5;fill:" + bg + "}.dot{fill:currentColor}"; d.prepend(st);
    return '<img class="motif" alt="' + esc(alt) + '" src="data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(d)) + '">';
  }
  var plain = function (h) { return new DOMParser().parseFromString(String(h || ""), "text/html").body.textContent.replace(/\s+/g, " ").trim(); };
  function about(l) { if (l.lesson.about) return plain(l.lesson.about); var p = (l.lesson.intro || []).filter(function (b) { return b.type === "paragraph"; })[0], t = p ? plain(p.text) : ""; return t.length > 240 ? t.slice(0, 240).replace(/\s+\S*$/, "") + "\u2026" : t; }
  function card(l) {
    var L = l.lesson, demos = 0, qs = 0, ch = L.chapters.filter(function (c) { return !c.blocks.some(function (b) { return b.type === "exam"; }) || c.blocks.length > 1; }), prog = parseInt(get("hub-progress-" + l.page), 10) || 0, best = null; try { best = JSON.parse(get("hub-exam-" + l.page)); } catch (e) { /* none */ }
    F.each(L, function (b) { if (b.type === "demo") demos++; }); Object.keys(L.quiz || {}).forEach(function (k) { qs += L.quiz[k].length; }); if (L.exam) (L.exam.sections || []).forEach(function (s) { qs += (s.q || []).length; });
    var st = [[ch.filter(function (c) { return /^ch/.test(c.id); }).length || ch.length, "Chapters"], [demos, "Live demos"], [qs, "Questions"]].filter(function (x) { return x[0]; });
    return '<article class="subj"><a class="head" href="' + url(l) + '">' + (l.course ? '<span class="eyebrow">' + esc(l.course) + "</span>" : "") + "<h2>" + esc(l.title) + "</h2>" + cover(l) + (about(l) ? "<p>" + esc(about(l)) + "</p>" : "") + '<span class="go">Open \u2192</span></a><div class="body">' +
      (st.length ? '<div class="stats">' + st.map(function (x) { return "<div><b>" + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>" : "") + (prog ? '<div class="prog"><span class="t">Read ' + prog + '% so far</span><i><s style="width:' + prog + '%"></s></i></div>' : "") +
      (ch.length ? '<div><p class="lbl">Chapters</p><ol class="chapters">' + ch.map(function (c) { return '<li' + (/^ch\d/.test(c.id) ? "" : ' class="x"') + '><a href="' + url(l, c.id) + '">' + esc(plain(c.title)) + "</a></li>"; }).join("") + "</ol></div>" : "") + (best ? '<span class="exam-best">Final exam, best: ' + (+best.pct || 0) + "%</span>" : "") + "</div></article>";
  }
  function draw(A) {
    var G = [], by = {}; A.forEach(function (l) { var k = l.folder ? l.folder.id : ""; if (!by[k]) G.push(by[k] = { id: k, name: l.folder ? l.folder.name : "Lessons", list: [] }); by[k].list.push(l); });
    if (!A.length && A.missing) return main.replaceChildren(HubStates.problem(null, again));
    if (!A.length && StudyHubSync.first() === "wait") return wait();
    if (!A.length && StudyHubSync.first()) return main.replaceChildren(HubStates.problem(null, function () { wait(); StudyHubSync.again(); }));
    if (!A.length) return main.replaceChildren(HubStates.empty({ title: "No lessons yet", text: "Turn a PDF into one, write your own, or open one that someone shared with you.", go: ["New lesson", "/notes?new=lesson"] }));
    main.innerHTML = G.map(function (g) { return '<details class="group" id="g-' + esc(g.id || "none") + '"' + (get("hub-group-" + g.id) === "closed" ? "" : " open") + '><summary class="group-head"><h2>' + esc(g.name) + "</h2><span>" + g.list.length + (g.list.length === 1 ? " lesson" : " lessons") + '</span></summary><div class="subjects">' + g.list.map(card).join("") + "</div></details>"; }).join("");
    [].forEach.call(main.querySelectorAll("details"), function (d) { d.addEventListener("toggle", function () { try { localStorage.setItem("hub-group-" + d.id.replace(/^g-(none)?/, ""), d.open ? "open" : "closed"); } catch (e) { /* storage blocked */ } }); }); if (window.HubHome) HubHome.arrange();
    if (A.missing) main.prepend(HubStates.problem(null, again, { small: true, title: A.missing + (A.missing === 1 ? " lesson" : " lessons") + " didn\u2019t load" }));
  }
  function wait() { main.setAttribute("aria-busy", "true"); HubStates.wait(main, "cards", 4); }
  function again() { last = ""; wait(); paint(); }
  var tm = 0; function paint() { return LessonStore.mine().then(function (A) { var s = A.map(function (l) { return l.id + l.updated + (l.folder ? l.folder.id + l.folder.name : ""); }).join() + root.getAttribute("data-theme") + root.getAttribute("data-look") + A.missing + (A.length ? "" : StudyHubSync.first()); if (s !== last) { last = s; main.removeAttribute("aria-busy"); draw(A); } return A; }, function (e) { last = ""; main.removeAttribute("aria-busy"); main.replaceChildren(HubStates.problem(e, again)); return []; }); }
  addEventListener("hub-first", soon); wait();
  function soon() { clearTimeout(tm); tm = setTimeout(paint, 250); } var mine = function (k) { return !k || /^hub-note-|^hub-notes-folders$/.test(k); };
  addEventListener("storage", function (e) { if (mine(e.key)) soon(); }); LessonStore.on = soon; if (window.StudyHubSync) StudyHubSync.hook = { before: function () {}, after: function (keys) { if (keys.some(mine)) soon(); return []; } };
  new MutationObserver(soon).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-look"] });
  /* an old address */
  var want = new URLSearchParams(location.search).get("l"), hash = location.hash.slice(1), go = function (A) { var l = want && A.filter(function (x) { return x.page === want; })[0]; if (l) location.replace(url(l, hash)); return !!l; };
  if (want || hash) history.replaceState(null, "", location.pathname); paint().then(function (A) { if (!go(A) && want) setTimeout(function () { paint().then(go); }, 2500); });
})();
