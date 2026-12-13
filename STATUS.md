# JARVIS OMEGA · INFINITY OS — Bestandsaufnahme & Fahrplan

Stand: 28. November 2026 · Phase 1 abgeschlossen · Phase 2 (Gedächtnis) LIVE · Phase 3 (Briefings, Push, Agenten-Protokoll) LIVE
Wiederherstellungspunkt: Branch `backup-vor-omega-phase1`

> Dieses Repository ist **öffentlich**. Hier stehen nie private Daten, Schlüssel, Beträge oder Vertragsnummern.
> Schlüssel liegen ausschliesslich als Umgebungsvariablen in Vercel.

## 1. Architektur heute

| Teil | Technik | Ort |
|---|---|---|
| Oberfläche (neu) | `index.html`, `v2/cosmos.js` (Three.js-Sonnensystem), `v2/app.js` (MapLibre-Erde), `v2/voice.js` | GitHub Pages |
| Oberfläche (klassisch) | `classic.html` + `os.js`, `atlas.js`, `omega.js`, `vision.js`, `office.js` … | GitHub Pages |
| Backend | 12 Serverless-Funktionen in `api/` (Limit des Gratis-Tarifs erreicht) | Vercel |
| KI-Gehirn | Google Gemini (gratis) → Groq → Pollinations als Ausweich | `api/chat.js` |
| Stimme & Ohr | Gemini-TTS (Stimme „Charon“) und Gemini-Spracherkennung | `api/tts.js` |

## 2. Was wirklich funktioniert

| Funktion | Status | Quelle |
|---|---|---|
| Gespräch per Text & Stimme, mit Werkzeugen | **LIVE** | Gemini |
| Wetter + 7-Tage-Prognose | **LIVE** | Open-Meteo |
| Weltlage / Brennpunkte / Nachrichtensuche | **LIVE** | GDELT |
| Erdbeben | **LIVE** | USGS |
| Flugverkehr | **LIVE** | adsb.lol / adsbdb |
| Öffentliche Webcams | **LIVE** | Windy (WINDY_KEY) |
| Verkehrskameras NYC/London | **LIVE** | NYC DOT, TfL |
| Satelliten | **LIVE** | CelesTrak |
| Börsenkurse | **LIVE** (bis 15 Min. verzögert) | Yahoo |
| Route & Verkehr | **LIVE** | TomTom (TOMTOM_KEY) |
| Planeten-Entfernungen | **LIVE** (Bahnberechnung, Näherung) | Keplerbahnen J2000 |
| Systemprüfung (Uranus) | **LIVE** | ruft jeden Dienst echt auf |
| Saxo-Depot | **VERBINDUNG ERFORDERLICH** (nur Simulation, Freigabe pflicht) | Saxo OpenAPI |
| ElevenLabs-Agent | **NICHT VERFÜGBAR** bis Guthaben erneuert (ca. 15.12.) | ElevenLabs |

## 3. Nur Darstellung / noch nicht echt

Onlyhair, AZZYNO, Budget/Rechnungen, Wohnung, Fahrzeuge, E-Mail/Kalender, Gedächtnis und Agenten-Team sind in der Oberfläche **ehrlich als VERBINDUNG ERFORDERLICH oder IN ENTWICKLUNG markiert**. Es werden keine erfundenen Zahlen angezeigt.

## 4. Sicherheit — gefunden und behoben (Phase 1)

| Problem | Massnahme |
|---|---|
| Diagnose-Adressen verrieten Länge und Anfang des Gemini-Schlüssels | entfernt |
| Jeder im Internet konnte Gemini (Ihr Kontingent) über `chat`/`tts` nutzen | Herkunftsprüfung (nur azzyno.github.io) + Mengenbegrenzung pro IP |
| Test-Abkürzungen `?ask=`, `?selftest`, `?models` | entfernt |
| Saxo-Token liegt im Browser-Speicher (`localStorage`) | **offen** – wird mit Anmeldung in Phase 2 serverseitig verschlüsselt |
| Keine Anmeldung: jeder mit dem Link sieht die Oberfläche | **offen** – Phase 2 (Passkey) |
| Schlüssel-Suche in allen Dateien und der gesamten Git-Historie | keine Funde |

