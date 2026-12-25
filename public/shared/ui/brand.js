/* The logo wherever it stands on a page: <a class="lp-br"><img src="/logo.svg" alt=""><b><span>Space</span><i></i>Bar</b></a> (how it looks: brand.css).
   point at the logo: the helmet leaves for a lap around the name, and the space bar grows into the room it left. Coming back across the front it
     presses the key on its way over, and flies off. t is how far along it is, in seconds: leaving runs the same film backwards from wherever it got to */
(function () {
  "use strict";
  function logo(el) {
    var im = el.querySelector("img"), b = el.querySelector("b"), sp = b.querySelector("span"), key = b.querySelector("i"), LAP = 1.25, END = 1.75, W = 4.9, t = 0, dir = 0, last = 0, raf = 0, g;
    var turn = function (s) { return W * (s < .3 ? s * s / .6 : s - .15); };
    var draw = function () {
      var a = turn(Math.min(t, LAP)), k = Math.max(0, t - LAP), x = g.rx * (1 - Math.cos(a)), y = -g.ry * Math.sin(a), z = 1 - .3 * Math.sin(a);
      if (k) { x += g.rx * Math.sin(a) * W * k; y -= g.ry * Math.cos(a) * W * k + 560 * k * k; z += .5 * k; }
      var front = a > Math.PI, u = Math.max(0, Math.min(1, (t - .04) / .6)), d = g.go * (1 - Math.pow(1 - u, 3)), off = Math.abs(g.x0 + x - (g.cut - d / 2)) / (g.w * .62), p = front && !k ? Math.min(1, Math.max(0, 1 - off) * 2.2) : 0;
      im.style.transform = t ? "translate(" + x + "px," + y + "px) rotate(" + (k * 40 - 9 * Math.sin(a)) + "deg) scale(" + z + ")" : ""; im.style.zIndex = front ? 2 : 0; im.style.visibility = t >= END ? "hidden" : "";
      sp.style.transform = d ? "translateX(" + -d + "px)" : ""; key.style.left = g.sw - d + 5 + "px"; key.style.width = Math.max(0, d - 10) + "px"; key.style.opacity = Math.max(0, Math.min(1, (d - 10) / 8)); key.style.transform = p ? "translateY(" + 3 * p + "px)" : ""; key.style.boxShadow = p ? "0 " + 3 * (1 - p) + "px 0 var(--br-side,#1b63b0)" : "";
    };
    var step = function (now) { t = Math.max(0, Math.min(END, t + dir * Math.max(0, Math.min(.05, (now - last) / 1000)))); last = now; draw(); el.classList.toggle("in", t >= END); raf = (dir > 0 ? t < END : t > 0) ? requestAnimationFrame(step) : 0; };
    var go = function (d) {
      if (!t) { var w = im.offsetWidth, c = im.offsetLeft + w / 2, bx = b.offsetLeft; g = { w: w, x0: c, rx: bx + b.offsetWidth / 2 - c, ry: im.offsetHeight * .34, go: bx - im.offsetLeft, sw: sp.offsetWidth, cut: bx + sp.offsetWidth }; }
      dir = d; if (matchMedia("(prefers-reduced-motion:reduce)").matches) { t = d > 0 ? END : 0; draw(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    };
    el.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") go(1); }); el.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch" && t) go(-1.5); });
  }
  function all() { [].forEach.call(document.querySelectorAll(".lp-br"), function (el) { if (!el.dataset.br) { el.dataset.br = 1; logo(el); } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", all); else all();
})();
