# JARVIS OMEGA 2080 – PERFECTION · Übergabe (Stand 14.12.2026, 03:10)

Branch `omega-command`. Testversion: https://azzyno.github.io/jarvis/2080/ (Build **2080-12140430**, ohne den letzten Commit; siehe unten).
Produktion (Root-`index.html`, Vercel `api/`) ist **unverändert** – letzte produktive Version: `omega-2080-singularity-2`.

## 1. Fertiggestellt (in der Testversion, mit CI geprüft)
- **Reality X – Menschen:** Prozedurale Fussgänger haben jetzt Knie- und Ellbogengelenke (Knoten `ka/kb`, `fa/fb` als Kinder von `ga/gb`, `aa/ab`). Der natürliche Gang kommt aus `RXGLB.gait(phase)`: Hüfte, Knie in Schwung- und Standphase, gegengleiche Arme mit Ellbogen, Körperhub. Die Schrittphase hängt an der gelaufenen Strecke (1.45 m pro Doppelschritt), dadurch rutschen die Füsse nicht. Im Labor geprüft (`tools/lab-life.html?walk=0&pedry=0`).
- **Kamera:** `look()` prüft nach jedem Flug, ob die Kamera in einem Gebäude oder im Gelände steckt (Höhenabfrage, sonst Strahl von oben). Ist der Blick verdeckt, wird er steiler und weiter weg gesetzt (bis 3 Versuche), sonst wird die Kamera angehoben. Die Prüfung läuft nach 0.35 s, 2.5 s und 6 s, ausser du hast die Kamera inzwischen selbst bewegt.
- **Szenentest (`tests/world/os2080.mjs`):** Er erkennt jetzt verdeckte Bilder (eine Farbe > 55 %) und eine Kamera unter dem Gelände. w11 und w12 haben sinnvolle Blickwinkel.
  - Ergebnis w12 (Bahnhofplatz, Google 3D): Trams, Autos und Leben sehen glaubwürdig aus.
- **Visuelle Ruhe:**
  - Die Gedankenkapsel erscheint nur noch auf der Erde und nur bei Neuem. Sie überdeckt keine Titel mehr.
  - Die Systemliste in «Intelligenz» ist eine ruhige zweispaltige Liste statt leuchtender Punkte.
  - Garage: Die Beschriftungen der Hinweispunkte erscheinen erst beim Antippen.
  - Neue Kachel-Grafiken für Befehlsprotokoll, Simulationslabor, Cinema und Weltentdecker.
  - Desktop: Die Universum-Ansichten sind zentriert, die Holo-Bühnen nutzen die volle Breite.
  - Freundliche Fehlermeldungen statt Rohfehlern (Kurse, Vision).
- **Morgenbriefing (`DRIVE.briefing`):**
  - Wetter für den ganzen Tag in 4 Abschnitten (Morgen, Mittag, Nachmittag, Abend; Temperaturspanne, Regen, Schnee, Regenrisiko).
  - Fahrzeit vom Zuhause.
  - Beste Abfahrt = Arbeitsbeginn − Fahrzeit − Puffer − Winterreserve (Schnee 15 min, Frost 10 min, Nebel 5 min).
  - Den Hinweis «ohne Live-Verkehr» gibt es nur einmal pro Tag.
  - Der Arbeitsplan aus dem Gedächtnis wird jetzt berücksichtigt (das war vorher ein Fehler).
- **Fahrassistent («Ich fahre nach …», `DRIVE.advise`):** Er gibt eine Empfehlung mit Fahrzeit, Ankunft, gleichwertiger Alternative, Zugvergleich (nächste Verbindung, Verspätung, ob schneller) und Wetter oder Glätte bei der Ankunft.
- **Abfahrtszeit einheitlich:** `omega-intel` rechnet die Abfahrt für den nächsten echten Arbeitstag (heute, solange die Arbeit noch nicht begonnen hat, sonst morgen), mit derselben Winterreserve. Der KI-Kontext enthält «genau diese Zeit nennen» und ist nicht mehr abgeschnitten (2800/4600 Zeichen). Der Test «Folgefrage» besteht wieder.
- **Intelligenz statt Menüs (nur vorbereitet, siehe 2):**
  - Neue KI-Werkzeuge in `api/chat.js`: `jarvis_day`, `jarvis_task`, `jarvis_simulation`, `jarvis_explore`, `jarvis_reminder`, `jarvis_open`, plus eine Regel im Systemprompt.
  - Die Client-Umsetzung liegt in `v2/omni.js` (`T2` → `APP.tools`).
