/* WORLD ENGINE · Realitätsebenen
   Jede Ebene: Quelle, Stand, Status (LIVE / VERZÖGERT / SIMULATION / PROGNOSE / OFFLINE / NICHT EINGERICHTET).
   Abfragen nur, solange die Ebene sichtbar ist, mit Mindestabstand zwischen Abrufen – keine Dauerschleifen gegen Anbieter. */
import { THREE } from './engine.js';
import { ecef, geodetic, distance } from './geo.js';
import { createBahn, lage } from './bahn.js';

export const LAYER_DEFS = [
  { id: 'wetter', name: 'Wetter', icon: '☁' },
  { id: 'flugzeuge', name: 'Flugzeuge', icon: '✈' },
  { id: 'satelliten', name: 'Satelliten', icon: '◌' },
  { id: 'erdbeben', name: 'Erdbeben', icon: '◎' },
  { id: 'nachrichten', name: 'Nachrichten', icon: '▤' },
  { id: 'orte', name: 'Sehenswürdigkeiten', icon: '◆' },
  { id: 'oev', name: 'ÖV', icon: '▭' },
  { id: 'schiffe', name: 'Schiffe', icon: '⛴' },
  { id: 'verkehr', name: 'Verkehr', icon: '≋' },
  { id: 'radar', name: 'Niederschlagsradar', icon: '◍' },
  { id: 'persoenlich', name: 'Persönliche Orte', icon: '⌂' },
];
const WMO = c => c == null ? 'klar' : c <= 1 ? 'klar' : c === 2 ? 'bewoelkt' : c === 3 ? 'bedeckt' : c <= 48 ? 'nebel' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'schnee' : 'regen';
export const wmoArt = WMO;

