/* Tells tts.js whether the server can answer "Ask first" (never the key itself). */
import { aiReady } from "@/lib/llm";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({ ask: aiReady() }, { headers: { "cache-control": "no-store" } });
}