- **Holo Onlyhair:** Die Karte ist massstäblich auf die Bühne skaliert, mit kleineren Beschriftungen. Die Kurs-Bühne versucht es ein zweites Mal.
- **Leistung:** Die Kachel- und Projekt-Animationen laufen auf höchstens 30 fps, ohne DOM-Suche in jedem Frame, und pausieren im Hintergrund.
- **Tests und Werkzeuge:**
  - `world-test.yml` startet pro Testart parallel. Die Ergebnisse liegen im Branch `world-test-results-<testart>`, z. B. `-w11-w12`, `-universe`, `-transcend`, `-rooms`.
  - Der Staging-Test wartet zwischen den Bildschirmgrössen, wegen des Server-Schutzes von 60 Anfragen pro Minute.
  - `tests/world/transcend.mjs` prüft zusätzlich Tagesplan, Briefing und Fahrassistent.

Letzte CI-Ergebnisse:
- Backend-Staging 39/39, Übergang 12/12
- Räume: alle bestanden
- Universum 19/19
- Transcendence 27/27
- Funktionen 11/11

Fehlschläge zwischendurch kamen nur bei parallelen Läufen vor, wegen der Gratis-Limits von Gemini und Groq; Details unter 2.

## 2. Noch offen / bekannte Fehler
- **Nicht gepusht auf /2080/:** Commit «Befehlsprotokoll: Planung mit zweitem Versuch» (`v2/omni.js`). Er ist nur im Branch und muss beim nächsten Frontend-Deployment mit.
- **Backend nicht produktiv:**
  - Die neuen KI-Werkzeuge in `api/chat.js` brauchen deine Freigabe vor der Produktion; vorher sichern und prod-smoke ausführen.
  - Bis dahin kann die produktive KI die neuen Werkzeuge nicht aufrufen. Die lokalen Sprachbefehle funktionieren schon.
  - Achtung: Das **Vercel-Limit ist erreicht** – kein Deployment, bis es zurückgesetzt ist.
- **Stimme (Charon, `/api/tts`):** liefert zeitweise 502. Verdacht: Gemini-Kontingent bei parallelen Tests. Prüfen, ob das auch bei Einzelnutzung vorkommt; allenfalls Rückfall auf die Gerätestimme.
- **Vision:** einmal eine Zeitüberschreitung (Gemini langsam). Jetzt gibt es einen zweiten Versuch; noch nicht erneut mit CI geprüft.
- **w11 (Strassenblick, Google 3D), ausgewertet mit Build 12140430:** Das Bild zeigt weiterhin nur ein nahes Dach. WebKit meldet trotzdem OK, Chromium meldet «zu wenig Leben im Bild».
  - Ursache: Die Kamera steht knapp *über* dem Dach, deshalb greift die Höhenprüfung nicht. Die Sicht zum Ziel ist aber verdeckt.
  - **Nächster Fix:** in `clearView()` zusätzlich die Sichtlinie Kamera→Ziel prüfen, mit `scene.pickFromRay` vom Kameraort Richtung `S.lastLook`-Ziel. Ist der Treffer deutlich näher als das Ziel, steiler und weiter wegschwenken.
  - Ausserdem im Szenentest einen Treffer «Leben im Bild < 2» bei WebKit auch als FAIL werten.
- **Chromium im CI:** Overpass (OpenStreetMap) lädt manchmal nicht, deshalb «Leben nicht geladen». Das ist bekannt; WebKit ist stabil.
- **Fahrassistent nachts:** 0 ÖV-Verbindungen gefunden (Test um 02:00). Prüfen, ob `/api/route` tagsüber Züge liefert (`DRIVE.route('Thun').oev`).
- **Live-Verkehr:** NICHT EINGERICHTET – es fehlt ein Gratis-TomTom-Schlüssel in der Vercel-Umgebung. Ein Konto braucht deine Anmeldung.
- **Weitere nicht eingerichtete Verbindungen:** Google Kalender/Gmail (OAuth im Einrichtungszentrum), AIS-Schiffe, Verkehrsmeldungen, Mapillary, Spotify-Server.
- **Design, nicht fertig:**
  - Durchgehende Prüfung aller Panels und Fenster auf Desktop und iPhone: erst etwa 60 % sind mit Bildschirmfotos geprüft.
  - Typografie und Materialien noch weiter vereinheitlichen.
  - Die «Intelligenz»-Welt hat oben eine sehr grosse Präsenz-Kugel – kleiner machen erwägen.

