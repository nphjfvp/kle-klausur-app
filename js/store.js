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
    t.oncomplete = () => res(out && 'result' in out ? out.result : out); t.onerror = () => rej(t.error || new Error('Speichern abgebrochen')); t.onabort = () => rej(t.error || new Error('Speichern abgebrochen'));
  }));
}
export const putFile = (k, blob) => tx('files', 'readwrite', s => s.put(blob, k));
export const putMeta = (k, v) => tx('meta', 'readwrite', s => s.put(v, k));
export const getMeta = k => tx('meta', 'readonly', s => s.get(k));

// PDFs liegen als echte Dateien im privaten Dateispeicher (OPFS); IndexedDB nur als Rückfall für alte Geräte.
const opfsName = k => k.replace(/\//g, '__');
const opfsRoot = () => navigator.storage.getDirectory();
async function opfsGet(k) { try { return await (await (await opfsRoot()).getFileHandle(opfsName(k))).getFile(); } catch (e) { return null; } }
async function opfsKeys() { const out = []; try { for await (const n of (await opfsRoot()).keys()) out.push(n.replace(/__/g, '/')); } catch (e) { /* kein OPFS */ } return out; }
let worker, seq = 0;
function opfsPut(name, blob, ms) {
  worker ??= new Worker('js/opfs-worker.js');
  const id = ++seq, w = worker;
  return new Promise((res, rej) => {
    const t = setTimeout(() => { w.terminate(); if (worker === w) worker = null; rej(new Error('hängt')); }, ms);
    const on = ({ data }) => { if (data.id !== id) return; clearTimeout(t); w.removeEventListener('message', on); data.ok ? res(data.size) : rej(Object.assign(new Error(data.err), { unsupported: data.unsupported })); };
    w.addEventListener('message', on);
    w.onerror = e => { clearTimeout(t); rej(new Error('Worker: ' + (e.message || 'Fehler'))); };
    w.postMessage({ id, name: opfsName(name), blob });
  });
}
async function opfsWorks() {
  if (!navigator.storage?.getDirectory || typeof Worker === 'undefined') return false;
  try { await opfsPut('_probe', new Blob(['ok']), 15000); await (await opfsRoot()).removeEntry('_probe'); return true; } catch (e) { console.warn('OPFS nicht nutzbar', e); return false; }
}
export const getFile = async k => (await opfsGet(k)) || tx('files', 'readonly', s => s.get(k));
export const fileKeys = async () => [...await opfsKeys(), ...await tx('files', 'readonly', s => s.getAllKeys()).catch(() => [])];
export async function clearAll() {
  await Promise.all([tx('files', 'readwrite', s => s.clear()), tx('meta', 'readwrite', s => s.clear())]);
  try { const r = await opfsRoot(); for (const n of await opfsKeys()) await r.removeEntry(n.replace(/\//g, '__')); } catch (e) { /* kein OPFS */ }
}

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
  const useOpfs = await opfsWorks();
  if (useOpfs) await tx('files', 'readwrite', s => s.clear()).catch(() => {}); // Reste alter Versuche aus IndexedDB freigeben
  const save = async (name, blob) => {
    if (useOpfs) { const n = await opfsPut(name, blob, 60000 + blob.size / 1e3); if (n !== blob.size) throw new Error(`nur ${n} von ${blob.size} Bytes gespeichert`); return; }
    try { await timeout(putFile(name, blob), 90000, 'hängt'); }
    catch (err) { await reconnect(); await timeout(putFile(name, blob), 90000, 'hängt'); } // iPad-WebKit: einmal mit neuer Verbindung wiederholen
  };
  try {
    for (const e of entries) {
      const h = new DataView((await readU8(file, e.off, 30)).buffer);
      const start = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const blob = file.slice(start, start + e.size, e.name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');
      if (e.name === 'data.json') data = JSON.parse(await blob.text());
      else if ((await getFile(e.name).catch(() => null))?.size === e.size) skipped++; // schon von einem früheren Versuch da
      else {
        onProgress?.(done / total, e.name + ' wird gespeichert …');
        try { await save(e.name, blob); }
        catch (err) { throw new Error(`Speichern von ${e.name} ${err?.message === 'hängt' ? 'hängt' : 'fehlgeschlagen: ' + (err?.message || err?.name || err)} [${useOpfs ? 'Dateispeicher' : 'IndexedDB'}]${await storageInfo()}. App ganz schließen (nach oben wischen), neu öffnen und das Paket nochmal wählen – bereits Gespeichertes wird übersprungen.`); }
      }
      done += e.size; onProgress?.(done / total, e.name + (skipped ? ` (${skipped} schon vorhanden)` : ''));
    }
  } finally { lock?.release?.().catch(() => {}); }
  if (!data) throw new Error('data.json fehlt im Paket');
  await putMeta('data', data);
  await putMeta('importedAt', new Date().toLocaleString('de-DE'));
  return data;
}
