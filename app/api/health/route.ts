/* Tells tts.js whether the server can answer "Ask first" (never the key itself). */
export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({ ask: !!process.env.GEMINI_API_KEY }, { headers: { "cache-control": "no-store" } });
}
