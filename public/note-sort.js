/* Sort into folders: groups the notes that aren't in a folder yet, shows where each would go, and moves the ones left ticked.
   tidy-sort.js decides (it runs here, in the browser: no AI, nothing sent). Nothing moves before "Move" is pressed.
   NoteSort.open(o): notes [{ id, title, text, folder, subject }], folders [{ id, name, parent }], path(folderId), move(groups),
   where groups is [{ folder: id or null for a new one, name, notes: [ids] }]. */
(function () {
  "use strict";
  /* the lessons' subjects, under the names Studio uses; replaces: the sorter's own subject that means the same */
  var SUBJECTS = [
    { name: "DevOps", replaces: "DevOps and Cloud", keywords: ["devops", "ci cd", "docker", "container", "kubernetes", "terraform", "jenkins", "github actions", "cloud computing", "aws", "azure", "deployment pipeline"] },
    { name: "Aerospace Engineering", replaces: "Space and Satellites", keywords: ["aerospace", "spaceflight", "space environment", "spacecraft", "orbit", "launch vehicle", "aircraft", "van allen", "atomic oxygen", "international space station", "iss"] },
    { name: "Space Operation and Regulation", keywords: ["space operation", "satellite regulation", "space law", "space sector", "outer space treaty", "liability convention", "registration convention", "itu", "copuos"] },
    { name: "Satellite Integration Theory", keywords: ["satellite integration", "systems engineering", "mass budget", "power budget", "link budget", "subsystem", "attitude control", "payload", "satellite bus"] },
    { name: "Programming for Space Science", keywords: ["python", "numpy", "matplotlib", "astropy", "programming for space"] }
  ];

  function open(o) {
    var el = o.el, esc = o.esc, ic = o.ic, plural = o.plural, byId = {};
    o.notes.forEach(function (n) { byId[n.id] = n; });
    var r = TidySort.sortNotes(o.notes, o.folders, SUBJECTS), left = r.left.length;
    var name = function (n) { return n.title.trim() || n.text.trim().replace(/\s+/g, " ").slice(0, 60) || "Untitled"; };
    var d = el("dialog", "dlg ns-dlg");
    d.setAttribute("aria-label", "Sort into folders");
    d.innerHTML = '<div class="dlg-h"><h3>Sort into folders</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' +
      (r.groups.length ? r.groups.map(function (g, i) {
        return '<section data-g="' + i + '"><div class="ns-g"><input type="checkbox" data-all checked aria-label="' + esc("All notes for " + g.name) + '">' + ic(g.folder ? "folder" : "folderPlus") +
          (g.folder ? "<b>" + esc(o.path(g.folder)) + "</b>" : '<input type="text" maxlength="60" aria-label="Name of the new folder" value="' + esc(g.name) + '"><span class="ns-new">New</span>') + "</div>" +
          g.notes.map(function (id) { return '<label><input type="checkbox" data-n="' + esc(id) + '" checked><span>' + esc(name(byId[id])) + "</span></label>"; }).join("") + "</section>";
      }).join("") : "<p>" + (left ? "No clear match for the notes outside your folders." : "Every note is in a folder.") + "</p>") +
      "</div>" + (r.groups.length ? '<div class="ns-f"><span>' + (left ? plural(left, "note") + (left === 1 ? " stays" : " stay") + " where " + (left === 1 ? "it is" : "they are") : "") + '</span><button type="button" class="btn primary" data-go></button></div>' : "");
    document.body.appendChild(d); d.showModal();
    var go = d.querySelector("[data-go]");
    function picked(sec) { return [].slice.call(sec.querySelectorAll("[data-n]:checked")).map(function (x) { return x.getAttribute("data-n"); }); }
    function paint() {
      if (!go) return;
      var total = 0;
      [].forEach.call(d.querySelectorAll("[data-g]"), function (sec) {
        var on = picked(sec).length, all = sec.querySelector("[data-all]");
        total += on; all.checked = !!on; all.indeterminate = !!on && on < sec.querySelectorAll("[data-n]").length; sec.classList.toggle("off", !on);
      });
      go.disabled = !total; go.textContent = "Move " + plural(total, "note");
    }
    d.addEventListener("change", function (e) {
      if (e.target.hasAttribute("data-all")) [].forEach.call(e.target.closest("[data-g]").querySelectorAll("[data-n]"), function (x) { x.checked = e.target.checked; });
      paint();
    });
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close();
      if (!go || e.target !== go) return;
      var out = r.groups.map(function (g, i) {
        var sec = d.querySelector('[data-g="' + i + '"]'), inp = sec.querySelector('[type="text"]');
        return { folder: g.folder, name: inp ? inp.value.replace(/\s+/g, " ").trim() || g.name : g.name, notes: picked(sec) };
      }).filter(function (g) { return g.notes.length; });
      d.close(); o.move(out);
    });
    d.addEventListener("close", function () { d.remove(); });
    paint(); if (go) go.focus();
  }
  window.NoteSort = { open: open };
})();
