/* Phone as a remote, on the computer: shows a QR code, then takes what the phone sends. Once a phone is there the card folds into a small pill; a click opens it again,
   with two tabs: the code, and everything the phone has sent since. HubPhone.open(api) with api = { title() ("" when no note is open),
   photo(file, read, number) and text(string, number) (true when they were put in the note), undo(number), show(number) (go to it in the note), cmd(name), toast };
   HubPhone.state(s) tells the phone what's on screen (the note, or the slide and its notes). The link ends with the page, or by itself. */
(function () {
  "use strict";
  var L = null, api = null, on = false, after = 0, body = null, last = "", tries = 0, card = null, tab = "in", met = false, LOG = [], pill = null, place = null;
  var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }, X = '<path d="M6 6l12 12M18 6L6 18"/>', PHONE = '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M11 18h2"/>';
  function css() { if (document.getElementById("pl-css")) return; var s = document.createElement("style"); s.id = "pl-css"; s.textContent = ".pl{display:flex;gap:22px;align-items:center;padding:4px 6px}.pl .qr{width:190px;height:190px;flex:none;border-radius:16px;overflow:hidden;background:#fff}.pl .qr svg{display:block;width:100%;height:100%}.pl .tx{flex:1;min-width:0;display:grid;gap:14px;justify-items:start}.pl b{font-size:17px}.pl p{margin:-6px 0 2px;color:var(--muted);line-height:1.5}.pl.mid{flex-direction:column;gap:16px;padding-top:10px}@media (max-width:560px){.pl{flex-direction:column;text-align:center}.pl .tx{justify-items:center}}" +
      ".pl-t{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;border-radius:12px;background:var(--surface-2);margin-bottom:14px}.hdk .pl-t button{height:33px;border-radius:9px;color:var(--muted)}.hdk .pl-t button[aria-selected=true]{background:var(--bg);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.2)}.pl-t span{margin-left:6px;opacity:.65;font-variant-numeric:tabular-nums}" +
      ".pl-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px;max-height:min(46vh,380px);overflow-y:auto;padding:1px}.pl-i{position:relative;min-width:0}.pl-i.w{grid-column:1/-1}.hdk .pl-i>button:first-child{display:block;width:100%;text-align:left;border-radius:14px}.pl-i img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px;background:var(--surface-2)}.pl-i .pl-q{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;padding:12px 15px;border-radius:14px;background:var(--surface-2);font-weight:500;font-size:14px;line-height:1.45;overflow-wrap:anywhere}.pl-i small{display:block;margin:5px 2px 0;font-weight:500;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pl-i>button:first-child:hover :is(img,.pl-q){filter:brightness(1.1)}.pl-i em{position:absolute;left:8px;top:8px;padding:2px 9px;border-radius:99px;background:rgba(0,0,0,.62);color:#fff;font:700 11.5px var(--f-body,system-ui)}.hdk .pl-i .rm{position:absolute;right:6px;top:6px;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.62);color:#fff;opacity:0;transition:opacity .12s}.pl-i:hover .rm,.pl-i .rm:focus-visible{opacity:1}@media (hover:none){.pl-i .rm{opacity:1!important}}.pl-i .rm svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round}.pl-0{margin:0;padding:44px 0 50px;text-align:center;color:var(--muted)}" +
      ".pl-pill .go{padding:0 9px 0 11px}.pl-pill i{width:9px;height:9px;border-radius:50%;background:var(--muted)}.pl-pill.on i{background:#30b350}.pl-pill span{font-variant-numeric:tabular-nums}.pl-pill span:empty{display:none}.pl-pill.new{animation:pl-n .5s 2 ease-in-out}@keyframes pl-n{50%{transform:scale(1.09)}}@media (prefers-reduced-motion:reduce){.pl-pill.new{animation:none}}"; document.head.appendChild(s); }
  function call(m, q, b) { return fetch("/api/phone" + (q || ""), { method: m, credentials: "same-origin", cache: "no-store", headers: b ? { "content-type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined }).then(function (r) { if (!r.ok) { var e = new Error(String(r.status)); e.status = r.status; throw e; } return r.json(); }); }
  function start() { return L ? Promise.resolve(L) : call("POST", "", { do: "open" }).then(function (j) { L = j; after = 0; last = ""; tries = 0; met = false; LOG = []; listen(j.id); state(); return j; }); }
  function end() { if (L) call("DELETE", "?id=" + L.id).catch(function () {}); L = null; on = met = false; LOG = []; paint(); }
  function listen(id) {
    if (!L || L.id !== id) return; call("GET", "?id=" + id + "&desk=1&after=" + after).then(function (j) {
      if (!L || L.id !== id) return; tries = 0; if (j.phone !== on) { on = j.phone; if (on && !met) { met = true; tab = "in"; if (card) card.close(); api.toast("Phone connected"); } paint(); }
      j.items.forEach(function (i) { if (i.n <= after) return; after = i.n; if (i.kind === "cmd") { if (/^undo:/.test(i.text)) drop(+i.text.slice(5)); else api.cmd(i.text); } if (i.kind === "text" && api.text(i.text, i.n)) add({ n: i.n, text: i.text }); if (i.kind === "photo") { var s = atob(i.data), a = new Uint8Array(s.length); for (var k = 0; k < s.length; k++) a[k] = s.charCodeAt(k); var f = new File([a], "phone." + (i.type.split("/")[1] || "jpg").replace("jpeg", "jpg"), { type: i.type }); if (api.photo(f, i.read, i.n)) add({ n: i.n, url: URL.createObjectURL(f), read: i.read }); } }); listen(id);
    }, function (e) { if (!L || L.id !== id) return; if (e.status === 404 || e.status === 401) { L = null; on = met = false; paint(); return; } setTimeout(function () { listen(id); }, Math.min(15000, 1500 * ++tries)); });
  }
  function state(s) { if (!L) return; s = s || {}; var o = { title: s.title != null ? s.title : api.title(), at: s.at || 0, of: s.of || 0, notes: s.notes || "", black: !!s.black }, k = JSON.stringify(o); if (k === last) return; last = k; call("POST", "?id=" + L.id, { do: "state", state: o }).catch(function () { last = ""; }); }
  /* ---------- what came in, newest first ---------- */
  function add(x) { x.t = Date.now(); x.note = api.title(); LOG.unshift(x); paint(); if (pill && !pill.hidden) { pill.classList.remove("new"); void pill.offsetWidth; pill.classList.add("new"); } }
  function drop(n) { api.undo(n); LOG = LOG.filter(function (x) { if (x.n !== n) return true; if (x.url) URL.revokeObjectURL(x.url); return false; }); paint(); }
  function mk(q, t) { var p = q.split("."), e = document.createElement(p[0]); if (p[1]) e.className = p[1]; if (t != null) e.textContent = t; if (p[0] === "button") e.type = "button"; return e; }
  function list() {
    if (!LOG.length) return mk("p.pl-0", "Nothing sent yet"); var g = mk("div.pl-g");
    LOG.forEach(function (x) {
      var d = mk("div.pl-i"), b = mk("button"), w = new Date(x.t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) + " \u00b7 " + x.note; if (!x.url) d.className += " w"; b.title = x.read ? "Photo turned into text" : "Show it in the note"; b.dataset.show = x.n;
      if (x.url) { var im = new Image(); im.src = x.url; im.alt = "Photo"; b.append(im); } else b.append(mk("div.pl-q", x.text)); b.append(mk("small", w)); d.append(b); if (x.read) d.append(mk("em", "Text"));
      if (x.url && !x.read) { var r = mk("button.rm"); r.dataset.rm = x.n; r.title = "Remove from the note"; r.setAttribute("aria-label", "Remove from the note"); r.innerHTML = svg(X); d.append(r); } g.append(d);
    }); return g;
  }
  /* ---------- the pill and the card ---------- */
  function paint() {
    if (L && met && !pill) { css(); pill = document.createElement("div"); pill.className = "pl-pill"; pill.setAttribute("role", "group"); pill.setAttribute("aria-label", "Phone as a remote"); pill.innerHTML = '<button type="button" class="go" title="Phone as a remote" aria-label="Phone as a remote">' + svg(PHONE) + "<i></i><span></span></button>" + '<button type="button" class="end" title="Disconnect" aria-label="Disconnect the phone">' + svg(X) + "</button>"; place = HubDock.pill(pill, "phone"); pill.querySelector(".go").addEventListener("click", function () { open(api); }); pill.querySelector(".end").addEventListener("click", function () { end(); api.toast("Phone disconnected"); }); }
    if (pill) { pill.hidden = !(L && met) || !!card; pill.classList.toggle("on", on); pill.querySelector("span").textContent = LOG.length || ""; place(); }
    if (!body || !body.isConnected) return; if (!L) { body.innerHTML = '<div class="pl"><div class="tx"><b>The code has ended</b><button type="button" class="hd-btn pri" data-pl="new">New code</button></div></div>'; return; }
    if (!met) body.innerHTML = '<div class="pl"><div class="qr"></div><div class="tx"><b>Scan this with your phone</b><p>Then take a photo, and it lands in this note. No sign-in on the phone.</p><button type="button" class="hd-btn" data-pl="end">Cancel</button></div></div>';
    else {
      var y = body.querySelector(".pl-g"), at = y ? y.scrollTop : 0; body.innerHTML = '<div class="pl-t" role="tablist"><button type="button" role="tab" data-tab="qr" aria-selected="' + (tab === "qr") + '">QR code</button><button type="button" role="tab" data-tab="in" aria-selected="' + (tab === "in") + '">Contents<span>' + (LOG.length || "") + "</span></button></div>";
      if (tab === "in") { body.append(list()); y = body.querySelector(".pl-g"); if (y) y.scrollTop = at; } else body.insertAdjacentHTML("beforeend", '<div class="pl mid"><div class="qr"></div><button type="button" class="hd-btn" data-pl="end">Disconnect</button></div>');
    }
    if (card) card.place(); if (body.querySelector(".qr")) import("./viewers/qr.js").then(function (m) { var q = body && body.querySelector(".qr"); if (q && L) q.innerHTML = m.svg(L.url); });
  }
  function open(a) {
    api = a; css(); HubDock.card("Phone as a remote", function (b, c) {
      body = b; card = c; b.innerHTML = '<div class="pl"><div class="tx"><p>Making a code\u2026</p></div></div>';
      b.addEventListener("click", function (e) { var x = e.target.closest("button"), s = x && x.dataset; if (!x) return; if (s.pl === "end") { end(); c.close(); } if (s.pl === "new") go(); if (s.tab) { tab = s.tab; paint(); } if (s.show) { c.close(); api.show(+s.show); } if (s.rm) drop(+s.rm); });
      var go = function () { start().then(paint, function (e) { b.innerHTML = '<div class="pl"><div class="tx"><p>' + (!navigator.onLine ? "You\u2019re offline. This needs the internet." : e.status === 401 ? "Sign in again to connect a phone." : "That didn\u2019t work. Try again in a moment.") + '</p><button type="button" class="hd-btn pri" data-pl="new">Try again</button></div></div>'; }); }; go();
    }, function () { body = card = null; paint(); }, 480);
  }
  addEventListener("pagehide", function () { if (L) try { fetch("/api/phone?id=" + L.id, { method: "DELETE", keepalive: true, credentials: "same-origin" }); } catch (e) {} });
  window.HubPhone = { open: open, state: state, on: function () { return !!L; } };
})();
