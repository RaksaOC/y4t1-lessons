/* The accounts database: one SQLite file (Node's built-in node:sqlite, no native module to build).
   DATA_DIR is a volume on the server, so it outlives the container; locally it is .data/.
   users    a Google account (id = Google's "sub", which never changes)
   sessions who is signed in where: only a hash of the cookie's token is kept
   shares   notes someone made a read-only link for. Only which note it is: the page always shows the note as last synced
   share_files  small copies of the pictures in those notes that live on the owner's device only
   kv       everything the pages keep in localStorage, per user: key, value (null = deleted), when it changed on the
            device (t, decides which copy wins) and when the server got it (st, what "changed since" asks about,
            so a device whose clock is off still gets every change) */
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  const dir = process.env.DATA_DIR || path.join(process.cwd(), ".data");
  mkdirSync(dir, { recursive: true });
  db = new DatabaseSync(path.join(dir, "hub.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT, name TEXT, picture TEXT, created INTEGER NOT NULL, seen INTEGER NOT NULL);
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
    CREATE TABLE IF NOT EXISTS share_files (
      share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, file_id TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL,
      PRIMARY KEY (share_id, file_id));
  `);
  return db;
}
