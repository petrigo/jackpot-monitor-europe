// Gemeinsame Hilfsfunktionen: Beträge lesen, Casinos zuordnen, Zeilen parsen.
import { readFileSync } from 'node:fs';

export const casinos = JSON.parse(readFileSync(new URL('../public/data/casinos.json', import.meta.url), 'utf8'));
export const networks = JSON.parse(readFileSync(new URL('./config/networks.json', import.meta.url), 'utf8'));
// Casinos und Netzwerke gemeinsam; Netzwerke haben Vorrang über Einzelstandorte.
export const owners = [...casinos, ...networks.map(n => ({ ...n, country: n.casinoIds.length ? casinos.find(c => c.id === n.casinoIds[0])?.country : (n.id.includes('-at-') ? 'AT' : 'DE') }))];

// Liste aller Suchbegriffe, längste zuerst, damit "Grand Casino Baden" vor "Baden" greift.
const matchers = owners
  .flatMap(c => (c.match || []).map(m => ({ m: m.toLowerCase(), id: c.id, country: c.country })))
  .sort((a, b) => b.m.length - a.m.length);

export function findCasino(text, country) {
  const t = (text || '').toLowerCase();
  for (const x of matchers) {
    if (country && x.country !== country) continue;
    if (t.includes(x.m)) return x;
  }
  return null;
}

