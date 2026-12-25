/* Markdown, with a few additions for layout, into note HTML. This is what agents write (src/server/agents/mcp.ts tells them how):
     ::: columns 2 … +++ … :::      ::: tip|key|warn|q … :::      ```mermaid      $…$  $$…$$  \(…\)  \[…\]
     - [ ] to do      ==marked==      ![alt](file:ID){width=50 align=center wrap=left}      @[youtube](address)
   HTML inside is kept; everything goes through cleanHtml at the end. */
import { cleanHtml, escAttr, escText } from "@/server/notes/note-html";

const LANG: Record<string, string> = { python: "py", py: "py", javascript: "js", js: "js", jsx: "js", typescript: "ts", ts: "ts", tsx: "ts", java: "java", c: "c", "c++": "cpp", cpp: "cpp", go: "go", rust: "rust", php: "php", sql: "sql", bash: "sh", shell: "sh", sh: "sh", html: "html", css: "css", json: "json" };
const KIND: Record<string, string> = { tip: "tip", key: "key", note: "key", info: "key", important: "key", warn: "warn", warning: "warn", caution: "warn", q: "q", question: "q" };
const math = (tex: string, block = false) => `<span class="math" data-tex="${escAttr(tex.trim())}"${block ? ' data-block="1"' : ""}>${escText(tex.trim())}</span>`;
const yt = (u: string) => /(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|^)([\w-]{11})(?:$|[?&#/])/.exec(u.trim())?.[1];

function opts(s = ""): Record<string, string> { const o: Record<string, string> = {}; for (const m of s.matchAll(/([a-z]+)=([\w%.-]+)/gi)) o[m[1].toLowerCase()] = m[2]; return o; }
function picture(alt: string, src: string, o: Record<string, string>): string {
  const w = Math.round(parseFloat(o.width ?? "")), at = `${w >= 8 && w <= 100 ? ` data-pw="${w}"` : ""}${/^(left|right)$/.test(o.wrap ?? "") ? ` data-wrap="${o.wrap}"` : ""}`;
  const f = /^file:([a-z0-9]{4,40})$/i.exec(src);
  return f ? `<div class="emb" data-kind="file" data-file="${f[1]}"${at}${/^(center|right)$/.test(o.align ?? "") ? ` data-al="${o.align}"` : ""}></div>` : `<img src="${escAttr(src)}" alt="${escAttr(alt)}"${at}>`;
}

export function inline(s: string): string {
  const keep: string[] = [], hold = (h: string) => `\u0001${keep.push(h) - 1}\u0002`;
  s = s.replace(/[\u0001\u0002]/g, "")
    .replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, _t, c: string) => hold(`<code>${escText(c.trim())}</code>`))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, t: string) => hold(math(t))).replace(/\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g, (_, a: string, b: string) => hold(math(a ?? b, true)))
    .replace(/(^|[^\\$\w])\$(?=[^\s$])([^$\n]*?[^\s$\\])\$(?![\d$])/g, (_, p: string, t: string) => p + hold(math(t)))
    .replace(/\\([\\`*_{}[\]()#+.!|$=~>-])/g, (_, c: string) => hold(escText(c)))
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?\/?>/gi, (t) => hold(t));
  s = escText(s).replace(/&amp;(#?\w{2,8};)/g, "&$1")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?/g, (_, a: string, u: string, o: string) => hold(picture(a, u.replace(/&amp;/g, "&"), opts(o))))
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^)]*)?\)/g, (_, t: string, u: string) => `${hold(`<a href="${escAttr(u.replace(/&amp;/g, "&"))}">`)}${t}${hold("</a>")}`)
    .replace(/(^|[\s(])(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])/g, (_, p: string, u: string) => `${p}${hold(`<a href="${escAttr(u.replace(/&amp;/g, "&"))}">${u}</a>`)}`)
    .replace(/\*\*\*([^*\n]+?)\*\*\*/g, "<strong><em>$1</em></strong>").replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\w])__([^_]+?)__(?!\w)/g, "$1<strong>$2</strong>")
    .replace(/\*([^\s*][^*\n]*?)\*/g, "<em>$1</em>").replace(/(^|[^\w])_([^\s_][^_\n]*?)_(?!\w)/g, "$1<em>$2</em>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/==(?=[^\s=])((?:(?!==)[^\n])+)==/g, "<mark>$1</mark>").replace(/ {2,}\n|\\\n/g, "<br>").replace(/\n/g, " ");
  for (let i = 0; i < 4 && /\u0001/.test(s); i++) s = s.replace(/\u0001(\d+)\u0002/g, (_, n: string) => keep[Number(n)] ?? "");
  return s;
}

const cells = (row: string): string[] => row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const ITEM = /^(\s*)([-*+]|\d{1,4}[.)])\s+(.*)$/;

function list(L: string[]): string {
  const base = ITEM.exec(L[0])![1].length, num = /\d/.test(ITEM.exec(L[0])![2]), items: string[][] = [];
  for (const l of L) { const m = ITEM.exec(l); if (m && m[1].length <= base + 1) items.push([m[3]]); else items[items.length - 1]?.push(l); }
  const check = !num && items.every((i) => /^\[[ xX]\]\s/.test(i[0])), start = num ? parseInt(ITEM.exec(L[0])![2], 10) : 1;
  return `<${num ? "ol" : "ul"}${check ? ' class="checklist"' : ""}${start > 1 ? ` start="${start}"` : ""}>` + items.map((i) => {
    const at = i.slice(1).findIndex((x) => ITEM.test(x)), own = (at < 0 ? i : i.slice(0, at + 1)).map((x) => x.trim()).join("\n"), sub = at < 0 ? [] : i.slice(at + 1);
    return `<li${check ? ` data-checked="${/^\[[xX]/.test(own)}"` : ""}>${inline(check ? own.slice(4) : own)}${sub.length ? list(sub.filter((x) => x.trim())) : ""}</li>`;
  }).join("") + `</${num ? "ol" : "ul"}>`;
}

function body(src: string, depth: number): string {
  const L = src.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"); let out = "", i = 0;
  const until = (stop: (l: string) => boolean) => { const from = i; while (i < L.length && !stop(L[i])) i++; return L.slice(from, i); };
  while (i < L.length) {
    const l = L[i], t = l.trim(); let m: RegExpExecArray | null;
    if (!t) { i++; continue; }
    if ((m = /^(`{3,}|~{3,})\s*([\w+#-]*)/.exec(t))) { // code, or a diagram
      i++; const code = until((x) => x.trim().startsWith(m![1])).join("\n"), lang = m[2].toLowerCase(); i++;
      out += lang === "mermaid" ? `<div class="emb" data-kind="diagram" data-src="${escAttr(code)}"></div>` : /^(math|latex|tex)$/.test(lang) ? `<p>${math(code, true)}</p>` : `<pre data-lang="${LANG[lang] ?? "text"}">${escText(code)}</pre>`; continue;
    }
    if ((m = /^:{3,}\s*([\w]+)\s*(\d?)/.exec(t)) && depth < 4) { // columns or a box
      i++; let open = 1; const inner: string[] = [];
      while (i < L.length) { const x = L[i++].trim(); if (/^:{3,}\s*\w/.test(x)) open++; else if (/^:{3,}$/.test(x) && !--open) break; inner.push(L[i - 1]); }
      const w = m[1].toLowerCase();
      if (/^col/.test(w)) {
        const parts: string[][] = [[]]; let d = 0;
        for (const x of inner) { const s = x.trim(); if (/^:{3,}\s*\w/.test(s)) d++; else if (/^:{3,}$/.test(s)) d--; if (!d && /^\+{3,}$/.test(s)) parts.push([]); else parts[parts.length - 1].push(x); }
        const n = Math.min(3, Math.max(2, parts.length > 1 ? parts.length : Number(m[2]) || 2));
        out += `<div class="cols" data-n="${n}">${parts.map((p, k) => { const h = body(p.join("\n"), depth + 1); return k ? h.replace(/^<([a-z0-9]+)/, '<$1 data-br="1"') : h; }).join("")}</div>`;
      } else out += `<div class="callout" data-kind="${KIND[w] ?? "key"}">${body(inner.join("\n"), depth + 1)}</div>`;
      continue;
    }
    if (/^(\$\$|\\\[)/.test(t)) { // an equation on its own
      const end = t.startsWith("$$") ? "$$" : "\\]"; let tex = t.slice(2); i++;
      while (!tex.trimEnd().endsWith(end) && i < L.length) tex += "\n" + L[i++];
      out += `<p>${math(tex.trimEnd().replace(/(\$\$|\\\])$/, ""), true)}</p>`; continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(t))) { const h = Math.min(3, m[1].length); out += `<h${h}>${inline(m[2])}</h${h}>`; i++; continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(t)) { out += "<hr>"; i++; continue; }
    if ((m = /^@\[youtube\]\(([^)]+)\)$/i.exec(t))) { const id = yt(m[1]); if (id) out += `<div class="emb" data-kind="yt" data-id="${id}"></div>`; i++; continue; }
    if (/^>/.test(t)) {
      const q = until((x) => !/^\s*>/.test(x)).map((x) => x.replace(/^\s*>\s?/, "")), k = /^\[!(\w+)\]\s*$/.exec(q[0]?.trim() ?? "");
      out += k ? `<div class="callout" data-kind="${KIND[k[1].toLowerCase()] ?? "key"}">${body(q.slice(1).join("\n"), depth + 1)}</div>` : depth < 4 ? `<blockquote>${body(q.join("\n"), depth + 1)}</blockquote>` : ""; continue;
    }
    if (l.includes("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i + 1] ?? "") && (L[i + 1].includes("|") || !/\|.*\|/.test(l))) {
      const head = cells(l), al = cells(L[i + 1]).map((c) => (/^:.*:$/.test(c) ? "center" : /:$/.test(c) ? "right" : "")); i += 2;
      const rows = until((x) => !x.trim() || !x.includes("|")).map(cells), st = (k: number) => (al[k] ? ` style="text-align: ${al[k]}"` : "");
      out += `<table><thead><tr>${head.map((c, k) => `<th${st(k)}>${inline(c) || "<br>"}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, k) => `<td${st(k)}>${inline(r[k] ?? "") || "<br>"}</td>`).join("")}</tr>`).join("")}</tbody></table>`; continue;
    }
    if (ITEM.test(l)) {
      const from = i++; while (i < L.length && (ITEM.test(L[i]) || /^\s{2,}\S/.test(L[i]) || (!L[i].trim() && /^\s{2,}\S|^\s*([-*+]|\d+[.)])\s/.test(L[i + 1] ?? "")))) i++;
      const all = L.slice(from, i).filter((x) => x.trim()), base = ITEM.exec(all[0])![1].length, num = /\d/.test(ITEM.exec(all[0])![2]);
      /* a numbered list right after a bullet list is another list */
      const cut = all.findIndex((x, k) => { const q = ITEM.exec(x); return k > 0 && !!q && q[1].length <= base && /\d/.test(q[2]) !== num; });
      out += list(cut > 0 ? all.slice(0, cut) : all); if (cut > 0) out += body(all.slice(cut).join("\n"), depth + 1); continue;
    }
    if (/^<(div|table|ul|ol|p|h[1-6]|pre|blockquote|img|hr)\b/i.test(t)) { out += until((x) => !x.trim()).join("\n"); continue; }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?$/.exec(t))) { // pictures on their own; several together make a row
      const row = until((x) => !/^\s*!\[[^\]]*\]\([^)\s]+\)(\{[^}]*\})?\s*$/.test(x)).map((x) => { const q = /^!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?$/.exec(x.trim())!; return picture(q[1], q[2], opts(q[3])); });
      out += row.length > 1 ? `<div class="pics">${row.join("")}</div>` : row[0].startsWith("<img") ? `<p>${row[0]}</p>` : row[0]; continue;
    }
    const para = [L[i++]]; while (i < L.length && L[i].trim() && !/^\s*(#{1,6}\s|```|~~~|:{3}|\$\$|\\\[|>|<(div|table|ul|ol|p|h\d|pre)\b|!\[[^\]]*\]\([^)]*\)(\{[^}]*\})?\s*$|@\[)/i.test(L[i]) && !(ITEM.test(L[i]) && !/^\s*\d{2,}/.test(L[i]))) para.push(L[i++]);
    out += `<p>${inline(para.map((x) => x.replace(/^\s+/, "")).join("\n"))}</p>`;
  }
  return out;
}
export const fromMarkdown = (md: string): string => cleanHtml(body(md, 0));
