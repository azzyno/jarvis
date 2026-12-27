/* VERSTANDEN: Nach einem kurdischen Satz steht da, was JARVIS gehört hat. Stimmt es nicht, wählt der Boss die richtige Lesart oder schreibt sie. Daraus lernt das Gehör seine Wörter, und die Trefferzahl ist echt gezählt. */
import { h } from './dom.js';
const W = t => String(t || '').toLowerCase().match(/[\p{L}][\p{L}']{1,24}/gu) || [];
/** Neue Zählung nach einem bestätigten oder berichtigten Satz. Rein, unit-getestet. */
export function gezaehlt(alt, gehoert, richtig) { const s = { saetze: 0, richtig: 0, worte: [], ...(alt || {}) }, g = W(gehoert).join(' '), r = W(richtig); s.saetze++; if (g === r.join(' ')) s.richtig++; else { const da = new Set(W(gehoert)); s.worte = [...new Set([...r.filter(w => !da.has(w)), ...s.worte])].slice(0, 300); } return s; }
export function verstanden(me, m, { store, bus, sende }) {
  const L = (m.lesarten || []).filter(x => x !== m.gehoert).slice(0, 5), merke = r => { const s = gezaehlt(store.read('gehoer'), m.gehoert, r); store.write('gehoer', s); if (bus) bus.emit('gehoer:gelernt', s.worte); }, zu = () => liste.remove(), nimm = t => { merke(t); zu(); knopf.remove(); sende(t); };
  const feld = h('input', { type: 'text', 'aria-label': 'Richtiger Satz', placeholder: 'oder schreib ihn', autocapitalize: 'off', lang: 'ku', onkeydown: e => { if (e.key === 'Enter' && feld.value.trim()) nimm(feld.value.trim()); } }), liste = h('div', { class: 'vs-liste' }, ...L.map(x => h('button', { type: 'button', text: x, onclick: () => nimm(x) })), feld);
  const knopf = h('span', { class: 'vs-knopf' }, h('button', { type: 'button', text: 'Stimmt', onclick: () => { merke(m.gehoert); knopf.remove(); } }), h('button', { type: 'button', text: 'Stimmt nicht', onclick: () => { knopf.replaceChildren(); me.after(liste); } }));
  me.textContent = `Verstanden: ${m.gehoert} `; me.append(knopf); return zu;
}