## 3. Fehlende Tests
- Neue KI-Werkzeuge im Staging mit echtem Sprachmodell. Der Staging-Test hat keinen Gemini- oder Groq-Schlüssel, deshalb ist das erst nach der Produktions-Freigabe prüfbar.
- Gangbild auf dem echten iPhone (nur im Labor und per CI-Bildschirmfoto geprüft).
- Fahrassistent tagsüber mit Zugvergleich.
- Visuelle Kontrolle der Wetter-Szenen (Regen, Schnee, Nacht, Sonnenuntergang) mit Google 3D nach den Kameraänderungen.
- Leistung und Akku auf dem iPhone 17 Pro Max: Messung nur auf dem Gerät möglich (FPS-Anzeige mit `?diag=1`).

## 4. 3D-Modelle – Rechercheergebnis (ehrlich)
Geprüft wurde jeweils mit Lizenz und mit Bildern aus dem Labor (`tools/lab-assets.html`):

| Quelle | Lizenz | Ergebnis |
|---|---|---|
| Quaternius *Ultimate Animated Character Pack* (über einen GitHub-Spiegel, Unity-Export) | CC0 | **Abgelehnt:** Comicfiguren mit grossen Köpfen, im Export keine Animationen |
| Quaternius *Universal Base Characters* + *Universal Animation Library* | CC0 | **Abgelehnt:** realistischere Proportionen, aber Grundkörper ohne Alltagskleidung (nur Fantasy-Outfits); nur über itch.io erhältlich |
| Kenney *Car Kit 3.1* (2026) | CC0 | **Abgelehnt:** Spielzeug-Stil in Pastell, wirkt unrealistischer als die eigenen Autos |
| Khronos *CesiumMan* / *RiggedFigure* | CC-BY 4.0 | **Abgelehnt:** Logo-Anzug bzw. Mannequin |
| Khronos *CarConcept* | CC-BY 4.0 | **Abgelehnt:** Konzeptauto, nicht passend für Strassenverkehr |
| Schweizer Trams (Combino Bernmobil, Zürich Tram 2000) | Sketchfab ohne passende Lizenz bzw. kostenpflichtig | **Kein freies Modell** |

**Fazit:** Realistische, frei weitergebbare Menschen, Autos und Schweizer Trams gibt es nicht kostenlos. Die eigenen Modelle (in Originalgrösse, Bernmobil-Tram rot) wirken in Google 3D am glaubwürdigsten und werden weiter verfeinert. Kostenpflichtige Modelle nur mit deiner Zustimmung.

Werkzeuge für spätere Assets:
- `tools/assets/glbio.py`, `fk.py`: GLB lesen und schreiben, Vorwärtskinematik, um Animationen einzubacken.
- `tools/lab-assets.html` mit `tools/GLTFLoader.js` (three r128).
- Rohdateien lagen nur temporär unter `/tmp/dl` und werden nicht mitgeliefert.

## 5. Nächste Schritte (in dieser Reihenfolge, ohne Wiederholung)
1. Wenn Vercel und das Nutzungslimit zurückgesetzt sind: Frontend auf /2080/ deployen (Build-Nummer erhöhen). Ablauf wie bisher: Kopie nach `/tmp/wt/2080`, Push auf main, auf das Pages-Deployment warten.
2. CI **nacheinander** starten, nicht parallel, wegen der Gratis-Limits der KI:
   - `only=transcend`
   - dann `only=w11,w12` mit der Testversions-URL als base
   - dann `only=universe`
   - Danach die Bilder in den `world-test-results-*`-Branches ansehen.
