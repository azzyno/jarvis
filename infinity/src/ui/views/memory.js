/* Gedächtnis: alles einsehbar, alles löschbar. */
import { h, toast } from '../dom.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { memory, store, bus } = OS; if (!memory) throw new Error('Das Gedächtnis konnte nicht starten.');
  const box = h('div', { class: 'rows' }), foot = h('div', { class: 'actions' });
  function draw() {
    const on = store.settings().memoryConsent, l = memory.list();
    box.replaceChildren(...(l.length ? l.map(f => h('div', { class: 'row' }, h('div', {}, h('b', { text: f.text }), h('small', { text: `${f.kategorie} · ${new Date(f.am).toLocaleDateString('de-CH')}` })), h('button', { class: 'x', type: 'button', 'aria-label': 'Vergessen: ' + f.text, text: '×', onclick: () => memory.remove(f.id) }))) : [h('p', { class: 'muted', text: on ? 'Noch nichts gemerkt. Sag zum Beispiel: Merk dir, dass ich Kaffee schwarz trinke.' : 'Das Gedächtnis ist aus. Ohne deine Zustimmung merke ich mir nichts.' })]));
    let sure = false; foot.replaceChildren(h('button', { class: 'liquid-btn' + (on ? '' : ' primary'), type: 'button', text: on ? 'Gedächtnis ausschalten' : 'Gedächtnis einschalten', onclick: () => { store.set({ memoryConsent: !on }); draw(); } }),
      l.length ? h('button', { class: 'liquid-btn', type: 'button', text: 'Alles vergessen', onclick: e => { if (!sure) { sure = true; e.currentTarget.textContent = 'Wirklich alles löschen?'; return; } memory.clear(); toast('Alles vergessen'); } }) : '');
  }
  root.append(h('section', { class: 'space', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Gedächtnis' }), h('h1', { class: 'title', id: 'wt', text: 'Was ich über dich weiss' }), h('p', { class: 'muted lead-s', text: 'Bleibt auf diesem Gerät. Passende Notizen gehen mit deiner Frage an das Sprachmodell.' }), h('div', { class: 'panel glass' }, box), foot));
  draw(); const off = bus.on('fakten', draw); return { unmount: off };
}
