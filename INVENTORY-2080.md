# JARVIS OMEGA 2080 · Bestandsaufnahme aller Funktionen

**Stand:** 13.12.2026

**Verglichen wurden:**
- die Hauptversion `index.html` (Produktion, unverändert),
- die klassische Ansicht `classic.html`,
- die Testumgebungen `omega.html` und `bi.html`,
- die Entwicklungsversion `2080.html`.

**Grundsätze:**
- Kein Bereich wurde entfernt.
- Persönliche Daten bleiben, wo sie sind: Server-Datenbank (Face-ID-geschützt) bzw. Gerätespeicher.
- Nichts wurde durch eine Simulation ersetzt.

**Bedeutung der Status:**

| Status | Bedeutung |
|---|---|
| LIVE | echte Daten |
| VERZÖGERT | echte Daten mit Verzögerung |
| SIMULATION | gekennzeichnete Darstellung |
| NICHT EINGERICHTET | Schnittstelle oder Freigabe fehlt |

## Wo jede Funktion in OMEGA 2080 liegt

| Funktion (bisher) | Herkunft | OMEGA 2080 | Status |
|---|---|---|---|
| Persönlicher KI-Assistent (Gespräch, Werkzeuge) | voice.js, /api/chat | Eingabeleiste unten, Welt INTELLIGENCE «Gespräch» | LIVE (Gemini; weitere Modelle nicht eingerichtet) |
| Sprachsteuerung, Stimme (TTS), Mikrofon | voice.js, /api/tts | Mikrofon in der Leiste. Neue Befehle: Welten, Kamera-Modi, Grafikmodi, Erscheinungsform, «zeig mir …» | LIVE |
| Morgenbriefing (Wetter jetzt/abends, Glätte, Nebel, Böen, Fahrzeit) | drive.js | LIFE «Morgenbriefing» (Prognosekarte und gesprochen) | LIVE (Open-Meteo) |
| Wetter, Prognose, Radar | app.js, drive.js | LIFE «Wetter & Radar». In der 3D-Welt wird das echte Wetter dargestellt (Nässe, Schnee, Nebel, Bewölkung) | LIVE. Regen- und Schneepartikel: SIMULATION auf Messwerten |
| Live-Verkehr, Navigation, Fahrmodus, Apple-/Google-Karten-Link | drive.js, live.js, /api/route | GARAGE «Navigation» und «Live-Verkehr». Die Route wird in der 3D-Welt gezeichnet | LIVE (OSRM, ÖV). TomTom: NICHT EINGERICHTET (Schlüssel fehlt) |
| Finanzen: Einnahmen, Fixkosten, Verträge, Rechnungen, Sparziele, CSV | hub.js (Face ID) | FINANCE «Vermögensübersicht» | LIVE mit Ihren Daten |
| Aktien, Krypto, Märkte | live.js, /api/quotes | FINANCE «Märkte» (Kurskacheln) und «Kryptowährungen» | VERZÖGERT (Yahoo) |
| Portfolio, Vermögens-Simulator, Order-Ticket, Weltkarte des Vermögens | classic.html | FINANCE: klassische Ansicht eingebettet | Handel nur SIMULATION |
| Immobilien (Portale, Beteiligungen, Rechner) | live.js | FINANCE «Immobilien» | Links und Rechner, keine Live-Inserate |
| Onlyhair (4 Filialen, Preise, Umsätze, Inserate) | hub.js | OPERATIONS «Onlyhair»: Filialen mit «In 3D», Business Intelligence | LIVE mit Ihren Daten. Salonkee: NICHT EINGERICHTET |
| Audi S3 Garage (km, Service, MFK, Reifen, Versicherung, Kosten) | hub.js «Fahrzeuge» | GARAGE: 3D-Showroom Ihres Audi, Fahrzeugzentrale | LIVE mit Ihren Daten. Audi connect: NICHT EINGERICHTET |
| NEXORA | – | OPERATIONS «NEXORA» | NICHT EINGERICHTET (keine Datenquelle vorhanden) |
| HEVRA | – | OPERATIONS «HEVRA» | NICHT EINGERICHTET |
| AZZYNO | hub.js (Import) | OPERATIONS «AZZYNO» | NICHT EINGERICHTET (Spotify ohne API: CSV-Export möglich) |
| Gmail und Kalender | live.js «Verbindungen», /api/os | LIFE «Kalender & Gmail» | NICHT EINGERICHTET (OAuth-Freigabe fehlt) |
| Mission Control (Missionen, Agenten, Budget, Radar, Takt) | mission.js | OPERATIONS und LIFE «Mission Control» | funktionsfähig (Takt nur mit Secret) |
| Persönliche Aufgaben | mission.js, vault.js | LIFE «Aufgaben & Missionen» | funktionsfähig |
| Kurdistan und internationale Ereignisse | hub.js, app.js | INTELLIGENCE «Kurdistan», «Weltlage» | LIVE (Google News, Bing, GDELT) |
| Live Intelligence (Lage, System, Command, Agenten) | live.js, command.js | INTELLIGENCE «Live Intelligence» | LIVE |
| Tresor, Gedächtnis, Dokumente, Mitteilungen (Face ID) | vault.js | LIFE «Tresor & Dokumente» | funktionsfähig |
| Zeitachse (Time Explorer) | aethron.js | LIFE «Zeitachse» | funktionsfähig |
| Verbindungen und Einstellungen | live.js | LIFE/INTELLIGENCE «Verbindungen». Grafikmodi per Sprache | funktionsfähig |
| Flugzeuge | app.js, /api/flights | In der 3D-Welt als Flugzeugmodelle an echter Position und Höhe | LIVE (ADS-B), zwischen Abrufen GESCHÄTZT |
| Erdbeben, Webcams, Satelliten | app.js, /api | über JARVIS-Werkzeuge per Sprache | LIVE |
| Persönliche Orte (Zuhause, Arbeit) | drive.js | LIFE «Meine Orte» | nur auf dem Gerät |

