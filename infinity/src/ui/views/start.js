/* STARTSEITE · Erdkugel, Uhrzeit, Datum, Begrüssung. Sonst nichts. Bedienung liegt in der Glasleiste, alles andere in der Seitenleiste. */
import { h } from '../dom.js';
import { OS } from '../../os.js';
export async function mount(root) {
  const uhr = h('time', { class: 'st-uhr' }), tag = h('span', { class: 'st-tag' });
  root.append(h('section', { class: 'start', 'aria-label': 'Startseite' }, h('div', { class: 'st-zeit' }, uhr, tag), h('h1', { class: 'st-gruss', text: 'Willkommen, Boss' })));
  let t = 0; const zeig = () => { const d = new Date(); uhr.textContent = d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }); tag.textContent = d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }); clearTimeout(t); t = setTimeout(zeig, 60000 - Date.now() % 60000 + 30); }; zeig();
  const wach = () => { if (!document.hidden) zeig(); }; document.addEventListener('visibilitychange', wach);
  if (OS.himmel) OS.himmel.wechsel();
  return { unmount() { clearTimeout(t); document.removeEventListener('visibilitychange', wach); } };
}
