/* What the guided tour (features/tour/tour.js) needs from this page. While it is on, nothing it opens is remembered: the panels are put back at the end */
NotesApp.part(function (App) {
  "use strict";
  var U = App.U, app = App.app, small = App.small, on = false, keep = null, KEYS = ["split", "panes", "sideTab", "ai", "side", "sel", "folder", "cwd", "proj", "recent"];
  try { on = !App.PANE && !!sessionStorage.getItem("hub-tour"); } catch (e) { /* storage blocked: no tour */ }
  if (!on) return;
  App.touring = true; keep = JSON.parse(JSON.stringify(U)); U.split = U.ai = false; U.panes = []; U.side = true;
  App.tour = {
    now: function () { return App.cur ? App.cur.id : ""; },
    split: function (v) { App.closePops(); U.panes = []; App.setSplit(v); },
    beside: function (id) { App.addPane(id); },
    tidy: function () { App.closePops(); if (!document.getElementById("ai").hidden) App.togglePane("ai", false); if (U.split) { U.panes = []; App.setSplit(false); } },
    /* for someone with nothing here yet */
    example: function () {
      var n = App.newNote("lecture", { folder: "home", title: "Why the sky is blue", html: "<h2>Key ideas</h2><ul><li>Sunlight is every colour at once</li><li>Air scatters <strong>blue</strong> far more than red</li><li>So blue comes at us from everywhere</li></ul><h2>Terms</h2><table><thead><tr><th>Word</th><th>Meaning</th></tr></thead><tbody><tr><td>Scattering</td><td>Light bouncing off tiny things</td></tr><tr><td>Wavelength</td><td>How long one wave is</td></tr></tbody></table><div class=\"callout\" data-kind=\"q\"><p>Then why are sunsets red?</p></div><h2>Summary</h2><p>Short waves scatter most, and blue is short.</p>" });
      return n ? n.id : "";
    },
    end: function (S) {
      if (S.made && App.N[S.note]) { App.cur = null; App.dropNote(S.note); }
      KEYS.forEach(function (k) { if (k !== "sel") U[k] = keep[k]; }); app.classList.toggle("no-side", !U.side && !small()); App.touring = false;
      if (S.made) App.pickNext(); if (U.split) App.setSplit(true); if (U.ai && !small()) App.togglePane("ai", true); App.renderSide(); App.saveU();
    }
  };
});
