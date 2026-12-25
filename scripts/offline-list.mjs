/* Makes public/offline.json before each build: every file the site needs to work without internet, with a hash, so a device
   only downloads what changed. core = pages, scripts, quizzes, 3D labs. extra = the lessons' pictures. Course PDFs are left out (117 MB), and Class battle, which needs the server. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
const root = path.join(import.meta.dirname, "..", "public"), core = [], extra = [];
const SKIP = /^(materials\/|assets\/og\/|offline\.json$|sw\.js$|(share|phone|admin|connect|login|carry|landing|battle)\.html$|features\/(share|account|admin|landing|battle)\/|features\/phone\/phone\.|shared\/core\/carry\.|viewers\/pdf\/(cmaps|wasm)\/|viewers\/harper\/|assets\/landing\/|battle3d\/|robots\.txt|sitemap\.xml|.*\.DS_Store$)/;
(function walk(dir) {
  for (const f of readdirSync(dir).sort()) {
    const p = path.join(dir, f), rel = path.relative(root, p).split(path.sep).join("/");
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (SKIP.test(rel)) continue;
    const buf = readFileSync(p), row = ["/" + rel, createHash("sha256").update(buf).digest("hex").slice(0, 12), buf.length];
    // the diagram and 3D/office viewers are big: they come along with the pictures, not with the pages
    (rel.startsWith("assets/") || (rel.startsWith("viewers/") && !/^viewers\/(katex|mathlive)/.test(rel)) ? extra : core).push(row);
  }
})(root);
writeFileSync(path.join(root, "offline.json"), JSON.stringify({ core, extra }));
const mb = (l) => (l.reduce((n, r) => n + r[2], 0) / 1e6).toFixed(1) + " MB";
console.log(`offline.json: ${core.length} core files (${mb(core)}), ${extra.length} extra (${mb(extra)})`);
