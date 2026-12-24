/* JARVIS · Neue Ansicht
   Zuerst schwebt nur die Erde und dreht sich. Berühren → alles fliegt animiert herein. */
(() => {
  const API = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href);
  const HOME = [7.4474, 46.948];
  const $ = s => document.querySelector(s);
  const B = document.body;
  const mobile = matchMedia('(max-width:700px)').matches;
  const fmt = (n, d = 0) => n == null || isNaN(n) ? '–' : Number(n).toLocaleString('de-CH', { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = async (p, ms = 12000) => { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms); try { const r = await fetch(p.startsWith('http') ? p : API + p, { signal: ac.signal }); const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status); return d; } finally { clearTimeout(t); } };
  let toastT; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); };

  /* ---------- Begrüssung ---------- */
  const greet = () => { const h = +new Date().toLocaleString('de-CH', { hour: 'numeric', hour12: false, timeZone: 'Europe/Zurich' }); return h < 5 ? 'Noch wach,' : h < 11 ? 'Guten Morgen,' : h < 17 ? 'Guten Tag,' : h < 22 ? 'Guten Abend,' : 'Noch wach,'; };
  $('#hl1').textContent = greet(); { const g = document.getElementById('cg1'); if (g) g.textContent = greet(); }
  const dateLine = () => new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Zurich' }) + ' · ' + new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
  let wxLine = 'Bern';
  const paintLine = () => { $('#hl3').textContent = dateLine() + ' · ' + wxLine; };
  paintLine(); setInterval(paintLine, 30000);

  /* ---------- Erde ---------- */
  const COS = B.classList.contains('cosmos') && !!window.THREE;      // Start im Kosmos: Karte wartet schon fertig bei Bern
  const OPEN = { center: HOME, zoom: mobile ? 0.95 : 1.9, padding: { top: mobile ? 150 : 80, bottom: mobile ? 170 : 140 } };
  const zStage = () => (innerWidth < 500 ? 0.82 : innerWidth < 900 ? 1.1 : 1.45);
  let map; try { if (B.dataset.world) throw new Error('2080: Globus ausgeblendet – kein zweiter Grafikkontext');   /* OMEGA 2080 nutzt die Cesium-Erde; der versteckte Globus würde parallel weiterrendern */
    map = new maplibregl.Map({
    container: 'globe', attributionControl: { compact: true }, center: COS ? HOME : [HOME[0] - 40, 18], zoom: COS ? OPEN.zoom : zStage(), maxZoom: 18, renderWorldCopies: false, fadeDuration: 200,
    interactive: false, pixelRatio: Math.min(devicePixelRatio || 1, mobile ? 2 : 2),
    style: {
      version: 8, projection: { type: 'globe' },
      sources: {
        sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar' },
        lab: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19 },
        nl: { type: 'raster', tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png'], tileSize: 256, maxzoom: 8, attribution: 'NASA Black Marble' },
        pts: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        eq: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        pl: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        home: { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Point', coordinates: HOME } } },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } },
        { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.05, 'raster-contrast': 0.06, 'raster-fade-duration': 250 } },
        { id: 'nl', type: 'raster', source: 'nl', paint: { 'raster-opacity': 0, 'raster-fade-duration': 400, 'raster-resampling': 'linear' } },
        { id: 'lab', type: 'raster', source: 'lab', paint: { 'raster-opacity': 0 } },
        { id: 'eq', type: 'circle', source: 'eq', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'm'], 2.5, 3, 7, 13], 'circle-color': '#c2563f', 'circle-opacity': 0.55, 'circle-stroke-width': 1, 'circle-stroke-color': '#fff', 'circle-stroke-opacity': .8 } },
        { id: 'pl', type: 'circle', source: 'pl', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 1.6, 7, 4], 'circle-color': '#a8864a', 'circle-stroke-width': .8, 'circle-stroke-color': '#fff' } },
        { id: 'pts', type: 'circle', source: 'pts', paint: { 'circle-radius': 7, 'circle-color': '#1c2b4a', 'circle-stroke-width': 2, 'circle-stroke-color': '#fff' } },
        { id: 'home-g', type: 'circle', source: 'home', paint: { 'circle-radius': 14, 'circle-color': '#a8864a', 'circle-opacity': 0 } },
        { id: 'home', type: 'circle', source: 'home', paint: { 'circle-radius': 5, 'circle-color': '#1c2b4a', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#fff', 'circle-opacity': 0, 'circle-stroke-opacity': 0 } },
      ],
      sky: B.classList.contains('dark') ? { 'sky-color': '#000000', 'horizon-color': '#2a3550', 'fog-color': '#05070c', 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .3, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0] } : { 'sky-color': '#ffffff', 'horizon-color': '#f1f4f9', 'fog-color': '#fbfbfd', 'sky-horizon-blend': .5, 'horizon-fog-blend': .8, 'fog-ground-blend': .3, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0] },
    },
  });
  } catch (e) {               // ohne 3D-Grafik läuft trotzdem alles andere
    if (!B.dataset.world) console.warn('Karte', e);
    const noop = () => stub; const stub = new Proxy(function () {}, { get: (_, k) => k === 'getCenter' ? () => ({ lng: HOME[0], lat: HOME[1] }) : k === 'getZoom' ? () => 1 : k === 'getSource' ? () => ({ setData() {} }) : noop, apply: () => stub });
    map = stub;
  }
  window.MAP = map;

  /* ---------- Echtzeit Tag & Nacht (Sonnenstand am gezeigten Ort) ---------- */
  function sunAlt(lat, lon, d = (window.AE ? AE.now() : new Date())) {
    const r = Math.PI / 180, n = d / 864e5 + 2440587.5 - 2451545;
    const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * r;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, eps = (23.439 - 4e-7 * n) * r;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const ha = ((280.46061837 + 360.98564736629 * n) % 360 + lon) * r - ra;
    return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha)) / r;
  }
  // 0 = Tag · 1 = Dämmerung · 2 = Nacht (stufenlos)
  const nightness = a => a >= 8 ? 0 : a >= -2 ? (8 - a) / 10 : a >= -9 ? 1 + (-2 - a) / 7 : 2;
  window.SUNALT = sunAlt; window.NIGHTNESS = nightness;
  function dayNight() {
    try {
      const c = map.getCenter(), z = map.getZoom();
      const k = z < 4.5 ? 0 : nightness(sunAlt(c.lat, c.lng)) * Math.min(1, (z - 4.5) / 1.5);   // ganz weit draussen zeigt die Erde selbst Tag und Nacht
      const nk = Math.max(0, k - 1), dk = Math.min(1, k);
      map.setPaintProperty('sat', 'raster-brightness-max', 1 - 0.18 * dk - 0.62 * nk);
      map.setPaintProperty('sat', 'raster-saturation', -0.05 - 0.25 * dk - 0.4 * nk);
      map.setPaintProperty('sat', 'raster-hue-rotate', 0);
      map.setPaintProperty('nl', 'raster-opacity', 0.6 * nk);
    } catch (e) {}
  }
  map.on('load', dayNight); map.on('moveend', dayNight); setInterval(dayNight, 60000);

  // langsames Drehen (nur im Ruhezustand, 30 Bilder/s – schont den Akku)
  let spin = true, lastT = 0;
  const turn = t => { if (spin && !document.hidden && !B.classList.contains('cosmos')) { if (t - lastT > 33) { const c = map.getCenter(); map.jumpTo({ center: [c.lng + (t - (lastT || t)) * 0.0045, 18] }); lastT = t; } } else lastT = 0; requestAnimationFrame(turn); };
  map.on('load', () => { if (COS) map.jumpTo(OPEN); requestAnimationFrame(turn); });
  // Schatten-Ring passt sich der Grösse der Erde an
  const halo = document.getElementById('halo');
  const fitHalo = () => { const d = Math.round(512 * Math.pow(2, map.getZoom()) / Math.PI); halo.style.width = halo.style.height = d + 'px'; halo.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px'; };
  map.on('zoom', fitHalo); fitHalo();

  /* ---------- Öffnen / Schliessen ---------- */
  let opened = false, loaded = false;
  function open() {
    if (opened) return; opened = true; spin = false;
    if (!loaded) { loaded = true; loadChips(); loadQuakes(); }
    B.classList.remove('stage'); B.classList.add('open');
    map.easeTo({ ...OPEN, duration: 2400, easing: t => 1 - Math.pow(1 - t, 3) });
    ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'dragRotate', 'keyboard'].forEach(h => { try { map[h].enable(); } catch (e) {} });
    try { map.touchZoomRotate.disableRotation(); } catch (e) {}
    let f = 0; const fade = () => { f = Math.min(1, f + .05); map.setPaintProperty('lab', 'raster-opacity', .75 * f); map.setPaintProperty('home', 'circle-opacity', f); map.setPaintProperty('home', 'circle-stroke-opacity', f); if (f < 1) requestAnimationFrame(fade); }; fade();
    pulse();
  }
  function close() {
    if (!opened) return; opened = false; hideSheet();
    B.classList.add('closing'); B.classList.remove('open');
    setTimeout(() => { B.classList.remove('closing'); B.classList.add('stage'); }, 500);
    if (window.COSMOS && B.classList.contains('dark')) { setTimeout(() => map.jumpTo(OPEN), 1300); }
    else { map.easeTo({ center: [map.getCenter().lng, 18], zoom: zStage(), padding: { top: 0, bottom: 0 }, duration: 1800 }); setTimeout(() => { spin = true; }, 1800); }
    map.setPaintProperty('lab', 'raster-opacity', 0);
    ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'dragRotate', 'keyboard'].forEach(h => { try { map[h].disable(); } catch (e) {} });
  }
  let pulseOn = false;
  function pulse() { if (pulseOn) return; pulseOn = true; let t0 = performance.now(); const p = t => { if (!opened) { pulseOn = false; map.setPaintProperty('home-g', 'circle-opacity', 0); return; } const k = ((t - t0) % 2400) / 2400; map.setPaintProperty('home-g', 'circle-radius', 6 + k * 22); map.setPaintProperty('home-g', 'circle-opacity', .45 * (1 - k)); setTimeout(() => requestAnimationFrame(p), 50); }; requestAnimationFrame(p); }
  $('#orbit').addEventListener('click', () => { if (!opened) open(); });
  $('#hint').addEventListener('click', open);
  $('#mark').addEventListener('click', () => { if (B.classList.contains('cosmos')) return; if (window.COSMOS) { hideSheet(); close(); setTimeout(() => COSMOS.exit(), 350); } else opened ? close() : open(); });

  /* ---------- Live-Kacheln ---------- */
  async function loadChips() {
    get('weather?lat=46.948&lon=7.4474&label=Bern').then(w => { const c = w.jetzt || w.current || {}; const t = c.temp ?? c.temperatur ?? c.t; $('#cWx').textContent = t != null ? Math.round(t) + '°' : '–'; wxLine = 'Bern ' + (t != null ? Math.round(t) + '°' : '') + (c.text || c.wetter ? ', ' + (c.text || c.wetter) : ''); paintLine(); window.__wx = w; }).catch(() => {});
    get('flights?lat=46.948&lon=7.4474&nm=40').then(d => { $('#cFl').textContent = fmt(d.total); }).catch(() => {});
    get('quotes?s=^SSMI').then(d => { const q = (d.kurse || d.quotes || d.daten || d)[0] || {}; const e = $('#cMk'); e.textContent = q.pct != null ? (q.pct > 0 ? '+' : '') + fmt(q.pct, 2) + '%' : fmt(q.kurs); e.className = q.pct > 0 ? 'up' : q.pct < 0 ? 'dn' : ''; }).catch(() => {});
  }
  async function loadQuakes() {
    try {
      const d = await get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson');
      const fs = d.features.map(f => ({ type: 'Feature', geometry: f.geometry, properties: { m: f.properties.mag || 0, o: f.properties.place } }));
      map.getSource('eq').setData({ type: 'FeatureCollection', features: fs }); G('eq', fs.map(f => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], s: 3 + f.properties.m * 1.6, c: [1, .38, .25] })));
      $('#cEq').textContent = fmt(fs.filter(f => f.properties.m >= 2.5).length);
      window.__eq = fs;
    } catch (e) {}
  }

  /* ---------- Fenster ---------- */
  const sheet = $('#sheet');
  function showSheet(html) { $('#shB').innerHTML = html; $('#shB').scrollTop = 0; sheet.classList.add('on'); }
  function hideSheet() { sheet.classList.remove('on'); document.querySelectorAll('#dock button').forEach(b => b.classList.remove('on')); const p = $('#shB iframe'); if (p) p.src = 'about:blank'; }
  $('#shX').onclick = hideSheet;
  let sy = null; sheet.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 90 && $('#shB').scrollTop <= 0) hideSheet(); sy = null; }, { passive: true });
  const loading = (k, t) => showSheet(`<div class="k">${k}</div><h2>${t}</h2><p class="src">Lade live …</p>`);
  const flyTo = (lon, lat, z = 6) => { if (window.GLOBE && GLOBE.flyTo(lon, lat, z)) return; map.easeTo({ center: [lon, lat], zoom: z, duration: 1800 }); };
  const G = (name, items) => { try { window.GLOBE && GLOBE.setLayer(name, items); } catch (e) {} };
  const mark = pts => { map.getSource('pts').setData({ type: 'FeatureCollection', features: pts.map(([lo, la]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lo, la] } })) }); G('pts', pts.filter(p => p[0] != null).map(([lon, lat]) => ({ lon, lat, s: 11, c: [.95, .97, 1] }))); };

  async function geo(ort) {
    if (!ort) return { name: 'Bern', lat: HOME[1], lon: HOME[0] };
    const w = await get('weather?q=' + encodeURIComponent(ort)); return Object.assign(w.ort, { wx: w });
  }

  /* Wetter */
  async function showWeather(ort) {
    loading('Wetter · live', esc(ort || 'Bern'));
    const w = ort ? await get('weather?q=' + encodeURIComponent(ort)) : await get('weather?lat=46.948&lon=7.4474&label=Bern');
    const c = w.jetzt || w.current || {}, o = w.ort || {};
    const hrs = (w.stunden || w.hourly || []).slice(0, 14), days = (w.tage || w.daily || []).slice(0, 7);
    const t = v => v != null ? Math.round(v) + '°' : '–';
    showSheet(`<div class="k">Wetter · live</div><h2>${esc(o.name || ort || 'Bern')}</h2>
      <div class="big"><b>${t(c.temp ?? c.temperatur)}</b><div><span>${esc(c.text || c.wetter || '')}</span><small>gefühlt ${t(c.gefuehlt ?? c.feels)} · Wind ${fmt(c.wind)} km/h · Feuchte ${fmt(c.feuchte ?? c.humidity)}%</small></div></div>
      <div class="hrs">${hrs.map(h => `<div>${esc(h.zeit || h.h || '')}<b>${t(h.temp ?? h.t)}</b>${fmt(h.regen_prozent ?? 0)}%</div>`).join('')}</div>
      ${days.map(d => `<div class="row"><span>${esc(d.datum ? new Date(d.datum + 'T12:00').toLocaleDateString('de-CH', { weekday: 'short' }) : '')} <span class="s">${esc(d.text || d.wetter || '')}</span></span><span>${t(d.max)} / ${t(d.min)}</span></div>`).join('')}
      <div class="src">Quelle: ${esc(w.quelle || 'Open-Meteo')}</div>`);
    if (o.lon != null) { flyTo(o.lon, o.lat, 6); mark([[o.lon, o.lat]]); }
    return w;
  }
  /* Weltlage */
  let lageCache = null;
  async function showLage() {
    loading('Weltlage · live', 'Brennpunkte');
    const d = lageCache || (lageCache = await get('news', 25000));
    const hs = (d.hotspots || []).filter(h => !h.watch).slice(0, 6);
    mark(hs.map(h => [h.lon, h.lat]));
    flyTo(30, 30, mobile ? 1.0 : 1.7);
    showSheet(`<div class="k">Weltlage · ${fmt(d.total)} Meldungen</div><h2>Brennpunkte</h2>
      ${hs.map((h, i) => `<div class="row hot" data-i="${i}"><span><b style="font-weight:500">${esc(h.n)}</b><br><span class="s">${esc(h.headline)}</span></span><span class="s">${h.count}</span></div>`).join('')}
      <div class="src">${esc((d.quelle || '').slice(0, 160))}</div>`);
    document.querySelectorAll('#shB .hot').forEach(r => r.onclick = () => { const h = hs[+r.dataset.i]; flyTo(h.lon, h.lat, 4.5); showHot(h); });
    return d;
  }
  function showHot(h) {
    showSheet(`<div class="k">Dossier · ${h.count} Meldungen</div><h2>${esc(h.n)}</h2>
      ${(h.items || []).map(it => `<div class="row"><a href="${esc(it.u)}" target="_blank" rel="noopener">${esc(it.t)}<br><span class="s">${esc(it.s || '')}</span></a></div>`).join('')}`);
  }
  /* Nachrichten-Suche */
  async function showSearch(q) {
    loading('Nachrichten · weltweit', esc(q));
    const d = await get('search?q=' + encodeURIComponent(q), 20000);
    const a = (d.artikel || []).slice(0, 20);
    showSheet(`<div class="k">Nachrichten · ${fmt(d.total)} Treffer</div><h2>${esc(q)}</h2>
      ${a.map(x => `<div class="row"><a href="${esc(x.u || x.url || '')}" target="_blank" rel="noopener">${esc(x.t || x.titel || '')}<br><span class="s">${esc(x.s || x.quelle || '')} ${esc(x.d || x.zeit || '')}</span></a></div>`).join('')}`);
    return d;
  }
  /* Kameras */
  async function showCams(ort) {
    loading('Live-Kameras', esc(ort || 'In der Nähe'));
    const o = ort ? await geo(ort) : (() => { const c = map.getCenter(); return { name: 'Kartenmitte', lat: c.lat, lon: c.lng }; })();
    const d = await get(`webcams?lat=${o.lat}&lon=${o.lon}&r=60`);
    const k = (d.kameras || []).filter(x => x.bild).slice(0, 16);
    flyTo(o.lon, o.lat, 8); mark(k.map(x => [x.lon, x.lat]));
    showSheet(`<div class="k">Live-Kameras · ${fmt(d.total)}</div><h2>${esc(o.name)}</h2>
      ${k.length ? `<div class="cams">${k.map((x, i) => `<button data-i="${i}"><img src="${esc(x.bild)}" loading="lazy" alt=""><span>${esc(x.titel)}</span></button>`).join('')}</div>` : '<p>Keine öffentlichen Kameras gefunden.</p>'}
      <div class="src">Quelle: ${esc(d.quelle || 'Windy Webcams')}</div>`);
    document.querySelectorAll('.cams button').forEach(b => b.onclick = () => { const x = k[+b.dataset.i]; flyTo(x.lon, x.lat, 12);
      showSheet(`<div class="k">Live-Kamera</div><h2>${esc(x.titel)}</h2><div class="s">${esc(x.ort)}</div>${x.live || x.tag || x.player ? `<iframe class="player" src="${esc(x.live || x.tag || x.player)}" allow="autoplay; fullscreen"></iframe>` : `<img class="player" src="${esc(x.bild)}">`}`); });
    return { ort: o.name, anzahl: d.total, kameras: k.map(x => x.titel) };
  }
  /* Flugzeuge */
  let plOn = false, plT = null;
  async function flights(lat, lon, nm = 120) {
    let d;try{d=await get(`flights?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&nm=${nm}`);}catch(e){map.getSource('pl')?.setData({type:'FeatureCollection',features:[]});G('pl',[]);document.getElementById('flightCredit')?.remove();throw e;}
    let credit=document.getElementById('flightCredit');if(!credit){credit=document.createElement('a');credit.id='flightCredit';credit.target='_blank';credit.rel='noopener noreferrer';credit.style.cssText='position:fixed;bottom:155px;left:14px;z-index:50;background:#10151ccc;color:#eee;padding:4px 8px;border-radius:7px;font:11px sans-serif';document.body.append(credit);}credit.href=d.quellenlink==='https://adsb.fi/'?d.quellenlink:'https://adsb.lol/';credit.textContent=d.quelle+' · '+new Date(d.stand).toLocaleTimeString('de-CH',{hour:'2-digit',minute:'2-digit'});
    map.getSource('pl').setData({ type: 'FeatureCollection', features: (d.ac || []).slice(0, mobile ? 400 : 1200).map(a => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lo, a.la] }, properties: { c: a.c } })) });
    G('pl', (d.ac || []).slice(0, mobile ? 400 : 1200).filter(a => a.lo != null).map(a => ({ lon: a.lo, lat: a.la, s: 3.5, c: [1, .85, .45] })));
    return d;
  }
  async function toggleFlights(force) {
    plOn = force ?? !plOn; clearInterval(plT);
    if (!plOn) { document.getElementById('flightCredit')?.remove();map.getSource('pl').setData({ type: 'FeatureCollection', features: [] }); G('pl', []); toast('Flugzeuge ausgeblendet'); return; }
    const c = map.getCenter(); const d = await flights(c.lat, c.lng, 200);
    toast(`${fmt(d.total)} Flugzeuge live in der Umgebung`);
    plT = setInterval(() => { if (plOn && opened&&!document.hidden) { const c = map.getCenter(); flights(c.lat, c.lng, 200).catch(() => {}); } }, 60000);
    return d;
  }
  /* Märkte */
  async function showMarkets(sym) {
    loading('Märkte · live', sym ? esc(sym) : 'Übersicht');
    const d = await get('quotes' + (sym ? '?s=' + encodeURIComponent(sym) : ''));
    const l = d.kurse || d.quotes || d.daten || (Array.isArray(d) ? d : []);
    showSheet(`<div class="k">Märkte · live</div><h2>${sym ? esc(sym) : 'Übersicht'}</h2>
      ${l.map(q => `<div class="row"><span>${esc(q.n || q.s)}<br><span class="s">${esc(q.s)}</span></span><span>${fmt(q.kurs, 2)} ${esc(q.w || '')}<br><span class="${q.pct > 0 ? 'up' : q.pct < 0 ? 'dn' : ''}">${q.pct != null ? (q.pct > 0 ? '+' : '') + fmt(q.pct, 2) + '%' : ''}</span></span></div>`).join('')}
      <div class="src">Quelle: Yahoo Finance · keine Anlageberatung</div>`);
    return l;
  }

  function gfxSheet() {
    const T = { CINEMATIC: 'OMEGA – höchste Qualität, alle Flugzeuge, Satelliten und viel Verkehr. Für starke Rechner.', BALANCED: 'ULTRA – scharf und lebendig, für Laptop und iPad.', PERFORMANCE: 'BALANCED – scharf und stabil, Standard für das iPhone.', BATTERY: 'ECO – spart Akku und Daten, weniger Bewegung.' };
    showSheet(`<div class="k">System</div><h2>Grafikmodus</h2><div id="gfxBox"><p class="s">Automatisch erkannt: <b>${GFX.MODES[GFX.detected()].name}</b>${GFX.manual ? ' · manuell gesetzt: <b>' + GFX.p.name + '</b>' : ''}</p>
      <div class="gm">${Object.keys(GFX.MODES).map(k => `<button data-g="${k}" class="${GFX.mode === k ? 'on' : ''}">${GFX.MODES[k].name}</button>`).join('')}</div>
      <p class="s" id="gfxTx">${T[GFX.mode]}</p><button class="vbtn alt" data-g="AUTO">Automatik</button></div>`);
    document.querySelectorAll('#gfxBox [data-g]').forEach(b => b.onclick = () => { const g = b.dataset.g; g === 'AUTO' ? GFX.auto() : GFX.set(g); toast('Grafik: ' + GFX.p.name + (GFX.manual ? '' : ' (automatisch)')); gfxSheet(); });
  }
  const ACTIONS = {
    lage: showLage, wx: () => showWeather(), cams: () => showCams(), mk: () => showMarkets(),
    flights: () => toggleFlights().then(() => $('[data-a=flights]').classList.toggle('on', plOn)),
    classic: () => { showSheet(`<div class="k">INFINITY OS</div><h2>Mehr</h2>
      <div class="row hot" data-m="vault"><span>Gedächtnis · Tresor<br><span class="s">verschlüsselt, nur für dich</span></span><span>→</span></div>
      <div class="row hot" data-m="con"><span>Verbindungen<br><span class="s">welche Dienste wirklich verbunden sind</span></span><span>→</span></div>
      ${window.MC ? '<div class="row hot" data-m="mc"><span>Missionszentrale<br><span class="s">Agenten, Missionen, Money Engine, Not-Aus</span></span><span>→</span></div>' : ''}
      ${window.GFX ? `<div class="row hot" data-m="gfx"><span>Grafik: ${GFX.p.name}${GFX.manual ? '' : ' (automatisch)'}<br><span class="s">Cinematic · Balanced · Performance</span></span><span>→</span></div>` : ''}
      <div class="row hot" data-m="3d"><span>3D-Städte<br><span class="s">fotorealistisch wie Google Earth – jeder Ort der Welt</span></span><span>→</span></div>
      <div class="row hot" data-m="z:kurdistan"><span>Kurdistan<br><span class="s">Başûr, Bakur, Rojava, Rojhilat, Diaspora – Quellen im Vergleich</span></span><span>→</span></div>
      <div class="row hot" data-m="z:finanzen"><span>Finanzen<br><span class="s">Fixkosten, Rechnungen, Szenarien, Kontoauszug</span></span><span>→</span></div>
      <div class="row hot" data-m="z:fahrzeuge"><span>Fahrzeuge<br><span class="s">Audi S3 · BMW M235i – Service, Reifen, Kosten</span></span><span>→</span></div>
      <div class="row hot" data-m="z:onlyhair"><span>Onlyhair<br><span class="s">4 Standorte, Preise, Umsätze, Inserate</span></span><span>→</span></div>
      <div class="row hot" data-m="con"><span>„Hey Siri, JARVIS“<br><span class="s">ohne Knacken, ohne Kopfhörer – einrichten</span></span><span>→</span></div>
      <div class="row hot" data-m="phones"><span>Kopfhörer-Modus: ${window.VOICE && VOICE.phones ? 'AN' : 'AUS'}<br><span class="s">Mit AirPods: Mikrofon bleibt offen – kein Knacken mehr</span></span><span>⇄</span></div>
      <div class="row hot" data-m="briefing"><span>Briefing<br><span class="s">morgens & abends, auch als Mitteilung</span></span><span>→</span></div>
      <div class="row hot" data-m="act"><span>Aktivität<br><span class="s">was die Agenten gerade getan haben</span></span><span>→</span></div>
      <div class="row hot" data-m="classic"><span>Klassische Ansicht<br><span class="s">Satelliten, Finanzen, Atrium, Sichtmodi</span></span><span>→</span></div>
      <div class="row hot" data-m="setup"><span>Einrichtung<br><span class="s">Gedächtnis Schritt für Schritt einrichten</span></span><span>→</span></div>`);
      document.querySelectorAll('#shB [data-m]').forEach(r => r.onclick = () => { const m = r.dataset.m; if (m === 'phones') { VOICE.setPhones(!VOICE.phones); toast(VOICE.phones ? 'Kopfhörer-Modus an – bitte AirPods verwenden.' : 'Kopfhörer-Modus aus.'); hideSheet(); } else if (m.startsWith('z:')) { hideSheet(); HUB.open(m.slice(2)); } else if (m === 'classic') location.href = 'classic.html'; else if (m === 'setup') location.href = 'setup.html';
        else if (m === 'mc') { hideSheet(); MC.open(); }
        else if (m === 'gfx') { gfxSheet(); }
        else if (m === '3d') { hideSheet(); const c = map.getCenter(), z = map.getZoom(); window.CITY3D && CITY3D.open(B.classList.contains('mapmode') && z > 9 ? { lon: c.lng, lat: c.lat } : { ort: 'Bern' }); }
        else if (m === 'act') { const L = window.ACT || []; showSheet(`<div class="k">Agenten</div><h2>Aktivität</h2><button class="vbtn alt" id="stopAll" style="margin:6px 0 10px">■ Alles sofort stoppen</button>${L.length ? L.map(x => `<div class="row"><span><b style="font-weight:500">${esc(x.agent)}</b> · ${esc(x.was)}<br><span class="s">${x.t.toLocaleTimeString('de-CH')}</span></span><span class="${x.ok ? 'up' : 'dn'}">${x.ok ? '✓' : '✗'}</span></div>`).join('') : '<p class="s">Noch nichts – frag JARVIS etwas.</p>'}`); $('#stopAll').onclick = () => { window.VOICE && VOICE.stop(); toast('Gestoppt.'); }; }
        else if (m === 'briefing') { hideSheet(); VAULT.open(); setTimeout(() => document.querySelector('.vtabs [data-t=brief]').click(), 50); } else { hideSheet(); VAULT.open(); if (m === 'con') setTimeout(() => document.querySelector('.vtabs [data-t=con]').click(), 50); } }); },
  };
  document.querySelectorAll('#dock button').forEach(b => b.onclick = () => {
    const a = b.dataset.a; if (a !== 'flights') { document.querySelectorAll('#dock button').forEach(x => x !== b && a !== 'flights' && x.dataset.a !== 'flights' && x.classList.remove('on')); b.classList.add('on'); }
    Promise.resolve(ACTIONS[a]()).catch(e => { showSheet(`<h2>Nicht erreichbar</h2><p class="s">${esc(e.message)}</p>`); });
  });
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => ({ wx: () => showWeather(), fl: () => toggleFlights(true), eq: () => { flyTo(150, 10, 1.0); toast((window.__eq || []).length + ' Erdbeben (M2.5+) in 48 h · USGS'); }, mk: () => showMarkets() })[c.dataset.k]());

  /* ---------- Werkzeuge für die Stimme ---------- */
  const J = s => JSON.stringify(s).slice(0, 5000);
  // Übergabe Erde ↔ Karte (gleiche Stelle, gleiche Grösse)
  function syncMap(lon, lat, z) { map.jumpTo({ center: [lon, lat], zoom: z, bearing: 0, pitch: 0, padding: OPEN.padding }); }
  let backT = null;
  map.on('zoomend', () => { if (window.GLOBE && GLOBE.on && GLOBE.map && map.getZoom() < GLOBE.BACK_Z) { clearTimeout(backT); backT = setTimeout(() => { const c = map.getCenter(); GLOBE.fromMap(c.lng, c.lat, map.getZoom()); }, 120); } });
  { const b = document.getElementById('b3d'); if (b) b.onclick = () => { const c = map.getCenter(); window.CITY3D && CITY3D.open({ lon: c.lng, lat: c.lat, range: Math.max(400, Math.min(6000, 2 ** (17.5 - map.getZoom()) * 400)) }).catch(() => {}); }; }
  window.APP = { toast, gfx: () => gfxSheet(),
    syncMap,
    open, close, toast, showSheet,
    tools: {
      jarvis_weather: async ({ ort } = {}) => { open(); const w = await showWeather(ort); return J({ ort: w.ort, jetzt: w.jetzt || w.current, tage: (w.tage || w.daily || []).slice(0, 4), quelle: w.quelle }); },
      jarvis_world_briefing: async () => { open(); const d = await showLage(); return J({ stand: d.stand, meldungen: d.total, brennpunkte: (d.hotspots || []).filter(h => !h.watch).slice(0, 6).map(h => ({ land: h.n, meldungen: h.count, schlagzeile: h.headline })) }); },
      jarvis_news_search: async ({ thema }) => { open(); const d = await showSearch(thema); return J({ thema, treffer: d.total, artikel: (d.artikel || []).slice(0, 8).map(a => ({ titel: a.t, quelle: a.s })) }); },
      jarvis_cameras: async ({ ort } = {}) => { open(); return J(await showCams(ort || 'Bern')); },
      jarvis_flights: async ({ ort } = {}) => { open(); const o = await geo(ort); flyTo(o.lon, o.lat, 6.5); const d = await flights(o.lat, o.lon, 60); plOn = true; $('[data-a=flights]').classList.add('on'); const ac = d.ac || []; return J({ ort: o.name, anzahl: d.total, beispiele: ac.filter(a => a.c).slice(0, 8).map(a => ({ flug: a.c, typ: a.t, hoehe_ft: a.al, kmh: a.gs ? Math.round(a.gs * 1.852) : null })), notfall: ac.filter(a => a.em).map(a => a.c + ' ' + a.em), quelle: d.quelle }); },
      jarvis_market_lookup: async ({ query }) => { open(); const l = await showMarkets(query); return J(l); },
      jarvis_route: async ({ ziel, start }) => { open(); const d = await get('route?to=' + encodeURIComponent(ziel) + (start ? '&from=' + encodeURIComponent(start) : '')); return J(d); },
      jarvis_planet: async ({ planet }) => JSON.stringify(window.COSMOS_FACTS ? COSMOS_FACTS(planet) : 'nicht verfügbar'),
      jarvis_satellites: async () => J(await get('sats')),
      jarvis_show_module: async ({ module }) => { if (module === 'core') { open(); return 'Erde geöffnet.'; } setTimeout(() => location.href = 'classic.html', 2500); return 'Ich öffne die klassische Ansicht mit allen Bereichen.'; },
      jarvis_vision: async () => 'Sichtmodi gibt es in der klassischen Ansicht (Menü „Mehr“).',
      jarvis_get_portfolio: async () => 'Das Konto ist in der klassischen Ansicht unter Finanzen verbunden.',
    },
    map: () => map,
    geo,
    facts: () => `Bern: ${wxLine}. Erdbeben 48h: ${(window.__eq || []).length}.`,
  };
})();