export function createLayers(ctx, { api, bus, log, markers, atmo, getCity, heights = null }) {
  const st = new Map(LAYER_DEFS.map(d => [d.id, { ...d, on: false, status: 'AUS', quelle: '', stand: null, detail: '' }]));
  const set = (id, patch) => { const s = Object.assign(st.get(id), patch); bus.emit('world:layer', { ...s }); return s; };
  const group = new THREE.Group(); ctx.earthGroup.add(group);
  const timers = {};

  /* ---------- Wetter am betrachteten Ort (getrennt vom eigenen Standort) ---------- */
  let wxAt = null, wxBusy = false, steht = null;
  async function weatherHere(c, force) {
    if (wxBusy) return; const v = c.view;
    if (!force && wxAt && distance(wxAt.lat, wxAt.lon, v.lat, v.lon) < 8000 && Date.now() - wxAt.t < 10 * 60e3) return;
    if (v.range > 400000) return;
    /* Erst fragen, wenn die Kamera steht: ein Flug über halb Europa ist eine Abfrage, nicht vierzig */
    if (!force) { if (!steht || distance(steht.lat, steht.lon, v.lat, v.lon) > 300) { steht = { lat: v.lat, lon: v.lon, t: Date.now() }; return; } if (Date.now() - steht.t < 900) return; }
    wxBusy = true;
    try {
      const d = await api.call('weather', `weather?lat=${v.lat.toFixed(3)}&lon=${v.lon.toFixed(3)}&label=Ansicht`);
      wxAt = { lat: v.lat, lon: v.lon, t: Date.now(), d };
      const art = WMO(d.jetzt && d.jetzt.code), menge = Math.min(1, ((d.jetzt && d.jetzt.niederschlag) || 0) / 3 + .3);
      if (!atmo.weather.sim) atmo.setWeather({ art, menge, quelle: 'Open-Meteo', stand: d.stand });
      set('wetter', { status: 'LIVE', quelle: 'Open-Meteo über JARVIS-Backend', stand: d.stand, detail: `${Math.round(d.jetzt.temp)}° · ${d.jetzt.wetter}`, data: d });
      bus.emit('world:weather', { ...d, art });
    } catch (e) { set('wetter', { status: 'OFFLINE', detail: e.message }); }
    finally { wxBusy = false; }
  }

  /* ---------- Flugzeuge (LIVE, ADS-B über das Backend) ---------- */
  const planeGeo = ctx.trackGeometry(airliner());
  const planes = new THREE.InstancedMesh(planeGeo, new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: .4, metalness: .3, emissive: 0x223344, emissiveIntensity: .25, side: THREE.DoubleSide }), 400);
  planes.count = 0; planes.frustumCulled = false; group.add(planes);
  const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffd27a, size: 3, sizeAttenuation: false, transparent: true, opacity: .95, depthWrite: false }));
  dots.frustumCulled = false; group.add(dots);
  let ac = [], acAt = 0, acBusy = false, acCenter = null;
  async function flights(c) {
    const v = c.view; if (acBusy) return;
    const nm = Math.round(Math.min(250, Math.max(25, v.range / 1852 * .9)));
    if (Date.now() - acAt < 20000 && acCenter && distance(acCenter[0], acCenter[1], v.lat, v.lon) < nm * 1852 * .4) return;
    if (v.range > 3.5e6) { set('flugzeuge', { status: 'LIVE', detail: 'näher heranzoomen (Region wählen)' }); return; }
    acBusy = true;
    try { const d = await api.call('flights', `flights?lat=${v.lat.toFixed(2)}&lon=${v.lon.toFixed(2)}&nm=${nm}`, { timeout: 15000 });
      ac = (d.ac || []).filter(a => Number.isFinite(a.la) && Number.isFinite(a.lo)).map(a => ({ ...a, t0: Date.now() })); acAt = Date.now(); acCenter = [v.lat, v.lon];
      set('flugzeuge', { status: 'LIVE', quelle: d.quelle, stand: d.stand, detail: `${ac.length} Flugzeuge im Umkreis von ${nm} NM` });
      markers.setGroup('flugzeuge', ac.slice(0, 30).map(a => ({ lat: a.la, lon: a.lo, h: (a.al || 0) * .3048, label: (a.c || a.h || '').trim(), sub: `${Math.round((a.al || 0) * .3048)} m · ${Math.round((a.gs || 0) * 1.852)} km/h`, kind: 'flug', minRange: 0, maxRange: 900000 })));
    } catch (e) { set('flugzeuge', { status: 'OFFLINE', detail: e.message }); }
    finally { acBusy = false; }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sx = new THREE.Vector3();
  function drawPlanes(c) {
    planes.count = 0; const pts = [];
    const now = Date.now(), big = c.alt > 150000;
    for (const a of ac) {
      /* Fortschreibung zwischen zwei Abrufen aus Geschwindigkeit und Kurs (gekennzeichnet als geschätzt) */
      const dt = (now - a.t0) / 1000, gs = (a.gs || 0) * .5144, tr = (a.tr || 0) * Math.PI / 180;
      const lat = a.la + Math.cos(tr) * gs * dt / 111320, lon = a.lo + Math.sin(tr) * gs * dt / (111320 * Math.cos(a.la * Math.PI / 180));
      const h = Math.max(50, (a.al === 'ground' ? 0 : a.al || 0) * .3048), p = ecef(lat, lon, h);
      if (big || planes.count >= 400) { pts.push(...p); continue; }
      /* Ausrichtung: lokale Achsen Ost/Nord/Oben am Flugzeug, Rumpf zeigt in Flugrichtung */
      const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
      const e = new THREE.Vector3(-Math.sin(lo), Math.cos(lo), 0), u = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)), n = new THREE.Vector3().crossVectors(u, e);
      const fwd = n.clone().multiplyScalar(Math.cos(tr)).addScaledVector(e, Math.sin(tr)), side = new THREE.Vector3().crossVectors(fwd, u);
      M.makeBasis(fwd, u, side); Q.setFromRotationMatrix(M);
      const sc = c.alt < 30000 ? 1 : Math.max(1, Math.min(60, c.alt / 900)); Sx.set(sc, sc, sc); P.set(...p);
      M.compose(P, Q, Sx); planes.setMatrixAt(planes.count++, M);
    }
    planes.instanceMatrix.needsUpdate = true;
    dots.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); dots.visible = pts.length > 0;
  }

  /* ---------- Satelliten (LIVE aus NORAD-Bahnelementen, Bahn berechnet mit SGP4) ---------- */
  let sats = [], satLib = null, satAt = 0, satBusy = false, satPts = null;
  async function satellites() {
    if (satBusy || (sats.length && Date.now() - satAt < 2 * 3600e3)) return; satBusy = true;
    try {
      satLib = satLib || await import('../../vendor/satellite.es.js');
      const d = await api.call('sats', 'sats?g=stations,visual,gps-ops,galileo,weather', { timeout: 20000 });
      sats = d.sats.slice(0, 700).map(s => { try { return { n: s.n, rec: satLib.twoline2satrec(s.l1, s.l2) }; } catch (e) { return null; } }).filter(Boolean); satAt = Date.now();
      set('satelliten', { status: 'LIVE', quelle: d.quelle, stand: d.stand, detail: `${sats.length} Satelliten, Positionen berechnet (SGP4)` });
      satPts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0x9fe3ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: .9, depthWrite: false })); satPts.frustumCulled = false; group.add(satPts);
    } catch (e) { set('satelliten', { status: 'OFFLINE', detail: e.message }); }
    finally { satBusy = false; }
  }
  let satT = 0;
  function drawSats(c) {
    if (!satPts || !satLib || performance.now() - satT < 1000) return; satT = performance.now();
    const t = c.time, gmst = satLib.gstime(t), arr = []; let iss = null;
    for (const s of sats) { const pv = satLib.propagate(s.rec, t); if (!pv || !pv.position) continue; const g = satLib.eciToGeodetic(pv.position, gmst); const lat = g.latitude * 180 / Math.PI, lon = g.longitude * 180 / Math.PI, h = g.height * 1000;
      arr.push(...ecef(lat, lon, h)); if (/ISS \(ZARYA\)/.test(s.n)) iss = { lat, lon, h }; }
    satPts.geometry.dispose(); satPts.geometry = new THREE.BufferGeometry(); satPts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    markers.setGroup('satelliten', iss ? [{ lat: iss.lat, lon: iss.lon, h: iss.h, label: 'ISS', sub: `${Math.round(iss.h / 1000)} km Höhe · LIVE berechnet`, kind: 'sat', minRange: 2e6 }] : []);
  }

  /* ---------- Erdbeben (LIVE, USGS, gemeinfrei) ---------- */
  let quakesAt = 0;
  async function quakes() {
    if (Date.now() - quakesAt < 10 * 60e3) return; quakesAt = Date.now();
    try {
      const r = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json(); const list = d.features.map(f => ({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], mag: f.properties.mag, ort: f.properties.place, t: f.properties.time })).sort((a, b) => b.mag - a.mag);
      markers.setGroup('erdbeben', list.slice(0, 40).map(q => ({ lat: q.lat, lon: q.lon, h: 0, label: 'M ' + q.mag.toFixed(1), sub: `${q.ort} · ${new Date(q.t).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`, kind: 'beben', pulse: q.mag })));
      set('erdbeben', { status: 'LIVE', quelle: 'USGS Earthquake Hazards Program', stand: new Date(d.metadata.generated).toISOString(), detail: `${list.length} Beben ≥ M2.5 in 7 Tagen` });
    } catch (e) { quakesAt = 0; set('erdbeben', { status: 'OFFLINE', detail: e.message }); }
  }

  /* ---------- Nachrichten-Brennpunkte (LIVE über das Backend) ---------- */
  let newsAt = 0;
  async function news() {
    if (Date.now() - newsAt < 10 * 60e3) return; newsAt = Date.now();
    try { const d = await api.call('news', 'news', { timeout: 30000 });
      markers.setGroup('nachrichten', (d.hotspots || []).filter(h => h.lat != null && h.headline).slice(0, 14).map(h => ({ lat: h.lat, lon: h.lon, h: 0, label: h.n, sub: h.headline, kind: 'news', minRange: 6e5 })));
      set('nachrichten', { status: 'LIVE', quelle: 'JARVIS-Nachrichten (GDELT, Google News, SRF u. a.)', stand: d.stand, detail: `${(d.hotspots || []).length} Brennpunkte` });
    } catch (e) { newsAt = 0; set('nachrichten', { status: 'OFFLINE', detail: e.message }); }
  }

  /* ---------- Sehenswürdigkeiten (OpenStreetMap, aus den aufbereiteten Stadtdaten) ---------- */
  function sights() {
    const c = getCity(); if (!c) { set('orte', { status: 'LIVE', detail: 'Stadt öffnen, um Orte zu sehen' }); return; }
    const list = (c.pois || []).slice(0, 40);
    markers.setGroup('orte', list.map(p => ({ lat: p.lat, lon: p.lon, h: c.ground(...c.local(p.lat, p.lon)) + 18, label: p.name, sub: p.art, kind: 'ort', maxRange: 6000 })));
    set('orte', { status: 'LIVE', quelle: 'OpenStreetMap (ODbL)', stand: c.stats.stand, detail: `${list.length} Orte in ${c.title || c.name.split(':')[1]}` });
  }

  /* ---------- ÖV-Abfahrten (LIVE, transport.opendata.ch, kostenlos) ---------- */
  const bahn = createBahn(), boden = (la, lo) => (heights && heights.height(la, lo)) ?? 0; let oevBusy = false;
  async function oev(c) {
    const v = c.view; if (v.range > 12000) { if (st.get('oev').detail !== 'näher heranzoomen') set('oev', { status: 'LIVE', detail: 'näher heranzoomen' }); return; }
    if (!(v.lat > 45.7 && v.lat < 47.9 && v.lon > 5.8 && v.lon < 10.6)) { if (st.get('oev').status !== 'NICHT EINGERICHTET') set('oev', { status: 'NICHT EINGERICHTET', detail: 'Hier fehlt eine freie Echtzeitquelle. In der Schweiz ist sie da.' }); return; } if (oevBusy) return; oevBusy = true;
    try {
      const T = await bahn.lade(v); if (!T) return; const zeit = x => new Date(x.stop.departure).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
      markers.setGroup('oev', T.map(({ s, b }) => ({ lat: s.coordinate.x, lon: s.coordinate.y, h: boden(s.coordinate.x, s.coordinate.y) + 6, label: s.name, sub: b.slice(0, 4).map(x => `${x.category}${x.number || ''} nach ${x.to} ${zeit(x)}${x.stop.delay ? ' +' + x.stop.delay + "'" : ''}`).join('\n') || 'keine Abfahrten', kind: 'oev', maxRange: 15000 })));
      const F = bahn.fahrten().filter(f => { const p = lage(f, Date.now()); return p && distance(p.lat, p.lon, v.lat, v.lon) < 4000; }).slice(0, 40);
      markers.setGroup('fahrten', F.map(f => ({ lat: 0, lon: 0, pos: () => { const p = lage(f, Date.now()); return p && [p.lat, p.lon, boden(p.lat, p.lon) + 4]; }, label: f.linie, sub: `nach ${f.nach}${f.verspaetung ? `, ${f.verspaetung} min später` : ', pünktlich'}. Lage berechnet`, kind: 'fahrt', maxRange: 9000 })));
      set('oev', { status: 'LIVE', quelle: 'transport.opendata.ch: Fahrplan mit Verspätungen. Die Lage unterwegs ist daraus berechnet, kein GPS.', stand: new Date().toISOString(), detail: `${F.length} Fahrzeuge unterwegs, ${T.length} Haltestellen` });
    } catch (e) { set('oev', { status: 'OFFLINE', detail: e.message }); } finally { oevBusy = false; }
  }
  /* ---------- Schiffe (LIVE, AIS): frei verfügbar nur für Ostsee und finnische Gewässer ---------- */
  let schAt = 0, schPos = null, schBusy = false;
  async function schiffe(c) {
    const v = c.view; if (!(v.lat > 53 && v.lat < 67 && v.lon > 9 && v.lon < 31)) { if (st.get('schiffe').status !== 'NICHT EINGERICHTET') { markers.setGroup('schiffe', []); schPos = null; set('schiffe', { status: 'NICHT EINGERICHTET', quelle: 'Digitraffic (Fintraffic), CC BY 4.0', detail: 'Freie Live-Positionen gibt es für die Ostsee. Für dieses Gebiet ist keine freie Quelle angebunden.' }); } return; }
    if (schBusy || schPos && Date.now() - schAt < 60000 && distance(schPos[0], schPos[1], v.lat, v.lon) < v.range * .4) return; schBusy = true; schAt = Date.now(); schPos = [v.lat, v.lon];
    try { const km = Math.round(Math.min(120, Math.max(8, v.range / 1000))), r = await fetch(`https://meri.digitraffic.fi/api/ais/v1/locations?latitude=${v.lat.toFixed(3)}&longitude=${v.lon.toFixed(3)}&radius=${km}&from=${Date.now() - 20 * 60e3}`, { signal: AbortSignal.timeout(15000), credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); const L = ((await r.json()).features || []).filter(f => f.geometry && f.properties);
      markers.setGroup('schiffe', L.slice(0, 60).map(f => { const [lo, la] = f.geometry.coordinates, p = f.properties, t0 = p.timestampExternal || Date.now(), kn = p.sog < 60 ? p.sog : 0, k = (p.cog || 0) * Math.PI / 180; return { lat: la, lon: lo, h: 4, pos: () => { const dt = Math.min(600, (Date.now() - t0) / 1000) * kn * .5144; return [la + Math.cos(k) * dt / 111320, lo + Math.sin(k) * dt / (111320 * Math.cos(la * Math.PI / 180)), 4]; }, label: kn > .5 ? `${kn.toFixed(0)} kn` : 'liegt', sub: `MMSI ${f.mmsi || p.mmsi}, Position von ${new Date(t0).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}`, kind: 'schiff', maxRange: 600000 }; })); set('schiffe', { status: 'LIVE', quelle: 'Digitraffic (Fintraffic), CC BY 4.0', stand: new Date().toISOString(), detail: `${L.length} Schiffe im Umkreis von ${km} km` }); } catch (e) { schPos = null; schAt = Date.now(); set('schiffe', { status: 'OFFLINE', detail: e.message }); } finally { schBusy = false; }
  }

  const ON = {
    wetter: c => weatherHere(c, true), flugzeuge: flights, satelliten: satellites, erdbeben: quakes, nachrichten: news, orte: sights, oev, schiffe,
    verkehr: () => set('verkehr', { status: 'SIMULATION', quelle: 'JARVIS-Verkehrssimulation auf OSM-Strassen', detail: 'Live-Verkehrslage: NICHT EINGERICHTET (Phase 4)' }),
    radar: () => set('radar', { status: 'NICHT EINGERICHTET', quelle: '—', detail: 'Kein freier Radardienst angebunden. Wetter am Ort und Niederschlag kommen aus Open-Meteo.' }),
    persoenlich: () => set('persoenlich', { status: 'NICHT EINGERICHTET', quelle: '—', detail: 'Arbeitsplatz und eigene Orte sind nicht hinterlegt. Keine persönlichen Daten in der Testversion.' }),
  };
  let ctxLast = null;
  const api2 = {
    name: 'ebenen', state: () => [...st.values()].map(s => ({ ...s, data: undefined })), get: id => st.get(id),
    toggle(id, on = !st.get(id).on) {
      const s = set(id, { on, status: on ? 'PRÜFE' : 'AUS' });
      if (!on) { markers.setGroup(id, []); if (id === 'oev') markers.setGroup('fahrten', []); if (id === 'flugzeuge') { ac = []; planes.count = 0; dots.visible = false; } if (id === 'satelliten' && satPts) { group.remove(satPts); satPts.geometry.dispose(); satPts.material.dispose(); satPts = null; sats = []; } return s; }
      ctxLast && ON[id](ctxLast); return s;
    },
    refreshWeather() { ctxLast && weatherHere(ctxLast, true); },
    update(c) {
      ctxLast = c;
      weatherHere(c, false);                         /* Wetter am betrachteten Ort steuert immer die Atmosphäre */
      if (st.get('flugzeuge').on) { flights(c); drawPlanes(c); }
      if (st.get('satelliten').on) drawSats(c);
      if (st.get('oev').on) oev(c); if (st.get('schiffe').on) schiffe(c);
      if (st.get('orte').on && !timers.orte) { timers.orte = true; sights(); }
    },
    cityChanged() { timers.orte = false; },
    dispose() { ctx.freeObject(group); },
  };
  return api2;
}

