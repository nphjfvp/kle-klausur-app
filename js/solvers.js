// Calculation modules following Roloff/Matek 24. Aufl. and the lecturer's exam structure (Teil B numbering).
import { fmt, s, u, eq, Steps, makeRefs, findMaterial, Kt, dEquivalent, matConst, KO, Kg, lg, PI, itValue, shaftDev, holeDev, SHAFT_LETTERS, esc, TAB } from './core.js';

const num = v => (v === '' || v === null || v === undefined) ? NaN : typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
const has = v => Number.isFinite(num(v));
const interp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0] + (ys[1] - ys[0]) * (x - xs[0]) / (xs[1] - xs[0]);
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  const n = xs.length - 1; return ys[n] + (ys[n] - ys[n - 1]) * (x - xs[n]) / (xs[n] - xs[n - 1]);
};
const RM5 = [400, 600, 800, 1000, 1200];

function matOrFail(D, name, st, label) {
  const m = findMaterial(D, name);
  if (!m) st.warn(`Werkstoff „${esc(name)}“ für ${label} nicht in TB 1-1/1-2 gefunden – bitte Werte manuell eingeben.`);
  return m;
}
function relatedExams(D, type, feat) {
  const out = [];
  for (const e of D.exams) for (const t of e.tasks) if (t.type === type && e.ML && t.ml) out.push({ exam: e.id, n: t.n, feat: t.feat || '', doc: e.ML, page: t.ml[0], pages: t.ml, aDoc: e.A, aPage: t.aPage, score: feat && t.feat && t.feat.includes(feat) ? 2 : 0 });
  for (const e of D.exams) for (const t of e.tasks) if (t.type === type && !e.ML) out.push({ exam: e.id, n: t.n, feat: t.feat || '', doc: e.A, page: t.aPage, pages: [t.aPage], aDoc: e.A, aPage: t.aPage, score: -1, noML: true });
  return out.sort((a, b) => b.score - a.score || b.exam.localeCompare(a.exam));
}

// ======================= 1) Dauerfestigkeitsnachweis =======================
export const NOTCHES = {
  kreis: 'glatter Rundstab (ohne Kerbe)',
  absatz: 'Wellenabsatz (TB 3-9a)',
  nutN1: 'Passfedernut N1/N3 – Schaftfräser (TB 3-9b)',
  nutN2: 'Passfedernut N2 – Scheibenfräser (TB 3-9b)',
  quernut: 'Welle mit Quernut/Passfedernut, W nach TB 11-3',
  querb: 'Querbohrung (TB 3-9b)',
  pressHu: 'Pressverband H8/u8 (TB 3-9b)',
  pressN6: 'Pressverband H7/n6, r/d=0,06 (TB 3-9b)',
  pressEntl: 'Pressverband mit Entlastung (TB 3-9b)',
  rechtecknut: 'Rechtecknut für Sicherungsring (TB 3-9c)',
  spitz: 'Spitzkerbe (TB 3-9b)',
  keil: 'Keilwelle (TB 3-9b)',
  zahn: 'Zahn-/Kerbzahnwelle (TB 3-9b)',
};
const LOADMODES = { wechselnd: 'wechselnd (m = 0)', schwellend: 'schwellend (m = a = ½·max)', statisch: 'statisch (a = 0)', getrennt: 'Mittel- und Ausschlagwert getrennt' };
export { LOADMODES };

function splitLoad(mode, val, m, a) {
  if (mode === 'getrennt') return { m: num(m) || 0, a: num(a) || 0 };
  const v = num(val) || 0;
  if (mode === 'schwellend') return { m: v / 2, a: v / 2 };
  if (mode === 'statisch') return { m: v, a: 0 };
  return { m: 0, a: v };
}

