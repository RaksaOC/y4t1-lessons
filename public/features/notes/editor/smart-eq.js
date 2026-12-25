/* Smart equation: a box in the note for maths typed the way you'd say it, one line per step.
   It shows as an equation while you type (MathRead), and Format sends the text to the AI, which writes it properly.
   It is saved as an ordinary equation that also remembers your words (data-src), so every other part of the app
   (share, print, export) sees an equation and a click brings your words back.
   SmartEq.open(span, { ask(text, bad) -> Promise of LaTeX, stop(), save(), gone(span), after(span), keys(span) }) */
(function () {
  "use strict";
  var on = null;
  var IC = { spark: '<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="currentColor" stroke="none"/>', keys: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>' };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; }
  function css() {
    if (document.getElementById("sq-css")) return; var s = document.createElement("style"); s.id = "sq-css";
    s.textContent = ".math.smart-on,[contenteditable=true] .math.smart-on:hover{display:block;background:none;text-align:left;padding:0;overflow:visible;cursor:default}" +
      ".sq{display:block;box-sizing:border-box;margin:.4em 0;border:1px solid var(--nb,rgba(128,128,128,.35));border-radius:14px;background:var(--bg,#fff);color:var(--ink,#111);font:15px/1.6 var(--f-body,system-ui);overflow:hidden}.sq:focus-within{border-color:var(--acc,#06c)}" +
      ".sq textarea{display:block;width:100%;box-sizing:border-box;border:0!important;outline:0!important;box-shadow:none!important;background:none!important;color:inherit!important;font:inherit;padding:12px 14px;resize:none;min-height:52px;max-height:46vh}.sq textarea::placeholder{color:var(--muted,#888);opacity:.75}" +
      ".sq-v{display:block;border-top:1px solid var(--nb,rgba(128,128,128,.25));padding:6px 14px;overflow-x:auto;overflow-y:hidden;text-align:center;transition:opacity .15s}.sq-v:empty{display:none}.sq.busy .sq-v{opacity:.45}.sq-v .katex-display{margin:.45em 0}" +
      ".sq-e{display:block;padding:0 14px 8px;font-size:13px;color:#e5484d}.sq-e:empty{display:none}" +
      ".sq-b{display:flex;align-items:center;gap:4px;padding:6px 8px 8px}.sq-b i{flex:1}.sq button{font:inherit;font-size:13px;font-weight:650;color:inherit;border:0;background:none;border-radius:9px;height:32px;padding:0 11px;display:inline-flex;align-items:center;gap:6px;cursor:pointer}.sq button:hover{background:var(--surface-2,#eee)}.sq button svg{width:16px;height:16px}.sq button.sq-ib{width:32px;padding:0;justify-content:center;color:var(--muted,#777)}" +
      ".sq button.sq-go{background:var(--acc,#06c);color:var(--on-acc,#fff)}.sq button.sq-go:hover{filter:brightness(1.08)}.sq button:disabled{opacity:.45;cursor:default}" +
      "@media (prefers-reduced-motion:no-preference){.sq.busy .sq-go svg{animation:sq-s 1s linear infinite}@keyframes sq-s{to{transform:rotate(360deg)}}}@media (pointer:coarse){.sq button{height:38px}.sq button.sq-ib{width:38px}.sq textarea{font-size:16px}}";
    document.head.appendChild(s);
  }
  /* what comes back should be bare LaTeX, but may still wear a fence or brackets */
  function bare(t) { return String(t || "").trim().replace(/^```[a-z]*\s*|\s*```$/gi, "").trim().replace(/^\\\[|\\\]$|^\$\$|\$\$$/g, "").replace(/^\\\(([\s\S]*)\\\)$/, "$1").replace(/\\begin\{(align|gather)\*?\}/g, "\\begin{$1ed}").replace(/\\end\{(align|gather)\*?\}/g, "\\end{$1ed}").trim(); }
  function bad(tex) { return !tex || /katex-error|color:#e03131/.test(HubMath.html(tex, true)); }
  function close() {
    if (!on) return; var o = on, src = o.ta.value.trim(); on = null; clearTimeout(o.t); document.removeEventListener("pointerdown", o.out, true); if (o.busy) o.api.stop();
    var m = o.m; m.classList.remove("smart-on"); m._drawn = ""; if (!m.isConnected) return;
    if (!src) { m.replaceChildren(); return o.api.gone(m); }
    keep(o); HubMath.draw(m); o.api.save();
  }
  /* the words, and the equation that goes with them: the AI's while the words are the same, our own reading of them after a change */
  function keep(o) { var src = o.ta.value.trim(); if (src !== o.was) { o.was = src; o.tex = MathRead.lines(src); } if (src) { o.m.setAttribute("data-src", src.slice(0, 2000)); o.m.setAttribute("data-tex", o.tex); } }
  function open(m, api) {
    if (on && on.m === m) return on.ta.focus(); close(); css(); HubMath.close();
    var box = document.createElement("span"); box.className = "sq";
    box.innerHTML = '<textarea class="ta-plain" rows="2" maxlength="2000" spellcheck="false" aria-label="Type the equation your way"></textarea><span class="sq-v" aria-live="polite"></span><span class="sq-e" role="alert"></span>' +
      '<span class="sq-b"><button type="button" class="sq-ib" data-a="del" aria-label="Delete the equation" title="Delete">' + svg("trash") + '</button><button type="button" class="sq-ib" data-a="keys" aria-label="Maths keyboard" title="Maths keyboard">' + svg("keys") + '</button><i></i><button type="button" data-a="done">Done</button><button type="button" class="sq-go" data-a="go" title="' + (/Mac|iP/.test(navigator.platform) ? "\u2318" : "Ctrl+") + '\u21b5">' + svg("spark") + "<span>Format</span></button></span>";
    var ta = box.querySelector("textarea"), v = box.querySelector(".sq-v"), er = box.querySelector(".sq-e"), go = box.querySelector(".sq-go");
    ta.placeholder = "force = mass times acceleration\nF = d/dt (mv) = m dv/dt + v dm/dt";
    ta.value = m.getAttribute("data-src") || ""; m.setAttribute("data-block", "1"); m.contentEditable = "false"; m.classList.add("smart-on"); m.replaceChildren(box);
    var o = on = { m: m, ta: ta, api: api, was: ta.value.trim(), tex: m.getAttribute("data-tex") || "", t: 0, busy: false };
    if (o.was && !o.tex) o.was = "";
    var grow = function () { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };
    var show = function () { var ok = !!ta.value.trim(); v.innerHTML = ok && o.tex ? HubMath.html(o.tex, true) : ""; go.disabled = !ok; };
    var busy = function (b) { o.busy = b; box.classList.toggle("busy", b); ta.readOnly = b; go.lastChild.textContent = b ? "Stop" : "Format"; };
    var format = function () {
      if (o.busy) { busy(false); return api.stop(); } var src = ta.value.trim(); if (!src) return; er.textContent = ""; busy(true);
      api.ask(src).then(function (t) { t = bare(t); return bad(t) ? api.ask(src, t || "(nothing)").then(bare) : t; }).then(function (t) {
        if (on !== o || !o.busy) return; busy(false); if (bad(t)) { er.textContent = "That didn't come out right. Try wording it another way."; return; }
        o.tex = t; o.was = src; close(); api.after(m);
      }).catch(function (e) { if (on !== o || !o.busy) return; busy(false); if (e && e.name !== "AbortError") er.textContent = e.message || "The AI couldn't answer right now."; });
    };
    ta.addEventListener("input", function () { er.textContent = ""; grow(); keep(o); show(); clearTimeout(o.t); o.t = setTimeout(api.save, 500); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"), a = b && b.dataset.a; if (!a) return;
      if (a === "go") format(); else if (a === "done") { close(); if (m.isConnected) api.after(m); } else if (a === "del") { ta.value = ""; close(); } else if (a === "keys") { if (!ta.value.trim()) return api.keys(m, close); close(); api.keys(m); }
    });
    box.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); format(); } else if (e.key === "Escape") { e.preventDefault(); if (o.busy) format(); else { close(); if (m.isConnected) api.after(m); } } else if (e.key === "Backspace" && !ta.value && e.target === ta) { e.preventDefault(); close(); } });
    /* the editor around it mustn't take these for its own */
    ["keydown", "keyup", "keypress", "beforeinput", "input", "paste", "copy", "cut", "drop", "dragstart", "mousedown", "mouseup", "click", "dblclick", "compositionstart", "compositionend", "contextmenu", "focusin", "focusout"].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
    o.out = function (e) { if (!m.contains(e.target) && !o.busy) close(); };
    document.addEventListener("pointerdown", o.out, true);
    HubMath.load().then(function () { if (on === o) show(); }, function () {});
    grow(); show(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  window.SmartEq = { open: open, close: close };
})();
