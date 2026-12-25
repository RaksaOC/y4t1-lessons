import { json, guestLimit, refuse } from "@/server/core/guard";
import { aiReady, speechToText } from "@/server/ai/llm";
import { aiUse } from "@/server/ai/usage";

/* Voice notes: the workspace records in parts of about a minute and sends each one here; the answer is its text.
   The sound is passed on to be transcribed and never stored. */
export const dynamic = "force-dynamic";

const MAX_AUDIO = 5_000_000;
const TYPES = /^audio\/(webm|ogg|mp4|m4a|x-m4a|aac|mpeg|wav|x-wav)\b/;
const LANGS = new Set(["Auto", "English", "Khmer"]);

export async function POST(req: Request): Promise<Response> {
  const blocked = refuse(req, "voice", 30) ?? guestLimit(req);
  if (blocked) return blocked;
  if (!aiReady()) return json({ error: { message: "AI isn't set up on this server." } }, 503);
  if (Number(req.headers.get("content-length")) > MAX_AUDIO + 10_000) return json({ error: { message: "That recording is too long." } }, 413);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: { message: "Bad request" } }, 400); }
  const file = form.get("audio");
  if (!(file instanceof Blob) || !file.size || !TYPES.test(file.type)) return json({ error: { message: "There's no recording in that." } }, 400);
  if (file.size > MAX_AUDIO) return json({ error: { message: "That recording is too long." } }, 413);
  const lang = String(form.get("lang") ?? "Auto");

  const text = await speechToText(new Uint8Array(await file.arrayBuffer()), file.type.split(";")[0], LANGS.has(lang) ? lang : "Auto", String(form.get("before") ?? ""), aiUse(req, "voice", LANGS.has(lang) ? lang : "Auto"));
  if (text === null) return json({ error: { message: "The recording couldn't be turned into text right now." } }, 502);
  return json({ text });
}
