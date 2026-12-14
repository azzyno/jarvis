/* Welten: Übersicht der geplanten Bereiche. Ehrlich markiert – nichts wird vorgetäuscht.
   Persönliche Inhalte (Fahrzeug, Unternehmen, Orte) kommen später nur aus dem verschlüsselten Tresor, nie aus öffentlichem Code. */
import { h } from '../dom.js';

export const WORLDS = [
  { id: 'alltag', name: 'Alltag', c: ['#cfeeff', '#3d8fd1'], phase: 2, desc: 'Dein Tag: Wetter, Arbeitsweg, beste Abfahrt, Erinnerungen.', old: ['Tagesbriefing', 'Abfahrtsberatung mit Winterreserve', 'Erinnerungen'] },
  { id: 'gedaechtnis', name: 'Gedächtnis', c: ['#f4efe9', '#8a7fa3'], phase: 2, desc: 'Verschlüsselter Tresor. JARVIS merkt sich nur, was du freigibst.', old: ['Passkey-Anmeldung', 'Verschlüsseltes Gedächtnis', 'Verbindungen', 'Protokoll'] },
  { id: 'intelligenz', name: 'Intelligenz', c: ['#e7ebf0', '#5a6b80'], phase: 3, desc: 'Nachrichten, Weltlage, Recherche und Simulationen – mit Quellen.', old: ['Nachrichtensuche', 'Weltlage', 'Kurdistan-Lage', 'Erkunden (Wikipedia)', 'Simulationslabor'] },
  { id: 'stimme', name: 'Stimme', c: ['#9fd8ff', '#1f4f7a'], phase: 3, desc: 'Tiefe, ruhige Stimme und Spracheingabe.', old: ['Sprachausgabe (Gemini)', 'Gerätestimme als Rückfall', 'Siri-Kurzbefehl'] },
  { id: 'erde', name: 'Erde', c: ['#a8e0ff', '#2a6f9e'], phase: 4, desc: 'Lebende 3D-Erde – neu gebaut, mit festem Speicherbudget.', old: ['3D-Bern (Google 3D / swisstopo)', 'Verkehr, Flugzeuge, Satelliten', 'Webcams', 'Wetter in der Szene'] },
  { id: 'garage', name: 'Garage', c: ['#ffffff', '#8a94a3'], phase: 5, desc: 'Dein Fahrzeug als Präsentation – Details nur aus dem Tresor.', old: ['3D-Fahrzeug mit verbindlicher Felgenvorlage', 'Präsentation, Licht, Foto', 'Fahrzeugdaten'] },
  { id: 'finanzen', name: 'Finanzen', c: ['#f0e6cf', '#8a7a52'], phase: 6, desc: 'Märkte und Portfolio – Handel nur als Simulation.', old: ['Kurse', 'Portfolio-Übersicht', 'Marktsuche'] },
  { id: 'universum', name: 'Universum', c: ['#d9d2f3', '#3b3366'], phase: 7, desc: 'Weltraum, Missionen und Satelliten in Echtzeit.', old: ['Missionskontrolle', 'Planeten', 'Satelliten'] },
];

export async function mount(root, { params }) {
  const id = params[0];
  const w = WORLDS.find(x => x.id === id);
  if (w) {
    root.append(h('section', { 'aria-labelledby': 'wt' },
      h('a', { class: 'btn', href: '#/welten', text: '← Alle Welten' }),
      h('div', { class: 'panel glass', style: { marginTop: '14px' } },
        h('div', { class: 'orb', style: { '--c1': w.c[0], '--c2': w.c[1] } }),
        h('p', { class: 'eyebrow', text: `Phase ${w.phase} · geplant` }),
        h('h1', { class: 'h1', id: 'wt', text: w.name }),
        h('p', { class: 'muted', text: w.desc }),
        h('h2', { class: 'h2', text: 'Wird aus dem bisherigen JARVIS übernommen', style: { marginTop: '18px' } }),
        h('ul', { class: 'muted' }, w.old.map(o => h('li', { text: o }))),
        h('p', { class: 'small muted', text: 'Bis diese Welt in INFINITY fertig und abgenommen ist, bleibt sie im bisherigen JARVIS verfügbar.' }),
        h('a', { class: 'btn primary', href: '../2080/', text: 'Im bisherigen JARVIS öffnen' }))));
    return;
  }
  root.append(h('section', { 'aria-labelledby': 'wh' },
    h('p', { class: 'eyebrow', text: 'Welten' }),
    h('h1', { class: 'h1', id: 'wh', text: 'Deine Welten.' }),
    h('p', { class: 'muted', style: { margin: '0 0 18px', maxWidth: '60ch' }, text: 'Jede Welt entsteht in einer eigenen Phase und lädt erst, wenn du sie öffnest. Fällt eine aus, läuft alles andere weiter.' }),
    h('div', { class: 'worlds' }, WORLDS.map(w => h('a', { class: 'world glass', href: '#/welten/' + w.id, 'aria-label': `${w.name}, Phase ${w.phase}, geplant` },
      h('div', {}, h('div', { class: 'orb', style: { '--c1': w.c[0], '--c2': w.c[1] } }), h('h3', { text: w.name }), h('p', { text: w.desc })),
      h('span', { class: 'tag', text: `Phase ${w.phase} · geplant` }))))));
}
