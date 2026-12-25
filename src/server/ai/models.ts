/* Which AI models are used, all in one place. llm.ts tries Gemini first, then Groq, then OpenRouter. */

/** Gemini: quick and cheap, for everything but writing lessons. */
export const QUICK = "gemini-3.5-flash-lite";
/** Gemini: writes lesson chapters and their demos. LESSON_MODEL on the server changes it. WRITER_ALSO come next when it can't. */
export const WRITER = process.env.LESSON_MODEL || "gemini-3.6-flash", WRITER_ALSO = ["gemini-3.8-flash", QUICK];
/** Groq: text, and speech to text. */
export const GROQ_TEXT = "openai/gpt-oss-20b", GROQ_STT = "whisper-large-v3-turbo";
/** OpenRouter: only free ones, the account has no credit. */
export const OPENROUTER_MODELS = ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "openrouter/free"];