Grenze: Die Herkunftsprüfung hält Fremdseiten und einfache Skripte ab, ist aber kein Ersatz für eine Anmeldung.

## 5. Was für die nächsten Phasen gebraucht wird

| Phase | Inhalt | Benötigt von Ihnen |
|---|---|---|
| 2 | Anmeldung (Passkey), verschlüsselte Datenbank, Gedächtnis, Connector-Zentrale | Gratis-Konto bei einer Datenbank (z. B. Supabase oder Neon) – Schlüssel nur in Vercel |
| 2 | Mehr Serverfunktionen | Funktionen werden zusammengelegt (Vercel-Gratis-Limit 12) |
| 3 | Agenten-Orchestrierung, Hintergrund-Aufgaben, Morgen-Briefing | Vercel Cron (gratis, 1× täglich) oder externer Scheduler |
| 4 | Onlyhair | Datenexport aus Salonkee (CSV) oder offizieller API-Zugang |
| 4 | AZZYNO | Spotify for Artists hat keine öffentliche API → CSV-Export; YouTube/Instagram per OAuth |
| 4 | Fahrzeuge | myAudi / BMW ConnectedDrive bieten keine offene API für Private → Smartcar/High Mobility (kostenpflichtig) |
| 4 | Finanzen | CSV/PDF-Import der Kontoauszüge; Open Banking nur über lizenzierte Anbieter |
| 5 | Kurdistan-Zentrum, mehr Weltdaten | grösstenteils gratis (GDELT, RSS von Rudaw/Kurdistan24/ANF) |
| 6 | Desktop-Agent, Smart Home | Home Assistant im Heimnetz; lokales Programm auf Ihrem Computer |

## 5b. Phase 2 – was gebaut ist

| Teil | Status | Datei |
|---|---|---|
| Anmeldung nur für den Eigentümer mit Passkey (Face ID), erstes Gerät = Eigentümer | gebaut + getestet (virtueller Authenticator) | `api/os.js`, `v2/vault.js` |
| Gedächtnis mit Kategorie, Quelle, Datum, Status (gültig/veraltet/ungültig) | gebaut | `api/os.js` |
| Verschlüsselung AES-256-GCM auf dem Server (VAULT_KEY optional, sonst aus DB-Passwort abgeleitet) | gebaut + getestet mit echter Postgres | `api/os.js` |
| Widerspruchserkennung: gleiches Thema, anderer Inhalt → Rückfrage, alter Eintrag wird „veraltet“ | gebaut + getestet | `api/os.js` |
| Import (Notizen, Text, exportierte KI-Erinnerungen, JSON) und Export | gebaut | `v2/vault.js` |
| Verbindungszentrale (echt geprüft) und Zugriffsprotokoll | gebaut | `api/os.js` |
| JARVIS kann sich per Stimme erinnern und Neues merken | gebaut | `jarvis_memory_search/save` |
| Datenbank: jede Postgres (Vercel Storage → Neon/Supabase), Tabellen legt JARVIS selbst an | gebaut + getestet | `api/os.js` |
| Einrichtungsseite mit Live-Prüfung | gebaut | `setup.html` |
| Weitere Geräte per Passkey hinzufügen | gebaut | `v2/vault.js` |
| Notfall: Passkey verloren → Tabelle `jv_keys` in der Datenbank leeren, dann neu einrichten | dokumentiert | – |

## 5c. Phase 3 – gebaut (28.11.2026)

