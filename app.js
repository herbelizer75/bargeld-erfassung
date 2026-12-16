'use strict';
// Bargeld-Erfassung: lokale Daten im Browser, Übergabe als Datei (Format "bargeld-erfassung" v1).
const KEY = 'bargeld.v1';
const $ = id => document.getElementById(id);

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.entries)) return d;
  } catch (e) { /* leer oder defekt: neu beginnen */ }
  return { person: '', entries: [] };
}
let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

function pad(n) { return String(n).padStart(2, '0'); }
function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
function parseAmount(s) {
  let t = String(s).trim().replace(/[€\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const v = Number(t);
  return Number.isFinite(v) && v > 0 && v < 100000 ? Math.round(v * 100) / 100 : null;
}
const eur = v => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

let viewMonth = today().slice(0, 7);

function render() {
  const named = !!state.person;
  $('setup').hidden = named;
  $('main').hidden = !named;
  if (!named) return;
  $('who').textContent = state.person;
  const [y, m] = viewMonth.split('-').map(Number);
  $('month-label').textContent = new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const rows = state.entries.filter(e => e.date.startsWith(viewMonth))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created));
  $('sum').textContent = rows.length ? `${rows.length} ${rows.length === 1 ? "Eintrag" : "Einträge"} · ${eur(rows.reduce((s, e) => s + e.amount, 0))}` : 'Keine Einträge in diesem Monat.';
  const ul = $('list');
  ul.textContent = '';
  for (const e of rows) {
    const li = document.createElement('li');
    const d = Object.assign(document.createElement('span'), { className: 'd', textContent: `${e.date.slice(8)}.${e.date.slice(5, 7)}.` });
    const t = Object.assign(document.createElement('span'), { className: 't', textContent: e.text || '–' });
    const a = Object.assign(document.createElement('span'), { className: 'a', textContent: eur(e.amount) });
    li.append(d, t, a);
    if (e.sent) li.append(Object.assign(document.createElement('span'), { className: 'sent', textContent: '✓', title: 'übertragen' }));
    const del = Object.assign(document.createElement('button'), { textContent: '✕', ariaLabel: 'Löschen' });
    del.onclick = () => { if (confirm(`„${e.text || eur(e.amount)}“ löschen?`)) { state.entries = state.entries.filter(x => x.uid !== e.uid); save(); render(); } };
    li.append(del);
    ul.append(li);
  }
  const open = state.entries.filter(e => !e.sent).length;
  $('pending').textContent = open ? `${open} noch nicht übertragen` : 'Alles übertragen';
}

function hint(msg, err) { const h = $('hint'); h.textContent = msg; h.className = err ? 'err' : ''; }

$('save-name').onclick = () => {
  const n = $('name').value.trim();
  if (!n) return;
  state.person = n; save(); render();
};
$('rename').onclick = () => {
  const n = prompt('Name', state.person);
  if (n && n.trim()) { state.person = n.trim(); save(); render(); }
};

let lastAdded = null;
function addEntry(amount, text, date) {
  const entry = { uid: uid(), date: date || today(), amount, text, created: new Date().toISOString(), sent: false };
  state.entries.push(entry);
  save();
  viewMonth = entry.date.slice(0, 7);
  lastAdded = entry.uid;
  render();
  return entry;
}
function showSaved(amount, text) {
  const h = $('hint');
  h.className = '';
  h.textContent = `Gespeichert: ${eur(amount)}${text ? ' · ' + text : ''}`;
  const undo = Object.assign(document.createElement('button'), { type: 'button', className: 'undo', textContent: 'Rückgängig' });
  undo.onclick = () => { state.entries = state.entries.filter(x => x.uid !== lastAdded); save(); render(); hint('Entfernt.'); };
  h.append(undo);
}
function updatePreview() {
  const p = $('preview');
  const v = $('entry').value.trim();
  if (!v) { p.textContent = ''; p.className = ''; return; }
  const r = parseSpoken(v);
  if (r.amount === null) { p.textContent = 'Betrag fehlt – z. B. „4,50 Bäcker“'; p.className = ''; }
  else { p.textContent = `${eur(r.amount)}${r.text ? ' · ' + r.text : ''}`; p.className = 'ok'; }
}
$('entry').addEventListener('input', updatePreview);

