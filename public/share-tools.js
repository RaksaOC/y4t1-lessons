/* Spacebar's own tools on a share page: Present, Timer, Music, Pets, Background and Calculator. Each one is fetched when it is first opened,
   or at once if this reader already has it on. ShareTools.open(name, button); ShareTools.list; ShareTools.note = function () -> what to present. */
(function () {
  "use strict";
  var F = { present: ["dock-card", "ambience", "present-looks", "present"], timer: ["focus-timer"], music: ["music"], pet: ["dock-card", "pet-art", "pet"], scene: ["dock-card", "music", "ambience"], calc: ["dock-card", "calculator"] }, got = {};
  function one(f) { return got[f] || (got[f] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "/" + f + ".js"; s.onload = ok; s.onerror = function () { delete got[f]; s.remove(); no(); }; document.head.appendChild(s); })); }
  function need(k) { return F[k].reduce(function (p, f) { return p.then(function () { return one(f); }); }, Promise.resolve()); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  var T = {
    list: [["present", "Present"], ["timer", "Timer"], ["music", "Music"], ["pet", "Pets"], ["scene", "Background"], ["calc", "Calculator"]], note: null,
    open: function (k, b) { return need(k).then(function () { if (k === "present") HubPresent.start(T.note()); if (k === "timer") HubFocus.open(b); if (k === "music") HubMusic.open(); if (k === "pet") HubPet.open(); if (k === "scene") HubAmbience.open(); if (k === "calc") HubCalc.open({}); }); },
    wake: function () { var p = get("hub-pets"); if (Array.isArray(p.on) && p.on.length) need("pet"); if (get("hub-ambience").id) need("scene"); if (get("hub-focus-run").end) need("timer"); }
  };
  window.ShareTools = T;
})();
