// Help for tasks a calculator cannot solve: technical drawing (Aufgabe 1) and design methodology,
// plus small tools (beam support forces, weighted evaluation).
import { esc, fmt } from './core.js';

export const LIMITS = [
  ['Ansichten zuordnen / Draufsicht ergänzen (1.1, 1.2)', 'Bildaufgabe – kann keine App lösen. Hilfe: Regeln der Projektionsmethode 1, Beispiele aus Labisch Kap. 4.3 und die Musterlösungen der Altklausuren nebeneinander öffnen.'],
  ['Isometrie freihand skizzieren (1.3)', 'Zeichenaufgabe. Hilfe: Schritt-für-Schritt-Vorgehen unten, Isometrie-Papier aus dem Kurs, Labisch Kap. 4.5.'],
  ['Welle bemaßen (1.4)', 'Zeichenaufgabe. Hilfe: Checkliste „fertigungsgerecht“ unten, Labisch Kap. 5.3.2, Passungen über den Passungs-Rechner.'],
  ['Kerbwirkungszahlen am Wellenabsatz (TB 3-9a)', 'Die Kurven sind zu dicht für verlässliche Automatik. Die App öffnet das Diagramm mit Ablese-Linie bei deinem R<sub>m</sub> und D/d – du liest ab und trägst ein.'],
  ['Konstruktionsmethodik (Anforderungsliste, Funktionsstruktur, morph. Kasten)', 'Kreative Aufgaben. Hilfe: Vorlagen und Bewertungs-Rechner unten, Folien V1.07–V1.13.'],
  ['Lagerkräfte / Biegemoment aus Zeichnung', 'Teilweise: kleiner Statik-Rechner (Balken auf 2 Stützen) unten. Maße musst du aus der Zeichnung abgreifen.'],
  ['Erläuterungsfragen („Erläutern Sie …“)', 'Kein Rechenweg möglich. Hilfe: die App verlinkt die passenden Buch- und Folienseiten.'],
];

