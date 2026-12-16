'use strict';
// Bargeld-Erfassung: lokale Daten im Browser, Übergabe als Datei (Format "bargeld-erfassung" v1).
const KEY = 'bargeld.v1';
const $ = id => document.getElementById(id);

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.entries)) { if (!Array.isArray(d.exports)) d.exports = []; return d; }
  } catch (e) { /* leer oder defekt: neu beginnen */ }
  return { person: '', entries: [], exports: [] };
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
  renderScope();
  renderHistory();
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
  if (listening) { listening = false; try { rec.abort(); } catch (e) { /* ignorieren */ } setMic(false); }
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
let rec = null, listening = false, base = '', session = '', sessionAlts = [], heard = [];
function setMic(on) { listening = on; $('mic').classList.toggle('on', on); $('mic-label').textContent = on ? 'Ich höre zu … zum Beenden tippen' : 'Sprechen'; }
function keyboardFallback(msg) {
  hint(msg || 'Spracheingabe hier nicht verfügbar – tippe auf das Mikrofon deiner Tastatur und sprich.', true);
  $('entry').focus();
}
function logRecognition() {
  if (!heard.length) return;
  const log = JSON.parse(localStorage.getItem('bargeld.log') || '[]');
  const { rows } = currentParse();
  log.push({ at: new Date().toISOString(), heard, text: $('entry').value.trim(), parsed: rows.map(r => [r.date, r.amount, r.text]) });
  localStorage.setItem('bargeld.log', JSON.stringify(log.slice(-20)));
  heard = [];
  renderLog();
}
function renderLog() {
  const log = JSON.parse(localStorage.getItem('bargeld.log') || '[]').slice().reverse();
  $('log-title').textContent = `Erkennungsprotokoll (${log.length})`;
  const ul = $('log');
  ul.textContent = '';
  for (const x of log) {
    const li = document.createElement('li');
    li.textContent = `${new Date(x.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}\nGehört: ${x.heard.map(r => r.join(' | ')).join(' // ')}\nVerstanden: ${x.parsed.map(p => `${p[0]} ${p[1]} ${p[2]}`).join('; ') || '–'}`;
    ul.append(li);
  }
}
$('log-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(document.getElementById('log').innerText); hint('Protokoll kopiert.'); } catch (e) { hint('Kopieren nicht erlaubt.', true); }
};
function finishListening() {
  setMic(false);
  rec = null;
  logRecognition();
  const { rows } = currentParse();
  if (rows.length) { saveParsed(); }
  else if ($('entry').value.trim()) { hint('Betrag nicht erkannt – bitte korrigieren.', true); $('entry').focus(); }
}
function startSession() {
  rec = new Recognition();
  rec.lang = 'de-DE';
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 3;
  session = '';
  sessionAlts = [];
  rec.onresult = e => {
    if (!listening) return;
    // Manche iOS-Versionen liefern wachsende Wiederholungen derselben Äußerung: nur die längste behalten.
    const parts = [];
    for (const res of e.results) {
      const t = res[0].transcript.trim();
      if (!t) continue;
      const last = parts[parts.length - 1];
      if (last && (t.toLowerCase().startsWith(last.toLowerCase()) || last.toLowerCase().startsWith(t.toLowerCase()))) parts[parts.length - 1] = t.length >= last.length ? t : last;
      else parts.push(t);
    }
    session = parts.join(' ');
    sessionAlts = [...e.results].map(res => [...res].map(a => a.transcript.trim()));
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
    if (sessionAlts.length) heard.push(...sessionAlts);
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
renderLog();

function shiftMonth(delta) {
  const [y, m] = viewMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  viewMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  render();
}
$('prev').onclick = () => shiftMonth(-1);
$('next').onclick = () => shiftMonth(1);

// Übertragungen: jede gesendete Datei wird mit ihrem Inhalt dauerhaft aufbewahrt (Frühere Übertragungen).
const monthName = ym => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
function scopeEntries(scope) {
  if (scope === 'month') return state.entries.filter(e => e.date.startsWith(viewMonth));
  if (scope === 'all') return state.entries.slice();
  return state.entries.filter(e => !e.sent);
}
function buildExport() {
  const scope = $('scope').value;
  const list = scopeEntries(scope);
  if (!list.length) return null;
  const payload = {
    format: 'bargeld-erfassung', version: 1, person: state.person, exported_at: new Date().toISOString(),
    entries: list.map(e => ({ uid: e.uid, date: e.date, amount: e.amount, text: e.text })),
  };
  const label = scope === 'month' ? monthName(viewMonth) : scope === 'all' ? 'Alles (Sicherung)' : 'Noch nicht übertragen';
  return { payload, list, label };
}
function recordExport(ex) {
  const total = ex.list.reduce((s, e) => s + e.amount, 0);
  state.exports.push({ id: uid(), at: ex.payload.exported_at, label: ex.label, count: ex.list.length, total, payload: ex.payload });
  ex.list.forEach(x => { const e = state.entries.find(y => y.uid === x.uid); if (e) e.sent = true; });
  save(); render();
}
function fileFor(payload, at) {
  const who = (payload.person || '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'export';
  const stamp = at.slice(0, 10) + '_' + at.slice(11, 16).replace(':', '');
  return new File([JSON.stringify(payload, null, 1)], `bargeld_${stamp}_${who}.json`, { type: 'application/json' });
}
async function shareFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Bargeld' });
  } else {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    document.body.append(a); a.click(); a.remove();
  }
}
async function sharePayload(payload) {
  try { await shareFile(fileFor(payload, payload.exported_at)); return true; }
  catch (e) { if (e && e.name !== 'AbortError') hint('Teilen nicht möglich – nimm „Als Text kopieren“.', true); return false; }
}
async function copyPayload(payload) {
  try { await navigator.clipboard.writeText(JSON.stringify(payload)); return true; }
  catch (e) { hint('Kopieren nicht erlaubt.', true); return false; }
}

$('share').onclick = async () => {
  const ex = buildExport();
  if (!ex) { hint('Nichts zu übertragen.', true); return; }
  if (await sharePayload(ex.payload)) { recordExport(ex); hint(`${ex.list.length} Einträge bereitgestellt – du findest sie unter „Frühere Übertragungen“.`); }
};
$('copy').onclick = async () => {
  const ex = buildExport();
  if (!ex) { hint('Nichts zu übertragen.', true); return; }
  if (await copyPayload(ex.payload)) { recordExport(ex); hint(`${ex.list.length} Einträge kopiert – jetzt z. B. in eine Nachricht einfügen`); }
};
$('scope').onchange = renderScope;

function renderScope() {
  const sel = $('scope');
  const keep = sel.value || 'open';
  const open = scopeEntries('open').length, month = scopeEntries('month').length;
  sel.textContent = '';
  [['open', `Noch nicht übertragen (${open})`], ['month', `Ganzer Monat ${monthName(viewMonth)} (${month})`], ['all', `Alles als Sicherung (${state.entries.length})`]]
    .forEach(([v, t]) => sel.append(Object.assign(document.createElement('option'), { value: v, textContent: t })));
  sel.value = keep;
}
function renderHistory() {
  const ul = $('exports');
  ul.textContent = '';
  const list = state.exports.slice().sort((a, b) => b.at.localeCompare(a.at));
  $('history-title').textContent = `Frühere Übertragungen (${list.length})`;
  if (!list.length) { ul.append(Object.assign(document.createElement('li'), { className: 'empty', textContent: 'Noch nichts übertragen.' })); return; }
  for (const x of list) {
    const li = document.createElement('li');
    li.className = 'ex';
    const when = new Date(x.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const head = Object.assign(document.createElement('div'), { className: 'exh', textContent: `${when} · ${x.count} ${x.count === 1 ? 'Eintrag' : 'Einträge'} · ${eur(x.total)}` });
    const sub = Object.assign(document.createElement('div'), { className: 'exs', textContent: x.label });
    const btns = document.createElement('div');
    btns.className = 'exb';
    const again = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Erneut teilen' });
    again.onclick = async () => { if (await sharePayload(x.payload)) hint('Erneut bereitgestellt.'); };
    const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Als Text' });
    copy.onclick = async () => { if (await copyPayload(x.payload)) hint('Kopiert.'); };
    btns.append(again, copy);
    const det = document.createElement('details');
    det.append(Object.assign(document.createElement('summary'), { textContent: 'Einträge ansehen' }));
    const inner = document.createElement('ul');
    inner.className = 'exi';
    for (const e of x.payload.entries) inner.append(Object.assign(document.createElement('li'), { textContent: `${e.date.slice(8)}.${e.date.slice(5, 7)}. · ${e.text || '–'} · ${eur(e.amount)}` }));
    det.append(inner);
    li.append(head, sub, btns, det);
    ul.append(li);
  }
}

if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
