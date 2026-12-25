/* TAGESFOTO: die Erde, wie sie heute oder gestern wirklich aussah. NASA GIBS, Satellit NOAA-20 (VIIRS), Echtfarben. Frei, ohne Schlüssel, einmal täglich geladen und auf dem Gerät behalten.
   Zwei Bilder: Europa mit 2 Kilometern, die Welt mit 10 Kilometern je Bildpunkt. Nichts wird erfunden: Fehlt ein Tag, gilt der davor, und der Stand steht dabei. */
const WMS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&CRS=EPSG:4326&FORMAT=image/jpeg&STYLES=';
const ART = { eu: { b: '24,-30,68,50', w: 4096, h: 2253, ab: 17 }, welt: { b: '-90,-180,90,180', w: 4096, h: 2048, ab: 30 } };
export const adresse = (art, tag) => { const a = ART[art]; return `${WMS}&BBOX=${a.b}&WIDTH=${a.w}&HEIGHT=${a.h}&TIME=${tag}`; };
/** Welche Tage kommen in Frage? Europa ist ab etwa 17 Uhr Weltzeit vollständig überflogen, die ganze Welt erst am Folgetag. */
export const tage = (art, jetzt = new Date(), n = 3) => { const t0 = new Date(jetzt.getTime() - (ART[art].ab <= 24 && jetzt.getUTCHours() >= ART[art].ab ? 0 : 864e5)); return Array.from({ length: n }, (_, i) => new Date(t0 - i * 864e5).toISOString().slice(0, 10)); };
/** Anteil schwarzer Lücken im Bild. Der Winterrand im Norden zählt nicht. */
export function luecken(px, w, h, oben) { let leer = 0, n = 0; for (let y = Math.round(h * oben); y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; n++; if (px[i] + px[i + 1] + px[i + 2] < 9) leer++; } return n ? leer / n : 1; }
const memo = {};
async function hole(art, jetzt) {
  const c = await caches.open('jarvis-erde-1').catch(() => null); let fehler = '';
  for (const tag of tage(art, jetzt)) try {
    const u = adresse(art, tag); let r = c && await c.match(u); const alt = !!r; if (!r) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 25000); try { r = await fetch(u, { signal: ac.signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); } finally { clearTimeout(t); } if (!r.ok) throw new Error('HTTP ' + r.status); }
    const b = await r.clone().blob(); if (!/^image\/jpeg/.test(b.type) || b.size < 2e5 || b.size > 12e6) throw new Error('kein vollständiges Bild');
    const klein = await createImageBitmap(b, { resizeWidth: 256, resizeHeight: 128 }), k = document.createElement('canvas'); k.width = 256; k.height = 128; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(klein, 0, 0); klein.close(); if (luecken(g.getImageData(0, 0, 256, 128).data, 256, 128, art === 'eu' ? .42 : .25) > .06) throw new Error('Lücken im Bild');
    if (c && !alt) { await c.put(u, r.clone()).catch(() => {}); for (const q of await c.keys()) if (q.url !== u && q.url.includes('BBOX=' + ART[art].b.replace(/,/g, ',')) ) await c.delete(q); }
    const bild = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }); return { bild, tag };
  } catch (e) { fehler = e.message; }
  return { fehler };
}
/** @returns {Promise<{bild?: ImageBitmap, tag?: string, fehler?: string}>} */
export const tagesfoto = (art, jetzt = new Date()) => memo[art] ??= hole(art, jetzt).then(r => { if (r.fehler) setTimeout(() => { delete memo[art]; }, 6e5); return r; });
/** Nördliche Grenze des Tageslichts auf den Fotos: im Dezember bei rund 59 Grad, im Sommer keine */
export const lichtgrenze = (dekl) => Math.min(95, 82.4 + dekl);
