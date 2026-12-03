# WorldQuiz

Ein deutschsprachiges Lernspiel über die Länder der Welt. Gestaltung und
Kartenbedienung orientieren sich am BayernQuiz desselben Autors.

## Lokal starten

Node.js 24 oder neuer und Python 3 werden benötigt. Keine npm-Abhängigkeiten.

```sh
npm test
npm run build
npm run serve:dist
```

Danach `http://localhost:8000/` öffnen. Nicht direkt als `file://` öffnen:
Die Anwendung lädt ihre lokalen Daten über HTTP.

## Lernen und spielen

**Lernen** ist standardmäßig ausgewählt. Ein Klick auf ein Land oder einen
kleinen Länderpunkt öffnet Flagge, deutschen Namen, Hauptstadt beziehungsweise
Regierungssitz, Kontinent, ungefähre Fläche, geschätzte Einwohnerzahl mit Bezugsjahr, einen kurzen Fakt und einen
deutschen Wikipedia-Link. Über die Region kann die Karte auf einen Kontinent
fokussiert werden. Die übrigen Länder bleiben anklickbar.
Auf Smartphones und Tablets werden die Länderinformationen unterhalb der Karte
angezeigt und automatisch in den sichtbaren Bereich gescrollt. Im Quiz bleibt die
Frage angeheftet; **Weiter** bringt die nächste Frage und die Karte wieder ins Bild.

**Länder finden** fragt nach der Lage eines Landes. Zur Auswahl stehen 5, 10,
15, 20 oder alle Länder der Region; Standard sind 10. Ziele wiederholen sich
innerhalb einer Runde nicht. Nur die erste gültige Auswahl zählt. Die richtige
Antwort wird grün, eine falsche Auswahl rot markiert und zusätzlich als Text
erklärt. Nach der Antwort öffnen sich die Informationen zum gesuchten Land.
Weitere Klicks erlauben das Erkunden, ohne Punkte zu verändern.

**Hauptstädte zuordnen** nennt eine Hauptstadt beziehungsweise einen Regierungssitz.
Wähle das zugehörige Land auf der Karte. Bei mehreren hinterlegten Hauptstädten
oder Sitzen werden alle Namen mit ihren Zusatzangaben gemeinsam angezeigt.
Regionen, Fragenanzahl, Wertung und Fehlerübungen funktionieren wie bei
**Länder finden**. Rückmeldungen und Fehlerübersicht enthalten auch die Hauptstädte.

**Flaggenquiz** zeigt eine Flagge. Wähle das zugehörige Land auf der Karte.
Regionen, Fragenanzahl, Wertung, persönliche Rekorde und Fehlerübungen funktionieren
wie bei **Länder finden**. Die Auflösung nennt das gesuchte Land; die Fehlerübersicht
zeigt zusätzlich die Flagge.

**Einwohnerzahl** nennt ein Land und das Bezugsjahr der Schätzung. Wähle aus vier
gerundeten Zahlen die ungefähre Einwohnerzahl. Die Zahlen sind auf zwei
signifikante Stellen gerundet und deutlich voneinander getrennt. Verwendet werden
die gebündelten historischen Schätzungen von 2017–2020. Vor der Antwort öffnen
Kartenklicks keine Länderprofile; danach kannst du die Karte wieder erkunden.
Regionen, Fragenanzahl, persönliche Rekorde und Fehlerübungen funktionieren wie
bei den anderen Quizthemen.

**Flüsse finden** fragt „Wo fließt …?“. Wähle den gesuchten blauen Flusslauf
auf der Karte. Enthalten sind 38 bekannte Flüsse aus allen sechs Regionen.
Vor dem Start, nach einer Antwort und nach der Runde lassen sich Name,
ungefähre Länge und ein Wikipedia-Link erkunden. Der richtige Verlauf wird grün,
eine falsche Auswahl rot markiert; die erste gültige Auswahl zählt.
Bei überlappenden Auswahlbereichen wird der nächstgelegene Flusslauf gewählt.
Länder dienen in diesem Modus als Orientierung. In **Lernen** bleiben Flüsse ausgeblendet.

Regionen, automatische Fortsetzung, Rekorde und Fehlerübungen funktionieren
wie bei **Länder finden**. Zur Auswahl stehen 5, 10, 15, 20 oder alle Flüsse der
Region, soweit der Pool groß genug ist. Ozeanien enthält vier Flüsse und wird
mit allen vier gespielt. Benannte Nebenflüsse wie Missouri und Darling sind
eigene Ziele. Die Karte zeigt vereinfachte Verläufe; die Längen stammen aus den
verlinkten Quellen und wurden nicht aus der Karte berechnet.

