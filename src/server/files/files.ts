/* What agents add to a workspace. Pictures go in the table files, where notes that are shared can show them (src/app/api/files hands them to the
   person's own devices); anything else goes with the person's own files (user-files.ts). */
import { randomBytes } from "node:crypto";
import { publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { newId } from "@/server/notes/notes";

export const MAX_FILE = 10_000_000, MAX_FILES = 120_000_000;
export const FILE_TYPE = /^[a-z]+\/[a-z0-9.+-]{1,80}$/i;
export type FileInfo = { id: string; name: string; type: string; folder: string };
type Ticket = FileInfo & { user: string; agent: string; until: number; lesson?: string };

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", pdf: "application/pdf", txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", mp4: "video/mp4", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
export const typeOf = (name: string): string => TYPES[/\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? ""] ?? "application/octet-stream";
export const fileName = (s: string): string => s.replace(/[\u0000-\u001f/\\<>:"|?*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);

export const isPic = (type: string): boolean => /^image\//.test(type);
/** Keeps a picture and tells the open pages. Answers with why not, when it can't. */
export function saveFile(user: string, f: FileInfo, data: Uint8Array, agent: string): FileInfo | string {
  if (!data.length) return "The file is empty.";
  if (data.length > MAX_FILE) return `A picture can be up to ${MAX_FILE / 1e6} MB.`;
  const db = getDb(), used = (db.prepare("SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE user_id = ?").get(user) as { n: number }).n;
  if (used + data.length > MAX_FILES) return `There is no room for more pictures from agents (${MAX_FILES / 1e6} MB). Delete some first.`;
  db.prepare("INSERT OR REPLACE INTO files (id, user_id, name, type, folder, size, created, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(f.id, user, f.name, f.type, f.folder, data.length, Date.now(), data);
  publish(`u:${user}`, { t: "files", agent, name: f.name });
  return f;
}

const store = globalThis as unknown as { hubTickets?: Map<string, Ticket> };
const tickets = (store.hubTickets ??= new Map<string, Ticket>());
export function newTicket(user: string, f: Omit<FileInfo, "id">, agent: string, lesson?: string): { ticket: string; id: string } {
  const now = Date.now(); for (const [k, t] of tickets) if (t.until < now) tickets.delete(k);
  if (tickets.size > 500) tickets.delete(tickets.keys().next().value!);
  const ticket = randomBytes(24).toString("base64url"), id = newId();
  tickets.set(ticket, { ...f, id, user, agent, lesson, until: now + 10 * 60_000 });
  return { ticket, id };
}
export function useTicket(k: string): Ticket | null { const t = tickets.get(k); if (!t) return null; tickets.delete(k); return t.until > Date.now() ? t : null; }
