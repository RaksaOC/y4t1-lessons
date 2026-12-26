/* All notes and lessons in one file, and back again. It reads and writes what the browser has saved, so it works from any page;
   an open page is told what changed the same way it hears about another device (StudyHubSync.hook). Uses lesson-store.js and note-clean.js.
   HubBackup.save(say): downloads the file. HubBackup.pick(say): asks for one and puts it back; a note that is newer here is kept. */
(function () {
  "use strict";
  var LS = window.localStorage, PFX = "hub-note-", DPFX = "hub-deck-", FK = "hub-notes-folders", HOMEK = "hub-project-home", GROUPK = "hub-project-folders", COL = ["#54a9ff", "#ffc24a", "#ff8a65", "#63d39b", "#b9a0ff", "#ff93c1", "#54d1d6", "#d3cdbd"], ID = /^[\w-]{4,40}$/;
  function get(k, d) { try { var v = JSON.parse(LS.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function all() { var out = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf(PFX) !== 0) continue; var n = get(k, null); if (n && typeof n.id === "string") out.push(n); } return out; }
  function save(say) {
    if (window.StudyHubNotes) StudyHubNotes.flush(); var N = all(), L = {}, missed = 0;
    var K = {}; Promise.all(N.filter(function (n) { return n.kind === "tasks"; }).map(function (n) { return TaskStore.recs(n.id).then(function (r) { K[n.id] = r; }, function () {}); })).then(function () { return N.filter(function (n) { return n.kind === "lesson"; }).reduce(function (p, n) { return p.then(function () { return LessonStore.pack(n.id, true); }).then(function (s) { L[n.id] = JSON.parse(s); }, function () { missed++; }); }, Promise.resolve()); }).then(function () {
      var a = document.createElement("a"), decks = {}; N.forEach(function (n) { var d = get(DPFX + n.id, null); if (d) decks[n.id] = d; });
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "spacebar-notes", v: 1, saved: Date.now(), notes: N, folders: get(FK, []), home: get(HOMEK, undefined), groups: get(GROUPK, undefined), decks: decks, lessons: L, tasks: K }, null, 1)], { type: "application/json" }));
      a.download = "spacebar-notes-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 3e4);
      say(missed ? plural(missed, "lesson") + " couldn\u2019t be read, so the backup is without " + (missed > 1 ? "them" : "it") : "Backup downloaded: " + plural(N.length, "note"));
    });
  }
  function restore(text, say) {
    var j; try { j = JSON.parse(text); } catch (x) { return say("That isn\u2019t a notes backup file."); }
    if (!j || !/^(spacebar|study-hub)-notes$/.test(j.app) || !Array.isArray(j.notes)) return say("That isn\u2019t a notes backup file.");
    var added = 0, kept = 0, pend = [], keys = [], full = false; if (window.StudyHubNotes) StudyHubNotes.flush();
    if (window.HubGuest) { if (!HubGuest.room("notes", j.notes.length)) return; } else if (!StudyHubSync.user() && all().length + j.notes.length > 5) return say("Sign in to restore this backup.");
    var put = function (k, v) { if (full) return false; try { LS.setItem(k, JSON.stringify(v)); keys.push(k); return true; } catch (e) { full = true; return false; } };
    j.notes.forEach(function (n) {
      if (!n || typeof n !== "object" || !ID.test(n.id)) return;
      n.html = NoteClean.clean(String(n.html || ""), true); n.title = String(n.title || "").slice(0, 300); n.tags = Array.isArray(n.tags) ? n.tags.map(String).slice(0, 12) : [];
      var was = get(PFX + n.id, null); if (was && was.updated >= (+n.updated || 0)) { kept++; return; }
      if (n.kind === "lesson") { if (!j.lessons || !j.lessons[n.id]) return; pend.push(LessonStore.unpack(n.id, JSON.stringify(j.lessons[n.id]), true).then(function () { if (put(PFX + n.id, n)) added++; }, function () { say("A lesson in this backup is damaged: " + n.title); })); return; }
      if (n.kind === "tasks") { if (!j.tasks || !j.tasks[n.id]) return; pend.push(TaskStore.put(n.id, j.tasks[n.id]).then(function () { if (put(PFX + n.id, n)) added++; }, function () { say("Some tasks in this backup are damaged: " + n.title); })); return; }
      if (!put(PFX + n.id, n)) return; added++; if (j.decks && j.decks[n.id] && Array.isArray(j.decks[n.id].pages)) put(DPFX + n.id, j.decks[n.id]);
    });
    if (Array.isArray(j.folders)) { var F = get(FK, []); if (!Array.isArray(F)) F = []; j.folders.forEach(function (f) { if (f && ID.test(f.id) && typeof f.n === "string" && !F.some(function (x) { return x.id === f.id; })) F.push({ id: f.id, n: f.n.slice(0, 80), parent: String(f.parent || ""), c: /^#[0-9a-f]{6}$/i.test(f.c || "") ? f.c : COL[F.length % COL.length], p: f.p ? 1 : undefined, g: f.p && f.g ? String(f.g) : undefined }); }); put(FK, F); }
    if (j.home && typeof j.home.n === "string" && !get(HOMEK, null)) put(HOMEK, { n: j.home.n.slice(0, 60), c: /^#[0-9a-f]{6}$/i.test(j.home.c || "") ? j.home.c : undefined, g: j.home.g ? String(j.home.g) : undefined });
    if (Array.isArray(j.groups)) { var G = get(GROUPK, []); if (!Array.isArray(G)) G = []; j.groups.forEach(function (g) { if (g && ID.test(g.id) && typeof g.n === "string" && !G.some(function (x) { return x.id === g.id; })) G.push({ id: g.id, n: g.n.slice(0, 60), c: /^#[0-9a-f]{6}$/i.test(g.c || "") ? g.c : undefined }); }); put(GROUPK, G); }
    Promise.all(pend).then(function () {
      if (StudyHubSync.hook) StudyHubSync.hook.after(keys); say(full ? "Your browser is out of room. " + plural(added, "note") + " came back." : "Restored " + plural(added, "note") + (kept ? " (" + kept + " newer here kept)" : ""));
    });
  }
  function pick(say) { var i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json"; i.addEventListener("change", function () { var f = i.files[0]; if (f) f.text().then(function (t) { restore(t, say); }); }); i.click(); }
  window.HubBackup = { save: save, pick: pick, restore: restore };
})();
