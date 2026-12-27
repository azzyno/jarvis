/* WEG · Strecke, Schritte und Ansagen. Rein, ohne Netz und ohne Karte, unit-getestet. Quelle der Strecke: OSRM auf OpenStreetMap-Daten. */
const G = Math.PI / 180, R = 6371000;
export const meter = (a, b) => { const x = (b[0] - a[0]) * G * Math.cos((a[1] + b[1]) / 2 * G), y = (b[1] - a[1]) * G; return Math.hypot(x, y) * R; };
export const kurs = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * G), b[1] - a[1]) / G + 360) % 360;
const RICHTUNG = { uturn: 'wenden', 'sharp right': 'scharf rechts abbiegen', right: 'rechts abbiegen', 'slight right': 'leicht rechts halten', straight: 'geradeaus weiter', 'slight left': 'leicht links halten', left: 'links abbiegen', 'sharp left': 'scharf links abbiegen' };
const ORDNUNG = ['', 'erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte'];
/** Ein Schritt von OSRM als deutsche Anweisung, ohne Entfernung */
export function anweisung(s) {
  const m = s.maneuver || {}, r = RICHTUNG[m.modifier] || 'geradeaus weiter', n = s.name || s.ref || '', auf = n ? (/^(?:A|E)?\d+$/.test(n) ? `, Strasse ${n}` : ` auf ${n}`) : '', ziel = s.destinations ? ` Richtung ${String(s.destinations).split(',')[0].replace(/^[A-Z]?\d+:\s*/, '').trim()}` : '';
  switch (m.type) {
    case 'depart': return n ? `Starte auf ${n}` : 'Los gehts';
    case 'arrive': return m.modifier === 'left' ? 'Ziel erreicht, links' : m.modifier === 'right' ? 'Ziel erreicht, rechts' : 'Ziel erreicht';
    case 'roundabout': case 'rotary': return `im Kreisel die ${ORDNUNG[m.exit] || (m.exit ? m.exit + '.' : 'nächste')} Ausfahrt nehmen${auf}`;
    case 'exit roundabout': case 'exit rotary': return `Kreisel verlassen${auf}`;
    case 'merge': return `einfädeln${ziel || auf}`;
    case 'on ramp': return `Auffahrt nehmen${ziel || auf}`;
    case 'off ramp': return `Ausfahrt nehmen${ziel || auf}`;
    case 'fork': return `${/left/.test(m.modifier) ? 'links' : /right/.test(m.modifier) ? 'rechts' : 'geradeaus'} halten${ziel || auf}`;
    case 'new name': case 'continue': case 'notification': if (!m.modifier || m.modifier === 'straight') return `geradeaus weiter${auf}`; return r + auf;
    default: return r + (ziel || auf);
  }
}
/** Pfeil für den Schritt: Drehung in Grad, 0 heisst geradeaus */
export const pfeil = s => ({ uturn: 180, 'sharp right': 135, right: 90, 'slight right': 40, straight: 0, 'slight left': -40, left: -90, 'sharp left': -135 }[(s.maneuver || {}).modifier] ?? 0);
export const weite = m => (m >= 9950 ? `${Math.round(m / 1000)} km` : m >= 950 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : m >= 100 ? `${Math.round(m / 50) * 50} m` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
const sprich = m => (m >= 950 ? (m < 1450 ? 'einem Kilometer' : `${String(Math.round(m / 500) / 2).replace('.', ',')} Kilometern`) : `${m >= 100 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10)} Metern`);
export const dauer = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
/** Antwort von OSRM → Linie mit Strecke je Punkt und Schritte mit ihrem Ort auf der Linie */
export function strecke(r) {
  const L = r.geometry.coordinates, s = [0]; for (let i = 1; i < L.length; i++) s.push(s[i - 1] + meter(L[i - 1], L[i]));
  const S = []; let d = 0; for (const leg of r.legs || []) for (const st of leg.steps || []) { S.push({ d, text: anweisung(st), pfeil: pfeil(st), art: st.maneuver.type, name: st.name || '', ort: st.maneuver.location }); d += st.distance; }
  const ges = s[s.length - 1], k = d > 0 ? ges / d : 1; S.forEach(x => { x.d *= k; }); return { L, s, S: S.filter((x, i) => i === 0 || !(x.art === 'new name' && !x.name)), m: r.distance, sek: r.duration };
}
/** Wo auf der Strecke? ab: letzte bekannte Stelle, damit Schleifen und Gegenrichtung nicht springen */
export function lage(W, p, ab = 0) {
  let best = null; const suche = (von, bis) => { for (let i = 1; i < W.L.length; i++) { if (W.s[i] < von || W.s[i - 1] > bis) continue; const a = W.L[i - 1], b = W.L[i], c = Math.cos(p[1] * G), ux = (b[0] - a[0]) * c, uy = b[1] - a[1], q = ux * ux + uy * uy, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * c * ux + (p[1] - a[1]) * uy) / q)) : 0, x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = meter(p, x); if (!best || m < best.neben) best = { neben: m, d: W.s[i - 1] + (W.s[i] - W.s[i - 1]) * t, punkt: x, kurs: kurs(a, b) }; } };
  suche(ab - 60, ab + 1500); if (!best || best.neben > 60) { const alt = best; best = null; suche(0, Infinity); if (alt && best && best.neben > alt.neben * .6) best = alt; }
  const ges = W.s[W.s.length - 1], n = W.S.find(x => x.d > best.d + 8) || W.S[W.S.length - 1]; return { ...best, rest: ges - best.d, restSek: W.sek * (ges - best.d) / Math.max(1, ges), schritt: n, bis: Math.max(0, n.d - best.d) };
}
/** Merkt sich, was schon gesagt wurde, und liefert höchstens eine Ansage. Je schneller, desto früher. */
export function ansager() {
  const gesagt = new Map();
  return (l, v = 0) => { const st = l.schritt; if (!st) return null; const schon = gesagt.get(st) || 0, jetzt = Math.max(18, v * 4), vor = Math.max(90, v * 16), weit = v > 19 ? 1100 : 0; const gross = st.text.replace(/^./, c => c.toUpperCase());
    if (l.bis <= jetzt && schon < 3) { gesagt.set(st, 3); return st.art === 'arrive' ? st.text + '.' : `Jetzt ${st.text}.`; }
    if (l.bis <= vor && l.bis > jetzt * 1.3 && schon < 2) { gesagt.set(st, 2); return st.art === 'arrive' ? `In ${sprich(l.bis)} bist du da.` : `In ${sprich(l.bis)} ${st.text}.`; }
    if (weit && l.bis <= weit && l.bis > vor * 1.5 && schon < 1) { gesagt.set(st, 1); return st.art === 'arrive' ? null : `In ${sprich(l.bis)} ${st.text}.`; }
    if (!gesagt.has(st)) { gesagt.set(st, 0); if (l.bis > 2500 && st.art !== 'arrive') return `Du bleibst ${sprich(l.bis).replace('einem Kilometer', 'einen Kilometer').replace('Kilometern', 'Kilometer')} auf der Strasse.`; } return null; };
}

