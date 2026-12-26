import { NextResponse, type NextRequest } from "next/server";

/* Two addresses, one server: SITE_URL (spacebar.chanraksa.com) is the landing page and the pages about Spacebar, APP_URL
   (app.spacebar.chanraksa.com) is Spacebar itself. A page asked for at the wrong one goes to the right one. While the two are the same, or
   SITE_URL isn't set (this computer), nothing here applies: the landing page is at / and Spacebar opens at /projects, which is / on its own address.
   (runner.html runs the code on the landing page.) /api and the files answer at both, for pages that are still open and agents that connected before the move. */
const ABOUT = /^\/(landing|about|faq|terms|privacy|credits|offline|carry|runner)(\.html)?$/;
const hostOf = (u: string | undefined): string => { try { return new URL(u ?? "").host; } catch { return ""; } };

export function proxy(req: NextRequest): NextResponse {
  const site = hostOf(process.env.SITE_URL), app = hostOf(process.env.APP_URL), { pathname, search } = req.nextUrl;
  if (!site || !app || site === app) return NextResponse.next();
  const at = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  /* 307: a browser must not remember it for good, in case the addresses change again */
  if (at === app) {
    if (/^\/landing(\.html)?$/.test(pathname)) return NextResponse.redirect(new URL("/", process.env.SITE_URL), 307);
    if (pathname === "/") { const to = req.nextUrl.clone(); to.pathname = "/projects.html"; return NextResponse.rewrite(to); }
  } else if (at === site && pathname !== "/" && !ABOUT.test(pathname)) return NextResponse.redirect(new URL(pathname + search, process.env.APP_URL), 307);
  return NextResponse.next();
}

export const config = { matcher: ["/", "/:page([\\w-]+)", "/:page([\\w-]+\\.html)", "/admin/note", "/s/:id", "/p/:id"] };
