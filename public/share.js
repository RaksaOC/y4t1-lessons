/* The page behind a share link (/s/<id>): someone's note, to read or, if its owner allows it, to edit together (share-edit.js).
   The note comes from /api/share as it was last saved and goes through NoteClean before it is shown; the server also lets only this
   site's own script files run here. Changes arrive by themselves (note-live.js).
   Reading tools: typeface, size, spacing, width and colours of the page, contents, find, a highlighter (kept on this device), Save as PDF,
   and a copy for your own Studio.
   The admin panel opens the same page (/admin/note?user=&id=) to show a user's note. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, id = location.pathname.split("/").pop(), adm = location.pathname === "/admin/note", root = document.documentElement;
  var ed = $("#ed"), note = null, code = null, cols = null, insts = [], editor = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var P = {
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    pdf: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', print: '<path d="M7 8V3.5h10V8M7 17H4.5v-7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7H17"/><path d="M7 14h10v6.5H7z"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
    keep: '<path d="M6 4h12v16.5l-6-4.5-6 4.5z"/>', link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    file: '<path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5z"/><path d="M14 3v4.5h4.5"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + "</svg>"; }
  function toast(t, stay) { all(".toast").forEach(function (x) { x.remove(); }); var d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.innerHTML = (stay ? '<i class="spin"></i>' : "") + "<span></span>"; d.lastChild.textContent = t; document.body.appendChild(d); if (!stay) setTimeout(function () { d.remove(); }, 2600); return { set: function (x) { d.lastChild.textContent = x; }, done: function (x) { d.remove(); if (x) toast(x); } }; }
  function gone(t, p) { $("#title").hidden = true; $("#when").textContent = ""; $(".tools").hidden = true; ed.innerHTML = '<div class="gone"><h2></h2><p></p><a href="/">Go to Spacebar</a></div>'; $("h2", ed).textContent = t; $("p", ed).textContent = p; }

  /* ================================================================ how the page looks to this reader */
  var L = Object.assign({ f: "inter", s: 17, h: 1.7, w: 800, t: "" }, get("share-look", {}));
  var THEMES = [["light", "Light", "#ffffff", "#1d1d1f"], ["sepia", "Sepia", "#f6eedd", "#40352a"], ["dark", "Dark", "#0b0b0c", "#f5f5f7"], ["dusk", "Dusk", "#1f2430", "#dde3ee"]];
  function look() {
    var t = L.t || root.getAttribute("data-theme") || "light", dark = t === "dark" || t === "dusk", was = root.getAttribute("data-theme"); root.setAttribute("data-theme", dark ? "dark" : "light"); root.setAttribute("data-look", t);
    var f = NoteFonts.of(L.f), m = $("#paper"); NoteFonts.load(f).then(function () { if (window.HubLive) HubLive.redraw(); }); m.style.setProperty("--rf", f.stack); m.style.setProperty("--rs", L.s + "px"); m.style.setProperty("--rh", L.h); m.style.setProperty("--rw", L.w + "px");
    if (was !== root.getAttribute("data-theme")) all(".emb.dg[data-src]").forEach(function (x) { HubDiagram.draw(x, x.getAttribute("data-src")); });
    if (cols) cols();
  }
  function setLook(k, v) { L[k] = v; put("share-look", L); look(); }

  /* ================================================================ the note */
  function shareUrl(f) { return "/api/share?id=" + encodeURIComponent(id) + "&file=" + encodeURIComponent(f); }
  /* makes some blocks of the note come alive: pictures, videos, canvases, equations, code */
  function dress(blocks) {
    var find = function (q) { return blocks.reduce(function (o, b) { return o.concat(b.matches(q) ? [b] : [], all(q, b)); }, []); };
    find("a[href^=http]").forEach(function (a) { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    find(".emb").forEach(function (x) {
      if (x._src) return; x._src = x.outerHTML; x.contentEditable = "false"; var k = x.getAttribute("data-kind"), f = x.getAttribute("data-file");
      if (k === "yt") { x.className = "emb dg"; x.style.overflow = "hidden"; x.appendChild(HubPlayer.ytFrame(x.getAttribute("data-id"), x.getAttribute("data-t"))); }
      else if (k === "diagram") { x.classList.add("dg"); HubDiagram.draw(x, x.getAttribute("data-src")); }
      else if (k === "board") board(x, note.boards && Object.prototype.hasOwnProperty.call(note.boards, x.getAttribute("data-board")) ? note.boards[x.getAttribute("data-board")] : null);
      else if (note.files.indexOf(f) >= 0) { var im = document.createElement("img"), pw = parseInt(x.getAttribute("data-pw"), 10); im.alt = ""; im.loading = "lazy"; im.src = shareUrl(f); NoteClean.look(im, x); if (pw) im.style.width = x.hasAttribute("data-wrap") ? "100%" : pw + "%"; if (pw && x.hasAttribute("data-wrap")) x.style.width = pw + "%"; x.appendChild(im); }
      else { x.className = "emb fc"; x.innerHTML = svg("file"); x.append("A file that stays on the writer\u2019s own device"); }
    });
    find(".math").forEach(function (m) { HubMath.draw(m); if (editor) HubMath.pad(m); });
    find("table").forEach(NoteTable.fit); find("[data-font]").forEach(function (x) { NoteFonts.load(NoteFonts.of(x.getAttribute("data-font"))); });
    find(".pics").forEach(function (r) { if (r.hasAttribute("data-pw")) { r.style.width = parseInt(r.getAttribute("data-pw"), 10) + "%"; r.style.marginLeft = r.style.marginRight = "auto"; } [].forEach.call(r.children, function (u) { var im = u.tagName === "IMG" ? u : u.querySelector("img"); if (!im) return; var set = function () { var ra = +u.getAttribute("data-ra"); if (im.naturalWidth) u.style.setProperty("--ar", (ra ? 100 / ra : im.naturalWidth / im.naturalHeight).toFixed(3)); }; im.loading = "eager"; if (im.complete) set(); else im.addEventListener("load", set); }); });
    if (!code) code = HubCode.attach({ ed: function () { return ed; }, paper: $("#paper"), readOnly: true, toast: toast }); code.refresh();
    if (!cols) cols = NoteCols.watch(ed); cols();
  }
  /* a block as it is saved: what dress() added is taken off again */
  function form(x) {
    var c = document.createElement("div"), live = x.classList.contains("emb") ? [x] : all(".emb", x); c.appendChild(x.cloneNode(true));
    all(".emb", c).filter(function (e) { return !e.parentNode.closest(".emb"); }).forEach(function (e, i) { var t = document.createElement("div"); t.innerHTML = live[i] && live[i]._src || ""; e.replaceWith.apply(e, [].slice.call(t.childNodes)); });
    HubMath.undraw(c); return NoteClean.clean(c.innerHTML, true);
  }
  function whole() { return [].map.call(ed.children, form).join(""); }
  function heads(n) {
    var t = n.title.trim() || "Untitled", h = $("#title"); document.title = t + " \u00b7 Spacebar"; if (h.textContent !== (editor ? n.title : t) && document.activeElement !== h) h.textContent = editor ? n.title : t; h.hidden = false;
    $("#when").textContent = n.updated ? "Last edited " + new Date(n.updated).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "";
  }
  function show(n) {
    var old = note; note = n; heads(n);
    if (!old) { insts.forEach(function (i) { i.destroy(); }); insts = []; ed.innerHTML = NoteClean.clean(n.html, true) || (n.edit ? "<p><br></p>" : '<p class="wait">This note is empty.</p>'); dress([].slice.call(ed.children)); }
    else {
      all('.emb[data-kind="board"]', ed).forEach(function (x) { var k = x.getAttribute("data-board"); if (JSON.stringify((old.boards || {})[k]) !== JSON.stringify((n.boards || {})[k]) && !x.classList.contains("full")) { var t = document.createElement("div"); t.innerHTML = x._src; x.replaceWith(t.firstChild); } });
      all('.emb[data-kind="file"]', ed).forEach(function (x) { if (n.files.indexOf(x.getAttribute("data-file")) >= 0 && !$("img", x)) { var t = document.createElement("div"); t.innerHTML = x._src; x.replaceWith(t.firstChild); } });
      NoteMerge.patch(ed, n.html, { key: form, draw: dress }); dress([].slice.call(ed.children).filter(function (x) { return x.matches(".emb") ? !x._src : all(".emb", x).some(function (e) { return !e._src; }); }));
    }
    marks(); if (panel) panel();
  }
  function board(x, doc) {
    x.classList.add("bd"); if (!doc || !Array.isArray(doc.items)) { x.className = "emb fc"; x.textContent = "An empty canvas"; return; }
    var host = document.createElement("div"); host.style.cssText = "position:absolute;inset:0"; x.appendChild(host);
    var inst = NoteCanvas.mount(host, doc, { embedded: true, preview: true, readOnly: true, toast: toast }), r = inst.ratio(); insts.push(inst);
    if (r) x.style.height = Math.max(140, Math.min(760, Math.round(x.clientWidth * r))) + "px";
    var out = function () { x.classList.remove("full"); var b = $(".big", x); if (b) b.remove(); inst.preview(true); document.removeEventListener("keydown", esc2, true); }, esc2 = function (e) { if (e.key === "Escape") out(); };
    x.addEventListener("click", function (e) { if (e.target.closest(".big")) return out(); if (x.classList.contains("full")) return; x.classList.add("full"); inst.preview(false); var b = document.createElement("button"); b.className = "big"; b.type = "button"; b.textContent = "Close"; x.appendChild(b); document.addEventListener("keydown", esc2, true); });
  }
  function fetchNote() { return fetch(adm ? "/api/admin/note" + location.search : "/api/share?id=" + encodeURIComponent(id), { cache: "no-store" }); }
  function load(quiet) {
    if (adm) root.classList.add("adm"); else if (!/^[\w-]{16,40}$/.test(id)) return gone("This link isn\u2019t complete", "Check that you copied all of it.");
    fetchNote().then(function (r) {
      if (adm && !r.ok) return gone(r.status === 401 ? "Sign in again" : "This note is gone", "");
      if (r.status === 404) return gone("This note isn\u2019t shared any more", "The person who shared it turned the link off or deleted the note.");
      if (!r.ok) throw 0;
      return r.json().then(function (n) {
        if (note && quiet && n.rev === note.rev && n.updated === note.updated) return; if (editor) return editor.take(n);
        show(n); if (quiet) return; $(".ro").textContent = adm ? "" : n.edit ? "" : "Read only"; if (adm) return;
        if (n.edit) editor = ShareEdit.start({ id: id, ed: ed, title: $("#title"), note: function () { return note; }, set: function (x) { note = Object.assign({}, note, x); heads(note); }, show: show, whole: whole, dress: dress, toast: toast, svg: svg, esc: esc, fetchNote: fetchNote, pop: pop, close: shut, name: $(".ro") });
        HubLive.open({ share: id, on: function (m) { if (m.t === "link") return location.reload(); if (m.t === "note" && m.by !== HubLive.id) later(); if (m.t === "who" && editor) editor.who(m.list); if (m.t === "hello" && hello++) later(); } });
      });
    }).catch(function () { if (!quiet) gone("The note couldn\u2019t be opened", "Check your connection and refresh the page."); });
  }
  var lt = 0, hello = 0; function later() { if (editor) return editor.pull(); if (!lt) lt = setTimeout(function () { lt = 0; if (!$(".emb.full")) load(true); }, 1500); }

  /* ================================================================ tools */
  var popEl = null, panel = null;
  function shut() { if (popEl) { popEl.remove(); popEl = null; panel = null; all(".tools [aria-expanded=true]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); }); } }
  function pop(btn, cls, html) {
    var was = popEl && popEl._b === btn; shut(); if (was) return null; popEl = document.createElement("div"); popEl.className = "pop " + cls; popEl._b = btn; popEl.innerHTML = html; document.body.appendChild(popEl); btn.setAttribute("aria-expanded", "true");
    var r = btn.getBoundingClientRect(), w = popEl.offsetWidth; popEl.style.top = r.bottom + 8 + "px"; popEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px"; popEl.style.maxHeight = innerHeight - r.bottom - 20 + "px"; return popEl;
  }
  document.addEventListener("pointerdown", function (e) { if (popEl && !popEl.contains(e.target) && !popEl._b.contains(e.target)) shut(); if (bub && !bub.contains(e.target)) unbub(); }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { shut(); unbub(); if (!$("#sfind").hidden) findOff(); } if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "f" && note) { e.preventDefault(); findOn(); } });

  function openLook(b) {
    var p = pop(b, "pop-look", ""); if (!p) return; var G = [], F = NoteFonts.list; F.forEach(function (f) { if (G.indexOf(f.g) < 0) G.push(f.g); });
    var step = function (k, l, v) { return '<div class="st"><span>' + l + '</span><button type="button" data-k="' + k + '" data-d="-1" aria-label="' + l + ' down">\u2212</button><b data-v="' + k + '">' + v + '</b><button type="button" data-k="' + k + '" data-d="1" aria-label="' + l + ' up">+</button></div>'; };
    p.innerHTML = '<div class="thm" role="radiogroup" aria-label="Colours">' + THEMES.map(function (t) { return '<button type="button" role="radio" data-t="' + t[0] + '" style="background:' + t[2] + ";color:" + t[3] + '" aria-label="' + t[1] + '" title="' + t[1] + '">Aa</button>'; }).join("") + "</div>" + step("s", "Size", "") + step("h", "Spacing", "") + step("w", "Width", "") + '<div class="fl" role="listbox" aria-label="Typeface">' + G.map(function (g) { return "<h4>" + g + "</h4>" + F.filter(function (f) { return f.g === g; }).map(function (f) { return '<button type="button" role="option" data-f="' + f.v + '" style="font-family:' + esc(f.stack) + '">' + esc(f.l) + "</button>"; }).join(""); }).join("") + "</div>";
    var S = { s: [13, 26, 1, function (v) { return v; }], h: [1.3, 2.3, 0.1, function (v) { return (+v).toFixed(1); }], w: [560, 1200, 80, function (v) { return Math.round((v - 560) / 80) + 1; }] };
    var paint = function () { var t = root.getAttribute("data-look"); all("[data-t]", p).forEach(function (x) { x.setAttribute("aria-checked", x.dataset.t === t); }); all("[data-f]", p).forEach(function (x) { x.setAttribute("aria-selected", x.dataset.f === L.f); }); all("[data-v]", p).forEach(function (x) { x.textContent = S[x.dataset.v][3](L[x.dataset.v]); }); };
    p.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; if (x.dataset.t) setLook("t", x.dataset.t); if (x.dataset.f) setLook("f", x.dataset.f); if (x.dataset.k) { var k = S[x.dataset.k]; setLook(x.dataset.k, Math.max(k[0], Math.min(k[1], Math.round((L[x.dataset.k] + k[2] * x.dataset.d) * 100) / 100))); } paint(); }); paint();
    /* each name is shown in its own letters, fetched when it scrolls into view */
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); NoteFonts.load(NoteFonts.of(x.target.dataset.f)); } }); }, { root: $(".fl", p) }); all("[data-f]", p).forEach(function (x) { io.observe(x); }); var on = $("[aria-selected=true]", p); if (on) $(".fl", p).scrollTop = on.offsetTop - 80;
  }
  function openList(b) {
    var p = pop(b, "pop-list", ""); if (!p) return;
    panel = function () { var H = all("h1,h2,h3", ed).filter(function (h) { return h.textContent.trim(); }), M = hl; p.innerHTML = (H.length ? H.map(function (h, i) { return '<button type="button" class="l' + h.tagName[1] + '" data-h="' + i + '">' + esc(h.textContent.replace(/\u200b/g, "").trim()) + "</button>"; }).join("") : '<p>No headings in this note</p>') + (M.length ? "<h4>Your highlights</h4>" + M.map(function (m, i) { return '<div class="hlr"><button type="button" data-m="' + i + '"><i style="background:' + COLORS[m.c] + '"></i>' + esc(m.q.slice(0, 90)) + '</button><button type="button" class="ib" data-rm="' + i + '" aria-label="Remove">' + svg("x") + "</button></div>"; }).join("") : ""); p._h = H; }; panel();
    p.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; if (x.dataset.rm) { hl.splice(+x.dataset.rm, 1); keepHl(); panel(); return; } var t = x.dataset.h ? p._h[+x.dataset.h] : null, r = x.dataset.m && hl[+x.dataset.m]._r; if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 76, behavior: "smooth" }); if (r) window.scrollTo({ top: r.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: "smooth" }); if (innerWidth < 700) shut(); });
  }
  function openMore(b) {
    var p = pop(b, "pop-menu", [["keep", "Save to my Studio"], ["pdf", "Save as PDF"], ["print", "Print"], ["copy", "Copy the text"], ["link", "Copy the link"]].map(function (x) { return '<button type="button" data-a="' + x[0] + '">' + svg(x[0]) + x[1] + "</button>"; }).join("")); if (!p) return;
    p.addEventListener("click", function (e) { var x = e.target.closest("button"); if (!x) return; var a = x.dataset.a; shut(); if (a === "keep") keep(); if (a === "pdf") pdf(); if (a === "print") print(); if (a === "copy") clip(($("#title").textContent + "\n\n" + ed.innerText).trim(), "Copied"); if (a === "link") clip(location.href, "Link copied"); });
  }
  function clip(t, ok) { navigator.clipboard ? navigator.clipboard.writeText(t).then(function () { toast(ok); }, function () { toast("Couldn\u2019t copy"); }) : toast("Couldn\u2019t copy"); }
  function keep() {
    var b = toast("Saving a copy\u2026", true); fetch("/api/share?copy=" + encodeURIComponent(id), { method: "POST" }).then(function (r) { if (r.status === 401) { b.done(); location.href = "/api/auth/login?next=" + encodeURIComponent(location.pathname); return; } if (!r.ok) throw 0; b.done("Saved to your Studio"); }).catch(function () { b.done("That didn\u2019t work. Try again in a moment."); });
  }
  function pdf() {
    var b = toast("Making the PDF\u2026", true), t = $("#title").textContent.trim() || "Untitled", f = NoteFonts.of(L.f), fr = document.createElement("iframe"), c = ed.cloneNode(true), live = all(".emb", ed), base = location.origin + "/"; fr.setAttribute("aria-hidden", "true"); fr.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1100px;border:0";
    all(".emb", c).forEach(function (x, i) { var cv = live[i] && $("canvas", live[i]); if (cv) { var im = new Image(); try { im.src = cv.toDataURL("image/png"); } catch (e) {} im.style.width = "100%"; x.replaceWith(im); } else if (x.getAttribute("data-kind") === "yt") { var p = document.createElement("p"); p.className = "fc"; p.textContent = "Video: https://www.youtube.com/watch?v=" + x.getAttribute("data-id"); x.replaceWith(p); } else all("img", x).forEach(function (m) { m.loading = "eager"; }); });
    all("[contenteditable]", c).forEach(function (x) { x.removeAttribute("contenteditable"); }); var fonts = [f].concat(all("[data-font]", c).map(function (x) { return NoteFonts.of(x.getAttribute("data-font")); })).filter(function (x, i, a) { return a.indexOf(x) === i; });
    fr.srcdoc = '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8">' + ["share.css", "note-extra.css", "viewers/katex/katex.min.css"].map(function (h) { return '<link rel="stylesheet" href="' + esc(base + h) + '">'; }).join("") + fonts.map(function (x) { return '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + esc(x.css) + '&display=swap">'; }).join("") +
      "<style>html,body{background:#fff}main{max-width:none;padding:0 60px}.ed{font-family:" + f.stack + ";font-size:" + L.s * 0.8 + "px;line-height:" + L.h + "}h1#title{font-family:" + f.stack + ";font-size:26px;margin-bottom:18px}.math{display:inline-block}.math[data-block]{display:block;text-align:center}.ed pre{white-space:pre-wrap;font-size:11.5px}.ed table{display:table}" + NoteFonts.css() + '</style></head><body><main><h1 id="title">' + esc(t) + '</h1><article class="ed">' + c.innerHTML + "</article></main></body></html>";
    fr.addEventListener("load", function () {
      var d = fr.contentDocument, wait = all("img", d).map(function (im) { return im.complete ? null : new Promise(function (ok) { im.onload = im.onerror = ok; }); }); if (d.fonts) wait.push(d.fonts.ready); all(".cols", d).forEach(function (x) { x.removeAttribute("style"); });
      Promise.race([Promise.all(wait), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(function () { NoteCols.fit(d); return HubPdf.fromPage(d, { title: t, onStep: function (i, n) { b.set(n > 1 ? "Page " + Math.min(n, i + 1) + " of " + n : "Making the PDF\u2026"); } }); }).then(function (blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (t.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 90) || "note") + ".pdf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); b.done("PDF saved"); }).catch(function (e) { console.error(e); b.done("The PDF couldn\u2019t be made. Use Print instead."); }).then(function () { fr.remove(); });
    }, { once: true }); document.body.appendChild(fr);
  }

  /* ---------- text on the page as one long string, and back to places in it ---------- */
  function strip() { var w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentElement.closest(".math,.emb,.cr-bar,.cr-out,button") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n, s = "", at = [], last = null; while ((n = w.nextNode())) { var b = n.parentElement.closest("p,li,h1,h2,h3,td,th,pre,blockquote,.callout"); if (last && b !== last) s += "\n"; last = b; at.push([s.length, n]); s += n.nodeValue; } return { s: s, at: at }; }
  function span(T, a, b) { var r = document.createRange(), i = 0, spot = function (p, end) { for (i = T.at.length - 1; i > 0 && (end ? T.at[i][0] >= p : T.at[i][0] > p); i--); return [T.at[i][1], Math.max(0, Math.min(p - T.at[i][0], T.at[i][1].nodeValue.length))]; }; if (!T.at.length) return null; var x = spot(a), y = spot(b, true); r.setStart(x[0], x[1]); r.setEnd(y[0], y[1]); return r; }
  var CH = window.CSS && CSS.highlights && window.Highlight;

  /* ---------- the reader's own highlights: remembered by their words, on this device only ---------- */
  var COLORS = ["#ffd43b", "#69db7c", "#74c0fc", "#faa2c1"], hl = adm ? [] : get("share-hl-" + id, []), bub = null;
  function keepHl() { put("share-hl-" + id, hl.map(function (h) { return { q: h.q, b: h.b, c: h.c }; })); marks(); }
  function marks() {
    if (!CH) return; var T = hl.length ? strip() : null, by = [[], [], [], []];
    hl.forEach(function (h) { var i = -1, p = T.s.indexOf(h.b + h.q); if (p >= 0) i = p + h.b.length; else i = T.s.indexOf(h.q); h._r = i < 0 ? null : span(T, i, i + h.q.length); if (h._r) by[h.c].push(h._r); });
    by.forEach(function (R, c) { var H = new Highlight(); R.forEach(function (r) { H.add(r); }); CSS.highlights.set("sh-" + c, H); });
  }
  function unbub() { if (bub) { bub.remove(); bub = null; } }
  function selBub() {
    unbub(); var s = getSelection(); if (editor || adm || !CH || !s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return; var r = s.getRangeAt(0), q = s.toString(); if (!q.trim()) return;
    var hit = hl.filter(function (h) { return h._r && h._r.compareBoundaryPoints(Range.END_TO_START, r) < 0 && h._r.compareBoundaryPoints(Range.START_TO_END, r) > 0; });
    bub = document.createElement("div"); bub.className = "bub"; bub.innerHTML = COLORS.map(function (c, i) { return '<button type="button" data-c="' + i + '" aria-label="Highlight"><i style="background:' + c + '"></i></button>'; }).join("") + (hit.length ? '<button type="button" data-c="x" aria-label="Remove the highlight">' + svg("trash") + "</button>" : "") + '<button type="button" data-c="copy" aria-label="Copy">' + svg("copy") + "</button>"; document.body.appendChild(bub);
    var b = r.getBoundingClientRect(), w = bub.offsetWidth, up = b.top > 120 && !matchMedia("(pointer:coarse)").matches; bub.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + "px"; bub.style.top = (up ? b.top - 50 : Math.min(innerHeight - 60, b.bottom + 12)) + "px";
    bub.addEventListener("click", function (e) {
      var x = e.target.closest("button"); if (!x) return; var c = x.dataset.c; if (c === "copy") { clip(q, "Copied"); return unbub(); } hl = hl.filter(function (h) { return hit.indexOf(h) < 0; });
      if (c !== "x") { var T = strip(), off = function (n, o) { if (n.nodeType !== 3) { var pr = document.createRange(); pr.setStart(n, o); for (var i = 0; i < T.at.length; i++) if (pr.comparePoint(T.at[i][1], 0) >= 0) return T.at[i][0]; return T.s.length; } for (var j = 0; j < T.at.length; j++) if (T.at[j][1] === n) return T.at[j][0] + o; return -1; }, a = off(r.startContainer, r.startOffset), z = off(r.endContainer, r.endOffset); if (a >= 0 && z > a) hl.push({ q: T.s.slice(a, z), b: T.s.slice(Math.max(0, a - 24), a), c: +c }); }
      keepHl(); s.removeAllRanges(); unbub();
    });
  }
  document.addEventListener("selectionchange", function () { clearTimeout(selBub.t); if (bub && getSelection().isCollapsed) unbub(); selBub.t = setTimeout(selBub, 260); });
  addEventListener("scroll", unbub, { passive: true });

  /* ---------- find ---------- */
  var fb = $("#sfind"), fi = $("#sfind input"), hits = [], hi = 0;
  function findOn() { fb.hidden = false; fi.focus(); fi.select(); run(); }
  function findOff() { fb.hidden = true; if (CH) { CSS.highlights.delete("sf"); CSS.highlights.delete("sf-on"); } }
  function run() { var q = fi.value.toLowerCase(), T = strip(), s = T.s.toLowerCase(), i = -1; hits = []; if (q) while ((i = s.indexOf(q, i + 1)) >= 0 && hits.length < 2000) hits.push(span(T, i, i + q.length)); hi = 0; if (CH) { var H = new Highlight(); hits.forEach(function (r) { H.add(r); }); CSS.highlights.set("sf", H); } go(0); }
  function go(d) { var n = hits.length; $("#sfind span").textContent = fi.value ? (n ? 0 : "0") : ""; if (!n) { if (CH) CSS.highlights.delete("sf-on"); return; } hi = (hi + d + n) % n; $("#sfind span").textContent = hi + 1 + " / " + n; if (CH) { var H = new Highlight(hits[hi]); H.priority = 2; CSS.highlights.set("sf-on", H); } var b = hits[hi].getBoundingClientRect(); if (b.top < 80 || b.bottom > innerHeight - 40) window.scrollTo({ top: b.top + scrollY - innerHeight / 3 }); }
  fi.addEventListener("input", run); fi.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(e.shiftKey ? -1 : 1); } });
  fb.addEventListener("click", function (e) { var x = e.target.closest("[data-g]"); if (!x) return; if (x.dataset.g === "x") findOff(); else go(+x.dataset.g); });
  all("[data-i]").forEach(function (b) { b.innerHTML = svg(b.dataset.i) + b.innerHTML; });
  $(".tools").addEventListener("click", function (e) { var b = e.target.closest("[data-tool]"); if (!b || !note) return; ({ list: openList, find: function () { fb.hidden ? findOn() : findOff(); }, look: openLook, more: openMore })[b.dataset.tool](b); });
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: NoteFonts.css() }));

  look(); load();
  document.addEventListener("visibilitychange", function () { if (!adm && !document.hidden && note && !$(".emb.full,.cr-out")) { if (editor) editor.pull(); else load(true); } }); /* back on the page: show the newest version */
})();
