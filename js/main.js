import { getMeta, importZip, clearAll, fileKeys } from './store.js';
import { Viewer } from './viewer.js';
import { SOLVERS, bearingData } from './solvers.js';
import { TASKS, renderForm, readForm } from './forms.js';
import { parseTask, typeHint } from './parse.js';
import { renderHelp, LIMITS } from './helpers.js';
import { esc, makeRefs, materialNames, findMaterial, TAB } from './core.js';
import { parseCommand } from './command.js';
import { findTasks, warmUp } from './search.js';
import { stepHelp, fieldHelp, needed, ALWAYS_CHECK } from './explain.js';
// Tabellenwerte stehen nur im privaten Datenpaket
const useData = d => { if (d?.tables) Object.assign(TAB, d.tables); if (d) setTimeout(warmUp, 1500); return d; }; // Suchindex im Hintergrund vorbereiten

const $ = s => document.querySelector(s);
let D = null, type = 'dauer', lastResult = null;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kle:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kle:' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const values = store.get('values', {});
const viewer = new Viewer($('#viewer'), () => D);
const viewer2 = new Viewer($('#viewer2'), () => D); // rechte Hälfte: Lösung zur Aufgabe
$('#viewer2 .vbar').insertAdjacentHTML('afterbegin', '<button class="b" id="v2close">Lösung schließen</button>');
const split = on => { $('#vwrap').classList.toggle('split', on); $('#viewer2').hidden = !on; };
$('#v2close').addEventListener('click', () => split(false));
async function openSolution(r, focus = true) { split(true); await viewer2.open(r, { focus }); }

const TYPES = [['dauer', 'Dauerfestigkeit'], ['passfeder', 'Passfeder'], ['keilwelle', 'Keilwelle'], ['press', 'Pressverband'], ['lager', 'Wälzlager'], ['bolzen', 'Bolzen'], ['passung', 'Passung'], ['tz', 'Zeichnen', 1], ['km', 'Methodik', 1], ['grenzen', 'Hinweise', 1]];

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
    const ex = stepHelp(s.title);
    h.push(`<section class="step"><h4><span class="sid">${esc(s.id)}</span>${s.title}</h4>${ex ? `<details class="ex"><summary>Was ist das?</summary>${ex}</details>` : ''}${s.rows.map(r => `<div class="rowq">${r}</div>`).join('')}${s.notes.map(n => `<div class="note">${n}</div>`).join('')}<div class="chips">${s.refs.map(r => refChip(r)).join('')}</div></section>`);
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

// ---------- Suchzeile: Seiten öffnen, Kurzbefehle rechnen, Aufgabentext suchen ----------
function quickOpen(q) {
  const R = makeRefs(D); let m;
  if ((m = q.match(/^TB\s*(\d{1,2})\s*[-.]\s*(\d{1,2})/i))) return viewer.open(R.tb(`${m[1]}-${m[2]}`)), true;
  if ((m = q.match(/^(?:Gl\.?\s*)?\(?(\d{1,2}\.\d{1,2}[a-e]?)\)?$/i))) { const r = R.eq(m[1]); if (r) return viewer.open(r), true; }
  if ((m = q.match(/^(?:S\.?|Seite)\s*(\d{1,4})$/i))) { const n = +m[1]; const pdf = Object.entries(D.rmPrinted).find(([p, v]) => v === n && +p < 1027); if (pdf) return viewer.open({ doc: 'rm', page: +pdf[0], label: `RM Lehrbuch S. ${n}` }), true; }
  if ((m = q.match(/^TB-?S\.?\s*(\d{1,3})$/i))) { const n = +m[1]; const pdf = Object.entries(D.rmPrinted).find(([p, v]) => v === n && +p >= 990); if (pdf) return viewer.open({ doc: 'rm', page: +pdf[0], label: `RM Tabellenbuch S. ${n}` }), true; }
  if ((m = q.match(/^(6[0-4]\d{2})$/))) { const b = bearingData(D, m[1]); return viewer.open(R.tb('14-2', b?.kz, b ? [String(b.C).replace('.', ','), String(b.C0).replace('.', ',')] : [], `RM TB 14-2 – ${m[1]}`)), true; }
  const mat = findMaterial(D, q); if (mat) return viewer.open(R.tb(mat.kind === 'cast' ? '1-2' : '1-1', mat.name, [mat.Rm], `RM ${mat.kind === 'cast' ? 'TB 1-2' : 'TB 1-1'} – ${mat.name}`)), true;
  return false;
}
const HELP = `<div class="pp-sec">So funktioniert die Suche</div>
  <div class="pp-help"><p><b>Seite öffnen:</b> TB 3-9, Gl. 3.17, S. 65, TB-S. 81, 6208, E295</p>
  <p><b>Rechnen:</b> Art der Rechnung, dann Werte mit =, Belastung mit w, s oder st</p>
  <p class="pp-ex">dauer d=90 D=100 Mb=782 w T=3200 s S275JR quernut rz=16</p>
  <p class="pp-ex">passfeder d=50 T=200 ka=1,3 nabe=GJL-100 feder=E295 t=50</p>
  <p class="pp-ex">keilwelle 10x23x29 L=20 Tmax=175 nabe=GS200 welle=34Cr4</p>
  <p class="pp-ex">lager 6208 Fr=2,5 n=229 Lh=50000</p>
  <p class="pp-ex">press T=350 DF=36 lF=28 DAa=70 aussen=S355J2 innen=E335</p>
  <p class="pp-ex">bolzen F=12000 ka=1,2 tS=20 tG=12 &nbsp; · &nbsp; H7/s6 36</p>
  <p><b>Aufgabe wiederfinden:</b> die ersten ein, zwei Sätze der Aufgabe abtippen</p></div>`;
