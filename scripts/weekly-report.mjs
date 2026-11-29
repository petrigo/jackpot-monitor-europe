// Wochenbericht als Markdown: Repo-Größe der Daten, Quellenstatus, Quarantäne, neue Ereignisse.
import { readFileSync, readdirSync, statSync } from 'node:fs';
const D = new URL('../public/data/', import.meta.url);
const j = n => { try { return JSON.parse(readFileSync(new URL(n, D), 'utf8')); } catch { return null; } };
const size = dir => readdirSync(dir, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(new URL(e.name + '/', dir)) : statSync(new URL(e.name, dir)).size), 0);
const sources = j('sources.json') || [], q = j('quarantine.json') || [], ev = j('events.json') || [], pay = j('payouts.json') || [];
const week = Date.now() - 7 * 864e5, recent = a => a.filter(x => Date.parse(x.at || x.addedAt || x.latest || x.date) > week);
console.log(`# Jackpot Monitor Europe – Wochenbericht\n\nDatenordner: ${(size(D) / 1048576).toFixed(1)} MB\n`);
console.log(`Neue Reset-Ereignisse (vermutet): ${recent(ev).length} · Neue veröffentlichte Auszahlungen: ${recent(pay).length} · Werte in Quarantäne: ${q.length}\n`);
console.log('| Quelle | Status | Letzter Erfolg | Fehler in Folge |\n|---|---|---|---|');
for (const s of sources) console.log(`| ${s.label || s.id} | ${s.status || 'unbekannt'} | ${s.lastSuccessAt || '–'} | ${s.consecutiveErrors ?? 0} |`);
