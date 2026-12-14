/* Träger der JARVIS-Präsenz.
   Reihenfolge: Renderthread (OffscreenCanvas) → Hauptthread → CSS-Gestalt.
   Jeder Ausfall führt still zur nächsten Stufe; die Oberfläche bleibt immer bedienbar.
   Der Grafikkontext existiert nur, solange die Präsenz sichtbar ist (Zuteilung beim Ressourcenmanager). */
import { FORMS } from './forms.js';

export function mountEntity(host, { resources, bus, log, guard, presence, store, ambience, intro }) {
  let canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let mode = 'css', worker = null, main = null, lease = null, watchdog = 0, lastReport = 0, dead = false, ro = null, held = false;
  const form = () => (FORMS[store.settings().form] ? store.settings().form : 'core');
  const setMode = m => { mode = m; document.body.dataset.entity = m === 'css' ? 'css' : 'gl'; bus.emit('entity:mode', m); };
  setMode('css');
  const size = () => { const r = host.getBoundingClientRect(); return { w: Math.max(64, r.width), h: Math.max(64, r.height) }; };
  const apply = (r, m) => { if (m.type === 'state') r.state(m.state); else if (m.type === 'form') r.form(m.form); else if (m.type === 'sky') r.sky(m.sky); else if (m.type === 'pulse') r.pulse(m.v); else if (m.type === 'skip') r.skipIntro(); else if (m.type === 'quality') r.quality(m); else if (m.type === 'pause') m.on ? r.stop() : r.start(); };
  const send = m => { if (worker) worker.postMessage(m); else if (main) apply(main, m); };

  function fallback(why) {
    if (dead) return;
    log.warn('präsenz', 'Rückfall auf CSS: ' + why);
    teardown(); setMode('css'); bus.emit('entity:fault', why); bus.emit('intro:done');
  }
  function teardown() {
    clearInterval(watchdog);
    if (worker) { try { worker.postMessage({ type: 'destroy' }); } catch (e) {} const w = worker; setTimeout(() => w.terminate(), 300); worker = null; resources.contextDestroyed(); }
    if (main) { main.destroy(); main = null; resources.contextDestroyed(); }
    if (canvas.parentNode) canvas.remove();
    if (lease) { const id = lease; lease = null; resources.release(id); }
  }
  const onMsg = m => {
    if (m.type === 'ready') { setMode(worker ? 'worker' : 'main'); lastReport = performance.now(); }
    else if (m.type === 'report') { lastReport = performance.now(); resources.report(m.ms); }
    else if (m.type === 'intro-done') bus.emit('intro:done');
    else if (m.type === 'lost' || m.type === 'error') fallback(m.why || m.message);
  };

  function start() {
    const F = FORMS[form()];
    const grant = resources.request('präsenz', F.mb, () => { if (!dead) { teardown(); setMode('css'); bus.emit('intro:done'); } });
    if (!grant.ok) { log.info('präsenz', 'CSS-Gestalt: ' + grant.reason); bus.emit('intro:done'); return; }
    lease = grant.id;
    const p = resources.params(), { w, h } = size();
    host.appendChild(canvas);
    guard.stage('präsenz-3d');
    const init = { type: 'init', w, h, dpr: p.dpr, fps: p.fps, form: form(), state: presence.current(), sky: ambience().sky, intro: intro.ms, variant: intro.variant };
    const offscreenOK = 'transferControlToOffscreen' in canvas && typeof Worker === 'function' && !new URLSearchParams(location.search).has('mainthread');
    if (offscreenOK) {
      try {
        worker = new Worker(new URL('./entity.worker.js', import.meta.url), { type: 'module' });
        const off = canvas.transferControlToOffscreen();
        resources.contextCreated();
        worker.onmessage = ({ data }) => onMsg(data);
        worker.onerror = e => { e.preventDefault && e.preventDefault(); fallback('Renderthread: ' + (e.message || 'Fehler')); };
        worker.postMessage({ ...init, canvas: off }, [off]);
      } catch (e) { worker = null; startMain(init, e.message); }
    } else startMain(init, 'kein OffscreenCanvas');
    /* Wächter: liefert der Renderer 6 s lang kein Bild, obwohl sichtbar und nicht pausiert → Rückfall statt Hänger */
    watchdog = setInterval(() => { if (!document.hidden && !held && mode !== 'css' && performance.now() - lastReport > 6000) fallback('keine Bilder seit 6 s'); }, 2000);
    ro = ro || new ResizeObserver(() => { const s = size(), q = resources.params(); worker ? worker.postMessage({ type: 'resize', w: s.w, h: s.h, dpr: q.dpr }) : main && main.resize(s.w, s.h, q.dpr); });
    ro.observe(host);
  }
  async function startMain(init, why) {
    log.info('präsenz', 'Hauptthread-Renderer (' + why + ')');
    try {
      const { createEntityRenderer } = await import('./entity-gl.js');
      if (dead || !lease) return;
      const fresh = document.createElement('canvas'); fresh.setAttribute('aria-hidden', 'true'); canvas.replaceWith(fresh); canvas = fresh;
      main = createEntityRenderer(canvas, { onReport: ms => onMsg({ type: 'report', ms }), onLost: w => onMsg({ type: 'lost', why: w }), onIntroDone: () => onMsg({ type: 'intro-done' }) });
      resources.contextCreated();
      main.form(init.form); main.resize(init.w, init.h, init.dpr); main.quality(init); main.state(init.state); main.sky(init.sky); main.intro(init.intro, init.variant); main.start();
      onMsg({ type: 'ready' });
    } catch (e) { fallback(e.message); }
  }

  const offs = [
    bus.on('presence', s => send({ type: 'state', state: s })),
    bus.on('voice:pulse', v => send({ type: 'pulse', v })),
    bus.on('ambience', a => send({ type: 'sky', sky: a.sky })),
    bus.on('intro:skip', () => send({ type: 'skip' })),
    bus.on('form', f => { if (mode !== 'css') send({ type: 'form', form: f }); }),
    bus.on('gpu:tier', () => { const p = resources.params(); send({ type: 'quality', dpr: p.dpr, fps: p.fps }); }),
    bus.on('gpu:paused', on => { send({ type: 'pause', on }); lastReport = performance.now(); }),
    bus.on('entity:hold', on => { held = on; send({ type: 'pause', on }); lastReport = performance.now(); }),   /* Ebene darüber geöffnet: Präsenz ruht */
  ];
  start();
  return { mode: () => mode, unmount() { dead = true; offs.forEach(f => f()); ro && ro.disconnect(); teardown(); } };
}
