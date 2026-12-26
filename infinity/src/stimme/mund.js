/* MUND: die Stimme von JARVIS, auf dem Gerät gerechnet. Der Klang ist ein eigener Entwurf aus zwei gemischten Entwürfen, im Stimmfach von Charon, keinem Menschen nachgeahmt.
   Der Ton entsteht in Stücken von 80 Millisekunden und wird sofort weitergegeben. Keine nachträgliche Tonhöhe. Klangfarbe und Lautstärke gleicht erst voice.js an Charon an.
   Modell: Pocket TTS Deutsch von Kyutai (CC BY 4.0). Rechenkern: eigener, tools/mund/mund.c. */
const D = 1024, RATE = 24000, BILD = 1920;
/** Zerlegt Text in Wortstücke (Unigramm-Modell, Viterbi). Rein, unit-getestet. */
export function zerleger(worte) {
  const M = new Map(), B = new Map(); let lang = 1, tief = 0; worte.forEach(([w, p], i) => { if (p !== null) { M.set(w, [i, p]); lang = Math.max(lang, [...w].length); tief = Math.min(tief, p); } else { const b = /^<0x([0-9A-F]{2})>$/.exec(w); if (b) B.set(parseInt(b[1], 16), i); } });
  const enc = new TextEncoder(), fremd = tief - 10;
  return text => { const Z = [...('▁' + text.replace(/ /g, '▁'))], n = Z.length, best = new Float64Array(n + 1).fill(-Infinity), her = new Int32Array(n + 1), was = new Int32Array(n + 1); best[0] = 0;
    for (let i = 0; i < n; i++) { if (best[i] === -Infinity) continue; let s = '', eins = false; for (let k = 1; k <= lang && i + k <= n; k++) { s += Z[i + k - 1]; const e = M.get(s); if (!e) continue; if (k === 1) eins = true; const p = best[i] + e[1]; if (p > best[i + k]) { best[i + k] = p; her[i + k] = i; was[i + k] = e[0]; } } if (!eins && best[i] + fremd > best[i + 1]) { best[i + 1] = best[i] + fremd; her[i + 1] = i; was[i + 1] = -1; } }
    const aus = []; for (let i = n; i > 0; i = her[i]) { if (was[i] < 0) for (const b of [...enc.encode(Z[i - 1])].reverse()) aus.push(B.get(b)); else aus.push(was[i]); } return aus.reverse(); };
}
/** Zufall mit festem Anfang: derselbe Satz klingt immer gleich */
function zufall(text) { let a = 2166136261; for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619); const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r()); }
const atem = () => new Promise(ja => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ja(); }; c.port2.postMessage(0); });

/** Ordnet die Pausen: keine Stille am Anfang, am Ende eine natürliche Drittelsekunde. Der Klang selbst bleibt unberührt. Rein, unit-getestet. */
export function pausen(gib, { schwelle = .012, vor = 1200, ende = 7200 } = {}) {
  let begonnen = false, still = new Float32Array(0); const dazu = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  return { rein(p) { let l = -1; for (let i = p.length - 1; i >= 0; i--) if (Math.abs(p[i]) > schwelle) { l = i; break; }
      if (l < 0) { still = dazu(still, p); if (!begonnen && still.length > vor) still = still.slice(-vor); return; }
      let von = 0; if (!begonnen) { while (Math.abs(p[von]) <= schwelle) von++; const q = dazu(still, p.subarray(0, von)); still = q.slice(-vor); begonnen = true; for (let i = 0; i < still.length; i++) still[i] *= i / still.length; }
      gib(dazu(still, p.subarray(von, l + 1))); still = p.slice(l + 1); },
    schluss() { if (!begonnen) return; const a = still.slice(0, ende); const n = Math.min(480, a.length); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; if (a.length) gib(a); } };
}
/** Rechnet laufenden Ton auf die Abtastrate des Geräts um, über alle Stückgrenzen hinweg nahtlos (gefenstertes Sinc). Rein, unit-getestet. */
export function umrechner(von, nach, gib) {
  if (von === nach) return { rein: gib, schluss() {} }; const H = 16, k = Math.min(1, nach / von), schritt = von / nach, R = 512, T = new Float32Array((2 * H * R) + 2); for (let i = 0; i < T.length; i++) { const x = i / R - H, w = Math.abs(x) >= H ? 0 : .5 + .5 * Math.cos(Math.PI * x / H); T[i] = (x === 0 ? 1 : Math.sin(Math.PI * x * k) / (Math.PI * x * k)) * k * w; }
  let alt = new Float32Array(H), t = H; const rechne = (x, ende) => { const n = Math.max(0, Math.ceil((ende - t) / schritt)), y = new Float32Array(n); for (let i = 0; i < n; i++, t += schritt) { const m = Math.floor(t); let s = 0; for (let j = Math.max(0, m - H + 1); j <= m + H && j < x.length; j++) { const q = (j - t + H) * R, a = q | 0, f = q - a; s += x[j] * (T[a] + (T[a + 1] - T[a]) * f); } y[i] = s; } return y; };
  return { rein(p) { const x = new Float32Array(alt.length + p.length); x.set(alt); x.set(p, alt.length); const y = rechne(x, x.length - H), weg = Math.max(0, Math.floor(t) - H); alt = x.slice(weg); t -= weg; if (y.length) gib(y); }, schluss() { const x = new Float32Array(alt.length + H); x.set(alt); const y = rechne(x, alt.length); if (y.length) gib(y); } };
}
/** Pegel der lauten Hälfte. Sehr kurze Antworten spricht das Modell zu leise, sie werden als Ganzes auf die übliche Lautstärke gehoben. */
export function anheben(p, soll = .11, hoechst = 3) { const R = []; for (let i = 0; i + 480 <= p.length; i += 480) { let s = 0; for (let k = i; k < i + 480; k++) s += p[k] * p[k]; const r = Math.sqrt(s / 480); if (r > .004) R.push(r); } if (!R.length) return p; R.sort((a, b) => b - a); const h = R.slice(0, Math.ceil(R.length / 2)), l = Math.sqrt(h.reduce((a, b) => a + b * b, 0) / h.length); let m = 0; for (const v of p) m = Math.max(m, Math.abs(v)); const g = Math.min(hoechst, soll / l, .9 / m); if (g > 1) for (let i = 0; i < p.length; i++) p[i] *= g; return p; }