export function solveDauer(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const mat = inp.custom ? { kind: 'steel', group: inp.group || 'Baustahl', name: 'eigener Werkstoff', Rm: num(inp.RmN), Re: num(inp.ReN), sbW: num(inp.sbWN), ttW: num(inp.ttWN), szdW: num(inp.szdWN), dN: 16 } : matOrFail(D, inp.mat, st, 'die Welle');
  if (!mat) return st;
  const notch = inp.notch || 'kreis';
  const d = num(inp.d), Dg = num(inp.D), r = num(inp.R), dB = num(inp.dB);
  const KA = has(inp.KA) ? num(inp.KA) : 1;
  if (!has(d)) { st.warn('Durchmesser d fehlt.'); return st; }

  // ---- loads ----
  let Mb = inp.Mb, T = inp.T;
  if (inp.MbFromF && has(inp.F) && has(inp.l)) Mb = num(inp.F) * num(inp.l) / 1000; // N * mm -> Nm
  if (inp.TfromP && has(inp.P) && has(inp.n)) T = num(inp.P) * 1000 / (2 * PI * num(inp.n) / 60);
  const mb = splitLoad(inp.MbMode || 'wechselnd', Mb, inp.Mbm, inp.Mba);
  const tt = splitLoad(inp.TMode || 'schwellend', T, inp.Tm, inp.Ta);
  const fz = splitLoad(inp.FMode || 'statisch', inp.Fzd, inp.Fzdm, inp.Fzda);
  for (const o of [mb, tt]) { o.m *= KA; o.a *= KA; }
  fz.m *= KA; fz.a *= KA;

  // ---- 2.1 section modulus + stresses ----
  st.add('2.1', 'Vorhandene Spannungen');
  if (inp.MbFromF && has(inp.F) && has(inp.l)) st.row(eq(s('M', 'b'), 'F · l', `${fmt(num(inp.F))} N · ${fmt(num(inp.l))} mm`, num(inp.F) * num(inp.l), 'Nmm'));
  if (inp.TfromP && has(inp.P) && has(inp.n)) st.row(eq('T', 'P / (2π·n)', `${fmt(num(inp.P))} kW / (2π · ${fmt(num(inp.n))}/60 s⁻¹)`, T, 'Nm'));
  if (KA !== 1) st.row(`Anwendungsfaktor K<sub>A</sub> = ${fmt(KA)} → alle Momente werden mit K<sub>A</sub> multipliziert (T<sub>eq</sub> = K<sub>A</sub>·T).`);
  let Wb, Wt, Wsrc, Azd = PI * d * d / 4;
  if (notch === 'quernut') {
    if (!has(Dg)) { st.warn('Für TB 11-3 (Welle mit Nut) wird D (Außendurchmesser) und d (Nutgrund) gebraucht.'); return st; }
    Wb = 0.012 * (Dg + d) ** 3; Wt = 0.2 * d ** 3; Wsrc = 'TB 11-3';
    st.row(eq(s('W', 'b'), '0,012·(D + d)³', `0,012·(${fmt(Dg)} + ${fmt(d)})³ mm³`, Wb, 'mm³'));
    st.row(eq(s('W', 't'), '0,2·d³', `0,2·${fmt(d)}³ mm³`, Wt, 'mm³'));
    st.ref(R.tb('11-3', null, null, 'RM TB 11-3 (Widerstandsmomente)'));
  } else if (notch === 'querb') {
    if (!has(dB)) { st.warn('Bohrungsdurchmesser d<sub>B</sub> (= 2r) fehlt.'); return st; }
    Wb = PI * d ** 3 / 32 - dB * d * d / 6; Wt = PI * d ** 3 / 16 - dB * d * d / 6; Azd = PI * d * d / 4 - dB * d; Wsrc = 'TB 3-9b Legende 2)';
    st.row(eq(s('W', 'b'), 'π·d³/32 − d<sub>B</sub>·d²/6', `π·${fmt(d)}³/32 − ${fmt(dB)}·${fmt(d)}²/6 mm³`, Wb, 'mm³'));
    st.row(eq(s('W', 't'), 'π·d³/16 − d<sub>B</sub>·d²/6', `π·${fmt(d)}³/16 − ${fmt(dB)}·${fmt(d)}²/6 mm³`, Wt, 'mm³'));
    st.ref(R.tb('3-9', null, null, 'RM TB 3-9b Legende (Querbohrung)'));
  } else {
    Wb = PI * d ** 3 / 32; Wt = PI * d ** 3 / 16; Wsrc = 'Kreisquerschnitt';
    st.row(eq(s('W', 'b'), 'π·d³/32', `π·${fmt(d)}³/32 mm³`, Wb, 'mm³'));
    st.row(eq(s('W', 't'), 'π·d³/16', `π·${fmt(d)}³/16 mm³`, Wt, 'mm³'));
    st.ref(R.tb('11-3', null, null, 'RM TB 11-3 (Kreis)'));
  }
  const S = {
    bm: mb.m * 1000 / Wb, ba: mb.a * 1000 / Wb, tm: tt.m * 1000 / Wt, ta: tt.a * 1000 / Wt,
    zdm: fz.m / Azd, zda: fz.a / Azd,
  };
  const loadTxt = (o, unit) => `m = ${fmt(o.m)} ${unit}, a = ${fmt(o.a)} ${unit}`;
  if (mb.m || mb.a) {
    st.row(`Biegung (${esc(LOADMODES[inp.MbMode || 'wechselnd'])}): M<sub>b</sub>: ${loadTxt(mb, 'Nm')}`);
    st.row(eq(s('σ', 'bm'), 'M<sub>bm</sub>/W<sub>b</sub>', `${fmt(mb.m * 1000)} Nmm / ${fmt(Wb)} mm³`, S.bm, 'N/mm²'));
    st.row(eq(s('σ', 'ba'), 'M<sub>ba</sub>/W<sub>b</sub>', `${fmt(mb.a * 1000)} Nmm / ${fmt(Wb)} mm³`, S.ba, 'N/mm²'));
  }
  if (tt.m || tt.a) {
    st.row(`Torsion (${esc(LOADMODES[inp.TMode || 'schwellend'])}): T: ${loadTxt(tt, 'Nm')}`);
    st.row(eq(s('τ', 'tm'), 'T<sub>m</sub>/W<sub>t</sub>', `${fmt(tt.m * 1000)} Nmm / ${fmt(Wt)} mm³`, S.tm, 'N/mm²'));
    st.row(eq(s('τ', 'ta'), 'T<sub>a</sub>/W<sub>t</sub>', `${fmt(tt.a * 1000)} Nmm / ${fmt(Wt)} mm³`, S.ta, 'N/mm²'));
  }
  if (fz.m || fz.a) {
    st.row(eq(s('σ', 'zdm'), 'F<sub>m</sub>/A', `${fmt(fz.m)} N / ${fmt(Azd)} mm²`, S.zdm, 'N/mm²'));
    st.row(eq(s('σ', 'zda'), 'F<sub>a</sub>/A', `${fmt(fz.a)} N / ${fmt(Azd)} mm²`, S.zda, 'N/mm²'));
  }
  st.answer('2.1', 'Vorhandene Spannungen', `σ<sub>bm</sub> = ${fmt(S.bm)}, σ<sub>ba</sub> = ${fmt(S.ba)}, τ<sub>tm</sub> = ${fmt(S.tm)}, τ<sub>ta</sub> = ${fmt(S.ta)} N/mm²`);

  // ---- 2.2 component fatigue strengths ----
  st.add('2.2', 'Bauteil-Wechselfestigkeiten');
  const dRoh = has(inp.dRoh) ? num(inp.dRoh) : (has(Dg) ? Dg : d);
  const kt = has(inp.Kt) ? { K: num(inp.Kt), curve: 'manuell', formula: '' } : Kt(mat, dRoh, 'Rm');
  const K = kt.K;
  const RmN = mat.Rm, Rm = K * RmN;
  st.row(`Werkstoff <b>${esc(mat.name)}</b> (${esc(mat.group)}), Normdurchmesser d<sub>N</sub> = ${mat.dN} mm; Rohteil-Ø d = ${fmt(dRoh)} mm`);
  st.row(`${kt.formula ? kt.formula + ' → ' : ''}K<sub>t</sub> = <b>${fmt(K, 3)}</b> (${kt.curve})${kt.approx ? ' – Näherung, im Diagramm prüfen' : ''}`);
  st.ref(R.tb('3-11', null, null, `RM ${kt.curve || 'TB 3-11'}`));
  const sbWN = mat.sbW, ttWN = mat.ttW ?? (mat.kind === 'cast' && sbWN ? matConst(mat).fTau * sbWN : null);
  const sbW = K * sbWN, ttW = ttWN ? K * ttWN : NaN, szdW = mat.szdW ? K * mat.szdW : matConst(mat).fWs * Rm;
  st.row(eq(s('R', 'm'), 'K<sub>t</sub>·R<sub>m,N</sub>', `${fmt(K, 3)} · ${fmt(RmN)} N/mm²`, Rm, 'N/mm²'));
  st.row(eq(s('σ', 'bW'), 'K<sub>t</sub>·σ<sub>bW,N</sub>', `${fmt(K, 3)} · ${fmt(sbWN)} N/mm²`, sbW, 'N/mm²'));
  st.row(eq(s('τ', 'tW'), 'K<sub>t</sub>·τ<sub>tW,N</sub>', `${fmt(K, 3)} · ${fmt(ttWN)} N/mm²`, ttW, 'N/mm²'));
  if (fz.a || fz.m) st.row(eq(s('σ', 'zdW'), 'K<sub>t</sub>·σ<sub>zdW,N</sub>', '', szdW, 'N/mm²'));
  st.ref(R.tb(mat.kind === 'cast' ? '1-2' : '1-1', mat.name, [RmN, sbWN, mat.ttW].filter(Boolean), `RM ${mat.kind === 'cast' ? 'TB 1-2' : 'TB 1-1'} – ${mat.name}`));
  st.ref(R.eqs(['3.7', '3.9a'], 'RM Gl. (3.7), (3.9a)'));
  st.answer('2.2', 'Bauteil-Wechselfestigkeiten', `K<sub>t</sub> = ${fmt(K, 3)}; σ<sub>bW</sub> = ${fmt(sbW)}, τ<sub>tW</sub> = ${fmt(ttW)} N/mm²`);

  // ---- 2.3 Konstruktionsfaktoren ----
  st.add('2.3', 'Konstruktionsfaktoren K<sub>Db</sub>, K<sub>Dt</sub>');
  let bb, bt, bzd = NaN, bnote = '', diagKey = null;
  const ovB = has(inp.betaB), ovT = has(inp.betaT);
  if (notch === 'kreis') { bb = bt = bzd = 1; bnote = 'ungekerbt → β<sub>k</sub> = 1'; }
  else if (notch === 'absatz') {
    const b20 = num(inp.beta20), cb = num(inp.cb), b14 = num(inp.beta14), ct = num(inp.ct);
    if (has(Dg) && has(r)) st.row(`Verhältnisse: D/d = ${fmt(Dg / d, 3)}, R/d = ${fmt(r / d, 3)} → Kurve R/d in TB 3-9a wählen, c<sub>b</sub>/c<sub>t</sub> über D/d ablesen`);
    st.ref(R.diag('3-9a_b', Rm, has(b20) ? b20 : null, 'RM TB 3-9a – β<sub>kb(2,0)</sub> ablesen'));
    st.ref(R.diag('3-9a_cb', has(Dg) ? Math.min(2, Dg / d) : null, has(cb) ? cb : null, 'RM TB 3-9a – c<sub>b</sub> ablesen'));
    st.ref(R.diag('3-9a_t', Rm, has(b14) ? b14 : null, 'RM TB 3-9a – β<sub>kt(1,4)</sub> ablesen'));
    st.ref(R.diag('3-9a_ct', has(Dg) ? Math.min(1.4, Dg / d) : null, has(ct) ? ct : null, 'RM TB 3-9a – c<sub>t</sub> ablesen'));
    if (!ovB && !(has(b20) && has(cb))) { st.warn('Wellenabsatz: Bitte β<sub>kb(2,0)</sub> und c<sub>b</sub> aus TB 3-9a ablesen und eintragen (die App zeigt dir das Diagramm mit Ablese-Linie bei R<sub>m</sub>). Ohne Werte wird β<sub>kb</sub> = 2,0 als grober Platzhalter verwendet.'); }
    if (!ovT && !(has(b14) && has(ct))) { st.warn('Wellenabsatz: Bitte β<sub>kt(1,4)</sub> und c<sub>t</sub> aus TB 3-9a ablesen. Platzhalter β<sub>kt</sub> = 1,6.'); }
    bb = has(b20) && has(cb) ? 1 + cb * (b20 - 1) : 2.0;
    bt = has(b14) && has(ct) ? 1 + ct * (b14 - 1) : 1.6;
    if (has(b20) && has(cb)) st.row(eq(s('β', 'kb'), '1 + c<sub>b</sub>·(β<sub>kb(2,0)</sub> − 1)', `1 + ${fmt(cb, 3)}·(${fmt(b20)} − 1)`, bb, '', 3));
    if (has(b14) && has(ct)) st.row(eq(s('β', 'kt'), '1 + c<sub>t</sub>·(β<sub>kt(1,4)</sub> − 1)', `1 + ${fmt(ct, 3)}·(${fmt(b14)} − 1)`, bt, '', 3));
    bnote = 'TB 3-9a (Probe Ø15 mm, Rz = 10 µm)';
  } else if (notch === 'rechtecknut') {
    const m = num(inp.m), rho = mat.kind === 'cast' ? 0.4 : (Rm <= 500 ? 0.1 : 0.05), rf = r + 2.9 * rho;
    const q = Math.sqrt((Dg - d) / (2 * rf));
    bb = Math.min(4, 0.9 * (1.14 + 1.08 * q)); bt = Math.min(2.5, 1.48 + 0.45 * q); bzd = Math.min(4, 0.9 * (1.27 + 1.17 * q));
    st.row(eq(s('r', 'f'), 'r + 2,9·ρ*', `${fmt(r)} + 2,9·${fmt(rho)}`, rf, 'mm'));
    st.row(eq(s('β', 'kb'), '0,9·(1,14 + 1,08·√((D−d)/(2r<sub>f</sub>)))', '', bb, '', 3));
    st.row(eq(s('β', 'kt'), '1,48 + 0,45·√((D−d)/(2r<sub>f</sub>))', '', bt, '', 3));
    st.ref(R.tb('3-9', null, null, 'RM TB 3-9c (Rechtecknut)'));
    bnote = 'TB 3-9c'; void m;
  } else {
    const key = notch === 'quernut' ? 'nutN2' : notch === 'zahn' ? 'keil' : notch;
    const c = D.beta9b[key];
    const bArr = notch === 'zahn' ? c.bZahn : c.b;
    bb = interp(RM5, bArr, Math.max(400, Math.min(1200, Rm))); bt = interp(RM5, c.t, Math.max(400, Math.min(1200, Rm)));
    bzd = c.zd ? interp(RM5, c.zd, Math.max(400, Math.min(1200, Rm))) : bb;
    if ((notch === 'nutN1' || notch === 'nutN2' || notch === 'quernut') && num(inp.nKeys) === 2) { bb *= 1.15; bt *= 1.15; st.row('Zwei Passfedern → β<sub>k</sub> × 1,15 (TB 3-9 Fußnote 3)'); }
    diagKey = '3-9b_' + key;
    st.row(`β<sub>k</sub> aus Diagramm TB 3-9b „${esc(D.calib[diagKey].label)}“ bei R<sub>m</sub> = ${fmt(Rm)} N/mm²: β<sub>kb</sub> ≈ <b>${fmt(bb, 2)}</b>, β<sub>kt</sub> ≈ <b>${fmt(bt, 2)}</b> (abgelesen ±0,1 – im Diagramm kontrollieren)`);
    if (notch === 'quernut') st.row('Hinweis: Musterlösung WS23K2 nimmt für die Quernut β<sub>kb</sub> ≈ 1,5 / β<sub>kt</sub> ≈ 1,2 (TB 3-8 Zeile 6 bzw. TB 3-9b Nutform N2).');
    st.ref(R.diag(diagKey, Math.max(400, Math.min(1200, Rm)), bb, `RM TB 3-9b – ${D.calib[diagKey].label}`));
    bnote = 'TB 3-9b';
  }
  if (ovB) { bb = num(inp.betaB); st.row(`β<sub>kb</sub> manuell = ${fmt(bb, 3)}`); }
  if (ovT) { bt = num(inp.betaT); st.row(`β<sub>kt</sub> manuell = ${fmt(bt, 3)}`); }
  if (!Number.isFinite(bzd)) bzd = bb;
  st.ref(R.tb('3-8', null, null, 'RM TB 3-8 (Anhaltswerte β<sub>k</sub>)'));
  const kg = has(inp.Kg) ? num(inp.Kg) : Kg(d);
  st.row(eq(s('K', 'g'), '1 − 0,2·lg(d/7,5 mm)/lg 20', `d = ${fmt(d)} mm`, kg, '', 3) + ' (TB 3-11c, Zug/Druck: K<sub>g</sub> = 1)');
  const Rz = has(inp.Rz) ? num(inp.Rz) : 10;
  const ko = KO(mat, Rm, Rz);
  const KOs = has(inp.KOs) ? num(inp.KOs) : ko.KOs, KOt = has(inp.KOs) ? ko.c.KOt[0] * KOs + ko.c.KOt[1] : ko.KOt;
  st.row(eq(s('K', 'Oσ'), `1 − ${fmt(ko.c.KOa)}·lg(Rz)·(lg(R<sub>m</sub>/${fmt(ko.c.KOref)}) − 1)`, `Rz = ${fmt(Rz)} µm, R<sub>m</sub> = ${fmt(Rm)}`, KOs, '', 3));
  st.row(eq(s('K', 'Oτ'), `${fmt(ko.c.KOt[0], 3)}·K<sub>Oσ</sub> + ${fmt(ko.c.KOt[1], 3)}`, '', KOt, '', 3));
  st.ref(R.diag('3-10a', Rm, KOs, 'RM TB 3-10 – K<sub>O</sub>'));
  st.ref(R.tb('3-11', null, null, 'RM TB 3-11c – K<sub>g</sub>'));
  const KV = has(inp.KV) ? num(inp.KV) : 1;
  st.row(`K<sub>V</sub> = ${fmt(KV)} (TB 3-12; ohne Verfestigung 1)`);
  const KDb = (bb / kg + 1 / KOs - 1) / KV, KDt = (bt / kg + 1 / KOt - 1) / KV, KDzd = (bzd + 1 / KOs - 1) / KV;
  st.row(eq(s('K', 'Db'), '(β<sub>kb</sub>/K<sub>g</sub> + 1/K<sub>Oσ</sub> − 1)·1/K<sub>V</sub>', `(${fmt(bb, 3)}/${fmt(kg, 3)} + 1/${fmt(KOs, 3)} − 1)·1/${fmt(KV)}`, KDb, '', 3));
  st.row(eq(s('K', 'Dt'), '(β<sub>kt</sub>/K<sub>g</sub> + 1/K<sub>Oτ</sub> − 1)·1/K<sub>V</sub>', `(${fmt(bt, 3)}/${fmt(kg, 3)} + 1/${fmt(KOt, 3)} − 1)·1/${fmt(KV)}`, KDt, '', 3));
  st.ref(R.eq('3.16', '(Konstruktionsfaktor)'));
  if (bnote) st.note(bnote);
  st.answer('2.3', 'Konstruktionsfaktoren', `β<sub>kb</sub> = ${fmt(bb, 2)}, β<sub>kt</sub> = ${fmt(bt, 2)}, K<sub>g</sub> = ${fmt(kg, 3)}, K<sub>Oσ</sub> = ${fmt(KOs, 3)}, K<sub>Oτ</sub> = ${fmt(KOt, 3)} → K<sub>Db</sub> = ${fmt(KDb, 3)}, K<sub>Dt</sub> = ${fmt(KDt, 3)}`);

  // ---- 2.4 ----
  st.add('2.4', 'Bauteil-Gestaltwechselfestigkeiten');
  const sbGW = sbW / KDb, ttGW = ttW / KDt, szdGW = szdW / KDzd;
  st.row(eq(s('σ', 'bGW'), 'σ<sub>bW</sub>/K<sub>Db</sub>', `${fmt(sbW)} / ${fmt(KDb, 3)}`, sbGW, 'N/mm²'));
  st.row(eq(s('τ', 'tGW'), 'τ<sub>tW</sub>/K<sub>Dt</sub>', `${fmt(ttW)} / ${fmt(KDt, 3)}`, ttGW, 'N/mm²'));
  st.ref(R.eq('3.17'));
  st.answer('2.4', 'Gestaltwechselfestigkeiten', `σ<sub>bGW</sub> = ${fmt(sbGW)}, τ<sub>tGW</sub> = ${fmt(ttGW)} N/mm²`);

  // ---- 2.5 ----
  st.add('2.5', 'Bauteil-Gestaltausschlagfestigkeiten');
  const c = matConst(mat);
  const smv = Math.sqrt((S.zdm + S.bm) ** 2 + 3 * S.tm ** 2), tmv = c.fTau * smv;
  const psiS = c.aM * Rm + c.bM, psiT = c.fTau * psiS;
  const fall = num(inp.fall) || 2;
  const GA = (GW, psi, mv, a) => {
    if (!mv) return GW;
    if (fall === 1) return GW - psi * mv;
    if (fall === 3) return (GW - psi * (mv - a)) / (1 + psi);
    return a ? GW / (1 + psi * mv / a) : GW;
  };
  const sbGA = GA(sbGW, psiS, smv, S.ba), ttGA = GA(ttGW, psiT, tmv, S.ta), szdGA = GA(szdGW, psiS, smv, S.zda);
  st.row(eq(s('σ', 'mv'), '√((σ<sub>zdm</sub> + σ<sub>bm</sub>)² + 3·τ<sub>tm</sub>²)', `√((${fmt(S.zdm)} + ${fmt(S.bm)})² + 3·${fmt(S.tm)}²)`, smv, 'N/mm²'));
  st.row(eq(s('τ', 'mv'), 'f<sub>τ</sub>·σ<sub>mv</sub>', `${fmt(c.fTau)}·${fmt(smv)}`, tmv, 'N/mm²'));
  st.ref(R.eq('3.20', '(Vergleichsmittelspannung)'));
  if (smv === 0) st.row('Keine Mittelspannung → Mittelspannungsempfindlichkeit entfällt: σ<sub>GA</sub> = σ<sub>GW</sub>, τ<sub>GA</sub> = τ<sub>GW</sub>.');
  else {
    st.row(eq(s('ψ', 'σ'), 'a<sub>M</sub>·R<sub>m</sub> + b<sub>M</sub>', `${fmt(c.aM, 5)}·${fmt(Rm)} + (${fmt(c.bM)})`, psiS, '', 4));
    st.row(eq(s('ψ', 'τ'), 'f<sub>τ</sub>·ψ<sub>σ</sub>', `${fmt(c.fTau)}·${fmt(psiS, 4)}`, psiT, '', 4));
    st.ref(R.tb('3-13', null, null, 'RM TB 3-13 (a<sub>M</sub>, b<sub>M</sub>)'));
    st.ref(R.tb('3-2', null, null, 'RM TB 3-2 (f<sub>τ</sub>)'));
    st.ref(R.eqs(['3.18b', '3.19'], `RM Gl. (3.18${fall === 1 ? 'a' : fall === 3 ? 'c' : 'b'}), (3.19)`));
    const fr = fall === 2 ? ['σ<sub>bGW</sub>/(1 + ψ<sub>σ</sub>·σ<sub>mv</sub>/σ<sub>ba</sub>)', 'τ<sub>tGW</sub>/(1 + ψ<sub>τ</sub>·τ<sub>mv</sub>/τ<sub>ta</sub>)'] : fall === 1 ? ['σ<sub>bGW</sub> − ψ<sub>σ</sub>·σ<sub>mv</sub>', 'τ<sub>tGW</sub> − ψ<sub>τ</sub>·τ<sub>mv</sub>'] : ['(σ<sub>bGW</sub> − ψ<sub>σ</sub>(σ<sub>mv</sub> − σ<sub>ba</sub>))/(1+ψ<sub>σ</sub>)', '(τ<sub>tGW</sub> − ψ<sub>τ</sub>(τ<sub>mv</sub> − τ<sub>ta</sub>))/(1+ψ<sub>τ</sub>)'];
    st.row(`Überlastungsfall ${fall}${fall === 2 ? ' (κ = konst., Standard bei Getriebewellen)' : ''}`);
    if (S.ba) st.row(eq(s('σ', 'bGA'), fr[0], fall === 2 ? `${fmt(sbGW)}/(1 + ${fmt(psiS, 4)}·${fmt(smv)}/${fmt(S.ba)})` : '', sbGA, 'N/mm²'));
    if (S.ta) st.row(eq(s('τ', 'tGA'), fr[1], fall === 2 ? `${fmt(ttGW)}/(1 + ${fmt(psiT, 4)}·${fmt(tmv)}/${fmt(S.ta)})` : '', ttGA, 'N/mm²'));
  }
  st.answer('2.5', 'Gestaltausschlagfestigkeiten', `σ<sub>bGA</sub> = ${fmt(sbGA)}, τ<sub>tGA</sub> = ${fmt(ttGA)} N/mm²`);

  // ---- 2.6 / 2.7 ----
  st.add('2.6', 'Vorhandene Sicherheit gegen Dauerbruch');
  const qn = (S.zda ? S.zda / szdGA : 0) + (S.ba ? S.ba / sbGA : 0), qt = S.ta ? S.ta / ttGA : 0;
  const SD = 1 / Math.sqrt(qn * qn + qt * qt);
  st.row(eq(s('S', 'D'), '1 / √((σ<sub>zda</sub>/σ<sub>zdGA</sub> + σ<sub>ba</sub>/σ<sub>bGA</sub>)² + (τ<sub>ta</sub>/τ<sub>tGA</sub>)²)', `1/√((${fmt(S.ba)}/${fmt(sbGA)})² + (${fmt(S.ta)}/${fmt(ttGA)})²)`, SD, '', 2));
  st.ref(R.eq('3.23', '(Gesamtsicherheit GEH)'));
  st.answer('2.6', 'Sicherheit gegen Dauerbruch', `S<sub>D</sub> = ${fmt(SD, 2)}`);
  st.add('2.7', 'Sicherheitsnachweis');
  const SDmin = has(inp.SDmin) ? num(inp.SDmin) : 1.5;
  const ok = SD >= SDmin;
  st.row(`S<sub>D</sub> = ${fmt(SD, 2)} ${ok ? '≥' : '<'} S<sub>D,erf</sub> = ${fmt(SDmin, 2)} → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'Nachweis erfüllt' : 'Nachweis NICHT erfüllt'}</b>`);
  st.ref(R.tb('3-14', null, null, 'RM TB 3-14 (Mindestsicherheiten)'));
  st.answer('2.7', 'Nachweis', `S<sub>D</sub> = ${fmt(SD, 2)} ${ok ? '≥' : '<'} ${fmt(SDmin, 2)} → ${ok ? 'erfüllt' : 'nicht erfüllt'}`, ok);

  // optional: required diameter for S_min
  if (inp.wantDmin) {
    st.add('2.8', 'Erforderlicher Durchmesser für S<sub>D,erf</sub>');
    const d0 = d * Math.cbrt(SDmin / SD);
    st.row(eq(s('d', 'erf'), 'd·(S<sub>D,erf</sub>/S<sub>D</sub>)<sup>1/3</sup>', `${fmt(d)}·(${fmt(SDmin, 2)}/${fmt(SD, 2)})<sup>1/3</sup>`, d0, 'mm', 1));
    st.row('Begründung: Spannungen ~ 1/d³, alle Kerb- und Größenfaktoren näherungsweise gleich (Überschlag). Danach den nächsten Normdurchmesser wählen und ggf. mit diesem d neu nachrechnen.');
    st.answer('2.8', 'd für S<sub>D,erf</sub>', `d<sub>erf</sub> ≈ ${fmt(d0, 1)} mm`);
  }
  st.related = relatedExams(D, 'dauer', notch === 'absatz' ? 'absatz' : notch === 'querb' ? 'querbohrung' : notch === 'quernut' || notch.startsWith('nut') ? 'quernut' : '');
  st.lecture = 'dauer'; st.asChapter = '3';
  st.values = { SD, KDb, KDt, sbGA, ttGA, sbGW, ttGW, S, K, kg, KOs, KOt, bb, bt, psiS, psiT };
  return st;
}

