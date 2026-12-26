/* WELT ERDE · Zusammenspiel aller Ebenen der World Engine
   SPACE (Planet) → REGION (Gelände + swisstopo-Luftbild) → CITY (OSM-Gebäude, Strassen, Bäume) → STREET (Referenz Bern) → ANALYSIS (holografisch)
   Ein einziger Grafikkontext über die Ressourcenverwaltung; Ebenen werden nach Kamerahöhe geladen und wieder freigegeben.
   Fällt 3D aus, bleibt eine hochwertige 2D-Ansicht – Chat, Navigation und Einstellungen funktionieren weiter. */
import { OS } from '../os.js';
import { toast as uiToast } from '../ui/dom.js';
import { PLACES, distance, sunElevation } from './geo.js';
import { FERN } from './terrain.js';
import { LAYER_DEFS, wmoArt } from './layers.js';
import { MODES } from './camera.js';

const CITIES = [
  { id: 'bern', name: 'Bern', lat: 46.948, lon: 7.4474, r: 1500 }, { id: 'thun', name: 'Thun', lat: 46.758, lon: 7.628, r: 700 },
  { id: 'koeniz', name: 'Köniz', lat: 46.924, lon: 7.414, r: 600 }, { id: 'muensingen', name: 'Münsingen', lat: 46.873, lon: 7.561, r: 500 },
  { id: 'muenchenbuchsee', name: 'Münchenbuchsee', lat: 47.021, lon: 7.451, r: 500 },
  { id: 'steffisburg', name: 'Steffisburg', lat: 46.779, lon: 7.633, r: 500 }, { id: 'schoenbuehl', name: 'Schönbühl', lat: 46.999, lon: 7.485, r: 600 },
];
/* echte Wahrzeichen (Lage aus OpenStreetMap/swisstopo) – ergänzen die benannten OSM-Punkte */
const LANDMARKS = [
  ['Zytglogge', 46.94797, 7.44787, 'Wahrzeichen · Uhrturm'], ['Berner Münster', 46.94716, 7.45109, 'Kirche · Spätgotik'], ['Bundeshaus', 46.94660, 7.44434, 'Parlament'],
  ['Käfigturm', 46.94817, 7.44365, 'Turm · Marktgasse'], ['Bärenpark', 46.94812, 7.45967, 'Bärengraben · Aare'], ['Bahnhof Bern', 46.94891, 7.43915, 'Hauptbahnhof'],
  ['Rosengarten', 46.95187, 7.45960, 'Park · Aussicht'], ['Kunstmuseum Bern', 46.95075, 7.44458, 'Museum'], ['Zentrum Paul Klee', 46.94892, 7.47436, 'Museum'],
  ['Nydeggbrücke', 46.94824, 7.45852, 'Brücke'], ['Kirchenfeldbrücke', 46.94468, 7.44975, 'Brücke'], ['Bärenplatz', 46.94785, 7.44357, 'Platz'],
  ['Schloss Thun', 46.75930, 7.62790, 'Schloss'], ['Schloss Köniz', 46.92340, 7.41510, 'Schloss'],
];
const STATUS_CLASS = s => ({ 'LIVE': 'live', 'SIMULATION': 'sim', 'PROGNOSE': 'sim', 'VERZÖGERT': 'warn', 'OFFLINE': 'off', 'NICHT EINGERICHTET': 'na', 'PRÜFE': 'warn', 'AUS': 'na' }[s] || 'na');

const BERN = [
  { n: 'Bahnhof', lat: 46.9489, lon: 7.4391, range: 620, pitch: -28, heading: 95, t: 'Wir kommen am Bahnhof an. Nur Zürich hat in der Schweiz mehr Reisende.' },
  { n: 'Bundeshaus', lat: 46.9466, lon: 7.4443, range: 380, pitch: -20, heading: 200, t: 'Das Bundeshaus. Der Kuppelbau steht seit 1902, hier tagt das Parlament.' },
  { n: 'Marktgasse', zuFuss: { bis: [46.94797, 7.44755], vor: 95, tempo: 3.2 }, t: 'Jetzt zu Fuss durch die Gassen, auf den Zytglogge zu. Er war das erste Westtor der Stadt, seine astronomische Uhr stammt von 1530.' },
  { n: 'Münster', lat: 46.9471, lon: 7.4513, range: 420, pitch: -22, heading: 335, t: 'Das Münster. Baubeginn 1421, und mit 100 Metern hat es den höchsten Kirchturm der Schweiz.' },
  { n: 'Bärenpark', lat: 46.9480, lon: 7.4585, range: 460, pitch: -24, heading: 70, t: 'Hier macht die Aare ihren Bogen um die Altstadt. Drüben liegt der Bärenpark.' },
  { n: 'Rosengarten', lat: 46.9484, lon: 7.4510, range: 1300, pitch: -22, heading: 262, t: 'Und zum Schluss die ganze Altstadt. Sie gehört seit 1983 zum Welterbe der UNESCO.' }];