| Teil | Status |
|---|---|
| Morgen- (ca. 06:00) und Abend-Briefing (ca. 20:00) laufen auf dem Server per Vercel Cron, auch bei geschlossener Seite | LIVE |
| Briefing nur aus echten, geprüften Daten (Wetter, Weltlage, Kurdistan, Märkte, Erdbeben, eigene Termine/Ziele aus dem Tresor) mit Quelle und Zeitpunkt | LIVE |
| Briefings verschlüsselt gespeichert, Verlauf im Tresor, vorlesen per Stimme | LIVE |
| Push-Mitteilungen aufs iPhone (Web Push, eigener Schlüssel wird automatisch erzeugt und verschlüsselt abgelegt) | LIVE – braucht JARVIS auf dem Home-Bildschirm |
| Agenten sichtbar: OMEGA CORE, ATLAS, LEDGER, MOTION, MEMORY, SENTINEL, VISION – jeder Werkzeugaufruf wird einem Agenten zugeordnet und protokolliert | LIVE (eine KI mit Rollen, noch keine getrennten Modelle) |
| Aktivitätsprotokoll + Sofort-Stopp | LIVE |
| Getrennte Agenten mit eigenen Modellen und Rechten, Modell-Router mit Budget | IN ENTWICKLUNG |

## 5d. Phase 4/5 – Zentralen (28.11.2026)

| Zentrale | Was wirklich läuft | Status |
|---|---|---|
| Kurdistan | Başûr, Bakur, Rojava, Rojhilat, Diaspora · Meldungen live aus Google News/Bing/GDELT · Quellen nach kurdisch / international / offiziell · Themen-Gruppierung: „mehrfach berichtet“ vs. „nur eine Quelle“ · Zeitleiste · Erklärung durch JARVIS · Übersetzung Kurmancî/Soranî/DE/EN/AR/TR | LIVE (Gruppierung ist eine Wortähnlichkeits-Heuristik) |
| Finanzen | Einnahmen, Fixkosten, Verträge mit Kündigungsfrist-Warnung, Rechnungen mit Fälligkeit, Sparziele, Notfallreserve, Szenario-Rechner, Kontoauszug-CSV (nur lokal ausgewertet, nicht gespeichert, erkennt wiederkehrende Zahlungen) | LIVE mit Ihren Daten · Bank-Anbindung: VERBINDUNG ERFORDERLICH |
| Fahrzeuge | Audi S3 und BMW M235i angelegt · km, Service, MFK, Reifen (Warnung nach „O bis O“), Versicherung, Kostenbuch | LIVE mit Ihren Daten · Live-Fahrzeugdaten: VERBINDUNG ERFORDERLICH |
| Onlyhair | 4 Standorte · Preisimport (CSV) · Abweichungen zu Shoppyland · Monatsumsätze pro Standort (Dienstleistung/Produkte) · Stelleninserat ohne erfundene Zahlen · eigene Tabelle getrennt von Privatem | LIVE mit Ihren Daten · Salonkee: VERBINDUNG ERFORDERLICH (Export) · Dienstpläne: IN ENTWICKLUNG |

## 6. Regeln, die fest eingebaut bleiben

- Keine Käufe, Zahlungen, Veröffentlichungen, Vertragsänderungen oder Löschungen ohne ausdrückliche Freigabe.
- Börsenhandel nur Simulation; echte Orders nur mit Eintippen von KAUFEN/VERKAUFEN.
- Keine Gesichtserkennung fremder Personen, keine heimliche Überwachung.
- JARVIS behauptet nie, etwas getan zu haben, das er nicht mit einem Werkzeug getan hat.

## BLACK INTELLIGENCE · Stufe 1 (Testumgebung `bi.html`)

