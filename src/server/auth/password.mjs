/* Passwords for the admin panel: scrypt with a random salt. Plain JavaScript, so scripts/admin-add.mjs can use it without a build. */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const N = 32768, OPTS = { N, r: 8, p: 1, maxmem: 80 * 1024 * 1024 };

/** @param {string} password @returns {string} */
export function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${salt.toString("base64url")}$${scryptSync(password.normalize("NFKC"), salt, 32, OPTS).toString("base64url")}`;
}
/** @param {string} password @param {string | null | undefined} saved  Takes as long when there is no such account. @returns {boolean} */
export function checkPassword(password, saved) {
  const [, n, salt, hash] = (saved ?? `scrypt$${N}$AAAAAAAAAAAAAAAAAAAAAA$${"A".repeat(43)}`).split("$");
  const a = scryptSync(password.normalize("NFKC"), Buffer.from(salt, "base64url"), 32, { ...OPTS, N: Number(n) }), b = Buffer.from(hash, "base64url");
  return a.length === b.length && timingSafeEqual(a, b) && !!saved;
}