export const TZ = [
  { t: 'Ansichten (Projektionsmethode 1)', items: [
    'Vorderansicht V = Hauptansicht mit den meisten Informationen.',
    'Draufsicht D liegt <b>unter</b> V, Seitenansicht von links (Svl) liegt <b>rechts</b> neben V.',
    'Breiten zwischen V und D gleich (senkrechte Hilfslinien), Höhen zwischen V und S gleich (waagerechte Hilfslinien).',
    'Tiefen zwischen D und S über 45°-Linie übertragen.',
    'Sichtbare Kanten: breite Volllinie; verdeckte Kanten: schmale Strichlinie; Mittellinien: Strich-Punkt.',
    'Beim Zuordnen: zuerst markante Merkmale (Schrägen, Bohrungen, Absätze) prüfen, Ausschlussverfahren nutzen.',
  ], open: [['lw', 'k4_3', 'Labisch 4.3 Anordnung der Ansichten'], ['lw', 'k4_2', 'Labisch 4.2 Linienarten'], ['lect', 'tz_ansichten', 'Folien: Ansichten']] },
  { t: 'Isometrie skizzieren', items: [
    'Achsen: senkrecht + zwei Achsen unter 30° zur Waagerechten, Seitenverhältnis 1 : 1 : 1.',
    'Zuerst den umhüllenden Quader leicht skizzieren (Kästchenpapier nutzen), dann Absätze/Schrägen „herausschneiden“.',
    'Kreise werden zu Ellipsen (Rhombus-Methode: Ellipse in die Raute einschreiben).',
    'Lage der Flächen: V, Svl und D wie auf dem Würfel in der Aufgabe – vor dem Zeichnen prüfen!',
    'Nur gefragte Kanten (sichtbar ± verdeckt) zeichnen, am Ende Konturen nachziehen.',
  ], open: [['lw', 'k4_5', 'Labisch 4.5 Räumliche Darstellungen'], ['lect', 'tz_iso', 'Folien: Isometrie/Dimetrie']] },
  { t: 'Welle fertigungsgerecht bemaßen', items: [
    'Bezugskanten = Stirnflächen; Längenmaße von einer Seite (rechts/links) als Kette vom Bezug aus, kein geschlossener Maßkette.',
    'Durchmesser mit Ø, Passungsmaße mit Toleranzklasse (z. B. Ø40 k6 an Lager-/Nabensitzen, Passfedernut N9/P9).',
    'Fasen: z. B. 1,5×45° einmal mit Hinweis „alle Fasen“ oder an jeder Kante.',
    'Passfedernut im Schnitt bemaßen: Breite b, Tiefe als d − t<sub>1</sub>, Länge und Lage.',
    'Oberflächenangabe (z. B. Rz 16) an den Funktionsflächen bzw. als Sammelangabe neben dem Schriftfeld.',
    'Freistiche nach Aufgabe ggf. nicht bemaßen; Mittellinie vervollständigen.',
  ], open: [['lw', 'k5_3_2', 'Labisch 5.3.2 Fertigungsbezogene Bemaßung'], ['lw', 'k6', 'Labisch 6 Oberflächen'], ['lw', 'k7_4', 'Labisch 7.4 Passungen'], ['lect', 'tz_bemassung', 'Folien: Bemaßung']] },
];
export const KM = [
  { t: 'Anforderungsliste', items: ['Spalten: Nr. | F/W (Forderung/Wunsch) | Anforderung (messbar, mit Wert und Einheit) | Verantwortlich/Quelle.', 'Hauptmerkmalliste nutzen: Geometrie, Kinematik, Kräfte, Energie, Stoff, Signal, Sicherheit, Ergonomie, Fertigung, Montage, Gebrauch, Instandhaltung, Kosten, Termin.', 'Forderungen eindeutig formulieren (z. B. „Auszugskraft ≤ 50 N“ statt „leicht“).'], open: [['lect', 'km', 'Folien: Konstruktionsmethodik']] },
  { t: 'Funktionsstruktur', items: ['Gesamtfunktion als Blackbox mit Ein-/Ausgängen (Stoff, Energie, Signal).', 'In Teilfunktionen zerlegen (Verb + Substantiv: „Kraft leiten“, „Korken greifen“) und verknüpfen.'] },
  { t: 'Morphologischer Kasten', items: ['Zeilen = Teilfunktionen, Spalten = Lösungsprinzipien je Teilfunktion.', 'Prinziplösungen als verträgliche Kombinationen (Pfade) durch den Kasten markieren – meist 2–3 Varianten verlangt.'] },
  { t: 'Bewertung', items: ['Kriterien aus der Anforderungsliste ableiten, gewichten (Summe 100 % oder Punkte).', 'Punkte je Variante 0…4 (VDI 2225), Wertigkeit W = Σ(g·p)/(Σg·4).', 'Rechner unten nutzen.'] },
];

export function renderHelp(el, mode, D, openRef) {
  const blocks = mode === 'km' ? KM : TZ;
  const mlRefs = mode === 'tz' ? D.exams.flatMap(e => e.tasks.filter(t => t.type === 'tz').map(t => e.ML && t.ml ? { doc: e.ML, page: t.ml[0], label: `${e.id} Musterlösung Aufg. 1` } : { doc: e.A, page: t.aPage, label: `${e.id} Aufgabe 1` })) : [];
  el.innerHTML = `<div class="help">
    ${blocks.map((b, i) => `<section class="hb"><h4>${b.t}</h4><ul>${b.items.map(x => `<li>${x}</li>`).join('')}</ul>${(b.open || []).map((o, j) => `<button class="chip" data-o="${i}:${j}">${esc(o[2])}</button>`).join('')}</section>`).join('')}
    ${mlRefs.length ? `<section class="hb"><h4>Altklausuren – Aufgabe 1 zum Vergleichen</h4>${mlRefs.map((r, i) => `<button class="chip" data-ml="${i}">${esc(r.label)}</button>`).join('')}</section>` : ''}
    ${mode === 'km' ? nwaHTML() : statikHTML()}
  </div>`;
  el.addEventListener('click', e => {
    const o = e.target.closest('[data-o]'), m = e.target.closest('[data-ml]');
    if (m) openRef(mlRefs[+m.dataset.ml]);
    if (o) {
      const [i, j] = o.dataset.o.split(':').map(Number), [kind, key, label] = blocks[i].open[j];
      if (kind === 'lw') openRef({ doc: 'lw', page: D.lw[key], label });
      if (kind === 'lect') { const L = D.lectures[key]?.[0]; if (L) openRef({ doc: L.doc, page: L.pages[0], label: label + ' (' + D.docs[L.doc].short + ')' }); }
    }
  });
  if (mode === 'km') bindNWA(el); else bindStatik(el);
}

