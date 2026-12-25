/* Small windows and menus, our own select box, and links */
NotesApp.part(function (App) {
  "use strict";
  /* from the files before this one */
  var $ = App.$, $$ = App.$$, HL_COLORS = App.HL_COLORS, TEXT_COLORS = App.TEXT_COLORS, closestIn = App.closestIn, colorSel = App.colorSel, el = App.el,
      esc = App.esc, exec = App.exec, hideTip = App.hideTip, ic = App.ic, insertHTML = App.insertHTML, insertTable = App.insertTable, nodeEl = App.nodeEl,
      onEdit = App.onEdit, rangeIn = App.rangeIn, scroller = App.scroller, sel = App.sel;
  /* for the other files */
  App.Dropdown = Dropdown; App.closePops = closePops; App.isOpenFor = isOpenFor; App.linkPeek = linkPeek; App.menuAt = menuAt; App.openLink = openLink;
  App.popAt = popAt; App.rangeRect = rangeRect; App.swatchMenu = swatchMenu; App.tableMenu = tableMenu; App.toggleOff = toggleOff;

  App.pops = [];
  function dropPop(p) { p.remove(); if (p._onClose) { var f = p._onClose; p._onClose = null; f(); } if (p._anchor && p._anchor.setAttribute) p._anchor.setAttribute("aria-expanded", "false"); }
  function closePops(except) { App.pops = App.pops.filter(function (p) { if (p === except) return true; dropPop(p); return false; }); }
  /* a second click on the button that opened a menu closes it */
  function toggleOff(anchor) {
    var p = App.pops.filter(function (x) { return x._anchor === anchor; })[0];
    if (!p) return false;
    dropPop(p); App.pops = App.pops.filter(function (x) { return x !== p; });
    return true;
  }
  function isOpenFor(anchor) { return App.pops.some(function (x) { return x._anchor === anchor; }); }
  /* clicking the button that opened a menu again closes it, everywhere (not only where the button asked for it) */
  var justShut = null, justShutAt = 0;
  function popAt(anchor, node, opt) {
    opt = opt || {};
    var ev = window.event;
    if (anchor && anchor.nodeType === 1 && ev && /^(click|pointerup|mouseup)$/.test(ev.type) && ev.target && anchor.contains(ev.target) &&
        (isOpenFor(anchor) || (justShut === anchor && Date.now() - justShutAt < 600))) {
      toggleOff(anchor); justShut = null;
      var dummy = el("div", "pop " + (opt.cls || "")); dummy.appendChild(node); return dummy;
    }
    closePops(opt.keep);
    hideTip();
    var p = el("div", "pop " + (opt.cls || "")); p.appendChild(node);
    if (anchor && anchor.nodeType === 1) p._anchor = anchor;
    (anchor && anchor.closest && anchor.closest("dialog[open]") || document.body).appendChild(p); App.pops.push(p); /* a dialog covers the page, so its menus go inside it */
    var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
    var w = p.offsetWidth, h = p.offsetHeight, x = opt.right ? r.right - w : r.left, y = r.bottom + 6;
    if (opt.above || y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    p.style.left = x + "px"; p.style.top = y + "px";
    if (anchor.setAttribute) anchor.setAttribute("aria-expanded", "true");
    return p;
  }
  function menuAt(anchor, items, opt) {
    if (toggleOff(anchor)) return null;
    var m = el("div", "menu"); m.setAttribute("role", "menu");
    items.forEach(function (it) {
      if (!it) { m.appendChild(el("div", "msep")); return; }
      if (typeof it === "string") { m.appendChild(el("div", "mh", esc(it))); return; }
      if (it.colors) { /* a row of colours */
        var row = el("div", "msw"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Colour"); it.colors.forEach(function (c) { var s = el("button", "mi"); s.type = "button"; s.style.setProperty("--c", c[0]); s.setAttribute("role", "menuitemradio"); s.setAttribute("aria-label", c[1]); s.setAttribute("aria-checked", String(c[0] === it.now)); s.addEventListener("click", function () { closePops(); it.pick(c[0]); }); row.appendChild(s); }); m.appendChild(row); return;
      }
      var tog = typeof it[4] === "boolean";
      var b = el("button", "mi" + (tog ? " mi-tog" : ""), (it[0] ? ic(it[0]) : "") + "<span>" + esc(it[1]) + "</span>" + (it[3] ? '<span class="k">' + esc(it[3]) + "</span>" : "") + (tog ? '<span class="sw" aria-hidden="true"></span>' : ""));
      b.type = "button"; b.setAttribute("role", tog ? "menuitemcheckbox" : "menuitem");
      if (tog) b.setAttribute("aria-checked", it[4] ? "true" : "false");
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () { if (tog) { var v = it[2](); b.setAttribute("aria-checked", v ? "true" : "false"); return; } closePops(); it[2](); });
      m.appendChild(b);
    });
    var p = popAt(anchor, m, opt);
    m.addEventListener("keydown", function (e) {
      var its = $$(".mi", m), i = its.indexOf(document.activeElement);
      if (/^Arrow/.test(e.key)) { e.preventDefault(); its[(i + (/Down|Right/.test(e.key) ? 1 : -1) + its.length) % its.length].focus(); }
      if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); toggleOff(anchor); if (anchor.focus) anchor.focus(); }
    });
    var f = m.querySelector(".mi"); if (f && opt && opt.focus) f.focus();
    return p;
  }
  /* ================================================================ dropdown: the app's own select
     o: { items: [{ v, l, g (group), c (colour dot), icon, hint, k (shortcut), html, short, img, cls, run() (does something instead of being chosen) }], value, onChange(v),
          label, tip, hint, cls, keepSel (keep the editor's selection, for the toolbar), right, keep } */
  function Dropdown(o) {
    var b = el("button", "dd " + (o.cls || "")); b.type = "button";
    b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false");
    if (o.tip) b.setAttribute("data-tip", o.tip);
    if (o.hint) b.setAttribute("data-hint", o.hint);
    var api = { el: b, value: o.value, items: o.items }, saved = null, nav = null;
    var find = function (v) { for (var i = 0; i < api.items.length; i++) if (api.items[i].v === v) return api.items[i]; return null; };
    function paint() {
      var it = find(api.value);
      b.innerHTML = (it && it.c ? '<i class="dd-dot" style="background:' + it.c + '"></i>' : "") + (o.icon ? ic(o.icon, ' class="dd-ic"') : it && it.icon ? ic(it.icon, ' class="dd-ic"') : "") +
        '<span class="dd-l">' + esc(it ? (it.short || it.l) : "") + "</span>" + ic("down", ' class="dd-car"');
      b.setAttribute("aria-label", o.label + ": " + (it ? it.l : "none"));
    }
    api.set = function (v) { if (api.value !== v) { api.value = v; paint(); } };
    function choose(v) {
      api.chose = true;
      toggleOff(b);
      if (saved) { App.ed.focus(); sel().removeAllRanges(); sel().addRange(saved); saved = null; }
      var pick = find(v); if (pick && pick.run) return pick.run();
      var changed = v !== api.value; api.value = v; paint();
      if (changed || o.always) o.onChange(v);
      if (!o.keepSel) b.focus();
    }
    function open(kb) {
      if (toggleOff(b)) return;
      saved = o.keepSel && rangeIn() ? rangeIn().cloneRange() : null;
      api.chose = false; if (o.onOpen) o.onOpen();
      var list = el("div", "menu dd-list"), opts = [], g = null; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", o.label);
      api.items.forEach(function (it) {
        if (it.g != null && it.g !== g) { g = it.g; if (g) list.appendChild(el("div", "mh", esc(g))); }
        var on = it.v === api.value;
        var x = el("button", "mi dd-opt" + (on ? " on" : "") + (it.cls ? " " + it.cls : ""), (it.img ? '<img src="' + it.img + '" alt="">' : "") + (it.c ? '<i class="dd-dot" style="background:' + it.c + '"></i>' : "") + (it.icon ? ic(it.icon) : "") +
          '<span class="dd-ol">' + (it.html || esc(it.l)) + (it.hint ? "<small>" + esc(it.hint) + "</small>" : "") + "</span>" + (it.k ? '<span class="k">' + esc(it.k) + "</span>" : "") + '<span class="dd-ck">' + ic("tick") + "</span>");
        x.type = "button"; x.tabIndex = -1; x.setAttribute("role", "option"); x.setAttribute("aria-selected", on ? "true" : "false");
        x.addEventListener("mousedown", function (e) { e.preventDefault(); });
        x.addEventListener("click", function () { choose(it.v); });
        x.addEventListener("mousemove", function () { act(opts.indexOf(x), false); });
        opts.push(x); list.appendChild(x);
      });
      if (o.filter) { /* a search box on top of a long list */
        var fq = el("input", "dd-q ta-plain"); fq.type = "search"; fq.placeholder = o.filter; fq.setAttribute("aria-label", o.filter); fq.autocomplete = "off"; list.insertBefore(fq, list.firstChild);
        fq.addEventListener("input", function () {
          var q = fq.value.trim().toLowerCase(), first = -1; opts.forEach(function (x, j) { var it = api.items[j], hit = (it.l + " " + (it.g || "")).toLowerCase().indexOf(q) >= 0; x.hidden = !hit; if (hit && first < 0) first = j; });
          $$(".mh", list).forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && !n.classList.contains("mh")) { if (!n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
          if (first >= 0) act(first, "init");
        });
      }
      var p = popAt(b, list, { right: o.right, keep: o.keep }); p.dataset.dd = 1; if (o.onList) o.onList(list);
      p._onClose = function () { if (o.onClose) o.onClose(api.chose); };
      list.style.minWidth = b.offsetWidth + "px";
      if (o.right) { var rr = b.getBoundingClientRect(); p.style.left = Math.max(8, rr.right - p.offsetWidth) + "px"; }
      var idx = 0;
      function act(i, focus) { idx = (i + opts.length) % opts.length; if (o.onHover && focus !== "init") o.onHover(api.items[idx].v); opts.forEach(function (x, j) { x.classList.toggle("act", j === idx); }); if (focus !== false) { opts[idx].scrollIntoView({ block: "nearest" }); if (kb && !(o.filter && document.activeElement === fq)) opts[idx].focus({ preventScroll: true }); } }
      act(Math.max(0, api.items.indexOf(find(api.value))), "init");
      var typed = "", typedT = 0;
      nav = function (e) {
        var k = e.key, inQ = e.target.classList && e.target.classList.contains("dd-q"), go = function (d) { var n = idx; do { n = (n + d + opts.length) % opts.length; } while (opts[n].hidden && n !== idx); act(n, inQ ? "init" : undefined); };
        if (inQ && k !== "ArrowDown" && k !== "ArrowUp" && k !== "Enter" && k !== "Escape" && k !== "Tab") { e.stopPropagation(); return; }
        if (k === "ArrowDown") { e.preventDefault(); go(1); }
        else if (k === "ArrowUp") { e.preventDefault(); go(-1); }
        else if (k === "Home") { e.preventDefault(); act(0); }
        else if (k === "End") { e.preventDefault(); act(opts.length - 1); }
        else if (k === "Enter" || k === " ") { e.preventDefault(); choose(api.items[idx].v); }
        else if (k === "Escape" || k === "Tab") { e.preventDefault(); toggleOff(b); if (!o.keepSel) b.focus(); else if (saved) { App.ed.focus(); sel().removeAllRanges(); sel().addRange(saved); } }
        else if (k.length === 1 && /\S/.test(k)) {
          clearTimeout(typedT); typed += k.toLowerCase(); typedT = setTimeout(function () { typed = ""; }, 700);
          for (var n = 1; n <= opts.length; n++) { var j = (idx + (typed.length > 1 ? 0 : n)) % opts.length; if (api.items[j].l.toLowerCase().indexOf(typed) === 0) { act(j); break; } }
        } else return;
        e.stopPropagation();
      };
      list.addEventListener("keydown", nav);
    }
    b.addEventListener("mousedown", function (e) { if (o.keepSel) e.preventDefault(); });
    b.addEventListener("click", function (e) { open(e.detail === 0); });
    b.addEventListener("keydown", function (e) {
      if (isOpenFor(b) && nav) return nav(e);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(true); }
    });
    paint();
    return api;
  }
  function swatchMenu(anchor, kind, keepPop) {
    if (toggleOff(anchor)) return;
    var list = kind === "color" ? TEXT_COLORS : HL_COLORS, g = el("div", "sw-grid");
    var saved = rangeIn() && rangeIn().cloneRange();
    list.forEach(function (c) {
      var b = el("button", "sw-b"); b.type = "button"; b.title = c[1]; b.setAttribute("aria-label", c[1]);
      if (kind === "color") { b.style.color = c[0] || "var(--ink)"; b.textContent = "A"; }
      else { b.style.background = c[0] || "var(--bg)"; if (!c[0]) b.textContent = "∅"; }
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () {
        closePops(); if (saved) { sel().removeAllRanges(); sel().addRange(saved); }
        colorSel(kind === "color" ? "color" : "bg", c[0]);
        if (kind === "hl" && c[0]) { var s = $("#sw-hl"); if (s) s.style.background = c[0]; }
      });
      g.appendChild(b);
    });
    popAt(anchor, g, { keep: keepPop });
  }
  function tableMenu(anchor) {
    if (toggleOff(anchor)) return;
    var wrap = el("div", ""), grid = el("div", ""), lab = el("div", "mh", "Insert table");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(8,18px);gap:3px;padding:6px 10px 10px";
    var cells = [];
    for (var r = 1; r <= 6; r++) for (var c = 1; c <= 8; c++) (function (r, c) {
      var d = el("button", ""); d.type = "button"; d.style.cssText = "width:18px;height:18px;border:1px solid var(--nb);border-radius:3px;background:var(--bg);cursor:pointer;padding:0";
      d.setAttribute("aria-label", r + " by " + c);
      d.addEventListener("mouseenter", function () { lab.textContent = r + " × " + c; cells.forEach(function (x) { x.el.style.background = x.r <= r && x.c <= c ? "color-mix(in srgb,var(--acc) 45%,var(--bg))" : "var(--bg)"; }); });
      d.addEventListener("mousedown", function (e) { e.preventDefault(); });
      d.addEventListener("click", function () { closePops(); insertTable(r, c); });
      cells.push({ el: d, r: r, c: c }); grid.appendChild(d);
    })(r, c);
    wrap.appendChild(lab); wrap.appendChild(grid);
    popAt(anchor, wrap);
  }
  document.addEventListener("mousedown", function (e) {
    if (!App.pops.length || e.target.closest(".pop")) return;
    var own = App.pops.filter(function (p) { return p._anchor && p._anchor.contains && p._anchor.contains(e.target); })[0];
    if (own) { justShut = own._anchor; justShutAt = Date.now(); }
    if (!e.target.closest("[aria-haspopup]")) closePops();
  });
  window.addEventListener("resize", function () { closePops(); });
  scroller.addEventListener("scroll", function () { App.pops.forEach(function (p) { if (p.dataset.float) p.remove(); }); App.pops = App.pops.filter(function (p) { return p.isConnected; }); App.hideBubble(); });

  /* ================================================================ links */
  function openLink(anchorRect) {
    var r = rangeIn(); if (!r) return;
    var saved = r.cloneRange(), a = closestIn("a", r.startContainer);
    var box = el("div", "linkp"), inp = el("input"); inp.type = "url"; inp.placeholder = "Paste or type a link"; inp.value = a ? a.getAttribute("href") : "";
    var ok = el("button", "btn primary", "Apply"); ok.type = "button";
    box.appendChild(inp); box.appendChild(ok);
    if (a) { var rm = el("button", "btn", "Remove"); rm.type = "button"; box.appendChild(rm); rm.addEventListener("click", function () { closePops(); sel().removeAllRanges(); var rr = document.createRange(); rr.selectNodeContents(a); sel().addRange(rr); exec("unlink"); }); }
    var apply = function () {
      var u = inp.value.trim(); closePops(); App.ed.focus(); sel().removeAllRanges(); sel().addRange(saved);
      if (!u) return;
      if (!/^(https?:|mailto:|#)/i.test(u)) u = (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u) ? "mailto:" : "https://") + u;
      if (a) { a.setAttribute("href", u); onEdit(); return; }
      if (saved.collapsed) insertHTML('<a href="' + esc(u) + '">' + esc(u.replace(/^mailto:/, "")) + "</a>"); else exec("createLink", u);
    };
    ok.addEventListener("click", apply);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") { closePops(); App.ed.focus(); sel().removeAllRanges(); sel().addRange(saved); } });
    var rect = anchorRect || rangeRect(saved);
    var p = popAt(rect, box); p.dataset.float = 1;
    setTimeout(function () { inp.focus(); inp.select(); }, 0);
  }
  function rangeRect(r) {
    var rs = r.getClientRects(); if (rs.length) return rs[rs.length - 1];
    var b = r.getBoundingClientRect(); if (b.width || b.height) return b;
    var e = nodeEl(r.startContainer); return e ? e.getBoundingClientRect() : App.ed.getBoundingClientRect();
  }
  function linkPeek(a) {
    var box = el("div", "linkp"), href = a.getAttribute("href");
    box.innerHTML = '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(href) + " ↗</a>";
    var e = el("button", "tb-b", "Edit"), rm = el("button", "tb-b", "Remove"); e.type = rm.type = "button";
    e.addEventListener("click", function () { closePops(); openLink(); });
    rm.addEventListener("click", function () { closePops(); var rr = document.createRange(); rr.selectNodeContents(a); sel().removeAllRanges(); sel().addRange(rr); exec("unlink"); });
    box.appendChild(e); box.appendChild(rm);
    var p = popAt(a, box); p.dataset.float = 1;
  }
});
