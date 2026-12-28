/* Auf der Strasse: echte Fotografien, bildfüllend, eine nach der anderen. Kein nachgebautes Strassenbild. Jede Aufnahme nennt Fotograf, Lizenz und Datum. */
import { h } from './dom.js';
import { fotos, zeitwort } from '../stadt/fotos.js';
import { bodies } from '../mind/sky.js';
import { OS } from '../os.js';
import { betrete } from './raumfoto.js';
import { flugGeht } from './flug.js';
let offen = null;
export const strasseOffen = () => !!offen;
export const strasseZu = () => { if (offen) offen.zu(); };
/** ort: {name, text, lat, lon}, tueren: [[Name, Funktion]]. Löst false auf, wenn es keine Bilder gibt */
export async function zeigeStrasse(ort, { tueren = [], zu: danach = null, dauer = 9000 } = {}) {
  const d = new Date(); let nacht = false; try { nacht = bodies(d, ort.lat, ort.lon).sonne.alt < -4; } catch (e) {}
  let L; try { L = await fotos(ort.lat, ort.lon, { nacht, monat: d.getMonth() + 1, hoch: innerHeight > innerWidth, ...(ort.weit ? { weit: ort.weit } : {}) }); } catch (e) { return false; } if (!L.length) return false;
  strasseZu(); let i = -1, t = 0, weg = false, lauf = 0, ruht = false; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buehne = h('div', { class: 's-buehne', 'aria-hidden': 'true' }), titel = h('h1', { text: ort.name }), satz = h('p', { class: 's-satz', text: ort.text || '' }), nach = h('a', { class: 's-nach', target: '_blank', rel: 'noopener noreferrer' }), punkt = h('div', { class: 's-lauf', 'aria-hidden': 'true' }), wege = h('nav', { class: 's-wege', 'aria-label': 'Weiter zu' });
  const el = h('section', { class: 'strasse', 'aria-label': 'Echte Aufnahmen: ' + ort.name, tabindex: '-1' }, buehne, h('div', { class: 's-kopf' }, h('button', { class: 's-zu', type: 'button', 'aria-label': 'Schliessen', text: 'Schliessen', onclick: () => zu() })), h('div', { class: 's-fuss' }, titel, satz, punkt, nach, wege));
  punkt.append(...L.map(() => h('i')));
  function zu(ohne = false) { if (weg) return; weg = true; raum.zu(); removeEventListener('hashchange', fort); if (offen === selbst && OS.space && OS.space.hold) OS.space.hold(false); clearTimeout(t); removeEventListener('keydown', taste); document.removeEventListener('visibilitychange', sicht); el.dataset.weg = ''; delete document.body.dataset.strasse; setTimeout(() => el.remove(), 400); if (offen === selbst) offen = null; if (!ohne && danach) danach(); }
  const lade = b => new Promise((ja, nein) => { const m = new Image(); m.crossOrigin = 'anonymous'; m.decoding = 'async'; m.referrerPolicy = 'no-referrer'; m.onload = () => ja(m); m.onerror = nein; m.src = b.url; });
  async function zeige(n, r = 1) { clearTimeout(t); const nr = ++lauf; let m = null; for (let v = 0; v < L.length && !m; v++, n += r) { const k = (n + L.length * 9) % L.length; try { m = await lade(L[k]); i = k; } catch (e) {} if (weg || nr !== lauf) return false; } if (!m) return false;
    const b = L[i], alt = [...buehne.children]; m.className = 's-bild'; m.dataset.art = raum.an ? 'ruhe' : still ? 'still' : innerHeight > innerWidth && b.quer ? 'quer' : 'hoch'; m.dataset.r = i % 2; m.style.setProperty('--s', dauer + 1600 + 'ms'); m.alt = ''; buehne.append(m); requestAnimationFrame(() => requestAnimationFrame(() => { m.dataset.da = ''; })); setTimeout(() => alt.forEach(x => { if (x !== raum.bild) x.remove(); }), 1500); raum.zeig(b.url, m, () => nr === lauf && !weg);
    nach.textContent = `${zeitwort(b.zeit)}. Foto: ${b.wer}, ${b.lizenz}`; nach.href = b.seite; nach.setAttribute('aria-label', `${b.name}. Aufgenommen ${zeitwort(b.zeit)}. Foto von ${b.wer}, Lizenz ${b.lizenz}. Öffnet die Quelle.`); [...punkt.children].forEach((x, k) => { x.toggleAttribute('data-an', k === i); }); if (!ruht) t = setTimeout(() => zeige(i + 1), raum.an ? 15000 : raum.rechnet ? 26000 : dauer); if (L.length > 1) lade(L[(i + 1) % L.length]).then(x => raum.vor(L[(i + 1) % L.length].url, x)).catch(() => {}); return true; }
  const raum = betrete(buehne, { still, beruehrt() { clearTimeout(t); if (!ruht) t = setTimeout(() => zeige(i + 1), 20000); } });
  const fort = () => zu(true); addEventListener('hashchange', fort); const taste = e => { if (e.key === 'Escape') zu(); if (e.key === 'ArrowRight') zeige(i + 1); if (e.key === 'ArrowLeft') zeige(i - 1, -1); }, sicht = () => { if (document.hidden) clearTimeout(t); else if (!ruht) t = setTimeout(() => zeige(i + 1), dauer); };
  let x0 = 0, y0 = 0, t0 = 0; buehne.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; }); buehne.addEventListener('pointerup', e => { const dx = e.clientX - x0, dy = e.clientY - y0; const schnell = e.timeStamp - t0 < 260; if (raum.an && !schnell) return; if (dy > 90 && dy > Math.abs(dx)) return zu(); if (Math.abs(dx) > 40) return void zeige(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { ruht = !ruht; el.toggleAttribute('data-ruht', ruht); clearTimeout(t); if (!ruht) zeige(i + 1); } });
  const selbst = { zu, bilder: L, ort }; offen = selbst; if (OS.space && OS.space.hold) OS.space.hold(true); document.body.append(el); document.body.dataset.strasse = ''; if (OS.fliege && flugGeht(ort)) tueren = [['Von oben', s => { s.zu(true); OS.fliege(ort, tueren.slice(1)); }], ...tueren]; wege.append(...tueren.map(([n, f]) => h('button', { type: 'button', text: n, onclick: () => f(selbst) }))); addEventListener('keydown', taste); document.addEventListener('visibilitychange', sicht);
  const da = await zeige(0); if (!da && !weg && lauf === 1) { zu(true); return false; } el.dataset.da = ''; el.focus({ preventScroll: true }); return selbst;
}
