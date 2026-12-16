# Bargeld-App (iPhone)

Kleine Offline-App zum Erfassen von Barausgaben. Die Daten bleiben im Browser des Handys; es gibt keinen Server und kein Konto.

## Einrichten (einmalig, ca. 30 Sekunden)
1. Link in **Safari** öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm**.
3. App öffnen, Vornamen eingeben. Fertig.

## Benutzen
Betrag eintippen (4,50), optional Text (Bäcker), **Speichern**. Mit „Anderes Datum“ lässt sich nachtragen.

## Übertragen (z. B. am Monatsende)
**Teilen / Übertragen** → per iMessage, WhatsApp, Mail, AirDrop oder in die Dateien-App senden.
Alternativ **Als Text kopieren** und den Text einfügen. In Finance Intelligence unter *Bargeldausgaben → Vom Handy importieren* Datei oder Text einspielen, Kategorien prüfen, bestätigen. Doppeltes Einspielen ist unschädlich.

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
