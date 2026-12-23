/* WORLD ENGINE · Glas-Markierungen im Raum (HTML über dem 3D-Bild, kein zweiter Grafikkontext)
   Jede Markierung sitzt an einer echten Koordinate, verschwindet hinter dem Planeten, blendet je nach Zoomstufe ein und aus
   und öffnet sich bei Berührung an Ort und Stelle. */
import { ecef } from './geo.js';

export function createMarkers(host, engine, { onOpen } = {}) {
  const layer = document.createElement('div'); layer.className = 'wm-layer'; host.append(layer);
  const groups = new Map();       /* name → [{ data, el, p }] */
  const THREE = engine.THREE, V = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  function setGroup(name, list) {
    (groups.get(name) || []).forEach(m => m.el.remove());
    const out = list.map(d => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'wm wm-' + (d.kind || 'ort');
      el.innerHTML = `<span class="wm-dot"></span><span class="wm-card"><b></b><small></small></span>`;
      el.querySelector('b').textContent = d.label || ''; el.querySelector('small').textContent = d.sub || '';
      if (d.pulse) el.style.setProperty('--pulse', Math.min(3, Math.max(.6, (d.pulse - 2) / 2)));
      el.addEventListener('click', e => { e.stopPropagation(); const open = !el.classList.contains('open'); layer.querySelectorAll('.wm.open').forEach(x => x.classList.remove('open')); el.classList.toggle('open', open); onOpen && onOpen(d, open); });
      layer.append(el);
      return { d, el, p: ecef(d.lat, d.lon, d.h || 0) };
    });
    groups.set(name, out);
  }
  function update() {
    const cam = engine.camera, w = host.clientWidth, h = host.clientHeight, mat = engine.ctx.earthGroup.matrix, range = engine.view.range;
    const inv = mat.clone().invert(); C.copy(cam.position).applyMatrix4(inv);       /* Kamera in ECEF */
    let shown = 0; const belegt = [];
    groups.forEach(list => list.forEach(m => {
      const d = m.d; if (d.pos) { const q = d.pos(); if (!q) { m.el.classList.remove('on'); return; } m.p = ecef(q[0], q[1], q[2] || 0); }
      let vis = (d.minRange == null || range >= d.minRange) && (d.maxRange == null || range <= d.maxRange);
      if (vis) {
        /* hinter dem Horizont? */
        N.set(m.p[0], m.p[1], m.p[2]); const r = N.length(); V.copy(C).sub(N);
        if (V.dot(N) / r < -Math.max(200, (d.h || 0) * .5) && range > 20000) vis = false;
      }
      if (vis) { V.set(m.p[0], m.p[1], m.p[2]).applyMatrix4(mat).project(cam); if (V.z > 1 || V.x < -1.1 || V.x > 1.1 || V.y < -1.1 || V.y > 1.1) vis = false; }
      if (vis && shown > 60) vis = false;
      /* Lagezeichen: Schrift darf sich nicht überdecken. Wichtigeres steht zuerst in der Liste. */
      if (vis && d.kind === 'lage') { const x = (V.x + 1) / 2 * w, y = (1 - V.y) / 2 * h, b = Math.min(200, 26 + String(d.label).length * 7), links = x + b > w - 6; const r = links ? [x - b, y - 26, x, y] : [x, y - 26, x + b, y]; m.el.classList.toggle('links', links); if (belegt.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) m.el.classList.add('stumm'); else { m.el.classList.remove('stumm'); belegt.push(r); } }
      m.el.classList.toggle('on', vis);
      if (vis) { shown++; m.el.style.transform = `translate3d(${((V.x + 1) / 2 * w).toFixed(1)}px, ${((1 - V.y) / 2 * h).toFixed(1)}px, 0)`; }
    }));
  }
  return { setGroup, update, clear() { groups.forEach((_, k) => setGroup(k, [])); }, destroy() { layer.remove(); groups.clear(); } };
}
