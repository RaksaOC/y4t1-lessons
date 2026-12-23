/* Draws equations in notes. trust:false (the default) keeps links, HTML and images out of LaTeX. */
import katex from "katex";
const macros = () => ({ "\\differentialD": "\\mathrm{d}", "\\exponentialE": "e", "\\imaginaryI": "i", "\\mleft": "\\left", "\\mright": "\\right", "\\placeholder": "\\square" });
const opt = (block, output) => ({ displayMode: !!block, output, throwOnError: false, strict: "ignore", maxExpand: 300, maxSize: 30, errorColor: "#e03131", macros: macros() });
export const html = (tex, block) => katex.renderToString(tex, opt(block, "html"));
/* for exported pages: browsers draw this without any stylesheet */
export const mathml = (tex, block) => katex.renderToString(tex, opt(block, "mathml"));
