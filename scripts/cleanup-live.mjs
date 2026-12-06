// Einmalige/gelegentliche Bereinigung von public/data/live.json nach Parser-Verbesserungen:
// - Gewinnlisten-Zeilen (Datum vorne) -> payouts.json statt Live-Stand
// - Adress- und Linktext-Namen („20354 Hamburg“, „Mehr Infos zu …“) entfernen
// - Datum am Namensende entfernen, Duplikate zusammenführen (neuester Abruf gewinnt), Stufe neu bestimmen
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanName, winRow, isNoise, tierInfo, normKey, toMinor } from '../collectors/parse.mjs';
const D = new URL('../public/data/', import.meta.url);
const rd = n => JSON.parse(readFileSync(new URL(n, D), 'utf8')), wr = (n, o, i = 1) => writeFileSync(new URL(n, D), JSON.stringify(o, null, i) + '\n');
const live = rd('live.json'), payouts = rd('payouts.json'), series = rd('history/series.json');
const out = new Map(); let toPay = 0, junk = 0, merged = 0;
for (const j of live.jackpots) {
  const owner = j.casinoId || j.networkId;
  const w = winRow(j.name);
  if (w) {
    const payoutId = `po-${owner}-${w.date}-${w.machine || 'x'}-${j.amountMinor}`;
    if (!payouts.some(p => p.payoutId === payoutId)) { const ti = tierInfo(w.game);
      payouts.push({ payoutId, jackpotId: null, casinoId: j.casinoId, networkId: j.networkId, name: w.game, tier: ti?.tier ?? null, tierLabel: ti?.tierLabel ?? null, machine: w.machine,
        amountMinor: j.amountMinor, currency: j.currency, date: w.date, time: null, source: j.sourceId, sourceUrl: j.sourceUrl ?? null, status: 'veröffentlicht vom Betreiber', kind: 'Jackpot-Gewinn laut Gewinnliste', addedAt: j.fetchedAt }); }
    delete series[j.jackpotId]; toPay++; continue;
  }
  if (isNoise(j.name) || (!['EUR','CHF'].includes(j.currency) ? false : j.amountMinor < 100000 && !j.tier && !/jackpot|pot\b/i.test(j.name) && /^\d+(\.\d+)?$/.test(String(j.rawValue)) && false)) { delete series[j.jackpotId]; junk++; continue; }
  if (j.networkId && /^jackpot$/i.test(j.name.trim())) j.name = rd('networks.json').find(n => n.id === j.networkId)?.name || j.name;
  const name = cleanName(j.name, owner), id = 'jp-' + owner + '-' + (normKey(name) || 'haupt'), ti = tierInfo(name);
  const n = { ...j, jackpotId: id, name, tier: ti?.tier ?? null, tierLabel: ti?.tierLabel ?? null, system: ti?.system ?? name };
  if (id !== j.jackpotId && series[j.jackpotId]) { series[id] = [...(series[id] || []), ...series[j.jackpotId]].sort((a, b) => a[0] < b[0] ? -1 : 1); delete series[j.jackpotId]; }
  const old = out.get(id);
  if (old) { merged++; if (old.fetchedAt >= n.fetchedAt) continue; }
  out.set(id, n);
}
live.jackpots = [...out.values()];
wr('live.json', live); wr('payouts.json', payouts); wr('history/series.json', series, 0);
console.log(`${toPay} Gewinnlisten-Zeilen zu Auszahlungen, ${junk} Fehlnamen entfernt, ${merged} Duplikate zusammengeführt, ${live.jackpots.length} Live-Stände.`);
