/* One way to ask the AI. Tries Gemini, then Groq, then OpenRouter, moving on whenever one fails
   (quota used up, rate limited, too long for it, down). Every answer streams back in Gemini's
   server-sent-event shape, so the pages read them all the same way.
   - Groq: its cheapest models, gpt-oss-20b for text and Whisper Turbo to turn a spoken question into text.
   - OpenRouter: free models only (the account has no credit): Gemma first, then whatever free model is up.
   Users never see which one answered: every stream is rebuilt to plain text events, errors are our own
   words, and the assistant doesn't name a model or company. */

import { aiDone, type AiUse } from "@/server/ai/usage";

export type Part = { text?: string; inlineData?: { mimeType: string; data: string } };
export type Content = { role: "user" | "model"; parts: Part[] };
type Opts = { system: string; contents: Content[]; maxTokens: number; temperature: number; geminiModel: string; use?: AiUse; also?: string[]; json?: boolean };
type Msg = { role: string; content: string };
type Rich = { role: string; content: string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[] };

const GROQ = "https://api.groq.com/openai/v1";
const GROQ_TEXT = "openai/gpt-oss-20b";
const GROQ_STT = "whisper-large-v3-turbo";
const OPENROUTER = "https://openrouter.ai/api/v1";
const OPENROUTER_MODELS = ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "openrouter/free"];
const REASONING_ROOM = 1024; // gpt-oss thinks first, and those tokens count against the limit
const OR_REASONING_ROOM = 2048; // some free models think too
/* Groq refuses a request whose prompt plus answer allowance passes the key's tokens-per-minute limit
   (8,000 on the free plan). Raise GROQ_TPM on the server if the key moves to a paid tier. */
const TPM = () => Number(process.env.GROQ_TPM) || 8000;
const tokens = (chars: number) => Math.ceil(chars / 3.2); // on the safe side for English and HTML
const MIN_ANSWER = 1200;

const IDENTITY = "If asked what AI or model you are, say you are the Spacebar assistant. Never name an AI model, company or service.";
const MSG = {
  busy: "The AI is busy right now. Try again in a minute.",
  long: "This is too long for the AI right now. Select a smaller part and try again.",
  down: "The AI couldn't answer right now. Try again in a minute.",
};
const errJson = (message: string, status: number) =>
  Response.json({ error: { message } }, { status, headers: { "cache-control": "no-store" } });

export const aiReady = () => !!(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY);

export async function streamAI(o: Opts): Promise<Response> {
  const gem = process.env.GEMINI_API_KEY, grq = process.env.GROQ_API_KEY, opr = process.env.OPENROUTER_API_KEY;
  if (!gem && !grq && !opr) return errJson("AI isn't set up on this server.", 503);
  o = { ...o, system: o.system ? `${o.system}\n\n${IDENTITY}` : IDENTITY };

  // the backups take text only: a spoken question is turned into text once, the first time one needs it
  let asText: Promise<Msg[]> | null = null;
  const messages = () => (asText ??= toMessages(o, grq)).then((m) => m.map((x) => ({ ...x })));

  const images = o.contents.flatMap((c) => c.parts).filter((p) => p.inlineData?.mimeType.startsWith("image/")).map((p) => p.inlineData!);

  const steps: (() => Promise<Response>)[] = [], tried: string[] = [];
  if (gem) { tried.push("Gemini"); steps.push(() => gemini(o, gem)); for (const m of o.also ?? []) { tried.push("Gemini"); steps.push(() => gemini({ ...o, geminiModel: m }, gem)); } }
  if (grq && !images.length) { tried.push("Groq"); steps.push(async () => groq(o, await messages(), grq)); } // its text model can't see pictures
  if (opr) { tried.push("OpenRouter"); steps.push(async () => openrouter(o, await messages(), opr, images)); }

  let last: Response = errJson(MSG.down, 502);
  for (const [i, step] of steps.entries()) {
    let r: Response;
    try { r = await step(); } catch { r = errJson(MSG.down, 502); }
    if (r.ok) return r; // relay() writes it down when the answer ends
    o.use?.fails.push(`${tried[i]} ${r.headers.get("x-was") ?? r.status}`); r.headers.delete("x-was");
    last = r;
  }
  aiDone(o.use, { status: 0 });
  return last;
}

/* ------------------------------------------------------------------ Gemini */
async function gemini(o: Opts, key: string): Promise<Response> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${o.geminiModel}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
      contents: o.contents,
      generationConfig: { maxOutputTokens: o.maxTokens, temperature: o.temperature, ...(o.json ? { responseMimeType: "application/json" } : {}) },
    }),
    ...(o.json ? { signal: AbortSignal.timeout(200_000) } : {}), // a long answer may take a minute or two; one that hangs doesn't come
  });
  return r.ok && r.body ? relay(r.body, geminiText, o, "Gemini", o.geminiModel) : failure(r, "Gemini");
}

