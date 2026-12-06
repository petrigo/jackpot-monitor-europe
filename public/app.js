/* Jackpot Monitor Europe – Frontend (statisch, ohne Build-Schritt).
   Daten kommen aus BASE (Standard: ./data/). Auf alltagsapps24 kann window.JME_DATA_BASE gesetzt werden. */
(() => {
'use strict';
const BASE = window.JME_DATA_BASE || 'data/';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => (typeof u === 'string' && /^https?:\/\//.test(u)) ? u : null;
const link = (u, t) => safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || 'Quelle')}</a>` : 'Nicht verfügbar';

// ---------- Einstellungen und Favoriten (nur lokal) ----------
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
const settings = Object.assign({ tz: 'Europe/Berlin', homeCasino: '', homeLat: null, homeLon: null, homeLabel: '', convert: false, view: 'table', range: 'all', countries: [], osm: true }, LS.get('jme-settings', {}));
const favs = new Set(LS.get('jme-favs', []));
const saveSettings = () => LS.set('jme-settings', settings);
const toggleFav = id => { favs.has(id) ? favs.delete(id) : favs.add(id); LS.set('jme-favs', [...favs]); };
const F = Object.assign({ q: '', country: '', city: '', operator: '', casino: '', system: '', tiers: [], kind: '', currency: '', status: '', min: '', max: '', hist: '', radius: '', sort: 'amount-desc' }, LS.get('jme-filter', {}));
if (!Array.isArray(F.tiers)) F.tiers = []; delete F.tier;
const saveF = () => LS.set('jme-filter', F);

// ---------- Formatierung (Abschnitt 23) ----------
const SYM = { EUR: '€' };
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money = (minor, cur) => minor == null ? 'Nicht verfügbar' : `${nf2.format(minor / 100)} ${SYM[cur] || cur}`;
const delta = (minor, cur) => minor == null ? '' : `${minor > 0 ? '+' : minor < 0 ? '−' : '±'}${nf2.format(Math.abs(minor) / 100)} ${SYM[cur] || cur}`;
const pct = x => x == null ? 'Nicht verfügbar' : `${nf1.format(x * 100)} %`;
const km = x => x == null ? '' : `${nf0.format(x)} km`;
const nfAx = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const axis = (v, cur) => { const s = SYM[cur] || cur || ''; const a = Math.abs(v); return a >= 1e6 ? `${nfAx.format(v / 1e6)} Mio. ${s}` : a >= 1e3 ? `${nfAx.format(v / 1e3)} Tsd. ${s}` : `${nfAx.format(v)} ${s}`; };
const dtf = () => new Intl.DateTimeFormat('de-DE', { timeZone: settings.tz, day: '2-digit', month: '2-digit', year: 'numeric' });
const tmf = () => new Intl.DateTimeFormat('de-DE', { timeZone: settings.tz, hour: '2-digit', minute: '2-digit' });
const pd = s => s ? new Date(s.length <= 10 ? s + 'T12:00:00Z' : s) : null;
const date = s => s ? dtf().format(pd(s)) : 'Nicht verfügbar';
const dateTime = s => !s ? 'Nicht verfügbar' : s.length <= 10 ? date(s) : `${dtf().format(pd(s))}, ${tmf().format(pd(s))} Uhr`;
const rel = s => { if (!s) return 'Nicht verfügbar'; const m = (Date.now() - pd(s)) / 60000; if (m < 1) return 'Gerade eben'; if (m < 60) return `Vor ${Math.round(m)} Min.`; if (m < 1440) return `Vor ${Math.round(m / 60)} Std.`; const d = Math.round(m / 1440); return d === 1 ? 'Vor 1 Tag' : `Vor ${d} Tagen`; };

// ---------- Statistik (gleiche Formeln wie collectors/rules.mjs) ----------
const quantile = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const describe = v => { const n = v.length; if (!n) return { n: 0 }; const mean = v.reduce((a, b) => a + b, 0) / n; const variance = n > 1 ? v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : null; const q = p => quantile(v, p);
  return { n, mean, median: q(.5), min: Math.min(...v), max: Math.max(...v), variance, sd: variance == null ? null : Math.sqrt(variance), p10: q(.1), p25: q(.25), p50: q(.5), p75: q(.75), p90: q(.9), p95: q(.95), p99: q(.99), iqr: q(.75) - q(.25) }; };
const pctPos = (vals, cur) => vals.length ? (vals.filter(v => v < cur).length + vals.filter(v => v === cur).length / 2) / vals.length : null;
const MIN_N = { percentile: 5, histogram: 10, boxplot: 10, heatmap: 30 };
const basisTier = n => n < 10 ? 'sehr gering' : n < 30 ? 'gering' : n < 100 ? 'erweitert' : n < 500 ? 'umfangreich' : 'sehr umfangreich';
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r; const x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

// ---------- Jackpot-Systeme (Zuordnung nur über den veröffentlichten Namen) ----------
const FAM = [['Cash Connection', /cash.?connection/i], ['Bell Link', /bell.?link/i], ['Clover Link', /clover.?link/i], ['Lion Link', /lion.?link/i], ['Xtension Link', /x-?tension/i], ['Impera Link', /impera/i], ['Lightning Link', /lightning/i], ['Dragon Link', /dragon.?link/i], ['Mad Millions', /mad.?million/i], ['Huff n Puff', /huff/i], ['Merkur Seven/Five', /merkur.?(seven|five)/i], ['Golden Link', /golden.?link/i], ['Jin Ji Bao Xi', /jin.?ji/i], ['Magic Treasures', /magic.?treasures/i], ['Quick Hit', /qui?c?k.?hit/i], ['Fu Lai Cai Lai', /fu.?lai/i], ['Mo Mummy', /mummy/i], ['Dice 52', /dice.?52/i], ['SBPM', /sbpm/i], ['Black Jack', /black.?jack|blazing/i], ['Poker', /poker|hold.?em/i], ['Mystery', /mystery/i], ['Swiss Jackpot', /swiss jackpot/i], ['MegaPot', /megapot/i], ['Hausjackpot', /haus|insel|hamburg jackpot|bayern jackpot|schleswig|tamina|pizol|calanda|heidiland/i]];
// Stufen: normalisiert grand/major/minor/mini/other, Originalbezeichnung in tierLabel. „ohne“ = Einzeljackpot ohne Stufenangabe.
const TIER_ORDER = ['grand', 'major', 'minor', 'mini', 'other', 'ohne'];
const TIER_NAME = { grand: 'Grand', major: 'Major', minor: 'Minor', mini: 'Mini', other: 'Weitere Stufe', ohne: 'Ohne Stufenangabe' };
const STD_TIERS = ['grand', 'major', 'minor', 'mini'];
const tierKey = x => x.tier || 'ohne';
const tierText = x => x.tier ? (x.tier === 'other' ? (x.tierLabel || 'Weitere Stufe') : TIER_NAME[x.tier]) : 'Ohne Stufenangabe';
const tierTag = x => x.tier ? ` <span class="tag${x.tier === 'grand' || x.tier === 'major' ? ' gold' : ''}" title="Stufe laut Quelle: ${esc(x.tierLabel || '')}">${esc(x.tier === 'other' ? x.tierLabel : TIER_NAME[x.tier])}</span>` : '';
const sysKey = x => (x.casinoId || x.networkId) + '|' + String(x.system || x.name).toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
// Alle Stufen derselben Anlage am selben Standort (bzw. im selben Netzwerk)
const siblings = x => DB.live.jackpots.filter(y => y.tier && sysKey(y) === sysKey(x));
const fam = n => (FAM.find(f => f[1].test(n)) || ['Sonstige'])[0];

// ---------- Daten ----------
const DB = { casinos: [], networks: [], live: { jackpots: [] }, sources: [], payouts: [], events: [], stats: { jackpots: {} }, fx: null, health: {}, series: null };
let C = {}, N = {}, S = {};
let offline = false, lastLoad = null, prevAmounts = new Map();
async function j(name, dflt) {
  try { const r = await fetch(BASE + name + (name.includes('?') ? '' : '?t=' + Math.floor(Date.now() / 60000)), { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); }
  catch { return dflt; }
}
async function loadAll() {
  const [casinos, networks, live, sources, payouts, events, stats, fx, health] = await Promise.all([
    j('casinos.json', DB.casinos), j('networks.json', DB.networks), j('live.json', null), j('sources.json', DB.sources), j('payouts.json', DB.payouts), j('events.json', DB.events), j('statistics.json', DB.stats), j('fx.json', DB.fx), j('health.json', DB.health)]);
  offline = !live || !navigator.onLine;
  $('#offline').hidden = !offline;
  prevAmounts = new Map(DB.live.jackpots.map(x => [x.jackpotId, x.amountMinor]));
  Object.assign(DB, { casinos, networks, live: live || DB.live, sources, payouts, events, stats, fx, health });
  // Validierung externer Daten: nur plausible Einträge anzeigen
  DB.live.jackpots = (DB.live.jackpots || []).filter(x => Number.isInteger(x.amountMinor) && x.amountMinor > 0 && typeof x.currency === 'string');
  C = Object.fromEntries(DB.casinos.map(c => [c.id, c])); N = Object.fromEntries(DB.networks.map(n => [n.id, n])); S = Object.fromEntries(DB.sources.map(s => [s.id, s]));
  lastLoad = new Date().toISOString();
  render();
}
const loadSeries = async () => DB.series || (DB.series = await j('history/series.json', {}));

// Hilfen zu Jackpots
const owner = x => x.networkId ? N[x.networkId] : C[x.casinoId];
const ownerName = x => owner(x)?.name || 'Nicht verfügbar';
const sitesOf = x => x.networkId ? (N[x.networkId]?.casinoIds || []).map(id => C[id]).filter(Boolean) : [C[x.casinoId]].filter(Boolean);
const countryOf = x => x.networkId ? (sitesOf(x)[0]?.country || (x.networkId.includes('-at-') ? 'AT' : x.networkId.includes('-fr-') ? 'FR' : x.networkId.includes('swiss') ? 'CH' : 'DE')) : C[x.casinoId]?.country;
const cityOf = x => x.networkId ? 'Netzwerk' : C[x.casinoId]?.city;
const operatorOf = x => x.networkId ? (sitesOf(x)[0]?.operator || '') : C[x.casinoId]?.operator;
const home = () => settings.homeLat != null ? { lat: settings.homeLat, lon: settings.homeLon } : null;
const distOf = x => { const h = home(); if (!h) return null; const ds = sitesOf(x).filter(c => c.lat != null).map(c => hav(h, c)); return ds.length ? Math.min(...ds) : null; };
const fxRate = cur => cur === 'EUR' ? 1 : DB.fx?.rates?.[cur] ? 1 / DB.fx.rates[cur] : null;
const eurMinor = x => { const r = fxRate(x.currency); return r == null ? null : Math.round(x.amountMinor * r); };
const statusColor = s => { const st = (s?.status || ''); if (/Keine öffentlichen|Manuelle/.test(st)) return 'grey'; if (!s?.lastSuccessAt) return /Dynamisch|Noch nicht/.test(st) ? 'orange' : 'red';
  const age = (Date.now() - Date.parse(s.lastSuccessAt)) / 60000, iv = s.intervalMin || 60; if (s.consecutiveErrors >= 3) return 'red'; if (age <= iv * 2 + 10) return 'green'; if (age <= iv * 6 + 60) return 'yellow'; return 'orange'; };
const statusLabel = { green: 'aktuell und erfolgreich', yellow: 'verzögert', orange: 'eingeschränkt', red: 'fehlerhaft', grey: 'keine öffentlichen Daten' };
const payoutsOf = x => DB.payouts.filter(p => p.jackpotId === x.jackpotId);
const eventsOf = x => DB.events.filter(e => e.jackpotId === x.jackpotId);
const quality = x => DB.stats.jackpots?.[x.jackpotId]?.quality || null;

// ---------- Navigation ----------
const I = p => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const NAV = [
  ['uebersicht', 'Übersicht', I('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>')],
  ['live', 'Live-Stände', I('<path d="M3 17l5-6 4 3 7-9"/><path d="M14 5h5v5"/>')],
  ['vergleich', 'Historischer Vergleich', I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')],
  ['statistik', 'Statistik', I('<path d="M3 3v18h18"/><path d="M7 15l3-3 3 2 5-6"/>')],
  ['auszahlungen', 'Auszahlungen', I('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.4-2.5 1.5-2.5.6-2.5 1.6 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>')],
  ['verlauf', 'Verlauf', I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')],
  ['casinos', 'Casinos', I('<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/>')],
  ['karte', 'Europakarte', I('<path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>')],
  ['anlagen', 'Jackpot-Anlagen', I('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>')],
  ['quellen', 'Quellenmonitor', I('<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.5" fill="currentColor"/><circle cx="14" cy="12" r="1.5" fill="currentColor"/><circle cx="10" cy="18" r="1.5" fill="currentColor"/>')],
  ['export', 'Datenexport', I('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>')],
  ['einstellungen', 'Einstellungen', I('<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12a7 7 0 00.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.07-.4.1-.8.1-1.2z"/>')]
];
const BOTTOM = ['uebersicht', 'live', 'vergleich', 'karte', 'mehr'];
function renderNav(route) {
  $('#nav').innerHTML = NAV.map(([id, t, ic]) => `<a href="#${id}"${route === id ? ' aria-current="page"' : ''}>${ic}<span>${t}</span></a>`).join('');
  $('#bottomNav').innerHTML = BOTTOM.map(id => { const n = NAV.find(x => x[0] === id) || ['mehr', 'Mehr', I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>')]; return `<a href="#${n[0]}"${route === n[0] ? ' aria-current="page"' : ''}>${n[2]}<span>${n[1].replace('Historischer ', '')}</span></a>`; }).join('');
}

// ---------- Filter für Live-Stände, Vergleich ----------
function filtered(list = DB.live.jackpots) {
  const words = F.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = list.filter(x => {
    const hay = [x.name, ownerName(x), cityOf(x), operatorOf(x), fam(x.name), ...sitesOf(x).map(c => c.city + ' ' + c.name)].join(' ').toLowerCase();
    if (!words.every(w => hay.includes(w))) return false;
    if (F.country && countryOf(x) !== F.country) return false;
    if (F.city && !sitesOf(x).some(c => c.city === F.city)) return false;
    if (F.operator && operatorOf(x) !== F.operator) return false;
    if (F.casino && x.casinoId !== F.casino && !(N[x.networkId]?.casinoIds || []).includes(F.casino)) return false;
    if (F.system && fam(x.name) !== F.system) return false;
    if (F.tiers.length && !F.tiers.includes(tierKey(x))) return false;
    if (F.kind && (F.kind === 'netz') !== !!x.networkId) return false;
    if (F.currency && x.currency !== F.currency) return false;
    if (F.status && statusColor(S[x.sourceId]) !== F.status) return false;
    if (F.min !== '' && x.amountMinor < Number(F.min) * 100) return false;
    if (F.max !== '' && x.amountMinor > Number(F.max) * 100) return false;
    if (F.hist === 'ja' && !payoutsOf(x).length && !eventsOf(x).length) return false;
    if (F.radius && home()) { const d = distOf(x); if (d == null || d > Number(F.radius)) return false; }
    return true;
  });
  const cmp = { 'amount-desc': (a, b) => (eurMinor(b) ?? b.amountMinor) - (eurMinor(a) ?? a.amountMinor), 'amount-asc': (a, b) => (eurMinor(a) ?? a.amountMinor) - (eurMinor(b) ?? b.amountMinor),
    casino: (a, b) => ownerName(a).localeCompare(ownerName(b), 'de'), country: (a, b) => (countryOf(a) || '').localeCompare(countryOf(b) || ''), city: (a, b) => (cityOf(a) || '').localeCompare(cityOf(b) || '', 'de'),
    distance: (a, b) => (distOf(a) ?? 1e9) - (distOf(b) ?? 1e9), fetched: (a, b) => (b.fetchedAt || '').localeCompare(a.fetchedAt || ''), changed: (a, b) => (b.lastChangedAt || '').localeCompare(a.lastChangedAt || ''),
    quality: (a, b) => (quality(b)?.score ?? -1) - (quality(a)?.score ?? -1), history: (a, b) => (DB.stats.jackpots?.[b.jackpotId]?.observations || 0) - (DB.stats.jackpots?.[a.jackpotId]?.observations || 0) };
  return out.sort(cmp[F.sort] || cmp['amount-desc']);
}
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'de'));
const CN = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', LI: 'Liechtenstein', CZ: 'Tschechien', FR: 'Frankreich', SI: 'Slowenien', MT: 'Malta', MC: 'Monaco', SEA: 'Schiffe' };
const opt = (v, t, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`;
function filterBar(extra = true) {
  const js = DB.live.jackpots;
  const countries = uniq(js.map(countryOf)), cities = uniq(js.flatMap(x => sitesOf(x).map(c => c.city))), ops = uniq(js.map(operatorOf)), systems = uniq(js.map(x => fam(x.name))), curs = uniq(js.map(x => x.currency));
  const cas = DB.casinos.filter(c => c.lat != null).sort((a, b) => a.city.localeCompare(b.city, 'de'));
  return `<details class="fbox"${matchMedia('(min-width:821px)').matches || filterCount() ? ' open' : ''}><summary class="btn">Filter${filterCount() ? ' (' + filterCount() + ' aktiv)' : ''}</summary><div class="filters" id="filters">
  <label>Land<select data-f="country">${opt('', 'Alle')}${countries.map(c => opt(c, CN[c] || c, F.country)).join('')}</select></label>
  <label>Stadt<select data-f="city">${opt('', 'Alle')}${cities.map(c => opt(c, c, F.city)).join('')}</select></label>
  <label>Betreiber<select data-f="operator">${opt('', 'Alle')}${ops.map(c => opt(c, c, F.operator)).join('')}</select></label>
  <label>Jackpot-Anlage<select data-f="system">${opt('', 'Alle')}${systems.map(c => opt(c, c, F.system)).join('')}</select></label>
  <fieldset class="tiers"><legend>Stufe (Mehrfachauswahl)</legend>${TIER_ORDER.map(t => `<label class="chk"><input type="checkbox" data-ftier="${t}"${F.tiers.includes(t) ? ' checked' : ''}> ${esc(TIER_NAME[t])} <span class="meta">(${js.filter(x => tierKey(x) === t).length})</span></label>`).join('')}</fieldset>
  ${extra ? `<label>Kategorie<select data-f="kind">${opt('', 'Alle')}${opt('lokal', 'Einzelstandort', F.kind)}${opt('netz', 'Netzwerk', F.kind)}</select></label>
  <label>Währung<select data-f="currency">${opt('', 'Alle')}${curs.map(c => opt(c, c, F.currency)).join('')}</select></label>
  <label>Quellenstatus<select data-f="status">${opt('', 'Alle')}${Object.entries(statusLabel).map(([k, v]) => opt(k, v, F.status)).join('')}</select></label>
  <label>Mindestbetrag<input type="number" min="0" step="100" data-f="min" value="${esc(F.min)}" style="width:110px"></label>
  <label>Höchstbetrag<input type="number" min="0" step="100" data-f="max" value="${esc(F.max)}" style="width:110px"></label>
  <label>Historie<select data-f="hist">${opt('', 'egal')}${opt('ja', 'mit Historie', F.hist)}</select></label>` : ''}
  <label>Standort<select data-f="home">${opt('', settings.homeLabel ? 'Gespeichert: ' + settings.homeLabel : 'Kein Standort')}${cas.map(c => opt(c.id, c.city + ' (' + c.country + ')', '')).join('')}</select></label>
  <label>Umkreis (Luftlinie)<select data-f="radius">${opt('', 'beliebig')}${[25, 50, 100, 150, 250, 500, 1000].map(r => opt(r, km(r), F.radius)).join('')}</select></label>
  <button class="btn" data-act="geo" type="button">Meinen Standort nutzen</button>
  <label>Sortierung<select data-f="sort">${[['amount-desc', 'Betrag absteigend'], ['amount-asc', 'Betrag aufsteigend'], ['casino', 'Casino'], ['country', 'Land'], ['city', 'Stadt'], ['distance', 'Entfernung'], ['fetched', 'Letzter Abruf'], ['changed', 'Letzte Änderung'], ['quality', 'Datenqualität'], ['history', 'Historische Datensätze']].map(([v, t]) => opt(v, t, F.sort)).join('')}</select></label>
  <button class="btn" data-act="reset" type="button">Filter zurücksetzen</button></div></details>`;
}
const filterCount = () => ['country', 'city', 'operator', 'system', 'kind', 'currency', 'status', 'min', 'max', 'hist', 'radius'].filter(k => F[k]).length + (F.tiers.length ? 1 : 0);

// ---------- Sparkline ----------
function spark(id) {
  const s = DB.series?.[id]; if (!s || s.length < 2) return '<span class="meta">zu wenig Verlauf</span>';
  const pts = s.slice(-40), xs = pts.map(p => Date.parse(p[0])), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) || y0 + 1;
  const P = pts.map((p, i) => `${((xs[i] - x0) / (x1 - x0 || 1) * 96 + 2).toFixed(1)},${(22 - (ys[i] - y0) / (y1 - y0 || 1) * 18).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 24" width="100" height="24"><polyline points="${P}" fill="none" stroke="#D4AF37" stroke-width="1.5"/></svg>`;
}

// ---------- Seiten ----------
const V = {};
V.uebersicht = () => {
  const js = DB.live.jackpots, real = js.filter(x => !x.floor);
  const casinosActive = DB.casinos.filter(c => c.status === 'aktiv');
  const srcActive = DB.sources.filter(s => s.enabled && statusColor(s) === 'green').length;
  const srcStale = DB.sources.filter(s => s.enabled && ['yellow', 'orange', 'red'].includes(statusColor(s))).length;
  const biggest = [...real].sort((a, b) => (eurMinor(b) ?? b.amountMinor) - (eurMinor(a) ?? a.amountMinor))[0];
  const sums = {}; real.forEach(x => sums[x.currency] = (sums[x.currency] || 0) + x.amountMinor);
  const changed = [...js].filter(x => x.lastChangedAt).sort((a, b) => b.lastChangedAt.localeCompare(a.lastChangedAt)).slice(0, 8);
  const lastPay = [...DB.payouts].sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''))).slice(0, 8);
  const favJs = js.filter(x => favs.has(x.jackpotId));
  return `<h1>Übersicht</h1><p class="lead">Öffentlich veröffentlichte Jackpotstände lizenzierter, landbasierter Casinos. Stand der Daten: ${esc(dateTime(DB.live.generatedAt))} (${esc(rel(DB.live.generatedAt))}).</p>
  <div class="kpis">
   ${kpi('Erfasste Casinos', nf0.format(casinosActive.length), 'davon ' + casinosActive.filter(c => c.type === 'schiff').length + ' Schiffe')}
   ${kpi('Erfasste Länder', nf0.format(uniq(casinosActive.map(c => c.country)).filter(c => c !== 'SEA').length), 'Abdeckung siehe Casinos')}
   ${kpi('Beobachtete Jackpot-Anlagen', nf0.format(real.length), 'Netzwerke einfach gezählt')}
   ${kpi('Aktive Netzwerke', nf0.format(new Set(real.filter(x => x.networkId).map(x => x.networkId)).size))}
   ${kpi('Aktive Datenquellen', nf0.format(srcActive), 'von ' + DB.sources.length)}
   ${kpi('Veraltete Quellen', nf0.format(srcStale))}
   ${kpi('Erfasste Auszahlungen', nf0.format(DB.payouts.length), 'veröffentlicht, ohne Schätzungen')}
   ${biggest ? kpi('Größter Stand', money(biggest.amountMinor, biggest.currency), esc(biggest.name) + ' · ' + esc(ownerName(biggest)), 'gold') : ''}
  </div>
  <div class="panel"><h2>Summe der Stände je Währung</h2><p class="meta">Ohne Startwerte, Netzwerk-Jackpots nur einmal. Keine Umrechnung zwischen Währungen.</p>
   <div class="kpis" style="margin:8px 0 0">${Object.entries(sums).map(([c, m]) => kpi(c, money(m, c))).join('')}</div></div>
  <div class="grid2">
   <div class="panel"><h2>Höchste Stände</h2>${cards(real.slice(0, 6))}</div>
   <div>
    <div class="panel"><h2>Zuletzt geänderte Stände</h2>${changed.length ? `<table><tbody>${changed.map(x => `<tr data-href="#jackpot/${esc(x.jackpotId)}"><td>${esc(x.name)}<div class="meta">${esc(ownerName(x))}</div></td><td class="n">${money(x.amountMinor, x.currency)}<div class="meta ${x.prevAmountMinor != null && x.amountMinor < x.prevAmountMinor ? 'down' : 'up'}">${x.prevAmountMinor != null ? delta(x.amountMinor - x.prevAmountMinor, x.currency) : ''}</div></td><td class="meta">${esc(rel(x.lastChangedAt))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Noch keine Änderung beobachtet. Änderungen erscheinen ab dem ersten automatischen Abruf.</div>'}</div>
    <div class="panel"><h2>Letzte veröffentlichte Auszahlungen</h2>${payoutTable(lastPay, true)}</div>
    <div class="panel"><h2>Quellenqualität</h2>${sourceBars()}</div>
    <div class="panel"><h2>Favoriten</h2>${favJs.length ? cards(favJs) : '<div class="empty">Mit dem Stern bei einem Jackpot speicherst du ihn hier. Favoriten bleiben nur in diesem Browser.</div>'}</div>
   </div>
  </div>`;
};
const kpi = (l, v, s = '', cls = '') => `<div class="kpi ${cls}${/\d[\d.,]{6,}/.test(String(v)) ? ' m' : /^[^\d<]*$/.test(String(v)) ? ' t' : ''}"><span>${esc(l)}</span><b title="${esc(v)}">${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
function cards(list) {
  if (!list.length) return '<div class="empty">Keine Jackpots zu dieser Auswahl.</div>';
  return `<div class="grid3">${list.map(x => { const s = S[x.sourceId], col = statusColor(s), d = distOf(x);
    const flash = prevAmounts.has(x.jackpotId) && prevAmounts.get(x.jackpotId) !== x.amountMinor;
    return `<article class="card${flash ? ' flash' : ''}" data-id="${esc(x.jackpotId)}">
   <div class="row"><span class="t" style="color:var(--text)">${esc(x.name)}${tierTag(x)}</span><button class="star" data-fav="${esc(x.jackpotId)}" aria-pressed="${favs.has(x.jackpotId)}" aria-label="Favorit">★</button></div>
   <div class="meta">${esc(ownerName(x))} · ${esc(CN[countryOf(x)] || countryOf(x) || '')}${x.networkId ? '' : ' · ' + esc(cityOf(x))}${d != null ? ' · ' + km(d) + ' Luftlinie' : ''}</div>
   <div class="amt">${money(x.amountMinor, x.currency)}${x.floor ? ' <span class="tag">Startwert</span>' : ''}</div>
   ${settings.convert && x.currency !== 'EUR' && eurMinor(x) != null ? `<div class="meta">≈ ${money(eurMinor(x), 'EUR')} (umgerechnet, EZB ${esc(date(DB.fx.date))})</div>` : ''}
   <div class="row"><span>Letzte Änderung</span><span>${x.lastChangedAt ? esc(rel(x.lastChangedAt)) + (x.prevAmountMinor != null ? ' · ' + delta(x.amountMinor - x.prevAmountMinor, x.currency) : '') : 'Nicht verfügbar'}</span></div>
   <div class="row"><span>Letzter Abruf</span><span>${esc(rel(s?.lastFetchAt || x.fetchedAt))}</span></div>
   <div class="row"><span>Letzte erfolgreiche Aktualisierung</span><span>${esc(rel(s?.lastSuccessAt || x.fetchedAt))}</span></div>
   <div class="row"><span><span class="dot s-${col}"></span>${esc(statusLabel[col])}${x.stale ? ' · veraltet' : ''}</span><span>${link(s?.url, 'Originalquelle')}</span></div>
   <div class="row"><span>${spark(x.jackpotId)}</span><a href="#jackpot/${esc(x.jackpotId)}">Historie</a></div></article>`; }).join('')}</div>`;
}
function liveTable(list) {
  if (!list.length) return '<div class="empty">Keine Jackpots zu dieser Auswahl. Filter lockern oder Umkreis vergrößern.</div>';
  return `<div class="scroll"><table class="stack"><thead><tr><th></th><th>Jackpot-Anlage</th><th>Casino oder Netzwerk</th><th>Land</th><th>Stadt</th><th class="n">Betrag</th><th class="n">Veränderung</th><th>Letzte Änderung</th><th>Letzter Abruf</th><th>Status</th><th>Qualität</th><th>Verlauf</th><th>Quelle</th></tr></thead><tbody>
  ${list.map(x => { const s = S[x.sourceId], col = statusColor(s), q = quality(x), d = distOf(x);
    return `<tr data-href="#jackpot/${esc(x.jackpotId)}"><td><button class="star" data-fav="${esc(x.jackpotId)}" aria-pressed="${favs.has(x.jackpotId)}" aria-label="Favorit">★</button></td>
    <td><b>${esc(x.name)}</b>${tierTag(x)}${x.floor ? ' <span class="tag">Startwert</span>' : ''}<div class="meta">${esc(fam(x.name))}${x.networkId ? ' · Netzwerk' : ''}</div></td>
    <td data-l="Casino">${esc(ownerName(x))}</td><td data-l="Land">${esc(countryOf(x) || '')}</td><td data-l="Stadt">${esc(cityOf(x) || '')}${d != null ? `<div class="meta">${km(d)} Luftlinie</div>` : ''}</td>
    <td class="n"><b>${money(x.amountMinor, x.currency)}</b>${settings.convert && x.currency !== 'EUR' && eurMinor(x) != null ? `<div class="meta">≈ ${money(eurMinor(x), 'EUR')}</div>` : ''}</td>
    <td class="n ${x.prevAmountMinor != null ? (x.amountMinor >= x.prevAmountMinor ? 'up' : 'down') : ''}" data-l="Veränderung">${x.prevAmountMinor != null ? delta(x.amountMinor - x.prevAmountMinor, x.currency) : '–'}</td>
    <td data-l="Letzte Änderung">${esc(x.lastChangedAt ? rel(x.lastChangedAt) : 'Nicht verfügbar')}</td><td data-l="Letzter Abruf">${esc(rel(s?.lastFetchAt || x.fetchedAt))}</td>
    <td data-l="Status"><span class="dot s-${col}"></span>${esc(statusLabel[col])}${x.stale ? ' (veraltet)' : ''}</td>
    <td data-l="Qualität">${q ? `<span class="qbar"><i style="width:${q.score}%"></i></span>${q.score}` : 'Nicht auswertbar'}</td>
    <td>${spark(x.jackpotId)}</td><td data-l="Quelle">${link(s?.url, s?.label || 'Quelle')}</td></tr>`; }).join('')}</tbody></table></div>`;
}
V.live = () => {
  const list = filtered();
  return `<h1>Live-Stände</h1><p class="lead">${nf0.format(list.length)} Jackpots. Beträge so, wie die Quelle sie veröffentlicht, in Originalwährung. Entfernungen sind Luftlinie.</p>
  ${filterBar()}<div style="margin-bottom:12px" class="seg" role="group" aria-label="Ansicht"><button data-view="table" aria-pressed="${settings.view === 'table'}">Tabelle</button><button data-view="cards" aria-pressed="${settings.view === 'cards'}">Karten</button></div>
  ${settings.view === 'cards' ? cards(list) : liveTable(list)}`;
};
V.vergleich = () => {
  const list = filtered().filter(x => !x.floor);
  return `<h1>Historischer Vergleich</h1>
  <div class="note"><b>So ist die Perzentilposition zu lesen:</b> 90 % bedeutet nur, dass der aktuelle Stand mindestens so hoch ist wie etwa 90 % der bisher veröffentlichten Auszahlungen dieser Anlage. Es bedeutet <b>nicht</b>, dass der Jackpot mit 90 % Wahrscheinlichkeit bald fällt. Bei zufallsbasierten Jackpots ist weder ein hoher Stand noch eine lange Zeit seit dem letzten Gewinn ein Beleg für eine höhere Gewinnchance. Ausgewertet wird erst ab ${MIN_N.percentile} veröffentlichten Auszahlungen derselben Anlage; geschätzte Reset-Werte fließen nicht ein.</div>
  ${filterBar(false)}
  ${tierCompare(list)}
  <div class="scroll"><table class="stack"><thead><tr><th>Jackpot-Anlage</th><th>Stufe</th><th>Casino oder Netzwerk</th><th class="n">Aktueller Stand</th><th class="n">Auszahlungen</th><th class="n">Durchschnitt</th><th class="n">Median</th><th class="n">Maximum</th><th class="n">Perzentilposition</th><th>Seit letzter Auszahlung</th><th>Datenbasis</th><th>Datenqualität</th></tr></thead><tbody>
  ${list.map(x => { const v = payoutsOf(x).filter(p => p.currency === x.currency).map(p => p.amountMinor), d = describe(v), ok = v.length >= MIN_N.percentile, last = payoutsOf(x).map(p => p.date).sort().pop(), obs = DB.stats.jackpots?.[x.jackpotId]?.observations || 0, q = quality(x);
    return `<tr data-href="#jackpot/${esc(x.jackpotId)}"><td><b>${esc(x.name)}</b></td><td data-l="Stufe">${esc(tierText(x))}</td><td data-l="Casino">${esc(ownerName(x))}</td><td class="n">${money(x.amountMinor, x.currency)}</td>
    <td class="n" data-l="Auszahlungen">${v.length}</td><td class="n" data-l="Durchschnitt">${d.n ? money(Math.round(d.mean), x.currency) : 'Nicht verfügbar'}</td><td class="n" data-l="Median">${d.n ? money(Math.round(d.median), x.currency) : 'Nicht verfügbar'}</td><td class="n" data-l="Maximum">${d.n ? money(d.max, x.currency) : 'Nicht verfügbar'}</td>
    <td class="n" data-l="Perzentil">${ok ? pct(pctPos(v, x.amountMinor)) : `Nicht auswertbar (n = ${v.length})`}</td><td data-l="Seit letzter">${last ? esc(rel(last)) : 'Nicht verfügbar'}</td>
    <td data-l="Datenbasis">${obs} Beobachtungen (${basisTier(obs)})</td><td data-l="Qualität">${q ? `${q.score} · ${esc(q.label)}` : 'Nicht auswertbar'}</td></tr>`; }).join('')}</tbody></table></div>`;
};
function groupStats(key) {
  const g = {};
  for (const p of DB.payouts) { const k = key(p); if (!k) continue; (g[k] ||= []).push(p); }
  return Object.entries(g).map(([k, ps]) => { const byCur = {}; ps.forEach(p => (byCur[p.currency] ||= []).push(p)); const [cur, arr] = Object.entries(byCur).sort((a, b) => b[1].length - a[1].length)[0];
    const t = arr.map(p => Date.parse(p.date + 'T' + (p.time || '12:00') + ':00Z')).sort((a, b) => a - b); const gaps = t.slice(1).map((v, i) => (v - t[i]) / 864e5);
    return { k, cur, n: arr.length, d: describe(arr.map(p => p.amountMinor)), gaps: describe(gaps), from: t[0], to: t[t.length - 1] }; }).sort((a, b) => b.n - a.n);
}
V.statistik = () => {
  const dim = F.statDim || 'casino';
  const keyFn = { casino: p => p.casinoId ? (C[p.casinoId]?.name || p.casinoId) : null, betreiber: p => C[p.casinoId]?.operator || N[p.networkId]?.name, netzwerk: p => p.networkId ? N[p.networkId]?.name : null, anlage: p => p.name, stufe: p => TIER_NAME[p.tier || DB.live.jackpots.find(j => j.jackpotId === p.jackpotId)?.tier || 'ohne'] }[dim];
  const rows = groupStats(keyFn);
  return `<h1>Statistik</h1><p class="lead">Kennzahlen aus veröffentlichten Auszahlungen. Vermutete Resets sind getrennt im Bereich Auszahlungen aufgeführt und fließen hier nicht ein. Datenlücken und unterschiedliche Beobachtungszeiträume sind zu beachten.</p>
  <div class="filters"><label>Gruppieren nach<select data-f="statDim">${[['casino', 'Casino'], ['betreiber', 'Betreiber'], ['netzwerk', 'Jackpot-Netzwerk'], ['anlage', 'Spiel / Anlage'], ['stufe', 'Stufe']].map(([v, t]) => opt(v, t, dim)).join('')}</select></label></div>
  ${tierStats()}
  ${rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Gruppe</th><th class="n">n</th><th class="n">Mittelwert</th><th class="n">Median</th><th class="n">Min</th><th class="n">Max</th><th class="n">Std.-Abw.</th><th class="n">P25</th><th class="n">P75</th><th class="n">P90</th><th class="n">P95</th><th class="n">P99</th><th class="n">Ø Tage dazwischen</th><th>Zeitraum</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(r.k)}</b></td><td class="n">${r.n}</td><td class="n">${money(Math.round(r.d.mean), r.cur)}</td><td class="n">${money(Math.round(r.d.median), r.cur)}</td><td class="n">${money(r.d.min, r.cur)}</td><td class="n">${money(r.d.max, r.cur)}</td><td class="n">${r.d.sd != null ? money(Math.round(r.d.sd), r.cur) : '–'}</td><td class="n">${money(Math.round(r.d.p25), r.cur)}</td><td class="n">${money(Math.round(r.d.p75), r.cur)}</td><td class="n">${money(Math.round(r.d.p90), r.cur)}</td><td class="n">${money(Math.round(r.d.p95), r.cur)}</td><td class="n">${money(Math.round(r.d.p99), r.cur)}</td><td class="n">${r.gaps.n ? nf1.format(r.gaps.mean) : '–'}</td><td>${esc(date(new Date(r.from).toISOString()))} bis ${esc(date(new Date(r.to).toISOString()))}</td></tr>`).join('')}</tbody></table></div>
  <div class="grid2" style="margin-top:18px"><div class="panel"><h2>Verteilung der Auszahlungsbeträge</h2><div id="ch-hist" class="chart"></div></div><div class="panel"><h2>Boxplot je Gruppe (ab ${MIN_N.boxplot} Werten)</h2><div id="ch-box" class="chart"></div></div></div>
  <div class="panel"><h2>Veröffentlichte Auszahlungen nach Wochentag und Uhrzeit</h2><p class="meta">Beschreibt nur, wann Gewinne veröffentlicht wurden. Kein Hinweis auf günstige Spielzeiten. Nur Einträge mit bekannter Uhrzeit, ab ${MIN_N.heatmap} Werten.</p><div id="ch-heat" class="chart"></div></div>` : '<div class="empty">Noch keine veröffentlichten Auszahlungen in dieser Gruppierung.</div>'}`;
};
V.statistik.after = () => {
  if (!window.echarts || !DB.payouts.length) return;
  const cc = {}; DB.payouts.forEach(p => { cc[p.currency] = (cc[p.currency] || 0) + 1; });
  const cur = Object.entries(cc).sort((a, b) => b[1] - a[1])[0][0], v = DB.payouts.filter(p => p.currency === cur).map(p => p.amountMinor / 100);
  if (v.length >= MIN_N.histogram) histogram('#ch-hist', v, cur); else emptyChart('#ch-hist', `Zu wenige Werte in ${cur} (n = ${v.length}, nötig ${MIN_N.histogram})`);
  const dim = F.statDim || 'casino';
  const rows = groupStats({ casino: p => C[p.casinoId]?.name, betreiber: p => C[p.casinoId]?.operator, netzwerk: p => N[p.networkId]?.name, anlage: p => p.name }[dim]).filter(r => r.n >= MIN_N.boxplot && r.cur === cur).slice(0, 12);
  if (rows.length) { const ch = echarts.init($('#ch-box'), null, { locale: 'DE' }); const data = rows.map(r => [r.d.min, r.d.p25, r.d.median, r.d.p75, r.d.max].map(x => x / 100));
    ch.setOption(base({ xAxis: { type: 'category', data: rows.map(r => r.k), axisLabel: { color: '#94A3B8', rotate: 30 } }, yAxis: { type: 'value', axisLabel: { formatter: x => axis(x, cur), color: '#94A3B8' }, splitLine: { lineStyle: { color: '#263449' } } }, tooltip: { trigger: 'item', formatter: p => `${esc(p.name)}<br>Min ${money(p.data[1] * 100, cur)}<br>Q1 ${money(p.data[2] * 100, cur)}<br>Median ${money(p.data[3] * 100, cur)}<br>Q3 ${money(p.data[4] * 100, cur)}<br>Max ${money(p.data[5] * 100, cur)}` }, series: [{ type: 'boxplot', data, itemStyle: { color: '#151F30', borderColor: '#D4AF37' } }] })); }
  else emptyChart('#ch-box', 'Keine Gruppe mit ausreichend Werten');
  const timed = DB.payouts.filter(p => p.time);
  if (timed.length >= MIN_N.heatmap) heatmap('#ch-heat', timed); else emptyChart('#ch-heat', `Zu wenige Werte mit Uhrzeit (n = ${timed.length}, nötig ${MIN_N.heatmap})`);
};
function payoutTable(list, compact) {
  if (!list.length) return '<div class="empty">Noch keine veröffentlichten Auszahlungen erfasst.</div>';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Datum</th>${compact ? '' : '<th>Uhrzeit</th>'}<th>Casino</th><th>Spiel / Anlage</th><th class="n">Betrag</th>${compact ? '' : '<th>Status</th><th>Quelle</th>'}</tr></thead><tbody>
  ${list.map(p => `<tr><td data-l="Datum">${esc(date(p.date))}</td>${compact ? '' : `<td data-l="Uhrzeit">${p.time ? esc(p.time) + ' Uhr' : 'nicht veröffentlicht'}</td>`}<td data-l="Casino">${esc(C[p.casinoId]?.name || N[p.networkId]?.name || '')}</td><td data-l="Spiel">${esc(p.name)}${p.machine ? `<div class="meta">Automat ${esc(p.machine)}</div>` : ''}</td><td class="n">${money(p.amountMinor, p.currency)}</td>${compact ? '' : `<td data-l="Status">${esc(p.status)}${p.kind ? `<div class="meta">${esc(p.kind)}</div>` : ''}</td><td data-l="Quelle">${link(p.sourceUrl, p.source)}</td>`}</tr>`).join('')}</tbody></table></div>`;
}
V.auszahlungen = () => {
  const lim = F.payLimit || '25';
  const casinoSel = F.payCasino || '';
  const list = DB.payouts.filter(p => !casinoSel || p.casinoId === casinoSel).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const shown = lim === 'all' ? list : list.slice(0, Number(lim));
  const cas = uniq(DB.payouts.map(p => p.casinoId)).map(id => C[id]).filter(Boolean);
  return `<h1>Auszahlungen</h1><p class="lead">Nur veröffentlichte Gewinne aus Betreiber- oder Fachquellen. Fehlen Daten, wird nichts aufgefüllt.</p>
  <div class="filters"><label>Casino<select data-f="payCasino">${opt('', 'Alle')}${cas.map(c => opt(c.id, c.name, casinoSel)).join('')}</select></label>
  <label>Anzahl<select data-f="payLimit">${[['10', 'Letzte 10'], ['25', 'Letzte 25'], ['50', 'Letzte 50'], ['100', 'Letzte 100'], ['all', 'Alle verfügbaren']].map(([v, t]) => opt(v, t, lim)).join('')}</select></label></div>
  <div class="panel"><h2>Veröffentlichte Auszahlungen (${nf0.format(list.length)})</h2>${payoutTable(shown)}</div>
  <div class="panel"><h2>Automatisch erkannte Rückgänge (${nf0.format(DB.events.length)})</h2><p class="meta">Ein Rückgang beweist keine Auszahlung. Der letzte Stand davor ist ein Schätzwert, kein bestätigter Gewinnbetrag. Der Zeitpunkt liegt irgendwo im angegebenen Zeitfenster.</p>
  ${DB.events.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Einstufung</th><th>Jackpot</th><th class="n">Letzter Stand davor (Schätzwert)</th><th class="n">Erster Stand danach</th><th>Zeitfenster</th><th>Bestätigt</th></tr></thead><tbody>
  ${[...DB.events].reverse().slice(0, 200).map(e => { const x = DB.live.jackpots.find(y => y.jackpotId === e.jackpotId); return `<tr><td>${esc(e.type)}</td><td>${esc(x?.name || e.jackpotId)}<div class="meta">${esc(x ? ownerName(x) : '')}</div></td><td class="n">${money(e.lastBefore.amountMinor, e.currency)}</td><td class="n">${money(e.firstAfter.amountMinor, e.currency)}</td><td>${esc(dateTime(e.earliest))} bis ${esc(dateTime(e.latest))}</td><td>${e.confirmed ? 'ja' : 'nein'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Noch keine Rückgänge erkannt. Die Erkennung startet mit dem automatischen Abruf.</div>'}</div>`;
};
V.verlauf = async () => {
  const s = await loadSeries(); const rows = [];
  for (const [id, pts] of Object.entries(s)) for (let i = 1; i < pts.length; i++) rows.push({ id, t: pts[i][0], m: pts[i][1], d: pts[i][1] - pts[i - 1][1] });
  rows.sort((a, b) => b.t.localeCompare(a.t));
  const J = Object.fromEntries(DB.live.jackpots.map(x => [x.jackpotId, x]));
  return `<h1>Verlauf</h1><p class="lead">Alle beobachteten Wertänderungen, neueste zuerst. Gespeichert wird jede Änderung; unveränderte Abrufe stehen im Abrufprotokoll des Quellenmonitors.</p>
  ${rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Zeitpunkt</th><th>Jackpot</th><th>Casino oder Netzwerk</th><th class="n">Neuer Stand</th><th class="n">Veränderung</th></tr></thead><tbody>${rows.slice(0, 300).map(r => { const x = J[r.id]; const cur = x?.currency || 'EUR'; return `<tr data-href="#jackpot/${esc(r.id)}"><td>${esc(dateTime(r.t))}</td><td>${esc(x?.name || r.id)}</td><td>${esc(x ? ownerName(x) : '')}</td><td class="n">${money(r.m, cur)}</td><td class="n ${r.d >= 0 ? 'up' : 'down'}">${delta(r.d, cur)}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Bisher gibt es je Jackpot erst eine Beobachtung. Änderungen erscheinen, sobald der automatische Abruf läuft.</div>'}`;
};
V.casinos = () => {
  const q = F.q.toLowerCase(), type = F.ctype || '', cc = F.ccountry || '';
  const per = {}; DB.live.jackpots.forEach(x => sitesOf(x).forEach(c => per[c.id] = (per[c.id] || 0) + 1));
  const list = DB.casinos.filter(c => (!type || c.type === type) && (!cc || c.country === cc) && (!q || (c.name + ' ' + c.city + ' ' + c.operator).toLowerCase().includes(q))).sort((a, b) => (a.country + a.city).localeCompare(b.country + b.city, 'de'));
  const byC = {}; DB.casinos.forEach(c => { const k = c.country; byC[k] ||= { n: 0, j: 0 }; byC[k].n++; if (per[c.id]) byC[k].j++; });
  return `<h1>Casinos</h1><p class="lead">${nf0.format(DB.casinos.length)} erfasste Casinos und Schiffs-Casinos. Die Liste ist nicht vollständig für Europa; je Land steht unten, was belegt ist.</p>
  <div class="kpis">${Object.entries(byC).map(([k, v]) => kpi(CN[k] || k, nf0.format(v.n), `${v.j} mit veröffentlichten Ständen`)).join('')}</div>
  <div class="filters"><label>Art<select data-f="ctype">${opt('', 'Alle')}${opt('land', 'Landbasiert', type)}${opt('schiff', 'Schiff / Fähre', type)}</select></label><label>Land<select data-f="ccountry">${opt('', 'Alle')}${Object.keys(byC).map(k => opt(k, CN[k] || k, cc)).join('')}</select></label></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Casino</th><th>Land</th><th>Stadt</th><th>Betreiber</th><th class="n">Jackpots</th><th>Jackpot-Daten</th><th>Geprüft</th></tr></thead><tbody>
  ${list.map(c => `<tr data-href="#casino/${esc(c.id)}"><td><b>${esc(c.name)}</b>${c.type === 'schiff' ? ' <span class="tag">Schiff</span>' : ''}</td><td data-l="Land">${esc(c.country)}</td><td data-l="Stadt">${esc(c.city)}</td><td data-l="Betreiber">${esc(c.operator)}</td><td class="n">${per[c.id] || 0}</td><td data-l="Daten">${esc(per[c.id] ? 'Veröffentlichte Stände' : (c.jackpotStatus || 'Keine öffentlichen Jackpotstände gefunden'))}</td><td data-l="Geprüft">${esc(date(c.lastVerified))}</td></tr>`).join('')}</tbody></table></div>`;
};
V.casino = id => {
  const c = C[id]; if (!c) return '<div class="empty">Casino nicht gefunden.</div>';
  const js = DB.live.jackpots.filter(x => x.casinoId === id || (N[x.networkId]?.casinoIds || []).includes(id));
  const ps = DB.payouts.filter(p => p.casinoId === id).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const srcs = DB.sources.filter(s => s.defaultOwner === id || js.some(x => x.sourceId === s.id));
  const d = describe(ps.map(p => p.amountMinor));
  return `<p><a href="#casinos">← Casinos</a></p><h1>${esc(c.name)}</h1><p class="lead">${esc(c.city)}, ${esc(CN[c.country] || c.country)} · ${esc(c.operator)}</p>
  <div class="grid2"><div class="panel"><h2>Stammdaten</h2><dl class="dl">
   <dt>Betreiber</dt><dd>${esc(c.operator)}</dd><dt>Art</dt><dd>${c.type === 'schiff' ? 'Schiff / Fähre' : 'Landbasiert'}</dd>${c.ships ? `<dt>Schiffe</dt><dd>${esc(c.ships)}</dd>` : ''}
   <dt>Stadt</dt><dd>${esc(c.city)}</dd><dt>Adresse</dt><dd>${esc(c.address || 'Nicht verfügbar')}</dd><dt>Koordinaten</dt><dd>${c.lat != null ? `${esc(c.lat)}, ${esc(c.lon)}${c.coordsApprox ? ' (ungefähr)' : ''}` : 'Nicht verfügbar'}</dd>
   <dt>Webseite</dt><dd>${link(c.website, c.website || '')}</dd><dt>Lizenzstatus</dt><dd>${esc(c.licenceStatus || 'Nicht verfügbar')}</dd><dt>Aufsicht</dt><dd>${esc(c.authority || 'Nicht verfügbar')}</dd><dt>Lizenzquelle</dt><dd>${link(c.licenceSource, 'Beleg')}</dd>
   <dt>Betriebsstatus</dt><dd>${esc(c.status)}</dd><dt>Jackpot-Daten</dt><dd>${esc(js.length ? 'Veröffentlichte Stände' : c.jackpotStatus || 'Keine öffentlichen Jackpotstände gefunden')}</dd><dt>Letzte Prüfung</dt><dd>${esc(date(c.lastVerified))}</dd>${c.note ? `<dt>Hinweis</dt><dd>${esc(c.note)}</dd>` : ''}</dl></div>
   <div class="panel"><h2>Datenquellen</h2>${srcs.length ? srcs.map(s => `<p><span class="dot s-${statusColor(s)}"></span>${link(s.url, s.label)} · ${esc(s.status || '')} · zuletzt erfolgreich ${esc(rel(s.lastSuccessAt))}</p>`).join('') : '<p class="meta">Keine angebundene Quelle.</p>'}
   ${c.lat != null ? `<h3 style="margin-top:12px">Lage</h3><div id="minimap" style="height:200px;border-radius:10px"></div>` : ''}</div></div>
  <div class="panel"><h2>Jackpot-Anlagen (${js.length})</h2>${liveTable(js)}</div>
  <div class="panel"><h2>Veröffentlichte Auszahlungen (${ps.length})</h2>${d.n ? `<p class="meta">Mittelwert ${money(Math.round(d.mean), ps[0].currency)} · Median ${money(Math.round(d.median), ps[0].currency)} · Maximum ${money(d.max, ps[0].currency)}</p>` : ''}${payoutTable(ps.slice(0, 100))}</div>`;
};
V.casino.after = id => { const c = C[id]; if (c?.lat != null && window.L && $('#minimap')) { const m = L.map('minimap', { attributionControl: true, zoomControl: false }).setView([c.lat, c.lon], 11); tiles(m); L.circleMarker([c.lat, c.lon], { radius: 7, color: '#D4AF37' }).addTo(m); } };
V.jackpot = async id => {
  const x = DB.live.jackpots.find(y => y.jackpotId === id); if (!x) return '<div class="empty">Jackpot nicht gefunden.</div>';
  await loadSeries();
  const ps = payoutsOf(x), ev = eventsOf(x), v = ps.filter(p => p.currency === x.currency).map(p => p.amountMinor), d = describe(v), s = S[x.sourceId], q = quality(x), pts = DB.series[id] || [];
  const t = ps.map(p => Date.parse(p.date + 'T' + (p.time || '12:00') + ':00Z')).sort((a, b) => a - b), gaps = describe(t.slice(1).map((v2, i) => (v2 - t[i]) / 864e5));
  let rate = null; if (pts.length > 1) { let up = 0, h = 0; for (let i = 1; i < pts.length; i++) { const dm = pts[i][1] - pts[i - 1][1], dh = (Date.parse(pts[i][0]) - Date.parse(pts[i - 1][0])) / 36e5; if (dm > 0) { up += dm; h += dh; } } rate = h ? up / h : null; }
  const stat = (l, val) => `<div class="kpi"><span>${l}</span><b>${val}</b></div>`;
  const M = m => m == null ? 'Nicht verfügbar' : money(Math.round(m), x.currency);
  return `<p><a href="#live">← Live-Stände</a></p><h1>${esc(x.name)}</h1><p class="lead">${esc(ownerName(x))}${x.networkId ? ` · Netzwerk mit ${sitesOf(x).length} bestätigten Standorten${sitesOf(x).length ? ': ' + esc(sitesOf(x).map(c => c.city).join(', ')) : ''}` : ''} · ${esc(fam(x.name))}</p>
  <div class="kpis">${kpi('Aktueller Stand', money(x.amountMinor, x.currency), 'abgerufen ' + esc(rel(x.fetchedAt)), 'gold')}${kpi('Letzte Änderung', x.lastChangedAt ? esc(rel(x.lastChangedAt)) : 'Nicht verfügbar', x.prevAmountMinor != null ? delta(x.amountMinor - x.prevAmountMinor, x.currency) : '')}${kpi('Beobachtungen', nf0.format(pts.length), basisTier(pts.length))}${kpi('Datenqualität', q ? q.score + ' / 100' : 'Nicht auswertbar', q ? esc(q.label) : '')}</div>
  ${x.tier ? tierPanel(x) : ''}
  <div class="panel"><h2>Verlauf des Stands</h2><div class="seg" role="group" aria-label="Zeitraum">${[['1', '24 Std.'], ['7', '7 Tage'], ['30', '30 Tage'], ['90', '90 Tage'], ['182', '6 Monate'], ['365', '1 Jahr'], ['1095', '3 Jahre'], ['all', 'Gesamt']].map(([k, t2]) => `<button data-range="${k}" aria-pressed="${settings.range === k}">${t2}</button>`).join('')}</div>
   <div id="ch-line" class="chart" style="margin-top:10px"></div><p class="meta">Goldene Linie: beobachtete Stände. Lücken über 6 Std. ohne Messwert werden nicht verbunden. Rot: vermutete Resets (Schätzwert). Grün: veröffentlichte Auszahlungen.</p></div>
  <div class="panel"><h2>Statistik der veröffentlichten Auszahlungen</h2>${d.n ? `<div class="kpis">${[['Anzahl', d.n], ['Mittelwert', M(d.mean)], ['Median', M(d.median)], ['Minimum', M(d.min)], ['Maximum', M(d.max)], ['Std.-Abw.', M(d.sd)], ['Varianz', d.variance != null ? nf0.format(d.variance / 1e4) : 'Nicht verfügbar'], ['Unteres Quartil', M(d.p25)], ['Oberes Quartil', M(d.p75)], ['IQR', M(d.iqr)], ['P10', M(d.p10)], ['P90', M(d.p90)], ['P95', M(d.p95)], ['P99', M(d.p99)], ['Ø Tage dazwischen', gaps.n ? nf1.format(gaps.mean) : '–'], ['Median Tage', gaps.n ? nf1.format(gaps.median) : '–'], ['Kürzestes Intervall', gaps.n ? nf1.format(gaps.min) + ' Tage' : '–'], ['Längstes Intervall', gaps.n ? nf1.format(gaps.max) + ' Tage' : '–']].map(([a, b]) => stat(a, b)).join('')}</div>` : '<div class="empty">Für diese Anlage ist keine veröffentlichte Auszahlung bekannt. Es werden keine Werte erfunden.</div>'}
   <p class="meta">Wachstum laut Beobachtung: ${rate != null ? money(Math.round(rate), x.currency) + ' je Stunde, ' + money(Math.round(rate * 24), x.currency) + ' je Tag' : 'Nicht verfügbar (zu wenige Messungen)'}.</p>
   ${d.n >= MIN_N.percentile ? `<p>Perzentilposition des aktuellen Stands: <b>${pct(pctPos(v, x.amountMinor))}</b> der veröffentlichten Auszahlungen liegen darunter. Das ist keine Wahrscheinlichkeit.</p>` : ''}
   <div class="grid2"><div><h3>Histogramm</h3><div id="ch-jh" class="chart sm"></div></div><div><h3>Verteilungsfunktion</h3><div id="ch-cdf" class="chart sm"></div></div></div></div>
  <div class="panel"><h2>Vermutete Resets (${ev.length})</h2>${ev.length ? `<table class="stack"><tbody>${ev.map(e => `<tr><td><b>Vermuteter Reset</b> (keine bestätigte Auszahlung)<div class="meta">${esc(e.type)}</div></td><td class="n">${money(e.lastBefore.amountMinor, e.currency)} → ${money(e.firstAfter.amountMinor, e.currency)}</td><td>${esc(dateTime(e.earliest))} bis ${esc(dateTime(e.latest))}</td></tr>`).join('')}</tbody></table>` : '<p class="meta">Keine.</p>'}</div>
  <div class="panel"><h2>Quelle</h2><p>${link(s?.url, s?.label)} · <span class="dot s-${statusColor(s)}"></span>${esc(s?.status || '')} · Abrufintervall ${s?.intervalMin ? s.intervalMin + ' Min.' : 'manuell'} · Rohwert „${esc(x.rawValue)}“ · Prüfung: ${esc(x.validationStatus)}</p>
   ${q ? `<h3>Datenqualität im Detail</h3><div class="bars">${q.parts.map(p => `<div class="b"><span>${esc(p.name)} (Gewicht ${nf0.format(p.weight * 100)} %)<i style="width:${p.value}%"></i></span><span class="num">${p.value}</span></div>`).join('')}</div><p class="meta">Bewertet nur die Daten, nie eine Gewinnchance.</p>` : ''}</div>`;
};
V.jackpot.after = id => {
  const x = DB.live.jackpots.find(y => y.jackpotId === id); if (!x || !window.echarts) return;
  const cur = x.currency, days = settings.range === 'all' ? Infinity : Number(settings.range), from = Date.now() - days * 864e5;
  const pts = (DB.series[id] || []).filter(p => Date.parse(p[0]) >= from), data = [];
  pts.forEach((p, i) => { if (i && Date.parse(p[0]) - Date.parse(pts[i - 1][0]) > 6 * 36e5) data.push([p[0], null]); data.push([p[0], p[1] / 100]); });
  const ev = eventsOf(x).map(e => [e.lastBefore.at, e.lastBefore.amountMinor / 100]), ps = payoutsOf(x).map(p => [p.date + 'T' + (p.time || '12:00') + ':00Z', p.amountMinor / 100]);
  const ch = echarts.init($('#ch-line'));
  ch.setOption(base({ tooltip: { trigger: 'axis', formatter: a => a.filter(q => q.value[1] != null).map(q => `${esc(dateTime(new Date(q.value[0]).toISOString()))}<br>${esc(q.seriesName)}: ${money(Math.round(q.value[1] * 100), cur)}`).join('<br>') },
    xAxis: { type: 'time', axisLabel: { color: '#94A3B8', formatter: v => date(new Date(v).toISOString()) } }, yAxis: { type: 'value', scale: true, axisLabel: { color: '#94A3B8', formatter: v => axis(v, cur) }, splitLine: { lineStyle: { color: '#263449' } } },
    dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 4, borderColor: '#263449', textStyle: { color: '#94A3B8' } }], legend: { textStyle: { color: '#94A3B8' }, top: 0 },
    series: [{ name: 'Stand', type: 'line', data, showSymbol: data.length < 3, connectNulls: false, lineStyle: { color: '#D4AF37' }, itemStyle: { color: '#D4AF37' } }, { name: 'Vermuteter Reset (Schätzwert)', type: 'scatter', data: ev, itemStyle: { color: '#EF4444' } }, { name: 'Veröffentlichte Auszahlung', type: 'scatter', data: ps, itemStyle: { color: '#22C55E' } }] }));
  const v = payoutsOf(x).filter(p => p.currency === cur).map(p => p.amountMinor / 100);
  if (v.length >= MIN_N.histogram) histogram('#ch-jh', v, cur); else emptyChart('#ch-jh', `Zu wenige Auszahlungen (n = ${v.length}, nötig ${MIN_N.histogram})`);
  if (v.length >= MIN_N.percentile) { const s2 = [...v].sort((a, b) => a - b); const c2 = echarts.init($('#ch-cdf')); c2.setOption(base({ xAxis: { type: 'value', axisLabel: { color: '#94A3B8', formatter: q => axis(q, cur) } }, yAxis: { type: 'value', max: 1, axisLabel: { color: '#94A3B8', formatter: q => pct(q) } }, tooltip: { trigger: 'axis', formatter: a => `${money(Math.round(a[0].value[0] * 100), cur)}: ${pct(a[0].value[1])}` }, series: [{ type: 'line', step: 'end', data: s2.map((q, i) => [q, (i + 1) / s2.length]), lineStyle: { color: '#38BDF8' }, showSymbol: false }] })); }
  else emptyChart('#ch-cdf', `Zu wenige Auszahlungen (n = ${v.length}, nötig ${MIN_N.percentile})`);
};
const base = o => Object.assign({ backgroundColor: 'transparent', textStyle: { fontFamily: 'Inter, system-ui, sans-serif', color: '#F1F5F9' }, grid: { left: 12, right: 20, top: 34, bottom: 46, containLabel: true }, tooltip: { backgroundColor: '#151F30', borderColor: '#263449', textStyle: { color: '#F1F5F9' } } }, o, { tooltip: Object.assign({ backgroundColor: '#151F30', borderColor: '#263449', textStyle: { color: '#F1F5F9' } }, o.tooltip || {}) });
const emptyChart = (sel, t) => { const el = $(sel); if (el) el.innerHTML = `<div class="empty" style="height:100%;display:grid;place-items:center">${esc(t)}</div>`; };
function histogram(sel, v, cur) {
  const lo = Math.min(...v), hi = Math.max(...v), n = Math.min(20, Math.max(5, Math.ceil(Math.sqrt(v.length)))), w = (hi - lo) / n || 1;
  const bins = Array.from({ length: n }, (_, i) => ({ a: lo + i * w, b: lo + (i + 1) * w, c: 0 })); v.forEach(x => bins[Math.min(n - 1, Math.floor((x - lo) / w))].c++);
  echarts.init($(sel)).setOption(base({ xAxis: { type: 'category', data: bins.map(b => axis(b.a, cur)), axisLabel: { color: '#94A3B8' } }, yAxis: { type: 'value', axisLabel: { color: '#94A3B8' }, splitLine: { lineStyle: { color: '#263449' } } },
    tooltip: { trigger: 'axis', formatter: a => { const b = bins[a[0].dataIndex]; return `${money(Math.round(b.a * 100), cur)} bis ${money(Math.round(b.b * 100), cur)}: ${b.c}`; } }, series: [{ type: 'bar', data: bins.map(b => b.c), itemStyle: { color: '#D4AF37' } }] }));
}
function heatmap(sel, ps) {
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], cells = {};
  ps.forEach(p => { const d = new Date(p.date + 'T12:00:00Z'), wd = (d.getUTCDay() + 6) % 7, h = Number(p.time.slice(0, 2)); const k = wd + '-' + h; cells[k] = (cells[k] || 0) + 1; });
  const data = []; for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) data.push([h, d, cells[d + '-' + h] || 0]);
  echarts.init($(sel)).setOption(base({ xAxis: { type: 'category', data: [...Array(24).keys()].map(h => h + ' Uhr'), axisLabel: { color: '#94A3B8' } }, yAxis: { type: 'category', data: days, axisLabel: { color: '#94A3B8' } }, visualMap: { min: 0, max: Math.max(...data.map(x => x[2]), 1), show: false, inRange: { color: ['#101827', '#D4AF37'] } },
    tooltip: { formatter: p => `${days[p.value[1]]}, ${p.value[0]}–${p.value[0] + 1} Uhr: ${p.value[2]} veröffentlichte Gewinne` }, series: [{ type: 'heatmap', data }] }));
}
let map = null;
function tiles(m) {
  if (settings.osm) L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' }).addTo(m);
}
V.karte = () => `<h1>Europakarte</h1><p class="lead">Markerfarbe = Datenstatus: grün aktuell, gelb verzögert, orange eingeschränkt, rot fehlerhaft, grau keine öffentlichen Stände. Schiffs-Casinos haben keinen festen Standort und fehlen auf der Karte.</p>
  <div class="filters"><label>Land<select data-f="mcountry">${opt('', 'Alle')}${uniq(DB.casinos.filter(c => c.lat != null).map(c => c.country)).map(c => opt(c, CN[c] || c, F.mcountry)).join('')}</select></label>
  <label>Betreiber<select data-f="moperator">${opt('', 'Alle')}${uniq(DB.casinos.filter(c => c.lat != null).map(c => c.operator)).map(c => opt(c, c, F.moperator)).join('')}</select></label>
  <label>Daten<select data-f="mdata">${opt('', 'Alle')}${opt('ja', 'mit Jackpotständen', F.mdata)}${opt('nein', 'ohne Jackpotstände', F.mdata)}</select></label>
  <label>Jackpot-Anlage<select data-f="msystem">${opt('', 'Alle')}${uniq(DB.live.jackpots.map(x => fam(x.name))).map(c => opt(c, c, F.msystem)).join('')}</select></label>
  <label>Umkreis<select data-f="radius">${opt('', 'beliebig')}${[25, 50, 100, 150, 250, 500, 1000].map(r => opt(r, km(r), F.radius)).join('')}</select></label><button class="btn" data-act="geo" type="button">Meinen Standort nutzen</button></div>
  <div id="map" role="region" aria-label="Karte der Casinos"></div>`;
