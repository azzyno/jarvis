/* JARVIS OMEGA – GENESIS 2080
   Eigene stilisierte Welt statt Google-3D: MapLibre-Globus + OpenStreetMap-Vektordaten (OpenFreeMap) mit eigenen Materialien,
   Höhenschattierung (AWS Terrain), echte Stadtlichter aus dem All (NASA Black Marble), echtes Regenradar (RainViewer),
   lebende Stadt (Three.js, GPU-Instanzen) – simuliert und so gekennzeichnet. JARVIS-Kern reagiert auf echte Sprachzustände. */
(() => {
  const B = document.body, $ = s => document.querySelector(s);
  window.BLACK_HOLD = true;
  const HOME = [7.4474, 46.948], mobile = matchMedia('(max-width:760px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BUILD = (document.querySelector('meta[name=ae-build]') || {}).content || 'dev';
  let HOLO = false;   // OMEGA REALITY: holografischer Analysemodus (Wetter, Verkehr, Ereignisse, Persönliches)
  const THEME = 'b';
  /* ---------- Diagnose (Entwicklung): Build, Renderer, Modus, Kamerahöhe, Gebäude, Geodaten, FPS, Fehler ---------- */
  const DG = { errs: [], tiles: { ok: 0, err: 0, last: '' }, fps: 0, gl: '?' };
  const diagOn = () => { try { return localStorage.getItem('g_diag') !== '0'; } catch (e) { return true; } };
  window.addEventListener('error', e => { DG.errs.unshift((e.message || 'Fehler') + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')); DG.errs.length = Math.min(DG.errs.length, 4); });
  window.addEventListener('unhandledrejection', e => { DG.errs.unshift('Promise: ' + String(e.reason && e.reason.message || e.reason).slice(0, 120)); DG.errs.length = Math.min(DG.errs.length, 4); });
  const T = (u, ms = 9000) => fetch(u, { signal: AbortSignal.timeout(ms) });
  const HOUR = new URLSearchParams(location.search).get('hour');   // Testzeit (nur Darstellung)
  const now = () => { const d = window.AE ? AE.now() : new Date(); if (HOUR != null) { const x = new Date(d); x.setHours(+HOUR, 0, 0, 0); return x; } return d; };
  const hhmm = d => d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });

  /* ================= Oberfläche ================= */
  const I = {
    menu: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    type: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h1M11 10h1M15 10h1M8 14h8"/>',
    wx: '<path d="M7 17h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 10.5 3.3 3.3 0 0 0 7 17z"/><path d="M9 20l-1 2M13 20l-1 2"/>',
    traffic: '<rect x="8" y="2.5" width="8" height="19" rx="3"/><circle cx="12" cy="7" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="17" r="1.4"/>',
    night: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    explore: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    events: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" opacity=".6"/><circle cx="12" cy="12" r="10.5" opacity=".3"/>',
    personal: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
    brief: '<path d="M4 5h16M4 10h10M4 15h16M4 20h8"/>',
    drive: '<path d="M5 16l1.6-5.2A2 2 0 0 1 8.5 9.4h7a2 2 0 0 1 1.9 1.4L19 16"/><rect x="3.5" y="15.5" width="17" height="3.5" rx="1.2"/>',
    missions: '<circle cx="12" cy="12" r="2.4"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="6" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="18" r="1.8"/><path d="M6.4 7.2l3.8 3.4M17.6 7.2l-3.8 3.4M6.4 16.8l3.8-3.4M17.6 16.8l-3.8-3.4"/>',
    finance: '<path d="M5 19V11M10 19V6M15 19v-9M20 19V4"/>',
    hair: '<circle cx="6" cy="18" r="2.6"/><circle cx="6" cy="6" r="2.6"/><path d="M8 7.5L20 18M8 16.5L20 6"/>',
    garage: '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-6h10v6"/>',
    vault: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
    live: '<path d="M4 18l5-6 4 3 7-9"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  };
  const svg = k => `<svg viewBox="0 0 24 24">${I[k]}</svg>`;
  const root = document.createElement('div'); root.id = 'gen';
  root.innerHTML = `<div id="gWorld"></div><div id="gTilt"><i></i><i></i></div><canvas id="gWx"></canvas>
    <header id="gTop"><button id="gStat" aria-label="Lagebild"><b id="gPlace">Erde</b><span id="gLine">verbinde …</span></button><span id="gLayer"></span></header>
    <section id="gCard" hidden></section>
    <div id="gCap"><span id="gCapT"></span></div>
    <div id="gSug"></div>
    <div id="gBar"><button id="gCoreBtn" aria-label="Mit JARVIS sprechen"><canvas id="gCore"></canvas></button><div id="gBarIn"></div></div>`;
  B.appendChild(root); B.classList.add('genesis');
  const toast = (t, ms = 3800) => { const c = $('#gCapT'); c.textContent = t; c.parentNode.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => c.parentNode.classList.remove('on'), ms); };
  window.APP && (APP.toast = t => toast(t));

  /* ================= Welt-Stil ================= */
  function patterns(map) {   // Fassaden: Sandstein-Altbau, Putzbau, moderne Glasbauten – je Tag und Nacht
    const R = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    const mk = (kind, night) => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
      const rnd = (i) => (Math.sin(i * 91.7 + kind.length * 13.1) * 43758.5) % 1;
      const lit = i => Math.abs(rnd(i)) > (kind === 'glass' ? .45 : .38);
      const win = i => night ? (lit(i) ? ['#ffd59a', '#ffe8c2', '#ffc677', '#fff3dc'][i % 4] : '#202833') : null;
      if (kind === 'sand') {   // Berner Sandstein: grünlich-grau, hohe Fenster, Gesims
        R(x, night ? '#4a4c45' : '#b9b8a0', 0, 0, 32, 32); R(x, night ? '#3c3e38' : '#a3a28b', 0, 14, 32, 2); R(x, night ? '#3c3e38' : '#a3a28b', 0, 30, 32, 2);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const i = r * 3 + k; R(x, night ? '#2f312c' : '#8f8e78', 4 + k * 10, 2 + r * 16, 6, 11); R(x, win(i) || (k % 2 ? '#56606b' : '#4c5661'), 5 + k * 10, 3 + r * 16, 4, 9); R(x, night ? '#2b2d29' : '#cfcdb5', 5 + k * 10, 7 + r * 16, 4, 1); }
      } else if (kind === 'plaster') {   // Putzbau: warmes Weiss/Ocker, Fensterläden
        R(x, night ? '#4d4a46' : '#ece4d4', 0, 0, 32, 32);
        for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const i = r * 2 + k + 7; R(x, night ? '#3a3633' : '#7f8f7a', 3 + k * 16, 3 + r * 16, 2, 9); R(x, night ? '#3a3633' : '#7f8f7a', 12 + k * 16, 3 + r * 16, 2, 9); R(x, win(i) || '#5d6a78', 5 + k * 16, 3 + r * 16, 7, 9); R(x, night ? '#2c2a28' : '#fbf7ee', 8 + k * 16, 3 + r * 16, 1, 9); }
      } else {   // Glas / Moderne: Bänder, spiegelnd
        R(x, night ? '#1b2433' : '#8fb0cc', 0, 0, 32, 32);
        for (let r = 0; r < 4; r++) { R(x, night ? '#2a3445' : '#dfe8ef', 0, r * 8 + 6, 32, 2); for (let k = 0; k < 4; k++) { const i = r * 4 + k + 20; const w = win(i); if (w) R(x, w, k * 8 + 1, r * 8, 6, 6); else if (!night) R(x, k % 2 ? '#a7c4dc' : '#7fa2c2', k * 8 + 1, r * 8, 6, 6); } }
      }
      return x.getImageData(0, 0, 32, 32); };
    ['sand', 'plaster', 'glass'].forEach(k => ['d', 'n'].forEach(t => { const n = 'f-' + k + '-' + t; if (!map.hasImage(n)) map.addImage(n, mk(k, t === 'n'), { pixelRatio: 2 }); }));
  }
  function style(night) {
    const N = night, z = (a, b) => ['interpolate', ['linear'], ['zoom'], ...a.flatMap((v, i) => [b[i], v])];
    const C3 = HOLO;
    const P = C3 ? { land: '#04070c', land2: '#070c14', water: '#020509', wline: '#3fb8ff', green: '#06110f', wood: '#071612', road: '#3fb8ff', roadMajor: '#9fe0ff', rail: '#2f6f9a', label: '#bff0ff', halo: '#000000' }
      : N ? { land: '#1b2331', land2: '#222b3a', water: '#0b2a33', wline: '#3d8fd1', green: '#1a2a2a', wood: '#162623', road: '#cfd9e8', roadMajor: '#eef4ff', rail: '#7d8ea3', label: '#e6f0ff', halo: '#0a0f17' }
                 : { land: '#dcdccd', land2: '#d3d3c4', water: '#4fa9b8', wline: '#b9e6ec', green: '#a9c98e', wood: '#7ea76c', road: '#6c727a', roadMajor: '#62686f', rail: '#7d746b', label: '#1d2633', halo: '#f2f5f8' };
    return {
      version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap-Mitwirkende · OpenFreeMap' },
        dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: 'Terrain: Mapzen/AWS' },
        clouds: { type: 'raster', tiles: [`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${new Date(Date.now() - 864e5).toISOString().slice(0, 10)}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`], tileSize: 256, maxzoom: 8, attribution: 'Wolken: NASA GIBS VIIRS (gestern)' },
        nl: { type: 'raster', tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png'], tileSize: 256, maxzoom: 8, attribution: 'NASA Black Marble' },
        photo: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar' },
        pers: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        route: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        eq: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      },
      sky: { 'sky-color': N ? '#02040a' : '#0a1426', 'horizon-color': N ? '#18325a' : '#4f8fd6', 'fog-color': N ? '#070b12' : '#c9d8e6', 'sky-horizon-blend': .5, 'horizon-fog-blend': .6, 'fog-ground-blend': .4, 'atmosphere-blend': z([1, 1, 0], [0, 5, 9]) },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': z([N ? '#060b14' : '#0b1a2e', P.land], [0, 6]) } },
        { id: 'photo', type: 'raster', source: 'photo', layout: { visibility: 'none' } },
        { id: 'lc', type: 'fill', source: 'osm', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', P.wood, 'ice', N ? '#1b2735' : '#f6f9fc', 'rock', N ? '#151b24' : '#cfd4da', P.green], 'fill-opacity': z([.0, .85], [3, 8]) } },
        { id: 'lu', type: 'fill', source: 'osm', 'source-layer': 'landuse', paint: { 'fill-color': P.land2, 'fill-opacity': .6 } },
        { id: 'park', type: 'fill', source: 'osm', 'source-layer': 'park', paint: { 'fill-color': P.green, 'fill-opacity': .7 } },
        { id: 'hill', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': z([.8, .45], [5, 13]), 'hillshade-shadow-color': N ? '#000000' : '#5f6f82', 'hillshade-highlight-color': N ? '#3a5d86' : '#ffffff', 'hillshade-accent-color': N ? '#0b1626' : '#8fa3b8' } },
        { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': z([N ? '#03070d' : '#0a2a4a', P.water], [0, 7]) } },
        { id: 'coast', type: 'line', source: 'osm', 'source-layer': 'water', maxzoom: 9, paint: { 'line-color': '#7fd2ff', 'line-blur': 2.5, 'line-width': z([1.6, .6], [0, 9]), 'line-opacity': z([.95, 0], [2, 9]) } },
        { id: 'river', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 8, paint: { 'line-color': P.water, 'line-width': z([.8, 6], [8, 16]) } },
        { id: 'clouds', type: 'raster', source: 'clouds', maxzoom: 8, paint: { 'raster-opacity': z([.9, .45, 0], [0, 4, 7.5]), 'raster-brightness-min': .0, 'raster-contrast': .15 } },
        { id: 'nl', type: 'raster', source: 'nl', maxzoom: 9.5, paint: { 'raster-opacity': z([.95, N ? .7 : 0, 0], [0, 6, 9.5]), 'raster-saturation': -.2, 'raster-contrast': .2 } },
        { id: 'border', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 2], paint: { 'line-color': '#9fdcff', 'line-opacity': z([.55, .25], [1, 8]), 'line-width': .7, 'line-dasharray': [3, 2] } },
        { id: 'rail', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]], paint: { 'line-color': P.rail, 'line-width': z([.6, 2.2], [10, 17]), 'line-dasharray': [2, 1] } },
        { id: 'road-glow', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 6, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C3 ? '#3fb8ff' : N ? '#9fc4ff' : '#a7a9a3', 'line-blur': N || C3 ? 5 : 0, 'line-opacity': C3 ? .45 : N ? .22 : 1,
            'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, ['match', ['get', 'class'], ['motorway', 'trunk'], 1.4, .3], 17, ['match', ['get', 'class'], ['motorway', 'trunk'], 26, ['primary', 'secondary'], 20, 'service', 5, 12], 20, ['match', ['get', 'class'], ['motorway', 'trunk'], 200, ['primary', 'secondary'], 150, 'service', 40, 96]] } },
        { id: 'road', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': C3 ? P.road : N ? ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], '#5b6577', '#4a5262'] : ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], P.roadMajor, 'service', '#7b8087', P.road],
            'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, ['match', ['get', 'class'], ['motorway', 'trunk'], .8, .15], 17, ['match', ['get', 'class'], ['motorway', 'trunk'], 18, ['primary', 'secondary'], 13, 'service', 3, 8], 20, ['match', ['get', 'class'], ['motorway', 'trunk'], 144, ['primary', 'secondary'], 104, 'service', 26, 64]] } },
        { id: 'walk', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 15, filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'minor']]], layout: { 'line-join': 'round' },
          paint: { 'line-color': C3 ? '#0c2236' : N ? '#3a4352' : '#c8c4b8', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 15, 1.2, 18, 9, 20, 36], 'line-gap-width': ['interpolate', ['exponential', 2], ['zoom'], 15, 3.5, 18, 24, 20, 96], 'line-opacity': .95 } },
        { id: 'mark', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 16, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]],
          paint: { 'line-color': C3 ? '#bff0ff' : '#ffffff', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 16, .6, 18, 1.6, 20, 5], 'line-dasharray': [3, 3], 'line-opacity': N ? .55 : .9 } },
        { id: 'route-glow', type: 'line', source: 'route', paint: { 'line-color': '#7fd2ff', 'line-width': 14, 'line-blur': 8, 'line-opacity': .6 } },
        { id: 'route-alt', type: 'line', source: 'route', filter: ['>', ['get', 'i'], 0], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#8aa2b8', 'line-width': 3, 'line-dasharray': [2, 1.5] } },
        { id: 'route', type: 'line', source: 'route', filter: ['==', ['get', 'i'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#e8f6ff', 'line-width': 5 } },
        { id: 'bld', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 13,
          paint: C3 ? { 'fill-extrusion-color': '#5fd4ff', 'fill-extrusion-opacity': .38, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 9], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } : { 'fill-extrusion-pattern': ['let', 'h', ['coalesce', ['get', 'render_height'], 9], ['let', 'v', ['%', ['round', ['*', ['var', 'h'], 7.3]], 5], ['case', ['>=', ['var', 'h'], 30], 'f-glass-' + (N ? 'n' : 'd'), ['all', ['>=', ['var', 'h'], 11], ['<', ['var', 'v'], 4]], 'f-sand-' + (N ? 'n' : 'd'), ['<', ['var', 'v'], 1], 'f-glass-' + (N ? 'n' : 'd'), 'f-plaster-' + (N ? 'n' : 'd')]]], 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 9], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': z([0, 1], [13, 14.5]), 'fill-extrusion-vertical-gradient': true } },
        { id: 'roof', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 13,
          paint: C3 ? { 'fill-extrusion-color': '#d8f6ff', 'fill-extrusion-opacity': .55, 'fill-extrusion-height': ['+', ['coalesce', ['get', 'render_height'], 9], .4], 'fill-extrusion-base': ['coalesce', ['get', 'render_height'], 9] } : { 'fill-extrusion-color': ['let', 'h', ['coalesce', ['get', 'render_height'], 9], ['let', 'v', ['%', ['round', ['*', ['var', 'h'], 7.3]], 6], ['case', ['>=', ['var', 'h'], 30], N ? '#2c3442' : '#8d949c', ['==', ['var', 'v'], 5], N ? '#3b4250' : '#a7adb3', ['match', ['var', 'v'], 0, N ? '#5a3328' : '#a24c2c', 1, N ? '#4f2e25' : '#8f4126', 2, N ? '#61392b' : '#b45a35', 3, N ? '#55352c' : '#9c5236', N ? '#4a3530' : '#7e4a36']]]],
            'fill-extrusion-height': ['+', ['coalesce', ['get', 'render_height'], 9], .6], 'fill-extrusion-base': ['coalesce', ['get', 'render_height'], 9], 'fill-extrusion-opacity': z([0, 1], [13, 14.5]) } },
        { id: 'eq', type: 'circle', source: 'eq', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'm'], 2.5, 3, 7, 16], 'circle-color': '#ff6a5a', 'circle-opacity': .35, 'circle-stroke-color': '#ffb3a8', 'circle-stroke-width': 1 } },
        { id: 'pers-line', type: 'line', source: 'pers', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#b9a2ff', 'line-width': 1.4, 'line-dasharray': [2, 2], 'line-opacity': .8 } },
        { id: 'pers', type: 'circle', source: 'pers', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#b9a2ff', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } },
        { id: 'pers-l', type: 'symbol', source: 'pers', filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top' }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#2a1f4a', 'text-halo-width': 1.5 } },
        { id: 'place', type: 'symbol', source: 'osm', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['country', 'city', 'town']]],
          layout: { 'text-field': ['coalesce', ['get', 'name:de'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': ['match', ['get', 'class'], 'country', 11, 'city', 13, 11], 'text-transform': ['match', ['get', 'class'], 'country', 'uppercase', 'none'], 'text-letter-spacing': ['match', ['get', 'class'], 'country', .25, .04] },
          paint: { 'text-color': z(['#bfe6ff', P.label], [3, 8]), 'text-halo-color': z(['#02060c', P.halo], [3, 8]), 'text-halo-width': 1.4 } },
      ],
    };
  }

  /* ================= Karte ================= */
  let map, night = -1, layers = new Set();
  const QS = new URLSearchParams(location.search);
  const CAM0 = QS.get('cam') ? QS.get('cam').split(',').map(Number) : null;   // Testkamera: lon,lat,zoom,pitch,bearing
  if (QS.get('test')) B.classList.add('g-test');
  const nightNow = () => { const a = window.SUNALT ? SUNALT(46.95, 7.45, now()) : 10; return a < -4; };
  try {
    map = new maplibregl.Map({ container: 'gWorld', style: style(nightNow()), center: CAM0 ? [CAM0[0], CAM0[1]] : HOME, zoom: CAM0 ? CAM0[2] : (mobile ? 1.1 : 1.7), pitch: CAM0 ? CAM0[3] : 0, bearing: CAM0 ? CAM0[4] : 0, maxPitch: 78, attributionControl: { compact: true },
      pixelRatio: Math.min(devicePixelRatio || 1, window.GFX && GFX.mode === 'BATTERY' ? 1.5 : 2), fadeDuration: 250, canvasContextAttributes: { antialias: !mobile } });
  } catch (e) { $('#gLine').textContent = '3D nicht verfügbar: ' + e.message; return; }
  night = nightNow() ? 1 : 0;
  map.on('styleimagemissing', () => patterns(map));
  map.on('style.load', () => { patterns(map); try { map.setProjection({ type: 'globe' }); } catch (e) {} addLife(); applyLayers(); });
  window.GEN = { map };

  /* Start: Erde aus dem All → Anflug. Jeden Tag eine etwas andere Kamerafahrt. */
  const STARTS = [{ c: [7.4474, 46.948], b: -18, n: 'Bundesplatz' }, { c: [7.4518, 46.9478], b: 160, n: 'Zytglogge' }, { c: [7.4515, 46.9466], b: 40, n: 'Berner Münster' }, { c: [7.4425, 46.9467], b: -70, n: 'Bundeshaus' }];
  const S0 = STARTS[new Date().getDate() % STARTS.length];
  let touched = false, orbitOn = false;
  map.once('load', () => {
    if (QS.get('holo')) setTimeout(() => setHolo(true), 300);
    if (CAM0) { touched = true; place('Testkamera'); return; }
    // Kein Drehen des Globus mehr: der frühere Dreh-Effekt hat den Anflug abgebrochen und die Kamera nach Indien geschoben.
    place('Erde · Bern'); setTimeout(() => { if (touched) return;
      map.flyTo({ center: S0.c, zoom: mobile ? 16.2 : 16.6, pitch: 62, bearing: S0.b, duration: reduce ? 0 : 9500, curve: 1.6, essential: true });
      map.once('moveend', () => { if (!touched) startOrbit(); place(S0.n + ', Bern'); }); }, 2500);
  });
  /* Kamera-Regeln: ab Stadtebene immer schräg (Fassaden sichtbar), auf Strassenebene noch flacher */
  const minPitch = z => z >= 17.2 ? 62 : z >= 15 ? 50 : z >= 13 ? 35 : 0;
  map.on('moveend', () => map.setMinPitch(minPitch(map.getZoom())));
  map.on('zoom', () => { if (map.isEasing && map.isEasing()) return; const mp = minPitch(map.getZoom()); if (map.getMinPitch() !== mp) map.setMinPitch(mp); });

  ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(ev => map.on(ev, e => { if (e.originalEvent) { touched = true; orbitOn = false; } }));
  function startOrbit() { if (reduce) return; orbitOn = true; let last = performance.now(); const step = t => { if (!orbitOn) return; map.setBearing(map.getBearing() + (t - last) * .004); last = t; requestAnimationFrame(step); }; requestAnimationFrame(step); }
  function place(n) { $('#gPlace').textContent = n; }

  /* ================= Lebende Stadt (Three.js in MapLibre, GPU-Instanzen) ================= */
  const TH = window.THREE;
  const L = { roads: [], foot: [], tram: [], rail: [], veh: [], peds: [], trees: [], origin: null, scale: 1, ready: false, at: null };
  const CAP = mobile ? { car: 260, ped: 220, bike: 30, bus: 10, tram: 8, train: 3, tree: 500, lamp: 260 } : { car: 520, ped: 420, bike: 60, bus: 16, tram: 12, train: 4, tree: 1200, lamp: 520 };
  const CAR_COL = [0xeeeeec, 0x1c1d20, 0x9aa0a6, 0x2350a0, 0xb3202a, 0x2f6b40, 0xd9a82b, 0xe4dccd, 0x4a5563, 0x8a2a6a, 0x161a22, 0xc6ccd2];
  const life = { id: 'life', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) { try { this._add(m, gl); } catch (e) { DG.errs.unshift('3D-Leben: ' + e.message); this.M = null; } },
    _add(m, gl) {
      this.cam = new TH.Camera(); this.scene = new TH.Scene();
      this.scene.add(new TH.AmbientLight(0xffffff, .55)); this.sun = new TH.DirectionalLight(0xffffff, .8); this.sun.position.set(.4, -.6, 1); this.scene.add(this.sun);
      const lam = c => new TH.MeshLambertMaterial({ color: c }), basic = c => new TH.MeshBasicMaterial({ color: c });
      const box = (x, y, z) => { const g = new TH.BoxGeometry(x, y, z); g.translate(0, 0, z / 2); return g; };
      const im = (g, mat, n) => { const o = new TH.InstancedMesh(g, mat, n); o.instanceMatrix.setUsage(TH.DynamicDrawUsage); o.instanceColor = new TH.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); o.instanceColor.setUsage(TH.DynamicDrawUsage); o.count = 0;   /* Farbpuffer von Anfang an (WebKit: VAO-Fehler bei nachträglichem Anlegen) */ o.frustumCulled = false; this.scene.add(o); return o; };
      const body = box(4.4, 1.8, .8); body.translate(0, 0, .25);
      const cab = box(2.3, 1.62, .62); cab.translate(-.2, 0, 1.05);
      this.M = {
        car: im(body, lam(0xffffff), CAP.car), cab: im(cab, lam(0x26323f), CAP.car),
        head: im(box(.25, .5, .22), basic(0xfff6dc), CAP.car * 2), tail: im(box(.2, .5, .2), basic(0xff2a1a), CAP.car * 2),
        bus: im(box(12, 2.5, 3), lam(0xd0182f), CAP.bus), busw: im(box(11.2, 2.54, .9), lam(0x1b2228), CAP.bus),
        tram: im(box(10.2, 2.3, 3.1), lam(0xc8102e), CAP.tram * 4), tramw: im(box(9.6, 2.34, .95), lam(0x1b2228), CAP.tram * 4),
        train: im(box(26, 2.9, 3.8), lam(0xeeeeec), CAP.train * 6), trainr: im(box(26.1, 2.95, .5), lam(0xe1251b), CAP.train * 6),
        ped: im(new TH.CylinderGeometry(.22, .25, 1.72, 6).rotateX(Math.PI / 2).translate(0, 0, .86), lam(0xffffff), CAP.ped),
        bike: im(box(1.7, .3, 1.1), lam(0x2b3440), CAP.bike), rider: im(new TH.CylinderGeometry(.2, .22, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 1.4), lam(0x5d7a9c), CAP.bike),
        tree: im(new TH.ConeGeometry(2.4, 7, 7).rotateX(Math.PI / 2).translate(0, 0, 4.5), lam(0x4f7a4c), CAP.tree), trunk: im(box(.4, .4, 1.4), lam(0x5a4636), CAP.tree),
      };
      // Lichtflecken (Scheinwerfer, Strassenlaternen) – additive Bodenquads
      const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new TH.CanvasTexture(c); return t; })();
      const glow = (col, op) => new TH.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: op, blending: TH.AdditiveBlending, depthWrite: false });
      this.M.beam = im(new TH.PlaneGeometry(7, 4.2).translate(5.6, 0, .08), glow(0xfff0c8, .55), CAP.car);
      this.M.pool = im(new TH.PlaneGeometry(14, 14).translate(0, 0, .06), glow(0xffb85c, .42), CAP.lamp);
      this.M.pole = im(box(.16, .16, 6), lam(0x2a2f36), CAP.lamp);
      this.M.bulb = im(box(.7, .35, .18).translate(0, 0, 5.9), new TH.MeshBasicMaterial({ color: 0xffe2a8 }), CAP.lamp);
      this.M.phead = im(new TH.SphereGeometry(.14, 8, 6).translate(0, 0, 1.86), lam(0xd9b59a), CAP.ped);
      this.renderer = new TH.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); this.renderer.autoClear = false;
      this.tmp = new TH.Object3D(); this.col = new TH.Color();
    },
    render(gl, args) { try { this._render(gl, args); } catch (e) { if (!this._err) DG.errs.unshift('3D-Leben render: ' + e.message); this._err = 1; } },
    _render(gl, args) {
      if (!this.M || !L.ready || map.getZoom() < 13.2) return;
      const mm = args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
      const o = L.origin, s = L.scale;
      const m = new TH.Matrix4().fromArray(mm).multiply(new TH.Matrix4().makeTranslation(o.x, o.y, o.z)).multiply(new TH.Matrix4().makeScale(s, -s, s));
      this.cam.projectionMatrix = m; this.renderer.resetState(); this.renderer.render(this.scene, this.cam);
    } };
  function addLife() { if (TH && !map.getLayer('life')) try { map.addLayer(life, 'eq'); } catch (e) { console.warn('Leben', e); } }

  // Wege aus den Vektorkacheln holen (echte Geometrie), in lokale Meter umrechnen
  function harvest() {
    if (map.getZoom() < 13.5) return;
    const c = map.getCenter(); if (L.at && distM(c, L.at) < 900) return;
    const fs = map.querySourceFeatures('osm', { sourceLayer: 'transportation' }); if (!fs.length) return;
    const o = maplibregl.MercatorCoordinate.fromLngLat(c, 0); L.origin = o; L.scale = o.meterInMercatorCoordinateUnits(); L.at = c;
    const loc = ll => { const q = maplibregl.MercatorCoordinate.fromLngLat(ll, 0); return [(q.x - o.x) / L.scale, -(q.y - o.y) / L.scale]; };
    const key = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
    const R = mobile ? 1300 : 1900, nets = { road: [], foot: [], tram: [], rail: [], cyc: [] }, ends = {};
    fs.forEach(f => { const p = f.properties, cl = p.class, sub = p.subclass;
      const net = /^(motorway|trunk|primary|secondary|tertiary|minor)$/.test(cl) ? 'road' : cl === 'path' ? (sub === 'cycleway' ? 'cyc' : 'foot') : (cl === 'transit' || cl === 'rail') && /tram|light_rail/.test(sub || '') ? 'tram' : cl === 'rail' && (!sub || sub === 'rail') && !p.service ? 'rail' : null;
      if (!net) return;
      const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
      lines.forEach(cs => { const pts = cs.map(loc); if (pts.length < 2 || !pts.some(p => Math.hypot(p[0], p[1]) < R)) return;
        const len = [0]; for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
        const w = { pts, len, c: pts[pts.length >> 1], L: len[len.length - 1], major: /^(motorway|trunk|primary|secondary)$/.test(cl), cls: cl, a: key(pts[0]), b: key(pts[pts.length - 1]) };
        if (w.L < 8) return; nets[net].push(w); [w.a, w.b].forEach(k => (ends[k] = ends[k] || []).push(w)); }); });
    Object.values(nets).flat().forEach(w => { w.na = (ends[w.a] || []).filter(x => x !== w); w.nb = (ends[w.b] || []).filter(x => x !== w); });
    L.nets = nets; spawn(); trees(); lamps(); L.ready = true; map.triggerRepaint();
  }
  const distM = (a, b) => Math.hypot((a.lng - b.lng) * 76000, (a.lat - b.lat) * 111320);
  function dens() { const h = now().getHours(); return [.12, .07, .05, .05, .08, .25, .6, .95, 1, .8, .7, .75, .85, .8, .75, .8, .95, 1, .9, .7, .55, .45, .35, .2][h]; }
  function camLocal() { if (!L.origin) return [0, 0]; const q = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter(), 0); return [(q.x - L.origin.x) / L.scale, -(q.y - L.origin.y) / L.scale]; }
  function pick(list, weightMajor, near) { const cc = near || camLocal(), R0 = map.getZoom() >= 17 ? 260 : 520;
    const wt = w => w.L * (weightMajor && w.major ? 3 : 1) / (1 + Math.pow(Math.hypot(w.c[0] - cc[0], w.c[1] - cc[1]) / R0, 2));
    const tot = list.reduce((a, w) => a + wt(w), 0); let r = Math.random() * tot; for (const w of list) { r -= wt(w); if (r <= 0) return w; } return list[0]; }
  function recycle() {   // Fahrzeuge/Menschen weit ausserhalb der Sicht wieder in Kameranähe einsetzen
    if (!L.ready) return; const cc = camLocal(), far = map.getZoom() >= 17 ? 700 : 1300; let n = 0;
    for (const v of L.veh) { if (v.type === 'train' || v.type === 'tram') continue; const [x, y] = at(v.w, v.s, 0, 1); if (Math.hypot(x - cc[0], y - cc[1]) > far && n++ < 40) { const net = v.type === 'bike' && L.nets.cyc.length ? 'cyc' : 'road'; v.w = pick(L.nets[net], net === 'road', cc); v.s = Math.random() * v.w.L; } }
    for (const p of L.peds) { const [x, y] = at(p.w, p.s, 0, 1); if (Math.hypot(x - cc[0], y - cc[1]) > far * .7 && n++ < 80) { p.w = pick(L.nets.foot, false, cc); p.s = Math.random() * p.w.L; } }
  }
  setInterval(recycle, 1200);
  function spawn() {
    const N = L.nets, d = dens(), V = []; const h = now().getHours(); const trams = h >= 5 && h < 25;
    const add = (type, net, n, spd, off, extra = {}) => { if (!N[net].length) return; for (let i = 0; i < n; i++) { const w = pick(N[net], net === 'road'); V.push({ type, w, s: Math.random() * w.L, dir: Math.random() < .5 ? 1 : -1, v: spd * (.8 + Math.random() * .4) * (w.major ? 1.25 : .8), off, col: CAR_COL[i % CAR_COL.length], ...extra }); } };
    add('car', 'road', Math.round(CAP.car * Math.max(.2, d) * .8), 11, 1.7);
    add('car', 'road', Math.round(CAP.car * .2), 0, 3.6, { parked: true });               // parkierte Autos
    add('bus', 'road', Math.round(CAP.bus * d), 8, 1.9);
    if (trams) add('tram', 'tram', CAP.tram, 7, 0);
    add('train', 'rail', CAP.train, 13, 0);
    add('bike', N.cyc.length ? 'cyc' : 'road', Math.round(CAP.bike * d), 4.5, 2.6);
    L.veh = V; const P = [];
    if (N.foot.length) for (let i = 0; i < Math.round(CAP.ped * Math.max(.15, d)); i++) { const w = pick(N.foot); P.push({ w, s: Math.random() * w.L, dir: Math.random() < .5 ? 1 : -1, v: 1 + Math.random() * .6, off: (Math.random() - .5) * 2.4, col: [0xe9e4da, 0x2b2f36, 0xc0392b, 0x2e6fd1, 0xe0a326, 0x3f8f5a, 0x8e44ad, 0xf2f2f2, 0x1f2f4a][i % 9] }); }
    L.peds = P;
    $('#gLayer').innerHTML = `<i class="sim">SIMULATION</i> ${V.filter(v => !v.parked).length} Fahrzeuge · ${P.length} Menschen auf echten OSM-Wegen`;
  }
  function lamps() {   // Strassenlaternen alle ~38 m entlang echter Strassen (Standort simuliert)
    const out = []; for (const w of L.nets.road.concat(L.nets.foot.filter(f => f.L > 60))) { for (let d = 12; d < w.L && out.length < CAP.lamp; d += 38) { const [x, y] = at(w, d, w.major ? 7.5 : 5, 1); if (Math.hypot(x, y) < 1500) out.push([x, y]); } if (out.length >= CAP.lamp) break; }
    L.lamps = out;
  }
  function trees() {   // Bäume in echten Wald- und Parkflächen (Position zufällig innerhalb der Fläche, so gekennzeichnet)
    const fs = map.querySourceFeatures('osm', { sourceLayer: 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]] }).concat(map.querySourceFeatures('osm', { sourceLayer: 'park' }));
    const o = L.origin, loc = ll => { const q = maplibregl.MercatorCoordinate.fromLngLat(ll, 0); return [(q.x - o.x) / L.scale, -(q.y - o.y) / L.scale]; };
    const inside = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const out = [];
    fs.forEach(f => { if (out.length >= CAP.tree) return; const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
      polys.forEach(pg => { const ring = pg[0].map(loc); const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) > 1600) return; const area = (x1 - x0) * (y1 - y0), n = Math.min(80, Math.round(area / 900) * (f.properties.class === 'grass' ? .2 : 1));
        for (let k = 0; k < n * 3 && out.length < CAP.tree; k++) { const p = [x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)]; if (inside(p, ring)) out.push({ p, s: .7 + Math.random() * .7, ph: Math.random() * 6 }); } }); });
    L.trees = out;
  }
  function at(w, s, off, dir) {
    s = Math.max(0, Math.min(w.L - .01, s)); let j = 1; while (j < w.len.length - 1 && w.len[j] < s) j++;
    const a = w.pts[j - 1], b = w.pts[j], t = (s - w.len[j - 1]) / Math.max(.01, w.len[j] - w.len[j - 1]);
    let dx = b[0] - a[0], dy = b[1] - a[1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; if (dir < 0) { dx = -dx; dy = -dy; }
    return [a[0] + (b[0] - a[0]) * t + dy * off, a[1] + (b[1] - a[1]) * t - dx * off, Math.atan2(dy, dx)];
  }
  function move(o, dt) {
    if (!o.v) return; o.s += o.dir * o.v * dt;
    if (o.s > o.w.L || o.s < 0) { const nx = (o.dir > 0 ? o.w.nb : o.w.na) || []; if (nx.length) { const n = nx[Math.random() * nx.length | 0]; const k = o.dir > 0 ? o.w.b : o.w.a; o.w = n; if (n.a === k) { o.dir = 1; o.s = 0; } else { o.dir = -1; o.s = n.L; } } else { o.dir *= -1; o.s = Math.max(0, Math.min(o.w.L, o.s)); } }
  }
  let lastT = 0, wind = .2;
  function tick(t) {
    requestAnimationFrame(tick);
    if (!L.ready || document.hidden || map.getZoom() < 13.2 || !life.M) { lastT = t; return; }
    const fps = window.GFX && GFX.mode === 'BATTERY' ? 15 : mobile ? 30 : 60; if (t - lastT < 1000 / fps) return;
    const dt = Math.min(.2, (t - lastT) / 1000); lastT = t;
    const M = life.M, o = life.tmp, nt = night > 0, cnt = {};
    for (const k in M) cnt[k] = 0;
    const zz = map.getZoom(), K = Math.max(1, Math.min(2.6, Math.pow(2, (18.6 - zz) * .5)));   // stilisierte Überhöhung, damit Fahrzeuge/Menschen erkennbar sind
    const put = (mesh, x, y, z, rot, col, k = K) => { const i = cnt[mesh]++; if (i >= M[mesh].instanceMatrix.count) { cnt[mesh]--; return; } o.position.set(x, y, z * k); o.rotation.set(0, 0, rot); o.scale.set(k, k, k); o.updateMatrix(); M[mesh].setMatrixAt(i, o.matrix); if (col != null) M[mesh].setColorAt(i, life.col.setHex(col)); };
    for (const v of L.veh) { move(v, dt);
      if (v.type === 'car') { const [x, y, r] = at(v.w, v.s, v.off, v.dir); put('car', x, y, 0, r, v.col); put('cab', x, y, 0, r);
        if (nt && !v.parked) put('beam', x, y, 0, r, null);
        if (nt && !v.parked && cnt.head < CAP.car * 2 - 1) { const c = Math.cos(r), s = Math.sin(r); put('head', x + c * 2.2 - s * .55, y + s * 2.2 + c * .55, .55, r); put('head', x + c * 2.2 + s * .55, y + s * 2.2 - c * .55, .55, r); put('tail', x - c * 2.2 - s * .55, y - s * 2.2 + c * .55, .6, r); put('tail', x - c * 2.2 + s * .55, y - s * 2.2 - c * .55, .6, r); } }
      else if (v.type === 'bus') { const [x, y, r] = at(v.w, v.s, v.off, v.dir); put('bus', x, y, .25, r); put('busw', x, y, 1.6, r); }
      else if (v.type === 'tram') for (let k = 0; k < 4; k++) { const [x, y, r] = at(v.w, v.s - v.dir * k * 10.5, 0, v.dir); put('tram', x, y, .3, r); put('tramw', x, y, 1.5, r); }
      else if (v.type === 'train') for (let k = 0; k < 6; k++) { const [x, y, r] = at(v.w, v.s - v.dir * k * 26.6, 0, v.dir); put('train', x, y, .4, r); put('trainr', x, y, (k === 0 || k === 5) ? 3.5 : .4, r); }
      else if (v.type === 'bike') { const [x, y, r] = at(v.w, v.s, v.off, v.dir); put('bike', x, y, 0, r); put('rider', x, y, 0, r, 0x5d7a9c); }
    }
    for (const p of L.peds) { move(p, dt); const [x, y, r] = at(p.w, p.s, p.off, p.dir); const bob = Math.abs(Math.sin(t / 180 + p.s)) * .05; const kp = Math.max(1.35, K); put('ped', x, y, bob, r, p.col, kp); put('phead', x, y, bob, r, null, kp); }
    for (const l of (L.lamps || [])) { put('pole', l[0], l[1], 0, 0, null, 1); put('bulb', l[0], l[1], 0, 0, null, 1); if (nt) put('pool', l[0], l[1], 0, 0, null, 1); }
    const sw = (wind * .06 + .015);
    for (const tr of L.trees) { const r = Math.sin(t / 900 + tr.ph) * sw; o.position.set(tr.p[0], tr.p[1], 0); o.rotation.set(r, r * .6, 0); o.scale.set(tr.s * Math.min(1.5, K), tr.s * Math.min(1.5, K), tr.s * Math.min(1.5, K)); o.updateMatrix(); M.tree.setMatrixAt(cnt.tree, o.matrix); M.trunk.setMatrixAt(cnt.trunk, o.matrix); cnt.tree++; cnt.trunk++; }
    for (const k in M) { M[k].count = cnt[k]; M[k].instanceMatrix.needsUpdate = true; if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true; }
    life.sun.intensity = nt ? .35 : .85; life.scene.children[0].intensity = nt ? .78 : .55; life.scene.children[0].color.setHex(nt ? 0xc9d4ff : 0xffffff);
    map.triggerRepaint();
  }
  requestAnimationFrame(tick);
  map.on('idle', harvest); map.on('moveend', () => setTimeout(harvest, 400));

  /* ================= Wetter: echte Werte, echtes Radar, sichtbare Effekte ================= */
  const wxc = $('#gWx'), wctx = wxc.getContext('2d'); let wx = null, drops = [], wxPlace = 'Bern';
  /* Persönliches Wetter = Ihr Standort (nur wenn Sie den Standort freigegeben haben), sonst Bern. Kamera-Wetter nur auf Wunsch („Wetter hier“). */
  let me = { lng: HOME[0], lat: HOME[1], n: 'Bern' };
  (async () => { try { const st = await navigator.permissions.query({ name: 'geolocation' }); if (st.state === 'granted') navigator.geolocation.getCurrentPosition(p => { me = { lng: p.coords.longitude, lat: p.coords.latitude, n: 'Ihr Standort' }; weather(); }, () => {}, { maximumAge: 6e5, timeout: 8000 }); } catch (e) {} })();
  async function weather(atCam) {
    const c = atCam ? map.getCenter() : me; wxPlace = atCam ? ($('#gPlace').textContent || 'Kartenmitte') : me.n;
    try { const r = await T(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}&current=temperature_2m,apparent_temperature,weather_code,visibility,wind_speed_10m,precipitation,snowfall&timezone=Europe%2FZurich`, 8000);
      const d = (await r.json()).current; const code = d.weather_code;
      wx = { t: Math.round(d.temperature_2m), f: Math.round(d.apparent_temperature), code, vis: d.visibility, wind: d.wind_speed_10m, rain: d.precipitation > 0 && !(d.snowfall > 0) ? Math.min(1, d.precipitation / 3 + .25) : 0, snow: d.snowfall > 0 ? Math.min(1, d.snowfall + .3) : 0, fog: d.visibility < 1500 || code === 45 || code === 48, at: new Date() };
      if (window.AE && AE.wx && AE.mode === 'explore') { const s = AE.wx; wx = { ...wx, sim: true, rain: s.rain || 0, snow: s.snow || 0, fog: s.fog > .5, word: s.label }; }
      wind = Math.min(1, (wx.wind || 0) / 40);
    } catch (e) { wx = null; }
    status();
  }
  const WMO = c => c >= 95 ? 'Gewitter' : c >= 71 && c < 80 || c >= 85 ? 'Schnee' : c >= 51 ? 'Regen' : c >= 45 ? 'Nebel' : c >= 3 ? 'Bedeckt' : c >= 1 ? 'Teils bewölkt' : 'Klar';
  function status() {
    const parts = [];
    if (wx) parts.push(wxPlace);
    if (wx) parts.push(`${wx.word || WMO(wx.code)} ${wx.t}°<small>gefühlt ${wx.f}°</small> <i class="${wx.sim ? 'sim' : 'live'}">${wx.sim ? 'SIMULATION' : 'LIVE'}</i>`);
    else parts.push('Wetter nicht erreichbar <i class="off">OFFLINE</i>');
    parts.push(hhmm(now()));
    $('#gLine').innerHTML = parts.join(' · ');
    B.classList.toggle('g-fog', !!(wx && wx.fog));
    try { const N = night > 0; map.setSky({ 'fog-color': wx && wx.fog ? (N ? '#20262f' : '#cdd5dd') : N ? '#070b12' : '#c9d8e6', 'horizon-fog-blend': wx && wx.fog ? .95 : .6, 'fog-ground-blend': wx && wx.fog ? .85 : .4 }); } catch (e) {}
  }
  function wxLoop() {
    requestAnimationFrame(wxLoop);
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2);
    if (wxc.width !== w * dpr) { wxc.width = w * dpr; wxc.height = h * dpr; }
    const rain = wx ? wx.rain : 0, snow = wx ? wx.snow : 0, on = (rain || snow) && map.getZoom() > 9 && !reduce;
    if (!on) { if (drops.length) { wctx.clearRect(0, 0, wxc.width, wxc.height); drops = []; } return; }
    const n = Math.round((rain ? 260 : 180) * (rain || snow) * (mobile ? .7 : 1));
    while (drops.length < n) drops.push({ x: Math.random() * w, y: Math.random() * h, v: rain ? 14 + Math.random() * 10 : 1 + Math.random() * 1.6, l: rain ? 10 + Math.random() * 14 : 1.5 + Math.random() * 2 });
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0); wctx.clearRect(0, 0, w, h);
    wctx.strokeStyle = night > 0 ? 'rgba(190,210,235,.35)' : 'rgba(255,255,255,.45)'; wctx.fillStyle = 'rgba(255,255,255,.85)'; wctx.lineWidth = 1;
    wctx.beginPath();
    for (const d of drops) { d.y += d.v; d.x += rain ? wind * 3 : Math.sin(d.y / 30) * .6 + wind; if (d.y > h) { d.y = -20; d.x = Math.random() * w; }
      if (rain) { wctx.moveTo(d.x, d.y); wctx.lineTo(d.x + wind * 4, d.y + d.l); } else { wctx.moveTo(d.x + d.l, d.y); wctx.arc(d.x, d.y, d.l, 0, 6.3); } }
    rain ? wctx.stroke() : wctx.fill();
  }
  requestAnimationFrame(wxLoop);
  async function radar(on) {    // echtes Niederschlagsradar (RainViewer, ca. letzte 2 h, animiert)
    if (!on) { (map.getStyle().layers || []).filter(l => l.id.startsWith('rad')).forEach(l => map.removeLayer(l.id)); Object.keys(map.getStyle().sources).filter(k => k.startsWith('rad')).forEach(k => map.removeSource(k)); clearInterval(radar.t); return; }
    try { const j = await (await T('https://api.rainviewer.com/public/weather-maps.json', 8000)).json(); const fr = (j.radar.past || []).slice(-8).concat(j.radar.nowcast || []);
      fr.forEach((f, i) => { map.addSource('rad' + i, { type: 'raster', tiles: [`${j.host}${f.path}/256/{z}/{x}/{y}/4/1_1.png`], tileSize: 256, maxzoom: 7, attribution: 'Radar: RainViewer' }); map.addLayer({ id: 'rad' + i, type: 'raster', source: 'rad' + i, paint: { 'raster-opacity': 0, 'raster-fade-duration': 0 } }, 'place'); });
      let k = 0; radar.t = setInterval(() => { fr.forEach((f, i) => map.setPaintProperty('rad' + i, 'raster-opacity', i === k ? .75 : 0)); const f = fr[k]; card(`<h3>Niederschlagsradar</h3><p>${new Date(f.time * 1000).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} ${k >= fr.length - (j.radar.nowcast || []).length ? '<i class="est">PROGNOSE</i>' : '<i class="live">GEMESSEN</i>'}</p><small>RainViewer · Radar-Mosaik</small>`, true); k = (k + 1) % fr.length; }, 700);
      map.flyTo({ center: map.getCenter(), zoom: Math.min(map.getZoom(), 7.2), pitch: 30, duration: 2500 });
    } catch (e) { toast('Radar nicht erreichbar'); }
  }

  /* ================= Reality Layers ================= */
  function applyLayers() {
    const has = k => layers.has(k);
    try { map.setLayoutProperty('photo', 'visibility', has('photo') ? 'visible' : 'none'); ['lc', 'lu', 'park', 'water', 'hill'].forEach(id => map.setLayoutProperty(id, 'visibility', has('photo') ? 'none' : 'visible')); } catch (e) {}
    try { map.setPaintProperty('road-glow', 'line-color', has('traffic') ? ['match', ['get', 'class'], ['motorway', 'trunk'], '#7fd2ff', ['primary', 'secondary'], '#a7e3ff', '#d9f1ff'] : night > 0 ? '#ffb15c' : '#ffffff');
      map.setPaintProperty('road-glow', 'line-opacity', has('traffic') ? .9 : night > 0 ? .35 : .9); } catch (e) {}
    $('#gLayer').classList.toggle('show', has('traffic'));
    B.classList.toggle('g-photo', has('photo'));
    document.querySelectorAll('#gRing [data-l]').forEach(b => b.classList.toggle('on', has(b.dataset.l)));
  }
  async function toggle(k) {
    layers.has(k) ? layers.delete(k) : layers.add(k); const on = layers.has(k);
    if (k === 'night') { night = on ? 1 : nightNow() ? 1 : 0; map.setStyle(style(night > 0), { diff: false }); }
    if (k === 'wx') radar(on);
    if (k === 'events') events(on);
    if (k === 'personal') personal(on);
    if (k === 'explore') on ? tour() : (tour.stop = true);
    if (k === 'traffic') card(on ? `<h3>Verkehr</h3><p>Hauptachsen hervorgehoben. <i class="nc">NOT CONFIGURED</i></p><small>Echte Staudaten brauchen einen TomTom-Schlüssel auf Ihrem Server. Die Fahrzeuge in der Stadt sind simuliert.</small>` : '', !on);
    if (k === 'time') timeCard(on);
    applyLayers();
  }
  async function events(on) {
    if (!on) { map.getSource('eq').setData({ type: 'FeatureCollection', features: [] }); return; }
    try { const j = await (await T('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', 8000)).json();
      map.getSource('eq').setData({ type: 'FeatureCollection', features: j.features.map(f => ({ type: 'Feature', geometry: f.geometry, properties: { m: f.properties.mag } })) });
      card(`<h3>Ereignisse</h3><p>${j.features.length} Erdbeben ab M2.5 in 24 h <i class="live">LIVE</i></p><small>USGS · Stand ${hhmm(new Date(j.metadata.generated))}</small>`);
      map.flyTo({ center: map.getCenter(), zoom: 1.6, pitch: 0, duration: 3000 });
    } catch (e) { toast('USGS nicht erreichbar'); }
  }
  function personal(on) {
    const F = (window.HUB && HUB.FILIALEN) || [], P = (window.DRIVE && DRIVE.places) || {}, feats = [];
    const pos = { 'Köniz': [7.4137, 46.9238], 'Shoppyland': [7.4806, 47.0021], 'Thun': [7.6195, 46.7505], 'Münsingen': [7.5627, 46.8737] };
    if (on) { F.forEach(f => pos[f.k] && feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: pos[f.k] }, properties: { n: 'Onlyhair ' + f.k } }));
      if (P.home) { feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [P.home.lon, P.home.lat] }, properties: { n: 'Zuhause' } }); F.forEach(f => pos[f.k] && feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[P.home.lon, P.home.lat], pos[f.k]] }, properties: {} })); }
      map.fitBounds([[7.38, 46.73], [7.66, 47.03]], { padding: 60, pitch: 45, duration: 2800 });
      card(`<h3>Persönlich</h3><p>4 Filialen${P.home ? ' · Zuhause' : ''}</p><small>${P.home ? '' : 'Zuhause noch nicht gespeichert – sagen Sie „Meine Adresse ist …“. '}Positionen der Filialen aus onlyhair.ch, Zuhause nur auf diesem Gerät.</small>`); }
    map.getSource('pers').setData({ type: 'FeatureCollection', features: feats });
  }
  const TOUR = [['Bundeshaus, Bern', [7.4436, 46.9466], 16.3, 60, 20], ['Berner Münster', [7.4515, 46.9474], 16.8, 65, 120], ['Aare & Altstadt, Bern', [7.4590, 46.9480], 15.2, 55, -60], ['Schloss Thun', [7.6290, 46.7600], 15.8, 60, 200], ['Lauterbrunnental', [7.9086, 46.5935], 13.2, 70, 170], ['Matterhorn', [7.6586, 45.9763], 12.6, 72, 250], ['Zürich HB', [8.5402, 47.3779], 16, 60, 30], ['Zitadelle von Erbil', [44.0092, 36.1912], 15.8, 60, 90]];
  async function tour() { tour.stop = false; touched = true; orbitOn = false;
    for (const [n, c, z, p, b] of TOUR) { if (tour.stop) break; place(n); card(`<h3>Erkunden</h3><p>${n}</p><small>Geodaten: OpenStreetMap · Gebäudehöhen aus OSM (wo erfasst)</small>`, true);
      map.flyTo({ center: c, zoom: z, pitch: p, bearing: b, duration: reduce ? 0 : 7000, curve: 1.5 }); await new Promise(r => setTimeout(r, 11000)); }
    layers.delete('explore'); applyLayers(); }
  function timeCard(on) {
    if (!on) { window.AE && AE.live(); card('', true); return; }
    card(`<h3>Zeit</h3><input id="gTime" type="range" min="0" max="47" step="1" value="0"><p id="gTimeL">jetzt</p><small>Licht nach berechnetem Sonnenstand · Wetter nach Open-Meteo-Prognose</small>`, true);
    $('#gTime').oninput = e => { const d = new Date(Date.now() + e.target.value * 36e5); d.setMinutes(0); window.AE && AE.explore(d); $('#gTimeL').textContent = d.toLocaleString('de-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + (e.target.value > 0 ? ' · Prognose' : ''); checkNight(); weather(); };
  }
  function checkNight() { const n = (layers.has('night') || nightNow()) ? 1 : 0; if (n !== night) { night = n; map.setStyle(style(n > 0), { diff: false }); } }
  setInterval(checkNight, 60000);

  /* ================= Karte (Info-Fläche) ================= */
  function card(html, sticky) { const c = $('#gCard'); if (!html) { c.hidden = true; return; } c.innerHTML = html + '<button class="gx" aria-label="Schliessen">×</button>'; c.hidden = false; c.querySelector('.gx').onclick = () => { c.hidden = true; };
    clearTimeout(card.t); if (!sticky) card.t = setTimeout(() => { c.hidden = true; }, 9000); }

  /* ================= Kontext statt Menü: JARVIS versteht, was Sie sehen wollen ================= */
  const form = $('#ask'); if (form) { $('#gBarIn').appendChild(form); const q = $('#q'); q.placeholder = 'Sagen oder schreiben Sie, was Sie sehen wollen …'; }
  $('#gCoreBtn').onclick = () => { const m = $('#mic'); m && m.click(); };
  const SUG = () => {
    const zm = map.getZoom(), n = night > 0, out = [];
    if (HOLO) return ['Lebendige Welt', 'Regenradar', 'Erdbeben heute', 'Meine Orte'];
    if (zm < 6) out.push('Zeig mir Bern', 'Wolken und Wetter', 'Erdbeben heute', 'Erkunde die Schweiz');
    else if (zm < 13) out.push('Regenradar', 'Zeig mir Thun', 'Erkunde die Schweiz', 'Weltall');
    else out.push(wx && (wx.rain || wx.snow) ? 'Wann hört es auf?' : 'Wetter hier', 'Analyse', 'Ich fahre nach Hause', n ? 'Tag' : 'Nacht', 'Erkunden', 'Briefing');
    return out.slice(0, 4);
  };
  function paintSug() { const el = $('#gSug'); const list = SUG(); el.innerHTML = list.map(t => `<button>${t}</button>`).join(''); }
  $('#gSug').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; run(b.textContent); });
  async function run(text) { window.VOICE && VOICE.unlock && VOICE.unlock(); const a = await window.AE_LOCAL(text); if (a) { toast(a, 7000); try { window.VOICE && VOICE.say(a); } catch (e) {} } }
  map.on('moveend', () => { paintSug(); locate(); B.classList.toggle('g-near', map.getZoom() >= 15 && map.getPitch() >= 40); }); setTimeout(paintSug, 1500);
  async function geocodeAny(q) {
    try { const r = await T('https://api3.geo.admin.ch/rest/services/ech/SearchServer?type=locations&limit=1&origins=gg25,gazetteer,address,zipcode&searchText=' + encodeURIComponent(q), 6000); const a = (await r.json()).results?.[0]?.attrs; if (a) return { n: String(a.label).replace(/<[^>]*>/g, ''), c: [+a.lon, +a.lat] }; } catch (e) {}
    const r = await T('https://photon.komoot.io/api/?limit=1&lang=de&q=' + encodeURIComponent(q), 7000); const f = (await r.json()).features?.[0]; if (!f) return null;
    return { n: [f.properties.name, f.properties.country].filter(Boolean).join(', '), c: f.geometry.coordinates };
  }
  const prevLocal = window.AE_LOCAL || (async () => null);
  window.AE_LOCAL = async text => {
    const t = text.toLowerCase().replace(/^(jarvis|aethron)[,:]?\s*/, '').trim(); let m;
    const go = (fn, say) => { fn(); return say; };
    if (/^(weltall|erde|von oben|ganze erde|zeig mir die erde)/.test(t)) return go(() => { touched = true; orbitOn = false; map.flyTo({ center: map.getCenter(), zoom: mobile ? .9 : 1.6, pitch: 0, bearing: 0, duration: 4500 }); place('Erde'); }, 'Die Erde, Boss.');
    if (/^(tag|nacht|nachtstadt)$/.test(t)) { const want = t !== 'tag'; if (want !== layers.has('night')) toggle('night'); return want ? 'Nachtansicht.' : 'Tagansicht.'; }
    if (/regenradar|wolken und wetter|wetterradar/.test(t)) { if (!layers.has('wx')) toggle('wx'); return 'Das echte Niederschlagsradar der letzten zwei Stunden, mit Kurzprognose.'; }
    if (/^wetter( hier| jetzt)?$|wie ist das wetter/.test(t)) { await weather(/hier/.test(t)); return wx ? `${$('#gPlace').textContent}: ${wx.word || WMO(wx.code)}, ${wx.t} Grad, gefühlt ${wx.f}.` : 'Das Wetter ist gerade nicht erreichbar.'; }
    if (/erdbeben|ereignisse/.test(t)) { if (!layers.has('events')) toggle('events'); return 'Erdbeben der letzten 24 Stunden, Quelle USGS.'; }
    if (/^erkunde|^erkunden|zeig mir (etwas|was) interessantes/.test(t)) { if (!layers.has('explore')) toggle('explore'); return 'Ich zeige Ihnen ein paar Orte, Boss.'; }
    if (/finanz|konto|geld/.test(t) && !/fahr/.test(t)) return go(() => window.HUB && HUB.open('finanzen'), 'Ihre Finanzen.');
    if (/onlyhair|salon|filialen?$/.test(t) && !/fahr|arbeite/.test(t)) return go(() => window.HUB && HUB.open('onlyhair'), 'Onlyhair, vier Filialen.');
    if (/garage|mein auto|audi|bmw/.test(t) && !/fahr/.test(t)) return go(() => window.HUB && HUB.open('fahrzeuge'), 'Ihre Garage.');
    if (/mission|agenten|kommando/.test(t)) return go(() => window.MC && MC.open(), 'Mission Control.');
    if (/tresor|gedächtnis|erinnerung/.test(t)) return go(() => window.VAULT && VAULT.open(), 'Ihr Tresor.');
    if (/^(nachrichten|news|live|weltlage)/.test(t)) return go(() => { const l = document.getElementById('liveLaunch'); l && l.click(); }, 'Live Intelligence.');
    if (/persönlich|meine orte|meine filialen/.test(t)) { if (!layers.has('personal')) toggle('personal'); return 'Ihre Orte.'; }
    if (/^briefing|tagesbriefing|wie wird (mein|der) tag/.test(t)) { briefing(); return null; }
    if ((m = t.match(/^(?:zeig mir|zeige mir|flieg(?:e)? (?:nach|zu|über)|wo ist|zeig)\s+(.+)$/))) {
      const g = await geocodeAny(m[1].replace(/[?.!]$/, '')); if (!g) return 'Diesen Ort habe ich nicht gefunden.';
      touched = true; orbitOn = false; map.flyTo({ center: g.c, zoom: 15.6, pitch: 62, bearing: Math.random() * 120 - 60, duration: reduce ? 0 : 7000, curve: 1.6 }); place(g.n.split(',')[0]);
      return `${g.n.split(',')[0]}, Boss.`;
    }
    return prevLocal(text);
  };
  async function locate() {   // Ortsname zur Ansicht (für Wetter und Kopfzeile)
    const zm = map.getZoom(); if (zm < 5) { place('Erde'); return; }
    const c = map.getCenter(); if (locate.at && distM(c, locate.at) < 2500) return; locate.at = c;
    try { const r = await T(`https://photon.komoot.io/reverse?lon=${c.lng.toFixed(4)}&lat=${c.lat.toFixed(4)}&lang=de`, 6000); const p = (await r.json()).features?.[0]?.properties;
      if (p) place(zm > 12 ? [p.district || p.locality || p.name, p.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(', ') : (p.city || p.county || p.state || p.country));
    } catch (e) {}
  }

  /* ================= Briefing-Erlebnis ================= */
  async function briefing() {
    if (!window.DRIVE) return; window.VOICE && VOICE.unlock && VOICE.unlock();
    touched = true; orbitOn = false; place('Lagebild');
    const P = DRIVE.places || {}, c = P.home ? [P.home.lon, P.home.lat] : [7.4474, 46.948];
    map.flyTo({ center: c, zoom: 13.8, pitch: 55, bearing: -15, duration: reduce ? 0 : 6000 });
    try { const fc = await DRIVE.forecast(c[1], c[0]), H = fc.hourly, i0 = Math.max(0, H.time.findIndex(t => t.startsWith(new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).slice(0, 13).replace(' ', 'T'))));
      const hrs = H.time.slice(i0, i0 + 16), tmp = H.temperature_2m.slice(i0, i0 + 16), pr = H.precipitation.slice(i0, i0 + 16);
      const mn = Math.min(...tmp) - 1, mx = Math.max(...tmp) + 1, W = 300, Hh = 70, xs = k => k / (hrs.length - 1) * W, ys = v => Hh - (v - mn) / (mx - mn) * Hh;
      card(`<h3>Heute</h3><svg class="gchart" viewBox="0 -8 ${W} ${Hh + 30}"><path d="${tmp.map((v, k) => (k ? 'L' : 'M') + xs(k).toFixed(1) + ' ' + ys(v).toFixed(1)).join(' ')}" fill="none" stroke="#bfe6ff" stroke-width="2"/>${pr.map((v, k) => v > 0 ? `<rect x="${xs(k) - 3}" y="${Hh - Math.min(Hh, v * 25)}" width="6" height="${Math.min(Hh, v * 25)}" fill="#7fb2ff" opacity=".45"/>` : '').join('')}${tmp.map((v, k) => k % 3 ? '' : `<text x="${xs(k)}" y="${Hh + 18}" text-anchor="middle">${hrs[k].slice(11, 13)}h</text><text x="${xs(k)}" y="${ys(v) - 6}" text-anchor="middle" class="t">${Math.round(v)}°</text>`).join('')}</svg><small>Temperatur und Niederschlag · Open-Meteo-Prognose</small>`, true);
    } catch (e) {}
    try { const t = await DRIVE.briefing(); window.VOICE ? VOICE.say(t) : toast(t, 12000); } catch (e) { toast('Briefing fehlgeschlagen: ' + e.message); }
  }

  /* ================= Route in der eigenen Welt ================= */
  window.GEN.route = (lines, start, ziel) => {
    map.getSource('route').setData({ type: 'FeatureCollection', features: lines.map((l, i) => ({ type: 'Feature', properties: { i }, geometry: { type: 'LineString', coordinates: l } })) });
    const all = lines.flat(), b = all.reduce((a, p) => [[Math.min(a[0][0], p[0]), Math.min(a[0][1], p[1])], [Math.max(a[1][0], p[0]), Math.max(a[1][1], p[1])]], [[180, 90], [-180, -90]]);
    touched = true; orbitOn = false; map.fitBounds(b, { padding: { top: 120, bottom: mobile ? 360 : 260, left: 40, right: 40 }, pitch: 50, bearing: -10, duration: reduce ? 0 : 3500 }); place(ziel ? 'Route → ' + ziel.name.split(',')[0] : 'Route');
  };

  /* ================= JARVIS-Kern (Chrom, Eis, Partikel – an echten Sprachzustand gekoppelt) ================= */
  (function core() {
    if (!TH) return; const cv = $('#gCore'), S = 56, dpr = Math.min(devicePixelRatio, 2);
    const r = new TH.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); r.setPixelRatio(dpr); r.setSize(S, S, false);
    const sc = new TH.Scene(), cam = new TH.PerspectiveCamera(32, 1, .1, 50); cam.position.set(0, 0, 7.2);
    const N = mobile ? 1600 : 3200, g = new TH.BufferGeometry(), pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, rr = 1.05 + Math.random() * .35; pos.set([Math.sqrt(1 - u * u) * Math.cos(th) * rr, Math.sqrt(1 - u * u) * Math.sin(th) * rr, u * rr], i * 3); seed[i] = Math.random(); }
    g.setAttribute('position', new TH.BufferAttribute(pos, 3)); g.setAttribute('seed', new TH.BufferAttribute(seed, 1));
    const U = { t: { value: 0 }, e: { value: 0 }, mode: { value: 0 }, warn: { value: 0 } };
    const pts = new TH.Points(g, new TH.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: TH.AdditiveBlending,
      vertexShader: `uniform float t,e,mode; attribute float seed; varying float vA; void main(){ vec3 p=position; float k=sin(t*1.7+seed*40.)*.5+.5;
        float pull=mode==1.?-.35:0.; float wave=mode==3.?sin(length(p)*9.-t*9.)*.22*e:0.; float sw=mode==2.?.25*sin(t*3.+seed*20.):0.;
        p*=1.+pull*k+wave+sw; p.xy*=1.+.04*sin(t+seed*6.); vA=.35+.65*k; vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=(1.6+2.2*k)*${dpr.toFixed(1)}*(4./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float warn; varying float vA; void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard; vec3 col=mix(vec3(.62,.86,1.),vec3(.78,.62,1.),.25); col=mix(col,vec3(1.,.45,.35),warn); gl_FragColor=vec4(col,(1.-d*2.)*vA); }` }));
    sc.add(pts);
    const chrome = new TH.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: .18 }), glass = new TH.MeshPhysicalMaterial ? new TH.MeshPhysicalMaterial({ color: 0x9fd8ff, metalness: 0, roughness: .05, transmission: .6, transparent: true, opacity: .35 }) : new TH.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .3 });
    const rings = [new TH.Mesh(new TH.TorusGeometry(1.75, .035, 12, 120), chrome), new TH.Mesh(new TH.TorusGeometry(1.5, .02, 10, 120), chrome), new TH.Mesh(new TH.TorusGeometry(1.95, .012, 8, 140), glass)];
    rings[1].rotation.x = 1.2; rings[2].rotation.y = 1.0; rings.forEach(m => sc.add(m));
    const heart = new TH.Mesh(new TH.IcosahedronGeometry(.46, 1), new TH.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x3a8fd8, emissiveIntensity: .8, metalness: .6, roughness: .25, flatShading: true })); sc.add(heart);
    sc.add(new TH.AmbientLight(0x8aa4c0, .6)); const kl = new TH.PointLight(0xffffff, 2.2, 20); kl.position.set(3, 4, 5); sc.add(kl); const bl = new TH.PointLight(0x9a7bff, 1.4, 20); bl.position.set(-4, -2, 3); sc.add(bl);
    let e = 0, t0 = performance.now(), lastF = 0;
    const MODES = { idle: 0, listening: 1, thinking: 2, speaking: 3 };
    function loop(t) { requestAnimationFrame(loop); if (document.hidden || t - lastF < (mobile ? 33 : 16)) return; lastF = t;
      const st = B.dataset.v || 'idle', m = MODES[st] || 0, tt = (t - t0) / 1000; U.t.value = tt; U.mode.value = m;
      e += ((m === 3 ? .6 + .4 * Math.abs(Math.sin(tt * 7.3) * Math.sin(tt * 3.1)) : m === 1 ? .4 : 0) - e) * .12; U.e.value = e;
      U.warn.value = B.classList.contains('g-warn') ? 1 : 0;
      const sp = m === 2 ? 2.6 : m === 1 ? .5 : 1; rings[0].rotation.z += .006 * sp; rings[1].rotation.y += .009 * sp; rings[2].rotation.x += .004 * sp; heart.rotation.y += .01 * sp; heart.rotation.x += .004 * sp;
      heart.scale.setScalar(1 + (m === 1 ? -.12 : 0) + e * .18); pts.rotation.y += .002 * sp;
      r.render(sc, cam); }
    requestAnimationFrame(loop);
  })();

  /* ================= Omega Reality: holografischer Analysemodus ================= */
  function setHolo(on) { if (HOLO === on) return; HOLO = on; B.classList.toggle('g-c', on); map.setStyle(style(night > 0), { diff: false }); paintSug(); }
  const prev2 = window.AE_LOCAL;
  window.AE_LOCAL = async text => { const t = text.toLowerCase();
    if (/analyse|holograf|omega/.test(t)) { setHolo(!/aus|beenden|normal/.test(t)); return HOLO ? 'Analysemodus. Die Welt zeigt jetzt Daten statt Fassaden.' : 'Zurück in der lebendigen Welt.'; }
    if (/^(stadt|normal|lebendige welt)$/i.test(t)) { setHolo(false); return 'Lebendige Welt.'; }
    if (/radar|wetter|erdbeben|ereignis|persönlich|verkehr/.test(t) && !/fahr/.test(t)) setHolo(true);
    return prev2(text); };

  /* ================= Diagnose-Anzeige ================= */
  (function diag() {
    const el = document.createElement('div'); el.id = 'gDiag'; root.appendChild(el);
    try { const gl = map.getCanvas().getContext('webgl2') || map.getCanvas().getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      DG.gl = (gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL1') + ' · ' + (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { DG.gl = 'WebGL? ' + e.message; }
    map.on('error', e => { DG.tiles.err++; DG.tiles.last = ((e.sourceId || '') + ' ' + (e.error && (e.error.status || e.error.message) || '')).trim().slice(0, 80); });
    map.on('sourcedata', e => { if (e.sourceId === 'osm' && e.tile) DG.tiles.ok++; });
    let fr = 0, t0 = performance.now(); const cnt = t => { fr++; if (t - t0 > 1000) { DG.fps = fr; fr = 0; t0 = t; } requestAnimationFrame(cnt); }; requestAnimationFrame(cnt);
    let bld = 0, foot = 0, withH = 0, sample = '';
    let bldRaw = 0, pedsOn = 0; const scan = () => { try { const z = map.getZoom();
      const src = z >= 12 ? map.querySourceFeatures('osm', { sourceLayer: 'building' }) : []; foot = src.length; const hs = src.map(f => f.properties.render_height).filter(v => v != null); withH = hs.length; sample = hs.slice(0, 5).join('/');
      const cv = map.getCanvas(), W = cv.clientWidth, H = cv.clientHeight, inV = ll => { const q = map.project(ll); return q.x >= 0 && q.y >= 0 && q.x <= W && q.y <= H; };
      if (z >= 13) { const seen = new Set(); bld = 0; for (const f of src) { const g = f.geometry, c = g.type === 'Polygon' ? g.coordinates[0][0] : g.type === 'MultiPolygon' ? g.coordinates[0][0][0] : null; if (!c) continue; const k = c[0].toFixed(6) + ',' + c[1].toFixed(6); if (seen.has(k)) continue; seen.add(k); if (inV(c)) bld++; } } else bld = 0;
      bldRaw = 0; if (L.ready && L.origin) { const o = L.origin, sc = L.scale, toLL = (x, y) => new maplibregl.MercatorCoordinate(o.x + x * sc, o.y - y * sc, 0).toLngLat(); for (const v of L.veh) { if (v.parked) continue; const [x, y] = at(v.w, v.s, v.off, v.dir); if (inV(toLL(x, y))) bldRaw++; } let pp = 0; for (const q of L.peds) { const [x, y] = at(q.w, q.s, q.off, q.dir); if (inV(toLL(x, y))) pp++; } pedsOn = pp; } } catch (e) { bld = -1; DG.errs.unshift('Scan: ' + e.message); } };
    setInterval(scan, 2000);
    const objs = () => life.M ? Object.values(life.M).reduce((a, m) => a + m.count, 0) : 0;
    const lstat = () => ['bld', 'roof', 'walk', 'road', 'life'].map(id => id + ':' + (map.getLayer(id) ? (map.getLayoutProperty(id, 'visibility') === 'none' ? 'aus' : (id === 'bld' || id === 'roof') && map.getZoom() < 13 ? 'zu weit' : 'an') : 'FEHLT')).join(' ');
    window.GEN.diag = () => { scan(); const c = map.getCenter(); return { build: BUILD, gl: DG.gl, lon: +c.lng.toFixed(5), lat: +c.lat.toFixed(5), zoom: +map.getZoom().toFixed(2), pitch: Math.round(map.getPitch()), bearing: Math.round(map.getBearing()), footprints: foot, withHeight: withH, heightSample: sample, buildingsRendered: bld, vehiclesOnScreen: bldRaw, pedsOnScreen: pedsOn, objects3d: objs(), vehicles: L.ready ? L.veh.filter(v => !v.parked).length : 0, peds: L.peds.length, tilesOk: DG.tiles.ok, tilesErr: DG.tiles.err, lastErr: DG.tiles.last, layers: lstat(), fps: DG.fps, errors: DG.errs, holo: HOLO, weatherPlace: wxPlace, weather: wx && { t: wx.t, code: wx.code } }; };
    const dim = z => z < 3.5 ? 'SPACE' : z < 6 ? 'PLANET' : z < 11 ? 'REGION' : z < 15.5 ? 'CITY' : 'STREET';
    setInterval(() => {
      el.hidden = !diagOn(); if (el.hidden) return;
      const z = map.getZoom(), c = map.getCenter(), mpp = 78271.5 * Math.cos(c.lat * Math.PI / 180) / Math.pow(2, z), h = mpp * (innerHeight / 2) / Math.tan(.3217);
      el.innerHTML = `<b>BUILD ${BUILD}</b> · ${DG.gl}<br>Modus ${dim(z)}${HOLO ? ' · OMEGA' : ''} · ${c.lat.toFixed(4)}°N ${c.lng.toFixed(4)}°E · Zoom ${z.toFixed(1)} · Neigung ${Math.round(map.getPitch())}° · Höhe ${h > 9999 ? Math.round(h / 1000) + ' km' : Math.round(h) + ' m'}<br>Grundrisse geladen ${foot} (mit Höhe ${withH}) · 3D-Gebäude im Bild ${bld} · 3D-Objekte ${objs()}<br>Layer ${lstat()}<br>OSM-Kacheln ok ${DG.tiles.ok} / Fehler ${DG.tiles.err}${DG.tiles.last ? ' (' + DG.tiles.last + ')' : ''}<br>Leben ${L.ready ? L.veh.filter(v => !v.parked).length + ' Fz (' + bldRaw + ' im Bild) · ' + L.peds.length + ' Ps (' + pedsOn + ' im Bild)' : 'nicht geladen (erst ab Zoom 13.5)'} · ${DG.fps} FPS · Wetter ${wx ? (wx.sim ? 'SIM' : 'LIVE') : 'OFFLINE'}${DG.errs.length ? '<br><i>' + DG.errs.map(x => x.replace(/</g, '')).join('<br>') + '</i>' : ''}`;
    }, 1000);
    el.onclick = () => { try { localStorage.setItem('g_diag', '0'); } catch (e) {} el.hidden = true; toast('Diagnose aus. „Diagnose“ sagen holt sie zurück.'); };
    const prev3 = window.AE_LOCAL; window.AE_LOCAL = async t => /^diagnose/.test(t.toLowerCase()) ? (localStorage.setItem('g_diag', '1'), 'Diagnose an.') : prev3(t);
  })();

  /* Start */
  weather(); setInterval(weather, 10 * 60e3); setInterval(status, 30e3);
  if (window.AE) AE.on(() => { checkNight(); weather(); });
})();
