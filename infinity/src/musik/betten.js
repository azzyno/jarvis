/* BETTEN · Eingespielte Instrumentalstücke mit getrennten Spuren. Erzeugt mit ACE-Step 1.5 (MIT-Lizenz) auf einem Gratis-Rechner, ohne Vorlage und ohne fremde Aufnahme. Vorschläge zum Draufsingen, kein festgelegter Klang. */
import { LEITER, TON, ton } from './stueck.js';
export const BETTEN = {
  govend: { n: 'Govend', x: 'Tembûr, Zurna, Dahol', bpm: 118 }, ballade: { n: 'Ballade', x: 'Tembûr, Bilûr, Cello', bpm: 72, grund: 9 }, daf: { n: 'Erbane', x: 'Rahmentrommeln, Ney', bpm: 97 },
  drill: { n: 'Drill', x: 'gleitender Bass, Tembûr', bpm: 142 }, boombap: { n: 'Boom Bap', x: 'Schlagzeug, Kontrabass, Tembûr', bpm: 91.6 }, trap: { n: 'Trap', x: '808, Kemançe, Klavier', bpm: 140, grund: 0 } };
/** Tempo am Schlagzeug nachgemessen. Die Tonart steht nur da, wo die Messung eindeutig ist. Sonst richtet die Tonhöhe auf den nächsten Halbton */
export const angabe = k => { const b = BETTEN[k], klar = b.grund != null, g = klar ? b.grund : 0; return { stil: k, bpm: b.bpm, grund: g, leiter: 'moll', klar, stimmung: { grund: ton(g, 0, 3), leiter: klar ? LEITER.moll.c : Array.from({ length: 12 }, (_, i) => i * 100) }, name: `${b.n} ${Math.round(b.bpm)}${klar ? ' ' + TON[g] + ' Moll' : ''}` }; };
export const dateien = k => Object.fromEntries(['schlag', 'bass', 'rest'].map(s => [s, new URL(`../../assets/betten/${k}-${s}.mp3`, import.meta.url).href]));
