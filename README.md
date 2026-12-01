# flix-trainingslog (PWA)

Offline-fähiges Trainings- & Lauf-Logbuch für **Fußball (Training & Spiel)**, **Laufen (mit Hund, Solo & Laufband)**, **Krafttraining & Ergometer (Gym)**, **Cindy (20 min AMRAP)** sowie **Mobility & sonstige Trainings**.

## Privatsphäre & Datenhaltung
- Dieses Repository enthält **nur den App-Code** – persönliche Backup-Dateien (`*backup*.json`, `flix-trainingsdaten*.json`) sind über `.gitignore` ausgeschlossen.
- Alle Trainingslogs, PRs und ein optional hochgeladenes Vereinslogo werden **ausschließlich lokal auf deinem Gerät** (`IndexedDB` mit `navigator.storage.persist()`) gespeichert.
- Über **Katalog & Verein → JSON Sync** (oder direkt beim ersten Start) lässt sich deine `flix-trainingsdaten-backup.json` mit 1-Tap-Vorschau importieren (**Ersetzen** oder **Zusammenführen ohne Duplikate**) und per **Download** oder Smartphone-**Teilen-Menü** wieder sichern.

## Features
- **Zwei Live-Themes:** *Grounded Editorial Dark* (Standard) & *Clean Athletic Light*.
- **Wochenziele & vollständige Historie:** Wochen-Fortschritt für Lauf-km & Gym-Einheiten, Kategorie-Filter (`Alle`, `Laufen`, `Gym`, `Fußball`, `Weitere`) und aufklappbare Gesamthistorie.
- **Schnell-Erfassung fürs Smartphone:**
  - **Laufen:** 1-Tap Hunde-Toggle (`Mit Hund` / `Ohne Hund`), 1-Tap `Laufband` & `Laufband · nach Gym` Presets, Auto-Pace.
  - **Live Gym-Tracker:** Kraftübungen (Stepper + direkte Zahleneingabe, `Letztes Mal`-Sets, Notiz, hintergrundsicherer 90s Pausen-Timer) und gerätespezifische Ergometer (**Ruder-Ergo**, **Stairmaster**, **Rider-Ergo**, **Bike-Ergo**).
  - **Fußball:** Schlankes Training (Intensität & Gefühl) vs. detailliertes Spiel (Gegner, Minuten, Tore, Assists, 4-Stufen-Ratings).
  - **Cindy & Sonstiges:** 20-min-AMRAP-Timer (mit Screen Wake Lock & Zeitstempel-Sync) sowie freies Loggen für Mobility & eigene Katalog-Trainingsarten.
- **Körper-Muskel-Heatmap & Coach-Einordnung:** 4-stufige Belastungs-Heatmap (Vorne/Hinten, Touch-fähig), persönliche Bestwerte (PRs) und Trainingsempfehlungen.

## GitHub Pages & Updates
1. Repository auf GitHub pushen (`.gitignore` schützt lokale `*backup*.json`-Dateien).
2. Unter **Settings → Pages** auf **Branch `main` / Folder `/(root)`** stellen.
3. App auf dem Smartphone öffnen (`https://<DEIN-USER>.github.io/<REPO-NAME>/`) und über *Teilen → Zum Home-Bildschirm* (iOS) bzw. *App installieren* (Android) installieren.
4. `flix-trainingsdaten-backup.json` über **JSON-Backup importieren** bzw. **Katalog & Verein → JSON Sync → JSON-Datei laden** verbinden.
5. **Updates:** Der Service Worker startet per *Stale-While-Revalidate* sofort offline aus dem Cache, lädt neue GitHub-Pages-Updates im Hintergrund und zeigt einen Update-Hinweis – **deine lokal gespeicherten Trainingsdaten bleiben dabei vollständig erhalten**.
