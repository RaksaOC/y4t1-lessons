/* Our own PDF viewer: pages drawn as they come into view, text you can select and search, links, small page pictures, zoom and turn.
   mount(host, blob, { compact, name, onError, on }) -> { destroy, page, pages }. compact: a file standing in a note. */
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
const HERE = import.meta.url.replace(/[^/]*$/, "").replace(/chunks\/$/, "");
pdfjs.GlobalWorkerOptions.workerSrc = HERE + "pdf.worker.js";

const IC = {
  side: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.500 5v14"/>', prev: '<path d="M14.500 6l-6 6 6 6"/>', next: '<path d="M9.500 6l6 6-6 6"/>', out: '<path d="M6 12h12"/>', in: '<path d="M6 12h12M12 6v12"/>',
  fit: '<path d="M4 7v10M20 7v10M8 12h8M10 9.500L7.500 12l2.500 2.500M14 9.500l2.500 2.500-2.500 2.500"/>', turn: '<path d="M19 12a7 7 0 1 1-2.500-5.400"/><path d="M19.500 3.500v4h-4"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>', dark: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const btn = (k, tip) => `<button type="button" data-p="${k}" aria-label="${tip}" data-tip="${tip}">${ic(k)}</button>`;
let styled = false;
/** The document itself, for reading its text and drawing its pages (lesson-make.js): a pdf.js loading task. */
export const open = async (blob) => pdfjs.getDocument({ data: await blob.arrayBuffer(), cMapUrl: HERE + "pdf/cmaps/", cMapPacked: true, standardFontDataUrl: HERE + "pdf/fonts/", wasmUrl: HERE + "pdf/wasm/", isEvalSupported: false });
function style() {
  if (styled) return; styled = true;
  const s = document.createElement("style");
  s.textContent = `.pv{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:color-mix(in srgb,var(--ink) 7%,var(--bg));color:var(--ink);font:600 13px var(--f-body,system-ui)}
.pv-bar{display:flex;align-items:center;gap:2px;padding:5px 8px;border-bottom:1px solid var(--nb);background:var(--bg);flex:none;min-width:0;container-type:inline-size}.pv-bar button{width:32px;height:32px;border:0;border-radius:8px;background:none;color:inherit;display:grid;place-items:center;padding:0;cursor:pointer;flex:none}.pv-bar button:hover{background:var(--surface-2,rgba(128,128,128,.15))}.pv-bar button.on{background:color-mix(in srgb,var(--acc) 18%,transparent);color:var(--hi,var(--acc))}.pv-bar button:disabled{opacity:.35}.pv-bar svg{width:17px;height:17px}.pv-bar .sp{flex:1}
.pv-pg{display:flex;align-items:center;gap:5px;font-variant-numeric:tabular-nums;color:var(--muted);white-space:nowrap}.pv-pg input{width:40px;height:28px;text-align:center;border:1px solid var(--nb);border-radius:7px;background:var(--bg);color:var(--ink);font:inherit;padding:0}.pv-z{min-width:46px;text-align:center;font-variant-numeric:tabular-nums;color:var(--muted)}
.pv-mid{flex:1;min-height:0;display:flex}.pv-side{width:148px;flex:none;overflow:auto;border-right:1px solid var(--nb);background:var(--bg);padding:12px 0;overscroll-behavior:contain}.pv-side[hidden]{display:none}.pv-side button{display:block;width:104px;margin:0 auto 14px;border:0;padding:0;background:none;color:var(--muted);font:600 11.5px var(--f-body,system-ui);cursor:pointer}.pv-side canvas,.pv-side i{display:block;width:104px;background:#fff;border-radius:4px;box-shadow:0 0 0 1px var(--nb);margin-bottom:5px}.pv-side button.on canvas,.pv-side button.on i{box-shadow:0 0 0 2.5px var(--acc)}.pv-side button.on{color:var(--ink)}
.pv-sc{flex:1;min-width:0;overflow:auto;padding:18px 0 40px;position:relative;overscroll-behavior:contain}.pv-p{position:relative;margin:0 auto 16px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2),0 6px 22px rgba(0,0,0,.14);--scale-round-x:1px;--scale-round-y:1px}.pv-p>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.pv.night .pv-p>canvas,.pv.night .pv-side canvas{filter:invert(.92) hue-rotate(180deg)}.pv.night .pv-p{background:#141414}
.pv .textLayer{position:absolute;inset:0;overflow:clip;opacity:1;line-height:1;text-align:initial;forced-color-adjust:none;transform-origin:0 0;--min-font-size:1;--text-scale-factor:calc(var(--total-scale-factor)*var(--min-font-size));--min-font-size-inv:calc(1/var(--min-font-size))}.pv .textLayer :is(span,br){color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0 0}.pv .textLayer>:not(.markedContent),.pv .textLayer .markedContent span:not(.markedContent){z-index:1;--font-height:0;font-size:calc(var(--text-scale-factor)*var(--font-height));--scale-x:1;--rotate:0deg;transform:rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv))}.pv .textLayer .markedContent{display:contents}.pv .textLayer ::selection{background:rgba(0,102,204,.28)}.pv .textLayer br::selection{background:transparent}
.pv-a{position:absolute;z-index:2;border-radius:3px}.pv-a:hover{background:rgba(0,102,204,.14)}::highlight(pv-hit){background:rgba(255,214,10,.45)}::highlight(pv-now){background:rgba(255,120,0,.65)}
.pv-f{position:absolute;right:14px;top:50px;z-index:5;display:flex;align-items:center;gap:4px;padding:6px;border-radius:12px;background:var(--bg);border:1px solid var(--nb);box-shadow:0 8px 30px rgba(0,0,0,.25)}.pv-f[hidden]{display:none}.pv-f input{width:170px;height:30px;border:1px solid var(--nb);border-radius:8px;background:var(--bg);color:var(--ink);font:500 13px var(--f-body,system-ui);padding:0 9px}.pv-f button{width:28px;height:28px;border:0;background:none;color:inherit;border-radius:7px;cursor:pointer;display:grid;place-items:center;padding:0}.pv-f svg{width:15px;height:15px}.pv-f span{min-width:46px;text-align:center;color:var(--muted);font-variant-numeric:tabular-nums;font-size:12px}
.pv-pw{margin:auto;display:grid;gap:10px;justify-items:center;padding:30px;text-align:center}.pv-pw input{height:36px;border:1px solid var(--nb);border-radius:9px;background:var(--bg);color:var(--ink);padding:0 12px;font:500 14px var(--f-body,system-ui)}
@container (max-width:470px){.pv-bar [data-p=turn],.pv-bar [data-p=dark],.pv-bar .pv-z{display:none}}@container (max-width:350px){.pv-bar [data-p=fit],.pv-bar [data-p=side]{display:none}}`;
  document.head.appendChild(s);
}
const store = (v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem("hub-pdf") || "{}"); localStorage.setItem("hub-pdf", JSON.stringify(v)); } catch { return {}; } };

