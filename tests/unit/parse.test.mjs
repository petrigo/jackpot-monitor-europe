import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseWins, normKey, toMinor, findCasino } from '../../collectors/parse.mjs';

test('Beträge: deutsche, Schweizer und gemischte Schreibweisen', () => {
  assert.equal(parseAmount('1.384.739,00'), 1384739);
  assert.equal(parseAmount("1'404'448.12"), 1404448.12);
  assert.equal(parseAmount('54.733,82 €'), 54733.82);
  assert.equal(parseAmount('28.185 €'), 28185);
  assert.equal(parseAmount("CHF 105'759"), 105759);
  assert.equal(parseAmount('12.345,00 CHF'), 12345);
  assert.equal(parseAmount('Nicht verfügbar'), null);
});
test('Cent-Umrechnung ohne Rundungsfehler', () => { assert.equal(toMinor(1404448.12), 140444812); assert.equal(toMinor(0.1 + 0.2), 30); });
test('Stabile Schlüssel', () => assert.equal(normKey('Pop up Jackpot!'), normKey('pop-up  jackpot')));
test('Partouche-Gewinnliste: Datum, Uhrzeit, Betrag', () => {
  const t = `Derniers gros gains\n12/11/2026 à 21:45\nMachine à sous Buffalo\n15 230,50 €\n11/11/2026 à 09:05\nRoulette\n2 000 €`;
  const w = parseWins(t);
  assert.equal(w.length, 2);
  assert.deepEqual([w[0].date, w[0].time, w[0].amount], ['2026-11-12', '21:45', 15230.5]);
  assert.equal(w[1].amount, 2000);
});
test('Casino-Zuordnung über Ortsnamen', () => { assert.equal(findCasino('Spielbank Bad Wiessee', 'DE')?.id, 'by-badwiessee'); assert.equal(findCasino('Grand Casino Baden', 'DE'), null); });
import { genericParse, tierOf } from '../../collectors/parse.mjs';
test('Stufen: Major und Grand derselben Anlage werden getrennt erfasst', () => {
  const t = 'Cash Connection\nGrand\n12.345,67 €\nMajor\n1.234,50 €\nLion Link\nMajor\n2.500,00 €';
  const r = genericParse(t, { country: 'DE', defaultCasino: 'by-badwiessee', defaultCurrency: 'EUR' });
  assert.deepEqual(r.map(x => [x.name, x.amount]), [['Cash Connection Grand', 12345.67], ['Cash Connection Major', 1234.5], ['Lion Link Major', 2500]]);
  assert.equal(tierOf('Blazing 7 Major'), 'Major'); assert.equal(tierOf('Grand Jackpot (xtension)'), 'Grand'); assert.equal(tierOf('Swiss Jackpot'), null);
});
test('Stufen: kleine Mini-Stände werden mit Stufenname übernommen', () => {
  const r = genericParse('Lion Link\nMinor\n85,00 €\nMini\n12,50 €', { country: 'DE', defaultCasino: 'by-badwiessee', defaultCurrency: 'EUR' });
  assert.deepEqual(r.map(x => [x.name, x.amount]), [['Lion Link Minor', 85], ['Lion Link Mini', 12.5]]);
});