let rg = 0;
export async function mountEarth(root) {
  if (OS.space && OS.space.alive() && !OS.space.borrowed()) { OS.space.recede(false); if (OS.space.place() !== 'erde') OS.space.goto('erde', { quick: true }); }
  const { bus, log, resources, api, guard, feedback } = OS;
  const el = document.createElement('section'); el.className = 'earth'; el.dataset.state = 'lade'; el.setAttribute('aria-label', 'Erde');
  el.innerHTML = `
    ${OS.space && OS.space.alive() ? '<div class="earth-canvas" role="img" aria-label="Die Erde in 3D. Ziehen dreht, zwei Finger zoomen."></div>' : '<canvas class="earth-canvas" aria-label="Die Erde in 3D. Ziehen dreht, zwei Finger zoomen."></canvas>'}
    <div class="earth-veil"><div class="earth-load glass"><span class="spin"></span><b>Erde wird aufgebaut</b><small>Planet, Licht und Daten werden geladen …</small></div></div>
    <header class="earth-top">
      <div class="earth-place glass"><b class="ep-name">Erde</b><small class="ep-sub">frei im Raum</small></div>
      <button class="earth-wx glass" type="button" hidden><span class="ew-t"></span><small class="ew-s"></small></button>
    </header>
    <nav class="earth-ctl glass" aria-label="Kamera">
      <button type="button" data-z="in" aria-label="Näher">+</button><button type="button" data-z="out" aria-label="Weiter weg">−</button>
      <button type="button" class="ec-north" aria-label="Nach Norden ausrichten"><i>N</i></button>
      <button type="button" class="ec-tilt" aria-label="Neigen">3D</button>
      <button type="button" class="ec-mode" aria-label="Kameramodus">◎</button>
      <button type="button" class="ec-time" aria-label="Zeit und Wetter">☀</button>
      <button type="button" class="ec-holo" aria-label="Holografische Analyse" aria-pressed="false">⌬</button>
    </nav>
    <div class="earth-chips" role="toolbar" aria-label="Realitätsebenen"></div>
    <aside class="earth-holo glass" hidden></aside>
    <div class="earth-badges"></div>
    <div class="earth-presence" aria-hidden="true"><span></span></div>
    <p class="earth-legal">NASA · Natural Earth · © swisstopo · CelesTrak · Sentinel-2 cloudless 2016 by EOX (Copernicus) · Terrain Tiles (Mapzen) · © OpenStreetMap-Mitwirkende · Digitraffic · USGS · HYG</p>
    <div class="earth-pop glass" hidden></div>`;
  root.append(el);
  const $ = s => el.querySelector(s), canvas = $('.earth-canvas');
  const off = []; const on = (ev, fn) => off.push(bus.on(ev, fn));
  let engine = null, lease = null, dead = false, city = null, life = null, cityId = null, cityLoading = false, analysis = false, timeMode = 'jetzt', wxMode = 'live', fallback = null;
  const parts = {};
  let tagZurueck = null, kinoTitel = null, hudT = 0, lastStats = null, places = null, fbStarting = false;

  /* ---------- 3D starten oder sichere Ansicht ---------- */
  const est = { hoch: 150, ausgewogen: 110, sparsam: 70 }[resources.tier()] || 110;
  const room = OS.space && OS.space.alive() ? OS.space : null;
  const req = room ? { ok: true, id: null } : resources.request('erde', Math.min(est, resources.budgetMB), () => teardown(resources.snapshot().overloaded ? 'Dieses Gerät zeichnet 3D gerade zu langsam' : 'Die Grafik wurde freigegeben'));
  const glOk = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  if (!req.ok || !glOk) { startFallback(!glOk ? 'WebGL ist auf diesem Gerät nicht verfügbar' : req.reason); return api0(); }
  lease = req.id;
  try {
    const [{ createEngine }, { createGlobe }, T, { createAtmosphere }, { createLayers }, { createCamera }, { createControls }, { createMarkers }] = await Promise.all([
      import('./engine.js'), import('./globe.js'), import('./terrain.js'), import('./atmo.js'), import('./layers.js'), import('./camera.js'), import('./controls.js'), import('./markers.js')]);
    if (dead) return api0();
    const tier = resources.tier();
    engine = createEngine({ canvas, resources, bus, log, tier, shared: room && room.borrow() });
    const ctx = engine.ctx; ctx.cityUniforms = [];
    Object.assign(engine.view, room ? { ...room.earthView(), pitch: -90, heading: 0 } : { lat: 38, lon: 12, range: 1.6e7, pitch: -90, heading: 0 }); Object.assign(engine.cam, engine.view);
    const globe = await createGlobe(ctx); if (dead || !engine) return api0();
    parts.globe = engine.add(globe);
    const idx = await T.loadTileIndex(); if (dead || !engine) return api0();
    parts.heights = T.createHeights(idx);
    parts.region = engine.add(T.createRegion(ctx, idx, parts.heights));
    parts.atmo = engine.add(createAtmosphere(ctx, { tier }));
    parts.markers = createMarkers(el, engine, { onOpen: (d, open) => open && feedback.haptic('light') });
    const { createOrte } = await import('./orte.js'); parts.orte = engine.add(createOrte(ctx, { heights: parts.heights, log, bus }));
    parts.layers = engine.add(createLayers(ctx, { heights: parts.heights, api, bus, log, markers: parts.markers, atmo: parts.atmo, getCity: () => city }));
    parts.camera = createCamera(engine, { heights: parts.heights, getCity: () => city, getLife: () => life, bus, log });
    ctx.constrain = parts.camera.constrain;
    parts.controls = createControls(engine, canvas, { onInteract: () => { if (parts.camera.mode !== 'frei' && parts.camera.mode !== 'weltraum') { parts.camera.stop(); parts.camera.setMode('frei'); } closePop(); }, minRange: 25 });
    parts.controls.resumeSoon(1500);
    engine.add({ name: 'hud', update: hudUpdate });
    engine.start(); if (room) room.reveal();
    el.dataset.state = 'bereit';
    setTimeout(() => { const v = el.querySelector('.earth-veil'); if (v) { v.classList.add('gone'); setTimeout(() => v.remove(), 1000); } }, 350);
    on('world:lost', () => { log.warn('welt', 'Kontext verloren'); teardown('Das System hat die Grafik beendet'); });
    on('world:hint', t => toast(t));
    on('world:mode', m => { el.dataset.mode = m; $('.ec-mode').textContent = m === 'frei' ? '◎' : '●'; });
    on('world:tour', n => toast(n));
    on('world:layer', s => renderChip(s));
    on('world:layer-fault', n => toast('Ebene «' + n + '» wurde wegen eines Fehlers abgeschaltet – der Rest läuft weiter.'));
    on('world:weather', d => showWx(d));
    on('world:stats', s => { lastStats = s; if (analysis) renderHolo(); if (s.totalMB > resources.budgetMB * .92) { log.warn('welt', `Speicher ${s.totalMB} MB nahe am Budget`); parts.region && parts.region.trim && parts.region.trim(); } });
    on('ai:state', s => { $('.earth-presence').dataset.s = s; });
    on('voice:listening', v => { $('.earth-presence').dataset.s = v ? 'listening' : 'idle'; if (v) parts.controls && parts.controls.stop(); });
    LAYER_DEFS.forEach(d => renderChip(parts.layers.get(d.id)));
    loadPlaces();
  } catch (e) {
    if (dead) return api0();
    log.error('welt', e && e.stack || e);
    teardown('3D konnte nicht starten: ' + (e && e.message || e));
  }
  wireUi();
  const queued = OS.earthQueue; OS.earthQueue = null; if (queued) setTimeout(() => command(queued), 400);
  return api0();

  function api0() {
    OS.earth = { command, setTime, setWx, setMode, setAnalysis, toggleLayer: (id, v) => parts.layers && parts.layers.toggle(id, v),
      jump(v) { if (!engine) return; engine.stopAnim(); parts.camera.stop(); if (v.h == null) v = { ...v, h: parts.heights.height(v.lat, v.lon) ?? 0 }; Object.assign(engine.view, v); Object.assign(engine.cam, engine.view); parts.controls.stop(); },
      fly: (v, o) => parts.camera && parts.camera.fly(v, o), stand: (lat, lon, hd, pt) => parts.camera && parts.camera.stand(lat, lon, hd, pt), debug: () => ({ engine, parts, city, life }), pause: on => engine && engine.pause(on), renderFrame: ms => engine && engine.renderFrame(ms), stats: () => engine && engine.stats(),
      state: () => ({ mode: parts.camera && parts.camera.mode, view: engine && { ...engine.view }, city: cityId, stats: lastStats, layers: parts.layers && parts.layers.state(), life: life && { ...life.stats }, fallback: !!fallback, analysis, time: timeMode, wx: parts.atmo && parts.atmo.weather, cityStats: city && city.stats }) };
    return { unmount };
  }

  /* ---------- Bild für Bild: Stadt laden/entladen, Markierungen, Kopfzeile ---------- */
  function hudUpdate(c) {
    parts.controls.update(c.dt || .016); parts.camera.update(); parts.markers.update(); if (tagZurueck && engine.view.range < 3e6) { const z = tagZurueck; tagZurueck = null; setTime(z); }
    c.perf = resources.tier() === 'sparsam' ? .5 : 1;
    const now = performance.now(); if (now - hudT < 250) return; hudT = now;
    /* Stadt: in Reichweite laden, sonst freigeben (immer nur eine Stadt im Speicher) */
    const v = engine.view;
    const near = v.range < 30000 ? CITIES.map(k => ({ k, d: distance(k.lat, k.lon, v.lat, v.lon) })).filter(x => x.d < x.k.r + 3500).sort((a, b) => a.d - b.d)[0] : null;
    parts.orte.stadt(!!near); c.nacht = 1 - Math.max(0, Math.min(1, (sunElevation(c.time || new Date(), v.lat, v.lon) + 4) / 8));
    if (near && near.k.id !== cityId && !cityLoading) openCity(near.k);
    if ((!near || v.range > 60000) && city && !cityLoading) closeCity();
    /* Ort, Höhe, Zeit */
    const name = kinoTitel ? kinoTitel[0] : placeName(v), alt = Math.round(c.alt), g = parts.heights.height(v.lat, v.lon);
    $('.ep-name').textContent = name;
    $('.ep-sub').textContent = kinoTitel ? kinoTitel[1] : `${v.lat.toFixed(3)}° N · ${v.lon.toFixed(3)}° E · ${alt > 20000 ? Math.round(alt / 1000).toLocaleString('de-CH') + ' km' : alt.toLocaleString('de-CH') + ' m'} über ${g != null && alt < 20000 ? 'Meer' : 'der Erde'}`;
    el.dataset.level = c.alt > 1e6 ? 'space' : c.alt > 40000 ? 'region' : c.alt > 2500 ? 'city' : 'street';
    const badges = [];
    if (timeMode !== 'jetzt') badges.push(['SIMULATION', 'Zeit: ' + timeLabel()]);
    if (wxMode !== 'live') badges.push(['SIMULATION', 'Wetter: ' + wxMode]);
    if (city && c.alt < 25000) badges.push(['info', 'Gebäude: OSM-Grundrisse und -Höhen · Fassaden stilisiert']);
    if (life && c.alt < 2500) badges.push(['SIMULATION', `Verkehr und Personen simuliert · ${life.stats.fahrzeuge} Fahrzeuge, ${life.stats.personen} Personen`]);
    if (cityLoading) badges.push(['PRÜFE', 'Stadt wird geladen …']);
    if (c.alt < 60000) badges.push(['info', FERN.an ? (v.lat > 45.8 && v.lat < 47.9 && v.lon > 5.9 && v.lon < 10.5 ? 'Luftbild: swisstopo' : 'Satellitenbild: Sentinel-2 cloudless 2016 by EOX, Copernicus. Etwa 10 Meter pro Punkt') : 'Kartenserver nicht erreichbar: eingebaute Karte']);
    { const o = parts.orte.stat(); if (o.status === 'PRÜFE') badges.push(['PRÜFE', 'Gebäude werden geladen']); else if (o.gebaeude && c.alt < 9000) badges.push(['info', `${o.gebaeude.toLocaleString('de-CH')} Gebäude aus OpenStreetMap, ${o.gemessen.toLocaleString('de-CH')} mit eingetragener Höhe`]); else if (o.status === 'OFFLINE' && v.range < 5200) badges.push(['info', 'Gebäudedaten gerade nicht erreichbar']); }
    if (c.alt > 250000) { const w = parts.globe && parts.globe.status.wolken; badges.push(w ? ['info', `Wolken: Satellit${w === 'LIVE' ? '' : ', Stand ' + new Date(w).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} (EUMETSAT)`] : ['info', 'Wolken: NASA-Archivbild, nicht von heute']); };
    const warn = parts.camera.warn; if (warn) badges.push(['info', warn]);
    $('.earth-badges').innerHTML = badges.map(([s, t]) => `<span class="eb ${STATUS_CLASS(s)}">${s === 'info' ? '' : `<b>${s}</b>`}${escapeHtml(t)}</span>`).join('');
  }
  async function openCity(k) {
    cityLoading = true; const id = k.id;
    try {
      const [{ loadCity, createCity }, { createLife }] = await Promise.all([import('./city.js'), import('./life.js')]);
      const data = await loadCity(id);
      if (dead || !engine) return;
      closeCity();
      const made = await createCity(engine.ctx, { data, heights: parts.heights });
      if (dead || !engine) return;   /* Erde inzwischen geschlossen: Kontext ist bereits freigegeben */
      city = made;
      city.name = 'stadt:' + id; city.title = k.name;
      city.pois = poisFor(data, city);
      engine.add(city); engine.ctx.cityUniforms = [city.uniforms];
      life = engine.add(createLife(engine.ctx, city, { tier: resources.tier() }));
      cityId = id; parts.layers.cityChanged(); setAnalysis(analysis);
      log.info('welt', `Stadt ${k.name} geladen`);
    } catch (e) { log.warn('welt', `Stadt ${k.name}: ${e.message}`); cityId = id; toast(`${k.name}: keine Gebäudedaten vorhanden – Gelände und Luftbild bleiben sichtbar.`); }
    finally { cityLoading = false; }
  }
  function closeCity() { if (!city) return; engine.remove('leben'); engine.remove(city.name); city = null; life = null; cityId = null; engine.ctx.cityUniforms = []; }
  function poisFor(data, c) {
    const out = (c.pois || []).slice();
    LANDMARKS.forEach(([name, lat, lon, art]) => { if (distance(lat, lon, c.center[0], c.center[1]) < c.radius * 1.3 && !out.some(o => o.name === name)) out.unshift({ name, lat, lon, art }); });
    return out;
  }

  /* ---------- Bedienelemente ---------- */
  function wireUi() {
    el.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => { if (!engine) return; feedback.haptic('light'); parts.camera.stop(); engine.flyTo({ range: Math.max(30, Math.min(2.6e7, engine.view.range * (b.dataset.z === 'in' ? .4 : 2.5))) }, { arc: false, duration: 700 }); }));
    $('.ec-north').addEventListener('click', () => engine && engine.flyTo({ heading: 0 }, { arc: false, duration: 600 }));
    $('.ec-tilt').addEventListener('click', () => { if (!engine) return; const flat = engine.view.pitch < -70; engine.flyTo({ pitch: flat ? -32 : -90 }, { arc: false, duration: 800 }); $('.ec-tilt').textContent = flat ? '2D' : '3D'; });
    $('.ec-mode').addEventListener('click', e => openPop(e.currentTarget, modesPop()));
    $('.ec-time').addEventListener('click', e => openPop(e.currentTarget, timePop()));
    $('.ec-holo').addEventListener('click', () => setAnalysis(!analysis));
    $('.earth-wx').addEventListener('click', e => openPop(e.currentTarget, wxPop()));
    el.addEventListener('click', e => { if (!e.target.closest('.earth-pop, .earth-ctl, .earth-chips, .earth-wx, .wm')) closePop(); });
  }
  function renderChip(s) {
    if (!s) return; const box = $('.earth-chips'); let b = box.querySelector(`[data-l="${s.id}"]`);
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.l = s.id; b.innerHTML = `<i></i><span></span><em></em>`; box.append(b);
      b.addEventListener('click', () => { feedback.haptic('light'); const cur = parts.layers.get(s.id); if (cur.on && b.classList.contains('open')) { parts.layers.toggle(s.id, false); closePop(); return; } if (!cur.on) parts.layers.toggle(s.id, true); openPop(b, layerPop(s.id)); }); }
    b.querySelector('i').textContent = s.icon; b.querySelector('span').textContent = s.name; b.querySelector('em').textContent = s.on ? s.status : '';
    b.dataset.s = s.on ? STATUS_CLASS(s.status) : 'off'; b.setAttribute('aria-pressed', String(!!s.on));
    const pop = $('.earth-pop'); if (!pop.hidden && pop.dataset.for === s.id) pop.innerHTML = layerPop(s.id);
  }
  function layerPop(id) {
    const s = parts.layers.get(id);
    return `<p class="eyebrow">${escapeHtml(s.name)}</p><p class="lp-st"><span class="eb ${STATUS_CLASS(s.status)}"><b>${s.status}</b></span></p>
      <p>${escapeHtml(s.detail || '')}</p><dl><dt>Quelle</dt><dd>${escapeHtml(s.quelle || '—')}</dd><dt>Stand</dt><dd>${s.stand ? new Date(s.stand).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}</dd></dl>
      <p class="lp-hint">Nochmals tippen blendet die Ebene aus.</p>`;
  }
  function modesPop() {
    const m = parts.camera ? parts.camera.mode : 'frei';
    setTimeout(() => el.querySelectorAll('.earth-pop [data-m]').forEach(b => b.addEventListener('click', () => { closePop(); setMode(b.dataset.m); })), 0);
    return `<p class="eyebrow">Kamera</p><div class="pop-grid">${Object.entries(MODES).map(([k, n]) => `<button type="button" data-m="${k}" class="${k === m ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="lp-hint">Strassen- und Fussgängeransicht nur in der geprüften Referenzumgebung Bern (Bahnhofplatz – Marktgasse).</p>`;
  }
  function timePop() {
    setTimeout(() => { el.querySelectorAll('.earth-pop [data-t]').forEach(b => b.addEventListener('click', () => { setTime(b.dataset.t); closePop(); }));
      el.querySelectorAll('.earth-pop [data-w]').forEach(b => b.addEventListener('click', () => { setWx(b.dataset.w); closePop(); })); }, 0);
    const T = [['jetzt', 'Jetzt (live)'], ['morgen', 'Morgen'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['nacht', 'Nacht']], W = [['live', 'Live-Wetter'], ['klar', 'Klar'], ['regen', 'Regen'], ['schnee', 'Schnee'], ['nebel', 'Nebel']];
    return `<p class="eyebrow">Licht</p><div class="pop-grid">${T.map(([k, n]) => `<button type="button" data-t="${k}" class="${k === timeMode ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="eyebrow">Wetter</p><div class="pop-grid">${W.map(([k, n]) => `<button type="button" data-w="${k}" class="${k === wxMode ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="lp-hint">Alles ausser «Jetzt» und «Live-Wetter» ist als SIMULATION gekennzeichnet.</p>`;
  }
  function wxPop() {
    const s = parts.layers.get('wetter'), d = s.data;
    if (!d) return `<p class="eyebrow">Wetter am betrachteten Ort</p><p>${escapeHtml(s.detail || 'noch nicht geladen')}</p>`;
    return `<p class="eyebrow">Wetter am betrachteten Ort</p><h3>${Math.round(d.jetzt.temp)}° · ${escapeHtml(d.jetzt.wetter)}</h3>
      <p>Gefühlt ${Math.round(d.jetzt.gefuehlt)}° · Wind ${Math.round(d.jetzt.wind)} km/h · Niederschlag ${d.jetzt.niederschlag} mm</p>
      <div class="hours">${(d.stunden || []).slice(0, 8).map(h => `<span><small>${h.zeit}</small><b>${Math.round(h.temp)}°</b><small>${h.regen_prozent ?? 0}%</small></span>`).join('')}</div>
      <p class="lp-hint"><span class="eb live"><b>LIVE</b></span> Open-Meteo · Stand ${new Date(d.stand).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} · Die Stunden sind eine <b>PROGNOSE</b>. Getrennt vom Wetter an deinem Standort.</p>`;
  }
  function showWx(d) { const b = $('.earth-wx'); b.hidden = false; b.querySelector('.ew-t').textContent = `${Math.round(d.jetzt.temp)}°`; b.querySelector('.ew-s').textContent = `${d.jetzt.wetter} · hier`; }
  function openPop(anchor, html) {
    const p = $('.earth-pop'); p.innerHTML = html; p.hidden = false; p.dataset.for = anchor.dataset.l || '';
    el.querySelectorAll('.chip.open').forEach(x => x.classList.remove('open')); anchor.classList && anchor.classList.add('open');
    const r = anchor.getBoundingClientRect(), R = el.getBoundingClientRect();
    p.style.setProperty('--ax', `${Math.max(12, Math.min(R.width - 12 - Math.min(340, R.width - 24), r.left - R.left))}px`);
    p.classList.toggle('above', r.top - R.top > R.height / 2); p.style.setProperty('--ay', `${r.top - R.top}px`); p.style.setProperty('--ab', `${r.bottom - R.top}px`);
    requestAnimationFrame(() => p.classList.add('in'));
  }
  function closePop() { const p = $('.earth-pop'); if (p.hidden) return; p.classList.remove('in'); el.querySelectorAll('.chip.open').forEach(x => x.classList.remove('open')); setTimeout(() => { if (!p.classList.contains('in')) p.hidden = true; }, 220); }

  /* ---------- Modi, Zeit, Wetter, Analyse ---------- */
  function setMode(m) {
    if (!engine) return;
    if ((m === 'fussgaenger' || m === 'fahrzeug' || m === 'verfolgen') && cityId !== 'bern') {
      toast('Strassenansichten gibt es nur in der geprüften Referenzumgebung Bern. Ich fliege dich hin.');
      parts.camera.fly({ ...PLACES.bern, range: 1800, pitch: -35, heading: 0 }).then(async () => {
        for (let i = 0; i < 60 && !dead && (cityId !== 'bern' || cityLoading || !city); i++) await new Promise(r => setTimeout(r, 500));
        if (!dead && city && cityId === 'bern') parts.camera.setMode(m); else toast('Bern ist noch nicht geladen – sichere Ansicht bleibt aktiv.');
      }); return;
    }
    if (m === 'fussgaenger' && city && !city.stats.gebaeude) { toast('Gebäudedaten fehlen – sichere Ansicht: Drohne'); m = 'drohne'; }
    parts.camera.setMode(m);
  }
  function timeLabel() { return { morgen: 'Morgen', mittag: 'Mittag', abend: 'Abend', nacht: 'Nacht' }[timeMode] || 'Jetzt'; }
  function setTime(t) {
    timeMode = t; if (!engine) return;
    if (t === 'jetzt') { engine.ctx.timeOffset = 0; return; }
    /* Ortszeit am betrachteten Ort (Sonnenzeit aus der Länge) – Ziel: gewählte Uhrzeit heute */
    const target = { morgen: 7.6, mittag: 12.5, abend: 16.9, nacht: 21.5 }[t], now = new Date(), utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
    const local = utcH + engine.view.lon / 15; let diff = target - local; while (diff < -12) diff += 24; while (diff > 12) diff -= 24;
    engine.ctx.timeOffset = diff * 3600e3;
  }
  function setWx(w) {
    wxMode = w; if (!parts.atmo) return;
    if (w === 'live') { parts.atmo.setWeather({ sim: false }); parts.layers.refreshWeather(); const s = parts.layers.get('wetter'); if (s.data) parts.atmo.setWeather({ art: wmoArt(s.data.jetzt.code), menge: .5 }); }
    else parts.atmo.setWeather({ art: w, menge: .8, sim: true });
  }
  function setAnalysis(onv) {
    analysis = onv; $('.ec-holo').setAttribute('aria-pressed', String(onv)); el.classList.toggle('holo', onv);
    const val = onv ? 1 : 0;
    [parts.globe, parts.region, city].forEach(p => p && p.uniforms && p.uniforms.analysis && (p.uniforms.analysis.value = val));
    $('.earth-holo').hidden = !onv; if (onv) { if (!parts.layers.get('flugzeuge').on) parts.layers.toggle('flugzeuge', true); renderHolo(); }
  }
  function renderHolo() {
    if (!engine) return; const v = engine.view, s = lastStats || {}, w = parts.layers.get('wetter'), f = parts.layers.get('flugzeuge'), sa = parts.layers.get('satelliten');
    const el2 = $('.earth-holo'), g = parts.heights.height(v.lat, v.lon), sun = sunElevation(engine.ctx.time, v.lat, v.lon);
    el2.innerHTML = `<p class="eyebrow">Analyse · ${escapeHtml(placeName(v))}</p>
      <div class="hg">
        <span><small>Gelände</small><b>${g != null ? Math.round(g) + ' m ü. M.' : '—'}</b></span>
        <span><small>Sonnenhöhe</small><b>${sun.toFixed(1)}°</b></span>
        <span><small>Wetter</small><b>${w.data ? Math.round(w.data.jetzt.temp) + '° ' + escapeHtml(w.data.jetzt.wetter) : '—'}</b><em class="${STATUS_CLASS(w.status)}">${w.status}</em></span>
        <span><small>Flugzeuge</small><b>${f.on ? (f.detail || '').split(' ')[0] : '—'}</b><em class="${STATUS_CLASS(f.status)}">${f.status}</em></span>
        <span><small>Satelliten</small><b>${sa.on ? (sa.detail || '').split(' ')[0] : 'aus'}</b><em class="${STATUS_CLASS(sa.status)}">${sa.on ? sa.status : 'AUS'}</em></span>
        <span><small>Verkehr (sim.)</small><b>${life ? life.stats.fahrzeuge + ' Fz · ' + life.stats.trams + ' Tram' : '—'}</b><em class="sim">SIMULATION</em></span>
        <span><small>Gebäude</small><b>${city ? city.stats.gebaeude.toLocaleString('de-CH') : '—'}</b><em class="live">OSM</em></span>
        <span><small>Grafik</small><b>${s.totalMB ?? '—'} / ${resources.budgetMB} MB</b><em>${s.fps ?? '—'} B/s</em></span>
      </div>`;
  }

  /* ---------- Befehle (Sprache, Eingabe, KI) ---------- */
  async function command(c) {
    if (OS.stadtStatt && await OS.stadtStatt(c)) return { status: 'LIVE' };   /* Bern und die anderen vermessenen Orte zeigt nur noch die neue Stadt */
    if (!engine) {
      /* sichere 2D-Ansicht: Ort drehen und Live-Wetter zeigen */
      if (fallback && (c.action === 'fly' || c.action === 'weather')) { const p = await resolvePlace(c.ort); if (p) { fallback.show(p); return { status: 'LIVE', ort: p.name, hinweis: '3D ist auf diesem Gerät gerade nicht aktiv – sichere 2D-Ansicht.' }; } }
      toast('3D ist gerade nicht aktiv – sichere Ansicht.'); return { status: 'OFFLINE' };
    }
    parts.controls.stop();
    if (c.time) setTime(c.time); else if ((c.action === 'fly' || c.action === 'weather') && timeMode === 'jetzt' && document.body.dataset.licht === 'nacht') setTime('mittag');   /* nachts wäre hier nur Schwarz zu sehen; das Schild «Zeit: Mittag» sagt es */
    if (c.action === 'layer') { parts.layers.toggle(c.layer, true); if (c.layer === 'flugzeuge' && engine.view.range > 3e6) await parts.camera.fly({ ...PLACES.schweiz }); return { status: 'LIVE' }; }
    if (c.action === 'weltreise') { weltreise(); return { status: 'LIVE' }; }
    if (c.action === 'rundgang') { rundgang(); return { status: 'LIVE' }; }
    if (c.action === 'mine') { parts.layers.toggle('persoenlich', true); return { status: 'NICHT EINGERICHTET', hinweis: 'Arbeitsplatz ist nicht hinterlegt.' }; }
    if (c.action === 'nearby') { await parts.camera.fly({ ...PLACES.bern, range: 2200, pitch: -40 }); parts.layers.toggle('orte', true); toast('Ohne Standortfreigabe zeige ich die Umgebung von Bern.'); return { status: 'LIVE' }; }
    if (c.action === 'alpen') { await parts.camera.fly({ lat: 46.6, lon: 7.95, range: 60000, pitch: -28, heading: 160 }); parts.camera.setMode('orbit'); return { status: 'LIVE' }; }
    if (c.action === 'fly' || c.action === 'weather') {
      const p = Number.isFinite(c.lat) && Number.isFinite(c.lon) ? { name: c.ort, lat: c.lat, lon: c.lon, range: 3200 } : await resolvePlace(c.ort); if (!p) { toast(`«${c.ort}» habe ich nicht gefunden.`); return { status: 'OFFLINE', hinweis: 'Ort nicht gefunden' }; }
      if (p.note) toast(p.note);
      await parts.camera.fly({ lat: p.lat, lon: p.lon, range: p.range || 6000, pitch: p.pitch ?? (p.range > 200000 ? -90 : -35), heading: p.heading || 0 });
      if (c.action === 'weather') { parts.layers.refreshWeather(); setTimeout(() => openPop($('.earth-wx'), wxPop()), 2200); }
      return { status: 'LIVE', ort: p.name, lat: p.lat, lon: p.lon };
    }
    return { status: 'NICHT EINGERICHTET' };
  }
  /* Was passiert gerade auf der Welt: echte Ereignisse liegen auf dem Planeten, JARVIS fliegt zu den wichtigsten und erzählt mit Quelle. */
  async function weltreise() { const nr = ++rg, halt = () => { rg++; }, weg = () => nr !== rg || dead, sag = (t, x = {}) => bus.emit('ai:message', { role: 'assistant', content: t, local: true, ...x }), warte = (ms, t) => new Promise(r => { const t0 = Date.now(), i = setInterval(() => { if (weg() || Date.now() - t0 > ms + t.length * 55 && !OS.voice.speaking()) { clearInterval(i); r(); } }, 200); });
    const ab = [bus.on('voice:beginn', halt), bus.on('ai:message', m => m.role === 'user' && halt())]; el.addEventListener('pointerdown', halt, { once: true }); el.classList.add('kino'); let fertig = false; const zeit0 = tagZurueck || timeMode; tagZurueck = null; const tag = lon => { if (!engine) return; timeMode = 'mittag'; const n = new Date(), u = n.getUTCHours() + n.getUTCMinutes() / 60; let d = 13.5 - (u + lon / 15); while (d < -12) d += 24; while (d > 12) d -= 24; engine.ctx.timeOffset = d * 36e5; }; kinoTitel = ['Die Welt, jetzt', 'Ich sammle Meldungen aus über zwanzig Quellen']; tag(18);
    try { const flug = parts.camera.fly({ lat: 24, lon: 18, range: 1.9e7, pitch: -90, heading: 0 }); let d = null; try { d = await api.call('news', 'os?a=weltereignisse', { timeout: 45000 }); } catch (e) { log.warn('weltlage', e.message); } if (weg()) return; if (!d) return sag('Ich erreiche die Nachrichtenquellen gerade nicht, Boss.');
      if (!parts.ereignisse) { const { createEreignisse } = await import('./ereignisse.js'); parts.ereignisse = engine.add(createEreignisse(engine.ctx)); } const L = d.ereignisse; parts.ereignisse.set(L); parts.markers.setGroup('ereignisse', L.map((e, i) => ({ lat: e.lat, lon: e.lon, h: 9000, label: e.titel, sub: e.art === 'news' ? (e.meldungen || []).slice(0, 2).map(m => `${m.t} (${m.s})`).join('\n') : `${e.ort} · ${e.quelle}${e.am ? ', ' + new Date(e.am).toLocaleString('de-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''}`, kind: 'lage', minRange: 4e5, maxRange: e.gewicht >= 1.5 || i < 7 ? null : 9e6 }))); await flug;
      const N = L.map((e, i) => ({ e, i })).filter(x => x.e.art === 'news').slice(0, 4), K = L.map((e, i) => ({ e, i })).filter(x => x.e.art !== 'news' && x.e.gewicht >= 1.3).slice(0, 2); if (weg()) return;
      for (const { e, i } of [...N, ...K]) { parts.ereignisse.wahl(i); kinoTitel = [e.titel, e.art === 'news' ? `Meldungen: ${(e.meldungen || []).map(m => m.s).filter((x, j, A) => A.indexOf(x) === j).slice(0, 3).join(', ')}` : `${e.ort}, ${e.quelle}`]; tag(e.lon); await parts.camera.fly({ lat: e.lat - 5, lon: e.lon, range: e.art === 'news' ? 4.6e6 : 3.2e6, pitch: -66, heading: 0 }); if (weg()) return; const t = e.art === 'news' ? `${e.titel}. ${e.satz || (e.meldungen[0] ? `${e.meldungen[0].s} meldet: ${e.meldungen[0].t}.` : '')}` : `${e.titel}, ${e.ort}. ${e.stufe === 'Red' ? 'Die höchste Warnstufe' : e.stufe === 'Orange' ? 'Die zweithöchste Warnstufe' : 'Gemeldet'} laut ${e.quelle}.`; sag(t, { quellen: (e.meldungen || []).filter(m => m.u).slice(0, 3).map(m => ({ n: m.s, u: m.u })) }); parts.camera.schwenk(1.1); await warte(2600, t); if (weg()) return; }
      parts.ereignisse.wahl(-1); kinoTitel = ['Die Welt, jetzt', 'Tageslicht zur besseren Sicht']; tag(24); await parts.camera.fly({ lat: 26, lon: 24, range: 1.8e7, pitch: -90, heading: 0 }); if (weg()) return; const n = L.filter(e => e.art !== 'news').length, t = n ? `Dazu kommen ${n} Naturereignisse der letzten Tage. Tippe auf ein Zeichen, oder frag mich nach einem Ort.` : 'Frag mich nach einem Ort, dann fliege ich hin.'; sag(t); await warte(1500, t); fertig = true; } finally { kinoTitel = null; if (!dead) { if (fertig) { tagZurueck = zeit0; } else setTime(zeit0); } ab.forEach(f => f()); el.classList.remove('kino'); if (!dead) parts.camera.stop(); } }
  /* Rundgang durch Bern: JARVIS fliegt von Ort zu Ort und erzählt. Ein Wort von dir oder ein Griff ins Bild beendet ihn. */
  async function rundgang() { el.classList.add('kino'); const nr = ++rg; const halt = () => { rg++; }; const ab = [bus.on('voice:beginn', halt), bus.on('ai:message', m => m.role === 'user' && halt())]; el.addEventListener('pointerdown', halt, { once: true });
    const weg = () => nr !== rg || dead;
    try { await parts.camera.fly({ ...PLACES.bern, range: 2400, pitch: -38, heading: 90 }); for (let i = 0; i < 80 && !weg() && (cityId !== 'bern' || cityLoading || !city); i++) await new Promise(r => setTimeout(r, 250));
      for (const o of BERN) { if (weg()) return; const zuFuss = o.zuFuss && city; if (zuFuss) await parts.camera.setMode('fussgaenger', o.zuFuss); else await parts.camera.fly({ lat: o.lat ?? 46.94797, lon: o.lon ?? 7.44755, range: o.range || 260, pitch: o.pitch || -18, heading: o.heading ?? 88 }); if (weg()) return;
        bus.emit('ai:message', { role: 'assistant', content: o.t, local: true, ort: o.n }); if (!zuFuss) parts.camera.schwenk(2.2); const t0 = Date.now(), dauer = zuFuss ? 21000 : 3800 + o.t.length * 55; await new Promise(r => { const i = setInterval(() => { if (weg() || Date.now() - t0 > dauer && !OS.voice.speaking()) { clearInterval(i); r(); } }, 250); }); } } finally { el.classList.remove('kino'); ab.forEach(f => f()); if (!dead) parts.camera.stop(); } }
  async function resolvePlace(q) {
    const k = String(q || '').toLowerCase().trim().replace(/^(die |den |das )/, '');
    if (PLACES[k]) return PLACES[k];
    try { const d = await api.call('weather', `weather?q=${encodeURIComponent(q)}`); if (d.ort && Number.isFinite(d.ort.lat)) return { name: d.ort.name, lat: d.ort.lat, lon: d.ort.lon, range: d.ort.einwohner > 3e5 ? 3600 : 2800 }; } catch (e) {}
    return null;
  }
  async function loadPlaces() { try { places = await (await fetch('data/world/places.json')).json(); } catch (e) { places = []; } }
  function placeName(v) {
    if (v.range > 9e6) return 'Erde';
    const c = CITIES.find(k => distance(k.lat, k.lon, v.lat, v.lon) < k.r + 1200 && v.range < 40000); if (c) return c.name;
    if (!places) return v.range > 6e5 ? 'Erde' : '…';
    let best = null, bd = 1e12; const lim = Math.max(15000, v.range * .6);
    for (const p of places) { const d = distance(p[1], p[2], v.lat, v.lon); const score = d / Math.log10(10 + (p[3] || 1)); if (d < lim && score < bd) { bd = score; best = p; } }
    return best ? best[0] : (v.range > 2e6 ? 'Erde' : 'Unterwegs');
  }

  /* ---------- Rückfall: sichere 2D-Ansicht ohne WebGL ---------- */
  function teardown(why) {
    if (engine) { try { engine.destroy(); } catch (e) {} engine = null; }
    if (parts.markers) { parts.markers.destroy(); parts.markers = null; }
    if (lease) { const l = lease; lease = null; resources.release(l); }
    city = null; life = null;
    if (room) room.giveBack();
    if (!dead) startFallback(why);
  }
  async function startFallback(why) {
    if (fallback || fbStarting || dead) return; fbStarting = true;
    el.dataset.state = 'flach'; { const v = el.querySelector('.earth-veil'); if (v) { v.classList.add('gone'); setTimeout(() => v.remove(), 1000); } }
    const { createFlatEarth } = await import('./flat.js');
    fallback = createFlatEarth(el, { why, api, onRetry: guard.hold3d ? null : () => { location.reload(); } });
  }

  function toast(t) { uiToast(t, 3600); }
  function unmount() {
    dead = true; off.forEach(f => f && f());
    if (fallback) { fallback.destroy(); fallback = null; }
    if (engine) { try { engine.destroy(); } catch (e) { log.error('welt', e); } engine = null; }
    if (parts.markers) parts.markers.destroy();
    if (lease) { const l = lease; lease = null; resources.release(l); }
    if (room) room.giveBack();
    /* alle grossen Objekte loslassen – auch wenn die Ansicht noch kurz referenziert bleibt, ist der Speicher sofort frei */
    for (const k in parts) parts[k] = null;
    city = null; life = null; places = null; lastStats = null;
    OS.earth = null; el.remove();
  }
}
const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