// ======================= 2) Passfeder (Methode C) =======================
// p_zul des schwächsten Werkstoffs (Methode C, TB 12-1b) – für Passfeder und Keilwelle
function pzulFor(st, R, D, inp, items, d, id, NL) {
  st.add(id, 'Zulässige Flächenpressung p<sub>zul</sub> (schwächster Werkstoff)');
  const parts = [];
  const tryPart = (label, name, dk, isHub) => {
    if (!name) return;
    const m = findMaterial(D, name);
    if (!m) { st.warn(`Werkstoff „${esc(name)}“ (${label}) nicht gefunden.`); return; }
    const brittle = m.kind === 'cast' && m.group === 'GJL';
    let dd = dk, rule = '';
    if (isHub && has(inp.tN)) { const e = dEquivalent(m, num(inp.tN)); dd = e.d; rule = `gleichwertiger Ø (TB 3-11e): ${e.rule} = ${fmt(dd)} mm`; }
    else if (isHub && has(inp.DN)) { const t = (num(inp.DN) - d) / 2; const e = dEquivalent(m, t); dd = e.d; rule = `t = (D<sub>N</sub> − d)/2 = ${fmt(t)} mm → ${e.rule} = ${fmt(dd)} mm`; }
    const kt = Kt(m, dd, brittle ? 'Rm' : 'Re');
    const SF = has(inp.SF) ? num(inp.SF) : 1.1;
    const base = brittle ? m.Rm : (m.Re || m.Rm);
    const pz = kt.K * base / SF;
    parts.push({ label, m, pz, brittle });
    st.row(`<b>${label}</b> ${esc(m.name)}: ${rule ? rule + '; ' : ''}K<sub>t</sub> = ${fmt(kt.K, 3)} (${kt.curve}) → p<sub>zul</sub> = K<sub>t</sub>·${brittle ? 'R<sub>m,N</sub>/S<sub>B</sub>' : 'R<sub>e,N</sub>/S<sub>F</sub>'} = ${fmt(kt.K, 3)}·${fmt(base)}/${fmt(SF)} = <b>${fmt(pz)}</b> N/mm²`);
    st.ref(R.tb(m.kind === 'cast' ? '1-2' : '1-1', m.name, [base], `RM TB ${m.kind === 'cast' ? '1-2' : '1-1'} – ${m.name}`));
  };
  for (const it of items) tryPart(...it);
  st.ref(R.tb('12-1', null, null, 'RM TB 12-1b (S<sub>F</sub> = S<sub>B</sub> ≈ 1,1 bei Methode C)'));
  st.ref(R.tb('3-11', null, null, 'RM TB 3-11 (K<sub>t</sub>, gleichwertiger Ø)'));
  let pzul = has(inp.pzul) ? num(inp.pzul) : NaN, weak = 'manuell';
  if (!has(inp.pzul) && parts.length) { const w = parts.reduce((a, b) => a.pz <= b.pz ? a : b); pzul = w.pz; weak = w.label + ' (' + w.m.name + ')'; }
  if (!has(pzul)) { st.warn('p<sub>zul</sub> nicht bestimmbar – Werkstoffe oder p<sub>zul</sub> angeben.'); return null; }
  st.row(`Maßgebend (kleinster Wert): <b>${esc(weak)}</b> → p<sub>zul</sub> = <b>${fmt(pzul)}</b> N/mm²`);
  const anyBrittle = parts.some(p => p.brittle && p.pz === pzul);
  let fL = 1;
  if (has(NL)) { fL = Math.max(1, (anyBrittle ? 1.6 : 1.8) - 0.1 * lg(NL)); st.row(eq(s('f', 'L'), `${anyBrittle ? '1,6' : '1,8'} − 0,1·lg(N<sub>L</sub>)`, `N<sub>L</sub> = ${fmt(NL)}`, fL, '', 2) + ' (TB 12-2d, nur statischer Nachweis)'); st.ref(R.tb('12-2', null, null, 'RM TB 12-2d (f<sub>L</sub>)')); }
  return { pzul, weak, fL };
}

