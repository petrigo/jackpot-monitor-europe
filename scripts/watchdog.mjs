// Wächter: prüft, ob der Abruf läuft und die Daten plausibel sind. Gibt Markdown aus und
// beendet sich mit Code 1, wenn ein Problem besteht (der Workflow öffnet dann eine Störungsmeldung).
import { readFileSync } from 'node:fs';
import { isNoise } from '../collectors/parse.mjs';
const D = new URL('../public/data/', import.meta.url);
const j = n => JSON.parse(readFileSync(new URL(n, D), 'utf8'));
const health = j('health.json'), live = j('live.json'), sources = JSON.parse(readFileSync(new URL('../collectors/config/sources.json', import.meta.url), 'utf8'));
const now = Date.now(), min = t => Math.round((now - Date.parse(t)) / 60000);
const problems = [], notes = [];
const lastRun = health.lastRunAt ? min(health.lastRunAt) : null;
if (lastRun == null || lastRun > 20) problems.push(`Letzter Abruf vor ${lastRun ?? '?'} Minuten (erwartet: alle 5 Minuten).`);
for (const s of sources.filter(s => s.enabled && s.method !== 'manual' && s.intervalMin < 1440)) {
  const h = health.sources?.[s.id] || {};
  if ((h.consecutiveErrors || 0) >= 6) problems.push(`Quelle ${s.label}: ${h.consecutiveErrors} Fehler in Folge (${h.lastError || 'ohne Meldung'}).`);
  else if (h.lastSuccessAt && min(h.lastSuccessAt) > Math.max(60, s.intervalMin * 6)) problems.push(`Quelle ${s.label}: seit ${min(h.lastSuccessAt)} Minuten kein erfolgreicher Abruf.`);
  if (h.structureWarning) notes.push(`Quelle ${s.label}: ${h.structureWarning}`);
}
const junk = live.jackpots.filter(x => isNoise(x.name) || /^\d+$/.test(x.name.trim()) || x.name.trim().length < 3);
if (junk.length) problems.push(`Unplausible Jackpotnamen: ${junk.map(x => `„${x.name}“`).join(', ')}.`);
const stale = live.jackpots.filter(x => x.stale);
if (stale.length) notes.push(`${stale.length} Stände sind veraltet gekennzeichnet (werden nach 48 Std. ohne Bestätigung entfernt).`);
const tiers = live.jackpots.filter(x => !x.stale && x.tier && x.tier !== 'grand').length;
console.log(`## Wächter ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n`);
console.log(`Live-Stände: ${live.jackpots.length} (aktuell ${live.jackpots.length - stale.length}, davon ${tiers} kleinere Stufen). Letzter Abruf vor ${lastRun} Min.\n`);
console.log(problems.length ? '### Probleme\n' + problems.map(p => '- ' + p).join('\n') : 'Keine Probleme.');
if (notes.length) console.log('\n### Hinweise\n' + notes.map(p => '- ' + p).join('\n'));
process.exit(problems.length ? 1 : 0);
