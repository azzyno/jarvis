/* WELT ERDE · Sichere Ansicht ohne WebGL
   Echte Erde (NASA Blue Marble) als Kugel in 2D gerechnet, mit echtem Tag/Nacht-Verlauf und Stadtlichtern; dreht sich langsam.
   Daneben Orte zum Antippen mit Live-Wetter. Kein Grafikkontext – läuft auf jedem Gerät. */
import { PLACES, sunPosition } from './geo.js';

export function createFlatEarth(host, { why, api, onRetry }) {
  const box = document.createElement('div'); box.className = 'flat';
  box.innerHTML = `<canvas width="360" height="360" aria-label="Erde (2D)"></canvas>
    <div class="flat-info glass"><p class="eyebrow">Sichere Ansicht</p><h2>Die Erde in 2D</h2><p class="muted"></p>
      <div class="flat-places"></div><div class="flat-wx"></div>${onRetry ? '<button type="button" class="liquid-btn primary flat-retry">3D erneut versuchen</button>' : ''}</div>`;
  host.append(box);
  box.querySelector('.muted').textContent = `${why}. Chat, Navigation und alle anderen Bereiche funktionieren weiter.`;
  onRetry && box.querySelector('.flat-retry').addEventListener('click', onRetry);
  const cv = box.querySelector('canvas'), g = cv.getContext('2d'), S = cv.width, img = g.createImageData(S, S);
  let day = null, night = null, lon0 = 8, lat0 = 25, raf = 0, dead = false, t0 = performance.now();
  const load = (src, gray) => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1024, 512); res(x.getImageData(0, 0, 1024, 512).data); }; im.onerror = () => res(null); im.src = src; });
  Promise.all([load('data/world/earth-day-2048.jpg'), load('data/world/earth-night-2048.jpg')]).then(([d, n]) => { day = d; night = n; });
  const places = [['bern', 'Bern'], ['thun', 'Thun'], ['schweiz', 'Schweiz'], ['alpen', 'Alpen'], ['kurdistan', 'Kurdistan'], ['europa', 'Europa']];
  const pl = box.querySelector('.flat-places');
  async function show(p) {
    lon0 = p.lon; lat0 = Math.max(-60, Math.min(60, p.lat)); spin = false;
    const wx = box.querySelector('.flat-wx'); wx.textContent = 'Wetter wird geladen …';
    try { const d = await api.call('weather', `weather?lat=${p.lat}&lon=${p.lon}&label=${encodeURIComponent(p.name)}`);
      wx.innerHTML = ''; const b = document.createElement('b'); b.textContent = `${Math.round(d.jetzt.temp)}° · ${d.jetzt.wetter}`; const sm = document.createElement('small'); sm.innerHTML = '<span class="eb live"><b>LIVE</b></span> '; sm.append(`${p.name} · Open-Meteo`); wx.append(b, sm); }
    catch (e) { wx.innerHTML = ''; const sm = document.createElement('small'); sm.innerHTML = '<span class="eb off"><b>OFFLINE</b></span> '; sm.append(e.message); wx.append(sm); }
  }
  places.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = n; pl.append(b); b.addEventListener('click', () => show(PLACES[k])); });
  let spin = true;
  function draw() {
    if (dead) return; raf = requestAnimationFrame(draw);
    if (document.hidden || !day) return;
    const now = performance.now(); if (now - t0 < 66) return; const dt = (now - t0) / 1000; t0 = now;
    if (spin) lon0 = (lon0 + dt * 4) % 360;
    const sun = sunPosition(new Date()), D = Math.PI / 180;
    const sx = Math.cos(sun.lat * D) * Math.cos(sun.lon * D), sy = Math.cos(sun.lat * D) * Math.sin(sun.lon * D), sz = Math.sin(sun.lat * D);
    const cl = Math.cos(lat0 * D), sl = Math.sin(lat0 * D), a = img.data, R = S / 2 - 6;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, u = (x - S / 2) / R, v = (S / 2 - y) / R, rr = u * u + v * v;
      if (rr > 1) { const k = Math.max(0, 1 - (Math.sqrt(rr) - 1) * 14); a[i] = 40 * k; a[i + 1] = 90 * k; a[i + 2] = 200 * k; a[i + 3] = 255 * Math.min(1, k * 1.2); continue; }
      const w = Math.sqrt(1 - rr);
      /* Bildpunkt → Breite/Länge (orthografisch) */
      const py = v * cl + w * sl, pz = -v * sl + w * cl;
      const lat = Math.asin(py) / D, lon = lon0 + Math.atan2(u, pz) / D;
      const tx = ((((lon + 180) % 360) + 360) % 360) / 360 * 1023 | 0, ty = (90 - lat) / 180 * 511 | 0, j = (ty * 1024 + tx) * 4;
      const ex = Math.cos(lat * D) * Math.cos(lon * D), ey = Math.cos(lat * D) * Math.sin(lon * D), ez = Math.sin(lat * D);
      const l = ex * sx + ey * sy + ez * sz, dayK = Math.max(0, Math.min(1, (l + .08) * 5)), lit = .18 + .82 * Math.max(0, l) * 1.1;
      const nl = night ? Math.max(0, night[j] - 70) * 1.6 : 0, rim = Math.pow(1 - w, 3) * 90;
      a[i] = Math.min(255, day[j] * lit * dayK + nl * (1 - dayK) + rim * .4); a[i + 1] = Math.min(255, day[j + 1] * lit * dayK + nl * .8 * (1 - dayK) + rim * .7); a[i + 2] = Math.min(255, day[j + 2] * lit * dayK + nl * .5 * (1 - dayK) + rim); a[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  draw();
  return { show, destroy() { dead = true; cancelAnimationFrame(raf); box.remove(); } };
}
