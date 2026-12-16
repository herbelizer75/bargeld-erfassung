import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { parseSpoken } = createRequire(import.meta.url)('./parse.js')

const cases = [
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
  ['Brötchen', null, 'Brötchen'],
  ['', null, ''],
]
for (const [input, amount, text] of cases) {
  const r = parseSpoken(input)
  assert.deepEqual([r.amount, r.text], [amount, text], `Eingabe "${input}" -> ${JSON.stringify(r)}`)
}
console.log(`${cases.length} Fälle ok`)
