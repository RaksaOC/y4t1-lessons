/* Concept maps, voice notes and photos to text */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, AI = App.AI, aiEl = App.aiEl, aiEnd = App.aiEnd, aiFetch = App.aiFetch, aiMsg = App.aiMsg, aiRun = App.aiRun, archiveChat = App.archiveChat,
      boardAi = App.boardAi, el = App.el, esc = App.esc, fromAi = App.fromAi, ic = App.ic, isDark = App.isDark, isL = App.isL, lessonRun = App.lessonRun,
      menuAt = App.menuAt, msgOf = App.msgOf, onEdit = App.onEdit, openAi = App.openAi, renderChat = App.renderChat, repaintMsg = App.repaintMsg,
      saveBlob = App.saveBlob, slug = App.slug, small = App.small, sugClose = App.sugClose, sugOpen = App.sugOpen, sugPaint = App.sugPaint,
      textOf = App.textOf, titleEl = App.titleEl, toast = App.toast, togglePane = App.togglePane, words = App.words;
  /* for the other files */
  App.aiResult = aiResult; App.bigMap = bigMap; App.mapOf = mapOf; App.photoMenu = photoMenu; App.readPhoto = readPhoto; App.recordVoice = recordVoice;

  /* ---------- concept map ---------- */
  function mapOf(m) { if (m._mapOf !== m.out) { m._mapOf = m.out; m._map = MindMap.parse(m.out.replace(/```(html)?/g, ""), (App.cur && App.cur.title) || "Concept map"); } return m._map; }
  function bigMap(id) {
    var m = msgOf(id), t = m && mapOf(m); if (!t) return;
    var d = el("dialog", "dlg mm-dlg", '<div class="dlg-h"><h3>' + esc(t.t) + '</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' + MindMap.svg(t, isDark()) + "</div>");
    document.body.appendChild(d); d.showModal(); d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-x]")) d.close(); }); d.addEventListener("close", function () { d.remove(); });
  }

  /* ---------- voice note: record, then the words and a summary ---------- */
  function recordVoice() {
    if (!App.cur || App.cur.trashed) return toast("Open a note first.");
    openAi(); AI.showHist = false; renderChat();
    NoteMedia.record({ host: $(".ai-comp", aiEl), toast: toast, onDone: function (r) { voiceNotes(r.text, "Voice note \u00b7 " + NoteMedia.time(r.secs), r.blob, r.missing); } });
  }
  function voiceNotes(text, label, blob, missing) {
    var q = aiMsg({ action: "voice", ask: text, label: label }, { rec: blob && blob.size ? blob : null }), m = q.m;
    if (!text || (missing && !text.replace(/\[a part is missing here\]/g, "").trim())) { m.busy = false; m.err = missing ? "The recording couldn't be turned into text right now. Keep the recording and try again later." : "No speech was heard in that recording."; AI.ctrl = null; AI.busy = false; sugClose(); return renderChat(); }
    var full = "<h3>Transcript</h3>" + (text.match(/[^.!?\u17d4]+[.!?\u17d4]*\s*/g) || [text]).reduce(function (a, x) { var l = a.length - 1; if (l >= 0 && a[l].length < 420) a[l] += x; else a.push(x); return a; }, []).map(function (p) { return "<p>" + esc(p.trim()) + "</p>"; }).join("");
    if (words(text) < 40) { m.out = "<p>" + esc(text) + "</p>"; return aiEnd(m, q.ctrl); }
    var parts = []; for (var i = 0; i < text.length; i += 45000) parts.push(text.slice(i, i + 45000));
    parts.reduce(function (p, t, i) { return p.then(function () { if (parts.length > 1) m.out += "<h2>Part " + (i + 1) + "</h2>"; return aiFetch(m, q.ctrl, "/api/notes-ai", { action: "voice", html: "<p>" + esc(t) + "</p>", title: titleEl.value }); }); }, Promise.resolve())
      .then(function () { m.out += full; aiEnd(m, q.ctrl); }, function (e) { if (e && e.name === "AbortError") return aiEnd(m, q.ctrl, e); m.out = full; aiEnd(m, q.ctrl); toast("The summary didn't work this time. Your transcript is here."); });
  }

  /* ---------- photo to text ---------- */
  function photoMenu(b) {
    if (!App.cur || App.cur.trashed) return toast("Open a note first.");
    var pic = App.selImg && App.ed.contains(App.selImg) ? App.selImg : null;
    if (!pic && !matchMedia("(pointer: coarse)").matches && !(navigator.clipboard && navigator.clipboard.read)) return $("#file-ocr").click();
    menuAt(b, [pic ? ["image", "The picture I picked", function () { fetch(pic.src).then(function (r) { return r.blob(); }).then(readPhoto, function () { toast("That picture couldn't be read."); }); }] : null,
      matchMedia("(pointer: coarse)").matches ? ["camera", "Take a photo", function () { $("#file-cam").click(); }] : null, ["image", "Choose a picture", function () { $("#file-ocr").click(); }],
      navigator.clipboard && navigator.clipboard.read ? ["paste", "Paste a picture", function () { navigator.clipboard.read().then(function (its) { for (var i = 0; i < its.length; i++) { var t = its[i].types.filter(function (x) { return /^image\//.test(x); })[0]; if (t) return its[i].getType(t).then(readPhoto); } toast("There's no picture on the clipboard."); }, function () { toast("The browser didn't allow pasting."); }); }] : null].filter(Boolean), { focus: true });
  }
  function readPhoto(file) {
    if (!file) return;
    NoteMedia.photo(file).then(function (p) { sendPhoto(p); }, function (e) { toast(e.message); });
  }
  function sendPhoto(p) { var q = aiMsg({ action: "photo", label: "Photo to text" }, { photo: p, thumb: p.thumb }); aiFetch(q.m, q.ctrl, "/api/photo-text", { data: p.data, mime: p.mime }).then(function () { aiEnd(q.m, q.ctrl); }, function (e) { aiEnd(q.m, q.ctrl, e); }); }
  ["#file-ocr", "#file-cam"].forEach(function (k) { $(k).addEventListener("change", function (e) { readPhoto(e.target.files[0]); e.target.value = ""; }); });

  function aiResult(a, id) {
    var m = msgOf(id); if (!m) return; var L = m.last;
    if (a === "stop") { if (AI.ctrl) AI.ctrl.abort(); return; }
    if (a === "show") { if (!App.cur || App.cur.trashed) return toast("Open a note first."); if (App.SUG && App.SUG.m === m) { if (!App.SUG.box) App.SUG.el.scrollIntoView({ block: "center", behavior: "smooth" }); } else sugOpen(m); if (small() && App.SUG && App.SUG.m === m) { if (App.SUG.box) boardAi(false, true); else togglePane("ai", false); } return repaintMsg(m); }
    if (a === "discard") { if (App.SUG && App.SUG.m === m) sugClose(); AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); renderChat(); return; }
    if (a === "mappng") { MindMap.png(mapOf(m), isDark()).then(function (b) { var l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = slug(mapOf(m).t) + ".png"; l.click(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 5e3); }, function () { toast("That didn't work. Try adding it as a canvas."); }); return; }
    if (a === "canvas") { archiveChat(); return App.mapNote({ title: (App.cur && App.cur.title) || "Lesson", html: m.out, dark: isDark() }); }
    if (a === "retry" && isL(L)) { if (AI.busy) return; AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return lessonRun({ ask: L.ask, label: L.label, map: L.action === "lessonmap", sel: L.sel }); }
    if (a === "retry" && L.action === "voice") { AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return voiceNotes(L.ask, L.label, m.rec, 0); }
    if (a === "retry" && L.action === "photo") { if (!m.photo) return toast("Pick the photo again."); AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); return sendPhoto(m.photo); }
    if (a === "keeprec") {
      if (!App.cur || App.cur.trashed) return; var ext = /mp4/.test(m.rec.type) ? "m4a" : /ogg/.test(m.rec.type) ? "ogg" : "webm", nid = App.cur.id;
      return saveBlob(new File([m.rec], "Voice note " + new Date().toISOString().slice(0, 16).replace("T", " ").replace(":", ".") + "." + ext, { type: m.rec.type.replace("video/", "audio/").split(";")[0] }), { att: true, note: nid }).then(function (f) {
        if (!App.cur || App.cur.id !== nid) return; var x = el("div", "emb"); x.setAttribute("data-kind", "file"); x.setAttribute("data-file", f.id); if (App.SUG && App.SUG.m === m) App.SUG.el.after(x); else App.ed.append(x); if (!x.nextElementSibling) x.after(el("p", "", "<br>"));
        onEdit(); m.rec = null; if (App.SUG && App.SUG.m === m) sugPaint(); repaintMsg(m); toast("The recording is in the note.");
      }, function () { toast("Your browser wouldn't save that. It may be out of space."); });
    }
    if (a === "retry") { AI.msgs = AI.msgs.filter(function (x) { return x !== m; }); aiRun(L.action, { lang: L.lang || undefined, ask: L.action === "custom" || L.action === "diagram" ? L.ask : undefined, part: L.part, range: L.range, box: L.box || null }); return; }
    var html = fromAi(m.out, m);
    if (a === "copy") {
      var txt = textOf(html);
      if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]).then(function () { toast("Copied"); }, function () { navigator.clipboard.writeText(txt); toast("Copied"); });
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Copied"); });
      return;
    }
  }
});