3. Dich um die Produktions-Freigabe für `api/chat.js` bitten (KI wählt Werkzeuge selbst). Vor der Veröffentlichung sichern: `BACKUP_TAG` (bak20261214) und die Version (`omega-2080-perfection-1`) in `api/os.js` erhöhen und `tests/backend/prod-smoke.mjs` anpassen. Nach der Veröffentlichung prod-smoke ausführen.
4. Den Stimm-Fehler (502) bei Einzelnutzung prüfen; falls er bleibt, Rückfall auf die Browserstimme sauber anzeigen.
5. Design-Durchgang abschliessen: alle Panels (Einrichten, Gedächtnis, Hinweise, Erinnerungen, Verbindungen, Missionszentrale, klassische Ansicht) auf 430 px und 1440 px; die Präsenz-Kugel verkleinern.
6. Reality X weiter verfeinern:
   - Autos: Radnaben, Spiegel, Lichtsignatur nachts.
   - Bernmobil-Bus und Combino-Tram nach Originalmassen (31.5 m × 2.3 m × 3.83 m).
   - Passanten mit Kleidungsvarianten (Mantel im Winter).
7. Leistung auf dem iPhone mit `?diag=1` messen; bei Bedarf das Profil BALANCED für das iPhone 17 Pro Max anpassen (`res`, `sse`).

---
## Runde 2 (14.12.2026, ab 07:35) – Fortschritt
- [x] Kamera: Sichtlinien-Prüfung Kamera→Ziel (`clearView`, `S.sight` in der Diagnose); bei Verdeckung steiler, weiter und seitlich versetzt. Der Szenentest wertet verdeckte Sicht und leere Strassenbilder (w11/w12) als FAIL.
- [x] Stimme: zweiter Versuch bei Serverfehler 5xx, danach die Gerätestimme.
- [x] Panels durchgehend auf Deutsch (Verbindungen, Stimme, Hinweise, Erinnerungen). Prüfmeldungen sagen «nicht erreichbar» statt «Failed to fetch».
- [x] Präsenz in «Intelligenz» kompakter (40vh), Untertitel ohne bereits Bekanntes.
- [x] Reality X:
  - Bus (12 m) und Combino-Tram neu: gerundete Karosserie, Fensterband rundum, Doppeltüren, Dachmodule, Stromabnehmer am Mittelglied, Zielanzeige.
  - Autos mit Scheinwerfergehäuse und LED-Leiste sowie zweifarbigen Felgen.
  - Wintermäntel von November bis März.
  - Fehler behoben: Die Loft-Deckel waren bei absteigender Reihenfolge der Querschnitte unsichtbar (Bus und Tram vorne offen).
- [x] Testversion Build 2080-12140800 veröffentlicht (nur GitHub Pages, kein Vercel).
- [x] **Strassenblick w11 behoben (sichtbar geprüft):** Die Kamera erkennt verdeckte Blicke über die Bildmitten-Tiefe (`pickPosition`) und einen Abstand unter 8 m zum Dach. Sie weicht aus und zeigt jetzt den Bärenplatz mit Zytglogge, Strassen und Leben.
  - Rest: Die Ausweichbewegung ist bis zum 3. Versuch recht steil (−56°, 154 m) und könnte sanfter abgestuft werden.
- [x] **Fahrassistent:** Der Zugvergleich holt die Daten direkt bei transport.opendata.ch, falls der Server keine ÖV-Daten liefert (vorher immer 0 Verbindungen). Die Zeitzone «+0100» wird jetzt auch in Safari gelesen; das ist in Build 2080-12141100 veröffentlicht, aber noch nicht per CI geprüft.
  - Offen: Bern→Thun zeigt 49 Minuten Zug. Der Startpunkt ist vermutlich eine Tram-/Bushaltestelle in der Altstadt, nicht Bern HB; das prüfen.
- [x] **Abfahrtsfrage:** «Wann sollte ich losfahren?» beantwortet JARVIS fest aus der Berechnung (AE_LOCAL), nicht mehr frei von der KI. Grund: Gemini Flash Lite hat sich eigene Reserven ausgedacht.
- [x] **Stimme:** Der Fehler 502 ist das erschöpfte Gratis-Kontingent der Gemini-Stimme (429 quota). Die App schaltet dann für 1 Stunde auf die Gerätestimme und meldet das verständlich. Der Test markiert ein erschöpftes Kontingent als WARN, nicht als App-Fehler.
  - **Achtung:** Die CI-Tests verbrauchen das Stimmen-Kontingent mit.
