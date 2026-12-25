/* Equations in notes, moved by hand. Hold one and drag it: onto a line of text it goes in the line, between two lines it gets its own line,
   on a bullet it goes under that bullet. Point at one for its bar: in the line or on its own, indent, bullet, edit, delete. A click still edits it.
   After the bar or a drag it is picked: Tab and Shift+Tab indent, Backspace deletes, Enter edits. How far in it is: data-in (0 to 8), without it it stands in the middle.
   NoteEq.attach({ …base, lists, edit(m), caret(m) }) -> { menu(m), tab(m, back), refresh } */
(function () {
  "use strict";
  var IC = {
    grip: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></g>',
    flow: '<path d="M3.5 6h17M3.5 18h17M3.5 12h3.5M17 12h3.5"/><rect x="9.5" y="9.7" width="5" height="4.6" rx="1"/>', block: '<path d="M3.5 5h17M3.5 19h17"/><rect x="6" y="9" width="12" height="6" rx="1.2"/>',
    mid: '<path d="M3.5 5h17M7.5 12h9M3.5 19h17"/>', less: '<path d="M3.5 5h17M11 12h9.5M3.5 19h17M7 9l-3 3 3 3"/>', more: '<path d="M3.5 5h17M11 12h9.5M3.5 19h17M4 9l3 3-3 3"/>',
    dot: '<circle cx="5" cy="12" r="1.8" fill="currentColor"/><path d="M10 12h10.5"/>', edit: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.500 19z"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; };
  var MAX = 8;
  function attach(A) {
    var L = A.lists, hov = null, sel = null, shown = null, wait = 0, busy = false, bar = document.createElement("div"), line = document.createElement("div"); bar.className = "ni-b eq-b"; bar.hidden = true; line.className = "ni-d"; line.hidden = true; document.body.append(bar, line);
    var css = document.createElement("style"); css.textContent = ".ed .math[data-block]:not(:has(.tag,.sq)){width:fit-content;max-width:100%;margin-inline:auto}.ed li .math[data-block],.ed .math[data-in]{margin-inline:0!important}.ni-b button.on{background:color-mix(in srgb,var(--ink) 16%,transparent)}.ni-b button:disabled{opacity:.3}.ed .math.sel{outline:2px solid var(--acc);outline-offset:2px}.ed .math{touch-action:manipulation;-webkit-user-drag:none}.eq-g{position:fixed;z-index:130;pointer-events:none;opacity:.85;padding:4px 12px;border-radius:10px;background:var(--bg);color:var(--ink);box-shadow:0 12px 34px rgba(0,0,0,.4);max-width:360px;overflow:hidden;white-space:nowrap}.eq-g .katex-display{margin:0}"; document.head.appendChild(css);
    var valid = function (m) { return m && m.isConnected && A.ed().contains(m) && !m.classList.contains("smart-on") && !m.closest(".ai-sug"); }, block = function (m) { return m.hasAttribute("data-block"); }, depth = function (m) { return m.hasAttribute("data-in") ? +m.getAttribute("data-in") || 0 : -1; };
    function pick(m) { if (sel && sel !== m) { sel.classList.remove("sel"); } sel = m || null; if (m) m.classList.add("sel"); paint(); }
    /* picked by hand: the keys are for it from here, also when a panel beside the note had them */
    function take(m) { var r = document.createRange(), q = getSelection(); A.ed().focus({ preventScroll: true }); r.setStartAfter(m); r.collapse(true); q.removeAllRanges(); q.addRange(r); pick(m); }
    function draw(m) { HubMath.draw(m); HubMath.drawAll(A.ed(), true); }

    /* ---------- what can be done ---------- */
    function indent(m, d) {
      if (!block(m)) return; var n = depth(m);
      A.change(function () {
        if (d > 0) { if (n > 0 || !L.into(m)) m.setAttribute("data-in", Math.min(MAX, Math.max(n, 0) + 1)); else m.removeAttribute("data-in"); }
        else if (n > 0 && !(L.item(m) && n === 1)) m.setAttribute("data-in", n - 1); else if (n > 0) m.removeAttribute("data-in"); else if (L.item(m)) { if (L.out(m)) m.setAttribute("data-in", "0"); } else m.setAttribute("data-in", "0");
      });
    }
    function make(m, own) {
      A.change(function () { m.removeAttribute("data-in"); if (own) m.setAttribute("data-block", "1"); else m.removeAttribute("data-block"); var x = m.nextSibling; if (own && x && x.nodeType === 3) x.nodeValue = x.nodeValue.replace(/^[\s\u200b]+/, ""); draw(m); });
    }
    function remove(m) { A.change(function () { var p = m.parentNode, at = document.createTextNode("\u200b"); m.replaceWith(at); var b = at.parentNode; at.remove(); L.sweep(b); if (b.isConnected) { if (!b.firstChild) b.innerHTML = "<br>"; A.caret(b, false); } }); sel = hov = null; paint(); }
    var ACT = { flow: function (m) { make(m, false); }, block: function (m) { make(m, true); }, less: function (m) { indent(m, -1); }, more: function (m) { indent(m, 1); }, mid: function (m) { A.change(function () { if (m.hasAttribute("data-in")) m.removeAttribute("data-in"); else m.setAttribute("data-in", "0"); }); }, dot: function (m) { A.change(function () { if (L.own(m)) L.undot(m); else L.dot(m); }); }, edit: function (m) { pick(null); A.edit(m); }, trash: remove };
    function tools(m) {
      var li = L.item(m), b = block(m), n = depth(m);
      return [["flow", "In the line", !b], ["block", "On its own line", b], null].concat(b ? [["less", "Less indent", false, !li && n === 0], ["more", "More indent", false, n >= MAX]] : [], b && !li ? [["mid", "In the middle", n < 0]] : [], li ? [["dot", L.own(m) ? "Remove the bullet" : "Give it a bullet", L.own(m)]] : [], [b || li ? null : 0, ["edit", "Edit"], ["trash", "Delete"]]).filter(function (t) { return t !== 0; });
    }

    /* ---------- the bar ---------- */
    function paint() {
      var m = valid(sel) ? sel : valid(hov) ? hov : null; if (!m || busy || A.locked() || HubMath.isOpen()) { shown = null; bar.hidden = true; return; } shown = m;
      bar.innerHTML = '<button type="button" class="g" data-tip="Drag to move" aria-label="Move">' + svg("grip") + "</button>" + tools(m).map(function (t) { return t ? '<button type="button" data-q="' + t[0] + '" data-tip="' + t[1] + '" aria-label="' + t[1] + '"' + (t[2] ? ' class="on"' : "") + (t[3] ? " disabled" : "") + ">" + svg(t[0]) + "</button>" : "<i></i>"; }).join(""); bar.hidden = false; place();
    }
    function face(m) { return (block(m) && m.querySelector(".katex-html,.katex") || m).getBoundingClientRect(); }
    function place() {
      if (!shown) return; if (!valid(shown)) { hov = null; return paint(); } var r = face(shown), o = shown.getBoundingClientRect(), s = A.scroller.getBoundingClientRect(), off = o.bottom < s.top + 10 || o.top > s.bottom - 10; bar.style.visibility = off ? "hidden" : "";
      var x = Math.max(r.left, o.left), w = Math.min(r.right, o.right) - x; bar.style.left = Math.max(s.left + 6, Math.min(s.right - bar.offsetWidth - 6, x + w / 2 - bar.offsetWidth / 2)) + "px"; var up = o.top - 38; bar.style.top = (up < s.top + 4 ? o.bottom + 4 : up) + "px";
      if (block(shown) && o.right + 12 + bar.offsetWidth < s.right - 6) { bar.style.left = o.right + 12 + "px"; bar.style.top = Math.max(s.top + 4, o.top + o.height / 2 - 17) + "px"; } /* beside it, where nothing is covered */
    }
    addEventListener("scroll", function () { requestAnimationFrame(place); }, true); addEventListener("resize", place);
    /* it comes after a moment, so passing over a formula while reading shows nothing, and goes after one, so the way to the bar is open */
    document.addEventListener("pointermove", function (e) {
      if (busy || e.pointerType === "touch" || e.buttons) return; var t = e.target.closest ? e.target : e.target.parentElement, m = t && t.closest(".math"), on = bar.contains(t) ? hov : valid(m) ? m : null; if (on === hov) { if (on) { clearTimeout(wait); wait = 0; } else if (!hov) { clearTimeout(wait); wait = 0; } if (on !== shown && on && !wait) wait = setTimeout(function () { wait = 0; paint(); }, 160); return; }
      clearTimeout(wait); wait = setTimeout(function () { wait = 0; hov = on; paint(); }, on ? 160 : 280);
    });
    bar.addEventListener("mousedown", function (e) { e.preventDefault(); });
    bar.addEventListener("click", function (e) { var b = e.target.closest("[data-q]"), m = shown; if (!b || !m) return; ACT[b.dataset.q](m); if (b.dataset.q !== "edit" && m.isConnected) { take(m); m.scrollIntoView({ block: "nearest" }); } });
    document.addEventListener("pointerdown", function (e) { if (sel && !bar.contains(e.target) && !sel.contains(e.target)) { pick(null); } }, true);
    document.addEventListener("keydown", function (e) {
      if (!sel || !valid(sel) || A.locked() || document.querySelector("dialog[open]") || HubMath.isOpen() || (e.target !== document.body && !A.ed().contains(e.target)) || e.isComposing) return; var m = sel, k = e.key;
      if (e.metaKey || e.ctrlKey || e.altKey || k === "Shift" || k === "Meta" || k === "Control" || k === "Alt") return;
      if (k === "Tab" && block(m)) { indent(m, e.shiftKey ? -1 : 1); pick(m); } else if (k === "Backspace" || k === "Delete") remove(m); else if (k === "Enter") ACT.edit(m); else if (k === "Escape") pick(null); else { pick(null); return; }
      e.preventDefault(); e.stopPropagation();
    }, true);

    /* ---------- drag ---------- */
    function start(e, m) {
      if (e.button || A.locked() || HubMath.isOpen()) return; var x0 = e.clientX, y0 = e.clientY, on = false, ghost, spot = null, t = 0, sp = 0;
      var go = function () { on = busy = true; pick(null); hov = null; paint(); var s = getSelection(); if (s) s.removeAllRanges(); ghost = document.createElement("div"); ghost.className = "eq-g"; ghost.style.fontSize = getComputedStyle(m).fontSize; ghost.innerHTML = m.innerHTML; document.body.appendChild(ghost); m.classList.add("ni-out"); document.body.classList.add("ni-move"); };
      var mv = function (ev) {
        if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; go(); } ev.preventDefault(); ghost.style.left = ev.clientX + 14 + "px"; ghost.style.top = ev.clientY + 14 + "px"; spot = find(ev.clientX, ev.clientY, m); line.hidden = !spot; if (spot) line.style.cssText = "left:" + spot.r[0] + "px;top:" + spot.r[1] + "px;width:" + spot.r[2] + "px;height:" + spot.r[3] + "px";
        var s = A.scroller.getBoundingClientRect(); sp = ev.clientY < s.top + 50 ? -12 : ev.clientY > s.bottom - 50 ? 12 : 0; if (sp && !t) t = setInterval(function () { if (sp) A.scroller.scrollTop += sp; }, 16);
      };
      var end = function (ev) {
        ["pointermove", "pointerup", "pointercancel"].forEach(function (n) { document.removeEventListener(n, n === "pointermove" ? mv : end, true); }); document.removeEventListener("keydown", esc, true); clearInterval(t); if (!on) return;
        busy = false; ghost.remove(); line.hidden = true; m.classList.remove("ni-out"); document.body.classList.remove("ni-move"); if (ev && ev.type === "pointerup" && spot) A.change(function () { drop(m, spot); }); take(m);
        var eat = function (c) { c.stopPropagation(); c.preventDefault(); }; addEventListener("click", eat, true); setTimeout(function () { removeEventListener("click", eat, true); }, 0);
      };
      var esc = function (k) { if (k.key === "Escape") { spot = null; end(); k.preventDefault(); k.stopPropagation(); } };
      document.addEventListener("pointermove", mv, true); document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true); document.addEventListener("keydown", esc, true);
    }
    A.scroller.addEventListener("pointerdown", function (e) { var m = e.target.closest && e.target.closest(".math"); if (m && valid(m) && e.pointerType !== "touch") { if (!e.button && !e.shiftKey) e.preventDefault(); start(e, m); } }, true);
    A.scroller.addEventListener("mousedown", function (e) { var m = e.target.closest && e.target.closest(".math"); if (m && valid(m) && !e.button && !e.shiftKey) e.preventDefault(); }, true); /* no text selection while it is held */
    bar.addEventListener("pointerdown", function (e) { if (e.target.closest(".g") && shown) { e.preventDefault(); start(e, shown); } });

    /* where it would land: { how: in | li | above | below, at, r } */
    function find(x, y, me) {
      var ed = A.ed(), t = document.elementFromPoint(x, y), E = ed.getBoundingClientRect(); if (!t || me.contains(t) || (!ed.contains(t) && (x < E.left - 60 || x > E.right + 60 || !A.scroller.contains(t)))) return null;
      var c = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null, n = c && c.startContainer; if (!c && document.caretPositionFromPoint) { var cp = document.caretPositionFromPoint(x, y); if (cp) { n = cp.offsetNode; c = document.createRange(); c.setStart(n, cp.offset); } }
      if (n && n.nodeType === 3 && ed.contains(n) && n.nodeValue.replace(/[\u200b\s]/g, "") && !n.parentNode.closest(".math,.emb,.pics,pre,code,.ai-sug")) { /* on the words themselves */
        var o = c.startOffset, q = document.createRange(); q.setStart(n, Math.max(0, o - 1)); q.setEnd(n, Math.min(n.length, o + 1)); var R = [].filter.call(q.getClientRects(), function (k) { return y > k.top + k.height * 0.12 && y < k.bottom - k.height * 0.12 && x > k.left - 14 && x < k.right + 40; })[0];
        if (R) { q.setStart(n, o); q.collapse(true); var cr = q.getClientRects()[0] || R; return { how: "in", node: n, off: o, r: [cr.left - 1, cr.top - 1, 3, cr.height + 2] }; }
      }
      var li = t.closest("li"); if (li && ed.contains(li) && !li.closest(".callout,td,th")) { var B = li.getBoundingClientRect(), s = L.sub(li); if (x > B.left) return li.contains(me) && L.own(me) && L.item(me) === li ? null : { how: "li", at: li, r: [B.left, (s ? s.getBoundingClientRect().top : B.bottom) - 2, B.width, 4] }; }
      var b = null; for (var p = t; p && p !== ed && ed.contains(p); p = p.parentNode) if (p.parentNode === ed || (p.parentNode.matches && p.parentNode.matches(".cols,.callout"))) { b = p; break; }
      if (!b) b = [].filter.call(ed.children, function (k) { return k.getBoundingClientRect().top < y; }).pop() || ed.firstElementChild; if (!b) return null;
      var r = b.getBoundingClientRect(), up = y < r.top + r.height / 2; return { how: up ? "above" : "below", at: b, r: [r.left, (up ? r.top : r.bottom) - 2, r.width, 4] };
    }
    function drop(m, s) {
      var mark = document.createComment(""), from = m.parentNode; if (s.how !== "in" && s.at === from && L.hollow(from, m)) return;
      if (s.how === "in") { var rg = document.createRange(); rg.setStart(s.node, Math.min(s.off, s.node.length)); rg.insertNode(mark); }
      else if (s.how === "li") { var sb = L.sub(s.at); if (sb) sb.before(mark); else s.at.appendChild(mark); }
      else if (s.how === "above") s.at.before(mark); else s.at.after(mark);
      m.remove(); m.removeAttribute("data-in"); from.normalize(); [].forEach.call(from.childNodes, function (n) { if (n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/\u200b/g, "").replace(/ {2,}/g, " "); });
      if (s.how === "in") { m.removeAttribute("data-block"); mark.replaceWith(m); } else { m.setAttribute("data-block", "1"); if (s.how === "li") mark.replaceWith(m); else { var p = document.createElement("p"); p.appendChild(m); mark.replaceWith(p); } }
      if (!from.contains(m)) L.sweep(from); draw(m);
    }
    return {
      menu: function (m) { return tools(m).filter(function (t) { return t && !t[3] && !(t[2] && t[0] !== "dot") && t[0] !== "edit" && t[0] !== "trash"; }).map(function (t) { return [{ flow: "text", block: "alignC", mid: "alignC", less: "outdent", more: "indent", dot: "ul" }[t[0]], t[1], function () { ACT[t[0]](m); }]; }); },
      tab: function (m, back) { indent(m, back ? -1 : 1); }, refresh: function () { if (sel && !valid(sel)) sel = null; hov = null; paint(); }
    };
  }
  window.NoteEq = { attach: attach };
})();