export function solvePassfeder(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const d = num(inp.d);
  if (!has(d)) { st.warn('Wellendurchmesser d fehlt.'); return st; }
  const row = D.passfedern.find(p => d > p.dmin && d <= p.dmax) || D.passfedern.find(p => d >= p.dmin && d <= p.dmax);
  if (!row) { st.warn('Kein Eintrag in TB 12-2 für d = ' + fmt(d)); return st; }
  const n = num(inp.nKeys) === 2 ? 2 : 1, phi = n === 2 ? 0.75 : 1;
  const form = inp.form || 'A';
  st.add('3.1', 'Passfeder wählen (TB 12-2)');
  const htr = row.h - row.t1;
  st.row(`d = ${fmt(d)} mm liegt im Bereich ${row.dmin} … ${row.dmax} mm → <b>b × h = ${row.b} × ${row.h}</b>, t<sub>1</sub> = ${fmt(row.t1)} mm, t<sub>2</sub> = ${fmt(row.t2)} mm`);
  st.row(eq(s('h', 'tr'), 'h − t<sub>1</sub>', `${row.h} − ${fmt(row.t1)} mm`, htr, 'mm'));
  st.ref(R.tb('12-2', `${row.dmin}…`, [`${row.b}`, `${row.h}`, fmt(row.t1)], `RM TB 12-2a – Zeile ${row.dmin}…${row.dmax}`));
  // torques
  const KA = has(inp.KA) ? num(inp.KA) : 1;
  const Tn = num(inp.T);
  const Tmax = has(inp.Tmax) ? num(inp.Tmax) : (has(inp.TmaxFactor) ? num(inp.TmaxFactor) * Tn : NaN);
  const Teq = has(Tn) ? KA * Tn : NaN;
  const NL = has(inp.NL) ? num(inp.NL) : NaN;

  const pz = pzulFor(st, R, D, inp, [['Welle', inp.matW, d, false], ['Passfeder', inp.matP, row.h, false], ['Nabe', inp.matN, d, true]], d, '3.2', NL);
  if (!pz) return st;
  const { pzul, weak, fL } = pz;
  st.answer('3.2a', 'p<sub>zul</sub>', `p<sub>zul</sub> = ${fmt(pzul)} N/mm² (${esc(weak)})${has(NL) ? `, f<sub>L</sub> = ${fmt(fL, 2)}` : ''}`);

  // given length?
  const Labz = has(inp.abzug) ? num(inp.abzug) : 0;
  st.add('3.3', 'Tragende Länge / Flächenpressung (Methode C, Gl. 12.1)');
  st.ref(R.eq('12.1', '(Methode C)'));
  const lens = D.pfLengths;
  if (has(inp.l)) {
    const l = num(inp.l), ltr = l - (form === 'A' ? row.b : 0) - Labz;
    st.row(eq(s('l', 'tr'), `l${form === 'A' ? ' − b' : ''}${Labz ? ' − Abzug' : ''}`, `${fmt(l)}${form === 'A' ? ' − ' + row.b : ''}${Labz ? ' − ' + fmt(Labz) : ''} mm`, ltr, 'mm'));
    if (ltr > 1.3 * d) st.row(`l<sub>tr</sub> > 1,3·d = ${fmt(1.3 * d)} mm → rechnerisch nur 1,3·d tragend (RM S. 423).`);
    const lc = Math.min(ltr, 1.3 * d);
    if (has(Tmax)) {
      const p = 2 * Tmax * 1000 / (d * htr * lc * n * phi), ok = p <= fL * pzul;
      st.row(`statisch (T<sub>max</sub> = ${fmt(Tmax)} Nm): ` + eq(s('p', 'm'), '2·T<sub>max</sub>/(d·h<sub>tr</sub>·l<sub>tr</sub>·n·φ)', `2·${fmt(Tmax * 1000)}/(${fmt(d)}·${fmt(htr)}·${fmt(lc)}·${n}·${phi})`, p, 'N/mm²') + ` ${ok ? '≤' : '>'} f<sub>L</sub>·p<sub>zul</sub> = ${fmt(fL * pzul)} → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>`);
      st.answer('3.3s', 'statisch', `p<sub>m</sub> = ${fmt(p)} N/mm² ${ok ? '≤' : '>'} ${fmt(fL * pzul)} N/mm²`, ok);
    }
    if (has(Teq)) {
      const p = 2 * Teq * 1000 / (d * htr * lc * n * phi), ok = p <= pzul;
      st.row(`dynamisch (T<sub>eq</sub> = K<sub>A</sub>·T = ${fmt(Teq)} Nm, f<sub>L</sub> = 1): ` + eq(s('p', 'm'), '2·T<sub>eq</sub>/(d·h<sub>tr</sub>·l<sub>tr</sub>·n·φ)', `2·${fmt(Teq * 1000)}/(${fmt(d)}·${fmt(htr)}·${fmt(lc)}·${n}·${phi})`, p, 'N/mm²') + ` ${ok ? '≤' : '>'} p<sub>zul</sub> = ${fmt(pzul)} → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>`);
      st.answer('3.3d', 'dynamisch', `p<sub>m</sub> = ${fmt(p)} N/mm² ${ok ? '≤' : '>'} ${fmt(pzul)} N/mm²`, ok);
    }
    st.answer('3.1', 'Passfeder', `Passfeder DIN 6885 – ${form} ${row.b} × ${row.h} × ${fmt(l)}; h<sub>tr</sub> = ${fmt(htr)} mm, l<sub>tr</sub> = ${fmt(ltr)} mm`);
  } else {
    const req = [];
    if (has(Teq)) req.push({ T: Teq, f: 1, lab: 'dynamisch: T<sub>eq</sub> = K<sub>A</sub>·T', ltr: 2 * Teq * 1000 / (d * htr * n * phi * 1 * pzul) });
    if (has(Tmax)) req.push({ T: Tmax, f: fL, lab: 'statisch: T<sub>max</sub>, f<sub>L</sub>', ltr: 2 * Tmax * 1000 / (d * htr * n * phi * fL * pzul) });
    if (!req.length) { st.warn('Drehmoment T fehlt.'); return st; }
    for (const q of req) st.row(`${q.lab}: ` + eq(s('l', 'tr,erf'), '2·T/(d·h<sub>tr</sub>·n·φ·f·p<sub>zul</sub>)', `2·${fmt(q.T * 1000)}/(${fmt(d)}·${fmt(htr)}·${n}·${phi}·${fmt(q.f, 2)}·${fmt(pzul)})`, q.ltr, 'mm'));
    const gov = req.reduce((a, b) => a.ltr >= b.ltr ? a : b);
    if (req.length > 1) st.row(`Maßgebend: ${gov.lab.split(':')[0]} → l<sub>tr</sub> = ${fmt(gov.ltr)} mm`);
    if (has(Tn) && has(NL) && !has(Tmax)) {
      const alt = 2 * Teq * 1000 / (d * htr * n * phi * fL * pzul);
      st.note(`Variante wie Musterlösung WS23K2 (f<sub>L</sub> auch mit T<sub>eq</sub>): l<sub>tr</sub> = ${fmt(alt)} mm. Laut RM S. 423 gilt beim dynamischen Nachweis f<sub>L</sub> = 1 – nenne in der Klausur kurz, was du annimmst.`);
    }
    if (gov.ltr > 1.3 * d) st.row(`⚠ l<sub>tr</sub> > 1,3·d = ${fmt(1.3 * d)} mm → zweite Passfeder oder anderes Verbindungselement prüfen.`);
    const lmin = gov.ltr + (form === 'A' ? row.b : 0) + Labz;
    st.row(eq(s('l', 'erf'), `l<sub>tr</sub>${form === 'A' ? ' + b' : ''}${Labz ? ' + Abzug' : ''}`, `${fmt(gov.ltr)}${form === 'A' ? ' + ' + row.b : ''}${Labz ? ' + ' + fmt(Labz) : ''} mm`, lmin, 'mm'));
    const lnorm = lens.find(x => x >= lmin - 1e-9);
    st.add('3.4', 'Genormte Länge (TB 12-2)');
    st.row(`nächstgrößere Normlänge: <b>l = ${lnorm} mm</b>`);
    if (has(inp.lHub)) st.row(`Nabenlänge ${fmt(num(inp.lHub))} mm → l ≤ Nabenlänge ${lnorm <= num(inp.lHub) ? '✓' : '✗ (zu lang)'}`);
    st.ref(R.tb('12-2', 'Passfeder- und Keillängen', [String(lnorm)], 'RM TB 12-2 – Normlängen'));
    st.answer('3.1', 'Passfeder', `Passfeder DIN 6885 – ${form} ${row.b} × ${row.h} × ${lnorm}; h<sub>tr</sub> = ${fmt(htr)} mm`);
    st.answer('3.3', 'tragende Länge', `l<sub>tr,erf</sub> = ${fmt(gov.ltr)} mm → l<sub>erf</sub> = ${fmt(lmin)} mm`);
    st.answer('3.4', 'Normlänge', `l = ${lnorm} mm`);
    if (has(inp.lGiven)) {
      const ok = num(inp.lGiven) >= lmin;
      st.answer('3.4b', 'gezeichnete Länge', `l = ${fmt(num(inp.lGiven))} mm ${ok ? '≥' : '<'} ${fmt(lmin)} mm → ${ok ? 'ausreichend' : 'nicht ausreichend'}`, ok);
    }
  }
  st.related = relatedExams(D, 'passfeder', /GJL/.test(inp.matN || '') ? 'GJL' : /G[SE]/.test(inp.matN || '') ? 'GS' : '');
  st.lecture = 'passfeder'; st.asChapter = '12';
  return st;
}

