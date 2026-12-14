/* Absturzschutz.
   Erkennt, wenn die Seite beim letzten Mal im Vordergrund lief und nicht sauber beendet wurde (typisch: iOS beendet den Tab wegen Speicher).
   1 Absturz  → sicherer Modus (sparsame Grafik) für diesen Start
   2 Abstürze → 3D bleibt aus, bis der Boss sie selbst wieder einschaltet
   Hintergrund-Tabs, die iOS schliesst, zählen nicht. Nach 3 Minuten stabil wird der Zähler zurückgesetzt. */

const K = 'inf:guard';

export function createGuard({ now = () => Date.now(), storage = globalThis.localStorage } = {}) {
  const load = () => { try { return JSON.parse(storage.getItem(K)) || {}; } catch (e) { return {}; } };
  let g = load();
  const save = patch => { g = { ...g, ...patch }; try { storage.setItem(K, JSON.stringify(g)); } catch (e) {} };

  const crashedLastTime = g.state === 'run' && now() - (g.beat || 0) < 10 * 60e3;
  const crashes = crashedLastTime ? (g.crashes || 0) + 1 : (g.crashes || 0);
  const lastStage = crashedLastTime ? g.stage || 'unbekannt' : null;
  save({ crashes, state: 'idle' });

  let since = now(), timer = 0;
  const api = {
    crashes, lastStage,
    safe: crashes >= 1,
    hold3d: crashes >= 2,
    /** Seite läuft im Vordergrund; stage beschreibt, was gerade geladen wird (für die Fehlersuche) */
    run(stage = 'start') { since = now(); save({ state: 'run', beat: now(), stage }); clearInterval(timer); timer = setInterval(api.beat, 5000); timer.unref && timer.unref(); },
    stage(stage) { save({ stage }); },
    beat() { if (g.state !== 'run') return; const stable = now() - since > 3 * 60e3; save({ beat: now(), crashes: stable ? 0 : g.crashes }); },
    clean() { save({ state: 'clean' }); },
    background() { if (g.state === 'run') save({ state: 'bg' }); },
    foreground() { if (g.state === 'bg') save({ state: 'run', beat: now() }); },
    reset() { save({ crashes: 0 }); api.crashes = 0; api.safe = false; api.hold3d = false; },
    raw: () => ({ ...g }),
  };
  return api;
}

export function bindGuardToPage(guard) {
  addEventListener('pagehide', () => guard.clean());
  document.addEventListener('visibilitychange', () => document.hidden ? guard.background() : guard.foreground());
}
