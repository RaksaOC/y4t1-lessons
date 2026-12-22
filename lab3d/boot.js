/* Loads a lesson's 3D labs only when the reader gets near one: three.js and the scene code are fetched
   then, never on page load. Each <div class="lab3d" data-scene="name"> becomes that scene. */
(function () {
  var els = document.querySelectorAll(".lab3d[data-scene]");
  if (!els.length) return;
  var me = document.currentScript, base = me && me.src ? me.src.replace(/[^/]*$/, "") : "lab3d/";
  var css =
    ".lab3d{display:grid;gap:12px;min-width:0}" +
    ".l3-box{position:relative;width:100%;aspect-ratio:16/10;max-height:72vh;min-height:280px;border:var(--bw15,1.5px) solid var(--box,var(--ink));background:var(--bg);overflow:hidden}" +
    ".l3-box canvas{display:block;width:100%;height:100%;cursor:grab;outline:none}" +
    ".l3-box canvas:active{cursor:grabbing}" +
    ".l3-box canvas:focus-visible{outline:3px solid var(--ink);outline-offset:-3px}" +
    ".l3-labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}" +
    ".l3-pin{position:absolute;left:0;top:0;font:600 11px/1.2 var(--f-mono,ui-monospace,monospace);color:var(--ink);white-space:nowrap;padding:2px 6px;background:color-mix(in srgb,var(--bg) 80%,transparent);border:1px solid var(--line);margin:-26px 0 0 8px;transition:opacity .15s}" +
    ".l3-pin.ground{margin:-24px 0 0 6px}.l3-pin.sun{border-color:transparent;background:none;color:var(--muted)}" +
    ".l3-pin.sel{background:var(--ink);color:var(--bg);border-color:var(--ink)}" +
    ".l3-tools{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:4px}" +
    ".l3-tool{width:30px;height:30px;font:700 16px/1 var(--f-body,system-ui);border:var(--bw15,1.5px) solid var(--box,var(--ink));background:var(--bg);color:var(--ink);cursor:pointer;padding:0}" +
    ".l3-tool:hover{background:var(--surface-2)}.l3-tool:focus-visible{outline:3px solid var(--ink);outline-offset:2px}" +
    ".l3-hint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);font-size:12px;padding:4px 10px;background:var(--ink);color:var(--bg);opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}" +
    ".l3-hint.on{opacity:.92}" +
    ".l3-wait{aspect-ratio:16/10;max-height:72vh;min-height:240px;display:grid;place-items:center;border:1.5px dashed var(--line);color:var(--muted);font-size:13px;text-align:center;padding:12px}" +
    ".l3-legend{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12.5px;color:var(--muted)}" +
    ".l3-legend i{display:inline-block;width:16px;height:3px;vertical-align:middle;margin-right:6px}.l3-legend i.sw{height:10px;width:12px}" +
    ".l3-card{border:var(--bw15,1.5px) solid var(--box,var(--ink));padding:10px 12px;font-size:14px;display:grid;gap:4px}" +
    ".l3-card b{font-size:15px}.l3-card .k{font-size:11px;font-weight:var(--w-lbl,800);text-transform:var(--lbl-tt,uppercase);letter-spacing:.05em;color:var(--muted)}" +
    ".l3-2col{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px;align-items:start}" +
    "@media (max-width:760px){.l3-2col{grid-template-columns:1fr}}" +
    ".l3-img{border:var(--bw15,1.5px) solid var(--box,var(--ink));background:var(--surface-2);display:grid;gap:6px;padding:8px}" +
    ".l3-img canvas{width:100%;height:auto;image-rendering:pixelated;display:block;background:#000}" +
    ".l3-img .k{font-size:11px;font-weight:var(--w-lbl,800);text-transform:var(--lbl-tt,uppercase);letter-spacing:.05em;color:var(--muted)}" +
    ".l3-range{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.l3-range input{width:min(260px,100%)}" +
    ".l3-still{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:none}" +
    "@media print{.l3-box canvas,.l3-tools,.l3-hint,.l3-labels{display:none}.l3-still{display:block}}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  function webgl() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
  }
  function start(el) {
    if (!webgl()) { el.innerHTML = '<p class="msg">This 3D model needs WebGL, which is turned off or not supported in this browser.</p>'; return; }
    el.innerHTML = '<div class="l3-wait">Loading the 3D model…</div>';
    import(base + "scenes/" + el.getAttribute("data-scene") + ".js")
      .then(function (m) { el.l3 = m.default(el); })
      .catch(function (err) {
        if (window.console) console.error(err);
        el.innerHTML = '<p class="msg">The 3D model couldn\'t load. Check your connection and reload the page.</p>';
      });
  }
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } });
  }, { rootMargin: "500px 0px" }) : null;
  Array.prototype.forEach.call(els, function (el) {
    el.innerHTML = '<div class="l3-wait">The 3D model loads when you scroll here.</div>';
    if (io) io.observe(el); else start(el);
  });
})();