| Bereich | Status |
|---|---|
| Agentennetz (11 Agenten, Status, Budget je Agent) | funktionsfähig |
| Mission Scheduler (stündlich/täglich/wöchentlich/manuell, Pause, Beenden, Wiederholung 5/20/60 min) | funktionsfähig |
| 24/7-Takt via GitHub Actions (alle 15 min) | funktionsfähig, braucht Secret `JARVIS_TICK` |
| Monatsbudget + automatische Pause, Not-Aus | funktionsfähig (Kosten = Listenpreis, geschätzt) |
| Money Engine: Opportunity Scanner (MIDAS) | funktionsfähig – nur belegte Funde, Prognosen gekennzeichnet |
| Opportunity Radar, Missionsarchiv mit Suche | funktionsfähig |
| SENTINEL Systemprüfung (ohne KI-Kosten) | funktionsfähig |
| HERMES (Gmail/Kalender) | nicht verbunden |
| APOLLO Streaming-Daten | nicht verbunden (nur öffentliche Recherche) |
| Model Router (OpenAI, Claude, Grok) | geplant – nur Gemini konfiguriert |
| Neue Startsequenz / Energiekern / adaptive Räume | geplant (Stufe 2) |

## BLACK INTELLIGENCE · Stufe 2 – neues Design (Produktion `index.html`)
- Neue Bühne: Startsequenz (Lichtpartikel → Kern), Kurzstart innerhalb 6 h, Begrüssung nach Uhrzeit (Stimme nach erster Berührung).
- Lebendiger Kern (Three.js): Zustände Hört zu / Analysiert / Spricht / Warnung / Freigabe / Erledigt – Eigenrotation dekorativ.
- Raum-Rad mit 15 Räumen; geografische Sprachbefehle öffnen automatisch die Welt (adaptive Oberfläche).
- Alle Fenster (Tresor, Zentralen, Mission Control, Blätter, 3D) im neuen Obsidian-Stil.
- Vorherige Version gesichert als `omega.html`.

## NEXT · Live Intelligence (04.12.2026, lokal implementiert, nicht deployed)
- Neue Live-Zentrale mit fünf Bereichen, echten Provider-Adaptern und animierter Routengeometrie. Cesium-Routenüberlagerung gebaut, Live-Rendering ungeprüft.
- Einstellbare Briefings mit verschlüsselter Route, Google Calendar und Gmail-Leseadaptern (OAuth-Freigabe erforderlich); keine privaten Einträge in der KI-Zusammenfassung. Cron nur noch mit `CRON_SECRET`, Not-Aus berücksichtigt.
- Märkte: verzögerbare Kursdaten, Diagramme, externe Broker-Links; Immobilien: externe Anbieter-Links und Rechner. Keine echte Order-Integration oder Live-Inserate.
- 8/8 Node-Tests bestanden, isolierte UI-Tests mit Mock-Daten bei zwei Viewports bestanden. Produktivstatus nicht verifiziert. Siehe `NEXT-SETUP.md` für Voraussetzungen und offene Punkte.

## COMMAND CORE — Ausbau nach NEXT (lokaler Entwicklungsstand)
Siehe `COMMAND-SETUP.md`. Neue Command-Zentrale, animierte räumliche Agentenansicht, serverseitige Verkehrswache mit Push, dedizierter optionaler Worker, serialisierte Takt-Ausführung, abgesicherte Erstregistrierung und getrennte Saxo-Portfolio-Abrufe (nur Lesen). 15 automatisierte Tests grün, isolierte Browser-Oberflächentests grün. Kein Produktionsdeployment, kein dauerhaft gestarteter Worker, keine echten Konto-/Broker-Tests, kein LIVE-Handel. WebGL im Testbrowser nicht verfügbar; Canvas-Ersatz getestet. Die übrigen Grenzen aus NEXT bleiben bestehen, ausser explizit als umgesetzt gekennzeichnet.


### 3D preview hotfix
- Added public Swiss building models, terrain and aerial imagery. No ion credential required on preview. Explicit 2D aerial fallback when WebGL/3D fails; source label distinguishes 3D from raster. Original ion integration retained on the existing allowed GitHub Pages host.
- Main preview frontend routes to its own API. Private OS rejects shared database credentials in preview unless a separate JARVIS_STAGING_DB_URL is configured. Do not use production data to test the preview.
- Rendering on real iOS hardware, production passkeys and external live services remain to be verified. No live trades or changes to production.


