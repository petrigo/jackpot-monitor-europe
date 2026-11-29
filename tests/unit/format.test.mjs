// Prüft die Zahlen- und Datumsformate der Oberfläche (Abschnitt 23) direkt aus public/app.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
const part = src.slice(src.indexOf('// ---------- Formatierung'), src.indexOf('// ---------- Statistik'));
const ctx = { settings: { tz: 'Europe/Berlin' }, Intl, Date, Math };
vm.runInNewContext(part + '\n;globalThis.out={money,delta,pct,km,axis,date,dateTime}', ctx);
const f = ctx.out;
test('Geldbeträge', () => {
  assert.equal(f.money(123456789, 'EUR'), '1.234.567,89 €');
  assert.equal(f.money(1234500, 'CHF'), '12.345,00 CHF');
  assert.equal(f.money(null, 'EUR'), 'Nicht verfügbar');
});
test('Veränderungen mit Vorzeichen', () => { assert.equal(f.delta(125000, 'EUR'), '+1.250,00 €'); assert.equal(f.delta(-350000, 'EUR'), '−3.500,00 €'); });
test('Prozent und Entfernung', () => { assert.equal(f.pct(0.875), '87,5 %'); assert.equal(f.km(1000), '1.000 km'); });
test('Achsen', () => { assert.equal(f.axis(25000, 'EUR'), '25 Tsd. €'); assert.equal(f.axis(1200000, 'EUR'), '1,2 Mio. €'); });
test('Datum und Uhrzeit', () => { assert.equal(f.date('2026-11-29'), '29.11.2026'); assert.equal(f.dateTime('2026-11-29T09:58:00Z'), '29.11.2026, 10:58 Uhr'); });
