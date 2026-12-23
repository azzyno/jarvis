/* REGIE: Sprache und Sprachmodell steuern den ganzen Raum. Reine Funktionen, unit-getestet.
   1. parseScene: Sätze, die sofort und ohne Internet verstanden werden («flieg zum Saturn», «näher», «in zehn Jahren»).
   2. directive: Das Sprachmodell darf am Ende seiner Antwort eine Szene bestimmen: [[szene: saturn]]. Nur Namen aus einer festen Liste zählen, alles andere wird verworfen. */
import { findTarget, KOSMOS } from './kosmos.js';
import { PLACES as GEO } from '../world/geo.js';

const NUM = { ein: 1, eine: 1, einer: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, fünfzehn: 15, zwanzig: 20, dreissig: 30, dreißig: 30 };
const num = w => (/^\d/.test(w) ? parseInt(w.replace(/[’'.]/g, ''), 10) : NUM[w] ?? null);
const LOOK = [[/^(?:(?:geh|flieg|komm|zoom|fahr)e?\s+)?(?:bitte\s+)?(?:noch\s+)?(?:etwas\s+|ein bisschen\s+|viel\s+)?(?:näher|ran|heran|nah ran|dichter|rein)(?:\s+(?:ran|heran|hin|dran|rein))?$/, 'nah'], [/^(?:(?:geh|flieg|zoom|fahr)e?\s+)?(?:bitte\s+)?(?:noch\s+)?(?:etwas\s+|ein bisschen\s+|viel\s+)?(?:weiter weg|weiter raus|raus|zurücktreten|weg)$/, 'fern'], [/^(?:(?:dreh|schau|geh|flieg)e?\s+)?(?:dich\s+)?(?:etwas\s+)?(?:nach\s+)?links(?:\s+(?:rum|herum))?$/, 'links'], [/^(?:(?:dreh|schau|geh|flieg)e?\s+)?(?:dich\s+)?(?:etwas\s+)?(?:nach\s+)?rechts(?:\s+(?:rum|herum))?$/, 'rechts'], [/^(?:schau|flieg|geh)e?\s+(?:nach\s+)?oben|von oben$/, 'oben'], [/^(?:schau|flieg|geh)e?\s+(?:nach\s+)?unten|von unten$/, 'unten'], [/^(?:dreh|umkreis|flieg)e?\s+(?:dich|es|ihn|sie|drum ?herum|einmal herum|um .{2,20})(?:\s+(?:langsam|herum|einmal))?$/, 'drehen']];

export function parseScene(text, now = new Date()) {
  const t = String(text || '').toLowerCase().replace(/[.!?,]/g, ' ').replace(/^\s*(?:hey\s+|ok(?:ay)?\s+)?jarvis\s+/, '').replace(/\s+/g, ' ').replace(/^bitte\s+|\s+bitte$/g, '').trim(); if (!t) return null;
  if (/^(?:hey\s+|hallo\s+|hoi\s+)?jarvis$/.test(t)) return { type: 'ruf' };
  for (const [r, was] of LOOK) if (r.test(t)) return { type: 'blick', was };
  let m = t.match(/^(?:kannst du\s+|ich (?:will|möchte|würde gerne?)\s+)?(?:zeig(?:e|st)?(?:\s+(?:mir|uns))?(?:\s+(?:mal|jetzt))?|flieg(?:e|en|st)?(?:\s+(?:mich|uns|wir))?(?:\s+(?:mal|jetzt))?|bring(?:e|st)?\s+(?:mich|uns)|geh(?:e|en)?(?:\s+wir)?|reis(?:e|en)?(?:\s+wir)?|öffne|besuch(?:e|en)?(?:\s+wir)?|nimm mich mit|lass uns|ich (?:will|möchte|würde gerne?))\s*(?:(?:zu|zum|zur|nach|auf|in|ans|an|ins|durch)\s+)?(.+?)(?:\s+(?:fliegen|reisen|gehen|sehen|anschauen|ansehen|besuchen|zeigen|bringen|an))?$/) || t.match(/^(?:auf|ab)\s+(?:zum|zur|nach|ins)\s+(.+)$/) || t.match(/^(?:zum|zur)\s+(\S+)$/);
  if (m) { const z = findTarget(m[1]); if (z) return { type: 'kosmos', ziel: z }; if (/^(?:das |ins |dem )?(?:sonnensystem|weltall|weltraum|universum|all|planeten|die planeten)$/.test(m[1])) return { type: 'ort', ort: 'universum' }; if (/^(?:der |die |zur )?(?:erde|nach hause|heim)$/.test(m[1])) return { type: 'ort', ort: 'erde' }; if (/^(?:dir|jarvis|dich)$/.test(m[1])) return { type: 'ort', ort: 'kern' }; }
  if (!m) { const z = t.split(' ').length <= 3 && findTarget(t); if (z && !['loch', 'nebel', 'sonne', 'mond', 'orion'].includes(t)) return { type: 'kosmos', ziel: z }; }
  if (/^(?:(?:zeig(?:e)?(?: mir)?|öffne)\s+)?(?:mein(?:en)? tag|tagesplan|der tag)$/.test(t)) return { type: 'ort', ort: 'tag' };
  { const z = t.match(/^ich (?:starte|wohne|fahre (?:immer )?(?:los )?) ?(?:in|ab|von) (.{2,60})$/); if (z) return { type: 'zuhause', ort: z[1] }; }
  if (/^(?:zurück zur erde|heim|nach hause|bring uns heim)$/.test(t)) return { type: 'ort', ort: 'erde' };
  if (/^(?:zeig dich|komm (?:zurück|her)|zurück zu dir|wo bist du)$/.test(t)) return { type: 'ort', ort: 'kern' };
  m = t.match(/^(?:und\s+)?(?:wie (?:ist|wird) (?:es|das wetter)\s+)?in\s+(\S+)\s+stunden?$/); if (m && num(m[1])) return { type: 'zeit', stunden: num(m[1]) };
  m = t.match(/^(?:und\s+)?(?:wie (?:ist|wird) (?:es|das wetter)\s+)?(heute abend|heute nacht|morgen früh|morgen mittag|morgen abend|morgen)$/); if (m) { const h = { 'heute abend': 19, 'heute nacht': 23, 'morgen früh': 31, 'morgen mittag': 36, 'morgen abend': 43, morgen: 33 }[m[1]] - now.getHours(); return h > 0 ? { type: 'zeit', stunden: h } : null; }
  m = t.match(/^(?:und\s+)?(?:wie (?:sieht es|viel ist es|viel habe ich|steht es)\s+)?in\s+(\S+)\s+jahr(?:en)?(?:\s+aus)?$/); if (m && num(m[1])) return { type: 'zeit', jahre: num(m[1]) };
  m = t.match(/^(?:und\s+)?(?:was wäre\s+)?(?:wenn ich|ich spare|spare)\s+(?:monatlich\s+|jeden monat\s+|pro monat\s+)?([\d’'.]+)\s*(?:franken|stutz|chf)?(?:\s+(?:im|pro) monat|\s+monatlich)?(?:\s+spare)?$/); if (m) return { type: 'sparen', betrag: Math.min(1e6, num(m[1])) };
  if (/^(?:(?:führ(?:e)?|nimm|bring|begleite)\s+(?:mich|uns)\s+(?:auf eine reise\s+)?(?:durch(?:s| das)?|mit durch(?:s| das)?)\s+(?:universum|weltall|all)|(?:starte|beginne|mach)\s+(?:die|eine)\s+(?:reise|führung)(?:\s+durch(?:s| das) (?:universum|weltall|all))?|wie (?:gross|weit) ist das (?:universum|weltall|all))$/.test(t)) return { type: 'reise' };
  m = t.match(/^(?:zeig(?:e)?(?: mir)? )?(?:das sonnensystem|die planeten)?\s*(?:im jahr|am|in(?=\s+\d{4}\b))\s+(?:(\d{1,2})\s+(\d{1,2}|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\s+)?(\d{4})$/); if (m && +m[3] >= 1800 && +m[3] <= 2050) { const MO = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'], mo = m[2] ? (/^\d/.test(m[2]) ? +m[2] - 1 : MO.indexOf(m[2])) : 0; return { type: 'himmelszeit', datum: Date.UTC(+m[3], mo, m[1] ? +m[1] : 1, 12) }; }
  if (/^(?:zurück in die gegenwart|gegenwart|zurück zu heute)$/.test(t)) return { type: 'himmelszeit', datum: null };
  if (/^(?:miss|teste|prüfe)\s+(?:mal\s+)?(?:dieses gerät|mein iphone|das iphone|dich|die (?:leistung|bildrate|geschwindigkeit))$/.test(t)) return { type: 'messen' };
  if (/^(?:worüber|über was|was) haben wir (?:gestern|zuletzt|letztes mal|letzte woche|heute|vorhin|schon alles)?\s*(?:gesprochen|geredet|besprochen)$/.test(t)) return { type: 'gespraeche', wann: /gestern/.test(t) ? 1 : /heute|vorhin/.test(t) ? 0 : null };
  if (/^(?:was (?:muss|sollte) ich wissen|gibt es (?:etwas|was) neues|was gibt es neues|was gibt'?s neues|melde dich|statusbericht|status|wie ist die lage|alles in ordnung)$/.test(t)) return { type: 'lage' };
  m = t.match(/^(?:beobachte|überwache|behalte)\s+(.+)$/); if (m) { const g = m[1].match(/(?:^|\s)(über|unter|höher als|tiefer als|mehr als|weniger als)\s+([\d’'.]+)/), was = m[1].replace(/\s+im auge\b/, '').split(/\s+(?:und|wenn|sobald|falls|ob)\s+/)[0].replace(/\s+(?:über|unter)\s+[\d’'.]+.*$/, '').replace(/^(?:den|die|das|mein(?:e|en)?)\s+/, '').trim(); if (was) return { type: 'wache', was, ueber: g ? /über|höher|mehr/.test(g[1]) : null, wert: g ? num(g[2]) : null }; }
  m = t.match(/^(?:sag mir bescheid|melde dich|gib bescheid)\s*(?:wenn|sobald|falls)\s+(?:der |die |das )?(.+?)\s+(über|unter)\s+([\d’'.]+)(?:\s+\S+){0,2}$/); if (m) return { type: 'wache', was: m[1], ueber: m[2] === 'über', wert: num(m[3]) };
  return null;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ORT = { jarvis: 'kern', kern: 'kern', tag: 'tag', wetter: 'wetter', erde: 'erde', sonnensystem: 'universum', universum: 'universum', vermögen: 'geld', geld: 'geld', arbeit: 'arbeit', gedächtnis: 'innen', innen: 'innen' };
/** Szene aus der Antwort des Sprachmodells lösen. Gibt den reinen Text und höchstens eine geprüfte Szene zurück. */
export function directive(content) {
  let szene = null; const text = String(content || '').replace(/\[\[\s*szene\s*:\s*([^\]\n]{1,40}?)\s*\]\]/gi, (_, n) => { const k = n.toLowerCase(); if (!szene) { const z = findTarget(k); if (has(ORT, k)) szene = { type: 'ort', ort: ORT[k] }; else if (z) szene = { type: 'kosmos', ziel: z }; else if (has(GEO, k)) szene = { type: 'flug', ort: k }; } return ''; }).replace(/\[\[[^\]]*\]\]/g, '').replace(/[ \t]+\n/g, '\n').trim();
  return { text, szene };
}
/** Geschriebenes in Gesprochenes: Überschriften, Listen, Sternchen, Links und Emojis verschwinden, der Inhalt bleibt. Rein, unit-getestet. */
export function sprechbar(t) {
  t = String(t || ''); const liste = /^\s*(?:[-*•]|\d+[.)])\s+/m.test(t); t = t.replace(/```[\s\S]*?```/g, ' ').replace(/\[([^\]]+)\]\((?:https?:)?[^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '');
  const z = t.split(/\n+/).map(l => { const kopf = /^\s*#{1,6}\s/.test(l) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(l); l = l.replace(/^\s*(?:#{1,6}|>|[-*•]|\d+[.)])\s+/, '').replace(/\*\*|__|`/g, '').replace(/(^|\s)[*_]([^*_]+)[*_](?=\W|$)/g, '$1$2').replace(/\s+/g, ' ').trim(); return !l || kopf && liste ? '' : /[.!?:;,…]$/.test(l) ? l : l + '.'; }).filter(Boolean);
  return z.join(' ').replace(/:\s*$/, '.').replace(/\s+([.,!?])/g, '$1').trim();
}
export const REGIE = 'Du steuerst zusätzlich den Raum, den der Boss sieht. Passt zu deiner Antwort ein Ort, schreib als allerletzte Zeile genau eine Regie: [[szene: NAME]]. Erlaubte Namen: jarvis, tag, wetter, erde, sonnensystem, vermögen, arbeit, gedächtnis, ' + Object.values(KOSMOS).map(k => k.worte[0]).join(', ') + ', ' + ['bern', 'thun', 'schweiz', 'alpen', 'kurdistan'].join(', ') + '. Passt nichts, lass die Zeile weg. Sprich nie über diese Zeile. Du wirst vorgelesen: antworte in höchstens vier kurzen gesprochenen Sätzen, bei schwierigen Fragen sechs. Keine Listen, keine Überschriften, keine Sternchen, keine Emojis, keine Klammern.';
