/* TIEFE · aus einem echten Foto Entfernungen schätzen und eine zweite Schicht dahinter bauen. Rechnet auf dem Gerät, das Foto verlässt es nicht.
   Modell: Depth Anything V2 Small, Apache 2.0. Es schätzt nur, was näher und was weiter ist, keine Meter. */
import * as ort from '../../vendor/ort/ort.wasm.min.mjs';
import { schichten } from './schichten.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('../../vendor/ort/', import.meta.url).href;
let s = null; const laden = () => s ||= ort.InferenceSession.create(new URL('../../assets/tiefe/tiefe.onnx', import.meta.url).href, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
const pixel = (b, w, h) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
let kette = Promise.resolve();
onmessage = e => { const { nr, bild, kurz = 392 } = e.data; kette = kette.then(async () => { try {
  const t0 = performance.now(), f = kurz / Math.min(bild.width, bild.height), W = Math.max(14, Math.round(bild.width * f / 14) * 14), H = Math.max(14, Math.round(bild.height * f / 14) * 14), P = pixel(bild, W, H), n = W * H, X = new Float32Array(n * 3); for (let i = 0; i < n; i++) { X[i] = (P[i * 4] / 255 - .485) / .229; X[n + i] = (P[i * 4 + 1] / 255 - .456) / .224; X[2 * n + i] = (P[i * 4 + 2] / 255 - .406) / .225; }
  const S = await laden(), r = await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', X, [1, 3, H, W]) }), o = r[S.outputNames[0]], h = o.dims[1], w = o.dims[2], t1 = performance.now(), L = schichten(o.data, w, h, w === W && h === H ? P : pixel(bild, w, h)); bild.close();
  postMessage({ nr, w, h, ...L, ms: Math.round(t1 - t0), ms2: Math.round(performance.now() - t1) }, [L.tiefe.buffer, L.farbe.buffer, L.hinten.buffer]);
} catch (x) { postMessage({ nr, fehler: String(x && x.message || x) }); } }); };
