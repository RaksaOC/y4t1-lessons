import type { NextConfig } from "next";

/* The study hub itself is plain HTML/JS/CSS in public/ and is served as-is.
   Next.js only adds the API routes in app/api, which hold the Gemini key for Ask first. */
/* Pages are opened without .html: /notes is notes.html, and the lessons' first page, index.html, is /lessons. An old link goes on to the new address. */
const PAGES = ["landing", "about", "faq", "privacy", "terms", "credits", "login", "connect", "admin", "projects", "notes", "lessons", "battle", ...["quantum", "ir", "ml", "devops", "rs", "aero", "reg", "sit"].flatMap((s) => [s, `exam-${s}`]), "prog"];
const fileOf = (page: string) => `/${page === "lessons" ? "index" : page}.html`;

const config: NextConfig = {
  poweredByHeader: false,
  output: "standalone", // small self-contained server for the Docker image
  /* the old address: links go on to the new one. Left alone there: carry.html (hands saved work over), and /api and sw.js for pages still open */
  async redirects() {
    return [...["studyhub.chanraksa.com", "y4t1.chanraksa.com"].map((value) => ({ source: "/:path((?!carry\\.|api/|sw\\.js).*)", has: [{ type: "host" as const, value }], destination: "https://spacebar.chanraksa.com/:path", permanent: true })), ...PAGES.map((p) => ({ source: fileOf(p), destination: `/${p}`, permanent: true }))];
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }, { source: "/s/:id", destination: "/share.html" }, { source: "/p/:id", destination: "/phone.html" }, { source: "/admin/note", destination: "/share.html" }, ...PAGES.map((p) => ({ source: `/${p}`, destination: fileOf(p) }))], afterFiles: [], fallback: [] };
  },
  async headers() {
    /* A shared note is someone else's content: only this site's own script files may run on that page. */
    const shared = [
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com; frame-src 'self' https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'none'" },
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
      /* the code runner has no origin even when it is opened on its own */
      { source: "/runner.html", headers: [{ key: "Content-Security-Policy", value: "sandbox allow-scripts" }] },
      { source: "/carry.html", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors https://spacebar.chanraksa.com https://app.spacebar.chanraksa.com" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default config;
