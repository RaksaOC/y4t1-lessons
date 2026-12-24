/* Editing on a share page whose owner allows it. Everyone writes in the same note: what you type is sent a moment later with the
   version it was made from; if someone else was quicker, the two are put together (NoteMerge) and sent again. */
(function () {
  "use strict";
  function start(o) {
    var ed = o.ed, title = o.title, base = { html: o.note().html, title: o.note().title, rev: o.note().rev }, dirty = false, busy = false, again = false, timer = 0, people = [], me = "";
    try { me = localStorage.getItem("share-name") || ""; } catch (e) {}
    ed.contentEditable = "true"; ed.spellcheck = true; ed.setAttribute("role", "textbox"); ed.setAttribute("aria-multiline", "true"); ed.setAttribute("aria-label", "Note"); ed.removeAttribute("aria-live");
    title.contentEditable = "plaintext-only"; if (title.contentEditable !== "plaintext-only") title.contentEditable = "true"; title.setAttribute("data-ph", "Untitled"); title.textContent = o.note().title; document.body.classList.add("editing");
    try { document.execCommand("defaultParagraphSeparator", false, "p"); document.execCommand("styleWithCSS", false, false); } catch (e) {}

    /* ================================================================ keeping in step */
    var name = function () { return title.textContent.replace(/\s+/g, " ").trim(); };
    function state(s) { bar.setAttribute("data-s", s); var x = bar.querySelector(".sv"); x.textContent = s === "off" ? "Not saved. Trying again\u2026" : ""; }
    function changed() { dirty = true; clearTimeout(timer); timer = setTimeout(send, people.length ? 260 : 700); }
    function send() {
      if (busy) { again = true; return; } if (!dirty) return; busy = true; dirty = false; var html = o.whole(), t = name();
      fetch("/api/share?id=" + encodeURIComponent(o.id), { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rev: base.rev, title: t, html: html, c: HubLive.id }) }).then(function (r) {
        if (r.status === 200) return r.json().then(function (j) { base = { html: html, title: t, rev: j.rev }; o.set({ html: html, title: t, rev: j.rev, updated: j.updated }); state("ok"); });
        if (r.status === 409) return r.json().then(function (j) { dirty = true; join(Object.assign({}, o.note(), j)); });
        if (r.status === 404 || r.status === 403) return location.reload();
        if (r.status === 413) { o.toast("This note is full. Take something out first."); return; } throw 0;
      }).catch(function () { dirty = true; state("off"); clearTimeout(timer); timer = setTimeout(send, 4000); }).then(function () { busy = false; if (again || (dirty && bar.getAttribute("data-s") !== "off")) { again = false; if (wantPull) { wantPull = false; pull(); } else send(); } else if (wantPull) { wantPull = false; pull(); } });
    }
    /* theirs is the newest saved version: mine goes on top of it */
    function join(n) {
      if (n.rev === base.rev) return; var mine = o.whole(), t = name(), html = NoteMerge.html(base.html, mine, n.html), tt = t === base.title ? n.title : t;
      base = { html: n.html, title: n.title, rev: n.rev }; if (document.activeElement !== title || t !== tt) { if (title.textContent !== tt) title.textContent = tt; }
      o.show(Object.assign({}, n, { html: html, title: tt })); if (o.whole() !== NoteMerge.split(n.html).join("") || tt !== n.title) dirty = true; HubLive.redraw();
    }
    var wantPull = false, pt = 0;
    function pull() { if (busy) { wantPull = true; return; } clearTimeout(pt); pt = setTimeout(function () { if (busy) { wantPull = true; return; } busy = true; o.fetchNote().then(function (r) { if (r.status === 404) return location.reload(); if (!r.ok) throw 0; return r.json().then(join); }).catch(function () {}).then(function () { busy = false; again = false; if (dirty) changed(); if (wantPull) { wantPull = false; pull(); } }); }, 60); }
    addEventListener("beforeunload", function (e) { if (dirty || busy) { send(); e.preventDefault(); } });

    /* ================================================================ writing */
    var sel = function () { return getSelection(); }, range = function () { var s = sel(); return s.rangeCount && ed.contains(s.focusNode) ? s.getRangeAt(0) : null; }, kept = null;
    function up(n, q) { n = n && n.nodeType === 3 ? n.parentElement : n; n = n && n.closest(q); return n && n !== ed && ed.contains(n) ? n : null; }
    function cmd(c, v) { ed.focus(); document.execCommand(c, false, v == null ? null : v); tidy(); changed(); tools(); }
    function insert(html) { ed.focus(); if (kept && ed.contains(kept.startContainer)) { sel().removeAllRanges(); sel().addRange(kept); } kept = null; document.execCommand("insertHTML", false, html); tidy(); changed(); }
    /* a block of its own, after the one with the caret */
    function block(html) {
      var r = kept && ed.contains(kept.startContainer) ? kept : range(), b = r && r.startContainer, d = document.createElement("div"); kept = null; while (b && b.parentNode !== ed) b = b === ed ? null : b.parentNode;
      d.innerHTML = html; var L = [].slice.call(d.childNodes), empty = b && b.tagName === "P" && !b.textContent.replace(/\u200b/g, "").trim() && !b.querySelector("img,.math,.emb"); if (b) b.after.apply(b, L); else ed.append.apply(ed, L); if (empty) b.remove(); var last = L[L.length - 1]; if (!last.nextElementSibling) last.after(Object.assign(document.createElement("p"), { innerHTML: "<br>" }));
      o.dress(L); ed.focus(); var nx = L[0].querySelector && (L[0].querySelector("td,th,p") || last.nextElementSibling); if (nx) { var q = document.createRange(); q.setStart(nx, 0); q.collapse(true); sel().removeAllRanges(); sel().addRange(q); } changed();
    }
    /* text straight in the note, or a div, becomes a paragraph; something new gets its looks */
    function tidy() {
      [].slice.call(ed.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.nodeValue.trim()) { var p = document.createElement("p"), s = sel(), at = s.focusNode === n ? s.focusOffset : -1; n.replaceWith(p); p.appendChild(n); if (at >= 0) s.collapse(n, at); } else if (n.nodeType === 1 && n.tagName === "DIV" && !n.className) { var q = document.createElement("p"); while (n.firstChild) q.appendChild(n.firstChild); n.replaceWith(q); } });
      /* the browser puts a new list inside the paragraph: take it out, with the caret where it was */
      [].slice.call(ed.querySelectorAll("p")).forEach(function (p) { if (![].some.call(p.children, function (c) { return /^(UL|OL|P|H[1-3]|BLOCKQUOTE|TABLE|PRE|DIV)$/.test(c.tagName); })) return; var s = sel(), n = s.focusNode, k = s.focusOffset, L = [].slice.call(p.childNodes).filter(function (c) { return c.nodeType === 1 || c.nodeValue.trim(); }); p.replaceWith.apply(p, L); if (n && n !== p && n.isConnected) s.collapse(n, k); });
      if (!ed.firstElementChild) { ed.innerHTML = "<p><br></p>"; } [].forEach.call(ed.querySelectorAll("ul.checklist>li:not([data-checked])"), function (li) { li.setAttribute("data-checked", "false"); });
      var L = [].filter.call(ed.children, function (x) { return [].some.call(x.matches(".emb") ? [x] : x.querySelectorAll(".emb"), function (e) { return !e._src; }) || [].some.call(x.querySelectorAll(".math"), function (m) { return !m.querySelector(".katex"); }); }); if (L.length) o.dress(L);
    }
    ed.addEventListener("input", function () { tidy(); changed(); HubLive.redraw(); });
    title.addEventListener("input", changed);
    title.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ed.focus(); } });
    title.addEventListener("paste", function (e) { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); });
    ed.addEventListener("keydown", function (e) {
      var r = range(); if (!r) return; var mod = e.metaKey || e.ctrlKey;
      if (e.key === "Tab") { var c = up(r.startContainer, "td,th"); e.preventDefault(); if (c) { var all = [].slice.call(c.closest("table").querySelectorAll("td,th")), i = all.indexOf(c) + (e.shiftKey ? -1 : 1); if (i >= all.length) { var tr = c.closest("tr"), row = tr.cloneNode(true); [].forEach.call(row.children, function (x) { x.innerHTML = "<br>"; }); tr.after(row); all = [].slice.call(c.closest("table").querySelectorAll("td,th")); changed(); } if (all[i]) { sel().selectAllChildren(all[i]); sel().collapseToEnd(); } } else if (up(r.startContainer, "li")) cmd(e.shiftKey ? "outdent" : "indent"); else if (up(r.startContainer, "pre")) document.execCommand("insertText", false, "    "); return; }
      if (e.key === "Enter" && !e.shiftKey && up(r.startContainer, "pre")) { e.preventDefault(); document.execCommand("insertText", false, "\n"); return; }
      if (e.key === "Enter" && !e.shiftKey && up(r.startContainer, "h1,h2,h3")) setTimeout(function () { var h = range() && up(range().startContainer, "h1,h2,h3"); if (h && !h.textContent.trim()) cmd("formatBlock", "p"); }, 0);
      if (mod && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); link(); }
    });
    /* "# ", "- ", "1. ", "[] " and "> " at the start of a line, like in Studio */
    ed.addEventListener("beforeinput", function (e) {
      if (e.inputType !== "insertText" || e.data !== " ") return; var r = range(), p = r && r.collapsed && up(r.startContainer, "p"); if (!p || p.parentNode !== ed) return; var q = document.createRange(); q.selectNodeContents(p); q.setEnd(r.startContainer, r.startOffset); var t = q.toString().replace(/\u200b/g, ""), a = { "#": "h1", "##": "h2", "###": "h3", "-": "ul", "*": "ul", "1.": "ol", "[]": "check", ">": "quote" }[t]; if (!a) return;
      e.preventDefault(); sel().removeAllRanges(); sel().addRange(q); document.execCommand("delete"); act(a);
    });
    ed.addEventListener("click", function (e) {
      var li = e.target.closest && e.target.closest("ul.checklist>li"), m = e.target.closest && e.target.closest(".math"), a = e.target.closest && e.target.closest("a[href]");
      if (li && e.clientX - li.getBoundingClientRect().left < 26) { li.setAttribute("data-checked", li.getAttribute("data-checked") !== "true"); changed(); }
      else if (m) HubMath.edit({ tex: m.getAttribute("data-tex"), block: m.hasAttribute("data-block"), target: m, onDone: function (tex, b) { if (!m.isConnected) return; if (tex !== m.getAttribute("data-tex")) m.removeAttribute("data-src"); m.setAttribute("data-tex", tex); if (b) m.setAttribute("data-block", "1"); else m.removeAttribute("data-block"); HubMath.draw(m); HubMath.pad(m); changed(); }, onDelete: function () { m.remove(); tidy(); changed(); } });
      else if (a && (e.metaKey || e.ctrlKey) && /^https?:/.test(a.href)) window.open(a.href, "_blank", "noopener");
    });
    ed.addEventListener("paste", function (e) {
      var d = e.clipboardData; if (!d) return; var pic = [].filter.call(d.files || [], function (f) { return /^image\//.test(f.type); }), h = d.getData("text/html"), t = d.getData("text/plain"), r = range(); e.preventDefault();
      if (pic.length && !h) { kept = r && r.cloneRange(); return pictures(pic); } if (r && up(r.startContainer, "pre")) return document.execCommand("insertText", false, t);
      if (h) { document.execCommand("insertHTML", false, NoteClean.clean(h, /data-(kind|tex|checked|n)=/.test(h))); } else document.execCommand("insertText", false, t); tidy(); changed();
    });
    ed.addEventListener("drop", function (e) { var p = [].filter.call(e.dataTransfer && e.dataTransfer.files || [], function (f) { return /^image\//.test(f.type); }); if (!p.length) return; e.preventDefault(); pictures(p); });
    ed.addEventListener("dragover", function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, "Files") >= 0) e.preventDefault(); });

    /* ---------- pictures: made smaller, then kept with the link ---------- */
    function pictures(list) {
      var b = o.toast("Adding the picture\u2026", true); [].slice.call(list, 0, 8).reduce(function (p, f) { return p.then(function () { return small(f).then(function (blob) { return fetch("/api/share?id=" + encodeURIComponent(o.id), { method: "POST", headers: { "content-type": blob.type }, body: blob }); }).then(function (r) { if (!r.ok) throw new Error(r.status === 413 ? "There\u2019s no room for more pictures in this note." : ""); return r.json(); }).then(function (j) { var n = o.note(); o.set({ files: n.files.concat(j.file) }); block('<div class="emb" data-kind="file" data-file="' + j.file + '" data-pw="60"></div>'); }); }); }, Promise.resolve()).then(function () { b.done(); }, function (e) { b.done(e && e.message || "That picture couldn\u2019t be added."); });
    }
    function small(f) { return createImageBitmap(f).then(function (im) { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return new Promise(function (ok, no) { c.toBlob(function (b) { if (b && /webp/.test(b.type) && b.size < 1.4e6) return ok(b); var w = document.createElement("canvas"); w.width = c.width; w.height = c.height; var x = w.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w.width, w.height); x.drawImage(c, 0, 0); w.toBlob(function (j) { if (j) ok(j); else no(new Error("")); }, "image/jpeg", 0.8); }, "image/webp", 0.86); }); }); }

    /* ================================================================ the bar */
    var I = {
      undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>', ul: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', ol: '<path d="M10 6h10M10 12h10M10 18h10M4 4.5L5.5 4v4M4 16h2.5L4 19.5h2.5"/>',
      check: '<rect x="3.5" y="4.5" width="6" height="6" rx="1.5"/><path d="M5 7.5l1.2 1.2L8.5 6M13 7.5h7.5M13 17h7.5"/><rect x="3.5" y="14" width="6" height="6" rx="1.5"/>', quote: '<path d="M5 5v14M10 8h10M10 12h10M10 16h6"/>', box: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14M12 10h5M12 14h3"/>', hl: '<path d="M9 14l-4 4v2h4l4-4"/><path d="M9 14l7-9 3 3-9 7z"/>',
      link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6"/>', math: '<path d="M17.5 7.5V5H6l6.5 7L6 19h11.5v-2.5"/>', img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M20.5 16l-5-5-9 8.5"/>', table: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M3.5 14.5h17M9.5 5v14M15 5v14"/>'
    }, B = [["undo", "Undo"], ["redo", "Redo"], "|", ["style"], "|", ["b", "Bold", "<b>B</b>"], ["i", "Italic", "<i>I</i>"], ["u", "Underline", "<u>U</u>"], ["s", "Strikethrough", "<s>S</s>"], ["hl", "Highlight"], ["link", "Link"], "|", ["ul", "Bullet list"], ["ol", "Numbered list"], ["check", "Checklist"], ["quote", "Quote"], ["box", "Box"], "|", ["math", "Equation"], ["img", "Picture"], ["table", "Table"]];
    var bar = document.createElement("div"); bar.className = "ebar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Editing");
    bar.innerHTML = '<div class="ebar-in">' + B.map(function (x) { return x === "|" ? '<i class="dv"></i>' : x[0] === "style" ? '<select aria-label="Text style"><option value="p">Text</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option></select>' : '<button type="button" data-e="' + x[0] + '" aria-label="' + x[1] + '" title="' + x[1] + '">' + (x[2] || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[x[0]] + "</svg>") + "</button>"; }).join("") + '<span class="sv" role="status"></span></div><input type="file" accept="image/*" multiple hidden>';
    document.querySelector(".top").after(bar); var file = bar.querySelector("input[type=file]"), st = bar.querySelector("select");
    bar.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("click", function (e) { var b = e.target.closest("[data-e]"); if (b) act(b.dataset.e, b); });
    st.addEventListener("mousedown", function () { var r = range(); kept = r && r.cloneRange(); }); st.addEventListener("change", function () { if (kept) { ed.focus(); sel().removeAllRanges(); sel().addRange(kept); kept = null; } act(st.value); });
    file.addEventListener("change", function () { pictures(file.files); file.value = ""; });
    function wrap(html) { var r = range(), b = r && up(r.startContainer, "p,h1,h2,h3"); if (!b || b.parentNode !== ed) return block(html.replace("@", "<br>")); var d = document.createElement("div"); d.innerHTML = html.replace("@", ""); var n = d.firstChild, p = n.querySelector("p"); b.replaceWith(n); while (b.firstChild) p.appendChild(b.firstChild); if (!p.firstChild) p.innerHTML = "<br>"; if (!n.nextElementSibling) n.after(Object.assign(document.createElement("p"), { innerHTML: "<br>" })); sel().selectAllChildren(p); sel().collapseToEnd(); changed(); }
    function out(b) { var L = [].slice.call(b.childNodes); b.replaceWith.apply(b, L); changed(); }
    function act(a, btn) {
      var r = range(), n = r && r.startContainer, x;
      if (/^(b|i|u|s)$/.test(a)) return cmd({ b: "bold", i: "italic", u: "underline", s: "strikeThrough" }[a]);
      if (a === "undo" || a === "redo") return cmd(a); if (/^(p|h1|h2|h3)$/.test(a)) return cmd("formatBlock", a);
      /* one plain line: made by hand, as the browser would melt it into a list of another kind next to it */
      x = up(n, "p"); if (/^(ul|ol|check)$/.test(a) && x && x.parentNode === ed && r.collapsed) { var l = document.createElement(a === "ol" ? "ol" : "ul"), li = document.createElement("li"), k = r.startContainer === x ? null : r.startContainer, at = r.startOffset; if (a === "check") { l.className = "checklist"; li.setAttribute("data-checked", "false"); } while (x.firstChild) li.appendChild(x.firstChild); if (!li.firstChild) li.innerHTML = "<br>"; l.appendChild(li); x.replaceWith(l); if (k && k.isConnected) sel().collapse(k, at); else sel().collapse(li, 0); changed(); return tools(); }
      if (a === "ul" || a === "ol") { x = up(n, "ul.checklist"); if (x) { x.classList.remove("checklist"); [].forEach.call(x.children, function (li) { li.removeAttribute("data-checked"); }); if (a === "ul") return changed(); } return cmd(a === "ul" ? "insertUnorderedList" : "insertOrderedList"); }
      if (a === "check") { x = up(n, "ul.checklist"); if (x) return cmd("insertUnorderedList"); if (!up(n, "ul")) cmd("insertUnorderedList"); x = range() && up(range().startContainer, "ul"); if (x) { x.className = "checklist"; tidy(); changed(); } return; }
      if (a === "quote") { x = up(n, "blockquote"); return x ? out(x) : wrap("<blockquote><p>@</p></blockquote>"); } if (a === "box") { x = up(n, ".callout"); return x ? out(x) : wrap('<div class="callout" data-kind="key"><p>@</p></div>'); }
      if (a === "hl") { x = up(n, "mark"); if (x) return out(x); if (!r || r.collapsed) return o.toast("Select some words first"); var d = document.createElement("div"); d.appendChild(r.cloneContents()); if (d.querySelector("p,li,h1,h2,h3,td,div")) return o.toast("Select words in one paragraph"); x = document.createElement("mark"); x.appendChild(r.extractContents()); r.insertNode(x); sel().selectAllChildren(x); return changed(); }
      if (a === "link") return link(btn); if (a === "img") { kept = r && r.cloneRange(); return file.click(); }
      if (a === "table") { kept = r && r.cloneRange(); var row = function (t) { return "<tr>" + ("<" + t + "><br></" + t + ">").repeat(3) + "</tr>"; }; return block("<table><thead>" + row("th") + "</thead><tbody>" + row("td") + row("td") + "</tbody></table>"); }
      if (a === "math") { kept = r && r.cloneRange(); HubMath.edit({ tex: "", block: false, onDone: function (tex, b) { if (b) block("<p>" + HubMath.span(tex, true) + "</p>"); else insert(HubMath.span(tex) + "\u200b"); }, onCancel: function () { ed.focus(); } }); }
    }
    function link(btn) {
      var r = range(), a = r && up(r.startContainer, "a"); if (!r) return; kept = r.cloneRange(); var p = o.pop(btn || bar.querySelector("[data-e=link]"), "pop-link", '<input type="url" placeholder="Paste a link" aria-label="Link"><button type="button">' + (a ? "Save" : "Add") + "</button>"); if (!p) return; var i = p.querySelector("input"); if (a) i.value = a.getAttribute("href"); i.focus();
      var go = function () { var u = i.value.trim(); if (u && !/^[a-z]+:/i.test(u)) u = "https://" + u; o.close(); if (a) { if (u && NoteClean.safeUrl(u)) a.href = u; else if (!u) out(a); return changed(); } if (!NoteClean.safeUrl(u)) return; if (kept.collapsed) return insert('<a href="' + o.esc(u) + '">' + o.esc(u) + "</a>"); ed.focus(); sel().removeAllRanges(); sel().addRange(kept); kept = null; cmd("createLink", u); };
      p.querySelector("button").addEventListener("click", go); i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    }
    function tools() {
      var r = range(); if (!r) return; [["b", "bold"], ["i", "italic"], ["u", "underline"], ["s", "strikeThrough"]].forEach(function (x) { bar.querySelector("[data-e=" + x[0] + "]").setAttribute("aria-pressed", document.queryCommandState(x[1]) && !(x[0] === "b" && up(r.startContainer, "h1,h2,h3,th"))); });
      var h = up(r.startContainer, "h1,h2,h3"), l = up(r.startContainer, "ul,ol"); st.value = h ? h.tagName.toLowerCase() : "p"; [["ul", l && l.tagName === "UL" && !l.classList.contains("checklist")], ["ol", l && l.tagName === "OL"], ["check", l && l.classList.contains("checklist")], ["quote", up(r.startContainer, "blockquote")], ["box", up(r.startContainer, ".callout")], ["link", up(r.startContainer, "a")], ["hl", up(r.startContainer, "mark")]].forEach(function (x) { bar.querySelector("[data-e=" + x[0] + "]").setAttribute("aria-pressed", !!x[1]); });
    }
    document.addEventListener("selectionchange", function () { if (range()) { tools(); HubLive.at(NoteMerge.spot(ed)); } });

    /* ================================================================ who is here */
    var mine = "";
    function faces() { o.name.innerHTML = HubLive.faces(people) + '<button type="button" class="me" title="Your name">' + o.esc(mine || me || "Add your name") + "</button>"; }
    o.name.addEventListener("click", function (e) {
      var b = e.target.closest(".me"); if (!b || mine) return; var i = document.createElement("input"); i.maxLength = 24; i.value = me; i.placeholder = "Your name"; i.setAttribute("aria-label", "Your name"); b.replaceWith(i); i.focus(); i.select(); var over = false, end = function (ok) { if (over) return; over = true; if (ok) { me = i.value.replace(/\s+/g, " ").trim(); try { localStorage.setItem("share-name", me); } catch (x) {} HubLive.join({ s: o.id, name: me }); } faces(); };
      i.addEventListener("blur", function () { end(true); }); i.addEventListener("keydown", function (x) { if (x.key === "Enter") end(true); if (x.key === "Escape") end(false); });
    });
    HubLive.join({ s: o.id, name: me }); HubLive.carets(function () { return ed; }, document.getElementById("paper")); faces(); tidy();
    fetch("/api/auth/me").then(function (r) { return r.json(); }).then(function (j) { if (j.user && j.user.name) { mine = j.user.name.split(" ")[0]; faces(); } }).catch(function () {});
    return { take: join, pull: pull, who: function (l) { people = HubLive.who(l); if (!o.name.querySelector("input")) faces(); } };
  }
  window.ShareEdit = { start: start };
})();
