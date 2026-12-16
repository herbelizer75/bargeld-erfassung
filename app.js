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
  state.person = n; save(); render(); $('amount').focus();
};
$('rename').onclick = () => {
  const n = prompt('Name', state.person);
  if (n && n.trim()) { state.person = n.trim(); save(); render(); }
};

$('form').onsubmit = ev => {
  ev.preventDefault();
  const amount = parseAmount($('amount').value);
  if (amount === null) { hint('Bitte einen Betrag eingeben, z. B. 4,50', true); $('amount').focus(); return; }
  const date = $('date').value || today();
  state.entries.push({ uid: uid(), date, amount, text: $('text').value.trim(), created: new Date().toISOString(), sent: false });
  save();
  $('amount').value = ''; $('text').value = ''; $('date').value = '';
  viewMonth = date.slice(0, 7);
  hint(`Gespeichert: ${eur(amount)}`);
  render(); $('amount').focus();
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
if (state.person) $('amount').focus();
