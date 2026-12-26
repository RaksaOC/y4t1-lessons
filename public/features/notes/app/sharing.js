/* Sharing: a note or a project, with people or by a link */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $$ = App.$$, debounce = App.debounce, fileGet = App.fileGet, fileKind = App.fileKind, isLesson = App.isLesson, save = App.save, shrink = App.shrink,
      toast = App.toast;
  /* for the other files */
  App.loadShared = loadShared; App.shareNote = shareNote; App.shareProject = shareProject; App.shareParts = parts; App.spaceOf = spaceOf;

  App.SHARED = null; var SHEDIT = App.SHEDIT = {}; /* note id -> link id, for my notes that have one; and which of them people can edit */
  App.SPACES = {}; /* the same for projects: "home" or its folder -> { id, edit } */
  function spaceOf(n) { return n && App.SPACES[App.projOf(n.folder) || "home"] || null; }
  function api(method, path, body) { return fetch("/api/share" + path, { method: method, credentials: "same-origin", headers: body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}, body: body ? (body instanceof Blob ? body : JSON.stringify(body)) : undefined }).then(function (r) { if (!r.ok) { var e = new Error(String(r.status)); e.status = r.status; throw e; } return r.json(); }); }
  function loadShared() { return App.SHARED ? Promise.resolve(App.SHARED) : api("GET", "").then(function (j) { App.SHARED = {}; App.SPACES = {}; Object.keys(SHEDIT).forEach(function (k) { delete SHEDIT[k]; }); j.links.forEach(function (l) { if (l.kind === "project") { App.SPACES[l.note] = { id: l.id, edit: !!l.edit }; return; } App.SHARED[l.note] = l.id; SHEDIT[l.note] = !!l.edit; }); return App.SHARED; }); }
  /* pictures picked from the files list live only in this browser: the link needs small copies of them */
  function sharePics(n, id, have) {
    var d = document.createElement("div"); d.innerHTML = n.html;
    var ids = $$('.emb[data-kind="file"]', d).map(function (x) { return x.getAttribute("data-file"); }).filter(function (f, i, a) { return a.indexOf(f) === i && have.indexOf(f) < 0 && App.FILES[f] && fileKind(App.FILES[f].name, App.FILES[f].type) === "image"; });
    return ids.reduce(function (p, f) { return p.then(function () { return fileGet(f).then(function (r) { return r && r.blob ? shrink(r.blob).then(function (u) { return fetch(u); }).then(function (x) { return x.blob(); }).then(function (b) { return api("POST", "?id=" + id + "&file=" + f, b); }).then(function () { have.push(f); }) : null; }).catch(function () {}); }); }, Promise.resolve());
  }
  var shareSoon = App.shareSoon = debounce(function () { var n = App.cur; if (n && App.SHARED && App.SHARED[n.id] && /data-kind="file"/.test(n.html)) api("POST", "", { note: n.id }).then(function (j) { return sharePics(n, j.id, j.files); }).catch(function () {}); }, 4000);
  /* the dialog (features/share/share-dialog.js): a note, or the project that is open */
  var got = null; function parts() { return got || (got = ["share-here", "share-dialog"].reduce(function (p, f) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "/features/share/" + f + ".js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }); }, Promise.resolve()).catch(function (e) { got = null; throw e; })); }
  function dialog(o) {
    if (HubGuest.on()) return HubGuest.gate("share"); save();
    parts().then(function () { HubShare.open(Object.assign({ ready: function () { return window.StudyHubSync ? StudyHubSync.push() : Promise.resolve(); }, changed: function () { App.SHARED = null; loadShared().then(App.liveRoom, function () {}); } }, o)); }, function () { toast("That couldn\u2019t be opened. Check your connection."); });
  }
  function shareNote() {
    var n = App.cur; if (!n || n.trashed) return; if (isLesson() && !HubGuest.on()) LessonStore.sync(n.id);
    dialog({ kind: "note", item: n.id, title: n.title.trim() || "Untitled", made: function (j) { return api("POST", "", { note: n.id }).then(function (x) { return sharePics(n, j.id, x.files); }).catch(function () {}); } });
  }
  function shareProject(id) { dialog({ kind: "project", item: id || "home", title: App.projName(id === "home" ? "" : id) }); }
});
