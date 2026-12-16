// Schreibt eine Datei in Stücken in den privaten Dateispeicher der App (OPFS). Läuft als Worker,
// weil Safari das schnelle synchrone Schreiben (createSyncAccessHandle) nur in Workern erlaubt.
const CHUNK = 4 * 1024 * 1024;
self.onmessage = async ({ data: { id, name, blob } }) => {
  let h;
  try {
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(name, { create: true });
    if (!fh.createSyncAccessHandle) throw Object.assign(new Error('OPFS-Schreiben nicht unterstützt'), { name: 'NotSupportedError' });
    h = await fh.createSyncAccessHandle();
    await h.truncate(0);
    for (let o = 0; o < blob.size; o += CHUNK) {
      const buf = new Uint8Array(await blob.slice(o, o + CHUNK).arrayBuffer());
      let n;
      try { n = await h.write(buf, { at: o }); }
      catch (e) { await h.close(); h = await fh.createSyncAccessHandle(); n = await h.write(buf, { at: o }); } // einmal neu ansetzen
      if (n !== buf.length) throw new Error(`nur ${n} von ${buf.length} Bytes geschrieben (Speicher voll?)`);
    }
    await h.flush();
    self.postMessage({ id, ok: true, size: await h.getSize() });
  } catch (e) {
    self.postMessage({ id, ok: false, err: `${e?.name || 'Error'}: ${e?.message || e}` , unsupported: e?.name === 'NotSupportedError' });
  } finally {
    try { await h?.close(); } catch (e) { /* schon zu */ }
  }
};
