/* Working without internet, and installing Study Hub as an app (the saving itself is in sw.js).
   Pages you open are kept by themselves. When you're signed in or have the app installed, every page, quiz and 3D lab is saved
   in the background; "Save lessons for offline" adds their pictures too. The choices are in the account menu and the workspace's ... menu. */
(function () {
  "use strict";
  var sw = navigator.serviceWorker; if (window.top !== window.self) return;
  var KEY = "sync:offline"; /* this device only: sync.js leaves sync:* alone */
  var st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var keep = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  var installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, ask = null, going = "", asked = false;
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function toast(t, ms) { var d = document.createElement("div"); d.className = "acct-toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 4200); }
  function save(all, loud) { if (!sw) return; asked = !!loud; if (loud) { going = "Saving\u2026"; paint(); } sw.ready.then(function (r) { r.active.postMessage({ t: "save", all: all }); }); }
  if (sw && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    addEventListener("load", function () {
      sw.register("/sw.js").then(function () {
        var me = window.StudyHubSync && StudyHubSync.user(), slow = navigator.connection && navigator.connection.saveData;
        if ((me || installed || st.all) && !slow && Date.now() - (st.t || 0) > 6 * 36e5) setTimeout(function () { save(!!st.all || installed); }, 6000); /* after the page itself is done */
      }).catch(function () {});
    });
    sw.addEventListener("message", function (e) {
      var m = e.data || {}; if (m.hub !== "offline") return;
      if (m.s === "going") { if (asked) { going = "Saving\u2026 " + Math.round(m.done / Math.max(1, m.total) * 100) + "%"; paint(); } return; }
      going = "";
      if (m.s === "done") { st.t = Date.now(); if (m.all) st.all = 1; keep(); if (asked) toast("Saved. Every lesson now opens without internet."); }
      else if (asked) toast(m.s === "part" ? "Most of it is saved, but some files didn\u2019t download. Try again later." : "That didn\u2019t work. Check your connection.");
      asked = false; paint();
    });
  }
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; paint(); });
  addEventListener("appinstalled", function () { ask = null; installed = true; paint(); save(true); });
  function install() { if (ask) { ask.prompt(); ask.userChoice.then(function () { ask = null; paint(); }); } else toast("Tap the Share button, then \u201cAdd to Home Screen\u201d.", 7000); }
  addEventListener("offline", function () { toast(document.documentElement.getAttribute("data-app") === "notes" ? "You\u2019re offline. Keep writing: it\u2019s saved here and syncs when you\u2019re back." : "You\u2019re offline. Saved pages still open."); });
  addEventListener("online", function () { toast("Back online"); });
  /* what the menus offer now: [icon, label, what it does] */
  function items() {
    var a = []; if (!installed && (ask || iOS)) a.push(["download", "Install as an app", install]);
    if (sw) a.push([st.all ? "tick" : "download", going || (st.all ? "Lessons saved for offline" : "Save lessons for offline"), function () { if (!going) save(true, true); }]);
    return a;
  }
  var box = null;
  function paint() {
    var m = document.getElementById("acct-menu"); if (!m || !m.querySelector(".acct-who")) return;
    if (!box) { box = document.createElement("div"); box.style.cssText = "display:grid;gap:8px"; box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { e.stopPropagation(); items()[+b.dataset.i][2](); } }); }
    box.innerHTML = items().map(function (x, i) { return '<button type="button" class="btn" data-i="' + i + '">' + x[1] + "</button>"; }).join("");
    if (box.parentNode !== m) m.insertBefore(box, m.children[1] || null);
  }
  window.HubApp = { items: items, paint: paint };
  paint();
})();
