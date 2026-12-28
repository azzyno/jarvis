/* Absichten, die JARVIS sofort auf dem Gerät versteht – ohne Sprachmodell, ohne Kosten, auch offline.
   Reine Funktion, unit-getestet. Alles Unbekannte gibt null zurück und geht weiter an Navigation und KI. */
import { wantsForge, readDate } from './forge.js';
import { findTarget } from './kosmos.js';

export function readTime(text, now = new Date()) {
  const t = text.toLowerCase(); let m = t.match(/\bin\s+(\d+|einer|einem|ein|einer halben|halben)\s*(halben\s+)?(minute|min\b|stunde|tag|woche)\w*/);
  if (m) { const half = /halb/.test(m[1] + (m[2] || '')), n = half ? .5 : /^\d/.test(m[1]) ? +m[1] : 1, u = { m: 60e3, s: 3600e3, t: 864e5, w: 6048e5 }[m[3][0]]; return { um: now.getTime() + n * u, raw: m[0] }; }
  const c = t.match(/\b(?:um\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*uhr(?:\s+(\d{2}))?\b/) || t.match(/\bum\s+(\d{1,2})[:.](\d{2})\b/), day = t.match(/(?:^|\s)(übermorgen|morgen(?!s)|heute abend|heute)\b/), date = readDate(t.replace(c ? c[0] : '\0', ' '), now);
  if (!c && !day && !date) return null;
  const d = new Date(now); d.setSeconds(0, 0); if (date) { const [y, mo, da] = date.split('-').map(Number); d.setFullYear(y, mo - 1, da); }
  if (day) d.setDate(now.getDate() + (day[1] === 'übermorgen' ? 2 : day[1] === 'morgen' ? 1 : 0));
  if (c) { const h = +c[1], mi = +(c[2] || c[3] || 0); if (h > 24 || mi > 59) return null; d.setHours(h % 24, mi); } else d.setHours(day && day[1] === 'heute abend' ? 19 : 9, 0);
  if (d <= now) { if (day && !c) d.setTime(now.getTime() + 3600e3); else if (!date) d.setDate(d.getDate() + 1); }
  return { um: d.getTime(), raw: [c && c[0], day && day[1]].filter(Boolean) };
}
const strip = (s, raws) => { let o = s; for (const r of [].concat(raws || [])) o = o.replace(new RegExp(r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '); return o.replace(/\b(?:am\s+)?\d{1,2}\.\s*(?:\d{1,2}\.?(?:\s*\d{4})?|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)/i, ' ').replace(/\s+/g, ' ').trim(); };

export function parseIntent(text, now = new Date()) {
  const s = String(text || '').replace(/^\s*(?:hey\s+)?jarvis[,!]?\s+/i, '').trim(), t = s.toLowerCase().replace(/[.!?]+$/, '');
  if (!t) return null;
  if (/^(stopp?|halt|sei still|ruhe|das war'?s|das wär'?s|danke,? das war'?s|tschüss|gespräch beenden|beenden)$/.test(t)) return { type: 'stop' };
  if (/^(not-?aus|alles stopp?en|not ?stopp?|notfall stopp?)$/.test(t)) return { type: 'halt' };
  if (/^(not-?aus aufheben|(?:wieder )?freigeben|jarvis freigeben)$/.test(t)) return { type: 'release' };
  if (/^(?:jarvis )?(?:wie (?:ist|wird) (?:heute )?das )?wetter(?: heute| jetzt| in bern| hier)?$/.test(t)) return { type: 'wetter' };
  if (/^(transcendence|(?:zeig(?:e)?(?: mir)? )?was (?:machst|arbeitest) du (?:gerade)?(?: woran)?|woran arbeitest du(?: gerade)?)$/.test(t)) return { type: 'go', to: '#/welt/kern' };
  if (/^wie (?:könnte|kann|wird) sich mein(?:e)? (?:vermögen|finanz\S*(?: situation)?) .*entwickeln$/.test(t)) return { type: 'ort', ort: 'geld' };
  if (/^(live[- ]?gespräch|lass uns (reden|sprechen)|reden wir|sprich mit mir|gespräch starten)$/.test(t)) return { type: 'dialog' };
  let m = s.match(/^(?:bitte\s+)?erinner[en]?\s+mich\s+(.+)$/i);
  if (m) { const z = readTime(m[1], now); let was = strip(m[1].replace(/[.!]+$/, ''), z && z.raw).replace(/^(?:bitte\s+)?(?:daran,?\s*(?:dass\s+)?|dran,?\s*|an\s+(?:den |die |das |meinen |meine |mein )?|ans\s+)/i, '').replace(/^(?:dass\s+)?ich\s+/i, '').trim(); return { type: 'task', text: (was || 'Erinnerung').replace(/^./, c => c.toUpperCase()), um: z ? z.um : null }; }
  m = s.match(/^(?:neue\s+)?(?:aufgabe|todo|to-do)\s*:?\s+(.+)$/i); if (m) { const z = readTime(m[1], now); return { type: 'task', text: strip(m[1], z && z.raw) || m[1], um: z ? z.um : null }; }
  m = s.match(/^(?:bitte\s+)?merk(?:e)?\s+dir[,:]?\s*(?:bitte\s+)?(.+)$/i); if (m) return { type: 'remember', text: m[1].replace(/[.!]+$/, '').replace(/^./, c => c.toUpperCase()) };
  if (/^(?:was weisst du (?:alles )?über mich|was hast du dir gemerkt|(?:öffne|zeig(?:e)?(?: mir)?) (?:dein|das|mein) gedächtnis|gedächtnis)$/.test(t)) return { type: 'go', to: '#/gedaechtnis' };
  if (/^(?:(?:öffne|zeig(?:e)?(?: mir)?) )?(?:die |meine )?(?:schmiede|module)$/.test(t)) return { type: 'go', to: '#/welt/projekte' };
  if (/^(?:guten morgen|gueten? mor(?:ge|n)|guete morge|rojbaş|morgenbriefing|morgensendung|(?:starte|zeig(?:e)?(?: mir)?|mach) (?:die |meine |das )?(?:morgen)?(?:sendung|briefing-?sendung))$/.test(t)) return { type: 'sendung' };
  m = s.match(/^(?:jarvis,? )?(?:(?:fahr|bring|führ|leit)(?:e)? mi(?:ch)?|navigier(?:e)?(?: mich)?|route|weg(?= (?:nach|zu)))\s+(?!(?:jetzt |bitte )?(?:mit )?durch)(?:jetzt |bitte )?(?:nach |zu(?:r|m)? |in |uf )?(.+?)[.!?]*$/i); if (m && !findTarget(m[1].toLowerCase())) return { type: 'fahren', ziel: m[1] };
  m = s.match(/^(?:jarvis,? )?(?:ich (?:will|möchte|muss)|wie komme ich|i (?:will|wott|muess)|wie chum i)\s+(?:jetzt |bitte |am schnellsten )?(?:nach |zu(?:r|m)? |uf )(.+?)(?: (?:fahren|gehen|kommen|laufen|fahre|gah|ga))?[.!?]*$/i); if (m && m[1].split(' ').length <= 6 && !/(?:^| )[a-zäöü]+(?:en|ern)$/.test(m[1]) && !/ (?:um|morgen|heute|am) /.test(' ' + m[1] + ' ')) return { type: 'fahren', ziel: m[1] };
  if (/^(?:wo|worin|wie|in was|wo rein)\b.{0,24}\b(?:investieren|anlegen)\b/.test(t) || /^(?:zeig(?:e)?(?: mir)? )?(?:die |alle )?(?:anlagen|anlagemöglichkeiten|investitionen|geldanlagen)$/.test(t) || /^ich (?:will|möchte) .{0,24}\b(?:investieren|anlegen)$/.test(t)) return { type: 'go', to: /immobilie|haus|häuser|wohnung/.test(t) ? '#/geld/immo' : /gold|krypto|bitcoin/.test(t) ? '#/geld/gold' : /schweiz/.test(t) ? '#/geld/schweiz' : '#/geld' };
  if (/^(?:(?:öffne|zeig(?:e)?(?: mir)?|mach) )?(?:die |eine |auf die )?(?:karte|landkarte|stadtkarte|navigation|map|maps)(?: auf)?$/.test(t)) return { type: 'go', to: '#/karte' };
  if (/^(?:fahrmodus|ich (?:sitze|bin) im auto|(?:starte |öffne )?(?:den )?fahrmodus)$/.test(t)) return { type: 'fahren', ziel: null };
  m = t.match(/^(?:finde|such(?:e)?)(?: mir)? (?:einen |eine |ein )?(parkplatz|parkhaus|tankstelle|ladestation)(?: in der nähe)?$/); if (m) return { type: 'fahren', ziel: null, suche: m[1] };
  if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:das )?fotostudio)$/.test(t)) return { type: 'go', to: '#/foto' };
  if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:das |dein |unser )?studio)$/.test(t)) return { type: 'go', to: '#/studio' };
  if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne |ins? |geh ins? )?(?:das |dein |mein |unser )?(?:musikstudio|tonstudio|musik ?zentrale)|(?:bau|mach|gib)(?:e)? mir (?:bitte )?(?:einen|nen|en) (?:\w+[ -])?beat|(?:ich will|lass uns) (?:musik machen|etwas aufnehmen|einen song (?:machen|aufnehmen)))$/.test(t)) return { type: 'go', to: '#/musik' };
  if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:die )?wirkung(?: (?:meiner|der) werbung)?|(?:hat|haben) (?:meine|die) (?:werbung|beiträge|kampagnen?|aktion(?:en)?) (?:etwas |was )?gebracht|wie läuft meine werbung)$/.test(t)) return { type: 'go', to: '#/wirkung' }; if (/^(?:zeig(?:e)?(?: mir)? |öffne )?(?:die |meine )?(?:salon)?bildschirme(?: (?:in den|der) salons?)?$|^(?:wer hat )?zug(?:ang|änge)(?: (?:fürs|für das) team)?$/.test(t)) return { type: 'go', to: '#/zugang' };
  if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:das |mein )?buch)$/.test(t)) return { type: 'go', to: '#/buch' }; if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:die |meine )?(?:akten|unterlagen|dokumente|papiere))$/.test(t)) return { type: 'go', to: '#/akten' }; if (/^(?:(?:zeig(?:e)?(?: mir)? |öffne )?(?:den |dein )?radar)$/.test(t)) return { type: 'go', to: '#/radar' };
  if (/^(?:(?:zeig(?:e)?(?: mir)? )?(?:die |deine )?evolution|was (?:hast|kannst) du (?:neues|neu) (?:gelernt|können)?)$/.test(t)) return { type: 'go', to: '#/evolution' };
  if (/^(?:was hast du (?:gemacht|erledigt|getan)(?: während ich (?:weg war|geschlafen habe))?|was braucht mich|(?:zeig(?:e)?(?: mir)? )?(?:die |deine |meine )?agenten)$/.test(t)) return { type: 'go', to: '#/agenten' };
  if (/^(?:(?:gib|gibst du|zeig(?:e)?|mach) (?:mir )?)?(?:bitte )?(?:mein |das |ein )?(?:tages|morgen|abend)?-?briefing$|^was steht (?:heute )?an$|^wie sieht mein tag aus$/.test(t)) return { type: 'briefing' };
  m = s.match(/^(?:recherchiere|such(?:e)?(?: mir)? nachrichten (?:zu|über)|(?:zeig(?:e)?(?: mir)? )?nachrichten (?:zu|über)|was gibt es neues (?:zu|über))\s+(.+?)[.?!]*$/i); if (m) return { type: 'research', thema: m[1] };
  if (/^(?:zeig(?:e)?(?: mir)? |öffne )?(?:den |unseren )?(?:sternenhimmel|himmel|nachthimmel)$|^was (?:ist|steht) (?:gerade |heute )?am himmel$/.test(t)) return { type: 'go', to: '#/welt/universum' };
  const w = wantsForge(s); if (w) return { type: 'forge', wish: w };
  return null;
}