// ======================= 3) Zylindrischer Pressverband =======================
export const MU_KEYS = ['quer_st_trocken', 'quer_st_oel', 'quer_gj_trocken', 'quer_gj_oel', 'laengs_st_trocken', 'laengs_st_oel', 'laengs_gj_trocken'];
export function solvePress(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const DF = num(inp.DF), lF = num(inp.lF), DAa = num(inp.DAa), DIi = has(inp.DIi) ? num(inp.DIi) : 0;
  if (![DF, lF, DAa].every(Number.isFinite)) { st.warn('D<sub>F</sub>, l<sub>F</sub> und D<sub>Aa</sub> werden gebraucht.'); return st; }
  const mA = matOrFail(D, inp.matA, st, 'Außenteil (Nabe)'), mI = matOrFail(D, inp.matI, st, 'Innenteil (Welle)');
  const KA = has(inp.KA) ? num(inp.KA) : 1, SH = has(inp.SH) ? num(inp.SH) : 1.5;
  const mu = has(inp.mu) ? num(inp.mu) : (TAB.MU[inp.muKey]?.v ?? 0.18);
  st.add('4.1', 'Erforderliche (kleinste) Fugenpressung');
  const T = has(inp.T) ? num(inp.T) : 0, Fl = has(inp.Fl) ? num(inp.Fl) : 0;
  const Ft = 2 * T * 1000 / DF * KA, Fleq = Fl * KA;
  if (T) st.row(eq(s('F', 't'), `2·${KA !== 1 ? 'K<sub>A</sub>·' : ''}T/D<sub>F</sub>`, `2·${KA !== 1 ? fmt(KA) + '·' : ''}${fmt(T * 1000)} Nmm / ${fmt(DF)} mm`, Ft, 'N'));
  const FR = SH * Math.sqrt(Ft * Ft + Fleq * Fleq);
  st.row(eq(s('F', 'R'), Fl && T ? 'S<sub>H</sub>·√(F<sub>l</sub>² + F<sub>t</sub>²)' : T ? 'S<sub>H</sub>·F<sub>t</sub>' : 'S<sub>H</sub>·F<sub>l</sub>', `${fmt(SH)}·${fmt(Fl && T ? Math.hypot(Ft, Fleq) : T ? Ft : Fleq)} N`, FR, 'N'));
  st.ref(R.eq('12.9', '(Rutschkraft)'));
  const AF = PI * DF * lF;
  st.row(eq(s('A', 'F'), 'π·D<sub>F</sub>·l<sub>F</sub>', `π·${fmt(DF)}·${fmt(lF)} mm²`, AF, 'mm²'));
  const pFk = FR / (AF * mu);
  st.row(eq(s('p', 'Fk'), 'F<sub>R</sub>/(A<sub>F</sub>·μ)', `${fmt(FR)} N / (${fmt(AF)} mm²·${fmt(mu)})`, pFk, 'N/mm²'));
  st.ref(R.eq('12.10', '(kleinste Fugenpressung)'));
  st.ref(R.tb('12-6', null, null, 'RM TB 12-6a (Haftbeiwert μ)'));
  st.answer('4.1', 'Fugenpressung', `p<sub>Fk</sub> = ${fmt(pFk)} N/mm² (μ = ${fmt(mu)}, S<sub>H</sub> = ${fmt(SH)})`);

  st.add('4.2', 'Mindestübermaß Ü<sub>u</sub>');
  const QA = DF / DAa, QI = DIi / DF;
  const EA = has(inp.EA) ? num(inp.EA) : (mA?.E || 210000), EI = has(inp.EI) ? num(inp.EI) : (mI?.E || 210000);
  const nuA = has(inp.nuA) ? num(inp.nuA) : (mA?.nu ?? 0.3), nuI = has(inp.nuI) ? num(inp.nuI) : (mI?.nu ?? 0.3);
  const K = (EA / EI) * ((1 + QI * QI) / (1 - QI * QI) - nuI) + (1 + QA * QA) / (1 - QA * QA) + nuA;
  st.row(eq(s('Q', 'A'), 'D<sub>F</sub>/D<sub>Aa</sub>', `${fmt(DF)}/${fmt(DAa)}`, QA, '', 3) + `, Q<sub>I</sub> = D<sub>Ii</sub>/D<sub>F</sub> = ${fmt(QI, 3)}`);
  st.row(`E<sub>A</sub> = ${fmt(EA)} N/mm², E<sub>I</sub> = ${fmt(EI)} N/mm², ν<sub>A</sub> = ${fmt(nuA)}, ν<sub>I</sub> = ${fmt(nuI)} (TB 12-6b, TB 1-1/1-2)`);
  st.row(eq('K', '(E<sub>A</sub>/E<sub>I</sub>)·((1+Q<sub>I</sub>²)/(1−Q<sub>I</sub>²) − ν<sub>I</sub>) + (1+Q<sub>A</sub>²)/(1−Q<sub>A</sub>²) + ν<sub>A</sub>', '', K, '', 4));
  st.ref(R.eq('12.13', '(Hilfsgröße K)'));
  st.ref(R.tb('12-6', 'Stahl', ['0,3'], 'RM TB 12-6b (ν, E)'));
  const Zk = pFk * DF / EA * K * 1000;
  st.row(eq(s('Z', 'k'), 'p<sub>Fk</sub>·D<sub>F</sub>·K/E<sub>A</sub>', `${fmt(pFk)}·${fmt(DF)}·${fmt(K, 4)}/${fmt(EA)} mm`, Zk, 'µm'));
  const RzA = has(inp.RzA) ? num(inp.RzA) : 10, RzI = has(inp.RzI) ? num(inp.RzI) : 6;
  const G = 0.4 * (RzA + RzI);
  st.row(eq('G', '0,4·(Rz<sub>Ai</sub> + Rz<sub>Ia</sub>)', `0,4·(${fmt(RzA)} + ${fmt(RzI)}) µm`, G, 'µm'));
  const Uu = Zk + G;
  st.row(eq(s('Ü', 'u'), 'Z<sub>k</sub> + G', `${fmt(Zk)} + ${fmt(G)} µm`, Uu, 'µm'));
  st.ref(R.eqs(['12.14', '12.15', '12.16'], 'RM Gl. (12.14)–(12.16)'));
  st.answer('4.2', 'Mindestübermaß', `K = ${fmt(K, 4)}, Z<sub>k</sub> = ${fmt(Zk)} µm, G = ${fmt(G)} µm → Ü<sub>u</sub> = ${fmt(Uu)} µm`);

  st.add('4.3', 'Höchstübermaß Ü<sub>o</sub>');
  const SFA = has(inp.SFA) ? num(inp.SFA) : 1.1, SFI = has(inp.SFI) ? num(inp.SFI) : 1.1;
  const pg = [];
  if (mA) {
    const t = (DAa - DF) / 2, e = dEquivalent(mA, t), brittle = mA.kind === 'cast' && mA.group === 'GJL';
    const kt = Kt(mA, e.d, brittle ? 'Rm' : 'Re'), base = brittle ? mA.Rm : (mA.Re || mA.Rm), Re = kt.K * base;
    const p = Re / SFA * (1 - QA * QA) / Math.sqrt(3);
    st.row(`Außenteil ${esc(mA.name)}: t<sub>A</sub> = ${fmt(t)} mm, ${e.rule} = ${fmt(e.d)} mm → K<sub>t</sub> = ${fmt(kt.K, 3)} (${kt.curve}) → ${brittle ? 'R<sub>m</sub>' : 'R<sub>e</sub>'} = ${fmt(Re)} N/mm²`);
    st.row(eq(s('p', 'Fg,A'), `${brittle ? 'R<sub>m</sub>/S<sub>B</sub>' : 'R<sub>e</sub>/S<sub>FA</sub>'}·(1 − Q<sub>A</sub>²)/√3`, `${fmt(Re)}/${fmt(SFA)}·(1 − ${fmt(QA, 3)}²)/√3`, p, 'N/mm²'));
    pg.push({ p, lab: 'Außenteil' });
  }
  if (mI) {
    const kt = Kt(mI, DF, 'Re'), Re = kt.K * (mI.Re || mI.Rm);
    const p = QI > 0 ? Re / SFI * (1 - QI * QI) / Math.sqrt(3) : Re / SFI * 2 / Math.sqrt(3);
    st.row(`Innenteil ${esc(mI.name)}: K<sub>t</sub> = ${fmt(kt.K, 3)} (${kt.curve}) → R<sub>e</sub> = ${fmt(Re)} N/mm²`);
    st.row(eq(s('p', 'Fg,I'), QI > 0 ? 'R<sub>e</sub>/S<sub>FI</sub>·(1 − Q<sub>I</sub>²)/√3' : 'R<sub>e</sub>/S<sub>FI</sub>·2/√3 (Vollwelle)', '', p, 'N/mm²'));
    pg.push({ p, lab: 'Innenteil' });
  }
  st.ref(R.eq('12.17', '(größte zulässige Fugenpressung)'));
  st.ref(R.tb('3-11', null, null, 'RM TB 3-11 (K<sub>t</sub>)'));
  if (!pg.length) { st.warn('Werkstoffe fehlen für p<sub>Fg</sub>.'); return st; }
  const g = pg.reduce((a, b) => a.p <= b.p ? a : b);
  st.row(`maßgebend: ${g.lab} → p<sub>Fg</sub> = <b>${fmt(g.p)}</b> N/mm²`);
  const Zg = g.p * DF / EA * K * 1000, Uo = Zg + G;
  st.row(eq(s('Z', 'g'), 'p<sub>Fg</sub>·D<sub>F</sub>·K/E<sub>A</sub>', `${fmt(g.p)}·${fmt(DF)}·${fmt(K, 4)}/${fmt(EA)} mm`, Zg, 'µm'));
  st.row(eq(s('Ü', 'o'), 'Z<sub>g</sub> + G', `${fmt(Zg)} + ${fmt(G)} µm`, Uo, 'µm'));
  st.ref(R.eqs(['12.18', '12.19'], 'RM Gl. (12.18), (12.19)'));
  st.answer('4.3', 'Höchstübermaß', `p<sub>Fg</sub> = ${fmt(g.p)} N/mm², Z<sub>g</sub> = ${fmt(Zg)} µm → Ü<sub>o</sub> = ${fmt(Uo)} µm`);

  st.add('4.4', 'Passtoleranz und Passung');
  const PT = Uo - Uu;
  st.row(eq(s('P', 'T'), 'Ü<sub>o</sub> − Ü<sub>u</sub>', `${fmt(Uo)} − ${fmt(Uu)} µm`, PT, 'µm'));
  st.ref(R.eq('12.20'));
  if (PT <= 0) { st.row('<b class="bad">P<sub>T</sub> ≤ 0 → kein elastischer Pressverband möglich</b> (größere Nabe, anderer Werkstoff oder elastisch-plastisch auslegen).'); st.answer('4.4', 'Passung', 'P<sub>T</sub> ≤ 0 – nicht ausführbar', false); return st; }
  let grade = has(inp.holeGrade) ? num(inp.holeGrade) : null;
  if (!grade) { const TBt = 0.6 * PT; for (let gr = 11; gr >= 4; gr--) { const it = itValue(DF, gr); if (it <= TBt) { grade = gr; break; } } st.row(`Faustregel T<sub>B</sub> ≈ 0,6·P<sub>T</sub> = ${fmt(0.6 * PT)} µm → größter Grundtoleranzgrad darunter: IT${grade}`); }
  const ES = itValue(DF, grade), EIh = 0;
  st.row(`Bohrung <b>H${grade}</b>: EI = 0, ES = T<sub>B</sub> = ${fmt(ES)} µm (TB 2-1)`);
  const eiMin = ES + Uu, esMax = EIh + Uo;
  st.row(`Welle: ei ≥ ES + Ü<sub>u</sub> = ${fmt(eiMin)} µm, es ≤ EI + Ü<sub>o</sub> = ${fmt(esMax)} µm → T<sub>W,max</sub> = ${fmt(esMax - eiMin)} µm`);
  let best = null;
  for (const L of ['k', 'm', 'n', 'p', 'r', 's', 't', 'u', 'x', 'z', 'za', 'zb', 'zc']) {
    for (let gr = 9; gr >= 3; gr--) {
      const dv = shaftDev(DF, L, gr); if (!dv) continue;
      if (dv.ei >= eiMin && dv.es <= esMax) { if (!best || gr > best.gr || (gr === best.gr && dv.ei < best.dv.ei)) best = { L, gr, dv }; }
    }
  }
  st.ref(R.tb('2-1', null, null, 'RM TB 2-1 (Grundtoleranzen IT)'));
  st.ref(R.tb('2-2', null, null, 'RM TB 2-2 (Grundabmaße Wellen)'));
  if (best) {
    const Uu2 = best.dv.ei - ES, Uo2 = best.dv.es - EIh;
    st.row(`Gewählt: <b>Ø${fmt(DF)} H${grade}/${best.L}${best.gr}</b> (ei = ${fmt(best.dv.ei)} µm, es = ${fmt(best.dv.es)} µm)`);
    st.row(`wirkliche Übermaße: Ü'<sub>u</sub> = ei − ES = ${fmt(Uu2)} µm, Ü'<sub>o</sub> = es − EI = ${fmt(Uo2)} µm`);
    st.answer('4.4', 'Passung', `P<sub>T</sub> = ${fmt(PT)} µm → H${grade}/${best.L}${best.gr} (Ü'<sub>u</sub> = ${fmt(Uu2)}, Ü'<sub>o</sub> = ${fmt(Uo2)} µm)`, true);
  } else {
    const cand = ['k', 'm', 'n', 'p', 'r', 's', 't', 'u', 'x', 'z', 'za', 'zb', 'zc'].map(L => ({ L, ei: shaftDev(DF, L, 6)?.ei })).filter(x => x.ei != null && x.ei >= eiMin)[0];
    st.row(`<b class="bad">Keine Wellen-Toleranzklasse passt elastisch hinein</b> (T<sub>W</sub> zu klein). ${cand ? `Grundabmaß ≥ ${fmt(eiMin)} µm: „${cand.L}“ (ei = ${fmt(cand.ei)} µm).` : ''} Lösung: kleineren Bohrungs-Toleranzgrad (z. B. H${Math.max(5, grade - 1)}) oder elastisch-plastischen Pressverband wählen – so argumentiert auch die Musterlösung WS23K1.`);
    st.answer('4.4', 'Passung', `P<sub>T</sub> = ${fmt(PT)} µm, H${grade}: ei ≥ ${fmt(eiMin)}, es ≤ ${fmt(esMax)} µm → elastisch nicht erreichbar`, false);
  }
  st.related = relatedExams(D, 'press', ''); st.lecture = 'press'; st.asChapter = '12';
  return st;
}

