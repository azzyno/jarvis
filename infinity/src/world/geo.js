/* WORLD ENGINE · Geo- und Himmelsmathematik
   – Kugel-Erde (Radius 6371 km) in Metern; lokales Ost-Nord-Oben-System (ENU) um einen Fokuspunkt,
     damit auch auf Strassenhöhe nichts zittert (Gleitkommagenauigkeit)
   – Sonnenstand nach NOAA, Mondposition vereinfacht nach Meeus (für Darstellung ausreichend)
   Reine Funktionen, unit-getestet. */

export const R = 6371000;
const D = Math.PI / 180;

/** geografische Koordinaten → erdfeste kartesische Koordinaten (Meter) */
export function ecef(lat, lon, h = 0) {
  const r = R + h, cl = Math.cos(lat * D);
  return [r * cl * Math.cos(lon * D), r * cl * Math.sin(lon * D), r * Math.sin(lat * D)];
}
export function geodetic(x, y, z) {
  const r = Math.hypot(x, y, z);
  return { lat: Math.asin(z / r) / D, lon: Math.atan2(y, x) / D, h: r - R };
}
/** Basis des lokalen Systems an (lat, lon): Ost, Nord, Oben als Einheitsvektoren in ECEF */
export function enuBasis(lat, lon) {
  const sl = Math.sin(lat * D), cl = Math.cos(lat * D), so = Math.sin(lon * D), co = Math.cos(lon * D);
  return { e: [-so, co, 0], n: [-sl * co, -sl * so, cl], u: [cl * co, cl * so, sl] };
}
/** Umrechnung ECEF → lokales ENU (Ursprung am Fokus auf Meereshöhe 0) */
export function makeFrame(lat, lon) {
  const b = enuBasis(lat, lon), o = ecef(lat, lon, 0);
  const toLocal = (x, y, z) => { const dx = x - o[0], dy = y - o[1], dz = z - o[2]; return [dx * b.e[0] + dy * b.e[1] + dz * b.e[2], dx * b.n[0] + dy * b.n[1] + dz * b.n[2], dx * b.u[0] + dy * b.u[1] + dz * b.u[2]]; };
  const toEcef = (e, n, u) => [o[0] + e * b.e[0] + n * b.n[0] + u * b.u[0], o[1] + e * b.e[1] + n * b.n[1] + u * b.u[1], o[2] + e * b.e[2] + n * b.n[2] + u * b.u[2]];
  /* Matrix (Spalten), die ECEF in ENU dreht und verschiebt – für die Erdkugel-Gruppe (three.js Matrix4.set Reihenfolge: Zeilen) */
  const rows = [b.e, b.n, b.u];
  const t = rows.map(r => -(r[0] * o[0] + r[1] * o[1] + r[2] * o[2]));
  const matrix = [rows[0][0], rows[0][1], rows[0][2], t[0], rows[1][0], rows[1][1], rows[1][2], t[1], rows[2][0], rows[2][1], rows[2][2], t[2], 0, 0, 0, 1];
  return { lat, lon, basis: b, origin: o, toLocal, toEcef, matrix, local: (la, lo, h = 0) => toLocal(...ecef(la, lo, h)) };
}
/** Grosskreis-Entfernung in Metern */
export function distance(lat1, lon1, lat2, lon2) {
  const a = Math.sin((lat2 - lat1) * D / 2) ** 2 + Math.cos(lat1 * D) * Math.cos(lat2 * D) * Math.sin((lon2 - lon1) * D / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ---------- Zeit ---------- */
export const julian = date => date.getTime() / 86400000 + 2440587.5;
/** Greenwich-Sternzeit in Grad */
export function gmst(date) { const d = julian(date) - 2451545.0; return ((280.46061837 + 360.98564736629 * d) % 360 + 360) % 360; }

/** Subsolarer Punkt (wo die Sonne im Zenit steht) – NOAA-Näherung, Genauigkeit < 0,1° */
export function sunPosition(date) {
  const jc = (julian(date) - 2451545) / 36525;
  const L0 = (280.46646 + jc * (36000.76983 + jc * .0003032)) % 360;
  const M = 357.52911 + jc * (35999.05029 - .0001537 * jc);
  const e = .016708634 - jc * (.000042037 + .0000001267 * jc);
  const C = Math.sin(M * D) * (1.914602 - jc * (.004817 + .000014 * jc)) + Math.sin(2 * M * D) * (.019993 - .000101 * jc) + Math.sin(3 * M * D) * .000289;
  const lam = L0 + C - .00569 - .00478 * Math.sin((125.04 - 1934.136 * jc) * D);
  const eps0 = 23 + (26 + (21.448 - jc * (46.815 + jc * (.00059 - jc * .001813))) / 60) / 60;
  const eps = eps0 + .00256 * Math.cos((125.04 - 1934.136 * jc) * D);
  const dec = Math.asin(Math.sin(eps * D) * Math.sin(lam * D)) / D;
  const y = Math.tan(eps / 2 * D) ** 2;
  const eqt = 4 * (y * Math.sin(2 * L0 * D) - 2 * e * Math.sin(M * D) + 4 * e * y * Math.sin(M * D) * Math.cos(2 * L0 * D) - .5 * y * y * Math.sin(4 * L0 * D) - 1.25 * e * e * Math.sin(2 * M * D)) / D;
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  let lon = -(utcMin + eqt - 720) / 4; lon = ((lon + 540) % 360) - 180;
  return { lat: dec, lon };
}
/** Sonnenhöhe über dem Horizont an einem Ort (Grad) */
export function sunElevation(date, lat, lon) {
  const s = sunPosition(date), a = ecef(s.lat, s.lon), b = ecef(lat, lon), n = Math.hypot(...a) * Math.hypot(...b);
  return 90 - Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / n) / D;
}
/** Mond: Sublunarer Punkt und Phase (vereinfacht nach Meeus, ~0,5°) */
export function moonPosition(date) {
  const d = julian(date) - 2451545.0;
  const L = (218.316 + 13.176396 * d) % 360, M = (134.963 + 13.064993 * d) % 360, F = (93.272 + 13.22935 * d) % 360;
  const lam = L + 6.289 * Math.sin(M * D), bet = 5.128 * Math.sin(F * D), dist = 385001 - 20905 * Math.cos(M * D);
  const eps = 23.4397 * D;
  const ra = Math.atan2(Math.sin(lam * D) * Math.cos(eps) - Math.tan(bet * D) * Math.sin(eps), Math.cos(lam * D));
  const dec = Math.asin(Math.sin(bet * D) * Math.cos(eps) + Math.cos(bet * D) * Math.sin(eps) * Math.sin(lam * D));
  const lon = ((ra / D - gmst(date) + 540) % 360) - 180;
  const s = sunPosition(date);
  const phase = Math.acos(Math.cos(dec) * Math.cos(s.lat * D) * Math.cos((lon - s.lon) * D) + Math.sin(dec) * Math.sin(s.lat * D)) / Math.PI;   /* 0 = Neumond, 1 = Vollmond */
  return { lat: dec / D, lon, km: dist, phase };
}
/** Stern (Rektaszension/Deklination in Grad) → erdfeste Richtung zur Zeit date */
export function starDir(ra, dec, date) { const lon = ra - gmst(date); return [Math.cos(dec * D) * Math.cos(lon * D), Math.cos(dec * D) * Math.sin(lon * D), Math.sin(dec * D)]; }

/* ---------- Kacheln (Web Mercator) ---------- */
export function tileOf(lat, lon, z) { const n = 2 ** z; return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2 * n)]; }
export function tileBounds(x, y, z) {
  const n = 2 ** z, lon0 = x / n * 360 - 180, lon1 = (x + 1) / n * 360 - 180;
  const lat = t => Math.atan(Math.sinh(Math.PI * (1 - 2 * t / n))) / D;
  return { w: lon0, e: lon1, n: lat(y), s: lat(y + 1) };
}

