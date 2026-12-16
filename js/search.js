// Aufgabensuche: findet zu abgetipptem Aufgabentext die passende Aufgabe in Aufgabensammlungen,
// Altklausuren, Büchern und Folien. Index (search.json) kommt aus dem privaten Datenpaket.
import { getFile } from './store.js';

const FOLD = { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss' };
// muss build_search.py:norm entsprechen
export function norm(s) {
  s = String(s).normalize('NFKC').toLowerCase().replace(/[äöüß]/g, c => FOLD[c]).normalize('NFKD').replace(/[̀-ͯ]/g, '');
  return s.split(/[^a-z0-9]+/).filter(w => w.length >= 2).map(w => (w.length > 7 && /^[a-z]+$/.test(w) ? w.slice(0, 7) : w));
}

let idx = null;
async function load() {
  if (!idx) idx = (async () => {
    const f = await getFile('search.json');
    if (!f) throw new Error('Suchindex fehlt – bitte das Datenpaket neu laden.');
    const { units } = JSON.parse(new TextDecoder().decode(await f.arrayBuffer()));
    const df = new Map(), sets = units.map(u => new Set(u[6].split(' ')));
    for (const s of sets) for (const w of s) df.set(w, (df.get(w) || 0) + 1);
    return { units, sets, df, N: units.length };
  })().catch(e => { idx = null; throw e; });
  return idx;
}
const year = h => +(h.label.match(/(?:19|20)\d\d/)?.[0] || 0);
export const warmUp = () => load().catch(() => {});

// Ergebnis: [{ score 0..1, doc, page, kind, label, sol: [{doc,page,label,hl}], snippet }]
export async function findTasks(q, max = 8) {
  const { units, sets, df, N } = await load();
  const words = norm(q);
  if (words.length < 3) return [];
  const qs = [...new Set(words)], idf = w => Math.log(1 + N / (1 + (df.get(w) || 0)));
  const wsum = qs.reduce((a, w) => a + idf(w), 0);
  const cand = [];
  for (let i = 0; i < units.length; i++) {
    let sc = 0; const s = sets[i];
    for (const w of qs) if (s.has(w)) sc += idf(w);
    sc /= wsum; if (sc > 0.3) cand.push([sc, i]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  // Wortpaare in gleicher Reihenfolge: trennt die echte Aufgabe von Seiten, die nur dieselben Wörter enthalten
  const pairs = words.slice(1).map((w, k) => ` ${words[k]} ${w} `);
  return cand.slice(0, 80).map(([sc, i]) => {
    const u = units[i], t = ` ${u[6]} `, s = sets[i];
    // Tippfehler: fehlende Wörter mit gleichem Anfang zählen zum Teil
    for (const w of qs) if (w.length >= 5 && !s.has(w) && t.includes(' ' + w.slice(0, 5))) sc += 0.7 * idf(w) / wsum;
    const pr = pairs.length ? pairs.filter(p => t.includes(p)).length / pairs.length : sc;
    return { score: (0.5 * sc + 0.5 * pr) * (u[2] === 'page' ? 0.97 : 1), doc: u[0], page: u[1], kind: u[2], label: u[3], sol: u[4], snippet: u[5], text: u[7] || '' };
  }).sort((a, b) => Math.round(b.score * 50) - Math.round(a.score * 50) || year(b) - year(a)).slice(0, max); // gleich gut: neueste Auflage zuerst
}