/* ------------------------------------------------------------------ text for the backups */
async function transcribe(b64: string, key: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([Buffer.from(b64, "base64")], { type: "audio/wav" }), "question.wav");
  form.append("model", GROQ_STT);
  form.append("response_format", "json");
  const r = await fetch(`${GROQ}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: form });
  if (!r.ok) return "";
  const j = (await r.json()) as { text?: string };
  return (j.text ?? "").trim();
}

/* A part of a voice note as text. Khmer goes to the model that hears it best; everything else to the cheap one first.
   null: nobody could do it. "": nothing was said. */
export async function speechToText(audio: Uint8Array<ArrayBuffer>, mime: string, lang: string, before: string, use?: AiUse): Promise<string | null> {
  const gem = process.env.GEMINI_API_KEY, grq = process.env.GROQ_API_KEY;
  const whisper = async (): Promise<string | null> => {
    if (!grq) return null;
    const form = new FormData(), ext = /mp4|m4a|aac/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : /wav/.test(mime) ? "wav" : "webm";
    form.append("file", new Blob([audio], { type: mime }), `part.${ext}`);
    form.append("model", GROQ_STT); form.append("response_format", "json"); form.append("temperature", "0");
    if (lang === "English") form.append("language", "en"); if (lang === "Khmer") form.append("language", "km");
    if (before) form.append("prompt", before.slice(-400));
    const r = await fetch(`${GROQ}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${grq}` }, body: form });
    if (!r.ok) { await failure(r, "Groq speech"); return null; }
    const heard = (((await r.json()) as { text?: string }).text ?? "").trim();
    // out of silence it makes up one of these
    return /^(thank you( very much| so much| for watching)?|thanks for watching|bye|you|please subscribe)?[\s.!]*$/i.test(heard) ? "" : heard;
  };
  const gemini = async (): Promise<string | null> => {
    if (!gem) return null;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": gem },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `Write down exactly what is said in the recording${lang === "Auto" ? ", in the language spoken" : `. It is probably in ${lang}, but write any other language as it is spoken`}. Only the words, with punctuation: no timestamps, no notes, no translation. If nobody speaks, answer with [silence].` }] },
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: mime, data: Buffer.from(audio).toString("base64") } }] }],
        generationConfig: { maxOutputTokens: 4096, temperature: 0 },
      }),
    });
    if (!r.ok) { await failure(r, "Gemini speech"); return null; }
    return geminiText((await r.json()) as Chunk).replace(/\[silence\]/gi, "").trim();
  };
  for (const step of lang === "Khmer" ? [gemini, whisper] : [whisper, gemini]) {
    const t = await step().catch(() => null), who = step === whisper ? "Groq" : "Gemini";
    if (t !== null) { aiDone(use, { status: 1, provider: who, model: step === whisper ? GROQ_STT : "gemini-3.5-flash-lite", tout: tokens(t.length) }); return t; }
    if (step === whisper ? grq : gem) use?.fails.push(who);
  }
  aiDone(use, { status: 0 });
  return null;
}

async function toMessages(o: Opts, groqKey?: string): Promise<Msg[]> {
  const out: Msg[] = o.system ? [{ role: "system", content: o.system }] : [];
  for (const c of o.contents) {
    const bits: string[] = [];
    for (const p of c.parts) {
      if (typeof p.text === "string") bits.push(p.text);
      else if (p.inlineData?.mimeType === "audio/wav") {
        const said = groqKey ? await transcribe(p.inlineData.data, groqKey).catch(() => "") : "";
        bits.push(said ? `(Spoken question, transcribed:) ${said}` : "(A spoken question that couldn't be heard: ask them to type it.)");
      }
    }
    if (bits.length) out.push({ role: c.role === "model" ? "assistant" : "user", content: bits.join("\n") });
  }
  return out;
}

/* A long "PAGE NOTES:" part (Ask first sends the whole lesson) is cut down to the text around
   the paragraph marked >>>, so the instructions and the part that matters always fit. */
function fitSystem(system: string, keepChars: number): string {
  const at = system.indexOf("PAGE NOTES:");
  if (at < 0 || system.length <= keepChars) return system;
  const head = system.slice(0, at + 12), notes = system.slice(at + 12);
  const room = Math.max(2000, keepChars - head.length);
  if (notes.length <= room) return system;
  const mark = Math.max(0, notes.indexOf(">>>"));
  const from = Math.max(0, Math.min(notes.length - room, mark - Math.floor(room * 0.6)));
  return head + (from > 0 ? "[…earlier sections left out…]\n" : "") + notes.slice(from, from + room) + (from + room < notes.length ? "\n[…later sections left out…]" : "");
}

/* ------------------------------------------------------------------ Groq */
async function groq(o: Opts, messages: Msg[], key: string): Promise<Response> {
  // fit the key's per-minute token limit
  const budget = Math.floor(TPM() * 0.95);
  let want = o.maxTokens + REASONING_ROOM;
  const chars = () => messages.reduce((n, m) => n + m.content.length, 0);
  if (tokens(chars()) + want > budget && messages[0]?.role === "system") {
    const other = chars() - messages[0].content.length;
    messages[0].content = fitSystem(messages[0].content, Math.max(0, (budget - want - tokens(other)) * 3.2));
  }
  want = Math.min(want, budget - tokens(chars()));
  if (want < Math.min(MIN_ANSWER, o.maxTokens + REASONING_ROOM)) return errJson(MSG.long, 413);

  const r = await fetch(`${GROQ}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: GROQ_TEXT, messages, stream: true, temperature: o.temperature,
      max_completion_tokens: want, reasoning_effort: "low", include_reasoning: false,
    }),
  });
  return r.ok && r.body ? relay(r.body, openaiText, o, "Groq", GROQ_TEXT) : failure(r, "Groq");
}