## Neu in OMEGA 2080 (Reality Engine)

| Teil | Daten | Status |
|---|---|---|
| Echte 3D-Geometrie: Gebäude, Kirchen, Brücken, Bäume, Gelände | Google Photorealistic 3D Tiles (bestehendes Cesium-ion-Konto, nur auf azzyno.github.io). Rückfall: swisstopo swissBUILDINGS3D, swissALTI3D, SWISSIMAGE | LIVE |
| Lichtstimmung nach echter Sonnenhöhe (Morgen, Mittag, Abend, Nacht) | berechnete Sonnenposition | echt berechnet |
| Nässe, Schneedecke, Nebel, Bewölkung, Wolken | Open-Meteo | LIVE. Darstellung: Shader auf echter Geometrie |
| Animiertes Wasser (Wellen, Himmelsspiegelung, Glitzern) | Wasserflächen erkannt; Pegel aus OSM-Gewässern und swissALTI3D | Darstellung |
| Nachtlicht von Laternen und Scheinwerfern auf Fassaden und Strassen | Laternen- und Ampelstandorte aus OpenStreetMap (fehlende ergänzt und gezählt) | echte Standorte. Ergänzte Laternen: SIMULATION |
| Fahrzeuge (PW, Lieferwagen, LKW, Bus, Tram, Zug, Velo), Menschen | echte Strassen, Gleise, Wege und Haltestellen aus OSM. Fahrzeuge in Originalgrösse mit Fahrphysik | SIMULATION |
| Ampeln mit Phasen, Halt an Rot und an Haltestellen | echte Ampelstandorte (OSM) | Phasen: SIMULATION |
| Kamera: Freiflug, Drohne, Fussgänger (Augenhöhe 1.7 m), Fahrzeug, Verfolgung, Stadtrundfahrt, Kinofahrt | – | umgesetzt |
| Grafikmodi ECO, BALANCED, ULTRA, OMEGA mit adaptiver Regelung | FPS-Messung. Temperatur ist im Browser nicht lesbar, anhaltender FPS-Abfall dient als Hinweis | umgesetzt |
| JARVIS-Erscheinungsformen: OMEGA CORE, SENTINEL, NEURAL FORM, MINIMAL | reagieren auf Zuhören, Denken, Sprechen | umgesetzt |

