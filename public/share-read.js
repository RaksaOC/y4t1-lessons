/* The toolbar a reader gets on a read-only share page: undo, typeface, size, bold, italic, underline, strikethrough, text colour, highlight,
   clear, alignment, spacing and page colours. The note itself never changes: what a reader marks is remembered by its words, on this device
   ("share-hl-<id>": [{ q: the words, b: what came before, n: which one of several, s: the style }]), and drawn over the note as <span class="my">.
   ShareRead.start(o) -> { off(), on() }: take the marks off before the note is updated, put them back after. */
(function () {
  "use strict";
  var INK = [["", "Default"], ["#868e96", "Grey"], ["#e03131", "Red"], ["#e8590c", "Orange"], ["#f08c00", "Amber"], ["#2f9e44", "Green"], ["#0c8599", "Teal"], ["#1c7ed6", "Blue"], ["#7048e8", "Purple"], ["#d6336c", "Pink"]];
  var HL = [["", "None"], ["rgba(255, 212, 59, 0.5)", "Yellow"], ["rgba(105, 219, 124, 0.45)", "Green"], ["rgba(116, 192, 252, 0.45)", "Blue"], ["rgba(247, 131, 172, 0.45)", "Pink"], ["rgba(255, 169, 77, 0.5)", "Orange"], ["rgba(177, 151, 252, 0.45)", "Purple"], ["rgba(134, 142, 150, 0.3)", "Grey"]];
  var I = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>', hl: '<path d="M9 14l-4 4v2h4l4-4"/><path d="M9 14l7-9 3 3-9 7z"/>', clear: '<path d="M8.5 19.5h11M5 14.5l8.5-9.5 6 5.5-8 9H8.5z"/>',
    left: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', center: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', right: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>', justify: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>', space: '<path d="M11 6h9M11 12h9M11 18h9M5.5 5v14M3 7.5L5.5 5 8 7.5M3 16.5L5.5 19 8 16.5"/>', page: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8h2A3 3 0 0 0 20.5 12c0-4.8-3.8-8.5-8.5-8.5z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/>', down: '<path d="M7 10l5 5 5-5"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[k] + "</svg>"; };
  function start(o) {
    var ed = o.ed, KEY = "share-hl-" + o.id, M = [], past = [], next = [], bub = null, quiet = 0, last = HL[1][0];
    try { M = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {} M = (Array.isArray(M) ? M : []).filter(function (m) { return m && typeof m.q === "string"; }).map(function (m) { return m.s ? m : { q: m.q, b: m.b || "", n: 0, s: { h: HL[(m.c || 0) + 1][0] } }; });

    /* ---------- where the marks are now, and drawing them ---------- */
    function nth(s, t, n) { var i = s.indexOf(t); while (n-- > 0 && i >= 0) { var j = s.indexOf(t, i + 1); if (j < 0) break; i = j; } return i; }
    function find(T) { var L = [], lost = []; M.forEach(function (m) { var i = nth(T.s, m.b + m.q, m.n || 0); i = i >= 0 ? i + m.b.length : T.s.indexOf(m.q); if (i < 0 || !m.q) lost.push(m); else L.push([i, i + m.q.length, m.s]); }); return { L: L, lost: lost }; }
    function off() { var P = []; [].forEach.call(ed.querySelectorAll(".my"), function (x) { if (P.indexOf(x.parentNode) < 0) P.push(x.parentNode); x.replaceWith.apply(x, [].slice.call(x.childNodes)); }); P.forEach(function (p) { if (p.isConnected) p.normalize(); }); }
    function dress(x, s) { if (s.b) x.style.fontWeight = "750"; if (s.i) x.style.fontStyle = "italic"; if (s.u || s.s) x.style.textDecoration = (s.u ? "underline " : "") + (s.s ? "line-through" : ""); if (INK.some(function (c) { return c[0] && c[0] === s.c; })) x.style.color = s.c; if (HL.some(function (c) { return c[0] && c[0] === s.h; })) { x.style.background = s.h; x.style.borderRadius = "3px"; } }
    function on() {
      off(); if (M.length) { var T = o.strip(), L = find(T).L; T.at.forEach(function (at) {
        var a = at[0], n = at[1], t = n.nodeValue, z = a + t.length, R = L.filter(function (r) { return r[0] < z && r[1] > a; }).sort(function (x, y) { return x[0] - y[0]; }); if (!R.length || (!t.trim() && n.parentElement.matches("table,thead,tbody,tr,ul,ol,.ed,.cols,.pics,blockquote,.callout"))) return; var F = document.createDocumentFragment(), p = a;
        R.forEach(function (r) { var x = Math.max(p, r[0]), y = Math.min(z, r[1]); if (y <= x) return; if (x > p) F.append(t.slice(p - a, x - a)); var e = document.createElement("span"); e.className = "my"; e.textContent = t.slice(x - a, y - a); dress(e, r[2]); F.append(e); p = y; }); if (p < z) F.append(t.slice(p - a)); n.replaceWith(F);
      }); }
      if (o.after) o.after();
    }
    /* the selected words, as places in the note's text */
    function picked() {
      var s = getSelection(); if (!s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return null; var r = s.getRangeAt(0), T = o.strip(), a = -1, z = -1;
      T.at.forEach(function (at) { var n = at[1]; if (!r.intersectsNode(n)) return; var x = at[0] + (n === r.startContainer ? r.startOffset : 0), y = at[0] + (n === r.endContainer ? r.endOffset : n.nodeValue.length); if (y <= x) return; if (a < 0) a = x; z = y; }); return z > a ? { a: a, z: z, T: T, box: r.getBoundingClientRect(), text: s.toString() } : null;
    }
    function has(P, k) { if (!P) return ""; var L = find(P.T).L.filter(function (r) { return r[0] < P.z && r[1] > P.a && r[2][k]; }).sort(function (x, y) { return x[0] - y[0]; }), p = P.a; L.forEach(function (r) { if (r[0] <= p) p = Math.max(p, r[1]); }); return p >= P.z && L.length ? L[0][2][k] : ""; }
    /* set(k, v) on the selected words; k = null takes everything off */
    function set(k, v) {
      var P = picked(); if (!P) { o.toast("Select some words first"); return; } var f = find(P.T), L = f.L, cut = [P.a, P.z], out = []; L.forEach(function (r) { cut.push(r[0], r[1]); }); cut = cut.filter(function (x, i) { return cut.indexOf(x) === i; }).sort(function (x, y) { return x - y; });
      for (var i = 0; i < cut.length - 1; i++) { var a = cut[i], z = cut[i + 1], s = {}; L.forEach(function (r) { if (r[0] <= a && r[1] >= z) Object.assign(s, r[2]); }); if (a >= P.a && z <= P.z) { if (!k) s = {}; else if (v) s[k] = v; else delete s[k]; } var j = "biusch".split("").filter(function (x) { return s[x]; }).map(function (x) { return x + s[x]; }).join("|"), q = out[out.length - 1]; if (!j) continue; if (q && q[1] === a && q[3] === j) q[1] = z; else out.push([a, z, s, j]); }
      past.push(JSON.stringify(M)); if (past.length > 100) past.shift(); next = [];
      M = f.lost.concat(out.map(function (r) { var q = P.T.s.slice(r[0], r[1]), b = P.T.s.slice(Math.max(0, r[0] - 24), r[0]), n = 0, i = -1; while ((i = P.T.s.indexOf(b + q, i + 1)) >= 0 && i < r[0] - b.length) n++; return { q: q, b: b, n: n, s: r[2] }; })); done(P);
    }
    function done(P) { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { o.toast("Your browser is out of room."); } quiet = Date.now() + 500; on(); if (P) { var r = o.span(o.strip(), P.a, P.z), s = getSelection(); if (r) { s.removeAllRanges(); s.addRange(r); } } state(); }
    function step(from, to) { if (!from.length) return; to.push(JSON.stringify(M)); M = JSON.parse(from.pop()); unbub(); done(picked()); }

    /* ---------- the bar ---------- */
    var B = [["undo", "Undo"], ["redo", "Redo"], "|", ["font", "Typeface", '<span class="fnm"></span>' + svg("down")], ["less", "Smaller", "\u2212"], "size", ["more", "Bigger", "+"], "|", ["b", "Bold", "<b>B</b>"], ["i", "Italic", "<i>I</i>"], ["u", "Underline", "<u>U</u>"], ["s", "Strikethrough", "<s>S</s>"], ["ink", "Text colour", '<span class="cl">A<em></em></span>'], ["hl", "Highlight"], ["clear", "Clear"], "|", ["align", "Align", svg("left")], ["space", "Spacing"], ["page", "Page colours"]];
    var bar = document.createElement("div"); bar.className = "ebar rbar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Reading tools");
    bar.innerHTML = '<div class="ebar-in">' + B.map(function (x) { return x === "|" ? '<i class="dv"></i>' : x === "size" ? '<b class="sz" aria-live="polite"></b>' : '<button type="button" data-r="' + x[0] + '" aria-label="' + x[1] + '" title="' + x[1] + '">' + (x[2] || svg(x[0])) + "</button>"; }).join("") + "</div>"; document.querySelector(".top").after(bar); document.body.classList.add("reading");
    var Q = function (k) { return bar.querySelector('[data-r="' + k + '"]'); };
    function state() { var P = picked(), L = o.look(); ["b", "i", "u", "s"].forEach(function (k) { Q(k).setAttribute("aria-pressed", !!has(P, k)); }); Q("undo").disabled = !past.length; Q("redo").disabled = !next.length; bar.querySelector(".sz").textContent = L.s; bar.querySelector(".fnm").textContent = NoteFonts.of(L.f).l; Q("align").innerHTML = svg(L.a || "left"); bar.querySelector(".cl em").style.background = has(P, "c") || "currentColor"; }
    /* pressing a button must not lose the selected words */
    function hold(x) { x.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); }); }
    function swatches(b, k, L) {
      var P = picked(); if (!P) return o.toast("Select some words first"); var now = has(P, k), p = o.pop(b, "pop-sw", L.map(function (c) { return '<button type="button" role="radio" aria-checked="' + (now === c[0]) + '" data-v="' + c[0] + '" aria-label="' + c[1] + '" title="' + c[1] + '" style="' + (k === "c" ? "color:" + (c[0] || "inherit") : "background:" + (c[0] || "none")) + '">' + (k === "c" ? "A" : c[0] ? "" : "\u2205") + "</button>"; }).join("")); if (!p) return; hold(p);
      p.addEventListener("click", function (e) { var x = e.target.closest("[data-v]"); if (!x) return; if (k === "h" && x.dataset.v) last = x.dataset.v; o.close(); set(k, x.dataset.v); });
    }
    function act(k, b) {
      var L = o.look(); unbub(); if (/^[bius]$/.test(k)) return set(k, has(picked(), k) ? "" : 1); if (k === "undo") return step(past, next); if (k === "redo") return step(next, past); if (k === "clear") return set(null);
      if (k === "less" || k === "more") { o.setLook("s", Math.max(13, Math.min(26, L.s + (k === "more" ? 1 : -1)))); return state(); } if (k === "ink") return swatches(b, "c", INK); if (k === "hl") return swatches(b, "h", HL);
      if (k === "font") o.openLook(b, "f", state); if (k === "space") o.openLook(b, "hw", state); if (k === "page") o.openLook(b, "t", state);
      if (k === "align") { var p = o.pop(b, "pop-al", ["left", "center", "right", "justify"].map(function (a) { return '<button type="button" role="radio" data-v="' + a + '" aria-checked="' + ((L.a || "left") === a) + '" aria-label="' + a[0].toUpperCase() + a.slice(1) + '">' + svg(a) + "</button>"; }).join("")); if (p) { hold(p); p.addEventListener("click", function (e) { var x = e.target.closest("[data-v]"); if (!x) return; o.setLook("a", x.dataset.v); o.close(); state(); }); } }
    }
    hold(bar); bar.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (b) act(b.dataset.r, b); });
    document.addEventListener("keydown", function (e) { if (!(e.metaKey || e.ctrlKey) || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector("dialog[open]")) return; var k = e.key.toLowerCase(); if (k === "z" && (past.length || next.length)) { e.preventDefault(); act(e.shiftKey ? "redo" : "undo"); } if (/^[biu]$/.test(k) && !e.shiftKey && picked()) { e.preventDefault(); act(k); } });

    /* ---------- a small bar at the selected words ---------- */
    function unbub() { if (bub) { bub.remove(); bub = null; } }
    function show() {
      unbub(); if (Date.now() < quiet || document.querySelector(".pop")) return; var P = picked(); if (!P || !P.text.trim()) return; var now = has(P, "h");
      bub = document.createElement("div"); bub.className = "bub"; bub.innerHTML = HL.slice(1, 5).map(function (c) { return '<button type="button" data-h="' + c[0] + '" aria-label="' + c[1] + ' highlight" aria-pressed="' + (now === c[0]) + '"><i style="background:' + c[0].replace(/[\d.]+\)$/, "1)") + '"></i></button>'; }).join("") + '<button type="button" data-k="b" aria-label="Bold"><b>B</b></button><button type="button" data-k="u" aria-label="Underline"><u>U</u></button><button type="button" data-k="copy" aria-label="Copy">' + svg("copy") + "</button>"; document.body.appendChild(bub); hold(bub);
      var b = P.box, w = bub.offsetWidth, up = b.top > 170 && !matchMedia("(pointer:coarse)").matches; bub.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + "px"; bub.style.top = (up ? b.top - 50 : Math.min(innerHeight - 60, b.bottom + 12)) + "px";
      bub.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; if (x.dataset.k === "copy") { o.clip(P.text, "Copied"); return unbub(); } if (x.dataset.k) return act(x.dataset.k); last = x.dataset.h; var same = now === last; unbub(); set("h", same ? "" : last); });
    }
    var st = 0; document.addEventListener("selectionchange", function () { clearTimeout(st); if (bub && getSelection().isCollapsed) unbub(); st = setTimeout(function () { state(); show(); }, 240); });
    document.addEventListener("pointerdown", function (e) { if (bub && !bub.contains(e.target)) unbub(); }, true); addEventListener("scroll", unbub, { passive: true }); addEventListener("keydown", function (e) { if (e.key === "Escape") unbub(); });
    state(); on();
    return { off: off, on: on };
  }
  window.ShareRead = { start: start };
})();
