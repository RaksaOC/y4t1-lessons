import { guestLimit, json, refuse } from "@/server/core/guard";
import { aiReady, streamAI, type Content } from "@/server/ai/llm";
import { aiUse } from "@/server/ai/usage";

/* "Ask first": streams the AI's answer back as server-sent events (Gemini, or Groq when Gemini fails).
   The page sends the same body it would send to Gemini; the server fixes the model and caps the size. */
export const dynamic = "force-dynamic";

const ASK_MODEL = "gemini-3.5-flash-lite";
const MAX_BODY = 600_000; // page context (~90k chars) plus a short recorded question

type Part = { text?: string; inlineData?: { mimeType?: string; data?: string } };
type Clean = { text?: string; inlineData?: { mimeType: string; data: string } };
type Body = { systemInstruction?: { parts?: Part[] }; contents?: { role?: string; parts?: Part[] }[] };

export async function POST(req: Request): Promise<Response> {
  const blocked = refuse(req, "ask", 12) ?? guestLimit(req);
  if (blocked) return blocked;
  if (!aiReady()) return json({ error: { message: "No AI key on the server" } }, 503);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: { message: "Question too large" } }, 413);
  let body: Body;
  try { body = JSON.parse(raw) as Body; } catch { return json({ error: { message: "Bad request" } }, 400); }

  // keep only text and short WAV audio; drop anything else
  const clean = (parts: Part[] = []): Clean[] =>
    parts.flatMap((p): Clean[] =>
      typeof p.text === "string" ? [{ text: p.text }]
      : p.inlineData?.mimeType === "audio/wav" && typeof p.inlineData.data === "string" ? [{ inlineData: { mimeType: "audio/wav", data: p.inlineData.data } }]
      : []);
  const contents: Content[] = (body.contents ?? []).slice(-9).map((c) => ({ role: c.role === "model" ? "model" : "user", parts: clean(c.parts) }));
  if (!contents.length) return json({ error: { message: "Empty question" } }, 400);

  const system = clean(body.systemInstruction?.parts).map((p) => p.text ?? "").join("\n");
  return streamAI({ use: aiUse(req, "ask", contents.some((c) => c.parts.some((p) => p.inlineData)) ? "spoken" : "typed"), system, contents, maxTokens: 300, temperature: 0.4, geminiModel: ASK_MODEL });
}