/* ------------------------------------------------------------------ OpenRouter */
async function openrouter(o: Opts, plain: Msg[], key: string, images: { mimeType: string; data: string }[] = []): Promise<Response> {
  const messages: Rich[] = plain;
  const last = messages[messages.length - 1];
  if (images.length && last) last.content = [{ type: "text", text: String(last.content) }, ...images.map((i) => ({ type: "image_url" as const, image_url: { url: `data:${i.mimeType};base64,${i.data}` } }))];
  const r = await fetch(`${OPENROUTER}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}`, "x-title": "Spacebar" },
    body: JSON.stringify({
      models: OPENROUTER_MODELS, messages, stream: true, temperature: o.temperature,
      max_tokens: o.maxTokens + OR_REASONING_ROOM, reasoning: { effort: "low", exclude: true },
    }),
  });
  return r.ok && r.body ? relay(r.body, openaiText, o, "OpenRouter", OPENROUTER_MODELS[0]) : failure(r, "OpenRouter");
}

/* ------------------------------------------------------------------ shared */
/* the provider's own message stays in the server log; the user gets one of ours */
async function failure(r: Response, who: string): Promise<Response> {
  let detail = "";
  try { detail = (await r.text()).slice(0, 300); } catch { /* no body */ }
  console.warn(`[ai] ${who} failed: ${r.status} ${detail.replace(/\s+/g, " ")}`);
  const out = r.status === 413 ? errJson(MSG.long, 413) : r.status === 429 ? errJson(MSG.busy, 429) : errJson(MSG.down, 502);
  out.headers.set("x-was", String(r.status)); // for our own log; taken off before anything is sent
  return out;
}

type Chunk = { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]; choices?: { delta?: { content?: string } }[];
  model?: string; modelVersion?: string; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  usage?: Usage | null; x_groq?: { usage?: Usage } };
type Usage = { prompt_tokens?: number; completion_tokens?: number };
const geminiText = (j: Chunk) => (j.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
const openaiText = (j: Chunk) => j.choices?.[0]?.delta?.content ?? "";

/* Any provider's stream in, the same bare events out: data: {"candidates":[{"content":{"parts":[{"text":…}]}}]}
   (the shape the pages already read), with no model name, ids or token counts. Those go in our own log. */
function relay(body: ReadableStream<Uint8Array>, textOf: (j: Chunk) => string, o: Opts, provider: string, model: string): Response {
  let tin = 0, tout = 0, chars = 0, ended = false;
  const count = (j: Chunk) => {
    const g = j.usageMetadata, u = j.usage ?? j.x_groq?.usage;
    if (g) { tin = g.promptTokenCount ?? tin; tout = (g.candidatesTokenCount ?? 0) + (g.thoughtsTokenCount ?? 0) || tout; }
    if (u) { tin = u.prompt_tokens ?? tin; tout = u.completion_tokens ?? tout; }
    model = j.modelVersion ?? j.model ?? model;
  };
  const end = (status: 0 | 1 | 2) => {
    if (ended) return; ended = true;
    // a provider that didn't say (or an answer stopped half way) is counted by length
    const asked = o.system.length + o.contents.reduce((n, c) => n + c.parts.reduce((m, p) => m + (p.text?.length ?? 0), 0), 0);
    aiDone(o.use, { status, provider, model, tin: tin || tokens(asked), tout: tout || tokens(chars) });
  };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const reader = body.getReader();
  let buf = "";
  const out = new ReadableStream<Uint8Array>({
    /* keep reading until there is text to pass on: a pull that enqueues nothing is never called again */
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read().catch((e) => { end(0); throw e; });
        if (done && !buf) { end(chars ? 1 : 0); ctrl.close(); return; }
        buf += done ? "" : dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = done ? "" : lines.pop() ?? ""; // at the end, the last line counts even without a line break
        let sent = false;
        for (const line of lines) {
          if (!line.startsWith("data:")) continue; // also skips keep-alive comments
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const j = JSON.parse(data) as Chunk, t = textOf(j).replace(/[\u2010\u2011]/g, "-");
            count(j); chars += t.length;
            if (t) { ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`)); sent = true; }
          } catch { /* skip a broken line */ }
        }
        if (sent) return;
      }
    },
    cancel() { end(2); reader.cancel().catch(() => {}); },
  });
  return new Response(out, { status: 200, headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
}
