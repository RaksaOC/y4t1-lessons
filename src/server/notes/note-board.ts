/* A canvas drawn by someone on an edit link is rebuilt here before it is stored in the owner's note, like the note's HTML (note-html.ts):
   only the fields a canvas has, each of its own kind. Words may hold anything (the pages escape them); every other text, such as a colour or
   a font, can't hold quotes, brackets or addresses. A drawing with something else in it loses that part; one that isn't a canvas is refused. */
type Bag = Record<string, unknown>;
const MAX_ITEMS = 10_000, MAX_POINTS = 20_000;
const TYPES = new Set("rect ellipse tri diamond star hex text sticky image chart table callout code math diagram line arrow pen".split(" "));
const NUM = "x y w h rot op sw size rad r cx cy ls lh".split(" "), BOOL = "bold italic auto lock hidden hl cover head under strike".split(" ");
const PLAIN = "stroke fill color mark font align list dash cap route start end kind lang".split(" ");
const ID = /^[a-z0-9]{1,40}$/i, WORD = /^[\w #.,()%+-]{0,80}$/, PIC = /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml);base64,[a-z0-9+/=]+$/i;
const bag = (v: unknown): v is Bag => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e12;
const word = (v: unknown): v is string => typeof v === "string" && WORD.test(v) && !/url|expression/i.test(v);
const text = (v: unknown, max: number): string => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, max) : "");
const pic = (v: unknown): v is string => typeof v === "string" && PIC.test(v);

function item(v: unknown): Bag | null {
  if (!bag(v) || typeof v.id !== "string" || !ID.test(v.id) || typeof v.type !== "string" || !TYPES.has(v.type)) return null;
  const o: Bag = { id: v.id, type: v.type }, line = v.type === "line" || v.type === "arrow" || v.type === "pen";
  for (const k of NUM) if (num(v[k])) o[k] = v[k];
  for (const k of BOOL) if (typeof v[k] === "boolean") o[k] = v[k];
  for (const k of PLAIN) if (word(v[k])) o[k] = v[k];
  if (v.text !== undefined) o.text = text(v.text, 20_000);
  for (const k of ["tex", "code"]) if (typeof v[k] === "string") o[k] = text(v[k], 20_000);
  if (v.title !== undefined) o.title = text(v.title, 300);
  if (line) {
    if (!Array.isArray(v.pts)) return null;
    const pts = v.pts.slice(0, MAX_POINTS).filter((p): p is number[] => Array.isArray(p) && num(p[0]) && num(p[1])).map((p) => (num(p[2]) ? [p[0], p[1], p[2]] : [p[0], p[1]]));
    if (pts.length < (v.type === "pen" ? 1 : 2)) return null;
    o.pts = pts;
    for (const k of ["a", "b"]) { const e = v[k]; if (bag(e) && typeof e.id === "string" && ID.test(e.id) && typeof e.side === "string" && /^[nesw]$/.test(e.side)) o[k] = { id: e.id, side: e.side, ...(num(e.u) && num(e.v) ? { u: e.u, v: e.v } : {}) }; }
  } else if (![v.x, v.y, v.w, v.h].every(num)) return null;
  if (pic(v.src)) o.src = v.src;
  if (v.type === "chart") {
    if (!Array.isArray(v.labels) || !Array.isArray(v.series)) return null;
    o.labels = v.labels.slice(0, 200).map((x) => text(x, 300));
    o.series = v.series.slice(0, 40).filter(bag).map((s) => ({ name: text(s.name, 300), values: (Array.isArray(s.values) ? s.values : []).slice(0, 200).map((x) => (num(x) ? x : 0)) }));
    if (!(o.series as unknown[]).length) return null;
    if (Array.isArray(v.colors)) o.colors = v.colors.slice(0, 200).map((c) => (word(c) ? c : ""));
  }
  if (v.type === "table") {
    if (!Array.isArray(v.cells) || !v.cells.length) return null;
    const rows = v.cells.slice(0, 200).map((r) => (Array.isArray(r) ? r.slice(0, 60).map((c) => text(c, 5000)) : [""])), n = Math.max(1, ...rows.map((r) => r.length));
    o.cells = rows.map((r) => [...r, ...Array<string>(n - r.length).fill("")]);
  }
  return o;
}

export function cleanBoard(v: unknown): Bag | null {
  if (!bag(v) || !Array.isArray(v.items) || v.items.length > MAX_ITEMS) return null;
  const o: Bag = { v: 1, items: v.items.map(item).filter((x) => x !== null) };
  for (const k of ["board", "grid", "bg"]) if (word(v[k])) o[k] = v[k];
  if (pic(v.bgi)) o.bgi = v.bgi;
  return o;
}
