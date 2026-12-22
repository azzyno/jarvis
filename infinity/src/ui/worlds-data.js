/* Die Welten von JARVIS INFINITY. Noch nicht entwickelte Welten sind eindeutig gekennzeichnet.
   Keine persönlichen Daten: Inhalte kommen später ausschliesslich aus dem verschlüsselten Tresor. */
export const WORLDS = [
  { id: 'erde', name: 'Erde', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Der Planet frei im Raum, Bern in 3D, lebende Strassen – Phase 3.', coming: ['Bern und die Welt in 3D, ruhig und stabil', 'Wetter, Verkehr, Flugzeuge und Webcams', 'Tag und Nacht wie draussen'] },
  { id: 'intelligenz', name: 'Intelligenz', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Weltlage und Recherche mit Quellen.', coming: ['Lagebild mit Quellenangaben', 'Recherche auf Zuruf', 'Simulationen mit Annahmen'] },
  { id: 'alltag', name: 'Alltag', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Briefing, Aufgaben und Erinnerungen.', coming: ['Tagesbriefing am Morgen', 'Abfahrtszeit mit Winterreserve', 'Erinnerungen und Termine'] },
  { id: 'projekte', name: 'Projekte', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Die Schmiede: JARVIS baut dir eigene Module.', coming: ['Projekte mit Stand und nächstem Schritt', 'Aufgaben, die JARVIS vorbereitet', 'Agenten mit Not-Aus'] },
  { id: 'finanzen', name: 'Finanzen', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Märkte mit Zeitstempel. Kein Handel.', coming: ['Märkte mit Zeitstempel', 'Portfolio-Übersicht', 'Simulation statt echter Aufträge'] },
  { id: 'immobilien', name: 'Immobilien', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Tragbarkeit und Rendite.', coming: [] },
  { id: 'nexora', name: 'NEXORA', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: '', coming: [] },
  { id: 'musik', name: 'Xwîn Serîno', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: '', coming: [] },
  { id: 'zukunft', name: 'Zukunftslabor', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: '', coming: [] },
  { id: 'kern', name: 'Transcendence', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: '', coming: [] },
  { id: 'garage', name: 'Garage', c1: '#f3d9b1', c2: '#fff1dc', desc: 'Dein Fahrzeug in einer Präsentation – Details nur aus dem Tresor.', coming: ['Präsentation im Studio', 'Licht, Detailansichten, Fotomodus', 'Fahrzeugdaten und Service'] },
  { id: 'universum', name: 'Universum', ready: true, c1: '#f3d9b1', c2: '#fff1dc', desc: 'Der echte Himmel über Bern.', coming: ['Satelliten über dir', 'Aktuelle Missionen', 'Sternenhimmel heute Nacht'] },
];
export const worldById = id => WORLDS.find(w => w.id === id);
