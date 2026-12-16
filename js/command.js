// Kurzbefehle in der Suchzeile, z. B. „dauer d=90 D=100 Mb=782 w T=3200 s S275JR quernut rz=16“.
import { TASKS } from './forms.js';
import { NOTCHES } from './solvers.js';
import { findMaterial } from './core.js';

const TYPE_WORDS = {
  dauer: ['dauer', 'dauerfestigkeit', 'df', 'festigkeit', 'festigkeitslehre'],
  passfeder: ['passfeder', 'pf', 'wnv'],
  keilwelle: ['keilwelle', 'kw', 'profilwelle'],
  press: ['press', 'pressverband', 'pv', 'querpressverband'],
  lager: ['lager', 'wälzlager', 'waelzlager', 'wl'],
  bolzen: ['bolzen', 'bolzenverbindung'],
  passung: ['passung', 'iso'],
};
const ALIAS = {
  dauer: { werkstoff: 'mat', stoff: 'mat', roh: 'dRoh', r: 'R' },
  passfeder: { t: 'tN', nabe: 'matN', welle: 'matW', feder: 'matP', passfeder: 'matP', dn: 'DN', nl: 'NL', tmax: 'Tmax' },
  keilwelle: { nabe: 'matN', welle: 'matW', profil: 'code', l: 'L', t: 'tN' },
  press: { nabe: 'matA', aussen: 'matA', außen: 'matA', welle: 'matI', innen: 'matI', df: 'DF', d: 'DF', lf: 'lF', l: 'lF', daa: 'DAa', da: 'DAa', dii: 'DIi', di: 'DIi', h: 'holeGrade' },
  lager: { lh: 'Lh', l10h: 'Lh', l10: 'L10req', d: 'DR', c0: 'C0' },
  bolzen: { bolzen: 'matB', gabel: 'matG', stange: 'matS', ts: 'tS', tg: 'tG' },
  passung: {},
};
const NOTCH_WORDS = { nut: 'nutN1', passfedernut: 'nutN1', n1: 'nutN1', n2: 'nutN2', bohrung: 'querb', querbohrung: 'querb', glatt: 'kreis', rund: 'kreis', ring: 'rechtecknut', sicherungsring: 'rechtecknut', ringnut: 'rechtecknut' };
const MODES = { w: 'wechselnd', wechselnd: 'wechselnd', s: 'schwellend', schwellend: 'schwellend', st: 'statisch', stat: 'statisch', statisch: 'statisch', ruhend: 'statisch' };
const UNIT = /^(k?N(?:m|mm)?|mm|µm|um|kW|W|min-1|min⁻¹|1\/min|h|m\/s|MPa|N\/mm2|N\/mm²)$/i;
const FIT = /^[A-Z]{1,2}\d{1,2}\/[a-z]{1,2}\d{1,2}$/;

function convert(num, unit, fu) {
  if (!unit || !fu || unit === fu) return num;
  const u = unit.replace('um', 'µm');
  if ((u === 'kNm' && fu === 'Nm') || (u === 'kN' && fu === 'N') || (u === 'Nm' && fu === 'Nmm')) return num * 1000;
  if ((u === 'Nm' && fu === 'kNm') || (u === 'N' && fu === 'kN') || (u === 'Nmm' && fu === 'Nm')) return num / 1000;
  return num;
}
const de = n => String(+n.toPrecision(10)).replace('.', ',');

