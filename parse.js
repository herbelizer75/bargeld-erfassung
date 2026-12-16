'use strict';
// Zerlegt gesprochenen/getippten Text in Einträge mit Datum, Betrag und Zweck:
// "gestern vier Euro fünfzig Bäcker und dann Tanken 60 Euro" -> zwei Einträge für gestern.
(function (root) {
  const UNITS = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
    zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
  const TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
  const ONE_FORMS = new Set(['ein', 'eine', 'einen', 'einem', 'einer', 'eins']);
  const MONTHS = { januar: 1, jänner: 1, februar: 2, märz: 3, maerz: 3, april: 4, mai: 5, juni: 6, juli: 7, august: 8, september: 9, oktober: 10, november: 11, dezember: 12 };
  const WEEKDAYS = { sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6, sonnabend: 6 };
  const DATE_PREFIX = new Set(['am', 'an', 'vom', 'den', 'dem', 'letzten', 'letzter', 'letzte', 'vergangenen', 'vergangener', 'vorigen', 'diesen']);
  const FILLERS = new Set(['und', 'dann', 'danach', 'außerdem', 'ausserdem', 'zusätzlich', 'zusaetzlich', 'sowie', 'also', 'noch', 'dazu', 'plus', 'für', 'fuer',
    'ich', 'habe', 'hab', 'hatte', 'bezahlt', 'ausgegeben', 'kostete', 'kostet', 'waren', 'war', 'ca', 'circa', 'etwa', 'ähm', 'äh', 'ok', 'okay', 'ja', 'so', 'mal', 'dafür', 'davon', 'ein', 'eine', 'einen', 'das', 'der', 'die', 'den', 'am']);

  function wordNumber(w) {
    w = w.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(UNITS, w)) return UNITS[w];
    if (Object.prototype.hasOwnProperty.call(TENS, w)) return TENS[w];
    if (w === 'hundert' || w === 'einhundert') return 100;
    let m = /^(.*)hundert(.*)$/.exec(w);
    if (m) {
      const h = m[1] ? wordNumber(m[1]) : 1;
      const rest = m[2] ? wordNumber(m[2]) : 0;
      return h !== null && rest !== null && h < 10 ? h * 100 + rest : null;
    }
    m = /^(.+?)und(.+)$/.exec(w);
    if (m && Object.prototype.hasOwnProperty.call(UNITS, m[1]) && UNITS[m[1]] > 0 && UNITS[m[1]] < 10 && Object.prototype.hasOwnProperty.call(TENS, m[2])) return TENS[m[2]] + UNITS[m[1]];
    return null;
  }
  function ordinal(w) {
    w = w.toLowerCase();
    const special = { erst: 1, dritt: 3, siebt: 7, acht: 8 };
    for (const suf of ['sten', 'ster', 'stem', 'ste', 'ten', 'ter', 'tem', 'te']) {
      if (!w.endsWith(suf)) continue;
      const base = w.slice(0, -suf.length);
      if (Object.prototype.hasOwnProperty.call(special, base)) return special[base];
      const n = wordNumber(base);
      if (n !== null && n > 0 && n <= 31) return n;
    }
    return null;
  }

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function addDays(base, n) { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate()); d.setDate(d.getDate() + n); return d; }
  function makeDate(base, day, month, year) {
    let y = year === undefined ? base.getFullYear() : year;
    if (y < 100) y += 2000;
    let d = new Date(y, month - 1, day);
    if (d.getMonth() !== month - 1 || d.getDate() !== day) return null;
    if (year === undefined && d > base) d = new Date(y - 1, month - 1, day);
    return d;
  }

  const clean = t => t.replace(/^[.,;:!?„“"]+|[.,;:!?„“"]+$/g, '');

  function tokenize(input) {
    return String(input || '').replace(/(\d)\s*€/g, '$1 € ').replace(/€/g, ' € ').replace(/\n+/g, ' , ').split(/\s+/).filter(Boolean)
      .map(raw => ({ kind: 'w', raw, c: clean(raw), l: clean(raw).toLowerCase() })).filter(t => t.raw !== ',' || true);
  }

  // Datumsangaben zu {kind:'d'} zusammenfassen
  function matchDate(items, j, base) {
    const t = items[j];
    if (!t || t.kind !== 'w') return null;
    const nxt = items[j + 1] && items[j + 1].kind === 'w' ? items[j + 1] : null;
    const nxt2 = items[j + 2] && items[j + 2].kind === 'w' ? items[j + 2] : null;
    if (t.l === 'heute') return { date: base, end: j + 1 };
    if (t.l === 'gestern') return { date: addDays(base, -1), end: j + 1 };
    if (t.l === 'vorgestern') return { date: addDays(base, -2), end: j + 1 };
    if (t.l === 'vorvorgestern') return { date: addDays(base, -3), end: j + 1 };
    if (t.l === 'vor' && nxt && nxt2 && /^tag(en)?$/.test(nxt2.l)) {
      const n = /^\d+$/.test(nxt.l) ? Number(nxt.l) : wordNumber(nxt.l);
      if (n !== null && n > 0 && n < 400) return { date: addDays(base, -n), end: j + 3 };
    }
    if (Object.prototype.hasOwnProperty.call(WEEKDAYS, t.l)) {
      let back = (base.getDay() - WEEKDAYS[t.l] + 7) % 7;
      if (back === 0) back = 7;
      return { date: addDays(base, -back), end: j + 1 };
    }
    let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})?$/.exec(t.raw.replace(/[,;:!?]+$/, ''));
    if (m) {
      const d = makeDate(base, Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined);
      if (d) return { date: d, end: j + 1 };
    }
    let day = null;
    if (/^\d{1,2}\.?$/.test(t.c)) day = Number(t.c.replace('.', ''));
    else if (ordinal(t.l) !== null) day = ordinal(t.l);
    if (day && day >= 1 && day <= 31 && nxt && Object.prototype.hasOwnProperty.call(MONTHS, nxt.l)) {
      let end = j + 2, year;
      if (nxt2 && /^20\d\d$/.test(nxt2.c)) { year = Number(nxt2.c); end++; }
      const d = makeDate(base, day, MONTHS[nxt.l], year);
      if (d) return { date: d, end };
    }
    return null;
  }
  function scanDates(items, base) {
    const out = [];
    for (let i = 0; i < items.length;) {
      let j = i;
      while (items[j] && items[j].kind === 'w' && DATE_PREFIX.has(items[j].l) && j - i < 3) j++;
      const m = matchDate(items, j, base);
      if (m) { out.push({ kind: 'd', date: iso(m.date) }); i = m.end; continue; }
      out.push(items[i]); i++;
    }
    return out;
  }

  // Beträge zu {kind:'a'} zusammenfassen
  function scanAmounts(items) {
    const isEuro = t => t && t.kind === 'w' && /^(euro|euros|eur|€)$/i.test(t.c);
    const isCent = t => t && t.kind === 'w' && /^(cent|cents|ct)$/i.test(t.c);
    const isKomma = t => t && t.kind === 'w' && /^komma$/i.test(t.c);
    const isDecimal = t => t && t.kind === 'w' && (/^\d+[.,]\d{1,2}$/.test(t.c) || /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t.c));
    const numOf = t => {
      if (!t || t.kind !== 'w') return null;
      if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t.c)) return Number(t.c.replace(/\./g, '').replace(',', '.'));
      if (/^\d+([.,]\d{1,2})?$/.test(t.c)) return Number(t.c.replace(',', '.'));
      return wordNumber(t.c);
    };
    const out = [];
    for (let i = 0; i < items.length;) {
      const t = items[i];
      const a = numOf(t);
      if (a === null) { out.push(t); i++; continue; }
      const n1 = items[i + 1], n2 = items[i + 2];
      let amount = a, end = i + 1, explicit = false;
      const decimal = isDecimal(t);
      if (decimal) { explicit = true; if (isEuro(n1)) end++; }
      else if (isEuro(n1)) {
        explicit = true; end++;
        if (items[end] && items[end].kind === 'w' && items[end].l === 'und' && numOf(items[end + 1]) !== null && Number.isInteger(numOf(items[end + 1])) && numOf(items[end + 1]) < 100) end++;
        const c = numOf(items[end]);
        if (c !== null && Number.isInteger(c) && c >= 0 && c < 100 && !isEuro(items[end + 1]) && !isDecimal(items[end])) {
          amount = a + c / 100; end++;
          if (isCent(items[end])) end++;
        }
      } else if (isKomma(n1) && numOf(n2) !== null && Number.isInteger(numOf(n2))) {
        explicit = true;
        const frac = numOf(n2);
        amount = a + (frac < 10 ? frac * 10 : frac) / 100; end += 2;
        if (isEuro(items[end])) end++;
      } else if (Number.isInteger(a) && a < 1000 && n1 && numOf(n1) !== null && Number.isInteger(numOf(n1)) && !isDecimal(n1)
        && numOf(n1) >= 10 && numOf(n1) <= 99 && !isCent(n2) && !ONE_FORMS.has(t.l)) {
        explicit = true; amount = a + numOf(n1) / 100; end++;
        if (isEuro(items[end])) end++;
      }
      if (!explicit && isCent(items[end]) && Number.isInteger(a)) { explicit = true; amount = a / 100; end++; }
      else if (explicit && !decimal && isCent(items[end]) && amount === a) { /* "5 Euro Cent" ungewöhnlich, ignorieren */ }
      if (!explicit && ONE_FORMS.has(t.l)) { out.push(t); i++; continue; }
      amount = Math.round(amount * 100) / 100;
      if (!(amount > 0 && amount < 100000)) { out.push(t); i++; continue; }
      out.push({ kind: 'a', amount, explicit });
      i = end;
    }
    // Gibt es ausdrücklich genannte Beträge, sind kleine bloße Zahlen ("2 Brötchen") Text.
    if (out.some(x => x.kind === 'a' && x.explicit)) {
      return out.map(x => (x.kind === 'a' && !x.explicit && x.amount < 10 ? { kind: 'w', raw: String(x.amount).replace('.', ','), c: String(x.amount), l: String(x.amount) } : x));
    }
    return out;
  }

  function tidy(words) {
    const w = words.slice();
    while (w.length && FILLERS.has(w[0].l)) w.shift();
    while (w.length && FILLERS.has(w[w.length - 1].l)) w.pop();
    const text = w.map(x => x.raw.replace(/^[,;:]+|[,;:]+$/g, '')).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // -> { entries: [{date, amount, text, dateSpoken}], notes: [string] }
  function parseBatch(input, todayDate) {
    const base = todayDate ? new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate()) : (() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); })();
    const items = scanAmounts(scanDates(tokenize(input), base));
    const amountIdx = items.map((x, i) => (x.kind === 'a' ? i : -1)).filter(i => i >= 0);
    const entries = [];
    if (!amountIdx.length) {
      return { entries: [], leftover: tidy(items.filter(x => x.kind === 'w')) };
    }
    const wordsBetween = (from, to) => items.slice(from, to).filter(x => x.kind === 'w');
    const leading = tidy(wordsBetween(0, amountIdx[0]));
    const textFirst = leading.length > 0;
    amountIdx.forEach((ai, k) => {
      const prevEnd = k === 0 ? 0 : amountIdx[k - 1] + 1;
      const nextAmount = k + 1 < amountIdx.length ? amountIdx[k + 1] : items.length;
      let words;
      if (textFirst) {
        words = wordsBetween(prevEnd, ai);
        if (k === amountIdx.length - 1) words = words.concat(wordsBetween(ai + 1, items.length));
      } else {
        words = wordsBetween(ai + 1, nextAmount);
      }
      const before = items.slice(0, ai).filter(x => x.kind === 'd');
      let date = before.length ? before[before.length - 1].date : null;
      if (!date) { const after = items.slice(ai + 1).filter(x => x.kind === 'd'); if (after.length) date = after[0].date; }
      entries.push({ date, amount: items[ai].amount, text: tidy(words) });
    });
    return { entries, leftover: '' };
  }

  // Kompatibel: erster Eintrag { amount, text }
  function parseSpoken(input, todayDate) {
    const r = parseBatch(input, todayDate);
    if (!r.entries.length) return { amount: null, text: r.leftover };
    return { amount: r.entries[0].amount, text: r.entries[0].text, date: r.entries[0].date };
  }

  const api = { parseBatch, parseSpoken };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.parseBatch = parseBatch; root.parseSpoken = parseSpoken; }
})(typeof self !== 'undefined' ? self : this);
