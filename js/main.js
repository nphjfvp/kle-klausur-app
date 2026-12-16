import { getMeta, importZip, clearAll, fileKeys } from './store.js';
import { Viewer } from './viewer.js';
import { SOLVERS, bearingData } from './solvers.js';
import { TASKS, renderForm, readForm } from './forms.js';
import { parseTask } from './parse.js';
import { renderHelp, LIMITS } from './helpers.js';
import { esc, makeRefs, materialNames, findMaterial, TAB } from './core.js';
// Tabellenwerte stehen nur im privaten Datenpaket
const useData = d => { if (d?.tables) Object.assign(TAB, d.tables); return d; };

const $ = s => document.querySelector(s);
let D = null, type = 'dauer', lastResult = null;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kle:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kle:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const values = store.get('values', {});
const viewer = new Viewer($('#viewer'), () => D);

const TYPES = [['dauer', 'Dauerfestigkeit'], ['passfeder', 'Passfeder'], ['press', 'Pressverband'], ['lager', 'Wälzlager'], ['bolzen', 'Bolzen'], ['passung', 'Passung'], ['tz', 'Zeichnen', 1], ['km', 'Methodik', 1], ['grenzen', 'Hinweise', 1]];

// ---------- side panel ----------
function setPane(p) {
  document.querySelectorAll('.stabs button').forEach(b => b.classList.toggle('on', b.dataset.t === p));
  $('#pTask').classList.toggle('on', p === 'task'); $('#pSteps').classList.toggle('on', p === 'steps'); $('#pScan').classList.toggle('on', p === 'scan');
}
document.querySelector('.stabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setPane(b.dataset.t); });
$('#btnSide').addEventListener('click', () => { const a = $('.app'); a.classList.toggle('noside'); $('#btnSide').setAttribute('aria-expanded', String(!a.classList.contains('noside'))); });

function renderTypes() {
  $('#types').innerHTML = TYPES.map(([k, l, h]) => `<button class="${k === type ? 'on' : ''}${h ? ' help' : ''}" data-k="${k}">${l}</button>`).join('');
}
$('#types').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; saveForm(); type = b.dataset.k; store.set('type', type); showType(); });
function saveForm() { if (TASKS[type] && $('#formHost form')) { values[type] = readForm($('#formHost'), type); store.set('values', values); } }
function showType() {
  renderTypes();
  const isCalc = !!TASKS[type];
  $('#actions').hidden = !isCalc;
  if (isCalc) {
    $('#tsub').textContent = TASKS[type].sub;
    renderForm($('#formHost'), type, values[type] || {}, D ? materialNames(D) : []);
  } else if (type === 'grenzen') {
    $('#tsub').textContent = 'Welche Aufgaben die App nicht ausrechnen kann – und wie sie trotzdem hilft';
    $('#formHost').innerHTML = `<div class="pad"><table class="limits">${LIMITS.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table></div>`;
  } else {
    $('#tsub').textContent = type === 'tz' ? 'Aufgabe 1: Ansichten, Isometrie, Bemaßung – Regeln, Beispiele, Statik-Rechner' : 'Konstruktionsmethodik – Vorlagen und Bewertungs-Rechner';
    $('#formHost').innerHTML = '<div></div>';
    if (D) renderHelp($('#formHost').firstChild, type, D, r => viewer.open(r));
  }
}
$('#btnReset').addEventListener('click', () => { values[type] = {}; store.set('values', values); showType(); });

// ---------- solving ----------
function refChip(r, cls = '') { return r ? `<button class="chip ${cls}" data-ref='${esc(JSON.stringify(r))}'>${r.label}</button>` : ''; }
function solve(vals, { autoOpen = true } = {}) {
  if (!D) { showData(); return; }
  const v = { ...vals };
  if (type === 'passfeder' && v.mode !== 'pruefen') { delete v.l; delete v.abzug; }
  if (type === 'passfeder' && v.mode === 'pruefen') delete v.lGiven;
  const st = SOLVERS[type](v, D);
  lastResult = st;
  renderSteps(st);
  setPane('steps');
  if (autoOpen) openRefs(st);
}
$('#btnSolve').addEventListener('click', () => { saveForm(); solve(values[type]); });

