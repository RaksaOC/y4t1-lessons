/* Puts the nine lessons in seed/ into one account, as notes of the kind "lesson" in a project called Lessons. Start the server once first: it makes the tables.
     node scripts/seed-lessons.mjs <email>            the account they go to
     node scripts/seed-lessons.mjs <email> --check    only says what it would do
   DATA_DIR says where the database is (default .data). Lessons that are already there are left alone, so it can run twice; nothing else is touched.
   They keep their old page's name (key), so the highlights, progress and quiz answers someone has for that page stay with them. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import vm from "node:vm";

const root = path.join(import.meta.dirname, ".."), seed = path.join(root, "seed"), check = process.argv.includes("--check"), email = String(process.argv[2] ?? "").trim().toLowerCase();
const PLACE = { quantum: "Year 4", ir: "Year 4", ml: "Year 4", devops: "Year 4", rs: "Fast Track", aero: "Fast Track", prog: "Fast Track", reg: "Fast Track", sit: "Fast Track" };
const db = new DatabaseSync(path.join(process.env.DATA_DIR || path.join(root, ".data"), "hub.db")); db.exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'lessons'").get()) { console.error("Start the new server once first, so it can make the tables."); process.exit(1); }
const user = db.prepare("SELECT id FROM users WHERE lower(email) = ?").all(email); if (user.length !== 1) { console.error(user.length ? "More than one account has that email." : "There is no account with that email."); process.exit(1); }
const uid = user[0].id, now = Date.now(), box = { window: {} };
vm.runInNewContext(readFileSync(path.join(process.env.PUBLIC_DIR || path.join(root, "public"), "features/lessons/lesson-format.js"), "utf8"), box); const F = box.window.LessonFormat;

/* the pictures, by the name a lesson has for them: the start of the hash of what is in them (src/server/lessons/lesson.ts) */
const TYPE = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml" }, pics = new Map();
(function walk(d) { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (TYPE[p.split(".").pop()]) pics.set(createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 20), p); } })(path.join(seed, "pages", "assets"));

const kv = (k) => db.prepare("SELECT value FROM kv WHERE user_id = ? AND key = ?").get(uid, k)?.value ?? null;
const put = db.prepare("INSERT INTO kv (user_id, key, value, t, st) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, t = MAX(excluded.t, kv.t + 1), st = excluded.st");
const keys = new Set(db.prepare("SELECT json_extract(doc, '$.key') AS k FROM lessons WHERE user_id = ?").all(uid).map((r) => r.k));
const plain = (h) => F.bare(h).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const todo = Object.keys(PLACE).filter((k) => !keys.has(k)); if (!todo.length) { console.log("All nine are there already."); process.exit(0); }

let folders = []; try { folders = JSON.parse(kv("hub-notes-folders")) ?? []; } catch { /* none yet */ } if (!Array.isArray(folders)) folders = [];
const folder = (id, n, parent, c, p) => { if (!folders.some((f) => f?.id === id)) folders.push({ id, n, parent, c, ...(p ? { p: 1 } : {}) }); };
folder("lessonsproject", "Lessons", "", "#7048e8", true); folder("lessonsyear4", "Year 4", "lessonsproject", "#1c7ed6"); folder("lessonsfasttrack", "Fast Track", "lessonsproject", "#f76707");

const rows = todo.map((k) => {
  const L = JSON.parse(readFileSync(path.join(seed, "lessons", `${k}.json`), "utf8")), names = [...new Set(F.images(L).map((n) => n.replace(/^image:/, "")))], miss = names.filter((n) => !pics.has(n)), { errors } = F.check(L);
  if (miss.length || errors.length) { console.error(`${k}: ${miss.length} pictures missing. ${errors[0] ?? ""}`); process.exit(1); }
  return { k, L, names };
});
console.log(rows.map((r) => `${r.k}: ${plain(r.L.title)}, ${r.L.chapters.length} parts, ${r.names.length} pictures`).join("\n")); if (check) process.exit(0);
db.exec("BEGIN IMMEDIATE");
try {
  rows.forEach(({ k, L, names }, i) => {
    const id = `lesson${k}`, made = now - (rows.length - i) * 1000;
    db.prepare("INSERT INTO lessons (user_id, id, doc, rev, updated) VALUES (?, ?, ?, ?, ?)").run(uid, id, JSON.stringify(L), now, now);
    for (const n of names) { const p = pics.get(n), data = readFileSync(p); db.prepare("INSERT INTO lesson_files (user_id, lesson, id, type, size, data) VALUES (?, ?, ?, ?, ?, ?)").run(uid, id, n, TYPE[p.split(".").pop()], data.length, data); }
    put.run(uid, `hub-note-${id}`, JSON.stringify({ id, kind: "lesson", title: plain(L.title), html: F.words(L), subject: "", folder: PLACE[k] === "Year 4" ? "lessonsyear4" : "lessonsfasttrack", tags: [], pinned: false, created: made, updated: made, trashed: 0 }), now, now);
  });
  put.run(uid, "hub-notes-folders", JSON.stringify(folders), now, now);
  db.exec("COMMIT");
} catch (e) { db.exec("ROLLBACK"); throw e; }
console.log(`Added ${rows.length} lessons.`);
