/* The address bar of Spacebar's browser panel, the way Chrome does it: what you opened and searched before, your open tabs and Google's suggestions
   under the bar, the rest of an address you know filled in as you type, and a History page.
   NoteWeb.box(bar, host, o)     o: { addr(text) -> address, says(address) -> { q, bar }, sites, tabs() -> [{ i, url, name }], go(url, newTab), front(i), reset(), ic, esc }
   NoteWeb.visit(url)            remembers a page that was opened
   NoteWeb.page(box, o)          draws the History page; o also has toast(text, action, fn) and menu(button, items)
   Kept in this browser only: "hub-web-hist" = [{ u, n: times, a: last }], newest first. "hub-web-hints" = "0" turns Google's suggestions off. */
(function () {
  "use strict";
  var KEY = "hub-web-hist", HINTS = "hub-web-hints", MAX = 500, ROWS = 8;
  function read() { try { var l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(function (x) { return x && /^https?:/.test(x.u) && x.a > 0; }) : []; } catch (e) { return []; } }
  function write(l) { try { if (l.length) localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); else localStorage.removeItem(KEY); } catch (e) {} }
  function hints(v) { try { if (v == null) return localStorage.getItem(HINTS) !== "0"; localStorage.setItem(HINTS, v ? "1" : "0"); } catch (e) {} return !!v; }
  function visit(u) { if (!/^https?:/.test(u) || u.length > 2000 || /\/webhp\?igu=1$/.test(u)) return; var l = read(), was = l.filter(function (x) { return x.u === u; })[0]; l = l.filter(function (x) { return x !== was; }); l.unshift({ u: u, n: (was ? was.n || 1 : 0) + 1, a: Date.now() }); write(l); }
  function drop(us) { write(read().filter(function (x) { return us.indexOf(x.u) < 0; })); }
  var bare = function (u) { return u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""); };
  /* a page's name, read from its address: other sites don't let us see their titles */
  function title(u) { try { var x = new URL(u), p = decodeURIComponent(x.pathname).split("/").filter(Boolean).pop() || ""; p = p.replace(/\.(html?|php|aspx?)$/i, "").replace(/[-_+]+/g, " ").trim(); if (!p || p.length < 3 || /^(index|main page|home|watch|search)$/i.test(p) || !/[a-z\u0080-\uffff]{3}/i.test(p) || (/\d/.test(p) && p.length > 24 && !/\s/.test(p))) return ""; return p.charAt(0).toUpperCase() + p.slice(1, 90); } catch (e) { return ""; } }
  function words(t) { return t.toLowerCase().split(/\s+/).filter(Boolean); }

  function box(bar, host, o) {
    var list = document.createElement("div"), rows = [], sel = -1, typed = "", shown = false, turn = 0, wait = 0, google = [], id = "sp-l" + Math.random().toString(36).slice(2, 8);
    list.className = "sp-sug"; list.id = id; list.setAttribute("role", "listbox"); list.hidden = true; host.appendChild(list);
    bar.setAttribute("role", "combobox"); bar.setAttribute("aria-autocomplete", "both"); bar.setAttribute("aria-controls", id); bar.setAttribute("aria-expanded", "false");
    var asRow = function (h, kind) { var q = o.says(h.u).q; return q ? { k: "past", u: h.u, text: q, fill: q, sub: "" } : { k: kind || "past", u: h.u, text: title(h.u) || bare(h.u).split("/")[0], fill: bare(h.u), sub: bare(h.u) }; };
    function build(text) {
      var out = [], L = read(), t = text.trim(), ws = words(t), have = {}, now = Date.now();
      var add = function (r) { var a = r.i == null ? r.u : "tab" + r.i, b = r.sub ? "" : "q " + r.text.toLowerCase(); if (out.length >= ROWS || have[a] || (b && have[b])) return; have[a] = 1; if (b) have[b] = 1; out.push(r); };
      if (!t) { L.slice(0, ROWS).forEach(function (h) { add(asRow(h)); }); return out; }
      var full = bar._fill, u = o.addr(t), q = u && o.says(u).q;
      if (full) add({ k: "url", u: full.u, text: full.text, fill: full.text, sub: "" });
      if (u) add(q ? { k: "find", u: u, text: t, fill: t, sub: "Google" } : { k: "url", u: u, text: t, fill: t, sub: "" }); if (q) have["q " + t.toLowerCase()] = 1;
      var hit = function (s) { s = s.toLowerCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); };
      o.tabs().filter(function (x) { return x.url && hit(x.name + " " + bare(x.url)); }).slice(0, 2).forEach(function (x) { add({ k: "tab", i: x.i, u: x.url, text: x.name, fill: o.says(x.url).bar, sub: bare(x.url).slice(0, 80) }); have[x.url] = 1; });
      L.map(function (h) { var r = asRow(h), s = (r.text + " " + r.sub).toLowerCase(); if (!hit(s)) return null; var pre = r.text.toLowerCase().indexOf(t.toLowerCase()) === 0 || r.sub.toLowerCase().indexOf(t.toLowerCase()) === 0; return { r: r, s: (pre ? 6 : 0) + Math.log2(1 + (h.n || 1)) * 2 + 4 / (1 + (now - h.a) / 6048e5) }; }).filter(Boolean).sort(function (a, b) { return b.s - a.s; }).slice(0, 3).forEach(function (x) { add(x.r); });
      o.sites.filter(function (s) { return hit(s[1] + " " + bare(s[0]).split("/")[0]); }).slice(0, 2).forEach(function (s) { add({ k: "url", u: s[0], text: s[1], fill: bare(s[0]).split("/")[0], sub: bare(s[0]).split("/")[0] }); });
      google.forEach(function (g) { if (g.u) { if (hit(g.t + " " + bare(g.u))) add({ k: "url", u: g.u, text: g.t || bare(g.u), fill: bare(g.u), sub: g.t ? bare(g.u) : "" }); } else if (g.q.toLowerCase() !== t.toLowerCase()) add({ k: "find", u: o.find(g.q), text: g.q, fill: g.q, sub: "" }); });
      return out;
    }
    /* what was typed stays plain and the rest is bold, as in Chrome */
    function bold(text) { var t = typed.trim().toLowerCase(), i = t ? text.toLowerCase().indexOf(t) : -1; if (i < 0) return t ? "<b>" + o.esc(text) + "</b>" : o.esc(text); var a = text.slice(0, i), b = text.slice(i, i + t.length), c = text.slice(i + t.length); return (a ? "<b>" + o.esc(a) + "</b>" : "") + o.esc(b) + (c ? "<b>" + o.esc(c) + "</b>" : ""); }
    function paint() {
      list.innerHTML = rows.map(function (r, i) { return '<div class="sg' + (i === sel ? " on" : "") + '" role="option" id="' + id + "-" + i + '" aria-selected="' + (i === sel) + '" data-n="' + i + '">' + o.ic(r.k === "past" ? "history" : r.k === "find" ? "search" : r.k === "tab" ? "split" : "globe") + '<span class="sg-t">' + (r.k === "find" && r.sub ? o.esc(r.text) : bold(r.text)) + (r.sub ? "<small>" + o.esc(r.sub) + "</small>" : "") + "</span>" + (r.k === "tab" ? "<em>Switch to tab</em>" : r.k === "past" ? '<button type="button" tabindex="-1" data-rm="' + i + '" aria-label="Remove from history">' + o.ic("x") + "</button>" : "") + "</div>"; }).join("");
      var on = shown && rows.length > 0; list.hidden = !on; bar.setAttribute("aria-expanded", on); if (on && sel >= 0) { bar.setAttribute("aria-activedescendant", id + "-" + sel); var e = list.children[sel]; if (e) e.scrollIntoView({ block: "nearest" }); } else bar.removeAttribute("aria-activedescendant");
    }
    function show(text) { shown = true; typed = text; rows = build(text); sel = text.trim() && rows.length ? 0 : -1; paint(); }
    function hide() { shown = false; clearTimeout(wait); turn++; bar._fill = null; sel = -1; list.hidden = true; bar.setAttribute("aria-expanded", "false"); bar.removeAttribute("aria-activedescendant"); }
    /* only words go to Google: nothing that looks like an address, a mail address or a pasted text */
    function ask(text) {
      clearTimeout(wait); var t = text.trim(), my = ++turn; if (!t || t.length > 100 || /:\/\/|@|\/.|[?=&]\S*=/.test(t) || !hints() || !navigator.onLine) { google = []; return; }
      wait = setTimeout(function () { fetch("/api/suggest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: t }) }).then(function (r) { return r.ok ? r.json() : { s: [] }; }).then(function (j) { if (my !== turn || !shown) return; google = Array.isArray(j.s) ? j.s : []; var was = rows[sel], moved = sel > 0; rows = build(typed); if (moved) { var k = rows.map(function (r) { return r.u; }).indexOf(was.u); if (k < 0) { rows.splice(Math.min(sel, rows.length), 0, was); k = rows.indexOf(was); } sel = k; } else sel = rows.length ? 0 : -1; paint(); }).catch(function () {}); }, 110);
    }
    /* the rest of an address you opened before, selected, so typing on replaces it */
    function complete(text) {
      bar._fill = null; if (!text || /\s/.test(text) || bar.selectionStart !== text.length) return; var low = text.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, ""), cut = text.length - low.length, best = null; if (!low) return;
      read().forEach(function (h) { if (o.says(h.u).q) return; var b = bare(h.u), s = b.split("/")[0], deep = low.length > s.length, n = h.n || 1; if (b.toLowerCase().indexOf(low) !== 0 || (best && best.n >= n)) return; best = { text: deep ? b : s, u: deep ? h.u : (b === s ? h.u : new URL(h.u).origin + "/"), n: n }; });
      if (!best || best.text.length <= low.length) return; bar.value = text + best.text.slice(low.length); bar.setSelectionRange(text.length, bar.value.length); best.text = text.slice(0, cut) + best.text; bar._fill = best;
    }
    function run(r, more) { hide(); bar.blur(); if (r.k === "tab" && !more) return o.front(r.i); o.go(r.u, more); }
    function pick(d) { if (!rows.length) return; sel += d; if (sel < (typed.trim() ? 0 : -1)) sel = rows.length - 1; if (sel >= rows.length) sel = typed.trim() ? 0 : -1; bar.value = sel < 0 ? o.now() : rows[sel].fill; paint(); }
    function remove(i) { var r = rows[i]; if (!r || r.k !== "past") return; drop([r.u]); rows.splice(i, 1); if (sel >= rows.length) sel = rows.length - 1; paint(); }
    bar.addEventListener("focus", function () { bar.select(); });
    bar.addEventListener("click", function () { if (!shown) show(""); });
    bar.addEventListener("blur", function () { hide(); google = []; o.reset(); });
    bar.addEventListener("input", function (e) { var text = bar.value; if (!e.isComposing && !/^delete/.test(e.inputType || "")) complete(text); else bar._fill = null; show(text); ask(text); });
    bar.addEventListener("keydown", function (e) {
      e.stopPropagation(); if (e.isComposing) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!shown) return show(""); return pick(e.key === "ArrowDown" ? 1 : -1); }
      if (e.key === "Delete" && e.shiftKey && shown && sel >= 0 && rows[sel].k === "past") { e.preventDefault(); return remove(sel); }
      if (e.key === "Escape") { if (shown && !list.hidden) { e.preventDefault(); hide(); return o.reset(true); } return bar.blur(); }
      if (e.key !== "Enter") return; e.preventDefault(); var more = e.metaKey || e.ctrlKey || e.altKey; if (shown && sel >= 0 && rows[sel]) return run(rows[sel], more); var u = o.addr(bar.value); hide(); bar.blur(); if (u) o.go(u, more);
    });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) { e.stopPropagation(); var x = e.target.closest("[data-rm]"), r = e.target.closest("[data-n]"); if (x) return remove(+x.getAttribute("data-rm")); if (r) run(rows[+r.getAttribute("data-n")], e.metaKey || e.ctrlKey); });
  }

  /* ---------- the History page ---------- */
  function page(host, o) {
    var q = "", most = 100, esc = o.esc, day = function (t) { var d = new Date(t), n = new Date(), y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }); };
    host.innerHTML = '<div class="sp-hist"><div class="wh-h"><b>History</b><button type="button" class="btn" data-h="clear">Clear</button></div><label class="srch">' + o.ic("search") + '<input type="search" class="ta-plain" placeholder="Search history" aria-label="Search history"></label><div class="wh-l"></div></div>';
    var L = host.querySelector(".wh-l"), inp = host.querySelector("input");
    function draw() {
      var ws = words(q), all = read().sort(function (a, b) { return b.a - a.a; }).map(function (h) { var s = o.says(h.u).q; return { h: h, t: s || title(h.u) || bare(h.u).split("/")[0], s: s ? "" : bare(h.u), q: s }; }).filter(function (r) { var s = (r.t + " " + r.s).toLowerCase(); return ws.every(function (w) { return s.indexOf(w) >= 0; }); }), d = "";
      host.querySelector("[data-h=clear]").hidden = !read().length;
      L.innerHTML = all.length ? all.slice(0, most).map(function (r) { var n = day(r.h.a), head = n === d ? "" : "<h4>" + esc(n) + "</h4>"; d = n; return head + '<div class="wh-r"><time>' + esc(new Date(r.h.a).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })) + '</time><button type="button" class="wh-go" data-url="' + esc(r.h.u) + '">' + o.ic(r.q ? "search" : "globe") + "<span>" + esc(r.t) + (r.s ? "<small>" + esc(r.s) + "</small>" : "") + '</span></button><button type="button" class="ib" data-h="rm" data-u="' + esc(r.h.u) + '" aria-label="Remove from history">' + o.ic("x") + "</button></div>"; }).join("") + (all.length > most ? '<button type="button" class="btn" data-h="more">Show more</button>' : "") : '<p class="wh-n">' + (q ? "No matches" : "Nothing here yet") + "</p>";
    }
    function clear(since) { var was = read(), left = was.filter(function (h) { return h.a < since; }); if (left.length === was.length) return o.toast("Nothing to clear"); write(left); draw(); o.toast("History cleared", "Undo", function () { var now = read(), have = now.map(function (h) { return h.u; }); write(now.concat(was.filter(function (h) { return have.indexOf(h.u) < 0; })).sort(function (a, b) { return b.a - a.a; })); if (host.isConnected && host.contains(L)) draw(); }); }
    inp.addEventListener("input", function () { q = inp.value; most = 100; draw(); }); inp.addEventListener("keydown", function (e) { e.stopPropagation(); });
    host.firstChild.addEventListener("click", function (e) {
      var b = e.target.closest("[data-h]"); if (!b) return; e.stopPropagation(); var k = b.getAttribute("data-h");
      if (k === "rm") { drop([b.getAttribute("data-u")]); draw(); } if (k === "more") { most += 200; draw(); }
      if (k === "clear") { var t = new Date(); t.setHours(0, 0, 0, 0); o.menu(b, [["", "Last hour", function () { clear(Date.now() - 36e5); }], ["", "Today", function () { clear(+t); }], ["", "Everything", function () { clear(0); }]]); }
    });
    draw();
  }
  window.NoteWeb = { box: box, page: page, visit: visit, hints: hints };
})();
