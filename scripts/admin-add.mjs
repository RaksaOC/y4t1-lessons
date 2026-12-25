/* Adds an admin, or gives one a new password (which signs them out everywhere). Start the server once first: it makes the tables.
     node scripts/admin-add.mjs                asks for the email and the password
     … | node scripts/admin-add.mjs            or reads them from two lines
   DATA_DIR says where the database is (default .data). The password is never written down, only its hash. */
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import readline from "node:readline";
import { hashPassword } from "../src/server/auth/password.mjs";

const lines = [], tty = process.stdin.isTTY;
const rl = readline.createInterface({ input: process.stdin, output: tty ? process.stdout : undefined, terminal: tty });
if (tty) {
  lines.push(await new Promise((ok) => rl.question("Email: ", ok)));
  process.stdout.write("Password (at least 10 characters, not shown): ");
  rl._writeToOutput = () => {};
  lines.push(await new Promise((ok) => rl.question("", ok)));
  process.stdout.write("\n");
  rl.close();
} else for await (const l of rl) lines.push(l);

const email = String(lines[0] ?? "").trim().toLowerCase(), password = String(lines[1] ?? "");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error("That isn't an email address."); process.exit(1); }
if (password.length < 10) { console.error("Use at least 10 characters."); process.exit(1); }

const db = new DatabaseSync(path.join(process.env.DATA_DIR || path.join(import.meta.dirname, "..", ".data"), "hub.db"));
db.exec("PRAGMA busy_timeout = 3000; PRAGMA foreign_keys = ON;");
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'admins'").get()) { console.error("Start the server once first, so it can make the tables."); process.exit(1); }
db.prepare("INSERT INTO admins (email, hash, created) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET hash = excluded.hash").run(email, hashPassword(password), Date.now());
db.prepare("DELETE FROM admin_sessions WHERE email = ?").run(email);
console.log("Done. Sign in at /admin.");
