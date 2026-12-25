/* One place for what search engines and link previews see: titles, descriptions, share tags, structured data and the sitemap.
     node scripts/seo.mjs     rewrites the <!-- seo --> part of every page below, and sitemap.xml
   Run it after changing a line here or adding a page. Keep a title under about 60 characters and a description under about 160: longer ones get cut off. */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PUB = path.join(import.meta.dirname, "..", "public"), SITE = "https://spacebar.chanraksa.com", APP = "https://app.spacebar.chanraksa.com", NAME = "Spacebar";
const HOME = ["Lessons", "Your lessons in Spacebar: chapters, live demos, quizzes and exams, made by you, by AI from a PDF, or shared with you."];

const esc = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function block({ title, desc, url, img, type, graph, index = true }) {
  const t = esc(title), d = esc(desc);
  return `<!-- seo -->
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${index ? "max-image-preview:large" : "noindex"}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="application-name" content="${NAME}">
<meta name="apple-mobile-web-app-title" content="${NAME}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e0e0e" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${t}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>
<!-- /seo -->`;
}
const day = (f) => { try { const dirty = execSync(`git status --porcelain -- "${f}"`, { cwd: PUB }).toString().trim(); return dirty ? new Date().toISOString().slice(0, 10) : execSync(`git log -1 --format=%cs -- "${f}"`, { cwd: PUB }).toString().trim(); } catch { return ""; } };
const site = { "@type": "WebSite", "@id": `${SITE}/#site`, name: NAME, alternateName: "Study Hub", url: `${SITE}/` }, map = [];
function write(file, o, priority) {
  const p = path.join(PUB, file); let s = readFileSync(p, "utf8");
  if (!/<!-- seo -->[\s\S]*?<!-- \/seo -->/.test(s)) throw new Error(`${file}: no <!-- seo --> part`);
  s = s.replace(/<!-- seo -->[\s\S]*?<!-- \/seo -->/, "@@SEO@@").replace(/^<title>[^\n]*<\/title>\n/gm, "").replace("@@SEO@@", () => block(o)); // the title used to sit in the body
  writeFileSync(p, s);
  if (priority) map.push([o.url, day(file), priority]);
  if (o.title.length > 66 || o.desc.length > 162) console.warn(`${file}: title ${o.title.length}, description ${o.desc.length} characters`);
}
write("index.html", { title: `${HOME[0]} · ${NAME}`, desc: HOME[1], url: `${APP}/lessons`, img: `${APP}/assets/og/home.png`, type: "website", index: false, graph: [{ ...site, inLanguage: "en" }] });
map.unshift([`${SITE}/`, day("landing.html"), "1.0"]);
for (const f of ["about", "faq", "terms", "credits"]) map.push([`${SITE}/${f}`, day(`${f}.html`), "0.3"]);
map.push([`${SITE}/privacy`, day("privacy.html"), "0.2"]);
writeFileSync(path.join(PUB, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map(([u, d, p]) => `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}<priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`);
console.log(`${map.length} pages`);
