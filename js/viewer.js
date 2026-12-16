// PDF viewer with tabs, page navigation, text highlights and diagram reading marks.
import * as pdfjsLib from '../vendor/pdfjs/pdf.min.mjs';
import { getFile } from './store.js';
import { esc, fmt } from './core.js';
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

class BlobRange extends pdfjsLib.PDFDataRangeTransport {
  constructor(blob) { super(blob.size, null); this.blob = blob; }
  requestDataRange(begin, end) {
    this.blob.slice(begin, end).arrayBuffer().then(b => this.onDataRange(begin, new Uint8Array(b)));
  }
}
const docCache = new Map(), textCache = new Map();
async function openDoc(D, id) {
  if (!docCache.has(id)) docCache.set(id, (async () => {
    const meta = D.docs[id]; if (!meta) throw new Error('Unbekanntes Dokument ' + id);
    const blob = await getFile(meta.file);
    if (!blob) throw new Error('Datei fehlt: ' + meta.file + ' – Datenpaket neu importieren');
    const opts = { isEvalSupported: false, disableFontFace: false, useSystemFonts: true };
    if (blob.size > 12e6) return pdfjsLib.getDocument({ ...opts, range: new BlobRange(blob), length: blob.size, rangeChunkSize: 1 << 18, disableAutoFetch: true, disableStream: true }).promise;
    return pdfjsLib.getDocument({ ...opts, data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  })());
  return docCache.get(id);
}
async function lines(pdf, id, pno) {
  const key = id + ':' + pno;
  if (!textCache.has(key)) textCache.set(key, (async () => {
    const page = await pdf.getPage(pno), tc = await page.getTextContent();
    const vp = page.getViewport({ scale: 1 });
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = pdfjsLib.Util.transform(vp.transform, it.transform);
      const h = Math.hypot(m[2], m[3]) || 8, dl = Math.hypot(m[0], m[1]) || 1;
      const dir = [m[0] / dl, m[1] / dl], up = [m[2] / h, m[3] / h], w = it.width;
      const bx = m[4], by = m[5];
      const xs = [bx, bx + dir[0] * w, bx + up[0] * h, bx + dir[0] * w + up[0] * h];
      const ys = [by, by + dir[1] * w, by + up[1] * h, by + dir[1] * w + up[1] * h];
      items.push({ str: it.str.normalize('NFC'), x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), k: -(bx * up[0] + by * up[1]), s: bx * dir[0] + by * dir[1] });
    }
    const groups = [];
    for (const it of items.sort((a, b) => a.k - b.k)) {
      const g = groups.find(g => Math.abs(g.k - it.k) < 3); if (g) g.items.push(it); else groups.push({ k: it.k, items: [it] });
    }
    for (const g of groups) { g.items.sort((a, b) => a.s - b.s); g.text = g.items.map(i => i.str).join(' '); g.compact = g.text.replace(/\s+/g, '').toLowerCase(); }
    return { lines: groups, w: vp.width, h: vp.height };
  })());
  return textCache.get(key);
}
const norm = s => String(s).normalize('NFC').replace(/\s+/g, '').toLowerCase().replace(/[‐‑–]/g, '-');
function findRow(L, row) {
  const n = norm(row);
  return L.lines.find(l => l.compact.startsWith(n)) || L.lines.find(l => l.compact.includes(n));
}
function boxes(L, hl) {
  const out = [];
  for (const h of hl || []) {
    if (h.row) {
      const line = findRow(L, h.row); if (!line) continue;
      out.push({ ...bbox(line.items), cls: 'hl-row' });
      for (const v of h.vals || []) {
        const vv = String(v).replace('.', ',');
        for (const it of line.items) if (it.str.split(/[\s()]+/).some(t => t === vv || t === String(v))) out.push({ ...it, cls: 'hl-val' });
      }
    } else if (h.t) {
      const n = norm(h.t);
      for (const line of L.lines) if (line.compact.includes(n)) {
        const it = line.items.filter(i => norm(i.str).includes(n) || n.includes(norm(i.str)) && norm(i.str).length > 2);
        out.push({ ...bbox(it.length ? it : line.items), cls: 'hl-val' });
        out.push({ x: 0, y: bbox(line.items).y - 4, w: L.w, h: bbox(line.items).h + 8, cls: 'hl-band' });
      }
    }
  }
  return out;
}
function bbox(items) {
  const x0 = Math.min(...items.map(i => i.x)), y0 = Math.min(...items.map(i => i.y));
  const x1 = Math.max(...items.map(i => i.x + i.w)), y1 = Math.max(...items.map(i => i.y + i.h));
  return { x: x0 - 2, y: y0 - 2, w: x1 - x0 + 4, h: y1 - y0 + 4 };
}
async function locate(D, pdf, ref) {
  const pages = ref.pages || [ref.page];
  const rowH = (ref.hl || []).find(h => h.row);
  if (rowH) for (const p of pages) { const L = await lines(pdf, ref.doc, p); if (findRow(L, rowH.row)) return p; }
  return pages[0];
}