$('form').onsubmit = ev => {
  ev.preventDefault();
  const r = parseSpoken($('entry').value);
  if (r.amount === null) { hint('Bitte einen Betrag nennen, z. B. 4,50 Bäcker', true); $('entry').focus(); return; }
  addEntry(r.amount, r.text, $('date').value);
  $('entry').value = ''; $('date').value = '';
  updatePreview();
  showSaved(r.amount, r.text);
  $('entry').focus();
};

// Spracheingabe: Web Speech API (Safari). Fehlt sie, bleibt das Diktieren über die Tastatur.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function stopListening() { $('mic').classList.remove('on'); $('mic-label').textContent = 'Sprechen'; rec = null; }
function keyboardFallback(msg) {
  hint(msg || 'Spracheingabe hier nicht verfügbar – tippe auf das Mikrofon deiner Tastatur und sprich.', true);
  $('entry').focus();
}
$('mic').onclick = () => {
  if (rec) { rec.stop(); return; }
  if (!Recognition) { keyboardFallback(); return; }
  rec = new Recognition();
  rec.lang = 'de-DE';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = '';
  rec.onstart = () => { hint(''); $('mic').classList.add('on'); $('mic-label').textContent = 'Ich höre zu … (tippen = fertig)'; };
  rec.onresult = e => {
    let text = '';
    for (const res of e.results) text += res[0].transcript + ' ';
    finalText = text.trim();
    $('entry').value = finalText;
    updatePreview();
  };
  rec.onerror = e => {
    const denied = e.error === 'not-allowed' || e.error === 'service-not-allowed';
    stopListening();
    if (denied) keyboardFallback('Mikrofon nicht erlaubt – in den iPhone-Einstellungen freigeben oder die Tastatur-Diktierfunktion nutzen.');
    else if (e.error !== 'aborted' && e.error !== 'no-speech') keyboardFallback('Das hat nicht geklappt. Bitte noch einmal oder tippen.');
    else if (e.error === 'no-speech') hint('Nichts gehört – bitte noch einmal.', true);
  };
  rec.onend = () => {
    const had = finalText;
    stopListening();
    if (!had) return;
    const r = parseSpoken(had);
    if (r.amount !== null) {
      addEntry(r.amount, r.text);
      $('entry').value = '';
      updatePreview();
      showSaved(r.amount, r.text);
    } else {
      hint('Betrag nicht erkannt – bitte korrigieren und „Speichern“.', true);
      $('entry').focus();
    }
  };
  try { rec.start(); } catch (e) { stopListening(); keyboardFallback(); }
};

function shiftMonth(delta) {
  const [y, m] = viewMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  viewMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  render();
}
$('prev').onclick = () => shiftMonth(-1);
$('next').onclick = () => shiftMonth(1);

function buildExport() {
  const list = state.entries.filter(e => $('all').checked || !e.sent);
  if (!list.length) return null;
  const payload = {
    format: 'bargeld-erfassung', version: 1, person: state.person, exported_at: new Date().toISOString(),
    entries: list.map(e => ({ uid: e.uid, date: e.date, amount: e.amount, text: e.text })),
  };
  return { payload, list };
}
function markSent(list) { const ids = new Set(list.map(e => e.uid)); state.entries.forEach(e => { if (ids.has(e.uid)) e.sent = true; }); save(); render(); }

$('share').onclick = async () => {
  const ex = buildExport();
  if (!ex) { hint('Nichts zu übertragen.', true); return; }
  const json = JSON.stringify(ex.payload, null, 1);
  const name = `bargeld_${today()}_${state.person.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'export'}.json`;
  const file = new File([json], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Bargeld' });
    } else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
      document.body.append(a); a.click(); a.remove();
    }
    markSent(ex.list);
    hint(`${ex.list.length} Einträge bereitgestellt`);
  } catch (e) {
    if (e && e.name !== 'AbortError') hint('Teilen nicht möglich – nimm „Als Text kopieren“.', true);
  }
};
$('copy').onclick = async () => {
  const ex = buildExport();
  if (!ex) { hint('Nichts zu übertragen.', true); return; }
  try {
    await navigator.clipboard.writeText(JSON.stringify(ex.payload));
    markSent(ex.list);
    hint(`${ex.list.length} Einträge kopiert – jetzt z. B. in eine Nachricht einfügen`);
  } catch (e) { hint('Kopieren nicht erlaubt.', true); }
};

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
