/* Die Welten von JARVIS INFINITY. Noch nicht entwickelte Welten sind eindeutig gekennzeichnet.
   Keine persönlichen Daten: Inhalte kommen später ausschliesslich aus dem verschlüsselten Tresor. */
export const WORLDS = [
  { id: 'erde', name: 'Erde', ready: true, c1: '#7fd0ff', c2: '#7fe0c0', desc: 'Der Planet frei im Raum, Bern in 3D, lebende Strassen – Phase 3.', coming: ['Bern und die Welt in 3D, ruhig und stabil', 'Wetter, Verkehr, Flugzeuge und Webcams', 'Tag und Nacht wie draussen'] },
  { id: 'intelligenz', name: 'Intelligenz', c1: '#e7ebf0', c2: '#9fb7e8', desc: 'Nachrichten, Weltlage, Recherche und Simulation – mit Quellen.', coming: ['Lagebild mit Quellenangaben', 'Recherche auf Zuruf', 'Simulationen mit Annahmen'] },
  { id: 'alltag', name: 'Alltag', c1: '#cfeeff', c2: '#f2d9c4', desc: 'Dein Tag: Wetter, Arbeitsweg, beste Abfahrt, Erinnerungen.', coming: ['Tagesbriefing am Morgen', 'Abfahrtszeit mit Winterreserve', 'Erinnerungen und Termine'] },
  { id: 'projekte', name: 'Projekte', c1: '#a99ad9', c2: '#e6def2', desc: 'Deine Vorhaben und Unternehmen an einem Ort.', coming: ['Projekte mit Stand und nächstem Schritt', 'Aufgaben, die JARVIS vorbereitet', 'Agenten mit Not-Aus'] },
  { id: 'finanzen', name: 'Finanzen', c1: '#f0e2bf', c2: '#9fd8ff', desc: 'Märkte und Portfolio – Handel nur als Simulation.', coming: ['Märkte mit Zeitstempel', 'Portfolio-Übersicht', 'Simulation statt echter Aufträge'] },
  { id: 'garage', name: 'Garage', c1: '#ffffff', c2: '#8a94a3', desc: 'Dein Fahrzeug in einer Präsentation – Details nur aus dem Tresor.', coming: ['Präsentation im Studio', 'Licht, Detailansichten, Fotomodus', 'Fahrzeugdaten und Service'] },
  { id: 'universum', name: 'Universum', c1: '#b9a8ff', c2: '#7fd0ff', desc: 'Weltraum, Missionen und Satelliten in Echtzeit.', coming: ['Satelliten über dir', 'Aktuelle Missionen', 'Sternenhimmel heute Nacht'] },
];
export const worldById = id => WORLDS.find(w => w.id === id);
