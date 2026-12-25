/* Files: what kind each is, showing one, and the code editor */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, U = App.U, addRecent = App.addRecent, app = App.app, busy = App.busy, clean = App.clean, el = App.el, esc = App.esc,
      fileMenu = App.fileMenu, folderPath = App.folderPath, forever = App.forever, ic = App.ic, mdToHtml = App.mdToHtml, nameBox = App.nameBox,
      noteSort = App.noteSort, pathText = App.pathText, plural = App.plural, projOf = App.projOf, renderSide = App.renderSide, saveU = App.saveU,
      small = App.small, spot = App.spot, toProject = App.toProject, toast = App.toast, treeEl = App.treeEl, uid = App.uid;
  /* for the other files */
  App.addFiles = addFiles; App.bytes = bytes; App.closeViewer = closeViewer; App.createFile = createFile; App.downloadFile = downloadFile;
  App.extOf = extOf; App.fileDel = fileDel; App.fileGet = fileGet; App.fileIcon = fileIcon; App.fileKind = fileKind; App.fileMeta = fileMeta;
  App.loadFiles = loadFiles; App.openFile = openFile; App.pickFiles = pickFiles; App.purgeFile = purgeFile; App.renderFile = renderFile;
  App.saveBlob = saveBlob; App.trashFile = trashFile;

  App.FILES = {};
  function fileGet(id) { return HubFiles.get(id); }
  function fileDel(id) { return HubFiles.del(id); }
  function fileMeta(m) { m.updated = Date.now(); return HubFiles.meta(m.id, m).catch(function () {}); }
  function loadFiles() { return HubFiles.all().then(function (all) { App.FILES = {}; all.forEach(function (m) { App.FILES[m.id] = m; }); }).catch(function () { App.FILES = {}; }); }
  /* something came from another device, or arrived in the account */
  HubFiles.say = function (t, b, fn) { if (!App.PANE) toast(t, b, fn); };
  HubFiles.on = function () {
    if (!App.filesReady) return; var was = App.FILES; loadFiles().then(function () {
      renderSide(); $$('.emb[data-kind="file"]', App.ed).forEach(function (x) { var id = x.getAttribute("data-file"), a = was[id], b = App.FILES[id]; if (!!a !== !!b || (a && b && b.away && a.v !== b.v)) { App.unhydrate(x); x.innerHTML = ""; App.hydrate(x); } });
      var s = String(U.sel || ""), id = s.indexOf("file:") === 0 && s.slice(5); if (id && was[id] && !App.FILES[id] && !$("#viewer").hidden) { closeViewer(); App.pickNext(); }
    });
  };
  var EXT = {
    image: "png jpg jpeg gif webp avif bmp ico svg apng jfif", video: "mp4 webm mov m4v ogv mkv", audio: "mp3 wav ogg oga m4a aac flac opus weba",
    pdf: "pdf", model: "glb gltf obj stl ply fbx 3mf dae usdz", word: "docx", sheet: "xlsx xlsm xlsb xls ods csv tsv numbers", slides: "pptx", zip: "zip",
    md: "md markdown", code: "txt json js mjs cjs ts tsx jsx py java c cpp cc h hpp cs go rs rb php html htm css scss xml yaml yml toml ini cfg conf sh bash zsh sql log tex r m swift kt dart lua pl vue svelte bat ps1 ipynb srt vtt env"
  };
  var EXT_KIND = {}; Object.keys(EXT).forEach(function (k) { EXT[k].split(" ").forEach(function (e) { EXT_KIND[e] = k; }); });
  var KIND_NAME = App.KIND_NAME = { image: "Picture", video: "Video", audio: "Audio", pdf: "PDF", model: "3D model", word: "Word document", sheet: "Spreadsheet", slides: "Slides", zip: "Zip archive", md: "Markdown", code: "Text", other: "File" };
  var KIND_COLOR = { image: "#12b886", video: "#e64980", audio: "#f59f00", pdf: "#e03131", model: "#7950f2", word: "#1c7ed6", sheet: "#2f9e44", slides: "#f76707", zip: "#868e96", md: "#15aabf", code: "#15aabf", other: "currentColor" };
  var KIND_ICON = { image: "fimg", video: "fvid", audio: "faud", pdf: "fdoc", model: "f3d", word: "fdoc", sheet: "fsheet", slides: "fslide", zip: "fzip", md: "fcode", code: "fcode", other: "file" };
  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ""); return m ? m[1].toLowerCase() : ""; }
  function fileKind(name, type) {
    var k = EXT_KIND[extOf(name)]; if (k) return k;
    type = type || "";
    if (/^image\//.test(type)) return "image"; if (/^video\//.test(type)) return "video"; if (/^audio\//.test(type)) return "audio";
    if (type === "application/pdf") return "pdf"; if (/^text\//.test(type)) return "code";
    return "other";
  }
  function fileIcon(k, cls) { return ic(KIND_ICON[k] || "file", ' class="' + (cls || "") + '" style="color:' + KIND_COLOR[k] + '"'); }
  function bytes(n) { n = +n || 0; if (n < 1024) return n + " B"; if (n < 1048576) return Math.round(n / 1024) + " KB"; if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB"; return (n / 1073741824).toFixed(1) + " GB"; }
  var askedPersist = false;
  function saveBlob(f, extra) {
    if (!askedPersist && navigator.storage && navigator.storage.persist) { askedPersist = true; navigator.storage.persist().catch(function () {}); }
    var now = Date.now(), rec = Object.assign({ id: uid(), name: (f.name || "file").slice(0, 200), type: f.type || "", size: f.size, folder: "", created: now, updated: now, att: false, trashed: 0 }, extra || {});
    rec.blob = f;
    return HubFiles.put(rec).then(function () { var m = {}; for (var k in rec) if (k !== "blob") m[k] = rec[k]; App.FILES[rec.id] = m; return m; });
  }
  var MAX_FILE = App.MAX_FILE = 1024 * 1048576;
  function addFiles(list, folder) {
    var arr = [].slice.call(list || []), big = arr.filter(function (f) { return f.size > MAX_FILE; });
    arr = arr.filter(function (f) { return f.size <= MAX_FILE; });
    if (big.length) toast(plural(big.length, "file") + " over 1 GB " + (big.length > 1 ? "were" : "was") + " skipped.");
    if (!arr.length || !HubGuest.room("files", arr.length)) return;
    folder = spot(folder); var bz = null, tm = setTimeout(function () { bz = busy(arr.length > 1 ? "Adding " + plural(arr.length, "file") : "Adding " + arr[0].name.slice(0, 40)); }, 250), n = 0;
    Promise.all(arr.map(function (f) { return saveBlob(f, { folder: folder }).then(function (m) { n++; if (bz && arr.length > 1) bz.set(n / arr.length); return m; }); })).finally(function () { clearTimeout(tm); if (bz) bz.done(); }).then(function (ms) {
      if (folder) U.open[folder] = true;
      U.folder = "all"; saveU(); renderSide();
      if (ms.length === 1) openFile(ms[0].id); else toast("Added " + plural(ms.length, "file"));
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  var pickFolder = "";
  function pickFiles(folder) { pickFolder = spot(folder); $("#file-up").click(); }
  $("#file-up").addEventListener("change", function (e) { addFiles(e.target.files, pickFolder); e.target.value = ""; });
  function downloadFile(id) {
    var m = App.FILES[id]; if (!m) return;
    fileGet(id).then(function (r) { if (!r || !r.blob) return toast(fileAway()); var a = document.createElement("a"); a.href = URL.createObjectURL(r.blob); a.download = m.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); });
  }
  function fileAway() { return (navigator.onLine === false ? "You\u2019re offline, and this file hasn\u2019t been opened on this device yet." : "This file is still only in the browser it was added in. Open Spacebar there and it will come here by itself."); }
  function trashFile(id) {
    var m = App.FILES[id]; if (!m) return;
    m.trashed = Date.now(); fileMeta(m);
    if (U.sel === "file:" + id) { closeViewer(); App.pickNext(); }
    renderSide();
    toast("Moved to trash", "Undo", function () { m.trashed = 0; fileMeta(m); renderSide(); });
  }
  function purgeFile(id, btn) {
    var m = App.FILES[id]; if (!m) return; delete App.FILES[id]; renderSide(); forever("Deleted for good", function () { App.FILES[id] = m; renderSide(); }, function () { fileDel(id); if (m.agent) fetch("/api/files", { method: "DELETE", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: id }) }).catch(function () {}); });
  }

  /* render any file into a box. Returns a function that frees what it used */
  /* a friendly card for a file we can't show: what it is, why, and what you can do */
  function fvCard(host, K, m, url, title, msg) {
    var ext = extOf(m.name);
    host.innerHTML = '<div class="fv-card"><div class="fvc-ic">' + fileIcon(K) + (ext ? "<span>" + esc(ext.slice(0, 5).toUpperCase()) + "</span>" : "") + "</div>" +
      "<b>" + esc(title) + "</b><p>" + esc(msg) + "</p>" +
      '<div class="fvc-meta">' + esc(m.name) + " \u00b7 " + bytes(m.size) + "</div>" +
      '<div class="fvc-acts"><a class="fvc-b pri" href="' + url + '" download="' + esc(m.name) + '">' + ic("download") + "Download</a>" +
      (m.att ? "" : '<button type="button" class="fvc-b" data-fvc="reveal">' + ic("folderOpen") + "Show in files</button>") + "</div></div>";
    var rb = host.querySelector('[data-fvc="reveal"]'); if (rb) rb.addEventListener("click", function (e) { e.stopPropagation(); App.revealFile(m.id); });
  }
  function renderFile(host, m, compact) {
    var dead = false, kills = [];
    var kill = function () { dead = true; kills.forEach(function (f) { try { f(); } catch (e) {} }); kills = []; };
    var away = function () { host.replaceChildren(HubStates.empty({ icon: navigator.onLine === false ? "offline" : "empty", title: navigator.onLine === false ? "You\u2019re offline" : "This file isn\u2019t here yet", text: fileAway(), small: true, go: ["Try again", function () { host.replaceChildren(HubStates.skeleton("file")); Promise.resolve(HubFiles.sync()).then(function () { if (!dead) { if (m) start(); else away(); } }); }] })); };
    host.replaceChildren(HubStates.skeleton("file"));
    if (!m) { if (App.filesReady) away(); return kill; }
    var K = fileKind(m.name, m.type), ext = extOf(m.name);
    start(); return kill;
    function start() { fileGet(m.id).then(function (r) {
      if (dead) return;
      if (!r || !r.blob) return away();
      var blob = r.blob, url = URL.createObjectURL(blob); kills.push(function () { URL.revokeObjectURL(url); });
      var fail = function () { if (dead) return; fvCard(host, K, m, url, "This " + KIND_NAME[K].toLowerCase() + " couldn\u2019t be opened here", "It may be damaged, or made by an app this browser can\u2019t read. You can still download it and open it on your computer."); };
      if (K === "image") host.innerHTML = '<img class="fv-media" src="' + url + '" alt="' + esc(m.name) + '">';
      else if (K === "video") kills.push(HubPlayer.mount(host, { url: url, kind: "video", title: m.name, onError: fail }));
      else if (K === "audio") kills.push(HubPlayer.mount(host, { url: url, kind: "audio", title: m.name, onError: fail }));
      else if (K === "pdf") {
        host.innerHTML = '<div class="fv-pdf"></div>'; host.firstChild.appendChild(HubStates.skeleton("page"));
        import("/viewers/pdf.js").then(function (v) { if (dead) return; return v.mount($(".fv-pdf", host), blob, { compact: !!compact, name: m.name, onError: fail }).then(function (p) { if (dead) p.destroy(); else kills.push(p.destroy); }); }).catch(fail);
      }
      else if (K === "model") {
        host.innerHTML = '<div class="fv-model"><span class="fv-hint">' + (compact ? "Drag to turn · right-drag to move · open full size to zoom" : "Drag to turn · scroll to zoom · right-drag to move") + "</span></div>";
        var box = host.firstChild;
        Promise.all([import("/viewers/model.js"), blob.arrayBuffer()]).then(function (a) { if (dead) return; return a[0].mount(box, a[1], ext, { wheel: !compact }).then(function (v) { if (dead) return v.destroy(); kills.push(v.destroy); }); }).catch(fail);
      } else if (K === "word") {
        Promise.all([import("/viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].docx(a[1]); }).then(function (h) { if (dead) return; host.innerHTML = '<div class="fv-doc ed">' + clean(h) + "</div>"; }).catch(fail);
      } else if (K === "sheet") {
        Promise.all([import("/viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].sheets(a[1]); }).then(function (sh) {
          if (dead) return;
          var show = function (i) { host.innerHTML = '<div class="fv-sheet">' + (sh.length > 1 ? '<div class="fv-tabs">' + sh.map(function (s, j) { return '<button type="button" data-sheet="' + j + '" class="' + (j === i ? "on" : "") + '">' + esc(s.name) + "</button>"; }).join("") + "</div>" : "") + '<div class="fv-doc">' + clean(sh[i].html) + "</div></div>"; };
          show(0);
          host.addEventListener("click", function (e) { var b = e.target.closest("[data-sheet]"); if (b) show(+b.getAttribute("data-sheet")); });
        }).catch(fail);
      } else if (K === "slides") {
        Promise.all([import("/viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].slides(a[1]); }).then(function (sl) {
          if (dead) return;
          sl.forEach(function (s) { s.images.forEach(function (u) { kills.push(function () { URL.revokeObjectURL(u); }); }); });
          host.innerHTML = '<div class="fv-slides">' + (sl.map(function (s, i) { return '<section class="fv-slide"><h4>Slide ' + (i + 1) + "</h4>" + s.texts.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + (s.images.length ? '<div class="ims">' + s.images.map(function (u) { return '<img src="' + u + '" alt="">'; }).join("") + "</div>" : "") + "</section>"; }).join("") || '<div class="fv-load">No slides found.</div>') + "</div>";
        }).catch(fail);
      } else if (K === "zip") {
        Promise.all([import("/viewers/office.js"), blob.arrayBuffer()]).then(function (a) { return a[0].zipList(a[1]); }).then(function (ls) {
          if (dead) return;
          host.innerHTML = '<ul class="fv-zip">' + ls.slice(0, 2000).map(function (f) { return "<li><span>" + esc(f.name) + "</span><small>" + bytes(f.size) + "</small></li>"; }).join("") + "</ul>";
        }).catch(fail);
      } else if (K === "md" || K === "code") {
        blob.slice(0, 2e6).text().then(function (t) {
          if (dead) return;
          if (K === "md") host.innerHTML = '<div class="fv-doc ed">' + clean(mdToHtml(t, true)) + "</div>";
          else if (ext === "csv" || ext === "tsv") host.innerHTML = '<pre class="fv-code"></pre>', host.firstChild.textContent = t;
          else { host.innerHTML = '<pre class="fv-code"></pre>'; host.firstChild.textContent = t + (blob.size > 2e6 ? "\n\n… (only the first 2 MB is shown)" : ""); }
        }).catch(fail);
      } else {
        /* an unknown kind: if it is really text (a .log, .ini, .env…), show the text; otherwise a clear card with what you can do */
        blob.slice(0, 4096).arrayBuffer().then(function (ab) {
          if (dead) return;
          var b = new Uint8Array(ab), bin = 0; for (var i = 0; i < b.length; i++) if (b[i] === 0 || (b[i] < 9) || (b[i] > 13 && b[i] < 32)) bin++;
          if (b.length && bin / b.length < 0.02) return blob.slice(0, 2e6).text().then(function (t) { if (dead) return; host.innerHTML = '<pre class="fv-code"></pre>'; host.firstChild.textContent = t + (blob.size > 2e6 ? "\n\n\u2026 (only the first 2 MB is shown)" : ""); });
          fvCard(host, K, m, url, "No preview for " + (ext ? "." + ext + " files" : "this kind of file"), "It\u2019s saved in your files. Download it to open it with an app on your computer.");
        }).catch(fail);
      }
      if (compact && (K === "word" || K === "md" || K === "code" || K === "zip" || K === "slides")) host.classList.add("fv-clip");
    }).catch(function () { if (!dead) host.replaceChildren(HubStates.error({ title: "This file couldn\u2019t be read", small: true, go: ["Try again", start] })); }); }
  }

  /* new code or text files, made from the tree */
  var TEXT_TYPE = { json: "application/json", html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", md: "text/markdown", csv: "text/csv", xml: "application/xml", svg: "image/svg+xml" };
  function createFile(name, parent) {
    if (!HubGuest.room("files")) return;
    name = name.replace(/[\\/:*?"<>|]/g, "-");
    if (!/\.[a-z0-9]+$/i.test(name)) name += ".txt";
    var type = TEXT_TYPE[extOf(name)] || "text/plain";
    saveBlob(new Blob([""], { type: type }), { name: name, type: type, folder: parent }).then(function (m) {
      if (parent) U.open[parent] = true;
      U.folder = "all"; saveU(); renderSide(); openFile(m.id);
    }).catch(function () { toast("Your browser wouldn't save that. It may be out of space."); });
  }
  /* Monaco (the VS Code editor), loaded the first time a code file opens */
  var MONACO = "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min", monacoP = null;
  function loadMonaco() {
    if (monacoP) return monacoP;
    monacoP = new Promise(function (ok, no) {
      window.MonacoEnvironment = { getWorkerUrl: function () { return URL.createObjectURL(new Blob(["self.MonacoEnvironment={baseUrl:'" + MONACO + "/'};importScripts('" + MONACO + "/vs/base/worker/workerMain.js');"], { type: "text/javascript" })); } };
      var sc = document.createElement("script"); sc.src = MONACO + "/vs/loader.js";
      sc.onload = function () {
        window.require.config({ paths: { vs: MONACO + "/vs" } });
        window.require(["vs/editor/editor.main"], function () {
          /* the AMD loader's define.amd would make the file viewers' bundled libraries register with it instead of loading */
          if (window.define && window.define.amd) window.define.amd = undefined;
          ok(window.monaco);
        }, no);
      };
      sc.onerror = no; document.head.appendChild(sc);
    });
    monacoP.catch(function () { monacoP = null; });
    return monacoP;
  }
  function darkUi() { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
  /* the code editor wears the page's theme: same background, text and code colours as the notes */
  function hubTheme(M) {
    var p = el("i"); p.style.display = "none"; document.body.appendChild(p); var cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    var hex = function (v) { p.style.color = ""; p.style.color = v; cv.clearRect(0, 0, 1, 1); cv.fillStyle = getComputedStyle(p).color; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return "#" + [d[0], d[1], d[2]].map(function (x) { return x.toString(16).padStart(2, "0"); }).join(""); };
    var c = function (n) { return hex("var(--" + n + ")").slice(1); }, mix = function (a, n, b) { return hex("color-mix(in srgb," + a + " " + n + "%," + b + ")"); }, bg = hex("var(--bg)"), ink = hex("var(--ink)"), acc = "var(--acc)", R = [];
    [["keyword", "hl-kw"], ["tag", "hl-kw"], ["type", "hl-typ"], ["string", "hl-str"], ["attribute.value", "hl-str"], ["number", "hl-num"], ["constant", "hl-num"], ["comment", "hl-com"], ["attribute.name", "hl-fn"], ["key", "hl-fn"], ["function", "hl-fn"], ["predefined", "hl-fn"], ["delimiter", "hl-op"], ["operator", "hl-op"], ["variable", "ink"], ["identifier", "ink"], ["", "ink"]].forEach(function (x) { R.push({ token: x[0], foreground: c(x[1]) }); }); R.push({ token: "comment", foreground: c("hl-com"), fontStyle: "italic" });
    M.editor.defineTheme("hub", { base: darkUi() ? "vs-dark" : "vs", inherit: true, rules: R, colors: { "editor.background": bg, "editor.foreground": ink, "editorLineNumber.foreground": mix("var(--ink)", 34, "var(--bg)"), "editorLineNumber.activeForeground": ink, "editor.lineHighlightBackground": mix("var(--ink)", 5, "var(--bg)"), "editor.lineHighlightBorder": mix("var(--ink)", 5, "var(--bg)"), "editorCursor.foreground": hex(acc), "editor.selectionBackground": mix(acc, 32, "var(--bg)"), "editor.inactiveSelectionBackground": mix(acc, 18, "var(--bg)"), "editorIndentGuide.background1": mix("var(--ink)", 12, "var(--bg)"), "editorIndentGuide.activeBackground1": mix("var(--ink)", 30, "var(--bg)"), "editorGutter.background": bg, "minimap.background": bg, "editorWidget.background": hex("var(--surface-2)"), "editorWidget.border": hex("var(--nb)"), "editorSuggestWidget.background": hex("var(--surface-2)"), "editorSuggestWidget.selectedBackground": mix(acc, 30, "var(--surface-2)"), "editorHoverWidget.background": hex("var(--surface-2)"), "input.background": bg, "input.foreground": ink, "focusBorder": hex(acc), "scrollbarSlider.background": mix("var(--ink)", 20, "var(--bg)") + "99", "scrollbarSlider.hoverBackground": mix("var(--ink)", 34, "var(--bg)") + "aa", "editorOverviewRuler.border": bg, "editorBracketMatch.background": mix(acc, 26, "var(--bg)"), "editorBracketMatch.border": hex(acc), "editorBracketHighlight.foreground1": mix(acc, 70, "var(--ink)"), "editorBracketHighlight.foreground2": hex("var(--hl-typ)"), "editorBracketHighlight.foreground3": hex("var(--hl-num)") } });
    p.remove(); M.editor.setTheme("hub");
  }
  function editFile(host, m, K) {
    var dead = false, mon = null, edr = null, model = null, t0 = 0, pending = null, ob = null;
    host.classList.add("fv-edit");
    var state = function (t) { var x = $("#viewer .fv-state"); if (x) x.textContent = t; };
    function write(text) {
      return HubFiles.write(m.id, new Blob([text], { type: m.type || "text/plain" })).then(function (r) {
          if (!r) return; var f = App.FILES[m.id]; if (f) { f.size = r.size; f.updated = r.updated; f.v = r.v; }
          var sz = $('.tr-file[data-id="' + m.id + '"] .sz', treeEl); if (sz) sz.textContent = bytes(r.size);
          var sm = $("#viewer .fv-head small"); if (sm && !dead) sm.textContent = KIND_NAME[K] + " · " + bytes(r.size) + (pathText(m.folder) ? " · " + pathText(m.folder) : "");
          if (!dead) state("Saved");
      }).catch(function () { state("Couldn\u2019t save"); });
    }
    function changed(get) { state("Saving…"); clearTimeout(t0); pending = get; t0 = setTimeout(function () { pending = null; write(get()); }, 600); }
    function flush() { if (pending) { clearTimeout(t0); var g = pending; pending = null; write(g()); } }
    var open = function () {
      host.replaceChildren(HubStates.skeleton("page")); host.firstChild.classList.add("pad");
      fileGet(m.id).then(function (r) { if (!r || !r.blob) throw 0; return r.blob.text(); }).then(function (text) {
      if (dead) return;
      loadMonaco().then(function (M) {
        if (dead) return;
        mon = M; hubTheme(M); host.innerHTML = '<div class="fv-mon"></div>';
        model = M.editor.createModel(text, undefined, M.Uri.parse("file:///" + m.id + "/" + encodeURIComponent(m.name)));
        edr = M.editor.create(host.firstChild, { model: model, theme: "hub", automaticLayout: true, fontSize: 13.5, fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace', minimap: { enabled: true }, scrollBeyondLastLine: false, wordWrap: K === "md" ? "on" : "off", tabSize: 4, padding: { top: 12 }, smoothScrolling: true });
        edr.onDidChangeModelContent(function () { changed(function () { return model.getValue(); }); });
        edr.addCommand(M.KeyMod.CtrlCmd | M.KeyCode.KeyS, function () { flush(); state("Saved"); });
        ob = new MutationObserver(function () { requestAnimationFrame(function () { if (!dead) hubTheme(M); }); });
        ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-look"] });
        edr.focus();
      }).catch(function () {
        if (dead) return;
        host.innerHTML = '<textarea class="fv-ta" spellcheck="false" aria-label="' + esc(m.name) + '"></textarea>';
        var ta = host.firstChild; ta.value = text;
        ta.addEventListener("input", function () { changed(function () { return ta.value; }); });
        ta.addEventListener("keydown", function (e) { if (e.key === "Tab") { e.preventDefault(); document.execCommand("insertText", false, "    "); } });
      });
    }).catch(function () { if (!dead) host.replaceChildren(HubStates.empty({ icon: navigator.onLine === false ? "offline" : "empty", title: navigator.onLine === false ? "You\u2019re offline" : "This file isn\u2019t here yet", text: fileAway(), go: ["Try again", open] })); });
    }; open();
    return function () { flush(); dead = true; if (ob) ob.disconnect(); if (edr) edr.dispose(); if (model) model.dispose(); };
  }

  /* a file opened from the tree fills the page */
  var viewerKill = null, backNote = null;
  function leaveFile() { var b = backNote; closeViewer(); if (b && App.N[b] && !App.N[b].trashed) App.openNote(b); else App.pickNext(); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && app.classList.contains("file-mode") && !App.pops.length && !document.fullscreenElement && !document.querySelector("dialog[open],.hp.fs") && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !e.target.closest(".fv-edit")) { e.preventDefault(); leaveFile(); } });
  function closeViewer() {
    if (viewerKill) { viewerKill(); viewerKill = null; }
    var v = $("#viewer"); if (!v.hidden) { v.hidden = true; v.innerHTML = ""; }
    app.classList.remove("file-mode");
  }
  function openFile(id) {
    var m = App.FILES[id]; if (!m) return; if (App.cur) backNote = App.cur.id;
    if (App.cur) App.leaveCurrent();
    App.cur = null; App.teardownEmbeds(); closeViewer(); App.closeFind && App.closeFind();
    addRecent("file:" + id); U.sel = "file:" + id; if (!m.att && !m.trashed) toProject(projOf(m.folder)); App.lastIn("file:" + id); U.cwd = spot(m.folder); folderPath(m.folder).forEach(function (f) { U.open[f.id] = true; }); saveU();
    $("#blank").hidden = true; app.classList.remove("no-note"); app.classList.add("file-mode");
    var K = fileKind(m.name, m.type), v = $("#viewer");
    v.hidden = false;
    v.innerHTML = '<div class="fv-head">' + fileIcon(K, "fi") + '<h2 data-fv="name" data-tip="Rename">' + esc(m.name) + "</h2><small>" + esc(KIND_NAME[K]) + " · " + bytes(m.size) + (pathText(m.folder) ? " · " + esc(pathText(m.folder)) : "") + (HubFiles.only(m) ? " · " + HubFiles.only(m) : "") + '</small><span class="sp"></span>' +
            '<button type="button" class="ib" data-fv="download" aria-label="Download" data-tip="Download">' + ic("download") + "</button>" +
      '<button type="button" class="ib" data-fv="more" aria-label="More" data-tip="More">' + ic("more") + '</button><button type="button" class="ib" data-fv="close" aria-label="Close" data-tip="Close (Esc)">' + ic("x") + '</button></div><div class="fv-body"></div>';
    var editable = (K === "code" || K === "md") && m.size < 5e6;
    if (editable) {
      $(".fv-head .sp", v).insertAdjacentHTML("afterend", '<span class="fv-state"></span>' + (K === "md" ? '<button type="button" class="btn" data-fv="mdview" data-tip="Preview">' + ic("notes") + "Preview</button>" : ""));
      viewerKill = editFile($(".fv-body", v), m, K);
    } else viewerKill = renderFile($(".fv-body", v), m, false);
    renderSide(); App.paintStatus();
    if (small()) app.classList.remove("side-open");
  }
  $("#viewer").addEventListener("click", function (e) {
    var b = e.target.closest("[data-fv]"); if (!b) return;
    var id = String(U.sel || "").replace(/^file:/, ""), a = b.getAttribute("data-fv");
    if (a === "close") return leaveFile();
    if (a === "download") downloadFile(id);
    if (a === "more") fileMenu(b, id);
    if (a === "name") { var h2 = b, nm = App.FILES[id]; if (nm && !nm.trashed) nameBox("file", id, h2, function () { h2.textContent = (App.FILES[id] || nm).name; renderSide(); }); return; }
    if (a === "mdview") {
      var body = $("#viewer .fv-body"), prev = b.dataset.on === "1";
      if (viewerKill) viewerKill();
      body.className = "fv-body";
      b.dataset.on = prev ? "" : "1"; b.innerHTML = prev ? ic("notes") + "Preview" : ic("edit") + "Edit";
      viewerKill = prev ? editFile(body, App.FILES[id], "md") : renderFile(body, App.FILES[id], false);
    }
    if (a === "embed") {
      var notes = Object.keys(App.N).map(function (k) { return App.N[k]; }).filter(function (n) { return !n.trashed; }).sort(noteSort).slice(0, 12);
      App.menuAt(b, ["Put it in"].concat([["plus", "A new note", function () { var n = App.newNote("blank", { title: App.FILES[id].name.replace(/\.[^.]+$/, ""), folder: App.FILES[id].folder }); if (n) setTimeout(function () { if (App.cur && App.cur.id === n.id) App.embedFile(id); }, 0); }]]).concat(notes.map(function (n) { return ["notes", n.title || "Untitled", function () { App.openNote(n.id); App.embedFile(id); }]; })), { right: true });
    }
  });
});