### Live-Update (04.12.2026)
- Geschützte Vercel-Vorschau: vorhandene Gemini-, TomTom- und Windy-Konfigurationen aktiviert. Keine neue kostenpflichtige Integration angelegt.
- Offizielle Schweizer Adresssuche, Routenrate begrenzt pro Instanz, Quellenanzeige und freier Verkehrsvergleich ergänzt.
- Live Intelligence: öffentliches Lage-Briefing vorlesen, Systemprüfung mit tatsächlichen lesenden Abrufen. Private Datenbank, Passkey und OAuth weiterhin getrennte Freigabeschritte.
- Mission-Takt nur auf main; HTTP-Fehler dürfen nicht als erfolgreiche Takt-Ausführung gelten. Kein zweiter Worker gestartet.

## SINGULARITY OS · Phase 1–2 (Branch `omega-command`, 2026-12-05)

| Punkt | Status | Belegt durch |
|---|---|---|
| Kein blockierender Start (Desktop): nach 1.4 s sind Sprachfeld + alle 14 Räume bedienbar, 3D lädt im Hintergrund | **umgesetzt · lokal getestet** | Playwright 1440×900, Cesium künstlich 6 s verzögert |
| Intro-Ebene fängt keine Eingaben mehr ab (`pointer-events:none`) | **umgesetzt · getestet** | elementFromPoint → `#talk` |
| Grafikmodi CINEMATIC / BALANCED / PERFORMANCE (`v2/gfx.js`), Automatik nach Gerät, manueller Schalter unter Mehr → Grafik, Laufzeit-Abstufung bei < 22 fps | **umgesetzt · lokal getestet** | resolutionScale ändert sich live, Wahl bleibt gespeichert |
| Anflug Erde → Schweiz → über die Alpen (Jungfrau) → Bern, mit Begrüssung nach Sonnenstand | **umgesetzt** · Kamerafahrt lokal geprüft, echte Kacheln **nicht** (Sandbox ohne Kachelzugriff) | |
| Satelliten in 3D (`v2/orbits.js`), SGP4 aus CelesTrak-Bahnelementen, Kennzeichnung „berechnet“, ISS-Bahnlinie | **umgesetzt · Ablauf getestet mit Testdaten** · echte CelesTrak-Daten **nicht getestet** | |
| iPhone: schnelle Raster-Oberfläche, 3D auf Abruf (vom vorherigen Stand übernommen) | **unverändert live auf Branch** | |
| Echte Darstellung auf iPhone / echter GPU | **nicht getestet** – braucht Prüfung auf dem Gerät | |

## Phase 3 · Lebende Stadt (2026-12-05)

| Punkt | Status |
|---|---|
| Fahrzeuge (Autos, Busse, Trams, Züge) und Fussgänger bewegen sich auf echten OSM-Strassen/Gleisen/Wegen (`v2/traffic.js`) | **umgesetzt · lokal mit Testdaten getestet** · Bewegung **simuliert** und so beschriftet |
| Verkehrsdichte nach echter Tageszeit, Trams nur zu Betriebszeiten | umgesetzt |
| Höhe der Fahrbahn aus der 3D-Oberfläche, Brücken über die Aare als Deck statt Flussbett | umgesetzt · mit echten Kacheln **nicht getestet** |
| Nachts Scheinwerfer/Rücklichter | umgesetzt |
| Wetter (Nebel, Regen, Schnee, Schneedecke, Bewölkung) aus Open-Meteo im 3D-Bild | war bereits vorhanden, unverändert |
| Begrüssung „Gute Nacht“ am Morgen (Stundenformat de-CH → NaN) | **behoben** |
| Echte Live-Positionen jedes Autos/Menschen | **nicht möglich** – solche öffentlichen Daten gibt es nicht |

## AETHRON OS · Phase A (2026-12-06, Branch `omega-command`, Test unter /jarvis/next/)

