/* light or dark before the first paint (the page allows no inline scripts) */
(function () { var t = null; try { t = localStorage.getItem("qc-theme"); } catch (e) {} document.documentElement.setAttribute("data-theme", t === "dark" || t === "light" ? t : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); })();
