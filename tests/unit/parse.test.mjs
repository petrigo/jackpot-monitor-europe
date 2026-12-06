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
import { genericParse, tierOf, tierInfo } from '../../collectors/parse.mjs';
const P = (t, o = {}) => genericParse(t, { country: 'DE', defaultCasino: 'by-badwiessee', defaultCurrency: 'EUR', ...o });
const rows = r => r.map(x => [x.name, x.amount]);

test('Stufen: Normalisierung mit Originalbezeichnung', () => {
  assert.deepEqual(tierInfo('Cash Connection Major'), { tier: 'major', tierLabel: 'Major', system: 'Cash Connection' });
  assert.deepEqual(tierInfo('Grand Jackpot (xtension)'), { tier: 'grand', tierLabel: 'Grand', system: 'xtension' });
  assert.deepEqual(tierInfo('Cash Connection Mega'), { tier: 'other', tierLabel: 'Mega', system: 'Cash Connection' });
  assert.equal(tierInfo('Bonus Jackpot').tier, 'other');
  assert.equal(tierInfo('Lion Link Mini').tier, 'mini');
  assert.equal(tierInfo('Swiss Jackpot'), null);
  // Spielnamen sind keine Stufen
  assert.equal(tierInfo('Mega Moolah'), null);
  assert.equal(tierInfo('Mystery of the Lamp Grand Jackpot').tier, 'grand');
  assert.equal(tierOf('Blazing 7 Major'), 'Major');
});

test('Mehrstufige Seite: vier Stufen je Anlage, zwei Anlagen, jede Stufe getrennt', () => {
  const t = 'Jackpots\nCash Connection\nGrand\n12.345,67 €\nMajor\n1.234,50 €\nMinor\n234,00 €\nMini\n23,40 €\nLion Link\nGrand\n22.000,00 €\nMajor\n2.500,00 €\nMinor\n310,00 €\nMini\n41,00 €';
  assert.deepEqual(rows(P(t)), [['Cash Connection Grand', 12345.67], ['Cash Connection Major', 1234.5], ['Cash Connection Minor', 234], ['Cash Connection Mini', 23.4],
    ['Lion Link Grand', 22000], ['Lion Link Major', 2500], ['Lion Link Minor', 310], ['Lion Link Mini', 41]]);
});

test('Mehrstufige Seite: Stufe und Betrag in einer Zeile', () => {
  const t = 'Bell Link\nGrand: 31.500,00 €\nMajor: 2.325,50 €\nMinor: 512,00 €';
  const r = P(t);
  assert.deepEqual(r.map(x => tierInfo(x.name)?.tier), ['grand', 'major', 'minor']);
  assert.deepEqual(r.map(x => x.amount), [31500, 2325.5, 512]);
});

test('Mehrstufige Seite: Schweizer Schreibweise und Mega/Bonus-Stufen', () => {
  const t = "Grand Casino Baden\nMystery Jackpot Anlage\nMega\nCHF 105'759.20\nMajor\nCHF 8'112.90\nBonus\nCHF 950.00";
  const r = genericParse(t, { country: 'CH', defaultCasino: 'ch-baden', defaultCurrency: 'CHF' });
  assert.deepEqual(r.map(x => [tierInfo(x.name)?.tierLabel, x.amount, x.currency]), [['Mega', 105759.2, 'CHF'], ['Major', 8112.9, 'CHF'], ['Bonus', 950, 'CHF']]);
});

test('Nicht veröffentlichte Stufen werden nicht erfunden', () => {
  const r = P('Magic Link\nGrand\n9.876,00 €\nMini\n15,00 €');
  assert.deepEqual(rows(r), [['Magic Link Grand', 9876], ['Magic Link Mini', 15]]);
  assert.ok(!r.some(x => /Major|Minor/.test(x.name)));
});

test('Kleine Stände: mit Stufenname ab 5 €, darunter nicht; ohne Stufe erst ab 50 €', () => {
  const r = P('Lion Link\nMinor\n85,00 €\nMini\n12,50 €\nWild Link\nMini\n4,00 €\nKleinpreis\n20,00 €');
  assert.deepEqual(rows(r), [['Lion Link Minor', 85], ['Lion Link Mini', 12.5]]);
});

test('Gewinnliste auf der Seite wird erkannt (Datum vorne, Automatennummer hinten)', async () => {
  const { winRow } = await import('../../collectors/parse.mjs');
  assert.deepEqual(winRow('11.03.2007 Swiss Jackpot The Money 258'), { date: '2007-03-11', game: 'Swiss Jackpot The Money', machine: '258' });
  assert.equal(winRow('24.11.26 Pop up Jackpot Magie Spielbank 44 486').date, '2026-11-24');
  assert.equal(winRow('Swiss Jackpot'), null);
});
test('Keine Live-Stände aus Adresse, Telefonnummer oder Linktext', () => {
  const t = 'Bell Link 2\n12\'315\nGrand Casino Lucerne AG\nHaldenstrasse 6\nCH-6006 Lucerne\n+41 41 418 56 56\nMehr Infos zu\n98.707 €';
  const r = genericParse(t, { country: 'CH', defaultCasino: 'ch-luzern', defaultCurrency: 'CHF' });
  assert.ok(!r.some(x => /CH-6006|Mehr Infos|^\+/.test(x.name)), JSON.stringify(r));
  assert.ok(!r.some(x => x.amount === 41418));
});
test('Datum am Namensende wird entfernt (keine Duplikate)', async () => {
  const { cleanName } = await import('../../collectors/parse.mjs');
  assert.equal(cleanName('88 Fortunes 30. November 2026', 'by-lindau'), '88 Fortunes');
  assert.equal(cleanName('Mystery 30.11.2026', 'by-lindau'), 'Mystery');
});
test('Keine Jackpots aus Bedienelementen und Werbezahlen', () => {
  const r = genericParse('25\nYEARS EXPERIENCE\n306\nEnglish\n404\nMehr\n105 CHF\nLion Link\nMini\n12,50 €', { country: 'CZ', defaultCasino: 'cz-palasinomikulov', defaultCurrency: 'EUR' });
  assert.deepEqual(r.map(x => x.name), ['Lion Link Mini']);
});
