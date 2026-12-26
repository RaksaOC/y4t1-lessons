/* A shared project: what is in it for someone, who is in it, and what they did. (Who gets in: share.ts.) */
import { getDb } from "@/server/core/db";
import { publish, visitors } from "@/server/core/bus";
import { folders } from "@/server/notes/notes";
import { type Can, type Reach, type Row, rulesOf, under, wayUp } from "@/server/notes/share";

export type Item = { id: string; kind: string; n: string; parent: string; can: Can; c?: string; type?: string; t: number };
type N = { id: string; n: string | null; folder: string | null; kind: string | null; t: number | null };
const nameOf = (user: string): { n: string; c: string } => { try { const h = JSON.parse((getDb().prepare("SELECT value FROM kv WHERE user_id = ? AND key = 'hub-project-home'").get(user) as { value: string }).value); return { n: String(h.n || "My notes"), c: String(h.c || "") }; } catch { return { n: "My notes", c: "" }; } };

/** What a shared note or project is called. */
export function titleOf(s: Row): string {
  if (s.kind === "note") { const r = getDb().prepare("SELECT json_extract(value, '$.title') AS n FROM kv WHERE user_id = ? AND key = ? AND value IS NOT NULL").get(s.user_id, `hub-note-${s.note_id}`) as { n: string | null } | undefined; return String(r?.n ?? "").trim() || "Untitled"; }
  return s.note_id === "home" ? nameOf(s.user_id).n : (folders(s.user_id).find((f) => f.id === s.note_id)?.n ?? "Project");
}
/** Everything in it that this person may see. A folder that is hidden still shows when something inside it isn't. */
export function treeOf(r: Pick<Reach, "s" | "can">): { title: string; color: string; items: Item[] } {
  const { s } = r, F = folders(s.user_id), rules = rulesOf(s.id), root = s.note_id, up = new Map(F.map((f) => [f.id, wayUp(F, f.id)])), way = (f: string) => up.get(f) ?? ["home"];
  const here = (f: string) => { const w = way(f); return w[w.length - 1] === root; }, at = (f: string) => (f === root || !up.has(f) ? "" : f), can = (id: string, f: string) => under(rules, r.can, [id, ...way(f)]);
  const inn: Item[] = (getDb().prepare("SELECT SUBSTR(key, 10) AS id, json_extract(value, '$.title') AS n, json_extract(value, '$.folder') AS folder, json_extract(value, '$.kind') AS kind, json_extract(value, '$.updated') AS t FROM kv WHERE user_id = ? AND key >= 'hub-note-' AND key < 'hub-note.' AND value IS NOT NULL AND COALESCE(json_extract(value, '$.trashed'), 0) = 0").all(s.user_id) as N[])
    .filter((n) => here(n.folder ?? "")).map((n) => ({ id: n.id, kind: n.kind || "note", n: (n.n ?? "").trim() || "Untitled", parent: at(n.folder ?? ""), can: can(n.id, n.folder ?? ""), t: n.t ?? 0 }));
  for (const f of getDb().prepare("SELECT id, name AS n, folder, type, updated AS t FROM user_files WHERE user_id = ? AND gone = 0 AND trashed = 0 AND att = 0").all(s.user_id) as (N & { type: string })[])
    if (here(f.folder ?? "")) inn.push({ id: f.id, kind: "file", n: f.n ?? "File", parent: at(f.folder ?? ""), can: Math.min(1, can(f.id, f.folder ?? "")) as Can, type: f.type, t: f.t ?? 0 });
  const items = inn.filter((x) => x.can), keep = new Set(items.flatMap((x) => (x.parent ? way(x.parent) : [])));
  for (const f of F) if (f.id !== root && here(f.id)) { const c = can(f.id, f.id); if (c || keep.has(f.id)) items.push({ id: f.id, kind: "folder", n: f.n, parent: at(f.parent), can: c, c: String((f as { c?: string }).c ?? ""), t: 0 }); }
  const own = s.note_id === "home" ? nameOf(s.user_id) : F.find((f) => f.id === root) as { n: string; c?: string } | undefined;
  return { title: own?.n ?? "Project", color: own?.c ?? "", items };
}
export const projectShares = (user: string): Row[] => getDb().prepare("SELECT id, user_id, note_id, edit, open, kind, agents FROM shares WHERE user_id = ? AND kind = 'project'").all(user) as Row[];

/* ---------- who is here ---------- */
/** The others in the project, as someone gets to see them: on a link that is open to anyone, strangers aren't told about each other. sees: the items they can open. */
export function others(s: Row, me: string | null, c: string, sees: Set<string> | null) {
  return visitors(s.id).filter((p) => p.c !== c && !(me && p.user === me)).map((p) => ({ name: p.name, picture: p.picture, color: p.color, item: !sees || sees.has(p.item) ? p.item : "", does: p.does }));
}

/* ---------- what they did ---------- */
const AGAIN = 15 * 60_000, KEEP = 200;
/** The same thing again within a quarter of an hour stays one line. */
export function did(share: string, user: string | null, name: string, what: string, item: string): void {
  const db = getDb(), now = Date.now(), was = db.prepare("SELECT id FROM share_log WHERE share_id = ? AND what = ? AND item = ? AND name = ? AND user_id IS ? AND t > ? ORDER BY t DESC LIMIT 1").get(share, what, item, name, user, now - AGAIN) as { id: number } | undefined;
  if (was) db.prepare("UPDATE share_log SET t = ? WHERE id = ?").run(now, was.id);
  else { db.prepare("INSERT INTO share_log (share_id, t, user_id, name, what, item) VALUES (?, ?, ?, ?, ?, ?)").run(share, now, user, name, what, item); db.prepare("DELETE FROM share_log WHERE share_id = ? AND id NOT IN (SELECT id FROM share_log WHERE share_id = ? ORDER BY t DESC LIMIT ?)").run(share, share, KEEP); }
}
export function logOf(s: Row, sees: Map<string, string>) {
  return (getDb().prepare("SELECT l.t, l.name, l.what, l.item, u.picture FROM share_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.share_id = ? ORDER BY l.t DESC LIMIT ?").all(s.id, KEEP) as { t: number; name: string; what: string; item: string; picture: string | null }[])
    .filter((l) => !l.item || sees.has(l.item)).slice(0, 80).map((l) => ({ ...l, title: sees.get(l.item) ?? "" }));
}
/** The owner saved notes of their own: that belongs in the log of the project they are in. */
export function ownerSaved(user: { id: string; name: string }, keys: string[]): void {
  const ids = keys.filter((k) => k.startsWith("hub-note-")).map((k) => k.slice(9)); if (!ids.length || ids.length > 5) return; const S = projectShares(user.id); if (!S.length) return;
  const F = folders(user.id), q = getDb().prepare("SELECT json_extract(value, '$.folder') AS f FROM kv WHERE user_id = ? AND key = ? AND value IS NOT NULL");
  for (const id of ids) { const n = q.get(user.id, `hub-note-${id}`) as { f: string | null } | undefined; if (!n) continue; const w = wayUp(F, n.f ?? ""), s = S.find((x) => x.note_id === w[w.length - 1]); if (s) did(s.id, user.id, user.name, "edited", id); }
}
/** Something about who sees what changed: the open pages look again. */
export const changed = (s: string): void => publish(`s:${s}`, { t: "link" });
