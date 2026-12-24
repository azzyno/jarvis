/* Kachelbares Volumenrauschen für Wolken */
import * as THREE from '../../vendor/three.module.min.js';
import { rng } from './glsl.js';
let vol = null; 
export function volume(n = 64) { if (vol) return vol; const d = new Uint8Array(n * n * n), mk = (f, s) => { const r = rng(s), a = new Float32Array(f * f * f).map(() => r()); return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, S = t => t * t * (3 - 2 * t), A = (p, q, r2) => a[((i + p) % f) + ((j + q) % f) * f + ((k + r2) % f) * f * f], L = (m, o, t) => m + (o - m) * t, uu = S(u), vv = S(v), ww = S(w); return L(L(L(A(0, 0, 0), A(1, 0, 0), uu), L(A(0, 1, 0), A(1, 1, 0), uu), vv), L(L(A(0, 0, 1), A(1, 0, 1), uu), L(A(0, 1, 1), A(1, 1, 1), uu), vv), ww); }; }, o = [mk(4, 1), mk(8, 2), mk(16, 3)];
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = [x / n, y / n, z / n]; d[i++] = 255 * Math.min(1, o[0](...p) * .56 + o[1](...p) * .28 + o[2](...p) * .16); }
  vol = new THREE.Data3DTexture(d, n, n, n); vol.format = THREE.RedFormat; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true; return vol; }

