import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;

export async function pdfLines(buffer) {
  const doc = await pdfjs.getDocument({ data: buffer, isEvalSupported: false }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    const rows = [];
    for (const it of items) {
      if (!it.str.trim()) continue;
      const [x, y] = [it.transform[4], it.transform[5]];
      let row = rows.find(r => Math.abs(r.y - y) < 3);
      if (!row) rows.push(row = { y, parts: [] });
      row.parts.push({ x, w: it.width, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      let out = '', end = null;
      for (const part of r.parts.sort((a, b) => a.x - b.x)) {
        const gap = end === null ? 0 : part.x - end;
        out += (gap > 25 ? '\t' : gap > 1 ? ' ' : '') + part.s;
        end = part.x + part.w;
      }
      lines.push(out);
    }
  }
  return lines;
}
