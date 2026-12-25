/* Search the open project: one bar in the middle, like the one on the projects page. Typing finds folders, notes and files by their words;
   Enter opens the row chosen with the arrows, and with none chosen asks the AI, whose answer comes in a box under the bar (ask-all.js).
   HubFind.open({ name, rows(v) -> [{ icon, name, side, go }], only(id), go(src) }), called by notes/app */
(function () {
  "use strict";
  var D = null;
  var css = document.createElement("style");
  css.textContent = "dialog.fd{width:min(640px,calc(100vw - 24px));max-width:none;max-height:none;margin:min(16vh,150px) auto auto;padding:0;border:0;background:none;color:var(--ink);overflow:visible;font:15px/1.5 var(--f-body,system-ui)}dialog.fd::backdrop{background:rgba(0,0,0,.45)}" +
    ".fd-in{border:1px solid var(--nb);border-radius:16px;background:var(--pop-bg,var(--bg));box-shadow:0 20px 60px rgba(0,0,0,.4);overflow:hidden}.fd form{display:flex;align-items:center;gap:12px;height:60px;padding:0 10px 0 18px}.fd form>svg{width:21px;height:21px;flex:none;color:var(--muted)}" +
    ".fd input{flex:1;min-width:0;height:100%;padding:0;border:0!important;outline:none!important;box-shadow:none!important;background:none!important;color:inherit;font:500 18px/1.3 var(--f-body,system-ui)}.fd input::placeholder{color:var(--muted)}" +
    ".fd form button{height:38px;padding:0 14px;border:0;border-radius:10px;background:var(--surface-2);color:inherit;font:700 13.5px var(--f-body,system-ui);cursor:pointer}.fd form button:hover{background:color-mix(in srgb,var(--ink) 15%,var(--bg))}" +
    ".fd-l{max-height:min(400px,50vh);overflow-y:auto;overscroll-behavior:contain;padding:6px;border-top:1px solid var(--nb)}.fd-l[hidden]{display:none}.fd-r{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:9px;cursor:pointer}.fd-r[aria-selected=true],.fd-r:hover{background:var(--surface-2)}.fd-r svg{width:19px;height:19px;flex:none}.fd-r b{min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fd-r small{margin-left:auto;flex:none;max-width:40%;font-size:12.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".fd .aa{margin-top:10px;box-shadow:0 20px 60px rgba(0,0,0,.4)}.fd .aa-log{max-height:min(520px,calc(100dvh - min(16vh,150px) - 110px))}" +
    "@media(max-width:600px){dialog.fd{margin-top:calc(env(safe-area-inset-top,0px) + 12px)}.fd .aa-log{max-height:calc(100dvh - 120px)}.fd input{font-size:16px}}";
  document.head.appendChild(css);
  function need(has, src) { return window[has] ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function open(o) {
    if (D) return; var d = D = document.createElement("dialog"), pick = -1, L = [], ans = null; d.className = "fd"; d.setAttribute("aria-label", "Search " + o.name);
    d.innerHTML = '<div class="fd-in"><form role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg><input type="text" maxlength="200" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="fd-l"><button title="Ask the AI (Enter)">Ask</button></form><div class="fd-l" id="fd-l" role="listbox" aria-label="Found"></div></div><div hidden></div>';
    var q = d.querySelector("input"), list = d.querySelector(".fd-l"), box = d.lastChild; q.placeholder = "Search or ask " + o.name; q.setAttribute("aria-label", q.placeholder);
    var word = function () { return q.value.replace(/\s+/g, " ").trim(); };
    function mark() { q.removeAttribute("aria-activedescendant"); [].forEach.call(list.children, function (r, i) { r.setAttribute("aria-selected", i === pick); if (i === pick) { r.scrollIntoView({ block: "nearest" }); q.setAttribute("aria-activedescendant", r.id); } }); }
    function find() {
      pick = -1; L = o.rows(word()); list.hidden = !L.length || (!word() && !box.hidden); q.setAttribute("aria-expanded", String(!list.hidden));
      list.replaceChildren.apply(list, L.map(function (x, i) { var r = document.createElement("div"), b = document.createElement("b"); r.className = "fd-r"; r.id = "fd-" + i; r.setAttribute("role", "option"); r.innerHTML = x.icon; b.textContent = x.name; r.appendChild(b); if (x.side) { var s = document.createElement("small"); s.textContent = x.side; r.appendChild(s); } r.addEventListener("pointerdown", function (e) { e.preventDefault(); }); r.addEventListener("click", function () { d.close(); x.go(); }); return r; })); mark();
    }
    function ask(v) {
      need("AskAll", "/features/ask/ask-all.js").then(function () { if (D !== d) return; ans = ans || AskAll.mount(box, { only: o.only, none: "Nothing about that in this project.", go: function (s) { d.close(); o.go(s); }, closed: function () { find(); q.focus(); } }); q.value = ""; ans.ask(v); find(); if (matchMedia("(pointer:coarse)").matches) q.blur(); else q.focus(); }, function () { q.setCustomValidity("No connection."); q.reportValidity(); setTimeout(function () { q.setCustomValidity(""); }, 2500); });
    }
    q.addEventListener("input", find);
    q.addEventListener("keydown", function (e) { var n = L.length; if ((e.key === "ArrowDown" || e.key === "ArrowUp") && n && !list.hidden) { e.preventDefault(); pick = pick < 0 ? (e.key === "ArrowDown" ? 0 : n - 1) : (pick + (e.key === "ArrowDown" ? 1 : -1) + n) % n; mark(); } if (e.key === "Escape" && q.value) { e.preventDefault(); q.value = ""; find(); } });
    d.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); if (!list.hidden && list.children[pick]) return list.children[pick].click(); var v = word(); if (v) ask(v); else q.focus(); });
    d.addEventListener("keydown", function (e) { e.stopPropagation(); }); d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); d.addEventListener("close", function () { if (ans) ans.close(); D = null; d.remove(); });
    document.body.appendChild(d); d.showModal(); find(); q.focus();
  }
  window.HubFind = { open: open };
})();
