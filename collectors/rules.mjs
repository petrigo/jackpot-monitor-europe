// Validierung, Reset-Klassifikation, Datenqualität und Statistik.
// Reine Funktionen ohne Dateizugriff, damit sie getestet werden können.

export const CURRENCIES = ['EUR', 'CHF', 'CZK', 'GBP', 'DKK', 'PLN', 'SEK', 'NOK', 'HUF', 'ISK'];

// ---------- 23. Validierung ----------
// Gibt null zurück, wenn der Wert gültig ist, sonst einen Grund für die Quarantäne.
export function validate(obs, prev, knownOwnerIds) {
  const m = obs.amountMinor;
  if (!Number.isInteger(m)) return 'Betrag ist keine ganze Zahl in Cent';
  if (m <= 0) return 'Betrag ist null oder negativ (Parserfehler wird nie als Stand übernommen)';
  if (m >= 1e11) return 'Betrag über 1 Mrd. unplausibel';
  if (!CURRENCIES.includes(obs.currency)) return `Unbekannte Währung ${obs.currency}`;
  if (!knownOwnerIds.has(obs.casinoId || obs.networkId)) return 'Casino- oder Netzwerk-ID unbekannt';
  if (!obs.fetchedAt || isNaN(Date.parse(obs.fetchedAt))) return 'Zeitstempel ungültig';
  const raw = String(obs.rawValue || '');
  if (/^(19|20)\d\d$/.test(raw.trim())) return 'Wert sieht aus wie eine Jahreszahl';
  if (prev) {
    if (prev.currency !== obs.currency) return `Währung gewechselt (${prev.currency} → ${obs.currency})`;
    const r = m / prev.amountMinor;
    if (Math.abs(r - 100) < 0.5 || Math.abs(r - 0.01) < 0.00005) return 'Faktor 100: mögliche Verwechslung von Cent und Euro';
    if (r > 50) return 'Sprung um mehr als das 50-Fache unplausibel';
  }
  return null;
}

// ---------- 8. Reset-Erkennung ----------
// prev/next: {amountMinor, fetchedAt}. floorMinor: bekannter Startbetrag oder null.
// Liefert null (kein Ereignis) oder ein Ereignis. Der letzte Stand ist NICHT der Auszahlungsbetrag.
export function classifyDrop(prev, next, { floorMinor = null, expectedIntervalMin = 60 } = {}) {
  if (!prev || !next || next.amountMinor >= prev.amountMinor) return null;
  const drop = 1 - next.amountMinor / prev.amountMinor;
  if (drop < 0.05) return null; // kleine Schwankung: Rundung oder Korrektur, kein Ereignis
  const gapMin = (Date.parse(next.fetchedAt) - Date.parse(prev.fetchedAt)) / 60000;
  let type;
  if (drop < 0.3) type = 'Datenkorrektur oder unklarer Rückgang';
  else if (floorMinor && next.amountMinor < floorMinor * 0.8) type = 'Unklarer Rückgang (unter Startbetrag)';
  else if (gapMin > Math.max(expectedIntervalMin * 6, 2 * 1440)) type = 'Unklarer Rückgang (lange Abruflücke)';
  else type = 'Wahrscheinliches Reset-Ereignis';
  return {
    type, confirmed: false,
    lastBefore: { amountMinor: prev.amountMinor, at: prev.fetchedAt },
    firstAfter: { amountMinor: next.amountMinor, at: next.fetchedAt },
    earliest: prev.fetchedAt, latest: next.fetchedAt, dropShare: Math.round(drop * 1000) / 1000
  };
}

// ---------- 14. Statistik ----------
export function quantile(arr, p) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
export function describe(values) {
  const n = values.length;
  if (!n) return { n: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : null;
  const q = p => quantile(values, p);
  return { n, mean, median: q(0.5), min: Math.min(...values), max: Math.max(...values), variance, sd: variance == null ? null : Math.sqrt(variance),
    p10: q(0.1), p25: q(0.25), p50: q(0.5), p75: q(0.75), p90: q(0.9), p95: q(0.95), iqr: q(0.75) - q(0.25) };
}
// Anteil historischer Werte, die unter dem aktuellen Stand liegen (empirische Verteilungsfunktion). Keine Wahrscheinlichkeit.
export function percentilePosition(values, current) {
  if (!values.length) return null;
  const below = values.filter(v => v < current).length, eq = values.filter(v => v === current).length;
  return (below + eq / 2) / values.length;
}
// Mindestanforderungen (docs/statistics-methodology.md)
export const MIN_N = { percentile: 5, histogram: 10, boxplot: 10, heatmap: 30 };

// ---------- 17. Datenqualität ----------
export function qualityScore({ ageMin, priority, observations, successRate, confirmedPayouts, validOk }) {
  const fresh = ageMin == null ? 0 : ageMin <= 60 ? 100 : ageMin <= 1440 ? 80 : ageMin <= 7 * 1440 ? 50 : ageMin <= 30 * 1440 ? 20 : 0;
  const source = priority >= 3 ? 100 : priority === 2 ? 70 : priority === 1 ? 60 : 40;
  const history = Math.min(100, (observations || 0) * 2);
  const stability = successRate == null ? 50 : Math.round(successRate * 100);
  const confirm = confirmedPayouts >= 10 ? 100 : confirmedPayouts > 0 ? 50 : 0;
  const plaus = validOk ? 100 : 0;
  const parts = [
    ['Aktualität', fresh, 0.35], ['Verlässlichkeit der Quelle', source, 0.2], ['Vollständigkeit der Historie', history, 0.15],
    ['Abrufstabilität', stability, 0.15], ['Bestätigungsgrad', confirm, 0.1], ['Plausibilität', plaus, 0.05]
  ];
  const score = Math.round(parts.reduce((a, [, v, w]) => a + v * w, 0));
  return { score, label: qualityLabel(score), parts: parts.map(([name, value, weight]) => ({ name, value, weight })) };
}
export function qualityLabel(s) {
  if (s == null) return 'Nicht auswertbar';
  return s >= 85 ? 'Sehr gute Datenqualität' : s >= 70 ? 'Gute Datenqualität' : s >= 50 ? 'Eingeschränkte Datenqualität' : s >= 30 ? 'Geringe Datenbasis' : s > 0 ? 'Unzureichende Daten' : 'Nicht auswertbar';
}

// Luftlinie in km
export function haversineKm(a, b) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Summen je Währung, Netzwerk-Jackpots nur einmal (jackpotId ist eindeutig, Netzwerke sind ein Eintrag)
export function sumsByCurrency(jackpots) {
  const seen = new Set(), out = {};
  for (const j of jackpots) {
    if (j.floor || seen.has(j.jackpotId)) continue;
    seen.add(j.jackpotId);
    out[j.currency] = (out[j.currency] || 0) + j.amountMinor;
  }
  return out;
}
