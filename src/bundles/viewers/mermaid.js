/* Diagrams written as text. "strict": labels are plain text and nothing in a diagram can run or link out. */
import mermaid from "mermaid";
let n = 0, was = null;
/* charts: the same colours for bars, lines and slices, told apart by colour-blind readers too */
const C = { light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"], dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"] };
function vars(dark) { const c = dark ? C.dark : C.light, v = { xyChart: { plotColorPalette: c.join(","), backgroundColor: "transparent" }, radar: { graticuleOpacity: 0.14, curveOpacity: 0.3, axisLabelFontSize: 16, legendFontSize: 15 }, pieOpacity: "1", pieStrokeColor: dark ? "#191919" : "#ffffff", pieOuterStrokeWidth: "0px", pieSectionTextColor: "#ffffff" }; c.forEach((x, i) => { v["pie" + (i + 1)] = x; }); return v; }
/* plain: labels as SVG text in a system font, so the drawing can be used as a picture (the canvas does). One at a time: the settings are shared. */
let last = Promise.resolve();
export function svg(src, dark, plain) { const p = last.then(() => one(src, !!dark, !!plain)); last = p.catch(() => {}); return p; }
async function one(src, dark, plain) {
  const key = dark + "," + plain; if (was !== key) { mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: dark ? "dark" : "default", themeVariables: vars(dark), radar: { curveTension: 0, marginTop: 80 }, htmlLabels: !plain, fontFamily: plain ? "system-ui, sans-serif" : "Inter, system-ui, sans-serif", suppressErrorRendering: true }); was = key; }
  await mermaid.parse(src);
  return (await mermaid.render("mmd" + (++n), src)).svg;
}
