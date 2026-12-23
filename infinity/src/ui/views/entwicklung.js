/* Entwicklungsübersicht: jedes Kapitel der Direktive mit dem Stand, der wirklich im Code steht. Quelle: data/entwicklung.json, erzeugt aus DIREKTIVE.md. */
import { h } from '../dom.js';
const NAME = { steht: 'steht', teilweise: 'zum Teil', wartet: 'wartet auf dich', offen: 'offen' };
export async function mount(root) {
  const d = await (await fetch('data/entwicklung.json', { cache: 'no-cache' })).json(), n = s => d.module.filter(m => m.s === s).length;
  root.append(h('section', { class: 'space', 'aria-labelledby': 'dh' }, h('h1', { class: 'title', id: 'dh', text: `${n('steht')} von ${d.module.length} Kapiteln stehen` }), h('p', { class: 'muted lead-s', text: `${n('teilweise')} zum Teil, ${n('wartet')} warten auf dich, ${n('offen')} offen. Stand ${new Date(d.stand + 'T12:00:00').toLocaleDateString('de-CH', { day: 'numeric', month: 'long' })}.` }), h('div', { class: 'stand', 'aria-hidden': 'true' }, d.module.map(m => h('i', { 'data-s': m.s }))),
    h('div', { class: 'rows' }, d.module.map(m => h('details', { class: 'kap', 'data-s': m.s }, h('summary', {}, h('b', { text: m.t }), h('span', { text: NAME[m.s] })), m.da && h('p', { text: m.da }), m.fehlt && h('p', { class: 'muted', text: 'Als Nächstes: ' + m.fehlt }))))));
  return { unmount() {} };
}
