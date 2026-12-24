/* JARVIS · 3D-Städte
   Fotorealistische Google-3D-Kacheln über Cesium ion (Gratis-Community-Konto des Boss).
   Der Token liegt nur in Vercel (CESIUM_TOKEN) und ist bei Cesium auf azzyno.github.io beschränkt.
   Tag & Nacht laufen in Echtzeit nach dem echten Sonnenstand am gezeigten Ort.
   Ehrlich: Die 3D-Aufnahmen sind bei Tag fotografiert. Nachts wird das Bild abgedunkelt und die echten Strassen
   (OpenStreetMap) leuchten warm. Beleuchtete Fenster gibt es als Daten nicht – die werden darum nicht erfunden. */
(() => {
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const GOOGLE_ALLOWED = location.hostname === 'azzyno.github.io'; // existing ion referrer allowlist; never reuse production token on preview
  const CH = 'https://3d.geo.admin.ch/ch.swisstopo.';
  let source = '', swissTerrain = null, swissImagery = null, worldImagery = null;
  const inSwiss = (lon,lat) => lon >= 5.8 && lon <= 10.6 && lat >= 45.7 && lat <= 47.95;
  const VER = '1.124';
  const BASE = `https://cesium.com/downloads/cesiumjs/releases/${VER}/Build/Cesium/`;
  const mobile = matchMedia('(max-width:700px)').matches;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const el = document.createElement('section');
  el.id = 'city3d';
  el.innerHTML = `<div id="c3v"></div>
    <div id="c3fallback" hidden></div>
    <div class="c3top">
      <div class="c3t"><small id="c3live">3D · VERBINDE</small><b id="c3n">–</b></div>
      <button id="c3x" aria-label="Schliessen">✕</button>
    </div>
    <div id="c3msg"></div>
    <div class="c3bot">
      <div class="c3bar">
        <button id="c3orb" title="Langsam umkreisen">⟳ Umkreisen</button><button id="c3top" title="Von oben">⊙ Von oben</button>
      </div>
      <form id="c3f"><input id="c3q" placeholder="Ort, Adresse, Gebäude …" autocomplete="off" enterkeyhint="go"><button aria-label="Fliegen">→</button></form>
    </div>`;
  document.body.appendChild(el);

  let routeEntities = [];
  function clearRoute() { if (viewer) routeEntities.forEach(e => viewer.entities.remove(e)); routeEntities=[]; }
  let viewer = null, tileset = null, grade = null, booting = null, night = 0, orbit = null, here = null, lights = null, lightsKey = '', liveT = null;
  const msg = (t, keep) => { const m = $('#c3msg'); m.innerHTML = t || ''; m.classList.toggle('on', !!t); if (t && !keep) setTimeout(() => m.classList.remove('on'), 4200); };

  const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); const t = setTimeout(() => { s.remove(); no(new Error('Cesium Ladezeit überschritten')); }, 18000); s.src = src; s.onload = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); s.remove(); no(new Error('Cesium konnte nicht geladen werden')); }; document.head.appendChild(s); });
  const deadline = (promise,ms=9000) => { let t; return Promise.race([promise,new Promise((_,reject)=>{t=setTimeout(()=>reject(new Error('Datenquelle nicht erreichbar')),ms)})]).finally(()=>clearTimeout(t)); };
  const loadCss = href => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };

  async function token() {
    const r = await fetch(API + 'os?a=cesium', {cache:'no-store'}); const d = await r.json().catch(() => ({}));
    if (!d.token) throw Object.assign(new Error('VERBINDUNG ERFORDERLICH · In Vercel fehlt noch CESIUM_TOKEN.'), { setup: true });
    return d.token;
  }

  // u_n: 0 Tag · 1 Dämmerung · 2 Nacht. Strassenlicht hat eine eigene Signalfarbe und wird hier zum Leuchten gebracht.
  /* Nacht wie ein echtes Nachtfoto: Struktur bleibt sichtbar, Schatten kühl, Licht warm mit Glühen */
  const GRADE = `
    uniform sampler2D colorTexture; uniform float u_n; in vec2 v_textureCoordinates;
    float lampAt(vec2 uv) { vec3 c = texture(colorTexture, uv).rgb; return step(.85, c.r) * step(c.b, .15) * step(.45, c.g) * step(c.g, .7); }
    void main() {
      vec4 c = texture(colorTexture, v_textureCoordinates); vec3 col = c.rgb;
      float l = dot(col, vec3(.299, .587, .114));
      vec3 dusk = mix(col, col * vec3(1.14, .86, .70), .55) * .86;
      vec3 grey = mix(vec3(l), col, .45);
      vec3 nite = grey * vec3(.34, .36, .44) + vec3(.012, .014, .024);
      vec3 o = u_n < 1. ? mix(col, dusk, u_n) : mix(dusk, nite, clamp(u_n - 1., 0., 1.));
      float lamp = lampAt(v_textureCoordinates), glow = 0.;
      vec2 px = 1. / czm_viewport.zw;
      for (int i = 1; i <= 3; i++) { float r = float(i) * 3.; glow += lampAt(v_textureCoordinates + vec2(r, 0.) * px) + lampAt(v_textureCoordinates - vec2(r, 0.) * px) + lampAt(v_textureCoordinates + vec2(0., r) * px) + lampAt(v_textureCoordinates - vec2(0., r) * px); }
      float k = clamp(u_n - .9, 0., 1.);
      o += vec3(1., .62, .28) * glow * .07 * k;
      o = mix(o, vec3(1., .86, .62) * 1.25, lamp * k);
      out_FragColor = vec4(o, c.a);
    }`;
  /* Echtes Wetter über der Stadt (Open-Meteo, live): Nebel mit Tiefe nach gemessener Sichtweite, Bewölkung, Regen, Schnee.
     Die Messwerte sind live; die Darstellung von Regen/Schnee ist eine Simulation darauf. */
  const WX = `
    uniform sampler2D colorTexture; uniform sampler2D depthTexture;
    uniform float u_fog, u_vis, u_over, u_rain, u_snow, u_cover, u_t, u_n, u_wind, u_k; in vec2 v_textureCoordinates;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec4 c = texture(colorTexture, v_textureCoordinates); vec3 col = c.rgb;
      float depth = czm_readDepth(depthTexture, v_textureCoordinates);
      vec4 ec = czm_windowToEyeCoordinates(gl_FragCoord.xy, depth);
      float dist = depth >= 1. ? 2e5 : length(ec.xyz / ec.w);
      float l = dot(col, vec3(.299, .587, .114));
      float nt = clamp(u_n / 2., 0., 1.);
      /* Schneedecke (Messung: Schneehöhe > 0) – helle Flächen am Boden weiss, Dunkles bleibt */
      float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
      float ground = step(depth, .9999) * smoothstep(.06, .22, l) * (1. - smoothstep(.25, .5, sat));
      vec3 snowc = mix(vec3(.93, .95, .98), vec3(.16, .17, .22), nt) * (.75 + l * .5);
      col = mix(col, snowc, u_cover * ground * .7 * min(1., u_k * 1.5));
      /* Bewölkt: weiches, flaches Licht */
      col = mix(col, mix(vec3(l), col, .55) * .9 + .02, u_over * .55 * u_k);
      /* Nebel/Dunst nach Sichtweite (m) – mit Tiefe, Lichter glühen im Nebel */
      float f = clamp(1. - exp(-dist / max(u_vis, 260.) * 2.3), 0., 1.) * min(u_fog, .8) * u_k;   // Nebel; Stärke im Bild einstellbar (echt / dezent / aus)
      vec3 fogc = mix(vec3(.80, .82, .84), vec3(.10, .10, .12), nt) + col * nt * .35;
      col = mix(col, fogc, f);
      /* Regen und Schnee vor der Kamera */
      vec2 uv = v_textureCoordinates * vec2(czm_viewport.z / czm_viewport.w, 1.);
      float r = 0., sn = 0.;
      for (int i = 1; i <= 3; i++) {
        float s = float(i);
        vec2 p = uv * vec2(70. * s, 5. * s); p.y += u_t * (3.5 + s * 1.7); p.x += p.y * (.08 + u_wind * .04);
        vec2 id = floor(p), g = fract(p);
        r += step(.92, h(id)) * smoothstep(.07, 0., abs(g.x - .5)) * smoothstep(1., .1, g.y) / s;
        vec2 q = uv * 7. * s; q.y += u_t * .22 * s; q.x += sin(u_t * .6 + q.y * 1.7) * .25 + u_t * u_wind * .05;
        vec2 qi = floor(q), qg = fract(q) - .5, o = vec2(h(qi + 3.1), h(qi + 7.7)) - .5;
        sn += step(.45, h(qi)) * smoothstep(.09 / s + .02, 0., length(qg - o * .7)) * (1.2 - s * .25);
      }
      col += r * u_rain * u_k * mix(vec3(.55, .6, .65), vec3(.35, .3, .25), nt) * .5;
      col = mix(col, mix(vec3(.95), vec3(.6, .58, .55), nt), clamp(sn * u_snow, 0., 1.) * .85 * u_k);
      out_FragColor = vec4(col, c.a);
    }`;
  let wx = null, wxStage = null, wxKey = '', wxAt = 0;
  async function weather() {
    if (!here || !viewer) return;
    if (window.AE && AE.wx) { wx = AE.wx; wxKey = ''; viewer.scene.fog.density = 2e-4 + (wx.fog > .5 ? 4e-4 : 0) * AE.wxLook; viewer.requestRenderMode = !(wx.rain || wx.snow); viewer.scene.requestRender(); return; }
    if (wx && wx.sim) { wx = null; wxKey = ''; }
    const key = here.lat.toFixed(2) + ',' + here.lon.toFixed(2);
    if (key === wxKey && Date.now() - wxAt < 9 * 60000) return; wxKey = key; wxAt = Date.now();
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${here.lat.toFixed(3)}&longitude=${here.lon.toFixed(3)}&current=weather_code,cloud_cover,visibility,precipitation,rain,showers,snowfall,snow_depth,is_day,temperature_2m,wind_speed_10m&timezone=auto`;
      const d = (await (await fetch(u, { signal: AbortSignal.timeout(10000) })).json()).current;
      const code = d.weather_code, vis = d.visibility ?? 30000;
      const fog = code === 45 || code === 48 || vis < 1500;
      const snowing = (code >= 71 && code <= 77) || code === 85 || code === 86 || d.snowfall > 0;
      const raining = !snowing && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || d.rain > 0 || d.showers > 0);
      const word = fog ? 'Nebel' : snowing ? 'Schneefall' : code >= 95 ? 'Gewitter' : raining ? (code <= 57 ? 'Nieselregen' : 'Regen') : d.cloud_cover > 85 ? 'Bedeckt' : d.cloud_cover > 40 ? 'Bewölkt' : 'Klar';
      wx = { code, word, temp: d.temperature_2m, vis, cloud: d.cloud_cover, snowDepth: d.snow_depth || 0, at: d.time,
        fog: fog ? Math.min(1, .55 + (1500 - Math.min(vis, 1500)) / 1500 * .45) : Math.max(0, Math.min(.5, (20000 - vis) / 40000)),
        visM: fog ? Math.max(60, vis) : Math.max(4000, vis),
        over: Math.max(0, (d.cloud_cover - 50) / 50),
        rain: raining ? Math.min(1, .45 + (d.rain + d.showers + d.precipitation) / 4) : 0,
        snow: snowing ? Math.min(1, .5 + d.snowfall / 2) : 0,
        cover: d.snow_depth > 0.01 ? Math.min(1, .5 + d.snow_depth * 4) : 0,
        wind: Math.min(1, (d.wind_speed_10m || 0) / 40),
        label: `${word}${fog || vis < 5000 ? ' · Sicht ' + (vis < 1000 ? Math.round(vis) + ' m' : (vis / 1000).toFixed(1) + ' km') : ''} · ${Math.round(d.temperature_2m)}°` };
      viewer.scene.fog.density = 2e-4 + (fog ? 4e-4 : wx.over * 1e-4) * (window.AE ? AE.wxLook : .4);
      viewer.requestRenderMode = !(wx.rain || wx.snow);   // Niederschlag braucht laufende Bilder
      viewer.scene.requestRender();
    } catch (e) { wxKey = ''; }
  }
  const LAMP = [1, .56, .04];

  async function boot() {
    if (booting) return booting;
    if (viewer) return viewer;
    booting = (async () => {
      msg('Lade 3D-Welt …', true);
      window.CESIUM_BASE_URL = BASE;
      if (!window.Cesium) { loadCss(BASE + 'Widgets/widgets.css'); await loadScript(BASE + 'Cesium.js'); }
      const C = window.Cesium;
      let google = null;
      /* Zuerst den Viewer: Cesium braucht den WebGL-Kontext, bevor ein 3D-Tileset gebaut werden kann */
      try { viewer = new C.Viewer('c3v', {
        showRenderLoopErrors: false, globe: GOOGLE_ALLOWED ? false : new C.Globe(C.Ellipsoid.WGS84), baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
        navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
        requestRenderMode: true, maximumRenderTimeChange: Infinity, msaaSamples: window.GFX ? GFX.p.msaa : (mobile ? 1 : 4),
      }); } catch (e) { viewer = null; throw new Error('WebGL nicht verfügbar'); }
      if (GOOGLE_ALLOWED) try { C.Ion.defaultAccessToken = await token(); google = await C.createGooglePhotorealistic3DTileset(undefined,{maximumScreenSpaceError:window.GFX?GFX.p.sse:(mobile?12:8),cacheBytes:(window.GFX?Math.min(GFX.p.cache,GFX.mobile?96:4096):(mobile?128:512))*1024*1024}); } catch(e) { window.JV_DIAG = (window.JV_DIAG||[]).concat('google3d: ' + (e && (e.message || e.statusCode || e)) + ' | ' + String(e && e.stack || '').slice(0,600) ); console.warn('Google 3D unavailable; using public map data', e); if(/[?&]diag=1/.test(location.search)){const d=document.createElement('pre');d.id='jvDiag';d.style.cssText='position:fixed;top:60px;left:8px;right:8px;z-index:999;color:#fc8;background:#000c;font:11px monospace;white-space:pre-wrap';d.textContent=window.JV_DIAG.join('\n');document.body.appendChild(d);} }
      if (GOOGLE_ALLOWED && !google) viewer.scene.globe = new C.Globe(C.Ellipsoid.WGS84);   // Rückfall: Globus für swisstopo/Luftbild
      source = google ? 'Google 3D' : 'swisstopo';
      const dpr = devicePixelRatio || 1;
      viewer.useBrowserRecommendedResolution = false;          // volle Retina-Schärfe …
      viewer.resolutionScale = Math.min(dpr, window.GFX ? GFX.p.dpr : (mobile ? 1.5 : 2)) / dpr;   // … aber nicht mehr, als das iPhone flüssig schafft
      const sc = viewer.scene;
      sc.skyAtmosphere.show = true; sc.fog.enabled = true; sc.backgroundColor = C.Color.fromCssColorString('#05070c');
      sc.screenSpaceCameraController.enableCollisionDetection = true;
      if (google) { tileset = google; sc.primitives.add(tileset); }
      else {
        worldImagery = viewer.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',maximumLevel:18,credit:'Esri, Maxar, Earthstar Geographics'}));
        swissImagery = viewer.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({url:'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg',maximumLevel:19,rectangle:C.Rectangle.fromDegrees(5.8,45.7,10.6,47.95),credit:'© swisstopo'}));
        try { swissTerrain = await deadline(C.CesiumTerrainProvider.fromUrl(CH+'terrain.3d/v1/')); viewer.terrainProvider = swissTerrain; } catch(e) { console.warn('Swiss terrain unavailable'); }
        try { tileset = await deadline(C.Cesium3DTileset.fromUrl(CH+'swissbuildings3d.3d/v1/tileset.json',{maximumScreenSpaceError:window.GFX?GFX.p.sseSwiss:(mobile?18:10),cacheBytes:(window.GFX?Math.min(GFX.p.cache,GFX.mobile?80:4096):(mobile?96:384))*1024*1024,credit:'© swisstopo'})); sc.primitives.add(tileset); } catch(e) { source = 'Satellitenkarte'; console.warn('Swiss buildings unavailable'); }
      }
      if(tileset) tileset.tileFailed.addEventListener(() => msg('Einige 3D-Kacheln fehlen – Karte bleibt verfügbar.'));
      if(window.GFX){ GFX.apply(viewer, tileset, !!google); GFX.on(()=>GFX.apply(viewer, tileset, source==='Google 3D')); }
      $('#c3live').textContent = source;
      grade = sc.postProcessStages.add(new C.PostProcessStage({ fragmentShader: GRADE, uniforms: { u_n: () => night } }));
      const W = k => () => (wx ? wx[k] : 0);
      wxStage = sc.postProcessStages.add(new C.PostProcessStage({ fragmentShader: WX, uniforms: {
        u_fog: W('fog'), u_vis: () => (wx ? wx.visM : 30000), u_over: W('over'), u_rain: W('rain'), u_snow: W('snow'), u_cover: W('cover'), u_wind: W('wind'), u_k: () => (window.AE ? AE.wxLook : .4),
        u_t: () => performance.now() / 1000, u_n: () => night } }));
    viewer.clock.currentTime = C.JulianDate.fromDate(window.AE ? AE.now() : new Date()); viewer.clock.shouldAnimate = true; viewer.clock.multiplier = 1;   // echte Uhrzeit: Sonne, Mond, Sterne
      try { sc.atmosphere.dynamicLighting = C.DynamicAtmosphereLightingType.SUNLIGHT; } catch (e) {}
      sc.sun.show = true; sc.moon.show = true;
      ['mousedown', 'touchstart', 'wheel'].forEach(e => viewer.canvas.addEventListener(e, () => stopOrbit(), { passive: true }));
      msg('');
      return viewer;
    })();
    try { return await booting; } catch (e) { if(viewer && !viewer.isDestroyed()) viewer.destroy(); viewer = null; tileset = null; source = ''; swissTerrain = swissImagery = worldImagery = null; throw e; } finally { booting = null; }
  }

  async function elevation(lat, lon) {
    try { const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`); const d = await r.json(); return (d.elevation && d.elevation[0]) || 0; } catch (e) { return 0; }
  }
  async function find(ort) {
    const C = window.Cesium;
    if(GOOGLE_ALLOWED && source === 'Google 3D') try { const g = new C.IonGeocoderService({ scene: viewer.scene }); const r = await g.geocode(ort); if (r && r.length) { const d = r[0].destination; const cg = d instanceof C.Rectangle ? C.Rectangle.center(d) : C.Cartographic.fromCartesian(d); return { name: r[0].displayName.split(',').slice(0, 2).join(','), lon: C.Math.toDegrees(cg.longitude), lat: C.Math.toDegrees(cg.latitude) }; } } catch (e) {}
    if (/^(bundeshaus\s+)?bern$/i.test(ort.trim())) return {name:'Bern',lon:7.444,lat:46.947};
    try { const r=await fetch('https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&searchText='+encodeURIComponent(ort)); const d=await r.json(); const a=d.results?.[0]?.attrs; if(Number.isFinite(a?.lon)&&Number.isFinite(a?.lat)) return {name:String(a.label||ort).replace(/<[^>]*>/g,''),lon:a.lon,lat:a.lat}; } catch(e){}
    try { const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name='+encodeURIComponent(ort)); const d=await r.json(); const a=d.results?.[0]; if(Number.isFinite(a?.longitude)&&Number.isFinite(a?.latitude))return {name:a.name,lon:a.longitude,lat:a.latitude}; } catch(e){}
    throw new Error('Ort nicht gefunden');
  }

  async function fly({ lon, lat, name, range = 900, pitch = -32, heading = 20, dur = 3.2 }) {
    const C = window.Cesium;
    if(source !== 'Google 3D') { const ch=inSwiss(lon,lat); if(tileset)tileset.show=ch; if(swissImagery)swissImagery.show=ch; if(swissTerrain) viewer.terrainProvider=ch?swissTerrain:new C.EllipsoidTerrainProvider(); }
    const h = await elevation(lat, lon);
    here = { lon, lat, h, range, pitch, heading };
    $('#c3n').textContent = name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
    const center = C.Cartesian3.fromDegrees(lon, lat, h + 30);
    stopOrbit();
    viewer.camera.flyToBoundingSphere(new C.BoundingSphere(center, 60), { offset: new C.HeadingPitchRange(C.Math.toRadians(heading), C.Math.toRadians(pitch), range), duration: dur });
    viewer.scene.requestRender();
    if (window.TRAFFIC) setTimeout(() => TRAFFIC.start(viewer, lon, lat), dur * 1000 + 800);
  }

  function stopOrbit() { if (orbit) { cancelAnimationFrame(orbit); orbit = null; $('#c3orb').classList.remove('on'); try { viewer.camera.lookAtTransform(window.Cesium.Matrix4.IDENTITY); } catch (e) {} } }
  function startOrbit() {
    if (!here) return; const C = window.Cesium;
    const center = C.Cartesian3.fromDegrees(here.lon, here.lat, here.h + 30);
    let hd = viewer.camera.heading; const pt = Math.min(viewer.camera.pitch, C.Math.toRadians(-18));
    const rg = Math.max(250, Math.min(C.Cartesian3.distance(viewer.camera.positionWC, center), 4000));
    $('#c3orb').classList.add('on');
    const step = () => { hd += 0.0016; viewer.camera.lookAt(center, new C.HeadingPitchRange(hd, pt, rg)); viewer.scene.requestRender(); orbit = requestAnimationFrame(step); };
    orbit = requestAnimationFrame(step);
  }

  /* Echtzeit Tag & Nacht nach Sonnenstand */
  function live() {
    if (!viewer || !here) return;
    const C = window.Cesium;
    const alt = window.SUNALT ? SUNALT(here.lat, here.lon) : 30;
    night = window.NIGHTNESS ? NIGHTNESS(alt) : 0;
    const sa = viewer.scene.skyAtmosphere; sa.brightnessShift = -0.9 * Math.min(1, night * .6); sa.saturationShift = -0.2 * Math.min(1, night);
    viewer.scene.skyBox.show = night > 1.2;
    weather();
    const NOW = window.AE ? AE.now() : new Date();
    viewer.clock.currentTime = C.JulianDate.fromDate(NOW);
    const word = night < .15 ? 'Tag' : night < 1 ? (alt > 0 ? (NOW.getHours() < 12 ? 'Morgenlicht' : 'Abendlicht') : 'Dämmerung') : night < 1.6 ? 'Blaue Stunde' : 'Nacht';
    const label=source==='Google 3D'?'Google 3D':tileset&&inSwiss(here.lon,here.lat)?'3D · swisstopo':'Satellitenkarte';
    $('#c3live').textContent = `${label} · ${word}${wx ? ' · ' + wx.label : ''} · ${NOW.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}${window.AE && AE.mode === 'explore' ? ' · TIME EXPLORER' : ''}`;
    if(source==='Google 3D' && night > 1) streetLights(); if (lights) lights.show = night > 1;
    viewer.scene.requestRender();
  }
  async function streetLights() {
    const key = here.lat.toFixed(3) + ',' + here.lon.toFixed(3); if (key === lightsKey) return; lightsKey = key;
    const C = window.Cesium, r = mobile ? 1100 : 1600;
    const q = `[out:json][timeout:25];way(around:${r},${here.lat},${here.lon})[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service)$"];out geom;`;
    try {
      let d = null;
      for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems', 'https://maps.mail.ru/osm/tools/overpass']) {
        try { const r = await fetch(host + '/api/interpreter?data=' + encodeURIComponent(q), { signal: AbortSignal.timeout(14000) }); if (r.ok) { d = await r.json(); break; } } catch (e) {}
      }
      if (!d) throw new Error('Overpass');
      const W = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3.5, living_street: 3, pedestrian: 3, service: 2.5 };
      const col = C.ColorGeometryInstanceAttribute.fromColor(new C.Color(LAMP[0], LAMP[1], LAMP[2], 1));
      const inst = (d.elements || []).filter(w => w.geometry && w.geometry.length > 1).map(w => new C.GeometryInstance({
        geometry: new C.GroundPolylineGeometry({ positions: C.Cartesian3.fromDegreesArray(w.geometry.flatMap(p => [p.lon, p.lat])), width: W[w.tags.highway] || 3 }),
        attributes: { color: col } }));
      if (lights) { viewer.scene.groundPrimitives.remove(lights); lights = null; }
      if (!inst.length) return;
      lights = viewer.scene.groundPrimitives.add(new C.GroundPolylinePrimitive({ geometryInstances: inst, appearance: new C.PolylineColorAppearance(), classificationType: C.ClassificationType.CESIUM_3D_TILE, asynchronous: true }));
      lights.show = night > 1; viewer.scene.requestRender();
    } catch (e) { lightsKey = ''; }
  }

  // Real aerial map, independent of WebGL, Cesium and ion. Images are geographic data, not live video.
  let flat = null;
  function hideFlat(){flat=null;$('#c3fallback').hidden=true;$('#c3v').hidden=false;$('#c3orb').disabled=false;$('#c3top').disabled=false;}
  function flatMap(p,z=16){
    const lon=Number(p.lon),lat=Number(p.lat); if(!Number.isFinite(lon)||!Number.isFinite(lat))throw new Error('Ungültiger Ort');
    const root=$('#c3fallback'); flat={lon,lat,name:p.name||'Karte',z};
    $('#c3v').hidden=true; root.hidden=false; root.replaceChildren(); $('#c3n').textContent=flat.name; $('#c3live').textContent='2D · LUFTBILD · KEINE LIVE-KAMERA'; $('#c3orb').disabled=true; $('#c3top').disabled=true;
    const ch=inSwiss(lon,lat), n=2**z, safeLat=Math.max(-85,Math.min(85,lat)), x=(lon+180)/360*n, y=(1-Math.asinh(Math.tan(safeLat*Math.PI/180))/Math.PI)/2*n;
    const cx=Math.floor(x),cy=Math.floor(y),size=256,rx=Math.min(3,Math.ceil((root.clientWidth||innerWidth)/512)+1),ry=Math.min(3,Math.ceil((root.clientHeight||innerHeight)/512)+1);
    const layer=document.createElement('div');layer.className='c3flat-layer'; root.appendChild(layer);
    for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){const col=((cx+dx)%n+n)%n,row=cy+dy;if(row<0||row>=n)continue;const im=document.createElement('img');im.alt='';im.draggable=false;im.decoding='async';im.style.left=((cx+dx-x)*size)+'px';im.style.top=((cy+dy-y)*size)+'px';im.src=ch?'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/'+z+'/'+col+'/'+row+'.jpeg':'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+row+'/'+col;layer.appendChild(im);}
    const center=document.createElement('span');center.className='c3flat-center';center.textContent='＋';root.appendChild(center);
    const controls=document.createElement('div');controls.className='c3flat-controls';
    for(const [label,delta] of [['+',1],['−',-1]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',delta>0?'Vergrössern':'Verkleinern');b.onclick=()=>flatMap(flat,Math.max(3,Math.min(18,z+delta)));controls.appendChild(b);}
    const credit=document.createElement('a');credit.href=ch?'https://www.geo.admin.ch/':'https://www.esri.com/';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent=ch?'© swisstopo':'Esri · Maxar · Earthstar';controls.appendChild(credit);root.appendChild(controls);
    let start=null;layer.onpointerdown=e=>{start={x:e.clientX,y:e.clientY};layer.setPointerCapture(e.pointerId);};layer.onpointermove=e=>{if(start)layer.style.transform='translate('+(e.clientX-start.x)+'px,'+(e.clientY-start.y)+'px)';};layer.onpointerup=e=>{if(!start)return;const nx=x-(e.clientX-start.x)/size,ny=y-(e.clientY-start.y)/size;start=null;flatMap({lon:((nx/n*360+540)%360)-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,ny))/n)))*180/Math.PI,name:'Kartenausschnitt'},z);};layer.onpointercancel=()=>{start=null;layer.style.transform='';};
    return p;
  }
  async function open(o = {}) {
    clearRoute(); hideFlat();
    el.classList.add('on'); el.classList.remove('home'); document.body.classList.add('in3d');
    try {
      await boot();
      if (viewer && !viewer.useDefaultRenderLoop) viewer.useDefaultRenderLoop = true;
      let p = o.lon != null ? { lon: o.lon, lat: o.lat, name: o.name } : await find(o.ort || 'Bundeshaus Bern');
      await fly(Object.assign(p, o.range ? { range: o.range } : {}));
      live(); clearInterval(liveT); liveT = setInterval(live, 60000);
      return p;
    } catch (e) {
      let p=o.lon!=null?{lon:o.lon,lat:o.lat,name:o.name}:null;
      if(!p)try{p=await find(o.ort||'Bundeshaus Bern')}catch{}
      if(!p){p={lon:7.444,lat:46.947,name:'Bern'};}
      flatMap(p);msg('3D nicht verfügbar · echtes Luftbild als Ersatz. '+esc(e.message||''));return p;
    }
  }
  function close() {
    clearRoute(); hideFlat();
    if (window.SKY && SKY.active) { SKY.home(); return; }
    stopOrbit(); clearInterval(liveT); el.classList.remove('on'); document.body.classList.remove('in3d');
    if (viewer) viewer.useDefaultRenderLoop = false;     // Akku schonen
  }

  $('#c3x').onclick = close;
  $('#c3orb').onclick = () => orbit ? stopOrbit() : startOrbit();
  $('#c3top').onclick = () => { if (here) fly({ lon: here.lon, lat: here.lat, name: $('#c3n').textContent, range: 1400, pitch: -88, heading: 0, dur: 2 }); };
  $('#c3f').onsubmit = async e => {
    e.preventDefault(); const q = $('#c3q').value.trim(); if (!q || (!viewer && !flat)) return; $('#c3q').blur();
    try { const p = await find(q); if(flat)flatMap(p);else {await fly(p);live();} $('#c3q').value = ''; } catch (er) { msg('Nicht gefunden: ' + esc(q)); }
  };

  async function openRoute(d) {
    const routes=d.routes?d.routes.map(l=>({linie:l})):d.verkehr?[d.verkehr,...(d.verkehr.alternativen||[])]:d.auto?[d.auto]:[];
    const lines=routes.map(r=>(r.linie||[]).filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90)).filter(l=>l.length>1);
    if(!lines.length) throw new Error('Keine Routen-Geometrie verfügbar');
    const all=lines.flat();
    window.SKY?.pause();
    // Preview the geographic path, not simulated car positions.
    const p=lines[0][Math.floor(lines[0].length/2)];
    await open({lon:p[0],lat:p[1],name:`Route: ${d.start.name} → ${d.ziel.name}`,range:3000});
    if(flat||!viewer)throw new Error('3D-Routenansicht nicht verfügbar; Luftbild wird angezeigt');
    const C=window.Cesium;
    lines.forEach((l,i)=>routeEntities.push(viewer.entities.add({polyline:{positions:C.Cartesian3.fromDegreesArray(l.flat()),width:i?3:6,clampToGround:true,material:C.Color.fromCssColorString(i?'#90a5b4':'#97e2cf').withAlpha(i?.65:.95)}})));
    const positions=C.Cartesian3.fromDegreesArray(all.flat());
    const sphere=C.BoundingSphere.fromPoints(positions);
    viewer.camera.cancelFlight(); viewer.camera.flyToBoundingSphere(sphere,{offset:new C.HeadingPitchRange(0,C.Math.toRadians(-55),Math.max(1000,sphere.radius*3)),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:3});
    msg(d.label?d.label+' · keine Live-Fahrzeugposition':'Routen-Geometrie · '+(d.verkehr?'TomTom (Verkehr berücksichtigt)':'OSRM (ohne Live-Verkehr)')+' · keine Live-Fahrzeugposition');
    return d;
  }
  window.CITY3D = { open, openRoute, close, boot, live: () => live(), get viewer() { return viewer; }, get night() { return night; }, get weather() { return wx; }, get fog() { return !!(wx && wx.fog > .5); }, get wx() { return wx; }, get tileset() { return tileset; },
    get source() { return flat?'2D Luftbild':source; }, setHere: (lon, lat, h) => { here = { lon, lat, h: h || 0, range: 900, pitch: -30, heading: 0 }; },
    setHome: on => { if(on)clearRoute(); el.classList.toggle('home', !!on); el.classList.add('on'); if (on) { clearInterval(liveT); liveT = setInterval(live, 60000); } } };
  if (window.APP && APP.tools) APP.tools.jarvis_city_3d = async ({ ort } = {}) => {
    const p = await open({ ort });
    return JSON.stringify({ gezeigt: p.name, licht: night < .15 ? 'Tag' : night < 1.6 ? 'Dämmerung' : 'Nacht', hinweis: source==='Google 3D'?'Fotorealistische Google-3D-Kacheln, Beleuchtung nach Sonnenstand.':tileset&&inSwiss(p.lon,p.lat)?'Schweizer 3D-Gebäudemodelle und Luftbilder von swisstopo. Keine Live-Kamera.':'Satellitenkarte, keine Gebäude in 3D.' });
  };
  const q = new URLSearchParams(location.search).get('3d');
  if (q != null) setTimeout(() => open({ ort: q || 'Bundeshaus Bern' }).catch(() => {}), 400);
})();
