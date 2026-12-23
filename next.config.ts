import type { NextConfig } from "next";

/* The study hub itself is plain HTML/JS/CSS in public/ and is served as-is.
   Next.js only adds the API routes in app/api, which hold the Gemini key for Ask first. */
const config: NextConfig = {
  poweredByHeader: false,
  output: "standalone", // small self-contained server for the Docker image
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }, { source: "/s/:id", destination: "/share.html" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    /* A shared note is someone else's content: only this site's own script files may run on that page. */
    const shared = [
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ];
    return [
      { source: "/s/:id", headers: shared },
      { source: "/share.html", headers: shared },
      /* the code runner has no origin even when it is opened on its own */
      { source: "/runner.html", headers: [{ key: "Content-Security-Policy", value: "sandbox allow-scripts" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default config;
