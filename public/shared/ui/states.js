/* The three things a page shows when it has no content to show: loading, nothing here, and it failed. Every page uses these, so they look and
   work the same everywhere. The look is in shared/styles/states.css. Has no other files it needs.

   HubStates.skeleton(kind, n)   loading: grey bars in the shape of what is coming. kind: "list", "tree", "page", "cards" or "file"
   HubStates.wait(box, kind, n)  puts one in a box; one that is there already stays, so drawing again doesn't make it blink
   HubStates.empty(o)            nothing here
   HubStates.error(o)            it failed: read out at once by a screen reader
       o = { title, text, small, icon, go: [label, function or address] }
   HubStates.problem(e, again, o)  the error view for what fetch threw or answered, with "Try again"
   HubStates.load(box, o)        all of it together: skeleton, then the content, the empty view or the error view
       o = { wait: kind or element, n, get(), show(data), none(data) -> o for empty() or nothing, title, small }
   HubStates.fetch(url, options) JSON from the server; throws an error with .status for anything that isn't ok, and after 30 s
   HubStates.dress(root)         the styles, for a shadow root */
(function () {
  "use strict";

  var ICONS = {
    empty: '<path d="M4 13l2.6-7.2A1.5 1.5 0 0 1 8 4.8h8a1.5 1.5 0 0 1 1.4 1L20 13v4.7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.7z"/><path d="M4 13h4.5l1.2 2.4h4.6l1.2-2.4H20"/>',
    offline: '<path d="M4 4l16 16M8.5 12.7a6 6 0 0 1 2.3-1.1M5.2 9.3A10.5 10.5 0 0 1 8 7.5M12 6.2a10.5 10.5 0 0 1 6.8 3.1M14.8 12.2l.8.6"/><path d="M12 17.5v.1" stroke-width="3"/>',
    error: '<path d="M12 4.2l8.3 14.6H3.7z"/><path d="M12 10v4M12 16.6v.1"/>'
  };
  var WIDTHS = ["72%", "48%", "61%", "38%", "55%", "67%", "44%"];
  var PAGE = ["42%", "94%", "88%", "71%", "30%", "92%", "96%", "83%", "57%", "90%", "64%"];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- loading ---------- */
  function bar(width, height, round) {
    var b = el("span", "hs-bar" + (round ? " o" : ""));
    b.style.width = typeof width === "number" ? width + "px" : width;
    b.style.height = (height || 12) + "px";
    return b;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) parent.appendChild(arguments[i]);
    return parent;
  }
  var SHAPES = {
    list: function (i) { return add(el("div", "hs-row"), bar(34, 34, true), add(el("span"), bar(WIDTHS[i % 7], 12), bar(WIDTHS[(i + 3) % 7], 9))); },
    tree: function (i) { return add(el("div", "hs-row"), bar(16, 16), bar(WIDTHS[i % 7], 11)); },
    page: function (i) { return bar(PAGE[i % PAGE.length], i % 4 ? 12 : i ? 17 : 26); },
    cards: function (i) { return add(el("div", "hs-card"), bar(WIDTHS[(i + 1) % 7], 20), bar("94%", 11), bar("80%", 11), bar("100%", 64), bar("36%", 11)); },
    file: function (i) { return bar(PAGE[i + 1], 12); }
  };
  var HOW_MANY = { list: 5, tree: 8, page: 9, cards: 6, file: 3 };
  function skeleton(kind, n) {
    var box = el("div", "hs-sk " + kind), say = el("span", "hs-say", "Loading");
    for (var i = 0; i < (n || HOW_MANY[kind]); i++) box.appendChild(SHAPES[kind](i));
    say.setAttribute("role", "status");
    box.appendChild(say);
    return box;
  }

  function wait(box, kind, n) {
    var had = box.firstElementChild;
    if (had && had.matches(".hs-sk." + kind) && !had.nextElementSibling) return had;
    had = skeleton(kind, n);
    box.replaceChildren(had);
    return had;
  }

  /* ---------- nothing here, and it failed ---------- */
  function view(o, icon) {
    var v = el("div", "hs" + (o.small ? " small" : "")), art = document.createElementNS("http://www.w3.org/2000/svg", "svg"), go = o.go;
    var look = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
    Object.keys(look).forEach(function (k) { art.setAttribute(k, look[k]); });
    art.innerHTML = ICONS[o.icon || icon];
    add(v, art, el("b", "", o.title));
    if (o.text) v.appendChild(el("p", "", o.text));
    if (go) {
      var link = typeof go[1] === "string", b = el(link ? "a" : "button", "hs-go", go[0]);
      if (link) b.href = go[1]; else { b.type = "button"; b.addEventListener("click", function (e) { e.stopPropagation(); go[1](); }); }
      v.appendChild(b);
    }
    return v;
  }
  function empty(o) { return view(o, "empty"); }
  function error(o) { var v = view(o, "error"); v.setAttribute("role", "alert"); return v; }

  /* what went wrong, in words someone can do something with */
  function why(e) {
    var s = e && e.status;
    if (navigator.onLine === false) return { icon: "offline", title: "You\u2019re offline" };
    if (s === 401) return { title: "Sign in to see this", go: ["Sign in", "/login?next=" + encodeURIComponent(location.pathname)] };
    if (s === 403 || s === 404) return { title: "This isn\u2019t here any more" };
    if (s === 429) return { title: "Too many requests", text: "Wait a minute, then try again." };
    if (s >= 500) return { title: "The server had a problem" };
    if (e && e.name === "TimeoutError") return { title: "The server is taking too long" };
    if (e instanceof TypeError) return { icon: "offline", title: "Can\u2019t reach the server" };
    return { title: "That didn\u2019t load" };
  }
  function problem(e, again, o) {
    var w = why(e);
    if (!w.go && again) w.go = ["Try again", again];
    return error(Object.assign(w, o));
  }

  /* ---------- all of it together ---------- */
  function get(url, options) {
    var o = Object.assign({ credentials: "same-origin", cache: "no-store" }, options);
    if (!o.signal && AbortSignal.timeout) o.signal = AbortSignal.timeout(30000);
    return fetch(url, o).then(function (r) {
      if (!r.ok) throw Object.assign(new Error("status " + r.status), { status: r.status });
      return r.json();
    });
  }
  var turns = new WeakMap();
  function load(box, o) {
    var turn = {}, mine = function () { return turns.get(box) === turn; };
    turns.set(box, turn);
    box.setAttribute("aria-busy", "true");
    box.replaceChildren(typeof o.wait === "object" ? o.wait : skeleton(o.wait || "list", o.n));
    return Promise.resolve().then(o.get).then(function (data) {
      if (!mine()) return;
      var none = o.none && o.none(data);
      box.removeAttribute("aria-busy");
      box.replaceChildren();
      if (none) box.appendChild(empty(Object.assign({ small: o.small }, none))); else o.show(data);
    }).catch(function (e) {
      if (!mine()) return;
      box.removeAttribute("aria-busy");
      box.replaceChildren(problem(e, function () { load(box, o); }, Object.assign({ small: o.small }, o.title ? { title: o.title } : null)));
    });
  }

  function dress(root) {
    var css = el("link");
    css.rel = "stylesheet";
    css.href = "/shared/styles/states.css";
    root.appendChild(css);
  }

  window.HubStates = { skeleton: skeleton, wait: wait, bar: bar, empty: empty, error: error, problem: problem, why: why, load: load, fetch: get, dress: dress };
})();
