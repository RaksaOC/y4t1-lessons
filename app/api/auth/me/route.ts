import { currentUser, googleConfigured } from "@/lib/auth";
import { limit } from "@/lib/guard";

/* Who is signed in (for the account button), and whether sign-in is available at all. */
export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const slow = limit(req, "auth-me", 240, 60_000, { room: 5 }); if (slow) return slow;
  const u = currentUser(req);
  return Response.json({ enabled: googleConfigured(), user: u && { name: u.name, email: u.email, picture: u.picture } },
    { headers: { "cache-control": "no-store" } });
}
