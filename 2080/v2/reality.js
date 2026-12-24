/* JARVIS OMEGA 2080 · REALITY ENGINE
   Echte Geometrie: Google Photorealistic 3D Tiles (über das bestehende Cesium-ion-Konto) – Rückfall: swisstopo
   swissBUILDINGS3D + swissALTI3D-Gelände + SWISSIMAGE (frei). Keine erfundenen Fassaden.
   Darüber: eigenes Licht- und Wettersystem (echte Sonne, echte Wetterdaten von Open-Meteo), animiertes Wasser,
   Nachtbeleuchtung aus echten Laternen-/Ampelstandorten (OpenStreetMap) und ein simulierter Verkehr in
   korrekten Proportionen. Simulation ist überall als SIMULATION gekennzeichnet. */
(() => {
  const C = () => window.Cesium;
  const VER = '1.124', BASE = `https://cesium.com/downloads/cesiumjs/releases/${VER}/Build/Cesium/`, CH = 'https://3d.geo.admin.ch/ch.swisstopo.';
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const BUSINESS = (() => { try { return localStorage.getItem('rx_business') === '1'; } catch (e) { return false; } })();
  const GOOGLE_ALLOWED = !BUSINESS && (location.hostname === 'azzyno.github.io');
  const QS = new URLSearchParams(location.search), HOUR = QS.get('hour'), WXQ = QS.get('wx');
  const mobile = matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /* ===== iOS-Ressourcenmanagement =====
     Safari beendet eine Seite, wenn Grafik- und Arbeitsspeicher zu gross werden. Darum auf Mobilgeräten:
     feste Speichergrenze für 3D-Kacheln (inkl. Überlauf), kein HDR-Puffer, beim Anflug grobere Kacheln,
     Speicherwächter, der Detailstufe und Auflösung stufenweise senkt, und ein Absturzschutz beim nächsten Start. */
  const MEM = { budget: (IOS ? 230 : mobile ? 320 : 4000) * 1048576, overflow: (IOS ? 24 : mobile ? 48 : 256) * 1048576, k: 1, calm: 0, peak: 0, note: '' };
  const GUARD = (() => { const K = 'rx_guard'; let g; try { g = JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) { g = {}; }
    const crashed = g.state === 'run' && Date.now() - (g.beat || 0) < 10 * 60e3;   // lief beim letzten Mal noch und wurde nicht sauber beendet → Absturz
    const crashes = crashed ? (g.crashes || 0) + 1 : (Date.now() - (g.beat || 0) > 30 * 60e3 ? 0 : g.crashes || 0);
    const save = o => { g = Object.assign(g, o); try { localStorage.setItem(K, JSON.stringify(g)); } catch (e) {} };
    save({ crashes, state: 'idle' });
    addEventListener('pagehide', () => save({ state: 'clean' }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (g.state === 'run') save({ state: 'bg' }); } else if (g.state === 'bg') save({ state: 'run', beat: Date.now() }); });   /* iOS beendet Hintergrund-Tabs – das ist kein Absturz */
    return { crashes, safe: crashes >= 1 || QS.get('safe') === '1', hold: crashes >= 2 && QS.get('safe') !== '0', run() { save({ state: 'run', beat: Date.now() }); }, beat() { if (g.state === 'run') save({ beat: Date.now(), crashes: Date.now() - (g.since || Date.now()) > 5 * 60e3 ? 0 : g.crashes }); }, since() { save({ since: Date.now() }); }, idle() { save({ state: 'idle' }); }, reset() { save({ crashes: 0, state: 'idle' }); } }; })();
  const BUILD = (document.querySelector('meta[name=ae-build]') || {}).content || 'dev';
  const HOME = { lon: 7.4474, lat: 46.9480 };
  const GEOID_CH = 49.4;   // Geoidundulation Mittelland (ca.), für «Höhe ü. M.»
  const now = () => { const d = window.AE && AE.now ? AE.now() : new Date(); if (HOUR != null) { const x = new Date(d); x.setHours(+HOUR, +(QS.get('min') || 0), 0, 0); return x; } return d; };
  const $ = s => document.querySelector(s);
  const S = { v: null, tiles: null, source: '', terrain: null, errors: [], fps: 0, mode: 'orbit', gfx: null, wx: null, sun: 0, ready: false, life: null, busy: false };
  const err = (where, e) => { const m = where + ': ' + (e && (e.message || e)) ; S.errors.push(m.slice(0, 220)); if (S.errors.length > 12) S.errors.shift(); console.warn(m); };
  addEventListener('error', e => err('Fehler', e.message + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => err('Promise', e.reason));

  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Skript nicht ladbar: ' + src)); document.head.appendChild(s); });
  const loadCss = href => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };
  const deadline = (p, ms = 12000, what = 'Zeitüberschreitung') => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error(what)), ms))]);

  /* ---------- Grafikmodi (tatsächlich unterschiedlich) + adaptive Regelung ---------- */
  const dpr = Math.min(devicePixelRatio || 1, 3);
  const PROFILES = {
    eco:      { name: 'ECO',      res: 1 / dpr,                      sse: mobile ? 24 : 16, cache: mobile ? 64 : 256,  cars: 12,  peds: 10, msaa: 1, shadows: false, bloom: false, clouds: 0,  fps: 30, water: false, lights: 6 },
    balanced: { name: 'BALANCED', res: Math.min(dpr, 1.5) / dpr,     sse: mobile ? 16 : 10, cache: mobile ? 128 : 512, cars: 40,  peds: 34, msaa: 1, shadows: false, bloom: true,  clouds: 14, fps: 60, water: true,  lights: 12 },
    ultra:    { name: 'ULTRA',    res: Math.min(dpr, 2) / dpr,       sse: mobile ? 12 : 6,  cache: mobile ? 192 : 1024, cars: 80, peds: 70, msaa: mobile ? 1 : 4, shadows: !mobile, bloom: true, clouds: 26, fps: 60, water: true, lights: 16 },
    omega:    { name: 'OMEGA',    res: 1,                            sse: mobile ? 8 : 4,   cache: mobile ? 256 : 2048, cars: 130, peds: 110, msaa: mobile ? 2 : 4, shadows: true, bloom: true, clouds: 36, fps: 60, water: true, lights: 16 },
  };
  let pick = QS.get('gfx') || localStorage.getItem('rx_gfx') || (mobile ? 'balanced' : 'ultra'); if (!PROFILES[pick]) pick = 'balanced';
  if (GUARD.safe && !QS.get('gfx')) pick = 'eco';   /* nach einem Absturz: sicherer Modus */
  if (IOS && (pick === 'omega' || pick === 'ultra') && !QS.get('gfx')) pick = 'balanced';
  let adapt = { scale: 1, lifeK: 1, low: 0, high: 0, note: '' };
  { const lk = +new URLSearchParams(location.search).get('lifek'); if (lk > 0 && lk <= 1) { adapt.lifeK = lk; adapt.fixed = 1; } }
  function applyGfx() {
    const v = S.v; if (!v) return; const P = PROFILES[pick]; S.gfx = P;
    v.resolutionScale = QS.get('res') ? +QS.get('res') : Math.max(.4, P.res * adapt.scale * (MEM.k > 1.5 ? .85 : 1));
    v.targetFrameRate = P.fps;
    if (S.tiles) { S.tiles.maximumScreenSpaceError = Math.min(64, (S.mode === 'walk' ? Math.min(P.sse, mobile ? 10 : 6) : P.sse) / Math.max(.5, adapt.scale) * MEM.k * (S.flying && mobile ? 2.2 : 1));   // Augenhöhe fein, Anflug grob, Speicherwächter multipliziert
      S.tiles.cacheBytes = mobile ? Math.min(P.cache * 1048576, MEM.budget * .45) : P.cache * 1048576; if (mobile) S.tiles.maximumCacheOverflowBytes = MEM.overflow;   /* Grenzen nur auf Mobilgeräten; Desktop unverändert */   /* dynamicScreenSpaceError/cullRequestsWhileMoving bleiben auf Cesium-Standard */ S.tiles.shadows = P.shadows ? C().ShadowMode.RECEIVE : C().ShadowMode.DISABLED; }
    v.shadows = !!P.shadows; if (P.shadows) { v.shadowMap.softShadows = !mobile; v.shadowMap.size = mobile ? 1024 : 2048; v.shadowMap.maximumDistance = 600; }
    try { v.scene.msaaSamples = P.msaa; } catch (e) {}
    v.scene.postProcessStages.fxaa.enabled = P.msaa < 2;
    if (S.clouds) S.clouds.show = P.clouds > 0;
  }
  const LOCK = QS.has('gfxlock');
  function adaptive(fps) {
    if (LOCK) return;   // Leistung messen → Qualität anpassen (Temperatur ist im Browser nicht lesbar: anhaltender FPS-Abfall dient als Hinweis)
    const P = PROFILES[pick]; if (!P || document.hidden) return;
    const target = P.fps * .82;
    if (fps < target) { adapt.low++; adapt.high = 0; } else if (fps > P.fps * .95) { adapt.high++; adapt.low = 0; } else { adapt.low = adapt.high = 0; }
    if (adapt.fixed) { adapt.low = adapt.high = 0; }
    if (adapt.low >= 3) { adapt.low = 0; if (adapt.scale > .6) adapt.scale = +(adapt.scale - .1).toFixed(2); else if (adapt.lifeK > .4) adapt.lifeK = +(adapt.lifeK - .2).toFixed(2); adapt.note = 'gedrosselt (Leistung)'; applyGfx(); }
    if (adapt.high >= 8) { adapt.high = 0; if (adapt.lifeK < 1) adapt.lifeK = +(adapt.lifeK + .2).toFixed(2); else if (adapt.scale < 1) adapt.scale = +(adapt.scale + .1).toFixed(2); else adapt.note = ''; applyGfx(); }
    if (performance.memory && performance.memory.usedJSHeapSize > performance.memory.jsHeapSizeLimit * .8 && S.tiles) { S.tiles.cacheBytes = Math.max(48, PROFILES[pick].cache / 2) * 1048576; adapt.note = 'Speicher knapp – Cache reduziert'; }
  }

  /* ---------- Sonne (für Licht-Stimmung) ---------- */
  function sunAlt(d, lat, lon) {
    const rad = Math.PI / 180, J = d / 864e5 + 2440587.5 - 2451545, M = (357.5291 + .98560028 * J) * rad;
    const Cc = (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M)) * rad, L = M + Cc + Math.PI + 102.9372 * rad;
    const dec = Math.asin(Math.sin(L) * Math.sin(23.4397 * rad)), ra = Math.atan2(Math.sin(L) * Math.cos(23.4397 * rad), Math.cos(L));
    const th = (280.16 + 360.9856235 * J) * rad + lon * rad, H = th - ra;
    return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(H)) / rad;
  }

  /* ---------- Material- & Lichtsystem auf der echten Geometrie ---------- */
  const NL = 16;   // Lichtquellen (Laternen, Scheinwerfer) im Shader
  const TILE_FS = `
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
      vec3 col = material.diffuse;
      vec3 pe = fsInput.attributes.positionEC;
      vec3 n = normalize(cross(dFdx(pe), dFdy(pe))); if (dot(n, -pe) < 0.) n = -n;
      vec3 upE = normalize((czm_view * vec4(u_up, 0.)).xyz);
      float up = dot(n, upE);
      float lum = dot(col, vec3(.299, .587, .114));
      float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), sat = mx - mn;
      vec3 V = normalize(-pe);
      float fres = pow(1. - clamp(dot(n, V), 0., 1.), 4.);
      vec3 sky = mix(vec3(.62, .74, .88), vec3(.05, .07, .12), u_night);
      /* Wasser: flache, türkis-blaue Flächen → animierte Wellen, Himmelsspiegelung, Sonnenglitzern */
      float hue = 0.; if (sat > .02) { vec3 c = col; hue = c.g >= c.b ? (c.r >= c.g ? 0. : 2. + (c.b - c.r) / sat) : 4. + (c.r - c.g) / sat; }
      float waterLike = u_water * step(.95, up) * smoothstep(2.75, 3.05, hue) * (1. - smoothstep(3.9, 4.2, hue)) * step(.06, sat) * (1. - smoothstep(.5, .65, lum)) * step(1., u_waterR);
      float hgt = length(fsInput.attributes.positionWC);
      waterLike *= 1. - smoothstep(u_waterR + 3., u_waterR + 6., hgt);
      if (waterLike > 0.) {
        vec2 wp = fsInput.attributes.positionWC.xy * .35;
        float w = noise(wp + u_time * vec2(.35, .22)) * .6 + noise(wp * 2.3 - u_time * vec2(.5, .17)) * .4;
        float glint = pow(max(0., noise(wp * 6. + u_time * 1.3) - .55) * 2.2, 3.) * (1. - u_night) * (1. - u_over);
        vec3 wcol = mix(col * (.82 + w * .3), sky, (.25 + fres * .55) * (.6 + w * .4));
        wcol += glint * vec3(1., .96, .86);
        col = mix(col, wcol, waterLike);
      }
      /* Schneedecke (gemessene Schneehöhe) auf allen nach oben zeigenden Flächen */
      float sn = u_snow * smoothstep(.45, .85, up) * (1. - waterLike);
      col = mix(col, vec3(.93, .95, .98) * (.82 + lum * .3), sn * .88);
      /* Nässe (gemessener Niederschlag): dunkler, satter, spiegelnd */
      float wet = u_wet * smoothstep(.85, .97, up) * (1. - sn) * (1. - waterLike);
      col = mix(col, col * col * 1.35, wet * .5) * (1. - wet * .18);
      col += wet * fres * sky * .22 * (1. - u_night * .5);
      /* Tageslicht-Stimmung (echte Sonnenhöhe) */
      col = mix(col, col * vec3(1.14, .9, .74), u_dusk * .55);
      col = mix(col, mix(vec3(lum), col, .7) * .92 + .015, u_over * .3);
      vec3 nite = mix(vec3(lum), col, .55) * vec3(.2, .23, .32);
      col = mix(col, nite, u_night);
      /* Licht echter Laternen und Fahrzeuge (Positionen im Augenraum) */
      vec3 L = vec3(0.);
      if (u_night > .05) {
      ${Array.from({ length: NL }, (_, i) => `{ vec3 d = pe - u_l${i}.xyz; float dd = dot(d, d); L += u_l${i}.w * exp(-dd / 95.) * (.35 + .65 * max(0., dot(n, -normalize(d)))); }`).join('\n      ')}
      col += L * vec3(1., .72, .42) * u_night * (lum * 1.6 + .08);
      }
      material.diffuse = col;
    }`;
  function tileShader(unlit) {
    const c = C(), U = c.UniformType, uni = { u_night: { type: U.FLOAT, value: 0 }, u_dusk: { type: U.FLOAT, value: 0 }, u_over: { type: U.FLOAT, value: 0 }, u_wet: { type: U.FLOAT, value: 0 }, u_snow: { type: U.FLOAT, value: 0 },
      u_water: { type: U.FLOAT, value: 1 }, u_waterR: { type: U.FLOAT, value: 0 }, u_time: { type: U.FLOAT, value: 0 }, u_up: { type: U.VEC3, value: new c.Cartesian3(0, 0, 1) } };
    for (let i = 0; i < NL; i++) uni['u_l' + i] = { type: U.VEC4, value: new c.Cartesian4(0, 0, 0, 0) };
    return new c.CustomShader({ uniforms: uni, lightingModel: unlit ? c.LightingModel.UNLIT : c.LightingModel.PBR, fragmentShaderText: TILE_FS });
  }
  /* Wetter vor der Kamera: Regen, Schneefall, Nebel mit Tiefe (Darstellung = Simulation auf echten Messwerten) */
  const WX_FS = `
    uniform sampler2D colorTexture; uniform sampler2D depthTexture;
    uniform float u_fog, u_vis, u_rain, u_fall, u_t, u_night, u_wind, u_mist, u_waterR; in vec2 v_textureCoordinates;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec4 c = texture(colorTexture, v_textureCoordinates); vec3 col = c.rgb;
      float depth = czm_readDepth(depthTexture, v_textureCoordinates);
      vec4 ec = czm_windowToEyeCoordinates(gl_FragCoord.xy, depth);
      float dist = depth >= 1. ? 4e4 : length(ec.xyz / ec.w);
      float f = clamp(1. - exp(-dist / max(u_vis, 150.) * 2.6), 0., 1.) * u_fog;
      vec3 fogc = mix(vec3(.80, .83, .86), vec3(.09, .1, .13), u_night) + col * u_night * .3;
      col = mix(col, fogc, f);
      /* Morgennebel über Flüssen und Senken: liegt flach über dem Wasserspiegel (echte Feuchte, Wind, Sonnenhöhe) */
      if (u_mist > .01 && u_waterR > 1. && depth < 1.) { vec4 wc = czm_inverseView * vec4(ec.xyz / ec.w, 1.); float hh = length(wc.xyz) - u_waterR;
        float m = u_mist * exp(-max(hh, 0.) / 24.) * (1. - exp(-dist / 350.)); col = mix(col, mix(vec3(.86, .87, .88), vec3(.98, .88, .76), clamp(1. - u_night, 0., 1.) * .35), clamp(m, 0., .85)); }
      vec2 uv = v_textureCoordinates * vec2(czm_viewport.z / czm_viewport.w, 1.);
      float r = 0., sn = 0.;
      for (int i = 1; i <= 3; i++) { float s = float(i);
        vec2 p = uv * vec2(85. * s, 4.5 * s); p.y += u_t * (4. + s * 1.6); p.x += p.y * (.06 + u_wind * .03);
        vec2 id = floor(p), g = fract(p); r += step(.93, h(id)) * smoothstep(.06, 0., abs(g.x - .5)) * smoothstep(1., .15, g.y) / s;
        vec2 q = uv * 7.5 * s; q.y += u_t * .2 * s; q.x += sin(u_t * .5 + q.y * 1.6) * .22 + u_t * u_wind * .04;
        vec2 qi = floor(q), qg = fract(q) - .5, o = vec2(h(qi + 3.1), h(qi + 7.7)) - .5;
        sn += step(.5, h(qi)) * smoothstep(.07 / s + .015, 0., length(qg - o * .7)) * (1.2 - s * .25); }
      col += r * u_rain * mix(vec3(.5, .55, .6), vec3(.4, .35, .3), u_night) * .45;
      col = mix(col, mix(vec3(.96), vec3(.62, .6, .58), u_night), clamp(sn * u_fall, 0., 1.) * .8);
      out_FragColor = vec4(col, c.a);
    }`;

  /* ---------- Wetter (echt, Open-Meteo) ---------- */
  async function weather(lat, lon) {
    if (WXQ) {   // Testmodus – deutlich als SIMULATION gekennzeichnet
      const T = { rain: { code: 63, rain: 2.4, snowfall: 0, depth: 0, vis: 6000, cloud: 100 }, snow: { code: 73, rain: 0, snowfall: 1.6, depth: .12, vis: 2500, cloud: 100 }, fog: { code: 45, rain: 0, snowfall: 0, depth: 0, vis: 350, cloud: 100 }, clear: { code: 0, rain: 0, snowfall: 0, depth: 0, vis: 30000, cloud: 5 } }[WXQ] || {};
      return S.wx = Object.assign({ status: 'SIMULATION', place: 'Testwetter', temp: WXQ === 'snow' ? -2 : 6, wind: 12, dir: 250, recentRain: T.rain || 0 }, T);
    }
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,relative_humidity_2m,weather_code,cloud_cover,precipitation,rain,showers,snowfall,visibility,wind_speed_10m,wind_direction_10m,is_day,snow_depth&hourly=precipitation&past_hours=3&forecast_hours=1&timezone=Europe%2FZurich`;
      const d = await deadline(fetch(u).then(r => r.json()), 10000);
      const c = d.current || {}; const past = (d.hourly && d.hourly.precipitation || []).slice(0, 3).reduce((a, b) => a + (b || 0), 0);
      return S.wx = { status: 'LIVE', place: S.wxPlace || 'Bern', at: c.time, code: c.weather_code, temp: c.temperature_2m, hum: c.relative_humidity_2m, cloud: c.cloud_cover, rain: (c.rain || 0) + (c.showers || 0), snowfall: c.snowfall || 0, depth: c.snow_depth || 0, vis: c.visibility ?? 30000, wind: c.wind_speed_10m, dir: c.wind_direction_10m, recentRain: past };
    } catch (e) { err('Wetter', e); return S.wx = { status: 'OFFLINE', place: 'Bern' }; }
  }
  function wxLook() {
    const w = S.wx || {}, alt = S.sun = sunAlt(now(), HOME.lat, HOME.lon);
    const night = 1 - Math.min(1, Math.max(0, (alt + 7) / 9)), dusk = Math.max(0, 1 - Math.abs(alt - 2) / 8) * (1 - night * .6);
    const fogCode = w.code === 45 || w.code === 48;
    return { night, dusk, over: Math.min(1, (w.cloud || 0) / 100) * .8, wet: Math.min(1, ((w.rain || 0) + (w.recentRain || 0) * .5) / 1.2), snow: Math.min(1, (w.depth || 0) / .06),
      mist: (fogCode ? .8 : 0) || ((w.hum || 0) >= 88 && (w.wind || 0) < 14 && alt > -8 && alt < 14 && now().getHours() < 12 ? .6 * ((w.hum - 85) / 15) : 0) || (WXQ === 'mist' ? .7 : 0),
      fog: fogCode ? .85 : (w.vis != null && w.vis < 6000 ? .55 * (1 - w.vis / 6000) : 0), vis: w.vis || 30000, rain: Math.min(1, (w.rain || 0) / 2.5), fall: Math.min(1, (w.snowfall || 0) / 1.2), wind: Math.min(1.5, (w.wind || 0) / 30) };
  }

  /* ---------- Start ---------- */
  async function boot(container) {
    if (S.v) return S.v; if (S.booting) return S.booting;
    S.booting = (async () => {
      window.CESIUM_BASE_URL = BASE;
      if (!window.Cesium) { loadCss(BASE + 'Widgets/widgets.css'); await deadline(loadScript(BASE + 'Cesium.js'), 30000, 'Cesium nicht ladbar'); }
      const c = C();
      let google = null;
      const v = S.v = new c.Viewer(container, { globe: GOOGLE_ALLOWED ? false : new c.Globe(c.Ellipsoid.WGS84), baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
        navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false, requestRenderMode: false, msaaSamples: 1,
        contextOptions: { webgl: { powerPreference: 'high-performance', preserveDrawingBuffer: !!QS.get('test') } } });
      v.useBrowserRecommendedResolution = false;
      const sc = v.scene; sc.skyAtmosphere.show = true; sc.fog.enabled = true; sc.highDynamicRange = !mobile;   /* HDR-Puffer kosten auf dem iPhone viel Grafikspeicher */
      sc.screenSpaceCameraController.enableCollisionDetection = true; sc.screenSpaceCameraController.minimumZoomDistance = 2;
      v.clock.shouldAnimate = true; v.clock.multiplier = 1; v.clock.currentTime = c.JulianDate.fromDate(now());
      sc.light = new c.SunLight();
      if (GOOGLE_ALLOWED) try {
        const tk = await deadline(fetch(API + 'os?a=cesium', { cache: 'no-store' }).then(r => r.json()), 9000);
        if (!tk.token) throw new Error('CESIUM_TOKEN fehlt');
        c.Ion.defaultAccessToken = tk.token;
        if (window.OX_G3D) try { OX_G3D(); } catch (e) {}
        google = await deadline(c.createGooglePhotorealistic3DTileset(undefined, { maximumScreenSpaceError: PROFILES[pick].sse * (mobile ? 1.5 : 1), cacheBytes: mobile ? Math.min(PROFILES[pick].cache * 1048576, MEM.budget * .45) : PROFILES[pick].cache * 1048576, maximumCacheOverflowBytes: mobile ? MEM.overflow : 536870912 }), 20000, 'Google 3D Zeitüberschreitung');
      } catch (e) { err('Google 3D', e); }
      try { S.terrain = await deadline(c.CesiumTerrainProvider.fromUrl(CH + 'terrain.3d/v1/'), 12000); } catch (e) { err('Gelände swisstopo', e); }
      if (google) { S.tiles = google; S.source = 'Google Photorealistic 3D'; sc.primitives.add(google); if (!QS.has('noshader')) google.customShader = S.shader = tileShader(true); S.hOff = GEOID_CH; }   // Google = Ellipsoidhöhe, swissALTI3D = Meereshöhe → Startwert, Feinabgleich im Leben-Modul
      else {
        if (!sc.globe) sc.globe = new c.Globe(c.Ellipsoid.WGS84);
        sc.globe.enableLighting = true; sc.globe.depthTestAgainstTerrain = true;
        v.imageryLayers.addImageryProvider(new c.UrlTemplateImageryProvider({ url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maximumLevel: 18, credit: 'Esri, Maxar, Earthstar Geographics' }));
        v.imageryLayers.addImageryProvider(new c.UrlTemplateImageryProvider({ url: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg', maximumLevel: 19, rectangle: c.Rectangle.fromDegrees(5.8, 45.7, 10.6, 47.95), credit: '© swisstopo' }));
        if (S.terrain) v.terrainProvider = S.terrain;
        try { S.tiles = await deadline(c.Cesium3DTileset.fromUrl(CH + 'swissbuildings3d.3d/v1/tileset.json', { maximumScreenSpaceError: PROFILES[pick].sse, cacheBytes: mobile ? MEM.budget * .4 : PROFILES[pick].cache * 1048576, maximumCacheOverflowBytes: mobile ? MEM.overflow : 536870912, credit: '© swisstopo swissBUILDINGS3D' }), 15000); sc.primitives.add(S.tiles); S.tiles.customShader = S.shader = tileShader(false); } catch (e) { err('swissBUILDINGS3D', e); }
        S.source = S.tiles ? 'swisstopo swissBUILDINGS3D + swissALTI3D + SWISSIMAGE' : 'Satellitenbild (ohne 3D-Gebäude)';
      }
      if (S.tiles) { S.tileStats = { ok: 0, fail: 0 }; S.tiles.tileLoad.addEventListener(() => S.tileStats.ok++); S.tiles.tileFailed.addEventListener(e => { S.tileStats.fail++; if (S.tileStats.fail < 4) err('Kachel', e && e.message); }); }
      sc.renderError.addEventListener((_, e) => err('Rendering', e));
      // Grafikkontext verloren (iOS gibt Speicher frei) → sauber melden statt abstürzen; übrige Bereiche laufen weiter
      v.canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); S.lost = true; err('Grafik', 'WebGL-Kontext vom System beendet'); GUARD.idle(); document.dispatchEvent(new CustomEvent('rx-lost')); }, false);
      // Anflug: während grosser Kamerabewegungen grobere Kacheln (weniger Zwischenstufen im Speicher)
      v.camera.moveStart.addEventListener(() => { if (v.camera.positionCartographic.height < 3000) return; S.flying = true; if (mobile) applyGfx(); });   /* nur grosse Anflüge, nicht Kamerafahrten in der Stadt */
      v.camera.moveEnd.addEventListener(() => { S.flying = false; if (mobile) setTimeout(() => { if (!S.flying) applyGfx(); }, 700); });
      // Speicherwächter: Kachelspeicher messen, Detailstufe stufenweise anpassen, Überschuss freigeben
      GUARD.run(); GUARD.since();
      setInterval(() => { if (!S.tiles || S.lost) return; if (!S.paused) GUARD.beat(); const used = S.tiles.totalMemoryUsageInBytes || 0; MEM.peak = Math.max(MEM.peak, used); MEM.used = used;
        if (used > MEM.budget) { MEM.k = Math.min(3, +(MEM.k * 1.2).toFixed(2)); MEM.calm = 0; MEM.note = 'Speicher knapp – Detail reduziert'; try { S.tiles.trimLoadedTiles(); } catch (e) {} applyGfx(); if (MEM.k > 1.7) adapt.lifeK = Math.min(adapt.lifeK, .5); }
        else if (used < MEM.budget * .55 && MEM.k > 1) { if (++MEM.calm > 10) { MEM.calm = 0; MEM.k = Math.max(1, +(MEM.k / 1.1).toFixed(2)); MEM.note = MEM.k > 1 ? MEM.note : ''; applyGfx(); } } }, 1500);
      // Wetter-Nachbearbeitung
      S.wxStage = sc.postProcessStages.add(new c.PostProcessStage({ fragmentShader: WX_FS, uniforms: {
        u_fog: () => S.look ? S.look.fog : 0, u_vis: () => S.look ? S.look.vis : 3e4, u_rain: () => S.look ? S.look.rain : 0, u_fall: () => S.look ? S.look.fall : 0,
        u_t: () => performance.now() / 1000, u_night: () => S.look ? S.look.night : 0, u_wind: () => S.look ? S.look.wind : 0, u_mist: () => S.look ? S.look.mist : 0, u_waterR: () => (S.life && S.life.waterR) || 0 } }));
      // Wolken (echte Bewölkung steuert Menge)
      try { S.clouds = sc.primitives.add(new c.CloudCollection({ noiseDetail: 16 })); } catch (e) {}
      applyGfx();
      // Start: echte Stadtansicht von Bern, schräg
      const cam = (QS.get('cam') || '').split(',').map(Number);
      if (cam.length >= 3 && cam.every(Number.isFinite)) look(cam[0], cam[1], cam[2], cam[3] || 20, cam[4] ?? -28, 0);
      else if (GUARD.safe || IOS) { look(HOME.lon, HOME.lat, 60000, 0, -70, 0); setTimeout(() => look(7.4466, 46.9466, 900, 24, -30, 6), 1200); }   // iPhone/sicherer Modus: ohne Weltraum-Anflug, ein ruhiger Flug – lädt weniger Zwischenstufen
      else { look(HOME.lon, HOME.lat, 1.4e7, 0, -90, 0); setTimeout(() => look(HOME.lon, HOME.lat, 60000, 0, -70, 4.5), 900); setTimeout(() => look(7.4466, 46.9466, 780, 24, -27, 5), 5600); }   // vom Weltraum bis in die Stadt
      await weather(HOME.lat, HOME.lon); setInterval(() => weather(HOME.lat, HOME.lon), 10 * 60e3);
      clouds();
      loop(); dragLook(); setInterval(terrainTrack, 450); terrainTrack(); S.ready = true;
      if (window.RXLIFE && !QS.get('nolife')) { S.life = RXLIFE; const go = () => { if (S.lost) return; if (mobile && MEM.k > 1.6) return setTimeout(go, 4000); RXLIFE.start(); }; setTimeout(go, mobile && !QS.has('test') ? 9000 : 0); }   /* Mobil: Fussgänger und Fahrzeuge erst nach dem Anflug laden */
      if (QS.get('mode')) setTimeout(() => mode(QS.get('mode')), 2500);
      return v;
    })();
    try { return await S.booting; } catch (e) { err('Start', e); S.booting = null; throw e; }
  }

  function look(lon, lat, range, heading, pitch, dur = 3, tries = 0) {   // Kamera um einen Punkt (Höhe aus Gelände)
    const c = C(), v = S.v; if (!v) return; S.lastLook = { lon, lat, range, heading, pitch, tries }; S.userMoved = false; if (!S.mvHook) { S.mvHook = 1; v.canvas.addEventListener('pointerdown', () => { S.userMoved = true; }); }
    const go = h => { const tgt = c.Cartesian3.fromDegrees(lon, lat, h); S.lastLook.tgt = tgt; const hpr = new c.HeadingPitchRange(c.Math.toRadians(heading), c.Math.toRadians(pitch), range);
      if (!dur) v.camera.lookAt(tgt, hpr), v.camera.lookAtTransform(c.Matrix4.IDENTITY);
      else v.camera.flyToBoundingSphere(new c.BoundingSphere(tgt, 1), { offset: hpr, duration: dur, easingFunction: c.EasingFunction.QUINTIC_IN_OUT }); };
    groundAt(lon, lat).then(go, () => go(560)).then(() => { for (const t of [350, 2500, 6000]) setTimeout(() => { if (S.lastLook && S.lastLook.lon === lon && S.lastLook.lat === lat && !S.userMoved) clearView(); }, (dur || 0) * 1000 + t); });
  }
  // Kamera nie in Gebäuden oder im Gelände: Höhe unter der Kamera (Gelände + 3D-Kacheln) prüfen und notfalls anheben
  async function clearView() { const c = C(), v = S.v; if (!v || S.mode === 'walk') return; const cg = v.camera.positionCartographic.clone(), L0 = S.lastLook; S.clearRuns = (S.clearRuns || 0) + 1;
    const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Zeit')), ms))]);
    // 1) Sichtlinie Kamera → Ziel: trifft der Strahl deutlich vor dem Ziel etwas (Dach, Fassade), ist der Blick verdeckt
    let blocked = false; if (L0 && L0.tgt) try { const cp = v.camera.positionWC, dist = c.Cartesian3.distance(cp, L0.tgt), dir = c.Cartesian3.normalize(c.Cartesian3.subtract(L0.tgt, cp, new c.Cartesian3()), new c.Cartesian3());
      // Tiefe in der Bildmitte (zuverlässiger als Strahl-Picking bei Google-Kacheln), sonst Strahl
      let hp = null; const cv = v.scene.canvas; if (v.scene.pickPositionSupported) try { v.scene.render(); hp = v.scene.pickPosition(new c.Cartesian2(cv.clientWidth / 2, cv.clientHeight / 2)); } catch (e) {}
      if (!hp) { const hit = v.scene.pickFromRay(new c.Ray(cp, dir), window.RXLIFE && RXLIFE.exclude ? RXLIFE.exclude() : []); hp = hit && hit.position; }
      S.sight = { dist: Math.round(dist), hit: hp ? Math.round(c.Cartesian3.distance(cp, hp)) : null };
      if (S.sight.hit != null) blocked = S.sight.hit < dist * .8 && dist - S.sight.hit > 8; } catch (e) { S.sight = { fehler: e.message.slice(0, 40) }; }
    const esc = k => [[L0.range * 1.12, L0.heading + 40, L0.pitch - 4], [L0.range * 1.2, L0.heading - 80, L0.pitch - 7], [L0.range * 1.4, L0.heading, Math.min(-30, L0.pitch - 14)]][k];   /* sanft: erst seitlich drehen, dann die andere Seite, erst zuletzt steiler */
    if (blocked && L0.tries < 3) { const [rg, hd, pt] = esc(L0.tries); look(L0.lon, L0.lat, rg, hd, pt, 1.2, L0.tries + 1); return; }
    // 2) Höhe unter der Kamera (3D-Kacheln, sonst Gelände)
    let g = null; if (v.scene.sampleHeightSupported) try { const [p] = await within(v.scene.sampleHeightMostDetailed([new c.Cartographic(cg.longitude, cg.latitude)]), 2500); if (Number.isFinite(p.height)) g = p.height; } catch (e) {}
    if (g == null) try { g = await within(groundAt(c.Math.toDegrees(cg.longitude), c.Math.toDegrees(cg.latitude)), 2500); } catch (e) {}
    S.under = g != null ? Math.round((cg.height - g) * 10) / 10 : null;
    // dicht über einem Dach (< 8 m) ist im Orbit-Blick fast immer eine verdeckte Sicht → steiler und weiter weg
    if (g != null && cg.height < g + (L0 && L0.range > 25 ? 8 : 2.5) && L0 && L0.tries < 3) { const [rg, hd, pt] = esc(L0.tries); look(L0.lon, L0.lat, rg, hd, pt, 1.2, L0.tries + 1); return; }
    if (g != null && cg.height < g + 2.5) { const dir = v.camera.direction.clone(), up = v.camera.up.clone(); v.camera.setView({ destination: c.Cartesian3.fromRadians(cg.longitude, cg.latitude, g + 4), orientation: { direction: dir, up } }); S.lift = Math.round((g + 4 - cg.height) * 10) / 10; } }
  async function groundAt(lon, lat) {
    const c = C();
    if (S.terrain) { const [p] = await c.sampleTerrainMostDetailed(S.terrain, [c.Cartographic.fromDegrees(lon, lat)]); if (Number.isFinite(p.height)) return p.height + (S.hOff || 0); }
    return 560;
  }

  /* Gelände unter der Kamera (swissALTI3D, asynchron) – Grundlage für «Höhe über Gelände» und den Fussgänger */
  async function terrainTrack() {
    const c = C(), v = S.v; if (!v || !S.terrain) return;
    const cg = v.camera.positionCartographic; const p = new c.Cartographic(S.mode === 'walk' || S.mode === 'drone' ? CAM.lon : cg.longitude, S.mode === 'walk' || S.mode === 'drone' ? CAM.lat : cg.latitude);
    try { const [r] = await c.sampleTerrainMostDetailed(S.terrain, [p]); if (Number.isFinite(r.height)) S.camGround = r.height + (S.hOff || 0); } catch (e) {}
  }
  function groundNow(carto) {   // sichtbare Oberfläche, plausibel gegen das Gelände geprüft
    const v = S.v; let g; try { g = v.scene.sampleHeightSupported ? v.scene.sampleHeight(carto, RXLIFE_EXCL()) : undefined; } catch (e) {}
    const t = S.camGround; if (g != null && Number.isFinite(g) && (t != null ? (g > t - 3 && g < t + 60) : (g > -100 && g < 5000))) { S.gSrc = 'Geometrie'; return g; }
    S.gSrc = 'Gelände'; return t != null ? t + (S.source.startsWith('Google') ? 2.5 : 0) : t;   // ohne sichtbare Oberfläche: etwas höher, nie unter die Strasse
  }
  function clouds() {
    const c = C(); if (!S.clouds) return; S.clouds.removeAll();
    const n = Math.round((PROFILES[pick].clouds || 0) * Math.min(1, ((S.wx && S.wx.cloud) || 0) / 100)); if (!n) return;
    const cg = c.Cartographic.fromCartesian(S.v.camera.position); const lon0 = c.Math.toDegrees(cg.longitude), lat0 = c.Math.toDegrees(cg.latitude);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 1500 + Math.random() * 9000;
      S.clouds.add({ position: c.Cartesian3.fromDegrees(lon0 + Math.cos(a) * r / 76000, lat0 + Math.sin(a) * r / 111000, 1700 + Math.random() * 900),
        scale: new c.Cartesian2(900 + Math.random() * 900, 380 + Math.random() * 260), maximumSize: new c.Cartesian3(50, 16, 14), slice: .36, brightness: 1 }); }
  }

  /* ---------- Bild-Schleife: Licht, Wetter, Leben, Kamera-Modi, Messung ---------- */
  let frames = 0, fpsT = performance.now(), lastLook = 0;
  function loop() {
    const c = C(), v = S.v;
    v.scene.preRender.addEventListener(() => {
      const t = performance.now(); frames++;
      if (t - fpsT > 2000) { S.fps = Math.round(frames * 1000 / (t - fpsT)); frames = 0; fpsT = t; adaptive(S.fps); }
      if (HOUR != null) v.clock.currentTime = c.JulianDate.fromDate(now());
      if (t - lastLook > 1000) { lastLook = t; S.look = wxLook(); const L = S.look;
        if (S.shader) { const sh = S.shader; sh.setUniform('u_night', L.night); sh.setUniform('u_dusk', L.dusk); sh.setUniform('u_over', L.over); sh.setUniform('u_wet', L.wet); sh.setUniform('u_snow', L.snow); sh.setUniform('u_water', PROFILES[pick].water ? 1 : 0);
          if (S.life && S.life.waterR) sh.setUniform('u_waterR', S.life.waterR);
          const cg = v.camera.positionCartographic; sh.setUniform('u_up', c.Ellipsoid.WGS84.geodeticSurfaceNormalCartographic(cg, new c.Cartesian3())); }
        const bl = v.scene.postProcessStages.bloom; bl.enabled = PROFILES[pick].bloom && L.night > .4 && !(mobile && (S.flying || MEM.k > 1.4));   /* Leuchten nicht während Anflug oder Speicherknappheit */ if (S.wxStage) S.wxStage.enabled = !(mobile && MEM.k > 1.8); if (bl.enabled) { bl.uniforms.contrast = 128; bl.uniforms.brightness = -.32; bl.uniforms.sigma = 2.6; bl.uniforms.delta = 1; bl.uniforms.stepSize = 1; }
        v.scene.fog.density = 2e-4 + L.fog * 1.2e-3;
        v.scene.skyAtmosphere.atmosphereLightIntensity = 10 * (1 - L.over * .35);
      }
      if (S.shader) S.shader.setUniform('u_time', t / 1000);
      if (window.RXLIFE && S.life) RXLIFE.tick(t);
      camTick(t);
    });
  }

  /* ---------- Kamera-Modi ---------- */
  const CAM = { yaw: 0, pitch: 0, pos: null, speed: 0, joy: { x: 0, y: 0 }, follow: null, tour: null, h: 0, last: 0 };
  function setInputs(on) { const s = S.v.scene.screenSpaceCameraController; s.enableInputs = on; }
  function mode(m) {
    const c = C(), v = S.v; if (!v) return; S.mode = m; CAM.follow = null; CAM.tour && (CAM.tour.stop = true); CAM.tour = null; v.camera.lookAtTransform(c.Matrix4.IDENTITY);
    document.body.dataset.rxmode = m;
    try { applyGfx(); } catch (e) {}
    if (m === 'orbit' || m === 'free') { setInputs(true); return; }
    if (m === 'walk' || m === 'drone') {
      setInputs(false); const cg = v.camera.positionCartographic.clone();
      // Zielpunkt = Bildmitte am Boden
      let hit = centerHit(.62); if (hit && c.Cartesian3.distance(hit, v.camera.positionWC) > 2500) hit = null;
      const p = hit ? c.Cartographic.fromCartesian(hit) : cg;
      CAM.lon = p.longitude; CAM.lat = p.latitude; CAM.yaw = v.camera.heading; CAM.pitch = m === 'walk' ? c.Math.toRadians(2) : c.Math.toRadians(-22);
      CAM.h = null; CAM.agl = m === 'walk' ? 1.7 : 85; CAM.vel = 0; S.camGround = null; terrainTrack(); return;
    }
    if (m === 'vehicle' || m === 'chase') { setInputs(false); CAM.follow = window.RXLIFE && RXLIFE.nearestVehicle(); if (!CAM.follow) { S.mode = 'orbit'; setInputs(true); return 'Kein Fahrzeug in der Nähe.'; } return; }
    if (m === 'tour') { setInputs(true); tour(); return; }
    if (m === 'cine') { setInputs(false); const hit = centerHit(.5); if (!hit) { S.mode = 'orbit'; setInputs(true); return 'Kein Ziel im Bild.'; } CAM.cine = { t0: performance.now(), tgt: hit, h: v.camera.heading, r: Math.min(900, Math.max(250, c.Cartesian3.distance(hit, v.camera.position))) }; return; }
  }
  const scratch = {};
  function camTick(t) {
    const c = C(), v = S.v, dt = Math.min(.1, (t - (CAM.last || t)) / 1000); CAM.last = t; const m = S.mode;
    if (m === 'walk' || m === 'drone') {
      const run = CAM.joy.boost ? 2.6 : 1, sp = (m === 'walk' ? 1.45 : 14) * run;
      CAM.yaw += CAM.joy.x * dt * (m === 'walk' ? 1.4 : .9);
      const fwd = -CAM.joy.y * sp * dt + (m === 'drone' && !CAM.joy.hold ? 6 * dt : 0);
      const R = 6378137 * Math.cos(CAM.lat);
      let nlon = CAM.lon + Math.sin(CAM.yaw) * fwd / R, nlat = CAM.lat + Math.cos(CAM.yaw) * fwd / 6378137;
      const gNew = groundNow(new c.Cartographic(nlon, nlat));
      const gNow = CAM.h ?? gNew;
      if (gNow == null) { v.camera.setView({ destination: c.Cartesian3.fromRadians(CAM.lon, CAM.lat, (S.camGround ?? 600) + 300), orientation: { heading: CAM.yaw, pitch: -.5, roll: 0 } }); return; }
      if (m === 'walk' && gNew != null && gNow != null && gNew - gNow > 1.1) { nlon = CAM.lon; nlat = CAM.lat; }   // Wand / Hindernis
      else { CAM.lon = nlon; CAM.lat = nlat; if (gNew != null) CAM.h = gNow == null ? gNew : gNow + (gNew - gNow) * Math.min(1, dt * (m === 'walk' ? 8 : 1.5)); }
      if (S.camGround != null && Math.abs(CAM.h - S.camGround) > 80) CAM.h = S.camGround;   // nie unter/über die Stadt «springen»
      const base = CAM.h;
      v.camera.setView({ destination: c.Cartesian3.fromRadians(CAM.lon, CAM.lat, base + CAM.agl + (m === 'walk' ? Math.sin(t / 260) * .025 * Math.abs(CAM.joy.y) : 0)), orientation: { heading: CAM.yaw, pitch: CAM.pitch, roll: m === 'drone' ? -CAM.joy.x * .12 : 0 } });
    } else if ((m === 'vehicle' || m === 'chase') && CAM.follow) {
      const f = CAM.follow, M = RXLIFE.frameOf(f, scratch); if (!M) return;
      const eye = m === 'vehicle' ? new c.Cartesian3(.25, .35, 1.25) : new c.Cartesian3(-10.5, 0, 3.8);
      const look = m === 'vehicle' ? new c.Cartesian3(20, .35, 1.0) : new c.Cartesian3(8, 0, 1.2);
      const pe = c.Matrix4.multiplyByPoint(M, eye, new c.Cartesian3()), pl = c.Matrix4.multiplyByPoint(M, look, new c.Cartesian3());
      const dir = c.Cartesian3.normalize(c.Cartesian3.subtract(pl, pe, new c.Cartesian3()), new c.Cartesian3());
      const up = c.Ellipsoid.WGS84.geodeticSurfaceNormal(pe, new c.Cartesian3());
      if (!CAM.sm) CAM.sm = { p: pe.clone(), d: dir.clone() };
      const k = m === 'chase' ? Math.min(1, dt * 4) : 1; c.Cartesian3.lerp(CAM.sm.p, pe, k, CAM.sm.p); c.Cartesian3.lerp(CAM.sm.d, dir, Math.min(1, dt * 6), CAM.sm.d); c.Cartesian3.normalize(CAM.sm.d, CAM.sm.d);
      const right = c.Cartesian3.normalize(c.Cartesian3.cross(CAM.sm.d, up, new c.Cartesian3()), new c.Cartesian3()); const up2 = c.Cartesian3.cross(right, CAM.sm.d, new c.Cartesian3());
      v.camera.setView({ destination: CAM.sm.p, orientation: { direction: CAM.sm.d, up: up2 } });
    } else if (m === 'cine' && CAM.cine) {
      const k = (t - CAM.cine.t0) / 1000;   // langsame Kamerafahrt um das Ziel: Höhe und Abstand atmen mit
      v.camera.lookAt(CAM.cine.tgt, new c.HeadingPitchRange(CAM.cine.h + k * .05, c.Math.toRadians(-12 - 12 * (.5 + .5 * Math.sin(k * .07))), CAM.cine.r * (.75 + .3 * Math.sin(k * .04))));
    } else CAM.sm = null;
  }
  function centerHit(fy) { const v = S.v, c = C(); const px = new c.Cartesian2(v.canvas.clientWidth / 2, v.canvas.clientHeight * fy);
    try { if (v.scene.pickPositionSupported) { const p = v.scene.pickPosition(px); if (p) return p; } } catch (e) {}
    const ray = v.camera.getPickRay(px); return v.scene.globe ? v.scene.globe.pick(ray, v.scene) : null; }
  function dragLook() {   // Ziehen = umschauen (Fussgänger, Drohne)
    const c = C(), h = new c.ScreenSpaceEventHandler(S.v.canvas); let last = null;
    h.setInputAction(e => { last = e.position; }, c.ScreenSpaceEventType.LEFT_DOWN);
    h.setInputAction(() => { last = null; }, c.ScreenSpaceEventType.LEFT_UP);
    h.setInputAction(e => { if (!last || !(S.mode === 'walk' || S.mode === 'drone')) return; const dx = e.endPosition.x - last.x, dy = e.endPosition.y - last.y; last = e.endPosition;
      CAM.yaw += dx * .004; CAM.pitch = Math.max(-1.35, Math.min(.9, CAM.pitch - dy * .004)); }, c.ScreenSpaceEventType.MOUSE_MOVE);
  }
  const RXLIFE_EXCL = () => (window.RXLIFE ? RXLIFE.exclude() : []);

  /* ---------- Stadtbesichtigung Bern (echte Orte) ---------- */
  const BERN_TOUR = [
    ['Bundeshaus', 7.4441, 46.9466, 360, 0, -22, 'Sitz von Bundesrat und Parlament – die Kuppel ist 64 Meter hoch.'],
    ['Zytglogge', 7.4479, 46.9479, 160, 110, -18, 'Der Zeitglockenturm aus dem 13. Jahrhundert mit astronomischer Uhr.'],
    ['Berner Münster', 7.4511, 46.9472, 260, 200, -20, 'Grösste spätgotische Kirche der Schweiz, Turm 100,6 Meter.'],
    ['Nydeggbrücke', 7.4588, 46.9482, 280, 300, -16, 'Steinbogenbrücke von 1840 über die Aare.'],
    ['Rosengarten', 7.4605, 46.9517, 520, 230, -12, 'Der klassische Blick auf die Altstadt in der Aareschlaufe.'],
    ['Kirchenfeldbrücke', 7.4497, 46.9447, 420, 330, -20, 'Stahlbogenbrücke zwischen Altstadt und Kirchenfeld.'],
    ['Bahnhof Bern', 7.4391, 46.9490, 420, 60, -30, 'Zweitgrösster Bahnhof der Schweiz.'],
  ];
  /* Stadtflug: eine durchgehende, weiche Kamerafahrt (Catmull-Rom-Spline) durch alle Stationen statt Einzelsprüngen */
  async function tour() {
    const me = CAM.tour = { stop: false, i: 0 }, c = C(), v = S.v;
    const pts = [];
    for (const [n, lon, lat, r, h, p, txt] of BERN_TOUR) { const g = await groundAt(lon, lat), tgt = c.Cartesian3.fromDegrees(lon, lat, g + 15);
      const hd = c.Math.toRadians(h), pt = c.Math.toRadians(-p), enu = c.Transforms.eastNorthUpToFixedFrame(tgt), off = new c.Cartesian3(-Math.sin(hd) * Math.cos(pt) * r, -Math.cos(hd) * Math.cos(pt) * r, Math.sin(pt) * r);
      pts.push({ n, txt, tgt, pos: c.Matrix4.multiplyByPoint(enu, off, new c.Cartesian3()) }); if (me.stop) return; }
    const P = [pts[0], ...pts, pts[pts.length - 1]], cr = (a, b, d, e, t) => { const t2 = t * t, t3 = t2 * t, o = new c.Cartesian3();
      for (const k of ['x', 'y', 'z']) o[k] = .5 * (2 * b[k] + (-a[k] + d[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t2 + (-a[k] + 3 * b[k] - 3 * d[k] + e[k]) * t3); return o; };
    v.camera.flyTo({ destination: pts[0].pos, orientation: { direction: c.Cartesian3.normalize(c.Cartesian3.subtract(pts[0].tgt, pts[0].pos, new c.Cartesian3()), new c.Cartesian3()), up: c.Cartesian3.normalize(pts[0].pos, new c.Cartesian3()) }, duration: 3.5, easingFunction: c.EasingFunction.QUINTIC_IN_OUT });
    await new Promise(r => setTimeout(r, 3600)); if (me.stop) return;
    const SEG = 9, total = (pts.length - 1) * SEG, t0 = performance.now(); let cap = -1;
    await new Promise(res => { const f = () => { if (me.stop) return res(); const tt = Math.min(total, (performance.now() - t0) / 1000), u = tt / SEG, i = Math.min(pts.length - 2, Math.floor(u)), k = u - i, e = k * k * (3 - 2 * k) * .35 + k * .65;
        const pos = cr(P[i].pos, P[i + 1].pos, P[i + 2].pos, P[i + 3].pos, e), tgt = cr(P[i].tgt, P[i + 1].tgt, P[i + 2].tgt, P[i + 3].tgt, e);
        const g = groundNow(c.Cartographic.fromCartesian(pos)); const cg = c.Cartographic.fromCartesian(pos); if (g != null && cg.height < g + 40) { cg.height = g + 40; c.Cartographic.toCartesian(cg, c.Ellipsoid.WGS84, pos); }
        const dir = c.Cartesian3.normalize(c.Cartesian3.subtract(tgt, pos, new c.Cartesian3()), new c.Cartesian3()), upG = c.Cartesian3.normalize(pos, new c.Cartesian3()), right = c.Cartesian3.normalize(c.Cartesian3.cross(dir, upG, new c.Cartesian3()), new c.Cartesian3()), up = c.Cartesian3.cross(right, dir, new c.Cartesian3());
        v.camera.setView({ destination: pos, orientation: { direction: dir, up } });
        const near = Math.round(u); if (near !== cap && pts[near]) { cap = near; me.i = near + 1; window.RXUI && RXUI.caption(pts[near].n, pts[near].txt); }
        if (tt >= total) return res(); requestAnimationFrame(f); }; f(); });
    if (!me.stop) { window.RXUI && RXUI.caption('Stadtflug beendet', ''); S.mode = 'orbit'; }
  }
  /* Rendering pausieren, solange ein Raum die Erde verdeckt (spart Akku auf dem iPhone) */
  function pause(on) { const v = S.v; if (!v) return;
    if (on) { clearTimeout(pause.t); pause.t = setTimeout(() => { v.useDefaultRenderLoop = false; S.paused = true;
        // Mobil: verdeckte Erde gibt ihren Kachel- und Grafikspeicher frei, damit Garage und andere Räume genug Platz haben
        if (mobile && S.tiles && !S.lost) try { S.tiles.show = false; v.scene.render(); S.tiles.trimLoadedTiles(); v.scene.render(); } catch (e) {} }, 900); }
    else { clearTimeout(pause.t); S.paused = false; if (S.tiles && !S.tiles.show) S.tiles.show = true; v.useDefaultRenderLoop = true; } }

  /* ---------- Diagnose ---------- */
  function diag() {
    const c = C(), v = S.v; const o = { build: BUILD, engine: 'Cesium ' + VER, source: S.source, ready: S.ready, mode: S.mode, gfx: (PROFILES[pick] || {}).name, gfxAdapt: adapt, fps: S.fps, errors: S.errors.slice(-6), mem: { MB: Math.round((MEM.used || 0) / 1048576), spitzeMB: Math.round(MEM.peak / 1048576), budgetMB: Math.round(MEM.budget / 1048576), k: MEM.k, note: MEM.note }, guard: { abstuerze: GUARD.crashes, sicher: GUARD.safe, halt: GUARD.hold }, lost: !!S.lost };
    if (!v) return o;
    const cg = v.camera.positionCartographic; o.lon = +c.Math.toDegrees(cg.longitude).toFixed(5); o.lat = +c.Math.toDegrees(cg.latitude).toFixed(5);
    o.heightEllipsoid = Math.round(cg.height); o.heightASL = Math.round(cg.height - GEOID_CH);
    const g = (S.mode === 'walk' || S.mode === 'drone') && CAM.h != null ? CAM.h : groundNow(cg);
    o.groundASL = g != null ? Math.round(g - GEOID_CH) : null; o.heightAGL = g != null ? +(cg.height - g).toFixed(1) : null; o.sight = S.sight || null; o.viewTries = S.lastLook ? S.lastLook.tries : 0; o.clearRuns = S.clearRuns || 0; o.under = S.under ?? null;
    o.heading = Math.round(c.Math.toDegrees(v.camera.heading)); o.pitch = Math.round(c.Math.toDegrees(v.camera.pitch));
    o.tiles = S.tileStats || null; o.tilesLoaded = S.tiles ? S.tiles.tilesLoaded : null; o.gl = (() => { try { const gl = v.scene.context._gl, e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return '?'; } })();
    o.resolution = +v.resolutionScale.toFixed(2); o.sse = S.tiles ? S.tiles.maximumScreenSpaceError : null;
    o.weather = S.wx ? { status: S.wx.status, place: S.wx.place, temp: S.wx.temp, code: S.wx.code, rain: S.wx.rain, snowDepth: S.wx.depth, vis: S.wx.vis } : null;
    o.look = S.look; o.sunAlt = +S.sun.toFixed(1);
    if (window.RXLIFE) Object.assign(o, RXLIFE.stats());
    return o;
  }

  window.RX = { GUARD, MEM, IOS, groundNow, boot, look, mode, tour, pause, diag, groundAt, weather, applyGfx, get S() { return S; }, get viewer() { return S.v; }, get profile() { return pick; }, PROFILES,
    setGfx: p => { if (PROFILES[p]) { pick = p; localStorage.setItem('rx_gfx', p); adapt = { scale: 1, lifeK: 1, low: 0, high: 0, note: '' }; applyGfx(); clouds(); window.RXLIFE && RXLIFE.reset(); } },
    get adapt() { return adapt; }, joy: CAM.joy, cam: CAM, now, HOME, GEOID_CH, err, mobile, API };
})();
