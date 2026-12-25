/* Pictures, equations and files inside bullets. "It" is always one thing in the editor: an <img>, .math, .emb or .pics.
   NoteLists.attach(() => editor) -> { item, hollow, own, undot, dot, into, out, sweep, put }
   - own(u)     it stands in a bullet of its own, with nothing else in that bullet
   - undot(u)   only the bullet goes: it stays where it is, as part of the bullet above. dot(u) gives it one again
   - into(u)    one step in: under the bullet above it. out(u) one step out, and out of the list from the first level
   - sweep(p)   takes away what is left empty after something was moved or deleted
   - put(h, r)  new things in the bullet the caret is in, under its words */
(function () {
  "use strict";
  var THING = "img,.math,.emb,.pics,table,hr", LIST = /^[UO]L$/;
  function attach(E) {
    var up = function (n, q) { n = n && n.nodeType === 1 ? n : n && n.parentNode; var x = n && n.closest && n.closest(q); return x && x !== E() && E().contains(x) ? x : null; };
    /* the bullet it is in; a table cell or a coloured box in between is a place of its own */
    function item(u) { var li = up(u && u.parentNode, "li"), box = up(u && u.parentNode, "td,th,.callout"); return li && box && li.contains(box) ? null : li; }
    function mine(li) { return [].filter.call(li.childNodes, function (n) { return !LIST.test(n.nodeName); }); }
    function sub(li) { return [].filter.call(li.children, function (n) { return LIST.test(n.nodeName); })[0] || null; }
    var blank = function (n) { return !n.textContent.replace(/[\u200b\s]/g, ""); };
    /* nothing in it but u (and the lists under it) */
    function hollow(b, u) { return mine(b).every(function (n) { if (n === u) return true; if (n.nodeType !== 1) return blank(n); if (u && n.contains(u)) return hollow(n, u); return !n.matches(THING) && !n.querySelector(THING) && blank(n); }); }
    function own(u) { var li = item(u); return !!li && hollow(li, u); }
    function flow(u) { return u.classList.contains("math") && !u.hasAttribute("data-block"); }
    function line(u) { if (!u.matches("img,.math")) return u; var p = document.createElement("p"); p.appendChild(u); return p; }

    function sweep(p) {
      while (p && p !== E() && E().contains(p)) {
        var up1 = p.parentNode, t = p.nodeName; if (p.classList.contains("cols") || p.classList.contains("callout") || /^T[DH]$/.test(t)) { if (!p.firstChild) p.innerHTML = t === "TD" || t === "TH" ? "<br>" : "<p><br></p>"; return; }
        if (LIST.test(t) ? p.children.length : t === "LI" ? sub(p) || !hollow(p) : !/^(P|DIV|H[1-3]|BLOCKQUOTE)$/.test(t) || !hollow(p) || sub(p)) return; p.remove(); p = up1;
      }
    }
    function add(li, u, br) { if (br && !hollow(li) && !sub(li)) li.appendChild(document.createElement("br")); li.appendChild(u); }
    function undot(u) {
      var li = item(u); if (!li) return false; var prev = li.previousElementSibling, list = li.parentNode;
      if (!prev) return hollow(li, u) ? out(u) : false;
      if (flow(u) && !hollow(prev) && !sub(prev)) prev.appendChild(document.createElement("br"));
      while (li.firstChild) prev.appendChild(li.firstChild); li.remove(); sweep(list); return true;
    }
    function dot(u) { var li = item(u); if (!li || hollow(li, u)) return false; var n = document.createElement("li"), at = u; while (at.parentNode !== li) at = at.parentNode; if (li.hasAttribute("data-checked")) n.setAttribute("data-checked", "false"); li.after(n); if (at.previousSibling && at.previousSibling.nodeName === "BR") at.previousSibling.remove(); n.appendChild(u); if (at !== u) sweep(at); return true; }
    function into(u) {
      var li = item(u), from = u.parentNode, to;
      if (li) { if (!hollow(li, u) || !(to = li.previousElementSibling)) return false; }
      else { var p = from === E() || from.classList.contains("cols") ? u : hollow(from, u) && from.nodeName === "P" ? from : null, L = p && p.previousElementSibling; if (!L || !LIST.test(L.nodeName) || !(to = L.lastElementChild)) return false; }
      var s = li && sub(to); if (s && s.lastElementChild) to = s.lastElementChild; add(to, u, flow(u)); sweep(from); return true;
    }
    function out(u) {
      var li = item(u); if (!li) return false; var list = li.parentNode, alone = hollow(li, u) && !sub(li), next = [], x = li.nextElementSibling, rest = null, nested = list.parentNode.nodeName === "LI";
      for (; x; x = x.nextElementSibling) next.push(x); if (u.previousSibling && u.previousSibling.nodeName === "BR") u.previousSibling.remove(); u.remove(); var node = nested ? u : line(u);
      if (alone) li.remove();
      if (next.length && list.children.length > next.length) { rest = list.cloneNode(false); if (list.nodeName === "OL") rest.setAttribute("start", (parseInt(list.getAttribute("start"), 10) || 1) + list.children.length - next.length); next.forEach(function (n) { rest.appendChild(n); }); }
      if (next.length && !rest) list.before(node); else list.after(node); if (rest) node.after(rest); if (!list.children.length) list.remove(); return true;
    }
    /* new pictures, equations and files go in the bullet the caret is in. Anything else (a table, a box) goes after the list, and an empty bullet makes way */
    function put(html, r) {
      var li = up(r.startContainer, "li"), box = up(r.startContainer, "td,th,.callout"); if (!li || (box && li.contains(box))) return null;
      var hold = document.createElement("div"); hold.innerHTML = html; var L = [].map.call(hold.childNodes, function (n) { return n.nodeName === "P" && n.children.length === 1 && n.firstElementChild.matches("img,.math") && hollow(n, n.firstElementChild) ? n.firstElementChild : n; });
      if (!L.length || !L.every(function (n) { return n.nodeType === 1 && n.matches("img,.math,.emb,.pics"); })) return null;
      if (hollow(li)) mine(li).forEach(function (n) { n.remove(); });
      var at = r.startContainer; while (at && at.parentNode !== li) at = at.parentNode; if (!at || LIST.test(at.nodeName)) at = mine(li).pop() || null;
      while (at && at.nextSibling && !LIST.test(at.nextSibling.nodeName) && !(at.nextSibling.nodeType === 1 && at.nextSibling.matches("img,.emb,.pics,.math[data-block]"))) at = at.nextSibling;
      if (at && at.nodeName === "BR") { var b = at; at = at.previousSibling; b.remove(); }
      var tail = document.createTextNode("\u200b"); L.concat(tail).forEach(function (n) { if (at) at.after(n); else li.prepend(n); at = n; }); return tail;
    }
    return { item: item, hollow: hollow, own: own, undot: undot, dot: dot, into: into, out: out, sweep: sweep, put: put, sub: sub };
  }
  window.NoteLists = { attach: attach };
})();
