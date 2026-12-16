# Bargeld-App (iPhone)

Kleine Offline-App zum Erfassen von Barausgaben. Die Daten bleiben im Browser des Handys; es gibt keinen Server und kein Konto.

## Einrichten (einmalig, ca. 30 Sekunden)
1. Link in **Safari** öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm**.
3. App öffnen, Vornamen eingeben. Fertig.

## Benutzen
**Sprechen:** Mikrofon-Taste antippen und frei sprechen – die Aufnahme läuft über Sprechpausen hinweg weiter, bis du erneut tippst. Beispiele:
- „4,50 Bäcker“ · „Eis für 3 Euro“ · „50 Cent Parkautomat“
- „gestern Bäcker vier Euro fünfzig und dann Tanken 60 Euro und Parkplatz 2 Euro“ (mehrere Einträge in einem Rutsch)
- „vorgestern Eis 3 Euro, gestern Kaffee 2,80“ (Datum je Eintrag)
- Datumsangaben: heute, gestern, vorgestern, vor drei Tagen, am Montag / letzten Mittwoch, am 12.12., am 12. Dezember, am zwölften Dezember.

Unter dem Feld steht, wie die App den Text verstanden hat (Datum · Zweck · Betrag). Ein einzelner Eintrag ohne Datum wird sofort gespeichert; bei mehreren oder bei Datumsangaben prüfst du erst und tippst **Speichern**. Falsch verstanden? Den Text im Feld korrigieren, die Vorschau passt sich an. „Rückgängig“ entfernt die zuletzt gespeicherten Einträge.
**Datum bleibt:** Hast du ein Datum genannt (z. B. „gestern“), landen weitere Einträge ohne Datumsangabe weiter auf diesem Tag. Das zeigt ein Hinweis; „auf heute“ setzt zurück.
**Tippen:** dieselbe Schreibweise im Feld, **Speichern**. Mit „Datum festlegen“ kann man den Tag auch per Kalender wählen.
**Falls die Mikrofon-Taste auf dem iPhone nicht reagiert** (je nach iOS-Version in Home-Bildschirm-Apps eingeschränkt): auf das Mikrofon der Tastatur tippen und ins Feld diktieren. Die Auswertung ist dieselbe.

Die Analyse der Kategorie passiert erst beim Import am PC.

Tests des Text-Parsers: `node parse.test.mjs`. Icon neu erzeugen: `python ../tools/make_icon.py .` (benötigt Pillow).

## Übertragen (z. B. am Monatsende)
Unter „Was senden?“ wählen: **Noch nicht übertragen** (Standard), **ganzer Monat** (der gerade angezeigte) oder **alles als Sicherung**. Dann **Teilen / Übertragen** (iMessage, WhatsApp, Mail, AirDrop, Dateien-App) oder **Als Text kopieren**.
In Finance Intelligence unter *Bargeldausgaben → Vom Handy importieren* Datei oder Text einspielen, Kategorien prüfen, bestätigen. Doppeltes Einspielen ist unschädlich.

**Nichts geht verloren:** Jede Übertragung bleibt mit vollem Inhalt unter **Frühere Übertragungen** gespeichert (Datum, Anzahl, Summe, Einträge ansehen). Dort kann sie jederzeit **erneut geteilt** oder **als Text kopiert** werden, auch wenn einzelne Einträge später gelöscht wurden. Erneutes Senden verändert nichts am Bestand.
Die Daten liegen nur auf dem Handy. Wer die App vom Home-Bildschirm löscht oder die Safari-Websitedaten entfernt, verliert sie – vorher „Alles als Sicherung“ senden.

## Siri-Kurzbefehl (Schnellweg, optional)
Kurzbefehle-App → neuer Kurzbefehl „Bargeld“:
1. **Nach Eingabe fragen** (Zahl) – „Betrag?“
2. **Nach Eingabe fragen** (Text) – „Wofür?“
3. **Datum formatieren** (aktuelles Datum, eigenes Format `yyyy-MM-dd`)
4. **Text**: `[Datum];[Betrag];[Wofür]`
5. **Text an Datei anhängen**: Datei `bargeld.txt` in iCloud Drive/Nextcloud, „Am Ende anhängen“, Zeilenumbruch.

Die Datei `bargeld.txt` lässt sich beim Import ebenfalls wählen (eine Zeile je Ausgabe: `2026-12-16;4,50;Bäcker`). Dieser Weg ist unabhängig von der App; Einträge erscheinen nicht in deren Monatsliste.

## Veröffentlichen
Der Ordner enthält nur statische Dateien (kein Datenbestand) und kann als GitHub Pages ausgeliefert werden. Wird `sw.js` oder eine andere Datei geändert, `CACHE` in `sw.js` hochzählen.