// "1.384.739,00" / "1'404'448.12" / "54.733,82 €" / "28.185 €" / "105'759" -> Zahl
export function parseAmount(raw) {
  let s = String(raw).replace(/[€\s\u00a0]|CHF|EUR|Fr\./g, '').replace(/[’`´]/g, "'");
  if (!/\d/.test(s)) return null;
  s = s.replace(/'/g, '');
  const lastSep = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  let intPart = s, dec = '';
  if (lastSep >= 0 && s.length - lastSep - 1 === 2) { intPart = s.slice(0, lastSep); dec = s.slice(lastSep + 1); }
  intPart = intPart.replace(/[.,]/g, '');
  const n = Number(intPart + (dec ? '.' + dec : ''));
  return Number.isFinite(n) ? n : null;
}

const AMOUNT_RE = /(?:(€|EUR|CHF|Fr\.)\s*)?(\d{1,3}(?:[.,'’\s\u00a0]\d{3})+(?:[.,]\d{1,2})?|\d{3,7}(?:[.,]\d{2})?|\d{1,2}[.,]\d{2}(?=\s*(?:€|EUR|CHF)))\s*(€|EUR|CHF|Fr\.)?/;
const DATE_RE = /\b(\d{1,2})\.\s?(?:(\d{1,2})\.|(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s)\s?(\d{4}|\d{2}\b)/i;
const MONTHS = { januar:1, februar:2, 'märz':3, april:4, mai:5, juni:6, juli:7, august:8, september:9, oktober:10, november:11, dezember:12 };

export function parseDate(text) {
  const m = DATE_RE.exec(text || '');
  if (!m) return null;
  const month = m[2] ? Number(m[2]) : MONTHS[m[3].toLowerCase()];
  let y = Number(m[4]); if (y < 100) y += 2000;
  const d = new Date(Date.UTC(y, month - 1, Number(m[1])));
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

function isAmountLine(line) {
  if (DATE_RE.test(line) || /\d{1,2}:\d{2}/.test(line)) return null;
  if (/^\s*\+\d/.test(line) || /\b(tel|fax|telefon)\b/i.test(line)) return null; // Telefonnummer
  const m = AMOUNT_RE.exec(line);
  if (!m) return null;
  const rest = line.replace(m[0], '').replace(/[^A-Za-zÄÖÜäöüß]/g, '');
  // Zeile ist (fast) nur ein Betrag. „Grand: 31.500 €“ ist eine Stufe mit Betrag, keine reine Betragszeile.
  if (rest.length > 6 || isTierOnly(rest)) return null;
  const cur = m[1] || m[3] || '';
  return { amount: parseAmount(m[2]), currency: /CHF|Fr/.test(cur) ? 'CHF' : (cur ? 'EUR' : null) };
}

function isCasinoLabel(line, country) {
  return /^(casino|spielbank|grand casino|swiss casinos)\b/i.test(line) && line.split(' ').length <= 4 && !!findCasino(line, country);
}

export function isNoise(line) {
  if (line.length < 3 || line.length > 90) return true;
  if (DATE_RE.test(line) && line.replace(DATE_RE, '').trim().length < 12) return true;
  if (/^([A-Z]{1,2}-)?\d{4,5}\b/.test(line)) return true; // Postleitzahl + Ort (Adresszeile)
  if (/^mehr infos\b/i.test(line)) return true;
  // Bedienelemente und Werbetexte, die über Zahlen stehen („Mehr“, „English“, „25 YEARS EXPERIENCE“)
  if (/^(mehr|more|weiter|zurück|english|deutsch|français|italiano|česky|čeština|menü|menu|kontakt|login|anmelden|details)$/i.test(line) || /\b(years?|jahre|let)\s+(experience|erfahrung|zkušeností)\b/i.test(line) || /^years experience$/i.test(line)) return true;
  if (/^\+?\d[\d\s/-]{7,}$/.test(line) || /(strasse|straße|str\.|gasse|platz|weg)\s+\d+\w?$/i.test(line)) return true; // Telefon, Straße           // Linktext „Mehr Infos zu …“
  return /^(stand|mindest|min\.|geräte|anzahl|jackpot-?stand|aktuell|datum|betrag|währung|chf|eur|€)\b/i.test(line);
}

// Jackpot-Stufen. Mehrstufige Anlagen zeigen oft nur das Stufenwort über dem Betrag.
// Normalisiert: grand, major, minor, mini, other. Die Originalbezeichnung bleibt in tierLabel erhalten.
export const TIERS = ['Grand', 'Mega', 'Major', 'Minor', 'Mini', 'Maxi', 'Midi', 'Super', 'Bonus', 'Mystery', 'Progressive'];
export const TIER_NORM = ['grand', 'major', 'minor', 'mini'];
const TIER_G = new RegExp('\\b(' + TIERS.join('|') + ')\\b', 'gi');
// Liefert {tier, tierLabel, system} oder null, wenn der Name keine Stufe enthält.
export function tierInfo(name) {
  const str = String(name || '').replace(/\s*\([^)]*\)\s*$/, '');
  // Standardstufen zählen überall im Namen; andere Wörter (Mystery, Mega, Bonus …) nur am Ende, sonst sind sie Teil
  // des Spielnamens („Mystery of the Lamp“, „Mega Moolah“).
  const hits = [...str.matchAll(TIER_G)].filter(m => TIER_NORM.includes(m[1].toLowerCase()) || /^\s*(jackpots?)?\s*$/i.test(str.slice(m.index + m[1].length)))
    .map(m => TIERS.find(t => t.toLowerCase() === m[1].toLowerCase()));
  if (!hits.length) return null;
  const std = hits.filter(t => TIER_NORM.includes(t.toLowerCase()));
  const label = std.length ? std[std.length - 1] : hits[hits.length - 1];
  const norm = TIER_NORM.includes(label.toLowerCase()) ? label.toLowerCase() : 'other';
  let rest = String(name).replace(new RegExp('\\b' + label + '(\\s+jackpots?)?\\b', 'i'), ' ');
  const outside = rest.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  rest = outside || rest.replace(/[()\[\]]/g, ' ');
  const system = rest.replace(/\s*[-–:]\s*$/, '').replace(/^\s*[-–:]\s*/, '').replace(/\s+/g, ' ').trim();
  return { tier: norm, tierLabel: label, system: system || String(name) };
}
export const tierOf = name => tierInfo(name)?.tierLabel ?? null;
export const isTierOnly = line => new RegExp('^(' + TIERS.join('|') + ')(\\s+(jackpot|level|stufe))?\\s*:?$', 'i').test((line || '').trim());

// Allgemeiner Parser: Jede Zeile mit nur einem Betrag wird ein Jackpot;
// Name = nächste sinnvolle Zeile davor (oder Text vor dem Betrag in derselben Zeile).
export function genericParse(text, { country, defaultCasino, defaultCurrency, minAmount = 50 }) {
  const lines = text.split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = [];
  const seen = new Set();
  let lastDate = parseDate(text.match(/Stand[^\n]{0,30}/i)?.[0] || '');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/stand/i.test(line) && parseDate(line)) lastDate = parseDate(line);
    let amt = isAmountLine(line);
    let name = null, nameIdx = -1;
    if (amt) {
      for (let j = i - 1; j >= Math.max(0, i - 4); j--) {
        if (isAmountLine(lines[j])) continue;
        if (isNoise(lines[j]) && !isTierOnly(lines[j])) continue;
        if (isCasinoLabel(lines[j], country)) continue; // reine Standortzeile, Name steht darüber
        name = lines[j]; nameIdx = j; break;
      }
    } else {
      // "Name ........ 12.345,67 €" in einer Zeile
      const m = /^(.{3,80}?)\s*[:\-–]?\s*((?:€|CHF|EUR)\s*)?(\d{1,3}(?:[.,'’]\d{3})+(?:[.,]\d{2})?|\d{1,6}[.,]\d{2})\s*(€|EUR|CHF)?\s*$/.exec(line);
      if (m && /[A-Za-z]/.test(m[1])) {
        name = m[1]; nameIdx = i;
        const cur = (m[2] || m[4] || '').trim();
        amt = { amount: parseAmount(m[3]), currency: cur === 'CHF' ? 'CHF' : (cur ? 'EUR' : null) };
      }
    }
    // Nur „Major“ o. Ä. als Name: Anlagenname weiter oben suchen, sonst würden
    // gleich benannte Stufen verschiedener Anlagen zusammenfallen.
    if (name && isTierOnly(name.replace(/\s*[:\-–]\s*$/, ''))) {
      for (let j = nameIdx - 1; j >= Math.max(0, nameIdx - 16); j--) {
        const l = lines[j];
        if (isAmountLine(l) || isTierOnly(l) || isNoise(l) || isCasinoLabel(l, country)) continue;
        if (/^(.{1,40}?)\s*[:\-–]\s*\S*\d/.test(l) && isTierOnly(l.split(/[:\-–]/)[0])) continue; // „Major: 1.234 €“
        name = l.replace(/\s*[:\-–]\s*$/, '') + ' ' + name.replace(/\s*[:\-–]\s*$/, ''); break;
      }
    }
    if (!amt || !name || amt.amount == null) continue;
    // Kleine Stufen (Mini, Minor …) liegen oft unter 50 €; mit Stufenname ab 5 € übernehmen.
    if (amt.amount < (tierOf(name) ? 5 : minAmount)) continue;
    // Kleine Zahl ohne Währungszeichen und ohne Stufenname ist meist eine Statistik („306 Spielautomaten“), kein Jackpot.
    if (!amt.currency && !tierOf(name) && amt.amount < 1000 && !/jackpot|pot\b/i.test(name)) continue;
    const ctx = [lines[i - 2], lines[i - 1], line, lines[i + 1], lines[i + 2]].filter(Boolean).join(' | ');
    const hit = findCasino(name, country) || findCasino(ctx, country);
    const casinoId = hit?.id || defaultCasino;
    if (!casinoId) continue;
    const rowDate = parseDate([lines[i - 1], lines[i + 1]].join(' ')) || lastDate;
    const key = casinoId + '|' + name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ casinoId, name: cleanName(name, casinoId), amount: amt.amount, currency: amt.currency || defaultCurrency, asOf: rowDate });
  }
  return out;
}

// Casino-Namen vorne aus dem Jackpotnamen entfernen ("Spielbank Aachen Cash Connection" -> "Cash Connection")
export function cleanName(name, casinoId) {
  const c = owners.find(x => x.id === casinoId);
  // Datum am Ende („88 Fortunes 30. November 2026“) gehört nicht zum Namen, sonst entstehen Duplikate.
  let n = name.replace(/\s+\d{1,2}\.\s*(?:\d{1,2}\.\s*|(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+)\d{2,4}\s*$/i, '');
  n = n.replace(/^(Spielbank|Casino|Grand Casino|Swiss Casinos)\s+/i, '');
  const ms = [...(c?.match || [])].sort((a, b) => b.length - a.length);
  if (c) for (const m of ms) {
    const re = new RegExp('^' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[-–/:,]?\\s*', 'i');
    if (!/jackpot$/i.test(m)) n = n.replace(re, '');
  }
  if (c) for (const m of ms) {
    const re = new RegExp('\\s*[-–,]?\\s*(Grand Casino|Swiss Casinos|Casino|Spielbank)?\\s*' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
    if (!/jackpot$/i.test(m)) n = n.replace(re, '');
  }
  n = n.replace(/^Hamburg\s*\/\s*Casino\s+\w+\s+/i, '');
  return n.trim() || name;
}

// „11.03.2007 Swiss Jackpot The Money 258“: Eintrag einer Gewinnliste (Datum vorne, Automatennummer hinten), kein Live-Stand.
export function winRow(name) {
  const m = /^(\d{2})\.(\d{2})\.(\d{2}|\d{4})\s+(.+?)(?:\s+(\d{2,5}))?$/.exec(String(name || '').trim());
  if (!m) return null;
  const y = m[3].length === 2 ? '20' + m[3] : m[3];
  return { date: `${y}-${m[2]}-${m[1]}`, game: m[4], machine: m[5] || null };
}

export const toMinor = n => Math.round(Number(n) * 100);
export function normKey(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/jackpot|[^a-z0-9]/g, '');
}

// Gewinnlisten (z. B. Partouche „/jeux/jackpots“): Zeilen mit Datum/Uhrzeit, Betrag und Spiel.
// Gibt [{at, date, time, amount, currency, game, machine}] zurück. Uhrzeit nur, wenn sie auf der Seite steht.
const WIN_DT = /(\d{2})[\/.](\d{2})[\/.](\d{4})(?:\s*(?:à|a|-|,)?\s*(\d{1,2})[:h](\d{2}))?/;
const WIN_AMT = /(\d{1,3}(?:[ .  ]\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)\s*€|€\s*(\d{1,3}(?:[ .  ]\d{3})*(?:,\d{2})?)/;
export function parseWins(text) {
  const lines = text.split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = [], seen = new Set();
  for (let i = 0; i < lines.length; i++) {
    const m = WIN_DT.exec(lines[i]); if (!m) continue;
    // Erst nach dem Datum suchen (bis zum nächsten Datum), sonst davor
    let end = i + 1; while (end < lines.length && end < i + 5 && !WIN_DT.test(lines[end])) end++;
    const after = lines.slice(i, end), before = lines.slice(Math.max(0, i - 3), i).filter(l => !WIN_DT.test(l));
    const win = WIN_AMT.test(after.join(' ')) ? after : before.concat([lines[i]]);
    const amtLine = win.find(l => WIN_AMT.test(l)); if (!amtLine) continue;
    const am = WIN_AMT.exec(amtLine); const amount = parseAmount(am[1] || am[2]);
    if (!amount || amount < 100) continue;
    const game = win.find(l => !WIN_DT.test(l) && !WIN_AMT.test(l) && /[A-Za-zÀ-ÿ]{3}/.test(l) && l.length < 60 && !/^(top|jackpots?|date|montant|jeu|machine|semaine|mois)\b/i.test(l)) || null;
    const machine = (win.join(' ').match(/(?:machine|n°|no\.?)\s*(\d{2,6})/i) || [])[1] || null;
    const date = `${m[3]}-${m[2]}-${m[1]}`;
    const time = m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : null;
    const key = date + time + amount + game;
    if (seen.has(key)) continue; seen.add(key);
    out.push({ date, time, amount, currency: 'EUR', game, machine });
  }
  return out;
}
