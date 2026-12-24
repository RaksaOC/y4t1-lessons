/* Ask all my notes: one question, answered from every note and lesson, with links to where the answer came from.
   The search runs here in the browser. Only the few passages that fit the question are sent to the AI (app/api/ask-all). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var LESSONS = [["quantum", "Quantum Computing"], ["ir", "Information Retrieval"], ["ml", "Machine Learning"], ["devops", "DevOps"], ["rs", "Remote Sensing and GIS"], ["aero", "Aerospace Engineering"], ["prog", "Programming for Space Science"], ["reg", "Space Operation and Regulation"], ["sit", "Satellite Integration Theory"]];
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
  var lessons = null;
  function loadLessons() {
    if (lessons) return lessons;
    lessons = Promise.all(LESSONS.map(function (L) {
      return fetch(L[0] + ".html").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (h) {
        var out = [];
        parse(h).querySelectorAll("section.sub[id]").forEach(function (s) {
          var t = $("h3", s), name = t ? t.textContent.replace(/\s+/g, " ").trim() : "";
          out = out.concat(pieces({ kind: "lesson", key: L[0] + s.id, title: L[1] + (name ? ": " + name : ""), href: L[0] + ".html#" + s.id }, textOf(s)));
        });
        return out;
      }).catch(function () { return null; });
    })).then(function (all) { if (all.some(function (x) { return !x; })) lessons = null; return [].concat.apply([], all.filter(Boolean)); });
    return lessons;
  }
  var seen = {};
  function loadNotes() {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i); if (k.indexOf("hub-note-") !== 0) continue;
      var raw = localStorage.getItem(k), was = seen[k];
      if (!was || was.raw !== raw) {
        was = seen[k] = { raw: raw, list: [] };
        try { var n = JSON.parse(raw); if (n && n.id && !n.trashed) { var title = String(n.title || "").trim() || "Untitled"; was.list = pieces({ kind: "note", key: "n" + n.id, id: n.id, title: title, href: "notes.html?note=" + encodeURIComponent(n.id) }, textOf(parse(String(n.html || "")).body) || title); } } catch (e) { /* a broken note is left out */ }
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
  function search(q, before, where) {
    return (where === "note" ? Promise.resolve([]) : loadLessons()).then(function (L) { return rank((where === "lesson" ? [] : loadNotes()).concat(L), q, before); });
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
    if (s.id) a.dataset.note = s.id; else { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }
  function used(m) { var on = {}; (m.a.match(/\[[\d\s,]+\]/g) || []).forEach(function (x) { x.match(/\d+/g).forEach(function (n) { on[n] = 1; }); }); return m.src.map(function (p, i) { return { p: p, n: i + 1 }; }).filter(function (x) { return on[x.n]; }); }

  /* ---------- the dialog ---------- */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16v11H11l-4.5 3.5v-3.5H4z"/><circle cx="11.4" cy="10.4" r="2.4"/><path d="M13.2 12.2l1.8 1.8"/></svg>';
  var css = document.createElement("style");
  css.textContent = "dialog.aa{width:min(720px,calc(100vw - 24px));height:min(680px,calc(100dvh - 24px));padding:0;border:1px solid var(--box,var(--line,#ccc));border-radius:var(--r-card,14px);background:var(--card,var(--bg,#fff));color:var(--ink,#000);box-shadow:var(--pop,0 24px 70px rgba(0,0,0,.35));overflow:hidden;font:15.5px/1.6 var(--f-body,system-ui)}" +
    "dialog.aa[open]{display:flex;flex-direction:column}dialog.aa::backdrop{background:rgba(0,0,0,.45)}" +
    ".aa-top{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 20px;border-bottom:1px solid var(--line,#ddd)}.aa-top h2{flex:1;margin:0;font:700 16px var(--f-body,system-ui)}" +
    ".aa button{font:600 13.5px var(--f-body,system-ui);color:inherit;background:none;border:0;cursor:pointer}.aa button:focus-visible,.aa a:focus-visible{outline:2px solid var(--hi,var(--ink,#000));outline-offset:2px}" +
    ".aa-seg{display:flex;padding:3px;border-radius:99px;background:var(--surface-2,#eee)}.aa-seg button{padding:5px 13px;border-radius:99px}.aa-seg button[aria-pressed=true]{background:var(--fill,var(--ink,#000));color:var(--on-fill,var(--bg,#fff))}" +
    ".aa-x,.aa-go{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:50%}.aa-x svg,.aa-go svg{width:20px;height:20px}.aa-x:hover{background:var(--surface-2,#eee)}" +
    ".aa-log{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:20px;display:flex;flex-direction:column;gap:14px}" +
    ".aa-q{align-self:flex-end;max-width:85%;padding:9px 15px;border-radius:18px 18px 5px 18px;background:var(--surface-2,#eee);font-weight:600;overflow-wrap:anywhere;white-space:pre-wrap}" +
    ".aa-a{overflow-wrap:anywhere}.aa-a p{margin:0 0 10px}.aa-a ul,.aa-a ol{margin:0 0 10px;padding-left:22px}.aa-a.err{color:var(--bad,#c62828)}.aa-a.wait{color:var(--muted,#666)}" +
    ".aa-c{display:inline-grid;place-items:center;min-width:19px;height:19px;margin:0 1px 0 3px;padding:0 5px;border-radius:99px;background:color-mix(in srgb,var(--hi,#0a66c2) 22%,transparent);color:inherit;font-size:11.5px;font-weight:700;line-height:1;text-decoration:none;vertical-align:2px}" +
    ".aa-s{display:grid;gap:6px;margin:0 0 10px;padding:0;list-style:none}.aa-s li{display:flex;align-items:center;gap:6px;font-size:14px}.aa-s a:not(.aa-c){color:var(--link,inherit)}.aa-s small{color:var(--muted,#666)}" +
    ".aa-in{display:flex;align-items:flex-end;gap:8px;padding:12px;border-top:1px solid var(--line,#ddd)}.aa-in textarea{flex:1;min-width:0;height:42px;max-height:140px;resize:none;padding:9px 14px;border:1px solid var(--ctl,var(--line,#bbb));border-radius:20px;background:var(--bg,#fff);color:inherit;font:16px/1.4 var(--f-body,system-ui)}" +
    ".aa .aa-go{background:var(--fill,var(--ink,#000));color:var(--on-fill,var(--bg,#fff))}" +
    "@media(max-width:520px){.aa-top{flex-wrap:wrap}.aa-seg{order:3;width:100%}.aa-seg button{flex:1}}";
  document.head.appendChild(css);
  var dlg = document.createElement("dialog"); dlg.className = "aa"; dlg.setAttribute("aria-label", "Ask all my notes");
  var SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>', STOPI = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
  dlg.innerHTML = '<div class="aa-top"><h2>Ask all my notes</h2><div class="aa-seg" role="group" aria-label="Search in"><button type="button" data-w="all">All</button><button type="button" data-w="note">Notes</button><button type="button" data-w="lesson">Lessons</button></div><button type="button" class="aa-x" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="aa-log" aria-live="polite"></div><form class="aa-in"><textarea rows="1" maxlength="600" aria-label="Your question" placeholder="Ask a question"></textarea><button class="aa-go" aria-label="Ask" title="Ask">' + SEND + "</button></form>";
  document.body.appendChild(dlg);
  var log = $(".aa-log", dlg), box = $("textarea", dlg), go = $(".aa-go", dlg), where = "all", msgs = [], ctrl = null;

  function paintSeg() { dlg.querySelectorAll("[data-w]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.w === where); }); }
  function paintGo() { go.innerHTML = ctrl ? STOPI : SEND; go.title = ctrl ? "Stop" : "Ask"; go.setAttribute("aria-label", go.title); }
  function paint(m) {
    var o = m.el; o.className = "aa-a" + (m.err ? " err" : !m.a ? " wait" : ""); o.textContent = "";
    if (m.err || !m.a) { o.textContent = m.err || "Searching…"; return; }
    o.append(clean(m.a, m.src));
    var u = m.busy ? [] : used(m); if (!u.length) return;
    var ul = document.createElement("ul"); ul.className = "aa-s"; ul.style.paddingLeft = 0;
    u.forEach(function (x) { var li = document.createElement("li"); li.append(link(x.p.src, x.n, "aa-c"), link(x.p.src, x.p.src.title, "")); if (x.p.src.kind === "note") li.insertAdjacentHTML("beforeend", "<small>Note</small>"); ul.append(li); });
    o.append(ul);
  }
  function ask(q) {
    var past = msgs.filter(function (m) { return m.a && !m.err; }), last = past[past.length - 1], me = ctrl = new AbortController();
    var m = { q: q, a: "", src: [], busy: true, el: document.createElement("div") }; msgs.push(m);
    log.insertAdjacentHTML("beforeend", '<div class="aa-q">' + esc(q) + "</div>"); log.append(m.el); paint(m); paintGo(); log.scrollTop = log.scrollHeight;
    search(q, last ? last.q : "", where).then(function (src) {
      if (me.signal.aborted) return;
      m.src = src;
      if (!src.length) { m.err = where === "note" ? "Nothing about that in your notes." : where === "lesson" ? "Nothing about that in the lessons." : "Nothing about that in your notes or lessons."; return; }
      return fetch("/api/ask-all", { method: "POST", headers: { "Content-Type": "application/json" }, signal: me.signal, body: JSON.stringify({ ask: q,
        sources: src.map(function (p) { return { kind: p.src.kind, title: p.src.title, text: p.text }; }),
        history: past.slice(-3).map(function (x) { return { q: x.q, a: x.a.replace(/<[^>]*>|\[[\d\s,]+\]/g, " ") }; }) }) }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || "The AI couldn't answer right now."); });
        var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
        return (function pump() {
          return rd.read().then(function (c) {
            buf += c.done ? "" : dec.decode(c.value, { stream: true }); var L = buf.split("\n"); buf = c.done ? "" : L.pop();
            L.forEach(function (l) { if (l.indexOf("data:") !== 0) return; try { JSON.parse(l.slice(5)).candidates[0].content.parts.forEach(function (p) { m.a += p.text || ""; }); } catch (e) { /* a broken line */ } });
            var low = log.scrollHeight - log.scrollTop - log.clientHeight < 60; paint(m); if (low) log.scrollTop = log.scrollHeight;
            if (!c.done) return pump();
          });
        })();
      }).then(function () { if (!m.a) throw new Error("The AI couldn't answer right now."); });
    }).catch(function (e) { if (!me.signal.aborted) m.err = e instanceof TypeError ? "No connection." : e.message; })
      .then(function () { if (me.signal.aborted && !m.a) m.err = "Stopped."; m.busy = false; if (ctrl === me) ctrl = null; paint(m); paintGo(); log.scrollTop = log.scrollHeight; });
  }
  function size() { box.style.height = "42px"; box.style.height = Math.min(140, box.scrollHeight + 2) + "px"; }
  $("form", dlg).addEventListener("submit", function (e) { e.preventDefault(); if (ctrl) return ctrl.abort(); var q = box.value.trim(); if (!q) return; box.value = ""; size(); ask(q); });
  box.addEventListener("input", size);
  box.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!ctrl) $("form", dlg).requestSubmit(); } });
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg || e.target.closest(".aa-x")) return dlg.close();
    var w = e.target.closest("[data-w]"); if (w) { where = w.dataset.w; paintSeg(); return box.focus(); }
    var n = e.target.closest("a[data-note]"); if (n && window.StudyHubNotes && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); dlg.close(); StudyHubNotes.open(n.dataset.note); }
  });
  function open() { paintSeg(); if (!dlg.open) dlg.showModal(); box.focus(); loadLessons(); }
  window.AskAll = { open: open, search: search, icon: ICON };

  /* the home page: these two follow the random quiz button */
  function mount() {
    var rq = $(".slidebar .rq-btn"); if (!rq) return false;
    var a = document.createElement("a"); a.className = "btn rq-btn"; a.href = "battle.html"; a.title = "Class battle"; a.setAttribute("aria-label", "Class battle"); a.style.color = "inherit";
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4.5h8v5a4 4 0 0 1-8 0zM8 6H4.8c0 3 1.2 4.6 3.4 4.8M16 6h3.2c0 3-1.2 4.6-3.4 4.8M12 13.5V17M8.5 19.5h7M9.5 19.5c0-1.5 1-2.5 2.5-2.5s2.5 1 2.5 2.5"/></svg>';
    var b = document.createElement("button"); b.type = "button"; b.className = "btn rq-btn"; b.title = "Ask all my notes"; b.setAttribute("aria-label", "Ask all my notes"); b.innerHTML = ICON; b.addEventListener("click", open);
    rq.after(a, b); return true;
  }
  if ($(".slidebar") && !mount()) { var tries = 0, iv = setInterval(function () { if (mount() || ++tries > 40) clearInterval(iv); }, 100); }
})();
