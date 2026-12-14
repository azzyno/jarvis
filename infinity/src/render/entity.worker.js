/* Renderthread: Die Präsenz läuft hier, getrennt von der Oberfläche.
   Ein Shaderfehler oder hängender Grafiktreiber blockiert so weder Eingaben noch Navigation. */
import { createEntityRenderer } from './entity-gl.js';

let r = null;
self.onmessage = ({ data: m }) => {
  try {
    if (m.type === 'init') {
      r = createEntityRenderer(m.canvas, { onReport: ms => self.postMessage({ type: 'report', ms }), onLost: why => self.postMessage({ type: 'lost', why }) });
      r.resize(m.w, m.h, m.dpr); r.quality({ dpr: m.dpr, fps: m.fps }); r.state(m.state || 'idle'); r.start();
      self.postMessage({ type: 'ready' });
    } else if (!r) return;
    else if (m.type === 'resize') r.resize(m.w, m.h, m.dpr);
    else if (m.type === 'quality') r.quality(m);
    else if (m.type === 'state') r.state(m.state);
    else if (m.type === 'pause') m.on ? r.stop() : r.start();
    else if (m.type === 'destroy') { r.destroy(); r = null; self.postMessage({ type: 'destroyed' }); }
  } catch (e) { self.postMessage({ type: 'error', message: String(e && e.message || e) }); }
};
