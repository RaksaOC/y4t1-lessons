/* Office and archive previews for the notes app. Everything runs in the browser; nothing is uploaded. */
import mammoth from "mammoth/mammoth.browser.js";
import * as XLSX from "xlsx";
import JSZip from "jszip";

/* Word: .docx to HTML (the notes sanitiser cleans it before it is shown) */
export async function docx(buf) {
  const r = await mammoth.convertToHtml({ arrayBuffer: buf });
  return r.value;
}

/* Spreadsheets: xlsx, xls, ods, csv, numbers. Returns [{ name, html }] with the first 2000 rows of each sheet */
export function sheets(buf) {
  const wb = XLSX.read(buf, { type: "array", cellDates: true, sheetRows: 2000 });
  return wb.SheetNames.map((n) => ({ name: n, html: XLSX.utils.sheet_to_html(wb.Sheets[n], { header: "", footer: "" }) }));
}

/* PowerPoint: the text and pictures of each slide, in order */
export async function slides(buf) {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  const out = [];
  for (const f of names) {
    const xml = await zip.file(f).async("string");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const paras = [...doc.getElementsByTagName("a:p")].map((p) => [...p.getElementsByTagName("a:t")].map((t) => t.textContent).join("")).filter((t) => t.trim());
    const rels = zip.file(f.replace("slides/", "slides/_rels/") + ".rels");
    const imgs = [];
    if (rels) {
      const rx = new DOMParser().parseFromString(await rels.async("string"), "application/xml");
      for (const r of rx.getElementsByTagName("Relationship")) {
        const t = r.getAttribute("Target") || "";
        if (!/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(t)) continue;
        const p = new URL(t, "http://x/ppt/slides/").pathname.slice(1);
        const file = zip.file(p); if (!file) continue;
        const ext = t.split(".").pop().toLowerCase();
        imgs.push(URL.createObjectURL(new Blob([await file.async("arraybuffer")], { type: ext === "svg" ? "image/svg+xml" : "image/" + (ext === "jpg" ? "jpeg" : ext) })));
      }
    }
    out.push({ texts: paras, images: imgs.slice(0, 4) });
  }
  return out;
}

/* Zip archives: the list of files inside */
export async function zipList(buf) {
  const zip = await JSZip.loadAsync(buf);
  return Object.values(zip.files).filter((f) => !f.dir).map((f) => ({ name: f.name, size: f._data && f._data.uncompressedSize || 0, date: f.date }));
}
