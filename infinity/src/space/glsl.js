/* Gemeinsame Shader-Bausteine des Raums */
export const NOISE = `
vec3 _p3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453)*2.-1.; }
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(dot(_p3(i),f),dot(_p3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(_p3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(_p3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
             mix(mix(dot(_p3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(_p3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(_p3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(_p3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z); }`;
/* Rauschen auf der CPU für das Wachstum der Fasern (fester Startwert, immer dieselbe Gestalt) */
export function rng(seed = 7) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function noise3(seed = 3) {
  const r = rng(seed), P = new Uint8Array(512), G = []; for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) { P[i + 256] = P[i]; const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); G.push(q * Math.cos(a), q * Math.sin(a), z); }
  const f = t => t * t * t * (t * (t * 6 - 15) + 10), g = (h, x, y, z) => { h *= 3; return G[h] * x + G[h + 1] * y + G[h + 2] * z; };
  return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = f(a), v = f(b), w = f(c), i = X & 255, j = Y & 255, k = Z & 255, H = (p, q, s) => P[P[P[(i + p) & 255] + ((j + q) & 255)] + ((k + s) & 255)], L = (m, n, t) => m + (n - m) * t;
    return L(L(L(g(H(0, 0, 0), a, b, c), g(H(1, 0, 0), a - 1, b, c), u), L(g(H(0, 1, 0), a, b - 1, c), g(H(1, 1, 0), a - 1, b - 1, c), u), v), L(L(g(H(0, 0, 1), a, b, c - 1), g(H(1, 0, 1), a - 1, b, c - 1), u), L(g(H(0, 1, 1), a, b - 1, c - 1), g(H(1, 1, 1), a - 1, b - 1, c - 1), u), v), w); };
}
