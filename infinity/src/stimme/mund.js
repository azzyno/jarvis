/* MUND: die Stimme von JARVIS, auf dem Gerät gerechnet. Der Klang ist ein eigener Entwurf («Der Stratege»), keinem Menschen nachgeahmt.
   Der Ton entsteht in Stücken von 80 Millisekunden und wird sofort weitergegeben. Keine nachträgliche Tonhöhe, keine Filter.
   Modell: Pocket TTS Deutsch von Kyutai (CC BY 4.0), zugeschnitten mit tools/mund_packen.py. */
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

export async function mund({ ort, hole, json }) {
  const J = json, opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; const ses = async f => ort.InferenceSession.create(await hole(f), opt);
  const kopf = await ses('mund-kopf.onnx'), fluss = await ses('mund-fluss.onnx'), ton = await ses('mund-ton.onnx'), tb = await hole('mund-text.bin'), N = J.worte.length, skala = new Float32Array(tb, 0, N), bett = new Int8Array(tb, N * 4), zer = zerleger(J.worte);
  const F = (d, s) => new ort.Tensor('float32', d, s), leerF = F(new Float32Array(0), [1, 0, 32]), leerT = F(new Float32Array(0), [1, 0, D]);
  const anfang = L => { const z = {}; for (const [n, , art, form] of L) { const g = form.reduce((a, b) => a * b, 1); z[n] = art === 'int64' ? new ort.Tensor('int64', new BigInt64Array(g), form) : F(new Float32Array(g), form); } return z; };
  const weiter = (z, r, L) => { for (const [n, o] of L) if (r[o]) z[n] = r[o]; };
  /* Das Gedächtnis: je Lage Schlüssel und Werte, wächst mit dem Satz. Das Modell bekommt nur, was schon gesagt ist. */
  const G = 1024, L = J.lagen, S0 = J.stimme, platz = J.T * G, K = Array.from({ length: L * 2 }, () => new Float32Array(platz)), namen = Array.from({ length: L * 2 }, (_, i) => (i % 2 ? 'v' : 'k') + (i >> 1)); let pos = 0;
  async function denke(seq, txt) { const f = { sequence: seq, text_embeddings: txt, pos: new ort.Tensor('int64', new BigInt64Array([BigInt(pos)]), [1]) }; namen.forEach((n, i) => { f[n] = F(K[i].subarray(0, pos * G), [1, pos, 16, 64]); }); const r = await kopf.run(f); namen.forEach((n, i) => K[i].set(r['n' + n].data, pos * G)); pos += seq.dims[1] + txt.dims[1]; return r; }
  /* Klangfarbe einmal einlesen; sie bleibt am Anfang des Gedächtnisses stehen */
  await denke(leerF, F(new Float32Array(await hole('mund-stimme.bin')), [1, S0, D]));
  /** Ein Satz. stueck(pcm) bekommt laufend Ton, abbruch() beendet sofort. */
  async function satz(text, stueck, abbruch, { start = 2, schritte: SC = 4 } = {}) {
    let t = text.trim().replace(/;/g, ',').replace(/["“”„«»()[\]]/g, '').replace(/[–—]/g, ',').replace(/’/g, "'").replace(/(\p{L})-(?=\p{L})/gu, '$1 ').replace(/\s+/g, ' '); if (!t) return 0; t = t[0].toUpperCase() + t.slice(1); if (/[\p{L}\p{N}]$/u.test(t)) t += '.';
    const ids = zer(t), n = ids.length, grenze = Math.min(Math.ceil((n / 3 + 2) * 12.5), J.T - S0 - n - 2), rnd = zufall(t), e = new Float32Array(n * D);
    ids.forEach((id, i) => { const s = skala[id], q = id * D; for (let k = 0; k < D; k++) e[i * D + k] = bett[q + k] * s; });
    pos = S0; await denke(leerF, F(e, [1, n, D]));
    const zt = anfang(J.ton); let x = new Float32Array(32).fill(NaN), ende = -1, puffer = [], da = 0, roh = 0; const nach = t.split(' ').length <= 4 ? 5 : 3, kurz = t.length < 32, V = [], P = pausen(p => kurz ? V.push(p) : aus(p)), aus = p => { da += p.length; stueck(p); };
    const klinge = async () => { const k = puffer.length, l = new Float32Array(k * 32); puffer.forEach((p, i) => l.set(p, i * 32)); puffer = []; const r = await ton.run({ latent: F(l, [1, k, 32]), ...zt }); weiter(zt, r, J.ton); const a = r[ton.outputNames[0]].data; roh += a.length; P.rein(new Float32Array(a)); };
    for (let i = 0; i < grenze; i++) {
      const r = await denke(F(x, [1, 1, 32]), leerT); if (ende < 0 && r.eos_logit.data[0] > -4) ende = i; if (ende >= 0 && i >= ende + nach) break;
      const y = new Float32Array(32); for (let k = 0; k < 32; k++) y[k] = rnd() * .5477; const c = r.conditioning;
      for (let j = 0; j < SC; j++) { const v = (await fluss.run({ c, s: F(new Float32Array([j / SC]), [1, 1]), t: F(new Float32Array([(j + 1) / SC]), [1, 1]), x: F(y, [1, 32]) }))[fluss.outputNames[0]].data; for (let k = 0; k < 32; k++) y[k] += v[k] / SC; }
      x = y; puffer.push(y); if (puffer.length >= (roh ? 3 : start)) { await klinge(); await atem(); if (abbruch()) return da / RATE; }
    }
    if (puffer.length) await klinge(); P.schluss(); if (kurz && V.length) { const g = new Float32Array(V.reduce((a, b) => a + b.length, 0)); let o = 0; for (const v of V) { g.set(v, o); o += v.length; } aus(anheben(g)); } return da / RATE;
  }
  return { satz, rate: RATE, zerlege: zer, async frei() { for (const s of [kopf, fluss, ton]) await s.release(); } };
}
