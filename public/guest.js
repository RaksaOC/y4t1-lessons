/* Spacebar without an account: everything works and stays in this browser, up to MAX. Past that, and for what needs an account
   (sharing, the phone, a lot of AI), one small window offers to make one. Signing in brings the notes along (sync.js merges them). */
(function () {
  "use strict";
  var MAX = { notes: 5, files: 5, chars: 20000 }, used = null, open = null, pill = null;
  var SAY = { notes: "You\u2019ve filled your " + MAX.notes + " guest notes", files: "Guests can keep " + MAX.files + " files", chars: "You\u2019ve filled the guest space", ai: "Sign in to keep using AI", share: "Sign in to share", phone: "Sign in to connect your phone", see: "You\u2019re a guest" };
  function on() { return !!window.StudyHubSync && !StudyHubSync.user(); }
  function go(fresh) { location.href = "/login?" + (fresh ? "new=1&" : "") + "next=" + encodeURIComponent(location.pathname + location.search); }
  function gate(kind) {
    if (open) return; var u = used(), d = open = document.createElement("dialog"); d.className = "dlg gst-dlg"; d.setAttribute("aria-label", SAY[kind]);
    var row = function (name, n, max, text) { var p = Math.min(100, Math.round(n / max * 100)); return '<div class="gst-r' + (n >= max ? " full" : "") + '"><span>' + name + "</span><b>" + text + '</b><i><u style="width:' + p + '%"></u></i></div>'; };
    d.innerHTML = '<button class="ib gst-x" type="button" data-g="x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h3>' + SAY[kind] + "</h3><p>An account is free, and what you\u2019ve made comes with you.</p>" +
      '<div class="gst-m">' + row("Notes", u.notes, MAX.notes, u.notes + " of " + MAX.notes) + row("Files", u.files, MAX.files, u.files + " of " + MAX.files) + row("Writing", u.chars, MAX.chars, Math.min(100, Math.floor(u.chars / MAX.chars * 100)) + "%") + "</div>" +
      '<div class="gst-b"><button type="button" class="btn primary" data-g="new">Create an account</button><button type="button" class="btn" data-g="in">Sign in</button></div>';
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-g]"), g = b && b.dataset.g; if (g === "new" || g === "in") return go(g === "new"); if (e.target === d || g === "x") d.close(); });
    d.addEventListener("close", function () { d.remove(); open = null; }); document.body.appendChild(d); d.showModal(); d.querySelector("[data-g=new]").focus();
  }
  /* is there room for n more? If not, say so */
  function room(kind, n) { if (!on() || used()[kind] + (n || 1) <= MAX[kind]) return true; gate(kind); return false; }
  function paint() {
    var foot = document.querySelector(".side-foot"); if (!foot || !used) return; if (!on()) { if (pill) { pill.remove(); pill = null; } return; }
    if (!pill) { pill = document.createElement("button"); pill.type = "button"; pill.className = "gst-p"; pill.addEventListener("click", function () { gate("see"); }); foot.insertBefore(pill, foot.lastElementChild); }
    var u = used(), t = u.notes + " of " + MAX.notes + " guest notes"; if (pill.textContent !== t) pill.textContent = t; pill.style.setProperty("--p", Math.min(100, Math.max(u.notes / MAX.notes, u.chars / MAX.chars) * 100) + "%");
  }
  window.HubGuest = { on: on, gate: gate, room: room, paint: paint, MAX: MAX,
    /* f() -> { notes, files, chars }, and the places people write in: typing and pasting stop at the limit, deleting never does */
    start: function (f, inside) {
      used = f; paint();
      document.addEventListener("beforeinput", function (e) { if (/^insert/.test(e.inputType) && inside(e.target) && on() && used().chars >= MAX.chars) { e.preventDefault(); gate("chars"); } }, true);
      document.addEventListener("paste", function (e) { if (!inside(e.target) || !on() || !e.clipboardData) return; if (used().chars + e.clipboardData.getData("text/plain").length > MAX.chars) { e.preventDefault(); e.stopPropagation(); gate("chars"); } }, true);
    } };
})();