// → { type, values, used: ['d = 90', …], unknown: [...] } oder null, wenn es kein Befehl ist
export function parseCommand(q, D) {
  const toks = q.trim().split(/\s+/);
  const first = toks[0].toLowerCase();
  let type = Object.keys(TYPE_WORDS).find(t => TYPE_WORDS[t].includes(first));
  if (!type && toks.some(t => FIT.test(t))) type = 'passung';
  if (!type) return null;
  const rest = TYPE_WORDS[type].includes(first) ? toks.slice(1) : toks;
  const fields = TASKS[type].fields.filter(f => f.k), byKey = Object.fromEntries(fields.map(f => [f.k, f]));
  const values = {}, used = [], unknown = [];
  if (type === 'passung') { values.fit = rest.join(' '); return { type, values, used: [values.fit], unknown }; }
  const keyOf = k => {
    if (byKey[k]) return k;
    const a = ALIAS[type][k.toLowerCase()]; if (a && byKey[a]) return a;
    const ci = fields.filter(f => f.k.toLowerCase() === k.toLowerCase());
    return ci.length === 1 ? ci[0].k : null;
  };
  const setMode = (key, mode) => { const mk = key === 'Mb' ? 'MbMode' : key === 'T' ? 'TMode' : null; if (mk && byKey[mk]) { values[mk] = mode; return true; } return false; };
  let last = null;
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i], lo = t.toLowerCase();
    const kv = t.match(/^([A-Za-zäöüÄÖÜ_0-9]+)[=:](.+)$/);
    if (kv) {
      const key = keyOf(kv[1]); if (!key) { unknown.push(t); continue; }
      const f = byKey[key];
      if (f.t === 'mat') { const m = findMaterial(D, kv[2]); if (m) { values[key] = m.name; used.push(`${kv[1]} = ${m.name}`); } else unknown.push(t); continue; }
      if (f.t === 'sel') { const o = f.o.find(([k, l]) => k.toLowerCase() === kv[2].toLowerCase() || l.toLowerCase().startsWith(kv[2].toLowerCase())); if (o) { values[key] = o[0]; used.push(`${kv[1]} = ${o[1]}`); } else unknown.push(t); continue; }
      const m = kv[2].match(/^(-?\d+(?:[.,]\d+)?(?:e\d+)?|10\^\d+)([A-Za-zµ⁻¹\/²-]*)$/);
      if (!m) { values[key] = kv[2]; used.push(`${kv[1]} = ${kv[2]}`); continue; }
      let unit = m[2];
      if (!unit && UNIT.test(rest[i + 1] || '')) unit = rest[++i];
      if (MODES[unit.toLowerCase()]) { setMode(key, MODES[unit.toLowerCase()]); unit = ''; }
      const num = m[1].startsWith('10^') ? Number('1e' + m[1].slice(3)) : parseFloat(m[1].replace(',', '.'));
      values[key] = de(convert(num, unit, f.u));
      used.push(`${kv[1]} = ${values[key]}${f.u ? ' ' + f.u : ''}`); last = key;
      continue;
    }
    if (MODES[lo] && last && setMode(last, MODES[lo])) { used.push(`${last}: ${MODES[lo]}`); continue; }
    const notch = byKey.notch && (Object.keys(NOTCHES).find(k => k.toLowerCase() === lo) || NOTCH_WORDS[lo]);
    if (notch) { values.notch = notch; used.push(NOTCHES[notch]); continue; }
    if (type === 'lager' && /^\d{4,5}$/.test(t)) { values.code = t; used.push('Lager ' + t); continue; }
    if (type === 'keilwelle' && /^\d{1,2}[x×*]\d{2,3}[x×*]\d{2,3}$/i.test(t)) { values.code = t; used.push('Profil ' + t); continue; }
    const sel = fields.find(f => f.t === 'sel' && f.o.some(([k]) => k.length > 2 && k.toLowerCase() === lo));
    if (sel) { values[sel.k] = sel.o.find(([k]) => k.toLowerCase() === lo)[0]; used.push(lo); continue; }
    const mat = findMaterial(D, t);
    if (mat) { const f = fields.find(f => f.t === 'mat' && !values[f.k]); if (f) { values[f.k] = mat.name; used.push(mat.name); continue; } }
    unknown.push(t);
  }
  // Moment aus Kraft × Hebelarm bzw. aus Leistung und Drehzahl, wenn nur diese Werte da sind
  if (type === 'dauer' && !values.Mb && values.F && values.l) values.MbFromF = true;
  if (type === 'dauer' && !values.T && values.P && values.n) values.TfromP = true;
  return { type, values, used, unknown };
}

// Selbsttest (node js/command.js): Beispiel aus WS23K2
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('command.js')) {
  const D = { steels: [{ name: 'S275JR' }], casts: [], steelAliases: {} };
  const r = parseCommand('dauer d=90 D=100 Mb=782 w T=3,2kNm s S275JR quernut rz=16', D);
  console.assert(r.type === 'dauer' && r.values.d === '90' && r.values.D === '100' && r.values.Mb === '782' && r.values.MbMode === 'wechselnd', 'dauer 1', r);
  console.assert(r.values.T === '3200' && r.values.TMode === 'schwellend' && r.values.notch === 'quernut' && r.values.Rz === '16', 'dauer 2', r);
  console.assert(parseCommand('H7/s6 36', D).type === 'passung', 'passung');
  console.assert(parseCommand('wie groß ist die Kraft', D) === null, 'kein Befehl');
  console.log('command.js ok', r.unknown);
}
