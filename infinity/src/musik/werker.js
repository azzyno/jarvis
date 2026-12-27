/* Rechnet Musik neben der Oberfläche, damit nichts ruckelt. Kein Ton verlässt das Gerät. */
import { schreibe } from './stueck.js'; import { spiele, mischung } from './klang.js'; import { meistere, stimmkette, lautheit, spitze, tempo, wav, kopie, lin } from './dsp.js';
let ST = null, SP = null, V = null, VI = null, roh = null; const kurve = (S, n = 600) => { const w = Math.ceil(S[0].length / n), o = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = i * w; k < Math.min(S[0].length, (i + 1) * w); k += 7) m = Math.max(m, Math.abs(S[0][k]), Math.abs(S[1][k])); o[i] = m; } return o; };
const TU = {
  baue(a, m) { ST = schreibe(a); SP = spiele(ST, m); const { noten, ...r } = ST; return { stueck: { ...r, zahlNoten: noten.length } }; },
  stimme(a) { if (a.weg) { V = roh = null; return {}; } if (a.ton) roh = { x: a.ton, ab: Math.round((a.ab || 0) * 44100) }; if (!roh) return {}; const r = stimmkette(roh.x, { art: a.art, bpm: ST ? ST.bpm : 120, grund: ST ? ST.stimmung.grund : 220, leiter: ST ? ST.stimmung.leiter : undefined, korrektur: a.korrektur || 0 }); V = r.spur; VI = r.info; return { info: VI, dauer: roh.x.length / 44100 }; },
  mische(a) { if (!SP) throw new Error('Bau zuerst einen Beat'); const M = mischung(SP, a.regler, V, { ab: roh ? roh.ab : 0 }), r = meistere(M, a.ziel); return { S: r.S, bericht: r.bericht, kurve: kurve(r.S) }; },
  spuren(a) { const o = {}; for (const k in SP) o[k] = wav(kopie(SP[k]).map(c => c.map(x => x * lin(4))), 24); if (V) o.stimme = wav(V, 24); return o; },
  datei: a => ({ wav: wav(a.S, a.bit || 24) }),
  pruefe(a) { const S = a.S; return { lufs: +lautheit(S, a.sr).toFixed(1), spitze: +spitze(S).toFixed(1), tempo: tempo(S, a.sr), kurve: kurve(S) }; } };
const sammle = o => { const L = new Set(), g = x => { if (x instanceof ArrayBuffer) L.add(x); else if (ArrayBuffer.isView(x)) L.add(x.buffer); else if (x && typeof x === 'object') Object.values(x).forEach(g); }; g(o); return [...L]; };
onmessage = e => { const { id, tu, a } = e.data; try { const r = TU[tu](a || {}, k => postMessage({ id, k })); postMessage({ id, r }, sammle(r)); } catch (x) { postMessage({ id, fehler: x.message || String(x) }); } };
