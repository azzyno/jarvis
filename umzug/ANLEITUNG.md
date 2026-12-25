# Umzug des Servers · vollzogen am 25.12.2026

Ausgeführt am 25.12.2026 zwischen 10:45 und 10:47 mit Zustimmung des Boss: 20 Tabellen, 721 Zeilen, nichts unlesbar, nie beide Server zugleich aktiv. Der Empfänger ist geschlossen. Rückweg: neu `umzug-still` und `fern-sichern`, dann alt `umzug-rueckkehr`, danach die Adresse der App. Was folgt, ist der ursprüngliche Plan.

## Warum
Vercel Hobby erlaubt nur persönlichen, nicht kommerziellen Gebrauch. JARVIS verwaltet Onlyhair, NEXORA und Xwîn Serîno.

## Vergleich (Bedingungen an der Quelle gelesen am 24.12.2026)
| Anbieter | Geschäftlich erlaubt? | Grenzen gratis | Dauerbetrieb | Urteil |
|---|---|---|---|---|
| **Supabase Free** | Ja, ausdrücklich: Nutzung für interne Geschäftszwecke (Bedingungen 2a, 3e) | 500 MB Datenbank, 256 MB Speicher, 2 s Rechenzeit, 150 s Laufzeit, 5 GB Verkehr, 2 Projekte | Zeitplan in der Datenbank, alle 5 Minuten | **Empfohlen.** Datenbank, Server und Zeitplan an einem Ort, Region Zürich |
| Cloudflare Workers Free | Keine Einschränkung auf privat | 10 ms Rechenzeit je Aufruf, 128 MB, 5 Zeitpläne | ja | Zu knapp: Verschlüsselung und Antworten brauchen mehr als 10 ms |
| Firebase Spark | ja | Server-Funktionen erst mit Blaze, also mit hinterlegter Zahlungsart | nein | Scheidet aus |
| Oracle Always Free | ja | 1 bis 2 kleine Maschinen, Kreditkarte nötig, ungenutzte Maschinen werden eingezogen | ja | Möglich, aber Wartung, Updates und Ausfallrisiko liegen beim Boss |
| Eigenes Gerät zu Hause | ja | Strom, Internet, Pflege | ja | Nur als zweite Sicherung sinnvoll |
| Vercel Hobby (heute) | **Nein** | | ja | Darum der Umzug |

Schwächen von Supabase Free: keine automatischen Sicherungen, Pause nach einer Woche ohne Datenbankzugriffe. Beides ist gelöst: Der Zeitplan greift alle 5 Minuten zu, die eigene verschlüsselte Sicherung bleibt. Wird eine Grenze überschritten, wird gedrosselt statt berechnet.

## Was bewiesen ist
`tests/backend/umzug.mjs`, 22 Prüfungen: Alter Server (Node) zieht auf den neuen (Deno, dieselbe Laufzeitfamilie wie Supabase) um. 700 verschlüsselte Einträge gleich, Anmeldung gilt weiter, verlorene und gefälschte Teile werden abgelehnt, unterwegs ist nichts lesbar, die alten Daten bleiben unverändert.
Nicht bewiesen: der Betrieb auf Supabase selbst. Geheimnisspeicher, Zeitplan und Netz sind im Test nachgebildet.

## Ablauf nach dem Ja
1. Projekt «jarvis» in Zürich anlegen (gratis), Funktion `jarvis` ohne JWT-Prüfung bereitstellen (`umzug/fern.sh <Commit>`).
2. `GET …/functions/v1/jarvis/umzug` liefert den Fingerabdruck. Er kommt mit der Adresse als `ZIEL` in `api/_umzug.js`.
3. Wartungslauf `umzug`: überträgt alles verschlüsselt, prüft jede Tabelle, schreibt in einer Transaktion.
4. Prüfungen am neuen Server. Erst dann `umzug-still` am alten: keine Weckrufe, keine Schreibzugriffe mehr.
5. App auf die neue Adresse stellen, `umzug/cron.sql` ausführen.
Zurück: Adresse zurückstellen, `umzug-zurueck`. Die alte Datenbank steht noch.

Face ID bleibt gültig, weil sie an azzyno.github.io hängt. Die Google-Rückkehradresse müsste neu eingetragen werden; Google ist noch nicht verbunden.
