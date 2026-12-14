/* JARVIS REALITY ENGINE · Digitales Leben
   ECHT (OpenStreetMap, live abgefragt): Strassen, Trottoirs, Velowege, Tram- und Bahngleise, Brücken, Ampelstandorte,
   Strassenlaternen, Bus- und Tramhaltestellen, Gewässer. ECHT (ADS-B): Flugzeuge mit Position, Höhe, Kurs.
   SIMULIERT (klar gekennzeichnet): die einzelnen Autos, Busse, Trams, Züge, Velos, Menschen, Schiffe und die Ampelphasen –
   in Originalgrösse, mit Fahrphysik (Beschleunigen, Bremsen, Abstand halten, an Rot halten, an Haltestellen halten). */
(() => {
  const C = () => window.Cesium;
  const OVERPASS = ['https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems', 'https://maps.mail.ru/osm/tools/overpass'];
  const OVERPASS_CH = 'https://overpass.osm.ch';   // Schweizer Instanz (nur Schweiz)
  const RADIUS = { eco: 380, balanced: 520, ultra: 640, omega: 760 };
  const L = { area: null, E: null, Einv: null, nets: { road: [], foot: [], tram: [], rail: [], cyc: [] }, veh: [], peds: [], planes: new Map(), boats: [], signals: [], lamps: [], lampWC: [], stops: [],
    status: 'wartet', src: {}, hOff: 0, waterR: 0, loading: false, last: 0, phaseT0: performance.now(), models: [], sigModel: null, lampModel: null, visible: {}, busy: false };
  const R = () => window.RX; const V = () => R().viewer;
  const urlOf = (() => { const m = new Map(); return (k, f) => { if (!m.has(k)) m.set(k, URL.createObjectURL(new Blob([f()], { type: 'model/gltf-binary' }))); return m.get(k); }; })();
  const rnd = (a, b) => a + Math.random() * (b - a), pickOf = a => a[(Math.random() * a.length) | 0];
  const CAR_COL = [0xf1f1ef, 0xf1f1ef, 0x15171a, 0x15171a, 0x8e949a, 0xb9bec4, 0x1f3a6b, 0x6b1b20, 0x2d4a39, 0x4a5563, 0xd8cfbf, 0x9c1d24];
  const CLOTH = [0x2b2f36, 0x1f2f4a, 0x6e7b88, 0x8a3b2e, 0x3f5a3f, 0xc9b89a, 0xe9e4da, 0x7a2140, 0x2e6fd1, 0x4a3b33];
  const SKIN = [0xf1c9a5, 0xe0b08a, 0xc68e66, 0x8d5a3b, 0x5b3a26], HAIR = [0x1c1410, 0x3a2a1a, 0x6b4a2a, 0xb08a52, 0x8c8c8c, 0x111111];

  /* ---------- OSM laden ---------- */
  async function overpass(q) {
    const ck = 'https://jarvis.cache/rx/' + [...q].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
    let cache = null; try { cache = await caches.open('rx-osm-1'); const hit = await cache.match(ck); if (hit && Date.now() - +(hit.headers.get('x-at') || 0) < 7 * 864e5) { L.src.osm = 'OpenStreetMap (Gerätespeicher)'; return await hit.json(); } } catch (e) {}
    const one = h => fetch(h + '/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(45000) })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(t => { if (t.trimStart()[0] !== '{') throw new Error('Server ausgelastet'); const j = JSON.parse(t); if (j.remark && /runtime error|timed out|rate/i.test(j.remark) && !(j.elements || []).length) throw new Error(j.remark.slice(0, 80)); return t; });
    const inCH = /,4[5-7]\.\d+,([6-9]|10)\.\d+\)/.test(q);
    const order = inCH ? [OVERPASS_CH, ...OVERPASS] : OVERPASS; let txt = null, last = null;
    for (let round = 0; round < 2 && !txt; round++) { try { txt = await Promise.any([one(order[0]), new Promise(r => setTimeout(r, 2500)).then(() => one(order[1])), new Promise(r => setTimeout(r, 6000)).then(() => one(order[2]))]); } catch (e) { last = e; for (const h of order.slice(3)) { try { txt = await one(h); break; } catch (e2) { last = e2; } } } if (!txt) await new Promise(r => setTimeout(r, 4000)); }
    if (!txt) throw new Error('OpenStreetMap-Server nicht erreichbar (' + (last && last.message || '') + ')');
    try { cache && await cache.put(ck, new Response(txt, { headers: { 'content-type': 'application/json', 'x-at': String(Date.now()) } })); } catch (e) {}
    L.src.osm = 'OpenStreetMap (live)'; return JSON.parse(txt);
  }
  const ROAD = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$/;
  const FOOT = /^(footway|pedestrian|path|steps|living_street)$/;
  const VMAX = { motorway: 33, motorway_link: 20, trunk: 22, trunk_link: 16, primary: 14, primary_link: 12, secondary: 14, secondary_link: 12, tertiary: 12, tertiary_link: 11, unclassified: 11, residential: 8.3, living_street: 5.5, service: 5.5 };

  async function load(lon0, lat0) {
    const c = C(), prof = R().profile, r = RADIUS[prof] || 520; L.loading = true; L.status = 'lade OpenStreetMap …';
    const A = `(around:${r},${lat0.toFixed(5)},${lon0.toFixed(5)})`;
    const q = `[out:json][timeout:30];(way${A}["highway"];way${A}["railway"~"^(tram|rail|light_rail|narrow_gauge|funicular)$"];node${A}["highway"~"^(traffic_signals|street_lamp|bus_stop)$"];node${A}["railway"="tram_stop"];node${A}["crossing"="traffic_signals"];way${A}["natural"="water"];way${A}["waterway"="riverbank"];);out geom;`;
    const d = await overpass(q);
    const cosl = Math.cos(lat0 * Math.PI / 180), X = lo => (lo - lon0) * cosl * 111319.5, Y = la => (la - lat0) * 110574;
    const raw = [], nodes = { sig: [], lamp: [], bus: [], tram: [] }, water = [];
    for (const e of d.elements || []) {
      const t = e.tags || {};
      if (e.type === 'node') { const p = [X(e.lon), Y(e.lat)];
        if (t.highway === 'traffic_signals' || t.crossing === 'traffic_signals') nodes.sig.push({ id: e.id, p }); else if (t.highway === 'street_lamp') nodes.lamp.push(p); else if (t.highway === 'bus_stop') nodes.bus.push({ id: e.id, p }); else if (t.railway === 'tram_stop') nodes.tram.push({ id: e.id, p });
        continue; }
      if (!e.geometry || e.geometry.length < 2) continue;
      if (t.natural === 'water' || t.waterway === 'riverbank') { water.push(e.geometry.map(g => [X(g.lon), Y(g.lat), g.lon, g.lat])); continue; }
      if (t.tunnel && t.tunnel !== 'no') continue;
      let net = null;
      if (t.railway === 'tram') net = 'tram'; else if (t.railway) net = 'rail';
      else if (t.highway && ROAD.test(t.highway) && !/^(driveway|parking_aisle|drive-through)$/.test(t.service || '') && t.access !== 'private') net = 'road';
      else if (t.highway === 'cycleway') net = 'cyc'; else if (t.highway && FOOT.test(t.highway)) net = 'foot';
      if (!net) continue;
      raw.push({ net, id: e.id, nodes: e.nodes || [], g: e.geometry.map(p => [X(p.lon), Y(p.lat)]), cls: t.highway || t.railway, oneway: t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' || /^motorway/.test(t.highway || '') ? 1 : t.oneway === '-1' ? -1 : 0,
        bridge: !!t.bridge && t.bridge !== 'no', lanes: +t.lanes || 0, sidewalk: t.sidewalk || '' });
      if (net === 'road' && /^(residential|living_street|tertiary|secondary|primary|unclassified)$/.test(t.highway) && !(t.foot === 'no') && /both|left|right|yes|separate/.test(t.sidewalk || 'both')) for (const sg of [1, -1]) raw.push({ net: 'foot', side: true, id: -e.id * 2 - (sg > 0 ? 0 : 1), nodes: e.nodes || [], g: e.geometry.map(p => [X(p.lon), Y(p.lat)]), cls: 'sidewalk', oneway: 0, bridge: !!t.bridge && t.bridge !== 'no', off: sg * (3.4 + (+t.lanes > 2 ? 2.2 : 0)) });
    }
    /* Verdichten (≤ 14 m) und Höhen aus dem echten Gelände (swissALTI3D) bzw. der echten Geometrie abfragen */
    L.status = 'Gelände abfragen …';
    const dens = g => { const o = [g[0]]; for (let i = 1; i < g.length; i++) { const [ax, ay] = g[i - 1], [bx, by] = g[i], d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 14); for (let k = 1; k <= n; k++) o.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n, k === n ? i : -1]); } o[0][2] = 0; return o; };
    for (const w of raw) w.d = dens(w.g);
    const toLL = (x, y) => [lon0 + x / (cosl * 111319.5), lat0 + y / 110574];
    const pts = []; for (const w of raw) for (const p of w.d) pts.push(p);
    for (const wp of water) for (const p of wp) pts.push(p);
    const cartos = pts.map(p => { const [lo, la] = p.length > 3 ? [p[2], p[3]] : toLL(p[0], p[1]); return c.Cartographic.fromDegrees(lo, la); });
    const S = R().S; let hs = null;
    if (S.terrain && lon0 > 5.9 && lon0 < 10.5 && lat0 > 45.8 && lat0 < 47.9) { try { const res = await c.sampleTerrainMostDetailed(S.terrain, cartos); hs = res.map(p => p.height); L.src.height = 'swissALTI3D (Gelände)'; } catch (e) { R().err('Höhen', e); } }
    if (!hs) { try { const res = await V().scene.sampleHeightMostDetailed(cartos.slice(0, 2500), exclude()); hs = res.map(p => p.height); L.src.height = 'Geometrie-Abtastung'; } catch (e) { hs = cartos.map(() => 560); L.src.height = 'unbekannt (Annahme)'; } }
    pts.forEach((p, i) => { p.h = Number.isFinite(hs[i]) ? hs[i] : NaN; });
    /* Versatz Gelände ↔ Google-Geometrie kalibrieren (Median über offene Strassenpunkte) */
    if (S.source.startsWith('Google') && L.src.height.startsWith('swiss')) {
      const sample = raw.filter(w => w.net === 'road' && /^(primary|secondary|tertiary)$/.test(w.cls) && !w.bridge).flatMap(w => w.d.filter((_, i) => i % 6 === 3)).slice(0, 24);
      if (sample.length >= 4) try { const res = await Promise.race([new Promise((_, r) => setTimeout(() => r(new Error('Kalibrierung: Zeitüberschreitung, Geoid-Startwert bleibt')), 10000)), V().scene.sampleHeightMostDetailed(sample.map(p => { const [lo, la] = toLL(p[0], p[1]); return c.Cartographic.fromDegrees(lo, la); }), exclude())]);
        const diffs = res.map((q, i) => q.height - sample[i].h).filter(Number.isFinite).sort((a, b) => a - b); if (diffs.length >= 3) { const m = diffs[diffs.length >> 1]; L.hOff = Math.abs(m) < 70 ? m : 0; S.hOff = L.hOff; } } catch (e) { R().err('Kalibrierung', e); }
    }
    if (!L.hOff && S.hOff) L.hOff = S.hOff;
    for (const p of pts) p.h = (Number.isFinite(p.h) ? p.h : 560) + L.hOff;
    // Brücken: gerade zwischen den Widerlagern
    for (const w of raw) if (w.bridge) { const a = w.d[0].h, b = w.d[w.d.length - 1].h; let cum = 0; const tot = w.d.reduce((s, p, i) => i ? s + Math.hypot(p[0] - w.d[i - 1][0], p[1] - w.d[i - 1][1]) : 0, 0); w.d.forEach((p, i) => { if (i) cum += Math.hypot(p[0] - w.d[i - 1][0], p[1] - w.d[i - 1][1]); p.h = a + (b - a) * cum / (tot || 1); }); }
    // Gewässerspiegel
    const wh = water.flat().map(p => p.h).filter(Number.isFinite).sort((a, b) => a - b);
    if (wh.length > 4) { const h = wh[(wh.length * .3) | 0] - .3; L.waterR = c.Cartesian3.magnitude(c.Cartesian3.fromDegrees(lon0, lat0, h)); }
    /* An gemeinsamen Knoten aufteilen → echtes Netz mit Kreuzungen */
    const use = new Map(); for (const w of raw) if (!w.side) for (const n of w.nodes) use.set(n, (use.get(n) || 0) + 1);
    const nets = { road: [], foot: [], tram: [], rail: [], cyc: [] };
    for (const w of raw) {
      const cut = []; if (!w.side) w.nodes.forEach((n, i) => { if (i > 0 && i < w.nodes.length - 1 && use.get(n) > 1) cut.push(i); });
      const bounds = [0, ...cut, w.g.length - 1];
      for (let k = 0; k < bounds.length - 1; k++) { const i0 = bounds[k], i1 = bounds[k + 1];
        const pp = []; let inside = false; for (const p of w.d) { if (p[2] === i0) inside = true; if (inside) pp.push(p); if (p[2] === i1 && inside) break; }
        if (pp.length < 2) continue;
        let pts3 = pp.map(p => [p[0], p[1], p.h]);
        if (w.off) pts3 = offset(pts3, w.off);
        const cum = [0]; for (let i = 1; i < pts3.length; i++) cum.push(cum[i - 1] + Math.hypot(pts3[i][0] - pts3[i - 1][0], pts3[i][1] - pts3[i - 1][1]));
        const Lw = cum[cum.length - 1]; if (Lw < 3) continue;
        const a = pts3[0], b = pts3[pts3.length - 1];
        nets[w.net].push({ pts: pts3, cum, L: Lw, cls: w.cls, oneway: w.oneway, major: /^(motorway|trunk|primary|secondary)/.test(w.cls), n0: w.side ? 's' + w.id + ':' + i0 : w.nodes[i0], n1: w.side ? 's' + w.id + ':' + i1 : w.nodes[i1], bridge: w.bridge, vmax: VMAX[w.cls] || 8, bear: Math.atan2(b[1] - a[1], b[0] - a[0]), sig: [], stop: [], lanes: w.lanes, id: w.id + ':' + k });
      }
    }
    for (const k in nets) { const idx = new Map(); for (const w of nets[k]) for (const n of [w.n0, w.n1]) { if (!idx.has(n)) idx.set(n, []); idx.get(n).push(w); } nets[k].idx = idx; }
    /* Ampeln auf die Strassen legen (echte Standorte), Phase nach Fahrtrichtung */
    L.signals = []; for (const s of nodes.sig) { let best = null, bd = 12; for (const w of nets.road) { const q = project(w, s.p); if (q && q.d < bd) { bd = q.d; best = { w, s: q.s, p: q.p }; } }
      if (!best) continue; const ang = ((best.w.bear % Math.PI) + Math.PI) % Math.PI, ph = ang < Math.PI / 2 ? 'A' : 'B'; const sig = { p: best.p, h: best.p[2], ph, w: best.w, s: best.s }; best.w.sig.push({ s: best.s, ph }); L.signals.push(sig); }
    for (const st of nodes.bus) { let best = null, bd = 18; for (const w of nets.road) { const q = project(w, st.p); if (q && q.d < bd) { bd = q.d; best = { w, s: q.s }; } } if (best) best.w.stop.push(best.s); }
    for (const st of nodes.tram) { let best = null, bd = 18; for (const w of nets.tram) { const q = project(w, st.p); if (q && q.d < bd) { bd = q.d; best = { w, s: q.s }; } } if (best) best.w.stop.push(best.s); }
    /* Laternen: echte OSM-Standorte + ergänzt entlang der Strassen (ergänzte sind SIMULIERT) */
    const lamps = []; let real = 0;
    for (const p of nodes.lamp) { let best = null, bd = 30; for (const w of nets.road) { const q = project(w, p); if (q && q.d < bd) { bd = q.d; best = q; } } if (best) { lamps.push([p[0], p[1], best.p[2], Math.atan2(best.p[1] - p[1], best.p[0] - p[0]), 1]); real++; } }
    const grid = new Set(lamps.map(l => Math.round(l[0] / 22) + ',' + Math.round(l[1] / 22)));
    for (const w of nets.road) { if (/service|living/.test(w.cls)) continue; const side = w.oneway ? 4.5 : 6.5 + (w.major ? 2 : 0);
      for (let s = 8; s < w.L - 4; s += 34) { const q = at(w, s, side, 1); const k = Math.round(q[0] / 22) + ',' + Math.round(q[1] / 22); if (grid.has(k)) continue; grid.add(k); lamps.push([q[0], q[1], q[2], q[3] + Math.PI / 2, 0]); if (lamps.length > 900) break; } }
    L.lampsReal = real; L.lamps = lamps; L.nodesN = { sig: nodes.sig.length, lamp: nodes.lamp.length, bus: nodes.bus.length, tram: nodes.tram.length };
    // Gebiet-Rahmen (ENU) für alle Modelle
    const origin = c.Cartesian3.fromDegrees(lon0, lat0, 0);
    L.E = c.Transforms.eastNorthUpToFixedFrame(origin); L.Einv = c.Matrix4.inverseTransformation(L.E, new c.Matrix4());
    L.lampWC = lamps.map(l => c.Matrix4.multiplyByPoint(L.E, new c.Cartesian3(l[0] + Math.cos(l[3]) * .9, l[1] + Math.sin(l[3]) * .9, l[2] + 6.6), new c.Cartesian3()));
    L.nets = nets; L.area = { lon0, lat0, r, cosl, at: Date.now() }; L.water = water;
    await statics(); spawn(); boats(water);
    L.status = 'aktiv'; L.loading = false;
  }
  function offset(pts, d) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * d, p[1] + dx / l * d, p[2]]; }); }
  function project(w, p) { let best = null; for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1; let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2; t = Math.max(0, Math.min(1, t));
      const x = a[0] + dx * t, y = a[1] + dy * t, d = Math.hypot(p[0] - x, p[1] - y); if (!best || d < best.d) best = { d, s: w.cum[i - 1] + Math.sqrt(l2) * t, p: [x, y, a[2] + (b[2] - a[2]) * t] }; } return best; }
  /* Position auf einem Weg: x, y, z, Richtung, Steigung. off > 0 = rechts der Fahrtrichtung (Rechtsverkehr) */
  function at(w, s, off, dir) {
    s = Math.max(0, Math.min(w.L, s)); let i = 1; while (i < w.cum.length - 1 && w.cum[i] < s) i++;
    const a = w.pts[i - 1], b = w.pts[i], seg = w.cum[i] - w.cum[i - 1] || 1, t = (s - w.cum[i - 1]) / seg;
    const dx = (b[0] - a[0]) * dir, dy = (b[1] - a[1]) * dir, l = Math.hypot(dx, dy) || 1;
    const x = a[0] + (b[0] - a[0]) * t + dy / l * off, y = a[1] + (b[1] - a[1]) * t - dx / l * off, z = a[2] + (b[2] - a[2]) * t;
    return [x, y, z, Math.atan2(dy, dx), Math.atan2((b[2] - a[2]) * dir, seg)];
  }

  /* ---------- Statische Sammelmodelle: Laternen und Ampeln ---------- */
  async function statics() {
    const c = C(), sc = V().scene;
    for (const k of ['lampModel', 'sigModel']) if (L[k]) { sc.primitives.remove(L[k]); L[k] = null; }
    const lampList = L.lamps.map(l => [l[0], l[1], l[2], l[3]]);
    const sigList = L.signals.map(s => { const a = at(s.w, s.s, s.w.oneway ? 4 : 5.5, 1); return [a[0], a[1], a[2], a[3] + Math.PI, s.ph]; });
    const mk = async (u8, key) => { const url = URL.createObjectURL(new Blob([u8], { type: 'model/gltf-binary' })); const m = await c.Model.fromGltfAsync({ url, modelMatrix: L.E, upAxis: c.Axis.Z, forwardAxis: c.Axis.X, shadows: c.ShadowMode.DISABLED }); sc.primitives.add(m); L[key] = m; return m; };
    if (lampList.length) await mk(RXGLB.lamps(lampList), 'lampModel');
    if (sigList.length) await mk(RXGLB.signals(sigList), 'sigModel');
  }
  function phase(t) {   // 50-s-Umlauf: A grün 21 s, gelb 3 s, alles rot 2 s, B grün 21 s, gelb 3 s
    const k = ((t - L.phaseT0) / 1000) % 50;
    return { A: k < 21 ? 'G' : k < 24 ? 'Y' : 'R', B: k >= 26 && k < 47 ? 'G' : k >= 47 ? 'Y' : 'R' };
  }

  /* ---------- Fahrzeuge & Menschen ---------- */
  function vehicleKind(w) {
    const r = Math.random(), major = w.major;
    if (major && r < .05) return { t: 'truck', key: ['truck', 0xf2f2f0, pickOf([0xc9ccd0, 0xf2f2f0, 0x2a4a7a])], len: 9.4 };
    if (major && r < .1) return { t: 'bus', key: ['bus', 0xc8102e], len: 12.1 };
    if (r < .2) return { t: 'van', key: ['van', pickOf([0xf2f2f0, 0xf2f2f0, 0xc7ccd1, 0xffd200])], len: 6 };
    return { t: 'car', key: ['car', pickOf(['sedan', 'kombi', 'kombi', 'hatch', 'suv']), pickOf(CAR_COL)], len: 4.6 };
  }
  const glbFor = k => k[0] === 'car' ? urlOf(k.join(), () => RXGLB.car(k[1], k[2])) : k[0] === 'van' ? urlOf(k.join(), () => RXGLB.van(k[1])) : k[0] === 'truck' ? urlOf(k.join(), () => RXGLB.truck(k[1], k[2])) : k[0] === 'bus' ? urlOf(k.join(), () => RXGLB.bus(k[1]))
    : k[0] === 'tram' ? urlOf(k.join(), () => RXGLB.tram(k[1], k[2])) : k[0] === 'train' ? urlOf(k.join(), () => RXGLB.train(k[1])) : k[0] === 'bike' ? urlOf(k.join(), () => RXGLB.bike(k[1])) : k[0] === 'plane' ? urlOf('plane', RXGLB.plane) : k[0] === 'boat' ? urlOf('boat', RXGLB.boat)
    : urlOf(k.join(), () => RXGLB.person(k[1], k[2], k[3], k[4], k[5], k[6]));
  async function model(key) {
    const c = C(); const m = await c.Model.fromGltfAsync({ url: glbFor(key), upAxis: c.Axis.Z, forwardAxis: c.Axis.X, shadows: R().S.gfx && R().S.gfx.shadows ? c.ShadowMode.CAST_ONLY : c.ShadowMode.DISABLED, modelMatrix: c.Matrix4.IDENTITY.clone() });
    m.show = false; V().scene.primitives.add(m); L.models.push(m); return m;
  }
  function dens() { const h = R().now().getHours() + R().now().getMinutes() / 60; return h < 5 ? .18 : h < 6.5 ? .4 : h < 9 ? 1 : h < 16 ? .8 : h < 19 ? 1 : h < 22 ? .55 : .3; }
  function placeVeh(v) { const N = L.nets[v.net]; if (!N.length) return false; v.w = pickW(N, v.net === 'road'); v.dir = v.w.oneway === -1 ? -1 : v.w.oneway ? 1 : (Math.random() < .5 ? 1 : -1); v.s = Math.random() * v.w.L; v.v = v.w.vmax * rnd(.4, .9); v.hold = 0; return true; }
  function pickW(list, weight) { const cam = camLocal(); const wt = w => w.L * (weight && w.major ? 2.5 : 1) / (1 + Math.pow(Math.hypot(w.pts[0][0] - cam[0], w.pts[0][1] - cam[1]) / 260, 2)); const tot = list.reduce((a, w) => a + wt(w), 0); let r = Math.random() * tot; for (const w of list) { r -= wt(w); if (r <= 0) return w; } return list[0]; }
  function camLocal() { const c = C(); if (!L.Einv) return [0, 0, 0]; const p = c.Matrix4.multiplyByPoint(L.Einv, V().camera.positionWC, new c.Cartesian3()); return [p.x, p.y, p.z]; }
  async function spawn() {
    const P = R().S.gfx || R().PROFILES.balanced, k = R().adapt.lifeK, d = dens();
    const nCar = L.nets.road.length ? Math.round(P.cars * k * (.35 + .65 * d)) : 0, nPed = L.nets.foot.length ? Math.round(P.peds * k * (.3 + .7 * d)) : 0;
    const nTram = L.nets.tram.reduce((a, w) => a + w.L, 0) > 300 && (R().now().getHours() >= 5 || R().now().getHours() < 1) ? Math.min(4, Math.ceil(L.nets.tram.reduce((a, w) => a + w.L, 0) / 900)) : 0;
    const nTrain = L.nets.rail.reduce((a, w) => a + w.L, 0) > 400 ? 1 : 0;
    const nBike = L.nets.road.length ? Math.round(nCar * .12) : 0;
    // vorhandene wiederverwenden
    const want = { car: nCar, ped: nPed, tram: nTram, train: nTrain, bike: nBike };
    const have = { car: [], ped: [], tram: [], train: [], bike: [] }; for (const v of L.veh) (have[v.cat] || []).push(v); for (const p of L.peds) have.ped.push(p);
    for (const cat in have) { const keep = have[cat].slice(0, want[cat]); for (const x of have[cat].slice(want[cat])) for (const m of x.models) { m.show = false; V().scene.primitives.remove(m); L.models.splice(L.models.indexOf(m), 1); } have[cat] = keep; }
    L.veh = [...have.car, ...have.tram, ...have.train, ...have.bike]; L.peds = have.ped;
    for (const v of L.veh) if (!placeVeh(v)) v.dead = true;
    for (const p of L.peds) placePed(p);
    const jobs = [];
    for (let i = have.car.length; i < nCar; i++) jobs.push(async () => { const v = { cat: 'car', net: 'road', models: [] }; if (!placeVeh(v)) return; const kd = vehicleKind(v.w); Object.assign(v, kd); v.models = [await model(kd.key)]; L.veh.push(v); });
    for (let i = have.bike.length; i < nBike; i++) jobs.push(async () => { const v = { cat: 'bike', t: 'bike', net: L.nets.cyc.length ? 'cyc' : 'road', len: 1.8, models: [] }; if (!placeVeh(v)) return; v.models = [await model(['bike', pickOf([0xc0392b, 0x2e6fd1, 0xe0a326, 0x3f8f5a, 0xe9e4da])])]; v.v = rnd(4, 6); L.veh.push(v); });
    for (let i = have.tram.length; i < nTram; i++) jobs.push(async () => { const v = { cat: 'tram', t: 'tram', net: 'tram', len: 31, models: [] }; if (!placeVeh(v)) return; for (const part of ['head', 'mid', 'tail']) v.models.push(await model(['tram', 0xc8102e, part])); L.veh.push(v); });
    for (let i = have.train.length; i < nTrain; i++) jobs.push(async () => { const v = { cat: 'train', t: 'train', net: 'rail', len: 125, models: [] }; if (!placeVeh(v)) return; v.models.push(await model(['train', 'loco'])); for (let k = 0; k < 4; k++) v.models.push(await model(['train', 'wagon'])); L.veh.push(v); });
    for (let i = have.ped.length; i < nPed; i++) jobs.push(async () => { const p = { models: [] }; placePed(p); const key = ['p', pickOf(CLOTH), pickOf([0x22262c, 0x2b3a55, 0x4b4f55, 0x6b5a48, 0x1c1c1e]), pickOf(SKIN), pickOf(HAIR), +rnd(1.6, 1.9).toFixed(2), Math.random() < .3 ? 1 : 0]; p.models = [await model(key)]; L.peds.push(p); });
    // nacheinander, damit das Bild flüssig bleibt
    for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(j => j().catch(e => R().err('Modell', e))));   // in kleinen Gruppen, damit das Bild flüssig bleibt
  }
  function placePed(p) { const N = L.nets.foot.length ? L.nets.foot : L.nets.road; if (!N.length) return; p.w = pickW(N, false); p.dir = Math.random() < .5 ? 1 : -1; p.s = Math.random() * p.w.L; p.v = rnd(1.05, 1.5); p.off = N === L.nets.road ? 4.5 : rnd(-.8, .8); p.ph = Math.random() * 6; p.pause = 0; }

  /* ---------- Schiffe auf grossen Seen (Position SIMULIERT, Seefläche echt aus OSM) ---------- */
  const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi) c = !c; } return c; };
  async function boats(water) {
    for (const b of L.boats) { V().scene.primitives.remove(b.m); L.models.splice(L.models.indexOf(b.m), 1); } L.boats = [];
    for (const poly of water) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]); a = Math.abs(a / 2); if (a < 4e5) continue;
      const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); const rndIn = () => { for (let k = 0; k < 60; k++) { const x = rnd(Math.min(...xs), Math.max(...xs)), y = rnd(Math.min(...ys), Math.max(...ys)); if (inPoly(x, y, poly) && poly.every(p => Math.hypot(p[0] - x, p[1] - y) > 60)) return [x, y]; } return null; };
      const h = poly.map(p => p.h).filter(Number.isFinite).sort((p, q) => p - q)[0] || 560;
      for (let n = 0; n < Math.min(3, Math.ceil(a / 2e6)); n++) { const p0 = rndIn(); if (!p0) continue; const m = await model(['boat']); L.boats.push({ m, p: p0, to: rndIn() || p0, h: h - .3, v: rnd(5, 7), poly, next: rndIn }); } }
  }
  function boatTick(dt) { for (const b of L.boats) { const dx = b.to[0] - b.p[0], dy = b.to[1] - b.p[1], d = Math.hypot(dx, dy); if (d < 30) { b.to = b.next() || b.p; continue; }
      b.p = [b.p[0] + dx / d * b.v * dt, b.p[1] + dy / d * b.v * dt]; b.m.show = true; setMatrix(b.m, b.p[0], b.p[1], b.h + Math.sin(performance.now() / 900) * .08, Math.atan2(dy, dx), 0); } }
  /* ---------- Bewegung (Fahrphysik) ---------- */
  function nextWay(v, net) {
    const N = L.nets[net], node = v.dir > 0 ? v.w.n1 : v.w.n0; const cand = (N.idx.get(node) || []).filter(w => w !== v.w && !(w.oneway === 1 && w.n1 === node && w.n0 !== node) && !(w.oneway === -1 && w.n0 === node));
    const head = at(v.w, v.dir > 0 ? v.w.L : 0, 0, v.dir)[3];
    if (!cand.length) { if (v.w.oneway || net === 'rail' || net === 'tram') return false; v.dir = -v.dir; return true; }
    const sc = cand.map(w => { const d = w.n0 === node ? 1 : -1; const h2 = at(w, d > 0 ? 0 : w.L, 0, d)[3]; let dh = Math.abs(((h2 - head + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return { w, d, k: (net === 'tram' || net === 'rail' ? 8 : 1.5) * Math.exp(-dh * 1.2) + .05 }; });
    const tot = sc.reduce((a, x) => a + x.k, 0); let r = Math.random() * tot; let ch = sc[0]; for (const x of sc) { r -= x.k; if (r <= 0) { ch = x; break; } }
    v.w = ch.w; v.dir = ch.d; v.s = ch.d > 0 ? 0 : ch.w.L; return true;
  }
  function step(dt, t) {
    const ph = phase(t), byWay = new Map();
    for (const v of L.veh) { const k = v.w.id + (v.dir > 0 ? '+' : '-'); if (!byWay.has(k)) byWay.set(k, []); byWay.get(k).push(v); }
    for (const list of byWay.values()) list.sort((a, b) => (a.s - b.s) * a.dir);
    for (const list of byWay.values()) for (let i = 0; i < list.length; i++) {
      const v = list[i], ahead = list[i + 1]; if (v.dead) continue;
      const pos = v.dir > 0 ? v.s : v.w.L - v.s; let free = v.w.L - pos + 25;
      if (ahead) free = Math.min(free, Math.abs(ahead.s - v.s) - (ahead.len + v.len) / 2 - 2);
      if (v.net === 'road') for (const sg of v.w.sig) { const sp = v.dir > 0 ? sg.s : v.w.L - sg.s, dist = sp - pos; if (dist > 0 && dist < 45) { const st = ph[sg.ph]; if (st === 'R' || (st === 'Y' && dist > v.v * v.v / 8)) free = Math.min(free, dist - 3.5); } }
      if ((v.t === 'bus' || v.t === 'tram') && v.w.stop.length) for (const so of v.w.stop) { const sp = v.dir > 0 ? so : v.w.L - so, dist = sp - pos; if (dist > 0 && dist < 40 && v.lastStop !== v.w.id + so) { free = Math.min(free, dist); if (dist < 1.2 && v.v < .4) { v.hold = 18; v.lastStop = v.w.id + so; } } }
      const endNear = v.w.L - pos; const vmax = (v.net === 'tram' ? 11 : v.net === 'rail' ? 22 : v.t === 'bike' ? 5.5 : v.t === 'bus' || v.t === 'truck' ? Math.min(v.w.vmax, 13) : v.w.vmax) * (endNear < 14 && v.net === 'road' ? .6 : 1);
      const safe = Math.sqrt(Math.max(0, 2 * 4 * Math.max(0, free - v.v * .9)));
      let target = Math.min(vmax, safe); if (v.hold > 0) { v.hold -= dt; target = 0; }
      const acc = target > v.v ? (v.net === 'rail' ? .6 : v.net === 'tram' ? 1.1 : 2.2) : -(v.net === 'rail' ? 1 : 4.5);
      v.v = Math.max(0, target > v.v ? Math.min(target, v.v + acc * dt) : Math.max(target, v.v + acc * dt));
      v.s += v.v * dt * v.dir;
      if (v.s > v.w.L || v.s < 0) { const over = v.s > v.w.L ? v.s - v.w.L : -v.s; if (!nextWay(v, v.net)) { placeVeh(v); continue; } v.s += over * v.dir; }
    }
    for (const p of L.peds) { if (!p.w) continue; if (p.pause > 0) { p.pause -= dt; continue; } p.s += p.v * dt * p.dir; p.ph += dt * p.v * 2 * Math.PI / 1.45;
      if (p.s > p.w.L || p.s < 0) { const N = L.nets.foot.length ? 'foot' : 'road'; const node = p.dir > 0 ? p.w.n1 : p.w.n0; const cand = (L.nets[N].idx.get(node) || []).filter(w => w !== p.w);
        if (cand.length && Math.random() < .9) { const w = pickOf(cand); p.w = w; p.dir = w.n0 === node ? 1 : -1; p.s = p.dir > 0 ? 0 : w.L; } else { p.dir = -p.dir; p.s = Math.max(0, Math.min(p.w.L, p.s)); if (Math.random() < .3) p.pause = rnd(2, 8); } } }
  }

  /* ---------- Darstellung ---------- */
  const T = { m: null, l: null };
  function setMatrix(model, x, y, z, hd, pitch) {
    const c = C(); if (!T.m) { T.m = new c.Matrix4(); T.l = new c.Matrix4(); }
    const ch = Math.cos(hd), sh = Math.sin(hd), cp = Math.cos(pitch), sp = Math.sin(pitch), l = T.l;
    // Rz(hd) * Ry(-pitch): X vorne (mit Steigung), Y links, Z oben
    l[0] = ch * cp; l[1] = sh * cp; l[2] = sp; l[3] = 0; l[4] = -sh; l[5] = ch; l[6] = 0; l[7] = 0; l[8] = -ch * sp; l[9] = -sh * sp; l[10] = cp; l[11] = 0; l[12] = x; l[13] = y; l[14] = z; l[15] = 1;
    c.Matrix4.multiplyTransformation(L.E, l, model.modelMatrix); model.modelMatrix = model.modelMatrix;
  }
  let lastT = 0, accT = 0, lightsT = 0;
  function tick(t) {
    if (!L.E || L.loading) return; const dt = Math.min(.1, (t - (lastT || t)) / 1000); lastT = t; accT += dt;
    step(dt, t); boatTick(dt);
    const c = C(), cam = camLocal(), far = (R().S.mode === 'walk' || R().S.mode === 'vehicle') ? 260 : 650, vis = { car: 0, van: 0, truck: 0, bus: 0, tram: 0, train: 0, bike: 0, ped: 0 };
    const night = R().S.look ? R().S.look.night : 0;
    for (const v of L.veh) { if (v.dead || !v.models.length) continue;
      if (v.models.length === 1) { const p = at(v.w, v.s, v.net === 'road' ? (v.w.oneway ? 0 : (v.w.major ? 2.2 : 1.6)) + (v.t === 'bike' ? 1.6 : 0) : 0, v.dir); const dd = Math.hypot(p[0] - cam[0], p[1] - cam[1]); const m = v.models[0]; m.show = dd < far; if (m.show) { setMatrix(m, p[0], p[1], p[2] + .02, p[3], p[4]); vis[v.t]++; } v.pos = p; }
      else { const gap = v.net === 'tram' ? [0, 10, 20] : [0, 22.9, 49.5, 76.1, 102.7]; let shown = false;
        v.models.forEach((m, i) => { let s = v.s - v.dir * gap[i]; const w = v.w, dir = v.dir; if (s < 0 || s > w.L) s = Math.max(0, Math.min(w.L, s));   // Glieder folgen dem Gleis (an Weichen vereinfacht)
          const p = at(w, s, 0, dir); const dd = Math.hypot(p[0] - cam[0], p[1] - cam[1]); m.show = dd < far * 1.3; if (m.show) { setMatrix(m, p[0], p[1], p[2] + .02, p[3], p[4]); shown = true; } if (!i) v.pos = p; });
        if (shown) vis[v.t]++; }
    }
    for (const p of L.peds) { if (!p.w || !p.models.length) continue; const q = at(p.w, p.s, p.off, p.dir); const dd = Math.hypot(q[0] - cam[0], q[1] - cam[1]); const m = p.models[0]; m.show = dd < far * .7;
      if (m.show) { setMatrix(m, q[0], q[1], q[2], q[3], 0); vis.ped++;
        if (dd < 160 && m.ready) { const g = RXGLB.gait(p.ph, p.pause > 0 ? 0 : 1); for (const n of ['ga', 'gb', 'ka', 'kb', 'aa', 'ab', 'fa', 'fb']) swing(m, n, g[n], n[0] === 'g' || n[0] === 'a' ? g.dz : 0); swing(m, 'body', 0, g.dz); } } }
    // Ampeln schalten
    if (L.sigModel && L.sigModel.ready) { const ph = phase(t); for (const g of ['A', 'B']) for (const col of ['R', 'Y', 'G']) { const n = L.sigModel.getNode(col + g); if (n) n.show = ph[g] === col; } }
    if (L.lampModel && L.lampModel.ready) { const n = L.lampModel.getNode('bulb'); if (n) n.show = night > .15; }
    // Lichter für den Gebäude-Shader (nächste Laternen + Scheinwerfer) – nur nachts
    if (t - lightsT > 120 && R().S.shader) { lightsT = t; const sh = R().S.shader, pos = V().camera.positionWC, view = V().camera.viewMatrix; const NL = 16;
      const list = []; if (night > .15) { for (const w of L.lampWC) list.push([c.Cartesian3.distanceSquared(w, pos), w, 1]);
        list.sort((a, b) => a[0] - b[0]); list.length = Math.min(list.length, 12);
        const cars = L.veh.filter(v => v.pos && v.models[0] && v.models[0].show && v.t !== 'bike').map(v => { const f = at(v.w, v.s + 6 * v.dir, 1.6, v.dir); const wc = c.Matrix4.multiplyByPoint(L.E, new c.Cartesian3(f[0], f[1], f[2] + .6), new c.Cartesian3()); return [c.Cartesian3.distanceSquared(wc, pos), wc, .7]; }).sort((a, b) => a[0] - b[0]).slice(0, NL - list.length);
        list.push(...cars); }
      for (let i = 0; i < NL; i++) { const e = list[i]; if (e && e[0] < 9e5) { const ec = c.Matrix4.multiplyByPoint(view, e[1], new c.Cartesian3()); sh.setUniform('u_l' + i, new c.Cartesian4(ec.x, ec.y, ec.z, e[2])); } else sh.setUniform('u_l' + i, new c.Cartesian4(0, 0, 0, 0)); }
    }
    L.visible = vis;
  }
  const NODE_T = {};
  function swing(m, name, a, dz = 0) { const c = C(), n = m.getNode(name); if (!n) return; const base = n.originalMatrix || c.Matrix4.IDENTITY; const r = c.Matrix4.fromRotationTranslation(c.Matrix3.fromRotationY(a), new c.Cartesian3(base[12], base[13], base[14] + dz)); n.matrix = r; }

  /* ---------- Flugzeuge (ECHT: ADS-B, zwischen Abrufen geschätzt) ---------- */
  async function planes() {
    try { const c = C(), cg = V().camera.positionCartographic, lat = c.Math.toDegrees(cg.latitude), lon = c.Math.toDegrees(cg.longitude);
      const d = await fetch(R().API + `flights?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&nm=35`, { signal: AbortSignal.timeout(12000) }).then(r => r.json());
      L.src.planes = d.quelle || 'ADS-B'; const seen = new Set();
      for (const a of (d.ac || []).slice(0, 25)) { if (a.al == null || a.g) continue; seen.add(a.h);
        let p = L.planes.get(a.h); if (!p) { p = { h: a.h, c: a.c, m: null }; L.planes.set(a.h, p); model(['plane']).then(m => { p.m = m; }); }
        Object.assign(p, { lat: a.la, lon: a.lo, alt: a.al * .3048 + R().GEOID_CH, gs: (a.gs || 0) * .5144, tr: (a.tr || 0) * Math.PI / 180, vr: (a.vr || 0) * .00508, at: performance.now(), c: a.c }); }
      for (const [k, p] of L.planes) if (!seen.has(k)) { if (p.m) { V().scene.primitives.remove(p.m); } L.planes.delete(k); }
    } catch (e) { L.src.planes = 'nicht erreichbar'; }
  }
  function planeTick() {
    const c = C(); for (const p of L.planes.values()) { if (!p.m) continue; const dt = (performance.now() - p.at) / 1000;
      const lat = p.lat + Math.cos(p.tr) * p.gs * dt / 111000, lon = p.lon + Math.sin(p.tr) * p.gs * dt / (111000 * Math.cos(p.lat * Math.PI / 180)), alt = p.alt + p.vr * dt;
      const pos = c.Cartesian3.fromDegrees(lon, lat, alt), E = c.Transforms.eastNorthUpToFixedFrame(pos), a = Math.PI / 2 - p.tr, ca = Math.cos(a), sa = Math.sin(a);
      const l = new c.Matrix4(ca, -sa, 0, 0, sa, ca, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); p.m.modelMatrix = c.Matrix4.multiplyTransformation(E, l, new c.Matrix4()); p.m.show = c.Cartesian3.distance(pos, V().camera.positionWC) < 40000; }
  }

  /* ---------- Steuerung ---------- */
  function exclude() { return L.models.concat([L.lampModel, L.sigModel].filter(Boolean)); }
  let watchT = 0;
  function start() {
    if (L.started) return; L.started = true;
    setInterval(async () => {
      if (L.loading || !V()) return; const c = C(), v = V();
      const cg = v.camera.positionCartographic; const g = R().groundNow(cg) ?? (R().S.camGround ?? 500);
      const agl = cg.height - g; if (agl > 3500) { L.status = 'aus (Kamera zu hoch)'; for (const x of L.veh) for (const m of x.models) m.show = false; return; }
      const px = new c.Cartesian2(v.canvas.clientWidth / 2, v.canvas.clientHeight * .58); let hit = null; try { hit = v.scene.pickPositionSupported ? v.scene.pickPosition(px) : null; } catch (e) {}
      const tc = hit ? c.Cartographic.fromCartesian(hit) : cg; const lon = c.Math.toDegrees(tc.longitude), lat = c.Math.toDegrees(tc.latitude);
      const A = L.area; const moved = A ? Math.hypot((lon - A.lon0) * A.cosl * 111319, (lat - A.lat0) * 110574) : 1e9;
      if (moved > (A ? A.r * .55 : 0)) { try { await load(lon, lat); } catch (e) { L.loading = false; L.status = 'OSM nicht erreichbar: ' + e.message; R().err('Leben', e); } }
    }, 2500);
    planes(); setInterval(planes, 15000);
    V().scene.preRender.addEventListener(planeTick);
  }
  function stats() {
    const nets = L.nets, km = k => +(nets[k].reduce((a, w) => a + w.L, 0) / 1000).toFixed(1);
    return { life: { status: L.status, quelle: L.src, simulation: 'Fahrzeuge, Menschen, Ampelphasen = SIMULATION auf echten OSM-Daten', netzKm: { strasse: km('road'), fuss: km('foot'), tram: km('tram'), bahn: km('rail'), velo: km('cyc') },
      ampelnEcht: L.signals.length, laternenEcht: L.lampsReal || 0, laternenErgaenzt: L.lamps.length - (L.lampsReal || 0), haltestellen: L.nodesN || {}, hoehenVersatz: +L.hOff.toFixed(1),
      schiffe: L.boats.length, fahrzeuge: L.veh.length, menschen: L.peds.length, flugzeugeLive: L.planes.size, imBild: L.visible, modelle: L.models.length } };
  }
  function frameOf(v, out) { if (!v || !v.pos) return null; const c = C(); const p = v.pos; const m = new c.Matrix4(); setMatrix({ modelMatrix: m }, p[0], p[1], p[2], p[3], p[4]); return m; }
  function nearestVehicle() { const cam = camLocal(); let best = null, bd = 1e9; for (const v of L.veh) { if (!v.pos || v.t === 'train') continue; const d = Math.hypot(v.pos[0] - cam[0], v.pos[1] - cam[1]); if (d < bd) { bd = d; best = v; } } return best; }
  window.RXLIFE = { start, tick, stats, exclude, frameOf, nearestVehicle, reset: () => { if (L.area) spawn(); }, get L() { return L; } };
  Object.defineProperty(window.RXLIFE, 'waterR', { get: () => L.waterR });
})();
