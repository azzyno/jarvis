/* ORTE VON OBEN · Namen, ein Feld, sonst nichts. Das 3D-Modell lädt erst, wenn er einen Ort wählt. */
import { h, toast } from '../dom.js';
import { OS } from '../../os.js';
import { FOTOORTE, STAEDTE } from '../../stadt/orte.js';
import { IN_CH } from '../../stadt/schweizdaten.js';
export async function mount(root) {
  const L = [...Object.values(STAEDTE).map(c => ({ ...c.stationen[c.start], name: c.name })), ...Object.values(FOTOORTE)], feld = h('input', { type: 'search', placeholder: 'Jeder Ort in der Schweiz', 'aria-label': 'Ort suchen', maxlength: 60, enterkeyhint: 'go' });
  const flieg = async (o, b) => { if (b) b.dataset.laedt = ''; if (!await OS.fliege(o)) toast('Dieses Gerät zeigt gerade kein 3D.'); if (b) delete b.dataset.laedt; };
  root.append(h('section', { class: 'space seite', 'aria-labelledby': 'orh' }, h('h1', { class: 'title', id: 'orh', text: 'Orte von oben' }), h('p', { class: 'lead-s', text: 'Echtes Gelände, echte Häuser, vermessen vom Bund. Zieh mit dem Finger.' }), h('form', { class: 'feld', onsubmit: async e => { e.preventDefault(); const q = feld.value.trim(); if (q.length < 2) return; feld.blur(); const o = await import('./karte.js').then(m => m.findeOrt(q)).catch(() => null); if (!o) return toast(`«${q}» finde ich nicht.`); if (!IN_CH(o.lat, o.lon)) { OS.schauziel = o; toast('Das 3D-Modell gibt es nur für die Schweiz. Hier ist die Karte.', 5000); return OS.go('#/karte'); } flieg({ name: o.name, text: '', lat: o.lat, lon: o.lon }); } }, feld), h('div', { class: 'rows' }, ...L.map(o => h('button', { class: 'row w-wahl', type: 'button', onclick: e => flieg(o, e.currentTarget) }, h('div', {}, h('b', { text: o.name }), h('small', { text: (o.text || '').split(/(?<=\.)\s/)[0] })), h('span'))))));
}