V.karte.after = () => {
  if (!window.L) return emptyChart('#map', 'Kartenbibliothek nicht geladen');
  map = L.map('map', { preferCanvas: true }).setView([48.5, 9], 5); tiles(map);
  const cl = L.markerClusterGroup ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 }) : L.layerGroup();
  const col = { green: '#22C55E', yellow: '#EAB308', orange: '#F59E0B', red: '#EF4444', grey: '#64748B' };
  const h = home();
  DB.casinos.filter(c => c.lat != null && (!F.mcountry || c.country === F.mcountry) && (!F.moperator || c.operator === F.moperator)).forEach(c => {
    const js = DB.live.jackpots.filter(x => x.casinoId === c.id || (N[x.networkId]?.casinoIds || []).includes(c.id));
    if (F.mdata === 'ja' && !js.length) return; if (F.mdata === 'nein' && js.length) return; if (F.msystem && !js.some(x => fam(x.name) === F.msystem)) return;
    const d = h ? hav(h, c) : null; if (F.radius && h && d > Number(F.radius)) return;
    const st = js.length ? statusColor(S[js[0].sourceId]) : 'grey';
    const mk = L.circleMarker([c.lat, c.lon], { radius: 8, color: '#080D17', weight: 1.5, fillColor: col[st], fillOpacity: .95 });
    mk.bindPopup(`<b>${esc(c.name)}</b><br>${esc(c.address || c.city)}, ${esc(CN[c.country] || c.country)}<br>${esc(c.operator)}<br>${js.length ? js.slice(0, 5).map(x => `${esc(x.name)}: ${money(x.amountMinor, x.currency)}`).join('<br>') + (js.length > 5 ? `<br>und ${js.length - 5} weitere` : '') : 'Keine öffentlichen Jackpotstände'}<br><span style="color:#94A3B8">Datenstand: ${esc(js.length ? rel(js[0].fetchedAt) : 'Nicht verfügbar')}${d != null ? ' · ' + km(d) + ' Luftlinie' : ''}</span><br><a href="#casino/${esc(c.id)}">Details</a>${safeUrl(c.website) ? ` · <a href="${esc(c.website)}" target="_blank" rel="noopener">Webseite</a>` : ''}`);
    cl.addLayer(mk);
  });
  map.addLayer(cl);
  if (h) { L.circleMarker([h.lat, h.lon], { radius: 6, color: '#38BDF8' }).addTo(map); if (F.radius) L.circle([h.lat, h.lon], { radius: Number(F.radius) * 1000, color: '#38BDF8', fill: false }).addTo(map); }
};
// ---------- Stufen ----------
// Tabelle: je Anlage und Standort die Standardstufen. Fehlt eine Stufe in der Quelle, steht „nicht veröffentlicht“.
const tierCell = (xs, t) => { const y = xs.find(z => z.tier === t); return y ? `<a href="#jackpot/${esc(y.jackpotId)}">${money(y.amountMinor, y.currency)}</a>` : '<span class="meta">nicht veröffentlicht</span>'; };
function tierGroups(list) { const g = new Map(); list.filter(x => x.tier).forEach(x => { const k = sysKey(x); if (!g.has(k)) g.set(k, []); g.get(k).push(x); }); return [...g.values()]; }
function tierMatrix(list = filtered()) {
  const groups = tierGroups(list).sort((a, b) => Math.max(...b.map(x => x.amountMinor)) - Math.max(...a.map(x => x.amountMinor)));
  return `<div class="panel"><h2>Stufen je Anlage und Standort (${groups.length})</h2><p class="meta">Jede Stufe hat ihren eigenen Stand und Verlauf. „nicht veröffentlicht“ heißt: Die Quelle zeigt diese Stufe nicht. Ob es sie an der Anlage gibt, ist damit nicht gesagt. Werte werden nie ergänzt oder geschätzt.</p>
  ${groups.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Anlage</th><th>Casino oder Netzwerk</th>${STD_TIERS.map(t => `<th class="n">${TIER_NAME[t]}</th>`).join('')}<th>Weitere Stufen</th></tr></thead><tbody>
  ${groups.map(xs => { const x = xs[0], other = xs.filter(z => z.tier === 'other'); return `<tr><td><b>${esc(x.system || x.name)}</b></td><td data-l="Casino">${esc(ownerName(x))}</td>${STD_TIERS.map(t => `<td class="n" data-l="${TIER_NAME[t]}">${tierCell(xs, t)}</td>`).join('')}<td data-l="Weitere">${other.length ? other.map(z => `<a href="#jackpot/${esc(z.jackpotId)}">${esc(z.tierLabel)}: ${money(z.amountMinor, z.currency)}</a>`).join('<br>') : '–'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Keine Anlage mit Stufenangabe in dieser Auswahl.</div>'}</div>`;
}
function tierPanel(x) {
  const xs = siblings(x);
  return `<div class="panel"><h2>Stufen dieser Anlage</h2><div class="kpis">${STD_TIERS.map(t => { const y = xs.find(z => z.tier === t); return y ? kpi(TIER_NAME[t] + (y.jackpotId === x.jackpotId ? ' (diese Seite)' : ''), money(y.amountMinor, y.currency), `<a href="#jackpot/${esc(y.jackpotId)}">Verlauf</a>`, y.jackpotId === x.jackpotId ? 'gold' : '') : kpi(TIER_NAME[t], 'nicht veröffentlicht', 'Quelle zeigt diese Stufe nicht'); }).join('')}${xs.filter(z => z.tier === 'other').map(y => kpi(y.tierLabel, money(y.amountMinor, y.currency), `<a href="#jackpot/${esc(y.jackpotId)}">Verlauf</a>`)).join('')}</div>
  <p class="meta">Jede Stufe wird getrennt erfasst. Ein Rückgang wird pro Stufe als vermuteter Reset markiert, nie als bestätigte Auszahlung.</p></div>`;
}
// Aktuelle Stände je Stufe (beschreibend, getrennt nach Währung) und vermutete Resets je Stufe
function tierRows(list) {
  const g = {}; list.filter(x => !x.floor).forEach(x => { const k = tierKey(x) + '|' + x.currency; (g[k] ||= []).push(x.amountMinor); });
  return TIER_ORDER.flatMap(t => Object.keys(g).filter(k => k.startsWith(t + '|')).sort().map(k => ({ t, cur: k.split('|')[1], d: describe(g[k]) })));
}
function tierStats() {
  const rows = tierRows(DB.live.jackpots), evc = {}; DB.events.forEach(e => { const k = e.tier || DB.live.jackpots.find(j => j.jackpotId === e.jackpotId)?.tier || 'ohne'; evc[k] = (evc[k] || 0) + 1; });
  return `<div class="panel"><h2>Aktuelle Stände je Stufe</h2><p class="meta">Beschreibt die zuletzt veröffentlichten Stände aller Anlagen, getrennt nach Stufe und Währung. Keine Aussage über Gewinnchancen.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Stufe</th><th>Währung</th><th class="n">Anzahl</th><th class="n">Median</th><th class="n">Mittelwert</th><th class="n">Min</th><th class="n">Max</th><th class="n">P25</th><th class="n">P75</th><th class="n">Vermutete Resets</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(TIER_NAME[r.t])}</b></td><td data-l="Währung">${esc(r.cur)}</td><td class="n" data-l="Anzahl">${r.d.n}</td><td class="n" data-l="Median">${money(Math.round(r.d.median), r.cur)}</td><td class="n" data-l="Mittelwert">${money(Math.round(r.d.mean), r.cur)}</td><td class="n" data-l="Min">${money(r.d.min, r.cur)}</td><td class="n" data-l="Max">${money(r.d.max, r.cur)}</td><td class="n" data-l="P25">${money(Math.round(r.d.p25), r.cur)}</td><td class="n" data-l="P75">${money(Math.round(r.d.p75), r.cur)}</td><td class="n" data-l="Resets">${evc[r.t] || 0}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function tierCompare(list) {
  const rows = tierRows(list);
  return rows.length ? `<div class="panel"><h2>Vergleich je Stufe</h2><p class="meta">Spanne der aktuellen Stände je Stufe in dieser Auswahl. Die Perzentilposition je Anlage steht in der Tabelle darunter.</p><div class="kpis">${rows.map(r => kpi(`${TIER_NAME[r.t]} · ${r.cur} (${r.d.n})`, money(Math.round(r.d.median), r.cur), `Median · ${money(r.d.min, r.cur)} bis ${money(r.d.max, r.cur)}`)).join('')}</div></div>` : '';
}
V.anlagen = () => {
  const g = {}; DB.live.jackpots.forEach(x => { const f = fam(x.name); (g[f] ||= []).push(x); });
  const rows = Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  return `<h1>Jackpot-Anlagen</h1><p class="lead">Systeme, wie sie in den Quellen benannt sind. Die Zuordnung zu einem System erfolgt nur über den veröffentlichten Namen; Hersteller nur, wenn belegt.</p>
  <div class="panel"><h2>Netzwerke</h2><div class="scroll"><table class="stack"><thead><tr><th>Netzwerk</th><th>Typ</th><th>Hersteller</th><th>Bestätigte Standorte</th><th>Regeln / Beleg</th></tr></thead><tbody>${DB.networks.map(n => `<tr><td><b>${esc(n.name)}</b>${n.note ? `<div class="meta">${esc(n.note)}</div>` : ''}</td><td>${esc(n.type)}</td><td>${esc(n.manufacturer || 'Nicht verfügbar')}</td><td>${n.casinoIds.length ? esc(n.casinoIds.map(id => C[id]?.city || id).join(', ')) : 'Nicht bestätigt'}</td><td>${link(n.verifiedRulesSource, 'Beleg')}</td></tr>`).join('')}</tbody></table></div></div>
  ${tierMatrix()}
  <div class="panel"><h2>Systeme</h2><div class="scroll"><table class="stack"><thead><tr><th>System</th><th class="n">Jackpots</th><th class="n">Casinos</th><th>Länder</th><th class="n">Höchster Stand</th></tr></thead><tbody>
  ${rows.map(([f, xs]) => { const top = [...xs].sort((a, b) => b.amountMinor - a.amountMinor)[0]; return `<tr data-sys="${esc(f)}"><td><b>${esc(f)}</b></td><td class="n">${xs.length}</td><td class="n">${new Set(xs.flatMap(x => sitesOf(x).map(c => c.id))).size}</td><td>${esc(uniq(xs.map(countryOf)).join(', '))}</td><td class="n">${money(top.amountMinor, top.currency)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
};
function sourceBars() { const cnt = {}; DB.sources.forEach(s => { const c = statusColor(s); cnt[c] = (cnt[c] || 0) + 1; }); const n = DB.sources.length || 1;
  return `<div class="bars">${Object.entries(statusLabel).map(([k, t]) => `<div class="b"><span><span class="dot s-${k}"></span>${esc(t)}<i style="width:${(cnt[k] || 0) / n * 100}%;background:var(--${k === 'grey' ? 'grey' : k})"></i></span><span class="num">${cnt[k] || 0}</span></div>`).join('')}</div>`; }
V.quellen = () => {
  const ss = DB.sources, h = DB.health || {};
  const ok = ss.filter(s => statusColor(s) === 'green').length, bad = ss.filter(s => statusColor(s) === 'red').length, old = ss.filter(s => ['yellow', 'orange'].includes(statusColor(s))).length;
  const ms = ss.filter(s => s.avgMs).map(s => s.avgMs);
  return `<h1>Quellenmonitor</h1><p class="lead">Technischer Zustand aller Datenquellen. Aktualität wird am dokumentierten Intervall der Quelle gemessen. Schreibende Verwaltung erfolgt nur über Repository-Workflows, nicht über diese Seite.</p>
  <div class="kpis">${kpi('Quellen gesamt', ss.length)}${kpi('Funktionierend', ok)}${kpi('Verzögert / eingeschränkt', old)}${kpi('Fehlerhaft', bad)}${kpi('Ø Abrufdauer', ms.length ? nf1.format(ms.reduce((a, b) => a + b, 0) / ms.length / 1000) + ' s' : 'Nicht verfügbar')}${kpi('Letzter Lauf', esc(rel(h.lastRunAt)), esc(dateTime(h.lastRunAt)))}${kpi('Unplausible Werte', '<span id="qcount">…</span>', 'in Quarantäne')}${kpi('Strukturwarnungen', ss.filter(s => s.structureWarning).length)}</div>
  <div class="scroll"><table class="stack"><thead><tr><th>Quelle</th><th>Status</th><th>Datenstatus</th><th class="n">Intervall</th><th class="n">Erfolgsquote</th><th class="n">Fehler in Folge</th><th class="n">Ø Dauer</th><th>Letzter Abruf</th><th>Letzter Erfolg</th><th>Letzte Änderung</th><th>Nächster Abruf</th><th>Letzter Fehler</th><th>Nutzungsgrundlage</th></tr></thead><tbody>
  ${ss.map(s => { const c = statusColor(s); return `<tr><td><b>${link(s.url, s.label)}</b><div class="meta">${esc(s.adapter)} · ${esc(s.method)}</div></td><td data-l="Status"><span class="dot s-${c}"></span>${esc(statusLabel[c])}</td><td data-l="Datenstatus">${esc(s.status || 'Noch nicht geprüft')}${s.structureWarning ? `<div class="meta down">${esc(s.structureWarning)}</div>` : ''}</td><td class="n" data-l="Intervall">${s.intervalMin ? s.intervalMin + ' Min.' : 'manuell'}</td><td class="n" data-l="Erfolgsquote">${s.attempts ? pct(s.successes / s.attempts) : 'Nicht verfügbar'}</td><td class="n" data-l="Fehler in Folge">${s.consecutiveErrors ?? 0}</td><td class="n" data-l="Dauer">${s.avgMs ? nf1.format(s.avgMs / 1000) + ' s' : '–'}</td><td data-l="Letzter Abruf">${esc(rel(s.lastFetchAt))}</td><td data-l="Letzter Erfolg">${esc(rel(s.lastSuccessAt))}</td><td data-l="Letzte Änderung">${esc(rel(s.lastChangeAt))}</td><td data-l="Nächster Abruf">${s.nextDueAt ? esc(dateTime(s.nextDueAt)) : 'beim nächsten Lauf'}</td><td data-l="Fehler">${esc(s.lastError || '–')}</td><td data-l="Grundlage"><span class="meta">${esc(s.usageBasis || '')}</span></td></tr>`; }).join('')}</tbody></table></div>
  <p class="meta">Speicherverbrauch und Größe der Archive stehen im wöchentlichen Bericht des Repositorys. GitHub-Actions-Status: siehe Reiter „Actions“ im Repository.</p>`;
};
V.quellen.after = async () => { const q = await j('quarantine.json', []); const el = $('#qcount'); if (el) el.textContent = nf0.format(q.length); };
// ---------- Export (Abschnitt 25) ----------
const csvCell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function toCSV(rows, cols, de) { return '﻿' + [cols.map(c => c[0]).join(';'), ...rows.map(r => cols.map(([, f, type]) => { let v = f(r); if (type === 'money' && v != null) v = de ? nf2.format(v / 100) : (v / 100).toFixed(2); if (type === 'num' && v != null && de) v = String(v).replace('.', ','); return csvCell(v); }).join(';'))].join('\r\n'); }
const EXPORTS = {
  casinos: ['Casino-Datenbank', () => DB.casinos, [['id', c => c.id], ['name', c => c.name], ['typ', c => c.type], ['land', c => c.country], ['stadt', c => c.city], ['betreiber', c => c.operator], ['lat', c => c.lat, 'num'], ['lon', c => c.lon, 'num'], ['webseite', c => c.website], ['lizenzstatus', c => c.licenceStatus], ['aufsicht', c => c.authority], ['lizenzquelle', c => c.licenceSource], ['status', c => c.status], ['jackpotdaten', c => c.jackpotStatus], ['geprueft', c => c.lastVerified]]],
  live: ['Aktuelle Jackpotstände', () => DB.live.jackpots, [['jackpotId', x => x.jackpotId], ['name', x => x.name], ['stufe', x => x.tier || 'ohne'], ['stufe_original', x => x.tierLabel], ['anlage', x => x.system], ['casinoId', x => x.casinoId], ['networkId', x => x.networkId], ['betrag', x => x.amountMinor, 'money'], ['waehrung', x => x.currency], ['abgerufen_utc', x => x.fetchedAt], ['quelle_aktualisiert', x => x.sourceUpdatedAt], ['letzte_aenderung_utc', x => x.lastChangedAt], ['quelle', x => x.sourceId], ['quellenstatus', x => S[x.sourceId]?.status], ['quelle_url', x => S[x.sourceId]?.url], ['pruefung', x => x.validationStatus]]],
  anlagen: ['Jackpot-Anlagen', () => DB.live.jackpots, [['jackpotId', x => x.jackpotId], ['name', x => x.name], ['system', x => fam(x.name)], ['kategorie', x => x.networkId ? 'Netzwerk' : 'Einzelstandort'], ['casino_oder_netzwerk', x => ownerName(x)], ['waehrung', x => x.currency], ['quelle', x => x.sourceId]]],
  payouts: ['Veröffentlichte Auszahlungen', () => DB.payouts, [['payoutId', p => p.payoutId], ['casinoId', p => p.casinoId], ['name', p => p.name], ['betrag', p => p.amountMinor, 'money'], ['waehrung', p => p.currency], ['datum', p => p.date], ['uhrzeit', p => p.time], ['status', p => p.status], ['quelle', p => p.source], ['quelle_url', p => p.sourceUrl], ['erfasst_utc', p => p.addedAt]]],
  events: ['Vermutete Resets', () => DB.events, [['eventId', e => e.eventId], ['jackpotId', e => e.jackpotId], ['einstufung', e => e.type], ['stand_davor_schaetzwert', e => e.lastBefore.amountMinor, 'money'], ['stand_danach', e => e.firstAfter.amountMinor, 'money'], ['waehrung', e => e.currency], ['fruehestens_utc', e => e.earliest], ['spaetestens_utc', e => e.latest], ['bestaetigt', e => e.confirmed ? 'ja' : 'nein'], ['stufe', e => e.tier || 'ohne'], ['stufe_original', e => e.tierLabel], ['kennzeichnung', () => 'vermuteter Reset, keine bestätigte Auszahlung'], ['quelle', e => e.sourceId]]],
  sources: ['Quellenübersicht', () => DB.sources, [['id', s => s.id], ['name', s => s.label], ['url', s => s.url], ['status', s => s.status], ['intervall_min', s => s.intervalMin], ['versuche', s => s.attempts], ['erfolge', s => s.successes], ['letzter_erfolg_utc', s => s.lastSuccessAt], ['letzter_fehler', s => s.lastError], ['grundlage', s => s.usageBasis]]],
  quality: ['Datenqualitätsbericht', () => DB.live.jackpots, [['jackpotId', x => x.jackpotId], ['name', x => x.name], ['score', x => quality(x)?.score], ['einstufung', x => quality(x)?.label || 'Nicht auswertbar'], ['beobachtungen', x => DB.stats.jackpots?.[x.jackpotId]?.observations], ['quelle', x => x.sourceId], ['quellenstatus', x => S[x.sourceId]?.status], ['abgerufen_utc', x => x.fetchedAt], ['waehrung', x => x.currency]]]
};
async function save(name, text, type) {
  try { const dl = await window.claude?.use?.('downloads'); if (dl) { await dl.save({ filename: name, data: text }); return; } } catch {}
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
V.export = () => `<h1>Datenexport</h1><p class="lead">Jeder Export enthält Zeitstempel (UTC), Währung und Quellenstatus. CSV ist UTF-8 mit Semikolon. „Excel (DE)“ nutzt deutsches Zahlenformat, „CSV maschinell“ Punkt als Dezimaltrennzeichen. Weitergabe nur im Rahmen der Nutzungsrechte der jeweiligen Quellen.</p>
  <div class="scroll"><table><thead><tr><th>Datensatz</th><th class="n">Einträge</th><th>Export</th></tr></thead><tbody>${Object.entries(EXPORTS).map(([k, [t, rows]]) => `<tr><td><b>${esc(t)}</b></td><td class="n">${nf0.format(rows().length)}</td><td><button class="btn" data-exp="${k}" data-fmt="de">Excel (DE)</button> <button class="btn" data-exp="${k}" data-fmt="csv">CSV maschinell</button> <button class="btn" data-exp="${k}" data-fmt="json">JSON</button></td></tr>`).join('')}
  <tr><td><b>Historische Messwerte</b></td><td class="n">alle Änderungen</td><td><button class="btn" data-exp="series" data-fmt="json">JSON</button> <span class="meta">Vollständige Monatsarchive (JSONL) liegen im Repository unter public/data/history/.</span></td></tr></tbody></table></div>
  <p style="margin-top:16px"><button class="btn gold" data-act="print">Druckansicht / PDF-Bericht</button> <span class="meta">Im Druckdialog „Als PDF speichern“ wählen.</span></p>`;
V.einstellungen = () => {
  const cas = DB.casinos.filter(c => c.lat != null).sort((a, b) => a.city.localeCompare(b.city, 'de'));
  return `<h1>Einstellungen</h1><p class="lead">Alles wird nur in diesem Browser gespeichert. Es werden keine Standortdaten übertragen.</p>
  <div class="panel"><dl class="dl">
  <dt>Standort</dt><dd><select id="s-home">${opt('', settings.homeLabel ? 'Gespeichert: ' + settings.homeLabel : 'Kein Standort')}${cas.map(c => opt(c.id, c.city + ' (' + c.country + ')', '')).join('')}</select> <button class="btn" data-act="geo">Browser-Standort</button> <button class="btn" data-act="clearhome">Löschen</button></dd>
  <dt>Zeitzone</dt><dd><select id="s-tz">${['Europe/Berlin', 'Europe/Vienna', 'Europe/Zurich', 'Europe/Paris', 'Europe/Prague', 'Europe/London', 'UTC'].map(z => opt(z, z, settings.tz)).join('')}</select></dd>
  <dt>Euro-Umrechnung</dt><dd><label><input type="checkbox" id="s-conv" ${settings.convert ? 'checked' : ''}> Umgerechnete Beträge zusätzlich anzeigen</label><div class="meta">${DB.fx ? `Kurse: ${esc(DB.fx.source)}, Stand ${esc(date(DB.fx.date))}. Originalbeträge bleiben unverändert.` : 'Noch keine Wechselkurse geladen (kommen mit dem automatischen Abruf von der EZB).'}</div></dd>
  <dt>Kartenhintergrund</dt><dd><label><input type="checkbox" id="s-osm" ${settings.osm ? 'checked' : ''}> OpenStreetMap-Kacheln laden</label></dd>
  <dt>Standardansicht</dt><dd><select id="s-view">${opt('table', 'Tabelle', settings.view)}${opt('cards', 'Karten', settings.view)}</select></dd>
  <dt>Diagrammzeitraum</dt><dd><select id="s-range">${[['1', '24 Stunden'], ['7', '7 Tage'], ['30', '30 Tage'], ['90', '90 Tage'], ['182', '6 Monate'], ['365', '1 Jahr'], ['1095', '3 Jahre'], ['all', 'Gesamter Zeitraum']].map(([v, t]) => opt(v, t, settings.range)).join('')}</select></dd>
  <dt>Favoriten</dt><dd>${favs.size} gespeichert <button class="btn" data-act="clearfav">Alle löschen</button></dd>
  <dt>App installieren</dt><dd><span class="meta">Im Browser-Menü „Zum Startbildschirm hinzufügen“ bzw. „App installieren“ wählen.</span></dd></dl></div>
  ${V.rechtliches()}`;
};
V.rechtliches = () => `<div class="panel" id="rechtliches"><h2>Rechtliches und Spielerschutz</h2>
  <p>Jackpot Monitor Europe ist ein unabhängiger Informationsdienst. Er ist kein Glücksspielanbieter, nimmt keine Wetten oder Einsätze an, vermittelt kein Glücksspiel und garantiert keine Gewinne. Es besteht keine Partnerschaft mit den genannten Casinos; Namen dienen nur der Identifikation.</p>
  <p>Alle Beträge stammen aus öffentlich zugänglichen Quellen und werden ohne Gewähr angezeigt. Statistiken beschreiben vergangene Beobachtungen und sind keine Vorhersage.</p>
  <p>Glücksspiel kann süchtig machen. Teilnahme ab 18 Jahren. Hilfe: <a href="https://www.check-dein-spiel.de/" rel="noopener">check-dein-spiel.de</a> (BZgA-Telefon 0800 1 37 27 00), <a href="https://www.spielsuchthilfe.at/" rel="noopener">spielsuchthilfe.at</a>, <a href="https://www.sos-spielsucht.ch/" rel="noopener">sos-spielsucht.ch</a>.</p>
  <p class="meta">Impressum und Datenschutzerklärung: auf der Plattform des Anbieters. Diese Texte sind Entwürfe und müssen rechtlich geprüft werden.</p></div>`;
V.mehr = () => `<h1>Mehr</h1><div class="grid3">${NAV.map(([id, t, ic]) => `<a class="card" href="#${id}" style="text-decoration:none;color:var(--text);flex-direction:row;align-items:center;gap:10px">${ic}${esc(t)}</a>`).join('')}</div>`;

// ---------- Router ----------
let renderToken = 0;
async function render() {
  const [route, arg] = (location.hash.slice(1) || 'uebersicht').split('/');
  const key = route === 'rechtliches' ? 'einstellungen' : route;
  const fn = V[key] || V.uebersicht;
  renderNav(['jackpot'].includes(key) ? 'live' : key === 'casino' ? 'casinos' : key);
  const tok = ++renderToken;
  if (['live', 'uebersicht'].includes(key) && !DB.series) await loadSeries();
  const html = await fn(arg ? decodeURIComponent(arg) : undefined);
  if (tok !== renderToken) return;
  if (map) { map.remove(); map = null; }
  $('#view').innerHTML = html;
  $('#topStat').textContent = `${nf0.format(DB.live.jackpots.length)} Jackpots · Daten ${rel(DB.live.generatedAt)}`;
  $('#sideStatus').textContent = `Daten vom ${dateTime(DB.live.generatedAt)}. Ansicht lädt alle 5 Min. neu.`;
  fn.after?.(arg ? decodeURIComponent(arg) : undefined);
  if (route === 'rechtliches') $('#rechtliches')?.scrollIntoView();
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

// ---------- Ereignisse ----------
document.addEventListener('change', e => {
  const t = e.target, f = t.dataset?.f;
  if (t.dataset?.ftier) { const k = t.dataset.ftier; F.tiers = t.checked ? [...new Set([...F.tiers, k])] : F.tiers.filter(x => x !== k); saveF(); return render(); }
  if (f === 'home') { const c = C[t.value]; if (c) { Object.assign(settings, { homeLat: c.lat, homeLon: c.lon, homeLabel: c.city }); saveSettings(); } return render(); }
  if (f) { F[f] = t.value; saveF(); return render(); }
  if (t.id === 's-home') { const c = C[t.value]; if (c) Object.assign(settings, { homeLat: c.lat, homeLon: c.lon, homeLabel: c.city }); }
  if (t.id === 's-tz') settings.tz = t.value; if (t.id === 's-conv') settings.convert = t.checked; if (t.id === 's-osm') settings.osm = t.checked; if (t.id === 's-view') settings.view = t.value; if (t.id === 's-range') settings.range = t.value;
  if (t.id?.startsWith('s-')) { saveSettings(); render(); }
});
document.addEventListener('input', e => { if (e.target.dataset?.f === 'min' || e.target.dataset?.f === 'max') { F[e.target.dataset.f] = e.target.value; saveF(); } });
$('#gsearch').value = F.q;
let st; $('#gsearch').addEventListener('input', e => { clearTimeout(st); st = setTimeout(() => { F.q = e.target.value.trim(); saveF(); const r = location.hash.slice(1).split('/')[0]; if (!['live', 'vergleich', 'casinos'].includes(r)) location.hash = 'live'; else render(); }, 200); });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fav]'); if (b) { e.stopPropagation(); toggleFav(b.dataset.fav); b.setAttribute('aria-pressed', favs.has(b.dataset.fav)); return; }
  const v = e.target.closest('[data-view]'); if (v) { settings.view = v.dataset.view; saveSettings(); return render(); }
  const rg = e.target.closest('[data-range]'); if (rg) { settings.range = rg.dataset.range; saveSettings(); return render(); }
  const sy = e.target.closest('tr[data-sys]'); if (sy) { F.system = sy.dataset.sys; saveF(); location.hash = 'live'; return; }
  const ex = e.target.closest('[data-exp]'); if (ex) { const k = ex.dataset.exp, fm = ex.dataset.fmt, stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    if (k === 'series') { await loadSeries(); return save(`jme-verlauf-${stamp}.json`, JSON.stringify(DB.series), 'application/json'); }
    const [t, rows, cols] = EXPORTS[k]; return fm === 'json' ? save(`jme-${k}-${stamp}.json`, JSON.stringify({ exportiert: new Date().toISOString(), datensatz: t, daten: rows() }, null, 1), 'application/json') : save(`jme-${k}-${stamp}${fm === 'de' ? '-excel' : ''}.csv`, toCSV(rows(), cols, fm === 'de'), 'text/csv;charset=utf-8'); }
  const a = e.target.closest('[data-act]');
  if (a) { const act = a.dataset.act;
    if (act === 'reset') { Object.assign(F, { q: '', country: '', city: '', operator: '', casino: '', system: '', tiers: [], kind: '', currency: '', status: '', min: '', max: '', hist: '', radius: '' }); $('#gsearch').value = ''; saveF(); return render(); }
    if (act === 'print') return window.print();
    if (act === 'clearfav') { favs.clear(); LS.set('jme-favs', []); return render(); }
    if (act === 'clearhome') { Object.assign(settings, { homeLat: null, homeLon: null, homeLabel: '' }); saveSettings(); return render(); }
    if (act === 'geo') { if (!navigator.geolocation) return alertBox('Standortfreigabe ist in diesem Browser nicht verfügbar. Bitte eine Stadt wählen.');
      navigator.geolocation.getCurrentPosition(p => { Object.assign(settings, { homeLat: Math.round(p.coords.latitude * 100) / 100, homeLon: Math.round(p.coords.longitude * 100) / 100, homeLabel: 'Browser-Standort' }); saveSettings(); render(); }, () => alertBox('Standort nicht freigegeben. Bitte eine Stadt wählen.'), { timeout: 10000 }); return; } }
  const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a,button')) location.hash = tr.dataset.href.slice(1);
});
const alertBox = t => { const el = document.createElement('div'); el.className = 'banner'; el.textContent = t; $('#view').prepend(el); setTimeout(() => el.remove(), 5000); };
window.addEventListener('online', loadAll); window.addEventListener('offline', () => { offline = true; $('#offline').hidden = false; });

// ---------- Start ----------
loadAll();
setInterval(loadAll, 5 * 60 * 1000);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude\.ai|claudeusercontent/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
