import { currentUser } from "@/lib/auth";
import { json, refuse } from "@/lib/guard";
import { format, type Lesson } from "@/lib/lesson";
import { PROMPTS, type Step } from "@/lib/lesson-guide";
import { aiReady, streamAI, type Content, type Part } from "@/lib/llm";
import { aiUse, type AiUse } from "@/lib/usage";

/* Studio's AI for lessons (public/lesson-make.js and the block editor). POST { step, … } -> JSON, one step at a time:
   outline { text, wish, pages }     the plan, from the text of a document
   chapter { text, wish, outline, i, pages }    its blocks            quiz { text, title } its questions and recap          exam { text }
   edit    { what, block, quiz, title, chapter }    what comes in the place of one block
   pages: small pictures of pages, [{ n, data }], jpeg as base64. What comes back has been checked (lesson-format.js): what doesn't pass is sent back to the AI
   once, with the reasons, and left out if it is still wrong. An answer can take a minute, so spaces are sent while it is being written. */
export const dynamic = "force-dynamic";
/* chapters and blocks are the hard part (long, with working demos): the small model leaves the demos out. LESSON_MODEL changes the one that writes them. */
const LITE = "gemini-3.5-flash-lite", FULL = process.env.LESSON_MODEL || "gemini-3.6-flash", ALSO = ["gemini-3.8-flash", LITE], ROOM: Record<Step, number> = { outline: 8000, chapter: 40_000, quiz: 12_000, exam: 30_000, edit: 20_000 };
type Json = Record<string, unknown>;
const cut = (v: unknown, n: number): string => String(v ?? "").slice(0, n);

