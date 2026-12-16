// Input forms ("Gegeben" / "Gesucht") for each task type.
import { NOTCHES, LOADMODES } from './solvers.js';
import { esc, TAB } from './core.js';
import { fieldHelp } from './explain.js';

const notchOpts = Object.entries(NOTCHES);
const loadOpts = Object.entries(LOADMODES);
const is = (k, ...v) => f => v.includes(f[k]);

export const TASKS = {
  dauer: {
    title: 'Dauerfestigkeit', sub: 'Welle/Achse – Aufgabe 2 (2.1–2.7)', fields: [
      { h: 'Werkstoff' },
      { k: 'mat', l: 'Werkstoff (TB 1-1/1-2)', t: 'mat', def: 'E295' },
      { k: 'dRoh', l: 'Rohteil-Ø für K<sub>t</sub>', u: 'mm', ph: 'leer = D bzw. d' },
      { h: 'Geometrie / Kerbe' },
      { k: 'notch', l: 'Kerbart', t: 'sel', o: notchOpts, def: 'absatz' },
      { k: 'd', l: 'd (kleiner Ø / Nutgrund)', u: 'mm' },
      { k: 'D', l: 'D (großer Ø)', u: 'mm', when: is('notch', 'absatz', 'quernut', 'rechtecknut') },
      { k: 'R', l: 'R bzw. r (Kerbradius)', u: 'mm', when: is('notch', 'absatz', 'rechtecknut') },
      { k: 'dB', l: 'd<sub>B</sub> Bohrung (= 2r)', u: 'mm', when: is('notch', 'querb') },
      { k: 'nKeys', l: 'Anzahl Passfedern', t: 'sel', o: [['1', '1'], ['2', '2 (β × 1,15)']], def: '1', when: is('notch', 'nutN1', 'nutN2', 'quernut') },
      { h: 'Belastung' },
      { k: 'MbMode', l: 'Biegung', t: 'sel', o: loadOpts, def: 'wechselnd' },
      { k: 'Mb', l: 'M<sub>b</sub>', u: 'Nm', when: f => f.MbMode !== 'getrennt' && !f.MbFromF },
      { k: 'Mbm', l: 'M<sub>bm</sub> (Mittelwert)', u: 'Nm', when: is('MbMode', 'getrennt') },
      { k: 'Mba', l: 'M<sub>ba</sub> (Ausschlag)', u: 'Nm', when: is('MbMode', 'getrennt') },
      { k: 'MbFromF', l: 'M<sub>b</sub> aus Kraft × Hebelarm', t: 'chk', when: f => f.MbMode !== 'getrennt' },
      { k: 'F', l: 'Kraft F', u: 'N', when: f => f.MbFromF && f.MbMode !== 'getrennt' },
      { k: 'l', l: 'Hebelarm l', u: 'mm', when: f => f.MbFromF && f.MbMode !== 'getrennt' },
      { k: 'TMode', l: 'Torsion', t: 'sel', o: loadOpts, def: 'schwellend' },
      { k: 'T', l: 'T', u: 'Nm', when: f => f.TMode !== 'getrennt' && !f.TfromP },
      { k: 'Tm', l: 'T<sub>m</sub>', u: 'Nm', when: is('TMode', 'getrennt') },
      { k: 'Ta', l: 'T<sub>a</sub>', u: 'Nm', when: is('TMode', 'getrennt') },
      { k: 'TfromP', l: 'T aus Leistung P und Drehzahl n', t: 'chk', when: f => f.TMode !== 'getrennt' },
      { k: 'P', l: 'Leistung P', u: 'kW', when: f => f.TfromP && f.TMode !== 'getrennt' },
      { k: 'n', l: 'Drehzahl n', u: 'min⁻¹', when: f => f.TfromP && f.TMode !== 'getrennt' },
      { k: 'KA', l: 'Anwendungsfaktor K<sub>A</sub>', ph: '1' },
      { h: 'Oberfläche, Sicherheit' },
      { k: 'Rz', l: 'Rauheit Rz', u: 'µm', def: '6,3' },
      { k: 'KV', l: 'K<sub>V</sub> (Verfestigung)', ph: '1' },
      { k: 'SDmin', l: 'S<sub>D,erf</sub>', ph: '1,5' },
      { k: 'fall', l: 'Überlastungsfall', t: 'sel', o: [['2', '2: κ = konst. (Standard)'], ['1', '1: σ<sub>m</sub> = konst.'], ['3', '3: σ<sub>u</sub> = konst.']], def: '2' },
      { h: 'Aus TB 3-9a abgelesen (nur Wellenabsatz)', when: is('notch', 'absatz') },
      { k: 'beta20', l: 'β<sub>kb(2,0)</sub>', when: is('notch', 'absatz'), ph: 'Diagramm' },
      { k: 'cb', l: 'c<sub>b</sub>', when: is('notch', 'absatz'), ph: 'Diagramm' },
      { k: 'beta14', l: 'β<sub>kt(1,4)</sub>', when: is('notch', 'absatz'), ph: 'Diagramm' },
      { k: 'ct', l: 'c<sub>t</sub>', when: is('notch', 'absatz'), ph: 'Diagramm' },
      { h: 'Gesucht' },
      { k: 'wantDmin', l: 'zusätzlich: erforderlicher Ø für S<sub>D,erf</sub> (2.8)', t: 'chk' },
      { h: 'Werte überschreiben (optional)', fold: true },
      { k: 'Kt', l: 'K<sub>t</sub>', fold: true }, { k: 'betaB', l: 'β<sub>kb</sub>', fold: true }, { k: 'betaT', l: 'β<sub>kt</sub>', fold: true },
      { k: 'Kg', l: 'K<sub>g</sub>', fold: true }, { k: 'KOs', l: 'K<sub>Oσ</sub>', fold: true },
    ]
  },
  passfeder: {
    title: 'Passfeder', sub: 'Methode C – Welle-Nabe-Verbindung', fields: [
      { h: 'Gegeben' },
      { k: 'd', l: 'Wellen-Ø d an der Nabe', u: 'mm' },
      { k: 'T', l: 'T<sub>nenn</sub>', u: 'Nm' },
      { k: 'KA', l: 'K<sub>A</sub> (dynamisch: T<sub>eq</sub> = K<sub>A</sub>·T)', ph: '1' },
      { k: 'Tmax', l: 'T<sub>max</sub> (statisch)', u: 'Nm', ph: 'optional' },
      { k: 'TmaxFactor', l: 'oder Lastspitzen = Faktor × T<sub>nenn</sub>', ph: 'z. B. 2,0' },
      { k: 'NL', l: 'Lastspitzenhäufigkeit N<sub>L</sub>', ph: 'z. B. 1e5 oder 100000' },
      { k: 'form', l: 'Passfederform', t: 'sel', o: [['A', 'A – rundstirnig (l<sub>tr</sub> = l − b)'], ['B', 'B – geradstirnig (l<sub>tr</sub> = l)']], def: 'A' },
      { k: 'nKeys', l: 'Anzahl Passfedern', t: 'sel', o: [['1', '1'], ['2', '2 (φ = 0,75)']], def: '1' },
      { h: 'Werkstoffe' },
      { k: 'matW', l: 'Welle', t: 'mat', def: 'E295' },
      { k: 'matP', l: 'Passfeder', t: 'mat', def: 'E295GC' },
      { k: 'matN', l: 'Nabe', t: 'mat', def: 'EN-GJL-200' },
      { k: 'tN', l: 'Nabendicke t', u: 'mm', ph: 'für gleichwertigen Ø' },
      { k: 'DN', l: 'oder Naben-Außen-Ø D<sub>N</sub>', u: 'mm' },
      { k: 'SF', l: 'S<sub>F</sub> bzw. S<sub>B</sub>', ph: '1,1' },
      { k: 'pzul', l: 'p<sub>zul</sub> manuell', u: 'N/mm²', ph: 'optional' },
      { h: 'Gesucht' },
      { k: 'mode', l: 'Aufgabe', t: 'sel', o: [['laenge', 'Länge bestimmen (l<sub>tr</sub>, Normlänge)'], ['pruefen', 'gegebene Länge prüfen (Flächenpressung)']], def: 'laenge' },
      { k: 'l', l: 'Passfederlänge l', u: 'mm', when: is('mode', 'pruefen') },
      { k: 'abzug', l: 'Abzug (z. B. Spalt)', u: 'mm', when: is('mode', 'pruefen') },
      { k: 'lGiven', l: 'gezeichnete Länge (Vergleich)', u: 'mm', when: is('mode', 'laenge'), ph: 'optional' },
    ]
  },
  keilwelle: {
    title: 'Keilwelle', sub: 'Flächenpressung nach Gl. 12.3, Mindest-Profillänge', fields: [
      { h: 'Gegeben' },
      { k: 'code', l: 'Profil n × d × D (TB 12-3)', t: 'txt', ph: 'z. B. 10 x 23 x 29' },
      { k: 'L', l: 'tragende Profillänge L', u: 'mm' },
      { k: 'T', l: 'T<sub>nenn</sub>', u: 'Nm' },
      { k: 'KA', l: 'K<sub>A</sub> (dynamisch: T = K<sub>A</sub>·T<sub>nenn</sub>)', ph: '1' },
      { k: 'Tmax', l: 'T<sub>max</sub> (statisch)', u: 'Nm', ph: 'optional' },
      { k: 'TmaxFactor', l: 'oder Lastspitzen = Faktor × T<sub>nenn</sub>', ph: 'z. B. 2,0' },
      { k: 'NL', l: 'Lastspitzenhäufigkeit N<sub>L</sub>', ph: 'optional' },
      { h: 'Werkstoffe' },
      { k: 'matW', l: 'Welle', t: 'mat', def: 'E295' },
      { k: 'matN', l: 'Nabe', t: 'mat', def: 'GE200' },
      { k: 'tN', l: 'Nabendicke t', u: 'mm', ph: 'für gleichwertigen Ø' },
      { k: 'SF', l: 'S<sub>F</sub> bzw. S<sub>B</sub>', ph: '1,1' },
      { k: 'pzul', l: 'p<sub>zul</sub> manuell', u: 'N/mm²', ph: 'optional' },
    ]
  },
  press: {
    title: 'Pressverband', sub: 'zylindrisch, Fugenpressung → Übermaße → Passung', fields: [
      { h: 'Belastung' },
      { k: 'T', l: 'Drehmoment T', u: 'Nm' },
      { k: 'Fl', l: 'Längskraft F<sub>l</sub>', u: 'N', ph: 'optional' },
      { k: 'KA', l: 'K<sub>A</sub>', ph: '1' },
      { k: 'SH', l: 'Haftsicherheit S<sub>H</sub>', def: '1,5' },
      { h: 'Geometrie' },
      { k: 'DF', l: 'Fugen-Ø D<sub>F</sub>', u: 'mm' }, { k: 'lF', l: 'Fugenlänge l<sub>F</sub>', u: 'mm' },
      { k: 'DAa', l: 'Naben-Außen-Ø D<sub>Aa</sub>', u: 'mm' }, { k: 'DIi', l: 'Hohlwelle innen D<sub>Ii</sub>', u: 'mm', ph: '0 = Vollwelle' },
      { h: 'Werkstoffe, Reibung, Oberflächen' },
      { k: 'matA', l: 'Außenteil (Nabe)', t: 'mat', def: 'C45E' }, { k: 'matI', l: 'Innenteil (Welle)', t: 'mat', def: 'E295' },
      { k: 'muKey', l: 'Haftbeiwert μ (TB 12-6a)', t: 'sel', o: () => Object.entries(TAB.MU || {}).map(([k, v]) => [k, v.l]), def: 'quer_st_trocken' },
      { k: 'mu', l: 'μ manuell', ph: 'optional' },
      { k: 'RzA', l: 'Rz Nabe (innen)', u: 'µm', def: '10' }, { k: 'RzI', l: 'Rz Welle (außen)', u: 'µm', def: '6' },
      { k: 'SFA', l: 'S<sub>F</sub> Außenteil', def: '1,1' }, { k: 'SFI', l: 'S<sub>F</sub> Innenteil', def: '1,1' },
      { h: 'Gesucht: Passung' },
      { k: 'holeGrade', l: 'Bohrung H… (Toleranzgrad)', ph: 'leer = automatisch' },
    ]
  },
  lager: {
    title: 'Wälzlager', sub: 'Rillenkugellager – Daten, Lebensdauer, Auswahl', fields: [
      { h: 'Gesucht' },
      { k: 'mode', l: 'Aufgabe', t: 'sel', o: [['nachweis', 'gegebenes Lager nachrechnen'], ['auswahl', 'Lager auswählen']], def: 'nachweis' },
      { h: 'Lager' },
      { k: 'code', l: 'Lagerbezeichnung', ph: 'z. B. 6208', t: 'txt', when: is('mode', 'nachweis') },
      { k: 'C', l: 'C aus Klausur-Tabelle', u: 'kN', ph: 'optional', when: is('mode', 'nachweis') },
      { k: 'C0', l: 'C<sub>0</sub> aus Klausur-Tabelle', u: 'kN', ph: 'optional', when: is('mode', 'nachweis') },
      { k: 'dBore', l: 'Bohrung d (Zapfen-Ø)', u: 'mm', when: is('mode', 'auswahl') },
      { k: 'series', l: 'Lagerreihe', t: 'sel', o: [['', 'beliebig (60/62/63/64)'], ['60', '60'], ['62', '62'], ['63', '63'], ['64', '64']], def: '', when: is('mode', 'auswahl') },
      { k: 'DMax', l: 'max. Außen-Ø (Bauraum)', u: 'mm', ph: 'optional', when: is('mode', 'auswahl') },
      { k: 'type', l: 'Lagerart', t: 'sel', o: [['kugel', 'Kugellager (p = 3)'], ['rolle', 'Rollenlager (p = 10/3)']], def: 'kugel' },
      { h: 'Belastung' },
      { k: 'Fr', l: 'Radialkraft F<sub>r</sub> je Lager', u: 'kN' }, { k: 'Fa', l: 'Axialkraft F<sub>a</sub>', u: 'kN', ph: '0' },
      { k: 'KA', l: 'K<sub>A</sub>', ph: '1' },
      { k: 'n', l: 'Drehzahl n', u: 'min⁻¹', ph: 'oder v + D' },
      { k: 'v', l: 'Geschwindigkeit v', u: 'm/s', ph: 'optional' }, { k: 'DR', l: 'Rad-/Rollen-Ø D', u: 'mm', ph: 'optional' },
      { k: 'Lh', l: 'geforderte L<sub>10h</sub>', u: 'h', ph: 'optional' },
      { k: 'L10req', l: 'oder geforderte L<sub>10</sub>', u: '10⁶ Umdr.', ph: 'optional' },
    ]
  },
  bolzen: {
    title: 'Bolzen', sub: 'Durchmesser, ISO 2340, Abscheren, Flächenpressung', fields: [
      { h: 'Gegeben' },
      { k: 'F', l: 'Stangenkraft F', u: 'N' }, { k: 'KA', l: 'K<sub>A</sub>', ph: '1' },
      { k: 'load', l: 'Belastung', t: 'sel', o: [['ruhend', 'ruhend'], ['schwellend', 'schwellend'], ['wechselnd', 'wechselnd']], def: 'schwellend' },
      { k: 'fall', l: 'Einbaufall', t: 'sel', o: [['1', '1 – lose in Stange und Gabel'], ['2', '2 – Übermaß in der Gabel'], ['3', '3 – Übermaß in der Stange']], def: '1' },
      { k: 'gleitend', l: 'gleitende Flächen (Gelenk bewegt sich)', t: 'chk' },
      { k: 'tS', l: 'Stangendicke t<sub>S</sub>', u: 'mm' }, { k: 'tG', l: 'Gabelwangendicke t<sub>G</sub>', u: 'mm' },
      { h: 'Werkstoffe' },
      { k: 'matB', l: 'Bolzen (leer = Normbolzen R<sub>m</sub> 400)', t: 'mat', def: '' },
      { k: 'matG', l: 'Gabel', t: 'mat', def: 'S235JR' }, { k: 'matS', l: 'Stange', t: 'mat', def: '' },
    ]
  },
  passung: {
    title: 'Passung', sub: 'Abmaße, Spiel/Übermaß (TB 2-1…2-3)', fields: [
      { k: 'fit', l: 'Passung', t: 'txt', ph: 'z. B. 36 H7/s6', def: '36 H7/s6' },
    ]
  },
};