**Berge finden** fragt „Wo liegt …?“. Wähle den gesuchten Gipfel an seiner
dreieckigen Markierung auf der Karte. Enthalten sind 40 bekannte Berge aus allen
sechs Regionen. Vor dem Start, nach einer Antwort und nach der Runde kannst du
Name, ungefähre Höhe und einen Wikipedia-Link erkunden. Ländernamen und Flüsse
sind in diesem Modus keine Antworten. Die erste gültige Auswahl zählt; richtige
und falsche Antworten werden grün beziehungsweise rot markiert.

Bei nah beieinanderliegenden Gipfeln hilft der Zoom. Die Markierungen behalten
ihre Bildschirmgröße; bei überlappenden Auswahlbereichen wird der nächstgelegene
Gipfel gewählt. Alle Berge sind außerdem per Tab und Enter / Leertaste erreichbar.
Regionen, Fragenanzahl, automatische Fortsetzung, Rekorde und Fehlerübungen
funktionieren wie bei **Flüsse finden**. Höhen werden als Näherungswerte angezeigt
und nicht abgefragt. In **Lernen** bleiben Berge ausgeblendet.

**Ozeane & Meere finden** fragt nach 110 Gewässergebieten: fünf Ozeanen, 70 Meeren sowie 35 großen Buchten und Meeresstraßen. Wähle die
zugehörige Wasserfläche. Bei Überlappungen haben Meere Vorrang vor Ozeanen;
kleinere Meere liegen über größeren. Die Grenzen sind vereinfachte Lernregionen.
Kleinere Küstengewässer gehören zur jeweils hinterlegten umgebenden Meeresregion. Land und Binnengewässer sind keine Antworten. Atlantik und
Pazifik zählen mit ihren nördlichen und südlichen Teilen jeweils als ein Ziel;
der Pazifik ist an beiden Kartenrändern auswählbar. Ergänzt sind unter anderem der Golf von Mexiko, der Golf von Bengalen, die Philippinensee und die Sargassosee. Skagerrak und Kattegat sind getrennte Ziele; die Beltsee und der Öresund gehören hier zur Ostsee. Dieser Modus wird weltweit
gespielt; die vorherige Region der anderen Modi bleibt erhalten.

**Seen finden** enthält 30 ausgewählte Seen aus allen sechs Regionen. Klicke auf
die Seefläche oder ihren kleinen Auswahlpunkt. Bei überlappenden Punkten wird der
nächste See gewählt; Zoom hilft bei nah beieinanderliegenden Seen. Auch Salzseen
wie das Kaspische Meer und zeitweise trockene Seen wie Kati Thanda–Lake Eyre sind
enthalten. Die Karte zeigt einen festen, vereinfachten Snapshot der Umrisse.

Beide Wassermodi erlauben Erkunden vor dem Start und nach einer Antwort. Die
Informationen zeigen Name, Gewässertyp, einen kurzen Fakt und einen Wikipedia-Link.
Wertung, automatische Fortsetzung, Rekorde, Fehlerübungen, zeitversetzte
Wiederholungen und Tastaturauswahl funktionieren wie bei Flüssen und Bergen.
In **Lernen** bleiben die Wasserquiz-Ebenen ausgeblendet.

**Berühmte Städte finden** enthält 48 ausgewählte Städte, jeweils acht pro Region.
Finde zum Beispiel New York, Barcelona, Kapstadt oder Sydney an ihrem violetten
Stadtpunkt. Länder dienen als Orientierung und zählen nicht als Antwort.
Vor dem Start und nach einer Antwort lassen sich Stadtname, Land, Koordinaten
und ein Wikipedia-Link erkunden. Kleine, lokal gespeicherte Stadtfotos erscheinen
beim Erkunden und nach einer Quizantwort; die Bildnachweise sind direkt verlinkt.
Bei nahen Punkten wird der nächste Stadtpunkt
gewählt; Zoom hilft beim Unterscheiden. Die Punkte behalten beim Zoomen ihre
Bildschirmgröße und sind auch per Tab und Enter / Leertaste erreichbar.
Region, Fragenanzahl, automatische Fortsetzung, Rekorde, Fehlerübungen,
zeitversetzte Wiederholungen und Lernfortschritt funktionieren wie gewohnt.
Die Stadtebene bleibt in **Lernen** ausgeblendet und ist offline verfügbar.

**Gemischtes Quiz** kombiniert Länder, Hauptstädte, Flaggen, Einwohnerzahlen,
Flüsse, Berge, Seen und Städte sowie weltweit auch Ozeane und Meere. Die Themen werden
möglichst gleichmäßig verteilt: weltweit auf neun Themen, in Kontinenten auf
acht Themen, soweit die Pools ausreichen.
Jedes Land kommt pro Runde nur einmal vor, auch über verschiedene Themen hinweg;
jeder Fluss, Berg, See, jede Stadt und jedes Meeresziel ebenfalls. Bei kleinen Pools werden
fehlende Plätze auf die übrigen Themen verteilt. **Alle** umfasst jedes verfügbare
Ziel einmal. Region, Fragenanzahl, automatische Fortsetzung und persönliche
Rekorde funktionieren wie gewohnt. Fehler werden unter dem jeweiligen Thema
gespeichert; **Fehler wiederholen** behält Thema und Ziel der verfehlten Fragen bei
und erhält keine Rekordwertung.

