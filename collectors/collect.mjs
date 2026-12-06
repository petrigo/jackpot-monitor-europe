// Jackpot Monitor Europe – Datenabruf.
// Läuft per GitHub Actions (geplant alle 5 Minuten). Jede Quelle hat ihr eigenes Intervall;
// fällige Quellen werden abgerufen, validiert, archiviert und auf Resets geprüft.
// Eine fehlerhafte Quelle blockiert nie die anderen. Ungültige Werte gehen in die Quarantäne.
import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { genericParse, winRow, tierInfo, parseWins, normKey, toMinor, casinos, networks } from './parse.mjs';
import { validate, classifyDrop, qualityScore } from './rules.mjs';

const D = new URL('../public/data/', import.meta.url);
const f = name => new URL(name, D);
const read = (name, dflt) => existsSync(f(name)) ? JSON.parse(readFileSync(f(name), 'utf8')) : dflt;
const write = (name, obj) => writeFileSync(f(name), JSON.stringify(obj, null, name.endsWith('series.json') ? 0 : 1) + '\n');

const sources = JSON.parse(readFileSync(new URL('./config/sources.json', import.meta.url), 'utf8'));
const now = new Date().toISOString();
const month = now.slice(0, 7);
const only = process.argv.slice(2).find(a => !a.startsWith('--'));
const force = process.argv.includes('--force') || !!only;
const UA = 'Mozilla/5.0 (compatible; JackpotMonitorEurope/1.0; Informationsdienst, ein Abruf je Intervall, beachtet robots.txt)';

const live = read('live.json', { jackpots: [] });
const health = read('health.json', { sources: {} });
const events = read('events.json', []);
const quarantine = read('quarantine.json', []);
const series = read('history/series.json', {});
const payouts = read('payouts.json', []);
mkdirSync(f('history/'), { recursive: true });

const ownerIds = new Set([...casinos.map(c => c.id), ...networks.map(n => n.id)]);
const prevById = new Map(live.jackpots.map(j => [j.jackpotId, j]));
const floors = Object.fromEntries(networks.filter(n => n.floorMinor).map(n => [n.id, n.floorMinor]));

