/* Sending an email, through Resend (resend.com, RESEND_API_KEY and MAIL_FROM). Without a key on this computer the message goes to
   .data/outbox instead, so the flow can be tried without sending anything; without a key on a real site, signing up by email is off. */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { appUrl } from "@/server/auth/auth";
import { dataDir } from "@/server/core/db";

const local = (req: Request): boolean => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(appUrl(req));
export const mailReady = (req: Request): boolean => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM) || local(req);

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export type Mail = { to: string; subject: string; title: string; text: string; code?: string; button?: [string, string]; foot: string };

/** true when it went out. Never says why not: the caller shows one plain message. */
export async function send(req: Request, m: Mail): Promise<boolean> {
  const plain = [m.title, m.text, m.code, m.button && `${m.button[0]}: ${m.button[1]}`, m.foot, "Spacebar"].filter(Boolean).join("\n\n");
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f3f6fa;padding:32px 16px;font:16px/1.55 -apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#10203c"><table role="presentation" align="center" width="100%" style="max-width:480px;margin:0 auto;background:#fff;border-radius:18px"><tr><td style="padding:34px 34px 30px">
<div style="font:700 24px/1 Impact,'Arial Narrow',Arial,sans-serif;letter-spacing:.02em">SPACEBAR</div>
<h1 style="margin:26px 0 8px;font-size:24px;line-height:1.25">${esc(m.title)}</h1><p style="margin:0 0 22px">${esc(m.text)}</p>
${m.code ? `<div style="display:inline-block;padding:14px 22px;border-radius:12px;background:#54a9ff;border-bottom:5px solid #1b63b0;font:700 32px/1 Menlo,Consolas,monospace;letter-spacing:.22em;color:#04162b">${esc(m.code)}</div>` : ""}
${m.button ? `<a href="${esc(m.button[1])}" style="display:inline-block;padding:14px 26px;border-radius:12px;background:#54a9ff;border-bottom:5px solid #1b63b0;font-weight:700;color:#04162b;text-decoration:none">${esc(m.button[0])}</a>` : ""}
<p style="margin:26px 0 0;font-size:14px;color:#5a6780">${esc(m.foot)}</p></td></tr></table></body></html>`;
  if (process.env.RESEND_API_KEY && process.env.MAIL_FROM) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [m.to], subject: m.subject, html, text: plain }),
    }).catch(() => null);
    if (!r?.ok) console.error("mail: not sent,", r ? r.status : "no answer"); // never the address or the code
    return !!r?.ok;
  }
  if (!local(req)) return false;
  const dir = path.join(/* turbopackIgnore: true */ dataDir(), "outbox"); mkdirSync(dir, { recursive: true });
  const f = path.join(/* turbopackIgnore: true */ dir, `${Date.now()}.html`); writeFileSync(f, html);
  console.log(`mail (not sent, no key on this computer): "${m.subject}" is in ${f}`);
  return true;
}
