/* Tidy: groups the notes that aren't in a folder yet, shows where each would go, then sorts the ones left ticked while you watch.
   tidy-sort.js decides (it runs here, in the browser: no AI, nothing sent). Nothing moves before "Sort" is pressed.
   The drawings and the way things move are ported from Tidy (https://github.com/cheyrotana/tidy), MIT licence, (c) 2026 Chey Rotana: see tidy-license.txt.
   NoteSort.open(o): notes [{ id, title, text, folder, html, deck }], folders [{ id, name, parent, color }], colors (for new folders), path(folderId), show(noteId), toast(), word ("note"; the projects page sorts projects),
   move(groups [{ folder: id or null for a new one, name, color, notes: [ids] }]) -> { moved: [ids], full, undo() } */
(function () {
  "use strict";
  var INK = "#1c241f", BUTTER = "#f1cd75";
  /* ---------------------------------------------------------------- the drawings */
  var line = function (y, w) { return '<rect x="5" y="' + y + '" width="' + w + '" height="2.4" rx="1.2" opacity=".5"/>'; };
  var pen = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  var bars = function (list, f) { return list.map(f).join(""); };
  var KIND = {
    text: ["#93b0f0", bars([18, 18, 14, 18, 9], function (w, i) { return line(7 + i * 5, w); })],
    page: ["#f08f78", '<rect x="5" y="6" width="13" height="4" rx="1.4"/>' + line(14, 18) + line(19, 18) + line(24, 12)],
    image: ["#7cc6e2", '<circle cx="20" cy="10" r="3.2" opacity=".7"/><path d="M0 27l9-11 7 8 4-4 8 8v6H0z" opacity=".85"/>'],
    table: ["#8fcf8b", bars([0, 1, 2, 3, 4, 5, 6, 7], function (i) { return '<rect x="' + (5 + i % 2 * 9.5) + '" y="' + (6 + (i >> 1) * 6) + '" width="8.5" height="5" rx="1" opacity="' + (i > 1 ? 0.4 : 0.9) + '"/>'; })],
    slides: ["#f2ab62", line(6, 11) + bars([8, 15, 11], function (h, i) { return '<rect x="' + (5 + i * 6.5) + '" y="' + (27 - h) + '" width="5" height="' + h + '" rx="1.2" opacity="' + (0.5 + i * 0.2) + '"/>'; })],
    audio: ["#72d0bb", bars([6, 14, 20, 11, 5], function (h, i) { return '<rect x="' + (4.5 + i * 4) + '" y="' + (17 - h / 2) + '" width="2.6" height="' + h + '" rx="1.3" opacity=".85"/>'; })],
    code: ["#b4c2ba", '<path d="M10 11l-5 6 5 6M18 11l5 6-5 6" ' + pen + "/>"],
    board: ["#e592b8", '<circle cx="11" cy="13" r="6" opacity=".5"/><rect x="12" y="15" width="11" height="11" rx="2" opacity=".85"/>'],
    todo: ["#bda6e6", bars([8, 16, 24], function (y, i) { return '<path d="M5 ' + y + 'l2 2 3.600-4" ' + pen.replace("2.6", "2.2") + '/><rect x="14" y="' + (y - 1) + '" width="' + [9, 7, 9][i] + '" height="2.4" rx="1.2" opacity=".5"/>'; })],
    math: ["#d9c46a", '<path d="M20 9H8l6.500 8L8 25h12" ' + pen + "/>"]
  };
  function kindOf(n) {
    var h = n.html || ""; if (n.deck) return "slides";
    return /data-kind="(board|diagram)"/.test(h) ? "board" : /<audio|data-type="audio/.test(h) ? "audio" : /<img\b/.test(h) ? "image" : /<pre\b/.test(h) ? "code" : /data-tex/.test(h) ? "math" : /<table\b/.test(h) ? "table" : /class="checklist"/.test(h) ? "todo" : /<h[1-4]\b/.test(h) ? "page" : "text";
  }
  function art(kind, w) { return '<svg width="' + w + '" height="' + w * 34 / 28 + '" viewBox="0 0 28 34" fill="currentColor" aria-hidden="true">' + KIND[kind][1] + "</svg>"; }
  /* a note in a list: unticked, its page folds down to a strip of its colour */
  function tile(kind) { var c = KIND[kind][0]; return '<svg class="ns-tile" style="--c:' + c + '" width="22" height="26.700" viewBox="0 0 28 34" aria-hidden="true"><rect width="28" height="34"/><rect width="6.500" height="34" fill="' + c + '"/><g>' + KIND[kind][1] + "</g></svg>"; }
  function glyph(c) {
    var b = "M0 3a3 3 0 0 1 3-3h6.5L12 2.5h11a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3z";
    return '<svg class="ns-fo" width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><path d="' + b + '" fill="' + c + '"/><path d="' + b + '" fill="' + INK + '" opacity=".28"/><path d="M0 7h26v10a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3z" fill="' + c + '"/></svg>';
  }
  function sheet(x, y, tilt, kind) { return '<g transform="translate(' + x + " " + y + ") rotate(" + tilt + ' 16 20)"><rect width="32" height="40" rx="5" fill="' + KIND[kind][0] + '"/><g fill="' + INK + '"><rect x="6" y="8" width="15" height="4" rx="2" opacity=".8"/><rect x="6" y="17" width="20" height="3" rx="1.500" opacity=".5"/><rect x="6" y="24" width="20" height="3" rx="1.500" opacity=".5"/></g></g>'; }
  var back = function (c) { return '<path d="M24 32a7 7 0 0 1 7-7h22a7 7 0 0 1 5 2l6 6h45a7 7 0 0 1 7 7v40H24z" fill="' + (c || "#b89a55") + '"/>'; };
  var front = function (c) { return '<path d="M22 44a7 7 0 0 1 7-7h82a7 7 0 0 1 7 7v40a9 9 0 0 1-9 9H31a9 9 0 0 1-9-9z" fill="' + (c || BUTTER) + '"/>'; };
  var MARK = 'fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke="', TICK = '<path class="ns-tick" pathLength="1" d="M54 65l12 12 22-24" ' + MARK + INK + '"/>';
  var SCENE = {
    read: sheet(6, 44, -6, "page") + sheet(38, 42, 3, "image") + sheet(70, 44, -3, "table") + sheet(102, 43, 6, "slides") + '<g class="ns-sweep"><path d="M32 46l13 14" ' + MARK + BUTTER + '"/><circle cx="18" cy="32" r="19" fill="#e7eadd" fill-opacity=".16"/><circle cx="18" cy="32" r="19" fill="none" stroke="' + BUTTER + '" stroke-width="6"/></g>',
    done: back() + '<g class="ns-drop">' + sheet(34, 14, -9, "page") + sheet(74, 14, 9, "image") + "</g>" + front() + TICK,
    back: back() + '<g class="ns-rise">' + sheet(30, 8, -12, "text") + sheet(78, 8, 12, "slides") + sheet(54, 2, 0, "table") + "</g>" + front() + TICK,
    error: '<g class="ns-shake">' + back("#8d4f43") + sheet(54, 6, 14, "page") + front("#d97a66") + '<path d="M59 55l22 20M81 55L59 75" ' + MARK + INK + '"/></g>',
    ask: back() + '<g class="ns-lift">' + sheet(30, 12, -12, "text") + sheet(78, 12, 12, "slides") + sheet(54, 7, 0, "table") + "</g>" + front(),
    empty: back() + front()
  };
  /* ---------------------------------------------------------------- folder colours: the sidebar's, in Tidy's softer shades */
  var SOFT = { "#4c6ef5": "#93b0f0", "#12b886": "#72d0bb", "#fab005": "#f1cd75", "#f76707": "#f2ab62", "#e64980": "#e592b8", "#7950f2": "#bda6e6", "#15aabf": "#7cc6e2", "#82c91e": "#8fcf8b", "#93a59b": "#93a59b" };
  var soft = function (c) { return SOFT[c] || (c ? "color-mix(in oklab," + c + " 60%,#fff)" : BUTTER); };
  var calm = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var pause = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---------------------------------------------------------------- the pile flies into the folders, or back out of them */
  var FLY = 580, TOP = 206;
  function spot(i, salt) { var v = Math.sin((i + 1) * salt) * 9999; return v - Math.floor(v); }
  function at(x, y, turn, size) { return "translate(" + x + "px," + y + "px) rotate(" + (turn || 0) + "deg) scale(" + (size || 1) + ")"; }
  async function play(box, groups, total, out, esc, alive) {
    var wide = box.clientWidth, T = wide < 480 ? 38 : 48, most = wide < 480 ? 3 : 5;
    var by = groups.slice().sort(function (a, b) { return b.notes.length - a.notes.length; });
    var bins = by.length > most ? by.slice(0, most - 1).concat({ name: "Others", color: "#93a59b", notes: by.slice(most - 1).reduce(function (a, g) { return a.concat(g.notes); }, []) }) : by;
    var all = []; bins.forEach(function (b, i) { b.notes.forEach(function (n) { all.push({ into: i, kind: n.kind }); }); });
    var many = Math.min(30, all.length), tiles = [];
    for (var i = 0; i < many; i++) { var f = all[Math.floor(i * all.length / many)]; tiles.push({ into: f.into, kind: f.kind, turn: spot(i, 53.1) }); }
    tiles.sort(function (a, b) { return a.turn - b.turn; });
    box.innerHTML = '<h2 role="status">' + (out ? "Putting back" : "Sorting") + " <span></span></h2>" +
      tiles.map(function (t) { return '<span class="ns-fly" style="background:' + KIND[t.kind][0] + '">' + art(t.kind, T) + "</span>"; }).join("") +
      '<div class="ns-bins" aria-hidden="true">' + bins.map(function (b) { return '<div style="--c:' + soft(b.color) + '"><i></i><i></i><div><b></b><span>' + esc(b.name) + "</span></div></div>"; }).join("") + "</div>";
    var els = [].slice.call(box.querySelectorAll(".ns-fly")), bin = [].slice.call(box.querySelectorAll(".ns-bins>div")), num = box.querySelector("h2 span"), here = bins.map(function () { return 0; }), mine = bins.map(function (_, b) { return tiles.filter(function (t) { return t.into === b; }).length; }), landed = 0;
    var middle = function (b) { return bin[b].offsetLeft + bin[b].parentNode.offsetLeft + bin[b].offsetWidth / 2 - T / 2; };
    var count = function () {
      num.textContent = Math.round(landed / tiles.length * total) + " of " + total;
      bins.forEach(function (b, i) { var k = mine[i] ? here[i] / mine[i] : +(landed === tiles.length); bin[i].querySelector("b").textContent = Math.round((out ? 1 - k : k) * b.notes.length); });
    };
    var land = function (t) { here[t.into]++; landed++; count(); };
    var bounce = function (b) { bin[b].lastElementChild.animate([{ transform: "none" }, { transform: "scale(1.08,.93) translateY(4px)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); };
    var fly = function (el, frames, o) { el.animate(frames, Object.assign({ fill: "both", easing: "cubic-bezier(.4,.05,.3,1)", duration: FLY }, o)); };
    var rest = tiles.map(function (_, i) { return { x: wide / 2 - T / 2 + (spot(i, 12.9) - 0.5) * Math.min(340, wide - 90, 90 + tiles.length * 16), y: 74 + spot(i, 78.2) * 56, turn: spot(i, 37.7) * 80 - 40 }; });
    count();
    if (!out) els.forEach(function (el, i) { var r = rest[i]; el.style.opacity = 1; fly(el, [{ transform: at(r.x, -90) }, { transform: at(r.x, r.y, r.turn) }], { duration: 300, delay: i * 8, easing: "cubic-bezier(.3,1.3,.5,1)" }); });
    var send = async function (i) {
      var el = els[i], t = tiles[i], r = rest[i], x = middle(t.into), mid = (r.x + x) / 2;
      if (out) {
        el.style.opacity = 1; bounce(t.into); land(t);
        fly(el, [{ transform: at(x, TOP + 34) }, { transform: at(x, TOP - 38), offset: 0.22 }, { transform: at(mid, 22, r.turn / 2, 1.12), offset: 0.55 }, { transform: at(r.x, r.y, r.turn) }]);
        return pause(FLY);
      }
      el.style.zIndex = 15;
      fly(el, [{ transform: at(r.x, r.y, r.turn) }, { transform: at(mid, 22, r.turn / 2, 1.12), offset: 0.45 }, { transform: at(x, TOP - 38), offset: 0.78 }, { transform: at(x, TOP + 34) }]);
      await pause(FLY); if (!alive()) return;
      el.style.opacity = 0; bounce(t.into); land(t);
    };
    var gap = Math.max(45, Math.min(170, 1200 / tiles.length)), flights = [];
    await pause(out ? 60 : 420);
    for (var k = 0; k < tiles.length && alive(); k++) { flights.push(send(k)); await pause(gap); }
    await Promise.all(flights); await pause(420);
  }

  /* ---------------------------------------------------------------- the window */
  function open(o) {
    var W = o.word || "note", esc = o.esc, ic = o.ic, plural = o.plural, byId = {}, live = true, made = null;
    o.notes.forEach(function (n) { byId[n.id] = { id: n.id, name: n.title.trim() || n.text.trim().replace(/\s+/g, " ").slice(0, 60) || "Untitled", kind: kindOf(n) }; });
    var loose = o.notes.filter(function (n) { return !n.folder; }).length;
    var d = o.el("dialog", "dlg ns-dlg"); d.setAttribute("aria-label", "Tidy");
    d.innerHTML = '<div class="dlg-h"><h3><img src="/features/tidy/tidy.svg" alt="">Tidy</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="ns-main"></div>';
    var main = d.lastElementChild, alive = function () { return live; };
    document.body.appendChild(d); d.showModal();

    function scene(kind, title, sub, bar) { return '<div class="ns-scene"><svg viewBox="0 0 140 98" aria-hidden="true">' + SCENE[kind] + '</svg><h2 role="' + (kind === "error" ? "alert" : "status") + '">' + esc(title) + "</h2>" + (bar ? '<div class="ns-bar"><i></i></div>' : "") + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div>"; }
    function show(html) { main.innerHTML = html; main.scrollTop = 0; }

    /* 1. what goes where */
    function plan(r) {
      var left = r.left.length, fresh = 0, used = o.folders.map(function (f) { return f.color; }), free = o.colors.filter(function (c) { return used.indexOf(c) < 0; }).concat(o.colors);
      if (!r.groups.length) return show(left ? scene("ask", "No groups yet", left === 1 ? "Only 1 " + W + " to sort" : plural(left, W) + " with nothing in common") : scene("empty", o.notes.length ? "Every " + W + " is in a folder" : "No " + W + "s to sort yet"));
      r.groups.forEach(function (g) { var f = g.folder && o.folders.filter(function (x) { return x.id === g.folder; })[0]; g.color = f ? f.color : free[fresh++ % free.length]; });
      var kinds = []; r.groups.forEach(function (g) { g.notes.forEach(function (id) { kinds.push(byId[id].kind); }); }); Object.keys(KIND).forEach(function (k) { if (kinds.length < 9 && kinds.indexOf(k) < 0) kinds.push(k); });
      var fall = ""; for (var i = 0; i < 10; i++) { var k = kinds[i * 4 % kinds.length]; fall += '<span class="ns-fall" style="left:' + (i * 77 - 12) + "px;background:" + KIND[k][0] + ";--tilt:" + [-16, 12, -8, 18, -12][i % 5] + "deg;animation-duration:" + (5 + i * 7 % 5 * 0.55) + "s;animation-delay:-" + (i * 1.7 % 5.5) + 's">' + art(k, 74) + "</span>"; }
      show('<div class="ns-ban"><i></i><i></i><div aria-hidden="true">' + fall + '</div><div class="ns-lid"><h2></h2><button type="button" class="btn" data-go>Sort</button></div></div><div class="ns-list">' + r.groups.map(function (g, i) {
        return '<section data-g="' + i + '"><div class="ns-g"><input type="checkbox" data-all checked aria-label="' + esc("All " + W + "s for " + g.name) + '">' + glyph(soft(g.color)) +
          (g.folder ? "<b>" + esc(o.path(g.folder)) + "</b>" : '<input type="text" maxlength="60" aria-label="Name of the new folder" value="' + esc(g.name) + '"><span class="ns-new">New</span>') + "</div>" +
          g.notes.map(function (id) { return '<label><input type="checkbox" data-n="' + esc(id) + '" checked>' + tile(byId[id].kind) + "<span>" + esc(byId[id].name) + "</span></label>"; }).join("") + "</section>";
      }).join("") + (left ? '<p class="ns-left">' + plural(left, W) + (left === 1 ? " stays where it is" : " stay where they are") + "</p>" : "") + "</div>");
      var go = main.querySelector("[data-go]"), secs = [].slice.call(main.querySelectorAll("[data-g]"));
      var picked = function (s) { return [].slice.call(s.querySelectorAll("[data-n]:checked")).map(function (x) { return x.getAttribute("data-n"); }); };
      var paint = function () {
        var n = 0; secs.forEach(function (s) { var on = picked(s).length, a = s.querySelector("[data-all]"); n += on; a.checked = !!on; a.indeterminate = !!on && on < s.querySelectorAll("[data-n]").length; s.classList.toggle("off", !on); });
        go.disabled = !n; main.querySelector(".ns-lid h2").textContent = plural(n, W);
      };
      main.onchange = function (e) { if (e.target.hasAttribute("data-all")) [].forEach.call(e.target.closest("[data-g]").querySelectorAll("[data-n]"), function (x) { x.checked = e.target.checked; }); paint(); };
      go.onclick = function () {
        var out = r.groups.map(function (g, i) { var t = secs[i].querySelector('[type="text"]'); return { folder: g.folder, name: t ? t.value.replace(/\s+/g, " ").trim() || g.name : g.name, color: g.color, notes: picked(secs[i]) }; }).filter(function (g) { return g.notes.length; });
        sort(out);
      };
      paint(); go.focus({ preventScroll: true });
      /* the falling notes rest after a while */
      setTimeout(function () { var b = main.querySelector(".ns-ban"); if (b) b.classList.add("rest"); }, 12000);
    }

    /* 2. the notes are moved at once, and shown going */
    async function sort(groups) {
      made = o.move(groups); main.onchange = null;
      var done = made.moved, kept = []; groups.forEach(function (g) {
        var ns = g.notes.filter(function (id) { return done.indexOf(id) >= 0; }).map(function (id) { return byId[id]; }), same = kept.filter(function (k) { return k.name.toLowerCase() === g.name.toLowerCase() && !(k.folder && g.folder); })[0];
        if (ns.length) { if (same) same.notes = same.notes.concat(ns); else kept.push({ folder: g.folder, name: g.name, color: g.color, notes: ns }); }
      });
      var n = done.length; if (!n) made = null;
      if (n && !made.full) await film(kept, n, false);
      if (!live) return;
      show(scene(!n || made.full ? "error" : "done", n ? plural(n, W) + " sorted" : "Nothing was moved", n && !made.full ? "" : "Your browser is out of room") +
        (n ? '<div class="ns-list">' + kept.map(function (g) { return '<section><div class="ns-g">' + glyph(soft(g.color)) + "<b>" + esc(g.folder ? o.path(g.folder) : g.name) + "</b><small>" + g.notes.length + "</small></div>" + g.notes.map(function (x) { return '<button type="button" data-open="' + esc(x.id) + '">' + tile(x.kind) + "<span>" + esc(x.name) + "</span></button>"; }).join("") + "</section>"; }).join("") + "</div>" : "") +
        '<div class="ns-f">' + (n ? '<button type="button" class="btn" data-back>Put back</button>' : "") + '<button type="button" class="btn primary" data-x>Done</button></div>');
      main.querySelector(".btn[data-x]").focus({ preventScroll: true });
      if (n) main.querySelector("[data-back]").onclick = async function () {
        var u = made; made = null; u.undo(); await film(kept, n, true); if (!live) return;
        show(scene("back", plural(n, W) + " put back") + '<div class="ns-f"><button type="button" class="btn primary" data-x>Done</button></div>'); main.querySelector("[data-x]").focus();
      };
    }
    async function film(kept, n, out) { if (calm()) return; show('<div class="ns-film"></div>'); await play(main.firstChild, kept, n, out, esc, alive); }

    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close();
      var b = e.target.closest("[data-open]"); if (b) { d.close(); o.show(b.getAttribute("data-open")); }
    });
    d.addEventListener("close", function () { live = false; d.remove(); if (made) { var u = made; o.toast("Sorted " + plural(u.moved.length, W), "Undo", u.undo); } });
    if (!loose) return plan({ groups: [], left: [] });
    show(scene("read", "Reading " + plural(loose, W), "", true));
    setTimeout(async function () { var t = Date.now(), r = TidySort.sortNotes(o.notes, o.folders); if (!calm()) await pause(Math.max(0, 1300 - (Date.now() - t))); if (live) plan(r); }, 60);
  }
  window.NoteSort = { open: open };
})();