/* ---------- Orte, die JARVIS ohne Suche kennt (Regionen, keine persönlichen Adressen) ---------- */
export const PLACES = {
  bern: { name: 'Bern', lat: 46.9480, lon: 7.4474, range: 2600 }, 'bern altstadt': { name: 'Berner Altstadt', lat: 46.9479, lon: 7.4510, range: 900 },
  'bärenplatz': { name: 'Bärenplatz', lat: 46.94785, lon: 7.44357, range: 260 }, thun: { name: 'Thun', lat: 46.7580, lon: 7.6280, range: 2400 },
  'köniz': { name: 'Köniz', lat: 46.9240, lon: 7.4140, range: 2000 }, koeniz: { name: 'Köniz', lat: 46.9240, lon: 7.4140, range: 2000 },
  steffisburg: { name: 'Steffisburg', lat: 46.7790, lon: 7.6330, range: 2000 }, 'münchenbuchsee': { name: 'Münchenbuchsee', lat: 47.0210, lon: 7.4510, range: 2000 },
  'münsingen': { name: 'Münsingen', lat: 46.8730, lon: 7.5610, range: 2000 }, 'schönbühl': { name: 'Schönbühl', lat: 46.9990, lon: 7.4850, range: 2000 },
  zytglogge: { name: 'Zytglogge', lat: 46.94797, lon: 7.44765, range: 150, pitch: -14, heading: 268 }, zeitglockenturm: { name: 'Zytglogge', lat: 46.94797, lon: 7.44765, range: 150, pitch: -14, heading: 268 }, 'münster': { name: 'Berner Münster', lat: 46.94716, lon: 7.45109, range: 330, pitch: -16, heading: 20 }, 'berner münster': { name: 'Berner Münster', lat: 46.94716, lon: 7.45109, range: 330, pitch: -16, heading: 20 },
  bundeshaus: { name: 'Bundeshaus', lat: 46.94655, lon: 7.44420, range: 420, pitch: -17, heading: 5 }, 'bärengraben': { name: 'Bärenpark', lat: 46.94812, lon: 7.45967, range: 420, pitch: -24, heading: 270 }, 'bärenpark': { name: 'Bärenpark', lat: 46.94812, lon: 7.45967, range: 420, pitch: -24, heading: 270 }, aare: { name: 'Aareschlaufe', lat: 46.9484, lon: 7.4545, range: 1500, pitch: -30, heading: 285 },
  schweiz: { name: 'Schweiz', lat: 46.80, lon: 8.23, range: 420000 }, alpen: { name: 'Alpen', lat: 46.55, lon: 8.0, range: 160000 },
  kurdistan: { name: 'Kurdistan', lat: 36.9, lon: 43.6, range: 900000, note: 'Region in der Türkei, im Irak, in Syrien und im Iran' },
  europa: { name: 'Europa', lat: 50, lon: 12, range: 3500000 }, welt: { name: 'Erde', lat: 30, lon: 10, range: 14000000 },
};
