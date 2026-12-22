/* Finanzen: Märkte mit Zeitstempel und Quelle. Kein Handel, keine Empfehlungen. */
import { h, badge, toast } from '../dom.js';
import { sparkline, fmt } from '../module.js';
import { symbol } from '../../mind/live.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { live, store } = OS; let gone = false, own = (store.read('kurse') || []).filter(s => typeof s === 'string').slice(0, 11);
  const grid = h('div', { class: 'quotes' }), mine = h('div', { class: 'quotes' }), meta = h('p', { class: 'muted small', 'aria-live': 'polite' }), inp = h('input', { class: 'field', type: 'text', id: 'sym', maxlength: '40', placeholder: 'Nvidia, UBS oder Kürzel', 'aria-label': 'Aktie hinzufügen' });
  const card = (k, del) => { const up = k.pct > 0, z = k.zeit && new Date(k.zeit);
    return h('article', { class: 'quote glass', 'data-dir': k.pct == null ? '' : up ? 'up' : k.pct < 0 ? 'down' : '' }, h('header', {}, h('b', { text: k.n }), del && h('button', { class: 'x', type: 'button', 'aria-label': k.n + ' entfernen', text: '×', onclick: () => { own = own.filter(s => s !== k.s); store.write('kurse', own); draw(); } })),
      k.kurs == null ? h('p', { class: 'muted small', text: 'Kein Kurs erhältlich' }) : [h('span', { class: 'q-num', text: `${fmt(k.kurs, k.kurs < 10 ? 4 : 2)}` }), h('span', { class: 'q-pct', text: k.pct == null ? '' : `${up ? '▲ +' : k.pct < 0 ? '▼ ' : ''}${fmt(k.pct)} %` }), sparkline((k.serie || []).map(p => p[1]), 160, 40), h('small', { class: 'muted', text: [k.w, z && z.toLocaleString('de-CH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · ') })]); };
  async function draw() {
    try { const d = await live.quotes(); if (gone) return; grid.replaceChildren(...d.kurse.map(k => card(k))); meta.replaceChildren(badge('VERZÖGERT'), ' ' + d.quelle); }
    catch (e) { if (!gone) { meta.replaceChildren(badge('OFFLINE'), ' ' + e.message); if (!grid.children.length) grid.replaceChildren(h('p', { class: 'muted', text: 'Kurse sind gerade nicht erreichbar.' })); } }
    const r = await Promise.all(own.map(s => live.quotes(s).then(d => d.kurse[0], () => ({ s, n: s, kurs: null })))); if (!gone) mine.replaceChildren(...r.map(k => card(k, true)));
  }
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Finanzen' }), h('h1', { class: 'title', id: 'wt', text: 'Märkte' }), meta, grid,
    h('h2', { class: 'sub', text: 'Deine Auswahl' }), mine, h('form', { class: 'inline big', onsubmit: e => { e.preventDefault(); const s = symbol(inp.value); if (!s) return toast('Das kenne ich nicht. Nimm das Börsenkürzel, zum Beispiel UBSG.SW.'); if (!own.includes(s)) { own = [...own, s].slice(0, 11); store.write('kurse', own); } inp.value = ''; draw(); } }, inp, h('button', { class: 'liquid-btn primary', type: 'submit', text: 'Hinzufügen' })),
    h('p', { class: 'muted small', text: 'Nur zur Information, keine Anlageberatung. Dein Saxo-Depot ist hier noch nicht verbunden.' })));
  draw(); const t = setInterval(() => { if (!document.hidden) draw(); }, 90e3);
  return { unmount() { gone = true; clearInterval(t); } };
}
