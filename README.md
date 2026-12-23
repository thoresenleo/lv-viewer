# LV-Viewer

Leistungsverzeichnisse nach **ÖNORM A 2063** ansehen und zwei Angebote vergleichen.
Eine einzige HTML-Datei: kein Programm zu installieren, kein Internet nötig, keine
Daten verlassen den Computer.

Kein Produkt von Austrian Standards. Alle Angaben ohne Gewähr: Maßgeblich bleibt
die Datei selbst und das AVA-Programm, mit dem sie geprüft wird.

## Starten

`lv-viewer.html` doppelt anklicken. Sie öffnet sich im Standardbrowser (aktuelles
Edge, Chrome, Firefox oder Safari). Die Datei darf überall liegen, auch allein
ohne den Rest dieses Ordners, zum Beispiel auf einem USB-Stick.

Zum Ausprobieren liegen im Ordner `beispiele` drei erfundene Dateien:

| Datei | Inhalt |
| --- | --- |
| `ausschreibung.onlv` | Ausschreibungs-LV ohne Preise |
| `angebot_huber.onlv` | Angebot A |
| `angebot_gruber.onlv` | Angebot B, mit einer geänderten Menge, einem Rechenfehler und einer nicht angebotenen Position |

## Ein LV ansehen

1. **Datei öffnen** oder eine `.onlv`-Datei in das Fenster ziehen.
2. Oben stehen Gesamtpreis netto, Betrag inkl. USt, Anzahl der Positionen und die
   Prüfhinweise. Unter **Kopfdaten** stehen Vorhaben, Auftraggeber, Bieter, Fristen.
3. Der Baum zeigt die Gliederung mit den Summen je Gruppe. Ein Klick auf eine Gruppe
   klappt sie auf und zeigt rechts ihre Vorbemerkung.
4. Ein Klick auf eine Position zeigt rechts Menge, Preise, Bieterangaben und den
   Langtext. Vorbemerkungen der übergeordneten Gruppen lassen sich dort aufklappen.
5. **Suchen** findet Positionsnummer, Stichwort, Langtext, Grundtext und
   Bieterangaben. Alle eingegebenen Wörter müssen vorkommen; `daemmung` findet
   auch „Dämmung“.

### Prüfhinweise

Der Viewer rechnet nach und meldet, was nicht zusammenpasst: Positionspreis ungleich
Menge × Einheitspreis, Preisanteile ungleich Einheitspreis, Gruppen- oder LV-Summe
ungleich der Summe der Positionen, doppelte Positionsnummern. Er ändert nichts an
den Werten. Abweichungen bis 1 Cent gelten als Rundung.

## Zwei Angebote vergleichen

1. Oben auf **Vergleichen** wechseln.
2. **Datei A wählen** und **Datei B wählen**, oder beide Dateien zusammen ins
   Fenster ziehen (auch auf die Startseite). Ein Angebot, das gerade unter
   „Ansehen“ offen ist, steht schon als A bereit.
3. Die Karten oben zeigen beide Gesamtpreise und die Differenz B − A, dazu die
   Differenz nur über jene Positionen, die beide angeboten haben. Die Liste darunter
   nennt, was auffällt: fehlende oder nicht angebotene Positionen, abweichende
   Mengen oder Texte, verschiedene Bieterangaben.
   Bietet eine Seite nicht alles an, steht über den Karten eine Warnung: Die
   niedrigere Gesamtsumme ist dann nicht automatisch das günstigere Angebot. Die
   Warnung nennt, wer bei den gemeinsamen Positionen günstiger ist, und steht auch
   im Excel-Export.
4. In der Tabelle ist der niedrigere Einheitspreis grün. Ein Klick auf eine Zeile
   zeigt beide Texte nebeneinander. Filtern, suchen und nach der größten Differenz
   sortieren ist möglich.

