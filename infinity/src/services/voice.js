/* STIMME UND GEHÖR
   Mund: die vom Boss gewählte Stimme «Der Stratege», auf dem Gerät gerechnet (src/stimme/mund.js). Immer dieselbe, ohne Kontingent, auch offline. Der Ton kommt stückweise und unverändert: keine Filter, keine verschobene Tonhöhe. Kurmancî spricht eine Stimme aus kurdischen Aufnahmen. Bis sie geladen ist oder wenn sie ausfällt: Gemini, dann die Gerätestimme.
   Ohr: hört nach einem Tipp durchgehend zu. Ob jemand spricht, entscheidet das Gerät (horcher.js, wortfuehrer.js). Drei Wege: «lokal» erkennt auf dem Gerät (ohr.js), «jarvis» über das eigene Backend bei Google, «geraet» über Apple.
   Unterbrechen: einfach dazwischenreden. Nach einem blossen «mhm» redet er weiter. */
import { wortfuehrer, nurZuhoeren, unfertig, spracheVon, wav, b64, saetze } from '../stimme/wortfuehrer.js';
import { happen } from '../stimme/aussprache.js';
import { ziffern } from '../mind/sofort.js';
import { PLACES as GEO } from '../world/geo.js';
/** Text in Stücke für die Netzstimme. Rein, unit-getestet. */
export function chunks(text, first = 220, rest = 700) { const out = []; let cur = ''; for (const s of String(text).match(/[^.!?…]+[.!?…]*\s*/g) || []) { if (cur && (cur + s).length > (out.length ? rest : first)) { out.push(cur.trim()); cur = ''; } cur += s; } if (cur.trim()) out.push(cur.trim()); return out.flatMap(c => c.match(/[\s\S]{1,1100}/g) || []); }

