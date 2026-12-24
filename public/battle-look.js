/* Wears the look and the light or dark setting picked on Spacebar (themes.js), before the page is drawn. */
(function () {
  var root = document.documentElement, dark = matchMedia("(prefers-color-scheme: dark)"), get = function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  function wear() {
    var t = get("qc-theme"), l = get("hub-look"), m = document.querySelector("meta[name=theme-color]"); root.setAttribute("data-theme", t === "dark" || t === "light" ? t : dark.matches ? "dark" : "light");
    if (l) root.setAttribute("data-look", l); else root.removeAttribute("data-look");
    if (m) m.content = getComputedStyle(root).getPropertyValue("--bg").trim();
  }
  wear(); dark.addEventListener("change", wear); addEventListener("storage", wear); addEventListener("load", wear);
})();