- [x] Wikipedia im Weltentdecker: mit `Api-User-Agent` und zweitem Versuch. Der letzte CI-Lauf bestand.
- [x] Szenentest wahlweise nur mit WebKit (`engines=webkit`). Grund: **Google 3D meldete 429**, das Cesium-ion-Kontingent ist zu schonen.
- CI-Stand (Build 2080-12141030):
  - Transcendence 26/27: Der einzige Fehler war der Zugsatz im Fahrassistenten, jetzt behoben, aber nicht nachgeprüft.
  - Funktionen 10/10 + WARN Stimme
  - Universum 19/19
  - Räume alle bestanden
  - w11 OK mit freiem Blick

- [x] **Zugsatz bestätigt (Build 2080-12141200):** Transcendence 27/27, Funktionen 11/11.
  - Ursache war ein Zeilenkommentar, der den Code dahinter verschluckt hat.
  - **Regel:** In einzeiligem Code keine `//`-Kommentare mitten in der Zeile, nur `/* */`.

### Als Nächstes (Runde 3)
2. Prüfen, warum Bern→Thun mit dem Zug 49 Minuten dauert (Haltestelle beim Start). Ziel: bei weniger als ~600 m zu einem Bahnhof den Bahnhof bevorzugen.
3. Die Kamera-Ausweichbewegung sanfter abstufen (erst seitlich drehen, dann leicht steiler).
4. Die neuen KI-Werkzeuge (`api/chat.js`) erst nach deiner Freigabe und mit freiem Vercel-Kontingent veröffentlichen.
5. Visuell weiter verfeinern:
   - Bus und Tram nachts (Innenbeleuchtung, Zielanzeige leuchtend)
   - Autos mit Rückleuchten-Signatur
   - Passanten mit Taschen und Schirmen bei Regen

---
## Runde 3 (14.12.2026, ab 11:00) – Freigabe erteilt für die KI-Werkzeuge in der Produktion
- **Vercel:** Die Deployments sind bis etwa 15.12. 09:00 gesperrt («Deployment rate limited — retry in 24 hours», erster Fehlschlag 14.12. 08:57).
  - **Ursache:** Jeder Push auf main löste ein Vercel-Deployment aus, auch reine Testversions-Pushes in `2080/`.
  - **Lösung im Release:** `vercel.json` → `ignoreCommand`. Vercel baut nur noch, wenn sich `api/`, `vercel.json` oder `package.json` ändern.
  - **Bis zum Release keine Pushes auf main.**
- **Release perfection-1 vorbereitet (Branch `omega-command`):**
  - `api/chat.js` mit den neuen KI-Werkzeugen
  - `api/os.js`: `BACKUP_TAG = 'bak20261215a'`, Version `omega-2080-perfection-1`
  - `prod-smoke` erwartet `perfection-1`
  - **Staging:** 39/39, Übergang 12/12 (Run 49260623004)
- **Ablauf Release (ein einziger Push auf main):**
  1. Den aktuellen main-HEAD als Rückkehrpunkt notieren.
  2. `api/`, `tests/backend/*.mjs`, `vercel.json` und die Testversion `2080/` (Build-Nummer erhöhen) nach `/tmp/wt` kopieren, committen (Rückkehr-Commit in der Nachricht) und pushen.
  3. Vercel-Status des Commits prüfen.
  4. `gh workflow run prod-smoke.yml --ref main -f expect_new=1` ausführen; erwartet werden 15/15 und eine Sicherung mit 16 Tabellen.
  5. Danach einen Lauf `only=transcend` gegen die Testversion.
- **Neu im Branch, noch nicht auf /2080/:**
  - Fensterband von Bus und Tram mit Innenraumlicht
  - Kamera weicht sanfter aus (erst seitlich, zuletzt steiler)
  - Zugvergleich bevorzugt Bahnhöfe (Haltestellen-Problem Bern→Thun 55 min)
- **Garage – Versuch zurückgenommen:** Die Dachlinie nach Werksmassen zu verschieben, hat das Auto wie einen Kombi aussehen lassen; die Änderung ist verworfen.
  - Die Garage braucht eine Überarbeitung nach Referenzfotos:
    - Front: Singleframe-Grill flacher und breiter, Haube flacher
    - Heck: Dach fällt ab der B-Säule leicht ab, kleineres hinteres Seitenfenster
  - Vorschlag: Der Boss schickt 4 Fotos seines Autos (vorne, seitlich, hinten, schräg), dann wird präzise nachmodelliert.