function renderSteps(st) {
  const R = makeRefs(D);
  const h = [];
  if (st.answers.length) h.push(`<div class="ans"><h3>Ergebnisse</h3><table>${st.answers.map(a => `<tr><td>${esc(a.id.replace(/[a-z]$/, ''))}</td><td class="${a.ok === true ? 'okv' : a.ok === false ? 'badv' : ''}">${a.label}: ${a.html}</td></tr>`).join('')}</table><button class="b" id="btnCopy">Kopieren</button></div>`);
  for (const w of st.warnings) h.push(`<div class="warn">${w}</div>`);
  for (const s of st.steps) {
    h.push(`<section class="step"><h4><span class="sid">${esc(s.id)}</span>${s.title}</h4>${s.rows.map(r => `<div class="rowq">${r}</div>`).join('')}${s.notes.map(n => `<div class="note">${n}</div>`).join('')}<div class="chips">${s.refs.map(r => refChip(r)).join('')}</div></section>`);
  }
  if (st.related?.length) h.push(`<div class="sec">Altklausuren</div><div class="chips pad">${st.related.slice(0, 8).map(r => refChip({ doc: r.doc, page: r.page, label: `${r.exam} Aufg. ${r.n}${r.noML ? ' (Aufgabe)' : ' – Musterlösung'}${r.feat ? ' · ' + r.feat : ''}` }, 'ml')).join('')}${st.related.slice(0, 8).map(r => r.aDoc ? refChip({ doc: r.aDoc, page: r.aPage, label: `${r.exam} Aufgabentext` }) : '').join('')}</div>`);
  const lect = D.lectures[st.lecture] || [];
  const LECT = { dauer: ['v2_02', 'v2_03'], passfeder: ['v2_05'], press: ['v2_08'], lager: ['v2_06'], bolzen: ['v2_07'], tz_tol: ['v1_06'] }[st.lecture] || [];
  const lrefs = [...lect.slice(0, 3).map(l => ({ doc: l.doc, page: l.pages[0], label: `Folien ${D.docs[l.doc].short} S. ${l.pages[0]}` })), ...LECT.filter(id => D.docs[id] && !lect.some(l => l.doc === id)).map(id => ({ doc: id, page: 1, label: `Folien ${D.docs[id].short}` }))];
  if (lrefs.length) h.push(`<div class="sec">Vorlesung</div><div class="chips pad">${lrefs.map(r => refChip(r)).join('')}</div>`);
  if (st.asChapter && D.docs.as) {
    const ch = st.asChapter, pick = (sec) => { const ks = Object.keys(D.asIndex[sec]).filter(k => k.split('.')[0] === ch); return ks.length ? D.asIndex[sec][ks[0]] : null; };
    const a = pick('aufgaben'), l = pick('ergebnisse');
    h.push(`<div class="sec">Übungsaufgaben (RM-Aufgabensammlung 2010, Kap. ${ch})</div><div class="chips pad">${a ? refChip({ doc: 'as', page: a, label: `Aufgaben Kap. ${ch}` }) : ''}${l ? refChip({ doc: 'as', page: l, label: `Lösungen Kap. ${ch}` }) : ''}</div>`);
  }
  void R;
  $('#pSteps').innerHTML = h.join('');
  $('#btnCopy')?.addEventListener('click', () => {
    const txt = st.answers.map(a => `${a.id} ${a.label}: ${a.html}`.replace(/<sub>(.*?)<\/sub>/g, '_$1').replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '')).join('\n');
    navigator.clipboard?.writeText(txt).then(() => { $('#btnCopy').textContent = 'Kopiert'; }, () => { $('#btnCopy').textContent = 'Kopieren nicht erlaubt'; });
  });
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-ref]'); if (!c) return;
  try { viewer.open(JSON.parse(c.dataset.ref)); if (matchMedia('(max-width:900px)').matches) $('.app').classList.add('noside'); } catch (err) { console.error(err); }
});
async function openRefs(st) {
  viewer.clear();
  const seen = new Set(), list = [];
  const ml = st.related?.find(r => !r.noML);
  for (const s of st.steps) for (const r of s.refs) { const k = r.doc + (r.page || r.pages?.[0]) + (r.marks ? 'm' + r.marks[0].calib : ''); if (!seen.has(k)) { seen.add(k); list.push(r); } }
  const first = list[0];
  if (ml) await viewer.open({ doc: ml.doc, page: ml.page, label: `${ml.exam} Lösung A${ml.n}` });
  else if (first) await viewer.open(first);
  for (const r of list.slice(ml ? 0 : 1, 10)) viewer.open(r, { focus: false });
}

