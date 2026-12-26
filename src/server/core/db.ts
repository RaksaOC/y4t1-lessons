/* The accounts database: one SQLite file (Node's built-in node:sqlite, no native module to build).
   DATA_DIR is a volume on the server, so it outlives the container; locally it is .data/.
   users    an account: from Google (id = Google's "sub", which never changes) or from an email address (id = e_…)
   passwords, email_codes   the passwords of people who sign in by email, and the codes and links sent to them (src/server/auth/accounts.ts)
   sessions who is signed in where: only a hash of the cookie's token is kept
   shares   notes and projects someone shared (kind; note_id is the note, or the project's folder, "home" for the first one). open = 1: anyone
            with the link gets in, and edit = 1 lets them change things. The page always shows a note as last synced
   share_people, share_rules, share_asks, share_log   who was invited by email, what of a project they get to see, who asked to be let in, and
            what people did in a shared project (src/server/notes/share.ts, src/server/notes/project.ts)
   task_boards, task_talk   the tasks of a page of the kind "tasks", and what was said and done on each (src/server/tasks/tasks.ts)
   share_files  small copies of the pictures in those notes that live on the owner's device only
   kv       everything the pages keep in localStorage, per user: key, value (null = deleted), when it changed on the
            device (t, decides which copy wins) and when the server got it (st, what "changed since" asks about,
            so a device whose clock is off still gets every change)
   files    files an agent put in someone's workspace: kept here so every device can fetch them (src/app/api/files)
   user_files  what people's own files are; what is in them is on the disk, in DATA_DIR/files (src/server/files/user-files.ts)
   lessons  a note of the kind "lesson" keeps its words in kv like any note; the lesson itself (public/features/lessons/lesson-format.js) is here under the note's
            id, with its pictures (lesson_files) and earlier versions (lesson_versions). src/server/lessons/lesson.ts reads and writes them
   credits  how much AI an account has used in a month (src/server/ai/credits.ts)
   agents, oauth_clients, oauth_codes   apps and agents a user connected, and the ones waiting to be (src/server/auth/oauth.ts)
   settings    the limits an admin changed (src/server/core/settings.ts)
   admins, admin_sessions, admin_log   the admin panel's own accounts, and what they did (src/server/admin/admin.ts)
   ai_log, req_log   how much the AI tools and the pages are used, never what was written (src/server/ai/usage.ts) */
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

let db: DatabaseSync | null = null;

/** Where the database lives. (The comment keeps the build from packing everything under this folder into the server.) */
export const dataDir = (): string => process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), ".data");

