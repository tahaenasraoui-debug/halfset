import type { TextLine } from './importer';
/** Browser preview: the same job with files served by the app itself. Nothing is uploaded. */
declare const Tesseract: any;
let ready: Promise<any> | null = null;
/** Set when the site serves the app from a folder such as /app. */
const BASE = process.env.EXPO_BASE_URL ?? '';
const load = () => (ready ??= new Promise<void>((ok, no) => { const s = document.createElement('script'); s.src = `${BASE}/ocr/tesseract.min.js`; s.onload = () => ok(); s.onerror = () => no(new Error('reader')); document.head.appendChild(s); })
  .then(async () => { const o = `${location.origin}${BASE}/ocr`; const w = await Tesseract.createWorker('eng', 1, { workerPath: `${o}/worker.min.js`, corePath: o, langPath: o, workerBlobURL: false }); await w.setParameters({ tessedit_pageseg_mode: '11' }); return w; })
  .catch(e => { ready = null; throw e; }));
export async function readImage(uri: string): Promise<TextLine[]> {
  const w = await load();
  const { data } = await w.recognize(uri, {}, { blocks: true });
  return (data.blocks ?? []).flatMap((b: any) => b.paragraphs.flatMap((p: any) => p.lines)).map((l: any) => ({ text: l.text.trim(), x: l.bbox.x0, y: l.bbox.y0, w: l.bbox.x1 - l.bbox.x0, h: l.bbox.y1 - l.bbox.y0 }));
}
