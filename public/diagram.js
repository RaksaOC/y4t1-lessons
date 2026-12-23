/* Diagrams written as text (Mermaid), in notes. HubDiagram.draw(host, src) shows one; HubDiagram.edit({ src, onDone }) opens the
   editor: text on the left, the picture beside it as you type, and a starter for each kind. */
(function () {
  "use strict";
  var base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var T = [
    ["Flowchart", "flowchart LR\n  A[Start] --> B{Is it raining?}\n  B -- Yes --> C[Take an umbrella]\n  B -- No --> D[Walk]\n  C --> E[Class]\n  D --> E"],
    ["Steps between people", "sequenceDiagram\n  participant B as Browser\n  participant S as Server\n  B->>S: Send the form\n  S-->>B: Saved\n  Note over B,S: The page updates"],
    ["Timeline", "timeline\n  title Landsat\n  1972 : Landsat 1\n  1984 : Landsat 5\n  2013 : Landsat 8\n  2021 : Landsat 9"],
    ["Classes", "classDiagram\n  Satellite <|-- Landsat\n  Satellite : +name\n  Satellite : +orbit()\n  Landsat : +bands"],
    ["States", "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> Idle : stop\n  Running --> [*]"],
    ["Tables and links", "erDiagram\n  STUDENT ||--o{ NOTE : writes\n  STUDENT {\n    int id\n    string name\n  }\n  NOTE {\n    int id\n    string title\n  }"],
    ["Schedule", "gantt\n  title Group project\n  dateFormat YYYY-MM-DD\n  section Plan\n  Research :a, 2027-01-04, 5d\n  section Build\n  Write :after a, 7d"],
    ["Pie chart", "pie title Study time\n  \"Reading\" : 45\n  \"Practice\" : 35\n  \"Review\" : 20"]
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
  function css() {
    if (document.getElementById("dg-css")) return; var s = document.createElement("style"); s.id = "dg-css";
    s.textContent = ".dg{padding:14px;text-align:center;overflow:auto}.dg svg{max-width:100%;height:auto}.dg-err{color:var(--muted);font-size:13px;text-align:left}.dg-err pre{white-space:pre-wrap;font-size:12px;margin:6px 0 0}" +
      "dialog.dg-dlg{width:min(1080px,95vw);max-height:90vh;border:1px solid var(--nb);border-radius:16px;background:var(--bg);color:var(--ink);padding:0;overflow:hidden}dialog.dg-dlg::backdrop{background:rgba(0,0,0,.5)}.dg-h{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--nb)}.dg-h b{flex:1;font-size:16px}.dg-h button,.dg-t button{font:650 13px var(--f-body,system-ui);cursor:pointer;color:var(--ink);background:none;border:1px solid var(--nb);border-radius:9px;padding:7px 13px}.dg-h .pri{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}" +
      ".dg-t{display:flex;gap:6px;overflow-x:auto;padding:10px 16px;scrollbar-width:none}.dg-t button{flex:none;border-radius:99px;padding:5px 12px;font-size:12.5px}.dg-t button:hover{border-color:var(--acc)}.dg-b{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;padding:0 16px 16px;height:min(56vh,520px)}.dg-b textarea{box-sizing:border-box;width:100%;height:100%;resize:none;border:1px solid var(--nb)!important;border-radius:12px;padding:12px;background:var(--surface-2)!important;color:var(--ink)!important;font:13px/1.55 var(--f-mono,monospace);outline:none}.dg-b textarea:focus{border-color:var(--acc)!important}.dg-b .dg{border:1px solid var(--nb);border-radius:12px;display:grid;place-items:center}" +
      "@media (max-width:700px){.dg-b{grid-template-columns:1fr;grid-template-rows:1fr 1fr;height:62vh}}";
    document.head.appendChild(s);
  }
  css();
  function edit(o) {
    var d = document.createElement("dialog"); d.className = "dg-dlg";
    d.innerHTML = '<div class="dg-h"><b>Diagram</b><button type="button" data-x>Cancel</button><button type="button" class="pri" data-ok>' + (o.src ? "Done" : "Add to the note") + '</button></div><div class="dg-t">' + T.map(function (t, i) { return '<button type="button" data-t="' + i + '">' + t[0] + "</button>"; }).join("") + '</div><div class="dg-b"><textarea class="ta-plain" spellcheck="false" aria-label="Diagram text"></textarea><div class="dg" aria-live="polite"></div></div>';
    document.body.appendChild(d); var ta = d.querySelector("textarea"), pv = d.querySelector(".dg"), t = 0; ta.value = o.src || T[0][1];
    var show = function () { if (ta.value.trim()) draw(pv, ta.value); else pv.innerHTML = ""; };
    ta.addEventListener("input", function () { clearTimeout(t); t = setTimeout(show, 350); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end"); } if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); d.querySelector("[data-ok]").click(); } });
    var undo = null;
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t != null) { undo = ta.value; ta.value = T[+b.dataset.t][1]; show(); ta.focus(); }
      if (b.hasAttribute("data-x")) d.close();
      if (b.hasAttribute("data-ok")) { var v = ta.value.trim(); d.close(); if (v) o.onDone(v); }
    });
    ["keydown", "keyup", "paste", "copy", "cut", "input"].forEach(function (n) { d.addEventListener(n, function (e) { e.stopPropagation(); }); });
    d.addEventListener("close", function () { d.remove(); });
    d.showModal(); show(); ta.focus();
  }
  /* "" when the text is a diagram that can be drawn, else what's wrong with it */
  function check(src) { return load().then(function (m) { return m.svg(src, false); }).then(function () { return ""; }, function (e) { return why(e) || "It can't be drawn"; }); }
  window.HubDiagram = { draw: draw, edit: edit, check: check };
})();
