/* What the agents' tools have in common (mcp.ts, task-tools.ts): reading what was sent, and place(): which note is meant and what may be done with it.
   An agent acts for the person who connected it. It gets into their own notes, and into what others share with them when the owner of that
   lets agents in (shares.agents); there it can do what the person can (reach() in src/server/notes/share.ts), never more. */
import { publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import type { Agent } from "@/server/auth/oauth";
import type { User } from "@/server/auth/auth";
import { rowOf } from "@/server/files/user-files";
import { cleanHtml } from "@/server/notes/note-html";
import { getNote, history, newId, type Note, putNote } from "@/server/notes/notes";
import { did } from "@/server/notes/project";
import { MAX_PIC, onlyShown, PIC_TYPES, type Reach, reachAs, readNote, storePic, used } from "@/server/notes/share";
import { called, keyOf, type Who } from "@/server/tasks/tasks";

export type Args = Record<string, unknown>;
export type Tool = { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint: false }; run: (a: Args, me: Agent, base: string) => string | Promise<string> };
/** Something the agent got wrong and can put right: it reads the message. */
export class Oops extends Error {}
export const no = (m: string): never => { throw new Oops(m); };

/* ---------- reading what was sent ---------- */
export const str = (a: Args, k: string, max = 400): string | undefined => { const v = a[k]; if (v === undefined || v === null) return undefined; if (typeof v !== "string") return no(`${k} must be text.`); return v.length > max ? no(`${k} is too long (at most ${max} characters).`) : v; };
export const need = (a: Args, k: string, max?: number): string => str(a, k, max) || no(`${k} is missing.`);
export const int = (a: Args, k: string): number | undefined => { const v = a[k]; return v === undefined || v === null ? undefined : Number.isInteger(v) ? (v as number) : no(`${k} must be a whole number.`); };
export const bool = (a: Args, k: string): boolean | undefined => { const v = a[k]; return v === undefined || v === null ? undefined : typeof v === "boolean" ? v : no(`${k} must be true or false.`); };
export const title = (s: string): string => s.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 300);
export const day = (t: number): string => new Date(t).toISOString().slice(0, 16).replace("T", " ");
export const FULL = "There is no room left in this account, or the note is over 2 MB.";

/* ---------- saying what a tool takes ---------- */
export const T = (type: string, description: string, more: object = {}): object => ({ type, description, ...more });
export const S = (properties: Record<string, object>, required: string[] = []): object => ({ type: "object", properties, required, additionalProperties: false });
export const R = { readOnlyHint: true, openWorldHint: false } as const, W = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const, D = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const;
export const ID = T("string", "Note id. For something shared by someone else: its id from list_shared, or its link");

/* ---------- which note ---------- */
export const says = (me: Agent, does: string, id = "", made = ""): void => publish(`u:${me.user_id}`, { t: "agent", name: me.name, does, note: id, made: made || undefined });
export const personOf = (me: Agent): User => getDb().prepare("SELECT id, email, name, picture FROM users WHERE id = ?").get(me.user_id) as User;
/** user: whose note it is; from: how the person got to it, when it isn't theirs; who: who a change is by. */
export type Place = { user: string; id: string; note: Note; rev: number; edit: boolean; who: Who & { user: string }; from?: Reach };
const LINK = /\/s\/([A-Za-z0-9_-]{16,40})(?:\?[^#]*)?(?:#([a-z0-9]{4,40}))?$/i;
/** Something shared, by its id or its link, for the person of this agent. */
export function reached(me: Agent, s: string): Reach {
  const m = LINK.exec(s.trim()), r = reachAs(personOf(me), m ? m[1] + (m[2] ? `.${m[2]}` : "") : s.trim());
  if (!r?.can) return no(`There is nothing with the id ${s.slice(0, 80)} that this person can open. Use list_notes, or list_shared for what others share.`);
  return r.own || r.s.agents ? r : no("This is shared with the person, but its owner hasn't let agents use it. The owner can allow that where they share it.");
}
export function place(me: Agent, id: string): Place {
  const u = personOf(me), by = (owner: string) => ({ user: u.id, key: keyOf(owner, u.email), name: u.name || "Someone", via: me.name });
  const mine = (n: { note: Note; rev: number }): Place => ({ user: u.id, id: n.note.id, ...n, edit: true, who: by(u.id) }), own = getNote(u.id, id); if (own) return mine(own);
  const r = reached(me, id); if (!r.note_id) return no(r.own ? "This is a project of this person's own. Use list_notes." : "This is a whole project. Use list_shared with it as in, to see what is there.");
  const n = readNote(r.user_id, r.note_id) ?? no(r.s.kind === "note" ? "This note isn't there any more." : "This is a file. Agents can't open files that someone else shares.");
  return r.own ? mine(n) : { user: r.user_id, id: r.note_id, ...n, edit: r.can === 2, who: by(r.user_id), from: r };
}
/** The same, to change it. */
export function toChange(me: Agent, id: string): Place { const p = place(me, id); if (!p.edit) no("This person can read this, but not change it."); if (p.note.trashed) no("This is in the trash. Restore it first with organize_notes."); return p; }
/** Tells the open pages, or the log of the shared project, that something was changed. */
export function wrote(me: Agent, p: Place, does: string): void { if (!p.from) says(me, does, p.id); else if (p.from.s.kind === "project") did(p.from.s.id, me.user_id, called(p.who), "edited", p.id); }

/* a picture of this person's in someone else's note: the share gets a copy of its own */
function givePics(me: Agent, p: Place, html: string): string {
  const old = new Set(used(p.note.html)), db = getDb();
  for (const id of used(html)) {
    if (old.has(id)) continue; const f = db.prepare("SELECT type, data FROM files WHERE id = ? AND user_id = ?").get(id, me.user_id) as { type: string; data: Uint8Array<ArrayBuffer> } | undefined;
    if (!f ? rowOf(me.user_id, id) : !PIC_TYPES.has(f.type) || f.data.length > MAX_PIC) no(`${id} can't go in a note that someone else shares: only png, jpg and webp pictures of up to ${MAX_PIC / 1e6} MB can.`); if (!f) continue;
    const name = newId(); if (!storePic(p.from!.s, name, f.type, f.data)) no("There is no room for more pictures in what this person shares."); html = html.replaceAll(`data-file="${id}"`, `data-file="${name}"`);
  }
  return html;
}
/** Saves a changed note. As it was, it goes into its version history. Returns the new version. */
export function save(me: Agent, p: Place, n: Note, does: string): number {
  const html = p.from ? onlyShown(p.from.s, p.note.html, givePics(me, p, cleanHtml(n.html))) : n.html;
  if (!putNote(p.user, { ...n, html }, "", p.from ? "" : me.name, history(p.user, p.note, 1))) no(FULL);
  wrote(me, p, does); return getNote(p.user, p.id)!.rev;
}
