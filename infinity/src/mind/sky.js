/* Himmel über einem Ort: Planeten aus Kepler-Bahnen (JPL-Näherung 1800–2050, Genauigkeit im Bogenminuten-Bereich),
   Sonne und Mond aus world/geo.js. Reine Funktionen, unit-getestet. */
import { julian, gmst, sunPosition, moonPosition } from '../world/geo.js';
const D = Math.PI / 180;
/* a, e, I, L, langPeri, langNode + Änderung je Jahrhundert (J2000) */
const EL = {
  Merkur: [[.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [.00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081]],
  Venus: [[.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [.0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418]],
  Erde: [[1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0], [.00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0]],
  Mars: [[1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [.00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343]],
  Jupiter: [[5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106]],
  Saturn: [[9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794]],
  Uranus: [[19.18916464, .04725744, .77263783, 313.23810451, 170.9542763, 74.01692503], [-.00196176, -.00004397, -.00242939, 428.48202785, .40805281, .04240589]],
  Neptun: [[30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [.00026291, .00005105, .00035372, 218.45945325, -.32241464, -.00508664]],
};
/** Lage um die Sonne in AE (Ekliptik) – für das Sonnensystem im Raum */
export const around = (name, date) => helio(name, (julian(date) - 2451545) / 36525);
function helio(name, T) {
  const [a0, e0, I0, L0, p0, n0] = EL[name][0].map((v, i) => v + EL[name][1][i] * T), M = (((L0 - p0) % 360 + 540) % 360 - 180) * D; let E = M + e0 * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - e0 * Math.sin(E) - M) / (1 - e0 * Math.cos(E));
  const x = a0 * (Math.cos(E) - e0), y = a0 * Math.sqrt(1 - e0 * e0) * Math.sin(E), w = (p0 - n0) * D, n = n0 * D, I = I0 * D, cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(n), sn = Math.sin(n), ci = Math.cos(I), si = Math.sin(I);
  return [(cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y, (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y, sw * si * x + cw * si * y];
}
/** Rektaszension/Deklination (J2000, Grad) und Entfernungen in AE */
export function planet(name, date) {
  const T = (julian(date) - 2451545) / 36525, e = helio('Erde', T), p = helio(name, T), g = p.map((v, i) => v - e[i]), o = 23.43928 * D;
  const x = g[0], y = Math.cos(o) * g[1] - Math.sin(o) * g[2], z = Math.sin(o) * g[1] + Math.cos(o) * g[2], r = Math.hypot(x, y, z);
  return { ra: (Math.atan2(y, x) / D + 360) % 360, dec: Math.asin(z / r) / D, erde: r, sonne: Math.hypot(...p) };
}
/** Höhe und Azimut (0 = Nord, 90 = Ost) */
export function horizon(ra, dec, date, lat, lon) {
  const H = (gmst(date) + lon - ra) * D, d = dec * D, f = lat * D, s = Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(H);
  return { alt: Math.asin(s) / D, az: (Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H)) / D + 360) % 360 };
}
export const DIR = az => ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(az / 45) % 8];
export const PLANETS = ['Merkur', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'];
export function bodies(date, lat, lon) {
  const g = gmst(date), at = p => horizon(p.lon + g, p.lat, date, lat, lon), mo = moonPosition(date);
  return { sonne: at(sunPosition(date)), mond: { ...at(mo), phase: mo.phase, km: mo.km }, planeten: PLANETS.map(n => { const p = planet(n, date); return { name: n, ...p, ...horizon(p.ra, p.dec, date, lat, lon) }; }) };
}