**Geheimnisvolles Land** ist eine endlose Hinweisrunde. Errate Länder auf der
Karte und baue deine Serie aus. Die Hinweise erscheinen nacheinander:
Einwohnerzahl mit Bezugsjahr, ungefähre Fläche, Kontinent, Hauptstädte / Regierungssitze
und schließlich die Flagge. **Nächster Hinweis** deckt freiwillig mehr auf.
Je nach Hinweisstufe bringt ein gelöstes Land 5, 4, 3, 2 oder 1 Punkt.
Eine falsche Auswahl vor dem letzten Hinweis deckt den nächsten Hinweis auf;
bereits verworfene Länder können nicht erneut geraten werden.

Jedes gelöste Land verlängert die Serie um eins. Nach 1,2 Sekunden Auflösung
folgt automatisch das nächste Land. Eine falsche Antwort beim letzten Hinweis
oder **Auflösen** beendet die Serie. Es gibt kein Zeitlimit. Alle Länder der
gewählten Region kommen vor, bevor sie erneut gemischt werden; direkt aufeinanderfolgende
Wiederholungen werden vermieden. Fragenanzahl und Weiter-Automatik entfallen.
Das Öffnen des Lernfortschritts stoppt die automatische Fortsetzung;
danach kannst du mit **Weiter** fortfahren.

Der persönliche Rekord ist die längste beendete Serie pro Region; Punkte sind
zusätzlich sichtbar und entscheiden keinen Gleichstand. Neustart, Regionswechsel,
Moduswechsel und Neuladen brechen die Serie ohne Rekord ab. Abgeschlossene Antworten
bleiben im Lernfortschritt gespeichert; unbeantwortete Länder zählen nicht.
Auch nach falschen Versuchen gilt ein später gelöstes Land als richtig.
Nur ein endgültig nicht gelöstes oder aufgelöstes Land kommt als eigenes Thema
in **Fehler & Wiederholen**. Dort und über **Fehler wiederholen** wird es mit
denselben Hinweisen in einer normalen, endlichen Übung gespielt, ohne Serienrekord
und ohne automatische Fortsetzung. Vorhandene Fehler- und Wiederholungsregeln gelten.
Der Modus funktioniert offline; Rekorde können wie gewohnt zurückgesetzt werden.
In **Gemischtes Quiz** und **90-Sekunden-Sprint** ist dieses Thema nicht enthalten.

**90-Sekunden-Sprint** ist eine gemischte Runde gegen die Uhr. Nach drei Sekunden
Startcountdown bleiben 90 Sekunden für möglichst viele Antworten. Ein Treffer
bringt 100 Punkte und pro vorherigem Treffer der laufenden Serie 25 Bonuspunkte
(bis zu 100 Bonuspunkte). Fehler kosten 50 Punkte, mindestens bleiben null Punkte,
und setzen die Serie zurück. Die Auflösung bleibt bei Treffern 0,6 Sekunden und
bei Fehlern 1,2 Sekunden sichtbar; diese Zeit zählt mit. Danach geht es automatisch
weiter. Der Timer läuft auch in anderen Tabs weiter; bei Ablauf zählen keine
weiteren Antworten. Ziele wiederholen sich erst nach Ausschöpfen des Regionspools.

Das Ergebnis zeigt Punkte, Genauigkeit und längste Serie. Sprintrekorde werden
mit den richtigen und falschen Antworten der Rekordrunde separat pro Region in diesem Browser gespeichert und lassen sich über die
Rekordverwaltung zurücksetzen. Antworten zählen zum Lernfortschritt und zur
Fehlerwiederholung; unbeantwortete Fragen zählen nicht als Fehler. **Fehler
wiederholen** startet eine normale Übung mit bis zu zehn unterschiedlichen
verfehlten Fragen. Ein Modus- oder Regionswechsel bricht den Sprint ohne Rekord ab.
Der Modus funktioniert auch offline.

**Weiter** zeigt die nächste Frage. Nach der letzten Antwort beendet
**Ergebnis ansehen** die Runde. Das Ergebnis enthält die Fehlerübersicht;
**Fehler wiederholen** übt nur diese Ziele, auch wenn nur ein Fehler vorliegt.
Weitere Übungsrunden enthalten nur die verbliebenen Fehler. **Neu starten**
startet die aktuelle Runde neu (bei Übungen mit ihrem vollständigen Fragensatz).
**Neue Runde** verwendet wieder den normalen Fragenpool.

