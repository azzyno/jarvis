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
    // Auf dem Gerät zwischenspeichern (Strassennetz ändert sich kaum) → zweiter Start sofort
    const ck = 'https://jarvis.cache/osm/' + q.length + '-' + [...q].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
    let cache = null; try { cache = await caches.open('jv-osm-1'); const hit = await cache.match(ck); if (hit && Date.now() - +(hit.headers.get('x-at') || 0) < 7 * 864e5) return await hit.json(); } catch (e) {}
    const one = h => fetch(h + '/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(45000) })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });
    let txt;
    try { txt = await Promise.any([one(OVERPASS[0]), new Promise(r => setTimeout(r, 2500)).then(() => one(OVERPASS[1]))]); }
    catch (e) { try { txt = await one(OVERPASS[2]); } catch (e2) { throw new Error('OpenStreetMap nicht erreichbar'); } }
    try { cache && await cache.put(ck, new Response(txt, { headers: { 'content-type': 'application/json', 'x-at': String(Date.now()) } })); } catch (e) {}
    return JSON.parse(txt);
  }
  /* Strassennetz aus OpenFreeMap-Vektorkacheln (OpenStreetMap-Daten) – braucht keinen Overpass-Server */
  function fromTiles(lon, lat, r) {
    return new Promise((resolve, reject) => {
      if (!window.maplibregl) return reject(new Error('maplibre fehlt'));
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-3000px;top:0;width:1024px;height:1024px;visibility:hidden;pointer-events:none';
      document.body.appendChild(box);
      let m; const done = (v, err) => { clearTimeout(to); try { m && m.remove(); } catch (e) {} box.remove(); err ? reject(err) : resolve(v); };
      const to = setTimeout(() => done(null, new Error('Vektorkacheln: Zeitüberschreitung')), 30000);
      try {
        m = new maplibregl.Map({ container: box, interactive: false, attributionControl: false, center: [lon, lat], zoom: 14, pixelRatio: 1, fadeDuration: 0,
          style: { version: 8, sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [{ id: 't', type: 'line', source: 'osm', 'source-layer': 'transportation', paint: { 'line-opacity': 0 } }] } });
      } catch (e) { return done(null, e); }
      m.on('error', () => {});
      m.once('idle', () => {
        try {
          const fs = m.querySourceFeatures('osm', { sourceLayer: 'transportation' });
          const key = c => c[0].toFixed(6) + ',' + c[1].toFixed(6), seen = new Set(), els = [];
          const dist = c => Math.hypot((c[0] - lon) * 111320 * Math.cos(lat * Math.PI / 180), (c[1] - lat) * 111320);
          fs.forEach(f => {
            const p = f.properties || {}, cl = p.class, sub = p.subclass;
            let tags = null, lim = r;
            if (/^(motorway|trunk|primary|secondary|tertiary)$/.test(cl)) { tags = { highway: cl }; lim = r * 2; }
            else if (cl === 'minor') tags = { highway: 'residential' };
            else if (cl === 'path' && /^(footway|pedestrian|path)$/.test(sub || 'footway')) { tags = { highway: sub === 'pedestrian' ? 'pedestrian' : 'footway' }; lim = r * .7; }
            else if ((cl === 'transit' || cl === 'rail') && /^(tram|light_rail)$/.test(sub)) { tags = { railway: 'tram' }; lim = r * 2.5; }
            else if (cl === 'rail' && (!sub || sub === 'rail') && !p.service) { tags = { railway: 'rail' }; lim = r * 2.5; }
            if (!tags) return;
            if (p.brunnel === 'bridge') tags.bridge = 'yes';
            const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
            lines.forEach(cs => {
              if (cs.length < 2 || !cs.some(c => dist(c) < lim)) return;
              const id = key(cs[0]) + '|' + key(cs[cs.length - 1]); if (seen.has(id)) return; seen.add(id);
              els.push({ type: 'way', id, nodes: [key(cs[0]), ...cs.slice(1, -1).map(() => 0), key(cs[cs.length - 1])], tags, geometry: cs.map(c => ({ lon: c[0], lat: c[1] })) });
            });
          });
          done(els.length ? { elements: els, quelle: '© OpenStreetMap-Mitwirkende · OpenFreeMap' } : null, els.length ? null : new Error('keine Strassen in den Kacheln'));
        } catch (e) { done(null, e); }
      });
    });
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
    const q = `[out:json][timeout:30];(way(around:${r * 2},${lat},${lon})[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link)$"];way(around:${r},${lat},${lon})[highway~"^(residential|unclassified|living_street|pedestrian)$"];way(around:${Math.round(r * .7)},${lat},${lon})[highway=footway];way(around:${r * 2.5},${lat},${lon})[railway~"^(tram|rail|light_rail)$"];);out geom;`;
    let d = null;
    try { // 1. eigener AETHRON-Server (zwischengespeichert, zuverlässig)
      const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
      const rr = await fetch(`${API}os?a=osm&lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&r=${r}`, { signal: AbortSignal.timeout(50000) });
      if (rr.ok) { d = await rr.json(); if (!d.elements || !d.elements.length) d = null; }
    } catch (e) {}
    if (!d) { try { d = await fromTiles(lon, lat, r); } catch (e) { console.warn('Vektorkacheln:', e); window.AE_WHY = 'Kacheln: ' + (e && e.message || e); } }   // 2. OpenFreeMap-Vektorkacheln (OSM) direkt im Browser
    if (!d) d = await overpass(q);   // 3. direkt bei OpenStreetMap (Overpass)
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

  /* ---------- Fahrzeuge: viele als Lichtpunkte (ein Zeichenaufruf), die nächsten als echte 3D-Körper ---------- */
  const GFXp = () => {
    const m = window.GFX ? GFX.mode : 'BALANCED';
    return { CINEMATIC: { cars: 1400, near: 110, peds: 900, radius: 1300, fps: 60 }, BALANCED: { cars: 800, near: 60, peds: 500, radius: 1100, fps: 30 }, PERFORMANCE: { cars: 450, near: 32, peds: 260, radius: 900, fps: 24 }, BATTERY: { cars: 160, near: 12, peds: 60, radius: 700, fps: 12 } }[m];
  };
  function zurich() { const d = new Date((window.AE ? AE.now() : new Date()).toLocaleString('en-US', { timeZone: 'Europe/Zurich' })); return d.getHours() + d.getMinutes() / 60; }
  function density() { // echtes Tagesprofil Stadtverkehr
    const h = zurich(); const P = [.12, .07, .05, .05, .08, .25, .6, .95, 1, .8, .7, .75, .85, .8, .75, .8, .95, 1, .9, .7, .55, .45, .35, .2];
    return P[Math.floor(h) % 24];
  }
  function tramsRun() { const h = zurich(), wd = new Date().getDay(); return (h >= 5.5 && h < 24.5) || ((wd === 6 || wd === 0) && h < 3.5); }
  function boxes(spec) { // mehrere Quader zu einem Fahrzeug (Karosserie, Kabine, Fenster …)
    const c = C();
    return new c.Primitive({
      geometryInstances: spec.map(s => new c.GeometryInstance({
        geometry: c.BoxGeometry.fromDimensions({ dimensions: new c.Cartesian3(s[0], s[1], s[2]), vertexFormat: c.PerInstanceColorAppearance.VERTEX_FORMAT }),
        modelMatrix: c.Matrix4.fromTranslation(new c.Cartesian3(s[3] || 0, 0, (s[4] || 0) + s[2] / 2)),
        attributes: { color: c.ColorGeometryInstanceAttribute.fromColor(c.Color.fromCssColorString(s[5])) } })),
      appearance: new c.PerInstanceColorAppearance({ flat: false, translucent: false }), asynchronous: false, modelMatrix: c.Matrix4.IDENTITY.clone(), show: false,
    });
  }
  const SHAPE = {
    car: col => [[4.5, 1.82, .78, 0, .22, col], [2.5, 1.66, .6, -.25, 1, '#1a1f24'], [2.3, 1.7, .08, -.25, 1.6, col]],
    bus: () => [[12, 2.55, 2.4, 0, .3, '#c8102e'], [11.4, 2.57, 1, 0, 1.4, '#1c2228'], [12, 2.5, .25, 0, 2.95, '#e9e6e0']],
    tram: () => { const s = []; [-15.6, -5.2, 5.2, 15.6].forEach(x => { s.push([10.1, 2.3, 2.1, x, .35, '#c8102e']); s.push([9.6, 2.32, 1, x, 1.45, '#1c2228']); }); s.push([41.5, 2.25, .3, 0, 3.15, '#d9d6d0']); return s; },
    train: () => { const n = 6, s = []; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 26.6; s.push([26, 2.95, 3.2, x, .5, i === 0 || i === n - 1 ? '#e1251b' : '#ecebe8']); s.push([24, 2.97, .9, x, 2.2, '#22282e']); } return s; },
  };
  const LEN = { car: 4.5, bus: 12, tram: 42, train: 160 }, SPD = { car: [9, 14], bus: [7, 9], tram: [6, 8], train: [10, 14] }, OFF = { car: 1.7, bus: 1.9, tram: 0, train: 0 };
  const pool = { car: [], bus: [], tram: [], train: [] };
  function body(type) { // Fahrzeugkörper aus dem Vorrat holen
    const free = pool[type].find(p => !p.owner); if (free) return free;
    const p = { prim: boxes(SHAPE[type](CAR_COL[pool[type].length % CAR_COL.length])), owner: null }; V.scene.primitives.add(p.prim); pool[type].push(p); return p;
  }
  let dots = null, DOT = {};
  function spawn(type, net) {
    const list = nets[net]; if (!list || !list.length) return null;
    const weighted = list.flatMap(w => Array(Math.max(1, Math.round(w.L / 80) * (w.k === 'major' ? 3 : 1))).fill(w));
    const w = weighted[Math.random() * weighted.length | 0];
    const v = { type, w, len: LEN[type], off: OFF[type], stops: type === 'bus' || type === 'tram', dir: Math.random() < .5 ? 1 : -1, s: Math.random() * w.L, wait: 0, box: null,
      spd: (SPD[type][0] + Math.random() * (SPD[type][1] - SPD[type][0])) * (w.k === 'major' ? 1.3 : w.k === 'minor' ? .7 : 1) };
    v.dot = dots.add({ position: w.pos[0], pixelSize: type === 'car' ? 3.2 : 5, color: DOT[type], scaleByDistance: new (C().NearFarScalar)(150, 1.6, 6000, .55), distanceDisplayCondition: new (C().DistanceDisplayCondition)(0, 9000) });
    return v;
  }
  function at(w, s, out) { // Position + Richtung auf einem Weg
    const c = C(); s = Math.max(0, Math.min(w.L - .01, s));
    let j = w._j || 1; if (w.len[j - 1] > s) j = 1; while (j < w.len.length - 1 && w.len[j] < s) j++;
    const t = (s - w.len[j - 1]) / Math.max(.01, w.len[j] - w.len[j - 1]);
    out.p = c.Cartesian3.lerp(w.pos[j - 1], w.pos[j], t, out.p || new c.Cartesian3());
    if (!out.d) out.d = new c.Cartesian3();
    c.Cartesian3.normalize(c.Cartesian3.subtract(w.pos[j], w.pos[j - 1], out.d), out.d); w._j = j;
    return out;
  }
  const T = {};
  function place(v, full) {
    const c = C(); at(v.w, v.s, T); if (v.dir < 0) c.Cartesian3.negate(T.d, T.d);
    const up = c.Cartesian3.normalize(T.p, T.up || (T.up = new c.Cartesian3()));
    const right = c.Cartesian3.normalize(c.Cartesian3.cross(T.d, up, T.r || (T.r = new c.Cartesian3())), T.r);
    v.pos = c.Cartesian3.add(T.p, c.Cartesian3.multiplyByScalar(right, v.off, T.o || (T.o = new c.Cartesian3())), v.pos || new c.Cartesian3());
    if (!full) return;
    const fwd = c.Cartesian3.cross(up, right, v.fwd || (v.fwd = new c.Cartesian3()));
    const m = v.m || (v.m = new c.Matrix4());
    c.Matrix4.fromArray([fwd.x, fwd.y, fwd.z, 0, -right.x, -right.y, -right.z, 0, up.x, up.y, up.z, 0, v.pos.x, v.pos.y, v.pos.z, 1], 0, m);
    v.box.prim.modelMatrix = m;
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
        pt: peds.add({ pixelSize: 4, scaleByDistance: new c.NearFarScalar(60, 1.8, 2000, .6), color: c.Color.fromCssColorString(COL[i % COL.length]), outlineColor: c.Color.BLACK.withAlpha(.35), outlineWidth: 1, distanceDisplayCondition: new c.DistanceDisplayCondition(0, 2200), position: c.Cartesian3.ZERO }) });
    }
  }
  function pedsStep(dt) {
    const c = C();
    pedList.forEach(p => {
      p.s += p.dir * p.spd * dt; if (p.s > p.w.L || p.s < 0) { p.dir *= -1; p.s = Math.max(0, Math.min(p.w.L, p.s)); }
      const o = at(p.w, p.s, {}), pos = o.p, d = o.d, up = c.Cartesian3.normalize(pos, new c.Cartesian3()), r = c.Cartesian3.normalize(c.Cartesian3.cross(d, up, new c.Cartesian3()), new c.Cartesian3());
      p.pt.position = c.Cartesian3.add(c.Cartesian3.add(pos, c.Cartesian3.multiplyByScalar(r, p.off, new c.Cartesian3()), new c.Cartesian3()), c.Cartesian3.multiplyByScalar(up, .9, new c.Cartesian3()), new c.Cartesian3());
    });
  }

  /* ---------- Licht bei Nacht: Scheinwerfer + Rücklichter an den nahen 3D-Fahrzeugen ---------- */
  let WARM, WHITE, RED;
  function lightsStep(nightv, near) {
    const c = C(); if (!WARM) { WARM = c.Color.fromCssColorString('#fff1c9'); WHITE = c.Color.fromCssColorString('#fffbe8'); RED = c.Color.fromCssColorString('#ff2a1a'); }
    if (!lightsCol) lightsCol = V.scene.primitives.add(new c.PointPrimitiveCollection());
    const on = nightv > .7 || (window.CITY3D && CITY3D.fog); lightsCol.show = !!on; if (!on) return;
    while (lightsCol.length < near.length * 2) lightsCol.add({ pixelSize: 5, color: WHITE, distanceDisplayCondition: new c.DistanceDisplayCondition(0, 3500) });
    let i = 0; const S = c.Cartesian3, tmp = new S(), up = new S();
    near.forEach(v => {
      const h = v.len / 2; S.normalize(v.pos, up);
      const A = lightsCol.get(i++), B = lightsCol.get(i++);
      A.position = S.add(S.add(v.pos, S.multiplyByScalar(v.fwd, h, tmp), new S()), S.multiplyByScalar(up, .7, tmp), new S()); A.color = v.type === 'car' ? WHITE : WARM; A.pixelSize = v.type === 'car' ? 5 : 7; A.show = true;
      B.position = S.add(S.add(v.pos, S.multiplyByScalar(v.fwd, -h, tmp), new S()), S.multiplyByScalar(up, .8, tmp), new S()); B.color = RED; B.pixelSize = 4; B.show = true;
    });
    for (let k = i; k < lightsCol.length; k++) lightsCol.get(k).show = false;
  }

  function populate() {
    const P = GFXp(), dens = density(), c = C();
    if (!dots) { dots = V.scene.primitives.add(new c.PointPrimitiveCollection()); }
    const night = window.CITY3D ? CITY3D.night > .7 : false;
    DOT = { car: c.Color.fromCssColorString(night ? '#ffe6b0' : '#e9e7e2'), bus: c.Color.fromCssColorString('#e0283c'), tram: c.Color.fromCssColorString('#e0283c'), train: c.Color.fromCssColorString('#f4f4f2') };
    const roadKm = (nets.road || []).reduce((a, w) => a + w.L * (w.k === 'major' ? 1 : .35), 0) / 1000;
    const want = { car: Math.min(P.cars, Math.round(roadKm * 26 * dens)), bus: Math.round(Math.min(24, roadKm * .6) * dens), tram: tramsRun() && (nets.tram || []).length ? Math.min(14, Math.round((nets.tram.reduce((a, w) => a + w.L, 0) / 1000) * 1.2) + 2) : 0, train: (nets.rail || []).length ? 5 : 0 };
    const have = t => vehicles.filter(v => v.type === t).length;
    for (const [t, n] of Object.entries(want)) {
      const net = t === 'car' || t === 'bus' ? 'road' : t === 'tram' ? 'tram' : 'rail';
      while (have(t) < n) { const v = spawn(t, net); if (!v) break; vehicles.push(v); }
      while (have(t) > n) { const k = vehicles.findIndex(v => v.type === t); const v = vehicles[k]; if (v.box) v.box.owner = null, v.box.prim.show = false; dots.remove(v.dot); vehicles.splice(k, 1); }
    }
    vehicles.forEach(v => { v.dot.color = DOT[v.type]; });
    if (!peds) pedsBuild(Math.round(P.peds * Math.max(.15, dens)));
  }
  let lastPop = 0, lastLod = 0, near = [];
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!V || V.isDestroyed()) return stop();
    const camH = V.camera.positionCartographic.height;
    const vis = active && camH < 12000 && !document.hidden;
    if (dots) dots.show = vis; if (peds) peds.show = vis && camH < 2500;
    if (!vis) { near.forEach(v => { v.box.prim.show = false; }); if (lightsCol) lightsCol.show = false; lastT = now; return; }
    const P = GFXp(), minDt = 1000 / P.fps; if (now - lastT < minDt) return;
    const dt = Math.min(.25, (now - (lastT || now)) / 1000); lastT = now;
    if (now - lastPop > 60000) { lastPop = now; populate(); }
    const cam = V.camera.positionWC, S = C().Cartesian3;
    vehicles.forEach(v => { advance(v, dt); place(v, false); v.dot.position = v.pos; });
    if (now - lastLod > 400) { // die nächsten Fahrzeuge bekommen einen echten 3D-Körper
      lastLod = now;
      const cand = vehicles.map(v => [S.distanceSquared(cam, v.pos), v]).filter(x => x[0] < 900 * 900).sort((a, b) => a[0] - b[0]).slice(0, P.near).map(x => x[1]);
      near.forEach(v => { if (!cand.includes(v)) { v.box.prim.show = false; v.box.owner = null; v.box = null; v.dot.show = true; } });
      cand.forEach(v => { if (!v.box) { v.box = body(v.type); v.box.owner = v; } v.dot.show = false; });
      near = cand;
    }
    near.forEach(v => { place(v, true); v.box.prim.show = true; });
    if (camH < 2500) pedsStep(dt);
    lightsStep(window.CITY3D ? CITY3D.night : 0, near);
    V.scene.requestRender();
  }
  async function start(viewer, lon, lat) {
    if (!viewer || !window.Cesium) return;
    const k = lon.toFixed(3) + ',' + lat.toFixed(3); V = viewer; active = true;
    if (k === key || loading) return; loading = true; status = 'lädt';
    clear(); key = k;
    try { await load(lon, lat); populate(); status = 'aktiv'; const n = vehicles.length; window.APP && APP.toast && APP.toast(`Lebende Stadt aktiv: ${n} Fahrzeuge, ${pedList.length} Menschen unterwegs (simuliert)`); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    catch (e) { status = 'aus: ' + (e.message || e); key = ''; console.warn('Verkehr:', e); window.APP && APP.toast && APP.toast('Verkehr: Strassendaten nicht erreichbar (' + (window.AE_WHY || e.message || '?') + ') – neuer Versuch in 30 s'); setTimeout(() => active && start(V, lon, lat), 30000); }
    finally { loading = false; }
  }
  function clear() {
    vehicles = []; near = [];
    Object.values(pool).forEach(list => list.forEach(p => { p.owner = null; p.prim.show = false; }));
    try { dots && V.scene.primitives.remove(dots); peds && V.scene.primitives.remove(peds); lightsCol && V.scene.primitives.remove(lightsCol); } catch (e) {}
    dots = null; peds = null; pedList = []; lightsCol = null;
  }
  function stop() { cancelAnimationFrame(raf); active = false; }
  window.TRAFFIC = { start, stop, pause: () => { active = false; }, resume: () => { active = true; },
    get status() { return status; }, get counts() { const c = {}; vehicles.forEach(v => c[v.type] = (c[v.type] || 0) + 1); c.menschen = pedList.length; c.nah3d = near.length; return c; },
    label: 'Bewegung simuliert auf echten Strassen, Gleisen und Wegen (OpenStreetMap) · Dichte nach Tageszeit' };
})();
