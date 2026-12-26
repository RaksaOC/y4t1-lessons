/* The agents' tools for a page of tasks (src/server/tasks/tasks.ts, public/features/tasks). A task is meant by its number, #12, as people see it.
   Changes are made the same way as on the page: finished tasks go to the column for that and back, and one that repeats leaves the next one behind. */
import { type Args, bool, D, day, FULL, ID, need, no, Oops, place, type Place, R, S, str, T, title, toChange, type Tool, W, wrote } from "@/server/agents/kit";
import { take } from "@/server/core/guard";
import { newId } from "@/server/notes/notes";
import { counts, getBoard, live, MAX_SAY, merge, people, type Rec, type Recs, saveBoard, say, shownPeople, talk } from "@/server/tasks/tasks";

const PRI = ["none", "low", "medium", "high", "urgent"], REP: Record<string, string> = { never: "", day: "day", week: "week", month: "month" }, COLORS = ["#8a94a6", "#54a9ff", "#ffc24a", "#ff8a65", "#63d39b", "#b9a0ff", "#ff93c1", "#54d1d6"];
const TYPE: Record<string, string> = { task: "task", writing: "doc", research: "read", design: "art", feature: "new", improvement: "up", problem: "bug" }, typeName = (k: unknown): string => Object.keys(TYPE).find((n) => TYPE[n] === k) ?? "task";
const low = (s: unknown): string => String(s ?? "").trim().toLowerCase(), today = (): string => new Date().toISOString().slice(0, 10);

/** The columns a new page starts with: the same as TaskStore.fresh on the page. */
export function freshBoard(): Recs {
  const now = Date.now(); return Object.fromEntries([["To do", "#8a94a6"], ["In progress", "#54a9ff"], ["In review", "#ffc24a"], ["Done", "#63d39b"]].map(([n, c], i) => { const f = { n, c, pos: i + 1, end: i === 3 ? 1 : 0, x: 0 }; return [newId() + i, { k: "col", f, s: Object.fromEntries(Object.keys(f).map((k) => [k, now])) }]; }));
}
/* the same day a day, a week or a month on, and never in the past (again() on the page) */
function again(due: string, rep: string): string {
  const from = new Date(`${due || today()}T00:00:00Z`), first = from.getUTCDate(); let d = from, n = 0;
  do { n++; d = new Date(from); if (rep === "month") { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(first, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); } else d.setUTCDate(first + n * (rep === "week" ? 7 : 1)); } while (d.toISOString().slice(0, 10) <= today() && n < 2000);
  return d.toISOString().slice(0, 10);
}