async function robotsAllows(url) {
  try {
    const u = new URL(url);
    const r = await fetch(u.origin + '/robots.txt', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return true;
    let applies = false; const dis = [];
    for (const raw of (await r.text()).split('\n')) {
      const line = raw.split('#')[0].trim(); const i = line.indexOf(':'); if (i < 0) continue;
      const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
      if (k === 'user-agent') applies = v === '*' || /jackpotmonitor/i.test(v);
      else if (applies && k === 'disallow' && v) dis.push(v);
    }
    return !dis.some(p => u.pathname.startsWith(p));
  } catch { return true; }
}

function isDue(src, h) {
  if (!src.enabled || src.method === 'manual') return false;
  if (force) return !only || src.id === only;
  if (!h?.nextDueAt) return true;
  return Date.parse(h.nextDueAt) <= Date.now() + 60_000; // 1 Min. Toleranz für verspätete Läufe
}

let browser = null;
// Kacheln, bei denen der Anlagenname nur als Bild existiert (z. B. Palasino: /_jackpot/cloverlink_extreme.webp).
// Für jedes Bild wird der kleinste umgebende Block mit genau einem Betrag gesucht; daraus entsteht
// „Cloverlink Extreme Grand“ + Betrag. Beträge ohne Bild (Hauptjackpot) kommen als „Jackpot“ dazu.
function tileText(pattern) {
  const AMT = /(€\s*[\d.,]+\d|[\d.,]+\d\s*(€|EUR|CHF|Kč))/g;
  const out = [], used = new Set();
  for (const img of document.querySelectorAll('img')) {
    const srcAttr = img.currentSrc || img.src || ''; if (!srcAttr.includes(pattern)) continue;
    let el = img.parentElement, txt = '';
    while (el && el !== document.body) { txt = el.innerText || ''; const n = (txt.match(AMT) || []).length; if (n === 1) break; if (n > 1) { txt = ''; break; } el = el.parentElement; }
    const amt = (txt.match(AMT) || [])[0]; if (!amt) continue;
    const base = decodeURIComponent(srcAttr.split('/').pop().split('?')[0]).replace(/\.[a-z]+$/i, '').replace(/[_-]+/g, ' ').replace(/\bmagig\b/i, 'magic').replace(/\b\w/g, c => c.toUpperCase());
    const tier = (txt.match(/\b(GRAND|MEGA|MAJOR|MINOR|MINI|MAXI|MIDI|SUPER|BONUS|MYSTERY)\b/i) || [])[1] || '';
    out.push(`${base}${tier ? ' ' + tier[0] + tier.slice(1).toLowerCase() : ''}`, amt); used.add(amt.replace(/\s/g, ''));
  }
  const num = a => a.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.');
  const usedNum = new Set([...used].map(num));
  const rest = ((document.body?.innerText || '').match(AMT) || []).filter(a => !usedNum.has(num(a)));
  if (rest.length) out.unshift('Jackpot', rest[0]);
  return out.join('\n');
}
async function getText(src) {
  if (!browser) browser = import('playwright').then(({ chromium }) => chromium.launch());
  const b = await browser;
  const ctx = await b.newContext({ userAgent: UA, locale: 'de-DE' });
  const page = await ctx.newPage();
  const net = [];
  if (process.env.DEBUG) page.on('response', async r => { const ct = r.headers()['content-type'] || ''; if (/json|graphql/i.test(ct) || /jackpot/i.test(r.url())) { try { net.push(`${r.status()} ${r.request().method()} ${r.url()}\n${(await r.text()).slice(0, 1500)}\n`); } catch {} } });
  try {
    await page.goto(src.url, { waitUntil: 'networkidle', timeout: src.timeoutMs || 45000 }).catch(() => {});
    await page.waitForTimeout(src.waitMs || 2000);
    // Nachgeladene Bereiche (z. B. „Jackpots in unseren Spielbanken“) erscheinen oft erst beim Scrollen.
    for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 900); await page.waitForTimeout(400); }
    // Optional: Reiter/Schaltflächen anklicken, deren Text in src.clickTexts steht.
    for (const t of src.clickTexts || []) { const el = page.getByText(t, { exact: false }); const n = Math.min(await el.count().catch(() => 0), 20); for (let i = 0; i < n; i++) { await el.nth(i).click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(600); } }
    await page.waitForTimeout(1500);
    if (process.env.DEBUG) writeFileSync(`debug-${src.id}.html`, (await page.content()).slice(0, 400000));
    if (process.env.DEBUG) writeFileSync(`debug-${src.id}.net.txt`, net.join('\n'));
    if (src.tileImages) return await page.evaluate(tileText, src.tileImages);
    return await page.evaluate(() => document.body?.innerText || '');
  } finally { await ctx.close(); }
}