// ---------- quick open ----------
$('#quick').addEventListener('submit', e => {
  e.preventDefault(); if (!D) return;
  const q = $('#q').value.trim(), R = makeRefs(D);
  let m;
  if ((m = q.match(/^TB\s*(\d{1,2})\s*[-.]\s*(\d{1,2})/i))) return viewer.open(R.tb(`${m[1]}-${m[2]}`));
  if ((m = q.match(/^(?:Gl\.?\s*)?\(?(\d{1,2}\.\d{1,2}[a-e]?)\)?$/i))) { const r = R.eq(m[1]); if (r) return viewer.open(r); }
  if ((m = q.match(/^(?:S\.?|Seite)\s*(\d{1,4})$/i))) { const n = +m[1]; const pdf = Object.entries(D.rmPrinted).find(([p, v]) => v === n && +p < 1027); if (pdf) return viewer.open({ doc: 'rm', page: +pdf[0], label: `RM Lehrbuch S. ${n}` }); }
  if ((m = q.match(/^TB-?S\.?\s*(\d{1,3})$/i))) { const n = +m[1]; const pdf = Object.entries(D.rmPrinted).find(([p, v]) => v === n && +p >= 990); if (pdf) return viewer.open({ doc: 'rm', page: +pdf[0], label: `RM Tabellenbuch S. ${n}` }); }
  if ((m = q.match(/^(6[0-4]\d{2})$/))) { const b = bearingData(D, m[1]); return viewer.open(R.tb('14-2', b?.kz, b ? [String(b.C).replace('.', ','), String(b.C0).replace('.', ',')] : [], `RM TB 14-2 – ${m[1]}`)); }
  const mat = findMaterial(D, q); if (mat) return viewer.open(R.tb(mat.kind === 'cast' ? '1-2' : '1-1', mat.name, [mat.Rm], `RM ${mat.kind === 'cast' ? 'TB 1-2' : 'TB 1-1'} – ${mat.name}`));
  $('#q').setCustomValidity('Nicht erkannt: TB 3-9, Gl. 3.17, S. 65, TB-S. 81, 6208 oder Werkstoff'); $('#q').reportValidity(); setTimeout(() => $('#q').setCustomValidity(''), 2500);
});

// ---------- photo / text ----------
async function runOCR(file) {
  if (!file) return;
  const stEl = $('#ocrState');
  stEl.textContent = 'Texterkennung startet …';
  try {
    const { ocrImage } = await import('./ocr.js');
    const text = await ocrImage(file, m => { stEl.textContent = `${m.status || ''} ${m.progress ? Math.round(m.progress * 100) + ' %' : ''}`; });
    $('#scanText').value = text; stEl.textContent = 'Text gelesen – kurz prüfen, dann „Übernehmen“.';
    parseAndSolve();
  } catch (e) { stEl.textContent = 'Fehler: ' + (e.message || e); }
}
$('#cam').addEventListener('change', e => runOCR(e.target.files[0]));
$('#pic').addEventListener('change', e => runOCR(e.target.files[0]));
function parseAndSolve(force) {
  const r = parseTask($('#scanText').value, D, force);
  if (!r.type) { $('#scanRes').innerHTML = '<div class="warn">Aufgabentyp nicht erkannt. Wähle ihn unter „Aufgabe“ und trage die Werte ein.</div>'; return; }
  saveForm(); type = r.type; store.set('type', type);
  values[type] = { ...(values[type] || {}), ...r.values };
  store.set('values', values); showType();
  const others = r.candidates.filter(c => c !== r.type && TASKS[c]);
  $('#scanRes').innerHTML = `<p class="found"><b>${TASKS[type].title}</b> übernommen: ${r.found.map(esc).join(', ') || '–'}. Maße aus Zeichnungen unter „Eingabe“ ergänzen.</p>
    ${others.length ? `<p class="found">Stattdessen: ${others.map(o => `<button class="chip" data-force="${o}">${TASKS[o].title}</button>`).join(' ')}</p>` : ''}<button class="b" id="btnToForm">Zur Eingabe</button>`;
  $('#btnToForm').addEventListener('click', () => setPane('task'));
  $('#scanRes').querySelectorAll('[data-force]').forEach(b => b.addEventListener('click', () => parseAndSolve(b.dataset.force)));
  solve(values[type]);
}
$('#btnParse').addEventListener('click', () => { if (!D) return showData(); parseAndSolve(); });
void 0;

