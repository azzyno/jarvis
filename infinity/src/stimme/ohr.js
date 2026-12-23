/* OHR: erkennt gesprochene Sätze auf dem Gerät. Kein Ton verlässt es. Einmalig 330 MB, danach aus dem Gerätespeicher. */
import * as ort from '../../vendor/ort/ort.wasm.min.mjs';
import { wortmodell, deute } from './entziffern.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('../../vendor/ort/', import.meta.url).href;
const O = f => new URL('../../assets/stimme/' + f, import.meta.url).href; let S = null, z = null, M = null;
const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
async function lade(melde) {
  if (S) return; const d = await (await fetch(O('ohr-zeichen.json'))).json(), ganz = d.teile.reduce((a, t) => a + t[1], 0), alles = new Uint8Array(ganz), c = await caches.open('jarvis-ohr-1').catch(() => null); let pos = 0, da = 0, zu = 0;
  for (const [f, n, sha] of d.teile) { const u = O(f) + '?' + sha.slice(0, 8); let r = c && await c.match(u), neu = !r; if (r && +r.headers.get('content-length') && +r.headers.get('content-length') !== n) { await c.delete(u); r = null; neu = true; }
    if (!r) { r = await fetch(u); if (!r.ok) throw new Error('Gehör ' + r.status); } const L = r.body.getReader(); let p = pos; for (;;) { const { done, value } = await L.read(); if (done) break; if (p + value.length > pos + n) throw new Error('Gehör: falsche Grösse'); alles.set(value, p); p += value.length; da += value.length; if (da - zu > 2e6) { zu = da; melde(da / ganz); } }
    if (p !== pos + n) throw new Error('Gehör: Übertragung unvollständig'); if (neu) { const teil = alles.subarray(pos, pos + n); if (await hex(teil) !== sha) throw new Error('Gehör: Prüfsumme falsch'); if (c) await c.put(u, new Response(teil, { headers: { 'content-length': String(n) } })).catch(() => {}); } pos += n; }
  const [ku, de] = await Promise.all(['wort-ku.txt', 'wort-de.txt'].map(async f => (await fetch(O(f))).text())); M = { de: wortmodell(de), ku: wortmodell(ku) }; z = ['', ...Object.keys(d.z)];
  S = await ort.InferenceSession.create(alles, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableMemPattern: false }); }
async function hoere(x) { const n = x.length, y = new Float32Array(n + 8000); let m = 0, v = 0; y.set(x, 3200); for (const a of y) m += a; m /= y.length; for (const a of y) v += (a - m) ** 2; v = Math.sqrt(v / y.length) + 1e-5; for (let i = 0; i < y.length; i++) y[i] = (y[i] - m) / v; const r = await S.run({ x: new ort.Tensor('float32', y, [1, y.length]) }); return deute(r.logits.data, z, M); }
let kette = Promise.resolve(), gilt = 0;
onmessage = e => { const { id, was, x, nr } = e.data; if (nr) gilt = Math.max(gilt, nr); kette = kette.then(async () => { try { if (was === 'laden') { await lade(k => postMessage({ id, k })); return postMessage({ id, ok: true }); } if (nr && nr < gilt && was === 'zwischen') return postMessage({ id, ok: true, text: null }); const t0 = performance.now(); if (!S) await lade(() => {}); const r = await hoere(x); postMessage({ id, ok: true, ...r, ms: performance.now() - t0, dauer: x.length / 16 }); } catch (f) { postMessage({ id, fehler: String(f && f.message || f) }); } }); };
