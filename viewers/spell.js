/* Spelling and grammar, in a worker of its own: Harper (Automattic, Apache-2.0, viewers/harper/LICENSE). It runs on this device;
   nothing that is checked is sent anywhere. The engine is kept gzipped, as the server is too small to squeeze it for everyone.
   Harper is big (130 MB unpacked), so it isn't in package.json: npm i --no-save harper.js@3.2.0 before bundling this file.
   in:  { id, texts } or { words }   out: { ready } | { fail } | { id, res: [[{ s, e, g, k, m, r }]] }  (s, e: where in the text; g: grammar; r: what it could be) */
import { LocalLinter, createBinaryModuleFromUrl, Dialect } from "harper.js";
const SRC = "/viewers/harper/harper-3.2.0.wasm.gz";
let linter = null;
const ready = (async () => {
  const res = await fetch(SRC); if (!res.ok) throw new Error("no engine");
  const wasm = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), url = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
  linter = new LocalLinter({ binary: createBinaryModuleFromUrl(url, "slim"), dialect: Dialect.American }); await linter.setup(); await linter.lint("Ready.", { language: "plaintext" }); URL.revokeObjectURL(url);
})();
ready.then(() => postMessage({ ready: true }), () => postMessage({ fail: true }));

/* notes are full of headings, bullets, names and code: these kinds of advice are noise there */
const QUIET = new Set(["Readability", "Style", "Enhancement", "Formatting", "Regionalism"]);
/* British spelling is right too: colour, organise, centre, modelling, defence, analyse, catalogue */
const US = [[/our/, "or"], [/is(e|es|ed|ing|ation|ations|er|ers)$/, "iz$1"], [/re(s?)$/, "er$1"], [/ll(ed|ing|er|ers)$/, "l$1"], [/ence(s?)$/, "ense$1"], [/ys(e|es|ed|ing)$/, "yz$1"], [/ogue(s?)$/, "og$1"], [/ae/, "e"], [/oe/, "e"], [/ey/, "ay"], [/mme(s?)$/, "m$1"], [/que(s?)$/, "ck$1"]];
const british = (w, sug) => US.some(([a, b]) => a.test(w) && sug.includes(w.replace(a, b)));
function far(a, b) { /* how many letters apart, a swap counts as one */
  const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
  return d[a.length][b.length];
}
function mine(w, sug, first) {
  if (!/^[A-Za-z\u00c0-\u024f'\u2019-]+$/.test(w) || w.length < 3) return false;
  if (/^[A-Z]{2,}s?$/.test(w) || /[a-z][A-Z]/.test(w)) return false; // GEO, DBMS, useState
  const low = w.toLowerCase(), l = sug.map((x) => x.toLowerCase());
  if (british(low, l)) return false;
  if (/^[A-Z]/.test(w) && !first && !(w.length > 5 && l.some((x) => far(low, x) <= 1))) return false; // names: Raksa, Sokha
  return true;
}
async function check(t) {
  const raw = await linter.lint(t, { language: "plaintext" }), out = [];
  let bad = 0;
  for (const x of raw) {
    const sp = x.span(), s = sp.start, e = sp.end, k = x.lint_kind(), m = x.message(), w = t.slice(s, e), sug = x.suggestions().map((q) => { const n = q.kind(), r = q.get_replacement_text(); return n === 1 ? "" : n === 2 ? w + r : r; }); x.free && x.free();
    const spell = k === "Spelling" || k === "Typo", prev = t.slice(0, s).trimEnd();
    if (k === "Spelling") { if (/^[a-z\u00c0-\u024f'\u2019]+$/i.test(w)) bad++; if (!mine(w, sug, !prev || /[.!?\n:]$/.test(prev))) continue; }
    else if (QUIET.has(k) || (k === "Capitalization" && !/^i\b/.test(w)) || !w.trim() || !sug.length) continue;
    if (/[\ufffc@/\\_]/.test(t.slice(Math.max(0, s - 1), e + 1)) || /[@/][^\s]*$/.test(t.slice(0, s))) continue; // beside an equation or code, or in a link
    out.push({ s, e, g: !spell && k !== "BoundaryError", k, m: spell ? "" : m, r: [...new Set(sug.map((q) => q.replace(/\s+$/, (z) => (/\s$/.test(w) ? z : ""))))].slice(0, 3) });
  }
  const words = (t.match(/[A-Za-z\u00c0-\u024f'\u2019]{2,}/g) || []).length; if (words > 3 && bad / words > 0.5) return []; // another language
  return out.sort((a, b) => a.s - b.s).filter((x, i, l) => !i || x.s >= l[i - 1].e);
}
let line = ready;
onmessage = (e) => {
  const d = e.data; line = line.then(async () => {
    if (d.words) { await linter.clearWords(); if (d.words.length) await linter.importWords(d.words); return; }
    const res = []; for (const t of d.texts) { try { res.push(await check(t)); } catch { res.push([]); } } postMessage({ id: d.id, res });
  }).catch(() => {});
};