const fetchLog = [];
const fresh = new Map(); // jackpotId -> Beobachtung
async function runSource(src) {
  const h = health.sources[src.id] ||= { attempts: 0, successes: 0, errors: 0, consecutiveErrors: 0, avgMs: null };
  h.status = src.method === 'manual' ? 'Manuelle Datenquelle' : h.status || 'Noch nicht geprüft';
  if (!isDue(src, h)) return;
  const t0 = Date.now();
  h.attempts++; h.lastFetchAt = now;
  try {
    if (!(await robotsAllows(src.url))) { h.status = 'Automatisierter Abruf nicht gestattet'; throw new Error('robots.txt verbietet den Abruf'); }
    const text = await getText(src);
    if (process.env.DEBUG) writeFileSync(`debug-${src.id}.txt`, text);
    if (src.adapter === 'lastwin-v1') {
      // Seite ohne Live-Stand, aber mit „dernier jackpot remporté : 1,8 millions d'euros le 05/11/2026“.
      // Wird als veröffentlichte Auszahlung übernommen (Betrag vom Betreiber gerundet), nie als Live-Stand.
      const m = /dernier jackpot remport[ée]\s*:?\s*([\d.,\s]+)\s*(millions?|M)?\s*(?:d'euros|€|euros?)[^\d]{0,10}(\d{2})\/(\d{2})\/(\d{4})/i.exec(text);
      if (!m) { h.status = 'Schnittstelle geändert'; throw new Error('Kein letzter Gewinn erkannt'); }
      const amount = parseFloat(m[1].replace(/\s/g, '').replace(',', '.')) * (m[2] ? 1e6 : 1);
      const date = `${m[5]}-${m[4]}-${m[3]}`, payoutId = `po-${src.defaultOwner}-${date}`;
      let added = 0;
      if (!payouts.some(p => p.payoutId === payoutId)) {
        payouts.push({ payoutId, jackpotId: null, casinoId: null, networkId: src.defaultOwner, name: src.label, tier: null, tierLabel: null,
          amountMinor: toMinor(amount), currency: 'EUR', date, time: null, source: src.label, sourceUrl: src.url, rawValue: m[0],
          status: 'veröffentlicht vom Betreiber (Betrag gerundet)', kind: 'Progressiver Netzwerk-Jackpot', addedAt: now });
        added = 1;
      }
      const ms = Date.now() - t0;
      h.successes++; h.consecutiveErrors = 0; h.lastSuccessAt = now; h.lastError = null; h.lastCount = added;
      h.avgMs = h.avgMs == null ? ms : Math.round(h.avgMs * 0.8 + ms * 0.2);
      h.status = 'Aktiv (nur letzter Gewinn, kein Live-Stand)'; h.nextDueAt = new Date(Date.now() + src.intervalMin * 60_000 - 30_000).toISOString();
      fetchLog.push({ t: now, src: src.id, ok: 1, n: added, ms });
      return;
    }
    if (src.adapter === 'wins-v1') {
      const wins = parseWins(text);
      if (!wins.length) { h.status = 'Schnittstelle geändert'; throw new Error('Keine Gewinne erkannt (Seitenstruktur geändert?)'); }
      let added = 0;
      for (const w of wins) {
        const payoutId = `po-${src.defaultOwner}-${w.date}-${w.time || 'x'}-${toMinor(w.amount)}`;
        if (payouts.some(p => p.payoutId === payoutId)) continue;
        payouts.push({ payoutId, jackpotId: null, casinoId: src.defaultOwner, networkId: null, name: w.game || 'Automatengewinn', tier: tierInfo(w.game)?.tier ?? null, tierLabel: tierInfo(w.game)?.tierLabel ?? null, machine: w.machine,
          amountMinor: toMinor(w.amount), currency: w.currency, date: w.date, time: w.time, source: src.label, sourceUrl: src.url,
          status: 'veröffentlicht vom Betreiber', kind: 'Automatengewinn (nicht zwingend progressiver Jackpot)', addedAt: now });
        added++;
      }
      const ms = Date.now() - t0;
      h.successes++; h.consecutiveErrors = 0; h.lastSuccessAt = now; h.lastError = null; h.lastCount = wins.length;
      if (added) h.lastChangeAt = now;
      h.avgMs = h.avgMs == null ? ms : Math.round(h.avgMs * 0.8 + ms * 0.2);
      h.status = 'Aktiv'; h.nextDueAt = new Date(Date.now() + src.intervalMin * 60_000 - 30_000).toISOString();
      fetchLog.push({ t: now, src: src.id, ok: 1, n: added, ms });
      return;
    }
    const rows = genericParse(text, { country: src.country, defaultCasino: src.defaultOwner, defaultCurrency: src.currency });
    if (!rows.length) { h.status = 'Schnittstelle geändert'; throw new Error('Keine Beträge erkannt (Seitenstruktur geändert oder Inhalte laden nicht)'); }
    // Struktur-Wächter: deutlich weniger Treffer als beim letzten Erfolg -> Hinweis
    h.structureWarning = h.lastCount && rows.length < h.lastCount * 0.5 ? `Nur ${rows.length} statt zuvor ${h.lastCount} Werte erkannt` : null;
    let accepted = 0, wins = 0;
    for (const r of rows) {
      const w = winRow(r.name);
      if (w) { // Gewinnliste auf derselben Seite -> Auszahlung, nie Live-Stand
        const payoutId = `po-${r.casinoId}-${w.date}-${w.machine || 'x'}-${toMinor(r.amount)}`;
        if (!payouts.some(p => p.payoutId === payoutId)) { const ti = tierInfo(w.game);
          payouts.push({ payoutId, jackpotId: null, casinoId: r.casinoId.startsWith('net-') ? null : r.casinoId, networkId: r.casinoId.startsWith('net-') ? r.casinoId : null, name: w.game, tier: ti?.tier ?? null, tierLabel: ti?.tierLabel ?? null, machine: w.machine,
            amountMinor: toMinor(r.amount), currency: r.currency, date: w.date, time: null, source: src.label, sourceUrl: src.url, status: 'veröffentlicht vom Betreiber', kind: 'Jackpot-Gewinn laut Gewinnliste', addedAt: now }); wins++; }
        continue;
      }
      const isNet = r.casinoId.startsWith('net-');
      // „JACKPOT“ als einziger Name bei einem Netzwerk = der Netzwerk-Jackpot selbst (sonst Duplikat zu „Bayern Jackpot“)
      if (isNet && /^jackpot$/i.test(r.name.trim())) r.name = networks.find(n => n.id === r.casinoId)?.name || r.name;
      const jackpotId = 'jp-' + r.casinoId + '-' + (normKey(r.name) || 'haupt');
      const ti = tierInfo(r.name);
      const obs = { jackpotId, name: r.name, tier: ti?.tier ?? null, tierLabel: ti?.tierLabel ?? null, system: ti?.system ?? r.name, sourceUrl: src.url, casinoId: isNet ? null : r.casinoId, networkId: isNet ? r.casinoId : null,
        currency: r.currency, amountMinor: toMinor(r.amount), rawValue: String(r.amount), sourceId: src.id, priority: src.priority,
        fetchedAt: now, sourceUpdatedAt: r.asOf || null };
      const prev = prevById.get(jackpotId);
      const reason = validate(obs, prev, ownerIds);
      if (reason) { quarantine.push({ at: now, reason, obs }); continue; }
      const old = fresh.get(jackpotId);
      if (old && old.priority >= obs.priority) continue; // Dublette: höhere Priorität gewinnt
      fresh.set(jackpotId, obs); accepted++;
    }
    const ms = Date.now() - t0;
    h.successes++; h.consecutiveErrors = 0; h.lastSuccessAt = now; h.lastError = null; h.lastCount = accepted;
    h.avgMs = h.avgMs == null ? ms : Math.round(h.avgMs * 0.8 + ms * 0.2);
    h.status = src.adapter === 'text-v1' && src.waitMs > 5000 ? 'Dynamisch per JavaScript' : 'Aktiv';
    h.nextDueAt = new Date(Date.now() + src.intervalMin * 60_000 - 30_000).toISOString();
    fetchLog.push({ t: now, src: src.id, ok: 1, n: accepted, ms });
  } catch (e) {
    const ms = Date.now() - t0;
    h.errors++; h.consecutiveErrors++; h.lastError = String(e.message || e).slice(0, 200); h.lastErrorAt = now;
    if (!/robots|Schnittstelle/.test(h.status)) h.status = h.consecutiveErrors >= 3 ? 'Zeitweise nicht erreichbar' : 'Eingeschränkt verfügbar';
    // Exponentielles Backoff, höchstens 24 Std.
    const back = Math.min(24 * 60, (src.intervalMin || 60) * 2 ** Math.min(6, h.consecutiveErrors));
    h.nextDueAt = new Date(Date.now() + back * 60_000).toISOString();
    fetchLog.push({ t: now, src: src.id, ok: 0, ms, err: h.lastError });
  }
}
// Quellen parallel abrufen (je Seite weiterhin ein Abruf je Intervall), damit ein Durchlauf in 5 Minuten passt.
const queue = [...sources];
await Promise.all(Array.from({ length: Number(process.env.JME_PARALLEL || 4) }, async () => { while (queue.length) await runSource(queue.shift()); }));
if (browser) await (await browser).close();

// ---------- Zusammenführen: alte Werte bleiben, wenn die Quelle diesmal nicht geliefert hat ----------
const merged = new Map(live.jackpots.map(j => [j.jackpotId, j]));
const obsLines = [];
for (const [id, o] of fresh) {
  const p = merged.get(id);
  if (p && p.sourceId !== o.sourceId && p.priority > o.priority && Date.now() - Date.parse(p.fetchedAt) < 7 * 864e5) continue;
  const changed = !p || p.amountMinor !== o.amountMinor;
  const ev = p ? classifyDrop(p, o, { floorMinor: floors[o.networkId] || null, expectedIntervalMin: sources.find(s => s.id === o.sourceId)?.intervalMin || 60 }) : null;
  if (ev) events.push({ eventId: `ev-${id}-${Date.parse(now)}`, jackpotId: id, label: 'vermuteter Reset', tier: o.tier ?? null, tierLabel: o.tierLabel ?? null, system: o.system ?? o.name, casinoId: o.casinoId, networkId: o.networkId, sourceId: o.sourceId, sourceUrl: o.sourceUrl ?? null, currency: o.currency, ...ev });
  merged.set(id, { ...o, prevAmountMinor: changed && p ? p.amountMinor : (p?.prevAmountMinor ?? null),
    lastChangedAt: changed ? now : (p?.lastChangedAt || null), firstSeenAt: p?.firstSeenAt || now, validationStatus: 'gültig',
    confidenceLevel: o.priority >= 3 ? 'hoch' : 'mittel', stale: false });
  if (changed) { const st = health.sources[o.sourceId]; if (st) st.lastChangeAt = now; }
  if (changed) obsLines.push(JSON.stringify({ id: `ob-${id}-${Date.parse(now)}`, jid: id, src: o.sourceId, m: o.amountMinor, cur: o.currency, t: now, su: o.sourceUpdatedAt }));
  const s = series[id] ||= [];
  if (changed) { s.push([now, o.amountMinor]); if (s.length > 2000) s.splice(0, s.length - 2000); }
}
// Veraltet: Der Stand selbst wurde seit mehr als 3 Intervallen (+1 Std.) nicht mehr bestätigt,
// egal ob die Quelle ausfällt oder den Jackpot nicht mehr zeigt.
// Entfernt aus live.json: seit 48 Std. nicht mehr bestätigt, obwohl die Quelle seither erfolgreich lief
// (Jackpot steht nicht mehr auf der Seite). Verlauf und Archiv bleiben erhalten.
for (const [id, j] of merged) {
  const src = sources.find(s => s.id === j.sourceId);
  const lastOk = health.sources[j.sourceId]?.lastSuccessAt;
  const age = Date.now() - Date.parse(j.fetchedAt);
  j.stale = !!(src?.intervalMin && age > src.intervalMin * 3 * 60_000 + 3600_000);
  if (j.stale && age > 48 * 3600_000 && lastOk && Date.parse(lastOk) > Date.parse(j.fetchedAt)) merged.delete(id);
}

// ---------- Statistik-Vorberechnung und Datenqualität ----------
const statistics = {};
for (const j of merged.values()) {
  const h = health.sources[j.sourceId] || {};
  const ageRef = j.sourceUpdatedAt ? Date.parse(j.sourceUpdatedAt) : Date.parse(j.fetchedAt);
  statistics[j.jackpotId] = {
    observations: (series[j.jackpotId] || []).length,
    resetEvents: events.filter(e => e.jackpotId === j.jackpotId).length,
    confirmedPayouts: payouts.filter(p => p.jackpotId === j.jackpotId).length,
    quality: qualityScore({ ageMin: (Date.now() - ageRef) / 60000, priority: j.priority, observations: (series[j.jackpotId] || []).length,
      successRate: h.attempts ? h.successes / h.attempts : null, confirmedPayouts: payouts.filter(p => p.jackpotId === j.jackpotId).length, validOk: true })
  };
}

// ---------- Schreiben (erst nach erfolgreicher Validierung) ----------
const jackpots = [...merged.values()].sort((a, b) => b.amountMinor - a.amountMinor);
write('live.json', { generatedAt: now, jackpots });
write('events.json', events);
write('payouts.json', payouts);
write('quarantine.json', quarantine.slice(-500));
write('history/series.json', series);
write('statistics.json', { generatedAt: now, jackpots: statistics });
health.lastRunAt = now;
health.lastRunFetched = fetchLog.length;
write('health.json', health);
write('sources.json', sources.map(s => ({ ...s, ...(health.sources[s.id] || {}) })));
if (obsLines.length) appendFileSync(f(`history/observations-${month}.jsonl`), obsLines.join('\n') + '\n');
if (fetchLog.length) appendFileSync(f(`history/fetchlog-${month}.jsonl`), fetchLog.map(x => JSON.stringify(x)).join('\n') + '\n');

// Wechselkurse der EZB (einmal täglich), nur für gekennzeichnete Umrechnungen
const fx = read('fx.json', null);
if (!fx || fx.fetchedAt?.slice(0, 10) !== now.slice(0, 10)) {
  try {
    const xml = await (await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { signal: AbortSignal.timeout(15000) })).text();
    const date = /time=['"](\d{4}-\d\d-\d\d)/.exec(xml)?.[1];
    const rates = Object.fromEntries([...xml.matchAll(/currency=['"](\w{3})['"]\s+rate=['"]([\d.]+)/g)].map(m => [m[1], Number(m[2])]));
    if (date && rates.CHF) write('fx.json', { source: 'Europäische Zentralbank, Referenzkurse', url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html', date, fetchedAt: now, base: 'EUR', rates });
  } catch {}
}
console.log(fetchLog.map(l => `${l.ok ? 'OK ' : 'ERR'} ${l.src} ${l.n ?? ''} ${l.err || ''}`).join('\n') || 'Keine Quelle fällig.');
