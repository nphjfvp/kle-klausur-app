// Recognise the task type and the given values from exam text (typed, pasted, iPad Live Text or OCR).
const N = '(-?\\d+(?:[.,]\\d+)?)';
const toNum = s => parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));

function grab(text, re, unitMap) {
  const m = text.match(re); if (!m) return null;
  let v = toNum(m[1]);
  if (unitMap && m[2]) { const f = unitMap[m[2].toLowerCase()]; if (f) v *= f; }
  return v;
}
// "10 5" / "105" printed without superscript → 10^5 when it is obviously an exponent
function powerOf10(raw) {
  const s = String(raw).replace(/\s/g, '');
  if (/^10\^?\d$/.test(s)) return Math.pow(10, +s.slice(-1));
  if (/^\d+(?:[.,]\d+)?e\d+$/i.test(s)) return toNum(s);
  return toNum(s);
}
const loadWord = w => /wechsel/i.test(w) ? 'wechselnd' : /schwell/i.test(w) ? 'schwellend' : /statisch|ruhend|konstant/i.test(w) ? 'statisch' : null;

export function typeScores(t) {
  const s = t.toLowerCase();
  const score = {
    dauer: (s.match(/dauerfestigkeit|gestalt(wechsel|ausschlag)|konstruktionsfaktor|festigkeitslehre|sicherheit gegen dauerbruch|kerbwirkung/g) || []).length * 2,
    passfeder: (s.match(/passfeder|paßfeder/g) || []).length * 2,
    press: (s.match(/pressverband|querpress|längspress|übermaß|fugenpressung|haftmaß/g) || []).length * 2,
    lager: (s.match(/wälzlager|rillenkugellager|lebensdauer|l10|tragzahl/g) || []).length * 2,
    bolzen: (s.match(/bolzen/g) || []).length * 2,
    passung: (s.match(/\b\d+\s?[A-Z]\d{1,2}\s?\/\s?[a-z]{1,2}\d{1,2}\b/g) || []).length,
  };
  return Object.entries(score).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).map(e => e[0]);
}
export const detectType = t => typeScores(t)[0] || null;

