// Shared helpers: number formatting, symbols, references, material lookup, standard tables.
export const lg = Math.log10;
export const PI = Math.PI;

export function fmt(x, dec) {
  if (x === null || x === undefined || Number.isNaN(x)) return '–';
  if (!Number.isFinite(x)) return '∞';
  const a = Math.abs(x);
  if (dec === undefined) dec = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4;
  return x.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: dec });
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// symbol with subscript: s('σ','ba') -> σ<sub>ba</sub>
export const s = (base, sub) => sub ? `${base}<sub>${sub}</sub>` : base;
export const u = unit => unit ? `<span class="unit">${unit}</span>` : '';

// one calculation line: "sym = formula = substitution = result unit"
export function eq(sym, formula, subst, val, unit, dec) {
  const parts = [sym];
  if (formula) parts.push(formula);
  if (subst) parts.push(subst);
  parts.push(`<b>${fmt(val, dec)}</b>${unit ? ' ' + u(unit) : ''}`);
  return parts.join(' = ');
}

export class Steps {
  constructor() { this.steps = []; this.answers = []; this.warnings = []; this.related = []; }
  add(id, title) { const st = { id, title, rows: [], refs: [], notes: [] }; this.steps.push(st); this.cur = st; return this; }
  row(html) { this.cur.rows.push(html); return this; }
  note(html) { this.cur.notes.push(html); return this; }
  ref(r) { if (r) this.cur.refs.push(r); return this; }
  answer(id, label, html, ok) { this.answers.push({ id, label, html, ok }); return this; }
  warn(t) { this.warnings.push(t); return this; }
}

// ---------- references into the documents ----------
export function makeRefs(D) {
  return {
    eq(n, extra) {
      const page = D.eqPages[n];
      return page && { doc: 'rm', page, label: `RM Gl. (${n})${extra ? ' ' + extra : ''}`, hl: [{ t: `(${n})` }] };
    },
    eqs(list, label) {
      const pages = list.map(n => D.eqPages[n]).filter(Boolean);
      return pages.length && { doc: 'rm', page: pages[0], label: label || 'RM Gl. ' + list.map(n => `(${n})`).join(' '), hl: list.map(n => ({ t: `(${n})` })) };
    },
    tb(id, row, vals, label) {
      const pages = D.tbPages[id] || [];
      return pages.length && { doc: 'rm', pages, page: pages[0], label: label || `RM TB ${id}`, hl: row ? [{ row, vals: (vals || []).map(String) }] : [{ t: `TB ${id}` }] };
    },
    diag(key, x, y, label) {
      const c = D.calib[key];
      return c && { doc: 'rm', page: c.page, label: label || `RM TB ${key.replace(/_.*/, '')} – ${c.label}`, marks: [{ calib: key, x, y }] };
    },
    page(doc, page, label, hl) { return { doc, page, label, hl }; },
  };
}

// ---------- materials ----------
export function findMaterial(D, name) {
  if (!name) return null;
  const n = name.replace(/\s+/g, '').toUpperCase().replace(/^EN-?/, '');
  const norm = x => x.replace(/\s+/g, '').toUpperCase().replace(/^EN-?/, '');
  let m = D.steels.find(s => norm(s.name) === n);
  if (!m && D.steelAliases) { const a = Object.keys(D.steelAliases).find(k => norm(k) === n); if (a) m = D.steels.find(s => s.name === D.steelAliases[a]); }
  if (m) return { ...m, kind: 'steel', E: 210000, nu: 0.3 };
  const c = D.casts.find(c => norm(c.name) === n || (c.alias || []).some(a => norm(a) === n));
  if (c) return { ...c, kind: 'cast', nu: c.group === 'GJL' ? 0.25 : c.group === 'GS' ? 0.3 : 0.28 };
  return null;
}
export function materialNames(D) {
  return [...D.steels.map(s => s.name), ...D.casts.map(c => c.name)];
}

