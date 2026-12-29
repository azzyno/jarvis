/* REDE: Das Gespräch läuft in jeder Ansicht weiter. Ausserhalb des Raums stehen Worte und Bilder als Untertitel über dem, was gerade offen ist. */
import { h } from './dom.js';
import { bild } from './bild.js';
import { verstanden } from './verstanden.js';
import { OS } from '../os.js';
export function createRede({ bus, voice, go }) {
  const me = h('p', { class: 'rd-ich' }), say = h('p', { class: 'rd-er' }), figur = h('div', { class: 'rd-bild' }), zu = h('button', { type: 'button', class: 'rd-zu', 'aria-label': 'Untertitel schliessen', text: '×', onclick: () => leer() }), el = h('aside', { class: 'rede glasig', 'data-glas': '3', 'aria-live': 'polite', hidden: true }, zu, figur, me, say); document.body.append(el);
  let t = 0, vsZu = null; const hier = () => !['raum', 'gespraeche', 'fahren', 'karte', 'geld', 'evolution', 'studio', 'post'].includes(document.body.dataset.route), zeig = () => { if (el.hidden) { el.hidden = false; document.body.dataset.redet = ''; } if (OS.himmel) OS.himmel.glasNeu(700); clearTimeout(t); }, leer = () => { clearTimeout(t); el.hidden = true; delete document.body.dataset.redet; if (OS.himmel) OS.himmel.glasNeu(700); me.textContent = say.textContent = ''; figur.replaceChildren(); }, spaeter = () => { clearTimeout(t); t = setTimeout(() => (voice.speaking() ? spaeter() : leer()), 14000); };
  /* Führt die Antwort in eine andere Ansicht, kommt sie als Untertitel mit */
  let letzte = null; bus.on('ai:message', m => { letzte = m.role === 'assistant' ? { t: m.content, am: Date.now() } : null; }); bus.on('route', () => setTimeout(() => { if (hier() && el.hidden && letzte && Date.now() - letzte.am < 12000) { zeig(); say.textContent = letzte.t; spaeter(); } }, 350));
  bus.on('ai:message', m => { if (!hier()) return; zeig(); if (m.role === 'user') { figur.replaceChildren(); say.textContent = ''; me.textContent = m.content; return; } say.textContent = m.content; me.textContent = ''; if (vsZu) { vsZu(); vsZu = null; } if (m.gehoert) vsZu = verstanden(me, m, { store: OS.store, bus: OS.bus, sende: t => OS.ai.send(t, { ersetzt: true }) }); if (m.wahl) say.append(' ', ...m.wahl.map(w => h('button', { class: 'act', type: 'button', text: w.text, onclick: () => { leer(); w.run(); } }))); if (m.action) say.append(' ', h('button', { class: 'act', type: 'button', text: m.action.text, onclick: () => { leer(); m.action.run(); } })); if (!m.gesprochen && (!m.error || voice.talking())) voice.antwort(m); spaeter(); });
  bus.on('ai:satz', m => { if (!hier()) return; zeig(); say.textContent = m.alles; });
  bus.on('ai:zwischen', m => { if (!hier()) return; zeig(); say.textContent = m.text; });
  bus.on('rede:zu', leer); bus.on('karte', k => { if (document.body.dataset.route === 'raum') return; if (k.art === 'tagesplan') { if (document.body.dataset.route !== 'tag') { OS.planDa = k.daten; go('#/tag'); } return; } if (k.art === 'bild' && k.daten.punkte && k.daten.punkte.length) { zeig(); figur.replaceChildren(bild(k.daten)); } });
  bus.on('voice:interim', x => { if (hier()) { zeig(); me.textContent = x; } }); bus.on('route', () => { if (!hier()) leer(); });
  return { leer };
}
