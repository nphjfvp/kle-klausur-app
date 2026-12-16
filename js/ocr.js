// Offline OCR with Tesseract.js (German model, served from the app's own cache).
let worker, loading;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Texterkennung konnte nicht geladen werden (offline noch nicht zwischengespeichert?)')); document.head.appendChild(s); });
}
async function downscale(file, max = 2200) {
  const bmp = await createImageBitmap(file);
  const f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.35)'; g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}
export async function ocrImage(file, onProgress) {
  const base = new URL('../vendor/tesseract/', import.meta.url).href;
  if (!window.Tesseract) await loadScript(base + 'tesseract.min.js');
  if (!worker) {
    loading = loading || window.Tesseract.createWorker('deu', 1, {
      workerPath: base + 'worker.min.js', corePath: base + 'core/', langPath: base + 'lang', gzip: true, cacheMethod: 'none',
      logger: m => onProgress?.(m),
    });
    worker = await loading;
  }
  onProgress?.({ status: 'Bild vorbereiten', progress: 0 });
  const img = await downscale(file);
  const { data } = await worker.recognize(img);
  return data.text;
}
