/* Diagrams written as text. "strict": labels are plain text and nothing in a diagram can run or link out. */
import mermaid from "mermaid";
let n = 0, was = null;
export async function svg(src, dark) {
  if (was !== dark) { mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: dark ? "dark" : "default", fontFamily: "Inter, system-ui, sans-serif", suppressErrorRendering: true }); was = dark; }
  await mermaid.parse(src);
  return (await mermaid.render("mmd" + (++n), src)).svg;
}