/** hole(datei, ziel(Uint8Array-Stücke)) liefert den Inhalt stückweise. So liegt nie etwas doppelt im Speicher. */
export async function mund({ json: J, hole, wasm }) {
  const seite = 65536, gross = J.teile.reduce((a, t) => a + t[1], 0), N = J.worte.length, S0 = J.stimme, zer = zerleger(J.worte), skala = new Float32Array(N), bett = new Int8Array(N * D);
  const speicher = new WebAssembly.Memory({ initial: 256, maximum: 8192 }), { instance } = await WebAssembly.instantiate(await wasm(), { env: { memory: speicher } }), C = instance.exports, basis = Math.ceil(C.__heap_base.value / 64) * 64;
  speicher.grow(Math.ceil((basis + gross + 42e6) / seite) - 256); let ab = basis; const fuelle = async (f, n, ziel) => { let p = 0; await hole(f, n, t => { if (p + t.length > n) throw new Error('Stimme: falsche Grösse'); ziel.set(t, p); p += t.length; }); if (p !== n) throw new Error('Stimme: Übertragung unvollständig'); };
  for (const [f, n, pruef] of J.teile) { await fuelle(f, n, new Uint8Array(speicher.buffer, ab, n)); if (C.pruefe(ab, n / 4) >>> 0 !== pruef) throw new Error('PRUEFSUMME ' + f); ab += n; }
  const text = new Uint8Array(N * 4 + N * D); await fuelle('mund-text.bin', text.length, text); skala.set(new Float32Array(text.buffer, 0, N)); bett.set(new Int8Array(text.buffer, N * 4));
  if (C.start(basis, ab) > speicher.buffer.byteLength) throw new Error('Stimme: zu wenig Speicher'); const EIN = new Float32Array(speicher.buffer, C.ein(), 128 * D), LAT = new Float32Array(speicher.buffer, C.lat(), 256), TON = new Float32Array(speicher.buffer, C.ton_aus(), 8 * BILD), R = new Float32Array(speicher.buffer, C.rausch(), 32);
  /* Klangfarbe einmal einlesen; sie bleibt am Anfang des Gedächtnisses stehen */
  await fuelle('mund-stimme.bin', S0 * D * 4, new Uint8Array(speicher.buffer, C.ein(), S0 * D * 4)); C.zurueck(0); C.denke(S0);
  /** Ein Satz. stueck(pcm) bekommt laufend Ton, abbruch() beendet sofort. */
  async function satz(text, stueck, abbruch, { start = 2, schritte = 4 } = {}) {
    let t = text.trim().replace(/;/g, ',').replace(/["“”„«»()[\]]/g, '').replace(/[–—]/g, ',').replace(/’/g, "'").replace(/(\p{L})-(?=\p{L})/gu, '$1 ').replace(/\s+/g, ' '); if (!t) return 0; t = t[0].toUpperCase() + t.slice(1); if (/[\p{L}\p{N}]$/u.test(t)) t += '.';
    const ids = zer(t).slice(0, 126), n = ids.length, grenze = Math.min(Math.ceil((n / 3 + 2) * 12.5), J.platz - S0 - n - 2), rnd = zufall(t), nach = t.split(' ').length <= 4 ? 5 : 3, kurz = t.length < 32, V = []; let da = 0, roh = 0, ende = -1, k = 0;
    const aus = p => { da += p.length; stueck(p); }, P = pausen(p => kurz ? V.push(p) : aus(p)), klinge = () => { C.klang(k); roh += k; P.rein(TON.slice(0, k * BILD)); k = 0; };
    ids.forEach((id, i) => { const s = skala[id], q = id * D; for (let j = 0; j < D; j++) EIN[i * D + j] = bett[q + j] * s; }); C.zurueck(S0); C.denke(n);
    for (let i = 0; i < grenze; i++) { const e = C.naechstes(i ? 0 : 1); if (ende < 0 && e > -4) ende = i; if (ende >= 0 && i >= ende + nach) break;
      for (let j = 0; j < 32; j++) R[j] = rnd() * .5477; C.fluss(schritte); LAT.set(R, k++ * 32); if (k >= (roh ? 3 : start)) { klinge(); await atem(); if (abbruch()) return da / RATE; } }
    if (k) klinge(); P.schluss(); if (kurz && V.length) { const g = new Float32Array(V.reduce((a, b) => a + b.length, 0)); let o = 0; for (const v of V) { g.set(v, o); o += v.length; } aus(anheben(g)); } return da / RATE;
  }
  return { satz, rate: RATE, zerlege: zer, speicher: () => speicher.buffer.byteLength };
}
