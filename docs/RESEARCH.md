# Recherche und Abdeckung (Stand 29.11.2026)

| Land | Casinos erfasst | davon mit veröffentlichtem Stand | aktive Quellen |
|---|---|---|---|
| Deutschland | 55 | 32 | 2 |
| Österreich | 12 | 2 (nur Startwert Clover Link) | 0 |
| Schweiz | 22 | 9 | 5 |
| Tschechien | 10 | 4 | 4 |
| Frankreich | 33 | 0 Stände, aber Gewinnlisten | 9 |
| Slowenien | 9 | 0 | 0 |
| Liechtenstein | 4 | 0 | 0 |
| Malta | 4 | 0 | 0 |
| Monaco | 2 | 0 | 1 |
| Schiffe (SEA) | 6 | 0 | 0 |

Rohdaten: `research/casinos.csv` / `.json`, `research/sources.csv`, `research/country-coverage.json`.

**Noch nicht recherchiert:** übrige EU-Länder (z. B. NL, BE, ES, PT, IT, PL, DK, SE, NO), siehe `PROJECT_STATUS.md`.
Neue Länder: Casino in `public/data/casinos.json` ergänzen (mit `match`-Suchbegriffen), Quelle in
`collectors/config/sources.json`, dann manuell `update-data` mit Quell-ID starten und die Debug-Texte prüfen.

**Historische Auszahlungen („letzte 100“):** Die meisten Casinos veröffentlichen keine Gewinnhistorie. Ausnahmen:
Partouche-Gewinnlisten (FR) und einzelne Schweizer Casinos. Alles andere entsteht erst durch die laufende Erfassung
(vermutete Resets, ausdrücklich als Schätzwert gekennzeichnet).