function showPop(html) {
  const p = $('#pop'), r = $('#q').getBoundingClientRect();
  p.innerHTML = `<button class="pp-x" aria-label="Schließen">×</button>${html}`;
  p.style.left = Math.max(8, Math.min(r.left, innerWidth - Math.min(680, innerWidth - 16) - 8)) + 'px';
  p.hidden = false;
}
const hidePop = () => { $('#pop').hidden = true; };
document.addEventListener('pointerdown', e => { if (!$('#pop').hidden && !e.target.closest('#pop, #quick')) hidePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });
$('#pop').addEventListener('click', e => { if (e.target.closest('.pp-x')) hidePop(); });
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) { showSide(a.dataset.act); hidePop(); } });
function runCommand(cmd) {
  saveForm(); type = cmd.type; store.set('type', type);
  values[type] = cmd.values; showType(); saveForm(); // Formular ergänzt die Standardwerte
  solve(values[type]);
  const st = lastResult, R = [];
  for (const s of st.steps) for (const r of s.refs) if (R.length < 8 && !R.some(x => x.label === r.label)) R.push(r);
  const ml = st.related?.filter(r => !r.noML).slice(0, 2) || [];
  showPop(`<div class="pp-sec">${TASKS[type].title}</div>
    ${st.answers.map(a => `<div class="pp-row"><span class="pp-id">${esc(a.id.replace(/[a-z]$/, ''))}</span><span class="${a.ok === false ? 'bad' : ''}">${a.label}: ${a.html}</span></div>`).join('')}
    ${st.warnings.map(w => `<div class="pp-warn">${w}</div>`).join('')}
    ${cmd.unknown.length ? `<div class="pp-warn">Nicht verstanden: ${cmd.unknown.map(esc).join(', ')}</div>` : ''}
    <div class="pp-sec">Seiten</div>
    ${ml.map(r => `<button class="pp-hit" data-ref='${esc(JSON.stringify({ doc: r.doc, page: r.page, label: `${r.exam} Lösung A${r.n}` }))}'>${r.exam} Lösung A${r.n}</button>`).join('')}
    ${R.map(r => `<button class="pp-hit" data-ref='${esc(JSON.stringify(r))}'>${r.label}</button>`).join('')}
    <div class="pp-btns"><button class="b" data-act="steps">Rechenweg</button><button class="b" data-act="task">Werte ändern</button></div>`);
}
// Aufgabe öffnen: links die Aufgabe, rechts die vorhandene Lösung; fehlt sie, rechnet die App selbst
async function openTask(h) {
  await viewer.open({ doc: h.doc, page: h.page, label: h.label });
  viewer2.clear();
  if (h.sol.length) { await openSolution(h.sol[0]); for (const s of h.sol.slice(1)) openSolution(s, false); } else split(false);
  if (h.text) generate(h);
}
function generate(h) {
  const hint = typeHint(h.label, h.text, D), r = parseTask(h.text, D, hint || undefined);
  const has = h.sol.length > 0;
  if (!SOLVERS[r.type]) {
    if (has) return;
    $('#pSteps').innerHTML = `<div class="gen">Zu dieser Aufgabe gibt es keine Musterlösung, und für diese Aufgabenart${r.type ? ` (${esc(r.type)})` : ''} kann die App nicht selbst rechnen. Unten stehen ähnliche Aufgaben mit Lösung.</div><div id="similar" class="pad muted">Suche ähnliche Aufgaben …</div>`;
    showSide('steps');
    findTasks(h.text, 12).then(hs => {
      const sim = hs.filter(x => x.sol.length && x.label !== h.label).slice(0, 5);
      $('#similar').innerHTML = sim.length ? sim.map(x => `<div class="pp-res"><div><b class="pp-pct">${Math.round(x.score * 100)} %</b> ${esc(x.label)}</div><div class="pp-snip">${esc(x.snippet.replace(/[\x00-\x1f]/g, '').trim())}</div><div class="pp-btns"><button class="b" data-task='${esc(JSON.stringify(x))}'>Aufgabe + Lösung öffnen</button></div></div>`).join('') : 'Keine ähnliche Aufgabe mit Lösung gefunden.';
    });
    return;
  }
  saveForm(); type = r.type; store.set('type', type);
  values[type] = r.values; showType(); saveForm(); // Formular ergänzt Standardwerte
  solve(values[type], { autoOpen: false });
  const st = lastResult;
  const fld = k => TASKS[type].fields.find(f => f.k === k), lab = k => fld(k)?.l || k;
  const val = k => { const x = values[type][k], f = fld(k); if (x === true) return 'ja'; const o = f?.t === 'sel' && (typeof f.o === 'function' ? f.o() : f.o).find(([q]) => String(q) === String(x)); return o ? o[1].replace(/<[^>]+>/g, '') : x; };
  const taken = Object.keys(r.values).filter(k => fld(k) && r.values[k] !== '').map(k => `${lab(k)} = ${esc(val(k))}${fld(k).u && !fld(k).t ? ' ' + fld(k).u : ''}`);
  // gesuchte Teilaufgaben aus dem Aufgabentext („2.1: Vorhandene Spannungen …“) mit Erklärung
  const gesucht = [...h.text.matchAll(/\b(\d\.\d)\s*:\s*([A-ZÄÖÜ][^()\n]{3,80}?)\s*\(\d/g)].map(([, nr, t]) => {
    const ex = stepHelp(t) || stepHelp(st.steps.find(s => s.id === nr)?.title || '');
    return `<li><b>${nr} ${esc(t.split(/[^A-Za-zÄÖÜäöüß0-9 \-.\/]/)[0].trim())}</b>${ex ? `<details class="ex"><summary>Was ist das?</summary>${ex}</details>` : ' – <i>rechnet die App nicht; Hinweise im Buch bzw. in den Folien.</i>'}</li>`;
  });
  const todo = needed(type, values[type]).filter(k => !(k in r.values) || ALWAYS_CHECK[type]?.includes(k)).map(k => {
    const hp = fieldHelp(type, k), cur = val(k), ph = TASKS[type].fields.find(f => f.k === k)?.ph, st0 = !cur && cur !== 0 ? (ph ? `leer (${esc(ph)})` : 'fehlt') : k in r.values ? `aus dem Text geschlossen: ${esc(cur)}` : `Annahme: ${esc(cur)}`;
    return `<li><b>${lab(k)}</b> – <span class="${st0 === 'fehlt' ? 'bad' : ''}">${st0}</span><br>${hp ? `${hp.was} <i>${hp.wo}</i>` : ''}</li>`;
  });
  const bilder = [...new Set([...h.text.matchAll(/Bild\s+\d+(?:\.\d+)?\s*:\s*([^.:\n]{3,60}?)(?=\s+(?:Gegeben|Seite|Daten|Bild|Für|Aufgabe)|[.:\n]|$)/g)].map(x => x[0].trim()))];
  $('#pSteps').insertAdjacentHTML('afterbegin', `<div class="gen"><b>${has ? 'Rechenweg der App' : 'Lösung von der App berechnet'}</b> – ${has ? 'zum Vergleich mit der Lösung aus dem Buch bzw. der Musterlösung.' : 'zu dieser Aufgabe gibt es keine Musterlösung.'}
    ${gesucht.length ? `<p><b>Gesucht:</b></p><ul class="todo">${gesucht.join('')}</ul>` : ''}
    <p><b>Aus dem Aufgabentext übernommen:</b> ${taken.join('; ') || 'nichts'}${r.found.some(x => x.includes('=')) ? ` (abgeleitet: ${r.found.filter(x => x.includes('=')).map(esc).join(', ')})` : ''}.</p>
    ${todo.length ? `<p><b>Das musst du noch eingeben oder im Bild prüfen:</b></p><ul class="todo">${todo.join('')}</ul>` : '<p>Alle nötigen Werte standen im Text.</p>'}
    ${bilder.length ? `<p>Bilder in der Aufgabe: ${bilder.map(esc).join('; ')}.</p>` : ''}
    <div class="pp-btns"><button class="b" data-act="task">Werte ändern</button></div></div>`);
  if (!has) showSide('steps');
}
function showSide(pane) { $('.app').classList.remove('noside'); $('#btnSide').setAttribute('aria-expanded', 'true'); setPane(pane); }
let lastHits = [], lastPop = '';
async function runSearch(q) {
  showPop('<div class="pp-sec">Suche …</div>');
  let hits;
  try { hits = await findTasks(q); } catch (e) { return showPop(`<div class="pp-warn">${esc(e.message || e)}</div>`); }
  if (!hits.length) return showPop(`<div class="pp-warn">Keine passende Aufgabe gefunden. Ein paar Wörter mehr abtippen hilft.</div>${HELP}`);
  lastHits = hits;
  lastPop = `<div class="pp-sec">Treffer – tippen öffnet Aufgabe und Lösung</div>${hits.map((h, i) => `<button class="pp-res pp-open" data-hit="${i}">
      <span class="pp-l"><b class="pp-pct">${Math.round(h.score * 100)} %</b> ${esc(h.label)}</span>
      <span class="pp-snip">${esc(h.snippet.replace(/[\x00-\x1f]/g, '').trim())}</span>
      <span class="pp-snip">${h.sol.length ? 'Lösung: ' + h.sol.map(s => esc(s.label)).join(', ') : h.kind === 'page' ? 'Buch- oder Folienseite' : 'keine Musterlösung – die App rechnet selbst, wenn möglich'}</span></button>`).join('')}`;
  showPop(lastPop);
  const best = hits[0], key = h => h.snippet.toLowerCase().replace(/[^a-zäöüß]/g, '').slice(0, 40);
  const other = hits.find(h => key(h) !== key(best)); // dieselbe Aufgabe aus anderer Auflage zählt nicht als Konkurrenz
  if (best.score >= 0.9 || (best.score >= 0.7 && best.score - (other?.score || 0) >= 0.15)) { hidePop(); await openTask(best); } // klarer Treffer
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hit], [data-task]'); if (!b) return;
  const h = b.dataset.hit != null ? lastHits[+b.dataset.hit] : JSON.parse(b.dataset.task);
  hidePop(); openTask(h);
});
$('#quick').addEventListener('submit', async e => {
  e.preventDefault(); if (!D) return showData();
  const q = $('#q').value.trim();
  if (!q || q === '?') return showPop(HELP);
  const cmd = parseCommand(q, D);
  if (cmd) return runCommand(cmd);
  if (q.split(/\s+/).length < 4 && quickOpen(q)) return hidePop();
  if (q.split(/\s+/).length >= 3) return runSearch(q);
  showPop(`<div class="pp-warn">Nicht erkannt.</div>${HELP}`);
});
$('#q').addEventListener('focus', () => { if (D && !$('#q').value) showPop(HELP); else if (D && lastPop) showPop(lastPop); });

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
const APP_V = '13';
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
