/* Note HTML that didn't come from its owner's own editor (someone on an edit link, an agent) is rebuilt here before it is stored:
   read into a small tree, then written out again with only the tags and attributes a note can have. What isn't on the lists never
   reaches the output, so there is nothing to slip past. (The pages clean every note once more when they show it: note-clean.js.) */
export type El = { tag: string; attrs: Record<string, string>; kids: Node[] };
export type Node = El | string; // a string is text, already escaped

const ALIAS: Record<string, string> = { b: "strong", i: "em", del: "s", strike: "s", ins: "u", h4: "h3", h5: "h3", h6: "h3", kbd: "code", samp: "code", tt: "code", tfoot: "tbody", font: "span", section: "div", article: "div", main: "div", figure: "div", header: "div", footer: "div", figcaption: "p", caption: "p" };
const OK = new Set("p h1 h2 h3 ul ol li strong em u s code pre blockquote a hr br mark table thead tbody tr th td img sub sup span div".split(" "));
const VOID = new Set(["br", "hr", "img"]);
const BLOCK = new Set("p h1 h2 h3 ul ol li pre blockquote hr table thead tbody tr th td div".split(" "));
/* what these hold is never text to show */
const RAW = new Set("script style textarea title noscript iframe xmp noembed noframes plaintext template svg math object canvas video audio select head".split(" "));
const CLASSES = new Set(["emb", "pics", "cols", "callout", "math", "checklist"]);
const PLAIN = new Set(["alt", "start", "colspan", "rowspan"]);
const STYLE = /^(color|background-color|text-align|font-size)$/;
const LIMIT = 40_000; // nodes in one note

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
export const decode = (s: string): string => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (m, e: string) => {
  if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m;
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 31 && n < 0x110000 && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : n === 10 || n === 9 ? String.fromCharCode(n) : "";
});
export const escAttr = (s: string): string => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escText = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (s: string): string => s.replace(/&(?!(?:#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,30});)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function safeUrl(u: string, img = false): boolean {
  u = u.trim(); if (/[\u0000-\u001f]/.test(u) && !u.startsWith("data:image/")) return false;
  return img ? /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(u) || /^https?:\/\//i.test(u) : /^(https?:|mailto:|#)/i.test(u);
}
function attrsOf(tag: string, src: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of src.matchAll(/([a-z][a-z0-9-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gi)) {
    const k = m[1].toLowerCase(), v = decode(m[2] ?? m[3] ?? m[4] ?? "");
    if (k in out) continue;
    if (k === "class") { const c = v.split(/\s+/).filter((x) => CLASSES.has(x)); if (c.length) out.class = c[0]; }
    else if (k === "style") { const s = v.split(";").map((d) => d.split(":")).filter((d) => d.length === 2 && STYLE.test(d[0].trim().toLowerCase()) && /^[\w\s#%.,()-]{1,60}$/.test(d[1]) && !/url|expression/i.test(d[1])).map((d) => `${d[0].trim().toLowerCase()}: ${d[1].trim()}`); if (s.length) out.style = s.join("; ") + ";"; }
    else if (k === "href" && tag === "a") { if (safeUrl(v)) out.href = v.trim(); }
    else if (k === "src" && tag === "img") { if (safeUrl(v, true)) out.src = v.trim(); }
    else if (PLAIN.has(k)) out[k] = v.slice(0, 300);
    else if (/^data-[a-z][a-z-]{0,20}$/.test(k)) out[k] = v.slice(0, 20_000);
  }
  return out;
}

/** The tree of a piece of note HTML. */
export function parse(html: string): Node[] {
  const root: El = { tag: "#", attrs: {}, kids: [] }, stack: El[] = [root];
  const top = () => stack[stack.length - 1];
  let n = 0;
  const RE = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[|<[!?][^>]*>|<(\/?)([a-z][a-z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let at = 0, m: RegExpExecArray | null;
  const put = (s: string) => { if (s) top().kids.push(text(s)); };
  while ((m = RE.exec(html))) {
    put(html.slice(at, m.index)); at = RE.lastIndex;
    if (!m[2]) continue;
    if (++n > LIMIT) break;
    const end = m[1] === "/", name = m[2].toLowerCase(), tag = ALIAS[name] ?? name;
    if (!end && RAW.has(name)) { // skip all of it
      const close = new RegExp(`</${name}\\s*>`, "gi"); close.lastIndex = at; const c = close.exec(html);
      at = RE.lastIndex = c ? close.lastIndex : html.length; continue;
    }
    if (!OK.has(tag)) continue;
    if (end) {
      let i = stack.length - 1; while (i > 0 && stack[i].tag !== tag) i--;
      if (i > 0) stack.length = i;
      continue;
    }
    /* what a browser would close by itself */
    if (BLOCK.has(tag)) { let i = stack.length - 1; while (i > 0 && !BLOCK.has(stack[i].tag)) i--; if (i > 0 && /^(p|h[123])$/.test(stack[i].tag)) stack.length = i; }
    if (tag === "li") { let i = stack.length - 1; while (i > 0 && !/^(li|ul|ol)$/.test(stack[i].tag)) i--; if (i > 0 && stack[i].tag === "li") stack.length = i; }
    if (/^t[dhr]$|^t(head|body)$/.test(tag)) { let i = stack.length - 1; const stop = /^t[dh]$/.test(tag) ? /^(tr|table)$/ : tag === "tr" ? /^(table|thead|tbody)$/ : /^table$/; while (i > 0 && !stop.test(stack[i].tag)) i--; if (i > 0) stack.length = i + 1; }
    if (stack.length > 60) continue;
    const el: El = { tag, attrs: attrsOf(tag, m[3] ?? ""), kids: [] };
    if (tag === "img" && !el.attrs.src) continue;
    top().kids.push(el);
    if (!VOID.has(tag)) stack.push(el);
  }
  put(html.slice(at));
  return root.kids;
}

export function write(nodes: Node[]): string {
  let s = "";
  for (const n of nodes) {
    if (typeof n === "string") { s += n; continue; }
    s += `<${n.tag}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("")}>`;
    if (!VOID.has(n.tag)) s += write(n.kids) + `</${n.tag}>`;
  }
  return s;
}
/** The blocks a note is made of: loose text and inline tags between blocks become paragraphs. */
export function blocks(html: string): El[] {
  const out: El[] = []; let loose: Node[] = [];
  const flush = () => { if (loose.some((x) => typeof x !== "string" || x.trim())) out.push({ tag: "p", attrs: {}, kids: loose }); loose = []; };
  for (const n of parse(html)) {
    if (typeof n !== "string" && BLOCK.has(n.tag)) { flush(); if (n.tag !== "div" || n.attrs.class) out.push(n); else out.push(...blocks(write(n.kids))); } else loose.push(n);
  }
  flush();
  return out;
}
export const cleanHtml = (html: string): string => write(blocks(html));

export function plain(nodes: Node[]): string {
  let s = "";
  for (const n of nodes) {
    if (typeof n === "string") s += decode(n);
    else if (n.attrs.class === "math") s += n.attrs["data-tex"] ?? "";
    else if (n.attrs.class === "emb") s += ` [${n.attrs["data-kind"]}] `;
    else { s += plain(n.kids); if (BLOCK.has(n.tag) || n.tag === "br") s += /^t[dh]$/.test(n.tag) ? " | " : "\n"; }
  }
  return s;
}
