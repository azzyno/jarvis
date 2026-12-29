/* SCHWEIZDATEN · örtliches Achsenkreuz für die Schweiz: aus Länge und Breite werden Meter. Das Modell selbst lädt land.js. */
export const QUELLE = '© swisstopo', IN_CH = (lat, lon) => lat > 45.81 && lat < 47.81 && lon > 5.95 && lon < 10.5;
const RAD = Math.PI / 180, A = 6378137, E2 = .00669437999014;
export function ecef(lat, lon, h = 0) { const p = lat * RAD, l = lon * RAD, N = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2); return [(N + h) * Math.cos(p) * Math.cos(l), (N + h) * Math.cos(p) * Math.sin(l), (N * (1 - E2) + h) * Math.sin(p)]; }
/** Örtliches Achsenkreuz: ECEF → [Osten, oben, Süden] */
export function lokal(lat, lon, h = 0) { const O = ecef(lat, lon, h), p = lat * RAD, l = lon * RAD, sp = Math.sin(p), cp = Math.cos(p), sl = Math.sin(l), cl = Math.cos(l); return (x, y, z) => { x -= O[0]; y -= O[1]; z -= O[2]; return [-sl * x + cl * y, cp * cl * x + cp * sl * y + sp * z, sp * cl * x + sp * sl * y - cp * z]; }; }
