/* Sprache: Spracherkennung (Safari/Chrome, im Gerät bzw. beim Browseranbieter) und optional die Gerätestimme.
   Die Präsenz reagiert nur auf echte Ereignisse dieser Schnittstellen. Die tiefe JARVIS-Stimme (Server) folgt in einer späteren Phase. */

export function createVoice({ bus, store, log }) {
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  const synth = globalThis.speechSynthesis;
  let rec = null, listening = false, speaking = false;

  function listen() {
    if (!SR) { bus.emit('voice:error', 'Spracheingabe wird von diesem Browser nicht unterstützt.'); return false; }
    if (listening) { rec && rec.stop(); return false; }
    stopSpeaking();
    rec = new SR(); rec.lang = 'de-CH'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onstart = () => { listening = true; bus.emit('voice:listening', true); };
    rec.onsoundstart = () => bus.emit('voice:pulse', .6);
    rec.onresult = e => {
      let text = '', final = false;
      for (let i = e.resultIndex; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
      bus.emit('voice:pulse', .35);
      bus.emit(final ? 'voice:final' : 'voice:interim', text.trim());
    };
    rec.onerror = e => { log.warn('stimme', e.error); bus.emit('voice:error', e.error === 'not-allowed' ? 'Mikrofon nicht freigegeben.' : e.error === 'no-speech' ? 'Ich habe nichts gehört.' : 'Spracheingabe unterbrochen.'); };
    rec.onend = () => { listening = false; rec = null; bus.emit('voice:listening', false); };
    try { rec.start(); return true; } catch (e) { log.warn('stimme', e.message); return false; }
  }

  function pickVoice() {
    const vs = synth ? synth.getVoices() : [];
    return vs.find(v => /de-CH/i.test(v.lang)) || vs.find(v => /de-DE/i.test(v.lang) && /Markus|Yannick|male|Mann/i.test(v.name)) || vs.find(v => /^de/i.test(v.lang)) || null;
  }
  function speak(text) {
    if (!synth || !store.settings().speakReplies || !text) return false;
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_#`]/g, ''));
    const v = pickVoice(); if (v) u.voice = v; u.lang = (v && v.lang) || 'de-DE'; u.rate = 1; u.pitch = .82;
    u.onstart = () => { speaking = true; bus.emit('voice:speaking', true); };
    u.onboundary = () => bus.emit('voice:pulse', .5);        /* echte Wortgrenzen → Präsenz pulsiert synchron */
    u.onend = u.onerror = () => { speaking = false; bus.emit('voice:speaking', false); };
    synth.speak(u); return true;
  }
  function stopSpeaking() { if (synth && (speaking || synth.speaking)) synth.cancel(); }
  return { canListen: !!SR, canSpeak: !!synth, listen, speak, stopSpeaking, listening: () => listening, speaking: () => speaking };
}

/* Lokale Sprachbefehle für die Navigation – ohne Sprachmodell, ohne Kosten. Alles andere geht an die KI. */
import { PLACES as GEO } from '../world/geo.js';
export const PLACES = { zentrale: '#/', start: '#/', erde: '#/welt/erde', intelligenz: '#/welt/intelligenz', alltag: '#/welt/alltag', projekte: '#/welt/projekte', finanzen: '#/welt/finanzen', garage: '#/welt/garage', universum: '#/welt/universum', system: '#/system', einstellungen: '#/einstellungen', welten: '#/portal' };
const FORMS_SPOKEN = { core: 'core', kern: 'core', sentinel: 'sentinel', wächter: 'sentinel', neural: 'neural', netz: 'neural', minimal: 'minimal' };
export function parseCommand(text) {
  const t = String(text || '').toLowerCase().replace(/[.!?,]/g, ' ').trim();
  if (!t) return null;
  if (/^(zurück|geh zurück)$/.test(t)) return { type: 'back' };
  const form = t.match(/(?:erscheinung|erscheinungsform|form|zeig dich als|wechsle zu)\s+(?:als\s+)?(\w+)/);
  if (form && FORMS_SPOKEN[form[1]]) return { type: 'form', form: FORMS_SPOKEN[form[1]] };
  const nav = t.match(/^(?:öffne|zeig(?:e)?(?: mir)?|geh(?:e)? (?:zu|zur|zum|in die|in den|ins)|wechsle (?:zu|zur|zum|in die)|navigiere zu)\s+(?:die |den |das |meine |meinen )?(\w+)/);
  if (nav && PLACES[nav[1]]) return { type: 'nav', to: PLACES[nav[1]], name: nav[1] };
  if (PLACES[t]) return { type: 'nav', to: PLACES[t], name: t };
  return parseEarth(t);
}
/** Erd-Befehle: «Zeig mir Bern», «Flieg nach Kurdistan», «Zeig mir die Schweiz bei Nacht», «Wie ist das Wetter in Thun?» … */
export function parseEarth(text) {
  const t = String(text || '').toLowerCase().replace(/[.!?,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  let time = null; const tm = t.match(/\s+(?:bei|in der|am)\s+(nacht|morgen|mittag|abend)$/); if (tm) time = tm[1];
  const s = tm ? t.slice(0, tm.index).trim() : t;
  if (/(arbeitsplatz|meine arbeit|mein büro)/.test(s)) return { type: 'earth', action: 'mine' };
  if (/(flugzeug|flieger|flugverkehr)/.test(s)) return { type: 'earth', action: 'layer', layer: 'flugzeuge' };
  if (/satellit|\biss\b|raumstation/.test(s)) return { type: 'earth', action: 'layer', layer: 'satelliten' };
  if (/erdbeben/.test(s)) return { type: 'earth', action: 'layer', layer: 'erdbeben' };
  if (/interessante orte|sehenswürdigkeiten|in meiner (umgebung|nähe)/.test(s)) return { type: 'earth', action: 'nearby' };
  if (/(flieg|fliege)\s+über\s+die\s+alpen/.test(s)) return { type: 'earth', action: 'alpen' };
  const wx = s.match(/^(?:wie ist das |wie wird das )?wetter\s+(?:in|im|auf|am)\s+(.+)$/); if (wx) return { type: 'earth', action: 'weather', ort: wx[1].trim() };
  const fly = s.match(/^(?:zeig(?:e)?(?: mir)?|flieg(?:e)?(?: mich)?\s+(?:nach|zu|zur|zum|über|in die|in den|ins)|bring mich (?:nach|zu)|zoom(?:e)? (?:auf|nach))\s+(?:die |den |das )?(.+)$/);
  if (fly) { const ort = fly[1].replace(/\s+in 3d$/, '').trim(), known = !!GEO[ort], verb = !/^zeig/.test(s);
    if (ort && (known || verb) && !/^(dich|mir|was|wie|alles)$/.test(ort)) return { type: 'earth', action: 'fly', ort, time }; }
  if (/^(erde|die erde|planet)$/.test(s)) return { type: 'nav', to: '#/welt/erde', name: 'erde' };
  return null;
}
