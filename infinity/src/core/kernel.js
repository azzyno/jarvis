/* Kernel: Modulregister, Ereignisbus und Fehlergrenzen.
   Jedes Modul läuft isoliert. Ein Fehler setzt nur dieses Modul auf «ausgefallen» – nie die ganze Anwendung. */

export function createBus() {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type).delete(fn); },
    emit(type, detail) { (map.get(type) || []).forEach(fn => { try { fn(detail); } catch (e) { console.error('[bus]', type, e); } }); },
  };
}

export function createLog(limit = 200) {
  const items = [];
  const push = (level, src, msg) => { items.push({ t: Date.now(), level, src, msg: String(msg).slice(0, 400) }); if (items.length > limit) items.shift(); };
  return { info: (s, m) => push('info', s, m), warn: (s, m) => push('warn', s, m), error: (s, m) => push('error', s, m), items: () => items.slice() };
}

export function createKernel({ bus, log }) {
  const mods = new Map();   // name → { state, error, api, critical }
  const set = (name, patch) => { mods.set(name, { ...(mods.get(name) || {}), ...patch }); bus.emit('kernel:module', { name, ...mods.get(name) }); };

  async function start(name, factory, { critical = false } = {}) {
    set(name, { state: 'startet', critical, error: null });
    try {
      const api = await factory();
      set(name, { state: 'bereit', api });
      log.info('kernel', name + ' bereit');
      return api;
    } catch (e) {
      set(name, { state: 'ausgefallen', error: String(e && e.message || e) });
      log.error(name, e && e.stack || e);
      if (critical) throw e;
      return null;
    }
  }
  /* Schützt Rückrufe eines Moduls: ein Fehler darin markiert das Modul, statt die Oberfläche zu blockieren */
  const guard = (name, fn) => (...a) => { try { const r = fn(...a); if (r && r.catch) r.catch(e => fail(name, e)); return r; } catch (e) { fail(name, e); } };
  function fail(name, e) { set(name, { state: 'ausgefallen', error: String(e && e.message || e) }); log.error(name, e && e.stack || e); }
  const status = () => [...mods].map(([name, m]) => ({ name, state: m.state, error: m.error || null, critical: !!m.critical }));
  return { start, guard, fail, status, get: n => (mods.get(n) || {}).api };
}
