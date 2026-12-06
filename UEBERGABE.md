# Übergabe: Jackpot Monitor Europe

Für das Projekt, das die App übernimmt. Stand: 29.11.2026.

## Was das ist
Eine Web-App (PWA), die öffentlich veröffentlichte Jackpotstände großer, lizenzierter Spielbanken und Casinos zeigt
(keine Spielhallen): Deutschland, Österreich, Schweiz, Tschechien, Frankreich, Liechtenstein, Slowenien, Malta,
Monaco und Schiffscasinos. **Alle gefundenen Jackpot-Stufen** (Grand, Major, Minor, Mini usw.) werden getrennt erfasst und sind
über den Filter „Stufe“ (Mehrfachauswahl) auswählbar. Stufen, die eine Quelle nicht zeigt, stehen als „nicht veröffentlicht“ da; jede Stufe hat eigenen Verlauf, Rückgänge gelten nur als „vermuteter Reset“. Abruf alle 5 Minuten über GitHub Actions.

12 Bereiche: Übersicht, Live-Stände, Historischer Vergleich, Statistik, Auszahlungen, Verlauf, Casinos, Europakarte,
Jackpot-Anlagen, Quellenmonitor, Datenexport, Einstellungen. Dazu Detailseiten je Casino und Jackpot.

## Entscheidungen (von Patrick bestätigt)
- **Repo:** öffentlich, Name `jackpot-monitor-europe` (Actions damit kostenlos). Muss noch von Patrick angelegt werden.
- **App nicht öffentlich:** nur im geschützten Bereich von alltagsapps24, sichtbar nur für eingeladene bzw.
  freigeschaltete Kunden, erreichbar nur per Link. **Kein** öffentliches GitHub Pages.
- **Bezahlung über Digistore24:**
  - Abo: **49,95 € je Monat**
  - Einmalkauf: **1.999,95 €**, Wortlaut **„Zugang, solange der Dienst betrieben wird“** (nicht „lebenslang“)
- **Rechtstexte von alltagsapps24 nicht ändern** (Patrick: „stopp“). Die Klausel unten ist nur ein Entwurf.

## AGB-Klausel Einmalkauf (Entwurf, anwaltlich prüfen lassen)
> Mit dem Einmalkauf erwirbt der Kunde ein zeitlich unbefristetes Nutzungsrecht an der jeweiligen App für die Dauer
> ihres Betriebs durch den Anbieter oder dessen Rechtsnachfolger. Ein Anspruch auf Betrieb für die Lebenszeit des
> Kunden oder des Anbieters besteht nicht. Stellt der Anbieter den Betrieb ein, kündigt er dies mindestens 3 Monate
> vorher per E-Mail an. Wird der Betrieb innerhalb von 24 Monaten nach dem Kauf eingestellt, erstattet der Anbieter
> den Kaufpreis anteilig. Externe Datenquellen kann der Anbieter nicht beeinflussen; ihr Wegfall ist keine Einstellung
> des Betriebs.

Mehr in `docs/LEGAL_DRAFT.md` (Abo-Baustein, Haftungshinweise, offene Prüfpunkte).

## Digistore24-Produkttexte (zum Kopieren)
**Jackpot Monitor Europe – Monatsabo · 49,95 € / Monat**
Aktuelle, öffentlich veröffentlichte Jackpotstände (Grand und Major) europäischer Spielbanken an einem Ort: Live-Stände,
Verlauf, Statistik, Karte mit Umkreissuche. Unabhängiger Informationsdienst, kein Glücksspielangebot, keine
Gewinngarantie. Monatlich kündbar. Ab 18.

**Jackpot Monitor Europe – Einmalkauf · 1.999,95 €**
Wie das Abo, einmalig bezahlt. Zugang, solange der Dienst betrieben wird. Ab 18.

## So geht es live (Reihenfolge)
1. Patrick legt das öffentliche Repo an: https://github.com/new?name=jackpot-monitor-europe&visibility=public
2. Diesen Ordner (ohne `alt-v1`) ins Repo hochladen. Actions-Schreibrechte erlauben (`docs/DEPLOYMENT.md`).
3. Workflow `update-data` manuell mit „force“ starten. Debug-Texte prüfen, Parser bei Bedarf nachbessern.
4. Workflow `deploy` mit `data_base` = Raw-URL des Repos starten, ZIP in den geschützten Bereich von alltagsapps24 laden.
5. Zwei Digistore24-Produkte anlegen und mit der Freischaltung in alltagsapps24 verknüpfen.
6. Einladungen an die gewünschten Kunden verschicken.

## Ehrlicher Stand
**Fertig und getestet:** Oberfläche (6 Bildschirmbreiten), Datenmodell, Validierung, Reset-Erkennung, Statistik,
alle Jackpot-Stufen, Exporte, PWA, 38 Unit-Tests, Workflows, Doku.

**Noch nicht verifiziert:** der echte Abruf der Casino-Seiten. Die Entwicklungsumgebung sperrt diese Seiten, deshalb
ist der erste echte Test der erste GitHub-Actions-Lauf. Rechnen Sie damit, dass einzelne Quellen danach angepasst
werden müssen (Aufwand je Quelle meist unter einer Stunde).

**Bewusst nicht enthalten:** Vorhersagen, „fällige“ Jackpots oder Gewinnwahrscheinlichkeiten (rechtlich und fachlich
nicht haltbar; die App zeigt nur Perzentilpositionen). Erfundene Werte gibt es nicht: fehlt etwas, steht dort
„Nicht verfügbar“.

Weitere Einschränkungen: `docs/PROJECT_STATUS.md`.

## Wichtige Regeln für die Weiterarbeit
- Keine API-Schlüssel oder Tokens in Chats oder ins Repo. Digistore24-Schlüssel nur über Umgebungsvariablen.
- Die App darf nicht öffentlich auffindbar sein (`noindex` ist gesetzt, kein Pages).
- Spielerschutz-Hinweise (ab 18, Hilfeseiten DE/AT/CH) im Fußbereich nicht entfernen.
