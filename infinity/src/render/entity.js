/* Träger der JARVIS-Präsenz.
   Reihenfolge: Renderthread (OffscreenCanvas) → Hauptthread → CSS-Gestalt.
   Jeder Ausfall führt still zur nächsten Stufe; die Oberfläche bleibt immer bedienbar.
   Der Grafikkontext existiert nur, solange die Präsenz sichtbar ist (Zuteilung beim Ressourcenmanager). */

const MB = 8;   // geschätzter Grafikspeicher: ein Vollbild-Dreieck, keine Texturen

export function mountEntity(host, { resources, bus, log, guard }) {
  let canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let mode = 'css', worker = null, main = null, lease = null, watchdog = 0, lastReport = 0, dead = false, ro = null;
  const setMode = m => { mode = m; document.body.dataset.entity = m === 'css' ? 'css' : 'gl'; bus.emit('entity:mode', m); };
  setMode('css');

  const size = () => { const r = host.getBoundingClientRect(); return { w: Math.max(64, r.width), h: Math.max(64, r.height) }; };

  function fallback(why) {
    if (dead) return;
    log.warn('präsenz', 'Rückfall auf CSS: ' + why);
    teardown(); setMode('css'); bus.emit('entity:fault', why);
  }
  function teardown() {
    clearInterval(watchdog);
    if (worker) { try { worker.postMessage({ type: 'destroy' }); } catch (e) {} const w = worker; setTimeout(() => w.terminate(), 300); worker = null; resources.contextDestroyed(); }
    if (main) { main.destroy(); main = null; resources.contextDestroyed(); }
    if (canvas.parentNode) canvas.remove();
    if (lease) { const id = lease; lease = null; resources.release(id); }
  }

  function start() {
    const grant = resources.request('präsenz', MB, () => { if (!dead) { teardown(); setMode('css'); } });
    if (!grant.ok) { log.info('präsenz', 'CSS-Gestalt: ' + grant.reason); return; }
    lease = grant.id;
    const p = resources.params(), { w, h } = size();
    host.appendChild(canvas);
    guard.stage('präsenz-3d');
    const offscreenOK = 'transferControlToOffscreen' in canvas && typeof Worker === 'function' && !new URLSearchParams(location.search).has('mainthread');
    if (offscreenOK) {
      try {
        worker = new Worker(new URL('./entity.worker.js', import.meta.url), { type: 'module' });
        const off = canvas.transferControlToOffscreen();
        resources.contextCreated();
        worker.onmessage = ({ data: m }) => {
          if (m.type === 'ready') { setMode('worker'); lastReport = performance.now(); }
          else if (m.type === 'report') { lastReport = performance.now(); resources.report(m.ms); }
          else if (m.type === 'lost' || m.type === 'error') fallback(m.why || m.message);
        };
        worker.onerror = e => { e.preventDefault && e.preventDefault(); fallback('Renderthread: ' + (e.message || 'Fehler')); };
        worker.postMessage({ type: 'init', canvas: off, w, h, dpr: p.dpr, fps: p.fps, state: document.body.dataset.ai }, [off]);
      } catch (e) { worker = null; return startMain(e.message); }
    } else startMain('kein OffscreenCanvas');
    /* Wächter: liefert der Renderer 6 s lang kein Bild, obwohl sichtbar → Rückfall statt Hänger */
    watchdog = setInterval(() => { if (!document.hidden && mode !== 'css' && performance.now() - lastReport > 6000) fallback('keine Bilder seit 6 s'); }, 2000);
    ro = ro || new ResizeObserver(() => { const s = size(), q = resources.params(); worker ? worker.postMessage({ type: 'resize', w: s.w, h: s.h, dpr: q.dpr }) : main && main.resize(s.w, s.h, q.dpr); });
    ro.observe(host);
  }
  async function startMain(why) {
    log.info('präsenz', 'Hauptthread-Renderer (' + why + ')');
    try {
      const { createEntityRenderer } = await import('./entity-gl.js');
      if (dead || !lease) return;
      const fresh = document.createElement('canvas'); fresh.setAttribute('aria-hidden', 'true'); canvas.replaceWith(fresh); canvas = fresh;
      main = createEntityRenderer(canvas, { onReport: ms => { lastReport = performance.now(); resources.report(ms); }, onLost: fallback });
      resources.contextCreated();
      const p = resources.params(), { w, h } = size();
      main.resize(w, h, p.dpr); main.quality(p); main.state(document.body.dataset.ai); main.start();
      setMode('main'); lastReport = performance.now();
    } catch (e) { fallback(e.message); }
  }

  const offs = [
    bus.on('ai:state', s => { worker ? worker.postMessage({ type: 'state', state: s }) : main && main.state(s); }),
    bus.on('gpu:tier', () => { const p = resources.params(); worker ? worker.postMessage({ type: 'quality', dpr: p.dpr, fps: p.fps }) : main && main.quality(p); }),
    bus.on('gpu:paused', on => { worker ? worker.postMessage({ type: 'pause', on }) : main && (on ? main.stop() : main.start()); lastReport = performance.now(); }),
  ];
  start();
  return {
    mode: () => mode,
    unmount() { dead = true; offs.forEach(f => f()); ro && ro.disconnect(); teardown(); },
  };
}
