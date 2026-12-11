# Limes

Ein 3D-Tower-Defense-Spiel am römischen Grenzwall. Germanische Krieger überqueren den Grenzfluss, brechen durch die Palisade und marschieren über die Römerstraße auf das Kastell zu. Du baust Türme entlang der Straße und hältst fünfzehn Wellen lang stand.

![Kampf an der Furt](docs/kampf.webp)

Gebaut mit **HTML, CSS und JavaScript** und **three.js r170**. Alle Modelle sind prozedural im Code erzeugt (Low-Poly, flach schattiert), dazu Bloom, Himmelsreflexionen, Wind in Gras und Bäumen und weiche Schatten. Es gibt keine Build-Pipeline und keine externen Assets. Auf Touch-Geräten und schwächeren Rechnern startet das Spiel automatisch mit niedriger Grafikstufe (geringere Auflösung, kleinere Schattenkarte, Bloom in halber Auflösung). Das Spiel ist eine **PWA** und läuft nach dem ersten Besuch offline.

## Spielen

Das Spiel ist eine statische Seite. Den Repository-Ordner auf einen beliebigen statischen Host legen (zum Beispiel GitHub Pages: Settings → Pages → Branch `main`, Ordner `/`) und die URL öffnen. Alle Pfade sind relativ, Unterordner funktionieren also auch.

### Lokal starten

Service Worker brauchen `http://localhost` oder HTTPS. Direkt aus dem Dateisystem geöffnet lädt der Browser die ES-Module nicht.

```sh
python -m http.server 8123 --bind 127.0.0.1
# dann http://127.0.0.1:8123/ öffnen
```

### Auf dem Handy installieren

Seite über HTTPS öffnen, dann im Browsermenü „Zum Startbildschirm hinzufügen“ (iOS: Teilen-Menü). Das Spiel startet im Vollbild.

## Steuerung

| Aktion | Maus / Tastatur | Touch |
| --- | --- | --- |
| Karte verschieben | Linke Maustaste ziehen | Ein Finger ziehen |
| Drehen | Rechte Maustaste ziehen, `Q` / `E` | – |
| Zoomen | Mausrad | Zwei Finger |
| Turm wählen | `1` bis `4` oder Karte unten | Karte unten antippen |
| Turm bauen | Feld anklicken (Vorschau), dann „bauen“, erneuter Klick oder `Enter` | Feld antippen (Vorschau), dann „bauen“ antippen |
| Turm aufwerten | Turm anklicken, dann `U` oder Knopf | Turm antippen |
| Welle starten oder früh rufen | `Leertaste` | Knopf unten rechts |
| Zielwahl des Turms | Turm anklicken, dann `T` oder Knopf | Turm antippen |
| Pause | `P` | Knopf oben rechts |
| Tempo 1× / 2× / 3× | `F` | Knopf oben rechts |
| Ton an/aus | `M` | Knopf oben rechts |
| Grafikqualität Hoch/Niedrig | Knopf oben rechts | Knopf oben rechts |

## Türme

| Turm | Kosten | Stärke |
| --- | --- | --- |
| **Sagittarii** (Bogenschützen) | 60 | Schnell, billig, schwach gegen Schilde |
| **Scorpio** (Ballista) | 110 | Bolzen durchschlagen mehrere Gegner, große Reichweite |
| **Onager** (Katapult) | 160 | Brandgeschosse mit Flächenschaden, Mindestreichweite |
| **Aquila** (Standarte) | 90 | Schießt nicht, gibt Türmen in der Nähe +20 bis +40 % Schaden und halb so viel Tempo |

Jeder Turm hat drei Stufen. Verkaufen bringt 70 % der Investition zurück. Angreifende Türme haben eine Zielwahl: vorderster, stärkster oder nächster Gegner.

Ist die letzte Gruppe einer Welle auf dem Feld, kann die nächste Welle früh gerufen werden; das bringt den Sold sofort plus 15 Denare. Nach dem Sieg in Welle 15 geht es auf Wunsch im Endlosmodus weiter. Der Rekord wird im Browser gespeichert.

## Gegner

| Gegner | Eigenschaft |
| --- | --- |
| **Krieger** | Standard |
| **Berserker** | Schnell, wenig Leben |
| **Schildwall** | Langsam, viel Leben, Pfeile prallen größtenteils ab |
| **Reiter** | Ab Welle 6, schnell und zäh |
| **Häuptling** | Boss in jeder fünften Welle, kostet 5 Leben |

## Aufbau

```
index.html            Seite, HUD und Overlays
css/style.css         Gestaltung
js/main.js            Spiel: Szene, Modelle, Karte, Logik, Eingabe, Ton
sw.js                 Service Worker (Offline-Cache, Update-Erkennung)
version.js            Versionsnummer
manifest.webmanifest  PWA-Manifest
vendor/three/         three.js r170 (MIT) und BufferGeometryUtils
fonts/                Cinzel, Cinzel Decorative und Marcellus (SIL OFL)
tex/                  Texturen und Titelbild (mit FLUX.2 [klein] generiert)
icons/                App-Icons
```

## Versionen und Updates

Die Versionsnummer steht nur in `version.js`. Nach jeder Änderung dort erhöhen. Der Service Worker erkennt die neue Fassung (er prüft beim Start, alle 15 Minuten und beim Zurückkehren in die App), lädt sie im Hintergrund und das Spiel blendet „Neue Fassung bereit · Jetzt aktualisieren“ ein. Die aktuelle Version steht auf dem Startbildschirm.

Neue Dateien müssen zusätzlich in die Liste `FILES` in `sw.js`.

## Lizenzhinweis Grafiken

Die Texturen in `tex/` und die App-Icons in `icons/` wurden lokal mit FLUX.2 [klein] 9B erzeugt und fallen unter die FLUX Non-Commercial License: nur für nicht-kommerzielle Nutzung.
