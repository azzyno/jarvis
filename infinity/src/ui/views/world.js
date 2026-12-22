/* Welt-Vorraum: jede noch nicht entwickelte Welt öffnet sich räumlich und ist eindeutig gekennzeichnet. */
import { h } from '../dom.js';
import { unfold } from '../liquid.js';
import { worldById } from '../worlds-data.js';
import { OS } from '../../os.js';

export async function mount(root, { params }) {
  if (params[0] === 'erde') { const { mountEarth } = await import('../../world/earth.js'); return mountEarth(root); }
  const own = { alltag: () => import('./day.js'), projekte: () => import('./forge.js'), intelligenz: () => import('./intel.js'), finanzen: () => import('./markets.js'), universum: () => import('./sky.js'), immobilien: () => import('./property.js'), zukunft: () => import('./future.js'), kern: () => import('./kern.js'), nexora: () => import('./venture.js'), musik: () => import('./venture.js') }[params[0]];
  if (own) { const c = worldById(params[0]).c1, r = document.documentElement.style; r.setProperty('--accent', c); let v = null; try { v = await (await own()).mount(root, { kind: params[0] }); } catch (e) { r.removeProperty('--accent'); throw e; } return { unmount() { r.removeProperty('--accent'); v && v.unmount && v.unmount(); } }; }
  const w = worldById(params[0]);
  if (!w) {
    root.append(h('section', { class: 'space' }, h('div', { class: 'fault glass' }, h('p', { class: 'eyebrow', text: 'Unbekannt' }), h('h2', { text: 'Diese Welt gibt es nicht.' }), h('a', { class: 'liquid-btn primary', href: '#/', text: 'Zur Zentrale' }))));
    return;
  }
  const { bus, feedback } = OS;
  document.documentElement.style.setProperty('--accent', w.c1);
  const more = h('button', { class: 'liquid-btn', type: 'button', text: 'Was hier entsteht' });
  root.append(h('section', { class: 'space', 'aria-labelledby': 'wt' },
    h('p', { class: 'eyebrow', text: 'Raum' }),
    h('h1', { class: 'title', id: 'wt', text: w.name }),
    h('span', { class: 'badge', 'data-s': 'IN ENTWICKLUNG', text: 'IN ENTWICKLUNG' }),
    h('p', { class: 'muted', style: { maxWidth: '36ch', margin: '0' }, text: w.desc }),
    h('div', { class: 'actions' }, more, w.id === 'garage' && h('a', { class: 'liquid-btn', href: '../?zentrale=fahrzeuge', text: 'Fahrzeuge öffnen (Face ID)' })),
    h('p', { class: 'muted', style: { fontSize: '12px', maxWidth: '40ch' }, text: 'Dieser Raum folgt in einer späteren Phase.' })));
  more.addEventListener('click', () => unfold(more, sh => sh.append(
    h('p', { class: 'eyebrow', text: w.name }), h('h2', { text: 'Was hier entsteht' }),
    h('p', { class: 'lead', text: 'Geplant für eine spätere Phase. Noch nichts davon ist in INFINITY aktiv.' }),
    h('ul', { class: 'list' }, w.coming.map(c => h('li', { text: c }))),
    h('div', { style: { marginTop: '12px' } }, h('span', { class: 'badge', 'data-s': 'IN ENTWICKLUNG', text: 'IN ENTWICKLUNG' }))), { label: 'Was in ' + w.name + ' entsteht', bus, feedback }));
  return { unmount() { document.documentElement.style.removeProperty('--accent'); } };
}