/** Sagt Meldungen auf der Strecke an, jede einmal, rund zwei Kilometer vorher. M: [{id, art, k, min, bei, strasse}] in Metern ab Start */
export function warner(M) { const schon = new Set(); return d => { const x = M.find(x => !schon.has(x.id) && x.bei > d + 120 && x.bei - d < 2300 && (x.min > 0 || [1, 3, 5, 7, 8, 9, 11, 14].includes(x.k))); if (!x) return null; schon.add(x.id); return `In ${sprich(x.bei - d)}: ${x.art}${x.min > 0 ? `, ${x.min} ${x.min === 1 ? 'Minute' : 'Minuten'} Verlust` : ''}.`; }; }
/** Lohnt sich ein anderer Weg? Erst ab vier Minuten und einem Zehntel der Restzeit */
export const lohnt = (jetzt, anders) => { const g = jetzt - anders; return g >= 4 && g >= jetzt * .1 ? Math.round(g) : 0; };
/** Ein Punkt, der den anderen Weg erzwingt: die Stelle, die am weitesten vom bisherigen entfernt ist */
export function umweg(alt, neu) { let b = null; for (let i = 1; i < neu.length - 1; i += Math.max(1, Math.floor(neu.length / 60))) { let m = 1e9; const p = neu[i], c = Math.cos(p[1] * G); for (let j = 1; j < alt.length; j++) { const a = alt[j - 1], e = alt[j], ux = (e[0] - a[0]) * c, uy = e[1] - a[1], q = ux * ux + uy * uy, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * c * ux + (p[1] - a[1]) * uy) / q)) : 0; m = Math.min(m, meter(p, [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t])); } if (!b || m > b.m) b = { m, p: neu[i] }; } return b && b.m > 250 ? { lon: b.p[0], lat: b.p[1] } : null; }

const woerter = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').split(/[^a-z0-9]+/).filter(w => w && !['der', 'die', 'das', 'in', 'im', 'am', 'an', 'bei', 'von', 'schweiz'].includes(w));
/** Treffer ordnen: Jedes gesuchte Wort muss vorkommen, ganz zählt mehr als der Anfang, Überflüssiges und Ferne zählen wenig dagegen. bei: [lon, lat] */
export function ordne(frage, L, bei) {
  const Q = woerter(frage), wert = x => { const W = woerter(x.name); let p = 0, fehlt = 0; for (const q of Q) { if (W.includes(q)) p += 3; else if (q.length > 2 && W.some(w => w.startsWith(q))) p += 1; else { p -= 3; fehlt++; } } return { x, fehlt, p: p - Math.max(0, W.length - Q.length) * .22 - (bei ? Math.min(1.6, Math.log10(1 + meter(bei, [x.lon, x.lat]) / 1000) * .5) : 0) + (x.plus || 0) }; };
  const R = L.map(wert).sort((a, b) => b.p - a.p), gut = R.filter(r => !r.fehlt); return (gut.length ? gut : R.filter(r => r.fehlt < Q.length)).map(r => r.x);
}
