/* "What's in this note": every picture, file, canvas, diagram, video and link of the open note, one by one, to look at, find in the
   note or download on its own. NoteParts.open(api) */
(function () {
  "use strict";
  var done = false;
  function css() {
    if (done) return; done = true; var s = document.createElement("style");
    s.textContent = ".nprt-dlg{width:min(860px,calc(100vw - 32px))}.nprt-t{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.nprt-t button{border:1px solid var(--nb);background:none;color:var(--muted);border-radius:99px;padding:6px 13px;font:650 12.5px var(--f-body,system-ui);cursor:pointer}.nprt-t button.on{background:var(--ink);border-color:var(--ink);color:var(--bg)}.nprt-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:14px;max-height:62vh;overflow:auto;padding:2px}" +
      ".nprt-c{border:1px solid var(--nb);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;min-width:0;background:var(--bg)}.nprt-v{height:122px;border:0;padding:0;width:100%;display:grid;place-items:center;background:color-mix(in srgb,var(--ink) 5%,var(--bg));overflow:hidden;cursor:zoom-in;color:inherit}.nprt-v>img,.nprt-v>canvas{width:100%;height:100%;object-fit:contain;display:block}.nprt-v>img.nprt-f{object-fit:cover}.nprt-v>svg.fi,.nprt-v>svg.big{width:40px;height:40px}.nprt-v .dg{width:100%;height:100%;display:grid;place-items:center;padding:8px}.nprt-v .dg svg{max-width:100%!important;max-height:106px;width:auto;height:auto}" +
      ".nprt-n{padding:9px 6px 8px 12px;display:flex;align-items:center;gap:2px}.nprt-n div{flex:1;min-width:0}.nprt-n b,.nprt-n small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nprt-n b{font-size:13px;font-weight:650}.nprt-n small{font-size:11.5px;color:var(--muted)}.nprt-n button{width:30px;height:30px;border:0;border-radius:8px;background:none;color:var(--muted);display:grid;place-items:center;cursor:pointer;padding:0;flex:none}.nprt-n button:hover{background:var(--surface-2);color:var(--ink)}.nprt-n button svg{width:16px;height:16px}.nprt-e{color:var(--muted);padding:26px 0;text-align:center}.nprt-hit{animation:nprt-hit 1.8s ease-out}@keyframes nprt-hit{0%,60%{outline:3px solid var(--acc);outline-offset:4px}100%{outline:3px solid transparent;outline-offset:4px}}"; document.head.appendChild(s);
  }
  function save(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  /* a drawing as a PNG, twice as sharp as it is shown */
  function svgPng(svg) { var c = svg.cloneNode(true), r = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal, w = vb && vb.width || r.width || 800, h = vb && vb.height || r.height || 500; c.setAttribute("width", w * 2); c.setAttribute("height", h * 2); c.style.cssText = ""; return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { var k = document.createElement("canvas"); k.width = w * 2; k.height = h * 2; var g = k.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, k.width, k.height); g.drawImage(im, 0, 0, k.width, k.height); try { k.toBlob(function (b) { if (b) ok(b); else no(); }, "image/png"); } catch (e) { no(e); } }; im.onerror = no; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c)); }); }

  function list(A) {
    var ed = A.ed(), out = [], n = { p: 0, b: 0, d: 0 };
    [].forEach.call(ed.querySelectorAll("img,.emb,a[href]"), function (x) {
      if (x.closest(".math,.ai-sug")) return;
      if (x.tagName === "A") { if (/^https?:/.test(x.href) && !out.some(function (o) { return o.k === "link" && o.url === x.href; })) out.push({ k: "link", g: "Links", at: x, url: x.href, name: x.textContent.trim() || x.href, sub: x.hostname.replace(/^www\./, ""), icon: "link" }); return; }
      if (x.tagName === "IMG") { if (x.closest(".emb")) return; n.p++; out.push({ k: "img", g: "Pictures", at: x, img: x, src: x.src, name: x.alt || "Picture " + n.p, sub: x.naturalWidth ? x.naturalWidth + " \u00d7 " + x.naturalHeight : "" }); return; }
      var k = x.getAttribute("data-kind");
      if (k === "board") { n.b++; out.push({ k: "board", g: "Canvases", at: x, name: "Canvas" + (n.b > 1 ? " " + n.b : ""), sub: "Drawing", icon: "canvas" }); }
      else if (k === "diagram") { n.d++; out.push({ k: "diagram", g: "Diagrams", at: x, name: "Diagram" + (n.d > 1 ? " " + n.d : ""), sub: "Diagram", icon: "diagram" }); }
      else if (k === "yt") out.push({ k: "yt", g: "Videos", at: x, url: "https://www.youtube.com/watch?v=" + x.getAttribute("data-id"), src: "https://i.ytimg.com/vi/" + x.getAttribute("data-id") + "/mqdefault.jpg", name: "YouTube video", sub: "youtube.com", icon: "yt" });
      else if (k === "file") { var m = A.file(x.getAttribute("data-file")), t = m ? A.kind(m) : "other", im = x.querySelector(".ei-wrap img"); if (t === "image") n.p++; out.push({ k: "file", g: t === "image" ? "Pictures" : t === "video" || t === "audio" ? "Videos" : "Files", at: x, m: m, t: t, img: im, src: im && im.src, name: m ? m.name : x.getAttribute("data-name") || "File", sub: m ? A.kindName(t) + " \u00b7 " + A.bytes(m.size) : "Not on this device" }); }
    }); return out;
  }
  function open(A) {
    css(); var L = list(A), d = document.createElement("dialog"), on = "All", esc = A.esc, ic = A.ic; d.className = "dlg nprt-dlg"; d.setAttribute("aria-label", "In this note");
    var groups = ["All"].concat(["Pictures", "Files", "Canvases", "Diagrams", "Videos", "Links"].filter(function (g) { return L.some(function (x) { return x.g === g; }); }));
    d.innerHTML = '<div class="dlg-h"><h3>In this note</h3><button class="ib" type="button" data-x aria-label="Close">' + ic("x") + '</button></div><div class="dlg-b">' + (L.length ? (groups.length > 2 ? '<div class="nprt-t">' + groups.map(function (g) { return '<button type="button" data-g="' + g + '">' + g + "</button>"; }).join("") + "</div>" : "") + '<div class="nprt-g"></div>' : '<p class="nprt-e">No pictures, files or drawings here yet.</p>') + "</div>";
    document.body.appendChild(d); d.showModal(); var box = d.querySelector(".nprt-g"), kills = [];
    function paint() {
      [].forEach.call(d.querySelectorAll("[data-g]"), function (b) { b.classList.toggle("on", b.getAttribute("data-g") === on); });
      box.innerHTML = L.map(function (x, i) { if (on !== "All" && x.g !== on) return ""; var dl = !(x.k === "link" || x.k === "yt" || x.k === "file" && !x.m); return '<div class="nprt-c"><button type="button" class="nprt-v" data-i="' + i + '" data-a="open" aria-label="Open ' + esc(x.name) + '">' + (x.src ? '<img' + (x.k === "yt" ? ' class="nprt-f"' : "") + ' alt="" src="' + esc(x.src) + '">' : x.k === "file" ? A.fileIcon(x.t, "fi") : ic(x.icon, ' class="big"')) + '</button><div class="nprt-n"><div><b title="' + esc(x.name) + '">' + esc(x.name) + "</b><small>" + esc(x.sub) + '</small></div><button type="button" data-i="' + i + '" data-a="find" aria-label="Show in the note" data-tip="Show in the note">' + ic("search") + "</button>" + (dl ? '<button type="button" data-i="' + i + '" data-a="save" aria-label="Download" data-tip="Download">' + ic("download") + "</button>" : '<button type="button" data-i="' + i + '" data-a="copy" aria-label="Copy the link" data-tip="Copy the link">' + ic("copy") + "</button>") + "</div></div>"; }).join("");
      [].forEach.call(box.querySelectorAll(".nprt-v"), function (v) { var x = L[+v.getAttribute("data-i")], c = x.k === "board" && x.at.querySelector("canvas"), g = x.k === "diagram" && x.at.querySelector(".dg svg"), i = x.img && v.querySelector("img"); if (c && c.width) { var im = new Image(); im.alt = ""; try { im.src = c.toDataURL("image/png"); v.replaceChildren(im); } catch (e) {} } if (g) { var h = document.createElement("div"); h.className = "dg"; h.appendChild(g.cloneNode(true)); v.replaceChildren(h); } if (i && x.at) i.style.filter = window.NoteClean ? NoteClean.fxCss(x.at.getAttribute("data-fx")) : ""; });
    }
    if (box) paint();
    d.addEventListener("click", function (e) {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); var g = e.target.closest("[data-g]"); if (g) { on = g.getAttribute("data-g"); return paint(); }
      var b = e.target.closest("[data-a]"); if (!b) return; var x = L[+b.getAttribute("data-i")], a = b.getAttribute("data-a"), name = x.name.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80);
      if (a === "copy") return void (navigator.clipboard && navigator.clipboard.writeText(x.url || "").then(function () { A.toast("Link copied"); }));
      if (a === "find") { d.close(); x.at.scrollIntoView({ block: "center", behavior: "smooth" }); x.at.classList.add("nprt-hit"); setTimeout(function () { x.at.classList.remove("nprt-hit"); if (!x.at.className) x.at.removeAttribute("class"); }, 1900); return; }
      if (a === "save") { if (x.k === "board") return A.boardPng(x.at, name); if (x.k === "diagram") { var sv = x.at.querySelector(".dg svg"); return void (sv && svgPng(sv).then(function (p) { save(p, name + ".png"); }, function () { save(new Blob([new XMLSerializer().serializeToString(sv)], { type: "image/svg+xml" }), name + ".svg"); })); } if (x.k === "file" && x.t !== "image") return A.download(x.m.id); return A.savePic(x.img); }
      if (x.url) return void window.open(x.url, "_blank", "noopener"); if (x.k === "file" && x.m) { d.close(); return A.openFile(x.m.id); } if (x.k === "board") { d.close(); return A.openBoard(x.at); }
      if (x.k === "diagram") { d.close(); return A.openDiagram(x.at); }
      if (x.src) { var w = document.createElement("dialog"); w.className = "nprt-big"; w.style.cssText = "border:0;padding:0;background:none;max-width:94vw;max-height:94vh;overflow:visible"; var im = new Image(); im.src = x.src; im.alt = x.name; im.style.cssText = "display:block;max-width:94vw;max-height:94vh;border-radius:10px"; w.appendChild(im); document.body.appendChild(w); w.showModal(); w.addEventListener("click", function () { w.close(); }); w.addEventListener("close", function () { w.remove(); }); }
    });
    d.addEventListener("close", function () { kills.forEach(function (k) { k(); }); d.remove(); });
  }
  window.NoteParts = { open: open, list: list };
})();
