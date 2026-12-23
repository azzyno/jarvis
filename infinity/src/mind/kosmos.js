/* Himmelskörper, die JARVIS anfliegen kann: Namen, wie man sie sagt, und gesicherte Eckdaten (NASA Planetary Fact Sheet, gerundet).
   Reine Daten und Funktionen, unit-getestet. */
export const KOSMOS = {
  sonne: { name: 'Sonne', fakt: '1,39 Millionen Kilometer Durchmesser, 5500 Grad an der Oberfläche.', worte: ['sonne'] },
  Merkur: { name: 'Merkur', fakt: '430 Grad am Tag, minus 180 in der Nacht. Keine Luft, die Wärme hält.', worte: ['merkur'] },
  Venus: { name: 'Venus', fakt: '465 Grad unter geschlossenen Wolken aus Schwefelsäure.', worte: ['venus'] },
  Mars: { name: 'Mars', fakt: 'Ein Tag dauert 24 Stunden und 37 Minuten, fast wie bei uns.', worte: ['mars', 'roten planeten'] },
  Jupiter: { name: 'Jupiter', fakt: 'Elfmal so breit wie die Erde. Ein Tag dauert keine zehn Stunden.', worte: ['jupiter'] },
  Saturn: { name: 'Saturn', fakt: 'Die Ringe messen 280’000 Kilometer und sind meist nur etwa zehn Meter dick.', worte: ['saturn'] },
  Uranus: { name: 'Uranus', fakt: 'Liegt auf der Seite: Seine Achse ist um 98 Grad gekippt.', worte: ['uranus'], bild: 'berechnet' },
  Neptun: { name: 'Neptun', fakt: 'Winde mit bis zu 2000 Kilometern pro Stunde.', worte: ['neptun'] },
  Mond: { name: 'Mond', fakt: 'Im Schnitt 384’400 Kilometer von uns entfernt.', worte: ['mond'] },
  Io: { name: 'Io', fakt: 'Jupitermond mit über 400 aktiven Vulkanen.', worte: ['io'] },
  Europa: { name: 'Europa', fakt: 'Jupitermond. Unter dem Eis liegt sehr wahrscheinlich ein Ozean.', worte: ['jupitermond europa', 'mond europa', 'eismond', 'eismond europa'] },
  Ganymed: { name: 'Ganymed', fakt: 'Der grösste Mond im Sonnensystem, grösser als Merkur.', worte: ['ganymed'] },
  Kallisto: { name: 'Kallisto', fakt: 'Eine der am dichtesten von Kratern bedeckten Welten.', worte: ['kallisto', 'callisto'] },
  Titan: { name: 'Titan', fakt: 'Saturnmond mit dichter Luft und Seen aus Methan.', worte: ['titan'] },
  Triton: { name: 'Triton', fakt: 'Neptunmond, minus 235 Grad. Er umkreist seinen Planeten rückwärts.', worte: ['triton'] },
  loch: { name: 'Schwarzes Loch', tief: true, fakt: 'Die Lichtbahnen sind nach Einstein berechnet: Du siehst auch, was hinter dem Loch liegt. Farben und Gas sind gestaltet.', worte: ['schwarzes loch', 'schwarze loch', 'schwarzen loch', 'schwarze löcher', 'schwarzen löchern', 'loch', 'sagittarius'] },
  nebel: { name: 'Emissionsnebel', tief: true, fakt: 'Eine Geburtsstätte von Sternen, gebaut nach dem Vorbild des Orionnebels. Gestaltet, nicht vermessen.', worte: ['nebel', 'orionnebel', 'orion', 'orion nebel', 'nebeln', 'emissionsnebel', 'sternennebel'] },
  galaxie: { name: 'Milchstrasse', tief: true, fakt: 'Rund 100’000 Lichtjahre breit. Von aussen hat sie noch niemand fotografiert: Form nach heutigem Wissen, Einzelheiten gestaltet.', worte: ['milchstrasse', 'milchstraße', 'galaxie', 'unsere galaxie', 'unserer galaxie'] },
  andromeda: { name: 'Andromeda-Galaxie', tief: true, fakt: '2,5 Millionen Lichtjahre entfernt. Ihr Licht brach auf, lange bevor es Menschen wie uns gab. Form nachempfunden.', worte: ['andromeda', 'andromedagalaxie', 'andromeda galaxie', 'andromeda-galaxie', 'andromedanebel', 'm31', 'm 31'] },
  dreieck: { name: 'Dreiecksgalaxie', tief: true, fakt: '2,7 Millionen Lichtjahre entfernt, mit einem der grössten bekannten Sternentstehungsgebiete unserer Nachbarschaft. Form nachempfunden.', worte: ['dreiecksgalaxie', 'dreieck', 'm33', 'm 33', 'triangulum'] },
  gruppe: { name: 'Lokale Gruppe', tief: true, fakt: 'Unsere Nachbarschaft: drei grosse Galaxien und Dutzende Zwerge. Lage und Abstand sind echt, die Grösse ist übertrieben.', worte: ['lokale gruppe', 'lokalen gruppe', 'nachbargalaxien', 'nachbarschaft', 'andere galaxien', 'anderen galaxien', 'andere galaxie', 'anderen galaxie'] },
  exo: { name: 'Fremde Welten', tief: true, fakt: 'Sterne in unserer Nähe, bei denen Planeten bestätigt sind. Lage und Abstand sind echt. Wie es dort aussieht, weiss niemand.', worte: ['exoplaneten', 'fremde welten', 'fremden welten', 'exoplanet', 'andere erden', 'anderen erden', 'trappist', 'trappist-1', 'proxima centauri', 'proxima'] },
  weite: { name: 'Das kosmische Netz', tief: true, fakt: 'Jeder Punkt ist eine echte Galaxie aus einem Katalog. Die Abstände folgen aus der Rotverschiebung, sie sind also ungefähr.', worte: ['kosmisches netz', 'kosmische netz', 'kosmischen netz', 'alle galaxien', 'allen galaxien', 'ende des universums', 'rand des universums', 'ganzes universum', 'ganze universum', 'grosse ganze'] },
};
/** Die Reise: vom Mond bis zum kosmischen Netz, jeder Schritt mit der Zeit, die das Licht braucht. Gerundete Lehrbuchwerte. */
export const REISE = [['Mond', 'Wir starten beim Mond. Sein Licht braucht gut eine Sekunde bis zu uns.'], ['sonne', 'Die Sonne. Acht Minuten. Ginge sie jetzt aus, wüsstest du es noch acht Minuten lang nicht.'], ['Saturn', 'Saturn. Über eine Stunde, je nachdem, wo er gerade steht.'], ['exo', 'Die nächsten fremden Planeten. Das Licht von Proxima Centauri ist gut vier Jahre unterwegs.'], ['nebel', 'Ein Nebel wie im Orion, rund 1300 Lichtjahre weit weg. Hier entstehen gerade neue Sterne.'], ['galaxie', 'Die Milchstrasse von aussen. Quer hindurch braucht das Licht etwa 100000 Jahre.'], ['andromeda', 'Andromeda. Zweieinhalb Millionen Jahre. Sie und wir bewegen uns aufeinander zu.'], ['gruppe', 'Beide zusammen in ihrer Nachbarschaft, der Lokalen Gruppe. Bis hierher hält die Schwerkraft alles zusammen.'], ['weite', 'Und jetzt ist jeder Punkt eine Galaxie. Die äusseren sind Hunderte Millionen Lichtjahre entfernt. Du siehst sie, wie sie damals waren.']];
export const targetKind = n => (Object.prototype.hasOwnProperty.call(KOSMOS, String(n)) ? (KOSMOS[n].tief ? 'tief' : 'koerper') : null);
/** gesprochener Name → Ziel */
export function findTarget(w) { const t = String(w || '').toLowerCase().trim().replace(/^(?:die|der|den|das|dem|einem|einen|ein|eine|einer|zum|zur|unsere?r?|planeten?)\s+/, '').replace(/^(?:planeten?)\s+/, ''); if (!t) return null; for (const k in KOSMOS) if (k.toLowerCase() === t && k !== 'Europa' || KOSMOS[k].worte.includes(t)) return k; return null; }
/** Himmelskörper, der in einer Frage vorkommt («Wie heiss ist der Mars?»). Mehrdeutige Wörter zählen nicht. */
export function mention(text) { const t = ' ' + String(text || '').toLowerCase().replace(/[^a-zäöüß ]/g, ' ').replace(/\s+/g, ' ') + ' '; for (const k in KOSMOS) for (const w of KOSMOS[k].worte) if (!['loch', 'orion', 'sonne', 'titan', 'io', 'nebel', 'nebeln', 'galaxie'].includes(w) && t.includes(` ${w} `) || w === 'mond' && / monds? /.test(t)) return k; return null; }
