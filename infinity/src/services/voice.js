/* Sprache: Spracherkennung (Safari/Chrome, im Gerät bzw. beim Browseranbieter) und optional die Gerätestimme.
   Die Präsenz reagiert nur auf echte Ereignisse dieser Schnittstellen. Die tiefe JARVIS-Stimme (Server) folgt in einer späteren Phase. */

/** Text in sprechbare Stücke: das erste kurz, damit JARVIS schnell anfängt. Rein, unit-getestet. */
export function chunks(text, first = 220, rest = 700) { const out = []; let cur = ''; for (const s of String(text).match(/[^.!?…]+[.!?…]*\s*/g) || []) { if (cur && (cur + s).length > (out.length ? rest : first)) { out.push(cur.trim()); cur = ''; } cur += s; } if (cur.trim()) out.push(cur.trim()); return out.flatMap(c => c.match(/[\s\S]{1,1100}/g) || []); }

export function createVoice({ bus, store, log, api = null }) {
  /* Tiefe JARVIS-Stimme vom eigenen Backend. Fällt sie aus, spricht fünf Minuten lang die Gerätestimme. */
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext; let ac = null, src = null, pending = false, deepOff = 0;
  const unlock = () => { try { ac = ac || new AC(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }; if (AC && api) addEventListener('pointerdown', () => { if (store.settings().stimme !== 'geraet') unlock(); }, { passive: true });
  const deepReady = () => !!(api && AC && store.settings().stimme !== 'geraet' && Date.now() > deepOff);
  async function deep(clean, id) {
    const parts = chunks(clean), load = p => api.call('tts', 'tts', { method: 'POST', body: { text: p }, raw: true, timeout: 22000, retry: false }).then(b => ac.decodeAudioData(b));
    let next = load(parts[0]), said = 0; next.catch(() => {});
    for (let i = 0; i < parts.length; i++) {
      let buf; try { buf = await next; } catch (e) { if (id !== utter) return; deepOff = Date.now() + 3e5; api.mark('tts', 'OFFLINE', e.message + ' · Gerätestimme übernimmt'); log.warn('stimme', 'JARVIS-Stimme: ' + e.message); pending = false; if (e.code === 'STOP') return finish(id); return device(parts.slice(said).join(' '), id); }
      if (id !== utter) return; api.mark('tts', 'LIVE', 'Stimme «Charon»'); if (parts[i + 1]) { next = load(parts[i + 1]); next.catch(() => {}); }
      await new Promise(done => { const an = ac.createAnalyser(); an.fftSize = 512; const d = new Uint8Array(512); src = ac.createBufferSource(); src.buffer = buf; src.connect(an); an.connect(ac.destination);
        const t = setInterval(() => { an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; const lv = Math.sqrt(s / 512) / 34; if (lv > .06) bus.emit('voice:pulse', Math.min(.5, lv * .5)); }, 50), end = () => { clearInterval(t); clearTimeout(safe); done(); }, safe = setTimeout(end, buf.duration * 1000 + 1500); src.onended = end; src.start(); pending = false; if (!speaking) { speaking = true; bus.emit('voice:speaking', true); } });
      if (id !== utter) return; said = i + 1;
    }
    finish(id);
  }
  function finish(id) { if (id !== utter) return; touch(); utter++; pending = false; src = null; if (speaking) { speaking = false; bus.emit('voice:speaking', false); } resume(); }
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  const synth = globalThis.speechSynthesis;
  let rec = null, listening = false, speaking = false, dlg = false, quiet = 0, utter = 0, turn = 0, ready = false;
  /* Bereitschaft: Nach 25 Sekunden ohne Gespräch zählt nur noch, was mit «Jarvis» beginnt. So landet kein Gespräch im Zimmer beim Sprachmodell. Nach vier Minuten Stille schaltet das Mikrofon ab. */
  const [WACH, ENDE] = store.read('stimmzeit') || [25e3, 24e4] /* nur Tests verkürzen das */, NAME = /\b(?:j[aä]r?[vw][ie]s|jarves|jervis|tscharwis|travis|charvis)\b/i, setReady = on => { if (ready !== on) { ready = on; bus.emit('voice:bereit', on); } }, touch = () => { turn = Date.now(); quiet = 0; setReady(false); };

  let halted = false; bus.on('not-aus', on => { halted = on; if (on) { dialog(false); stopSpeaking(); if (rec) try { rec.abort ? rec.abort() : rec.stop(); } catch (e) {} } });
  /* Zweites Ohr: Aufnahme an das eigene Backend. Versteht Schweizerdeutsch und Kurmancî. Gesendet wird nur ein Satz, in dem wirklich gesprochen wurde. */
  const OHR = !!(api && AC && globalThis.MediaRecorder && navigator.mediaDevices); let strom = null;
  async function ohr() {
    if (rec) { if (!dlg) rec.stop(); return false; } stopSpeaking(); let laut = 0, t0 = Date.now(), still = 0, aus = false; const r = rec = { stop() { aus = true; }, abort() { aus = true; laut = 0; } };
    try { unlock(); strom = strom && strom.active ? strom : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { rec = null; if (dlg) dialog(false); bus.emit('voice:error', 'Mikrofon nicht freigegeben.'); return false; }
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '', mr = new MediaRecorder(strom, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : {}), teile = []; mr.ondataavailable = e => e.data.size && teile.push(e.data); const an = ac.createAnalyser(); an.fftSize = 512; const q = ac.createMediaStreamSource(strom); q.connect(an); const d = new Uint8Array(512); mr.start(250); listening = true; bus.emit('voice:listening', true);
    await new Promise(fertig => { const t = setInterval(() => { an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; const p = Math.sqrt(s / 512), jetzt = Date.now(); if (p > 5) { laut++; still = 0; bus.emit('voice:pulse', Math.min(.6, p / 40)); } else if (laut > 4) still ||= jetzt; if (aus || still && jetzt - still > 950 || jetzt - t0 > 20000 || !laut && jetzt - t0 > 7000) { clearInterval(t); fertig(); } }, 60); });
    const zu = new Promise(f => { mr.onstop = f; }); mr.stop(); await zu; q.disconnect(); listening = false; if (rec === r) rec = null; bus.emit('voice:listening', false); if (halted) return false;
    if (laut <= 4) { bus.emit('voice:still', ++quiet); if (dlg) { if (Date.now() - turn > WACH) { dialog(false); bus.emit('voice:quiet'); } else resume(); } return false; }
    try { const b = new Uint8Array(await new Blob(teile, { type: mime }).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); const x = await api.call('tts', 'tts', { method: 'POST', body: { audio: btoa(s), mime: mime || 'audio/mp4' }, timeout: 26000, retry: false }), text = String(x.text || '').trim(); if (text) { touch(); bus.emit('voice:final', text); } else resume(); } catch (e) { log.warn('stimme', 'Ohr: ' + e.message); bus.emit('voice:error', 'Mein zweites Ohr ist gerade nicht erreichbar. Ich nehme das vom Gerät.'); ohrAus = Date.now() + 3e5; resume(); } return true;
  }
  let ohrAus = 0; const zweites = () => OHR && store.settings().ohr === 'jarvis' && Date.now() > ohrAus;
  function listen() {
    if (!halted && zweites()) { ohr(); return true; }
    if (halted) { bus.emit('voice:error', 'Not-Aus ist aktiv. Gib JARVIS zuerst frei.'); return false; }
    if (!SR) { bus.emit('voice:error', 'Spracheingabe wird von diesem Browser nicht unterstützt.'); return false; }
    if (rec) { if (!dlg) rec.stop(); return false; }
    stopSpeaking();
    let heard = false; const r = rec = new SR(); r.lang = 'de-CH'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onstart = () => { listening = true; bus.emit('voice:listening', true); };
    r.onsoundstart = () => bus.emit('voice:pulse', .6);
    r.onresult = e => {
      let text = '', final = false;
      for (let i = e.resultIndex; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
      bus.emit('voice:pulse', .35);
      if (dlg && Date.now() - turn > WACH && !NAME.test(text)) { if (final) bus.emit('voice:ignoriert', true); return; }
      if (final && text.trim()) { heard = true; touch(); }
      bus.emit(final ? 'voice:final' : 'voice:interim', text.trim());
    };
    r.onerror = e => { log.warn('stimme', e.error); if (dlg && (e.error === 'no-speech' || e.error === 'aborted')) return; const denied = e.error === 'not-allowed' || e.error === 'service-not-allowed'; if (dlg) dialog(false); bus.emit('voice:error', denied ? 'Mikrofon nicht freigegeben.' : e.error === 'no-speech' ? 'Ich habe nichts gehört.' : 'Spracheingabe unterbrochen.'); };
    r.onend = () => { listening = false; if (rec === r) rec = null; bus.emit('voice:listening', false); if (dlg && !heard) { bus.emit('voice:still', ++quiet); if (Date.now() - turn > ENDE) { dialog(false); bus.emit('voice:quiet'); } else { if (Date.now() - turn > WACH) setReady(true); resume(); } } };
    try { r.start(); return true; } catch (e) { rec = null; log.warn('stimme', e.message); return false; }
  }

  /* Live-Gespräch: zuhören → antworten → wieder zuhören. Endet bei «Stopp», nach dreimal Stille oder wenn die Seite in den Hintergrund geht. */
  function dialog(on) {
    if (!on && strom) { strom.getTracks().forEach(t => t.stop()); strom = null; }
    if (on && !SR && !zweites()) { bus.emit('voice:error', 'Live-Gespräch braucht Spracheingabe. Dieser Browser unterstützt sie nicht.'); return false; }
    if (dlg === on) return dlg;
    dlg = on; touch(); bus.emit('voice:dialog', on);
    if (on) listen(); else { stopSpeaking(); if (rec) try { rec.abort ? rec.abort() : rec.stop(); } catch (e) {} }
    return dlg;
  }
  const resume = () => { if (dlg) setTimeout(() => { if (dlg && !rec && !speaking && !pending) listen(); }, 280); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && dlg) dialog(false); });

  function pickVoice() {
    const vs = synth ? synth.getVoices() : [];
    return vs.find(v => /de-CH/i.test(v.lang)) || vs.find(v => /de-DE/i.test(v.lang) && /Markus|Yannick|male|Mann/i.test(v.name)) || vs.find(v => /^de/i.test(v.lang)) || null;
  }
  function speak(text, force = false) {
    if (halted || !(synth || deepReady()) || !text || !(force || dlg || store.settings().speakReplies)) { resume(); return false; }
    stopSpeaking();
    const id = ++utter, clean = text.replace(/[*_#`]/g, '').trim(); if (!clean) { resume(); return false; }
    if (deepReady()) { unlock(); if (ac) { pending = true; deep(clean, id); return true; } }
    return device(clean, id);
  }
  function device(clean, id) {
    if (!synth) { finish(id); return false; }
    const u = new SpeechSynthesisUtterance(clean);
    const v = pickVoice(); if (v) u.voice = v; u.lang = (v && v.lang) || 'de-DE'; u.rate = 1; u.pitch = .82;
    const end = () => { clearTimeout(safety); if (id !== utter) return; touch(); utter++; speaking = false; bus.emit('voice:speaking', false); resume(); };
    const safety = setTimeout(end, 6000 + clean.length * 130);   /* manche Browser melden das Ende nicht */
    u.onstart = () => { if (id !== utter) return; speaking = true; bus.emit('voice:speaking', true); };
    u.onboundary = () => bus.emit('voice:pulse', .5);        /* echte Wortgrenzen → Präsenz pulsiert synchron */
    u.onend = u.onerror = end;
    synth.speak(u); return true;
  }
  function stopSpeaking() { if (!speaking && !pending && !(synth && synth.speaking)) return; utter++; pending = false; if (src) { try { src.stop(); } catch (e) {} src = null; } if (synth) synth.cancel(); if (speaking) { speaking = false; bus.emit('voice:speaking', false); } }
  /** Unterbrechen: JARVIS verstummt sofort und hört zu */
  function interrupt() { stopSpeaking(); if (dlg) resume(); }
  return { canListen: !!SR || OHR, ohr: OHR, halt() { halted = true; }, canSpeak: !!synth || !!(api && AC), unlock, listen, speak, stopSpeaking, interrupt, dialog, resume, listening: () => listening, speaking: () => speaking, talking: () => dlg };
}

/* Lokale Sprachbefehle für die Navigation – ohne Sprachmodell, ohne Kosten. Alles andere geht an die KI. */
import { PLACES as GEO } from '../world/geo.js';
export const PLACES = { immobilien: '#/welt/immobilien', nexora: '#/welt/nexora', agentur: '#/welt/nexora', musik: '#/welt/musik', azzyno: '#/welt/musik', zukunft: '#/welt/zukunft', zukunftslabor: '#/welt/zukunft', simulationslabor: '#/welt/zukunft', transcendence: '#/welt/kern', kern: '#/welt/kern', himmel: '#/welt/universum', weltlage: '#/welt/intelligenz', briefing: '#/welt/alltag', onlyhair: '#/onlyhair', agenten: '#/agenten', leitung: '#/agenten', fahrmodus: '#/fahren', auto: '#/fahren', verbindung: '#/verbindung', entwicklung: '#/entwicklung', kurdistan: '../?zentrale=kurdistan', zentrale: '#/', start: '#/', erde: '#/welt/erde', intelligenz: '#/welt/intelligenz', nachrichten: '#/welt/intelligenz', märkte: '#/welt/finanzen', börse: '#/welt/finanzen', gedächtnis: '#/gedaechtnis', schmiede: '#/welt/projekte', aufgaben: '#/welt/alltag', alltag: '#/welt/alltag', projekte: '#/welt/projekte', finanzen: '#/finanzen', garage: '#/welt/garage', universum: '#/welt/universum', system: '#/system', einstellungen: '#/einstellungen', welten: '#/portal' };
const ORTE = { zentrale: 'kern', start: 'kern', tag: 'tag', jarvis: 'kern', wetter: 'wetter', erde: 'erde', universum: 'universum', weltall: 'universum', weltraum: 'universum', sonnensystem: 'universum', vermögen: 'geld', geld: 'geld', arbeit: 'arbeit', orte: 'karte', welten: 'karte', räume: 'karte' };
export function parseCommand(text) {
  const t = String(text || '').toLowerCase().replace(/[.!?,]/g, ' ').trim();
  if (!t) return null;
  if (/^(zurück|geh zurück)$/.test(t)) return { type: 'back' };
  const ort = t.match(/^(?:(?:öffne|zeig(?:e)?(?: mir)?|flieg(?:e)?(?: (?:zu|zur|zum|ins|in das))?|geh(?:e)? (?:zu|zur|zum|ins|in das)|reise (?:zu|zur|zum|ins)|bring mich (?:zu|zur|zum|ins))\s+)?(?:die |den |das |meine |meinen |mein )?(\w+|\S+)$/);
  if (ort && ORTE[ort[1]]) return { type: 'ort', ort: ORTE[ort[1]] };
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
  return null;
}
