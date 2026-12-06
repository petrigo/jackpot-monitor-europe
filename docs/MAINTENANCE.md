# Wartung

- **Quelle rot im Quellenmonitor:** `update-data` manuell mit der Quell-ID starten, Seitentext im Protokoll des Laufs ansehen.
  Liefert die Seite andere Texte, Parser in `collectors/parse.mjs` anpassen und Test in `tests/unit` ergänzen.
- **Werte in Quarantäne:** `public/data/quarantine.json` enthält Grund und Rohwert. Nie von Hand in `live.json` übernehmen.
- **Neue Stufe/Anlage:** wird automatisch erkannt (Stufen Grand, Major, Minor, Mini, Maxi, Midi, Mega, Super, Mystery).
- **Repo-Größe:** Wochenbericht (`weekly-report`). Monatsarchive `history/*-JJJJ-MM.jsonl` können nach Jahren in
  Releases ausgelagert werden.
- **Tests:** `npm test` (Unit), `npm run check` (Daten), `node tests/e2e/smoke.cjs` (Oberfläche, Server auf Port 8790).