| Punkt | Status |
|---|---|
| Branding AETHRON · Autonomous Intelligence (Titel, Startwort, Navigation) | umgesetzt · Sprachpersona im Server (chat.js) heisst noch JARVIS – Siri-Kurzbefehl bleibt unverändert |
| Glas-Navigation: einklappbare Leiste → Panel mit Suche/Befehl (⌘K), Main/Workspace/System, Untermenüs | umgesetzt · lokal getestet (iPhone 390 px, Desktop 1440 px) |
| Hauptbereiche HOME · WORLD · INTELLIGENCE · MISSIONS · FINANCE · BUSINESS · MOBILITY · VAULT · SETTINGS | umgesetzt, an bestehende Module gebunden; NEXORA/HEVRA ehrlich „NOT CONFIGURED“ |
| Datenstatus LIVE / DELAYED / ESTIMATED / SIMULATION / OFFLINE / NOT CONFIGURED pro Quelle | umgesetzt (Panel „Datenquellen“) |
| LIVE WORLD ↔ TIME EXPLORER (Uhrzeit, Tag, simuliertes Wetter; Rückkehr synchronisiert) | umgesetzt · lokal getestet (23:00 + Schnee) |
| Grafikmodus BATTERY SAVER | umgesetzt |
| iPhone: Raumkacheln entfernt – Welt frei, alles über die Navigation | umgesetzt |
| Universe Engine (Sonnensystem), Realtime-Stimme (OpenAI, kostenpflichtig), SUMO, CarPlay/SwiftUI (Apple-Developer-Konto nötig), NEXORA/HEVRA/Kalender-Anbindung | **nicht entwickelt** |

## AETHRON · Optimierung 2026-12-07

| Punkt | Status |
|---|---|
| Fehlersuche: alle Navigationspunkte geklickt (iPhone-Grösse), keine Seitenfehler | getestet lokal |
| Schnellstart: Service Worker hält Cesium 1.124, Schriften und lib/ auf dem Gerät; eigene Skripte sofort aus Speicher, Aktualisierung im Hintergrund | umgesetzt (nur Testseite /next/) · auf iPhone nicht gemessen |
| Einheitliche Versionsnummer für alle Skripte + automatisches Neuladen bei neuer Version | umgesetzt |
| Preconnect zu Cesium, Google-Kacheln, AETHRON-Server | umgesetzt |
| Universe: Planeten (JPL-Näherungsbahnelemente, Richtung berechnet, Abstand cinematisch), Mond mit Beleuchtungsanteil (Simon 1994), Sonne, Sternenhimmel beim Herauszoomen | umgesetzt · Planetenpositionen gegengeprüft (Jupiter 9.9 h RA, Saturn 0.5 h RA am 7.12.2026) |
| Lagebild unter der Begrüssung (Wetter, Missionen, Verkehr, Satelliten – nur wenn Daten vorliegen, mit Status) | umgesetzt |

## Tagesassistent (2026-12-13)

| Punkt | Status |
|---|---|
| Sprachnavigation („Ich fahre nach Thun / nach Hause / zur Arbeit“), persönliche Orte (Zuhause, Filialen, Arbeitsort heute) – nur auf dem Gerät gespeichert | umgesetzt · lokal getestet mit Testdaten |
| Routenvergleich (OSRM inkl. Alternativen), Fahrzeit/Ankunft, Live-Verkehr nur wenn TomTom auf dem Server eingerichtet (sonst klar „ohne Live-Verkehr“), ÖV live, Wetter am Ziel, Start in Apple Karten / Google Maps | umgesetzt |
| Fahrmodus: reduzierte Karte, Neuprüfung alle 5 min mit Sprachhinweis bei Stau/Zeitgewinn | umgesetzt · Live-Stau nur mit TomTom-Schlüssel |
| Tagesbriefing (gesprochen auf Tippen): Wetter jetzt/gefühlt, morgens/mittags/abends, Niederschlagsbeginn/-ende, Neuschnee, Glätte, Nebel, Böen, Fahrzeit zur Filiale, Missionen | umgesetzt · Quelle Open-Meteo-Prognose |
| „Wann hört es auf zu regnen?“ | umgesetzt (Prognose) |
| Time Explorer zeigt in den nächsten 47 h das prognostizierte Wetter statt Fantasie-Wetter | umgesetzt |
| Grafikmodi heissen ECO · BALANCED · ULTRA · OMEGA | umgesetzt |
| Automatisches Briefing zur Weckzeit ohne geöffnete App | **blockiert** – braucht den Takt (GitHub-Secret + Vercel) und Push; iOS spricht auf gesperrtem Gerät nicht von selbst |
| CarPlay | **nicht möglich als Web-App** – nur native App mit Apple-Entitlement; Alternative: Apple Karten-Übergabe + Siri-Kurzbefehl |

