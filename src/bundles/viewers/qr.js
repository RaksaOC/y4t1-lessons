/* A QR code as an SVG path, one unit per square, with the quiet border it needs around it. */
import qrcode from "qrcode-generator";
export function svg(text) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 6}v${n + 6}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