// ---------- data dialog ----------
const APP_V = '7';
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function showData(first) {
  $('#dlg').hidden = false;
  const has = !!D;
  $('#dlgT').textContent = has ? 'Dokumente' : 'Dokumente laden';
  $('#dlgBody').innerHTML = `${has ? '' : `<div class="welcome"><h2>Einmal das Datenpaket laden, danach läuft alles offline.</h2>
    ${isIOS && !standalone ? `<p class="warn">Zuerst in Safari: Teilen-Menü → <b>Zum Home-Bildschirm</b>, dann die App über das neue Symbol öffnen und das Paket dort laden. Safari und die Home-Bildschirm-App haben auf dem iPad getrennten Speicher.</p>` : ''}
    <ol><li>Kopiere <b>KLE_App_Daten.zip</b> vom PC auf das iPad (z. B. USB-C-Stick, OneDrive oder iCloud Drive → App „Dateien“, „Auf meinem iPad“).</li>
    <li>Tippe unten auf <b>Datenpaket wählen</b> und wähle die ZIP-Datei (ca. 580 MB, dauert ein paar Minuten). Währenddessen in der App bleiben. Bricht es ab: App schließen, neu öffnen, Paket nochmal wählen – es geht dort weiter, wo es aufgehört hat.</li>
    <li>Danach im Flugmodus testen: Die App muss ohne Internet starten.</li></ol>
    <p class="muted">Bücher und Klausuren bleiben nur auf diesem Gerät gespeichert. App-Stand ${APP_V}</p></div>`}
    <div class="row"><label class="${has ? 'b' : 'primary'} file" style="display:inline-flex;align-items:center">${has ? 'Datenpaket neu laden' : 'Datenpaket wählen'}<input type="file" id="zip" accept=".zip,application/zip" hidden></label>${has ? '<button class="b" id="btnWipe">Alle Daten löschen</button>' : ''}</div>
    <div class="progress" hidden><i></i></div><div id="impState" class="muted"></div>
    ${has ? `<p class="muted">Paket vom ${esc(D.built)} · ${Object.keys(D.docs).length} Dokumente</p><div class="doclist">${Object.values(D.docs).map(d => `<button class="b" data-ref='${esc(JSON.stringify({ doc: d.id, page: 1, label: d.short + ' – ' + d.title }))}'>${esc(d.title)} <span class="muted">(${d.pages} S.)</span></button>`).join('')}</div>` : ''}`;
  $('#zip').addEventListener('change', async e => {
    const inp = e.target, f = inp.files[0]; if (!f) return;
    inp.disabled = true;
    const bar = $('#dlgBody .progress'); bar.hidden = false;
    try {
      D = await importZip(f, (p, name) => { bar.firstChild.style.width = (p * 100).toFixed(1) + '%'; $('#impState').textContent = `${Math.round(p * 100)} % – ${name}`; });
      useData(D);
      $('#impState').textContent = 'Fertig. Alles ist offline gespeichert.';
      showType(); setTimeout(() => { $('#dlg').hidden = true; }, 800);
    } catch (err) { $('#impState').textContent = 'Fehler: ' + (err?.message || err); }
    finally { inp.value = ''; inp.disabled = false; } // dieselbe Datei nochmal wählbar
  });
  $('#btnWipe')?.addEventListener('click', async e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Wirklich alles löschen?'; return; } // Schutz vor versehentlichem Tippen
    await clearAll(); D = null; viewer.clear(); showData(true);
  });
  void first;
}
$('#btnData').addEventListener('click', () => showData());
$('#dlgClose').addEventListener('click', () => { $('#dlg').hidden = true; });
$('#dlg').addEventListener('click', e => { if (e.target.closest('[data-ref]')) $('#dlg').hidden = true; });

// ---------- boot ----------
(async () => {
  type = store.get('type', 'dauer');
  if (!TYPES.some(t => t[0] === type)) type = 'dauer';
  try { D = useData(await getMeta('data')); } catch (e) { console.error(e); }
  showType();
  if (!D) showData(true);
  else { const keys = await fileKeys().catch(() => []); if (!keys.length) showData(); }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(console.error);
  window.__kle = { solve: v => solve(v), getResult: () => lastResult, viewer, parseTask: t => parseTask(t, D) };
})();