## GENESIS – Bestandsaufnahme (2026-12-13)

| Funktion | Stand |
|---|---|
| Eigene stilisierte Welt (OSM-Vektordaten, 3D-Gebäude mit Fenster-Fassaden, Dächer, Gehwege, Fahrbahnmarkierungen, Hillshade, Wasser) | implementiert · 3D-Darstellung mit Testgebäuden geprüft · echte OSM-Kacheln in der Testumgebung **nicht erreichbar** |
| Durchgehender Zoom All → Strasse (MapLibre-Globus) | implementiert · auf iPhone nicht geprüft |
| Echte Wolken aus dem All (NASA GIBS, Vortag), Stadtlichter (NASA), Regenradar (RainViewer), Erdbeben (USGS) | implementiert · Quellen in Testumgebung nicht erreichbar |
| Lebende Stadt (Autos inkl. Licht, parkierte Autos, Busse, Trams, Züge, Velos, Fussgänger, Bäume im Wind) – SIMULATION | implementiert · nur Logik geprüft |
| Ampeln, Schaufenster, nasse Strassen, Tunnel | **nicht implementiert** |
| JARVIS-Kern an echten Sprachzustand gekoppelt | implementiert; mehrere Erscheinungsformen **nicht implementiert** |
| Kontextsteuerung per Sprache/Text (Orte zeigen, Wetter, Radar, Finanzen, Onlyhair, Garage, Missionen, Tresor, Nacht/Tag, Erkunden, Navigation, Briefing) | implementiert · lokal geprüft |
| Drei Richtungen A Celestial / B Digital Civilization / C Omega Reality | als Varianten derselben Engine (`genesis.html?d=a|b|c`) |
| Lizenzierte 3D-Fahrzeugmodelle, originalgetreuer Audi S3 | **nicht implementiert** – Lizenz/Modell fehlt |
| Live-Verkehr (TomTom), automatisches Briefing zur Weckzeit | **externe Einrichtung nötig** |
| CarPlay | **technisch eingeschränkt** (native App + Apple-Entitlement) |

## OMEGA 2080 · Reality Engine (Testversion `/jarvis/2080/`, 13.12.2026)

**Vollständige Bestandsaufnahme:** `INVENTORY-2080.md`.

**Automatische Prüfung:** `tests/world/os2080.mjs` (GitHub Actions, Chromium + WebKit, echte Daten)
- Kacheln und echte 3D-Quelle
- Kamerahöhe über Gelände (Fussgänger 1.7 m)
- Leben im Bild
- Farb- und Detailreichtum
- alle Bereiche öffnen ihre Module

**Belegt durch Screenshots:**
- Google Photorealistic 3D lädt das echte Bern (Bundeshaus, Altstadt, Aare).
- swisstopo-Rückfall funktioniert.
- Fussgängerhöhe korrekt: 538 m ü. M., Gelände 536 m.
- Alle 14 Modul-Aktionen der 5 Bereiche öffnen.

**Einschränkung:** Die Test-Server haben keine Grafikkarte. Google-3D lässt sich dort nur mit Profil BALANCED und reduzierter Auflösung prüfen. Leistung (FPS) und das Profil ULTRA/OMEGA müssen auf dem iPhone gemessen werden.
