# Pace – Fitness & Habit Tracker

Mobile-first PWA ohne Backend und Benutzerkonto. Die Daten bleiben lokal im Browser (IndexedDB; LocalStorage-Fallback für Umgebungen ohne IndexedDB).

## Lokal starten

Im Projektordner einen lokalen Webserver starten, zum Beispiel:

```bash
python -m http.server 8000
```

Dann `http://localhost:8000` öffnen. Service Worker funktionieren lokal auf `localhost` oder bei einer HTTPS-Bereitstellung; `file://` ist dafür nicht geeignet.

## Auf dem iPhone installieren

1. Die App auf einer HTTPS-Adresse bereitstellen und in Safari öffnen.
2. Teilen → „Zum Home-Bildschirm“.
3. „Als Web-App öffnen“ bzw. „Hinzufügen“ bestätigen.

## Offline testen

Die App einmal online öffnen und vollständig laden. Danach Flugmodus aktivieren und erneut über das Homescreen-Icon starten. Die App-Shell wird durch den Service Worker aus dem Cache geladen. Beim ersten Besuch muss die Verbindung verfügbar sein.

## Daten sichern

Profil → „Daten als JSON exportieren“. Die JSON-Datei sicher ablegen. Zum Wiederherstellen „Backup importieren“ verwenden. Ein Reset löscht die lokalen App-Daten nach Sicherheitsabfrage.

## Weitere Challenges

Die 30-Tage-Liegestütz-Challenge ist in `js/challenges.js` als `PUSH_PLAN` definiert. Weitere Challenge-Instanzen können über `Challenge.create({ name, description, category, type, duration, startDate, plan })` erstellt werden. `plan` enthält ein Tagesziel je Challenge-Tag; `0` kennzeichnet einen Regenerationstag.

## Funktionsumfang und Grenzen dieser ersten Version

Enthalten: Dashboard, 30-Tage-Plan, Trainingserfassung mit Satzliste/Tagesform/Notiz, eigene tägliche Wiederholungs-Challenges, Gewohnheiten mit Tagesstatus, Monatskalender, einfache Leistungsstatistik, Tagebuch, erste Achievements, JSON-Backup/-Restore und PWA-App-Shell.

Noch nicht umgesetzt: automatische adaptive Planvorschläge, vollständige Streak- und Wochen-/Monatsauswertungen, Bearbeiten/Löschen von Gewohnheiten über die Oberfläche, beliebige Challenge-Messarten (Zeit/Distanz/binär), detaillierte Pausen-Timer, vollständige historische Bearbeitung sowie Chart.js. Die Diagramme verwenden in dieser Version leichtgewichtige SVG-Grafiken, damit die Statistik ohne externe Bibliothek offline verfügbar bleibt.
