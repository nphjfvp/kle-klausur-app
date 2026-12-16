// IndexedDB storage for the private data package (PDFs + data.json). Nothing leaves the device.
const DB = 'kle-app', VER = 1;
let dbp;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('files'); d.createObjectStore('meta'); };
    r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; res(r.result); }; r.onerror = () => { dbp = null; rej(r.error); };
  });
  return dbp;
}
// iPad-WebKit hängt manchmal beim Schreiben großer Blobs: Verbindung neu öffnen und nochmal versuchen
async function reconnect() { try { (await dbp)?.close(); } catch (e) { /* schon zu */ } dbp = null; }
const timeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
async function storageInfo() {
  try { const e = await navigator.storage.estimate(); return ` (Speicher der App: ${Math.round(e.usage / 1e6)} MB belegt, erlaubt ${Math.round(e.quota / 1e6)} MB)`; } catch (e) { return ''; }
}
function tx(store, mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s);
    t.oncomplete = () => res(out && 'result' in out ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  }));
}
export const putFile = (k, blob) => tx('files', 'readwrite', s => s.put(blob, k));
export const getFile = k => tx('files', 'readonly', s => s.get(k));
export const putMeta = (k, v) => tx('meta', 'readwrite', s => s.put(v, k));
export const getMeta = k => tx('meta', 'readonly', s => s.get(k));
export const clearAll = () => Promise.all([tx('files', 'readwrite', s => s.clear()), tx('meta', 'readwrite', s => s.clear())]);
export const fileKeys = () => tx('files', 'readonly', s => s.getAllKeys());

// Read a STORED (uncompressed) zip directly from the File via slices: no full load into memory.
async function readU8(file, start, len) { return new Uint8Array(await file.slice(start, start + len).arrayBuffer()); }
export async function listZip(file) {
  const tailLen = Math.min(file.size, 70000), tail = await readU8(file, file.size - tailLen, tailLen);
  const dv = new DataView(tail.buffer);
  let e = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Keine gültige ZIP-Datei');
  let count = dv.getUint16(e + 10, true), cdSize = dv.getUint32(e + 12, true), cdOff = dv.getUint32(e + 16, true);
  if (cdOff === 0xffffffff || count === 0xffff) { // zip64
    const l = e - 20; if (dv.getUint32(l, true) !== 0x07064b50) throw new Error('ZIP64 nicht lesbar');
    const z64off = Number(dv.getBigUint64(l + 8, true)); const z = new DataView((await readU8(file, z64off, 56)).buffer);
    count = Number(z.getBigUint64(32, true)); cdSize = Number(z.getBigUint64(40, true)); cdOff = Number(z.getBigUint64(48, true));
  }
  const cd = await readU8(file, cdOff, cdSize), c = new DataView(cd.buffer), dec = new TextDecoder();
  const out = []; let p = 0;
  for (let i = 0; i < count; i++) {
    if (c.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP-Verzeichnis beschädigt');
    const method = c.getUint16(p + 10, true); let size = c.getUint32(p + 20, true);
    const nl = c.getUint16(p + 28, true), xl = c.getUint16(p + 30, true), cl = c.getUint16(p + 32, true);
    let off = c.getUint32(p + 42, true);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nl));
    if (size === 0xffffffff || off === 0xffffffff) { // zip64 extra
      let q = p + 46 + nl; const end = q + xl;
      while (q < end) { const id = c.getUint16(q, true), sz = c.getUint16(q + 2, true); if (id === 1) { let r = q + 4; if (c.getUint32(p + 24, true) === 0xffffffff) r += 8; if (size === 0xffffffff) { size = Number(c.getBigUint64(r, true)); r += 8; } if (off === 0xffffffff) off = Number(c.getBigUint64(r, true)); } q += 4 + sz; }
    }
    out.push({ name: name.normalize('NFC'), method, size, off });
    p += 46 + nl + xl + cl;
  }
  return out;
}
export async function importZip(file, onProgress) {
  const entries = (await listZip(file)).filter(e => !e.name.endsWith('/'));
  const bad = entries.find(e => e.method !== 0);
  if (bad) throw new Error('ZIP ist komprimiert (' + bad.name + '). Bitte das Original-Datenpaket verwenden.');
  try { await navigator.storage?.persist?.(); } catch (e) { /* optional */ }
  const total = entries.reduce((a, e) => a + e.size, 0); let done = 0, skipped = 0;
  let data = null;
  const lock = await navigator.wakeLock?.request('screen').catch(() => null); // iPad nicht einschlafen lassen
  try {
    for (const e of entries) {
      const h = new DataView((await readU8(file, e.off, 30)).buffer);
      const start = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const blob = file.slice(start, start + e.size, e.name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');
      if (e.name === 'data.json') data = JSON.parse(await blob.text());
      else if ((await getFile(e.name).catch(() => null))?.size === e.size) skipped++; // schon von einem früheren Versuch da
      else {
        onProgress?.(done / total, e.name + ' wird gespeichert …');
        // IndexedDB copies the slice into its own storage; bei Hänger einmal mit neuer Verbindung wiederholen
        try { await timeout(putFile(e.name, blob), 90000, 'hängt'); }
        catch (err) {
          await reconnect();
          try { await timeout(putFile(e.name, blob), 90000, 'hängt'); }
          catch (err2) { throw new Error(`Speichern von ${e.name} ${err2.message === 'hängt' ? 'hängt' : 'fehlgeschlagen: ' + (err2.message || err2.name)}${await storageInfo()}. App ganz schließen (nach oben wischen), neu öffnen und das Paket nochmal wählen – bereits Gespeichertes wird übersprungen.`); }
        }
      }
      done += e.size; onProgress?.(done / total, e.name + (skipped ? ` (${skipped} schon vorhanden)` : ''));
    }
  } finally { lock?.release?.().catch(() => {}); }
  if (!data) throw new Error('data.json fehlt im Paket');
  await putMeta('data', data);
  await putMeta('importedAt', new Date().toLocaleString('de-DE'));
  return data;
}
