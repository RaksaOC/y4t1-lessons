/* Tooltips, the same on every page. A control's title or data-tip shows as a small label under it, and a control that is only an icon shows its
   aria-label, so there is always a name to see. "Bold (⌘B)" shows "Bold" with ⌘B as a key; data-key gives the key on its own.
   With a mouse it takes a moment (the next one comes at once), with the keyboard it shows on focus. Works inside dialogs and shadow roots.
   HubTips.hide() takes it away. */
(function () {
  "use strict";
  if (window.HubTips) return;
  var ICON = "button,a[href],summary,[role=button],[role=radio],[role=switch],[role=tab]", KEY = /\u2318|\u21e7|\u2325|Ctrl|Shift|Alt|Tab|Esc|Enter|^[A-Z0-9/\\.]$/;
  var box = null, on = null, timer = 0, warm = 0;

  function css() {
    var text = ".hub-tip{position:fixed;inset:auto;margin:0;border:0;overflow:visible;z-index:2147483000;pointer-events:none;box-sizing:border-box;width:max-content;max-width:min(260px,94vw);padding:6px 10px;border-radius:7px;background:var(--ink,#16171a);color:var(--bg,#fff);font:12px/1.35 var(--f-body,system-ui,sans-serif);letter-spacing:normal;text-transform:none;text-align:left;box-shadow:0 6px 18px rgba(0,0,0,.25)}" +
      ".hub-tip:popover-open,.hub-tip.on{display:flex;align-items:center;gap:10px}.hub-tip b{font-weight:700;min-width:0;overflow-wrap:anywhere}.hub-tip kbd{flex:none;padding:1px 5px;border:0;border-radius:4px;background:color-mix(in srgb,var(--bg,#fff) 20%,transparent);color:inherit;font:600 11px/1.4 inherit;font-family:inherit}" +
      "@media (prefers-reduced-motion:no-preference){.hub-tip{animation:hub-tip .12s ease-out}@keyframes hub-tip{from{opacity:0;transform:translateY(3px)}}}@media print{.hub-tip{display:none!important}}";
    try { var s = new CSSStyleSheet(); s.replaceSync(text); document.adoptedStyleSheets = document.adoptedStyleSheets.concat(s); } catch (e) { var t = document.createElement("style"); t.textContent = text; document.head.appendChild(t); }
  }
  /* what a control says: its own words, or its name when all there is to see is an icon */
  function says(e) {
    if (e.hasAttribute("title")) {
      var t = e.getAttribute("title"); e.removeAttribute("title"); if (t) e.setAttribute("data-tip", t);
      if (t && !e.hasAttribute("aria-label") && !e.textContent.trim()) e.setAttribute("aria-label", t.replace(/\s*\([^()]*\)\s*$/, ""));
    }
    var own = e.getAttribute("data-tip"); if (own) return own;
    return e.matches(ICON) && e.hasAttribute("aria-label") && (e.innerText || "").trim().length < 3 ? e.getAttribute("aria-label") : "";
  }
  function find(ev) {
    var path = ev.composedPath ? ev.composedPath() : [ev.target], i, e;
    for (i = 0; i < path.length && i < 14; i++) {
      e = path[i]; if (!e || e.nodeType !== 1) continue; if (e.tagName === "BODY" || e.tagName === "DIALOG") return null;
      if (!e.matches("[title],[data-tip]," + ICON)) continue; if (e.matches("iframe")) return null;
      if ((e.closest(".ed") && !e.closest(".cv")) || e.closest(".ann-ui,mark.ann-hl")) return null; /* nothing inside the note itself; a lesson's drawing tools have their own */
      if (says(e)) return e; if (e.matches(ICON)) return null;
    }
    return null;
  }
  function hide() { clearTimeout(timer); on = null; if (!box || !box._on) return; box._on = false; warm = Date.now(); box.classList.remove("on"); if (box.hidePopover) try { box.hidePopover(); } catch (e) { /* not on the page */ } else box.hidden = true; }
  function show(e) {
    var text = says(e), key = e.getAttribute("data-key") || (e.closest(".cv") && e.getAttribute("data-k")) || "", m = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(text);
    if (!text || !e.isConnected || e.disabled || e.getAttribute("aria-expanded") === "true") return;
    if (!key && m && KEY.test(m[2])) { text = m[1]; key = m[2]; }
    if (!box) { css(); box = document.createElement("div"); box.className = "hub-tip"; box.setAttribute("role", "tooltip"); if (box.showPopover) box.popover = "manual"; }
    if (!box.isConnected) document.body.appendChild(box);
    var b = document.createElement("b"), k = document.createElement("kbd"); b.textContent = text; k.textContent = key; box.replaceChildren(b); if (key) box.appendChild(k);
    if (box.showPopover) { if (!box.matches(":popover-open")) box.showPopover(); } else { box.hidden = false; box.classList.add("on"); }
    box._on = true; on = e;
    var r = e.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
    if (y + h > innerHeight - 6) y = r.top - h - 8;
    if (e.closest(".cv-rail") && r.right + w + 16 < innerWidth) { x = r.right + 10; y = r.top + r.height / 2 - h / 2; } /* canvas tools: beside the button */
    box.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + "px"; box.style.top = Math.max(6, y) + "px";
  }
  document.addEventListener("pointerover", function (ev) {
    if (ev.pointerType && ev.pointerType !== "mouse") return; var e = find(ev); if (e === on) return;
    hide(); if (!e) return; on = e; timer = setTimeout(function () { if (on === e) show(e); }, Date.now() - warm < 400 ? 0 : 450);
  });
  document.addEventListener("pointerout", function (ev) { if (!ev.relatedTarget) hide(); });
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("keydown", function (ev) { if (ev.key !== "Tab" && ev.key !== "Shift") hide(); }, true);
  addEventListener("scroll", hide, { capture: true, passive: true }); addEventListener("blur", hide);
  document.addEventListener("focusin", function (ev) { var e = find(ev), seen = false; if (!e) return; try { seen = ev.composedPath()[0].matches(":focus-visible"); } catch (x) { /* old browser */ } if (seen) { hide(); show(e); } });
  document.addEventListener("focusout", hide);
  window.HubTips = { hide: hide };
})();
