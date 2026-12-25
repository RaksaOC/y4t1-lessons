import { cleanEmail, cleanName, finishReset, finishSignUp, hasPassword, resetFor, signIn, startReset, startSignUp, weak } from "@/server/auth/accounts";
import { appUrl, createSession, safeNext, sessionCookies } from "@/server/auth/auth";
import { json, limit, originAllowed, take } from "@/server/core/guard";
import { mailReady, send } from "@/server/auth/mail";

/* Signing in without Google (the page is login.html). POST { do, … }:
   in      { email, password }              signed in
   up      { email, name, password }        -> { id }, and a 6-digit code goes to the address
   code    { id, code }                     the account is made (or gets this password) and signed in
   forgot  { email, next }                  a link goes to the address, if it has an account
   link    { token }                        -> { email }: is this link still good?
   reset   { token, password }              the new password, signed in here and out everywhere else */
export const dynamic = "force-dynamic";
const say = (error: string, status = 400): Response => json({ error }, status);
const HOUR = 36e5, SLOW = "Too many tries. Wait a while, then try again.";

function welcome(req: Request, user: string): Response {
  const res = json({ ok: true });
  for (const c of sessionCookies(req, createSession(user))) res.headers.append("set-cookie", c);
  return res;
}

export async function POST(req: Request): Promise<Response> {
  if (!originAllowed(req)) return json({ error: "forbidden" }, 403);
  const slow = limit(req, "auth-email", 40, 10 * 60_000, { ip: true }); if (slow) return slow;
  let b: Record<string, unknown>; try { const t = await req.text(); if (t.length > 5000) throw 0; b = JSON.parse(t); if (!b || typeof b !== "object") throw 0; } catch { return say("bad request"); }
  const str = (k: string): string => (typeof b[k] === "string" ? (b[k] as string) : ""), what = str("do");

  if (what === "code") {
    const r = finishSignUp(str("id"), str("code").replace(/\D/g, ""));
    if (r === "wrong") return say("That code isn’t right. Check the email.");
    if (r === "gone") return json({ error: "That code has run out. Ask for a new one.", gone: true }, 410);
    return welcome(req, r.user);
  }
  if (what === "link") { const email = resetFor(str("token")); return email ? json({ email }) : json({ error: "This link has run out or was used. Ask for a new one.", gone: true }, 410); }
  if (what === "reset") {
    const email = resetFor(str("token")); if (!email) return json({ error: "This link has run out or was used. Ask for a new one.", gone: true }, 410);
    const bad = weak(b.password, email); if (bad) return say(bad);
    const user = finishReset(str("token"), str("password"));
    return user ? welcome(req, user) : json({ error: "This link has run out or was used. Ask for a new one.", gone: true }, 410);
  }

  const email = cleanEmail(b.email); if (!email) return say("Check the email address.");
  if (what === "in") {
    if (take(`login:${email}`, 10, 15 * 60_000)) return say(SLOW, 429);
    const user = str("password").length <= 200 ? signIn(email, str("password")) : null;
    return user ? welcome(req, user) : say("That email and password don’t match.", 401);
  }
  if (what !== "up" && what !== "forgot") return say("bad request");
  if (!mailReady(req)) return say("Email isn’t set up here yet. Use Google for now.", 503);
  if (what === "up") { const bad = weak(b.password, email); if (bad) return say(bad); }
  /* how much mail one address can be sent, whoever asks, and how much one visitor can ask for */
  if (take(`mail:${email}`, 4, HOUR) || limit(req, "auth-mail", 12, HOUR, { ip: true })) return say(SLOW, 429);

  if (what === "up") {
    const { id, code } = startSignUp(email, cleanName(b.name), str("password")), known = hasPassword(email);
    const sent = await send(req, known
      ? { to: email, subject: "You already have a Spacebar account", title: "You already have an account", text: "Someone, probably you, tried to sign up with this address. Sign in with your password, or choose a new one.", button: ["Sign in", `${appUrl(req)}/login`], foot: "If it wasn’t you, there’s nothing to do. Nobody got in." }
      : { to: email, subject: `${code} is your Spacebar code`, title: "Your code", text: "Type it on the page where you signed up. It works for 15 minutes.", code, foot: "If you didn’t ask for this, you can ignore it. Don’t give the code to anyone." });
    return sent ? json({ id }) : say("The email couldn’t be sent. Try again in a minute.", 502);
  }
  const link = startReset(email), next = safeNext(str("next") || null);
  /* not waited for, and a failure is only logged: a slower or different answer would tell that the address has an account */
  if (link) void send(req, { to: email, subject: "Choose a new Spacebar password", title: "Choose a new password", text: "The button works once, for the next 30 minutes.", button: ["New password", `${appUrl(req)}/login?${next === "/" ? "" : `next=${encodeURIComponent(next)}&`}#reset=${link}`], foot: "If you didn’t ask for this, ignore it and your password stays the same." });
  return json({ ok: true });
}