// ======================= 4) Wälzlager =======================
export function bearingData(D, code) {
  const m = String(code || '').match(/(\d{2})(\d{2})$/);
  if (!m) return null;
  const series = m[1], kz = m[2];
  const dims = D.lagerDims[kz], C = D.lagerC[kz]?.[series];
  if (!dims || !C) return null;
  const sd = dims['s' + series];
  return { code: series + kz, series, kz, d: dims.d, D: sd?.[0], B: sd?.[1], C: C[0], C0: C[1] };
}
export function solveLager(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const p = inp.type === 'rolle' ? 10 / 3 : 3;
  let n = num(inp.n);
  const Fr = num(inp.Fr), Fa = has(inp.Fa) ? num(inp.Fa) : 0, KA = has(inp.KA) ? num(inp.KA) : 1;
  if (!has(Fr)) { st.warn('Radialkraft F<sub>r</sub> fehlt.'); return st; }
  // speed
  if (!has(n) && has(inp.v) && has(inp.DR)) {
    st.add('3.2', 'Drehzahl');
    n = num(inp.v) / (PI * num(inp.DR) / 1000) * 60;
    st.row(eq('n', 'v/(π·D<sub>R</sub>)', `${fmt(num(inp.v))} m/s / (π·${fmt(num(inp.DR) / 1000, 3)} m)`, n / 60, 's⁻¹') + ` = <b>${fmt(n)}</b> min⁻¹`);
    st.answer('3.2', 'Drehzahl', `n = ${fmt(n)} min⁻¹`);
  }
  const Lh = has(inp.Lh) ? num(inp.Lh) : NaN, L10req = has(inp.L10req) ? num(inp.L10req) : (has(Lh) && has(n) ? Lh * 60 * n / 1e6 : NaN);
  let b = null;
  if (inp.mode === 'auswahl') {
    st.add('3.1', 'Lager auswählen');
    const P0 = KA * Fr; // first guess (axial handled after choice)
    const Cerf = P0 * Math.pow(L10req, 1 / p);
    if (has(Lh)) st.row(eq(s('L', '10,erf'), 'L<sub>10h</sub>·60·n/10⁶', `${fmt(Lh)}·60·${fmt(n)}/10⁶`, L10req, '10⁶ Umdr.'));
    st.row(eq(s('C', 'erf'), 'P·L<sub>10</sub><sup>1/p</sup>', `${fmt(P0)} kN·${fmt(L10req)}<sup>1/${p === 3 ? 3 : '3,33'}</sup>`, Cerf, 'kN') + (Fa ? ' (zunächst mit P ≈ F<sub>r</sub>, danach mit X, Y nachgerechnet)' : ''));
    const dReq = num(inp.dBore), DMax = has(inp.DMax) ? num(inp.DMax) : Infinity;
    const series = (inp.series ? [String(inp.series)] : ['60', '62', '63', '64']);
    const cands = [];
    for (const [kz, dims] of Object.entries(D.lagerDims)) {
      if (has(dReq) && dims.d !== dReq) continue;
      for (const se of series) { const C = D.lagerC[kz]?.[se]; const sd = dims['s' + se]; if (C && sd && C[0] >= Cerf && sd[0] <= DMax) cands.push({ code: se + kz, series: se, kz, d: dims.d, D: sd[0], B: sd[1], C: C[0], C0: C[1] }); }
    }
    cands.sort((a, b) => a.D - b.D || a.C - b.C);
    st.ref(R.tb('14-2', null, null, 'RM TB 14-2 (Tragzahlen)'));
    st.ref(R.tb('14-1', null, null, 'RM TB 14-1 (Maße)'));
    if (!cands.length) { st.row('<b class="bad">Kein Rillenkugellager der Reihen ' + series.join('/') + ' erfüllt C ≥ C<sub>erf</sub>' + (Number.isFinite(DMax) ? ` und D ≤ ${fmt(DMax)} mm` : '') + '.</b> Andere Lagerart (z. B. Zylinderrollenlager) oder zwei Lager prüfen.'); st.answer('3.1', 'Lager', 'kein passendes Lager', false); return st; }
    // mit Axialkraft hängt P über X, Y vom C0 des Lagers ab: erstes Lager nehmen, das mit eigenem P reicht
    const Pof = c => { if (!(Fa > 0)) return KA * Fr; const r = Math.max(0.025, Math.min(0.5, Fa / c.C0)), e = interp(TAB.RKL.fac, TAB.RKL.e, r); return KA * (Fa / Fr > e ? 0.56 * Fr + interp(TAB.RKL.fac, TAB.RKL.Y, r) * Fa : Fr); };
    b = cands.find(c => c.C >= Pof(c) * Math.pow(L10req, 1 / p)) || cands[0];
    st.row(`Kandidaten (Bohrung ${has(dReq) ? fmt(dReq) + ' mm' : 'beliebig'}${Number.isFinite(DMax) ? `, D ≤ ${fmt(DMax)} mm` : ''}): ` + cands.slice(0, 4).map(c => `${c.code} (C = ${fmt(c.C)} kN, D = ${fmt(c.D)})`).join(', '));
    st.row(`Gewählt: <b>Rillenkugellager DIN 625 – ${b.code}</b>: d = ${b.d} mm, D = ${fmt(b.D)} mm, B = ${fmt(b.B)} mm, C = ${fmt(b.C)} kN, C<sub>0</sub> = ${fmt(b.C0)} kN`);
    st.answer('3.1', 'Lager', `DIN 625 – ${b.code}: d = ${b.d}, D = ${fmt(b.D)}, B = ${fmt(b.B)} mm, C = ${fmt(b.C)} kN, C<sub>0</sub> = ${fmt(b.C0)} kN`);
  } else {
    st.add('3.1', 'Lagerdaten');
    b = bearingData(D, inp.code);
    if (has(inp.C)) b = { ...(b || { code: inp.code || '?' }), C: num(inp.C), C0: has(inp.C0) ? num(inp.C0) : b?.C0 };
    if (!b) { st.warn('Lager nicht gefunden – Bezeichnung (z. B. 6208) oder C/C<sub>0</sub> eingeben.'); return st; }
    st.row(`Rillenkugellager DIN 625 – <b>${esc(b.code)}</b>: d = ${b.d ?? '–'} mm, D = ${fmt(b.D)} mm, B = ${fmt(b.B)} mm, <b>C = ${fmt(b.C)} kN</b>, C<sub>0</sub> = ${fmt(b.C0)} kN`);
    if (has(inp.C)) st.row('C/C<sub>0</sub> aus der Klausur-Tabelle übernommen (Teil C kann von RM abweichen, z. B. Decker).');
    st.ref(R.tb('14-2', String(b.kz || ''), [fmt(b.C), fmt(b.C0)], `RM TB 14-2 – Reihe ${b.series || ''}, Kennzahl ${b.kz || ''}`));
    st.ref(R.tb('14-1', null, null, 'RM TB 14-1 (Maße d, D, B)'));
    st.answer('3.1', 'Lagerdaten', `${esc(b.code)}: d = ${b.d ?? '–'}, D = ${fmt(b.D)}, B = ${fmt(b.B)} mm, C = ${fmt(b.C)} kN, C<sub>0</sub> = ${fmt(b.C0)} kN`);
  }
  st.add('3.3', 'Äquivalente Belastung und nominelle Lebensdauer');
  let X = 1, Y = 0;
  if (Fa > 0) {
    const r = Fa / b.C0, e = interp(TAB.RKL.fac, TAB.RKL.e, Math.max(0.025, Math.min(0.5, r)));
    st.row(`F<sub>a</sub>/C<sub>0</sub> = ${fmt(Fa)}/${fmt(b.C0)} = ${fmt(r, 3)} → e = ${fmt(e, 3)} (TB 14-3a, interpoliert)`);
    if (Fa / Fr > e) { X = 0.56; Y = interp(TAB.RKL.fac, TAB.RKL.Y, Math.max(0.025, Math.min(0.5, r))); st.row(`F<sub>a</sub>/F<sub>r</sub> = ${fmt(Fa / Fr, 3)} > e → X = 0,56, Y = ${fmt(Y, 3)}`); }
    else st.row(`F<sub>a</sub>/F<sub>r</sub> = ${fmt(Fa / Fr, 3)} ≤ e → X = 1, Y = 0`);
    st.ref(R.tb('14-3', 'Rillenkugellager', [], 'RM TB 14-3a (X, Y, e)'));
  }
  const P = KA * (X * Fr + Y * Fa);
  st.row(eq('P', `${KA !== 1 ? 'K<sub>A</sub>·' : ''}(X·F<sub>r</sub> + Y·F<sub>a</sub>)`, `${KA !== 1 ? fmt(KA) + '·' : ''}(${fmt(X)}·${fmt(Fr)} + ${fmt(Y, 3)}·${fmt(Fa)}) kN`, P, 'kN'));
  st.ref(R.eq('14.6'));
  const L10 = Math.pow(b.C / P, p);
  st.row(eq(s('L', '10'), '(C/P)<sup>p</sup>', `(${fmt(b.C)}/${fmt(P)})<sup>${p === 3 ? 3 : '10/3'}</sup>`, L10, '10⁶ Umdr.'));
  let L10h = NaN;
  if (has(n)) { L10h = L10 * 1e6 / (60 * n); st.row(eq(s('L', '10h'), '10⁶·L<sub>10</sub>/(60·n)', `10⁶·${fmt(L10)}/(60·${fmt(n)})`, L10h, 'h')); }
  st.ref(R.eq('14.5a', '(Lebensdauer)'));
  st.answer('3.3', 'Lebensdauer', `P = ${fmt(P)} kN, L<sub>10</sub> = ${fmt(L10)}·10⁶ Umdr.${has(n) ? `, L<sub>10h</sub> = ${fmt(L10h)} h` : ''}`);
  if (has(Lh) || has(inp.L10req)) {
    st.add('3.4', 'Lebensdauernachweis');
    const ok = has(Lh) ? L10h >= Lh : L10 >= num(inp.L10req);
    st.row(has(Lh) ? `L<sub>10h</sub> = ${fmt(L10h)} h ${ok ? '≥' : '<'} L<sub>10h,erf</sub> = ${fmt(Lh)} h → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>` : `L<sub>10</sub> = ${fmt(L10)} ${ok ? '≥' : '<'} ${fmt(num(inp.L10req))}·10⁶ → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>`);
    st.answer('3.4', 'Nachweis', ok ? 'erfüllt' : 'nicht erfüllt', ok);
  }
  st.related = relatedExams(D, 'lager', inp.mode === 'auswahl' ? 'auswahl' : Fa ? 'axial' : 'radial'); st.lecture = 'lager'; st.asChapter = '14';
  return st;
}

