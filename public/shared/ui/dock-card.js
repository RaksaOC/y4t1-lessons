/* The card tools open in, at the bottom middle of the page (like the music player). HubDock.card(title, build, onClose) -> { el, body, close, place }.
   One at a time; a click outside, Esc or the X closes it. HubDock.pill(el, key) makes el a small floating pill (like the focus timer's) that can be dragged and stays
   where it was put (localStorage "sync:pill-<key>"); it returns the function that places it again. HubDock.area() is the part of the page being read: between the list, split view and a docked AI panel. */
(function () {
  "use strict";
  var now = null;
  function css() {
    if (document.getElementById("hd-css")) return; var s = document.createElement("style"); s.id = "hd-css";
    s.textContent = ".hdk{--acc:var(--hi,var(--ink));--on-acc:var(--on-hi,var(--bg));--ln:var(--nb,var(--line,rgba(128,128,128,.35)));position:fixed;z-index:95;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;border-radius:20px;background:var(--bg);color:var(--ink);border:1px solid var(--ln);box-shadow:0 18px 56px rgba(0,0,0,.4);font:14px/1.4 var(--f-body,system-ui);animation:hd-in .18s ease-out}@keyframes hd-in{from{opacity:0;transform:translateY(14px)}}.hdk *{box-sizing:border-box}.hd-h{display:flex;align-items:center;gap:8px;padding:12px 10px 8px 18px}.hd-h b{flex:1;font-size:15px}.hd-b{overflow-y:auto;overscroll-behavior:contain;padding:4px 14px 16px;min-height:0}" +
      ".hdk button{font:650 13px var(--f-body,system-ui);color:inherit;border:0;background:none;cursor:pointer;padding:0}.hdk button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}.hdk .hd-i{width:34px;height:34px;display:grid;place-items:center;border-radius:10px;flex:none}.hdk .hd-i:hover{background:var(--surface-2)}.hd-i svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.hdk .hd-btn{height:38px;padding:0 16px;border-radius:99px;background:var(--surface-2);display:inline-flex;align-items:center;justify-content:center;gap:8px}.hdk .hd-btn.pri{background:var(--acc);color:var(--on-acc)}.hdk .hd-btn:hover{filter:brightness(1.1)}" +
      ".hd-r{display:flex;align-items:center;gap:12px;margin-top:14px;flex-wrap:wrap}.hd-r>label{color:var(--muted);font-size:13px;min-width:74px}.hdk input[type=range]{accent-color:var(--acc);flex:1;min-width:90px;margin:0}.hd-sw{display:inline-flex;align-items:center;gap:10px;cursor:pointer;font-weight:600;font-size:13.5px}.hd-sw input{appearance:none;-webkit-appearance:none;width:38px;height:23px;border-radius:99px;background:color-mix(in srgb,var(--ink) 22%,transparent);position:relative;margin:0;cursor:pointer;transition:background .15s;flex:none}.hd-sw input::after{content:\"\";position:absolute;left:3px;top:3px;width:17px;height:17px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.35)}.hd-sw input:checked{background:var(--acc)}.hd-sw input:checked::after{transform:translateX(15px)}.hd-pill{position:fixed;z-index:57;box-sizing:border-box;display:flex;align-items:center;gap:2px;height:38px;padding:0 5px;border-radius:99px;background:var(--bg);color:var(--ink);border:1px solid var(--nb,var(--line,rgba(128,128,128,.35)));box-shadow:0 8px 26px rgba(0,0,0,.24);font:700 13.5px var(--f-body,system-ui);user-select:none;-webkit-user-select:none;touch-action:none;cursor:grab}.hd-pill:active{cursor:grabbing}.hd-pill[hidden]{display:none}.hd-pill button{all:unset;box-sizing:border-box;cursor:var(--cur-p,pointer);display:flex;align-items:center;gap:8px;height:28px;min-width:28px;justify-content:center;border-radius:99px}.hd-pill button:hover{background:var(--surface-2)}.hd-pill button:focus-visible{outline:2px solid var(--hi,var(--ink));outline-offset:1px}.hd-pill svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}@media print{.hdk,.hd-pill{display:none!important}}@media (prefers-reduced-motion:reduce){.hdk{animation:none}}";
    document.head.prepend(s); /* first, so each tool can restyle its own buttons */
  }
  function area() {
    var m = document.getElementById("main"), r = m && m.getBoundingClientRect(), f = document.querySelector(".foot"), q = f && f.getBoundingClientRect(), ok = r && r.width > 200;
    return { l: ok ? r.left : 0, r: ok ? r.right : innerWidth, t: ok ? r.top : 0, b: q && q.height ? innerHeight - q.top : 0 };
  }
  function card(title, build, onClose, width) {
    css(); var again = now && now.title === title; if (now) now.close(); if (again) return null;
    var el = document.createElement("div"); el.className = "hdk"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title);
    el.innerHTML = '<div class="hd-h"><b></b><button type="button" class="hd-i" data-hd="x" aria-label="Close" title="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="hd-b"></div>'; el.querySelector("b").textContent = title; document.body.appendChild(el);
    var me = { el: el, body: el.querySelector(".hd-b"), title: title, place: place, close: close }; now = me;
    function place() { var a = area(), w = Math.min(width || 640, a.r - a.l - 16); el.style.width = w + "px"; el.style.left = a.l + (a.r - a.l - w) / 2 + "px"; el.style.bottom = a.b + 10 + "px"; el.style.maxHeight = Math.min(640, innerHeight - a.b - 24) + "px"; }
    function out(e) { if (!el.contains(e.target) && !(e.target.closest && e.target.closest(".pet"))) close(); }
    function key(e) { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); } }
    function close() { if (now === me) now = null; el.remove(); document.removeEventListener("pointerdown", out, true); document.removeEventListener("keydown", key, true); removeEventListener("resize", place); if (onClose) onClose(); }
    el.addEventListener("keydown", function (e) { if (e.key !== "Escape") e.stopPropagation(); }); el.querySelector("[data-hd=x]").addEventListener("click", close);
    document.addEventListener("pointerdown", out, true); document.addEventListener("keydown", key, true); addEventListener("resize", place);
    build(me.body, me); place(); return me;
  }
  function pill(el, key) {
    css(); el.classList.add("hd-pill"); document.body.appendChild(el); var K = "sync:pill-" + key, pos = null, moved = 0; try { pos = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    function place() {
      if (el.hidden) return; var a = area(), r = el.getBoundingClientRect(), x, y; if (pos) { x = pos[0] * innerWidth; y = pos[1] * innerHeight; }
      else { x = a.r - r.width - 18; y = innerHeight - a.b - r.height - 14; [".fz:not([hidden])", ".hm:not([hidden])"].forEach(function (q) { var o = document.querySelector(q), b = o && o.getBoundingClientRect(); if (b && b.width && x < b.right + 6 && x + r.width > b.left - 6 && y < b.bottom + 6 && y + r.height > b.top - 6) y = b.top - r.height - 10; }); }
      el.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x)) + "px"; el.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, y)) + "px";
    }
    el.addEventListener("pointerdown", function (e) {
      if (e.button) return; var r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, on = false, mv = function (ev) { if (!on && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return; on = true; pos = [(ev.clientX - dx) / innerWidth, (ev.clientY - dy) / innerHeight]; place(); };
      var up = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (on) { moved = Date.now(); try { localStorage.setItem(K, JSON.stringify(pos)); } catch (x) {} } }; addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    });
    el.addEventListener("click", function (e) { if (Date.now() - moved < 250) { e.stopPropagation(); e.preventDefault(); } }, true); /* the click that ends a drag */
    addEventListener("resize", place); return place;
  }
  window.HubDock = { card: card, area: area, pill: pill };
})();
