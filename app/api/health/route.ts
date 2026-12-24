/* Tells tts.js whether the server can answer "Ask first" (never the key itself). */
import { limit } from "@/lib/guard";
import { aiReady } from "@/lib/llm";

export const dynamic = "force-dynamic";

export function GET(req: Request): Response {
  const slow = limit(req, "health", 240, 60_000, { room: 5 }); if (slow) return slow;
  return Response.json({ ask: aiReady() }, { headers: { "cache-control": "no-store" } });
}