export function createVoice({ bus, store, log, api = null }) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext, SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition, synth = globalThis.speechSynthesis, wahl = () => store.settings().stimme || 'jarvis', OHR = !!(api && AC && globalThis.AudioWorkletNode && globalThis.Worker && navigator.mediaDevices);
  let ac = null, tor = null, an = null, src = [], halted = false, dlg = false, speaking = false, listening = false, pending = false, utter = 0, netzAus = 0, eigenAus = 0, letztes = '';
  const sitzung = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} };
  const unlock = () => { try { ac = ac || new AC(); if (ac.state !== 'running') ac.resume(); } catch (e) {} };
  /* ---------- Ausgang: nur Lautstärke und Messung, kein Klangeingriff ---------- */
  function klang() { if (tor) return; tor = ac.createGain(); an = ac.createAnalyser(); an.fftSize = 512; tor.connect(an); an.connect(ac.destination); }
  const lautstaerke = (g, t = .06) => { if (tor) tor.gain.setTargetAtTime(g, ac.currentTime, t); };
  /* ---------- Eigene Stimme ---------- */
  let w = null, nr = 0; const offen = new Map(), geladen = {}; let ladet = null;
  function arbeiter() { if (w) return w; w = new Worker(new URL('../stimme/arbeiter.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const p = offen.get(e.data.id); if (!p) return; if (e.data.k) return p.k && p.k(e.data.k); if (e.data.stueck) return p.stueck(e.data.stueck, e.data.rate); offen.delete(e.data.id); e.data.fehler ? p.no(new Error(e.data.fehler)) : p.ja(e.data); }; w.onerror = e => { for (const p of offen.values()) p.no(new Error(e.message || 'Stimme')); offen.clear(); w = null; geladen.de = geladen.ku = false; }; return w; }
  const frag = (x, k, stueck) => { const id = ++nr, P = []; const p = new Promise((ja, no) => { offen.set(id, { ja: r => { if (!stueck && P.length) { const pcm = new Float32Array(P.reduce((a, b) => a + b.length, 0)); let o = 0; for (const t of P) { pcm.set(t, o); o += t.length; } r.pcm = pcm; } ja(r); }, no, k, stueck: stueck || (t => P.push(t)) }); arbeiter().postMessage({ id, ...x }); }); p.id = id; return p; };
  /** Stimme laden (einmalig 132 MB, danach aus dem Gerätespeicher). Bricht das Gerät zweimal beim Laden ab, wird es nicht nochmals versucht. */
  function lade(s = 'de') { if (geladen[s]) return Promise.resolve(true); if (ladet && ladet.s === s) return ladet.p; const v = store.read('mund-versuch'); if (s === 'de' && v && v >= 2) { eigenAus = Infinity; return Promise.resolve(false); } if (s === 'de') store.write('mund-versuch', (v || 0) + 1); const p = frag({ was: 'laden', s }, k => bus.emit('stimme:laden', { s, k })).then(() => { if (s === 'de') store.write('mund-versuch', 0); geladen[s] = true; store.write('mund-da', { ...(store.read('mund-da') || {}), [s]: 1 }); bus.emit('stimme:laden', { s, k: 1 }); api && api.mark('tts', 'LIVE', 'eigene Stimme, auf dem Gerät'); return true; }, e => { log.warn('stimme', 'eigene Stimme: ' + e.message); if (s === 'de') store.write('mund-versuch', 0); eigenAus = Date.now() + 12e4; return false; }).finally(() => { ladet = null; }); ladet = { s, p }; return p; }
  const eigen = () => !!(AC && globalThis.Worker && globalThis.WebAssembly && wahl() === 'jarvis' && Date.now() > eigenAus);
  /** Ton, der noch entsteht: P wächst, ruf() meldet Neues. faktor = Rechenzeit je Sekunde Sprache auf diesem Gerät */
  let faktor = store.read('mund-faktor') || .8;
  function toene(text, s, neben = false) { const T = { P: [], ende: false, fehler: null, ruf: null, soll: text.length / 15, faktor: s === 'ku' ? 0 : faktor }, f = frag({ was: 'sprich', text, s, tempo: .98, neben, ziel: ac.sampleRate }, null, (pcm, rate) => { const b = ac.createBuffer(1, pcm.length, rate); b.copyToChannel(pcm, 0); T.P.push(b); T.ruf && T.ruf(); }); T.id = f.id; f.then(r => { T.ende = true; if (r.dauer > 1 && s !== 'ku') { faktor = faktor * .6 + r.ms / 1000 / r.dauer * .4; store.write('mund-faktor', +faktor.toFixed(3)); } api && api.mark('tts', 'LIVE', 'eigene Stimme, auf dem Gerät'); }, e => { T.fehler = e; }).finally(() => T.ruf && T.ruf()); return T; }
  /** Spielt einen Ton nahtlos ab, während er noch gerechnet wird. Rechnet das Gerät langsamer, als er spricht, sammelt er erst genug Vorrat. */
  function spiele(T, gilt, beginnt) { return new Promise((ja, no) => { let i = 0, naechste = 0, los = false; const da = () => T.P.reduce((a, b) => a + b.duration, 0), brauche = Math.max(.12, T.faktor > .85 ? T.soll * (1 - .85 / T.faktor) + .15 : .12), uhr = setTimeout(() => no(new Error('Stimme antwortet nicht')), 25000);
    const schritt = () => { if (!gilt()) { clearTimeout(uhr); T.ruf = null; return ja(); } if (T.fehler) { clearTimeout(uhr); return los ? schluss() : no(T.fehler); } if (!los && !T.ende && da() < brauche) return; for (; i < T.P.length; i++) { const q = ac.createBufferSource(); q.buffer = T.P[i]; q.connect(tor); naechste = Math.max(naechste, ac.currentTime + (los ? .01 : .02)); naechste = Math.ceil(naechste * ac.sampleRate - 1e-3) / ac.sampleRate; q.start(naechste); naechste += q.buffer.duration; src.push(q); if (!los) { los = true; clearTimeout(uhr); beginnt(); } } if (T.ende) schluss(); }, schluss = () => { T.ruf = null; clearTimeout(uhr); setTimeout(ja, Math.max(0, (naechste - ac.currentTime) * 1000)); }; T.ruf = schritt; schritt(); }); }
  /* Stehende Sätze sind vorgerechnet: Sie kommen ohne Verzögerung */
  const vorrat = new Map(); async function vorrechnen(L) { for (const t of L) if (!vorrat.has(t) && geladen.de) try { const T = toene(t, 'de', true); await new Promise(r => { const n = () => { if (T.ende || T.fehler) r(); }; T.ruf = n; n(); }); T.ruf = null; if (T.fehler) return; vorrat.set(t, T); } catch (e) { return; } }

  /* ---------- Sprechen: Warteschlange aus Sätzen, der nächste wird gerechnet, während der erste klingt ---------- */
  let Q = [], jetztNr = -1, unterbrochen = null;
  async function abspielen(id) {
    const holen = x => { if (x.art === 'eigen') return vorrat.get(x.t) || toene(x.t, x.s); const T = { P: [], ende: false, fehler: null, ruf: null, soll: 1, faktor: 0 }; api.call('tts', 'tts', { method: 'POST', body: { text: x.t }, raw: true, timeout: 22000, retry: false }).then(b => ac.decodeAudioData(b)).then(b => { T.P.push(b); T.ende = true; }, e => { T.fehler = e; }).finally(() => T.ruf && T.ruf()); return T; };
    const d = new Uint8Array(512), puls = setInterval(() => { if (id !== utter) return clearInterval(puls); if (!speaking) return; an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; const lv = Math.sqrt(s / 512) / 34; if (lv > .06) bus.emit('voice:pulse', Math.min(.5, lv * .5)); }, 50);
    for (let i = 0; ; i++) { while (i >= Q.length) { if (!Q.wartet || id !== utter) break; await new Promise(r => setTimeout(r, 40)); if (id !== utter) return; } if (id !== utter) return; if (i >= Q.length) break; jetztNr = i; const x = Q[i]; x.ton ||= holen(x);
      try { await spiele(x.ton, () => id === utter, () => { pending = false; if (!speaking) { speaking = true; bus.emit('voice:speaking', true); } bus.emit('voice:satz', x.t); const n = Q[i + 1]; if (n) n.ton ||= holen(n); }); }
      catch (e) { if (id !== utter) return; if (e.code === 'STOP') return fertig(id); if (x.art === 'eigen') { eigenAus = Date.now() + 6e4; log.warn('stimme', e.message); } else { netzAus = Date.now() + 3e5; api.mark('tts', 'OFFLINE', e.message + ' · Gerätestimme übernimmt'); log.warn('stimme', 'Netzstimme: ' + e.message); } pending = false; return geraet(Q.slice(i).map(y => y.t).join(' '), id); }
      if (id !== utter) return; src = []; }
    fertig(id);
  }
  function fertig(id) { if (id !== utter) return; touch(); utter++; pending = false; src = []; Q = []; jetztNr = -1; if (speaking) { speaking = false; bus.emit('voice:speaking', false); } resume(); }
  const sauber = t => String(t || '').replace(/[*_#`]/g, '').trim();
  function speak(text, force = false, { dazu = false, offen: wartet = false } = {}) {
    const t = sauber(text); if (halted || !t || !(force || dlg || store.settings().speakReplies)) { if (!dazu) resume(); return false; }
    const s = spracheVon(t); if (dazu && (speaking || pending) && Q.length) { Q.push(...teile(t, s)); Q.wartet = wartet; return true; }
    stopSpeaking(); const id = ++utter; letztes = t;
    if (eigen() || api && AC && wahl() !== 'geraet' && Date.now() > netzAus) { unlock(); if (ac) { klang(); lautstaerke(1, .01); pending = true; Q = teile(t, s); Q.wartet = wartet; if (eigen() && !geladen[s]) lade(s).then(() => { if (s === 'de') vorrechnen(FUELL); }); abspielen(id); return true; } }
    return geraet(t, id);
  }
  /** Antwort Satz für Satz, während der Server noch denkt */
  let gesagt = 0; const satz = (t, force = false) => { if (!(eigen() || api && AC && wahl() !== 'geraet' && Date.now() > netzAus)) return false; gesagt++; return speak(t, force, { dazu: true, offen: true }); };
  /** Die fertige Antwort: spricht nur noch, was fehlt. Hat sich etwas geändert, beginnt er neu. */
  function antwort(m, force = false) { const n = gesagt; gesagt = 0; if (n && m.rest !== undefined) { if (m.rest) return speak(m.rest, force, { dazu: true }); Q.wartet = false; return true; } if (n) stopSpeaking(); return speak(m.content, force, { dazu: true }); }
  /* Schon einmal geladen: warten lohnt sich, sie kommt aus dem Speicher. Sonst spricht vorerst die Netzstimme. */
  function teile(t, s) { const da = eigen() && (geladen[s] || (store.read('mund-da') || {})[s]); return da ? (s === 'ku' ? saetze(t) : happen(saetze(t))).map(t => ({ t, s, art: 'eigen' })) : chunks(t).map(t => ({ t, s, art: 'netz' })); }
  function geraet(t, id) { if (!synth) { fertig(id); return false; } const u = new SpeechSynthesisUtterance(t), vs = synth.getVoices(), v = vs.find(v => /de-CH/i.test(v.lang)) || vs.find(v => /de-DE/i.test(v.lang) && /Markus|Yannick|male|Mann/i.test(v.name)) || vs.find(v => /^de/i.test(v.lang)); if (v) u.voice = v; u.lang = (v && v.lang) || 'de-DE'; u.rate = 1; u.pitch = 1; const end = () => { clearTimeout(z); fertig(id); }, z = setTimeout(end, 6000 + t.length * 130); u.onstart = () => { if (id !== utter) return; pending = false; speaking = true; bus.emit('voice:speaking', true); }; u.onboundary = () => bus.emit('voice:pulse', .5); u.onend = u.onerror = end; synth.speak(u); return true; }
  function stopSpeaking() { gesagt = 0; if (!speaking && !pending && !(synth && synth.speaking)) return; utter++; pending = false; for (const q of src) try { q.stop(); } catch (e) {} src = []; const ids = Q.filter(x => x.ton && x.ton.id && !x.ton.ende && !vorrat.has(x.t)).map(x => x.ton.id); if (w && ids.length) w.postMessage({ was: 'stopp', ids }); Q = []; if (synth) synth.cancel(); if (speaking) { speaking = false; bus.emit('voice:speaking', false); } }
  function interrupt() { stopSpeaking(); if (dlg) resume(); }
  /** kurze Zwischenlaute, sofort und ohne Netz */
  const FUELL = ['Einen Moment, Boss, ich schaue nach.', 'Das schaue ich mir gleich an.', 'Das prüfe ich kurz für dich.', 'Ich lese das kurz für dich nach.', 'Einen Moment, ich rechne das durch.', 'Gut, ich kümmere mich darum.'];

  /* ---------- Ohr: durchgehend ---------- */
  let strom = null, hw = null, knoten = null, quelle = null, turn = 0, erk = 0, zuletztText = null, hoertAb = false; /* Nach 45 Sekunden ohne Wortwechsel hört er nur noch auf seinen Namen: Gespräche im Zimmer gehen nicht an ihn. Nach drei Minuten ist das Mikrofon aus. */
  const [WACH, PAUSE] = store.read('stimmzeit') || [45e3, 18e4], NAME = /\b(?:j[aä]r?[vw][ie]s|jarves|jervis|tscharwis|dschar[vw]is|travis|charvis|carvis)\b/i; let ready = false; const setReady = on => { if (ready !== on) { ready = on; bus.emit('voice:bereit', on); } }, touch = () => { turn = Date.now(); setReady(false); }, nichtFuerMich = t => ready && !NAME.test(t);
  const WF = wortfuehrer((was, x = {}) => {
    if (was === 'leiser') return lautstaerke(.22); if (was === 'lauter') return lautstaerke(1, .15);
    if (was === 'beginn') { beginnAm = Date.now() - (x.unterbricht ? 290 : 100); if (haltet) { clearTimeout(haltet.uhr); haltet = null; } if (x.unterbricht) { unterbrochen = { rest: Q.slice(Math.max(0, jetztNr)).map(q => q.t).join(' '), am: Date.now() }; stopSpeaking(); } else unterbrochen = null; bus.emit('voice:beginn'); return; }
    if (was === 'frueh') { const f = fruehe = { n: ++erk, p: erkenne(x.F, erk) }; /* Klingt der Satz fertig, antwortet er sofort, statt die ganze Pause abzuwarten */ f.p.then(t => { if (fruehe === f && t && t.split(/\s+/).length > 1 && !unfertig(t)) WF.jetzt(); }, () => {}); return; } if (was === 'weiter') { fruehe = null; return; } if (was === 'nichts') { zurueck(); return; }
    if (was === 'satz') { const f = fruehe; fruehe = null; annehmen(f ? f.p : erkenne(x.F)); }
  }, { frueh: () => (lokal() && ohrDa ? 7 : 13) });
  let fruehe = null, beginnAm = 0, haltet = null; const zurueck = () => { if (unterbrochen && unterbrochen.rest) { const r = unterbrochen.rest; unterbrochen = null; speak(r, true); } };
  /* ---------- Gehör auf dem Gerät: einmal laden, danach verlässt kein gesprochener Satz das iPhone ---------- */
  let ow = null, onr = 0, ohrDa = false, ohrLaedt = null, tempoOhr = 0, letzteSprache = 'de'; const owarten = new Map(), lokal = () => store.settings().ohr === 'lokal';
  const ofrag = (m, k, t) => new Promise((ja, no) => { if (!ow) { ow = new Worker(new URL('../stimme/ohr.js', import.meta.url), { type: 'module' }); ow.onmessage = e => { const p = owarten.get(e.data.id); if (!p) return; if (e.data.k) return p.k && p.k(e.data.k); owarten.delete(e.data.id); e.data.fehler ? p.no(new Error(e.data.fehler)) : p.ja(e.data); }; ow.onerror = e => { for (const p of owarten.values()) p.no(new Error(e.message || 'Gehör')); owarten.clear(); ow = null; ohrDa = false; }; } const id = ++onr; owarten.set(id, { ja, no, k }); ow.postMessage({ id, ...m }, t || []); });
  /* Bricht das iPhone beim Laden ab (zu wenig Speicher), steht der Merker noch da: Dann wird es nicht nochmals versucht. */
  /* Nach vier Minuten Ruhe gibt das Gehör seinen Speicher frei. Beim nächsten Gespräch kommt es aus dem Gerätespeicher zurück, ohne Netz. */
  let ohrRuhe = 0; const ruhe = () => { clearTimeout(ohrRuhe); ohrRuhe = setTimeout(() => { if (dlg || owarten.size) return ruhe(); if (!ow) return; ow.terminate(); ow = null; ohrDa = false; bus.emit('ohr:ruht'); }, store.read('ohr-ruhe') || 24e4); };
  function ladeOhr() { ruhe(); if (ohrDa) return Promise.resolve(true); if (ohrLaedt) return ohrLaedt; const v = store.read('ohr-versuch'); if (v && v.offen && v.n >= 2) { store.set({ ohr: 'geraet' }); store.write('ohr-versuch', null); bus.emit('voice:error', 'Mein eigenes Gehör braucht auf diesem Gerät zu viel Speicher. Es hört wieder das iPhone zu.'); return Promise.resolve(false); }
    store.write('ohr-versuch', { offen: true, n: ((v && v.offen && v.n) || 0) + 1 }); ohrLaedt = ofrag({ was: 'laden' }, k => bus.emit('ohr:laden', k)).then(() => { ohrDa = true; store.write('ohr-versuch', { offen: false, n: 0 }); store.write('ohr-da', 1); bus.emit('ohr:laden', 1); return true; }, e => { store.write('ohr-versuch', { offen: false, n: 0 }); log.warn('stimme', 'eigenes Gehör: ' + e.message); bus.emit('ohr:laden', -1); return false; }).finally(() => { ohrLaedt = null; }); return ohrLaedt; }
  async function erkenneLokal(F, nr = 0) { ruhe(); const n = F.reduce((a, f) => a + f.length, 0), x = new Float32Array(n); let o = 0; for (const f of F) { x.set(f, o); o += f.length; } const r = await ofrag({ was: 'satz', x, nr }, null, [x.buffer]); if (r.ms) tempoOhr = r.ms / Math.max(300, r.dauer); ohrQuelle = 'auf dem Gerät'; letzteSprache = r.s || letzteSprache; if (r.laut) bus.emit('voice:laut', { laut: r.laut, gemischt: !!r.gemischt, am: Date.now() }); return ziffern(String(r.text || '').trim(), r.s); }
  let ohrQuelle = ''; async function erkenne(F, nr) { if (lokal() && !ohrDa && ohrLaedt && store.read('ohr-da')) await ohrLaedt; if (lokal() && ohrDa) return erkenneLokal(F, nr); const d = await api.call('tts', 'tts', { method: 'POST', body: { audio: b64(wav(F)), mime: 'audio/wav', zuvor: letztes.slice(-160) }, timeout: 14000, retry: false }); ohrQuelle = d.quelle || ''; return String(d.text || '').trim(); }
  /** Wie schnell rechnet dieses Gerät meine Stimme? Ohne Ton. */
  async function stimmtest() { await lade('de'); const r = await frag({ was: 'sprich', text: 'Guten Abend, Boss. Ich prüfe gerade, wie schnell ich auf diesem Gerät spreche.', s: 'de' }), ms = r.ms; return { ms: Math.round(ms), sekunden: +r.dauer.toFixed(2), faktor: +(ms / 1000 / r.dauer).toFixed(2) }; }
  /** Hörtest: Die eigene Stimme spricht Sätze, das echte Gehör schreibt sie auf. So lassen sich Mund und Ohr ohne Mikrofon prüfen. */
  async function hoertest(melde) { if (lokal() && !(await ladeOhr())) return melde({ name: 'Gehör', soll: '', fehler: 'konnte nicht geladen werden' }); const P = [['Hochdeutsch', 'de', 'Fahr heute um sieben Uhr zwanzig nach Köniz.'], ['Berndeutsch', 'de', 'Säg mer, wi ds Wätter morn z Bärn wird.'], ['Kurmancî', 'ku', 'Bavê min duh çû bajêr û pirtûkek kirî.'], ['Kurmancî, zweiter Satz', 'ku', 'Ez dixwazim sibê bi trênê biçim malê.']]; for (const [name, s, soll] of P) { try { const r = await frag({ was: 'sprich', text: soll, s, tempo: 1 }), k = r.rate / 16000, x = new Float32Array(Math.floor(r.pcm.length / k)); for (let i = 0; i < x.length; i++) { const p = i * k, j = p | 0; x[i] = r.pcm[j] + ((r.pcm[j + 1] || 0) - r.pcm[j]) * (p - j); } const t0 = Date.now(), ist = await erkenne([x]); melde({ name, soll, ist, ms: Date.now() - t0, quelle: ohrQuelle }); } catch (e) { melde({ name, soll, fehler: e.message }); } } }
  let fehlOhr = 0;
  async function annehmen(p) { bus.emit('voice:versteht', true); let t; try { t = await p; fehlOhr = 0; } catch (e) { bus.emit('voice:versteht', false); log.warn('stimme', 'Ohr: ' + e.message); if (++fehlOhr >= 2) { ohrAus = Date.now() + 3e5; schliesse(); if (SR) { bus.emit('voice:error', 'Mein Gehör ist gerade überlastet. Für einige Minuten hört das iPhone zu, da geht nur Hochdeutsch.'); listen(); } else { dialog(false); bus.emit('voice:error', 'Mein Gehör ist gerade nicht erreichbar.'); } } return; }
    bus.emit('voice:versteht', false); if (!dlg) return; if (!t || unterbrochen && nurZuhoeren(t)) return zurueck(); if (nichtFuerMich(t)) return; unterbrochen = null; touch(); const s = lokal() && ohrDa ? letzteSprache : spracheVon(t); if (s === 'ku' && eigen()) lade('ku');
    /* Hat er nach einer Denkpause weitergesprochen, gehören beide Sätze zusammen */
    const vor = zuletztText, zusammen = !!(vor && beginnAm - vor.am < 2200), ganz = zusammen ? vor.t.replace(/[.…]+$/, '') + ' ' + t : t, raus = !!(zusammen && vor.raus); zuletztText = { t: ganz, am: Date.now(), raus: true }; const los = () => { haltet = null; if (dlg) bus.emit('voice:final', ganz, raus); }; if (unfertig(ganz)) { zuletztText.raus = raus; const z = zuletztText; haltet = { uhr: setTimeout(() => { z.raus = true; los(); }, 1700) }; } else los(); }
  let ohrAus = 0; const eigenesOhr = () => OHR && (store.settings().ohr === 'jarvis' || lokal() && (ohrDa || !!ohrLaedt && (!SR || !!store.read('ohr-da')))) && Date.now() > ohrAus;
  async function oeffne() {
    if (strom && strom.active && hoertAb) return true; unlock(); sitzung('play-and-record');
    try { strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch (e) { dialog(false); bus.emit('voice:error', 'Mikrofon nicht freigegeben.'); return false; }
    try { if (!hw) { hw = new Worker(new URL('../stimme/horcher.js', import.meta.url), { type: 'module' }); await new Promise((ja, no) => { const z = setTimeout(() => no(new Error('zu langsam')), 20000); hw.onmessage = e => { clearTimeout(z); e.data.bereit ? ja() : no(new Error(e.data.fehler)); }; hw.onerror = e => { clearTimeout(z); no(new Error(e.message || 'Horcher')); }; hw.postMessage('laden'); }); await ac.audioWorklet.addModule(new URL('../stimme/aufnahme.js', import.meta.url)); }
      hw.onmessage = e => { if (e.data.p == null || !dlg) return; const x = e.data.x; if (e.data.p > .5 && !speaking) { let s = 0; for (const v of x) s += v * v; bus.emit('voice:pulse', Math.min(.6, Math.sqrt(s / 512) * 5)); } WF.schritt(e.data.p, x, speaking); }; hw.postMessage('neu'); quelle = ac.createMediaStreamSource(strom); knoten = new AudioWorkletNode(ac, 'jarvis-aufnahme', { numberOfOutputs: 0 }); knoten.port.onmessage = e => { if (dlg && !halted) hw.postMessage(e.data, [e.data.buffer]); }; quelle.connect(knoten); hoertAb = true; if (ac.state !== 'running') await ac.resume(); }
    catch (e) { log.warn('stimme', 'Horcher: ' + e.message); if (hw) { hw.terminate(); hw = null; } ohrAus = Date.now() + 6e5; schliesse(); return listen(); }
    if (!dlg) return schliesse(); listening = true; bus.emit('voice:listening', true); return true;
  }
  function schliesse() { hoertAb = false; if (haltet) { clearTimeout(haltet.uhr); haltet = null; } WF.abbrechen(); fruehe = null; if (knoten) { knoten.port.onmessage = null; knoten.disconnect(); knoten = null; } if (quelle) { quelle.disconnect(); quelle = null; } if (strom) { strom.getTracks().forEach(t => t.stop()); strom = null; } sitzung('playback'); if (listening) { listening = false; bus.emit('voice:listening', false); } }
  let stillGemeldet = false; setInterval(() => { if (dlg && hoertAb && !speaking && !pending && Date.now() - turn > WACH) setReady(true); if (dlg && hoertAb && !speaking && !pending && !WF.aktiv && !stillGemeldet && !letztes && Date.now() - turn > 7000) { stillGemeldet = true; bus.emit('voice:still', 1); } if (dlg && hoertAb && !speaking && !WF.aktiv && Date.now() - turn > PAUSE * (document.body.dataset.route === 'fahren' ? 10 : 1)) { dialog(false); bus.emit('voice:quiet'); } }, 1000);

  /* ---------- Rückfall: Spracherkennung des Geräts, Satz für Satz ---------- */
  let rec = null; function listen() {
    if (halted) { bus.emit('voice:error', 'Not-Aus ist aktiv. Gib JARVIS zuerst frei.'); return false; } if (eigenesOhr()) { oeffne(); return true; } if (!SR) { bus.emit('voice:error', 'Spracheingabe wird von diesem Browser nicht unterstützt.'); return false; } if (rec) { if (!dlg) rec.stop(); return false; } stopSpeaking(); let heard = false; const r = rec = new SR(); r.lang = 'de-CH'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onstart = () => { listening = true; bus.emit('voice:listening', true); }; r.onsoundstart = () => bus.emit('voice:pulse', .6);
    r.onresult = e => { let text = '', final = false; for (let i = e.resultIndex; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; } bus.emit('voice:pulse', .35); if (final && text.trim()) { if (nichtFuerMich(text)) return; heard = true; touch(); } bus.emit(final ? 'voice:final' : 'voice:interim', text.trim()); };
    r.onerror = e => { log.warn('stimme', e.error); if (dlg && (e.error === 'no-speech' || e.error === 'aborted')) return; const denied = e.error === 'not-allowed' || e.error === 'service-not-allowed'; if (dlg) dialog(false); bus.emit('voice:error', denied ? 'Mikrofon nicht freigegeben.' : e.error === 'no-speech' ? 'Ich habe nichts gehört.' : 'Spracheingabe unterbrochen.'); };
    r.onend = () => { listening = false; if (rec === r) rec = null; bus.emit('voice:listening', false); if (dlg && !heard) { bus.emit('voice:still', 1); if (Date.now() - turn > PAUSE) { dialog(false); bus.emit('voice:quiet'); } else { if (Date.now() - turn > WACH) setReady(true); resume(); } } }; try { r.start(); return true; } catch (e) { rec = null; log.warn('stimme', e.message); return false; }
  }
  const resume = () => { if (dlg && !hoertAb) setTimeout(() => { if (dlg && !rec && !speaking && !pending && !hoertAb) listen(); }, 280); };
  function dialog(on) {
    if (on && !SR && !eigenesOhr()) { bus.emit('voice:error', 'Live-Gespräch braucht Spracheingabe. Dieser Browser unterstützt sie nicht.'); return false; } if (dlg === on) return dlg; dlg = on; touch(); zuletztText = null; letztes = ''; stillGemeldet = false; bus.emit('voice:dialog', on);
    if (on) { if (lokal() && !ohrDa) ladeOhr().then(ok => { if (ok && dlg && !hoertAb) { if (rec) { const r = rec; rec = null; r.onend = r.onresult = r.onerror = null; try { r.abort(); } catch (e) {} } setTimeout(() => dlg && listen(), 200); } }); if (eigen()) lade('de').then(ok => ok && vorrechnen(FUELL)); listen(); } else { setReady(false); stopSpeaking(); schliesse(); if (rec) try { rec.abort ? rec.abort() : rec.stop(); } catch (e) {} } return dlg;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && dlg) dialog(false); }); bus.on('not-aus', on => { halted = on; if (on) { dialog(false); stopSpeaking(); } });
  bus.on('ai:neu', () => { gesagt = 0; });
  return { satz, antwort, ladeOhr, dialogAn: () => dlg, ohrBereit: () => ohrDa, ohrGeladen: () => !!store.read('ohr-da'), tempoOhr: () => tempoOhr, ohrFrage: () => OHR && !store.settings().ohr, canListen: !!SR || OHR, ohr: OHR, hoertest, stimmtest, eigenDa: s => !!(store.read('mund-da') || {})[s || 'de'], lade, FUELL, halt() { halted = true; }, canSpeak: !!synth || !!AC, unlock, listen, speak, stopSpeaking, interrupt, dialog, resume, listening: () => listening, speaking: () => speaking || pending, talking: () => dlg };
}

/* Lokale Sprachbefehle für die Navigation: ohne Sprachmodell, auch offline. */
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