Ein Regionswechsel oder eine Änderung der Fragenanzahl beendet eine laufende
Runde. Ein Wechsel zu einem anderen Modus beendet sie ebenfalls. Das bloße
Öffnen oder Schließen der Modusauswahl sowie die Auswahl des aktuellen Modus
behalten den Spielstand. Laufende Runden bleiben nur im Arbeitsspeicher; ein
Neuladen beginnt von vorn. Gespeicherte Fehler bleiben erhalten.

## Fehler & Wiederholen

**Fehler & Wiederholen** speichert falsch beantwortete Fragen aus **Länder finden**,
**Hauptstädte zuordnen**, **Flaggenquiz**, **Einwohnerzahl**, **Flüsse finden**, **Berge finden**, **Ozeane & Meere finden**, **Seen finden**, **Berühmte Städte finden**, **Geheimnisvolles Land**, **Gemischtes Quiz** und ihren Fehlerübungen sofort in diesem Browser. Die
Themenkarte zeigt offene Fehler und fällige Wiederholungen getrennt. Länder-, Hauptstadt-, Flaggen- und Einwohnerfragen zum
selben Land zählen getrennt. Fluss-, Berg-, Stadt- und Gewässerfragen werden pro Ziel gespeichert. Der Modus wird über die Modusauswahl aktiviert;
**Fehler wiederholen** übt weiterhin nur die Fehler der letzten Runde.

Jede gespeicherte Frage muss zweimal hintereinander richtig beantwortet werden.
Auch normale Quizrunden und Fehlerübungen zählen. Nach der ersten richtigen Antwort
erscheint **1 von 2 richtig**. Nach der zweiten bleibt die Frage für zeitversetzte
Wiederholungen gespeichert: nach **1, 3, 7, 14, 30, 30 und 30 Tagen**.
Nach sieben erfolgreichen fälligen Wiederholungen, darunter drei nach jeweils
30 Tagen, wird sie aus der Wiederholungsliste entfernt. Bei pünktlichem Üben sind
das 115 Tage nach der Korrektur. Die Lernstatistik bleibt erhalten. Ein späterer
Fehler nimmt die Frage erneut auf.

Eine falsche Antwort setzt jederzeit die Korrektur und die gesamte Terminfolge
zurück. Eine richtige Antwort vor dem Termin zählt in der Lernstatistik, verschiebt
aber keinen Termin. Auch fällige Antworten in normalen Quizrunden zählen als
Wiederholung. Ein Tag entspricht 24 Stunden; der nächste Termin wird ab der
tatsächlichen richtigen Antwort berechnet, auch bei verspäteten Wiederholungen.
Die Geräteuhr bestimmt die Fälligkeit. Es gibt keine Benachrichtigungen.

Eine Übungsrunde mischt weltweit bis zu zehn unterschiedliche Fragen aus allen
zehn Quizthemen. Offene Fehler ohne richtige Antwort haben Vorrang, danach folgen
Fehler mit einer richtigen Antwort und anschließend die ältesten fälligen
Wiederholungen. Gleichstände und die Reihenfolge im ausgewählten Fragensatz sind
zufällig. Region und Fragenanzahl sind in diesem Modus ausgeblendet.
**Neue Übungsrunde** und **Übung neu starten** wählen aus den aktuell verfügbaren
Fragen neu aus. Während einer Runde kommen keine neuen Fragen hinzu.

Themenkarte und Einstellungen zeigen offene Fehler und fällige Wiederholungen
getrennt. Ohne verfügbare Fragen ist der Start deaktiviert und der nächste Termin
wird angezeigt. Die Verfügbarkeit wird beim Öffnen, bei Rückkehr zum Tab und jede
Minute im sichtbaren Tab aktualisiert. Diese Übungen erhalten keine Rekordwertung.
Das Ergebnis zeigt korrigierte Fragen, erfolgreiche Wiederholungen und davon
abgeschlossene Fragen sowie verbleibende Fehler und fällige Wiederholungen.
Auch nach einer fehlerfreien Runde können weitere Fragen oder Termine verbleiben.

Bestehende gespeicherte Fehler werden mit ihrem Korrekturfortschritt übernommen.
Früher bereits gelöschte Fehler lassen sich nicht nachträglich übernehmen.

Antworten werden sofort gespeichert: Abbrechen, Moduswechsel und Neuladen
behalten den Fortschritt. Die Speicherung benötigt weder Konto noch Server.
Falls Browser-Speicher ausfällt, bleiben Fehler für die Sitzung erhalten; ein
Hinweis erscheint in den Einstellungen. Das Löschen der Browserdaten entfernt
sie. Das Zurücksetzen von Rekorden hat keinen Einfluss auf gespeicherte Fehler.
Fehler aus Sitzungen vor Einführung dieser Funktion können nicht übernommen werden.

## Lernfortschritt

