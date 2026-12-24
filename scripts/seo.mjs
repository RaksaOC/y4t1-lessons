/* One place for what search engines and link previews see: titles, descriptions, share tags, structured data and the sitemap.
     node scripts/seo.mjs     rewrites the <!-- seo --> part of every page below, and sitemap.xml
   Run it after changing a line here or adding a page. Keep a title under about 60 characters and a description under about 160: longer ones get cut off. */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PUB = path.join(import.meta.dirname, "..", "public"), SITE = "https://spacebar.chanraksa.com", APP = "https://app.spacebar.chanraksa.com", NAME = "Spacebar";
const Y4 = "Undergraduate, year 4", FT = "Undergraduate, fast track";
/* the landing page has its own tags, written by hand in landing.html; the lessons are on the app's address */
/* page: [subject, title before " · Spacebar", description, level] */
const LESSONS = {
  quantum: ["Quantum computing", "Quantum Computing Notes: From Bits to Shor", "Quantum computing explained from the first qubit to Shor's algorithm: gates, entanglement, Grover, the QFT and error correction, with live demos and quizzes.", Y4],
  ir: ["Information retrieval", "Information Retrieval Notes: From Substring to NDCG", "How search engines work: inverted indexes, TF-IDF, BM25, evaluation, web crawling, PageRank and embeddings, with live demos, quizzes and a final exam.", Y4],
  ml: ["Machine learning", "Machine Learning Notes: From Rules to Recall", "Machine learning from the basics: regression, preprocessing, evaluation, SVMs, neural networks and K-Means, with NumPy and pandas, live demos and quizzes.", Y4],
  devops: ["DevOps", "DevOps Notes: From Commit to Container", "DevOps step by step: Git, CI/CD, testing, GitHub Actions, virtual machines, Docker, microservices and deployment strategies, with quizzes and an exam.", Y4],
  rs: ["Remote sensing", "Remote Sensing and GIS Notes: Sunlight to Pixels", "Remote sensing for beginners: bands, spectral signatures, NDVI, resolution, orbits, Landsat, Sentinel and MODIS, with live demos, quizzes and an exam.", FT],
  aero: ["Aerospace engineering", "Aerospace Engineering Notes: Fireworks to Orbit", "An introduction to spaceflight: where space begins, its history, spacecraft, orbits, satellites and the space environment, with 3D demos and quizzes.", FT],
  prog: ["Python for space science", "Python for Space Science Notes and Exercises", "A short Python refresher for space science: environments, syntax and control flow on one page, common slips, solved exercises and a quiz.", FT],
  reg: ["Space law", "Space Law and Satellite Regulation: Who Owns the Sky?", "Space law for beginners: the space sector, satellites and orbits, and the 1967 Outer Space Treaty article by article, with demos, quizzes and an exam.", FT],
  sit: ["Satellite integration", "Satellite Integration Notes: From Mission to Machine", "How a satellite goes from an idea to orbit: systems engineering, payload and bus subsystems, and mass, power and data budgets, with demos and quizzes.", FT],
};
const EXAMS = {
  quantum: ["Quantum Computing", 60], ir: ["Information Retrieval", 74], ml: ["Machine Learning", 66], devops: ["DevOps", 49], rs: ["Remote Sensing and GIS", 36], aero: ["Aerospace Engineering", 36], reg: ["Space Law and Satellite Regulation", 14], sit: ["Satellite Integration", 16],
};
const HOME = ["Spacebar: Computer Science and Space Study Notes", "Free study notes with live demos, quizzes and final exams: quantum computing, machine learning, search, DevOps, remote sensing, aerospace and space law."];

const esc = (t) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const crumbs = (...l) => ({ "@type": "BreadcrumbList", itemListElement: l.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
function block({ title, desc, url, img, type, graph, index = true }) {
  const t = esc(title), d = esc(desc);
  return `<!-- seo -->
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
${index ? '<meta name="robots" content="max-image-preview:large">\n' : ""}<link rel="icon" href="favicon.svg" type="image/svg+xml">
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
const lessonUrl = (k) => `${APP}/${k}.html`, og = (k) => `${APP}/assets/og/${k}.png`;
write("index.html", { title: HOME[0], desc: HOME[1], url: `${APP}/index.html`, img: og("home"), type: "website", graph: [
  { ...site, description: HOME[1], inLanguage: "en" },
  { "@type": "ItemList", name: "Subjects", itemListElement: Object.entries(LESSONS).map(([k, l], i) => ({ "@type": "ListItem", position: i + 1, url: lessonUrl(k), name: l[1] })) },
] }, "0.9");
map.unshift([`${SITE}/`, day("landing.html"), "1.0"]);
for (const f of ["about", "faq", "terms", "credits"]) map.push([`${SITE}/${f}.html`, day(`${f}.html`), "0.3"]);
for (const [k, [about, name, desc, level]] of Object.entries(LESSONS)) {
  write(`${k}.html`, { title: `${name} · ${NAME}`, desc, url: lessonUrl(k), img: og(k), type: "article", graph: [
    { "@type": "LearningResource", name, url: lessonUrl(k), description: desc, image: og(k), inLanguage: "en", educationalLevel: level, learningResourceType: "Lesson", about, isAccessibleForFree: true, ...(EXAMS[k] ? { hasPart: { "@type": "LearningResource", learningResourceType: "Quiz", name: `${EXAMS[k][0]} final exam`, url: lessonUrl(`exam-${k}`) } } : {}), isPartOf: { "@id": `${SITE}/#site` } },
    site, crumbs(["Lessons", `${APP}/index.html`], [name, lessonUrl(k)]),
  ] }, "0.8");
  if (!EXAMS[k]) continue;
  const [subject, n] = EXAMS[k], en = `${subject} Practice Exam`, ed = `A free timed practice exam for ${subject}: ${n} questions with matching, ordering and fill-in answers, a score and a full review.`, eu = lessonUrl(`exam-${k}`);
  write(`exam-${k}.html`, { title: `${en} · ${NAME}`, desc: ed, url: eu, img: og(k), type: "article", graph: [
    { "@type": "LearningResource", name: en, url: eu, description: ed, inLanguage: "en", educationalLevel: level, learningResourceType: "Quiz", about, isAccessibleForFree: true, isPartOf: { "@id": `${SITE}/#site` } },
    site, crumbs(["Lessons", `${APP}/index.html`], [name, lessonUrl(k)], [en, eu]),
  ] }, "0.6");
}
map.push([`${SITE}/privacy.html`, day("privacy.html"), "0.2"]);
writeFileSync(path.join(PUB, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map(([u, d, p]) => `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}<priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`);
console.log(`${map.length} pages`);
