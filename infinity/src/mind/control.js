/* Autonomie, Not-Aus und Aktivitäten. Alles hier wirkt wirklich:
   - Die Stufe entscheidet, welche Werkzeuge das Sprachmodell selbst benutzen darf (check).
   - Der Not-Aus sperrt jeden Netzaufruf, bricht laufende ab und schaltet Mikrofon und Stimme aus. Er bleibt nach einem Neustart aktiv.
   - Aktivitäten entstehen nur aus echten Aufrufen (act:start / act:end). Nichts wird erfunden. */
export const LEVELS = [
  { n: 1, name: 'Beobachten', text: 'Antwortet und zeigt an. Recherchiert nicht von selbst.' },
  { n: 2, name: 'Analysieren', text: 'Holt Wetter, Meldungen, Kurse und Routen selbst.' },
  { n: 3, name: 'Vorbereiten', text: 'Bereitet Änderungen vor. Du gibst jede einzeln frei.' },
  { n: 4, name: 'Ausführen', text: 'Speichert Notizen ohne Rückfrage. Alles lässt sich löschen.' },
  { n: 5, name: 'Koordinieren', text: 'Mehrere Agenten im Hintergrund. Dafür fehlt der Server-Teil.', locked: true },
];
const SHOW = new Set(['jarvis_open', 'jarvis_show_module', 'jarvis_open_center', 'jarvis_open_vault', 'jarvis_city_3d', 'jarvis_explore', 'jarvis_flights', 'jarvis_satellites']);
const WRITE = new Set(['jarvis_memory_save']);
/** Reine Entscheidung – unit-getestet */
export function decide(tool, level, stopped) { if (stopped) return 'no'; if (WRITE.has(tool)) return level >= 4 ? 'ok' : level === 3 ? 'ask' : 'no'; if (SHOW.has(tool)) return 'ok'; return level >= 2 ? 'ok' : 'no'; }

export function createControl({ store, bus, now = () => Date.now() }) {
  let s = { level: 3, stopped: false, ...(store.read('kontrolle') || {}) }, seq = 0; if (![1, 2, 3, 4].includes(s.level)) s.level = 3;
  const running = new Map(), done = [], asks = [], success = store.read('erfolg') || {};
  const save = () => { store.write('kontrolle', s); bus.emit('kontrolle', { ...s }); };
  bus.on('act:start', a => { running.set(a.id, { ...a, start: now() }); bus.emit('aktiv'); });
  bus.on('act:end', a => { const r = running.get(a.id); if (!r) return; running.delete(a.id); done.unshift({ ...r, end: now(), ok: a.ok, error: a.error || '' }); done.length = Math.min(done.length, 40); if (a.ok && r.kind === 'api') { success[r.name] = now(); store.write('erfolg', success); } bus.emit('aktiv', a); });
  return {
    level: () => s.level, stopped: () => s.stopped, levels: LEVELS,
    setLevel(n) { const l = LEVELS.find(x => x.n === n); if (!l || l.locked) return false; s.level = n; save(); return true; },
    stop() { if (s.stopped) return; s.stopped = true; save(); bus.emit('not-aus', true); },
    release() { if (!s.stopped) return; s.stopped = false; save(); bus.emit('not-aus', false); },
    check: tool => decide(tool, s.level, s.stopped),
    ask(title, detail, run) { const a = { id: 'e' + ++seq, title, detail, am: now() }; asks.push({ ...a, run }); bus.emit('aktiv'); bus.emit('freigabe', a); return a; },
    asks: () => asks.map(({ run, ...a }) => a),
    async answer(id, yes) { const i = asks.findIndex(a => a.id === id); if (i < 0) return null; const [a] = asks.splice(i, 1); let r = null; try { if (yes) r = await a.run(); } finally { bus.emit('aktiv'); } return r; },
    running: () => [...running.values()], done: () => done.slice(), lastSuccess: id => success[id] || null,
  };
}