**Lernfortschritt** öffnet eine Übersicht, ohne die aktuelle Runde zu verlassen.
Thema und Region lassen sich unabhängig von den Quizeinstellungen filtern.
Die Übersicht zeigt richtige Antworten insgesamt und in den letzten 100 Antworten,
die Anzahl normaler und Übungsantworten sowie die Abdeckung nach Thema und Kontinent.
Abdeckung zählt unterschiedliche ausprobierte Fragen, nicht beherrschte Inhalte:
Land, Hauptstadt, Flagge, Einwohnerzahl und Geheimnisvolles Land desselben Landes zählen jeweils einzeln.
Die Kontinentzuordnung folgt dem Ziel der Frage, auch in weltweiten und gemischten Runden. Ozeane und Meere zählen ausschließlich weltweit und nach Thema; sie erscheinen nicht in den Kontinentstatistiken.

Jede erste gültige Antwort zählt sofort, einschließlich Fehlerübungen und später
abgebrochener Runden. In Geheimnisvolles Land zählt die Auflösung eines Landes
als eine Antwort; einzelne Fehlversuche und Hinweise zählen nicht zusätzlich. Weitere Kartenklicks zählen nicht. Ein Neustart erzeugt neue
Versuche; bisherige Antworten bleiben erfasst. Die Rundenliste zeigt bis zu 20
passende abgeschlossene Runden aus den letzten 100, mit Datum, Region und Ergebnis.
Gemischte Runden und Korrekturübungen erscheinen unter ihren enthaltenen Themen,
zeigen aber das gesamte Rundenergebnis. Der Regionsfilter bezieht sich bei Runden
auf die gewählte Rundenregion. Eine Runde ist erst nach **Ergebnis ansehen** abgeschlossen; eine Serie in
Geheimnisvolles Land endet direkt mit dem endgültigen Fehler oder Auflösen.

**Offene Fehler** zeigt den Korrekturfortschritt; **Geplante Wiederholungen** zeigt
Termine, Fälligkeit und die Anzahl bereits geschaffter Wiederholungen. Beide Listen
folgen den Themen- und Regionsfiltern.
**Fehler & Wiederholen** wählt unabhängig von diesen Filtern den weltweiten Übungsmodus aus; die Übung wird dort
gestartet. Während einer laufenden Runde ist dieser Wechsel deaktiviert.
Das Öffnen des Dialogs stoppt automatisches Weitergehen; nach dem Schließen geht
es mit **Weiter** manuell weiter. Für spätere Antworten bleibt die gewählte Automatik aktiv.

Die Erfassung beginnt mit Einführung der Funktion; ältere Rekorde enthalten keine
Antwortstatistik und werden nicht übernommen. Fortschritt bleibt ausschließlich in
diesem Browser und funktioniert offline. Bei Speicherfehlern bleibt er für die Sitzung
erhalten; der Dialog zeigt einen Hinweis. Das Löschen der Browserdaten entfernt ihn.
Das Zurücksetzen von Rekorden und das Korrigieren von Fehlern löschen keine Lernstatistik.

## Persönliche Rekorde

**Länder finden**, **Hauptstädte zuordnen**, **Flaggenquiz**, **Einwohnerzahl**, **Flüsse finden**, **Berge finden**, **Ozeane & Meere finden**, **Seen finden**, **Berühmte Städte finden** und **Gemischtes Quiz** speichern persönliche Rekorde
getrennt nach Modus, Region und Fragenanzahl. Die Themenkarten und Einstellungen
zeigen **Dein Rekord** für die aktuelle Auswahl. Das Ergebnis meldet einen ersten,
verbesserten oder eingestellten Rekord. Nur richtige Antworten zählen; es gibt
keine Zeitwertung. Erst das Weitergehen nach der letzten Antwort beendet und
wertet die Runde, auch bei automatischem Weitergehen. Lernen, abgebrochene und
neu gestartete Runden sowie Fehlerübungen erhalten keine Rekordwertung.

Rekorde bleiben ausschließlich in diesem Browser gespeichert, ohne Konto oder
Übertragung an einen Server. Das Löschen der Browserdaten entfernt sie. Ist
Browser-Speicher nicht verfügbar, bleiben Rekorde für die aktuelle Sitzung
erhalten; ein Hinweis erscheint in den Einstellungen.

**Rekorde zurücksetzen…** bietet nach einer Bestätigung den Rekord der aktuellen
Auswahl oder alle Rekorde zum Löschen an. Während einer laufenden Runde ist das
Zurücksetzen nicht verfügbar. **Abbrechen** oder Escape schließt den Dialog ohne
Änderungen. Andere Einstellungen bleiben erhalten; das Löschen kann nicht
rückgängig gemacht werden. Scheitert das Speichern der Löschung, bleiben die
Rekorde erhalten und der Dialog zeigt einen Hinweis.

## Kartenbedienung

- Maus: Mausrad oder **+ / −** zum Zoomen (100–3200 %); Ziehen zum Verschieben.
- Touch: Zwei Finger zoomen; bei vergrößerter Karte verschiebt ein Finger.
  Bei 100 % scrollt ein Finger die Seite.