export class Viewer {
  constructor(root, getData) {
    this.root = root; this.getData = getData; this.tabs = []; this.active = -1; this.zoom = 1;
    root.innerHTML = `<div class="vtabs" role="tablist"></div>
      <div class="vbar"><button class="b" data-a="prev" aria-label="vorherige Seite">‹</button><input class="pg" inputmode="numeric" aria-label="Seite"><span class="pgof"></span><button class="b" data-a="next" aria-label="nächste Seite">›</button>
      <span class="grow"></span><span class="vinfo"></span><button class="b" data-a="zout" aria-label="kleiner">−</button><button class="b" data-a="zin" aria-label="größer">+</button></div>
      <div class="vpage"><div class="vempty">Hier erscheinen die passenden Buchseiten, Tabellen und Musterlösungen – mit markierten Werten.</div></div>`;
    this.tabsEl = root.querySelector('.vtabs'); this.pageEl = root.querySelector('.vpage');
    root.querySelector('.vbar').addEventListener('click', e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a || this.active < 0) return;
      const t = this.tabs[this.active];
      if (a === 'prev') this.show(this.active, t.page - 1); if (a === 'next') this.show(this.active, t.page + 1);
      if (a === 'zin') { this.zoom = Math.min(3, this.zoom * 1.25); this.show(this.active, t.page); }
      if (a === 'zout') { this.zoom = Math.max(0.6, this.zoom / 1.25); this.show(this.active, t.page); }
    });
    root.querySelector('.pg').addEventListener('change', e => { if (this.active >= 0) this.show(this.active, parseInt(e.target.value, 10) || 1); });
    this.tabsEl.addEventListener('click', e => {
      const x = e.target.closest('[data-x]'); if (x) { this.close(+x.dataset.x); return; }
      const t = e.target.closest('[data-i]'); if (t) this.show(+t.dataset.i);
    });
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => this.active >= 0 && this.show(this.active, this.tabs[this.active].page), 200); }).observe(this.pageEl);
  }
  clear() { this.tabs = []; this.active = -1; this.renderTabs(); this.pageEl.innerHTML = '<div class="vempty">Keine Seite geöffnet.</div>'; }
  async open(ref, { focus = true } = {}) {
    if (!ref) return;
    const D = this.getData();
    if (!D.docs[ref.doc]) return;
    const key = ref.doc + ':' + (ref.page || ref.pages?.[0]) + ':' + (ref.label || '');
    let i = this.tabs.findIndex(t => t.key === key);
    if (i < 0) { this.tabs.push({ key, ref, page: null, title: ref.label || D.docs[ref.doc].title }); i = this.tabs.length - 1; }
    this.renderTabs();
    if (focus) await this.show(i);
  }
  close(i) { this.tabs.splice(i, 1); if (this.active >= this.tabs.length) this.active = this.tabs.length - 1; this.renderTabs(); if (this.active >= 0) this.show(this.active); else this.clear(); }
  renderTabs() {
    this.tabsEl.innerHTML = this.tabs.map((t, i) => `<div class="vtab${i === this.active ? ' on' : ''}" role="tab" data-i="${i}" title="${esc(t.title.replace(/<[^>]+>/g, ''))}"><span>${t.title}</span><button class="x" data-x="${i}" aria-label="Tab schließen">×</button></div>`).join('');
    this.tabsEl.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  async show(i, page) {
    const D = this.getData(), t = this.tabs[i]; if (!t) return;
    this.active = i; this.renderTabs();
    const token = (this.token = Symbol());
    this.pageEl.innerHTML = '<div class="vempty">Lade …</div>';
    try {
      const pdf = await openDoc(D, t.ref.doc);
      if (t.page == null) t.page = t.hlPage = await locate(D, pdf, t.ref);
      if (page) t.page = Math.max(1, Math.min(pdf.numPages, page));
      const p = await pdf.getPage(t.page);
      if (token !== this.token) return;
      const base = p.getViewport({ scale: 1 }), width = Math.max(300, this.pageEl.clientWidth - 16);
      const scale = width / base.width * this.zoom, vp = p.getViewport({ scale }), dpr = Math.min(2, window.devicePixelRatio || 1);
      const wrap = document.createElement('div'); wrap.className = 'pwrap'; wrap.style.width = vp.width + 'px'; wrap.style.height = vp.height + 'px';
      const cv = document.createElement('canvas'); cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
      wrap.appendChild(cv);
      const ov = document.createElement('div'); ov.className = 'ov'; wrap.appendChild(ov);
      this.pageEl.innerHTML = ''; this.pageEl.appendChild(wrap);
      await p.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
      if (token !== this.token) return;
      this.root.querySelector('.pg').value = t.page; this.root.querySelector('.pgof').textContent = '/ ' + pdf.numPages;
      const pr = t.ref.doc === 'rm' ? D.rmPrinted?.[t.page] : D.docs[t.ref.doc].pageOffset ? t.page - D.docs[t.ref.doc].pageOffset : null;
      this.root.querySelector('.vinfo').textContent = pr ? 'Buchseite ' + pr : '';
      if (t.page === t.hlPage) {
        const L = await lines(pdf, t.ref.doc, t.page), f = scale;
        let first = null;
        for (const b of boxes(L, t.ref.hl)) { const el = document.createElement('div'); el.className = 'hl ' + b.cls; Object.assign(el.style, { left: b.x * f + 'px', top: b.y * f + 'px', width: b.w * f + 'px', height: b.h * f + 'px' }); ov.appendChild(el); if (!first && b.cls !== 'hl-band') first = el; }
        for (const m of t.ref.marks || []) first = this.mark(ov, D.calib[m.calib], m, vp) || first;
        if (first) first.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    } catch (e) {
      this.pageEl.innerHTML = `<div class="vempty err">${esc(e.message || e)}</div>`;
    }
  }
  mark(ov, c, m, vp) {
    if (!c) return null;
    const W = vp.width, H = vp.height;
    const fx = v => c.xlog ? (Math.log10(v) - Math.log10(c.xv[0])) / (Math.log10(c.xv[1]) - Math.log10(c.xv[0])) : (v - c.xv[0]) / (c.xv[1] - c.xv[0]);
    const fy = v => (v - c.yv[0]) / (c.yv[1] - c.yv[0]);
    const X = v => (c.x0 + (c.x1 - c.x0) * fx(v)) * W, Y = v => (c.y0 + (c.y1 - c.y0) * fy(v)) * H;
    const box = document.createElement('div'); box.className = 'hl hl-plot';
    const xl = Math.min(c.x0, c.x1) * W, yt = Math.min(c.y0, c.y1) * H;
    Object.assign(box.style, { left: xl - 6 + 'px', top: yt - 6 + 'px', width: Math.abs(c.x1 - c.x0) * W + 12 + 'px', height: Math.abs(c.y1 - c.y0) * H + 12 + 'px' });
    ov.appendChild(box);
    if (m.x != null && Number.isFinite(m.x)) {
      const v = document.createElement('div'); v.className = 'mk mk-v'; Object.assign(v.style, { left: X(m.x) + 'px', top: yt + 'px', height: Math.abs(c.y1 - c.y0) * H + 'px' }); ov.appendChild(v);
      const lab = document.createElement('div'); lab.className = 'mk-lab'; lab.textContent = fmt(m.x); Object.assign(lab.style, { left: X(m.x) + 4 + 'px', top: Math.max(c.y0, c.y1) * H - 18 + 'px' }); ov.appendChild(lab);
    }
    if (m.y != null && Number.isFinite(m.y)) {
      const h = document.createElement('div'); h.className = 'mk mk-h'; Object.assign(h.style, { left: xl + 'px', top: Y(m.y) + 'px', width: Math.abs(c.x1 - c.x0) * W + 'px' }); ov.appendChild(h);
      const lab = document.createElement('div'); lab.className = 'mk-lab'; lab.textContent = '≈ ' + fmt(m.y, 2); Object.assign(lab.style, { left: xl + 4 + 'px', top: Y(m.y) - 18 + 'px' }); ov.appendChild(lab);
    }
    return box;
  }
}
