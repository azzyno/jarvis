/* SINN · findet Notizen und frühere Gespräche nach Bedeutung statt nach gleichen Wörtern. Alles auf dem Gerät.
   Gemessen (tests/unit/sinn.test.mjs) an 30 anders formulierten Fragen: 26 finden ihre Notiz, nach Wörtern 6. Das Modell (44 MB) lädt erst, wenn es sich lohnt, und nie im Sparmodus. */
import { naehe } from './sinn-kern.js';
const b64 = v => btoa(String.fromCharCode(...new Uint8Array(v.buffer))), von = s => Int8Array.from(atob(s), c => c.charCodeAt(0) << 24 >> 24);
export const schluessel = t => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return a.toString(36) + b.toString(36); };
/** Rein: Frage und Einträge mit ihren Vektoren → die passenden, beste zuerst. grund = Nähe zu belanglosen Sätzen */
export function waehle(q, E, { n = 4, schwelle = 0, abstand = .05, hebung = .0585 } = {}) { const L = E.filter(e => e && e.v).map(e => ({ x: e.x, s: 2 * naehe(q.v, e.v) - q.grund - e.grund })).sort((a, b) => b.s - a.s); if (L.length > 9 && L[0].s - L[L.length >> 1].s < hebung) return []; /* Alles gleich nah heisst: Die Frage hat mit den Notizen nichts zu tun */ return L.filter(x => x.s >= schwelle && x.s >= L[0].s - abstand).slice(0, n).map(x => x.x); }
export function createSinn({ store, listen, sparsam = () => false, arbeiter = () => new Worker(new URL('./sinn-arbeiter.js', import.meta.url), { type: 'module' }), ruhe = 18e4, mind = 6 }) {
  let W = null, nr = 0, bereit = false, fehler = 0, uhr = 0, lauf = null, ant = null; const warten = new Map(), V = new Map(Object.entries(store.read('sinn') || {}).map(([k, [v, g]]) => [k, { v: von(v), grund: g }]));
  const an = () => typeof Worker !== 'undefined' && fehler < 2 && !!store.settings().memoryConsent, alle = () => Object.entries(listen).flatMap(([art, f]) => f().map(x => ({ art, ...x })));
  const zu = () => { clearTimeout(uhr); if (W) W.terminate(); W = null; bereit = false; for (const f of warten.values()) f({ fehler: 'zu' }); warten.clear(); };
  function frag(art, text = '') { clearTimeout(uhr); uhr = setTimeout(zu, ruhe); if (!W) { W = arbeiter(); W.onmessage = e => { const f = warten.get(e.data.id); warten.delete(e.data.id); f && f(e.data); }; W.onerror = () => { fehler++; zu(); }; } return new Promise(ok => { const id = ++nr; warten.set(id, ok); W.postMessage({ id, art, text }); }); }
  /* Neue Einträge nachrechnen, Gelöschtes auch hier löschen */
  async function pflege() { if (lauf || !an()) return lauf; return lauf = (async () => { try { const A = alle(), da = new Set(A.map(x => schluessel(x.text))); let neu = false; for (const k of V.keys()) if (!da.has(k)) { V.delete(k); neu = true; } for (const x of A) { const k = schluessel(x.text); if (V.has(k)) continue; const r = await frag('passage', x.text); if (r.fehler) throw new Error(r.fehler); V.set(k, { v: r.v, grund: r.grund }); neu = true; } if (neu) store.write('sinn', Object.fromEntries([...V].map(([k, e]) => [k, [b64(e.v), Math.round(e.grund * 1e4) / 1e4]]))); } catch (e) { if (e.message !== 'zu') fehler++; } finally { lauf = null; } })(); }
  return {
    get bereit() { return bereit; }, zu, pflege, stand: () => ({ bereit, vektoren: V.size, fehler, laeuft: !!W }),
    /** Vor der Antwort: wartet höchstens frist. Ist das Modell noch nicht da, lädt es für die nächste Frage */
    async vorab(q, frist = 450) { ant = null; const t = String(q || '').trim(); if (!an() || t.length < 8 || t.split(/\s+/).length < 2 || alle().length < mind) return; if (!bereit) { if (sparsam() && !V.size) return; frag('da').then(r => { if (r.ok) { bereit = true; pflege(); } else if (r.fehler !== 'zu') fehler++; }); return; } const r = await Promise.race([frag('query', t), new Promise(f => setTimeout(() => f(null), frist))]); if (r && r.v) ant = { t, r }; },
    /** Einträge einer Art, die zur eben gestellten Frage gehören. null: kein Urteil, dann gilt die Wortsuche */
    treffer(q, art, L, text, n) { if (!ant || ant.t !== String(q || '').trim()) return null; const E = L.map(x => { const e = V.get(schluessel(text(x))); return e && { x, ...e }; }); return E.some(Boolean) ? waehle(ant.r, E, { n }) : null; },
  };
}
