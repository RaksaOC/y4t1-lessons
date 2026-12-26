/* A note: create, open, save, trash. And its slides, when it is a presentation */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, DPFX = App.DPFX, LS = App.LS, SPELL = App.SPELL, U = App.U, addRecent = App.addRecent, app = App.app, boardId = App.boardId,
      clean = App.clean, closeViewer = App.closeViewer, debounce = App.debounce, dropNote = App.dropNote, el = App.el, esc = App.esc, fileGet = App.fileGet,
      filtered = App.filtered, folderById = App.folderById, folderPath = App.folderPath, forever = App.forever, here = App.here,
      hydrateEmbeds = App.hydrateEmbeds, ic = App.ic, isBlank = App.isBlank, jget = App.jget, jset = App.jset, openFile = App.openFile, paper = App.paper,
      persist = App.persist, projName = App.projName, projOf = App.projOf, qEl = App.qEl, renderSide = App.renderSide, root = App.root, saveU = App.saveU,
      scroller = App.scroller, small = App.small, spot = App.spot, teardownEmbeds = App.teardownEmbeds, titleEl = App.titleEl, toProject = App.toProject,
      toast = App.toast, uid = App.uid, watchEmbeds = App.watchEmbeds;
  /* for the other files */
  App.bare = bare; App.beside = beside; App.closeDeck = closeDeck; App.duplicate = duplicate; App.isCanvas = isCanvas; App.isDeck = isDeck;
  App.isLesson = isLesson; App.keepDeck = keepDeck; App.keepLesson = keepLesson; App.lastIn = lastIn; App.leaveCurrent = leaveCurrent;
  App.makeNote = makeNote; App.newNote = newNote; App.onEdit = onEdit; App.openCanvas = openCanvas; App.openDeck = openDeck; App.openNote = openNote;
  App.openProject = openProject; App.paintStatus = paintStatus; App.pickNext = pickNext; App.purgeNote = purgeNote; App.save = save;
  App.serialize = serialize; App.showBlank = showBlank; App.trashNote = trashNote;

  var TPL = App.TPL = [
    { id: "blank", g: "Start", n: "Note", d: "An empty page", icon: "notes", html: "" },
    { id: "canvas", g: "Start", n: "Canvas", d: "One big space to draw in", icon: "canvas", title: "", html: '<div class="emb" data-kind="board" data-board="NEW"></div>' },
    { id: "lesson", g: "Start", n: "Lesson", d: "Chapters, demos and quizzes", icon: "book", html: "" },
    { id: "deck", g: "Start", n: "Presentation", d: "Slides, from a blank page", icon: "present", html: "" },
    { id: "tasks", g: "Start", n: "Tasks", d: "A board of who does what, by when", icon: "check", html: "" },
    { id: "lecture", g: "Class", n: "Lecture notes", d: "Ideas, terms, summary", icon: "book", title: "Lecture notes",
      html: '<h2>Key ideas</h2><ul><li><br></li></ul><h2>Terms</h2><ul><li><strong>Term</strong>: what it means</li></ul><h2>Examples</h2><p><br></p><div class="callout" data-kind="q"><p>Questions to ask in class</p></div><h2>Summary</h2><p><br></p>' },
    { id: "cornell", g: "Class", n: "Cornell notes", d: "Cues, notes, summary", icon: "table", title: "Cornell notes",
      html: "<table><thead><tr><th>Cues and questions</th><th>Notes</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><h3>Summary</h3><p><br></p>" },
    { id: "lab", g: "Class", n: "Lab or practical", d: "Aim, steps, results", icon: "wand", title: "Lab",
      html: "<h2>Aim</h2><p><br></p><h2>Steps</h2><ol><li><br></li></ol><h2>Results</h2><p><br></p><h2>What I learnt</h2><p><br></p>" },
    { id: "paper", g: "Class", n: "Research paper", d: "Question, method, findings, critique", icon: "fdoc", title: "Paper notes",
      html: "<p><strong>Citation</strong>: Author (year). Title. Journal.</p><h2>Research question</h2><p><br></p><h2>Method</h2><ul><li><br></li></ul><h2>Key findings</h2><ul><li><br></li></ul><h2>Strengths and limits</h2><table><thead><tr><th>Strengths</th><th>Limits</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table><h2>How I can use it</h2><p><br></p><div class=\"callout\" data-kind=\"key\"><p>One sentence summary</p></div>" },
    { id: "feynman", g: "Study methods", n: "Feynman technique", d: "Explain it simply, find gaps", icon: "spark", title: "Feynman technique",
      html: "<div class=\"callout\" data-kind=\"tip\"><p>Explain the idea as if teaching a 12-year-old. Where you get stuck is what to study next.</p></div><h2>The concept</h2><p><br></p><h2>Explain it simply</h2><p><br></p><h2>Gaps and where I got stuck</h2><ul><li><br></li></ul><h2>Back to the source</h2><p><br></p><h2>Simpler again, with an analogy</h2><p><br></p>" },
    { id: "sq3r", g: "Study methods", n: "SQ3R reading", d: "Survey, question, read, recite, review", icon: "book", title: "Reading notes",
      html: "<h2>Survey</h2><p>Skim the headings, pictures and summary first. What is this chapter about?</p><h2>Questions</h2><ol><li>Turn each heading into a question<br></li></ol><h2>Read</h2><p>Answer the questions as you read.</p><ul><li><br></li></ul><h2>Recite</h2><p>Close the book and answer from memory.</p><p><br></p><h2>Review</h2><ul class=\"checklist\"><li data-checked=\"false\">Same day</li><li data-checked=\"false\">After 3 days</li><li data-checked=\"false\">After a week</li></ul>" },
    { id: "recall", g: "Study methods", n: "Active recall Q&A", d: "Questions to test yourself", icon: "quiz", title: "Self-test",
      html: "<div class=\"callout\" data-kind=\"tip\"><p>Cover the right column and answer out loud. Mark the ones you missed and come back to them first.</p></div><table><thead><tr><th>Question</th><th>Answer</th><th>Got it?</th></tr></thead><tbody><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>" },
    { id: "revision", g: "Study methods", n: "Exam revision", d: "Formulas and weak spots", icon: "quiz", title: "Exam revision",
      html: '<h2>What\'s on the exam</h2><ul><li><br></li></ul><h2>Formulas and facts</h2><ul><li><br></li></ul><h2>Weak spots</h2><div class="callout" data-kind="warn"><p>What I keep getting wrong</p></div><h2>Checklist</h2><ul class="checklist"><li data-checked="false">Read the chapter notes</li><li data-checked="false">Do the chapter quiz</li><li data-checked="false">Do a practice exam</li></ul>' },
    { id: "polya", g: "Study methods", n: "Problem solving", d: "Understand, plan, solve, check", icon: "wand", title: "Problem",
      html: "<h2>1. Understand the problem</h2><p><strong>Given</strong>: </p><p><strong>Find</strong>: </p><p><strong>Rules or limits</strong>: </p><h2>2. Make a plan</h2><p>Similar problem I've solved? Draw it? Work backwards? Try a smaller case?</p><ul><li><br></li></ul><h2>3. Carry it out</h2><pre><code><br></code></pre><h2>4. Look back</h2><ul class=\"checklist\"><li data-checked=\"false\">Does the answer make sense?</li><li data-checked=\"false\">Checked it another way</li><li data-checked=\"false\">Could I solve it faster next time?</li></ul>" },
    { id: "week", g: "Plan", n: "Weekly plan", d: "Goals and days of the week", icon: "date", title: "This week",
      html: "<h2>Top 3 goals</h2><ol><li><br></li><li><br></li><li><br></li></ol><table><thead><tr><th>Day</th><th>Classes and deadlines</th><th>Study</th></tr></thead><tbody><tr><td><strong>Mon</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Tue</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Wed</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Thu</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Fri</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Sat</strong></td><td><br></td><td><br></td></tr><tr><td><strong>Sun</strong></td><td><br></td><td><br></td></tr></tbody></table><h2>End of week</h2><p>What went well, what to change next week</p>" },
    { id: "matrix", g: "Plan", n: "Priority matrix", d: "Urgent vs important", icon: "cards", title: "Priorities",
      html: "<table><thead><tr><th><br></th><th>Urgent</th><th>Not urgent</th></tr></thead><tbody><tr><td><strong>Important</strong></td><td><strong>Do now</strong><br></td><td><strong>Schedule</strong><br></td></tr><tr><td><strong>Not important</strong></td><td><strong>Delegate or do quickly</strong><br></td><td><strong>Drop</strong><br></td></tr></tbody></table><p><br></p>" },
    { id: "group", g: "Plan", n: "Group work", d: "Roles and next steps", icon: "cards", title: "Group work",
      html: '<h2>Members</h2><ul><li><br></li></ul><h2>Decisions</h2><ul><li><br></li></ul><h2>Next steps</h2><ul class="checklist"><li data-checked="false"><br></li></ul>' },
    { id: "reflect", g: "Plan", n: "Reflection", d: "Gibbs cycle: what happened, what next", icon: "edit", title: "Reflection",
      html: "<h2>What happened</h2><p><br></p><h2>What I thought and felt</h2><p><br></p><h2>What was good and bad</h2><table><thead><tr><th>Good</th><th>Bad</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table><h2>Why it went that way</h2><p><br></p><h2>What I could have done differently</h2><p><br></p><h2>Action plan</h2><ul class=\"checklist\"><li data-checked=\"false\"><br></li></ul>" }
  ];
  function newNote(tplId, opt) {
    opt = opt || {};
    var t = TPL.filter(function (x) { return x.id === tplId; })[0] || TPL[0], now = Date.now();
    var sj = opt.subject != null ? opt.subject : "";
    var fid = spot(opt.folder != null ? opt.folder : U.cwd);
    if (!HubGuest.room("notes")) return null;
    if (t.id === "lesson") { LessonStudio.start({ folder: fid, title: opt.title, side: opt.side }); return null; }
    var html = (opt.html != null ? opt.html : t.html).replace(/data-board="NEW"/g, function () { return 'data-board="' + uid() + '"'; });
    var n = { id: uid(), title: opt.title != null ? opt.title : (t.title || ""), html: html, subject: sj, folder: fid, tags: [], pinned: false, created: now, updated: now, trashed: 0 };
    if (t.id === "canvas") n.kind = "canvas"; if (t.id === "tasks") n.kind = "tasks";
    if (t.id === "deck") { var lk = jget("hub-present", {}) || {}; n.kind = "deck"; if (!jset(DPFX + n.id, opt.deck || HubDeck.fresh(lk.tpl, lk.dark))) { toast("Your browser is out of room. Use fewer or smaller pictures."); return null; } }
    if (fid) U.open[fid] = true;
    U.folder = "all"; U.pinOnly = false; qEl.value = "";
    App.N[n.id] = n; persist(n); if (opt.side) { App.addPane(n.id, opt.side, true); renderSide(); return n; }
    openNote(n.id, true);
    if (small()) app.classList.remove("side-open");
    return n;
  }
  var copyId = "";
  /* the note of a lesson that is already in the store */
  function makeNote(id, x, o) { var now = Date.now(); App.N[id] = { id: id, kind: "lesson", title: x.title, html: x.html, subject: "", folder: spot(o.folder != null ? o.folder : U.cwd), tags: [], pinned: false, created: now, updated: now, trashed: 0 }; persist(App.N[id]); U.folder = "all"; U.pinOnly = false; qEl.value = ""; if (o.side) { App.addPane(id, o.side, o.edit); renderSide(); return App.N[id]; } openNote(id, true, { edit: o.edit }); if (small()) app.classList.remove("side-open"); return App.N[id]; }
  /* is this note (also) in a panel of the split view? An empty one there is about to be written in */
  function beside(id) { return !!App.PANE || App.panes().some(function (p) { return p.t === "note" && p.id === id; }); }
  function leaveCurrent() {
    if (!App.cur) return;
    closeDeck(); save();
    if (isBlank(App.cur) && App.N[App.cur.id] && !beside(App.cur.id)) dropNote(App.cur.id);
  }
  /* each project comes back at what was open in it */
  function lastIn(sel) { if (!U.last || typeof U.last !== "object") U.last = {}; var was = U.last; U.last = {}; Object.keys(was).forEach(function (k) { if (k === "home" || folderById(k)) U.last[k] = was[k]; }); U.last[root() || "home"] = sel; }
  function openProject(id) {
    toProject(id); U.folder = "all"; saveU(); var s = String((U.last || {})[id || "home"] || ""), n = App.N[s];
    if (n && !n.trashed && here(n)) return openNote(s);
    if (s.indexOf("file:") === 0) { U.sel = s; if (App.filesReady) { var m = App.FILES[s.slice(5)]; if (m && !m.trashed && here(m)) return openFile(m.id); } else if (!filtered().length) { showBlank(); U.sel = s; return; } }
    pickNext();
  }
  function openNote(id, fresh, opt) {
    App.sugClose(); App.lastSpot = null; if (!App.cur || App.cur.id !== id) { App.DOM.u = []; App.DOM.r = []; } if (App.IMG) App.IMG.pick(null); if (App.TBL) App.TBL.clear();
    if (App.cur && App.cur.id !== id) leaveCurrent();
    var n = App.N[id]; if (!n) return showBlank();
    if (App.PANE && id !== App.PANE) { App.PANE = id; try { parent.StudyHubNotes.paneTo(window, id); } catch (x) {} }
    App.cur = n; U.sel = id; if (!n.trashed) { toProject(projOf(n.folder)); lastIn(id); } saveU(); App.dirty = false; App.firstEdit = true;
    $("#blank").hidden = true; app.classList.remove("no-note");
    teardownEmbeds(); closeViewer(); App.boardsDirty = false;
    U.cwd = spot(n.folder); folderPath(n.folder).forEach(function (f) { U.open[f.id] = true; }); addRecent("note:" + id);
    App.closeFind(); App.closePops();
    titleEl.value = n.title; App.sizeTitle();
    var fr = App.ed.cloneNode(false); App.ed.replaceWith(fr); App.ed = fr; if (SPELL) SPELL.at(App.ed); /* a fresh editor: the undo history starts with this note */
    App.ed.innerHTML = clean(n.html, true) || "<p><br></p>";
    HubMath.close(); HubMath.drawAll(App.ed, !n.trashed); if (!isCanvas(n)) hydrateEmbeds(); watchEmbeds(); code.clear(); if (App.IMG) { App.IMG.refresh(); App.TBL.refresh(); }
    $$("[data-font]", App.ed).forEach(function (x) { App.loadFont(App.fontOf(x.getAttribute("data-font"))); });
    App.ed.contentEditable = n.trashed ? "false" : "true";
    titleEl.readOnly = !!n.trashed;
    App.applyEdPrefs();
    App.paintMeta(); App.paintCrumb(); App.paintEmpty(); App.paintFoot(); App.renderOutline(); renderSide(); paintStatus();
    scroller.scrollTop = 0;
    if (isDeck()) openDeck(fresh); else if (isCanvas()) openCanvas(); else if (isLesson()) openLesson(opt); else if (isTasks()) openTasks(fresh, opt && opt.task); else if (fresh) { if (n.title) App.placeCaret(App.ed, true); else titleEl.focus(); }
    App.liveRoom(); if (App.AI.note !== id) { if (App.AI.ctrl) App.AI.ctrl.abort(); App.AI.ctrl = null; App.AI.busy = false; App.AI.msgs = []; App.AI.histId = null; App.AI.note = id; App.renderChat(); }
    if (U.ai) App.paintScope(); if (window.HubPhone && HubPhone.on() && !HubPresent.on()) HubPhone.state();
  }
  /* ================================================================ a presentation: a note whose page is the slide editor (deck.js). The slides are kept beside it, and their words in its html */
  function isDeck(n) { n = n || App.cur; return !!n && n.kind === "deck" && !n.trashed; }
  /* a canvas and a lesson take the whole page too, in the same place */
  function isCanvas(n) { n = n || App.cur; return !!n && n.kind === "canvas" && !n.trashed; }
  function isLesson(n) { n = n || App.cur; return !!n && n.kind === "lesson" && !n.trashed; }
  var cvInst = null;
  function closeDeck() {
    if (!app.classList.contains("deck-mode")) return; App.boardAi(false); if (cvInst) { cvInst.destroy(); cvInst = null; } if (tkInst) { tkInst.destroy(); tkInst = null; } tkAsk++; LessonStudio.close();
    if (app.classList.contains("cv-mode") || app.classList.contains("ls-mode") || app.classList.contains("tk-mode")) app.classList.remove("cv-mode", "ls-mode", "tk-mode"); else HubDeck.leave();
    app.classList.remove("deck-mode"); $$("#deck>:not(.ls-room)").forEach(function (x) { x.remove(); }); $("#deck").hidden = true;
  }
  function stage(mode) { var box = $("#deck"); closeAsides(); app.classList.add("deck-mode", mode); box.hidden = false; return box; }
  function openCanvas() {
    var n = App.cur, b = boardId(n), host = el("div", "cv-host"); stage("cv-mode").appendChild(host); n.boards = n.boards || {};
    cvInst = NoteCanvas.mount(host, n.boards[b] || null, { title: n.title, toast: toast, onDeck: deckOf, ai: App.askDiagram, askAi: App.boxAsk, onPick: App.boxPick, spell: SPELL && SPELL.box,
      onTitle: function (v) { titleEl.value = v; titleEl.dispatchEvent(new Event("input")); }, onChange: function (d) { if (App.cur !== App.N[n.id]) return; App.cur.boards = App.cur.boards || {}; App.cur.boards[b] = d; App.boardsDirty = true; onEdit(); } });
    cvInst.focus();
  }
  /* a canvas as slides: a presentation of its own beside it, the canvas stays */
  function deckOf(doc, name) {
    var n = App.cur, J; if (!n || !HubGuest.room("notes")) return; if (!doc || !(doc.items || []).some(function (it) { return !it.hidden; })) return toast("Draw something on the canvas first."); J = App.busy("Making the slides"); save();
    HubDeck.fromBoard(doc, { title: String(name || "").trim(), tpl: (jget("hub-present", {}) || {}).tpl }).then(function (d) {
      if (!d) return J.fail("Draw something on the canvas first."); if (App.cur !== n && (!App.cur || App.cur.id !== n.id)) return J.done(); var m = newNote("deck", { deck: d, html: clean(HubDeck.text(d), true), title: String(name || n.title || "").trim(), folder: n.folder }); if (!m) return J.done();
      J.done("Made " + d.pages.length + (d.pages.length === 1 ? " slide" : " slides"), "Back to the canvas", function () { if (App.N[n.id]) openNote(n.id); });
    }).catch(function (e) { console.error(e); J.fail("The slides couldn\u2019t be made."); });
  }
  App.deckOf = deckOf; App.deckHere = function () { if (cvInst) deckOf(cvInst.doc(), App.cur.title); };
  /* tasks: the board is in TaskStore, the page for it comes when one is opened (features/tasks) */
  function isTasks(n) { n = n || App.cur; return !!n && n.kind === "tasks" && !n.trashed; }
  App.isTasks = isTasks; App.keepTasks = keepTasks; App.tasksGo = function (id) { if (tkInst) tkInst.show(id); }; App.tasksOn = function () { return tkInst && tkInst.open(); }; App.tasksName = function (t) { if (tkInst) tkInst.name(t); };
  var tkInst = null, tkAsk = 0, tkGot = null;
  function tasksPage() { return tkGot = tkGot || new Promise(function (ok, no) { var l = document.createElement("link"), s = document.createElement("script"), n = 2, one = function () { if (!--n) ok(); }, bad = function (e) { tkGot = null; l.remove(); s.remove(); no(e); }; l.rel = "stylesheet"; l.href = "/features/tasks/tasks.css"; l.onload = one; s.src = "/features/tasks/tasks.js"; s.onload = one; l.onerror = s.onerror = bad; document.head.append(l, s); }); }
  function openTasks(fresh, task) {
    var n = App.cur, box = stage("tk-mode"), my = ++tkAsk, wait = HubStates.skeleton("page"); wait.classList.add("pad", "late"); box.appendChild(wait);
    Promise.all([TaskStore.open({ id: n.id }, fresh ? TaskStore.fresh() : undefined), tasksPage()]).then(function (r) {
      if (my !== tkAsk) return r[0].close(); wait.remove(); var id = n.id;
      tkInst = TaskPage.mount(box, { board: r[0], title: n.title, task: task, onTitle: function (v) { titleEl.value = v; titleEl.dispatchEvent(new Event("input")); }, onHtml: function (h) { keepTasks(id, h); }, invite: function () { var sp = App.spaceOf(App.cur); if (sp) App.shareProject(root()); else App.shareNote(); }, signIn: function () { StudyHubSync.signIn(); }, link: function (t) { return location.origin + "/notes?note=" + id + "&task=" + t; } });
      if (fresh && !small()) tkInst.focus();
    }).catch(function () { if (my === tkAsk) box.replaceChildren(HubStates.empty({ title: "These tasks aren\u2019t here yet", text: "Check your connection.", go: ["Try again", function () { if (App.cur === n) { closeDeck(); openTasks(); } }] })); });
  }
  /* the note keeps the names of the tasks, for the list and for search */
  function keepTasks(id, h) { var n = App.N[id]; if (!n || n.html === h) return; n.html = h; n.updated = Date.now(); persist(n); if (App.cur && App.cur.id === id) { App.cur = n; App.ed.innerHTML = clean(h, true) || "<p><br></p>"; } sideSoon(); }
  function openLesson(o) { LessonStudio.open(App.cur, stage("ls-mode"), o); }
  /* the lesson changed: its note keeps the title and the words, for the list and for search */
  function keepLesson(id, x) { var n = App.N[id]; if (!n || (n.title === x.title && n.html === x.html)) return; n.title = x.title; n.html = x.html; n.updated = Date.now(); persist(n); if (App.cur && App.cur.id === id) { titleEl.value = n.title; App.ed.innerHTML = clean(n.html, true) || "<p><br></p>"; App.paintCrumb(); } sideSoon(); }
  function openDeck(fresh, at) {
    var n = App.cur, d = jget(DPFX + n.id, null), box = $("#deck"); closeAsides(); app.classList.add("deck-mode"); box.hidden = false; $$("#deck>:not(.ls-room)").forEach(function (x) { x.remove(); });
    if (!d) { if (n.html) { box.appendChild(HubStates.empty({ title: "These slides aren\u2019t here yet", text: "They come from your account by themselves.", go: ["Try again", function () { StudyHubSync.pull().then(function () { if (App.cur === n) openDeck(); }); }] })); return; } d = HubDeck.fresh(); jset(DPFX + n.id, d); }
    App.pagesOf(n, at || 0, { host: box, name: n.title, fresh: fresh, rename: function (v) { titleEl.value = v; titleEl.dispatchEvent(new Event("input")); } });
  }
  function closeAsides() { App.closeFind(); App.hideBubble(); }
  function keepDeck(n, d) {
    n = App.N[n.id]; if (!n) return; App.keepPages(n, d); n.html = clean(HubDeck.text(d), true); n.updated = Date.now(); persist(n);
    if (App.cur && App.cur.id === n.id) { App.ed.innerHTML = n.html || "<p><br></p>"; paintStatus(); } sideSoon();
  }
  var sideSoon = debounce(function () { renderSide(); }, 500);
  /* the account's notes hadn't been here yet when the page opened: now they have, or they couldn't be read */
  App.wantLater = "";
  addEventListener("hub-first", function () {
    if (App.cur || $("#blank").hidden) return renderSide();
    if (StudyHubSync.first()) return showBlank();
    var id = App.wantLater, n = App.N[id] || (id ? null : filtered()[0]); App.wantLater = "";
    if (n) { if (id) history.replaceState(null, "", location.pathname); return openNote(n.id); }
    if (id) noteGone(); else showBlank();
  });
  /* someone followed a link to a note this account doesn't have */
  App.noteGone = noteGone;
  function noteGone() {
    history.replaceState(null, "", location.pathname); showBlank();
    $("#blank").replaceChildren(HubStates.empty({ title: "This note isn\u2019t here", text: "It was deleted, or it is in another account.", go: ["All notes", function () { var f = filtered()[0]; if (f) openNote(f.id); else showBlank(); }] }));
  }
  function showBlank() {
    if (App.cur) leaveCurrent();
    teardownEmbeds(); closeViewer();
    App.cur = null; U.sel = null; saveU(); App.liveRoom();
    var b = $("#blank"); b.hidden = false; app.classList.add("no-note");
    var any = Object.keys(App.N).some(function (k) { return !App.N[k].trashed && here(App.N[k]); }), first = StudyHubSync.first();
    b.toggleAttribute("aria-busy", first === "wait" && (!any || !!App.wantLater));
    if (first && (!any || App.wantLater)) {
      if (first === "wait") HubStates.wait(b, "page").classList.add("pad"); else b.replaceChildren(HubStates.problem(null, StudyHubSync.again));
      renderSide(); App.paintCrumb(); return;
    }
    b.innerHTML = '<div class="blank-in"><h2>' + (any ? "Pick a note" : esc(projName(root()))) + "</h2><p>" +
      (any ? "Choose one from the list, or start a new one." : "Write lecture notes, revision sheets and to-do lists. AI can tidy, fix and quiz you on them.") +
      '</p><div class="tpl-grid">' + TPL.map(function (t) { return '<button type="button" class="tpl" data-tpl="' + t.id + '">' + ic(t.icon) + "<b>" + esc(t.n) + "</b><small>" + esc(t.d) + "</small></button>"; }).join("") + "</div></div>";
    renderSide(); App.paintCrumb();
  }
  $("#blank").addEventListener("click", function (e) { var t = e.target.closest("[data-tpl]"); if (t) newNote(t.getAttribute("data-tpl")); });

  function serialize() { return bare(App.ed.cloneNode(true)); }
  /* a copy of the note (or part of it) as it is saved: none of the editor's own bits */
  function bare(c) {
    $$(".ai-sug", c).forEach(function (x) { x.remove(); }); $$(".ai-old,.ai-dim", c).forEach(function (x) { x.classList.remove("ai-old", "ai-dim"); if (!x.className) x.removeAttribute("class"); });
    $$(".sel", c).forEach(function (x) { x.classList.remove("sel"); if (!x.className) x.removeAttribute("class"); });
    $$(".cur", c).forEach(function (x) { x.classList.remove("cur"); if (!x.className) x.removeAttribute("class"); });
    $$(".emb", c).forEach(function (x) { x.innerHTML = ""; x.removeAttribute("contenteditable"); x.classList.remove("full", "on", "picked", "emb-img"); if (!x.className) x.className = "emb"; });
    $$("[data-ph]", c).forEach(function (x) { x.removeAttribute("data-ph"); x.classList.remove("ph"); if (!x.className) x.removeAttribute("class"); });
    $$("colgroup", c).forEach(function (x) { x.remove(); }); $$(".nt-sel,.ni-out", c).forEach(function (x) { x.classList.remove("nt-sel", "ni-out"); if (!x.className) x.removeAttribute("class"); });
    $$(".pics", c).forEach(function (x) { x.removeAttribute("contenteditable"); x.removeAttribute("style"); [].forEach.call(x.children, function (y) { y.style.removeProperty("--ar"); if (!y.getAttribute("style")) y.removeAttribute("style"); }); });
    $$(".cols[style]", c).forEach(function (x) { x.removeAttribute("style"); });
    HubMath.undraw(c); $$("pre[style]", c).forEach(function (x) { x.removeAttribute("style"); }); /* the space a code block keeps for its output */
    var h = c.innerHTML.replace(/\u200b/g, "");
    if (/^(<p>(<br>)?<\/p>|<br>)?$/.test(h.trim())) h = "";
    return h;
  }
  function save() {
    if (!App.cur || !App.dirty) return;
    var html = serialize(), title = titleEl.value.replace(/\s+/g, " ").trim();
    if (html !== App.cur.html || title !== App.cur.title || App.boardsDirty) {
      App.boardsDirty = false;
      if (App.firstEdit) { App.snapshot(App.cur, true); App.firstEdit = false; }
      App.cur.html = html; App.cur.title = title; App.cur.updated = Date.now();
      persist(App.cur); if (window.HubLive) HubLive.wrote(); App.snapshot(App.cur, false); if (App.SHARED && App.SHARED[App.cur.id]) App.shareSoon();
    }
    App.dirty = false; paintStatus();
    renderSide(); App.paintMeta();
  }
  var saveSoon = debounce(save, 600);
  /* tables and pictures have their own tools (note-table.js, note-image.js); they change the note through change(), so each step can be undone */
  App.IMG = null; App.TBL = null; App.COL = null; App.EQ = null; var LISTS = App.LISTS = NoteLists.attach(function () { return App.ed; });
  setTimeout(function () {
    var base = { ed: function () { return App.ed; }, paper: $("#paper"), scroller: scroller, esc: esc, toast: toast, change: App.change, before: serialize, done: App.done, bare: bare, lists: LISTS, locked: function () { return !App.cur || !!App.cur.trashed; } };
    App.IMG = NoteImage.attach(Object.assign({}, base, { align: App.imgAlign, setAlign: App.setImgAlign, wrap: App.setImgWrap, width: App.imgWidth, blob: function (id) { return fileGet(id).then(function (r) { return r && r.blob; }); }, cropped: App.imgCropped, open: openFile, onPick: function (im) { App.selImg = im; setTimeout(App.paintImgTools, 0); } }));
    App.TBL = NoteTable.attach(Object.assign({}, base, { cell: function () { var r = App.rangeIn(); return r ? App.cellOf(r.startContainer) : null; }, caret: App.placeCaret, bar: App.tableBar, closeBar: App.barOff, hush: App.hideBubble, pop: function (a, n, k) { App.popAt(a, n, { keep: k }); }, menu: function (a, i, k) { App.menuAt(a, i, { keep: k }); } }));
    App.COL = NoteCols.attach(Object.assign({}, base, { block: function (c) { var r = App.rangeIn(), n = r && App.nodeEl(r.startContainer); while (n && n.parentNode !== c) n = n === App.ed ? null : n.parentNode; return n; } })); NoteCols.watch(paper);
    App.EQ = NoteEq.attach(Object.assign({}, base, { edit: function (m) { App.editMath(m); }, caret: App.placeCaret }));
    App.IMG.refresh(); App.TBL.refresh();
  }, 0);
  /* code blocks: a bar with Run on each one, output underneath (coderun.js) */
  var code = App.code = HubCode.attach({ ed: function () { return App.ed; }, paper: $("#paper"), toast: toast, onLang: function () { onEdit(); } });
  function onEdit() { if (!App.cur || App.cur.trashed) return; if (!App.DOM.on) { App.DOM.u = []; App.DOM.r = []; } App.liftLists(); App.liftImages(); App.dirty = true; paintStatus(); saveSoon(); App.paintEmpty(); App.paintFootSoon(); App.outlineSoon(); }
  function paintStatus() { var s = $("#status"); s.classList.toggle("dirty", App.dirty); s.querySelector("span").textContent = !App.cur ? "" : App.dirty ? "Saving…" : "Saved"; s.hidden = !App.cur; }
  function trashNote(id) {
    var n = App.N[id]; if (!n) return;
    if (App.cur && App.cur.id === id) save();
    if (isBlank(n)) { dropNote(id); if (App.cur && App.cur.id === id) { App.cur = null; pickNext(); } renderSide(); return; }
    n.trashed = Date.now(); persist(n);
    if (App.cur && App.cur.id === id) { App.cur = null; pickNext(); }
    renderSide();
    toast("Moved to trash", "Undo", function () { n.trashed = 0; persist(n); renderSide(); openNote(id); });
  }
  function purgeNote(id, btn) {
    var n = App.N[id]; if (!n) return; delete App.N[id]; if (App.cur && App.cur.id === id) { App.cur = null; pickNext(); } renderSide();
    forever("Deleted for good", function () { App.N[id] = n; renderSide(); }, function () { App.N[id] = n; dropNote(id); renderSide(); });
  }
  function pickNext() { var f = filtered()[0]; if (f) openNote(f.id); else showBlank(); }
  function duplicate() {
    if (!App.cur || !HubGuest.room("notes")) return; save();
    if (App.cur.kind === "lesson") { var was = App.cur; return LessonStore.copy(App.cur.id, copyId = uid()).then(function (r) { var L = JSON.parse(JSON.stringify(r.lesson)); L.title += " (copy)"; return LessonStore.put(copyId, L); }).then(function () { makeNote(copyId, { title: (was.title || "Untitled") + " (copy)", html: was.html }, { folder: was.folder }); toast("Duplicated"); }, function () { toast("This lesson isn\u2019t on this device yet."); }); }
    var n = JSON.parse(JSON.stringify(App.cur)); n.id = uid(); n.title = (App.cur.title || "Untitled") + " (copy)"; n.created = n.updated = Date.now(); n.pinned = false; HubDeck.flush();
    var dk = LS.getItem(DPFX + App.cur.id); if (dk) LS.setItem(DPFX + n.id, dk);
    App.N[n.id] = n; if (n.kind === "tasks") { var src = App.cur.id; return TaskStore.copy(src, n.id).then(function () { persist(n); openNote(n.id); toast("Duplicated"); }, function () { delete App.N[n.id]; toast("These tasks aren\u2019t on this device yet."); }); }
    persist(n); openNote(n.id); toast("Duplicated");
  }
});