Positionen werden über ihre Positionsnummer zugeordnet. **A und B tauschen** dreht
die Richtung der Differenz um.

## Excel-Export

**Excel-Export** legt eine `.xlsx`-Datei im Download-Ordner ab.

- Beim Ansehen: Blatt `LV` mit allen Gruppen und Positionen (Mengen und Preise als
  Zahlen, Filter in der Kopfzeile), Blatt `Kopfdaten` mit den Prüfhinweisen.
- Beim Vergleich: Blätter `Übersicht`, `Vergleich` und `Gruppen`.

Die Summen sind Werte, keine Formeln. Sehr lange Langtexte werden nach 32 000
Zeichen abgeschnitten (Grenze von Excel).

## Was zählt in die Summen?

Normalpositionen und Positionen einer Variante. **Wahlpositionen**,
**Eventualpositionen** und nicht angebotene Positionen zählen nicht mit.

Steht in der Datei ein Gesamtpreis, wird dieser gezeigt; er enthält die Nachlässe
und Aufschläge. Sonst addiert der Viewer die Positionen. Die Summen je Gruppe und
im Vergleich „Summe der Positionen“ sind immer **ohne** Nachlässe.

## Grenzen

- Liest ONLV (Leistungsverzeichnisse) der Ausgaben 2009/2011, 2015 und 2021.
  Leistungsbücher (ONLB), Abrechnungen (ONRE) und alte Datenträger nach ÖNORM B 2063
  werden nicht geöffnet.
- Die Datei wird nicht gegen das Schema geprüft. Eine fehlerhafte, aber lesbare
  Datei wird so angezeigt, wie sie ist.
- Nicht angezeigt: Grafiken, Mengenermittlung, Kennwerte, Teilangebote,
  Variantensummen, Zusatzangebote und Vertragsanpassungen innerhalb eines
  Abrechnungs-LV.
- Der Vergleich ordnet nur nach Positionsnummern zu.
- Bisher nur mit selbst erzeugten Testdateien geprüft, nicht mit Exporten aus
  AVA-Programmen.
- Höchstens 150 MB je Datei; große Dateien brauchen beim Öffnen einige Sekunden.

## Datenschutz

Die Seite enthält eine Sicherheitsrichtlinie (Content Security Policy), mit der der
Browser jede Verbindung nach außen verbietet. Es wird nichts hochgeladen, nichts
gespeichert und nichts nachgeladen. Wer die Seite neu lädt, beginnt von vorn.

## Entwicklung und Tests

Alles steckt in `lv-viewer.html`: das Skript `lv-core` liest, vergleicht und
exportiert, `lv-ui` bedient die Seite. Die Tests laufen mit
[Node.js](https://nodejs.org) ab Version 22 ohne zusätzliche Pakete und ohne Browser
(die Oberfläche läuft gegen eine kleine nachgebaute Seite, `tests/fakedom.mjs`).
Für den Excel-Test wird zusätzlich Python gebraucht.

```
node --test tests/*.test.mjs
node tests/testdata.mjs          # schreibt die Beispieldateien neu
```

**Schema-Prüfung der Testdateien** (nur Windows): Die Schemadateien zu ÖNORM A 2063
gibt es kostenlos bei Austrian Standards unter *Download Library → Supplements
ÖNORM A 2063*. Sie gehören nicht in dieses Repository. Entpacken und:

```
$env:A2063_SCHEMA = 'C:\Pfad\zum\Schema-2021'
$env:A2063_SCHEMA_2015 = 'C:\Pfad\zum\Schema-2015'   # optional
$env:A2063_SCHEMA_2009 = 'C:\Pfad\zum\Schema-2011'   # optional
node --test tests/*.test.mjs
```

Einzelne Dateien prüfen:

```
powershell -File tests\validate.ps1 -Schema C:\Pfad\zum\Schema-2021 datei.onlv
```

## Lizenz

MIT, siehe [LICENSE](LICENSE).