// ======================= 5) Bolzen =======================
export function solveBolzen(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const F = num(inp.F), KA = has(inp.KA) ? num(inp.KA) : 1;
  if (!has(F)) { st.warn('Stangenkraft F fehlt.'); return st; }
  const fall = num(inp.fall) || 1, gleit = !!inp.gleitend;
  const load = inp.load || 'schwellend';
  const k = { 1: gleit ? 1.9 : 1.6, 2: gleit ? 1.4 : 1.1, 3: gleit ? 1.2 : 1.1 }[fall];
  const matB = inp.matB ? findMaterial(D, inp.matB) : null;
  const RmB = has(inp.RmB) ? num(inp.RmB) : matB ? matB.Rm : 400;
  const fb = { ruhend: 0.3, schwellend: 0.2, wechselnd: 0.15 }[load], ft = { ruhend: 0.2, schwellend: 0.15, wechselnd: 0.1 }[load];
  st.add('4.1', 'Bolzendurchmesser (Biegung)');
  const sbz = fb * RmB;
  st.row(`R<sub>m</sub> = ${fmt(RmB)} N/mm² ${matB ? '(' + esc(matB.name) + ')' : '(Richtwert für nicht gehärtete Normbolzen)'}; Belastung ${load} → σ<sub>b,zul</sub> = ${fmt(fb)}·R<sub>m</sub> = <b>${fmt(sbz)}</b> N/mm²`);
  st.row(`Einbaufall ${fall}${gleit ? ' (gleitende Flächen)' : ''} → k = ${fmt(k)}`);
  const dErf = k * Math.sqrt(KA * F / sbz);
  st.row(eq(s('d', 'erf'), 'k·√(K<sub>A</sub>·F/σ<sub>b,zul</sub>)', `${fmt(k)}·√(${fmt(KA)}·${fmt(F)} N/${fmt(sbz)} N/mm²)`, dErf, 'mm'));
  st.ref(R.eq('9.1', '(Bolzendurchmesser)'));
  st.answer('4.1', 'Bolzendurchmesser', `d<sub>erf</sub> ≈ ${fmt(dErf)} mm`);
  st.add('4.2', 'Bolzen nach ISO 2340 wählen (TB 9-2)');
  const B = D.bolzen, i = B.d1.findIndex(x => x >= dErf - 1e-9);
  if (i < 0) { st.warn('Durchmesser größer als TB 9-2.'); return st; }
  const d = B.d1[i], d3 = B.d3[i], s_ = B.s[i], w = B.w[i];
  st.row(`nächstgrößer: <b>d = ${d} mm</b>; d<sub>3</sub> = ${fmt(d3)} mm, Scheibe s = ${fmt(s_)} mm, w = ${fmt(w)} mm`);
  const tS = num(inp.tS), tG = num(inp.tG);
  st.ref(R.tb('9-2', 'd1', [String(d)], 'RM TB 9-2 (Bolzen ISO 2340)'));
  let desig = `Bolzen ISO 2340 – B – ${d} × l<sub>1</sub> × l<sub>2</sub> – St`;
  if (has(tS) && has(tG)) {
    const lk = tS + 2 * tG, l1min = lk + 2 * (s_ + w) + d3, l2 = lk + 2 * s_ + d3;
    const l1 = D.bolzenLengths.find(x => x >= l1min - 1e-9) || Math.ceil(l1min / 20) * 20;
    st.row(eq(s('l', 'k'), 't<sub>S</sub> + 2·t<sub>G</sub>', `${fmt(tS)} + 2·${fmt(tG)} mm`, lk, 'mm'));
    st.row(eq(s('l', '1'), 'l<sub>k</sub> + 2·(s + w) + d<sub>3</sub>', `${fmt(lk)} + 2·(${fmt(s_)} + ${fmt(w)}) + ${fmt(d3)} mm`, l1min, 'mm') + ` → aufgerundet <b>l<sub>1</sub> = ${l1} mm</b>`);
    st.row(eq(s('l', '2'), 'l<sub>k</sub> + 2·s + d<sub>3</sub>', `${fmt(lk)} + 2·${fmt(s_)} + ${fmt(d3)} mm`, l2, 'mm'));
    desig = `Bolzen ISO 2340 – B – ${d} × ${l1} × ${fmt(l2)} – St`;
  } else st.row('Für die Länge: t<sub>S</sub> und t<sub>G</sub> eintragen (l<sub>k</sub> = t<sub>S</sub> + 2t<sub>G</sub>).');
  st.row(`Bezeichnung: <b>${desig}</b>`);
  st.answer('4.2', 'Bolzen', desig);
  st.add('4.3', 'Abscheren');
  const As = PI * d * d / 4, tau = 4 / 3 * KA * F / (2 * As), tz = ft * RmB;
  st.row(eq(s('A', 'S'), 'π·d²/4', `π·${d}²/4`, As, 'mm²'));
  st.row(eq(s('τ', 'max'), '4/3·K<sub>A</sub>·F/(2·A<sub>S</sub>)', `4/3·${fmt(KA)}·${fmt(F)}/(2·${fmt(As)})`, tau, 'N/mm²') + ` ${tau <= tz ? '≤' : '>'} τ<sub>a,zul</sub> = ${fmt(ft)}·R<sub>m</sub> = ${fmt(tz)} N/mm² → <b class="${tau <= tz ? 'ok' : 'bad'}">${tau <= tz ? 'erfüllt' : 'nicht erfüllt'}</b>`);
  st.ref(R.eq('9.3', '(Schubspannung)'));
  st.answer('4.3', 'Abscheren', `τ<sub>max</sub> = ${fmt(tau)} ${tau <= tz ? '≤' : '>'} ${fmt(tz)} N/mm²`, tau <= tz);
  st.add('4.4', 'Flächenpressung');
  const matG = inp.matG ? findMaterial(D, inp.matG) : null, matS = inp.matS ? findMaterial(D, inp.matS) : null;
  const fp = load === 'ruhend' ? 0.35 : 0.25;
  const parts = [];
  if (has(tG)) parts.push({ lab: 'Gabel', A: 2 * d * tG, Rm: matG ? matG.Rm : (has(inp.RmG) ? num(inp.RmG) : RmB), m: matG });
  if (has(tS)) parts.push({ lab: 'Stange', A: d * tS, Rm: matS ? matS.Rm : (has(inp.RmS) ? num(inp.RmS) : RmB), m: matS });
  let allOk = true;
  for (const pt of parts) {
    const pv = KA * F / pt.A, pz = fp * Math.min(pt.Rm, RmB), ok = pv <= pz; allOk = allOk && ok;
    st.row(`${pt.lab}: A<sub>proj</sub> = ${pt.lab === 'Gabel' ? '2·d·t<sub>G</sub>' : 'd·t<sub>S</sub>'} = ${fmt(pt.A)} mm² → ` + eq('p', 'K<sub>A</sub>·F/A<sub>proj</sub>', '', pv, 'N/mm²') + ` ${ok ? '≤' : '>'} p<sub>zul</sub> = ${fmt(fp)}·R<sub>m</sub> = ${fmt(pz)} N/mm² (${pt.m ? esc(pt.m.name) : 'R<sub>m</sub> = ' + fmt(Math.min(pt.Rm, RmB))}; schwächerer Werkstoff) → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>`);
  }
  if (!parts.length) st.row('t<sub>S</sub>/t<sub>G</sub> eintragen für die Flächenpressung.');
  st.ref(R.eq('9.4', '(Flächenpressung)'));
  st.ref(R.tb('9-1', null, null, 'RM TB 9-1 (p<sub>zul</sub> bei Gleitbewegung)'));
  if (parts.length) st.answer('4.4', 'Flächenpressung', allOk ? 'erfüllt' : 'nicht erfüllt', allOk);
  if (has(tS) && has(tG)) {
    st.add('4.5', 'Biegespannung (Kontrolle)');
    const Mb = fall === 1 ? F * (tS + 2 * tG) / 8 : fall === 2 ? F * tS / 8 : F * tG / 4;
    const sb = KA * Mb / (0.1 * d ** 3);
    st.row(eq(s('M', 'b,max'), fall === 1 ? 'F·(t<sub>S</sub> + 2t<sub>G</sub>)/8' : fall === 2 ? 'F·t<sub>S</sub>/8' : 'F·t<sub>G</sub>/4', '', Mb, 'Nmm'));
    st.row(eq(s('σ', 'b'), 'K<sub>A</sub>·M<sub>b</sub>/(0,1·d³)', '', sb, 'N/mm²') + ` ${sb <= sbz ? '≤' : '>'} ${fmt(sbz)} N/mm²`);
    st.ref(R.eq('9.2'));
  }
  st.related = relatedExams(D, 'bolzen', ''); st.lecture = 'bolzen'; st.asChapter = '9';
  return st;
}