type F = Record<string, unknown>;
/** The board of a page, to read and to change. */
function board(p: Place) {
  if (p.note.kind !== "tasks") no("This isn't a page of tasks. Use read_note for it, or make one with create_note and kind tasks.");
  const recs = getBoard(p.user, p.id).recs, out: Recs = {}, P = shownPeople(people(p.user, p.id), !p.from);
  const list = (k: string): (F & { id: string })[] => live(recs, k).map(([id, r]) => ({ id, ...r.f })), cols = () => list("col"), colOf = (t: F) => { const C = cols(); return C.find((c) => c.id === t.col) ?? C[0]; };
  const set = (id: string, f: F, k = ""): void => { const was = recs[id], now = Date.now(), one: Rec = { k: was?.k ?? k, f: {}, s: {} }; for (const n of Object.keys(f)) if (JSON.stringify(f[n]) !== JSON.stringify(was?.f[n])) { one.f[n] = f[n]; one.s[n] = Math.max(now, (was?.s[n] ?? 0) + 1); } if (!Object.keys(one.f).length) return; const x = { [id]: one }; merge(recs, structuredClone(x)); merge(out, x); };
  const add = (k: string, f: F): string => { let id = newId(); while (recs[id]) id = newId(); set(id, { x: 0, ...f }, k); return recs[id] ? id : no("There are too many things on this page."); };
  if (!cols().length && p.edit) for (const [id, r] of Object.entries(freshBoard())) set(id, r.f, "col");
  const name = (k: unknown): string => { const x = P.find((q) => q.key === k); return !x ? "someone" : P.filter((q) => low(q.name) === low(x.name)).length > 1 ? `${x.name} [${x.key}]` : x.name; };
  const task = (ref: string): F & { id: string } => { const s = ref.trim().replace(/^#/, ""), t = list("task"); return t.find((x) => String(x.num) === s) ?? t.find((x) => x.id === s) ?? no(`There is no task ${ref.slice(0, 40)} here. Use its number from read_tasks.`); };
  return { p, recs, out, P, list, cols, colOf, set, add, name, task, end: (id: string, top = false): number => { const L = list("task").filter((t) => t.col === id); return !L.length ? 1 : top ? Number(L[0].pos ?? 0) - 1 : Number(L[L.length - 1].pos ?? 0) + 1; } };
}
type Board = ReturnType<typeof board>;

/* ---------- changing a task ---------- */
const date = (a: Args, k: string): string | undefined => { const v = str(a, k, 20); if (!v) return v; const d = new Date(`${v}T00:00:00Z`); return /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v ? v : no(`${k} must be a date such as 2026-03-14, or "" for none.`); };
const names = (a: Args, k: string): string[] | undefined => { const v = a[k]; return v === undefined || v === null ? undefined : Array.isArray(v) && v.length <= 20 ? v.map((x) => String(x).trim()).filter(Boolean) : no(`${k} must be a list of names.`); };
const pick = <V>(a: Args, k: string, of: Record<string, V>): V | undefined => { const v = str(a, k); return v === undefined ? undefined : Object.hasOwn(of, low(v)) ? of[low(v)] : no(`${k} must be one of: ${Object.keys(of).join(", ")}.`); };
function column(b: Board, n: string): F & { id: string } { return b.cols().find((c) => low(c.n) === low(n)) ?? no(`There is no column "${n.slice(0, 60)}". Columns: ${b.cols().map((c) => c.n).join(", ")}.`); }
function whom(b: Board, n: string): string {
  if (low(n) === "me") { const k = b.p.who.key; return b.P.some((x) => x.key === k) ? k : no("This person came in by an open link, so tasks can't be given to them. The owner can invite them by email."); }
  const L = b.P.filter((x) => x.key === n.replace(/^.*\[|\]$/g, "") || low(x.name) === low(n)); return L.length === 1 ? L[0].key : no(`${L.length ? `More than one person is called "${n}"` : `There is nobody called "${n.slice(0, 60)}" here`}. People: ${b.P.map((x) => b.name(x.key)).join(", ")}.`);
}
const label = (b: Board, n: string): string => { const L = b.list("label"); return L.find((l) => low(l.n) === low(n))?.id ?? b.add("label", { n: title(n).slice(0, 40), c: COLORS[(L.length + 1) % COLORS.length] }); };
/* a finished one that repeats: the next is there right away */
function next(b: Board, id: string): void {
  const t = { ...b.recs[id].f }, to = b.cols().find((c) => !c.end); if (!t.rep || !to) return;
  const n = b.add("task", { t: t.t, d: t.d ?? "", col: to.id, pos: b.end(to.id), who: t.who ?? [], pri: t.pri ?? 0, lab: t.lab ?? [], start: "", due: again(String(t.due ?? ""), String(t.rep)), type: t.type ?? "task", rep: t.rep, made: Date.now(), done: 0, by: b.p.who.key });
  for (const s of b.list("sub")) if (s.task === id) b.add("sub", { task: n, t: s.t, done: 0, pos: s.pos }); b.set(id, { rep: "" });
}
function move(b: Board, id: string, col: F & { id: string }, pos: number): void { const t = b.recs[id].f, done = !!col.end !== !!t.done; b.set(id, { col: col.id, pos, ...(done ? { done: col.end ? Date.now() : 0 } : {}) }); if (done && col.end) next(b, id); }
function subtasks(b: Board, id: string, v: unknown): void {
  if (v === undefined || v === null) return; if (!Array.isArray(v) || v.length > 100) return no("subtasks must be a list of up to 100.");
  for (const raw of v) {
    const s: Args = typeof raw === "string" ? { title: raw } : raw && typeof raw === "object" ? (raw as Args) : no("Each subtask needs a title."), n = title(need(s, "title", 300)), L = b.list("sub").filter((x) => x.task === id), was = L.find((x) => low(x.t) === low(n)), done = bool(s, "done"), nn = str(s, "new_title", 300);
    if (bool(s, "delete")) b.set((was ?? no(`There is no subtask "${n}".`)).id, { x: Date.now() }); else if (was) b.set(was.id, { ...(nn ? { t: title(nn) } : {}), ...(done === undefined ? {} : { done: Number(done) }) });
    else b.add("sub", { task: id, t: nn ? no(`There is no subtask "${n}".`) : n, done: Number(done ?? false), pos: L.length ? Number(L[L.length - 1].pos) + 1 : 1 });
  }
}
/** One entry of edit_tasks. Returns the task's id. */
function change(b: Board, a: Args): string {
  const ref = str(a, "task", 60), was = ref ? b.task(ref) : null;
  if (bool(a, "delete")) { b.set((was ?? no("Say which task to delete.")).id, { x: Date.now() }); return ""; }
  const t = str(a, "title", 300), st = str(a, "status"), who = names(a, "assignees")?.map((n) => whom(b, n)), lab = names(a, "labels")?.map((n) => label(b, n)), done = bool(a, "done"), at = pick(a, "position", { top: true, bottom: false }), rep = pick(a, "repeats", REP);
  const f = Object.fromEntries(Object.entries({ t: t === undefined ? undefined : title(t) || no("title is empty."), d: str(a, "description", 20_000), who, lab, start: date(a, "start"), due: date(a, "due"), pri: pick(a, "priority", Object.fromEntries(PRI.map((n, i) => [n, i]))), type: pick(a, "type", TYPE), rep }).filter(([, v]) => v !== undefined));
  if (rep && !(f.due ?? was?.due)) f.due = today(); // what repeats needs a day to count from
  const C = b.cols(), last = C.find((c) => c.end), first = C.find((c) => !c.end), to = st === undefined ? undefined : column(b, st); if (to && done !== undefined && !!to.end !== done && last) no(`"${to.n}" is ${to.end ? "" : "not "}a column for finished tasks, so it doesn't go with done: ${done}. Give one of the two.`);
  let id = was?.id ?? "";
  if (!was) { if (!f.t) no("A new task needs a title."); const c = to ?? (done && last ? last : C[0]); id = b.add("task", { d: "", who: [], pri: 0, lab: [], start: "", due: "", type: "task", rep: "", ...f, col: c.id, pos: b.end(c.id, at), made: Date.now(), done: c.end || done ? Date.now() : 0, by: b.p.who.key }); subtasks(b, id, a.subtasks); return id; }
  b.set(id, f); subtasks(b, id, a.subtasks);
  const here = b.colOf(was);
  if (to && to.id !== here.id) move(b, id, to, b.end(to.id, at)); else if (done === undefined || done === !!was.done) { if (at !== undefined) b.set(id, { pos: b.end(here.id, at) }); }
  else if (done) { if (last) move(b, id, last, b.end(last.id, true)); else { b.set(id, { done: Date.now() }); next(b, id); } } else if (here.end && first) move(b, id, first, b.end(first.id, true)); else b.set(id, { done: 0 });
  return id;
}
function columns(b: Board, v: unknown): void {
  if (v === undefined || v === null) return; if (!Array.isArray(v) || v.length > 30) return no("columns must be a list.");
  for (const a of v as Args[]) {
    const n = need(a, "name", 60), C = b.cols(), c = C.find((x) => low(x.n) === low(n)), nn = str(a, "new_name", 60), fin = bool(a, "finished");
    if (bool(a, "delete")) { const i = C.findIndex((x) => x.id === (c ?? column(b, n)).id), near = C[i ? i - 1 : 1] ?? no("The last column can't be deleted."); for (const t of b.list("task")) if (b.colOf(t).id === C[i].id) move(b, t.id, near, b.end(near.id)); b.set(C[i].id, { x: Date.now() }); continue; }
    const id = c?.id ?? (nn ? column(b, n).id : b.add("col", { n: title(n), c: COLORS[(C.length + 1) % COLORS.length], pos: C.length ? Number(C[C.length - 1].pos) + 1 : 1, end: 0 }));
    if (nn) b.set(id, { n: title(nn) || no("new_name is empty.") });
    if (fin !== undefined) { b.set(id, { end: Number(fin) }); for (const t of b.list("task")) if (t.col === id && !!t.done !== fin) b.set(t.id, { done: fin ? Date.now() : 0 }); }
  }
}

/* ---------- reading ---------- */
const numOf = (t: F & { id: string }): string => (t.num ? `#${t.num}` : t.id);
function line(b: Board, t: F & { id: string }, said: number, subs: F[], files: number): string {
  const L = b.list("label"), x = [t.pri ? PRI[Number(t.pri)] : "", t.type && t.type !== "task" ? typeName(t.type) : "", t.start ? `starts ${t.start}` : "", t.due ? `due ${t.due}${!t.done && String(t.due) < today() ? " (late)" : ""}` : "", ((t.who as string[]) ?? []).map(b.name).join(" + "), ((t.lab as string[]) ?? []).flatMap((k) => { const l = L.find((y) => y.id === k); return l ? [`label ${l.n}`] : []; }).join(", "), t.rep ? `every ${t.rep}` : "", subs.length ? `subtasks ${subs.filter((s) => s.done).length}/${subs.length}` : "", files ? `${files} file${files > 1 ? "s" : ""}` : "", said ? `${said} message${said > 1 ? "s" : ""}` : ""].filter(Boolean);
  return `${numOf(t)}  ${t.done ? "[x]" : "[ ]"} ${t.t || "Untitled"}${x.length ? `  (${x.join("; ")})` : ""}`;
}
function told(b: Board, l: { what: string; arg: unknown }): string {
  const a = l.arg; return l.what === "made" ? "made this task" : l.what === "col" ? `moved it to ${a}` : l.what === "who" ? (Array.isArray(a) && a.length ? `gave it to ${a.map(b.name).join(", ")}` : "took everyone off") : l.what === "due" ? (a ? `set the due date to ${a}` : "took the due date off") : l.what === "pri" ? `set the priority to ${PRI[Number(a) || 0]}` : l.what === "file" ? `added the file ${a}` : "changed it";
}
const TASK = T("string", "The task's number, such as #12");

export const TASK_TOOLS: Tool[] = [
  {
    name: "read_tasks", title: "Read tasks", annotations: R, description: "A page of tasks: its columns, people, labels and tasks, each with its number. With task: everything about one task, with its description, subtasks, files and messages.",
    inputSchema: S({ id: ID, task: TASK, status: T("string", "Only this column"), assignee: T("string", "Only tasks of this person: a name, or \"me\"") }, ["id"]),
    run: (a, me) => {
      const p = place(me, need(a, "id")), b = board(p), ref = str(a, "task", 60), subs = b.list("sub"), files = b.list("file"), said = counts(p.user, p.id), row = (t: F & { id: string }) => line(b, t, said[t.id] ?? 0, subs.filter((s) => s.task === t.id), files.filter((f) => f.task === t.id).length);
      if (ref) {
        const t = b.task(ref), S = subs.filter((s) => s.task === t.id), F = files.filter((f) => f.task === t.id), L = talk(p.user, p.id, t.id, me.user_id);
        return [row(t), `status: ${b.colOf(t)?.n ?? ""}`, `made by: ${b.name(t.by)}${t.made ? `, ${day(Number(t.made))}` : ""}`, t.d ? `\ndescription:\n${t.d}` : "", S.length ? `\nsubtasks:\n${S.map((s) => `${s.done ? "[x]" : "[ ]"} ${s.t}`).join("\n")}` : "", F.length ? `\nfiles (the person can open them in Spacebar): ${F.map((f) => f.n).join(", ")}` : "",
          L.length ? `\nmessages and changes${L.length > 80 ? " (the last 80)" : ""}:\n${L.slice(-80).map((l) => `${day(l.t)}  ${l.name}${l.what === "say" ? `: ${l.arg}` : ` ${told(b, l)}`}`).join("\n")}` : ""].filter(Boolean).join("\n");
      }
      const st = str(a, "status"), only = st ? column(b, st).id : "", who = str(a, "assignee"), key = who ? whom(b, who) : "", A = b.list("task").filter((t) => !key || ((t.who as string[]) ?? []).includes(key)); let left = 400;
      return [`title: ${p.note.title.trim() || "Untitled"}`, `this person: ${p.who.name}, can ${p.edit ? "edit" : "read"}`, `today: ${today()} (UTC)`, `people: ${b.P.map((x) => b.name(x.key) + (x.owner ? " (owner)" : x.wait ? " (invited, hasn't come in yet)" : "")).join(", ")}`, `labels: ${b.list("label").map((l) => l.n).join(", ") || "none"}`,
        ...b.cols().filter((c) => !only || c.id === only).map((c) => { const L = A.filter((t) => b.colOf(t).id === c.id), show = L.slice(0, left); left -= show.length; return `\n${c.n}${c.end ? " (for finished tasks)" : ""}: ${L.length}${show.map((t) => `\n${row(t)}`).join("")}${show.length < L.length ? `\n… ${L.length - show.length} more. Read this column with status.` : ""}`; })].join("\n").replace(/\n+$/, "");
    },
  },
  {
    name: "edit_tasks", title: "Change tasks", annotations: D, description: "Makes, changes, moves, finishes or deletes tasks on a page of tasks, and its columns. Several at once: all are saved together, or none if something isn't right. Leave out what should stay as it is. People who are given a task get a notice.",
    inputSchema: S({
      id: ID,
      columns: T("array", "Columns, done before the tasks. A name that isn't there yet makes a new column", { maxItems: 30, items: S({ name: T("string", "The column"), new_name: T("string", "To rename it"), finished: T("boolean", "Is it for finished tasks"), delete: T("boolean", "Delete it; its tasks move to the column next to it") }, ["name"]) }),
      tasks: T("array", "Tasks", { maxItems: 100, items: S({
        task: T("string", "The number of the task to change, such as #12. Leave out for a new one"), title: T("string", "What is to be done"), description: T("string", "More about it, as plain text"), status: T("string", "The column it is in, by name"), position: T("string", "Where in its column", { enum: ["top", "bottom"] }), done: T("boolean", "Finished or not: moves it to the right column"),
        assignees: T("array", "Everyone who has it, by name; \"me\" is this person. [] for nobody", { items: { type: "string" } }), start: T("string", "YYYY-MM-DD, or \"\" for none"), due: T("string", "YYYY-MM-DD, or \"\" for none"), priority: T("string", "How urgent", { enum: PRI }), type: T("string", "What kind of work", { enum: Object.keys(TYPE) }), labels: T("array", "All its labels, by name. New names make new labels", { items: { type: "string" } }), repeats: T("string", "When it is finished, a new one is made for the next time", { enum: Object.keys(REP) }),
        subtasks: T("array", "Only the ones to add or change, by title", { items: S({ title: T("string", "The subtask"), done: T("boolean", "Finished"), new_title: T("string", "To rename it"), delete: T("boolean", "Delete it") }, ["title"]) }), delete: T("boolean", "Delete the task"),
      }) }),
    }, ["id"]),
    run: (a, me) => {
      const p = toChange(me, need(a, "id")), b = board(p), E = a.tasks === undefined || a.tasks === null ? [] : Array.isArray(a.tasks) && a.tasks.length <= 100 ? (a.tasks as Args[]) : no("tasks must be a list of up to 100."); if (!E.length && !Array.isArray(a.columns)) no("Nothing to change: give tasks or columns.");
      columns(b, a.columns); const ids = E.map((e, i) => { if (!e || typeof e !== "object") return no(`tasks[${i}] must be an object.`); try { return change(b, e); } catch (x) { if (x instanceof Oops) return no(`tasks[${i}]: ${x.message} Nothing was saved.`); throw x; } });
      if (!Object.keys(b.out).length) return "Nothing was different."; const r = saveBoard(p.user, p.id, b.out, p.who) ?? no(FULL); if (r.hits.length) wrote(me, p, "is working on tasks");
      const now = getBoard(p.user, p.id).recs; return `Saved.${ids.filter(Boolean).length ? `\n${[...new Set(ids.filter(Boolean))].filter((x) => now[x] && !now[x].f.x).map((x) => `${numOf({ id: x, ...now[x].f })}  ${now[x].f.t}  in ${now[String(now[x].f.col)]?.f.n ?? ""}`).join("\n")}` : ""}`;
    },
  },
  {
    name: "say_on_task", title: "Write a message on a task", annotations: W, description: "Puts a message in the chat of a task, under this person's name with yours next to it. Everyone who can open the page can read it, and those the task is for get a notice, so only do this when the person asked for it. @Name in the text tells that person.",
    inputSchema: S({ id: ID, task: TASK, text: T("string", "The message") }, ["id", "task", "text"]),
    run: (a, me) => {
      const p = place(me, need(a, "id")), b = board(p), t = b.task(need(a, "task", 60)), text = need(a, "text", MAX_SAY).replace(/\r/g, "").trim() || no("text is empty."); if (p.note.trashed) no("This is in the trash.");
      if (!p.edit && !b.P.some((x) => x.key === p.who.key)) no("This person can read this, but not write here."); if (take(`mcp-say:${me.user_id}`, 40, 60_000)) no("That is a lot of messages. Wait a minute.");
      const at = b.P.filter((x) => low(text).includes(`@${low(x.name)}`)).map((x) => x.key); return say(p.user, p.id, t.id, p.who, text, at) ? `Written on ${numOf(t)}.` : no("This task isn't there any more.");
    },
  },
];
