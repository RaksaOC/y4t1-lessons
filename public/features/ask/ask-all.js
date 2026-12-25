/* Ask all my notes: one question, answered from every note and lesson, with links to where the answer came from.
   The answer comes in a box under a search bar: AskAll.mount(box) on the projects page (projects.js), and for one project in Studio (find.js). The search runs here in the browser. Only the few passages that fit the question are sent to the AI (src/app/api/ask-all). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var SIZE = 1000, TAKE = 10, EACH = 3;

  /* ---------- the words of a text ---------- */
  var STOP = {}; ("a an the of to in on at by for and or but is are was were be been it its this that these those as with from into than then so if not no do does did done can could should would will may might has have had i me my we you your he she they them their our us what which who whom whose when where why how about tell explain describe give show say said mean means note notes lesson lessons please").split(" ").forEach(function (w) { STOP[w] = 1; });
  var JOINED = /[\u0E00-\u0EFF\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF]/;
  function stem(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; }
  function words(s, keep) {
    var out = [];
    (String(s).toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}\p{M}]+/gu) || []).forEach(function (w) {
      if (JOINED.test(w)) { for (var i = 0; i < Math.max(1, w.length - 2); i++) out.push(w.slice(i, i + 3)); return; } /* written without spaces */
      if (keep || !STOP[w]) out.push(stem(w));
    });
    return out;
  }

  /* ---------- passages ---------- */
  var BLOCKS = "h1,h2,h3,h4,p,li,td,th,pre,blockquote,figcaption,dt,dd,div,tr";
  function textOf(el) {
    el.querySelectorAll("script,style,svg,button,[data-xq],.xq,.lab,.quiz").forEach(function (x) { x.remove(); });
    el.querySelectorAll("[data-tex]").forEach(function (x) { x.textContent = " " + x.getAttribute("data-tex") + " "; });
    el.querySelectorAll(BLOCKS).forEach(function (x) { x.append("\n"); });
    el.querySelectorAll("br").forEach(function (x) { x.replaceWith("\n"); });
    return el.textContent.replace(/[^\S\n]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  }
  function split(text) {
    var out = [], now = "";
    text.split("\n").forEach(function (l) {
      while (l.length > SIZE) { var at = l.lastIndexOf(" ", SIZE); if (at < SIZE / 2) at = SIZE; if (now) { out.push(now); now = ""; } out.push(l.slice(0, at)); l = l.slice(at).trim(); }
      if (now && now.length + l.length > SIZE) { out.push(now); now = ""; }
      now += (now ? "\n" : "") + l;
    });
    if (now) out.push(now);
    return out;
  }
  function pieces(src, text) {
    var head = words(src.title);
    return split(text).map(function (t) { var w = words(t, true).concat(head, head), tf = new Map(); w.forEach(function (x) { tf.set(x, (tf.get(x) || 0) + 1); }); return { src: src, text: t, tf: tf, len: w.length }; });
  }
  var parse = function (h) { return new DOMParser().parseFromString(h, "text/html"); };
  var docs = {};
  function loadLessons() {
    return LessonStore.mine().then(function (L) {
      return [].concat.apply([], L.map(function (l) {
        var was = docs[l.id]; if (was && was.lesson === l.updated) return was.list; var out = [], name = l.course || l.title;
        parse(LessonFormat.render(l.lesson).main).querySelectorAll("section.sub[id]").forEach(function (s) { var t = $("h3", s), n = t ? t.textContent.replace(/\s+/g, " ").trim() : ""; out = out.concat(pieces({ kind: "lesson", key: l.id + s.id, title: name + (n ? ": " + n : ""), href: "/notes?note=" + encodeURIComponent(l.id) + "#" + encodeURIComponent(s.id), id: l.id, at: s.id }, textOf(s))); });
        docs[l.id] = { lesson: l.updated, list: out }; return out;
      }));
    }, function () { return []; });
  }
  var seen = {};
  function loadNotes() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (k.indexOf("hub-note-") !== 0) continue;
      var raw = localStorage.getItem(k), was = seen[k];
      if (!was || was.raw !== raw) {
        was = seen[k] = { raw: raw, list: [] };
        try { var n = JSON.parse(raw); if (n && n.id && !n.trashed && n.kind !== "lesson") { var title = String(n.title || "").trim() || "Untitled"; was.list = pieces({ kind: "note", key: "n" + n.id, id: n.id, title: title, href: "/notes?note=" + encodeURIComponent(n.id) }, textOf(parse(String(n.html || "")).body) || title); } } catch (e) { /* a broken note is left out */ }
      }
      out = out.concat(was.list);
    }
    return out;
  }

  /* BM25: rare words count more, long passages count less */
  function rank(list, q, before) {
    var terms = {}, own = words(q); own.forEach(function (w) { terms[w] = 1; });
    words(before || "").forEach(function (w) { if (!terms[w]) terms[w] = 0.35; });
    var keys = Object.keys(terms), avg = list.reduce(function (n, p) { return n + p.len; }, 0) / (list.length || 1), df = {};
    keys.forEach(function (w) { df[w] = 0; list.forEach(function (p) { if (p.tf.has(w)) df[w]++; }); });
    var hits = [];
    list.forEach(function (p) {
      var s = 0, n = 0;
      keys.forEach(function (w) { var f = p.tf.get(w); if (!f) return; n++; s += terms[w] * Math.log(1 + (list.length - df[w] + 0.5) / (df[w] + 0.5)) * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * p.len / avg)); });
      if (s) hits.push({ p: p, s: s * (0.5 + n / keys.length) * (p.src.kind === "note" ? 1.25 : 1) });
    });
    hits.sort(function (a, b) { return b.s - a.s; });
    var per = {}, out = [];
    hits.forEach(function (h) { var k = h.p.src.key; if (out.length < TAKE && h.s > hits[0].s * 0.2 && (per[k] = (per[k] || 0) + 1) <= EACH) out.push(h.p); });
    return out;
  }
  function search(q, before, only) {
    return loadLessons().then(function (L) { var all = loadNotes().concat(L); return rank(only ? all.filter(function (p) { return only(p.src.id); }) : all, q, before); });
  }

  /* ---------- the answer: simple HTML, with [1] as links ---------- */
  var OK = { P: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, B: 1, EM: 1, I: 1, CODE: 1, BR: 1 };
  function clean(h, src) {
    var t = document.createElement("template"); t.innerHTML = String(h).replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "");
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return cite(c, src);
        if (c.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|TEMPLATE|SVG|MATH)$/i.test(c.tagName)) return c.remove();
        walk(c);
        if (!OK[c.tagName]) return c.replaceWith.apply(c, [].slice.call(c.childNodes));
        [].slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
      });
    })(t.content);
    return t.content;
  }
  function cite(node, src) {
    var bits = node.data.split(/(\[\d+(?:\s*,\s*\d+)*\])/); if (bits.length < 2) return;
    var f = document.createDocumentFragment();
    bits.forEach(function (b, i) {
      if (i % 2 === 0) return f.append(b);
      b.match(/\d+/g).forEach(function (n) { var s = src[n - 1]; if (s) f.append(link(s.src, n, "aa-c")); });
    });
    node.replaceWith(f);
  }
  function link(s, label, cls) {
    var a = document.createElement("a"); a.className = cls; a.href = s.href; a.textContent = label; a.title = s.title;
    return a;
  }
  function used(m) { var on = {}; (m.a.match(/\[[\d\s,]+\]/g) || []).forEach(function (x) { x.match(/\d+/g).forEach(function (n) { on[n] = 1; }); }); return m.src.map(function (p, i) { return { p: p, n: i + 1 }; }).filter(function (x) { return on[x.n]; }); }

  /* ---------- the box ---------- */
  var css = document.createElement("style");
  css.textContent = ".aa{position:relative;text-align:left;border:1px solid var(--nb,var(--line,#ccc));border-radius:14px;background:var(--pop-bg,var(--bg,#fff));color:var(--ink,#000);font:15.5px/1.6 var(--f-body,system-ui);overflow:hidden}.aa[hidden]{display:none}" +
    ".aa-x{position:absolute;right:8px;top:8px;z-index:1;display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:9px;background:var(--pop-bg,var(--bg,#fff));color:var(--muted,#666);cursor:pointer}.aa-x svg{width:18px;height:18px}.aa-x:hover{background:var(--surface-2,#eee);color:inherit}.aa button:focus-visible,.aa a:focus-visible{outline:2px solid var(--hi,var(--ink,#000));outline-offset:2px}" +
    ".aa-log{position:relative;max-height:min(520px,58vh);overflow-y:auto;overscroll-behavior:contain;padding:16px 20px 8px}" +
    ".aa-q{margin:0 34px 6px 0;font-weight:700;overflow-wrap:anywhere;white-space:pre-wrap}.aa-a+.aa-q{margin-top:14px;padding-top:16px;border-top:1px solid var(--nb,var(--line,#ddd))}" +
    ".aa-a{overflow-wrap:anywhere}.aa-a p{margin:0 0 10px}.aa-a ul,.aa-a ol{margin:0 0 10px;padding-left:22px}.aa-a.err{padding-bottom:10px;color:var(--bad,#c62828)}.aa-a.wait{padding-bottom:10px;color:var(--muted,#666)}" +
    ".aa-c{display:inline-grid;place-items:center;min-width:19px;height:19px;margin:0 1px 0 3px;padding:0 5px;border-radius:99px;background:color-mix(in srgb,var(--hi,#0a66c2) 22%,transparent);color:inherit;font-size:11.5px;font-weight:700;line-height:1;text-decoration:none;vertical-align:2px}" +
    ".aa-a .aa-s{display:grid;gap:6px;margin:0 0 10px;padding:0;list-style:none}.aa-s li{display:flex;align-items:center;gap:6px;font-size:14px}.aa-s a:not(.aa-c){color:var(--link,inherit)}.aa-s small{color:var(--muted,#666)}";
  document.head.appendChild(css);

  /* o.only(id): which notes to look in. o.go(src): opens one of them without leaving the page. o.none: what to say when nothing fits.
     ask(q) again while it's open goes on with what was asked before; close() forgets it. */
  function mount(at, o) {
    o = o || {}; at.classList.add("aa"); at.hidden = true;
    at.innerHTML = '<button type="button" class="aa-x" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="aa-log" aria-live="polite"></div>';
    var log = $(".aa-log", at), msgs = [], ctrl = null;
    function paint(m) {
      var e = m.el; e.className = "aa-a" + (m.err ? " err" : !m.a ? " wait" : ""); e.textContent = "";
      if (m.err || !m.a) { e.textContent = m.err || "Searching\u2026"; return; }
      e.append(clean(m.a, m.src));
      var u = m.busy ? [] : used(m); if (!u.length) return;
      var ul = document.createElement("ul"); ul.className = "aa-s";
      u.forEach(function (x) { var li = document.createElement("li"); li.append(link(x.p.src, x.n, "aa-c"), link(x.p.src, x.p.src.title, "")); if (x.p.src.kind === "note") li.insertAdjacentHTML("beforeend", "<small>Note</small>"); ul.append(li); });
      e.append(ul);
    }
    function ask(q) {
      if (ctrl) ctrl.abort(); q = q.slice(0, 600);
      var past = msgs.filter(function (m) { return m.a && !m.err; }), last = past[past.length - 1], me = ctrl = new AbortController();
      var m = { q: q, a: "", src: [], busy: true, el: document.createElement("div") }; msgs.push(m); at.hidden = false;
      log.insertAdjacentHTML("beforeend", '<div class="aa-q">' + esc(q) + "</div>"); var head = log.lastChild; log.append(m.el); paint(m); log.scrollTop = head.offsetTop - 14;
      search(q, last ? last.q : "", o.only).then(function (src) {
        if (me.signal.aborted) return;
        m.src = src;
        if (!src.length) { m.err = o.none || "Nothing about that in your notes or lessons."; return; }
        return fetch("/api/ask-all", { method: "POST", headers: { "Content-Type": "application/json" }, signal: me.signal, body: JSON.stringify({ ask: q,
          sources: src.map(function (p) { return { kind: p.src.kind, title: p.src.title, text: p.text }; }),
          history: past.slice(-3).map(function (x) { return { q: x.q, a: x.a.replace(/<[^>]*>|\[[\d\s,]+\]/g, " ") }; }) }) }).then(function (r) {
          if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || "The AI couldn't answer right now."); });
          var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
          return (function pump() {
            return rd.read().then(function (c) {
              buf += c.done ? "" : dec.decode(c.value, { stream: true }); var L = buf.split("\n"); buf = c.done ? "" : L.pop();
              L.forEach(function (l) { if (l.indexOf("data:") !== 0) return; try { JSON.parse(l.slice(5)).candidates[0].content.parts.forEach(function (p) { m.a += p.text || ""; }); } catch (e) { /* a broken line */ } });
              paint(m); log.scrollTop = Math.max(log.scrollTop, head.offsetTop - 14); if (!c.done) return pump();
            });
          })();
        }).then(function () { if (!m.a) throw new Error("The AI couldn't answer right now."); });
      }).catch(function (e) { if (!me.signal.aborted) m.err = e instanceof TypeError ? "No connection." : e.message; })
        .then(function () { if (me.signal.aborted && !m.a) m.err = "Stopped."; m.busy = false; if (ctrl === me) ctrl = null; paint(m); log.scrollTop = Math.max(log.scrollTop, head.offsetTop - 14); });
    }
    function close() { if (ctrl) ctrl.abort(); ctrl = null; msgs = []; log.textContent = ""; at.hidden = true; }
    at.addEventListener("click", function (e) {
      if (e.target.closest(".aa-x")) { close(); if (o.closed) o.closed(); return; }
      var a = e.target.closest("a[href]"); if (!a || !o.go || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var s = null; msgs.forEach(function (m) { m.src.forEach(function (p) { if (p.src.href === a.getAttribute("href")) s = p.src; }); }); if (s) { e.preventDefault(); o.go(s); }
    });
    return { ask: ask, close: close };
  }
  window.AskAll = { mount: mount };
})();
