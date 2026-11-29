/* JARVIS · 3D-Städte
   Fotorealistische Google-3D-Kacheln über Cesium ion (Gratis-Community-Konto des Boss).
   Der Token liegt nur in Vercel (CESIUM_TOKEN) und ist bei Cesium auf azzyno.github.io beschränkt.
   Ehrlich: Die Kacheln sind bei Tag fotografiert. "Abend" und "Nacht" sind Farbfilter, kein echtes Licht. */
(() => {
  const API = 'https://jarvis-iota-weld.vercel.app/api/';
  const VER = '1.124';
  const BASE = `https://cesium.com/downloads/cesiumjs/releases/${VER}/Build/Cesium/`;
  const mobile = matchMedia('(max-width:700px)').matches;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const el = document.createElement('section');
  el.id = 'city3d';
  el.innerHTML = `<div id="c3v"></div>
    <div class="c3top">
      <div class="c3t"><small>3D · fotorealistisch</small><b id="c3n">–</b></div>
      <button id="c3x" aria-label="Schliessen">✕</button>
    </div>
    <div id="c3msg"></div>
    <div class="c3bot">
      <div class="c3bar">
        <button data-l="tag" class="on">Tag</button><button data-l="abend">Abend</button><button data-l="nacht">Nacht</button>
        <button id="c3orb" title="Langsam umkreisen">⟳</button><button id="c3top" title="Von oben">⊙</button>
      </div>
      <form id="c3f"><input id="c3q" placeholder="Ort, Adresse, Gebäude …" autocomplete="off" enterkeyhint="go"><button aria-label="Fliegen">→</button></form>
      <div class="c3note">Abend/Nacht sind Farbfilter – die 3D-Aufnahmen selbst sind bei Tag fotografiert.</div>
    </div>`;
  document.body.appendChild(el);

  let viewer = null, tileset = null, grade = null, booting = null, look = 'tag', orbit = null, here = null;
  const msg = (t, keep) => { const m = $('#c3msg'); m.innerHTML = t || ''; m.classList.toggle('on', !!t); if (t && !keep) setTimeout(() => m.classList.remove('on'), 4200); };

  const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Cesium konnte nicht geladen werden')); document.head.appendChild(s); });
  const loadCss = href => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };

  async function token() {
    let t = sessionStorage.getItem('jv-ces'); if (t) return t;
    const r = await fetch(API + 'os?a=cesium'); const d = await r.json().catch(() => ({}));
    if (!d.token) throw Object.assign(new Error('VERBINDUNG ERFORDERLICH · In Vercel fehlt noch CESIUM_TOKEN.'), { setup: true });
    sessionStorage.setItem('jv-ces', d.token); return d.token;
  }

  const GRADE = `
    uniform sampler2D colorTexture; uniform float u_mode; in vec2 v_textureCoordinates;
    void main() {
      vec4 c = texture(colorTexture, v_textureCoordinates); vec3 col = c.rgb;
      float l = dot(col, vec3(.299, .587, .114));
      if (u_mode > 1.5) {                       // Nacht: kühles Blau, helle Flächen glimmen warm
        vec3 base = vec3(.035, .06, .13) + vec3(.10, .16, .30) * l * l * 1.6;
        float glow = smoothstep(.58, .9, l);
        col = base + vec3(1., .74, .42) * glow * .42;
      } else if (u_mode > .5) {                 // Abend: goldenes, tiefes Licht
        col = mix(col, col * vec3(1.18, .86, .64), .62);
        col = mix(col, vec3(.10, .07, .16), .18 * (1. - l));
        col *= .9;
      }
      out_FragColor = vec4(col, c.a);
    }`;

  async function boot() {
    if (viewer) return viewer;
    if (booting) return booting;
    booting = (async () => {
      msg('Lade 3D-Welt …', true);
      const tk = await token();
      window.CESIUM_BASE_URL = BASE;
      loadCss(BASE + 'Widgets/widgets.css');
      await loadScript(BASE + 'Cesium.js');
      const C = window.Cesium;
      C.Ion.defaultAccessToken = tk;
      viewer = new C.Viewer('c3v', {
        globe: false, baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false,
        navigationHelpButton: false, animation: false, timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
        requestRenderMode: true, maximumRenderTimeChange: Infinity, msaaSamples: mobile ? 1 : 4,
      });
      const dpr = devicePixelRatio || 1;
      viewer.useBrowserRecommendedResolution = false;          // volle Retina-Schärfe …
      viewer.resolutionScale = Math.min(dpr, mobile ? 2 : 2.5) / dpr;   // … aber nicht mehr, als das iPhone flüssig schafft
      const sc = viewer.scene;
      sc.skyAtmosphere.show = true; sc.fog.enabled = true; sc.backgroundColor = C.Color.fromCssColorString('#05070c');
      sc.screenSpaceCameraController.enableCollisionDetection = true;
      tileset = await C.createGooglePhotorealistic3DTileset(undefined, { maximumScreenSpaceError: mobile ? 10 : 6, cacheBytes: (mobile ? 384 : 1024) * 1024 * 1024 });
      tileset.tileFailed.addEventListener(() => msg('Einige Kacheln fehlen – Verbindung oder Kontingent prüfen.'));
      sc.primitives.add(tileset);
      grade = sc.postProcessStages.add(new C.PostProcessStage({ fragmentShader: GRADE, uniforms: { u_mode: () => look === 'nacht' ? 2 : look === 'abend' ? 1 : 0 } }));
      ['mousedown', 'touchstart', 'wheel'].forEach(e => viewer.canvas.addEventListener(e, () => stopOrbit(), { passive: true }));
      msg('');
      return viewer;
    })();
    try { return await booting; } catch (e) { booting = null; throw e; }
  }

  async function elevation(lat, lon) {
    try { const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`); const d = await r.json(); return (d.elevation && d.elevation[0]) || 0; } catch (e) { return 0; }
  }
  async function find(ort) {
    const C = window.Cesium;
    try { const g = new C.IonGeocoderService({ scene: viewer.scene }); const r = await g.geocode(ort); if (r && r.length) { const d = r[0].destination; const cg = d instanceof C.Rectangle ? C.Rectangle.center(d) : C.Cartographic.fromCartesian(d); return { name: r[0].displayName.split(',').slice(0, 2).join(','), lon: C.Math.toDegrees(cg.longitude), lat: C.Math.toDegrees(cg.latitude) }; } } catch (e) {}
    if (window.APP && APP.geo) { const o = await APP.geo(ort); return { name: o.name, lon: o.lon, lat: o.lat }; }
    throw new Error('Ort nicht gefunden');
  }

  async function fly({ lon, lat, name, range = 900, pitch = -32, heading = 20, dur = 3.2 }) {
    const C = window.Cesium;
    const h = await elevation(lat, lon);
    here = { lon, lat, h, range, pitch, heading };
    $('#c3n').textContent = name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
    const center = C.Cartesian3.fromDegrees(lon, lat, h + 30);
    stopOrbit();
    viewer.camera.flyToBoundingSphere(new C.BoundingSphere(center, 60), { offset: new C.HeadingPitchRange(C.Math.toRadians(heading), C.Math.toRadians(pitch), range), duration: dur });
    viewer.scene.requestRender();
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

  function setLook(l) {
    look = ['tag', 'abend', 'nacht'].includes(l) ? l : 'tag';
    el.querySelectorAll('[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === look));
    el.dataset.look = look;
    if (viewer) { const C = window.Cesium, sa = viewer.scene.skyAtmosphere; sa.brightnessShift = look === 'nacht' ? -0.85 : look === 'abend' ? -0.25 : 0; sa.hueShift = look === 'abend' ? -0.05 : 0; viewer.scene.requestRender(); }
  }

  async function open(o = {}) {
    el.classList.add('on'); document.body.classList.add('in3d');
    try {
      await boot();
      if (viewer && !viewer.useDefaultRenderLoop) viewer.useDefaultRenderLoop = true;
      if (o.look) setLook(o.look);
      let p = o.lon != null ? { lon: o.lon, lat: o.lat, name: o.name } : await find(o.ort || 'Bundeshaus Bern');
      await fly(Object.assign(p, o.range ? { range: o.range } : {}));
      return p;
    } catch (e) {
      msg(e.setup ? `<b>VERBINDUNG ERFORDERLICH</b><br>Cesium-Token fehlt noch in Vercel (CESIUM_TOKEN).` : `<b>3D nicht verfügbar</b><br>${esc(/fetch/i.test(e.message) ? 'Keine Verbindung zum Server – bitte nochmals versuchen.' : e.message)}`, true);
      throw e;
    }
  }
  function close() {
    stopOrbit(); el.classList.remove('on'); document.body.classList.remove('in3d');
    if (viewer) viewer.useDefaultRenderLoop = false;     // Akku schonen
  }

  $('#c3x').onclick = close;
  el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => setLook(b.dataset.l));
  $('#c3orb').onclick = () => orbit ? stopOrbit() : startOrbit();
  $('#c3top').onclick = () => { if (here) fly({ lon: here.lon, lat: here.lat, name: $('#c3n').textContent, range: 1400, pitch: -88, heading: 0, dur: 2 }); };
  $('#c3f').onsubmit = async e => {
    e.preventDefault(); const q = $('#c3q').value.trim(); if (!q || !viewer) return; $('#c3q').blur();
    try { const p = await find(q); await fly(p); $('#c3q').value = ''; } catch (er) { msg('Nicht gefunden: ' + esc(q)); }
  };

  window.CITY3D = { open, close, look: setLook };
  if (window.APP && APP.tools) APP.tools.jarvis_city_3d = async ({ ort, look: l } = {}) => {
    const p = await open({ ort, look: l });
    return JSON.stringify({ gezeigt: p.name, look: l || look, hinweis: 'Fotorealistische 3D-Kacheln (Google über Cesium ion). Abend/Nacht sind Farbfilter.' });
  };
  const q = new URLSearchParams(location.search).get('3d');
  if (q != null) setTimeout(() => open({ ort: q || 'Bundeshaus Bern' }).catch(() => {}), 400);
})();
