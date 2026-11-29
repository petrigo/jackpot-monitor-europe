# Jackpot Monitor Europe

Unabhängiger Informationsdienst: öffentlich veröffentlichte Jackpotstände (inkl. Grand- und Major-Stufen) lizenzierter,
landbasierter Casinos in Europa, mit Verlauf, Statistik, Karte und Quellenmonitor. Kein Glücksspielanbieter. Ab 18.

- `public/` – die App (statisch, ohne Build). Lokal starten: `npm run serve`, dann http://localhost:8080
- `collectors/` – Datenabruf (`npm run collect`, alle Quellen sofort: `npm run collect:all`)
- `public/data/` – Daten, werden von GitHub Actions alle 5 Minuten aktualisiert
- `tests/`, `scripts/`, `.github/workflows/`, `docs/`, `research/`

Start hier: **`UEBERGABE.md`**. Details: `docs/DEPLOYMENT.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`,
`docs/STATISTICS.md`, `docs/SOURCES.md`, `docs/RESEARCH.md`, `docs/MAINTENANCE.md`, `docs/PROJECT_STATUS.md`.

Alle Rechte vorbehalten. Der Quellcode ist öffentlich einsehbar, damit die Datensammlung kostenlos in GitHub Actions
laufen kann; eine Nutzung oder Weitergabe ist ohne Zustimmung nicht gestattet.
