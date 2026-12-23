/* Resizes a floating panel from any edge or corner: HubResize(panel, { on: function () { is it floating }, min: [w, h], change(box), done() }) */
(function () {
  "use strict";
  window.HubResize = function (p, o) {
    if (!document.getElementById("hr-css")) { var s = document.createElement("style"); s.id = "hr-css"; s.textContent = ".hr{position:absolute;z-index:20;touch-action:none;display:none}.hr-on>.hr{display:block}.hr.n,.hr.s{left:14px;right:14px;height:8px;cursor:ns-resize}.hr.e,.hr.w{top:14px;bottom:14px;width:8px;cursor:ew-resize}.hr.n{top:0}.hr.s{bottom:0}.hr.e{right:0}.hr.w{left:0}.hr.ne,.hr.nw,.hr.se,.hr.sw{width:18px;height:18px}.hr.nw{left:0;top:0;cursor:nwse-resize}.hr.se{right:0;bottom:0;cursor:nwse-resize}.hr.ne{right:0;top:0;cursor:nesw-resize}.hr.sw{left:0;bottom:0;cursor:nesw-resize}.hr.se::after{content:\"\";position:absolute;right:5px;bottom:5px;width:7px;height:7px;border-right:2px solid var(--muted,#888);border-bottom:2px solid var(--muted,#888);border-bottom-right-radius:4px;opacity:.6}@media (max-width:760px){.hr{display:none!important}}"; document.head.appendChild(s); }
    ["n", "e", "s", "w", "nw", "ne", "sw", "se"].forEach(function (k) {
      var h = document.createElement("div"); h.className = "hr " + k; h.setAttribute("aria-hidden", "true"); p.appendChild(h);
      h.addEventListener("pointerdown", function (e) {
        if (e.button || !o.on()) return; e.preventDefault(); e.stopPropagation(); var r = p.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, m = o.min || [300, 280]; h.setPointerCapture(e.pointerId); document.body.style.userSelect = "none";
        var mv = function (ev) { var dx = ev.clientX - x0, dy = ev.clientY - y0, l = r.left, t = r.top, R = r.right, b = r.bottom; if (/w/.test(k)) l = Math.max(4, Math.min(R - m[0], l + dx)); if (/e/.test(k)) R = Math.min(innerWidth - 4, Math.max(l + m[0], R + dx)); if (/n/.test(k)) t = Math.max(4, Math.min(b - m[1], t + dy)); if (/s/.test(k)) b = Math.min(innerHeight - 4, Math.max(t + m[1], b + dy)); o.change({ x: l, y: t, w: R - l, h: b - t }); };
        var up = function () { h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); document.body.style.userSelect = ""; o.done(); }; h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
      });
    });
    var sync = function () { p.classList.toggle("hr-on", !!o.on()); }; sync(); return sync;
  };
})();
