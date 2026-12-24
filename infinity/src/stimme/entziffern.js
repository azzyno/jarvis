/* ENTZIFFERN: aus Lautwahrscheinlichkeiten werden Wörter. Strahlsuche mit einem kleinen Wortmodell je Sprache; welche Sprache besser passt, gewinnt.
   So merkt JARVIS Satz für Satz, ob Deutsch oder Kurmancî gesprochen wird. Rein und ohne Browser, unit-getestet. */
/** eigene: Namen und Orte aus seinem Leben, die in keiner Wortliste stehen */
export function wortmodell(txt, eigene = []) { const [a, b = ''] = txt.split('\n\n'), W = new Map(), C = []; let N = 0; a.split('\n').forEach((z, i) => { const k = z.lastIndexOf(' '); W.set(z.slice(0, k), i); C.push(+z.slice(k + 1)); N += C[i]; }); const V = new Map(), S = new Map(); for (const z of b.split('\n')) { if (!z) continue; const [x, ...P] = z.split(' '); const m = new Map(); let s = 0; for (const p of P) { const [y, c] = p.split(':'); m.set(+y, +c); s += +c; } V.set(+x, m); S.set(+x, s); }
  const ANF = W.size; eigene.forEach(w => { if (!W.has(w)) { const i = Math.max(C.length, ANF + 1); W.set(w, i); C[i] = N * 1e-3; } });
  /* Vorausschau: Jeder Wortanfang kennt sein häufigstes Wort. So kostet ein unmögliches Wort sofort, nicht erst an seinem Ende. */
  const an = new Map(); for (const [w, i] of W) for (let k = 1; k <= w.length; k++) { const a = w.slice(0, k); if ((an.get(a) || 0) < C[i]) an.set(a, C[i]); }
  const fremd = n => -7 - 1.5 * n; return { ANFANG: ANF, woerter: () => [...W.keys()], id: w => W.get(w), vorschau: w => { const c = an.get(w); return c ? Math.max(Math.log(.45 * c / N), fremd(w.length)) : fremd(w.length); }, p(vor, w) { const i = W.get(w); if (i == null) return fremd(w.length); const u = (C[i] + .5) / N, m = V.get(vor), g = m && m.get(i); return Math.log(.55 * (g ? Math.max(0, g - .6) / Math.max(S.get(vor), 12) : 0) + .45 * u); } }; }
export const EIGENE = { de: 'köniz münsingen shoppyland schönbühl bläuacker onlyhair nexora jarvis gurten niesen bümpliz ostermundigen belp zollikofen ittigen wabern lyss burgdorf spiez worb kehrsatz bärn aare zytglogge'.split(' '), ku: 'jarvis bern onlyhair nexora xwîn serîno zurich thun köniz'.split(' ') };
const A = .6, B0 = 1;
const add = (a, b) => (a === -Infinity ? b : b === -Infinity ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));
/** L: Logits [T × C] flach, z: Zeichen je Spalte (Spalte 0 = leer). Zurück: { text, wert } */
export function suche(L, z, M, { breite = 24, alpha = A, beta = B0, kante = 9 } = {}) {
  const C = z.length, T = L.length / C; let B = [{ k: '', w: '', v: M.ANFANG, t: '', b: 0, n: -Infinity, s: 0, e: '' }]; const lp = new Float32Array(C);
  for (let i = 0; i < T; i++) { let m = -Infinity, sum = 0; const o = i * C; for (let c = 0; c < C; c++) if (L[o + c] > m) m = L[o + c]; for (let c = 0; c < C; c++) sum += Math.exp(L[o + c] - m); const ln = Math.log(sum) + m; for (let c = 0; c < C; c++) lp[c] = L[o + c] - ln;
    const neu = new Map(), hol = (k, f) => { let x = neu.get(k); if (!x) neu.set(k, x = { ...f(), k, b: -Infinity, n: -Infinity }); return x; };
    for (const h of B) { const ges = add(h.b, h.n); { const x = hol(h.k, () => h); x.b = add(x.b, ges + lp[0]); if (h.e) x.n = add(x.n, h.n + lp[z.indexOf(h.e)]); }
      for (let c = 1; c < C; c++) { if (lp[c] < -kante) continue; const ch = z[c], basis = ch === h.e ? h.b : ges; if (basis === -Infinity) continue; if (ch === ' ' && (h.e === ' ' || !h.k)) continue;
        const x = hol(h.k + ch, () => { if (ch === ' ') return { w: '', v: M.id(h.w) ?? -1, t: h.t + h.w + ' ', s: h.s - (h.st || 0) + alpha * M.p(h.v, h.w) + beta, e: ch, st: 0 }; const w = h.w + ch, st = alpha * M.vorschau(w); return { w, v: h.v, t: h.t, s: h.s - (h.st || 0) + st, e: ch, st }; }); x.n = add(x.n, basis + lp[c]); }
      /* Der Boss spricht, das Modell trennt manchmal nicht: Wortgrenze ohne gehörte Pause erlauben */
      if (h.w && M.id(h.w) != null && lp[0] < -.005) for (let c = 1; c < C; c++) { if (lp[c] < -3 || z[c] === ' ' || z[c] === "'") continue; const ch = z[c], k = h.k + ' ' + ch, x = hol(k, () => ({ w: ch, v: M.id(h.w), t: h.t + h.w + ' ', s: h.s - (h.st || 0) + alpha * M.p(h.v, h.w) + beta - 2.4 + alpha * M.vorschau(ch), e: ch, st: alpha * M.vorschau(ch) })); x.n = add(x.n, (ch === h.e ? h.b : ges) + lp[c]); } }
    B = [...neu.values()].sort((a, b) => add(b.b, b.n) + b.s - add(a.b, a.n) - a.s).slice(0, breite); }
  let best = null; for (const h of B) { const s = add(h.b, h.n) + h.s - (h.st || 0) + (h.w ? alpha * M.p(h.v, h.w) + beta : 0); if (!best || s > best.wert) best = { text: (h.t + h.w).trim(), wert: s }; } return best;
}
/** Beide Sprachen versuchen. Welche es ist, entscheiden die gemeinsamen Laute; hat die Siegerin eine eigene Ausgabeschicht (eigen: { ku: Logits }), wird damit fertig entziffert.
   { text, s, sicher } – sicher: Abstand je Zeichen */
export function deute(L, z, modelle, eigen = {}) { const R = Object.entries(modelle).map(([s, M]) => ({ s, ...suche(L, z, M) })).sort((a, b) => b.wert - a.wert), n = Math.max(6, R[0].text.length), s = R[0].s, text = eigen[s] ? suche(eigen[s], z, modelle[s]).text : R[0].text; return { text, s, sicher: R[1] ? (R[0].wert - R[1].wert) / n : 1, andere: R[1] && R[1].text }; }
