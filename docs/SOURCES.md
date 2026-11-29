# Quellen

Vollständige Liste mit URL, Intervall, Priorität und Nutzungsgrundlage: `collectors/config/sources.json`
(als Tabelle: `research/sources.csv`). Laufzeitstatus jeder Quelle: `public/data/sources.json` und Bereich „Quellenmonitor“.

| Gruppe | Quellen | Intervall | Inhalt |
|---|---|---|---|
| Deutschland | Spielbank Hamburg, Spielbanken Bayern | 60 / 5 Min. | Jackpotstände; Stufen (Grand, Major …) werden erfasst, soweit veröffentlicht |
| Schweiz | Grand Casino Bern, Baden, Luzern, Basel, casinos.ch | 5–30 Min. | Jackpotstände, Swiss Jackpot (Netzwerk) |
| Österreich | Casinos Austria (manuell) | – | veröffentlicht nur Startwerte (Clover Link), keine Live-Stände |
| Monaco | Monte-Carlo SBM | 60 Min. | soweit veröffentlicht |
| Frankreich | Partouche Megapot + 8 Gewinnlisten | 15 / 60 Min. | Megapot-Stand und veröffentlichte Gewinne (echte Auszahlungsdaten) |
| Tschechien | 4 Palasino-Standorte | 15 Min. | Jackpotstände je Anlage und Stufe |
| Allgemein | ISA-Guide | 60 Min. | Ergänzung |

**Ohne veröffentlichte Beträge (Stand 29.11.2026):** Schiffscasinos, Barrière, Slowenien, Malta, Liechtenstein.
Sie stehen mit Stammdaten in der Casino-Liste; Beträge „Nicht verfügbar“.

Regeln: robots.txt wird vor jedem Abruf geprüft, ein Abruf je Intervall, eindeutiger User-Agent, Backoff bei Fehlern.
Die Nutzungsbedingungen der einzelnen Seiten sind nicht juristisch geprüft (siehe `LEGAL_DRAFT.md`).