- Tastatur: Karte per Tab fokussieren, **+ / −**, Pfeiltasten und **Pos1**
  verwenden. Länder mit Tab und **Enter / Leertaste** auswählen.
- **Zurücksetzen** zeigt die ganze Welt. Der Ausschnitt bleibt zwischen
  Fragen erhalten; Rundenstart und Regionswechsel fokussieren die gewählte Region.
- Kleine Länder und Inselstaaten sind zusätzlich über Punkte auswählbar.
  Bei dicht benachbarten Punkten hilft der Zoom.

## Daten und Aktualisierung

Enthalten sind 193 UN-Mitglieder sowie Palästina und Vatikanstadt als geografische
Darstellung des Heiligen Stuhls. Hinzu kommen Kosovo, Taiwan und Westsahara:
Insgesamt sind 198 Länder und Gebiete im Lernen und in den vier Länderquizmodi auswählbar. Das Flussquiz besitzt einen eigenen Pool mit 38 Flüssen, das Bergquiz einen mit 40 Gipfeln. Dazu kommen 110 Ozeane, Meere, Buchten und Meeresstraßen sowie 30 Seen.
Weitere Gebiete dienen als nicht gewerteter Kartenkontext.
Die Kontinentzuordnung ist eine feste Lernzuordnung, beschrieben
in [Daten und Quellen](ATTRIBUTION.md).

Die Karte verwendet Natural Earth 1:50m in Equal-Earth-Projektion. Flaggen und
Länderdaten sowie kleine Fotos aller 40 Berge sind lokal gebündelt. Die Fotos erscheinen
in den Berginformationen beim Erkunden und nach einer Quizantwort. Beim Spielen gibt es keine externen API- oder
Bildaufrufe. Die gebaute Version ist als App installierbar und nach dem ersten vollständigen Download offline nutzbar.

Ausgangsdaten stehen unter `assets/data/`. `scripts/generate-data.py` enthält
deutsche Namens- und Hauptstadtanpassungen, Fakten und die Kartenprojektion.
Nach Änderungen erzeugt `npm run data:generate` die Profile und das SVG einschließlich der Flussprofile, Flussläufe, Bergmarkierungen, Stadtpunkte und Gewässerflächen neu,
ohne Netzwerkzugriff oder zusätzliche Python-Pakete. Neue Flaggen können
explizit mit `python3 scripts/download-flags.py` heruntergeladen werden;
vorhandene Dateien werden übersprungen. Der normale Build lädt nichts herunter.
Stadtfotos und ihre Bildnachweise werden mit `python3 scripts/fetch-city-images.py`
heruntergeladen; `--refresh` erneuert vorhandene Dateien. Die Lizenzen stehen in
[Bildnachweise: Städte](assets/cities/ATTRIBUTION.md). Der normale Build lädt keine Bilder herunter.
Bergfotos und Bildnachweise werden mit `python3 scripts/fetch-mountain-images.py`
heruntergeladen; `--refresh` erneuert vorhandene Dateien. Die zugehörigen Lizenzen
stehen in [Bildnachweise: Berge](assets/mountains/ATTRIBUTION.md).

Der Metadatensnapshot stammt aus mledoze/countries (ODbL), anstelle der im
ursprünglichen Entwurf vorgesehenen Wikidata-Abfrage. Die abgeleitete Datenbank
und die Lizenz werden mit ausgeliefert. Quellen, Abrufdatum und Lizenzhinweise
stehen in [ATTRIBUTION.md](ATTRIBUTION.md).
Die Einwohnerzahlen stammen aus dem gebündelten Natural-Earth-Snapshot
(Schätzungen von 2017–2020) und werden nicht laufend aktualisiert.

## Als App installieren und offline spielen

Die gebaute Version in `dist/` ist eine Progressive Web App (PWA). Auf Android
WorldQuiz in Chrome öffnen und **App installieren** wählen, sobald der Knopf
angeboten wird. Alternativ im Browsermenü **App installieren** oder **Zum
Startbildschirm hinzufügen** wählen; auf iPhone und iPad in Safari das Teilen-Menü
und **Zum Home-Bildschirm** verwenden. Die genaue Installation hängt vom Browser
ab. Das WorldQuiz-Symbol öffnet die App in einem eigenen Fenster.

Beim ersten Onlinebesuch lädt der Service Worker das gesamte veröffentlichte
Paket herunter: Karte, alle Flaggen, Spieldateien, Quelldaten und Lizenznachweise
(einschließlich App-Symbolen und aller Gewässerdaten). Erst **Offline verfügbar** bestätigt den
abgeschlossenen Download. Danach funktionieren alle dreizehn Modi und auch bisher
ungeöffnete Länderprofile ohne Verbindung. Externe Wikipedia- und Quellenlinks
benötigen weiterhin Internet. **Offline noch nicht verfügbar** bedeutet, dass der
Download noch läuft, fehlgeschlagen ist oder der Browser die Offlinefunktion
nicht unterstützt. Bei einer späteren Onlineöffnung wird die Installation erneut
versucht. Browser können gespeicherte Dateien bei Speicherknappheit oder beim
Löschen von Websitedaten entfernen.

