/* Gedächtnis: alles einsehbar, alles löschbar. */
import { h, toast } from '../dom.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { memory, store, bus } = OS; if (!memory) throw new Error('Das Gedächtnis konnte nicht starten.');
  const T = OS.talks, W = OS.wachen, tbox = h('div', { class: 'rows' }), wbox = h('div', { class: 'rows' }), box = h('div', { class: 'rows' }), foot = h('div', { class: 'actions' });
  function draw() {
    const on = store.settings().memoryConsent, l = memory.list();
    box.replaceChildren(...(l.length ? l.map(f => h('div', { class: 'row' }, h('div', {}, h('b', { text: f.text }), h('small', { text: `${f.kategorie} · ${new Date(f.am).toLocaleDateString('de-CH')}` })), h('button', { class: 'x', type: 'button', 'aria-label': 'Vergessen: ' + f.text, text: '×', onclick: () => memory.remove(f.id) }))) : [h('p', { class: 'muted', text: on ? 'Noch nichts gemerkt. Sag zum Beispiel: Merk dir, dass ich Kaffee schwarz trinke.' : 'Das Gedächtnis ist aus. Ohne deine Zustimmung merke ich mir nichts.' })]));
    const tl = T ? T.list().slice(0, 30) : []; tbox.replaceChildren(...(tl.length ? tl.map(x => h('div', { class: 'row' }, h('div', {}, h('b', { text: x.f }), h('small', { text: `${new Date(x.am).toLocaleDateString('de-CH')} · ${x.a}` })), h('button', { class: 'x', type: 'button', 'aria-label': 'Vergessen: ' + x.f, text: '×', onclick: () => T.remove(x.id) }))) : [h('p', { class: 'muted', text: on ? 'Noch keine. Ab jetzt merke ich mir, worüber wir gesprochen haben.' : 'Ohne Zustimmung merke ich mir keine Gespräche.' })]));
    const wl = W ? W.list() : []; wbox.replaceChildren(...(wl.length ? wl.map(x => h('div', { class: 'row' }, h('div', {}, h('b', { text: x.name }), h('small', { text: (x.wert != null ? `Meldung ${x.ueber ? 'über' : 'unter'} ${x.wert.toLocaleString('de-CH')}` : 'Meldung ab 3 Prozent am Tag') + (x.kurs ? ` · zuletzt ${x.kurs.toLocaleString('de-CH')}` : '') })), h('button', { class: 'x', type: 'button', 'aria-label': 'Nicht mehr beobachten: ' + x.name, text: '×', onclick: () => W.remove(x.id) }))) : [h('p', { class: 'muted', text: 'Nichts. Sag zum Beispiel: Beobachte Bitcoin und melde dich über 100000.' })]));
    let sure = false; foot.replaceChildren(h('button', { class: 'liquid-btn' + (on ? '' : ' primary'), type: 'button', text: on ? 'Gedächtnis ausschalten' : 'Gedächtnis einschalten', onclick: () => { store.set({ memoryConsent: !on }); draw(); } }),
      l.length || tl.length ? h('button', { class: 'liquid-btn', type: 'button', text: 'Alles vergessen', onclick: e => { if (!sure) { sure = true; e.currentTarget.textContent = 'Wirklich alles löschen?'; return; } memory.clear(); T && T.clear(); toast('Alles vergessen'); } }) : '');
  }
  root.append(h('section', { class: 'space', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Gedächtnis' }), h('h1', { class: 'title', id: 'wt', text: 'Was ich über dich weiss' }), h('p', { class: 'muted lead-s', text: 'Bleibt auf diesem Gerät. Passende Notizen und Gespräche gehen mit deiner Frage an das Sprachmodell.' }), h('div', { class: 'panel glass' }, box), foot, h('h2', { text: 'Frühere Gespräche' }), h('div', { class: 'panel glass' }, tbox), h('h2', { text: 'Was ich beobachte' }), h('div', { class: 'panel glass' }, wbox)));
  draw(); const offs = [bus.on('fakten', draw), bus.on('gespraeche', draw), bus.on('wachen', draw)]; return { unmount: () => offs.forEach(f => f()) };
}
