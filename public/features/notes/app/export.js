/* Print, export, import and backup */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, KIND_NAME = App.KIND_NAME, U = App.U, busy = App.busy, bytes = App.bytes, clean = App.clean, download = App.download,
      downloadFile = App.downloadFile, editDiagram = App.editDiagram, el = App.el, esc = App.esc, fileIcon = App.fileIcon, fileKind = App.fileKind,
      fontOf = App.fontOf, ic = App.ic, isCanvas = App.isCanvas, isDeck = App.isDeck, isLesson = App.isLesson, mdToHtml = App.mdToHtml,
      openFile = App.openFile, openNote = App.openNote, persist = App.persist, plural = App.plural, root = App.root, save = App.save,
      serialize = App.serialize, slug = App.slug, toMd = App.toMd, toast = App.toast, toggleFull = App.toggleFull, uid = App.uid;
  /* for the other files */
  App.exportAs = exportAs; App.printNote = printNote; App.showParts = showParts;

  /* printing (and Save as PDF): the note alone, on a clean white page of its own, never the workspace around it */
  function printNote() {
    if (!App.cur) return; noteSheet("print").then(function (o) { var was = document.title, w = o.fr.contentWindow, end = function () { document.title = was; setTimeout(function () { o.fr.remove(); }, 500); }; document.title = o.title; w.addEventListener("afterprint", end, { once: true }); w.focus(); if (window.__noPrint) return window.__noPrint(o.fr); w.print(); setTimeout(end, 120000); });
  }
  function savePdf() {
    if (!App.cur) return; var b = busy("Making the PDF"), fr = null;
    noteSheet("pdf").then(function (o) { fr = o.fr; return HubPdf.fromPage(fr.contentDocument, { title: o.title, onStep: function (i, n) { b.set(i / n, n > 1 ? "Page " + Math.min(n, i + 1) + " of " + n : "Making the PDF"); } }).then(function (blob) { download((o.title.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 90) || "note") + ".pdf", blob); b.done("PDF saved"); }); })
      .catch(function (e) { console.error(e); b.fail("The PDF couldn't be made", "Print instead", printNote); }).then(function () { if (fr) fr.remove(); });
  }
  /* the note laid out on white paper in a hidden frame, ready to be printed or drawn */
  function noteSheet(how) {
    save(); var title = App.cur.title.trim() || "Untitled", f = fontOf(U.font), fr = document.createElement("iframe"), c = App.ed.cloneNode(true), live = $$(".emb", App.ed); fr.style.cssText = "position:fixed;left:-10000px;top:0;width:" + (how === "pdf" ? 794 : 800) + "px;height:1100px;border:0"; fr.setAttribute("aria-hidden", "true");
    $$(".emb", c).forEach(function (x, i) {
      var k = x.getAttribute("data-kind"), L = live[i], cv = L && L.querySelector("canvas"), g = L && L.querySelector(".dg svg"), im = L && L.querySelector(".ei-wrap img"), o = null;
      if (k === "board" && cv) { o = new Image(); try { o.src = cv.toDataURL("image/png"); } catch (e) {} o.style.width = "100%"; } else if (k === "diagram" && g) { o = el("div", "emb dg"); o.appendChild(g.cloneNode(true)); }
      else if (im) { o = new Image(); o.src = im.src; NoteClean.look(o, x); if (!x.closest(".pics")) { o.style.width = (x.getAttribute("data-pw") || 78) + "%"; if (x.getAttribute("data-wrap")) o.setAttribute("data-wrap", x.getAttribute("data-wrap")); } else o.style.setProperty("--ar", x.style.getPropertyValue("--ar")); }
      else { o = el("p", "fc"); o.textContent = k === "yt" ? "Video: https://www.youtube.com/watch?v=" + x.getAttribute("data-id") : "File: " + (x.getAttribute("data-name") || "attachment"); } x.replaceWith(o);
    });
    $$(".ai-sug,colgroup._", c).forEach(function (x) { x.remove(); }); $$(".ai-old,.ai-dim,.nt-sel,.cur,.sel", c).forEach(function (x) { x.classList.remove("ai-old", "ai-dim", "nt-sel", "cur", "sel"); }); $$("pre", c).forEach(function (x) { x.style.marginBottom = ""; }); $$("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); });
    var base = location.href.replace(/[^/]*([?#].*)?$/, ""), fonts = [f].concat($$("[data-font]", c).map(function (x) { return fontOf(x.getAttribute("data-font")); })).filter(function (x, i, a) { return a.indexOf(x) === i; });
    fr.srcdoc = '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>' + esc(title) + '</title><base href="' + esc(base) + '"><link rel="stylesheet" href="/features/share/share.css"><link rel="stylesheet" href="/features/notes/note-extra.css"><link rel="stylesheet" href="/viewers/katex/katex.min.css">' + fonts.map(function (x) { return '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + esc(x.css) + '&display=swap">'; }).join("") +
      "<style>@page{margin:18mm 16mm}html,body{background:#fff}main{max-width:none;padding:" + (how === "pdf" ? "0 60px" : "0") + "}.ed{font-family:" + f.stack + ";font-size:" + U.size * 0.8 + "px;line-height:" + (U.lh || 1.6) + (U.ls ? ";letter-spacing:" + U.ls / 1000 + "em" : "") + "}h1#title{font-size:26px;margin-bottom:18px}.math{display:inline-block}.math[data-block]{display:block;text-align:center}.ed pre{white-space:pre-wrap;font-size:11.5px}.ed table{display:table;table-layout:fixed}.fc{padding:8px 12px}" + fonts.map(function (x) { return '[data-font="' + x.v + '"]{font-family:' + x.stack + "}"; }).join("") + (U.hLine ? ".ed h2{padding-bottom:.2em;border-bottom:1px solid #ddd}" : "") + '</style></head><body><main><h1 id="title">' + esc(title) + '</h1><article class="ed">' + c.innerHTML + "</article></main></body></html>";
    var p = new Promise(function (ready) { fr.addEventListener("load", function () {
      var d = fr.contentDocument, w = fr.contentWindow, wait = $$("img", d).map(function (im) { return im.complete ? null : new Promise(function (ok) { im.onload = im.onerror = ok; }); }); if (d.fonts) wait.push(d.fonts.ready); if (window.HubHl) HubHl.paint($$("pre", d), HubCode.langOf, w); $$(".cols", d).forEach(function (x) { x.removeAttribute("style"); }); NoteCols.fit(d); Promise.all(wait).then(function () { NoteCols.fit(d); });
      Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(function () { NoteCols.fit(d); ready({ fr: fr, title: title }); });
    }, { once: true }); });
    document.body.appendChild(fr); return p;
  }
  /* a page that stands on its own: equations as MathML and diagrams as pictures, which browsers show without our scripts */
  function exportHtml() {
    var d = document.createElement("div"); d.innerHTML = serialize();
    $$(".math", d).forEach(function (m) { m.innerHTML = HubMath.mathml(m.getAttribute("data-tex"), m.hasAttribute("data-block")); });
    var live = $$('.emb[data-kind="diagram"] .dg', App.ed); $$('.emb[data-kind="diagram"]', d).forEach(function (x, i) { x.innerHTML = live[i] ? live[i].innerHTML : ""; x.removeAttribute("data-src"); });
    return d.innerHTML;
  }
  function exportAs(kind) {
    if (!App.cur || isCanvas() || isLesson() || App.isTasks()) return; if (isDeck() && /^(pdf|print)$/.test(kind)) return HubDeck.press("pdf"); save();
    var name = slug(App.cur.title || "note"), title = App.cur.title || "Untitled";
    if (kind === "md") download(name + ".md", "# " + title + "\n\n" + toMd(App.ed), "text/markdown");
    if (kind === "txt") download(name + ".txt", title + "\n\n" + (App.ed.innerText || ""), "text/plain");
    if (kind === "html") download(name + ".html", '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.7 system-ui,sans-serif;color:#111}h1,h2,h3{line-height:1.25}h2{border-bottom:1px solid #ddd;padding-bottom:.2em}pre{background:#f4f4f4;padding:12px 14px;border-radius:6px;overflow:auto}code{background:#f4f4f4;padding:.1em .3em;border-radius:4px}blockquote{border-left:3px solid #999;margin:1em 0;padding-left:1em;color:#555}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 9px;text-align:left}th{background:#f4f4f4}img{max-width:100%}ul.checklist{list-style:none;padding-left:.2em}ul.checklist li::before{content:"☐ "}ul.checklist li[data-checked=true]::before{content:"☑ "}.callout{border:1px solid #cfd8e3;background:#f3f7fb;border-radius:6px;padding:10px 14px;margin:1em 0}</style></head><body><h1>' + esc(title) + "</h1>" + exportHtml() + "</body></html>", "text/html");
    if (kind === "pdf") savePdf(); if (kind === "print") printNote();
    if (kind === "copy") { var md = "# " + title + "\n\n" + toMd(App.ed); (navigator.clipboard ? navigator.clipboard.writeText(md) : Promise.reject()).then(function () { toast("Copied as Markdown"); }, function () { toast("Couldn't copy"); }); }
  }
  function showParts() {
    if (App.cur) NoteParts.open({ ed: function () { return App.ed; }, esc: esc, ic: ic, toast: toast, bytes: bytes, file: function (id) { return App.FILES[id]; }, kind: function (m) { return fileKind(m.name, m.type); }, kindName: function (k) { return KIND_NAME[k]; }, fileIcon: fileIcon, openFile: openFile, download: downloadFile, savePic: function (im) { App.IMG.save(im); }, openBoard: toggleFull, openDiagram: function (x) { if (!App.cur.trashed) editDiagram(x); }, boardPng: function (x) { x._inst.exportPng(); } });
  }
  function importFiles(files) {
    var list = [].slice.call(files || []); if (!list.length || !HubGuest.room("notes", list.length)) return;
    var les = list.filter(LessonStudio.is); if (les.length) { LessonStudio.files(les); list = list.filter(function (f) { return les.indexOf(f) < 0; }); if (!list.length) return; }
    var made = 0, lastId = null;
    Promise.all(list.map(function (f) { return f.text().then(function (t) { return { f: f, t: t }; }); })).then(function (rs) {
      rs.forEach(function (x) {
        var html, title = x.f.name.replace(/\.[^.]+$/, "");
        if (/\.html?$/i.test(x.f.name)) { var tm = x.t.match(/<title>([^<]*)<\/title>/i); if (tm) title = tm[1]; var bm = x.t.match(/<body[^>]*>([\s\S]*)<\/body>/i); html = clean(bm ? bm[1] : x.t); }
        else { var md = x.t, h1 = md.match(/^\s*#\s+(.+)\n/); if (h1) { title = h1[1].trim(); md = md.replace(/^\s*#\s+.+\n/, ""); } html = clean(mdToHtml(md, /\.txt$/i.test(x.f.name))); }
        var hd = document.createElement("div"); hd.innerHTML = html; var h1e = hd.firstElementChild; if (h1e && h1e.tagName === "H1" && h1e.textContent.trim() === title.trim()) { h1e.remove(); html = hd.innerHTML; }
        var now = Date.now(), n = { id: uid(), title: title.slice(0, 200), html: html, subject: U.folder.indexOf("s:") === 0 ? U.folder.slice(2) : "", folder: root(), tags: [], pinned: false, created: now, updated: now, trashed: 0 };
        App.N[n.id] = n; if (persist(n)) { made++; lastId = n.id; }
      });
      if (lastId) openNote(lastId);
      toast("Imported " + plural(made, "note"));
    });
  }
  $("#file-imp").addEventListener("change", function (e) { importFiles(e.target.files); e.target.value = ""; });
});
