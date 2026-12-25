/* Puts the notes page together. Each file in this folder is one part: NotesApp.part(function (App) { ... }). They all run in one go, in the order
   notes.html has them, once the last one (start.js) is here. App is what they share:
   - a function or a fixed value that another file uses is on it: App.toast = toast. A file takes what it needs from the ones before it at the top,
     and calls what comes later as App.openNote(...)
   - what changes while the page is open and more than one file uses is only on it: App.cur (the open note), App.ed (the editor), App.N (all notes)
   What other scripts may use is window.StudyHubNotes (start.js). */
(function () {
  "use strict";
  var parts = [], App = {};
  window.NotesApp = {
    part: function (make) { parts.push(make); },
    run: function () {
      var all = document.querySelectorAll('script[src^="/features/notes/app/"]').length - 1;
      if (parts.length === all) return parts.forEach(function (make) { make(App); });
      /* a file didn't come through: better to say so than to open half an editor */
      var blank = document.getElementById("blank");
      blank.hidden = false;
      blank.replaceChildren(HubStates.problem(new TypeError("missing part"), function () { location.reload(); }));
    }
  };
})();