export function parseTask(text, D, force) {
  const t = text.normalize('NFKC').replace(/[‐‑–—]/g, '-').replace(/\u00a0/g, ' ').replace(/×/g, 'x');
  const candidates = typeScores(t);
  const type = force || candidates[0] || null;
  const v = {}, found = [];
  const set = (k, val, label) => { if (val != null && Number.isFinite(val) || typeof val === 'string' && val) { v[k] = typeof val === 'number' ? String(+val.toFixed(6)).replace('.', ',') : val; found.push(label || k); } };
  const mm = { mm: 1, cm: 10, m: 1000 };
  // materials (longest names first, so "E295GC" wins over "E295")
  const names = (D ? [...D.steels.map(s => s.name), ...D.casts.flatMap(c => [c.name, ...(c.alias || [])])] : []).sort((a, b) => b.length - a.length);
  const findMat = s => { if (!s) return null; const c = s.replace(/\s+/g, '').toUpperCase(); return names.find(n => c.includes(n.replace(/\s+/g, '').toUpperCase().replace(/^EN-/, ''))) || null; };
  const allMats = [];
  for (const n of names) { const re = new RegExp(n.replace(/^EN-/, '(?:EN-?)?').replace(/[.*+?()[\]\\]/g, '\\$&').replace(/-/g, '\\s?-?\\s?'), 'i'); const m = t.match(re); if (m && !allMats.some(a => a.n.includes(n) || n.includes(a.n) && a.i === m.index)) allMats.push({ n, i: m.index }); }
  const roleMat = role => { for (const m of t.matchAll(new RegExp('(?:' + role + ')\\s*[:=]\\s*([A-Z0-9][A-Za-z0-9 \\-]{2,20})', 'gi'))) { const f = findMat(m[1]); if (f) return f; } return null; };

  const d = grab(t, new RegExp('(?<![A-Za-z])d\\s*=\\s*' + N + '\\s*(mm|cm)?'), mm);
  const Dg = grab(t, new RegExp('\\bD\\s*=\\s*' + N + '\\s*(mm|cm)?'), mm);
  const R = grab(t, new RegExp('(?:Radius[^=\\n]{0,25}|\\bR)\\s*=\\s*' + N + '\\s*mm', 'i'));
  const Rz = grab(t, new RegExp('R\\s?[zZ]\\s*=\\s*' + N));
  const KA = grab(t, new RegExp('K\\s?[Aa-]\\s*=\\s*' + N)) ?? grab(t, new RegExp('Anwendungsfaktor[^=\\n]{0,15}=\\s*' + N, 'i'));
  const KV = grab(t, new RegExp('K\\s?[vV]\\s*=\\s*' + N));
  const Tunit = { nm: 1, knm: 1000, nmm: 0.001 };
  const T = grab(t, new RegExp('(?:Torsionsmoment|Drehmoment|\\bT(?!\\s?max)(?:\\s?nenn)?)[^=\\n]{0,20}=\\s*' + N + '\\s*(kNm|Nm|Nmm)', 'i'), Tunit);
  const Tmax = grab(t, new RegExp('T\\s?max\\s*=\\s*' + N + '\\s*(kNm|Nm)', 'i'), Tunit);
  const Mb = grab(t, new RegExp('(?:Biegemoment|M\\s?[bB])(?![\\s]?[ma]\\s*=)[^=\\n]{0,15}=\\s*' + N + '\\s*(kNm|Nm|Nmm)', 'i'), Tunit);
  const Mbm = grab(t, new RegExp('M\\s?bm\\s*=\\s*' + N + '\\s*(kNm|Nm)', 'i'), Tunit);
  const Mba = grab(t, new RegExp('M\\s?ba\\s*=\\s*' + N + '\\s*(kNm|Nm)', 'i'), Tunit);
  const Ta = grab(t, new RegExp('\\bT\\s?a\\s*=\\s*' + N + '\\s*(kNm|Nm)', 'i'), Tunit);
  const Tm = grab(t, new RegExp('\\bT\\s?m\\s*=\\s*' + N + '\\s*(kNm|Nm)', 'i'), Tunit);
  const P = grab(t, new RegExp('\\bP\\s*=\\s*' + N + '\\s*(kW|W)', 'i'), { kw: 1, w: 0.001 });
  const n = grab(t, new RegExp('(?:Drehzahl[^=\\n]{0,10}|\\bn)\\s*=\\s*' + N + '\\s*(?:\\[?\\s*(?:min|1/min|U/min))', 'i'));
  const v_ = grab(t, new RegExp('(?:geschwindigkeit[^=\\n]{0,30}|\\bv)\\s*(?:=|beträgt)\\s*' + N + '\\s*m/s', 'i'));
  const Fu = { n: 1, kn: 1000 };
  const F = grab(t, new RegExp('(?:Kraft|\\bF\\s?(?:eq|A\\.?\\s?eq|RN|nenn|N|P|A)?)\\s*=\\s*' + N + '\\s*(kN|N)\\b', 'i'), Fu);
  const lF = grab(t, new RegExp('(?:Hebelarm|Abstand[^=\\n]{0,30}?\\bl\\s?\\w?|(?<![A-Za-z])l\\s?[F1]?)\\s*=\\s*' + N + '\\s*mm'));
  const NLm = t.match(/N\s?L\s*=\s*(10\s?\^?\s?\d|\d+(?:[.,]\d+)?(?:e\d+)?)/i) || t.match(/Bei\s+(10\s?\^?\s?\d|\d+)\s+(?:Anfahr|Lastspitzen)/i);
  const tN = grab(t, new RegExp('(?:Nabendicke[^=\\n]{0,10}|\\bt\\s?N?)\\s*(?:=|≈)\\s*' + N + '\\s*mm', 'i'));
  const DN = grab(t, new RegExp('(?:Nabe[^=\\n]{0,15}|D\\s?N)\\s*=\\s*' + N + '\\s*mm', 'i'));
  const Lh = grab(t, new RegExp('(?:L\\s?10\\s?h[^=\\n]{0,10}=\\s*|Lebensdauer von\\s*|mindestens\\s*)' + N.replace('(?:[.,]\\d+)?', "(?:[.,'’]\\d+)*") + '\\s*(?:\\[?\\s*h|Betriebsstunden|Stunden)', 'i'));
  const bearing = t.match(/\b(6[0-4]\d{2})\b/);
  const fit = t.match(/\b(\d+)\s?([A-Z])(\d{1,2})\s?\/\s?([a-z]{1,2})(\d{1,2})\b/);

  if (type === 'dauer') {
    set('d', d, 'd'); if (Dg) set('D', Dg, 'D'); if (R) set('R', R, 'R'); if (Rz) set('Rz', Rz, 'Rz'); if (KA) set('KA', KA, 'K_A'); if (KV) set('KV', KV, 'K_V');
    const mat = roleMat('Wellenwerkstoff|Werkstoff') || allMats[0]?.n; if (mat) set('mat', mat, 'Werkstoff');
    const roh = grab(t, new RegExp('Rohling[^\\n]{0,40}?' + N + '\\s*mm', 'i')); if (roh) set('dRoh', roh, 'Rohteil-Ø');
    if (/querbohrung|stift/i.test(t)) { v.notch = 'querb'; found.push('Querbohrung'); const r = grab(t, new RegExp('(?:Stift-?Radius|\\br)\\s*=\\s*' + N + '\\s*mm', 'i')); if (r) set('dB', 2 * r, 'd_B'); }
    else if (/quernut|passfedernut|nut\b/i.test(t)) { v.notch = 'quernut'; found.push('Nut'); }
    else if (/absatz|übergangsradius|radius am/i.test(t)) { v.notch = 'absatz'; found.push('Absatz'); }
    else if (/aufgepresst|pressverband/i.test(t)) { v.notch = 'pressHu'; found.push('Pressverband'); }
    const bw = t.match(/Biegung[^.\n]{0,40}?(wechselnd|schwellend|statisch)/i) || t.match(/(wechselnd|schwellend|statisch)[^.\n]{0,20}Biegung/i);
    const tw = t.match(/Torsion[^.\n]{0,60}?(wechselnd|schwellend|statisch)/i) || t.match(/(wechselnd|schwellend|statisch)[^.\n]{0,25}Torsion/i);
    if (Mbm != null || Mba != null) { v.MbMode = 'getrennt'; set('Mbm', Mbm || 0, 'M_bm'); set('Mba', Mba || 0, 'M_ba'); }
    else { if (bw) v.MbMode = loadWord(bw[1]); if (Mb != null) set('Mb', Mb, 'M_b'); else if (F && lF) { v.MbFromF = true; set('F', F, 'F'); set('l', lF, 'Hebelarm'); } }
    if (Ta != null || Tm != null) { if (Tm != null || !/rein\s+wechselnd|wechselnd/i.test(t)) { v.TMode = 'getrennt'; set('Tm', Tm || 0, 'T_m'); set('Ta', Ta || 0, 'T_a'); } else { v.TMode = 'wechselnd'; set('T', Ta, 'T_a'); } }
    else { if (tw) v.TMode = loadWord(tw[1]); if (T != null) set('T', T, 'T'); else if (P && n) { v.TfromP = true; set('P', P, 'P'); set('n', n, 'n'); } }
    if (!v.TMode && T == null && !P) { v.TMode = 'statisch'; v.T = '0'; }
  } else if (type === 'passfeder') {
    const dd = grab(t, new RegExp('(?:Absatz|Wellen?absatz)[^=\\n]{0,20}d\\s*=\\s*' + N, 'i')) || d; set('d', dd, 'd');
    if (T != null) set('T', T, 'T'); if (Tmax != null) set('Tmax', Tmax, 'T_max'); if (KA) set('KA', KA, 'K_A');
    const fac = t.match(/(\d+(?:[.,]\d+)?)\s*-?\s*(?:mal|x)\s*(?:der\s*)?Nenn/i); if (fac) set('TmaxFactor', toNum(fac[1]), 'Lastspitzen-Faktor');
    if (NLm) set('NL', powerOf10(NLm[1]), 'N_L');
    const mw = roleMat('Welle'), mn = roleMat('Nabe'), mp = roleMat('Passfeder');
    if (mw) set('matW', mw, 'Werkstoff Welle'); if (mn) set('matN', mn, 'Werkstoff Nabe'); if (mp) set('matP', mp, 'Werkstoff Passfeder');
    if (tN) set('tN', tN, 'Nabendicke'); if (DN) set('DN', DN, 'D_N');
    if (/\bForm\s*B|geradstirnig/i.test(t)) v.form = 'B';
  } else if (type === 'press') {
    if (T != null) set('T', T, 'T'); if (KA) set('KA', KA, 'K_A');
    const DF = grab(t, new RegExp('(?:Fugen(?:durchmesser)?[^=\\n]{0,10}|D\\s?F)\\s*=\\s*' + N, 'i')) || d; if (DF) set('DF', DF, 'D_F');
    const lFF = grab(t, new RegExp('(?:Fugenlänge[^=\\n]{0,10}|l\\s?F)\\s*=\\s*' + N, 'i')); if (lFF) set('lF', lFF, 'l_F');
    const DAa = grab(t, new RegExp('(?:D\\s?Aa|Außendurchmesser[^=\\n]{0,15})\\s*=\\s*' + N, 'i')) || Dg; if (DAa) set('DAa', DAa, 'D_Aa');
    const SH = grab(t, new RegExp('S\\s?H\\s*=\\s*' + N)); if (SH) set('SH', SH, 'S_H');
    const mA = roleMat('Nabe|Außenteil'), mI = roleMat('Welle|Innenteil'); if (mA) set('matA', mA, 'Nabe'); if (mI) set('matI', mI, 'Welle');
  } else if (type === 'lager') {
    if (bearing) { v.mode = 'nachweis'; set('code', bearing[1], 'Lager ' + bearing[1]); } else v.mode = 'auswahl';
    const Fr = grab(t, new RegExp('F\\s?r\\w?\\s*=\\s*' + N + '\\s*\\[?\\s*(kN|N)', 'i'), { kn: 1, n: 0.001 }) ?? grab(t, new RegExp('F\\s?R\\s*=\\s*' + N + '\\s*\\[?\\s*(kN|N)'), { kn: 1, n: 0.001 });
    const Fa = grab(t, new RegExp('F\\s?a\\s*=\\s*' + N + '\\s*\\[?\\s*(kN|N)', 'i'), { kn: 1, n: 0.001 });
    if (Fr != null) set('Fr', Fr, 'F_r'); if (Fa != null) set('Fa', Fa, 'F_a');
    if (n) set('n', n, 'n'); if (v_) set('v', v_, 'v');
    const DR = grab(t, new RegExp('(?:Laufrad|Rad|Rolle)[^=\\n]{0,30}?(?:D\\w*\\s*=\\s*)?' + N + '\\s*mm', 'i')); if (DR && v_) set('DR', DR, 'Rad-Ø');
    if (Lh) set('Lh', Lh, 'L_10h');
    const L10 = t.match(/L\s?10\s*=\s*(\d+(?:[.,]\d+)?)\s*\[?\s*10\s?\^?\s?6/i); if (L10) set('L10req', toNum(L10[1]), 'L_10');
    if (v.mode === 'auswahl' && d) set('dBore', d, 'Bohrung');
    const ser = t.match(/Reihe\s*(6[0-4])/i); if (ser) v.series = ser[1];
  } else if (type === 'bolzen') {
    if (F != null) set('F', F, 'F'); if (KA) set('KA', KA, 'K_A');
    const tS = grab(t, new RegExp('t\\s?S\\s*=\\s*' + N)), tG = grab(t, new RegExp('t\\s?G\\s*=\\s*' + N));
    if (tS) set('tS', tS, 't_S'); if (tG) set('tG', tG, 't_G');
    const lw = t.match(/(ruhend|schwellend|wechselnd)/i); if (lw) v.load = lw[1].toLowerCase();
  } else if (type === 'passung' && fit) {
    v.fit = `${fit[1]} ${fit[2]}${fit[3]}/${fit[4]}${fit[5]}`; found.push('Passung');
  }
  return { type, values: v, found, candidates };
}
