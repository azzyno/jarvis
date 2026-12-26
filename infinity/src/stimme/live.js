/* LIVE: Charon in Echtzeit (Gemini Live). Zwei Aufgaben:
   mund:      spricht fertige Texte wortgetreu, Ton kommt nach etwa einer halben Sekunde. Dafür geht nur Text hinaus.
   gespraech: hört zu und antwortet selbst, nur mit ausdrücklicher Zustimmung des Boss. Fragen mit Daten und Aufträge holt es über das Werkzeug «jarvis», also über denselben Weg wie jede getippte Frage.
   Der Schlüssel liegt auf dem Server; hier kommt nur ein Ausweis für eine einzige Sitzung an. */
export const TON = 24000;
export const b64ab = s => { const b = atob(s), n = b.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) { let v = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; if (v > 32767) v -= 65536; x[i] = v / 32768; } return x; };
export const b64auf = F => { let s = ''; for (const f of F) for (let i = 0; i < f.length; i++) { const v = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767))); s += String.fromCharCode(v & 255, v >> 8 & 255); } return btoa(s); };
/** Fehlt am Ende etwas? Schneller als 26 Zeichen je Sekunde spricht niemand. Rein, unit-getestet. */
export const abgeschnitten = (text, sekunden) => text.length > 11 && text.length / Math.max(.01, sekunden) > 26;
/** Stimmt die Mitschrift mit dem Text überein? Zahlen zählen nicht, sie werden verschieden geschrieben. ganz=false: nur der Anfang. Rein, unit-getestet. */
const nur = t => String(t).toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}]+/gu, '');
export function wortgetreu(text, mit, ganz = true) { const a = nur(text), b = nur(mit); if (!ganz) { const n = Math.min(12, a.length, b.length); return n < Math.min(6, a.length) ? null : a.slice(0, n) === b.slice(0, n); } if (!b) return null; if (a === b) return true; const W = t => String(t).toLowerCase().replace(/ß/g, 'ss').match(/\p{L}+/gu) || [], A = W(text), B = new Set(W(mit)); return A.filter(w => B.has(w)).length >= A.length * .6 && b.length < a.length * 1.6 + 12 + 24 * (String(text).match(/\d+/g) || []).length; }
/** Lässt nur Sprache hinaus: kurzer Vorlauf, damit kein Anlaut fehlt, danach etwas Ruhe, damit das Satzende erkannt wird. Während JARVIS spricht, braucht es mehr Gewissheit (Echo). Rein, unit-getestet. */
export function schleuse({ vor = 12, nach = 34 } = {}) { let ring = [], auf = false, still = 0, folge = 0;
  return { auf: () => auf, neu() { ring = []; auf = false; still = folge = 0; }, schritt(p, x, spricht) { const laut = p > (spricht ? .82 : .5); folge = laut ? folge + 1 : 0;
    if (!auf) { ring.push(x); if (ring.length > vor) ring.shift(); if (folge >= (spricht ? 7 : 3)) { auf = true; still = 0; const r = ring; ring = []; return { raus: r, beginn: true }; } return null; }
    still = p > .35 ? 0 : still + 1; if (still > nach) { auf = false; still = folge = 0; return { raus: [x], ende: true }; } return { raus: [x] }; } }; }