// ======================= 6) Passung / Toleranz =======================
export function parseFit(t) {
  const m = String(t || '').replace(/\s+/g, '').replace(/^Ø|^⌀/, '').match(/^(\d+(?:[.,]\d+)?)([A-Z]{1,2})(\d{1,2})\/?([a-z]{1,2})(\d{1,2})$/);
  if (!m) return null;
  return { d: parseFloat(m[1].replace(',', '.')), H: m[2], hg: +m[3], s: m[4], sg: +m[5] };
}
export function solvePassung(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const f = parseFit(inp.fit);
  if (!f) { st.warn('Passung im Format „36 H7/s6“ eingeben.'); return st; }
  st.add('P.1', `Abmaße für Ø${fmt(f.d)} ${f.H}${f.hg}/${f.s}${f.sg}`);
  const h = holeDev(f.d, f.H, f.hg), w = shaftDev(f.d, f.s, f.sg);
  if (!h || !w) { st.warn('Toleranzklasse nicht in den Tabellen (bis 500 mm, a–zc).'); return st; }
  st.row(`Bohrung ${f.H}${f.hg}: IT${f.hg} = ${fmt(itValue(f.d, f.hg))} µm → ES = ${fmt(h.ES)} µm, EI = ${fmt(h.EI)} µm`);
  st.row(`Welle ${f.s}${f.sg}: IT${f.sg} = ${fmt(itValue(f.d, f.sg))} µm → es = ${fmt(w.es)} µm, ei = ${fmt(w.ei)} µm`);
  st.row(`Grenzmaße: Bohrung ${fmt(f.d + h.EI / 1000, 3)} … ${fmt(f.d + h.ES / 1000, 3)} mm; Welle ${fmt(f.d + w.ei / 1000, 3)} … ${fmt(f.d + w.es / 1000, 3)} mm`);
  st.ref(R.tb('2-1', null, null, 'RM TB 2-1 (IT)'));
  st.ref(R.tb('2-2', null, null, 'RM TB 2-2 (Wellen)'));
  st.ref(R.tb('2-3', null, null, 'RM TB 2-3 (Bohrungen)'));
  st.add('P.2', 'Spiel / Übermaß');
  const Smax = h.ES - w.ei, Smin = h.EI - w.es;
  const kind = Smin >= 0 ? 'Spielpassung' : Smax <= 0 ? 'Übermaßpassung' : 'Übergangspassung';
  st.row(`Höchstpassung P<sub>SH</sub> = ES − ei = ${fmt(Smax)} µm; Mindestpassung P<sub>SM</sub> = EI − es = ${fmt(Smin)} µm`);
  st.row(`→ <b>${kind}</b>${kind === 'Übermaßpassung' ? ` (Ü<sub>u</sub> = ${fmt(-Smax)} µm, Ü<sub>o</sub> = ${fmt(-Smin)} µm)` : ''}; Passtoleranz P<sub>T</sub> = ${fmt(Smax - Smin)} µm`);
  st.answer('P', 'Passung', `${kind}: P<sub>SH</sub> = ${fmt(Smax)} µm, P<sub>SM</sub> = ${fmt(Smin)} µm`);
  st.lecture = 'tz_tol';
  return st;
}


// ======================= Keilwelle (RM 12.2.2, Gl. 12.3, TB 12-3) =======================
export function parseProfile(code) {
  const m = String(code || '').match(/(\d{1,2})\s*[x×*\s]\s*(\d{2,3})\s*[x×*\s]\s*(\d{2,3})/);
  return m ? { n: +m[1], d: +m[2], D: +m[3] } : null;
}
export function solveKeilwelle(inp, D) {
  const st = new Steps(), R = makeRefs(D);
  const pr = parseProfile(inp.code) || (has(inp.n) && has(inp.d) && has(inp.D) ? { n: num(inp.n), d: num(inp.d), D: num(inp.D) } : null);
  if (!pr) { st.warn('Keilwellenprofil fehlt (z. B. 10 x 23 x 29 = Anzahl Keile × d × D).'); return st; }
  const { n, d } = pr, Da = pr.D;
  st.add('3.1', 'Keilwellen-Daten (TB 12-3a)');
  const dm = (Da + d) / 2, htr = 0.4 * (Da - d);
  st.row(`Profil n × d × D = <b>${n} × ${fmt(d)} × ${fmt(Da)}</b> mm (n Keile, Innen-Ø d, Außen-Ø D)`);
  st.row(eq(s('d', 'm'), '(D + d)/2', `(${fmt(Da)} + ${fmt(d)})/2 mm`, dm, 'mm'));
  st.row(eq(s('h', 'tr'), '0,4·(D − d)', `0,4·(${fmt(Da)} − ${fmt(d)}) mm`, htr, 'mm') + ' (tragende Keilhöhe mit Fasen, RM zu Gl. 12.3)');
  st.ref(R.tb('12-3', null, [String(d), String(Da)], 'RM TB 12-3a – Keilwellen-Profil'));
  st.answer('3.1', 'Keilwellen-Daten', `n = ${n}, d = ${fmt(d)} mm, D = ${fmt(Da)} mm → d<sub>m</sub> = ${fmt(dm)} mm, h<sub>tr</sub> = ${fmt(htr)} mm`);
  const KA = has(inp.KA) ? num(inp.KA) : 1, Tn = num(inp.T), NL = has(inp.NL) ? num(inp.NL) : NaN;
  const Tmax = has(inp.Tmax) ? num(inp.Tmax) : (has(inp.TmaxFactor) && has(Tn) ? num(inp.TmaxFactor) * Tn : NaN);
  const Teq = has(Tn) ? KA * Tn : NaN;
  if (!has(Tmax) && !has(Teq)) { st.warn('Drehmoment T bzw. T<sub>max</sub> fehlt.'); return st; }
  const pz = pzulFor(st, R, D, inp, [['Welle', inp.matW, d, false], ['Nabe', inp.matN, d, true]], d, '3.2', NL);
  if (!pz) return st;
  const { pzul, weak, fL } = pz;
  const phi = 0.75, L = num(inp.L);
  st.add('3.2', 'Festigkeitsnachweis: Flächenpressung (Gl. 12.3)');
  st.ref(R.eq('12.3', '(Keilwelle)'));
  const cases = [];
  if (has(Tmax)) cases.push({ T: Tmax, lim: fL * pzul, lab: `statisch, T<sub>max</sub> = ${fmt(Tmax)} Nm`, k: 's' });
  if (has(Teq)) cases.push({ T: Teq, lim: pzul, lab: `dynamisch, T = K<sub>A</sub>·T<sub>nenn</sub> = ${fmt(Teq)} Nm`, k: 'd' });
  if (has(L)) for (const c of cases) {
    const p = 2 * c.T * 1000 / (dm * L * htr * phi * n), ok = p <= c.lim;
    st.row(`${c.lab}: ` + eq(s('p', 'm'), '2·T/(d<sub>m</sub>·L·h<sub>tr</sub>·0,75·n)', `2·${fmt(c.T * 1000)}/(${fmt(dm)}·${fmt(L)}·${fmt(htr)}·0,75·${n})`, p, 'N/mm²') + ` ${ok ? '≤' : '>'} ${fmt(c.lim)} → <b class="${ok ? 'ok' : 'bad'}">${ok ? 'erfüllt' : 'nicht erfüllt'}</b>`);
    st.answer('3.2' + c.k, 'Flächenpressung ' + (c.k === 's' ? 'statisch' : 'dynamisch'), `p<sub>m</sub> = ${fmt(p)} N/mm² ${ok ? '≤' : '>'} p<sub>zul</sub> = ${fmt(c.lim)} N/mm² (${esc(weak)})`, ok);
  } else st.row('Tragende Länge L fehlt – nur Mindestlänge berechnet.');
  st.add('3.3', 'Mindest-Profillänge');
  for (const c of cases) {
    const Lmin = 2 * c.T * 1000 / (dm * htr * phi * n * c.lim);
    st.row(`${c.lab}: ` + eq(s('L', 'min'), '2·T/(d<sub>m</sub>·h<sub>tr</sub>·0,75·n·p<sub>zul</sub>)', `2·${fmt(c.T * 1000)}/(${fmt(dm)}·${fmt(htr)}·0,75·${n}·${fmt(c.lim)})`, Lmin, 'mm'));
    st.answer('3.3' + c.k, 'Mindest-Profillänge', `L<sub>min</sub> = ${fmt(Lmin)} mm${has(L) ? ` (vorhanden ${fmt(L)} mm)` : ''}`);
  }
  if (has(L) && L > 1.3 * d) st.row(`Hinweis: L > 1,3·d = ${fmt(1.3 * d)} mm trägt rechnerisch nicht voll (RM zu Gl. 12.1).`);
  if (!has(inp.KA) && has(Tn)) st.warn('K<sub>A</sub> nicht angegeben – mit 1 gerechnet. Bei Stößen K<sub>A</sub> aus TB 3-5 wählen.');
  st.related = relatedExams(D, 'keilwelle'); st.asChapter = '12';
  return st;
}

export const SOLVERS = { keilwelle: solveKeilwelle, dauer: solveDauer, passfeder: solvePassfeder, press: solvePress, lager: solveLager, bolzen: solveBolzen, passung: solvePassung };
export { SHAFT_LETTERS };
