/* JARVIS · Lebende Stadt (SINGULARITY OS, Phase 3)
   Autos, Busse, Trams, Züge und Fussgänger bewegen sich auf den ECHTEN Strassen, Gleisen und Wegen aus OpenStreetMap.
   Die einzelnen Fahrzeuge und Menschen sind SIMULIERT (es gibt keine öffentlichen Live-Positionen jedes Autos oder Menschen).
   Dichte folgt der echten Tageszeit: nachts wenig Verkehr, Trams fahren nur zu Betriebszeiten. */
(() => {
  const C = () => window.Cesium;
  const OVERPASS = ['https://overpass-api.de', 'https://overpass.kumi.systems', 'https://maps.mail.ru/osm/tools/overpass'];
  const CAR_COL = ['#f2f2f0', '#f2f2f0', '#1b1c1f', '#1b1c1f', '#8d9197', '#b9bdc2', '#23324a', '#5a1d1f', '#3b4a3c', '#c9c3b6'];
  let V = null, key = '', ways = [], nets = {}, vehicles = [], peds = null, pedList = [], lightsCol = null, raf = 0, lastT = 0, active = false, loading = false, status = '';

  /* ---------- echte Daten: Strassen, Gleise, Wege ---------- */
  async function overpass(q) {
    for (const h of OVERPASS) {
      try { const r = await fetch(h + '/api/interpreter?data=' + encodeURIComponent(q), { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) {}
    }
    throw new Error('OpenStreetMap nicht erreichbar');
  }
  function kindOf(t) {
    if (t.railway === 'tram') return 'tram';
    if (t.railway === 'rail' || t.railway === 'light_rail') return t.service ? null : 'rail';
    const h = t.highway; if (!h) return null;
    if (/^(motorway|trunk|primary|secondary|tertiary)(_link)?$/.test(h)) return 'major';
    if (/^(residential|unclassified|living_street)$/.test(h)) return 'minor';
    if (/^(pedestrian|footway|path|steps)$/.test(h) || t.footway) return 'foot';
    return null;
  }
  async function heights(list) {
    const c = C(), sc = V.scene, out = [];
    for (let i = 0; i < list.length; i += 512) {
      const chunk = list.slice(i, i + 512).map(p => c.Cartographic.fromDegrees(p[0], p[1]));
      let res = chunk;
      try { res = await Promise.race([sc.sampleHeightMostDetailed(chunk), new Promise((_, x) => setTimeout(() => x(0), 15000))]); } catch (e) { res = chunk.map(() => null); }
      out.push(...res.map(r => (r && isFinite(r.height) ? r.height : null)));
    }
    return out;
  }
  async function load(lon, lat) {
    const c = C(), r = GFXp().radius;
    const q = `[out:json][timeout:25];(way(around:${r},${lat},${lon})[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|residential|unclassified|living_street|pedestrian|footway)$"];way(around:${r + 600},${lat},${lon})[railway~"^(tram|rail|light_rail)$"];);out geom;`;
    const d = await overpass(q);
    ways = (d.elements || []).filter(w => w.geometry && w.geometry.length > 1).map(w => ({ id: w.id, k: kindOf(w.tags || {}), t: w.tags || {}, n: w.nodes || [], g: w.geometry.map(p => [p.lon, p.lat]) })).filter(w => w.k);
    // Schnellstart: eine Höhe für alle (Stadtmitte), Feinabgleich mit der echten Oberfläche läuft danach im Hintergrund
    const h0 = (await heights([[lon, lat], [lon + .002, lat], [lon - .002, lat], [lon, lat + .0015], [lon, lat - .0015]])).filter(h => h != null).sort((a, b) => a - b);
    const flat = h0.length ? h0[0] : 540;
    ways.forEach(w => { w.pos = w.g.map(p => c.Cartesian3.fromDegrees(p[0], p[1], flat + .3)); w.len = [0]; for (let j = 1; j < w.pos.length; j++) w.len.push(w.len[j - 1] + c.Cartesian3.distance(w.pos[j - 1], w.pos[j])); w.L = w.len[w.len.length - 1]; });
    setTimeout(() => refine(lon, lat, r).catch(e => console.warn('Verkehr Höhen:', e)), 500);
    ways = ways.filter(w => w.L > 15);
    nets = {}; ways.forEach(w => { const net = w.k === 'major' || w.k === 'minor' ? 'road' : w.k; (nets[net] = nets[net] || []).push(w); });
    // Verbindungen über gemeinsame Knoten → Fahrzeuge biegen realistisch ab statt am Ende zu verschwinden
    const ends = {}; ways.forEach(w => { [w.n[0], w.n[w.n.length - 1]].forEach(id => { if (id) (ends[id] = ends[id] || []).push(w); }); });
    ways.forEach(w => { w.next = [ends[w.n[w.n.length - 1]] || [], ends[w.n[0]] || []]; });
  }

  async function refine(lon, lat, r) {
    const c = C(), all = ways;
    // Höhe der echten Oberfläche: Raster über die Stadt abtasten, je Zelle den tiefsten Nachbarn nehmen (Strassen liegen unter Dächern und Bäumen)
    const N = 32, dLat = r / 111320, dLon = r / (111320 * Math.cos(lat * Math.PI / 180));
    const grid = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grid.push([lon - dLon + 2 * dLon * x / (N - 1), lat - dLat + 2 * dLat * y / (N - 1)]);
    const raw = await heights(grid);
    const ok = raw.filter(h => h != null).sort((a, b) => a - b), med = ok.length ? ok[ok.length >> 1] : 540;
    const G = (x, y) => { x = Math.max(0, Math.min(N - 1, x)); y = Math.max(0, Math.min(N - 1, y)); const v = raw[y * N + x]; return v == null || Math.abs(v - med) > 120 ? Infinity : v; };
    const lo = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const m = Math.min(G(x, y), G(x - 1, y), G(x + 1, y), G(x, y - 1), G(x, y + 1)); lo.push(isFinite(m) ? m : med); }
    const H = (lo_, la) => { const fx = (lo_ - (lon - dLon)) / (2 * dLon) * (N - 1), fy = (la - (lat - dLat)) / (2 * dLat) * (N - 1);
      const x0 = Math.max(0, Math.min(N - 2, Math.floor(fx))), y0 = Math.max(0, Math.min(N - 2, Math.floor(fy))), tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
      const a = lo[y0 * N + x0], b = lo[y0 * N + x0 + 1], c2 = lo[(y0 + 1) * N + x0], d2 = lo[(y0 + 1) * N + x0 + 1];
      return (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d2 * tx) * ty; };
    const isBr = w => w.t.bridge && w.t.bridge !== 'no';
    const bp = []; all.filter(isBr).forEach(w => w.g.forEach(p => bp.push(p)));
    const bh = bp.length ? await heights(bp) : []; let bi = 0;
    all.filter(isBr).forEach(w => { const h = w.g.map(() => bh[bi++]); w.deck = h.map((v, j) => { const n = [h[j - 1], v, h[j + 1]].filter(x => x != null).sort((a, b) => a - b); return n.length ? n[n.length >> 1] : null; }); });
    all.forEach(w => {
      if (isBr(w) && w.deck && w.deck.filter(x => x != null).length >= w.deck.length / 2) { // Brückendeck direkt aus der 3D-Oberfläche
        let last = w.deck.find(x => x != null); w.pos = w.g.map((p, j) => { if (w.deck[j] != null) last = w.deck[j]; return c.Cartesian3.fromDegrees(p[0], p[1], last + .3); });
      } else if (isBr(w)) { // Brücke: Fahrbahn verläuft von Widerlager zu Widerlager, nicht im Flussbett
        const a0 = H(...w.g[0]), a1 = H(...w.g[w.g.length - 1]); let tot = 0; const seg = [0];
        for (let j = 1; j < w.g.length; j++) { tot += Math.hypot((w.g[j][0] - w.g[j - 1][0]) * Math.cos(lat * Math.PI / 180), w.g[j][1] - w.g[j - 1][1]); seg.push(tot); }
        w.pos = w.g.map((p, j) => c.Cartesian3.fromDegrees(p[0], p[1], a0 + (a1 - a0) * (seg[j] / (tot || 1)) + .4));
      } else w.pos = w.g.map(p => c.Cartesian3.fromDegrees(p[0], p[1], H(p[0], p[1]) + .2));
      w.len = [0]; for (let j = 1; j < w.pos.length; j++) w.len.push(w.len[j - 1] + c.Cartesian3.distance(w.pos[j - 1], w.pos[j]));
      w.L = w.len[w.len.length - 1];
    });
  }

  /* ---------- Fahrzeuge ---------- */
  const GFXp = () => {
    const m = window.GFX ? GFX.mode : 'BALANCED';
    return { CINEMATIC: { cars: 140, peds: 260, radius: 1300, fps: 60 }, BALANCED: { cars: 70, peds: 140, radius: 1000, fps: 30 }, PERFORMANCE: { cars: 30, peds: 50, radius: 750, fps: 20 } }[m];
  };
  function zurich() { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Zurich' })); return d.getHours() + d.getMinutes() / 60; }
  function density() { // echtes Tagesprofil Stadtverkehr
    const h = zurich(); const P = [.12, .07, .05, .05, .08, .25, .6, .95, 1, .8, .7, .75, .85, .8, .75, .8, .95, 1, .9, .7, .55, .45, .35, .2];
    return P[Math.floor(h) % 24];
  }
  function tramsRun() { const h = zurich(), wd = new Date().getDay(); return (h >= 5.5 && h < 24.5) || ((wd === 6 || wd === 0) && h < 3.5); }
  function boxes(spec) { // mehrere Quader zu einem Fahrzeug (Karosserie, Kabine …)
    const c = C();
    return new c.Primitive({
      geometryInstances: spec.map(s => new c.GeometryInstance({
        geometry: c.BoxGeometry.fromDimensions({ dimensions: new c.Cartesian3(s[0], s[1], s[2]), vertexFormat: c.PerInstanceColorAppearance.VERTEX_FORMAT }),
        modelMatrix: c.Matrix4.fromTranslation(new c.Cartesian3(s[3] || 0, 0, (s[4] || 0) + s[2] / 2)),
        attributes: { color: c.ColorGeometryInstanceAttribute.fromColor(c.Color.fromCssColorString(s[5])) } })),
      appearance: new c.PerInstanceColorAppearance({ flat: false, translucent: false }), asynchronous: false, modelMatrix: c.Matrix4.IDENTITY.clone(),
    });
  }
  function make(type) {
    const col = CAR_COL[Math.random() * CAR_COL.length | 0];
    if (type === 'car') { const l = 4.2 + Math.random() * .7; return { len: l, spd: 9 + Math.random() * 5, off: 1.7, p: boxes([[l, 1.8, .75, 0, .25, col], [l * .55, 1.62, .55, -.15, 1, '#1d2328']]) }; }
    if (type === 'bus') return { len: 12, spd: 8.5, off: 1.9, stops: true, p: boxes([[12, 2.5, 2.7, 0, .3, '#c8102e'], [11.2, 2.52, .9, 0, 1.5, '#20262c']]) };
    if (type === 'tram') return { len: 42, spd: 7, off: 0, stops: true, cars: 4, p: boxes([[10, 2.3, 2.9, 15.5, .35, '#c8102e'], [10, 2.3, 2.9, 5.2, .35, '#c8102e'], [10, 2.3, 2.9, -5.2, .35, '#c8102e'], [10, 2.3, 2.9, -15.5, .35, '#c8102e'], [41, 2.32, .85, 0, 1.6, '#262b31']]) };
    if (type === 'train') { const n = 6, s = []; for (let i = 0; i < n; i++) { s.push([25.5, 2.9, 4.2, (i - (n - 1) / 2) * 26.5, .5, i === 0 || i === n - 1 ? '#e1251b' : '#e8e8e6']); s.push([25, 2.92, .8, (i - (n - 1) / 2) * 26.5, 2.2, '#2a2f35']); } return { len: n * 26.5, spd: 11, off: 0, p: boxes(s) }; }
  }
  function spawn(type, net) {
    const list = nets[net]; if (!list || !list.length) return null;
    const weighted = list.flatMap(w => Array(w.k === 'major' ? 4 : 1).fill(w));
    const w = weighted[Math.random() * weighted.length | 0];
    const v = make(type); v.type = type; v.w = w; v.dir = Math.random() < .5 ? 1 : -1; v.s = Math.random() * w.L; v.wait = 0;
    v.spd *= w.k === 'major' ? 1.25 : w.k === 'minor' ? .75 : 1;
    V.scene.primitives.add(v.p); v.head = null; return v;
  }
  function at(w, s) { // Position + Richtung auf einem Weg
    const c = C(); s = Math.max(0, Math.min(w.L - .01, s));
    let j = 1; while (j < w.len.length - 1 && w.len[j] < s) j++;
    const t = (s - w.len[j - 1]) / Math.max(.01, w.len[j] - w.len[j - 1]);
    const p = c.Cartesian3.lerp(w.pos[j - 1], w.pos[j], t, new c.Cartesian3());
    const d = c.Cartesian3.normalize(c.Cartesian3.subtract(w.pos[j], w.pos[j - 1], new c.Cartesian3()), new c.Cartesian3());
    return [p, d];
  }
  const M = () => C().Matrix4;
  function place(v) {
    const c = C(); const [p, d0] = at(v.w, v.s); const d = v.dir > 0 ? d0 : c.Cartesian3.negate(d0, new c.Cartesian3());
    const up = c.Cartesian3.normalize(p, new c.Cartesian3());
    const right = c.Cartesian3.normalize(c.Cartesian3.cross(d, up, new c.Cartesian3()), new c.Cartesian3());
    const fwd = c.Cartesian3.cross(up, right, new c.Cartesian3());
    const pos = c.Cartesian3.add(p, c.Cartesian3.multiplyByScalar(right, v.off, new c.Cartesian3()), new c.Cartesian3());
    const m = new c.Matrix4(fwd.x, -right.x, up.x, pos.x, fwd.y, -right.y, up.y, pos.y, fwd.z, -right.z, up.z, pos.z, 0, 0, 0, 1);
    v.p.modelMatrix = m; v.pos = pos; v.fwd = fwd;
  }
  function advance(v, dt) {
    if (v.wait > 0) { v.wait -= dt; return; }
    v.s += v.dir * v.spd * dt;
    if (v.s > v.w.L || v.s < 0) {
      const opts = (v.dir > 0 ? v.w.next[0] : v.w.next[1]).filter(o => o !== v.w && (o.k === v.w.k || (v.w.k !== 'tram' && v.w.k !== 'rail' && v.w.k !== 'foot' && (o.k === 'major' || o.k === 'minor'))));
      const endId = v.dir > 0 ? v.w.n[v.w.n.length - 1] : v.w.n[0];
      if (opts.length) { const o = opts[Math.random() * opts.length | 0]; v.w = o; if (o.n[0] === endId) { v.dir = 1; v.s = 0; } else { v.dir = -1; v.s = o.L; } }
      else { v.dir *= -1; v.s = Math.max(0, Math.min(v.w.L, v.s)); if (v.stops) v.wait = 20; }
      if (v.stops && Math.random() < .25) v.wait = 15 + Math.random() * 15; // Haltestelle
    }
  }

  /* ---------- Fussgänger (Punkte, nur nah sichtbar) ---------- */
  function pedsBuild(n) {
    const c = C(); const foot = (nets.foot || []).concat((nets.road || []).filter(w => w.t.highway === 'living_street' || w.t.highway === 'pedestrian'));
    if (!foot.length) return;
    peds = V.scene.primitives.add(new c.PointPrimitiveCollection());
    const COL = ['#e9e4da', '#2b2f36', '#6b4a35', '#1f2f4a', '#9a2b2b', '#c7b08a', '#3f5a3f'];
    for (let i = 0; i < n; i++) {
      const w = foot[Math.random() * foot.length | 0];
      pedList.push({ w, s: Math.random() * w.L, dir: Math.random() < .5 ? 1 : -1, spd: 1 + Math.random() * .6, off: (Math.random() - .5) * 3,
        pt: peds.add({ pixelSize: 4.5, color: c.Color.fromCssColorString(COL[i % COL.length]), outlineColor: c.Color.BLACK.withAlpha(.35), outlineWidth: 1, distanceDisplayCondition: new c.DistanceDisplayCondition(0, 900), position: c.Cartesian3.ZERO }) });
    }
  }
  function pedsStep(dt) {
    const c = C();
    pedList.forEach(p => {
      p.s += p.dir * p.spd * dt; if (p.s > p.w.L || p.s < 0) { p.dir *= -1; p.s = Math.max(0, Math.min(p.w.L, p.s)); }
      const [pos, d] = at(p.w, p.s), up = c.Cartesian3.normalize(pos, new c.Cartesian3()), r = c.Cartesian3.normalize(c.Cartesian3.cross(d, up, new c.Cartesian3()), new c.Cartesian3());
      p.pt.position = c.Cartesian3.add(c.Cartesian3.add(pos, c.Cartesian3.multiplyByScalar(r, p.off, new c.Cartesian3()), new c.Cartesian3()), c.Cartesian3.multiplyByScalar(up, .9, new c.Cartesian3()), new c.Cartesian3());
    });
  }

  /* ---------- Licht bei Nacht: Scheinwerfer, Rücklichter, beleuchtete Trams ---------- */
  let WARM, WHITE, RED;
  function lightsStep(nightv) {
    if (!WARM) { WARM = C().Color.fromCssColorString('#fff1c9'); WHITE = C().Color.fromCssColorString('#fffbe8'); RED = C().Color.fromCssColorString('#ff2a1a'); }
    const c = C(); if (!lightsCol) lightsCol = V.scene.primitives.add(new c.PointPrimitiveCollection());
    const on = nightv > .7; lightsCol.show = on; if (!on) return;
    let i = 0; const need = vehicles.length * 2;
    while (lightsCol.length < need) lightsCol.add({ pixelSize: 5, color: c.Color.WHITE, distanceDisplayCondition: new c.DistanceDisplayCondition(0, 3500) });
    vehicles.forEach(v => {
      if (!v.pos) return; const h = v.len / 2, up = c.Cartesian3.normalize(v.pos, new c.Cartesian3());
      const f = c.Cartesian3.add(c.Cartesian3.add(v.pos, c.Cartesian3.multiplyByScalar(v.fwd, h, new c.Cartesian3()), new c.Cartesian3()), c.Cartesian3.multiplyByScalar(up, .7, new c.Cartesian3()), new c.Cartesian3());
      const b = c.Cartesian3.add(c.Cartesian3.add(v.pos, c.Cartesian3.multiplyByScalar(v.fwd, -h, new c.Cartesian3()), new c.Cartesian3()), c.Cartesian3.multiplyByScalar(up, .8, new c.Cartesian3()), new c.Cartesian3());
      const A = lightsCol.get(i++), B = lightsCol.get(i++);
      A.position = f; A.color = v.type === 'tram' || v.type === 'train' ? WARM : WHITE; A.pixelSize = v.type === 'car' ? 5 : 7;
      B.position = b; B.color = RED; B.pixelSize = 4;
    });
    for (let k = i; k < lightsCol.length; k++) lightsCol.get(k).show = false;
    for (let k = 0; k < i; k++) lightsCol.get(k).show = true;
  }

  function populate() {
    const P = GFXp(), dens = density();
    const want = { car: Math.round(P.cars * dens), bus: Math.round(6 * dens), tram: tramsRun() ? Math.min(8, (nets.tram || []).length ? 8 : 0) : 0, train: (nets.rail || []).length ? 3 : 0 };
    const have = t => vehicles.filter(v => v.type === t).length;
    for (const [t, n] of Object.entries(want)) {
      const net = t === 'car' || t === 'bus' ? 'road' : t === 'tram' ? 'tram' : 'rail';
      while (have(t) < n) { const v = spawn(t, net); if (!v) break; vehicles.push(v); }
      while (have(t) > n) { const k = vehicles.findIndex(v => v.type === t); V.scene.primitives.remove(vehicles[k].p); vehicles.splice(k, 1); }
    }
    if (!peds) pedsBuild(Math.round(P.peds * Math.max(.15, dens)));
  }
  let lastPop = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!V || V.isDestroyed()) return stop();
    const camH = V.camera.positionCartographic.height;
    const vis = active && camH < 9000 && !document.hidden;
    vehicles.forEach(v => { v.p.show = vis; }); if (peds) peds.show = vis; if (lightsCol) lightsCol.show = vis && lightsCol.show;
    if (!vis) { lastT = now; return; }
    const minDt = 1000 / GFXp().fps; if (now - lastT < minDt) return;
    const dt = Math.min(.25, (now - (lastT || now)) / 1000); lastT = now;
    if (now - lastPop > 60000) { lastPop = now; populate(); }
    vehicles.forEach(v => { advance(v, dt); place(v); });
    if (camH < 1500) pedsStep(dt);
    lightsStep(window.CITY3D ? CITY3D.night : 0);
    V.scene.requestRender();
  }
  async function start(viewer, lon, lat) {
    if (!viewer || !window.Cesium) return;
    const k = lon.toFixed(3) + ',' + lat.toFixed(3); V = viewer; active = true;
    if (k === key || loading) return; loading = true; status = 'lädt';
    clear(); key = k;
    try { await load(lon, lat); populate(); status = 'aktiv'; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    catch (e) { status = 'aus: ' + (e.message || e); key = ''; console.warn('Verkehr:', e); }
    finally { loading = false; }
  }
  function clear() {
    vehicles.forEach(v => { try { V.scene.primitives.remove(v.p); } catch (e) {} }); vehicles = [];
    try { peds && V.scene.primitives.remove(peds); lightsCol && V.scene.primitives.remove(lightsCol); } catch (e) {}
    peds = null; pedList = []; lightsCol = null;
  }
  function stop() { cancelAnimationFrame(raf); active = false; }
  window.TRAFFIC = { start, stop, pause: () => { active = false; }, resume: () => { active = true; },
    get status() { return status; }, get counts() { const c = {}; vehicles.forEach(v => c[v.type] = (c[v.type] || 0) + 1); c.menschen = pedList.length; return c; },
    label: 'Bewegung simuliert auf echten Strassen, Gleisen und Wegen (OpenStreetMap) · Dichte nach Tageszeit' };
})();
