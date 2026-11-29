# Statistik-Methodik

- **Kennzahlen** (`rules.mjs` / `app.js`, identische Formeln): n, Mittelwert, Median, Min, Max, Stichproben-Varianz und
  -Standardabweichung (n−1), Quartile, IQR, P10–P99 (lineare Interpolation), Intervalle zwischen Auszahlungen in Tagen.
- **Grundlage:** nur veröffentlichte Auszahlungen. Vermutete Resets werden getrennt gezeigt und fließen nicht ein.
- **Mindestmengen:** Perzentilposition ab 5, Histogramm und Boxplot ab 10, Heatmap ab 30 Werten. Darunter steht
  „Zu wenige Werte“.
- **Datenbasis-Stufen:** <10 sehr gering · 10–29 gering · 30–99 erweitert · 100–499 umfangreich · ≥500 sehr umfangreich.
- **Historischer Vergleich:** nur die Perzentilposition des aktuellen Stands innerhalb früherer Werte
  (empirische Verteilungsfunktion). Keine Reife-, Fälligkeits- oder Wahrscheinlichkeitswerte.
- **Heatmaps** beschreiben nur, wann Gewinne veröffentlicht wurden. Kein Hinweis auf günstige Spielzeiten.
- **Reset-Erkennung** (`classifyDrop`): <5 % kein Ereignis · <30 % „Datenkorrektur oder unklarer Rückgang“ ·
  unter 80 % des Startbetrags „Unklarer Rückgang (unter Startbetrag)“ · Abruflücke > 6 Intervalle bzw. 2 Tage
  „Unklarer Rückgang (lange Abruflücke)“ · sonst „Wahrscheinliches Reset-Ereignis“. Immer `confirmed:false`.
- **Datenqualität (0–100):** Aktualität 35 %, Quelle 20 %, Historie 15 %, Abrufstabilität 15 %, Bestätigung 10 %,
  Plausibilität 5 %. Stufen: ≥85 sehr gut, ≥70 gut, ≥50 eingeschränkt, ≥30 geringe Datenbasis, >0 unzureichend.
  Bewertet nur die Daten, nie einen Jackpot.