Updates werden beim Onlineöffnen im Hintergrund vollständig heruntergeladen.
Sie werden aktiv, sobald alle offenen WorldQuiz-Fenster und -Tabs geschlossen
sind. Eine laufende Runde wird nicht neu geladen. Rekorde und gespeicherte Fehler
bleiben unter ihren bisherigen Browser-Speicherschlüsseln erhalten; laufende
Runden werden nicht gespeichert. Browserdaten sind an Browser und Hosting-Origin
gebunden und werden bei einem Domainwechsel nicht automatisch übernommen.

Zum Prüfen `npm run build` und `npm run serve:dist` ausführen. Auf
`http://localhost:8000/` ist der Service Worker auch ohne HTTPS erlaubt. In den
Chromium-Entwicklerwerkzeugen unter **Application** Manifest, Service Worker und
Cache Storage prüfen. Nach **Offline verfügbar** im Network-Panel **Offline**
aktivieren und die Seite neu laden; alle Modi und bisher ungeöffnete Flaggen
müssen funktionieren. Auf Android zusätzlich nach der Installation im Flugmodus
über das App-Symbol starten. Eine unverschlüsselte LAN-IP ersetzt beim Testen auf
dem Telefon kein HTTPS. Direktes Öffnen per `file://` oder das Ausliefern von
`src/` unterstützt die Offlineinstallation nicht.

Die PNG-App-Symbole sind vom vorhandenen `src/globe.svg` abgeleitet; die
maskierbare Variante hat einen deckenden Hintergrund und zusätzlichen Innenabstand.
Die Symbole sind eingecheckt; der normale Build benötigt keine Grafikwerkzeuge.

## Statisch veröffentlichen

Den gesamten Inhalt von `dist/` auf einem statischen HTTPS-Host bereitstellen,
beispielsweise GitHub Pages. Domainwurzel und Unterverzeichnisse wie
`/WorldQuiz/` werden unterstützt; Unterverzeichnisse mit abschließendem Slash
ausliefern. `manifest.webmanifest` als `application/manifest+json`, JavaScript
(einschließlich `sw.js`) mit JavaScript-MIME-Typ und SVG als `image/svg+xml`
ausliefern. Für `sw.js` und `index.html` `Cache-Control: no-cache` setzen; für die
übrigen unversionierten Dateinamen keine dauerhaft unveränderlichen HTTP-Caches
verwenden. Neue Builds vollständig und möglichst atomar bereitstellen, damit
die Offlineinstallation keine Dateien verschiedener Versionen mischt.
Ein Backend, Benutzerkonto oder API-Schlüssel ist nicht erforderlich.

Für GitHub Pages unter **Settings → Pages → Source** die Option
**GitHub Actions** auswählen. Der Workflow `.github/workflows/pages.yml`
baut und veröffentlicht die App bei jedem Push auf `main`. Er kann auch
manuell über **Actions → Deploy to GitHub Pages → Run workflow** gestartet werden.
Build und Upload laufen in einem eigenen Job vor der Veröffentlichung. Bei einem
vorübergehenden Deploymentfehler kann nur der fehlgeschlagene Deploymentjob erneut
gestartet werden; er verwendet den ursprünglichen Artefaktnamen. Ist das Artefakt
bereits abgelaufen, einen neuen Workflow über **Run workflow** starten.

## Architektur und Erweiterungen

Die Anwendung bleibt eine statische App ohne npm-Abhängigkeiten. `src/topics.js`
definiert stabile Themen-IDs, Beschriftungen, Kartenebenen, Regionsregeln und die
Teilnahme an gemischten Runden. `src/topic-catalog.js` bündelt die geladenen Daten,
Zielindizes, Auswahlprüfung und regionalen Fragenpools. Die vier Länderthemen
teilen sich im gemischten Quiz weiterhin einen gemeinsamen Pool ohne Wiederholungen.

`src/session.js` steuert Rundenstart, Antworten, Hinweise, Fortsetzung und Abbruch.
Nur dieser Controller koordiniert das Speichern von Antworten und abgeschlossenen
Runden sowie die Spieltimer. Uhr, Zufall und Scheduler sind für Tests austauschbar.
Die getrennten Regeln für normale Runden, Sprint und geheimnisvolle Länder stehen
weiterhin in ihren jeweiligen Spielmodulen. Der Controller meldet Änderungen an die
Browseransicht; DOM, Fokus, Scrollen und Layout gehören in die Ansichten.

