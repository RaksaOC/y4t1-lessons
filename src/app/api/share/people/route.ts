import { randomBytes } from "node:crypto";
import { cleanEmail } from "@/server/auth/accounts";
import { appUrl, currentUser, type User } from "@/server/auth/auth";
import { send } from "@/server/auth/mail";
import { publish } from "@/server/core/bus";
import { getDb } from "@/server/core/db";
import { json, limit, originAllowed, take } from "@/server/core/guard";
import { folders } from "@/server/notes/notes";
import { changed, did, titleOf } from "@/server/notes/project";
import { NOTE, reach, readNote, roleOf, type Row, shareOf } from "@/server/notes/share";

/* Who a note or a project is shared with (public/features/share/share-dialog.js), and asking to be let in (share-ask.js).
   GET  ?item=<note or project>&kind=   how something of mine is shared: { id, open, edit, agents, people, asks, rules }; id is null while nobody else has it
   GET  ?ask=<id>       one request that is waiting for my answer        GET ?mine   what others shared with me by email
   POST { item, kind, do, … }   all but the last are for the owner, and answer with the same as the first GET
        link { open, edit }     anyone with the link gets in, or only the people who were invited
        invite { emails, edit } they get an email with the link           role { email, edit | null }   null takes them off
        see { of, can | null }  what everyone can do with a folder or a note of the project: 0 nothing, 1 read, 2 their own role; null: as the folder it is in
        agents { agents }       may the agents of these people use it too (src/server/agents/kit.ts)
        answer { ask, edit | null }   let someone in who asked, or not
   POST { do: "ask", id }       ask the owner of a link to be let in: they get an email and a word in Spacebar */
export const dynamic = "force-dynamic";
const MOST = 100;
/* names and titles end up in an email that comes from us: no addresses to click, no line breaks */
const plain = (s: string, n: number): string => s.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\b(https?:\/\/|www\.)\S*/gi, "").replace(/([a-z0-9-])\.([a-z]{2,})(?=[\s/]|$)/gi, "$1 $2").replace(/\s+/g, " ").trim().slice(0, n);
const titled = (s: Row) => `“${plain(titleOf(s), 80) || "Untitled"}”`, called = (u: User) => plain(u.name, 60) || u.email;
const urlOf = (req: Request, s: Row): string => `${appUrl(req)}/s/${s.id}`;

const find = (user: string, item: string): Row | undefined => getDb().prepare("SELECT id, user_id, note_id, edit, open, kind, agents FROM shares WHERE user_id = ? AND note_id = ?").get(user, item) as Row | undefined;
/** The share of something of mine; it starts with nobody in it. */
function make(user: string, item: string, kind: string): Row {
  getDb().prepare("INSERT INTO shares (id, user_id, note_id, created, open, kind) VALUES (?, ?, ?, ?, 0, ?) ON CONFLICT(user_id, note_id) DO NOTHING").run(randomBytes(16).toString("base64url"), user, item, Date.now(), kind);
  const s = find(user, item)!; publish(`u:${user}`, { t: "shared", share: s.id, kind }); return s;
}
type Person = { email: string; edit: number; name: string | null; picture: string | null };
function state(me: User, s: Row | undefined) {
  const own = { name: me.name, email: me.email, picture: me.picture }; if (!s) return { id: null, open: 0, edit: 0, agents: 0, people: [], asks: [], rules: {}, me: own };
  const db = getDb(), account = db.prepare("SELECT name, picture FROM users WHERE lower(email) = ? ORDER BY created LIMIT 1");
  /* whether an address has an account is only told once that person has come in */
  const came = db.prepare("SELECT 1 FROM share_log l JOIN users u ON u.id = l.user_id WHERE l.share_id = ? AND lower(u.email) = ? LIMIT 1");
  const people = (db.prepare("SELECT email, edit FROM share_people WHERE share_id = ? ORDER BY added").all(s.id) as Person[]).map((p) => ({ ...p, ...(came.get(s.id, p.email) ? (account.get(p.email) as object) : {}) }));
  return { id: s.id, open: s.open, edit: s.edit, agents: s.agents, people, asks: asksOf(s.id), rules: Object.fromEntries((db.prepare("SELECT item, can FROM share_rules WHERE share_id = ?").all(s.id) as { item: string; can: number }[]).map((r) => [r.item, r.can])), me: own };
}
const asksOf = (share: string) => getDb().prepare("SELECT a.id, u.name, u.email, u.picture FROM share_asks a JOIN users u ON u.id = a.user_id WHERE a.share_id = ? AND a.no = 0 ORDER BY a.created").all(share);
type Ask = { id: string; share_id: string; user_id: string; name: string; email: string; picture: string };
const askOf = (id: string): Ask | undefined => getDb().prepare("SELECT a.id, a.share_id, a.user_id, u.name, u.email, u.picture FROM share_asks a JOIN users u ON u.id = a.user_id WHERE a.id = ? AND a.no = 0").get(id) as Ask | undefined;

