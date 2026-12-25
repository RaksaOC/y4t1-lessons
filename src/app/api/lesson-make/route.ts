import { currentUser } from "@/server/auth/auth";
import { json, refuse } from "@/server/core/guard";
import { type Lesson } from "@/server/lessons/lesson";
import { PROMPTS, type Step } from "@/server/lessons/lesson-guide";
import { aiReady, streamAI, type Content, type Part } from "@/server/ai/llm";
import { QUICK, WRITER, WRITER_ALSO } from "@/server/ai/models";
import { aiUse } from "@/server/ai/usage";
import { type Json, ROOM, SHAPE, bare, cut, faults, parse, read, rescue, withDemos } from "@/server/lessons/lesson-answers";

/* Studio's AI for lessons (public/features/lessons/lesson-make.js and the block editor). POST { step, … } -> JSON, one step at a time:
   outline { text, wish, pages }     the plan, from the text of a document
   chapter { text, wish, outline, i, pages }    its blocks            quiz { text, title } its questions and recap          exam { text }
   edit    { what, block, quiz, title, chapter }    what comes in the place of one block
   pages: small pictures of pages, [{ n, data }], jpeg as base64. What comes back has been checked (lesson-format.js): what doesn't pass is sent back to the AI
   once, with the reasons, and left out if it is still wrong. An answer can take a minute, so spaces are sent while it is being written. */
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  if (!currentUser(req)) return json({ error: { message: "Sign in to make lessons with AI." } }, 401);
  const no = refuse(req, "lesson-make", 40); if (no) return no; if (!aiReady()) return json({ error: { message: "AI isn't set up on this server." } }, 503);
  if (Number(req.headers.get("content-length")) > 8_000_000) return json({ error: { message: "That's too much at once." } }, 413);
  let b: Json; try { b = (await req.json()) as Json; } catch { return json({ error: { message: "Bad request" } }, 400); }
  const step = b.step as Step; if (!Object.hasOwn(PROMPTS, String(step))) return json({ error: { message: "Bad request" } }, 400);

  /* short documents get few chapters: a chapter needs something to teach */
  const count = Math.max(1, Math.min(2000, Number(b.count) || 1)), most = Math.max(1, Math.min(10, Math.ceil(count / 6)));
  const wish = cut(b.wish, 1000).trim(), ask = step === "edit"
    ? `Lesson: ${cut(b.title, 300)}\n\nThe chapter:\n<chapter>\n${cut(b.chapter, 20_000)}\n</chapter>\n\nThe block:\n${cut(JSON.stringify(b.block ?? null), 200_000)}${b.quiz ? `\n\nIts questions:\n${cut(JSON.stringify(b.quiz), 60_000)}` : ""}\n\nWhat they want: ${cut(b.what, 2000)}`
    : `${b.outline ? `The plan of the whole lesson:\n${cut(JSON.stringify(b.outline), 20_000)}\n\nWrite chapter ${Number(b.i) + 1}.\n\n` : ""}${wish ? `What the person asked for: ${wish}\n\n` : ""}${step === "outline" ? `The document has ${count} page${count === 1 ? "" : "s"}: plan ${most === 1 ? "one chapter" : `at most ${most} chapters`}${wish ? ", unless the person asked for another number" : ""}.\n\n` : ""}<source>\n${cut(b.text, 400_000)}\n</source>`;
  const pages = (Array.isArray(b.pages) ? (b.pages as Json[]) : []).slice(0, 20).filter((p) => typeof p?.data === "string" && /^[A-Za-z0-9+/=]+$/.test(p.data as string));
  const parts: Part[] = [{ text: ask }, ...pages.flatMap((p): Part[] => [{ text: `Page ${Number(p.n)}:` }, { inlineData: { mimeType: "image/jpeg", data: String(p.data) } }]), { text: `Answer with one JSON object: ${SHAPE[step]}.` }], talk: Content[] = [{ role: "user", parts }], use = aiUse(req, "lesson-make", step);

  const work = async (): Promise<Json> => {
    let last: Json | null = null, why = "The AI couldn't write that. Try again.";
    for (let n = 0; n < 3; n++) {
      const r = await streamAI({ system: PROMPTS[step], contents: talk, maxTokens: ROOM[step], temperature: step === "edit" ? 0.3 : 0.6, geminiModel: step === "chapter" || step === "edit" ? WRITER : QUICK, also: step === "chapter" || step === "edit" ? WRITER_ALSO : [], json: true, ...(n ? {} : { use }) });
      if (!r.ok) { const e = (await r.json().catch(() => ({}))) as { error?: { message?: string } }; why = e.error?.message ?? why; break; }
      const t = await read(r); let bad: string[], j: Json | null = null;
      try { j = bare(step, parse(t)); bad = faults(step, j, b); if (!bad.length) return withDemos(j, b, use); last = j; } catch { bad = ["It isn't one complete JSON value. Keep it shorter if it was cut off, and double every backslash."]; }
      talk.push({ role: "model", parts: [{ text: t.slice(0, 200_000) }] }, { role: "user", parts: [{ text: `This doesn't work yet:\n- ${bad.slice(0, 20).join("\n- ")}\nAnswer again with the whole JSON, with this put right.` }] });
    }
    if (last) { const j = rescue(step, last), had = j.blocks ?? j.quiz ?? j.sections; if (Array.isArray(had) && had.length && !faults(step, j, b).length) return withDemos(j, b, use); }
    return { error: why };
  };
  const enc = new TextEncoder(); let tick: ReturnType<typeof setInterval>;
  return new Response(new ReadableStream({
    start(c) { tick = setInterval(() => { try { c.enqueue(enc.encode(" ")); } catch { clearInterval(tick); } }, 8000); work().catch((e): Json => { console.warn("[lesson-make]", (e as Error).message); return { error: "The AI couldn't write that. Try again." }; }).then((j) => { clearInterval(tick); try { c.enqueue(enc.encode(JSON.stringify(j))); c.close(); } catch { /* they left */ } }); },
    cancel() { clearInterval(tick); },
  }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
