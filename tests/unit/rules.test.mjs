import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, classifyDrop, quantile, describe, percentilePosition, qualityScore, qualityLabel, haversineKm, sumsByCurrency } from '../../collectors/rules.mjs';

const ids = new Set(['ch-baden', 'net-swiss-jackpot']);
const obs = (m, extra = {}) => ({ amountMinor: m, currency: 'CHF', casinoId: 'ch-baden', fetchedAt: '2026-11-29T10:00:00Z', rawValue: String(m / 100), ...extra });

test('Validierung: gültiger Wert', () => assert.equal(validate(obs(140444812), null, ids), null));
test('Validierung: 0 und negativ gehen in Quarantäne', () => { assert.match(validate(obs(0), null, ids), /null oder negativ/); assert.match(validate(obs(-5), null, ids), /negativ/); });
test('Validierung: kein ganzzahliger Cent-Betrag', () => assert.match(validate(obs(12.5), null, ids), /ganze Zahl/));
test('Validierung: unbekannte Währung', () => assert.match(validate(obs(1000, { currency: 'XXX' }), null, ids), /Währung/));
test('Validierung: unbekannte Casino-ID', () => assert.match(validate(obs(1000, { casinoId: 'xx' }), null, ids), /unbekannt/));
test('Validierung: Jahreszahl', () => assert.match(validate(obs(202600, { rawValue: '2026' }), null, ids), /Jahreszahl/));
test('Validierung: Währungswechsel', () => assert.match(validate(obs(1000), { amountMinor: 1000, currency: 'EUR' }, ids), /Währung gewechselt/));
test('Validierung: Faktor 100 (Cent/Euro)', () => assert.match(validate(obs(100000), { amountMinor: 1000, currency: 'CHF' }, ids), /Faktor 100/));
test('Validierung: Sprung > 50-fach', () => assert.match(validate(obs(60000), { amountMinor: 1000, currency: 'CHF' }, ids), /50-Fache/));

const p = (m, t) => ({ amountMinor: m, fetchedAt: t });
test('Reset: kein Ereignis bei Anstieg oder < 5 %', () => {
  assert.equal(classifyDrop(p(100000, '2026-11-29T10:00:00Z'), p(110000, '2026-11-29T10:05:00Z')), null);
  assert.equal(classifyDrop(p(100000, '2026-11-29T10:00:00Z'), p(97000, '2026-11-29T10:05:00Z')), null);
});
test('Reset: kleiner Rückgang = Datenkorrektur', () => assert.equal(classifyDrop(p(100000, '2026-11-29T10:00:00Z'), p(85000, '2026-11-29T10:05:00Z')).type, 'Datenkorrektur oder unklarer Rückgang'));
test('Reset: wahrscheinliches Reset, unbestätigt, letzter Stand nur Schätzwert', () => {
  const e = classifyDrop(p(5000000, '2026-11-29T10:00:00Z'), p(1000000, '2026-11-29T10:05:00Z'), { expectedIntervalMin: 5 });
  assert.equal(e.type, 'Wahrscheinliches Reset-Ereignis'); assert.equal(e.confirmed, false);
  assert.equal(e.lastBefore.amountMinor, 5000000); assert.equal(e.firstAfter.amountMinor, 1000000);
});
test('Reset: unter Startbetrag', () => assert.match(classifyDrop(p(5000000, '2026-11-29T10:00:00Z'), p(1000000, '2026-11-29T10:05:00Z'), { floorMinor: 3000000 }).type, /unter Startbetrag/));
test('Reset: lange Abruflücke', () => assert.match(classifyDrop(p(5000000, '2026-11-20T10:00:00Z'), p(1000000, '2026-11-29T10:05:00Z'), { expectedIntervalMin: 5 }).type, /Abruflücke/));

test('Statistik: Quantil, Median, Standardabweichung', () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(quantile(v, 0.5), 5.5); assert.equal(quantile([], 0.5), null);
  const d = describe(v);
  assert.equal(d.n, 10); assert.equal(d.mean, 5.5); assert.equal(d.median, 5.5); assert.equal(d.min, 1); assert.equal(d.max, 10);
  assert.ok(Math.abs(d.sd - 3.0277) < 1e-3); assert.ok(Math.abs(d.variance - 9.1667) < 1e-3);
  assert.equal(d.iqr, d.p75 - d.p25);
  assert.equal(describe([5]).sd, null);
});
test('Historischer Vergleich: Perzentilposition', () => {
  assert.equal(percentilePosition([10, 20, 30, 40], 35), 0.75);
  assert.equal(percentilePosition([], 5), null);
});
test('Datenqualität: Gewichtung und Stufen', () => {
  const q = qualityScore({ ageMin: 5, priority: 3, observations: 100, successRate: 1, confirmedPayouts: 10, validOk: true });
  assert.equal(q.score, 100); assert.equal(q.label, 'Sehr gute Datenqualität');
  assert.equal(q.parts.reduce((a, x) => a + x.weight, 0).toFixed(2), '1.00');
  assert.equal(qualityLabel(72), 'Gute Datenqualität'); assert.equal(qualityLabel(0), 'Nicht auswertbar');
});
test('Entfernung: Haversine München–Salzburg ca. 117 km', () => {
  const d = haversineKm({ lat: 48.137, lon: 11.575 }, { lat: 47.809, lon: 13.055 });
  assert.ok(d > 110 && d < 120, d);
});
test('Summen: Netzwerk einmal, Startwerte nicht, Währungen getrennt', () => {
  const s = sumsByCurrency([
    { jackpotId: 'a', currency: 'CHF', amountMinor: 100 }, { jackpotId: 'a', currency: 'CHF', amountMinor: 100 },
    { jackpotId: 'b', currency: 'EUR', amountMinor: 50 }, { jackpotId: 'c', currency: 'EUR', amountMinor: 999, floor: true }]);
  assert.deepEqual(s, { CHF: 100, EUR: 50 });
});
