# Betrieb und Einbindung in alltagsapps24

## 1. GitHub (Datensammlung)
1. Öffentliches Repo `jackpot-monitor-europe` anlegen und diesen Ordner hochladen (ohne `node_modules`).
2. Unter *Settings → Actions → General* „Read and write permissions“ für den `GITHUB_TOKEN` erlauben.
3. *Actions → update-data → Run workflow* mit „force“ starten. Danach läuft der Abruf dauerhaft alle 5 Minuten (Kette aus ca. 55-Minuten-Läufen). Debug-Texte: update-data mit Quell-ID starten, sie stehen dann im Protokoll des Laufs
 
4. GitHub Pages **nicht** aktivieren (die App soll nicht öffentlich sein).

## 2. App auf alltagsapps24 (nur für eingeladene Kunden)
- *Actions → deploy → Run workflow*. Feld `data_base` am besten mit
  `https://raw.githubusercontent.com/<KONTO>/jackpot-monitor-europe/main/public/data/` füllen: dann lädt die App
  immer die frischen Daten aus dem Repo und das Paket muss nur bei App-Änderungen neu hochgeladen werden.
- Das ZIP `jackpot-monitor-europe.zip` aus dem Lauf herunterladen, entpacken und den Ordner in den geschützten
  Bereich von alltagsapps24 hochladen (z. B. `/apps/jackpot-monitor-europe/`).
- Zugriff: Seite nur für Kunden mit dem freigeschalteten Produkt sichtbar, nicht im Menü für andere, nicht in der
  Sitemap, `noindex` ist in `index.html` gesetzt. Zugang nur über den Einladungslink.
- Alternativ ohne GitHub-Daten: Feld leer lassen, dann liegen die Daten im Paket (`data/`) und veralten.

## 3. Digistore24
Zwei Produkte anlegen (Texte und Preise in `UEBERGABE.md`). Nach Zahlung schaltet die bestehende
Digistore24-Anbindung von alltagsapps24 das Produkt im Kundenkonto frei. Ein API-Schlüssel gehört nie in den Chat
oder ins Repo.
