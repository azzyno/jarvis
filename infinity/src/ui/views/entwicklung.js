/* Entwicklungsübersicht: jedes Kapitel der Direktive mit dem Stand, der wirklich im Code steht. Quelle: data/entwicklung.json, erzeugt aus DIREKTIVE.md. */
import { h } from '../dom.js';
const NAME = { steht: 'steht', teilweise: 'zum Teil', wartet: 'wartet auf dich', offen: 'offen' };
export async function mount(root) {
  const d = await (await fetch('data/entwicklung.json', { cache: 'no-cache' })).json(), n = s => d.module.filter(m => m.s === s).length;
  const A = d.module.flatMap(m => m.a), z = k => A.filter(a => a[1] === k).length, von = m => m.a.filter(a => a[1] === 'steht').length; void n;
  root.append(h('section', { class: 'space', 'aria-labelledby': 'dh' }, h('h1', { class: 'title', id: 'dh', text: `${z('steht')} von ${A.length}` }), h('p', { class: 'muted lead-s', text: `Anforderungen aus deinen ${d.module.length} Kapiteln stehen. ${z('teilweise')} zum Teil, ${z('wartet')} brauchen etwas von dir, ${z('offen')} sind offen. Stand ${new Date(d.stand + 'T12:00:00').toLocaleDateString('de-CH', { day: 'numeric', month: 'long' })}.` }), h('div', { class: 'stand', 'aria-hidden': 'true' }, d.module.map(m => h('i', { style: { '--v': von(m) / m.a.length, '--t': (von(m) + m.a.filter(a => a[1] === 'teilweise').length) / m.a.length } }))),
    h('div', { class: 'rows' }, d.module.map(m => h('details', { class: 'kap', 'data-s': m.s }, h('summary', {}, h('b', { text: m.t }), h('span', { text: `${von(m)} von ${m.a.length}` })), h('ul', { class: 'anf' }, m.a.map(([t, s]) => h('li', { 'data-s': s }, h('span', { text: t }), h('i', { text: NAME[s] })))))))));
  return { unmount() {} };
}
