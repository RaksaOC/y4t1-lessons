/* Editing on a share page whose owner allows it. Everyone writes in the same note: what you type is sent a moment later with the
   version it was made from; if someone else was quicker, the two are put together (NoteMerge) and sent again. */
(function () {
  "use strict";
  function start(o) {
    var ed = o.ed, title = o.title, base = { html: o.note().html, title: o.note().title, rev: o.note().rev }, dirty = false, busy = false, again = false, timer = 0, people = [], me = "", drawn = {}, bar = null;
    try { me = localStorage.getItem("share-name") || ""; } catch (e) {}
    ed.contentEditable = "true"; ed.spellcheck = true; ed.setAttribute("role", "textbox"); ed.setAttribute("aria-multiline", "true"); ed.setAttribute("aria-label", "Note"); ed.removeAttribute("aria-live");
    title.contentEditable = "plaintext-only"; if (title.contentEditable !== "plaintext-only") title.contentEditable = "true"; title.setAttribute("data-ph", "Untitled"); title.textContent = o.note().title; document.body.classList.add("editing");
    try { document.execCommand("defaultParagraphSeparator", false, "p"); document.execCommand("styleWithCSS", false, false); } catch (e) {}

    /* ================================================================ keeping in step */
    var name = function () { return title.textContent.replace(/\s+/g, " ").trim(); };
    var sv = document.createElement("span"), off = false; sv.className = "sv"; sv.setAttribute("role", "status"); o.name.before(sv);
    function state(s) { off = s === "off"; sv.textContent = s === "off" ? "Not saved. Trying again\u2026" : ""; }
    function changed() { dirty = true; dispatchEvent(new Event("hub-wrote")); clearTimeout(timer); timer = setTimeout(send, people.length ? 260 : 700); }
    function send() {
      if (busy) { again = true; return; } if (!dirty) return; busy = true; dirty = false; var html = o.whole(), t = name(), B = drawn, some = Object.keys(B).length; drawn = {}; var back = function () { drawn = Object.assign({}, B, drawn); };
      fetch("/api/share?id=" + encodeURIComponent(o.id), { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rev: base.rev, title: t, html: html, boards: some ? B : undefined, c: HubLive.id }) }).then(function (r) {
        if (r.status === 200) return r.json().then(function (j) { base = { html: html, title: t, rev: j.rev }; o.set({ html: html, title: t, rev: j.rev, updated: j.updated }); state("ok"); });
        if (r.status === 409) return r.json().then(function (j) { back(); dirty = true; join(Object.assign({}, o.note(), j)); });
        if (r.status === 404 || r.status === 403) return location.reload();
        if (r.status === 413) { o.toast("This note is full. Take something out first."); return; } throw 0;
      }).catch(function () { back(); dirty = true; state("off"); clearTimeout(timer); timer = setTimeout(send, 4000); }).then(function () { busy = false; if (again || (dirty && !off)) { again = false; if (wantPull) { wantPull = false; pull(); } else send(); } else if (wantPull) { wantPull = false; pull(); } });
    }
    /* theirs is the newest saved version: mine goes on top of it */
    function join(n) {
      if (n.rev === base.rev) return; var mine = o.whole(), t = name(), html = NoteMerge.html(base.html, mine, n.html), was = base.html, tt = t === base.title ? n.title : t;
      base = { html: n.html, title: n.title, rev: n.rev }; if (document.activeElement !== title || t !== tt) { if (title.textContent !== tt) title.textContent = tt; }
      bar.merged(was, n.html); o.show(Object.assign({}, n, { html: html, title: tt, boards: Object.assign({}, n.boards, drawn) })); bar.refresh(); if (o.whole() !== NoteMerge.split(n.html).join("") || tt !== n.title) dirty = true; HubLive.redraw();
    }
    var wantPull = false, pt = 0;
    function pull() { if (busy) { wantPull = true; return; } clearTimeout(pt); pt = setTimeout(function () { if (busy) { wantPull = true; return; } busy = true; o.fetchNote().then(function (r) { if (r.status === 404) return location.reload(); if (!r.ok) throw 0; return r.json().then(join); }).catch(function () {}).then(function () { busy = false; again = false; if (dirty) changed(); if (wantPull) { wantPull = false; pull(); } }); }, 60); }
    window.hubSave = function () { send(); return dirty || busy; }; /* share-project.js, before it lets this page go */
    addEventListener("beforeunload", function (e) { if (dirty || busy) { send(); e.preventDefault(); } });

    /* ================================================================ writing */
    var sel = function () { return getSelection(); }, range = function () { var s = sel(); return s.rangeCount && ed.contains(s.focusNode) ? s.getRangeAt(0) : null; };
    function up(n, q) { n = n && n.nodeType === 3 ? n.parentElement : n; n = n && n.closest(q); return n && n !== ed && ed.contains(n) ? n : null; }
    function edited() { tidy(); changed(); HubLive.redraw(); }
    /* text straight in the note, or a div, becomes a paragraph; something new gets its looks */
    function tidy() {
      var loose = function (n) { return n && (n.nodeType === 3 || (n.nodeType === 1 && /^(A|B|STRONG|I|EM|U|S|STRIKE|SPAN|FONT|CODE|MARK|SUB|SUP|BR|IMG)$/.test(n.tagName))); };
      [].slice.call(ed.childNodes).forEach(function (n) {
        if (n.parentNode !== ed) return; if (n.nodeType === 1 && n.tagName === "DIV" && !n.className) { var q = document.createElement("p"); while (n.firstChild) q.appendChild(n.firstChild); return n.replaceWith(q); }
        if (!loose(n) || (n.nodeType === 3 && !n.nodeValue.trim())) return; var p = document.createElement("p"), s = sel(), at = s.rangeCount && ed.contains(s.anchorNode) && s.anchorNode !== ed ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null, x = n; n.before(p); while (loose(x)) { var nx = x.nextSibling, br = x.tagName === "BR"; p.appendChild(x); if (br) break; x = nx; } if (p.childNodes.length > 1 && p.lastChild.tagName === "BR") p.lastChild.remove(); if (at && at[0].isConnected && at[2].isConnected) s.setBaseAndExtent(at[0], at[1], at[2], at[3]);
      });
      /* the browser puts a new list inside the paragraph: take it out, with the caret where it was */
      [].slice.call(ed.querySelectorAll("p")).forEach(function (p) { if (![].some.call(p.children, function (c) { return /^(UL|OL|P|H[1-3]|BLOCKQUOTE|TABLE|PRE|DIV)$/.test(c.tagName); })) return; var s = sel(), n = s.focusNode, k = s.focusOffset, L = [].slice.call(p.childNodes).filter(function (c) { return c.nodeType === 1 || c.nodeValue.trim(); }); p.replaceWith.apply(p, L); if (n && n !== p && n.isConnected) s.collapse(n, k); });
      if (!ed.firstElementChild) { ed.innerHTML = "<p><br></p>"; } [].forEach.call(ed.querySelectorAll("ul.checklist>li:not([data-checked])"), function (li) { li.setAttribute("data-checked", "false"); });
      var L = [].filter.call(ed.children, function (x) { return [].some.call(x.matches(".emb") ? [x] : x.querySelectorAll(".emb"), function (e) { return !e._src; }) || [].some.call(x.querySelectorAll(".math"), function (m) { return !m.querySelector(".katex"); }); }); if (L.length) o.dress(L);
    }
    ed.addEventListener("input", function () { if (bar.busy()) return; bar.typed(); bar.edited(); edited(); });
    title.addEventListener("input", changed);
    title.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ed.focus(); } });
    title.addEventListener("paste", function (e) { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " ")); });
    ed.addEventListener("keydown", function (e) {
      var r = range(); if (!r) return;
      if (e.key === "Tab") { var c = up(r.startContainer, "td,th"); e.preventDefault(); if (c) { var all = [].slice.call(c.closest("table").querySelectorAll("td,th")), i = all.indexOf(c) + (e.shiftKey ? -1 : 1); if (i >= all.length) { var tr = c.closest("tr"), row = tr.cloneNode(true); [].forEach.call(row.children, function (x) { x.innerHTML = "<br>"; x.classList.remove("cur"); }); bar.change(function () { tr.after(row); }); all = [].slice.call(c.closest("table").querySelectorAll("td,th")); } if (all[i]) { sel().selectAllChildren(all[i]); sel().collapseToEnd(); } } else if (up(r.startContainer, "li")) bar.exec(e.shiftKey ? "outdent" : "indent"); else if (up(r.startContainer, "pre")) document.execCommand("insertText", false, "    "); return; }
      if (e.key === "Enter" && !e.shiftKey && up(r.startContainer, "pre")) { e.preventDefault(); document.execCommand("insertText", false, "\n"); return; }
      if (e.key === "Enter" && !e.shiftKey && up(r.startContainer, "h1,h2,h3")) setTimeout(function () { var h = range() && up(range().startContainer, "h1,h2,h3"); if (h && !h.textContent.trim()) bar.exec("formatBlock", "<p>"); }, 0);
    });
    /* "# ", "- ", "1. ", "[] " and "> " at the start of a line, like in Spacebar */
    ed.addEventListener("beforeinput", function (e) {
      if (e.inputType !== "insertText" || e.data !== " ") return; var r = range(), p = r && r.collapsed && up(r.startContainer, "p"); if (!p || p.parentNode !== ed) return; var q = document.createRange(); q.selectNodeContents(p); q.setEnd(r.startContainer, r.startOffset); var t = q.toString().replace(/\u200b/g, ""), a = { "#": "h1", "##": "h2", "###": "h3", "-": "ul", "*": "ul", "1.": "ol", "[]": "check", ">": "quote" }[t]; if (!a) return;
      e.preventDefault(); sel().removeAllRanges(); sel().addRange(q); document.execCommand("delete"); if (a[0] === "h") bar.exec("formatBlock", "<" + a + ">"); else if (a === "quote") bar.setBlock("blockquote"); else bar.change(function () { /* made by hand: the browser would melt it into a list of another kind next to it */
        var l = document.createElement(a === "ol" ? "ol" : "ul"), li = document.createElement("li"); if (a === "check") { l.className = "checklist"; li.setAttribute("data-checked", "false"); } while (p.firstChild) li.appendChild(p.firstChild); if (!li.textContent.trim() && !li.querySelector("img,.math,br")) li.innerHTML = "<br>"; l.appendChild(li); p.replaceWith(l); sel().collapse(li, 0);
      });
    });
    ed.addEventListener("click", function (e) {
      var li = e.target.closest && e.target.closest("ul.checklist>li"), a = e.target.closest && e.target.closest("a[href]");
      if (li && e.clientX - li.getBoundingClientRect().left < 26) bar.change(function () { li.setAttribute("data-checked", li.getAttribute("data-checked") !== "true"); });
      else if (a && (e.metaKey || e.ctrlKey) && /^https?:/.test(a.href)) window.open(a.href, "_blank", "noopener");
    });
    ed.addEventListener("paste", function (e) {
      var d = e.clipboardData; if (!d) return; var pic = NoteClean.pics(d), h = d.getData("text/html"), t = d.getData("text/plain"), r = range(); e.preventDefault();
      if (pic.length) return pictures(pic); if (r && up(r.startContainer, "pre")) return document.execCommand("insertText", false, t); if (bar.paste(t, h)) return;
      if (h) { var c = NoteClean.clean(h, /data-(kind|tex|checked|n)=/.test(h)); if (!c.trim() && /<img[\s>]/i.test(h)) return o.toast(NoteClean.noPic); document.execCommand("insertHTML", false, c); } else document.execCommand("insertText", false, t); edited();
    });
    ed.addEventListener("drop", function (e) { var p = [].filter.call(e.dataTransfer && e.dataTransfer.files || [], function (f) { return /^image\//.test(f.type); }); if (!p.length) return; e.preventDefault(); var at = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY); if (at && ed.contains(at.startContainer)) bar.select(at); pictures(p); });
    ed.addEventListener("dragover", function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, "Files") >= 0) e.preventDefault(); });

    /* ---------- pictures: made smaller, then kept with the link ---------- */
    function upload(f) {
      return small(f).then(function (blob) { return fetch("/api/share?id=" + encodeURIComponent(o.id), { method: "POST", headers: { "content-type": blob.type }, body: blob }); })
        .then(function (r) { if (!r.ok) throw new Error(r.status === 413 ? "There\u2019s no room for more pictures in this note." : ""); return r.json(); }).then(function (j) { o.set({ files: o.note().files.concat(j.file) }); return j.file; });
    }
    function pictures(list) {
      var b = o.toast("Adding the picture\u2026", true), at = bar.at(); [].slice.call(list, 0, 8).reduce(function (p, f) { return p.then(function () { return upload(f); }).then(function (id) { if (at && ed.contains(at.startContainer)) bar.select(at); at = null; bar.change(function () { bar.block('<div class="emb" data-kind="file" data-file="' + id + '"></div>'); }); }); }, Promise.resolve()).then(function () { b.done(); }, function (e) { b.done(e && e.message || "That picture couldn\u2019t be added."); });
    }
    function small(f) { return createImageBitmap(f).then(function (im) { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return new Promise(function (ok, no) { c.toBlob(function (b) { if (b && /webp/.test(b.type) && b.size < 1.4e6) return ok(b); var w = document.createElement("canvas"); w.width = c.width; w.height = c.height; var x = w.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w.width, w.height); x.drawImage(c, 0, 0); w.toBlob(function (j) { if (j) ok(j); else no(new Error("")); }, "image/jpeg", 0.8); }, "image/webp", 0.86); }); }); }

    /* ================================================================ the bar: Spacebar's own (share-bar.js) */
    var file = document.createElement("input"); file.type = "file"; file.accept = "image/*"; file.multiple = true; file.hidden = true; document.body.appendChild(file); file.addEventListener("change", function () { pictures(file.files); file.value = ""; });
    bar = ShareBar.start({ ed: ed, paper: document.getElementById("paper"), esc: o.esc, toast: o.toast, close: o.close, look: o.look, setLook: o.setLook, whole: o.whole, edited: edited, pick: function () { file.click(); }, upload: upload,
      put: function (html) { o.show(Object.assign({}, o.note(), { html: html })); }, blob: function (f) { return fetch(o.url(f)).then(function (r) { return r.ok ? r.blob() : null; }); }, open: function (f) { window.open(o.url(f), "_blank", "noopener"); } });
    [].forEach.call(ed.querySelectorAll(".emb"), bar.deck);
    document.addEventListener("selectionchange", function () { if (range()) HubLive.at(NoteMerge.spot(ed)); });

    /* ================================================================ who is here */
    var mine = "";
    function faces() { o.name.innerHTML = HubLive.faces(people) + '<button type="button" class="me" title="Your name">' + o.esc(mine || me || "Add your name") + "</button>"; }
    o.name.addEventListener("click", function (e) {
      var b = e.target.closest(".me"); if (!b || mine) return; var i = document.createElement("input"); i.maxLength = 24; i.value = me; i.placeholder = "Your name"; i.setAttribute("aria-label", "Your name"); b.replaceWith(i); i.focus(); i.select(); var over = false, end = function (ok) { if (over) return; over = true; if (ok) { me = i.value.replace(/\s+/g, " ").trim(); try { localStorage.setItem("share-name", me); } catch (x) {} HubLive.join({ s: o.id, name: me }); } faces(); };
      i.addEventListener("blur", function () { end(true); }); i.addEventListener("keydown", function (x) { if (x.key === "Enter") end(true); if (x.key === "Escape") end(false); });
    });
    HubLive.join({ s: o.id, name: me }); HubLive.carets(function () { return ed; }, document.getElementById("paper")); faces(); tidy();
    fetch("/api/auth/me").then(function (r) { return r.json(); }).then(function (j) { if (j.user && j.user.name) { mine = j.user.name.split(" ")[0]; faces(); } }).catch(function () {});
    return { take: join, pull: pull, deck: bar.deck, extra: bar.extra, touch: changed, draw: function (id, doc) { drawn[id] = doc; var n = o.note(), q = {}; q[id] = doc; o.set({ boards: Object.assign({}, n.boards, q) }); changed(); }, who: function (l) { people = HubLive.who(l); if (!o.name.querySelector("input")) faces(); } };
  }
  window.ShareEdit = { start: start };
})();