export function renderForm(el, type, values, matList) {
  const T = TASKS[type];
  const v = { ...Object.fromEntries(T.fields.filter(f => f.k).map(f => [f.k, f.def ?? ''])), ...values };
  const html = [`<form class="frm" autocomplete="off" novalidate>`];
  let foldOpen = false;
  T.fields.forEach((f, fi) => {
    const vis = !f.when || f.when(v), at = ` data-fi="${fi}"${vis ? '' : ' hidden'}`;
    if (f.h) {
      if (foldOpen) { html.push('</details>'); foldOpen = false; }
      if (f.fold) { html.push(`<details class="fold"><summary>${f.h}</summary>`); foldOpen = true; return; }
      html.push(`<h4 class="fh"${at}>${f.h}</h4>`); return;
    }
    const id = 'f_' + f.k, val = v[f.k] ?? '';
    let inp;
    if (f.t === 'sel') inp = `<select id="${id}" name="${f.k}">${(typeof f.o === 'function' ? f.o() : f.o).map(([k, l]) => `<option value="${esc(k)}"${String(val) === String(k) ? ' selected' : ''}>${l.replace(/<[^>]+>/g, '')}</option>`).join('')}</select>`;
    else if (f.t === 'chk') { html.push(`<label class="chk"${at}><input type="checkbox" id="${id}" name="${f.k}"${val ? ' checked' : ''}> <span>${f.l}</span></label>`); return; }
    else if (f.t === 'mat') inp = `<input id="${id}" name="${f.k}" list="matlist" value="${esc(val)}" autocapitalize="characters" spellcheck="false">`;
    else if (f.t === 'txt') inp = `<input id="${id}" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" spellcheck="false">`;
    else inp = `<input id="${id}" name="${f.k}" inputmode="decimal" value="${esc(val)}" placeholder="${esc(f.ph || '')}">`;
    const hp = fieldHelp(type, f.k);
    html.push(`<label class="fld"${at} for="${id}"><span class="fl">${f.l}${hp ? ` <button type="button" class="fq" data-q="${f.k}" aria-label="Was ist das, wo finde ich es?">?</button>` : ''}</span><span class="fi">${inp}${f.u ? `<span class="fu">${f.u}</span>` : ''}</span></label>`);
    if (hp) html.push(`<p class="fhelp" id="h_${f.k}" hidden><b>Was:</b> ${hp.was}<br><b>Wo:</b> ${hp.wo}</p>`);
  });
  if (foldOpen) html.push('</details>');
  html.push(`<datalist id="matlist">${matList.map(m => `<option value="${esc(m)}">`).join('')}</datalist></form>`);
  el.innerHTML = html.join('');
  const form = el.querySelector('form');
  const refresh = () => {
    const cur = readForm(el, type);
    T.fields.forEach((f, fi) => { const n = form.querySelector(`[data-fi="${fi}"]`); if (n && f.when) n.hidden = !f.when(cur); });
  };
  form.addEventListener('change', refresh); form.addEventListener('input', e => { if (e.target.type === 'checkbox') refresh(); });
  form.addEventListener('click', e => { const q = e.target.closest('.fq'); if (q) { e.preventDefault(); const h = form.querySelector('#h_' + q.dataset.q); h.hidden = !h.hidden; } });
  return form;
}
export function readForm(el, type) {
  const out = {};
  for (const f of TASKS[type].fields) {
    if (!f.k) continue;
    const n = el.querySelector('#f_' + f.k); if (!n) continue;
    out[f.k] = n.type === 'checkbox' ? n.checked : n.value.trim();
  }
  // "1e5", "10^5", "10hoch5" for N_L
  if (out.NL) out.NL = String(out.NL).replace(/\s/g, '').replace(/10\^(\d+)/, '1e$1');
  return out;
}