## Offen / ehrlich nicht umgesetzt

- **Schiffe:** Modell vorhanden, auf Seen noch nicht unterwegs.
- **Bewegte Bäume:** auf der Google-Geometrie nicht möglich, weil die Bäume Teil des Fotomodells sind.
- **Fahrzeugdaten:** Audi connect ohne offizielle Schnittstelle nicht möglich.
- **Gmail und Kalender:** warten auf Ihre OAuth-Freigabe.
- **TomTom:** Verkehr erst nach Eintrag des Schlüssels in Vercel.
- **Fahrzeug- und Personenmodelle:** im Browser erzeugt, ohne externe Modelldateien, in korrekten Proportionen. Sie sind detailliert, aber kein fotorealistischer Film-Standard.

## Intelligence Evolution (13.12.2026)

**Automatische Prüfung:** `tests/world/functions.mjs`, 11 von 11 bestanden, mit echten Daten gegen die Testseite.

| Teil | Wie es funktioniert | Status |
|---|---|---|
| Gespräch mit Folgefragen | Jede Frage geht mit aktuellem Kontext an die KI: Tag, Arbeitsort, Wetter, berechneter Arbeitsweg, Erinnerungen und Hinweise. | Geprüft: «Wann sollte ich dann losfahren?» ergibt 07:54 (Thun, Beginn 08:30) |
| Erinnerungen | Die KI erkennt Titel und Zeit aus dem Gespräch. Speicherung in JARVIS; Übernahme in den iPhone-Kalender per .ics mit Alarm. | Geprüft: «morgen 7 Uhr Reifenwechsel» ergibt 07:00 |
| Gedächtnis | Zustimmungsschalter; Profil mit Arbeitsplan, Projekten, Interessen, Gewohnheiten und Zielen. Server-Gedächtnis (Face ID) mit Korrigieren und Löschen. | Ohne Zustimmung speichert die KI nichts |
| Wächter | Alle 10 Minuten, solange JARVIS offen ist. Prüft Wetter morgen (Schnee, Glätte, Sturm), Arbeitsweg, fällige Rechnungen (nach Anmeldung), Erinnerungen und Erdbeben. | Geprüft |
| Connection Center | 15 Dienste mit echter Statusprüfung und dem jeweils fehlenden Schritt | Geprüft |
| Daily Experience | Morgen, Arbeit, Fahrt, Abend und Freizeit; «Ausflug» nach echtem Wetter an 8 Zielen | Umgesetzt |
| Stimme | Auswahl tiefer männlicher Stimmen (Gemini-TTS) | Geprüft: Audio wird geliefert |
| Schiffe | Fahren auf grossen Seen (Seefläche aus OSM, Position SIMULIERT) | Umgesetzt |
| Weltraum → Strasse | Startflug aus 14 000 km bis in die Altstadt | Umgesetzt |

**Grenzen:**
- iOS-Web-Apps können im Hintergrund weder prüfen noch selbst Mitteilungen planen.
- Ohne geöffnete App meldet nur der Server-Takt per Push. Dafür fehlt das GitHub-Secret `JARVIS_TICK`; der Takt-Workflow meldet «JARVIS_TICK fehlt».

**Kosten Google 3D / Cesium:**
- Cesium ion Community ist gratis, aber nur für persönliche und nicht-kommerzielle Nutzung.
- Das Kontingent beträgt 1000 Google-3D-Root-Tiles pro Monat. Das ist eine weiche Grenze: Cesium meldet sich bei Überschreitung, statt abzuschalten.
- Jeder App-Start und jeder 3D-Test zählt. Darum laufen die automatischen Welt-Tests standardmässig ohne Google, mit swisstopo.
