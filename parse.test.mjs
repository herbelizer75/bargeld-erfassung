import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { parseBatch, parseSpoken } = createRequire(import.meta.url)('./parse.js')
const TODAY = new Date(2026, 11, 16) // Mittwoch, 16.12.2026

// Einzelne Einträge: [Eingabe, Betrag, Text]
const single = [
  ['4,50 Bäcker', 4.5, 'Bäcker'],
  ['Bäcker 4,50', 4.5, 'Bäcker'],
  ['4,50 € Bäcker', 4.5, 'Bäcker'],
  ['4 Euro 50 Bäcker', 4.5, 'Bäcker'],
  ['vier Euro fünfzig Bäcker', 4.5, 'Bäcker'],
  ['zwölf Euro Markt', 12, 'Markt'],
  ['zweiundzwanzig Euro Tankstelle', 22, 'Tankstelle'],
  ['hundertfünf Euro Geschenk', 105, 'Geschenk'],
  ['drei Euro für Eis', 3, 'Eis'],
  ['Eis für 3 Euro', 3, 'Eis'],
  ['vier fünfzig Bäcker', 4.5, 'Bäcker'],
  ['4 50 Bäcker', 4.5, 'Bäcker'],
  ['vier komma fünf Euro Kaffee', 4.5, 'Kaffee'],
  ['50 Cent Parkautomat', 0.5, 'Parkautomat'],
  ['fünf Euro zehn Cent Zeitung', 5.1, 'Zeitung'],
  ['1.234,56 Euro Fahrrad', 1234.56, 'Fahrrad'],
  ['2 Brötchen für 3 Euro', 3, '2 Brötchen'],
  ['4 Euro und 50 Cent Bäcker', 4.5, 'Bäcker'],
  ['vier Euro und fünfzig Cent Bäcker', 4.5, 'Bäcker'],
  ['Bäcker 4€50', 4.5, 'Bäcker'],
  ['zwei Euro achtzig Kaffee', 2.8, 'Kaffee'],
  ['fünf Euro neunundneunzig Zeitschrift', 5.99, 'Zeitschrift'],
  ['4,5 Euro Brötchen', 4.5, 'Brötchen'],
  ['ein Eis 3 Euro', 3, 'Eis'],
  ['Brötchen', null, 'Brötchen'],
  ['', null, ''],
]
for (const [input, amount, text] of single) {
  const r = parseSpoken(input, TODAY)
  assert.deepEqual([r.amount, r.text], [amount, text], `Eingabe "${input}" -> ${JSON.stringify(r)}`)
}

// Mehrere Einträge und Datum: [Eingabe, [[Datum|null, Betrag, Text], ...]]
const batch = [
  ['gestern 4,50 Bäcker', [['2026-12-15', 4.5, 'Bäcker']]],
  ['Bäcker 4,50 gestern', [['2026-12-15', 4.5, 'Bäcker']]],
  ['gestern Bäcker 4 Euro 50 und dann Tanken 60 Euro und Parkplatz 2 Euro', [['2026-12-15', 4.5, 'Bäcker'], ['2026-12-15', 60, 'Tanken'], ['2026-12-15', 2, 'Parkplatz']]],
  ['gestern 4,50 Bäcker 60 Euro Tanken 2 Euro Parkplatz', [['2026-12-15', 4.5, 'Bäcker'], ['2026-12-15', 60, 'Tanken'], ['2026-12-15', 2, 'Parkplatz']]],
  ['vorgestern Eis 3 Euro gestern Bäcker 4,50 heute Kaffee 2,80', [['2026-12-14', 3, 'Eis'], ['2026-12-15', 4.5, 'Bäcker'], ['2026-12-16', 2.8, 'Kaffee']]],
  ['am Montag 12 Euro Markt', [['2026-12-14', 12, 'Markt']]],
  ['letzten Mittwoch 8 Euro Mittagessen', [['2026-12-09', 8, 'Mittagessen']]],
  ['vor drei Tagen 5 Euro Zeitung', [['2026-12-13', 5, 'Zeitung']]],
  ['am 12.12. 7,20 Metzger', [['2026-12-12', 7.2, 'Metzger']]],
  ['am 12. Dezember Metzger 7,20 Euro', [['2026-12-12', 7.2, 'Metzger']]],
  ['am zwölften Dezember 7,20 Euro Metzger', [['2026-12-12', 7.2, 'Metzger']]],
  ['am 3. Januar 10 Euro Blumen', [['2026-01-03', 10, 'Blumen']]],
  ['am 31.12. 10 Euro Silvester', [['2025-12-31', 10, 'Silvester']]],
  ['Bäcker 4,50 Euro und Tanken 60 Euro', [[null, 4.5, 'Bäcker'], [null, 60, 'Tanken']]],
  ['4,50 Bäcker, 60 Tanken', [[null, 4.5, 'Bäcker'], [null, 60, 'Tanken']]],
  ['gestern 2 Brötchen 3 Euro Bäcker', [['2026-12-15', 3, '2 Brötchen Bäcker']]],
]
for (const [input, expected] of batch) {
  const r = parseBatch(input, TODAY)
  const got = r.entries.map(e => [e.date, e.amount, e.text])
  assert.deepEqual(got, expected, `Eingabe "${input}" -> ${JSON.stringify(got)}`)
}
console.log(`${single.length + batch.length} Fälle ok`)
