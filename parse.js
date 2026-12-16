'use strict';
// Zerlegt gesprochenen/getippten Text in Betrag und Zweck: "vier Euro fünfzig Bäcker" -> {amount: 4.5, text: "Bäcker"}.
(function (root) {
  const UNITS = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
    zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 };
  const TENS = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };

  // Zahlwort (auch zusammengesetzt, z. B. "zweiundzwanzig", "hundertfünf") -> Zahl oder null
  function wordNumber(w) {
    w = w.toLowerCase();
    if (w in UNITS) return UNITS[w];
    if (w in TENS) return TENS[w];
    if (w === 'hundert' || w === 'einhundert') return 100;
    let m = /^(.*)hundert(.*)$/.exec(w);
    if (m) {
      const h = m[1] ? wordNumber(m[1]) : 1;
      const rest = m[2] ? wordNumber(m[2]) : 0;
      return h !== null && rest !== null && h < 10 ? h * 100 + rest : null;
    }
    m = /^(.+?)und(.+)$/.exec(w);
    if (m && m[1] in UNITS && UNITS[m[1]] > 0 && UNITS[m[1]] < 10 && m[2] in TENS) return TENS[m[2]] + UNITS[m[1]];
    return null;
  }

  function parseSpoken(input) {
    const tokens = String(input || '').replace(/(\d)\s*€/g, '$1 € ').replace(/€/g, ' € ').split(/\s+/).filter(Boolean)
      .map(t => ({ raw: t, clean: t.replace(/^[.,;:!?]+|[.,;:!?]+$/g, '') }));
    const isEuro = t => /^(euro|euros|eur|€)$/i.test(t.clean);
    const isCent = t => /^(cent|cents|ct)$/i.test(t.clean);
    const isKomma = t => /^komma$/i.test(t.clean);
    const numOf = t => {
      if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t.clean)) return Number(t.clean.replace(/\./g, '').replace(',', '.'));
      if (/^\d+([.,]\d{1,2})?$/.test(t.clean)) return Number(t.clean.replace(',', '.'));
      const n = wordNumber(t.clean);
      return n === null ? null : n;
    };
    const isDecimalToken = t => /^\d+[.,]\d{1,2}$/.test(t.clean) || /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t.clean);

    for (let i = 0; i < tokens.length; i++) {
      const a = numOf(tokens[i]);
      if (a === null) continue;
      let amount = a, end = i + 1;
      const n1 = tokens[end], n2 = tokens[end + 1];
      if (!isDecimalToken(tokens[i]) && n1 && isEuro(n1)) {
        end++;
        const c = tokens[end] ? numOf(tokens[end]) : null;
        if (c !== null && Number.isInteger(c) && c >= 0 && c < 100 && !(tokens[end + 1] && isEuro(tokens[end + 1]))) {
          amount = a + c / 100;
          end++;
          if (tokens[end] && isCent(tokens[end])) end++;
        }
      } else if (!isDecimalToken(tokens[i]) && n1 && isKomma(n1) && n2 && numOf(n2) !== null && Number.isInteger(numOf(n2))) {
        const frac = numOf(n2);
        amount = a + (frac < 10 ? frac * 10 : frac) / 100;
        end += 2;
        if (tokens[end] && isEuro(tokens[end])) end++;
      } else if (!isDecimalToken(tokens[i]) && Number.isInteger(a) && n1 && numOf(n1) !== null && Number.isInteger(numOf(n1))
        && numOf(n1) >= 10 && numOf(n1) <= 99 && a < 1000 && !isCent(n2 || { clean: '' })) {
        // "vier fünfzig" / "4 50" -> 4,50
        amount = a + numOf(n1) / 100;
        end++;
        if (tokens[end] && isEuro(tokens[end])) end++;
      }
      if (tokens[end] && isCent(tokens[end]) && Number.isInteger(a)) { amount = a / 100; end++; }
      else if (tokens[end] && isEuro(tokens[end])) end++;
      amount = Math.round(amount * 100) / 100;
      if (!(amount > 0 && amount < 100000)) continue;
      const rest = tokens.filter((_, idx) => idx < i || idx >= end).map(t => t.raw).join(' ')
        .replace(/^(für|fuer|für ein|für einen|für eine)\s+/i, '').replace(/\s+(für|fuer|für ein|für einen|für eine|ca|circa)$/i, '').replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
      return { amount, text: rest.charAt(0).toUpperCase() + rest.slice(1) };
    }
    const text = tokens.map(t => t.raw).join(' ').trim();
    return { amount: null, text };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { parseSpoken };
  else root.parseSpoken = parseSpoken;
})(typeof self !== 'undefined' ? self : this);
