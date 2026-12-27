/* Universum: der echte Himmel über Bern. Sterne aus dem HYG-Katalog, Planeten aus Bahndaten berechnet.
   Bewusst Canvas 2D: kein Grafikkontext, läuft auf jedem Gerät. Norden oben, Osten links – wie beim Blick nach oben. */
import { h, badge } from '../dom.js';
import { bodies, horizon, DIR } from '../../mind/sky.js';
import { ladeBilder, sichtbar } from '../../mind/sternbilder.js';

const LAT = 46.948, LON = 7.4474, D = Math.PI / 180;
const COL = { Merkur: '#d9c7ae', Venus: '#fff3d0', Mars: '#ff9a70', Jupiter: '#ffe0b0', Saturn: '#f2d896', Uranus: '#b5ecf0', Neptun: '#8fb0ff' };
export async function mount(root) {
  let stars = [], figuren = [], wahl = null, gone = false, shift = 0, raf = 0;
  const cv = h('canvas', { class: 'sky', role: 'img', 'aria-label': 'Sternenhimmel über Bern' }), when = h('output', { class: 'kvb' }), list = h('div', { class: 'rows' }), line = h('p', { class: 'muted lead-s', 'aria-live': 'polite' });
  const slider = h('input', { type: 'range', class: 'range', id: 'skyT', min: -720, max: 720, step: 10, 'aria-label': 'Zeit verschieben', oninput: e => { shift = +e.target.value; queue(); } }); slider.value = 0;
  let orte = []; cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = orte.map(([f, a, c]) => [f, Math.hypot(a - x, c - y)]).sort((a, c) => a[1] - c[1])[0]; if (!b || b[1] > 90) return; wahl = wahl === b[0].id ? null : b[0].id; const o = horizon(b[0].m[0], b[0].m[1], new Date(Date.now() + shift * 6e4), LAT, LON); queue(); requestAnimationFrame(() => requestAnimationFrame(() => { if (wahl) line.textContent = `${b[0].n}, lateinisch ${b[0].l}, ${Math.round(o.alt)} Grad hoch im ${DIR(o.az)}.`; })); });
  const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  function draw() {
    if (gone || !cv.isConnected) return; const w = cv.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2.5); if (!w) return; if (cv.width !== Math.round(w * dpr)) cv.width = cv.height = Math.round(w * dpr);
    const c = cv.getContext('2d'); if (!c) { line.textContent = 'Dieser Browser kann die Karte nicht zeichnen. Die Liste stimmt trotzdem.'; }
    const t = new Date(Date.now() + shift * 6e4), b = bodies(t, LAT, LON), R = w / 2 - 14, night = Math.max(0, Math.min(1, (-b.sonne.alt - 2) / 12)), day = Math.max(0, Math.min(1, (b.sonne.alt + 6) / 14));
    const xy = o => { const r = (90 - o.alt) / 90 * R, a = o.az * D; return [w / 2 - r * Math.sin(a), w / 2 - r * Math.cos(a)]; };
    if (c) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, w); c.save(); c.beginPath(); c.arc(w / 2, w / 2, R, 0, 7); c.clip();
      const mix = (x, y, k) => x.map((v, i) => Math.round(v + (y[i] - v) * k)), g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, R); g.addColorStop(0, `rgb(${mix([5, 9, 24], [52, 116, 190], day)})`); g.addColorStop(1, `rgb(${mix([22, 34, 68], [160, 204, 236], day)})`); c.fillStyle = g; c.fillRect(0, 0, w, w);
      if (b.sonne.alt > -14 && b.sonne.alt < 12) { const [x, y] = xy({ alt: Math.max(b.sonne.alt, 0), az: b.sonne.az }), q = c.createRadialGradient(x, y, 0, x, y, R * .9); q.addColorStop(0, `rgba(255,170,100,${.6 * (1 - Math.abs(b.sonne.alt) / 15)})`); q.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); }
      /* Alle 88 Sternbilder der Internationalen Astronomischen Union, Linien nach dem gebräuchlichen Schema */
      const namen = []; if (night > .15) for (const f of figuren) { const an = wahl === f.id; let oben = 0; c.strokeStyle = an ? 'rgba(255,196,120,.95)' : `rgba(170,196,240,${.34 * night})`; c.lineWidth = an ? 1.8 : 1; for (const z of f.s) { let vor = null; c.beginPath(); for (const p of z) { const o = horizon(p[0], p[1], t, LAT, LON); if (o.alt < 0) { vor = null; continue; } oben++; const [x, y] = xy(o); vor ? c.lineTo(x, y) : c.moveTo(x, y); vor = 1; } c.stroke(); } const o = horizon(f.m[0], f.m[1], t, LAT, LON); if (oben > 1 && o.alt > 8) { const [x, y] = xy(o); namen.push([f, x, y, an]); } }
      for (const [ra, dec, mag, bv] of stars) { const o = horizon(ra, dec, t, LAT, LON); if (o.alt < 0) continue; const a = Math.min(1, (6 - mag) / 4.2) * night * Math.min(1, .35 + o.alt / 25); if (a < .03) continue; const [x, y] = xy(o), r = Math.max(.45, (5.8 - mag) * .36 * w / 380); c.globalAlpha = a; c.fillStyle = bv < 0 ? '#bcd2ff' : bv < .5 ? '#f4f6ff' : bv < 1.1 ? '#ffe9c6' : '#ffc79a'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (mag < 1) { c.globalAlpha = a * .18; c.beginPath(); c.arc(x, y, r * 3.4, 0, 7); c.fill(); } }
      c.globalAlpha = 1; orte = namen.map(([f, x, y]) => [f, x, y]); { const weg = []; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [f, x, y, an] of namen.sort((a, b) => b[3] - a[3] || b[0].s.flat().length - a[0].s.flat().length)) { c.font = `${an ? 600 : 400} ${an ? 14 : 11}px -apple-system, system-ui, sans-serif`; const b = c.measureText(f.n).width / 2 + 4; if (!an && weg.some(u => Math.abs(u[0] - x) < u[2] + b && Math.abs(u[1] - y) < 15)) continue; weg.push([x, y, b]); c.fillStyle = an ? '#ffd9a8' : `rgba(200,216,246,${.62 * night})`; c.fillText(f.n, x, y); } }
      c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; [30, 60].forEach(e => { c.beginPath(); c.arc(w / 2, w / 2, (90 - e) / 90 * R, 0, 7); c.stroke(); });
      if (b.sonne.alt > -1) { const [x, y] = xy(b.sonne); c.fillStyle = '#fff4cf'; c.shadowColor = '#ffd97a'; c.shadowBlur = 34; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.shadowBlur = 0; }
      if (b.mond.alt > -1) { const [x, y] = xy(b.mond), r = 11, s = xy({ alt: Math.max(-80, b.sonne.alt), az: b.sonne.az }), k = 1 - 2 * b.mond.phase; c.save(); c.translate(x, y); c.rotate(Math.atan2(s[1] - y, s[0] - x)); c.fillStyle = 'rgba(150,165,190,.35)'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = '#fbf7ea'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore(); }
      c.font = '600 12.5px -apple-system, system-ui, sans-serif'; c.textBaseline = 'middle'; const used = [];
      for (const p of b.planeten) { if (p.alt < 0 || (day > .75 && p.name !== 'Venus')) continue; const [x, y] = xy(p), r = { Venus: 5, Jupiter: 5.5, Mars: 4.2, Saturn: 4.6 }[p.name] || 3; c.fillStyle = COL[p.name]; c.shadowColor = COL[p.name]; c.shadowBlur = 12; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowBlur = 0; if (p.name === 'Saturn') { c.strokeStyle = COL.Saturn; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, 9, 3, -.4, 0, 7); c.stroke(); }
        const wd = c.measureText(p.name).width + 12, hit = r => used.some(u => Math.abs(u[1] - y) < 15 && (r ? x < u[2] && x + wd > u[0] : x - wd < u[2] && x > u[0])); let right = x < w * .68; if (hit(right)) right = !right; const ty = y; used.push([right ? x : x - wd, y, right ? x + wd : x]); c.textAlign = right ? 'left' : 'right'; c.fillStyle = '#fff'; c.fillText(p.name, x + (right ? 11 : -11), ty); }
      c.restore(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.2; c.beginPath(); c.arc(w / 2, w / 2, R, 0, 7); c.stroke();
      c.font = '600 12px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [['N', 0], ['O', 90], ['S', 180], ['W', 270]].forEach(([l, az]) => { const a = az * D, x = w / 2 - R * Math.sin(a), y = w / 2 - R * Math.cos(a); c.fillStyle = '#0a1120'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.fillStyle = '#e8f1fb'; c.fillText(l, x, y + .5); });
    }
    when.textContent = shift ? t.toLocaleString('de-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }) : 'Jetzt';
    const vis = b.planeten.filter(p => p.alt > 5 && p.name !== 'Uranus' && p.name !== 'Neptun').sort((x, y) => y.alt - x.alt), dark = b.sonne.alt < -4;
    line.textContent = !dark ? (b.sonne.alt > 0 ? 'Die Sonne steht am Himmel. Schieb den Regler in die Nacht.' : 'Es dämmert. Gleich kommen die Sterne.') : vis.length ? `Von blossem Auge: ${vis.map(p => `${p.name} im ${DIR(p.az)}`).join(', ')}.` : 'Gerade kein heller Planet am Himmel.';
    const row = (n, s, r) => h('div', { class: 'row' }, h('div', {}, h('b', { text: n }), h('small', { text: s })), h('span', { class: 'kv', text: r })), pos = o => (o.alt > 0 ? `${Math.round(o.alt)}° hoch im ${DIR(o.az)}` : 'unter dem Horizont');
    list.replaceChildren(row('Mond', pos(b.mond), `${Math.round((1 - Math.cos(b.mond.phase * Math.PI)) / 2 * 100)} % beleuchtet`), ...b.planeten.map(p => row(p.name, pos(p), `${Math.round(p.erde * 149.6)} Mio. km`)));
  }
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Universum' }), h('h1', { class: 'title', id: 'wt', text: 'Der Himmel über Bern' }), line,
    h('div', { class: 'duo sky-duo' }, h('div', { class: 'sky-box' }, cv, h('div', { class: 'b-head' }, h('label', { for: 'skyT', text: 'Zeit' }), when), slider), h('div', { class: 'panel glass' }, list)),
    h('p', { class: 'muted small' }, badge('BERECHNET'), ' Planeten nach JPL-Bahndaten, Sterne: HYG-Katalog (CC BY-SA 4.0), Sternbilder: d3-celestial (BSD 3-Clause, Olaf Frohn). Wolken sind nicht berücksichtigt.')));
  ladeBilder().then(f => { figuren = f; queue(); }).catch(() => {});
  const ro = new ResizeObserver(queue); ro.observe(cv); const iv = setInterval(() => { if (!document.hidden) queue(); }, 20e3); queue();
  fetch(new URL('../../../data/world/stars.json', import.meta.url)).then(r => r.json()).then(s => { stars = s; queue(); }).catch(() => { line.textContent = 'Der Sternkatalog konnte nicht geladen werden. Planeten stimmen trotzdem.'; });
  return { unmount() { gone = true; ro.disconnect(); clearInterval(iv); cancelAnimationFrame(raf); cv.width = cv.height = 0; } };
}