// technological size factor K_t (TB 3-11a/b). which: 'Rm' or 'Re'
export function Kt(mat, d, which = 'Rm') {
  if (!mat || !d) return { K: 1, curve: '' };
  let K = 1, curve = '', formula = '', approx = false;
  if (mat.kind === 'cast') {
    const g = mat.group;
    if (g === 'GJL') { K = d <= 7.5 ? 1.207 : 1.207 * Math.pow(d / 7.5, -0.1922); curve = 'TB 3-11b Kurve 5 (GJL)'; formula = 'K<sub>t</sub> ≈ 1,207·(d/7,5 mm)<sup>−0,1922</sup>'; }
    else if (g === 'GS') { const k = which === 'Re' ? 0.3 : 0.15; K = d <= 100 ? 1 : 1 - k * lg(d / 100); curve = `TB 3-11b Kurve ${which === 'Re' ? 2 : 1} (Stahlguss)`; approx = true; }
    else if (g === 'GJS') { K = d <= 60 ? 1 : 1 - 0.15 * lg(d / 60); curve = 'TB 3-11b Kurve 3 (GJS)'; approx = true; }
    else { K = d <= 15 ? 1 : 1 - 0.12 * lg(d / 15); curve = 'TB 3-11b Kurve 4 (GJM)'; approx = true; }
    return { K: Math.min(K, 1.2), curve, formula, approx };
  }
  const grp = mat.group;
  let c;
  if (grp === 'Vergütungsstahl') c = which === 'Re' ? { n: 4, k: 0.34, d0: 16, min: 0.6 } : { n: 3, k: 0.26, d0: 16, min: 0.67 };
  else if (grp === 'Einsatzstahl') c = { n: 5, k: 0.41, d0: 16, min: 0.57 };
  else if (grp === 'Nitrierstahl') c = { n: 1, k: 0.23, d0: 100, min: 0.89 };
  else c = which === 'Re' ? { n: 2, k: 0.26, d0: 32, min: 0.75 } : { n: 1, k: 0.23, d0: 100, min: 0.89 };
  K = d <= c.d0 ? 1 : Math.max(c.min, 1 - c.k * lg(d / c.d0));
  return { K, curve: `TB 3-11a Kurve ${c.n}`, formula: `K<sub>t</sub> = 1 − ${fmt(c.k)}·lg(d/${c.d0} mm)` + (d <= c.d0 ? ` (d ≤ ${c.d0} mm → 1)` : ''), approx: false };
}
// equivalent diameter of a hub / wall (TB 3-11e)
export function dEquivalent(mat, t) {
  const twoT = mat && (mat.kind === 'cast' ? mat.group !== 'GS' : ['Vergütungsstahl', 'Einsatzstahl', 'Nitrierstahl'].includes(mat.group));
  return { d: twoT ? 2 * t : t, rule: twoT ? 'd = 2·t' : 'd = t' };
}
// TB 3-2 / 3-13 constants by material group
export function matConst(mat) {
  const g = mat?.kind === 'cast' ? mat.group : 'steel';
  return TAB.MAT[g] || TAB.MAT.steel;
}
export function KO(mat, Rm, Rz) {
  const c = matConst(mat);
  const KOs = Rz <= 1 ? 1 : 1 - c.KOa * lg(Rz) * (lg(Rm / c.KOref) - 1);
  return { KOs, KOt: c.KOt[0] * KOs + c.KOt[1], c };
}
export const Kg = d => d <= 7.5 ? 1 : d >= 150 ? 0.8 : 1 - 0.2 * lg(d / 7.5) / lg(20);

// ---------- ISO 286 tables (µm) ----------
// Tabellenwerte (ISO 286, Werkstoffkonstanten, μ, X/Y) kommen aus dem privaten Datenpaket (data.json → tables)
export const TAB = {};
export function itValue(d, grade) {
  const i = TAB.IT_RANGES.findIndex(r => d <= r);
  if (i < 0 || grade < 1 || grade > 18) return null;
  return TAB.IT[i][grade - 1];
}
// shaft fundamental deviations (µm). Upper es for a–h, lower ei for k–zc. Sub-ranges per ISO 286-1 (TB 2-2).
export const SHAFT_LETTERS = ['c', 'd', 'e', 'f', 'g', 'h', 'k', 'm', 'n', 'p', 'r', 's', 't', 'u', 'x', 'z', 'za', 'zb', 'zc'];
function srIdx(d) { return TAB.SR.findIndex(r => d <= r); }
// returns {es, ei} in µm for shaft, e.g. ('s',6)
export function shaftDev(d, letter, grade) {
  const i = srIdx(d), it = itValue(d, grade);
  if (i < 0 || it == null) return null;
  if (letter === 'js') return { es: it / 2, ei: -it / 2 };
  if (letter === 'j') { const ei = grade <= 6 ? TAB.J5[i] : TAB.J7[i]; return { ei, es: ei + it }; }
  let v = TAB.SH[letter]?.[i];
  if (v == null) return null;
  if (letter === 'k' && (grade < 4 || grade > 7)) v = 0;
  if ('cdefgh'.includes(letter)) return { es: v, ei: v - it };
  return { ei: v, es: v + it };
}
// hole deviations via ISO rules (mirror of shaft, with Δ correction for K..ZC at small grades)
export function holeDev(d, letter, grade) {
  const L = letter.toLowerCase(), it = itValue(d, grade);
  if (it == null) return null;
  if (L === 'js') return { ES: it / 2, EI: -it / 2 };
  if ('cdefgh'.includes(L)) { const v = TAB.SH[L][srIdx(d)]; return { EI: -v, ES: -v + it }; }
  const delta = grade >= 3 && grade <= 8 ? it - itValue(d, grade - 1) : 0;
  let ES;
  if (L === 'k') ES = grade <= 8 ? -TAB.SH.k[srIdx(d)] + delta : 0;
  else if (L === 'm') ES = -TAB.SH.m[srIdx(d)] + (grade <= 8 ? delta : 0);
  else if (L === 'n') ES = grade <= 8 ? -TAB.SH.n[srIdx(d)] + delta : 0;
  else { const v = TAB.SH[L]?.[srIdx(d)]; if (v == null) return null; ES = -v + (grade <= 7 ? delta : 0); }
  return { ES, EI: ES - it };
}
