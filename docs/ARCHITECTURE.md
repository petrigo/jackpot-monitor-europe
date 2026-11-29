# Architektur

```
GitHub Actions (alle 5 Min.)          öffentliches Repo jackpot-monitor-europe
  collectors/collect.mjs  ──────────▶  public/data/*.json  (Commit je Lauf mit Änderung)
    ├─ robots.txt-Prüfung                    │
    ├─ Playwright: Seite laden, Text lesen   │  raw.githubusercontent.com oder im Paket
    ├─ parse.mjs: Beträge, Namen, Casinos    ▼
    ├─ rules.mjs: Validierung, Reset,   alltagsapps24 (geschützter Bereich, nur Eingeladene)
    │             Statistik, Qualität     └─ public/ (statische App, kein Build)
    └─ EZB-Kurse (täglich)                    index.html · styles.css · app.js · config.js
```

- **Frontend:** statisches HTML/CSS/JS ohne Build. Leaflet 1.9.4 + markercluster 1.5.3 und ECharts 5.5.0 liegen lokal
  bei (keine externen Skripte). Kartenkacheln von OpenStreetMap. PWA mit `manifest.json` und `sw.js`
  (App-Dateien aus dem Cache, Daten zuerst aus dem Netz; offline Hinweis „zuletzt gespeicherte Daten“).
- **Datenquelle der App:** `window.JME_DATA_BASE` in `public/config.js` (Standard `data/`).
- **Collector:** Node 22, ESM. Jede Quelle hat Intervall, Timeout, Priorität. Fehler erhöhen den Abstand
  exponentiell (max. 24 Std.). Unplausible Werte landen in `quarantine.json` und nie in `live.json`.
- **Adapter:** `text-v1` (Jackpotstände aus Seitentext), `wins-v1` (veröffentlichte Gewinnlisten), `manual`.
  Neue Quelle = Eintrag in `collectors/config/sources.json`, bei Bedarf neuer Adapter in `collect.mjs`.
- **IDs:** Casinos `de-…`, `ch-…` usw.; Netzwerke `net-…`; Jackpots `jp-<casino|netzwerk>-<name>`.
  Netzwerk-Jackpots existieren genau einmal (keine Doppelzählung über mehrere Standorte).
