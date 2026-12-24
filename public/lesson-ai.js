/* Lesson AI assistant: the workspace's AI panel, on lesson pages.
   - The ✦ button right of "All subjects" opens it on the right (a sheet from the bottom on phones).
   - It answers about this lesson: the page's text goes along, plus the selected passage or the section on screen.
   - History lists every chat and every "Ask first" question, in a folder per subject.
   - Chats are kept in localStorage "hub-lesson-ai"; Ask first keeps its own ("tts-history:<page>"). The workspace is untouched. */
(function () {
  "use strict";
  if (window.__lessonAI) return; window.__lessonAI = 1;
  var back = document.querySelector("nav.toc a.hub-back"); if (!back) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var I = {
    map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="6" r="2"/><circle cx="19.5" cy="6" r="2"/><circle cx="4.5" cy="18" r="2"/><circle cx="19.5" cy="18" r="2"/><path d="M6.2 7.2l3.5 2.8M17.8 7.2L14.3 10M6.2 16.8l3.5-2.8M17.8 16.8L14.3 14"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    spark: "<path d=\"M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z\" fill=\"currentColor\" stroke=\"none\" opacity=\".7\"/>",
    x: "<path d=\"M6 6l12 12M18 6L6 18\"/>",
    send: "<path d=\"M4.5 12L20 4.5 14 20l-2.5-6z\"/><path d=\"M11.5 14L20 4.5\"/>",
    wand: "<path d=\"M4.5 19.5l10-10M14 4v2.5M19.5 9.5H17M17.8 5.7l1.7-1.7M17.5 13.5l1.5 1.5M12.5 6.5l5 5\"/>",
    plus: "<path d=\"M12 5v14M5 12h14\"/>",
    history: "<path d=\"M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4.5l3 2\"/>",
    copy: "<rect x=\"8.5\" y=\"8.5\" width=\"11.5\" height=\"11.5\" rx=\"2\"/><path d=\"M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3\"/>",
    folder: "<path d=\"M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z\"/>",
    folderOpen: "<path d=\"M3.5 18.5V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h7a1.5 1.5 0 0 1 1.5 1.5v1.5\"/><path d=\"M3.5 18.5l2.6-7.3a1.5 1.5 0 0 1 1.4-1h12.4a1 1 0 0 1 .9 1.4l-2.6 6.9H3.5z\"/>",
    chev: "<path d=\"M9.5 6l6 6-6 6\"/>",
    trash: "<path d=\"M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5\"/>",
    smile: "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0\"/>",
    summary: "<path d=\"M5 5h14M5 9.5h14M5 14h9M5 18.5h5\"/>",
    quiz: "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8h.01\"/>",
    book: "<path d=\"M4 19.5V6a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2v0a1.5 1.5 0 0 0 1.5 1.5H19M8.5 8h6\"/>",
    cards: "<rect x=\"3\" y=\"7.5\" width=\"13\" height=\"12\" rx=\"2\"/><path d=\"M8 7.5V6a1.5 1.5 0 0 1 1.5-1.5h10A1.5 1.5 0 0 1 21 6v9a1.5 1.5 0 0 1-1.5 1.5H16\"/>",
    cont: "<path d=\"M4 12h11M11 7l5 5-5 5M20 5v14\"/>",
    restore: "<path d=\"M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4\"/>",
    spell: "<path d=\"M3.5 15l4-10h1l4 10M5 11.5h6M13.5 16l3 3 5-6.5\"/>",
    shorter: "<path d=\"M4 7h16M4 12h10M4 17h5\"/>",
    longer: "<path d=\"M4 6h16M4 10.5h16M4 15h16M4 19.5h10\"/>",
    chevL: "<path d=\"M15 6l-6 6 6 6\"/>",
    ul: "<path d=\"M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5\"/><circle cx=\"4.8\" cy=\"6\" r=\"1.1\" fill=\"currentColor\"/><circle cx=\"4.8\" cy=\"12\" r=\"1.1\" fill=\"currentColor\"/><circle cx=\"4.8\" cy=\"18\" r=\"1.1\" fill=\"currentColor\"/>",
    translate: "<path d=\"M4 5h9M8.5 3v2M6 5c.5 3 2.6 5.8 6 7.5M11 5c-.6 3.6-3 6.6-7 8.5M13 20l4-9 4 9M14.4 17h5.2\"/>",
    tick: "<path d=\"M5 12.5l4.5 4.5L19 7\"/>",
    notes: "<path d=\"M14.5 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7.5z\"/><path d=\"M14.5 3v4.5H19M8.5 12.5h7M8.5 16h4.5\"/>",
    more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>'
  };
  function ic(n, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + (I[n] || "") + "</svg>"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function when(t) {
    var d = new Date(t), now = new Date(), hm = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return "Today " + hm;
    var y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Yesterday " + hm;
    return d.toLocaleDateString([], { day: "numeric", month: "short" }) + ", " + hm;
  }

  /* subjects: one folder each */
  var SUBJ = { rs: "Remote Sensing and GIS", aero: "Aerospace Engineering", prog: "Programming for Space Science", reg: "Space Operation and Regulation", sit: "Satellite Integration Theory", quantum: "Quantum Computing", ir: "Information Retrieval", ml: "Machine Learning", devops: "DevOps" };
  function pageKey(path) { return (String(path).split("/").pop() || "index").replace(/\.html?$/, "").replace(/^lessons$/, "index").replace(/^exam-/, "") || "index"; }
  var PAGE = pageKey(location.pathname);
  var TITLE = document.title.split("·")[0].trim();
  function subjName(k) { return SUBJ[k] || (k === PAGE ? TITLE.split(":")[0] : k.charAt(0).toUpperCase() + k.slice(1)); }

  /* ---------- styles and the button ---------- */
  var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "lesson-ai.css"; document.head.appendChild(css);
  var bar = el("div", "lai-bar"); back.parentNode.insertBefore(bar, back); bar.appendChild(back);
  var openBtn = el("button", "btn lai-open", ic("spark")); openBtn.type = "button";
  openBtn.setAttribute("aria-label", "AI assistant"); openBtn.title = "AI assistant"; openBtn.setAttribute("aria-pressed", "false");
  bar.appendChild(openBtn);

  /* ---------- state ---------- */
  var CK = "hub-lesson-ai", UK = "hub-lesson-ai-ui";
  var ui = jget(UK, { tools: true, open: false, folds: {} }); ui.folds = ui.folds || {};
  function chats() { var c = jget(CK, []); return Array.isArray(c) ? c : []; }
  function saveChats(c) { jset(CK, c.slice(-150)); }
  var chat = { id: uid(), page: PAGE, msgs: [] }, busy = null, showHist = false, scopeSel = "";

  /* ---------- the panel (same markup as the workspace's) ---------- */
  var TOOLS = [
    ["Explain this section", "smile", "Explain the section I'm on in plain words, with one short example."],
    ["Summarise", "summary", "Summarise the section I'm on in 3 to 5 bullet points."],
    ["Quiz me", "quiz", "Ask me 3 short questions on the section I'm on, then give the answers at the end."],
    ["Key terms", "book", "List the key terms in the section I'm on, each with a one-line definition."],
    ["Real-world example", "spark", "Give me one real-world example of the main idea in the section I'm on."],
    ["Common mistakes", "spell", "What do students usually get wrong about the section I'm on?"],
    ["Flashcards", "cards", "Make 6 flashcards (front and back) from the section I'm on, as a two-column table."],
    ["Concept map", "map", "Make a concept map of the whole lesson, or of the passage I selected if there is one. Answer with one nested bullet list only (ul and li, nothing before or after it, no bold): exactly one top item, the subject itself in 2 to 5 words; under it 4 to 7 main ideas; under each 2 to 4 key points; a third level only where it really helps. Every item is 1 to 7 words, never a sentence.", "map", "The lesson's main ideas as a mind map you can move to your workspace"],
    ["Whole lesson recap", "ul", "Give me a short recap of the whole lesson: the main ideas in order."]
  ];
  var pane = el("aside", "ai"); pane.id = "lai"; pane.hidden = true; pane.setAttribute("aria-label", "AI assistant");
  pane.innerHTML = '<div class="pane-h"><span class="lai-ttl">' + ic("spark") + 'AI assistant</span><span class="ph-r">' +
    '<button class="ib" type="button" data-l="menu" aria-label="Chat menu" title="Chat" aria-haspopup="menu">' + ic("more") + "</button>" +
    '<button class="ib" type="button" data-l="close" aria-label="Close AI" title="Close">' + ic("x") + "</button></span></div>" +
    '<div class="ai-chat" aria-live="polite"></div>' +
    '<div class="ai-comp"><div class="ai-tools" role="toolbar" aria-label="AI tools">' +
    TOOLS.map(function (t, i) { return '<button type="button" class="ai-a" data-tool="' + i + '" title="' + esc(t[4] || t[2]) + '">' + ic(t[1]) + "<span>" + esc(t[0]) + "</span></button>"; }).join("") + "</div>" +
    '<div class="ai-box"><div class="ai-scope" hidden></div><div class="ai-inp">' +
    '<button type="button" class="ai-tg" data-l="tools" aria-label="AI tools" title="AI tools" aria-pressed="' + (ui.tools !== false) + '">' + ic("wand") + "</button>" +
    '<textarea class="ta-plain" rows="1" placeholder="Ask anything about this lesson…" maxlength="800" aria-label="Ask the AI"></textarea>' +
    '<button type="button" class="ai-send" data-l="send" aria-label="Send" title="Send (Enter)">' + ic("send") + "</button></div></div></div>";
  document.body.appendChild(pane);
  var chatEl = $(".ai-chat", pane), ta = $("textarea", pane), scopeEl = $(".ai-scope", pane), toolsEl = $(".ai-tools", pane);
  /* scrolling over the panel never scrolls the lesson behind it */
  pane.addEventListener("wheel", function (e) {
    var sc = e.target.closest(".ai-chat,textarea,.ai-tools"); if (sc && sc.classList.contains("ai-tools")) return;
    if (!sc || sc.scrollHeight <= sc.clientHeight + 1) e.preventDefault();
  }, { passive: false });
  pane.classList.toggle("tools-off", ui.tools === false);
  toolsEl.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { toolsEl.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  function setOpen(v) {
    pane.hidden = !v; openBtn.setAttribute("aria-pressed", v ? "true" : "false");
    ui.open = v; jset(UK, ui); applyView();
    if (v) { grabSel(); render(); setTimeout(function () { ta.focus(); }, 30); }
    closeMenu();
  }
  openBtn.addEventListener("click", function () { setOpen(pane.hidden); });
  /* three views, like the workspace: docked (the lesson makes room), a side panel over it, or a floating window */
  function view() { return ui.view || "dock"; }
  function applyView() {
    var v = view(), wide = innerWidth > 960;
    document.documentElement.classList.toggle("lai-on", !pane.hidden && wide && v === "dock");
    pane.classList.toggle("lai-side", wide && v === "side"); pane.classList.toggle("lai-float", wide && v === "float");
    if (wide && v === "float") placeFloat(); else pane.style.left = pane.style.top = pane.style.width = pane.style.height = ""; if (grip) grip();
  }
  function placeFloat() {
    var f = ui.float || {}, w = Math.min(Math.max(f.w || 400, 300), innerWidth - 16), h = Math.min(Math.max(f.h || Math.min(620, innerHeight - 100), 280), innerHeight - 16);
    var x = f.x != null ? f.x : innerWidth - w - 24, y = f.y != null ? f.y : innerHeight - h - 24;
    pane.style.width = w + "px"; pane.style.height = h + "px";
    pane.style.left = Math.min(Math.max(0, x), innerWidth - 120) + "px"; pane.style.top = Math.min(Math.max(0, y), innerHeight - 60) + "px";
  }
  function setView(v) { ui.view = v; jset(UK, ui); applyView(); }
  addEventListener("resize", applyView);
  $(".pane-h", pane).addEventListener("pointerdown", function (e) {
    if (!pane.classList.contains("lai-float") || e.target.closest("button")) return;
    e.preventDefault(); var r = pane.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top, h = e.currentTarget;
    try { h.setPointerCapture(e.pointerId); } catch (x) {}
    var mv = function (ev) { var f = ui.float || {}; f.x = ev.clientX - x0; f.y = ev.clientY - y0; ui.float = f; placeFloat(); };
    var up = function () { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); jset(UK, ui); };
    h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up);
  });
  var grip = window.HubResize ? HubResize(pane, { on: function () { return pane.classList.contains("lai-float"); }, min: [300, 280], change: function (b) { ui.float = { x: b.x, y: b.y, w: b.w, h: b.h }; placeFloat(); }, done: function () { jset(UK, ui); } }) : function () {}; grip();
  if (window.ResizeObserver) new ResizeObserver(function () {
    if (!pane.classList.contains("lai-float") || pane.hidden) return;
    var r = pane.getBoundingClientRect(); if (!r.width) return;
    var f = ui.float || {}; if (Math.abs((f.w || 0) - r.width) > 2 || Math.abs((f.h || 0) - r.height) > 2) { f.w = Math.round(r.width); f.h = Math.round(r.height); ui.float = f; jset(UK, ui); }
  }).observe(pane);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pane.hidden && pane.contains(document.activeElement)) setOpen(false); });

  /* ---------- what the AI sees ---------- */
  var main = $("main") || document.body;
  function pageText() {
    var c = main.cloneNode(true);
    $$("script,style,svg,canvas,iframe,button,.quiz,.lab3d,.no-ai,[aria-hidden=true]", c).forEach(function (x) { x.remove(); });
    $$("h1,h2,h3,h4", c).forEach(function (h) { h.textContent = "\n## " + h.textContent.trim() + "\n"; });
    return (c.innerText || c.textContent || "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 90000);
  }
  function sectionNow() {
    var secs = $$("section.sub[id], main section[id]", main), best = null;
    secs.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top < innerHeight * 0.45 && r.bottom > 80) best = s; });
    if (!best) return null;
    var h = $("h2,h3,h4", best);
    return { name: h ? h.textContent.trim() : best.id, text: (best.innerText || "").trim().slice(0, 12000) };
  }
  function grabSel() {
    var s = window.getSelection(), t = s && s.rangeCount ? String(s).trim() : "";
    if (t && main.contains(s.anchorNode)) scopeSel = t.slice(0, 12000);
    paintScope();
  }
  document.addEventListener("selectionchange", function () { if (pane.hidden) return; var s = window.getSelection(); if (s && !s.isCollapsed && main.contains(s.anchorNode)) { scopeSel = String(s).trim().slice(0, 12000); paintScope(); } });
  function paintScope() {
    scopeEl.hidden = !scopeSel;
    scopeEl.innerHTML = scopeSel ? '<span class="sc-chip">' + ic("notes") + "Selected text<button type=\"button\" data-l=\"unscope\" aria-label=\"Ask about the whole lesson\">" + ic("x") + "</button></span>" : "";
  }

  /* ---------- answers: simple HTML only ---------- */
  var OK = { P: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, B: 1, EM: 1, I: 1, CODE: 1, H4: 1, H3: 1, BR: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, PRE: 1 };
  function cleanHtml(h) {
    h = String(h || "").replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "");
    var t = document.createElement("template"); t.innerHTML = h;
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return;
        if (c.nodeType !== 1) { c.remove(); return; }
        walk(c);
        if (!OK[c.tagName]) { if (/^(SCRIPT|STYLE|IFRAME|OBJECT|IMG|SVG|LINK|META)$/.test(c.tagName)) c.remove(); else c.replaceWith.apply(c, [].slice.call(c.childNodes)); return; }
        [].slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
      });
    })(t.content);
    var d = document.createElement("div"); d.appendChild(t.content); return d.innerHTML;
  }
  function textOf(h) { var d = document.createElement("div"); d.innerHTML = h; return (d.innerText || d.textContent || "").trim(); }

  /* ---------- the chat ---------- */
  function paintHead() {
    var t = $(".lai-ttl", pane), want = showHist ? "hist" : "chat"; if (t.dataset.v === want) return; t.dataset.v = want;
    t.innerHTML = showHist ? '<button type="button" class="ph-back" data-l="back" aria-label="Back to the chat" title="Back to the chat">' + ic("chevL") + "History</button>" : ic("spark") + "AI assistant";
  }
  function shortTitle(s) {
    var t = String(s || "").replace(/\s+/g, " ").trim()
      .replace(/^(hey|hi|hello)[,!.\s]+/i, "").replace(/^(can|could|would|will) you (please )?/i, "").replace(/^please /i, "")
      .replace(/^(i want you to|i need you to|help me( to)?|tell me) /i, "").replace(/[?!.]+$/, "");
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (t.length > 46) { var c = t.slice(0, 46), sp = c.lastIndexOf(" "); t = (sp > 20 ? c.slice(0, sp) : c).replace(/[,.;:\s]+$/, "") + "\u2026"; }
    return t || "Chat";
  }
  /* old chats were named by their whole question; a tool's question shows as the tool's name */
  function niceName(n) { for (var i = 0; i < TOOLS.length; i++) if (n === TOOLS[i][2] || n === TOOLS[i][2].slice(0, 90)) return TOOLS[i][0]; return shortTitle(n); }
  /* ---------- concept maps ---------- */
  var dark = function () { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
  function mapOf(m) { if (m._k !== m.a) { m._k = m.a; m._t = window.MindMap ? MindMap.parse(cleanHtml(m.a), TITLE) : null; } return m._t; }
  function answer(m, i) {
    if (!m.map) return cleanHtml(m.a);
    if (m.busy) return ""; var t = mapOf(m); return t ? '<button type="button" class="mm-box" data-l="bigmap" data-i="' + i + '" title="Open full size" aria-label="Open the map full size">' + MindMap.svg(t, dark()) + "</button>" : cleanHtml(m.a);
  }
  function bigMap(m) {
    var t = mapOf(m); if (!t) return; var d = el("dialog", "lai-map", '<div class="lai-mh"><b>' + esc(t.t) + '</b><button type="button" class="ib" aria-label="Close">' + ic("x") + '</button></div><div class="lai-mb">' + MindMap.svg(t, dark()) + "</div>");
    document.body.appendChild(d); d.showModal(); d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("button")) d.close(); }); d.addEventListener("close", function () { d.remove(); });
  }
  /* a new note in the workspace with the map on a canvas, ready to move around */
  function mapToNote(m) {
    var id = uid(), bid = uid(), now = Date.now(), b = {}; b[bid] = MindMap.board(mapOf(m), dark());
    try { localStorage.setItem("hub-note-" + id, JSON.stringify({ id: id, title: "Concept map: " + subjName(PAGE), html: '<div class="emb" data-kind="board" data-board="' + bid + '" data-h="520"></div><p><br></p>', boards: b, subject: PAGE, tags: [], pinned: false, created: now, updated: now, trashed: 0 })); } catch (e) { return; }
    window.open("notes?note=" + id, "studyhub-notes");
  }
  function render() {
    paintHead();
    if (showHist) return renderHist();
    if (!chat.msgs.length) { chatEl.innerHTML = '<div class="ai-hello">' + ic("spark") + "<b>How can I help with this lesson?</b><span style=\"font-size:13px;color:var(--muted)\">" + esc(TITLE) + "</span></div>"; return; }
    chatEl.innerHTML = chat.msgs.map(function (m, i) {
      var acts = m.busy ? '<button type="button" class="ai-rb" data-l="stop">' + ic("x") + "<span>Stop</span></button>"
        : m.err ? '<button type="button" class="ai-rb pri" data-l="retry" data-i="' + i + '">' + ic("restore") + "<span>Try again</span></button>"
        : (m.map && mapOf(m) ? (window.StudyHubSync && StudyHubSync.user() ? '<button type="button" class="ai-rb pri" data-l="mapnote" data-i="' + i + '">' + ic("notes") + "<span>Open on a canvas</span></button>" : "") + '<span class="sp"></span><button type="button" class="ai-ib" data-l="mappng" data-i="' + i + '" aria-label="Download as a picture" title="Download as a picture">' + ic("dl") + "</button>" : '<span class="sp"></span>') + '<button type="button" class="ai-ib" data-l="copy" data-i="' + i + '" aria-label="Copy" title="Copy">' + ic("copy") + '</button><button type="button" class="ai-ib" data-l="retry" data-i="' + i + '" aria-label="Try again" title="Try again">' + ic("restore") + '</button><button type="button" class="ai-ib" data-l="drop" data-i="' + i + '" aria-label="Remove from the chat" title="Remove from the chat">' + ic("trash") + "</button>";
      return '<div class="msg-u"><div class="bub-u">' + (m.sel ? '<span class="bu-sc">Selection</span>' : m.src === "ask" ? '<span class="bu-sc">Ask first</span>' : "") + esc(m.map ? "Concept map" : m.q) + "</div></div>" +
        '<div class="msg-a"><div class="ai-out' + (m.err ? " ai-err" : "") + '" data-o="' + i + '">' + (m.err ? esc(m.err) : m.a && !(m.map && m.busy) ? answer(m, i) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div><div class="ai-acts">' + acts + "</div></div>";
    }).join("");
    chatEl.scrollTop = chatEl.scrollHeight;
  }
  function persist() {
    if (!chat.msgs.some(function (m) { return m.a && !m.err; })) return;
    var all = chats().filter(function (c) { return c.id !== chat.id; });
    var f0 = chat.msgs[0];
    all.push({ id: chat.id, page: chat.page, name: chat.name || (chat.name = shortTitle(f0.label || f0.q)), t: Date.now(), msgs: chat.msgs.filter(function (m) { return m.a && !m.err; }).map(function (m) { return { q: m.q, a: m.a, sel: m.sel ? 1 : 0, map: m.map ? 1 : undefined, src: m.src }; }) });
    saveChats(all);
  }
  function ask(q, opt) {
    q = String(q || "").trim(); if (!q || busy) return;
    opt = opt || {};
    showHist = false;
    var sel = opt.sel != null ? opt.sel : scopeSel, sec = sel ? null : sectionNow();
    var m = { q: q, a: "", busy: true, map: opt.map ? 1 : 0, sel: !!sel, label: opt.label ? opt.label + (sel ? " \u00b7 selection" : sec ? " \u00b7 " + sec.name : "") : "" };
    if (opt.at != null) chat.msgs.splice(opt.at, 1, m); else chat.msgs.push(m);
    render();
    var hist = chat.msgs.filter(function (x) { return x !== m && x.a && !x.err; }).slice(-6).map(function (x) { return { q: x.q, a: textOf(x.a).slice(0, 4000) }; });
    var ctrl = window.AbortController ? new AbortController() : null; busy = ctrl || {};
    fetch("/api/lesson-ai", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal,
      body: JSON.stringify({ title: TITLE, page: pageText(), focus: sel || (sec ? "Section: " + sec.name + "\n" + sec.text : ""), focusKind: sel ? "selection" : "section", ask: q, history: hist }) })
      .then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || (r.status === 404 ? "AI only works on the Spacebar site." : "AI didn't answer (" + r.status + ").")); });
        var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
        var pump = function () {
          return rd.read().then(function (x) {
            if (x.done) return;
            buf += dec.decode(x.value, { stream: true });
            var lines = buf.split("\n"); buf = lines.pop();
            lines.forEach(function (l) {
              if (l.indexOf("data:") !== 0) return;
              try { var j = JSON.parse(l.slice(5)), c = j.candidates && j.candidates[0]; if (c && c.content && c.content.parts) c.content.parts.forEach(function (p) { if (p.text && !p.thought) m.a += p.text; }); } catch (e) {}
            });
            var o = $('[data-o="' + chat.msgs.indexOf(m) + '"]', chatEl); if (o) { o.innerHTML = answer(m) || '<span class="typing"><i></i><i></i><i></i></span>'; chatEl.scrollTop = chatEl.scrollHeight; }
            return pump();
          });
        };
        return pump();
      })
      .then(function () { m.busy = false; busy = null; if (!m.a.trim()) m.err = "AI sent back nothing. Try again."; render(); persist(); })
      .catch(function (e) { m.busy = false; busy = null; m.err = e && e.name === "AbortError" ? (m.a ? "" : "Stopped.") : !navigator.onLine ? "You're offline. AI needs the internet." : (e && e.message && !/fetch|network/i.test(e.message) && e.message) || "AI isn't reachable right now."; if (!m.err) delete m.err; render(); persist(); });
    ta.value = ""; fitTa();
  }
  function fitTa() { ta.style.height = "auto"; ta.style.height = Math.min(160, ta.scrollHeight) + "px"; }
  ta.addEventListener("input", fitTa);
  (function typewriter(ideas) {
    var i = 0, j = 0, back = false, fixed = function () { return scopeSel ? "Ask about the selected text\u2026" : ""; };
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { (function still() { ta.placeholder = fixed() || ideas[0]; setTimeout(still, 1000); })(); return; }
    (function tick() {
      var f = fixed(); if (f) { ta.placeholder = f; j = 0; back = false; return setTimeout(tick, 500); }
      if (ta.value || pane.hidden) return setTimeout(tick, 700);
      var s2 = ideas[i % ideas.length];
      if (!back) { j++; ta.placeholder = s2.slice(0, j); if (j >= s2.length) { back = true; return setTimeout(tick, 2200); } return setTimeout(tick, 40 + Math.random() * 45); }
      j = Math.max(0, j - 2); ta.placeholder = s2.slice(0, j); if (!j) { back = false; i++; return setTimeout(tick, 300); } setTimeout(tick, 18);
    })();
  })(["Ask anything about this lesson\u2026", "Explain this section like I\u2019m new", "Quiz me on what I just read", "Why does this matter in real life?", "What would an exam ask here?", "Give me an example of this"]);
  ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); } });

  /* ---------- history: a folder per subject, chats and Ask first questions together ---------- */
  function askFirst() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (!k || k.indexOf("tts-history:") !== 0) continue;
      var pg = pageKey(k.slice(12)), list = jget(k, []);
      if (Array.isArray(list)) list.forEach(function (x, j) { if (x && x.q) out.push({ kind: "ask", key: k, j: j, page: pg, t: x.t || 0, name: x.q, a: x.a || "", sec: x.sec || "" }); });
    }
    return out;
  }
  function allItems() {
    return chats().map(function (c) { return { kind: "chat", id: c.id, page: c.page || "index", t: c.t || 0, name: c.name || "Chat", n: (c.msgs || []).length }; }).concat(askFirst());
  }
  function renderHist() {
    var items = allItems(), groups = {};
    items.forEach(function (x) { (groups[x.page] = groups[x.page] || []).push(x); });
    var keys = Object.keys(groups).sort(function (a, b) { if (a === PAGE) return -1; if (b === PAGE) return 1; return subjName(a).localeCompare(subjName(b)); });
    paintHead();
    var h = '<div class="ai-hist">';
    if (!keys.length) h += '<div class="ah-none">No chats yet. Questions you ask here, and with Ask first while a lesson is read aloud, show up in a folder for each subject.</div>';
    keys.forEach(function (k) {
      var open = ui.folds[k] != null ? !!ui.folds[k] : k === PAGE, list = groups[k].sort(function (a, b) { return b.t - a.t; });
      h += '<button type="button" class="ah-fold' + (k === PAGE ? " cur" : "") + '" data-fold="' + esc(k) + '" aria-expanded="' + open + '">' + ic("chev", ' class="chev"') + ic(open ? "folderOpen" : "folder", ' class="fo"') + '<span class="nm">' + esc(subjName(k)) + '</span><span class="n">' + list.length + "</span></button>";
      if (open) h += '<div class="ah-in">' + list.map(function (x) {
        var id = x.kind === "chat" ? 'data-chat="' + esc(x.id) + '"' : 'data-ask="' + esc(x.key) + '" data-j="' + x.j + '"';
        return '<div class="ah-it" ' + id + ' role="button" tabindex="0" title="' + esc(x.name) + '"><div class="ah-t">' + esc(niceName(x.name)) + '</div><div class="ah-m"><span class="ah-tag">' + (x.kind === "chat" ? "Chat" : "Ask first") + "</span>" + (x.kind === "ask" && x.sec ? esc(x.sec) + " \u00b7 " : x.kind === "chat" && x.n > 1 ? x.n + " questions \u00b7 " : "") + esc(when(x.t)) + '</div><button type="button" class="ah-x" data-del aria-label="Delete" title="Delete">' + ic("trash") + "</button></div>";
      }).join("") + "</div>";
    });
    chatEl.innerHTML = h + "</div>";
  }
  function openChat(id) {
    var c = chats().filter(function (x) { return x.id === id; })[0]; if (!c) return;
    chat = { id: c.id, page: c.page, name: c.name, msgs: (c.msgs || []).map(function (m) { return { q: m.q, a: m.a, sel: !!m.sel, map: m.map, src: m.src }; }) };
    showHist = false; render();
  }
  function openAsk(key, j) {
    var x = (jget(key, []) || [])[j]; if (!x) return;
    chat = { id: uid(), page: pageKey(key.slice(12)), msgs: [{ q: x.q, a: "<p>" + esc(x.a) + "</p>", src: "ask" }] };
    showHist = false; render();
  }
  function newChat() { chat = { id: uid(), page: PAGE, msgs: [] }; showHist = false; scopeSel = ""; paintScope(); render(); ta.focus(); }

  /* ---------- the ... menu ---------- */
  var menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(anchor) {
    if (menuEl) return closeMenu();
    var n = allItems().length;
    menuEl = el("div", "lai-pop", '<div class="menu" role="menu"><button type="button" class="mi" data-m="new">' + ic("plus") + '<span>New chat</span></button><button type="button" class="mi" data-m="hist">' + ic("history") + "<span>History</span>" + (n ? '<span class="k">' + n + "</span>" : "") + "</button>" +
      (innerWidth > 960 ? '<div class="msep"></div><div class="mh">View</div>' + [["dock", "Docked"], ["side", "Side panel"], ["float", "Floating"]].map(function (v) { return '<button type="button" class="mi" data-m="v-' + v[0] + '"><span>' + v[1] + "</span>" + (view() === v[0] ? '<span class="k">\u2713</span>' : "") + "</button>"; }).join("") : "") + "</div>");
    menuEl.style.cssText = "position:fixed;z-index:95";
    document.body.appendChild(menuEl);
    var r = anchor.getBoundingClientRect(), w = menuEl.offsetWidth;
    menuEl.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px"; menuEl.style.top = (r.bottom + 6) + "px";
    menuEl.addEventListener("click", function (e) { var b = e.target.closest("[data-m]"); if (!b) return; var k = b.getAttribute("data-m"); closeMenu(); if (k.indexOf("v-") === 0) setView(k.slice(2)); else if (k === "new") newChat(); else { showHist = true; render(); } });
  }
  document.addEventListener("mousedown", function (e) { if (menuEl && !menuEl.contains(e.target) && !e.target.closest('[data-l="menu"]')) closeMenu(); });

  pane.addEventListener("mousedown", function (e) { if (e.target.closest("button") && !e.target.closest("textarea")) e.preventDefault(); });
  pane.addEventListener("click", function (e) {
    var b = e.target.closest("[data-l]"), k = b && b.getAttribute("data-l"), i = b ? +b.getAttribute("data-i") : -1;
    if (k === "close") return setOpen(false);
    if (k === "menu") return openMenu(b);
    if (k === "send") return ask(ta.value);
    if (k === "tools") { ui.tools = ui.tools === false; jset(UK, ui); pane.classList.toggle("tools-off", ui.tools === false); b.setAttribute("aria-pressed", String(ui.tools !== false)); return; }
    if (k === "unscope") { scopeSel = ""; paintScope(); return; }
    if (k === "stop") { if (busy && busy.abort) busy.abort(); return; }
    if (k === "copy") { var m = chat.msgs[i]; if (m && navigator.clipboard) navigator.clipboard.writeText(textOf(m.a)); b.innerHTML = ic("tick"); setTimeout(function () { if (b.isConnected) b.innerHTML = ic("copy"); }, 1200); return; }
    if (k === "retry") { var mm = chat.msgs[i]; if (mm) ask(mm.q, { at: i, map: mm.map, label: mm.map ? "Concept map" : "", sel: mm.sel ? scopeSel || " " : "" }); return; }
    if (k === "bigmap") return bigMap(chat.msgs[i]);
    if (k === "mapnote") return mapToNote(chat.msgs[i]);
    if (k === "mappng") { MindMap.png(mapOf(chat.msgs[i]), dark()).then(function (f) { var a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = "concept-map-" + PAGE + ".png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5e3); }); return; }
    if (k === "drop") { chat.msgs.splice(i, 1); render(); persist(); return; }
    if (k === "back") { showHist = false; render(); return; }
    var t = e.target.closest("[data-tool]"); if (t) { var T = TOOLS[+t.getAttribute("data-tool")]; return ask(T[2], { label: T[0], map: T[3] === "map" }); }
    var f = e.target.closest("[data-fold]"); if (f) { var fk = f.getAttribute("data-fold"); ui.folds[fk] = f.getAttribute("aria-expanded") !== "true"; jset(UK, ui); renderHist(); return; }
    var it = e.target.closest(".ah-it"); if (!it) return;
    if (e.target.closest("[data-del]")) {
      if (it.hasAttribute("data-chat")) { var cid = it.getAttribute("data-chat"); saveChats(chats().filter(function (c) { return c.id !== cid; })); if (chat.id === cid) chat = { id: uid(), page: PAGE, msgs: [] }; }
      else { var key = it.getAttribute("data-ask"), j = +it.getAttribute("data-j"), l = jget(key, []); l.splice(j, 1); jset(key, l); }
      renderHist(); return;
    }
    if (it.hasAttribute("data-chat")) openChat(it.getAttribute("data-chat")); else openAsk(it.getAttribute("data-ask"), +it.getAttribute("data-j"));
  });

  if (ui.open && innerWidth > 960) setOpen(true);
})();
