import { currentUser, googleConfigured } from "@/lib/auth";

/* Who is signed in (for the account button), and whether sign-in is available at all. */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const u = currentUser(req);
  return Response.json({ enabled: googleConfigured(), user: u && { name: u.name, email: u.email, picture: u.picture } },
    { headers: { "cache-control": "no-store" } });
}
