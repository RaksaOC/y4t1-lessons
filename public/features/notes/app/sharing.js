/* A link to a note, to read or to edit */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, Dropdown = App.Dropdown, closePops = App.closePops, debounce = App.debounce, el = App.el, fileGet = App.fileGet,
      fileKind = App.fileKind, ic = App.ic, isDeck = App.isDeck, isLesson = App.isLesson, save = App.save, shrink = App.shrink, toast = App.toast;
  /* for the other files */
  App.loadShared = loadShared; App.shareNote = shareNote;

  App.SHARED = null; var SHEDIT = App.SHEDIT = {}; /* note id -> link id, for my notes that have one; and which of them people can edit */
  function api(method, path, body) { return fetch("/api/share" + path, { method: method, credentials: "same-origin", headers: body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}, body: body ? (body instanceof Blob ? body : JSON.stringify(body)) : undefined }).then(function (r) { if (!r.ok) { var e = new Error(String(r.status)); e.status = r.status; throw e; } return r.json(); }); }
  function loadShared() { return App.SHARED ? Promise.resolve(App.SHARED) : api("GET", "").then(function (j) { App.SHARED = {}; j.links.forEach(function (l) { App.SHARED[l.note] = l.id; SHEDIT[l.note] = !!l.edit; }); return App.SHARED; }); }
  /* pictures picked from the files list live only in this browser: the link needs small copies of them */
  function sharePics(n, id, have) {
    var d = document.createElement("div"); d.innerHTML = n.html;
    var ids = $$('.emb[data-kind="file"]', d).map(function (x) { return x.getAttribute("data-file"); }).filter(function (f, i, a) { return a.indexOf(f) === i && have.indexOf(f) < 0 && App.FILES[f] && fileKind(App.FILES[f].name, App.FILES[f].type) === "image"; });
    return ids.reduce(function (p, f) { return p.then(function () { return fileGet(f).then(function (r) { return r && r.blob ? shrink(r.blob).then(function (u) { return fetch(u); }).then(function (x) { return x.blob(); }).then(function (b) { return api("POST", "?id=" + id + "&file=" + f, b); }).then(function () { have.push(f); }) : null; }).catch(function () {}); }); }, Promise.resolve());
  }
  function makeLink(n, tries) {
    save(); var push = window.StudyHubSync ? StudyHubSync.push() : Promise.resolve();
    return push.then(function () { return api("POST", "", { note: n.id }); }).catch(function (e) { if (e.status === 409 && tries > 0) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return makeLink(n, tries - 1); }); throw e; });
  }
  var shareSoon = App.shareSoon = debounce(function () { var n = App.cur; if (n && App.SHARED && App.SHARED[n.id] && /data-kind="file"/.test(n.html)) api("POST", "", { note: n.id }).then(function (j) { return sharePics(n, j.id, j.files); }).catch(function () {}); }, 4000);
  /* "Only you" until the link is created; then one menu says what people can do with it */
  function shareNote() {
    if (HubGuest.on()) return HubGuest.gate("share");
    if (isDeck()) return toast("Presentations can\u2019t be shared by link yet. Use PDF.");
    if (isLesson()) LessonStore.sync(App.cur.id);
    var n = App.cur; if (!n || n.trashed) return; var wait = false, making = false;
    var d = el("dialog", "dlg sh-dlg", '<div class="dlg-h"><h3>Share</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b"><div class="sh-w"><i>' + ic("globe") + '</i><span></span></div><div class="sh-l"><input readonly aria-label="Link" placeholder="Making the link\u2026"><a class="ib" target="_blank" rel="noopener" aria-label="Open the link" title="Open the link">' + ic("ext") + "</a>" + (navigator.share ? '<button type="button" class="ib" data-s="send" aria-label="Send" title="Send">' + ic("share") + "</button>" : "") + '</div><button type="button" class="btn primary sh-c" data-s="copy"></button><p class="sh-n" aria-live="polite"></p></div>');
    var inp = $("input", d), copy = $("[data-s=copy]", d), note = $(".sh-n", d), other = $$('.emb[data-kind="file"]', el("div", "", n.html)).some(function (x) { var f = App.FILES[x.getAttribute("data-file")]; return f && fileKind(f.name, f.type) !== "image"; });
    var dd = Dropdown({ items: [{ v: "read", l: "Can read" }, { v: "edit", l: "Can edit" }], value: "read", label: "People with the link", cls: "sh-dd", right: true, onChange: set }); $(".sh-w", d).appendChild(dd.el);
    function paint() {
      var id = App.SHARED && App.SHARED[n.id], off = !id && !making; inp.value = id ? location.origin + "/s/" + id : ""; $(".sh-w span", d).textContent = !App.SHARED ? "" : off ? "Only you" : "Anyone with the link"; $(".sh-w i", d).innerHTML = ic(off ? "lock" : "globe"); dd.set(SHEDIT[n.id] ? "edit" : "read"); dd.el.hidden = off; dd.el.disabled = wait; $(".sh-l", d).hidden = off; copy.innerHTML = ic("link") + (off ? "Create link" : "Copy link"); copy.disabled = wait;
      var a = $(".sh-l a", d); if (id) a.href = inp.value; else a.removeAttribute("href"); note.textContent = !off && other ? "PDFs and other files aren\u2019t included." : "";
    }
    function fail(e) { wait = making = false; paint(); note.textContent = e && e.status === 401 ? "Sign in again to share notes." : !navigator.onLine ? "You\u2019re offline. Sharing needs the internet." : e && e.status === 409 ? "This note hasn\u2019t been saved to your account yet. Try again in a moment." : "That didn\u2019t work. Try again in a moment."; }
    function done() { wait = making = false; paint(); App.liveRoom(); }
    function create() { wait = true; paint(); return loadShared().then(function (S) { if (S[n.id]) return done(); making = true; return set("read"); }).catch(fail).then(function () { if (d.isConnected) copy.focus(); }); }
    function set(v) {
      wait = true; paint(); dd.set(v);
      return (App.SHARED[n.id] ? Promise.resolve() : makeLink(n, 4).then(function (j) { return sharePics(n, j.id, j.files).then(function () { App.SHARED[n.id] = j.id; SHEDIT[n.id] = !!j.edit; }); })).then(function () { if ((v === "edit") !== !!SHEDIT[n.id]) return api("POST", "", { note: n.id, edit: v === "edit" }).then(function (j) { SHEDIT[n.id] = !!j.edit; }); }).then(done, fail);
    }
    document.body.appendChild(d); d.showModal(); d.addEventListener("close", function () { closePops(); d.remove(); }); wait = true; paint();
    loadShared().then(function () { wait = false; paint(); }).catch(fail).then(function () { if (d.isConnected && !copy.disabled) copy.focus(); });
    inp.addEventListener("focus", function () { inp.select(); });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var x = e.target.closest("[data-s]"); if (!x) return; if (x === copy && !inp.value) return create(); if (!inp.value) return;
      if (x.dataset.s === "copy") { var ok = function () { x.innerHTML = ic("tick") + "Copied"; setTimeout(function () { x.innerHTML = ic("link") + "Copy link"; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(inp.value).then(ok, function () { inp.focus(); inp.select(); }); else inp.select(); }
      if (x.dataset.s === "send") navigator.share({ title: n.title || "Note", url: inp.value }).catch(function () {});
    });
  }
});
