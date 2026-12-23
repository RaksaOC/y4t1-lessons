/* The note time machine, in version history: drag the slider and the note writes itself, from the first word to now.
   Only some moments of a note are kept (its versions). Between two of them the changes are played back word by word: what went is taken out,
   what came is typed in, in reading order. NoteTime.attach(host, bar, { versions (oldest first): [{ t, title, html }], clean, onAt(i, exact) }) -> { to(version), stop } */
(function () {
  "use strict";
  var BLOCKS = "p,h1,h2,h3,li,pre,blockquote,table,tr,ul,ol,hr,.callout,.cols,.pics", THINGS = "img,.emb,hr,.math[data-block]";
  function css() {
    if (document.getElementById("ntm-css")) return; var s = document.createElement("style"); s.id = "ntm-css";
    s.textContent = ".ntm{display:flex;align-items:center;gap:12px;padding:12px 0 2px}.ntm .pp{width:42px;height:42px;flex:none;border:0;border-radius:50%;background:var(--acc);color:var(--on-acc,#fff);display:grid;place-items:center;cursor:pointer}.ntm svg{width:19px;height:19px;fill:currentColor}.ntm .sp0{border:0;background:var(--surface-2);color:var(--ink);border-radius:9px;height:32px;min-width:42px;font:700 12.5px var(--f-body,system-ui);cursor:pointer}.ntm .tr{position:relative;flex:1;min-width:80px;padding-bottom:12px}.ntm input{width:100%;margin:0;accent-color:var(--acc);cursor:pointer;display:block}.ntm .tk{position:absolute;left:8px;right:8px;bottom:2px;height:6px}.ntm .tk i{position:absolute;width:2px;height:6px;margin-left:-1px;border-radius:2px;background:color-mix(in srgb,var(--ink) 38%,transparent)}.ntm .dt{min-width:118px;text-align:right;font-size:12.5px;line-height:1.3;color:var(--muted);font-variant-numeric:tabular-nums}.ntm .dt b{display:block;color:var(--ink);font-size:13.5px}" +
      ".ntm-pv .off{display:none!important}.ntm-pv ins{text-decoration:none;background:none}.ntm-pv ins.nw{background:color-mix(in srgb,var(--acc) 26%,transparent);border-radius:3px}.ntm-pv del{text-decoration:none;background:none;color:inherit}.ntm-c{display:inline-block;width:2px;height:1.1em;margin:0 -1px;vertical-align:-.18em;background:var(--acc);animation:ntm-b .9s infinite steps(1)}@keyframes ntm-b{50%{opacity:0}}@media (max-width:640px){.ntm{flex-wrap:wrap}.ntm .tr{order:5;flex-basis:100%}}";
    document.head.appendChild(s);
  }
  var key = function (x) { return x.getAttribute("data-board") || x.getAttribute("data-file") || x.getAttribute("data-src") || x.getAttribute("data-tex") || x.getAttribute("data-id") || x.getAttribute("src") || x.tagName; };
  /* one stretch between two versions: the newer text with every change as a step */
  function stretch(A, B, clean) {
    var root = document.createElement("div"), was = document.createElement("div"), like = -1; root.innerHTML = clean(B.html); if (A) { was.innerHTML = clean(A.html); like = window.NoteDiff ? NoteDiff.mark(was, root) : -1; if (like < 0) { root.innerHTML = clean(B.html); A = null; } }
    var steps = [], had = {}; if (A) was.querySelectorAll(THINGS).forEach(function (x) { had[key(x)] = 1; });
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) { if (A || !c.nodeValue.trim()) return; var f = document.createDocumentFragment(); c.nodeValue.match(/\s*\S+\s*/g).forEach(function (w) { var i = document.createElement("ins"); i.textContent = w; f.append(i); steps.push({ e: i, add: 1 }); }); c.replaceWith(f); return; }
        if (c.nodeType !== 1) return;
        if (c.tagName === "INS") { var bits = c.textContent.match(/\s*\S+\s*/g) || [c.textContent], g = document.createDocumentFragment(); bits.forEach(function (w) { var i = document.createElement("ins"); i.textContent = w; g.append(i); steps.push({ e: i, add: 1 }); }); c.replaceWith(g); return; }
        if (c.tagName === "DEL") { steps.push({ e: c, add: 0 }); return; }
        if (c.matches(THINGS) || c.classList.contains("math")) { if (!A || c.classList.contains("sug-new") || (c.matches(THINGS) && !had[key(c)])) { c.classList.remove("sug-new"); steps.push({ e: c, add: 1 }); } return; }
        walk(c);
      });
    })(root);
    /* a block shows as soon as something in it does */
    steps.forEach(function (s, i) { s.e._i = i; }); var blocks = [].map.call(root.querySelectorAll(BLOCKS), function (b) { var min = 1e9, gone = -1, still = false; (function look(n) { [].forEach.call(n.childNodes, function (c) { if (c._i != null) { if (steps[c._i].add) min = Math.min(min, c._i); else gone = Math.max(gone, c._i); return; } if (c.nodeType === 3) { if (c.nodeValue.trim()) still = true; } else if (c.nodeType === 1) { if (c.matches(THINGS) || c.classList.contains("math")) still = true; else look(c); } }); })(b); return { e: b, min: min, gone: gone, still: still || (A && min === 1e9 && gone < 0) }; }).filter(function (b) { return !b.still && b.e._i == null; });
    return { root: root, steps: steps, blocks: blocks, at: -1 };
  }
  function attach(host, bar, o) {
    css(); var V = o.versions, segs = V.map(function () { return null; }), size = V.map(function (v, i) { return 1; }), cur = -1, caret = document.createElement("span"), play = 0, speed = 1, last = 0, body, title; caret.className = "ntm-c"; host.classList.add("ntm-pv");
    host.innerHTML = '<h2 style="margin:0 0 12px;font-family:var(--f-display);font-weight:var(--dw,400)"></h2><div class="ed"></div>'; title = host.firstChild; body = host.lastChild;
    /* how long each stretch takes on the slider: by how much was written */
    var W = function (h) { var d = document.createElement("div"); d.innerHTML = o.clean(h); return (d.textContent.match(/\S+/g) || []).length; }, cnt = V.map(function (v) { return W(v.html); }); size = V.map(function (v, i) { return Math.max(6, i ? Math.abs(cnt[i] - cnt[i - 1]) + 8 : cnt[0]); }); var total = size.reduce(function (a, b) { return a + b; }, 0), start = []; size.reduce(function (a, b, i) { start[i] = a; return a + b; }, 0);
    bar.className = "ntm"; bar.innerHTML = '<button type="button" class="pp" aria-label="Play" title="Watch it being written"></button><button type="button" class="sp0" aria-label="Speed" title="Speed">1\u00d7</button><div class="tr"><input type="range" min="0" max="2000" value="2000" aria-label="Time"><div class="tk">' + V.map(function (v, i) { return '<i style="left:' + (start[i] + size[i]) / total * 100 + '%"></i>'; }).join("") + '</div></div><div class="dt" aria-live="off"><b></b><span></span></div>';
    var rg = bar.querySelector("input"), pp = bar.querySelector(".pp"), dt = bar.querySelector(".dt b"), dw = bar.querySelector(".dt span"), icon = function () { pp.innerHTML = play ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; pp.title = play ? "Pause" : "Watch it being written"; pp.setAttribute("aria-label", play ? "Pause" : "Play"); };
    function show(p, follow) { /* p: 0..1 over everything */
      p = Math.max(0, Math.min(1, p)); var at = p * total, i = 0; while (i < V.length - 1 && at > start[i] + size[i] - 0.0001) i++; var f = Math.max(0, Math.min(1, (at - start[i]) / size[i])); if (f > 0.9995) f = 1;
      if (cur !== i) { cur = i; segs[i] = segs[i] || stretch(i ? V[i - 1] : null, V[i], o.clean); body.replaceChildren(segs[i].root); segs[i].at = -1; if (window.HubMath) HubMath.drawAll(segs[i].root); [].forEach.call(segs[i].root.querySelectorAll(".emb"), function (x) { if (!x.firstChild) { x.style.cssText = "border:1px dashed var(--nb);border-radius:10px;padding:10px 13px;color:var(--muted);font-size:13px;margin:.8em 0"; x.textContent = { board: "Canvas", diagram: "Diagram", yt: "YouTube video", file: x.getAttribute("data-name") || "File" }[x.getAttribute("data-kind")] || "File"; } }); }
      var S = segs[i], n = S.steps.length, k = Math.round(f * n); title.textContent = (f > 0.5 || !i ? V[i].title : V[i - 1].title) || "Untitled";
      if (k !== S.at) { var a = S.at < 0 ? 0 : Math.min(k, S.at), b = S.at < 0 ? n : Math.max(k, S.at); for (var j = Math.max(0, a - 1); j < b; j++) { var s = S.steps[j], on = j < k; s.e.classList.toggle("off", s.add ? !on : on); } S.steps.slice(Math.max(0, Math.min(k, S.at < 0 ? k : S.at) - 14), Math.max(k, S.at) + 1).forEach(function (s) { if (s.add && s.e.tagName === "INS") s.e.classList.toggle("nw", s.e._i < k && s.e._i >= k - 9 && k < n); }); S.blocks.forEach(function (x) { x.e.classList.toggle("off", !(x.min < k || x.gone >= k)); }); S.at = k; }
      caret.remove(); if (k > 0 && k < n) { var e = S.steps[k - 1].e; if (e.parentNode) { e.after(caret); if (follow) { var r = caret.getBoundingClientRect(), h = host.getBoundingClientRect(); if (r.height && (r.bottom > h.bottom - 60 || r.top < h.top + 10)) host.scrollTop += r.top - h.top - host.clientHeight * 0.45; } } }
      var t0 = i ? V[i - 1].t : V[0].t - 6e5, d = new Date(t0 + (V[i].t - t0) * f); dt.textContent = d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); var w = i ? Math.round(cnt[i - 1] + (cnt[i] - cnt[i - 1]) * f) : Math.round(cnt[0] * f); dw.textContent = w + (w === 1 ? " word" : " words"); o.onAt(i, f === 1); if (document.activeElement !== rg || follow) rg.value = p * 2000;
    }
    var pos = 1; function stop() { cancelAnimationFrame(play); play = 0; icon(); }
    function run(now) { if (!host.isConnected) return stop(); var dtm = Math.min(80, now - last); last = now; var dur = Math.max(6000, Math.min(45000, total * 60)); pos = Math.min(1, pos + dtm / dur * speed); show(pos, true); if (pos >= 1) return stop(); play = requestAnimationFrame(run); }
    pp.addEventListener("click", function () { if (play) return stop(); if (pos >= 1) { pos = 0; host.scrollTop = 0; } last = performance.now(); play = requestAnimationFrame(run); icon(); });
    bar.querySelector(".sp0").addEventListener("click", function (e) { speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1; e.currentTarget.textContent = speed + "\u00d7"; });
    rg.addEventListener("input", function () { stop(); pos = rg.value / 2000; show(pos, true); }); icon(); show(1);
    return { stop: stop, to: function (i) { stop(); pos = (start[i] + size[i]) / total; show(pos); rg.value = pos * 2000; host.scrollTop = 0; } };
  }
  window.NoteTime = { attach: attach };
})();
