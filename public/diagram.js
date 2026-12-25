/* Diagrams written as text (Mermaid), in notes. HubDiagram.draw(host, src) shows one; HubDiagram.edit({ src, onDone }) opens the
   editor: text on the left, the picture beside it as you type, a starter for each kind of diagram and chart, and AI that writes the text. */
(function () {
  "use strict";
  var base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var T = [
    ["Flowchart", "flowchart LR\n  A[Start] --> B{Is it raining?}\n  B -- Yes --> C[Take an umbrella]\n  B -- No --> D[Walk]\n  C --> E[Class]\n  D --> E"],
    ["Bar chart", "xychart\n  title \"Marks\"\n  x-axis [Quiz 1, Quiz 2, Midterm, Final]\n  y-axis \"Score\" 0 --> 100\n  bar [72, 85, 78, 91]"],
    ["Line chart", "xychart\n  title \"Temperature\"\n  x-axis [Mon, Tue, Wed, Thu, Fri]\n  y-axis \"\u00b0C\" 20 --> 36\n  line \"Day\" [31, 33, 34, 32, 30]\n  line \"Night\" [24, 25, 26, 25, 23]"],
    ["Pie chart", "pie title Study time\n  \"Reading\" : 45\n  \"Practice\" : 35\n  \"Review\" : 20"],
    ["Radar chart", "radar\n  title Skills\n  axis a[\"Maths\"], b[\"Physics\"], c[\"Coding\"], d[\"Writing\"], e[\"Design\"]\n  curve x[\"Now\"]{3, 4, 5, 2, 3}\n  curve y[\"Goal\"]{5, 4, 5, 4, 4}\n  graticule polygon\n  max 5"],
    ["Quadrants", "quadrantChart\n  title What to study first\n  x-axis Easy --> Hard\n  y-axis Few marks --> Many marks\n  quadrant-1 Plan time for it\n  quadrant-2 Do it first\n  quadrant-3 Later\n  quadrant-4 Skip\n  Definitions: [0.2, 0.75]\n  Proofs: [0.8, 0.85]\n  History: [0.3, 0.25]"],
    ["Mind map", "mindmap\n  root((Forces))\n    Gravity\n      Weight\n      Orbits\n    Friction\n      Static\n      Moving\n    Tension"],
    ["Steps between people", "sequenceDiagram\n  participant B as Browser\n  participant S as Server\n  B->>S: Send the form\n  S-->>B: Saved\n  Note over B,S: The page updates"],
    ["Timeline", "timeline\n  title Landsat\n  1972 : Landsat 1\n  1984 : Landsat 5\n  2013 : Landsat 8\n  2021 : Landsat 9"],
    ["Classes", "classDiagram\n  Satellite <|-- Landsat\n  Satellite : +name\n  Satellite : +orbit()\n  Landsat : +bands"],
    ["States", "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> Idle : stop\n  Running --> [*]"],
    ["Tables and links", "erDiagram\n  STUDENT ||--o{ NOTE : writes\n  STUDENT {\n    int id\n    string name\n  }\n  NOTE {\n    int id\n    string title\n  }"],
    ["Schedule", "gantt\n  title Group project\n  dateFormat YYYY-MM-DD\n  section Plan\n  Research :a, 2027-01-04, 5d\n  section Build\n  Write :after a, 7d"]
  ];
  var mod = null;
  function load() { if (!mod) { mod = import(base + "viewers/mermaid.js"); mod.catch(function () { mod = null; }); } return mod; }
  var isDark = function () { var a = document.documentElement.getAttribute("data-theme"); return a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
  var why = function (e) { return String(e && e.message || e).split("\n").slice(0, 4).join("\n").slice(0, 300); };
  function draw(host, src) {
    host._dg = src;
    return load().then(function (m) { return m.svg(src, isDark()); }).then(function (s) { if (host._dg !== src) return true; host.innerHTML = s; host.classList.remove("dg-bad"); return true; })
      .catch(function (e) { if (host._dg !== src) return false; host.classList.add("dg-bad"); host.innerHTML = '<div class="dg-err"><b>' + (mod ? "This diagram has a mistake in it" : "The diagram couldn\u2019t load") + "</b><pre>" + esc(why(e)) + "</pre></div>"; return false; });
  }
  var IC = { x: '<path d="M6 6l12 12M18 6L6 18"/>', spark: '<path fill="currentColor" stroke="none" d="M12 2.5l1.9 5.6 5.6 1.900-5.600 1.900L12 17.500l-1.900-5.600L4.500 10l5.600-1.900zM19 15l.9 2.100 2.100.9-2.100.9L19 21l-.9-2.100-2.100-.9 2.100-.9z"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>' };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k].replace(/\.(\d)00/g, ".$1") + "</svg>"; };
  /* which of the kinds above the text is */
  function kind(src) {
    var L = src.replace(/^\s*---[\s\S]*?\n---\s*/, "").replace(/%%.*$/gm, "").trim(), w = (L.match(/^[\w-]+/) || [""])[0].toLowerCase().replace(/-(beta|v2)$/, "");
    if (w === "xychart") return /^\s*bar\b/m.test(L) || !/^\s*line\b/m.test(L) ? "Bar chart" : "Line chart";
    return { flowchart: "Flowchart", graph: "Flowchart", pie: "Pie chart", timeline: "Timeline", mindmap: "Mind map", radar: "Radar chart", quadrantchart: "Quadrants", sequencediagram: "Steps between people", classdiagram: "Classes", statediagram: "States", erdiagram: "Tables and links", gantt: "Schedule" }[w] || "";
  }
  function css() {
    if (document.getElementById("dg-css")) return; var s = document.createElement("style"); s.id = "dg-css";
    s.textContent = ".dg{padding:14px;text-align:center;overflow:auto}.dg svg{max-width:100%;height:auto}.dg-err{color:var(--muted);font-size:13px;text-align:left}.dg-err pre{white-space:pre-wrap;font-size:12px;margin:6px 0 0}" +
      "dialog.dg-dlg{width:min(1080px,95vw);max-height:92vh;border:1px solid var(--nb);border-radius:16px;background:var(--bg);color:var(--ink);padding:0;overflow:hidden}dialog.dg-dlg::backdrop{background:rgba(0,0,0,.5)}.dg-h{display:flex;align-items:center;padding:12px 12px 4px 18px}.dg-h b{flex:1;font-size:16px}.dg-dlg button{font:650 13px var(--f-body,system-ui);cursor:pointer;color:var(--ink)}.dg-x{width:36px;height:36px;border:0;border-radius:10px;background:none;display:grid;place-items:center;padding:0}.dg-x:hover{background:var(--surface-2)}.dg-f{display:flex;justify-content:flex-end;padding:12px 16px 16px}.dg-f button{height:40px;padding:0 22px;border:0;border-radius:11px;background:var(--acc);color:var(--on-acc,#fff);font-size:14px}.dg-f button:hover{filter:brightness(1.08)}" +
      ".dg-t{display:flex;gap:6px;overflow-x:auto;padding:8px 16px 12px;scrollbar-width:none}.dg-t button{flex:none;background:none;border:1px solid var(--nb);border-radius:99px;padding:5px 12px;font-size:12.5px}.dg-t button:hover{border-color:var(--acc)}.dg-t button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}.dg-b{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;padding:0 16px;height:min(56vh,520px)}.dg-e{position:relative;min-height:0;min-width:0}.dg-b textarea{box-sizing:border-box;width:100%;height:100%;resize:none;border:1px solid var(--nb)!important;border-radius:12px;padding:12px;background:var(--surface-2)!important;color:var(--ink)!important;font:13px/1.55 var(--f-mono,monospace);outline:none}.dg-e.has-ai>textarea{padding-bottom:70px}.dg-b textarea:focus{border-color:var(--acc)!important}.dg-b>.dg{border:1px solid var(--nb);border-radius:12px;display:grid;place-items:center;min-height:0}.dg-b>.dg svg{max-height:100%}" +
      ".dg-ai{position:absolute;right:12px;bottom:12px;width:44px;height:44px;border:0;border-radius:50%;background:var(--acc);color:var(--on-acc,#fff)!important;display:grid;place-items:center;padding:0;box-shadow:0 6px 18px rgba(0,0,0,.28)}.dg-ai:hover{filter:brightness(1.08)}.dg-ai[hidden],.dg-c[hidden]{display:none}.dg-c{position:absolute;left:10px;right:10px;bottom:10px;padding:6px;border:1px solid var(--nb);border-radius:16px;background:var(--bg);box-shadow:0 10px 30px rgba(0,0,0,.3)}.dg-c>div{display:flex;align-items:flex-end;gap:6px}.dg-c textarea{flex:1;height:36px;max-height:110px;border:0!important;border-radius:10px;background:none!important;padding:8px 8px 8px 10px;font:14px/20px var(--f-body,system-ui)}.dg-c button{width:36px;height:36px;flex:none;border:0;border-radius:50%;background:var(--acc);color:var(--on-acc,#fff);display:grid;place-items:center;padding:0}.dg-c button:disabled{opacity:.4;cursor:default}.dg-c p{margin:2px 10px 6px;font-size:12.5px;color:var(--muted)}.dg-c p[hidden]{display:none}.dg-spin{width:16px;height:16px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:dg-s .8s linear infinite}@keyframes dg-s{to{transform:rotate(360deg)}}.dg-b.busy>.dg{opacity:.45}" +
      "@media (max-width:700px){.dg-b{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr);height:62vh}}";
    document.head.appendChild(s);
  }
  css();
  /* o: src (the one to change), kind (the starter to begin with), onDone(text), ai(what they typed, the text now, signal) gives a new text */
  function edit(o) {
    var d = document.createElement("dialog"), first = T.filter(function (t) { return t[0] === o.kind; })[0] || T[0]; d.className = "dg-dlg"; d.setAttribute("aria-label", "Diagram");
    d.innerHTML = '<div class="dg-h"><b>Diagram</b><button type="button" class="dg-x" data-x aria-label="Close">' + svg("x") + '</button></div><div class="dg-t">' + T.map(function (t, i) { return '<button type="button" data-t="' + i + '" aria-pressed="false">' + t[0] + "</button>"; }).join("") + '</div><div class="dg-b"><div class="dg-e' + (o.ai ? " has-ai" : "") + '"><textarea class="ta-plain" spellcheck="false" aria-label="Diagram text"></textarea>' +
      (o.ai ? '<button type="button" class="dg-ai" data-ai aria-label="Ask AI to write it" title="Ask AI to write it" aria-expanded="false">' + svg("spark") + '</button><div class="dg-c" hidden><p role="status" hidden></p><div><textarea class="ta-plain" rows="1" maxlength="600" placeholder="Describe a diagram or chart" aria-label="Describe a diagram or chart"></textarea><button type="button" data-send aria-label="Send" disabled>' + svg("send") + "</button></div></div>" : "") +
      '</div><div class="dg" aria-live="polite"></div></div><div class="dg-f"><button type="button" data-ok>' + (o.src ? "Done" : "Create") + "</button></div>";
    document.body.appendChild(d); var ta = d.querySelector("textarea"), pv = d.querySelector(".dg"), t = 0; ta.value = o.src || first[1];
    var mark = function (go) { var k = kind(ta.value); d.querySelectorAll("[data-t]").forEach(function (b) { var on = T[+b.dataset.t][0] === k; b.setAttribute("aria-pressed", on); if (on && go) { var s = b.parentNode; s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: go === 2 ? "smooth" : "auto" }); } }); };
    var show = function () { if (ta.value.trim()) draw(pv, ta.value); else { pv._dg = ""; pv.innerHTML = ""; } };
    ta.addEventListener("input", function () { mark(); clearTimeout(t); t = setTimeout(show, 350); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end"); } if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); d.querySelector("[data-ok]").click(); } });
    /* put new text in as if it was typed, so Cmd+Z brings the old one back */
    var put = function (v) { ta.focus(); ta.select(); if (!document.execCommand("insertText", false, v) || ta.value !== v) ta.value = v; ta.setSelectionRange(0, 0); ta.scrollTop = 0; clearTimeout(t); show(); mark(2); };
    /* the round button: say what you want, and AI writes the text and picks the kind */
    var box = d.querySelector(".dg-c"), fab = d.querySelector(".dg-ai"), ask = box && box.querySelector("textarea"), send = box && box.querySelector("[data-send]"), say = box && box.querySelector("p"), run = null;
    var chat = function (v) { box.hidden = !v; fab.hidden = v; fab.setAttribute("aria-expanded", v); if (v) ask.focus(); else fab.focus(); }, grow = function () { ask.style.height = "36px"; ask.style.height = Math.min(110, Math.max(36, ask.scrollHeight)) + "px"; if (!run) send.disabled = !ask.value.trim(); }, idle = function (msg) { run = null; send.innerHTML = svg("send"); send.setAttribute("aria-label", "Send"); d.querySelector(".dg-b").classList.remove("busy"); say.textContent = msg || ""; say.hidden = !msg; grow(); };
    var write = function () {
      var q = ask.value.trim(); if (run) { run.abort(); return idle(); } if (!q) return; var me = run = new AbortController(); send.disabled = false; send.innerHTML = '<span class="dg-spin"></span>'; send.setAttribute("aria-label", "Stop"); say.hidden = true; d.querySelector(".dg-b").classList.add("busy");
      o.ai(q, T.some(function (x) { return x[1] === ta.value; }) ? "" : ta.value.trim(), me.signal).then(function (v) { if (run !== me || !d.isConnected) return; ask.value = ""; idle(); put(v); ask.focus(); }, function (e) { if (run !== me || !d.isConnected) return; idle(e && e.message || "AI didn\u2019t answer. Try again."); });
    };
    if (ask) { ask.addEventListener("input", grow); ask.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!run) write(); } if (e.key === "Escape") { e.preventDefault(); if (run) { run.abort(); idle(); } chat(false); } }); }
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t != null) { put(T[+b.dataset.t][1]); ta.focus(); }
      if (b.hasAttribute("data-ai")) chat(true); if (b.hasAttribute("data-send")) write();
      if (b.hasAttribute("data-x")) d.close();
      if (b.hasAttribute("data-ok")) { var v = ta.value.trim(); d.close(); if (v) o.onDone(v); }
    });
    ["keydown", "keyup", "paste", "copy", "cut", "input"].forEach(function (n) { d.addEventListener(n, function (e) { e.stopPropagation(); }); });
    d.addEventListener("close", function () { if (run) run.abort(); d.remove(); });
    d.showModal(); show(); mark(1); ta.focus(); ta.setSelectionRange(0, 0);
  }
  /* "" when the text is a diagram that can be drawn, else what's wrong with it */
  function check(src) { return load().then(function (m) { return m.svg(src, false); }).then(function () { return ""; }, function (e) { return why(e) || "It can't be drawn"; }); }
  /* a diagram as a picture, for the canvas: { ok, bad, im, w, h, ready }. Not there yet: then() is called when it is */
  var PIC = {};
  function pic(src, dark, then) {
    var k = (dark ? "d" : "l") + src, e = PIC[k];
    if (!e) {
      e = PIC[k] = { on: [] }; e.ready = load().then(function (m) { return m.svg(src, dark, true); }).then(function (s) {
        var t = document.createElement("template"); t.innerHTML = s; var g = t.content.querySelector("svg"), b = (g.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number); if (!(b[2] > 0 && b[3] > 0)) throw new Error("empty");
        e.w = b[2]; e.h = b[3]; g.setAttribute("width", b[2]); g.setAttribute("height", b[3]); g.style.maxWidth = ""; e.im = new Image(); e.im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(g)); return e.im.decode();
      }).then(function () { e.ok = true; }, function () { e.bad = true; if (!mod) delete PIC[k]; }).then(function () { e.on.forEach(function (f) { f(); }); e.on = []; });
    }
    if (!e.ok && !e.bad && then && e.on.indexOf(then) < 0) e.on.push(then); return e;
  }
  window.HubDiagram = { draw: draw, edit: edit, check: check, pic: pic };
})();
