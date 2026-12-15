/* WORLD ENGINE · Steuerung
   Ein Finger / Maus: Erde drehen bzw. verschieben · zwei Finger / Mausrad: zoomen · zwei Finger drehen/kippen: Richtung und Neigung
   Schwung mit natürlichem Auslaufen. Automatische Rotation im Weltraum, solange niemand bedient –
   stoppt kontrolliert (ausbremsen, nicht abrupt) bei jeder Berührung, Zoom, Ortswahl oder Sprachbefehl. */

export function createControls(engine, el, { onInteract = () => {}, minRange = 40, maxRange = 3.2e7 } = {}) {
  const v = engine.view;
  let pointers = new Map(), last = null, vel = { lat: 0, lon: 0 }, autoSpeed = 0, idleSince = performance.now(), enabled = true, auto = true;
  const AUTO = 2.2;                 /* Grad pro Sekunde in Längenrichtung bei Weltraumhöhe */
  const metersPerPx = () => v.range * Math.tan(v.fov * Math.PI / 360) * 2 / el.clientHeight;
  function interact() { idleSince = performance.now(); onInteract(); }
  function pan(dx, dy) {
    const m = metersPerPx(), h = v.heading * Math.PI / 180;
    const de = -dx * m, dn = dy * m;
    const e = de * Math.cos(h) + dn * Math.sin(h), n = -de * Math.sin(h) + dn * Math.cos(h);
    const dLat = n / 111320, dLon = e / (111320 * Math.max(.05, Math.cos(v.lat * Math.PI / 180)));
    v.lat = Math.max(-85, Math.min(85, v.lat + dLat)); v.lon = ((v.lon + dLon + 540) % 360) - 180;
    return { dLat, dLon };
  }
  function zoom(f) { v.range = Math.max(minRange, Math.min(maxRange, v.range * f)); }
  el.addEventListener('pointerdown', e => { if (!enabled) return; el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = performance.now(); vel = { lat: 0, lon: 0 }; engine.stopAnim(); interact(); });
  el.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const p = pointers.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pointers.size === 1) {
      if (e.shiftKey || e.buttons === 2) { v.heading = (v.heading - dx * .3 + 360) % 360; v.pitch = Math.max(-90, Math.min(-8, v.pitch - dy * .25)); }
      else { const d = pan(dx, dy); const t = performance.now(), dt = Math.max(8, t - last); vel = { lat: d.dLat / dt * 16, lon: d.dLon / dt * 16 }; last = t; }
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(p.x - other.x, p.y - other.y), d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (d0 > 0 && d1 > 0) zoom(d0 / d1);
      const a0 = Math.atan2(p.y - other.y, p.x - other.x), a1 = Math.atan2(e.clientY - other.y, e.clientX - other.x);
      v.heading = (v.heading - (a1 - a0) * 57.3 + 360) % 360;
      v.pitch = Math.max(-90, Math.min(-8, v.pitch - dy * .18));
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); interact();
  });
  const up = e => { pointers.delete(e.pointerId); if (!pointers.size && performance.now() - last > 80) vel = { lat: 0, lon: 0 }; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { if (!enabled) return; e.preventDefault(); engine.stopAnim(); zoom(Math.exp(e.deltaY * .0015)); interact(); }, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('dblclick', () => { engine.flyTo({ range: Math.max(minRange, v.range * .35) }, { arc: false, duration: 900 }); interact(); });

  return {
    update(dt) {
      /* Schwung */
      if (!pointers.size && (Math.abs(vel.lat) + Math.abs(vel.lon) > 1e-7)) { v.lat = Math.max(-85, Math.min(85, v.lat + vel.lat)); v.lon = ((v.lon + vel.lon + 540) % 360) - 180; vel.lat *= .92; vel.lon *= .92; }
      /* Automatische Rotation: nur im Weltraum, nach 20 s Ruhe; weich an- und ausblenden */
      const want = enabled && auto && !pointers.size && !engine.animating() && v.range > 3e6 && performance.now() - idleSince > 20000 ? AUTO : 0;
      autoSpeed += (want - autoSpeed) * Math.min(1, dt * (want ? .6 : 4));
      if (v.range < 2e6 || engine.animating()) autoSpeed = 0;              /* beim Anflug oder in Bodennähe: sofort stehen */
      if (autoSpeed > .001) v.lon = ((v.lon + autoSpeed * dt + 540) % 360) - 180;
      Object.assign(engine.cam, v);
    },
    rotating: () => autoSpeed > .05,
    stop() { idleSince = performance.now(); },        /* bremst über die Glättung kontrolliert aus */
    setAuto(on) { auto = on; },
    resumeSoon(ms = 6000) { idleSince = performance.now() - 20000 + ms; },
    enable(on) { enabled = on; },
    zoom: f => { engine.stopAnim(); zoom(f); interact(); },
  };
}
