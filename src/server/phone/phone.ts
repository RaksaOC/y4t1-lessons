import { networkInterfaces } from "node:os";
import { appUrl } from "@/server/auth/auth";

/* The links between a phone and an open note, kept in memory (src/app/api/phone). */
type Item = { n: number; kind: "photo" | "text" | "cmd"; type?: string; data?: string; text?: string; read?: boolean };
export type State = { title: string; at: number; of: number; notes: string; dark: boolean; black: boolean };
type Link = { id: string; user: string; used: number; items: Item[]; n: number; got: number; bytes: number; state: State; v: number; seen: number; wake: Set<() => void> };
const store = globalThis as unknown as { hubPhones?: Map<string, Link> };
export const links = (store.hubPhones ??= new Map<string, Link>());

export const LIFE = 30 * 60_000, WAIT = 20_000, MAX_PIC = 4_000_000, MAX_WAITING = 24_000_000, MAX_ALL = 90_000_000, MAX_LINKS = 200;
export const PICS: Record<string, (b: Uint8Array) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50,
  "image/webp": (b) => b[0] === 0x52 && b[8] === 0x57,
};

export function find(id: string | null): Link | null {
  const now = Date.now();
  for (const [k, l] of links) if (now - l.used > LIFE) links.delete(k);
  const l = id ? links.get(id) : undefined;
  if (l) l.used = now;
  return l ?? null;
}
export const wake = (l: Link) => { for (const f of l.wake) f(); l.wake.clear(); };
/** Resolves as soon as something changes on the link, or after a while with nothing new. */
export const wait = (l: Link, req: Request) => new Promise<void>((ok) => {
  const end = () => { clearTimeout(t); l.wake.delete(end); ok(); };
  const t = setTimeout(end, WAIT); l.wake.add(end); req.signal.addEventListener("abort", end, { once: true });
});
/** Where a phone can reach this server: the site itself, or this computer's address on the local network while developing. */
export function phoneBase(req: Request): string {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1)(:|$)/.test(host)) return appUrl(req);
  const lan = Object.values(networkInterfaces()).flat().find((a) => a && a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address));
  return `http://${lan ? lan.address : "localhost"}:${host.split(":")[1] ?? "80"}`;
}
