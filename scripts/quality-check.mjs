// Qualitätsprüfung der Daten in public/data (Abschnitt 26). Exit-Code 1 bei Fehlern.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const D = new URL('../public/data/', import.meta.url);
const errs = [], warns = [];
const load = n => { try { return JSON.parse(readFileSync(new URL(n, D), 'utf8')); } catch (e) { errs.push(`${n}: ungültiges JSON (${e.message})`); return null; } };
for (const n of readdirSync(D).filter(n => n.endsWith('.json'))) load(n);
const casinos = load('casinos.json') || [], networks = load('networks.json') || [], live = load('live.json') || { jackpots: [] }, payouts = load('payouts.json') || [];
const ids = new Set();
for (const c of casinos) { if (ids.has(c.id)) errs.push(`Doppelte Casino-ID ${c.id}`); ids.add(c.id); if (c.lat != null && (Math.abs(c.lat) > 90 || Math.abs(c.lon) > 180)) errs.push(`Koordinaten ungültig: ${c.id}`); }
for (const n of networks) { if (ids.has(n.id)) errs.push(`ID-Konflikt Netzwerk ${n.id}`); ids.add(n.id); for (const c of n.casinoIds || []) if (!casinos.some(x => x.id === c)) warns.push(`Netzwerk ${n.id}: Casino ${c} unbekannt`); }
const jids = new Set();
for (const j of live.jackpots) {
  if (jids.has(j.jackpotId)) errs.push(`Doppelter Jackpot ${j.jackpotId} (Netzwerk doppelt gezählt?)`); jids.add(j.jackpotId);
  if (!Number.isInteger(j.amountMinor) || j.amountMinor <= 0) errs.push(`Betrag ungültig: ${j.jackpotId}`);
  if (!ids.has(j.casinoId || j.networkId)) errs.push(`Unbekannter Besitzer: ${j.jackpotId}`);
  if (j.networkId && j.casinoId) errs.push(`Netzwerk-Jackpot mit Casino-ID: ${j.jackpotId}`);
}
for (const p of payouts) if (!Number.isInteger(p.amountMinor) || !p.date || !p.source) errs.push(`Auszahlung unvollständig: ${p.payoutId}`);
if (existsSync(new URL('history/', D))) for (const n of readdirSync(new URL('history/', D)).filter(n => n.endsWith('.jsonl'))) {
  readFileSync(new URL('history/' + n, D), 'utf8').split('\n').filter(Boolean).forEach((l, i) => { try { JSON.parse(l); } catch { errs.push(`${n} Zeile ${i + 1}: ungültig`); } });
}
warns.forEach(w => console.log('Warnung:', w));
errs.forEach(e => console.log('Fehler:', e));
console.log(`${casinos.length} Casinos, ${networks.length} Netzwerke, ${live.jackpots.length} Jackpots, ${payouts.length} Auszahlungen. ${errs.length} Fehler, ${warns.length} Warnungen.`);
process.exit(errs.length ? 1 : 0);
