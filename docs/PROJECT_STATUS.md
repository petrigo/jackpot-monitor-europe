# Projektstatus (29.11.2026)

## Fertig
- Oberfläche mit allen 12 Bereichen, Casino- und Jackpot-Detailseiten, Rechtliches. Getestet bei 360, 390, 768, 1280,
  1440 und 1920 px ohne Fehler und ohne waagerechtes Scrollen.
- Datenabruf mit 23 Quellen, robots.txt, Backoff, Quarantäne, unveränderlichem Archiv, Reset-Erkennung (6 Klassen),
  Datenqualität, EZB-Kursen.
- **Alle Jackpot-Stufen** (06.12.2026): jede veröffentlichte Stufe (Grand/Jackpot, Mega, Major, Minor, Mini, Bonus, Mystery, Progressive …) einzeln, ab 5 €. Stufe normalisiert (grand/major/minor/mini/other) plus Originalbezeichnung, Anlage, Quelle-URL. Eigener Verlauf und eigene Reset-Erkennung je Stufe („vermuteter Reset“). App: Filter „Stufe“ mit Mehrfachauswahl, Tabelle „Stufen je Anlage und Standort“ mit „nicht veröffentlicht“, Statistik und Historischer Vergleich je Stufe, Export mit Stufe. Parser-Tests für Seiten mit mehreren Stufen.
- 157 Casinos (DE, AT, CH, CZ, FR, LI, SI, MT, MC, 6 Schiffe), 6 Netzwerke, 194 Jackpots im Startdatensatz.
- PWA (offline mit Hinweis), Exporte CSV/JSON/Excel-CSV/Druck.
- 35 Unit-Tests, Daten-Qualitätsprüfung, Oberflächentest, Workflows update-data, quality-check, deploy, weekly-report.

## Noch offen / Einschränkungen
- **Live-Abruf nicht verifiziert:** Diese Entwicklungsumgebung sperrt die Casino-Seiten. Der erste echte Lauf passiert
  in GitHub Actions; einzelne Parser müssen danach wahrscheinlich anhand der Debug-Texte nachgebessert werden.
- Startdatensatz enthält überwiegend Grand-Stände. Major-, Minor- und Mini-Stände kommen mit den ersten Abrufen dazu, soweit die
  Casinos sie veröffentlichen.
- Historie und Statistik füllen sich erst mit der Zeit (keine erfundenen Werte).
- Benachrichtigungen (optional laut Vorgabe) nicht umgesetzt.
- Echte Excel-Datei (.xlsx) nicht umgesetzt; Excel öffnet die CSV mit Semikolon und UTF-8.
- Übrige EU-Länder noch nicht recherchiert.
- Rechtstexte nur als Entwurf (`LEGAL_DRAFT.md`), anwaltliche Prüfung offen.