`src/map-view.js` besitzt SVG, Ebenensichtbarkeit, Markierungen, Zoom und
Maus-/Tastaturauswahl. Punktziele verwenden die gemeinsame Auswahl in
`src/map-selection.js`; Flüsse behalten ihre eigene Abstandsmessung zum Verlauf.
`src/question-view.js`, `src/results-view.js` und `src/feature-view.js` zeigen
Fragen, Ergebnisse und Profile an. `src/app.js` lädt Daten, verbindet Controller
und Ansichten und verwaltet Browserereignisse und Einstellungen.

Neue Themen werden zuerst in `topics.js` definiert und mit ihren Daten an den
Katalog angeschlossen. Neue Fragetypen benötigen zusätzlich ihre Darstellung und
Antwortregeln; neue geografische Ebenen ihre generierte SVG-Ebene. Fortschritt,
Fehlerübungen und Poolvalidierung beziehen Themen und Ziele aus dem Katalog.
Bestehende Browser-Speicherschlüssel und Datenformate bleiben erhalten; historische
Rekordgrößen werden ausdrücklich im Rekordmodul berücksichtigt. Die bisherigen
positionalen Service-Konstruktoren bleiben kompatibel, neuer Anwendungscode nutzt
benannte Optionen wie `createProgress({ catalog })`.

## Tests

`npm test` prüft Ländervollständigkeit und lokale Flaggen, Kartenreferenzen,
Marker und Antimeridian-Geometrie, Fluss- und Bergprofile und Quellzuordnung, reproduzierbare
Datengenerierung, Fragenpools, Wertung, Fehlerübungen sowie
Zoomgrenzen und Gestenerkennung. Lernfortschritt-Tests prüfen Antwortzählung,
Themen- und Regionsfilter, Abdeckung, begrenzte Verlaufsspeicherung und Speicherfehler.
Die PWA-Tests prüfen Manifest, PNG-Abmessungen,
vollständigen Offlinecache, Build-Versionen, Installationssteuerung, Statusanzeigen,
fehlgeschlagene Downloads und die Cache-Isolation bei Root- und Unterverzeichnis-Hosting.
Gewässertests prüfen die 130 Gewässerprofile, Quellen, regionalen Pools, gemischten Runden, Speicherung und die Auswahl kleiner Seen.
Sprinttests prüfen Timergrenzen, Serienwertung, Themenverteilung, Poolwechsel,
Lernfortschritt und Rekordspeicherung. Mit der unten beschriebenen Chromium-Instanz
prüft `node scripts/browser-sprint.mjs` zusätzlich alle neun Themen, Tastaturauswahl,
mobile Darstellung, Fehlerübungen, Rekordreset und Offline-Neustart. Der Test
verwendet ein bereinigtes Browserprofil; dafür eine separate Testinstanz verwenden.
Für einen Browser-Smoke-Test nach dem Build siehe `scripts/browser-smoke.mjs`.
Der Browser-Smoke-Test prüft auch Berg- und Stadtfragen, Tastaturauswahl, Maus
und Touch sowie regionale gemischte Runden mit acht und weltweite Runden mit
neun Themen.
Die Wiederholungstests prüfen Migration, Fälligkeit, sieben Intervalle, Abschluss und
erneute Aufnahme nach Fehlern. Nur die Browser-Prüfungen für Wiederholungen starten:
`node scripts/browser-smoke.mjs http://localhost:8000/ http://127.0.0.1:9223 --reviews-only`.
Der Browser-Smoke-Test prüft außerdem geheimnisvolle Länder auf Desktop und Mobilgeräten,
das Pausieren ihrer Fortsetzung im Fortschrittsdialog und die zugehörigen Fehlerübungen.
Für Lernfortschritt prüft er leere und gefüllte Ansichten, Filter, Rundenergebnisse,
Übungsantworten, Neuladen, die mobile Darstellung sowie das Pausieren der Automatik.
Nur das Flussquiz prüfen: `node scripts/browser-smoke.mjs http://localhost:8000/ http://127.0.0.1:9223 --rivers-only`.
Nur die Gewässermodi und gemischte Runden prüfen: `node scripts/browser-smoke.mjs http://localhost:8000/ http://127.0.0.1:9223 --water-only`.
Nur die Stadt- und gemischten Runden prüfen:
`node scripts/browser-smoke.mjs http://localhost:8000/ http://127.0.0.1:9223 --cities-only`.
Mit derselben dort beschriebenen Chromium-Instanz prüft
`node scripts/browser-pwa-smoke.mjs` zusätzlich Manifest, Offline-Neustart,
unbesuchte Flaggen, alle dreizehn Modi, Lernfortschritt nach Offline-Neuladen und den Update-Lebenszyklus unter `/` und
`/WorldQuiz/`. Der PWA-Test startet einen temporären lokalen HTTP-Server und
benötigt keinen bereits laufenden App-Server; `dist/` bleibt unverändert.

Der Anwendungscode steht unter GPL-3.0-or-later. Drittdaten besitzen die in
den Quellenhinweisen angegebenen Lizenzen.