export async function mount(host, blob, o = {}) {
  style();
  const pref = store() || {}, el = document.createElement("div"); el.className = "pv"; if (pref.night) el.classList.add("night");
  el.innerHTML = `<div class="pv-bar">${btn("side", "Pages")}${btn("prev", "Page before")}<label class="pv-pg"><input inputmode="numeric" aria-label="Page" value="1"><span>/ …</span></label>${btn("next", "Next page")}<span class="sp"></span>${btn("out", "Smaller")}<span class="pv-z">100%</span>${btn("in", "Bigger")}${btn("fit", "Fit the width")}${btn("turn", "Turn")}${btn("dark", "Dark pages")}${btn("find", "Find")}</div><div class="pv-mid"><div class="pv-side" hidden></div><div class="pv-sc" tabindex="0" aria-label="PDF pages"></div></div><div class="pv-f" hidden><input type="text" placeholder="Find in this PDF" aria-label="Find in this PDF"><span></span>${btn("prev", "Match before")}${btn("next", "Next match")}${btn("x", "Close")}</div>`;
  host.replaceChildren(el);
  const $ = (s) => el.querySelector(s), sc = $(".pv-sc"), side = $(".pv-side"), num = $(".pv-pg input"), fbox = $(".pv-f"), fin = $(".pv-f input");
  let dead = false, doc = null, pages = [], scale = 1, fit = true, rot = 0, cur = 1, io = null, sio = null, ro = null, keep = null;
  $('[data-p="dark"]').classList.toggle("on", !!pref.night);
  const task = await open(blob);
  task.onPassword = (give, why) => {
    const w = document.createElement("form"); w.className = "pv-pw"; w.innerHTML = `<b>${why === 2 ? "That password isn\u2019t right" : "This PDF has a password"}</b><input type="password" autocomplete="off" aria-label="Password"><button type="submit" class="btn primary">Open</button>`; sc.replaceChildren(w); w.addEventListener("submit", (e) => { e.preventDefault(); give(w.querySelector("input").value); w.remove(); }); w.querySelector("input").focus();
  };
  const api = { destroy() { dead = true; io && io.disconnect(); sio && sio.disconnect(); ro && ro.disconnect(); clear(); document.removeEventListener("keydown", keys, true); task.destroy(); el.remove(); }, get page() { return cur; }, get pages() { return pages.length; } };
  try { doc = await task.promise; } catch (e) { if (!dead) { el.remove(); o.onError && o.onError(e); } return api; }
  if (dead) return api;
  /* every page starts out the size of the first; the real size is set when it is read */
  const first = await doc.getPage(1), base = first.getViewport({ scale: 1 });
  for (let i = 1; i <= doc.numPages; i++) { const d = document.createElement("div"); d.className = "pv-p"; d.dataset.n = i; pages.push({ n: i, el: d, w: base.width, h: base.height, r: base.rotation, page: i === 1 ? first : null, shown: "", text: null }); }
  sc.replaceChildren(...pages.map((p) => p.el)); $(".pv-pg span").textContent = "/ " + pages.length; if (pages.length < 2) $('[data-p="side"]').hidden = true;
  const dims = (p) => (rot % 180 ? [p.h, p.w] : [p.w, p.h]);
  const box = (p) => { const [w, h] = dims(p); p.el.style.width = Math.floor(w * scale) + "px"; p.el.style.height = Math.floor(h * scale) + "px"; p.el.style.setProperty("--total-scale-factor", scale); p.el.style.setProperty("--scale-factor", scale); };
  function layout() {
    if (dead || !sc.clientWidth) return;
    const p = pages[cur - 1], at = keep || (p ? (sc.scrollTop - p.el.offsetTop) / (p.el.offsetHeight || 1) : 0); keep = null;
    if (fit) scale = Math.max(0.2, Math.min(3, (sc.clientWidth - (sc.clientWidth < 560 ? 16 : 48)) / Math.max(...pages.slice(0, 40).map((x) => dims(x)[0])))); if (fit && !o.compact) scale = Math.min(scale, 1.7);
    pages.forEach(box); $(".pv-z").textContent = Math.round(scale * 100) + "%"; $('[data-p="fit"]').classList.toggle("on", fit); if (p) sc.scrollTop = p.el.offsetTop + at * p.el.offsetHeight; pages.forEach((x) => x.near && draw(x));
  }
  async function draw(p) {
    const key = scale.toFixed(3) + "|" + rot; if (p.shown === key || dead) return; p.shown = key; if (p.job) { p.job.cancel(); p.job = null; }
    try {
      p.page = p.page || await doc.getPage(p.n); const v0 = p.page.getViewport({ scale: 1 }); if (Math.abs(v0.width - p.w) > 1 || Math.abs(v0.height - p.h) > 1) { p.w = v0.width; p.h = v0.height; box(p); }
      const vp = p.page.getViewport({ scale, rotation: (p.page.rotate + rot) % 360 }), dpr = Math.min(3, devicePixelRatio || 1), k = Math.min(dpr, Math.sqrt(16e6 / (vp.width * vp.height))), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(vp.width * k)); c.height = Math.max(1, Math.round(vp.height * k));
      p.job = p.page.render({ canvas: c, viewport: vp, transform: k === 1 ? null : [k, 0, 0, k, 0, 0] }); await p.job.promise; p.job = null; if (dead || p.shown !== key) return;
      const tl = document.createElement("div"); tl.className = "textLayer"; const T = new pdfjs.TextLayer({ textContentSource: p.page.streamTextContent({ includeMarkedContent: true }), container: tl, viewport: vp }); p.el.replaceChildren(c, tl); await T.render(); p.divs = T.textDivs; p.strs = T.textContentItemsStr; if (dead || p.shown !== key) return;
      for (const a of await p.page.getAnnotations({ intent: "display" })) if (a.subtype === "Link" && (a.url || a.dest)) { const r = vp.convertToViewportRectangle(a.rect), l = document.createElement("a"); l.className = "pv-a"; l.style.cssText = `left:${Math.min(r[0], r[2])}px;top:${Math.min(r[1], r[3])}px;width:${Math.abs(r[0] - r[2])}px;height:${Math.abs(r[1] - r[3])}px`; if (a.url) { l.href = a.url; l.target = "_blank"; l.rel = "noopener noreferrer"; } else { l.href = "#"; l.addEventListener("click", (e) => { e.preventDefault(); toDest(a.dest); }); } p.el.appendChild(l); }
      marks();
    } catch (e) { if (e && e.name !== "RenderingCancelledException") p.shown = ""; }
  }
  function drop(p) { if (p.job) { p.job.cancel(); p.job = null; } p.shown = ""; p.divs = null; p.el.replaceChildren(); }
  async function toDest(d) { try { const x = typeof d === "string" ? await doc.getDestination(d) : d, i = await doc.getPageIndex(x[0]); go(i + 1); } catch { /* a link to nowhere */ } }
  io = new IntersectionObserver((es) => es.forEach((e) => { const p = pages[e.target.dataset.n - 1]; p.near = e.isIntersecting; if (p.near) draw(p); else if (p.shown) drop(p); }), { root: sc, rootMargin: "900px 0px" }); 
  function go(n, smooth) { n = Math.max(1, Math.min(pages.length, n)); sc.scrollTo({ top: pages[n - 1].el.offsetTop - 12, behavior: smooth ? "smooth" : "auto" }); seen(n); }
  function seen(n) { cur = n; if (document.activeElement !== num) num.value = n; $('[data-p="prev"]').disabled = n < 2; $('[data-p="next"]').disabled = n >= pages.length; for (const b of side.children) { const on = +b.dataset.n === n; if (on && !b.classList.contains("on")) b.scrollIntoView({ block: "nearest" }); b.classList.toggle("on", on); } }
  sc.addEventListener("scroll", () => { const y = sc.scrollTop + sc.clientHeight * 0.4; let n = 1; for (const p of pages) { if (p.el.offsetTop > y) break; n = p.n; } if (n !== cur) seen(n); }, { passive: true });
  function zoom(d, at) { const Z = [0.25, 0.33, 0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4], n = d > 0 ? Z.find((z) => z > scale + 0.01) : [...Z].reverse().find((z) => z < scale - 0.01); if (!n) return; fit = false; const p = pages[cur - 1]; keep = (sc.scrollTop - p.el.offsetTop) / p.el.offsetHeight; scale = n; layout(); }
  /* small pictures of the pages, drawn as they are scrolled to */
  function thumbs() {
    if (side.firstChild) return; for (const p of pages) { const b = document.createElement("button"); b.type = "button"; b.dataset.n = p.n; b.innerHTML = `<i style="aspect-ratio:${p.w}/${p.h}"></i>${p.n}`; b.addEventListener("click", () => go(p.n)); side.appendChild(b); }
    sio = new IntersectionObserver((es) => es.forEach(async (e) => { if (!e.isIntersecting) return; sio.unobserve(e.target); try { const g = await doc.getPage(+e.target.dataset.n), v = g.getViewport({ scale: 1 }), vp = g.getViewport({ scale: 208 / v.width }), c = document.createElement("canvas"); c.width = 208; c.height = Math.round(vp.height); await g.render({ canvas: c, viewport: vp }).promise; const i = e.target.querySelector("i"); if (i) i.replaceWith(c); } catch { /* closed meanwhile */ } }), { root: side, rootMargin: "300px 0px" }); [...side.children].forEach((b) => sio.observe(b)); seen(cur);
  }
  /* find: the whole document is read once, matches are marked on the pages that are drawn */
  let hits = [], at = -1, q = "", run = 0;
  const HL = window.CSS && CSS.highlights && window.Highlight;
  function clear() { if (HL) { CSS.highlights.delete("pv-hit"); CSS.highlights.delete("pv-now"); } }
  async function textOf(p) { if (p.text == null) { p.page = p.page || await doc.getPage(p.n); const c = await p.page.getTextContent({ includeMarkedContent: true }); p.items = c.items.filter((i) => i.str !== undefined).map((i) => i.str); p.text = p.items.join("").toLowerCase(); } return p.text; }
  function range(p, from, len) { if (!p.divs) return null; const r = document.createRange(); let i = 0, n = 0, a = false; for (; n < p.divs.length; n++) { const s = p.strs[n], t = p.divs[n].firstChild; if (!a && from < i + s.length && t) { r.setStart(t, from - i); a = true; } if (a && from + len <= i + s.length && t) { r.setEnd(t, from + len - i); return r; } i += s.length; } return null; }
  function marks() { if (!HL || !q) return; const all = new Highlight(), one = new Highlight(); hits.forEach((h, i) => { const r = range(pages[h.n - 1], h.i, q.length); if (r) (i === at ? one : all).add(r); }); CSS.highlights.set("pv-hit", all); CSS.highlights.set("pv-now", one); }
  async function search(v) { q = v.trim().toLowerCase(); hits = []; at = -1; clear(); const my = ++run, say = $(".pv-f span"); if (!q) { say.textContent = ""; return; } for (const p of pages) { const t = await textOf(p); if (my !== run || dead) return; for (let i = t.indexOf(q); i >= 0 && hits.length < 2000; i = t.indexOf(q, i + q.length)) { hits.push({ n: p.n, i }); if (hits.length === 1) { at = 0; show(); } } } say.textContent = hits.length ? at + 1 + " / " + hits.length : "None"; marks(); }
  function show() { const h = hits[at]; if (!h) return; $(".pv-f span").textContent = at + 1 + " / " + hits.length; const p = pages[h.n - 1]; marks(); const r = range(p, h.i, q.length); if (r) { const b = r.getBoundingClientRect(), s = sc.getBoundingClientRect(); if (b.top < s.top + 40 || b.bottom > s.bottom - 40) sc.scrollTop += b.top - s.top - s.height / 3; } else { go(h.n); let n = 0; const wait = () => { if (dead || n++ > 30 || hits[at] !== h) return; if (p.divs) show(); else setTimeout(wait, 80); }; setTimeout(wait, 80); } }
  const step = (d) => { if (hits.length) { at = (at + d + hits.length) % hits.length; show(); } }, find = (on) => { fbox.hidden = !on; $('.pv-bar [data-p="find"]').classList.toggle("on", on); if (on) { fin.focus(); fin.select(); } else { q = ""; run++; clear(); } };
  let ft = 0; fin.addEventListener("input", () => { clearTimeout(ft); ft = setTimeout(() => search(fin.value), 220); }); fin.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); } if (e.key === "Escape") { e.preventDefault(); find(false); sc.focus(); } });
  fbox.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) ({ prev: () => step(-1), next: () => step(1), x: () => find(false) })[b.dataset.p](); });
  $(".pv-bar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]"); if (!b) return; const k = b.dataset.p;
    if (k === "side") { side.hidden = !side.hidden; b.classList.toggle("on", !side.hidden); if (!side.hidden) thumbs(); requestAnimationFrame(layout); }
    if (k === "prev") go(cur - 1); if (k === "next") go(cur + 1); if (k === "out") zoom(-1); if (k === "in") zoom(1); if (k === "fit") { fit = !fit || scale < 0.2; layout(); } if (k === "turn") { rot = (rot + 90) % 360; layout(); }
    if (k === "dark") { const n = el.classList.toggle("night"); b.classList.toggle("on", n); store({ ...store(), night: n }); } if (k === "find") find(fbox.hidden);
  });
  num.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); num.blur(); go(parseInt(num.value, 10) || cur); } }); num.addEventListener("focus", () => num.select()); num.addEventListener("blur", () => { num.value = cur; });
  /* keys work while the viewer has the focus, or when it is the open file */
  function keys(e) {
    const t = e.target, mine = el.contains(t) || (!o.compact && t === document.body); if (!mine || /^(INPUT|TEXTAREA)$/.test(t.tagName)) return; const m = e.metaKey || e.ctrlKey;
    if (m && e.key.toLowerCase() === "f") { e.preventDefault(); e.stopPropagation(); find(true); } else if (m && /^[=+]$/.test(e.key)) { e.preventDefault(); zoom(1); } else if (m && e.key === "-") { e.preventDefault(); zoom(-1); } else if (m && e.key === "0") { e.preventDefault(); fit = true; layout(); }
    else if (!m && (e.key === "ArrowRight" || e.key === "PageDown")) { e.preventDefault(); go(cur + 1); } else if (!m && (e.key === "ArrowLeft" || e.key === "PageUp")) { e.preventDefault(); go(cur - 1); } else if (t === document.body && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); sc.scrollTop += e.key === "ArrowDown" ? 60 : -60; }
  }
  document.addEventListener("keydown", keys, true);
  sc.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (Date.now() - (sc._z || 0) < 90) return; sc._z = Date.now(); zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  let rw = 0; ro = new ResizeObserver(() => { if (sc.clientWidth !== rw) { rw = sc.clientWidth; if (fit) layout(); } }); layout(); ro.observe(sc); pages.forEach((p) => io.observe(p.el)); seen(1);
  return api;
}
