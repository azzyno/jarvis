/* JARVIS · Satellitenbahnen in der 3D-Welt (SINGULARITY OS, Phase 2)
   Quelle: CelesTrak (öffentliche NORAD-Bahnelemente) über /api/sats.
   Positionen sind BERECHNET (SGP4, satellite.js) – keine Live-Ortung. Sichtbar ab ~120 km Kamerahöhe. */
(() => {
  const API = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href);
  const COL = { stations: '#ffd27a', visual: '#e8eef8', 'gps-ops': '#7fd3ff', galileo: '#8fb0ff', weather: '#9be6b4' };
  let sat = null, V = null, C = null, pts = null, labels = null, path = null, list = [], timer = null, stand = null, started = false;

  async function lib() {
    if (window.satellite) return window.satellite;
    const base = new URL('lib/sat/entry.js', document.baseURI).href;
    return (window.satellite = await import(base));
  }
  function geo(rec, date) {
    const pv = sat.propagate(rec, date); if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
    const g = sat.eciToGeodetic(pv.position, sat.gstime(date));
    const h = g.height * 1000; if (!isFinite(h) || h < 80000) return null;
    return C.Cartesian3.fromRadians(g.longitude, g.latitude, h);
  }
  function tick() {
    if (!V || V.isDestroyed() || document.hidden) return;
    const now = new Date();
    list.forEach(s => { const p = geo(s.rec, now); s.pt.show = !!p; if (p) { s.pt.position = p; if (s.lb) { s.lb.position = p; } } });
    V.scene.requestRender();
  }
  function orbitLine(s) {
    if (!(window.GFX ? GFX.p.trails : true)) return;
    const mm = s.rec.no * 1440 / (2 * Math.PI); // Umläufe pro Tag
    const per = 1440 / mm, now = Date.now(), pos = [];
    for (let m = -per / 2; m <= per / 2; m += per / 120) { const p = geo(s.rec, new Date(now + m * 60000)); if (p) pos.push(p); }
    if (pos.length < 10) return;
    path = V.scene.primitives.add(new C.Primitive({
      geometryInstances: new C.GeometryInstance({ geometry: new C.PolylineGeometry({ positions: pos, width: 1.5, arcType: C.ArcType.NONE }) }),
      appearance: new C.PolylineMaterialAppearance({ material: C.Material.fromType('Color', { color: C.Color.fromCssColorString('#ffd27a').withAlpha(.55) }) }),
      asynchronous: false,
    }));
  }
  async function start(viewer) {
    if (started || !viewer) return; started = true;
    V = viewer; C = window.Cesium;
    try {
      sat = await lib();
      const r = await fetch(API + 'sats?g=stations,visual,gps-ops,galileo,weather', { signal: AbortSignal.timeout(15000) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status);
      stand = d.stand;
      const max = window.GFX ? GFX.p.sats : 160;
      const far = new C.DistanceDisplayCondition(120000, 6e7);
      pts = V.scene.primitives.add(new C.PointPrimitiveCollection());
      labels = V.scene.primitives.add(new C.LabelCollection());
      const order = s => (s.g === 'stations' ? 0 : s.g === 'visual' ? 1 : 2);
      list = (d.sats || []).sort((a, b) => order(a) - order(b)).slice(0, max).map(s => {
        let rec; try { rec = sat.twoline2satrec(s.l1, s.l2); } catch (e) { return null; }
        const st = s.g === 'stations', o = { s, rec };
        o.pt = pts.add({ position: C.Cartesian3.ZERO, pixelSize: st ? 7 : 3.5, color: C.Color.fromCssColorString(COL[s.g] || '#dfe6f0').withAlpha(st ? 1 : .85), outlineColor: C.Color.BLACK.withAlpha(.6), outlineWidth: st ? 1 : 0, distanceDisplayCondition: far, show: false });
        if (st && /ISS|TIANGONG|CSS/i.test(s.n)) o.lb = labels.add({ position: C.Cartesian3.ZERO, text: s.n.replace(/\s*\(.*\)/, '') + ' · berechnet', font: '500 12px Inter,sans-serif', fillColor: C.Color.fromCssColorString('#ffe3a6'), pixelOffset: new C.Cartesian2(10, -10), distanceDisplayCondition: far, showBackground: true, backgroundColor: C.Color.fromCssColorString('#0b0e14').withAlpha(.7) });
        return o;
      }).filter(Boolean);
      const iss = list.find(o => /ISS \(ZARYA\)|^ISS/i.test(o.s.n)); if (iss) orbitLine(iss);
      tick(); timer = setInterval(tick, 2000);
    } catch (e) { console.warn('Satelliten aus:', e && e.message); started = false; }
  }
  function stop() { clearInterval(timer); try { pts && V.scene.primitives.remove(pts); labels && V.scene.primitives.remove(labels); path && V.scene.primitives.remove(path); } catch (e) {} pts = labels = path = null; list = []; started = false; }
  window.ORBITS = { start, stop, get count() { return list.length; }, get stand() { return stand; }, label: 'berechnet · CelesTrak NORAD-Bahnelemente' };
})();
