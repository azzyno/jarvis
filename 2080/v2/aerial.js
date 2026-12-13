/* JARVIS · Leichte echte 3D-Luftansicht (iPhone-tauglich)
   Echte Daten: Esri-Satellitenbild, AWS-Höhenmodell (Terrarium), OpenStreetMap-Gebäude mit echter Höhe (OpenFreeMap).
   Tag/Nacht nach echtem Sonnenstand: nachts dunkles Luftbild, beleuchtete Strassen, warm erleuchtete Gebäude.
   Kein WebGL-Schwergewicht wie Cesium – läuft stabil auf dem iPhone und während die grosse 3D-Welt lädt. */
(() => {
  const HOME = [7.4441, 46.9466];
  let map = null, el = null, raf = 0, bearing = -20, last = 0, nightT = null, n = -1, paused = false;

  const lerp = (a, b, t) => a + (b - a) * t;
  function look(nv) {
    if (!map) return;
    const t = Math.min(1, nv / 2);                 // 0 Tag … 1 Nacht
    const L = (id, k, v) => { try { map.getLayer(id) && map.setPaintProperty(id, k, v); } catch (e) {} };
    L('sat', 'raster-brightness-max', lerp(1, .32, t));
    L('sat', 'raster-saturation', lerp(-.05, -.55, t));
    L('sat', 'raster-contrast', lerp(.08, .18, t));
    L('sat', 'raster-hue-rotate', lerp(0, 205, t) % 360);
    L('glow', 'raster-opacity', lerp(0, .55, t));
    L('roads-glow', 'line-opacity', lerp(0, .85, t));
    L('roads-core', 'line-opacity', lerp(0, .95, t));
    L('bld', 'fill-extrusion-color', t > .5 ? '#3a2c1a' : '#d9d2c4');
    L('bld', 'fill-extrusion-opacity', lerp(.55, .9, t));
    L('bld-lit', 'fill-extrusion-opacity', lerp(0, .75, t));
    try { map.setSky({ 'sky-color': t > .5 ? '#071022' : '#7fb2e5', 'horizon-color': t > .5 ? '#1d2a44' : '#dfe9f3', 'fog-color': t > .5 ? '#0b1220' : '#cfdbe6', 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .35, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 12, 0] }); } catch (e) {}
    try { map.setLight({ anchor: 'map', position: [1.4, sunAz(), lerp(60, 20, t)], color: t > .5 ? '#ffd9a0' : '#ffffff', intensity: lerp(.35, .15, t) }); } catch (e) {}
  }
  function sunAz() { const h = new Date().getUTCHours() + 1; return (h / 24 * 360 + 180) % 360; }
  function nightNow() { const alt = window.SUNALT ? SUNALT(HOME[1], HOME[0]) : 20; return window.NIGHTNESS ? NIGHTNESS(alt) : (alt < -6 ? 2 : alt < 0 ? 1 : 0); }
  function tickNight() { const v = nightNow(); if (Math.abs(v - n) > .02) { n = v; look(v); } }

  function spin(now) {
    raf = requestAnimationFrame(spin);
    if (paused || document.hidden || !map) { last = now; return; }
    if (now - last < 50) return;                    // 20 Bilder/s reichen für eine ruhige Kreisfahrt – spart Akku
    const dt = Math.min(.2, (now - (last || now)) / 1000); last = now;
    bearing = (bearing + dt * 2.2) % 360;           // ~2.7 Minuten pro Umrundung
    map.jumpTo({ bearing });
  }

  function start(container, opts = {}) {
    if (map || !window.maplibregl) return map;
    el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;
    const mob = matchMedia('(max-width:700px)').matches;
    try {
      map = new maplibregl.Map({
        container: el, interactive: false, attributionControl: { compact: true }, fadeDuration: 300,
        center: opts.center || HOME, zoom: opts.zoom || (mob ? 14.6 : 15.2), pitch: opts.pitch || 66, bearing, maxPitch: 80,
        pixelRatio: Math.min(devicePixelRatio || 1, window.GFX && GFX.mode === 'PERFORMANCE' ? 1.5 : 2),
        style: {
          version: 8,
          sources: {
            sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar Geographics' },
            nl: { type: 'raster', tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png'], tileSize: 256, maxzoom: 8, attribution: 'NASA Black Marble' },
            dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Mapzen/AWS Terrain' },
            osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap · OpenFreeMap' },
          },
          layers: [
            { id: 'bg', type: 'background', paint: { 'background-color': '#05070c' } },
            { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 300 } },
            { id: 'glow', type: 'raster', source: 'nl', paint: { 'raster-opacity': 0, 'raster-resampling': 'linear' } },
            { id: 'roads-glow', type: 'line', source: 'osm', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]],
              paint: { 'line-color': '#ffb45c', 'line-blur': 6, 'line-opacity': 0, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 2, 16, 14] } },
            { id: 'roads-core', type: 'line', source: 'osm', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]],
              paint: { 'line-color': '#ffe2b0', 'line-opacity': 0, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, .4, 16, 2.2] } },
            { id: 'bld', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 13,
              paint: { 'fill-extrusion-color': '#d9d2c4', 'fill-extrusion-opacity': .55, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-vertical-gradient': true } },
            { id: 'bld-lit', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 14,
              paint: { 'fill-extrusion-color': ['match', ['%', ['round', ['*', ['coalesce', ['get', 'render_height'], 10], 7]], 5], 0, '#ffcf7d', 1, '#ffd994', 2, '#f4b35e', '#2a2016'], 'fill-extrusion-opacity': 0,
                'fill-extrusion-height': ['*', ['coalesce', ['get', 'render_height'], 10], .62], 'fill-extrusion-base': ['*', ['coalesce', ['get', 'render_height'], 10], .2] } },
          ],
        },
      });
    } catch (e) { console.warn('Luftansicht aus:', e && e.message); map = null; return null; }
    let ready = false; const go = () => { if (ready || !map) return; ready = true;
      try { map.setTerrain({ source: 'dem', exaggeration: 1.15 }); } catch (e) {}
      n = -1; tickNight(); el.classList.add('on'); };
    map.on('load', go);
    map.once('sourcedata', e => { if (e.sourceId === 'sat') setTimeout(go, 400); });   // Luftbild reicht – Gebäude dürfen nachladen
    setTimeout(go, 5000);
    map.on('error', () => {});                       // fehlende Kacheln sind kein Absturz
    nightT = setInterval(tickNight, 60000);
    raf = requestAnimationFrame(spin);
    return map;
  }
  function stop() { cancelAnimationFrame(raf); clearInterval(nightT); try { map && map.remove(); } catch (e) {} map = null; el && el.classList.remove('on'); }
  window.AERIAL = { start, stop, pause: v => { paused = !!v; }, get map() { return map; }, quelle: 'Esri-Luftbild · OSM-Gebäude · AWS-Höhenmodell' };
})();
