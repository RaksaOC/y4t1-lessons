/* What a new account starts with: a project called "<name> First Project", full of examples of everything a project can hold (first/).
   Called once, when the account is made (src/server/auth). If anything here fails, the account is simply empty: signing up never depends on it.
   hub-welcome tells the home page to show its short tour (public/features/projects/welcome.js), which takes the key away again. */
import { putLesson, type Lesson } from "@/server/lessons/lesson";
import canvases from "@/server/notes/first/canvases.json";
import slides from "@/server/notes/first/deck.json";
import lesson from "@/server/notes/first/lesson.json";
import { FOLDERS, NOTES } from "@/server/notes/first/notes";
import { fromMarkdown } from "@/server/notes/note-md";
import { type Folder, newId, type Note, put } from "@/server/notes/notes";

const MINUTE = 60_000;

export function firstProject(user: string, name: string): void {
  try {
    const now = Date.now(), who = name.trim().split(/\s+/)[0].slice(0, 40), project = newId();
    const folders: (Folder & { c?: string; t?: number })[] = [{ id: project, n: who ? `${who} First Project` : "First Project", parent: "", p: 1, c: "#ffc24a", t: now }, ...FOLDERS.map((n) => ({ id: newId(), n, parent: project }))];
    const at = (n: string): string => folders.find((f, i) => i && f.n === n)?.id ?? project;
    const items: Record<string, unknown> = { "hub-notes-folders": folders };
    let k = 0; // the first one listed was edited last, so it is on top
    const add = (title: string, folder: string, html: string, more: Partial<Note> = {}): string => {
      const t = now - k++ * MINUTE, n: Note = { id: newId(), title, html, subject: "", folder: at(folder), tags: [], pinned: false, created: t, updated: t, trashed: 0, ...more };
      items[`hub-note-${n.id}`] = n; return n.id;
    };
    const notes = NOTES.map((n) => add(n.title, n.in, fromMarkdown(n.md), { tags: n.tags ?? [], pinned: !!n.pinned }));
    for (const c of canvases) { const b = newId(); add(c.title, "Drawings", `<div class="emb" data-kind="board" data-board="${b}"></div>`, { kind: "canvas", boards: { [b]: c.board } }); }
    items[`hub-deck-${add(slides.title, "Talks", slides.html, { kind: "deck" })}`] = slides.deck;
    items["hub-welcome"] = { project, note: notes[0] };
    if (put(user, items)) putLesson(user, newId(), lesson as unknown as Lesson, { note: { folder: at("Lessons"), created: now - k * MINUTE } });
  } catch (e) { console.error("first project:", e instanceof Error ? e.message : e); }
}
