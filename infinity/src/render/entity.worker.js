/* Renderthread: Die Präsenz läuft hier, getrennt von der Oberfläche.
   Ein Shaderfehler oder hängender Grafiktreiber blockiert so weder Eingaben noch Navigation. */
import { createEntityRenderer } from './entity-gl.js';

let r = null;
self.onmessage = ({ data: m }) => {
  try {
    if (m.type === 'init') {
      r = createEntityRenderer(m.canvas, { onReport: ms => self.postMessage({ type: 'report', ms }), onLost: why => self.postMessage({ type: 'lost', why }), onIntroDone: () => self.postMessage({ type: 'intro-done' }) });
      r.form(m.form); r.resize(m.w, m.h, m.dpr); r.quality({ dpr: m.dpr, fps: m.fps }); r.state(m.state); r.sky(m.sky); r.intro(m.intro, m.variant); r.start();
      self.postMessage({ type: 'ready' });
    } else if (!r) return;
    else if (m.type === 'resize') r.resize(m.w, m.h, m.dpr);
    else if (m.type === 'quality') r.quality(m);
    else if (m.type === 'state') r.state(m.state);
    else if (m.type === 'form') { r.form(m.form); self.postMessage({ type: 'form-ok', form: m.form }); }
    else if (m.type === 'sky') r.sky(m.sky);
    else if (m.type === 'pulse') r.pulse(m.v);
    else if (m.type === 'skip') r.skipIntro();
    else if (m.type === 'pause') m.on ? r.stop() : r.start();
    else if (m.type === 'destroy') { r.destroy(); r = null; self.postMessage({ type: 'destroyed' }); }
  } catch (e) { self.postMessage({ type: 'error', message: String(e && e.message || e) }); }
};