export function GET(req: Request): Response {
  const me = currentUser(req); if (!me) return json({ error: "signed out" }, 401);
  const slow = limit(req, "share-people", 240); if (slow) return slow;
  const q = new URL(req.url).searchParams;
  if (q.has("mine")) {
    const L = getDb().prepare("SELECT s.id, s.user_id, s.note_id, s.edit, s.open, s.kind, u.name AS owner, u.picture FROM share_people p JOIN shares s ON s.id = p.share_id JOIN users u ON u.id = s.user_id WHERE p.email = ? AND s.user_id <> ? ORDER BY p.added DESC LIMIT 100").all(me.email.toLowerCase(), me.id) as (Row & { owner: string; picture: string })[];
    return json({ shared: L.filter((s) => (s.kind === "note" ? readNote(s.user_id, s.note_id) : s.note_id === "home" || folders(s.user_id).some((f) => f.id === s.note_id && f.p))).map((s) => ({ id: s.id, kind: s.kind === "note" ? (readNote(s.user_id, s.note_id)!.note.kind ?? "note") : "project", title: titleOf(s), from: s.owner, picture: s.picture, can: roleOf(s, me), color: s.kind === "project" ? ((folders(s.user_id).find((f) => f.id === s.note_id) as { c?: string } | undefined)?.c ?? "") : "" })) });
  }
  if (q.has("ask")) {
    const a = askOf(q.get("ask")!), s = a && shareOf(a.share_id); if (!a || !s || s.user_id !== me.id) return json({ error: "gone" }, 404);
    return json({ ask: { id: a.id, name: a.name, email: a.email, picture: a.picture }, item: s.note_id, kind: s.kind, title: titleOf(s) });
  }
  return json(state(me, find(me.id, q.get("item") ?? "")));
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const me = currentUser(req); if (!me) return json({ error: "signed out" }, 401);
  const slow = limit(req, "share-set", 120); if (slow) return slow;
  let b: { do?: string; id?: string; item?: string; kind?: string; open?: boolean; agents?: boolean; edit?: boolean | null; emails?: unknown[]; email?: string; of?: string; can?: number | null; ask?: string };
  try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const db = getDb(), now = Date.now();

  if (b.do === "ask") {
    const r = reach(req, String(b.id ?? "").split(".")[0]); if (!r) return json({ error: "gone" }, 404); if (r.can) return json({ ok: true, in: true });
    if (take(`ask:${me.id}`, 10, 36e5)) return json({ error: "Too many requests. Try again later." }, 429);
    const id = randomBytes(12).toString("base64url"), fresh = db.prepare("INSERT INTO share_asks (id, share_id, user_id, created) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, user_id) DO NOTHING").run(id, r.s.id, me.id, now).changes;
    if (fresh) {
      const owner = db.prepare("SELECT email FROM users WHERE id = ?").get(r.user_id) as { email: string } | undefined, what = titled(r.s);
      publish(`u:${r.user_id}`, { t: "ask", id, name: called(me), title: titleOf(r.s), item: r.s.note_id, kind: r.s.kind });
      if (owner?.email && !take(`ask-mail:${r.user_id}`, 30, 864e5)) await send(req, { to: owner.email, subject: `${called(me)} asks to open ${what}`, title: `${called(me)} asks to open ${what}`, text: `${me.email} has the link, but isn’t on the list yet. You decide if they can read it or edit it.`, button: ["Answer", `${urlOf(req, r.s)}?ask=${id}`], foot: "If you don’t know them, you can leave this. They can’t see anything until you say yes." });
    }
    return json({ ok: true });
  }

  const kind = b.kind === "project" ? "project" : "note", item = String(b.item ?? "");
  if (!(kind === "project" ? item === "home" || folders(me.id).some((f) => f.id === item && f.p) : NOTE.test(item) && readNote(me.id, item))) return json({ error: "not synced" }, 409); // it hasn't reached the account yet
  let s = find(me.id, item) ?? make(me.id, item, kind), unsent = 0;
  if (b.do === "link") db.prepare("UPDATE shares SET open = ?, edit = ? WHERE id = ?").run(Number(!!b.open), Number(!!b.edit), s.id);
  else if (b.do === "agents") db.prepare("UPDATE shares SET agents = ? WHERE id = ?").run(Number(b.agents === true), s.id);
  else if (b.do === "invite") {
    const L = [...new Set((Array.isArray(b.emails) ? b.emails : []).slice(0, 30).map(cleanEmail))]; if (!L.length || L.includes(null)) return json({ error: "Check the email address." }, 400);
    if ((db.prepare("SELECT COUNT(*) AS n FROM share_people WHERE share_id = ?").get(s.id) as { n: number }).n + L.length > MOST) return json({ error: `Up to ${MOST} people can be invited.` }, 400);
    for (const email of L as string[]) {
      if (email === me.email.toLowerCase()) continue;
      const fresh = !db.prepare("SELECT 1 FROM share_people WHERE share_id = ? AND email = ?").get(s.id, email); db.prepare("INSERT INTO share_people (share_id, email, edit, added) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, email) DO UPDATE SET edit = excluded.edit").run(s.id, email, Number(!!b.edit), now);
      db.prepare("DELETE FROM share_asks WHERE share_id = ? AND user_id IN (SELECT id FROM users WHERE lower(email) = ?)").run(s.id, email); if (!fresh) continue;
      /* one address gets one email about a share a day, and not too many from anyone */
      if (take(`invite:${s.id}:${email}`, 1, 864e5) || take(`invites:${me.id}`, 100, 864e5) || take(`invited:${email}`, 20, 864e5)
        || !(await send(req, { to: email, subject: `${called(me)} shared ${titled(s)} with you`, title: `${called(me)} shared ${titled(s)} with you`, text: `${me.email} invited you to ${b.edit ? "edit" : "read"} this ${kind === "project" ? "project" : "note"} in Spacebar. Sign in with ${email} to open it.`, button: ["Open", urlOf(req, s)], foot: "If you don’t know who this is from, you can ignore it." }))) unsent++;
    }
  } else if (b.do === "role") {
    const email = String(b.email ?? "").toLowerCase();
    if (b.edit === null) db.prepare("DELETE FROM share_people WHERE share_id = ? AND email = ?").run(s.id, email); else db.prepare("UPDATE share_people SET edit = ? WHERE share_id = ? AND email = ?").run(Number(!!b.edit), s.id, email);
  } else if (b.do === "see" && kind === "project" && NOTE.test(String(b.of))) {
    if (b.can === null) db.prepare("DELETE FROM share_rules WHERE share_id = ? AND item = ?").run(s.id, String(b.of));
    else if (b.can === 0 || b.can === 1 || b.can === 2) { if ((db.prepare("SELECT COUNT(*) AS n FROM share_rules WHERE share_id = ?").get(s.id) as { n: number }).n > 2000) return json({ error: "bad request" }, 400); db.prepare("INSERT INTO share_rules (share_id, item, can) VALUES (?, ?, ?) ON CONFLICT(share_id, item) DO UPDATE SET can = excluded.can").run(s.id, String(b.of), b.can); }
  } else if (b.do === "answer") {
    const a = askOf(String(b.ask ?? "")); if (a && a.share_id === s.id) {
      if (b.edit === null) db.prepare("UPDATE share_asks SET no = 1 WHERE id = ?").run(a.id);
      else {
        db.prepare("INSERT INTO share_people (share_id, email, edit, added) VALUES (?, ?, ?, ?) ON CONFLICT(share_id, email) DO UPDATE SET edit = excluded.edit").run(s.id, a.email.toLowerCase(), Number(!!b.edit), now); db.prepare("DELETE FROM share_asks WHERE id = ?").run(a.id);
        if (kind === "project") did(s.id, a.user_id, a.name, "joined", "");
        await send(req, { to: a.email, subject: `You can open ${titled(s)} now`, title: `You can open ${titled(s)} now`, text: `${called(me)} let you in. You can ${b.edit ? "read and edit it" : "read it"}.`, button: ["Open", urlOf(req, s)], foot: "You get this because you asked to open it." });
      }
    }
  } else return json({ error: "bad request" }, 400);
  s = find(me.id, item)!; changed(s.id);
  return json({ ...state(me, s), unsent });
}