/* Backslashes of formulas are the thing models get wrong in JSON: \( isn't allowed there, and \frac or \beta become control characters. */
function parse(t: string): Json {
  const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b < a) throw new Error("no JSON");
  const s = t.slice(a, b + 1).replace(/\\(?:u[0-9a-fA-F]{4}|(["\\/bfnrt])|([\s\S]))/g, (m, ok: string | undefined, bad: string | undefined) => (bad === undefined || ok ? m : `\\\\${bad}`));
  return JSON.parse(s.replace(/([[{,]\s*)\{(\s*)"([a-z]+)",(\s*")/g, (_, a: string, b: string, k: string, c: string) => `${a}{${b}"${/^(mc|ms|tf|match|bucket|order|fill|spot)$/.test(k) ? "t" : "type"}": "${k}",${c}`), (k, v) => (typeof v === "string" && k !== "js" && k !== "code" && k !== "$fn" ? v.replace(/\f(?=[a-z])/g, "\\f").replace(/[\b](?=[a-z])/g, "\\b").replace(/\t(?=(?:heta|au|ext|imes|o|an|ilde|op|frac)\b)/g, "\\t").replace(/\n(?=(?:abla|eq)\b)/g, "\\n").replace(/\r(?=(?:ho|ight|angle)\b)/g, "\\r") : v)) as Json;
}
const F = () => format();
/* said last, after the document: the format describes a whole lesson, and models then like to answer with one */
const SHAPE: Record<Step, string> = { outline: '{ "title", "course", "label", "lede", "chapters": [...] }', chapter: '{ "blocks": [...] }, only the blocks of this chapter, not a whole lesson', quiz: '{ "quiz": [...], "recap": [...] }', exam: '{ "minutes", "pass", "intro", "sections": [...] }', edit: '{ "blocks": [...] }, with "quiz" only when the block is a quiz' };
/* the same answer, when it came inside a whole lesson after all */
function bare(step: Step, j: Json): Json {
  const L = (j.lesson && typeof j.lesson === "object" ? j.lesson : j) as Json, ch = Array.isArray(L.chapters) ? (L.chapters as Json[]) : [];
  if ((step === "chapter" || step === "edit") && !Array.isArray(j.blocks)) { const B = ch.flatMap((c) => (Array.isArray(c?.blocks) ? (c.blocks as unknown[]) : [])); if (B.length) j = { blocks: B, ...(step === "edit" && L.quiz ? { quiz: L.quiz } : {}) }; }
  if (step === "quiz" && L.quiz && !Array.isArray(L.quiz)) j = { ...j, quiz: Object.values(L.quiz as Json).flat() };
  if (step === "exam" && !Array.isArray(j.sections) && L.exam && typeof L.exam === "object") j = L.exam as Json;
  // the quiz, the exam and the recap of a chapter are written in their own step
  if (step === "chapter" && Array.isArray(j.blocks)) { const go = (l: unknown[]): unknown[] => l.flatMap((b) => { const x = b as Json; if (x?.type === "quiz" || x?.type === "exam") return []; if (!Array.isArray(x?.blocks)) return [b]; const kids = go(x.blocks as unknown[]); return kids.length ? [{ ...x, blocks: kids }] : []; }); j = { blocks: go(j.blocks) }; }
  return j;
}
/* what is wrong with the answer of a step, in words the AI can act on */
function faults(step: Step, j: Json, body: Json): string[] {
  const check = (L: Json) => F().check({ title: "x", chapters: [], ...L } as unknown as Lesson).errors, quizzes = { ...(body.block && body.quiz ? { [String((body.block as Json).quiz)]: body.quiz } : {}), ...(j.quiz && !Array.isArray(j.quiz) ? (j.quiz as Json) : {}) };
  if (step === "outline") return Array.isArray(j.chapters) && j.chapters.length && typeof j.title === "string" ? [] : ["title and chapters are needed"];
  if (step === "chapter" || step === "edit") return Array.isArray(j.blocks) ? check({ intro: j.blocks, exam: { sections: [{ q: [{ t: "tf", q: "x", s: [["x", true]] }] }] }, ...(Object.keys(quizzes).length ? { quiz: quizzes } : {}) }) : ["blocks must be a list"];
  if (step === "quiz") return Array.isArray(j.quiz) ? check({ quiz: { "1": j.quiz } }) : ["quiz must be a list of questions"];
  return check({ exam: j });
}
/* the parts that work, when a second try didn't put everything right */
function rescue(step: Step, j: Json): Json {
  const okQ = (q: unknown) => { const bad: string[] = []; F().question(q, "", bad); return !bad.length; };
  const okB = (b: unknown): boolean => !F().check({ title: "x", chapters: [], intro: [JSON.parse(JSON.stringify(b))] } as unknown as Lesson).errors.length;
  const go = (list: unknown[]): unknown[] => list.flatMap((b) => { if (okB(b)) return [b]; const kids = (b as Json)?.blocks; if (!Array.isArray(kids)) return []; const c = { ...(b as Json), blocks: go(kids) }; return (c.blocks as unknown[]).length && okB(c) ? [c] : []; });
  if (Array.isArray(j.blocks)) j.blocks = go(j.blocks); if (Array.isArray(j.quiz)) j.quiz = j.quiz.filter(okQ);
  if (step === "exam" && Array.isArray(j.sections)) j.sections = (j.sections as Json[]).map((s) => ({ ...s, q: Array.isArray(s?.q) ? s.q.filter(okQ) : [] })).filter((s) => s.q.length);
  return j;
}
async function read(r: Response): Promise<string> {
  let out = ""; for (const l of (await r.text()).split("\n")) if (l.startsWith("data:")) try { out += (JSON.parse(l.slice(5)) as { candidates: { content: { parts: { text: string }[] } }[] }).candidates[0].content.parts[0].text; } catch { /* not a piece of text */ } return out;
}

const demosIn = (l: unknown): number => (Array.isArray(l) ? (l as Json[]).reduce((n, x) => n + (x?.type === "demo" ? 1 : 0) + demosIn(x?.blocks), 0) : 0);
/* Demos are what gets left out when a model has a whole chapter to write. The ones the plan names and the chapter doesn't have are asked for one at a time. */
async function withDemos(j: Json, b: Json, use: AiUse): Promise<Json> {
  if (b.step !== "chapter" || !Array.isArray(j.blocks)) return j;
  const plan = (((b.outline as Json)?.chapters as Json[]) ?? [])[Number(b.i)]?.demos, ideas = Array.isArray(plan) ? plan.map((x) => cut(typeof x === "string" ? x : JSON.stringify(x), 600)).slice(0, 3) : [], secs = (j.blocks as Json[]).filter((x) => x?.type === "section" && Array.isArray(x.blocks));
  if (!secs.length || demosIn(j.blocks) >= Math.min(2, ideas.length)) return j;
  const text = secs.map((x, i) => `## Section ${i + 1}: ${x.title}\n${F().chapterText({ id: "x", title: "", blocks: x.blocks } as never)}`).join("\n\n").slice(0, 60_000);
  const made = await Promise.all(ideas.map(async (idea): Promise<[number, unknown] | null> => {
    const talk: Content[] = [{ role: "user", parts: [{ text: `<chapter>\n${text}\n</chapter>\n\nWrite one demo block for this chapter: ${idea}\nIt starts showing something worth looking at, reacts at once, has a canvas or drawing when the idea has a shape or moves, and says in a sentence what just happened and why. Every button and slider works from end to end.\nAnswer with one JSON object: { "section": number of the section it belongs to, "blocks": [the demo block, with "type": "demo", "title", "html" and "js"] }.` }] }];
    for (let n = 0; n < 2; n++) {
      const r = await streamAI({ system: PROMPTS.edit, contents: talk, maxTokens: ROOM.edit, temperature: 0.4, geminiModel: FULL, also: ALSO, json: true, use: n ? undefined : { ...use, t: Date.now(), action: "demo", user: null, fails: [] } }); if (!r.ok) return null;
      const t = await read(r); let bad: string[];
      try { const x = bare("edit", parse(t)); bad = faults("edit", x, {}); if (!bad.length && demosIn(x.blocks)) return [Math.max(1, Math.min(secs.length, Number(x.section) || 1)), (x.blocks as Json[]).filter((y) => y.type === "demo")[0]]; if (!bad.length) bad = ["there is no demo block in it"]; } catch { bad = ["It isn't one complete JSON value."]; }
      talk.push({ role: "model", parts: [{ text: t.slice(0, 60_000) }] }, { role: "user", parts: [{ text: `This doesn't work yet:\n- ${bad.slice(0, 10).join("\n- ")}\nAnswer again with the whole JSON, with this put right.` }] });
    }
    return null;
  }));
  for (const m of made) if (m?.[1]) { const B = secs[m[0] - 1].blocks as Json[], at = B.length && B[B.length - 1]?.type === "refs" ? B.length - 1 : B.length; B.splice(at, 0, m[1] as Json); }
  return j;
}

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
      const r = await streamAI({ system: PROMPTS[step], contents: talk, maxTokens: ROOM[step], temperature: step === "edit" ? 0.3 : 0.6, geminiModel: step === "chapter" || step === "edit" ? FULL : LITE, also: step === "chapter" || step === "edit" ? ALSO : [], json: true, ...(n ? {} : { use }) });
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