- **Braucht eine Handlung des Boss (kostenlos):**
  - Push im Einrichtungszentrum aktivieren (2 von 6 eingerichtet, «Nächster Schritt: Push»). Ohne Push kommt das automatische Morgenbriefing nicht aufs iPhone.
  - TomTom-Gratisschlüssel für echten Live-Verkehr.
  - Hinweis: Der Vercel-Cron (Hobby) läuft täglich um 05:00 UTC (06:00 Zürich), kann aber bis zu 59 Minuten später kommen.

### Garage nach den Fotos des Boss (14.12., 11:45)
- Die Fotos liegen nur im Chat. Sie werden **nicht** ins öffentliche Repo übernommen: ein Foto zeigt das Kontrollschild.
- Umgesetzt:
  - Kontrollschilder entfernt.
  - Singleframe-Grill breiter (oben bündig mit der Haube).
  - Lufteinlässe vorne weiter aussen.
  - Heck: Waben-Einlässe in den Ecken, Reflektoren höher, Wabenband über dem Diffusor, vier Endrohre weiter aussen, drittes Bremslicht.
  - Spiegel standardmässig in Wagenfarbe, wie auf den Fotos.
  - Scheiben dunkel getönt mit gedämpfter Spiegelung.
- Offen:
  - Greenhouse und Fensterlinie: Die Fensterfläche ist noch zu hoch, die Gürtellinie zu tief.
  - Haubenkanten (zwei Sicken zum Grill).
  - Scheinwerfer-Unterkante mit dem nach unten abgeknickten Tagfahrlicht-«Haken».
  - Rückleuchten mit Pfeil-Signatur.
  - Felgendesign: Fotos mit Kontrollschild zeigen graue Doppelspeichen, andere Fotos schwarze Felgen → Rückfrage an den Boss.
  - Showroom: Spiegelboden mit Rauheit und eine Lichtdecke, die auf die Lackfarbe reagiert.

### VERBINDLICH: Felgen (Foto des Boss, 14.12. 12:50) – gilt für alle künftigen Überarbeitungen
- 19-Zoll-Felge mit fünf markanten, kantigen Doppelspeichen. Pro Speiche zwei gerade Blätter, die sich zum Felgenhorn V-förmig öffnen, leichter Rotor-Schwung.
- Dunkles Anthrazit mit glanzgedrehten Metallflächen auf den Speichenfronten.
- Schwarzer Nabendeckel mit silbernen Ringen.
- Rote Bremssättel mit weissem S3-Schriftzug, sichtbare Bremsscheiben, Niederquerschnittsreifen.
- **Nicht** komplett schwarz, **keine** Y-Speichen.
- Spiegel in Wagenfarbe (weiss).
- Umgesetzt in `v2/garage.js` (`blade()`: Grundblatt anthrazit, darüber das glanzgedrehte Band; Nabendeckel, Ringe, S3-Schrift auf dem Sattel). Der Konfigurator heisst jetzt «Felgen anthrazit · glanzgedreht/matt».

### Garage Runde 2 (14.12., 14:00) – Auftrag «Showroom 2080»
- **Erledigt** (im Branch, kommt mit dem Release auf /2080/):
  - **Karosserie:**
    - Gürtellinie höher und nach hinten steigend.
    - Windschutzscheibe 16 cm nach vorne (kürzere Haube).
    - Greenhouse breiter, C-Säule breiter.
    - Spiegel und Türgriffe angepasst.
    - Tagfahrlicht-Haken mit LED-Lamellen.
  - **Showroom:**
    - Schwarzer gebürsteter Titanboden mit Spiegelung.
    - Lichtdecke (Button) mit Lichtbändern, deren Spiegelungen über den Lack wandern; die Lackspiegelung wird 4× pro Sekunde neu berechnet.
    - Präsentation (automatische Kamerafahrt durch 7 Einstellungen).
    - Entriegeln (Lichtsignatur und Lichtbalken).
    - Virtuelles Foto mit 4 Stimmungen, Sichern und Teilen.
    - Auf dem iPhone ist die Bedienleiste ein Streifen.
  - Bereits vorhanden: Nachtmodus mit Scheinwerfern, Felgen-Nahansicht, Fahrzeugzentrale (Service, Versicherung, Kosten aus dem Gedächtnis, keine erfundenen Werte).