export function createLive({ api, log, WS = globalThis.WebSocket, kontext = () => ({}) }) {
  /** Eine Leitung: Ausweis holen, verbinden, einrichten */
  async function leitung(art, empfang, zu) {
    const a = await api.call('live', 'tts', { method: 'POST', body: { live: 1, art, ...(art === 'gespraech' ? kontext() : {}) }, timeout: 9000, retry: false }); if (!a || !a.ausweis || !/^wss:\/\/generativelanguage\.googleapis\.com\//.test(a.url || '')) throw new Error('kein Ausweis');
    return new Promise((ja, no) => { const s = new WS(a.url + '?access_token=' + encodeURIComponent(a.ausweis)); let da = false, tot = false; const ende = m => { if (tot) return; tot = true; clearTimeout(z); da ? zu(m) : no(new Error(m || 'Leitung zu')); }, z = setTimeout(() => { try { s.close(); } catch (e) {} ende('Leitung zu langsam'); }, 9000), L = { sende: o => { if (!tot && s.readyState === 1) { s.send(JSON.stringify(o)); return true; } return false; }, zu() { tot = true; clearTimeout(z); try { s.close(); } catch (e) {} }, lebt: () => !tot && s.readyState === 1, seit: 0 };
      s.onopen = () => s.send(JSON.stringify({ setup: a.setup })); s.onerror = () => ende('Verbindungsfehler'); s.onclose = e => ende(e && e.reason || 'geschlossen');
      s.onmessage = async e => { let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text()); } catch (x) { return; } if (m.setupComplete) { da = true; clearTimeout(z); L.seit = Date.now(); return ja(L); } if (!tot) empfang(m, L); }; s.binaryType = 'blob'; });
  }
  const teileVon = c => ((c.modelTurn || {}).parts || []).filter(p => p.inlineData && /^audio\//.test(p.inlineData.mimeType || 'audio/')).map(p => b64ab(p.inlineData.data));

  /* ---------- Mund ---------- */
  let M = null, Moeffnet = null, schlange = [], laeuft = null, ruhe = 0, verwerfen = false;
  const naechster = () => { if (laeuft || !schlange.length) return; if (!M || !M.lebt() || Date.now() - M.seit > 48e4) { if (M) { M.zu(); M = null; } oeffneMund().then(naechster, e => { const S = schlange; schlange = []; S.forEach(x => x.fehler(e)); }); return; }
    laeuft = schlange.shift(); laeuft.sek = 0; laeuft.mit = ''; laeuft.halt = []; laeuft.uhr = setTimeout(() => { const x = laeuft; laeuft = null; M && M.zu(); M = null; x && x.fehler(new Error('Charon antwortet nicht')); naechster(); }, 7000); M.sende({ clientContent: { turns: [{ role: 'user', parts: [{ text: 'ZEILE: ' + laeuft.text }] }], turnComplete: true } }); };
  function oeffneMund() { if (M && M.lebt()) return Promise.resolve(M); if (Moeffnet) return Moeffnet; return Moeffnet = leitung('mund', (m, L) => { const c = m.serverContent; if (m.goAway && !laeuft) { L.zu(); M = null; } if (c && verwerfen) { if (c.interrupted || c.generationComplete || c.turnComplete) verwerfen = false; return; } if (!c || !laeuft) return; if (c.interrupted && !laeuft.sek && !c.generationComplete) return; /* gilt noch dem vorigen Satz */
      const J = laeuft; if (c.outputTranscription && c.outputTranscription.text) J.mit += c.outputTranscription.text; const T = teileVon(c); if (T.length) clearTimeout(J.uhr);
      /* Zurückhalten, bis feststeht, dass er die Zeile spricht und nichts Eigenes: kurze Sätze ganz (sie sind nach einer guten halben Sekunde fertig), lange am Anfang */
      for (const x of T) { J.sek += x.length / TON; J.halt ? J.halt.push(x) : J.ton(x); } if (J.halt && J.text.length > 90 && wortgetreu(J.text, J.mit, false)) { J.halt.forEach(x => J.ton(x)); J.halt = null; }
      if (c.generationComplete || c.turnComplete && J.sek) { laeuft = null; const schlecht = !J.sek || J.halt && (wortgetreu(J.text, J.mit) === false || abgeschnitten(J.text, J.sek)); if (schlecht && !J.zweit) { J.zweit = true; schlange.unshift(J); } else if (schlecht) J.fehler(new Error('Charon spricht nicht wortgetreu')); else { if (J.halt) J.halt.forEach(x => J.ton(x)); J.halt = null; J.ende(); } naechster(); } }, m => { M = null; const x = laeuft; laeuft = null; if (x) { clearTimeout(x.uhr); x.sek && !x.halt ? x.ende() : x.fehler(new Error(m)); } naechster(); }).then(L => { M = L; verwerfen = false; schlafen(); return L; }).finally(() => { Moeffnet = null; }); }
  /* Ohne Arbeit schliesst sich die Leitung nach zwei Minuten */
  function schlafen() { clearTimeout(ruhe); ruhe = setTimeout(() => { if (laeuft || schlange.length) return schlafen(); if (M) M.zu(); M = null; }, 12e4); }
  /** x: { text, ton(Float32Array), ende(), fehler(e) } */
  function sprich(x) { schlafen(); schlange.push(x); naechster(); return () => { const i = schlange.indexOf(x); if (i >= 0) schlange.splice(i, 1); else if (laeuft === x) { clearTimeout(x.uhr); laeuft = null; verwerfen = true; naechster(); } }; }

  /* ---------- Gespräch ---------- */
  /** h: { ton(x), fertig(), unterbrochen(), gehoert(t), gesagt(t), runde(), werkzeug({id,auftrag}), weg(id), zu(grund) } */
  async function gespraech(h) {
    const L = await leitung('gespraech', m => { if (m.toolCall) for (const f of m.toolCall.functionCalls || []) h.werkzeug({ id: f.id, name: f.name, auftrag: String((f.args || {}).auftrag || '').trim() }); if (m.toolCallCancellation) (m.toolCallCancellation.ids || []).forEach(h.weg); if (m.goAway) h.zu('erneuern'); const c = m.serverContent; if (!c) return;
      if (c.interrupted) h.unterbrochen(); if (c.inputTranscription && c.inputTranscription.text) h.gehoert(c.inputTranscription.text); for (const x of teileVon(c)) h.ton(x); if (c.outputTranscription && c.outputTranscription.text) h.gesagt(c.outputTranscription.text); if (c.generationComplete) h.fertig(); if (c.turnComplete) h.runde(); }, g => h.zu(g));
    return { ton: F => L.sende({ realtimeInput: { audio: { data: b64auf(F), mimeType: 'audio/pcm;rate=16000' } } }), pause: () => L.sende({ realtimeInput: { audioStreamEnd: true } }), ergebnis: (id, name, text) => L.sende({ toolResponse: { functionResponses: [{ id, name, response: { ergebnis: text } }] } }), zu: () => L.zu(), lebt: () => L.lebt() };
  }
  return { sprich, gespraech, bereit: () => oeffneMund().catch(e => { log.info('live', e.message); }), schliesse() { clearTimeout(ruhe); schlange = []; if (laeuft) clearTimeout(laeuft.uhr); laeuft = null; if (M) M.zu(); M = null; } };
}