export function getDb(): DatabaseSync {
  if (db) return db;
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  db = new DatabaseSync(path.join(dir, "hub.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT, name TEXT, picture TEXT, created INTEGER NOT NULL, seen INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS users_email ON users(lower(email));
    CREATE TABLE IF NOT EXISTS passwords (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL, changed INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS email_codes (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, pass TEXT NOT NULL, code TEXT NOT NULL,
      tries INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS kv (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT,
      t INTEGER NOT NULL, st INTEGER NOT NULL, PRIMARY KEY (user_id, key));
    CREATE INDEX IF NOT EXISTS kv_user_st ON kv(user_id, st);
    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, note_id TEXT NOT NULL,
      created INTEGER NOT NULL, UNIQUE (user_id, note_id));
    CREATE TABLE IF NOT EXISTS share_people (
      share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, email TEXT NOT NULL, edit INTEGER NOT NULL, added INTEGER NOT NULL,
      PRIMARY KEY (share_id, email)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS share_people_email ON share_people(email);
    CREATE TABLE IF NOT EXISTS share_rules (
      share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, item TEXT NOT NULL, can INTEGER NOT NULL, PRIMARY KEY (share_id, item)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS share_asks (
      id TEXT PRIMARY KEY, share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created INTEGER NOT NULL, no INTEGER NOT NULL DEFAULT 0, UNIQUE (share_id, user_id));
    CREATE TABLE IF NOT EXISTS share_log (
      id INTEGER PRIMARY KEY, share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, t INTEGER NOT NULL, user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL, what TEXT NOT NULL, item TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS share_log_share ON share_log(share_id, t);
    CREATE TABLE IF NOT EXISTS task_boards (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, note_id TEXT NOT NULL, doc TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY (user_id, note_id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS task_talk (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, note_id TEXT NOT NULL, task TEXT NOT NULL,
      author TEXT REFERENCES users(id) ON DELETE SET NULL, name TEXT NOT NULL, what TEXT NOT NULL, arg TEXT NOT NULL, t INTEGER NOT NULL, edited INTEGER NOT NULL DEFAULT 0, via TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS task_talk_task ON task_talk(user_id, note_id, task, t);
    CREATE TABLE IF NOT EXISTS share_files (
      share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, file_id TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL,
      PRIMARY KEY (share_id, file_id));
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, type TEXT NOT NULL, folder TEXT NOT NULL,
      size INTEGER NOT NULL, created INTEGER NOT NULL, data BLOB NOT NULL);
    CREATE INDEX IF NOT EXISTS files_user ON files(user_id);
    CREATE TABLE IF NOT EXISTS user_files (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, folder TEXT NOT NULL,
      size INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, att INTEGER NOT NULL DEFAULT 0, trashed INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '', v INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0, agent TEXT NOT NULL DEFAULT '', PRIMARY KEY (user_id, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS lessons (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, doc TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY (user_id, id));
    CREATE TABLE IF NOT EXISTS lesson_files (
      user_id TEXT NOT NULL, lesson TEXT NOT NULL, id TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL,
      PRIMARY KEY (user_id, lesson, id), FOREIGN KEY (user_id, lesson) REFERENCES lessons(user_id, id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS lesson_versions (
      user_id TEXT NOT NULL, lesson TEXT NOT NULL, t INTEGER NOT NULL, by TEXT NOT NULL, doc TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson, t), FOREIGN KEY (user_id, lesson) REFERENCES lessons(user_id, id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS credits (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, month TEXT NOT NULL, used INTEGER NOT NULL, PRIMARY KEY (user_id, month));
    CREATE TABLE IF NOT EXISTS oauth_clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, redirects TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_codes (
      hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, client TEXT NOT NULL, name TEXT NOT NULL, redirect TEXT NOT NULL,
      challenge TEXT NOT NULL, scope TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, client TEXT NOT NULL, name TEXT NOT NULL, scope TEXT NOT NULL,
      access TEXT UNIQUE, access_exp INTEGER NOT NULL, refresh TEXT UNIQUE, refresh_old TEXT, created INTEGER NOT NULL, used INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS agents_user ON agents(user_id);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admins (email TEXT PRIMARY KEY, hash TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_sessions (
      hash TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES admins(email) ON DELETE CASCADE, created INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_log (id INTEGER PRIMARY KEY, t INTEGER NOT NULL, email TEXT NOT NULL, what TEXT NOT NULL, about TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ai_log (
      id INTEGER PRIMARY KEY, t INTEGER NOT NULL, tool TEXT NOT NULL, action TEXT NOT NULL, user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      provider TEXT NOT NULL, model TEXT NOT NULL, tin INTEGER, tout INTEGER, ms INTEGER NOT NULL, status INTEGER NOT NULL, fails TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ai_log_t ON ai_log(t);
    CREATE INDEX IF NOT EXISTS ai_log_user ON ai_log(user_id);
    CREATE TABLE IF NOT EXISTS req_log (
      h INTEGER NOT NULL, route TEXT NOT NULL, n INTEGER NOT NULL, err INTEGER NOT NULL, ms INTEGER NOT NULL, bytes INTEGER NOT NULL,
      PRIMARY KEY (h, route)) WITHOUT ROWID;
  `);
  /* added later: older databases get the column here */
  if (!(db.prepare("PRAGMA table_info(shares)").all() as { name: string }[]).some((c) => c.name === "edit")) db.exec("ALTER TABLE shares ADD COLUMN edit INTEGER NOT NULL DEFAULT 0");
  if (!(db.prepare("PRAGMA table_info(shares)").all() as { name: string }[]).some((c) => c.name === "open")) db.exec("ALTER TABLE shares ADD COLUMN open INTEGER NOT NULL DEFAULT 1; ALTER TABLE shares ADD COLUMN kind TEXT NOT NULL DEFAULT 'note'");
  if (!(db.prepare("PRAGMA table_info(shares)").all() as { name: string }[]).some((c) => c.name === "agents")) db.exec("ALTER TABLE shares ADD COLUMN agents INTEGER NOT NULL DEFAULT 0");
  if (!(db.prepare("PRAGMA table_info(task_talk)").all() as { name: string }[]).some((c) => c.name === "via")) db.exec("ALTER TABLE task_talk ADD COLUMN via TEXT NOT NULL DEFAULT ''");
  if (!(db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).some((c) => c.name === "named")) db.exec("ALTER TABLE users ADD COLUMN named INTEGER NOT NULL DEFAULT 0");
  if (!(db.prepare("PRAGMA table_info(user_files)").all() as { name: string }[]).some((c) => c.name === "agent")) db.exec("ALTER TABLE user_files ADD COLUMN agent TEXT NOT NULL DEFAULT ''");
  return db;
}
