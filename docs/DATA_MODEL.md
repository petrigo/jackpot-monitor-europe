# Datenmodell (`public/data/`)

Beträge immer als ganze Zahl in der kleinsten Einheit (`amountMinor`, Cent/Rappen) plus `currency`. Zeiten in UTC (ISO 8601).

| Datei | Inhalt |
|---|---|
| `casinos.json` | Stammdaten: id, name, operator, type (`land`/`schiff`), country (`SEA` für Schiffe), region, city, lat, lon, website, currency, timezone, licenceStatus, authority, licenceSource, status, lastVerified, match (Suchbegriffe) |
| `networks.json` | Jackpot-Netzwerke: id, name, casinoIds, verifiedRulesSource, note, floorMinor |
| `live.json` | `{generatedAt, jackpots[]}` aktueller Stand je Jackpot: jackpotId, name, **tier** (normalisiert: grand, major, minor, mini, other; null = Einzeljackpot ohne Stufe), **tierLabel** (Originalbezeichnung, z. B. Mega, Bonus, Mystery), **system** (Anlage/Netzwerk ohne Stufenwort), casinoId **oder** networkId, currency, amountMinor, rawValue, floor (nur Startwert), sourceId, **sourceUrl**, priority, fetchedAt, sourceUpdatedAt, lastChangedAt, prevAmountMinor, validationStatus, confidenceLevel, stale |
| `history/series.json` | `{jackpotId: [[zeit, amountMinor], …]}` nur Änderungen, max. 2000 Punkte je Jackpot |
| `history/observations-JJJJ-MM.jsonl` | unveränderliches Archiv jeder Beobachtung (nur anhängen) |
| `history/fetchlog-JJJJ-MM.jsonl` | Protokoll jedes Abrufs (Quelle, Dauer, Ergebnis) |
| `events.json` | vermutete Reset-Ereignisse **je Stufe** (label „vermuteter Reset“, jackpotId, tier, tierLabel, system): type (6 Klassen), confirmed:false, lastBefore, firstAfter, earliest, latest, dropShare. **Der letzte Stand vor dem Rückgang ist nur ein Schätzwert, kein Auszahlungsbetrag.** |
| `payouts.json` | veröffentlichte Auszahlungen mit Quelle und Status (nur echte Veröffentlichungen) |
| `quarantine.json` | abgelehnte Werte mit Grund (letzte 500) |
| `sources.json` | Quellen inkl. Laufzeitstatus (attempts, successes, errors, consecutiveErrors, lastSuccessAt, nextDueAt …) |
| `statistics.json` | Datenqualität je Jackpot |
| `health.json` | letzter Lauf |
| `fx.json` | EZB-Referenzkurse (nur für ausdrücklich gekennzeichnete Umrechnungen) |

## Jackpot-Stufen
Jede Stufe ist ein eigener Jackpot (`jackpotId` enthält die Stufe), hat also eigenen Stand, eigenen Verlauf in
`series.json` und eigene Reset-Erkennung. Stufen, die eine Quelle nicht zeigt, werden **nicht** angelegt; die App
zeigt sie als „nicht veröffentlicht“. Kleine Stände werden mit Stufenname ab 5 € übernommen, ohne Stufenname ab 50 €.
Erkannt werden Grand, Mega, Major, Minor, Mini, Maxi, Midi, Super, Bonus, Mystery, Progressive. Wörter wie „Mystery“
oder „Mega“ zählen nur am Namensende als Stufe („Mystery of the Lamp“ ist ein Spielname).
