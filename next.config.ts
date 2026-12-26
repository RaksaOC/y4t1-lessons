import { readdirSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

/* The study hub itself is plain HTML/JS/CSS in public/ and is served as-is.
   Next.js only adds the API routes in app/api, which hold the Gemini key for Ask first. */
/* Pages are opened without .html: /notes is notes.html, and index.html is /lessons. An old link goes on to the new address. */
const PAGES = ["landing", "about", "faq", "privacy", "terms", "credits", "login", "connect", "admin", "projects", "notes", "lessons", "battle"];
/* These had a page each once. They are lessons in one account now, and the Lessons page opens the one that is meant. */
const WERE = ["quantum", "ir", "ml", "devops", "rs", "aero", "prog", "reg", "sit"];
const fileOf = (page: string) => `/${page === "lessons" ? "index" : page}.html`;

/* Every script and stylesheet used to sit at the top (/notes.js). A page that was already open when they moved still asks for the old address
   the first time it needs a part, so each one goes on to where the file is now. New code never uses these: they can go once March 2027 is over. */
const MOVED = ["features", "shared"].flatMap((top) => readdirSync(path.join(process.cwd(), "public", top), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.parentPath.endsWith("notes/app") && !f.name.startsWith("."))
  .map((f) => ({ source: `/${f.name}`, destination: `/${path.relative(path.join(process.cwd(), "public"), path.join(f.parentPath, f.name))}`, permanent: false })));

const config: NextConfig = {
  poweredByHeader: false,
  output: "standalone", // small self-contained server for the Docker image
  /* the old address: links go on to the new one. Left alone there: carry.html (hands saved work over), and /api and sw.js for pages still open */
  async redirects() {
    return [...["studyhub.chanraksa.com", "y4t1.chanraksa.com"].map((value) => ({ source: "/:path((?!carry\\.|api/|sw\\.js).*)", has: [{ type: "host" as const, value }], destination: "https://spacebar.chanraksa.com/:path", permanent: true })), ...PAGES.map((p) => ({ source: fileOf(p), destination: `/${p}`, permanent: true })), ...WERE.flatMap((p) => [`/${p}`, `/${p}.html`, `/exam-${p}`, `/exam-${p}.html`].map((source) => ({ source, destination: `/lessons?l=${p}`, permanent: false }))), ...MOVED];
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }, { source: "/s/:id", destination: "/share.html" }, { source: "/p/:id", destination: "/phone.html" }, { source: "/admin/note", destination: "/share.html" }, ...PAGES.map((p) => ({ source: `/${p}`, destination: fileOf(p) }))], afterFiles: [], fallback: [] };
  },
  async headers() {
    /* A shared note is someone else's content: only this site's own script files may run on that page. */
    const shared = [
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com; frame-src 'self' https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'none'" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    return [
      { source: "/s/:id", headers: shared },
      { source: "/share.html", headers: shared },
      { source: "/p/:id", headers: shared },
      /* the admin panel shows what users wrote, so the same rules; and no other site may put it in a frame */
      ...["/admin", "/admin.html", "/admin/note"].map((source) => ({ source, headers: shared.map((h) => (h.key === "Content-Security-Policy" ? { ...h, value: `${h.value}; frame-ancestors ${source === "/admin/note" ? "'self'" : "'none'"}` } : h)) })),
      /* saying yes to an agent, and signing in: never inside another page */
      ...["/connect", "/connect.html", "/login", "/login.html"].map((source) => ({ source, headers: [...shared.map((h) => (h.key === "Content-Security-Policy" ? { ...h, value: "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } : h)), { key: "X-Frame-Options", value: "DENY" }] })),
      /* a lesson runs here, with whatever code is in it: no origin, so no way to the app, its storage or the account (lesson-boot.js), and it
         can only load things from this site and the maths. Without an origin even this site's own modules, fonts and styles count as someone else's */
      { source: "/lesson-frame.html", headers: [{ key: "Content-Security-Policy", value: "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals; default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob: https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com; worker-src blob:; frame-src https://www.youtube-nocookie.com; form-action 'none'; base-uri 'none'; frame-ancestors 'self'" }, { key: "Referrer-Policy", value: "no-referrer" }] },
      ...["/lab3d/:path*", "/assets/:path*", "/features/:path*", "/shared/:path*", "/viewers/:path*"].map((source) => ({ source, headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] })),
      /* the code runner has no origin even when it is opened on its own */
      { source: "/runner.html", headers: [{ key: "Content-Security-Policy", value: "sandbox allow-scripts" }] },
      { source: "/carry.html", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors https://spacebar.chanraksa.com https://app.spacebar.chanraksa.com" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default config;
