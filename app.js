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

let lastBatch = [];
let defaultDate = null; // gilt für Einträge ohne Datumsangabe, bis "auf heute" getippt wird

function dateLabel(d) {
  const t = today();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yd = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`;
  const short = `${d.slice(8)}.${d.slice(5, 7)}.`;
  return d === t ? `heute (${short})` : d === yd ? `gestern (${short})` : short;
}
function renderDateChip() {
  const chip = $('datechip');
  if (defaultDate && defaultDate !== today()) {
    chip.hidden = false;
    $('datechip-text').textContent = `Einträge ohne Datum landen auf: ${dateLabel(defaultDate)}`;
  } else { chip.hidden = true; }
  $('date').value = defaultDate && defaultDate !== today() ? defaultDate : '';
}
$('datechip-reset').onclick = () => { defaultDate = null; renderDateChip(); updatePreview(); };
$('date').addEventListener('change', () => { defaultDate = $('date').value || null; renderDateChip(); updatePreview(); });

function currentParse() {
  const r = parseBatch($('entry').value);
  const rows = r.entries.map(e => ({ date: e.date || defaultDate || today(), spoken: !!e.date, amount: e.amount, text: e.text }));
  return { rows, leftover: r.leftover };
}
function updatePreview() {
  const box = $('preview');
  box.textContent = '';
  const v = $('entry').value.trim();
  const { rows, leftover } = currentParse();
  $('save').textContent = rows.length > 1 ? `${rows.length} Einträge speichern` : 'Speichern';
  if (!v) return;
  if (!rows.length) {
    box.append(Object.assign(document.createElement('p'), { className: 'warn', textContent: 'Kein Betrag erkannt – z. B. „gestern 4,50 Bäcker, 60 Euro Tanken“' }));
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'pv';
  for (const r of rows) {
    const li = document.createElement('li');
    li.append(
      Object.assign(document.createElement('span'), { className: 'pd' + (r.spoken ? ' sp' : ''), textContent: dateLabel(r.date) }),
      Object.assign(document.createElement('span'), { className: 'pt', textContent: r.text || '(ohne Text)' }),
      Object.assign(document.createElement('span'), { className: 'pa', textContent: eur(r.amount) }),
    );
    ul.append(li);
  }
  box.append(ul);
}
$('entry').addEventListener('input', updatePreview);

function saveParsed() {
  const { rows } = currentParse();
  if (!rows.length) { hint('Bitte einen Betrag nennen, z. B. 4,50 Bäcker', true); $('entry').focus(); return false; }
  lastBatch = rows.map(r => {
    const entry = { uid: uid(), date: r.date, amount: r.amount, text: r.text, created: new Date().toISOString(), sent: false };
    state.entries.push(entry);
    return entry.uid;
  });
  save();
  const spoken = rows.filter(r => r.spoken);
  if (spoken.length) { const last = spoken[spoken.length - 1].date; defaultDate = last === today() ? null : last; }
  viewMonth = rows[rows.length - 1].date.slice(0, 7);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  $('entry').value = '';
  renderDateChip(); updatePreview(); render();
  showSaved(rows.length, total);
  return true;
}
function showSaved(count, total) {
  const h = $('hint');
  h.className = '';
  h.textContent = count === 1 ? `Gespeichert: ${eur(total)}` : `${count} Einträge gespeichert · ${eur(total)}`;
  const undo = Object.assign(document.createElement('button'), { type: 'button', className: 'undo', textContent: 'Rückgängig' });
  const ids = lastBatch.slice();
  undo.onclick = () => { state.entries = state.entries.filter(x => !ids.includes(x.uid)); save(); render(); hint('Entfernt.'); };
  h.append(undo);
}

$('form').onsubmit = ev => { ev.preventDefault(); if (saveParsed()) $('entry').focus(); };

// Spracheingabe: Web Speech API (Safari). Läuft über Sprechpausen hinweg, bis erneut getippt wird.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, base = '', session = '';
function setMic(on) { listening = on; $('mic').classList.toggle('on', on); $('mic-label').textContent = on ? 'Ich höre zu … zum Beenden tippen' : 'Sprechen'; }
function keyboardFallback(msg) {
  hint(msg || 'Spracheingabe hier nicht verfügbar – tippe auf das Mikrofon deiner Tastatur und sprich.', true);
  $('entry').focus();
}
function finishListening() {
  setMic(false);
  rec = null;
  const { rows } = currentParse();
  const needsDate = rows.some(r => r.spoken);
  if (rows.length === 1 && !needsDate && rows[0].amount) { saveParsed(); }
  else if (rows.length) { hint('Bitte prüfen und „Speichern“ tippen – oder den Text korrigieren.'); }
  else if ($('entry').value.trim()) { hint('Betrag nicht erkannt – bitte korrigieren.', true); $('entry').focus(); }
}
function startSession() {
  rec = new Recognition();
  rec.lang = 'de-DE';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  session = '';
  rec.onresult = e => {
    let text = '';
    for (const res of e.results) text += res[0].transcript + ' ';
    session = text.trim();
    $('entry').value = (base + ' ' + session).trim();
    updatePreview();
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      listening = false;
      keyboardFallback('Mikrofon nicht erlaubt – in den iPhone-Einstellungen freigeben oder die Tastatur-Diktierfunktion nutzen.');
    } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
      keyboardFallback('Das hat nicht geklappt. Bitte noch einmal oder tippen.');
      listening = false;
    }
  };
  rec.onend = () => {
    base = ($('entry').value || '').trim();
    if (listening) { setTimeout(() => { if (listening) { try { startSession(); rec.start(); } catch (e) { finishListening(); } } }, 150); }
    else finishListening();
  };
}
$('mic').onclick = () => {
  if (listening) { listening = false; try { rec.stop(); } catch (e) { finishListening(); } return; }
  if (!Recognition) { keyboardFallback(); return; }
  hint('');
  base = ($('entry').value || '').trim();
  startSession();
  try { rec.start(); setMic(true); } catch (e) { setMic(false); keyboardFallback(); }
};
renderDateChip();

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
