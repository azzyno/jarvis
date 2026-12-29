/* BEREICHE · die eine Ordnung für alles, was JARVIS kann. Seitenleiste, Suche und Sprache lesen dieselbe Liste. Rein, geprüft.
   Jede Funktion steht genau einmal. such: Wörter, unter denen man sie auch sucht. */
export const BEREICHE = [
  { id: 'start', name: 'Startseite', icon: 'haus', to: '#/', such: 'anfang erdkugel home' },
  { id: 'gespraeche', name: 'Gespräche', icon: 'sprech', to: '#/gespraeche', such: 'chat verlauf charon frühere reden foto zeigen' },
  { id: 'welt', name: 'Erde & Universum', icon: 'globus', kinder: [
    { name: 'Erde', icon: 'globus', to: '#/raum/erde', such: 'planet kontinente satelliten raumstation iss' },
    { name: 'Universum', icon: 'stern', to: '#/raum/universum', such: 'weltall planeten sonnensystem mars saturn galaxie schwarzes loch milchstrasse' },
    { name: 'Orte von oben', icon: 'ort', to: '#/orte', such: 'bern thun köniz belp spiez langenthal stadt 3d schweiz fliegen luftbild' },
    { name: 'Sternenhimmel', icon: 'mond', to: '#/welt/universum', such: 'himmel sterne sternbilder mond heute nacht' }] },
  { id: 'tag', name: 'Mein Tag', icon: 'kalender', kinder: [
    { name: 'Aufgaben', icon: 'haken', to: '#/welt/alltag', such: 'erinnerung todo briefing notieren' },
    { name: 'Tagesplan', icon: 'uhr', to: '#/tag', such: 'termine kalender wecker aufstehen' },
    { name: 'Post', icon: 'brief', to: '#/post', such: 'mail gmail icloud entwurf' },
    { name: 'Wetter', icon: 'wolke', to: '#/wetter', such: 'regen temperatur schnee prognose' },
    { name: 'Meine Lage', icon: 'kompass', to: '#/lage', such: 'überblick analyse was ist wichtig vorbereitet leitstelle' }] },
  { id: 'agenten', name: 'Agenten & Aufgaben', icon: 'agent', kinder: [
    { name: 'Agenten', icon: 'agent', to: '#/agenten', such: 'vorhaben ziele nachtschicht bericht freigaben mission' },
    { name: 'Neue Fähigkeiten', icon: 'funke', to: '#/evolution', such: 'evolution lernen werkzeug bauen' },
    { name: 'Eigene Module', icon: 'raster', to: '#/welt/projekte', such: 'schmiede rechner zähler baue mir' }] },
  { id: 'firmen', name: 'Unternehmen', icon: 'firma', kinder: [
    { name: 'Onlyhair', icon: 'schere', to: '#/onlyhair', such: 'salon filialen umsatz team lager gutschein einsatzplan' },
    { name: 'NEXORA', icon: 'wuerfel', to: '#/welt/nexora', such: 'agentur kunden aufträge offerten webseiten' },
    { name: 'Xwîn Serîno', icon: 'note', to: '#/welt/musik', such: 'künstler songs veröffentlichung streams spotify azzyno' }] },
  { id: 'finanzen', name: 'Finanzen', icon: 'geld', kinder: [
    { name: 'Übersicht', icon: 'balken', to: '#/finanzen', such: 'finanzen konto einnahmen ausgaben fixkosten schulden sparen vermögen steuern versicherung' },
    { name: 'Anlegen', icon: 'kurve', to: '#/geld', such: 'geld investieren etf sparplan depot' },
    { name: 'Märkte', icon: 'boerse', to: '#/welt/finanzen', such: 'börse aktien kurse smi gold bitcoin' },
    { name: 'Immobilien', icon: 'gebaeude', to: '#/welt/immobilien', such: 'haus kaufen hypothek tragbarkeit miete' },
    { name: 'Zukunft rechnen', icon: 'uhr', to: '#/welt/zukunft', such: 'simulation prognose zukunftslabor' }] },
  { id: 'studio', name: 'Kreativstudio', icon: 'pinsel', kinder: [
    { name: 'Bilder erstellen', icon: 'bild', to: '#/studio/neu/bild', such: 'bild beitrag post instagram gestalten cover malen generieren ki landschaft' },
    { name: 'Bilder bearbeiten', icon: 'schnitt', to: '#/foto', such: 'fotostudio freistellen hintergrund auto produkt szene' },
    { name: 'Videos', icon: 'film', to: '#/studio/neu/video', such: 'film clip reel story' },
    { name: 'Webseiten', icon: 'fenster', to: '#/studio/neu/webseite', such: 'website homepage internetseite' },
    { name: 'Dokumente', icon: 'blatt', to: '#/studio/neu/dokument', such: 'brief konzept text word schreiben' },
    { name: 'Präsentationen', icon: 'leinwand', to: '#/studio/neu/praesentation', such: 'powerpoint folien vortrag pitch' },
    { name: 'Werbematerialien', icon: 'megafon', to: '#/studio/neu/flyer', such: 'flyer plakat bildschirm gutschein kampagne werbung' }] },
  { id: 'musik', name: 'Musikstudio', icon: 'note', kinder: [
    { name: 'Musik machen', icon: 'regler', to: '#/musik', such: 'beat song aufnahme mischen master gesang komponieren' },
    { name: 'Musikvideo', icon: 'film', to: '#/video', such: 'video zum song untertitel canvas' }] },
  { id: 'dokumente', name: 'Dokumente', icon: 'mappe', kinder: [
    { name: 'Meine Unterlagen', icon: 'mappe', to: '#/akten', such: 'akten verträge policen rechnungen scannen fristen kündigung' },
    { name: 'Zahlen einlesen', icon: 'tabelle', to: '#/buch', such: 'kontoauszug csv buch tabelle importieren' },
    { name: 'Rechnungen schreiben', icon: 'blatt', to: '#/rechnung', such: 'rechnung qr offerte quittung' }] },
  { id: 'news', name: 'Nachrichten & Weltlage', icon: 'zeitung', kinder: [
    { name: 'Nachrichten', icon: 'zeitung', to: '#/welt/intelligenz', such: 'news weltlage schlagzeilen recherche suchen' },
    { name: 'Weltlage auf der Erde', icon: 'globus', to: '#/raum/weltlage', such: 'ereignisse erdbeben krisen karte' },
    { name: 'Chancen & Risiken', icon: 'radar', to: '#/radar', such: 'radar trends technik beobachten' }] },
  { id: 'mobil', name: 'Mobilität', icon: 'auto', kinder: [
    { name: 'Karte & Weg', icon: 'ort', to: '#/karte', such: 'navigation route verkehr stau zug bus' },
    { name: 'Fahrmodus', icon: 'lenkrad', to: '#/fahren', such: 'auto audi carplay unterwegs' }] },
  { id: 'zuhause', name: 'Smart Home', icon: 'lampe', to: '#/zuhause', such: 'licht heizung storen kurzbefehle apple home geräte' },
  { id: 'einstellungen', name: 'Einstellungen', icon: 'zahnrad', kinder: [
    { name: 'Allgemein', icon: 'zahnrad', to: '#/einstellungen', such: 'grafik bewegung klänge haptik qualität stimme' },
    { name: 'Verbindungen', icon: 'stecker', to: '#/einrichten', such: 'einrichten dienste kalender gmail siri mitteilungen anmelden google icloud' },
    { name: 'Konto & Geräte', icon: 'schluessel', to: '#/verbindung', such: 'anmeldung face id passkey abgleich aufträge' },
    { name: 'Gedächtnis', icon: 'gehirn', to: '#/gedaechtnis', such: 'was weisst du über mich vergessen merken' },
    { name: 'Team & Bildschirme', icon: 'leute', to: '#/zugang', such: 'mitarbeiter salonbildschirm zugang' },
    { name: 'System', icon: 'chip', to: '#/system', such: 'status server protokoll messen not-aus' },
    { name: 'Gerät prüfen', icon: 'telefon', to: '#/geraet', such: 'test iphone leistung diagnose' },
    { name: 'Wirkung', icon: 'kurve', to: '#/wirkung', such: 'was hat jarvis gebracht nutzen' },
    { name: 'Wissensnetz', icon: 'netz', to: '#/welt/kern', such: 'transcendence kern verbindungen autonomie' },
    { name: 'Entwicklung', icon: 'liste', to: '#/entwicklung', such: 'anforderungen stand kapitel' }] },
];
/* Einzelne Einstellungen, die man direkt suchen kann: Seite und Abschnitt */
const E = (name, to, abschnitt, such = '') => ({ name, icon: 'zahnrad', to: `${to}/${encodeURIComponent(abschnitt)}`, pfad: 'Einstellung', such });
export const EINSTELLUNGEN = [E('Grafikqualität', '#/einstellungen', 'Darstellung', '3d raum sparsam hoch'), E('Bewegung reduzieren', '#/einstellungen', 'Bewegung', 'animation übergänge'), E('Klänge und Haptik', '#/einstellungen', 'Bewegung', 'ton vibration'), E('Stimme von JARVIS', '#/einstellungen', 'Stimme', 'charon apple vorlesen klang'), E('Wer zuhört', '#/einstellungen', 'Stimme', 'mikrofon kurmancî kurdisch gehör'), E('Vertrauliches sprechen', '#/einstellungen', 'Stimme', 'privat google'), E('Gedächtnis erlauben', '#/einstellungen', 'Gedächtnis', 'zustimmung merken'), E('Alles sichern', '#/einstellungen', 'Gedächtnis', 'export ausfuhr backup'), E('Mail verbinden', '#/einrichten', 'e-post', 'gmail icloud'), E('Siri und Apple Watch', '#/einrichten', 'e-siri', 'airpods auto'), E('Kalender vom iPhone', '#/einrichten', 'e-hkal', 'termine'), E('ChatGPT und Claude', '#/einrichten', 'e-ki', 'andere ki'), E('Kurzbefehle für zu Hause', '#/einrichten', 'e-haus', 'smart home licht')];
/** Alles flach, mit Pfad: für Suche und Prüfung */
export const alle = () => BEREICHE.flatMap(b => (b.kinder ? b.kinder.map(k => ({ ...k, pfad: b.name, bereich: b.id })) : [{ ...b, pfad: '', bereich: b.id }]));
const glatt = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Wie gut passt ein Eintrag zur Eingabe? 0 heisst gar nicht. Jedes Wort muss vorkommen, der Name zählt mehr als die Stichwörter */
export function treffer(q, x) { const Q = glatt(q).split(' ').filter(Boolean); if (!Q.length) return 0; const N = glatt(x.name), S = glatt(`${x.such || ''} ${x.pfad || ''}`); let p = 0; for (const w of Q) { if (N === w) p += 12; else if (N.startsWith(w)) p += 9; else if (N.split(' ').some(y => y.startsWith(w))) p += 7; else if (w.length > 2 && N.includes(w)) p += 4; else if (S.split(' ').some(y => y.startsWith(w))) p += 3; else return 0; } return p / Q.length + (N === glatt(q) ? 6 : 0); }
export const finde = (q, L, n = 8) => L.map(x => [treffer(q, x), x]).filter(([p], i, A) => p > 0 && (p >= 7 || A.filter(([q]) => q >= 7).length < 2)).sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length).slice(0, n).map(([, x]) => x);
/** In welchem Bereich steht diese Adresse? Der längste passende Eintrag gewinnt */
export function wo(hash) { const a = String(hash || '#/').replace(/\/+$/, '') || '#', L = alle().filter(x => { const t = x.to.replace(/\/+$/, '') || '#'; return a === t || (t !== '#' && a.startsWith(t + '/')); }).sort((x, y) => y.to.length - x.to.length); if (L[0]) return L[0]; const s = { '#/studio': 'studio', '#/raum': 'welt', '#/welt/erde': 'welt', '#/welt/garage': 'mobil' }, k = Object.keys(s).find(x => a.startsWith(x)); return k ? { name: '', to: a, bereich: s[k] } : null; }
/** Will er ausdrücklich etwas öffnen? Nur dann wechselt JARVIS die Ansicht. Eine blosse Frage bleibt, wo er ist */
export function zielFuer(text) { const t = ' ' + glatt(text) + ' '; if (t.trim().split(' ').length > 12) return null; if (/ (?:nicht|warum|wieso|weshalb) /.test(t)) return null; { const q = t.trim(), x = alle().find(y => glatt(y.name) === q) || BEREICHE.find(y => glatt(y.name) === q); if (x) return x.to || x.kinder[0].to; } const R = (r, to) => (r.test(t) ? to : null);
  const frei = R(/ (?:meine|mini) (?:finanzen|finanzubersicht|ausgaben|einnahmen|fixkosten|gald) | wie (?:stehe|stah) i(?:ch)? finanziell /, '#/finanzen') || (/ (?:erstell|mach|gestalt|generier|zeichn|mal|entwirf|design)\w* /.test(t) || / (?:mocht|will|wott|brauch)\w* .*(?:erstell|gestalt|mach)\w* /.test(t) ? /* Hat er schon gesagt, was darauf sein soll, arbeitet JARVIS gleich daran. Nur der nackte Wunsch öffnet das Studio */ R(/ (?:bild|bilder|grafik|beitrag)(?: (?:erstellen|machen|gestalten|zeichnen|generieren|bitte))* $/, '#/studio/neu/bild') : null); if (frei && !/ (?:wie viel|was ist|was war|kommt|hoch) /.test(t)) return frei;
  const m = t.match(/ (?:offne|zeig|gehe?|wechsle?|bring|starte?)(?: (?:mir|mich|bitte|mal|doch|jetzt|zu|zur|zum|in|ins|den|die|das|der|dem|mein|meine|meinen|auf|uns))* (.+?)(?: (?:an|auf|bitte|offnen|zeigen))? $/); if (!m) return null; const q = m[1].trim(); if (q.length < 3) return null; const L = alle(), g = L.find(x => glatt(x.name) === q) || BEREICHE.find(x => glatt(x.name) === q); if (g) return g.to || g.kinder[0].to; const best = finde(q, L, 1)[0]; return best && treffer(q, best) >= 7 && q.split(' ').length <= 3 ? best.to : null; }
