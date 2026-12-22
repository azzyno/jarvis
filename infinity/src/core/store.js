/* Lokaler Speicher von INFINITY.
   Alle Schlüssel tragen den Präfix «inf:», damit nichts vom bisherigen JARVIS (gleiche Adresse) überschrieben wird.
   Gelesen wird vom bisherigen System nur die Anmeldung («jv-tok») – nie geschrieben. */

const P = 'inf:';
const DEFAULTS = { v: 2, quality: 'auto', motion: 'auto', entity3d: true, memoryConsent: false, form: 'jarvis', intro: 'auto', particles: true, sounds: false, haptics: true, speakReplies: false, stimme: 'jarvis' };

function safe(fn, fb) { try { return fn(); } catch (e) { return fb; } }

export function createStore() {
  const read = k => safe(() => JSON.parse(localStorage.getItem(P + k)), null);
  const write = (k, v) => safe(() => (localStorage.setItem(P + k, JSON.stringify(v)), true), false);
  let settings = { ...DEFAULTS, ...(read('settings') || {}) };
  if (settings.v !== DEFAULTS.v) settings = { ...DEFAULTS, ...settings, form: 'jarvis', v: DEFAULTS.v };   /* v2: Das Gesicht ist die Gestalt von JARVIS */
  const subs = new Set();
  return {
    read, write,
    settings: () => ({ ...settings }),
    set(patch) { settings = { ...settings, ...patch }; write('settings', settings); subs.forEach(f => f(settings)); },
    onChange: f => (subs.add(f), () => subs.delete(f)),
    /* Export nur der eigenen Daten – ohne Anmeldeschlüssel */
    exportAll() { const o = {}; safe(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(P)) o[k] = localStorage.getItem(k); } }); return { exportiert: new Date().toISOString(), app: 'JARVIS INFINITY', daten: o }; },
    legacySession: () => safe(() => localStorage.getItem('jv-tok'), null),
  };
}