/* Verkehrsflugzeug (Rumpf, gepfeilte Flügel, Leitwerk), Länge ≈ 38 m, Nase in +x */
function airliner() {
  const parts = [];
  const fus = new THREE.CapsuleGeometry(1.9, 33, 4, 10); fus.rotateZ(Math.PI / 2); parts.push(fus);
  const wing = new THREE.BufferGeometry(); const w = [[3, 0, 0], [-4, 0, 17.5], [-7, 0, 17.5], [-5, 0, 0], [3, 0, 0], [-4, 0, -17.5], [-7, 0, -17.5], [-5, 0, 0]];
  wing.setAttribute('position', new THREE.Float32BufferAttribute([...w[0], ...w[1], ...w[2], ...w[0], ...w[2], ...w[3], ...w[4], ...w[6], ...w[5], ...w[4], ...w[7], ...w[6]].map((v, i) => i % 3 === 1 ? v - .6 : v), 3)); parts.push(wing);
  const tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([-14, 1.5, 0, -19, 8, 0, -20.5, 8, 0, -14, 1.5, 0, -20.5, 8, 0, -19, 1.5, 0, -15, .8, 0, -19.5, .8, 6.5, -20.5, .8, 6.5, -15, .8, 0, -19.5, .8, -6.5, -20.5, .8, -6.5].concat([]), 3)); parts.push(tail);
  const out = new THREE.BufferGeometry(); const pos = [];
  parts.forEach(g => { const n = g.index ? g.toNonIndexed() : g; pos.push(...n.attributes.position.array); });
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.computeVertexNormals(); return out;
}
