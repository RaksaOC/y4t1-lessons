/* A file or a presentation in a shared project, to look at. ShareFile.show(what the server said, box, link) */
(function () {
  "use strict";
  function size(n) { return n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + " KB" : (n / 1e6).toFixed(1) + " MB"; }
  function deck(n, box) {
    var list = window.HubDeck ? [] : ["/features/focus/ambience.js", "/features/slides/present-looks.js", "/features/slides/present.js", "/features/slides/deck.js"]; document.getElementById("when").textContent = "";
    if (!n.deck) return void box.replaceChildren(HubStates.empty({ title: "This presentation is empty" }));
    var go = function () { return HubDeck.pages(n.deck).then(function (P) { var w = Math.min(1600, Math.round(box.clientWidth * Math.min(2, devicePixelRatio || 1))); box.className = "ed pages"; box.replaceChildren.apply(box, P.map(function (p, i) { var c = p.paint(w); c.setAttribute("role", "img"); c.setAttribute("aria-label", "Page " + (i + 1) + (p.title ? ": " + p.title : "")); return c; })); }); };
    list.reduce(function (p, s) { return p.then(function () { return new Promise(function (ok, no) { var x = document.createElement("script"); x.src = s; x.onload = ok; x.onerror = no; document.head.appendChild(x); }); }); }, Promise.resolve()).then(go).catch(function (e) { console.error(e); box.replaceChildren(HubStates.error({ title: "It couldn\u2019t be opened", go: ["Try again", function () { location.reload(); }] })); });
  }
  function show(n, box, id) {
    if (n.kind === "deck") return deck(n, box);
    var raw = "/api/share?raw&id=" + encodeURIComponent(id), when = document.getElementById("when"), a = document.createElement("a"), t = n.type || ""; when.textContent = size(n.size) + " \u00b7 "; a.textContent = "Download"; a.href = raw; a.download = n.title; when.appendChild(a);
    var kind = /^image\/(png|jpe?g|gif|webp|avif|bmp)$/.test(t) ? "img" : /^audio\//.test(t) ? "audio" : /^video\//.test(t) ? "video" : t === "application/pdf" ? "pdf" : /^text\/(plain|markdown|csv)|^application\/json$/.test(t) || /\.(txt|md|csv|json|js|ts|py|java|c|cpp|h|css|sql|sh|yml|yaml)$/i.test(n.title) ? "text" : "";
    if (!kind || n.size > (kind === "text" ? 2e6 : 120e6)) return void box.replaceChildren(HubStates.empty({ title: "No preview for this file", go: ["Download", function () { a.click(); }] }));
    fetch(raw, { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return kind === "text" ? r.text() : r.blob(); }).then(function (b) {
      if (kind === "text") { var p = document.createElement("pre"); p.textContent = b; return void box.replaceChildren(p); }
      if (kind === "pdf") { var h = document.createElement("div"); h.className = "fpdf"; box.replaceChildren(h); return import("/viewers/pdf.js").then(function (v) { return v.mount(h, b, { compact: false, name: n.title, onError: function () { box.replaceChildren(HubStates.error({ title: "This PDF couldn\u2019t be opened" })); } }); }); }
      var e = document.createElement(kind); e.src = URL.createObjectURL(new Blob([b], { type: t })); if (kind === "img") e.alt = n.title; else e.controls = true; e.style.cssText = "display:block;max-width:100%;margin:0 auto" + (kind === "audio" ? ";width:100%" : ""); box.replaceChildren(e);
    }).catch(function (e) { if (e) console.error(e); box.replaceChildren(HubStates.error({ icon: "offline", title: "The file couldn\u2019t be opened", go: ["Try again", function () { location.reload(); }] })); });
  }
  window.ShareFile = { show: show };
})();
