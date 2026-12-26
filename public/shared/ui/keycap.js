/* Big words on a key bend a little, the way they do on a real keycap, whose top is hollow. Each letter is moved and turned on its own, so it stays sharp and stays text.
   KeyBend(el): el holds only words (they may sit in spans already). Call it again when the words change. Small labels stay straight: at that size it only looks crooked. */
window.KeyBend = function (el) {
  if (!el) return; var words = el.textContent, eye = el.closest("button,a") || el;
  /* letters in pieces are read out in pieces, so what it says goes on the key itself */
  if (eye === el ? el._bend || !el.hasAttribute("aria-label") : !eye.hasAttribute("aria-label")) { var t = [], walk = document.createTreeWalker(eye, 4); while (walk.nextNode()) if (walk.currentNode.data.trim()) t.push(walk.currentNode.data.trim()); eye.setAttribute("aria-label", eye === el ? words : t.join(" ")); }
  (function cut(n) { [].slice.call(n.childNodes).forEach(function (c) {
    if (c.nodeType === 1) { if (c.className !== "kl") cut(c); return; } if (c.nodeType !== 3) return;
    var f = document.createDocumentFragment(); c.data.split(/(\s+)/).forEach(function (w) { if (!w) return; if (/^\s/.test(w)) return f.appendChild(document.createTextNode(w)); var s = document.createElement("span"); s.className = "kw"; Array.from(w).forEach(function (l) { var i = document.createElement("span"); i.className = "kl"; i.textContent = l; s.appendChild(i); }); f.appendChild(s); }); n.replaceChild(f, c);
  }); })(el);
  function at(x) { var l = 0, t = 0, p = x; while (p && p !== el && el.contains(p)) { l += p.offsetLeft; t += p.offsetTop; p = p.offsetParent; } return { el: x, l: l, t: t, r: l + x.offsetWidth }; }
  function place() {
    var L = [].map.call(el.querySelectorAll(".kl"), at), fs = parseFloat(getComputedStyle(el).fontSize), row = [], put = function () { if (!row.length) return; var a = row[0].l, w = (row[row.length - 1].r - a) / 2 || 1, d = Math.min(fs * 0.055, w * 0.06);
      row.forEach(function (o) { var k = ((o.l + o.r) / 2 - a) / w - 1; o.el.style.transform = "translateY(" + (d * (0.5 - k * k)).toFixed(2) + "px) rotate(" + Math.atan(-2 * d * k / w).toFixed(4) + "rad)"; }); row = []; };
    L.forEach(function (o) { if (row.length && Math.abs(o.t - row[0].t) > fs * 0.4) put(); row.push(o); }); put();
  }
  place(); if (!el._bend) { el._bend = place; if (window.ResizeObserver) new ResizeObserver(function () { el._bend(); }).observe(el); if (document.fonts) document.fonts.ready.then(function () { el._bend(); }); } else el._bend = place;
};
