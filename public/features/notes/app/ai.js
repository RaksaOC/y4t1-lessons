/* The AI panel: its tools, chats and the conversation */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, LS = App.LS, MOD = App.MOD, U = App.U, ago = App.ago, app = App.app, applyWidths = App.applyWidths, clamp = App.clamp,
      clean = App.clean, debounce = App.debounce, el = App.el, esc = App.esc, ic = App.ic, isCanvas = App.isCanvas, isDeck = App.isDeck,
      isLesson = App.isLesson, jget = App.jget, jset = App.jset, menuAt = App.menuAt, plural = App.plural, rangeIn = App.rangeIn, rangeRect = App.rangeRect,
      saveU = App.saveU, setPane = App.setPane, small = App.small, syncTabs = App.syncTabs, textOf = App.textOf, togglePane = App.togglePane, uid = App.uid,
      words = App.words;
  /* for the other files */
  App.aiChatMenu = aiChatMenu; App.aiMenu = aiMenu; App.answerInto = answerInto; App.applyAiView = applyAiView; App.archiveChat = archiveChat;
  App.boardAi = boardAi; App.boxAsk = boxAsk; App.boxPick = boxPick; App.buildAi = buildAi; App.dgSrc = dgSrc; App.isL = isL;
  App.lessonPaint = lessonPaint; App.lessonRun = lessonRun; App.msgHtml = msgHtml; App.msgOf = msgOf; App.newChat = newChat; App.openAi = openAi;
  App.overBoard = overBoard; App.paintMsgOut = paintMsgOut; App.paintScope = paintScope; App.renderChat = renderChat;

  var aiEl = App.aiEl = $("#ai"), AI = App.AI = { busy: false, ctrl: null, out: "", last: null };
  var AI_ACTS = [
    ["voice", "mic", "Voice note"], ["photo", "camera", "Photo to text"], ["fix", "spell", "Fix spelling & grammar"], ["layout", "spark", "Format"], ["format", "wand", "Tidy into study notes"], ["conceptmap", "map", "Concept map"], ["equations", "sigma", "Clean up equations"], ["simplify", "smile", "Explain simply"],
    ["shorter", "shorter", "Make shorter"], ["longer", "longer", "Make longer"], ["summary", "summary", "Create summary"], ["keyterms", "book", "Key terms"],
    ["quiz", "quiz", "Practice questions"], ["flashcards", "cards", "Flashcards"], ["table", "table", "Turn into a table"], ["diagram", "diagram", "Create diagram"]
  ];
  var AI_HINT = { voice: "Record a lecture or a thought: you get the words and a summary", photo: "Reads a whiteboard, handwriting or a slide into the note", conceptmap: "The main ideas as a mind map you can put on a canvas", equations: "Finds maths typed as plain text and turns it into real equations", fix: "Corrects mistakes and changes nothing else", layout: "Your exact words, laid out well: headings, bullets, tables, real equations, code blocks", format: "Headings, bullet lists and bold terms", simplify: "Plain words a first-year student gets",
    shorter: "About half as long, keeps the key facts", longer: "More explanation and a short example", summary: "Reads the whole note and adds a summary section at the bottom", keyterms: "Each term with a one-line definition",
    quiz: "Questions with answers to test yourself", flashcards: "A front-and-back table to revise from", table: "Puts the facts in rows and columns", diagram: "A flowchart, timeline or other picture of it. Type what you want first, or it draws the note", continue: "Writes the next paragraph or two" };
  var REWRITES = App.REWRITES = { fix: 1, improve: 1, layout: 1, format: 1, simplify: 1, shorter: 1, longer: 1, equations: 1, table: 1, translate: 1 }; /* the answer is a new version of the text; anything else is added at the cursor */
  var AI_NAME = { voice: "Voice note", photo: "Text from the photo", conceptmap: "Concept map", equations: "Equations",  fix: "Fixed", improve: "Improved", layout: "Formatted", format: "Tidied", simplify: "Simpler", shorter: "Shorter", longer: "Longer", summary: "Summary", keyterms: "Key terms", quiz: "Practice questions", flashcards: "Flashcards", table: "Table", diagram: "Diagram", outline: "Outline", continue: "Next part", translate: "Translation", code: "Code", custom: "Result" };
  var LANGS = ["Khmer", "English", "French", "Chinese", "Japanese", "Korean", "Vietnamese", "Spanish"]; App.lastLang = "Khmer";
  var LANG_NATIVE = { Khmer: "ភាសាខ្មែរ", English: "English", French: "Français", Chinese: "中文", Japanese: "日本語", Korean: "한국어", Vietnamese: "Tiếng Việt", Spanish: "Español" };
  /* turn into code: the languages a code block knows. The first lets the AI choose from what the text is about */
  var CODES = [["", "Best fit"], ["py", "Python"], ["js", "JavaScript"], ["ts", "TypeScript"], ["java", "Java"], ["c", "C"], ["cpp", "C++"], ["go", "Go"], ["rust", "Rust"], ["php", "PHP"], ["sql", "SQL"], ["sh", "Terminal"], ["html", "HTML"], ["css", "CSS"]], lastCode = "";
  function codeName(k) { return k ? (CODES.filter(function (c) { return c[0] === k; })[0] || [])[1] || "" : ""; }
  function codeMenu() { return ["Turn into code"].concat(CODES.map(function (c) { return [c[0] === lastCode ? "tick" : c[0] ? "" : "spark", c[1], function () { lastCode = c[0]; App.aiRun("code", { lang: c[0] }); }]; })); }
  function atSelection() { var r = rangeIn(); return r ? rangeRect(r) : App.ed; }
  function actLabel(L) {
    if (L.label) return L.label;
    if (L.action === "custom" || isL(L)) return L.ask;
    if (L.action === "translate") return "Translate into " + L.lang; if (L.action === "code") return "Turn into " + (codeName(L.lang) || "code");
    if (L.action === "diagram" && L.ask) return "Diagram: " + L.ask;
    for (var i = 0; i < AI_ACTS.length; i++) if (AI_ACTS[i][0] === L.action) return AI_ACTS[i][2];
    return AI_NAME[L.action] || "Result";
  }
  /* every tool that works on a selection, for the bar over selected text and the right-click menu */
  function aiMenu() {
    return AI_ACTS.filter(function (a) { return !{ voice: 1, photo: 1, summary: 1 }[a[0]]; }).map(function (a) { return [a[1], a[2], function () { App.aiRun(a[0]); }]; })
      .concat([["code", "Turn into code\u2026", function () { menuAt(atSelection(), codeMenu()); }], ["translate", "Translate into " + App.lastLang, function () { App.aiRun("translate", { lang: App.lastLang }); }], ["translate", "Another language\u2026", function () { var r = rangeIn(); menuAt(r ? rangeRect(r) : App.ed, ["Translate into"].concat(LANGS.map(function (l) { return ["", l, function () { App.aiRun("translate", { lang: l }); }, LANG_NATIVE[l] !== l ? LANG_NATIVE[l] : ""]; }))); }]]);
  }
  AI.msgs = []; AI.note = null;
  function buildAi() {
    if (aiEl.dataset.built) return; aiEl.dataset.built = 1;
    aiEl.innerHTML = '<div class="pane-h"><span>' + ic("spark") + 'AI assistant</span><span class="ph-r">' +
      '<button class="ib" type="button" data-chat="menu" aria-label="Chat menu" data-tip="Chat" aria-haspopup="menu">' + ic("more") + "</button>" +
      '<button class="ib" type="button" data-close="ai" aria-label="Close AI" title="Close AI (' + MOD + 'J)">' + ic("x") + "</button></span></div>" +
      '<div class="ai-chat" id="ai-chat" aria-live="polite"></div>' +
      '<div class="ai-comp">' +
      '<div class="ai-tools" role="toolbar" aria-label="AI tools">' + AI_ACTS.map(function (a) { return '<button type="button" class="ai-a"' + (/^(fix|simplify|shorter|longer)$/.test(a[0]) ? " data-box" : "") + ' data-ai="' + a[0] + '" data-tip="' + esc(a[2]) + '" data-hint="' + esc(AI_HINT[a[0]]) + '">' + ic(a[1]) + "<span>" + esc(a[2]) + "</span></button>"; }).join("") +
      '<button type="button" class="ai-a" data-box data-lang-menu data-tip="Translate" data-hint="Pick a language. Keeps the formatting, numbers and technical terms">' + ic("translate") + '<span>Translate</span></button><button type="button" class="ai-a" data-box="code" data-code-menu data-tip="Turn into code" data-hint="Steps, pseudocode or a description become working code. Pick a language, or let it choose">' + ic("code") + "<span>Turn into code</span></button></div>" +
      '<div class="ai-tools ai-ls" role="toolbar" aria-label="AI tools for this lesson">' + LessonAsk.map(function (t, i) { return '<button type="button" class="ai-a" data-ls="' + i + '" data-tip="' + esc(t[0]) + '" data-hint="' + esc(t[4] || t[2]) + '">' + ic(t[1]) + "<span>" + esc(t[0]) + "</span></button>"; }).join("") + "</div>" +
      '<div class="ai-box"><div class="ai-scope" id="ai-scope" hidden></div><div class="ai-inp">' +
      '<button type="button" class="ai-tg" data-tools aria-label="AI tools" data-tip="AI tools" aria-pressed="' + (U.aiTools !== false) + '">' + ic("wand") + "</button>" +
      '<textarea id="ai-ask" class="ta-plain" rows="1" placeholder="Ask anything about this note…" maxlength="600" aria-label="Ask the AI"></textarea>' +
      '<button type="button" class="ai-send" data-ai="custom" aria-label="Send" data-tip="Send (Enter)" data-hint="Shift+Enter starts a new line">' + ic("send") + "</button></div></div></div>";
    var tools = $(".ai-tools", aiEl);
    aiEl.addEventListener("wheel", function (e) { /* never scroll the note behind the panel */
      var sc = e.target.closest(".ai-chat,textarea,.ai-tools,.menu"); if (sc && sc.classList.contains("ai-tools")) return;
      if (!sc || sc.scrollHeight <= sc.clientHeight + 1) e.preventDefault();
    }, { passive: false });
    $$(".ai-tools", aiEl).forEach(function (tools) { tools.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tools.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); });
    aiEl.addEventListener("mousedown", function (e) { if (e.target.closest("button") && !e.target.closest("textarea,.dd")) e.preventDefault(); });
    aiEl.addEventListener("click", function (e) {
      var lm = e.target.closest("[data-lang-menu]");
      if (lm) return menuAt(lm, ["Translate into"].concat(LANGS.map(function (l) { return [l === App.lastLang ? "tick" : "", l, function () { App.aiRun("translate", { lang: l }); }, LANG_NATIVE[l] !== l ? LANG_NATIVE[l] : ""]; })), { focus: true });
      var cdm = e.target.closest("[data-code-menu]"); if (cdm) return menuAt(cdm, codeMenu(), { focus: true });
      var mp = e.target.closest(".mm-box"); if (mp) return App.bigMap(mp.getAttribute("data-m"));
      var lt = e.target.closest("[data-ls]"); if (lt) return isLesson() && lessonRun({ tool: LessonAsk[+lt.getAttribute("data-ls")] });
      var b = e.target.closest("[data-ai]"), ba = b && b.getAttribute("data-ai");
      if (ba === "voice") return App.recordVoice();
      if (ba === "photo") return App.photoMenu(b);
      if (b) return App.aiRun(ba);
      var r = e.target.closest("[data-res]"); if (r) return App.aiResult(r.getAttribute("data-res"), r.getAttribute("data-m"));
      var cm = e.target.closest('[data-chat="menu"]');
      if (cm) {
        aiChatMenu(cm);
        return;
      }
      var hb = e.target.closest("[data-hist]");
      if (hb) { var hk = hb.getAttribute("data-hist"); if (hk === "back") { AI.showHist = false; renderChat(); } else if (e.target.closest("[data-hdel]")) { dropHist(hk); renderChat(); } else openHist(hk); return; }
      if (e.target.closest('[data-scope="clear"]')) { App.aiRange = null; App.aiBox = null; if (isLesson()) LessonStudio.run({ k: "unselect" }); paintScope(); }
      var tg = e.target.closest("[data-tools]"); if (tg) { U.aiTools = U.aiTools === false; saveU(); tg.setAttribute("aria-pressed", U.aiTools !== false); aiEl.classList.toggle("tools-off", U.aiTools === false); }
    });
    var ask = $("#ai-ask");
    typewriter(ask, ["Ask anything about this note…", "Summarise this in 5 bullet points", "Make a quiz from this note", "Explain the hardest part simply", "Turn this into flashcards", "What\u2019s missing from my notes?"],
      function () { return isLesson() ? (LessonStudio.sel() ? "Ask about the selected text\u2026" : "") : !App.cur ? "Open a note first" : App.aiBox ? "Ask about this text\u2026" : app.classList.contains("ai-over") ? "Select some text on the page" : App.aiRange && App.ed.contains(App.aiRange.commonAncestorContainer) ? "Ask about the selected text\u2026" : ""; });
    var grow = function () { ask.style.height = "auto"; ask.style.height = Math.min(160, ask.scrollHeight) + "px"; };
    ask.addEventListener("input", grow);
    aiEl.addEventListener("keydown", function (e) { if (e.target.id === "ai-ask" && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); App.aiRun("custom"); } });
    aiEl.classList.toggle("tools-off", U.aiTools === false);
    /* floating: drag it by its header */
    $(".pane-h", aiEl).addEventListener("pointerdown", function (e) {
      if ((U.aiView || "dock") !== "float" || e.target.closest("button")) return;
      e.preventDefault(); var r = aiEl.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top, h = e.currentTarget;
      h.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
      var mv = function (ev) { var f = U.aiFloat || {}; f.x = clamp(ev.clientX - x0, 0, innerWidth - 120); f.y = clamp(ev.clientY - y0, 0, innerHeight - 60); U.aiFloat = f; placeFloat(); };
      var up = function () { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); document.body.classList.remove("resizing"); saveU(); };
      h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up);
    });
    aiGrip = HubResize(aiEl, { on: function () { return U.aiView === "float" && !small(); }, min: [300, 280], change: function (b) { U.aiFloat = { x: b.x, y: b.y, w: b.w, h: b.h }; placeFloat(); }, done: saveU });
    if (window.ResizeObserver) new ResizeObserver(function () {
      if ((U.aiView || "dock") !== "float" || aiEl.hidden) return;
      var r = aiEl.getBoundingClientRect(); if (!r.width) return;
      var f = U.aiFloat || {}; if (Math.abs((f.w || 0) - r.width) > 2 || Math.abs((f.h || 0) - r.height) > 2) { f.w = Math.round(r.width); f.h = Math.round(r.height); U.aiFloat = f; saveUSoon(); }
    }).observe(aiEl);
    renderChat();
  }
  /* text picked on a canvas: the assistant opens beside it, or over it when it covers the screen */
  App.aiBox = null;
  function overBoard() { return isDeck() || isCanvas() || !!$(".dck:not(.in)") || !!$('.emb.full[data-kind="board"]', App.ed); }
  var aiAt = null; /* the last canvas it worked on: its page is fitted again when the panel comes or goes */
  function boxAsk(T) { App.aiBox = aiAt = T; App.aiRange = null; boardAi(true); paintScope(); if (!AI.msgs.length) renderChat(); setTimeout(function () { if (App.aiBox === T) T.look(); }, 120); var a = $("#ai-ask"); if (a) a.focus({ preventScroll: true }); }
  function boxPick(T) {
    if (!app.classList.contains("ai-over")) return; if (T && App.aiBox && App.aiBox.id === T.id && App.aiBox.part && !T.part && App.aiBox.alive()) return; /* the words picked in it stay picked while you type to the AI */
    if (!T && aiEl.contains(document.activeElement) && App.aiBox && App.aiBox.alive()) return; App.aiBox = T; paintScope();
  }
  var aiLent = false; /* the panel was closed before the canvas asked for it */
  function boardAi(v, keep) {
    var full = !isDeck() && !isCanvas(); if (v) { if ($("#ai").hidden) { aiLent = true; setPane("ai", true); U.ai = false; saveU(); } if (app.classList.contains("ai-tab")) { U.sideTab = "ai"; syncTabs(); } app.classList.add("ai-over"); app.classList.toggle("ai-board", full); if (AI.showHist) { AI.showHist = false; renderChat(); } boardRoom(); if (!AI.msgs.length) renderChat(); paintScope(); return; }
    if (!app.classList.contains("ai-over")) return; app.classList.remove("ai-over", "ai-board"); App.aiBox = null; if (!keep && App.SUG && App.SUG.box) App.sugClose(); if (!AI.msgs.length) renderChat(); if (aiLent) { aiLent = false; setPane("ai", false); } else paintScope(); boardRoom(); if (aiAt) setTimeout(function () { if (aiAt.host.closest(".dck")) aiAt.look(); }, 60);
  }
  /* a docked panel takes its width from the canvas; on a small screen it lies over it */
  function boardRoom() { var dock = app.classList.contains("ai-board") && (U.aiView || "dock") === "dock" && !small(); document.documentElement.style.setProperty("--ai-room", dock ? Math.round(aiEl.getBoundingClientRect().width) + "px" : "0px"); }
  addEventListener("resize", boardRoom);
  function paintScope() {
    var s = $("#ai-scope"); if (!s) return;
    if (App.aiBox && !App.aiBox.alive()) App.aiBox = null; aiEl.classList.toggle("box-on", !!App.aiBox || app.classList.contains("ai-over")); aiEl.classList.toggle("box-code", !!App.aiBox && App.aiBox.type === "code");
    if (App.aiBox) { s.hidden = false; s.innerHTML = '<span class="sc-chip">' + ic(App.aiBox.type === "table" ? "table" : App.aiBox.type === "code" ? "code" : "text") + esc(App.aiBox.name) + " \u00b7 " + plural(words(App.aiBox.text()), "word") + '<button type="button" data-scope="clear" aria-label="Clear" data-tip="Clear">' + ic("x") + "</button></span>"; $("#ai-ask").placeholder = "Ask about this text\u2026"; return; }
    if (isLesson()) { var ln = LessonStudio.sel(); s.hidden = !ln; if (ln) s.innerHTML = '<span class="sc-chip">' + ic("cont") + "Selection \u00b7 " + plural(ln, "word") + '<button type="button" data-scope="clear" aria-label="Ask about the whole lesson" data-tip="Ask about the whole lesson">' + ic("x") + "</button></span>"; return; }
    var on = App.cur && App.aiRange && App.ed.contains(App.aiRange.commonAncestorContainer);
    s.hidden = !on;
    if (on) s.innerHTML = '<span class="sc-chip">' + ic("cont") + "Selection · " + plural(words(App.aiRange.toString()), "word") + '<button type="button" data-scope="clear" aria-label="Use the whole note instead" data-tip="Use the whole note">' + ic("x") + "</button></span>";
    var a = $("#ai-ask"); if (a && (!App.cur || on)) a.placeholder = !App.cur ? "Open a note first" : "Ask about the selected text…";
  }
  function aiChatMenu(cm) {
    var V = U.aiView || "dock", vi = function (v, icon, name) { return [icon, name, function () { setAiView(v); }, V === v ? "\u2713" : ""]; };
    menuAt(cm, [["plus", "New chat", newChat], ["history", "History", function () { AI.showHist = true; renderChat(); }, allHist().length ? String(allHist().length) : ""], null, "View",
      vi("dock", "vdock", "Docked"), vi("side", "vside", "Side panel"), vi("float", "vfloat", "Floating")], { right: true });
  }
  function openAi() { if (overBoard()) return boardAi(true); if ($("#ai").hidden) togglePane("ai", true); else if (app.classList.contains("ai-tab") && U.sideTab !== "ai") { U.sideTab = "ai"; saveU(); syncTabs(); } }
  /* three ways to show the panel: docked (the note makes room), a side panel over the note, or a floating window */
  var saveUSoon = App.saveUSoon = debounce(saveU, 400);
  function setAiView(v) { U.aiView = v; saveU(); applyAiView(); }
  var aiGrip = null;
  function applyAiView() {
    if (aiGrip) aiGrip();
    var v = U.aiView || "dock";
    app.classList.toggle("ai-side", v === "side"); app.classList.toggle("ai-float", v === "float");
    if (v === "float") placeFloat(); else { aiEl.style.left = aiEl.style.top = aiEl.style.height = ""; applyWidths(); }
    syncTabs(); if (app.classList.contains("ai-over")) boardRoom();
  }
  function placeFloat() {
    var f = U.aiFloat || {}, w = clamp(f.w || 400, 300, innerWidth - 16), h = clamp(f.h || Math.min(620, innerHeight - 100), 280, innerHeight - 16);
    var x = f.x != null ? f.x : innerWidth - w - 24, y = f.y != null ? f.y : innerHeight - h - 24;
    aiEl.style.width = w + "px"; aiEl.style.height = h + "px";
    aiEl.style.left = clamp(x, 0, innerWidth - 120) + "px"; aiEl.style.top = clamp(y, 0, innerHeight - 60) + "px";
  }
  addEventListener("resize", function () { if ((U.aiView || "dock") === "float" && !aiEl.hidden) placeFloat(); });
  /* past chats, in this browser (and synced with the rest): localStorage "hub-ai-history" */
  var AIH = "hub-ai-history";
  function aiHist() { return jget(AIH, []); }
  function saveAiHist(a) { jset(AIH, a.slice(0, 50)); }
  function archiveChat() {
    var done = AI.msgs.filter(function (m) { return !m.busy && (m.out || m.err); });
    if (!done.length) return;
    var first = done[0].last, n = App.N[AI.note] || App.cur;
    var e = { id: AI.histId || (AI.histId = uid()), t: Date.now(), note: n ? n.id : "", nt: n ? (n.title.trim() || "Untitled") : "", title: shortTitle(actLabel(first)),
      msgs: done.map(function (m) { var L = m.last; return { a: L.action, k: m.kind, label: L.label || undefined, ask: L.action === "voice" ? "" : L.ask || "", lang: L.lang || "", part: !!L.part, out: String(m.out || "").slice(0, 40000), err: m.err || "" }; }) };
    saveAiHist([e].concat(aiHist().filter(function (x) { return x.id !== e.id; })));
  }
  function newChat() {
    if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false;
    archiveChat(); AI.msgs = []; AI.histId = null; AI.showHist = false; AI.note = App.cur && App.cur.id;
    renderChat(); var a = $("#ai-ask"); if (a) a.focus();
  }
  function openHist(id) {
    var e = allHist().filter(function (x) { return x.id === id; })[0]; if (!e) return;
    if (AI.ctrl) AI.ctrl.abort(); AI.ctrl = null; AI.busy = false;
    archiveChat();
    AI.msgs = e.msgs.map(function (x) { return { id: uid(), last: { action: x.a, label: x.label, part: false, wasPart: x.part, range: null, orig: "", ask: x.ask, lang: x.lang, opt: {} }, out: x.out, busy: false, err: x.err, kind: x.k }; });
    AI.histId = e.id; AI.note = e.note; AI.showHist = false;
    renderChat();
  }
  addEventListener("beforeunload", function () { try { archiveChat(); } catch (x) {} });
  /* the header: "AI assistant", or a back arrow while the history is open */
  function paintAiHead() {
    var h = $(".pane-h > span:first-child", aiEl); if (!h) return;
    var want = AI.showHist ? "hist" : "chat"; if (h.dataset.v === want) return; h.dataset.v = want;
    h.innerHTML = AI.showHist ? '<button type="button" class="ph-back" data-hist="back" aria-label="Back to the chat" data-tip="Back to the chat">' + ic("chevL") + "History</button>" : ic("spark") + "AI assistant";
  }
  /* a short title for a chat: no "can you please", no question mark, cut at a word */
  function shortTitle(s) {
    var t = String(s || "").replace(/\s+/g, " ").trim()
      .replace(/^(hey|hi|hello)[,!.\s]+/i, "").replace(/^(can|could|would|will) you (please )?/i, "").replace(/^please /i, "")
      .replace(/^(i want you to|i need you to|help me( to)?|tell me) /i, "").replace(/[?!.]+$/, "");
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (t.length > 46) { var c = t.slice(0, 46), sp = c.lastIndexOf(" "); t = (sp > 20 ? c.slice(0, sp) : c).replace(/[,.;:\s]+$/, "") + "\u2026"; }
    return t || "Chat";
  }
  /* a placeholder that types out ideas, one after another; a fixed one when there is one (no note, a selection) */
  var LIDEAS = ["Ask anything about this lesson\u2026", "Explain this section like I\u2019m new", "Quiz me on what I just read", "Why does this matter in real life?", "What would an exam ask here?", "Give me an example of this"];
  function typewriter(ta, ideas, fixed) {
    if (!ta || ta._tw) return; ta._tw = 1;
    var i = 0, j = 0, back = false;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { (function still() { ta.placeholder = (fixed && fixed()) || (isLesson() ? LIDEAS : ideas)[0]; setTimeout(still, 1000); })(); return; }
    (function tick() {
      var f = fixed && fixed();
      if (f) { ta.placeholder = f; j = 0; back = false; return setTimeout(tick, 500); }
      if (ta.value || !ta.offsetParent) return setTimeout(tick, 700);
      var L = isLesson() ? LIDEAS : ideas, s = L[i % L.length];
      if (!back) { j++; ta.placeholder = s.slice(0, j); if (j >= s.length) { back = true; return setTimeout(tick, 2200); } return setTimeout(tick, 40 + Math.random() * 45); }
      j = Math.max(0, j - 2); ta.placeholder = s.slice(0, j); if (!j) { back = false; i++; return setTimeout(tick, 300); } setTimeout(tick, 18);
    })();
  }
  function msgOf(id) { for (var i = 0; i < AI.msgs.length; i++) if (AI.msgs[i].id === id) return AI.msgs[i]; return null; }
  /* the conversation: one question bubble and one answer bubble per run */
  /* ---------- a lesson: the same assistant, answering from the lesson (api/lesson-ai). Its answers stay in the panel */
  function isL(L) { return /^lesson/.test(L.action); }
  function lessonRun(o) {
    var askEl = $("#ai-ask"), T = o.tool, ask = T ? T[2] : o.ask != null ? o.ask : (askEl.value || "").trim(); openAi(); if (!ask) { askEl.focus(); return; } if (AI.busy) return;
    if (!T && o.ask == null) { askEl.value = ""; askEl.style.height = "auto"; } var n = App.cur;
    var hist = AI.msgs.filter(function (x) { return isL(x.last) && x.out && !x.err && !x.busy; }).slice(-6).map(function (x) { return { q: x.last.ask.slice(0, 800), a: textOf(clean(x.out)).slice(0, 4000) }; });
    var q = App.aiMsg({ action: (T ? T[3] === "map" : o.map) ? "lessonmap" : "lesson", ask: ask, label: T ? T[0] : o.label || "", sel: o.sel || "", part: !!o.sel || LessonStudio.sel() > 0 }), m = q.m;
    LessonStudio.want().then(function (v) {
      if (q.ctrl && q.ctrl.signal.aborted) throw new DOMException("Stopped", "AbortError"); if (!v) throw new Error("The lesson is still opening. Try again."); var sel = m.last.sel = o.sel || v.sel; m.last.part = !!sel; if (T && !sel && v.name && T[3] !== "map" && /section/.test(T[2])) m.last.label += " \u00b7 " + v.name; App.repaintMsg(m);
      return App.aiFetch(m, q.ctrl, "/api/lesson-ai", { title: n.title, page: v.page, focus: sel || (v.name ? "Section: " + v.name + "\n" + v.text : ""), focusKind: sel ? "selection" : "section", ask: ask, history: hist });
    }).then(function () { App.aiEnd(m, q.ctrl); }, function (e) { App.aiEnd(m, q.ctrl, e); }).then(function () { if (AI.msgs.indexOf(m) >= 0) archiveChat(); });
  }
  function lessonPaint(m) { var c = $("#ai-chat"), o = $('[data-mo="' + m.id + '"]'); if (!o || m.last.action === "lessonmap") return; var low = c.scrollHeight - c.scrollTop - c.clientHeight < 60; answerInto(o, m); if (low) c.scrollTop = c.scrollHeight; }
  /* what was asked about lessons before they shared this assistant: the old chats, and Ask first while listening */
  function oldHist() {
    var out = [], c = jget("hub-lesson-ai", []), name = function (p) { var n = App.N["lesson" + p] || App.N[p]; return n ? n.title : p; };
    if (Array.isArray(c)) c.forEach(function (x) { if (x && x.id && Array.isArray(x.msgs)) out.push({ id: x.id, old: 1, t: x.t || 0, note: "", nt: name(String(x.page || "")), title: x.name || "Chat", msgs: x.msgs.map(function (m) { return { a: m.map ? "lessonmap" : "lesson", ask: m.q || "", label: m.map ? "Concept map" : "", part: !!m.sel, out: m.a || "" }; }) }); });
    for (var i = 0; i < LS.length; i++) { var k = LS.key(i), l = k && k.indexOf("tts-history:/") === 0 ? jget(k, []) : []; if (Array.isArray(l)) l.forEach(function (x, j) { if (x && x.q) out.push({ id: "ask:" + j + ":" + k, old: 1, t: x.t || 0, note: "", nt: name(k.slice(13).replace(/\.html$/, "")), title: x.q, msgs: [{ a: "lesson", ask: x.q, label: "", out: "<p>" + esc(x.a || "") + "</p>" }] }); }); }
    return out;
  }
  function allHist() { return aiHist().concat(oldHist()).sort(function (a, b) { return b.t - a.t; }); }
  function dropHist(id) {
    if (id.indexOf("ask:") === 0) { var p = id.split(":"), k = p.slice(2).join(":"), l = jget(k, []); l.splice(+p[1], 1); return jset(k, l); }
    var c = jget("hub-lesson-ai", []); if (Array.isArray(c) && c.some(function (x) { return x && x.id === id; })) return jset("hub-lesson-ai", c.filter(function (x) { return x.id !== id; })); saveAiHist(aiHist().filter(function (x) { return x.id !== id; }));
  }
  function renderChat() {
    var c = $("#ai-chat"); if (!c) return;
    if (AI.showHist) {
      var hs = allHist();
      paintAiHead();
      c.innerHTML = '<div class="ai-hist">' +
        (hs.length ? hs.map(function (h) { return '<div class="ah-it" role="button" tabindex="0" data-hist="' + h.id + '" title="' + esc(h.title) + '"><div class="ah-t">' + esc(shortTitle(h.title)) + '</div><div class="ah-m">' + esc(h.nt || "") + " · " + ago(h.t) + " · " + plural(h.msgs.length, "answer") + '</div><button type="button" class="ah-x" data-hdel="1" aria-label="Delete this chat" data-tip="Delete">' + ic("x") + "</button></div>"; }).join("")
          : '<div class="ah-none">No past chats yet. Start a new chat and the one before it is kept here.</div>') + "</div>";
      return;
    }
    paintAiHead();
    if (!AI.msgs.length) {
      c.innerHTML = '<div class="ai-hello">' + ic("spark") + "<b>How can I help with this " + (app.classList.contains("ai-over") ? "text" : isLesson() ? "lesson" : "note") + "?</b></div>";
      return;
    }
    c.innerHTML = AI.msgs.map(msgHtml).join("");
    AI.msgs.forEach(paintMsgOut);
    c.scrollTop = c.scrollHeight;
  }
  /* in the panel: your question, and where its answer is. The answer itself is in the note (older chats show theirs here) */
  function msgHtml(m) {
    var L = m.last, id = ' data-m="' + m.id + '"', les = isL(L), full = les || (!m.live && !m.err);
    var btn = function (k, icon, label, primary) { return '<button type="button" class="ai-rb' + (primary ? " pri" : "") + '" data-res="' + k + '"' + id + ">" + ic(icon) + "<span>" + label + "</span></button>"; };
    var ibtn = function (k, icon, tip) { return '<button type="button" class="ai-ib" data-res="' + k + '"' + id + ' aria-label="' + tip + '" data-tip="' + tip + '">' + ic(icon) + "</button>"; };
    var st, tail = '<span class="sp"></span>' + (m.out && !m.err ? ibtn("copy", "copy", "Copy") : "") + (m.live && (L.action !== "voice" || L.ask) ? ibtn("retry", "restore", "Try again") : "") + ibtn("discard", "trash", "Remove from the chat");
    if (les) st = m.busy ? '<span class="ai-st"><span class="typing"><i></i><i></i><i></i></span></span><span class="sp"></span>' + btn("stop", "x", "Stop") : (L.action === "lessonmap" && !m.err && App.mapOf(m) ? btn("canvas", "canvas", "Open on a canvas", true) + ibtn("mappng", "download", "Download as a picture") : "") + '<span class="sp"></span>' + (m.out && !m.err ? ibtn("copy", "copy", "Copy") : "") + (isLesson() ? ibtn("retry", "restore", "Try again") : "") + ibtn("discard", "trash", "Remove from the chat");
    else if (isLesson() && !m.busy) st = tail;
    else if (m.busy) st = '<span class="ai-st"><span class="typing"><i></i><i></i><i></i></span>' + (L.box ? "Writing" : "Writing in your note") + '</span><span class="sp"></span>' + btn("stop", "x", "Stop");
    else if (m.err) st = (m.rec ? btn("keeprec", "attach", "Keep the recording") : "") + tail;
    else if (m.applied) st = '<span class="ai-done">' + ic("tick") + esc(m.applied) + "</span>" + tail;
    else if (App.SUG && App.SUG.m === m) st = btn("show", "edit", L.box ? "See it on the page" : "See it in the note", true) + tail;
    else st = btn("show", "edit", m.live ? "Not used. Show it again" : "Put it in the note", !m.live) + tail;
    return '<div class="msg-u"><div class="bub-u">' + (m.thumb ? '<img class="bu-pic" alt="" src="' + esc(m.thumb) + '">' : "") + (L.part || L.wasPart || L.boxName ? '<span class="bu-sc">' + esc(L.boxName && !L.part ? L.boxName : "Selection") + "</span>" : "") + esc(actLabel(L)) + "</div></div>" +
      '<div class="msg-a">' + (full || m.err ? '<div class="ai-out ed' + (m.err ? " ai-err" : "") + '" data-mo="' + m.id + '"></div>' : '<div data-mo="' + m.id + '" hidden></div>') + '<div class="ai-acts">' + st + "</div></div>";
  }
  function paintMsgOut(m) {
    var o = $('[data-mo="' + m.id + '"]'); if (!o || o.hidden) return;
    if (m.err) { o.textContent = m.err; return; } if (m.busy && !m.out) return;
    answerInto(o, m);
  }
  /* draws an answer into a box: text, a map or a diagram */
  function answerInto(o, m, html) {
    var a = m.last.action;
    if (a === "conceptmap" || a === "lessonmap") { if (m.busy) return; var t = App.mapOf(m); if (t) o.innerHTML = '<button type="button" class="mm-box" data-m="' + m.id + '" aria-label="Open the map full size">' + MindMap.svg(t, App.isDark()) + "</button>"; return; }
    if (a === "diagram") { o.innerHTML = '<div class="dg"></div>'; HubDiagram.draw(o.firstChild, dgSrc(m)); return; }
    if (html == null) html = App.fromAi(m.out, m); o.innerHTML = html;
    $$(".emb", o).forEach(function (x) { var k = x.getAttribute("data-kind"), c = el("div", "sug-emb", ic(k === "board" ? "canvas" : k === "diagram" ? "diagram" : "file") + "<span>Your " + (k === "board" ? "canvas" : k === "diagram" ? "diagram" : "file") + " stays here</span>"); x.replaceWith(c); });
    HubMath.drawAll(o);
  }
  function dgSrc(m) {
    var t = m.out.replace(/^[\s\S]*?```(?:mermaid)?[ \t]*\n/i, "").replace(/\n?```[\s\S]*$/, ""); if (/&(gt|lt|amp|quot);/.test(t)) { var x = document.createElement("textarea"); x.innerHTML = t; t = x.value; }
    return t.trim();
  }
});