function nwaHTML() {
  return `<section class="hb"><h4>Bewertungs-Rechner (Nutzwert / VDI 2225)</h4>
  <p class="muted">Kriterium, Gewicht g und Punkte 0–4 je Variante eintragen.</p>
  <div class="scroll"><table class="nwa"><thead><tr><th>Kriterium</th><th>g</th><th>Var. 1</th><th>Var. 2</th><th>Var. 3</th></tr></thead><tbody>
  ${[0, 1, 2, 3, 4, 5].map(i => `<tr><td><input data-c="${i}" placeholder="z. B. Bedienkraft"></td><td><input data-g="${i}" inputmode="decimal"></td>${[0, 1, 2].map(v => `<td><input data-p="${i}:${v}" inputmode="decimal"></td>`).join('')}</tr>`).join('')}
  </tbody></table></div><p class="nwares"></p></section>`;
}
function bindNWA(el) {
  const out = el.querySelector('.nwares');
  el.querySelector('.nwa')?.addEventListener('input', () => {
    let G = 0; const S = [0, 0, 0];
    for (let i = 0; i < 6; i++) {
      const g = parseFloat((el.querySelector(`[data-g="${i}"]`).value || '').replace(',', '.')); if (!Number.isFinite(g)) continue;
      G += g; for (let v = 0; v < 3; v++) { const p = parseFloat((el.querySelector(`[data-p="${i}:${v}"]`).value || '').replace(',', '.')); if (Number.isFinite(p)) S[v] += g * p; }
    }
    out.innerHTML = G ? S.map((s, v) => `Variante ${v + 1}: W = ${fmt(s / (G * 4), 3)}`).join(' · ') + ` → beste: <b>Variante ${S.indexOf(Math.max(...S)) + 1}</b>` : '';
  });
}
function statikHTML() {
  return `<section class="hb"><h4>Statik-Rechner: Balken auf zwei Stützen</h4>
  <p class="muted">Lager A bei x = 0, Lager B bei x = L. Kräfte senkrecht (positiv nach unten). Für Lagerkräfte (z. B. Wälzlager) und Biegemoment an einer Stelle.</p>
  <div class="grid2"><label class="fld"><span class="fl">Stützweite L</span><span class="fi"><input data-s="L" inputmode="decimal"><span class="fu">mm</span></span></label>
  <label class="fld"><span class="fl">Stelle x für M<sub>b</sub></span><span class="fi"><input data-s="x" inputmode="decimal"><span class="fu">mm</span></span></label>
  ${[1, 2, 3].map(i => `<label class="fld"><span class="fl">F<sub>${i}</sub></span><span class="fi"><input data-s="F${i}" inputmode="decimal"><span class="fu">N</span></span></label><label class="fld"><span class="fl">bei x<sub>${i}</sub></span><span class="fi"><input data-s="x${i}" inputmode="decimal"><span class="fu">mm</span></span></label>`).join('')}</div>
  <p class="statres"></p></section>`;
}
function bindStatik(el) {
  const v = k => parseFloat((el.querySelector(`[data-s="${k}"]`)?.value || '').replace(',', '.'));
  const out = el.querySelector('.statres');
  el.addEventListener('input', e => {
    if (!e.target.dataset.s) return;
    const L = v('L'); if (!(L > 0)) { out.textContent = ''; return; }
    const F = [1, 2, 3].map(i => ({ F: v('F' + i), x: v('x' + i) })).filter(f => Number.isFinite(f.F) && Number.isFinite(f.x));
    const FB = F.reduce((a, f) => a + f.F * f.x, 0) / L, FA = F.reduce((a, f) => a + f.F, 0) - FB;
    const x = v('x'); let M = NaN;
    if (Number.isFinite(x)) M = FA * x - F.filter(f => f.x < x).reduce((a, f) => a + f.F * (x - f.x), 0);
    out.innerHTML = `F<sub>A</sub> = <b>${fmt(FA)}</b> N, F<sub>B</sub> = <b>${fmt(FB)}</b> N${Number.isFinite(M) ? ` · M<sub>b</sub>(x = ${fmt(x)}) = <b>${fmt(M)}</b> Nmm = ${fmt(M / 1000)} Nm` : ''}`;
  });
}