- **Noch nicht umgesetzt** (bewusst, sonst Spielzeugoptik):
  - Bewegliche Türen, Motorhaube und Heckklappe: Die Karosserie ist eine durchgehende Fläche; dafür müssen die Teile erst als eigene Flächen mit Fugen modelliert werden.
  - Innenraum mit digitalem Cockpit.
  - Explosionsansicht.
- **Offen an der Karosserie:** Pfeil-Signatur der Rückleuchten, zwei Haubenkanten, Haube wirkt in der Seitenansicht noch lang.

### Reihenfolge nach dem Release (Vorgabe des Boss, 14.12. 14:15) – verbindlich
Priorität: Er soll seinen eigenen S3 Sportback 8Y klar wiedererkennen. Die Fahrzeugform ist wichtiger als Showroom-Effekte. Keine neuen Nebenfunktionen, bevor die Karosserie sitzt.
1. Pfeil-Signatur der Rückleuchten
2. Zwei Kanten auf der Haube
3. Seitenansicht weniger langgezogen
4. Karosserieteile mit echten Fugen trennen (Voraussetzung für Türen, Haube, Heckklappe)
5. Innenraum mit digitalem Cockpit

- Felgen-Vorlage: **unverändert lassen**.
- Nach dem Release prüft der Boss die Garage auf seinem Link: https://azzyno.github.io/jarvis/2080/

## iOS-Absturz (14.12., 15:00 – höchste Priorität) – Build 2080-12141530
Ursache (wahrscheinlich): unbegrenzter Kachel-Überlaufspeicher (Cesium-Standard 512 MB) während des Anflugs aus dem All,
plus HDR-Puffer, ein versteckter, weiterrendernder MapLibre-Globus und nicht freigegebene Grafikkontexte (Garage, Präsenz).
Massnahmen in v2/reality.js, v2/app.js, v2/garage.js, v2/presence.js, v2/holo.js, v2/universe3d.js, v2/omega2080.js:
- MEM-Budget iPhone 230 MB, Überlauf 24 MB, cacheBytes ≤ 45 % Budget, dynamicScreenSpaceError, cullRequestsWhileMoving
- Anflug: SSE ×2,2 während Kamerabewegung auf Mobil; iOS/sicherer Modus ohne Weltraum-Etappe
- Speicherwächter (1,5 s): über Budget → Detail ↓, trimLoadedTiles, weniger Leben; erholt sich langsam
- Kein HDR auf Mobil; Bloom aus bei Anflug/Knappheit; Wetter-Pass aus bei starker Knappheit
- GUARD (localStorage rx_guard): Absturz = Seite lief noch und wurde nicht sauber beendet.
  1× → sicherer Modus (ECO), 2× → 3D pausiert mit Knopf «3D im sicheren Modus starten». Hintergrund-Tabs zählen nicht.
  Nach 5 min stabil wird der Zähler zurückgesetzt. Parameter ?safe=1 / ?safe=0.
- webglcontextlost abgefangen → Hinweis + «3D neu laden», übrige Bereiche laufen weiter
- RX.diag(): mem {MB, spitzeMB, budgetMB, k}, guard, lost
- Dauertest: gh workflow run world-test.yml --ref omega-command -f only=endurance -f base=https://azzyno.github.io/jarvis/2080/
Ergebnisse (Build 2080-12141700/1730, live auf /2080/):
- Dauertest 1 (12141530): 33 min, 12 Runden, kein Absturz, Kachelspeicher konstant 103/230 MB; 3× Fehler «sc» in Garage-Freigabe → behoben
- Dauertest 2 (12141700): 32 min, 15 Runden, kein Absturz, 0 Seitenfehler, kein Kontextverlust; Speicher fällt beim Verlassen der Erde auf 13–25 MB
- Speichergrenzen gelten nur auf Mobilgeräten (Desktop-Kachelverhalten wie 12141200)
- w11-Strassenszene im CI weiterhin schwankend (auch schon in Build 12140930); letzter Lauf mit langsamem Runner (Kacheln nicht geladen) – kein Hinweis auf Zusammenhang mit der Absturzbehebung
- Nutzer-Aufnahme 14:33 (alter Build): Absturz direkt nach Ankunft in Bern bestätigt
