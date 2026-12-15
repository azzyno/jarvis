/* Welt-Vorraum: jede noch nicht entwickelte Welt öffnet sich räumlich und ist eindeutig gekennzeichnet. */
import { h } from '../dom.js';
import { unfold } from '../liquid.js';
import { worldById } from '../worlds-data.js';
import { OS } from '../../os.js';

export async function mount(root, { params }) {
  if (params[0] === 'erde') { const { mountEarth } = await import('../../world/earth.js'); return mountEarth(root); }
  const w = worldById(params[0]);
  if (!w) {
    root.append(h('section', { class: 'space' }, h('div', { class: 'fault glass' }, h('p', { class: 'eyebrow', text: 'Unbekannt' }), h('h2', { text: 'Diese Welt gibt es nicht.' }), h('a', { class: 'liquid-btn primary', href: '#/', text: 'Zur Zentrale' }))));
    return;
  }
  const { bus, feedback } = OS;
  document.documentElement.style.setProperty('--accent', w.c1);
  const more = h('button', { class: 'liquid-btn', type: 'button', text: 'Was hier entsteht' });
  const orb = h('div', { class: 'glassball space-orb', style: { '--c1': w.c1, '--c2': w.c2, viewTransitionName: 'world-orb' }, 'aria-hidden': 'true' });
  root.append(h('section', { class: 'space', 'aria-labelledby': 'wt' },
    orb,
    h('p', { class: 'eyebrow', text: 'Welt' }),
    h('h1', { class: 'title', id: 'wt', text: w.name }),
    h('span', { class: 'badge', 'data-s': 'IN ENTWICKLUNG', text: 'IN ENTWICKLUNG' }),
    h('p', { class: 'muted', style: { maxWidth: '36ch', margin: '0' }, text: w.desc }),
    h('div', { class: 'actions' }, more, h('a', { class: 'liquid-btn', href: '../2080/', text: 'Im bisherigen JARVIS öffnen' })),
    h('p', { class: 'muted', style: { fontSize: '12px', maxWidth: '40ch' }, text: 'Diese Welt folgt in einer späteren Phase. Bis dahin bleibt sie im bisherigen JARVIS verfügbar.' })));
  more.addEventListener('click', () => unfold(more, sh => sh.append(
    h('p', { class: 'eyebrow', text: w.name }), h('h2', { text: 'Was hier entsteht' }),
    h('p', { class: 'lead', text: 'Geplant für eine spätere Phase. Noch nichts davon ist in INFINITY aktiv.' }),
    h('ul', { class: 'list' }, w.coming.map(c => h('li', { text: c }))),
    h('div', { style: { marginTop: '12px' } }, h('span', { class: 'badge', 'data-s': 'IN ENTWICKLUNG', text: 'IN ENTWICKLUNG' }))), { label: 'Was in ' + w.name + ' entsteht', bus, feedback }));
  return { unmount() { document.documentElement.style.removeProperty('--accent'); } };
}
