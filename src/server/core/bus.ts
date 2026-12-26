/* What just changed, told to every page that is listening (src/app/api/live). In memory: there is one server.
   Rooms:  u:<user id>              everything of one account: keys that were saved, files, an agent at work
           n:<user id>:<note id>    one note: what the people on its link get to hear
           s:<share id>             a shared project: who is in it, and that something about it changed */
type Fn = (msg: Msg) => void;
export type Msg = { t: string; [k: string]: unknown };
export type Person = { c: string; name: string; color: string; guest: boolean; user: string | null; at: number[] | null; seen: number };

const store = globalThis as unknown as { hubBus?: Map<string, Set<Fn>>; hubRooms?: Map<string, Map<string, Person>> };
const subs = (store.hubBus ??= new Map<string, Set<Fn>>());
const rooms = (store.hubRooms ??= new Map<string, Map<string, Person>>());

export function subscribe(room: string, fn: Fn): () => void {
  const set = subs.get(room) ?? new Set<Fn>();
  set.add(fn); subs.set(room, set);
  return () => { set.delete(fn); if (!set.size && subs.get(room) === set) subs.delete(room); };
}
export function publish(room: string, msg: Msg): void { for (const fn of [...(subs.get(room) ?? [])]) { try { fn(msg); } catch { /* that page has gone */ } } }

export const noteRoom = (user: string, note: string): string => `n:${user}:${note}`;
/** Keys of an account were saved: by is the page that did it, so it doesn't fetch its own change. */
export function saved(user: string, keys: string[], by = "", agent = ""): void {
  if (!keys.length) return;
  publish(`u:${user}`, { t: "keys", keys: keys.slice(0, 200), by, agent: agent || undefined });
  for (const k of keys) if (k.startsWith("hub-note-")) publish(noteRoom(user, k.slice(9)), { t: "note", by });
}

/* ---------- who has a shared note open ---------- */
const AWAY = 45_000, COLORS = ["#e03131", "#1c7ed6", "#2f9e44", "#e8590c", "#7048e8", "#c2255c", "#0c8599", "#a07000"];
export function people(room: string): Person[] {
  const r = rooms.get(room); if (!r) return [];
  const now = Date.now();
  for (const [k, p] of r) if (now - p.seen > AWAY) r.delete(k);
  if (!r.size) rooms.delete(room);
  return [...r.values()];
}
export function here(room: string, p: Omit<Person, "color" | "seen">): void {
  const r = rooms.get(room) ?? new Map<string, Person>(), old = r.get(p.c);
  if (!old && r.size >= 30) return;
  const used = new Set([...r.values()].map((x) => x.color));
  r.set(p.c, { ...p, color: old?.color ?? COLORS.find((c) => !used.has(c)) ?? COLORS[r.size % COLORS.length], seen: Date.now() });
  rooms.set(room, r); tell(room);
}
export function left(c: string): void { leftProject(c); for (const [k, r] of rooms) if (r.delete(c)) { if (!r.size) rooms.delete(k); tell(k); } }
function tell(room: string): void {
  const [, user, note] = room.split(":"), list = people(room).map(({ c, name, color, guest, at }) => ({ c, name, color, guest, at }));
  publish(room, { t: "who", list }); publish(`u:${user}`, { t: "who", note, list });
}

/* ---------- who has a shared project open, on which note, and if they are writing ---------- */
export type Visitor = { c: string; name: string; picture: string; color: string; user: string | null; item: string; does: string; seen: number };
const inside = ((globalThis as unknown as { hubInside?: Map<string, Map<string, Visitor>> }).hubInside ??= new Map<string, Map<string, Visitor>>());
/** The people in a project: someone with two windows open is there once, where they were last. */
export function visitors(share: string): Visitor[] {
  const r = inside.get(share); if (!r) return [];
  const now = Date.now(), one = new Map<string, Visitor>();
  for (const [k, p] of r) if (now - p.seen > AWAY) r.delete(k);
  if (!r.size) inside.delete(share);
  for (const p of r.values()) { const k = p.user ?? p.c, was = one.get(k); if (!was || was.seen < p.seen) one.set(k, was ? { ...p, color: was.color } : p); }
  return [...one.values()];
}
/** true when they weren't there a moment ago, or went to something else. */
export function visit(share: string, owner: string, p: Omit<Visitor, "color" | "seen">): boolean {
  const r = inside.get(share) ?? new Map<string, Visitor>(), old = r.get(p.c), all = [...r.values()]; if (!old && r.size >= 60) return false;
  const used = new Set(all.map((x) => x.color)), mine = all.find((x) => p.user && x.user === p.user);
  r.set(p.c, { ...p, color: old?.color ?? mine?.color ?? COLORS.find((c) => !used.has(c)) ?? COLORS[r.size % COLORS.length], seen: Date.now() }); inside.set(share, r);
  if (!old || old.item !== p.item || old.does !== p.does) publish(`s:${share}`, { t: "here", owner });
  return !old || old.item !== p.item;
}
function leftProject(c: string): void { for (const [k, r] of inside) if (r.delete(c)) { if (!r.size) inside.delete(k); publish(`s:${k}`, { t: "here" }); } }
