/* WORLD ENGINE · Ebene SPACE: der Planet
   Tag: NASA Blue Marble · Nacht: NASA Black Marble (echte Stadtlichter) · Ozeane mit Sonnenglanz (Wassermaske Natural Earth)
   Echte Tag-/Nachtgrenze aus dem Sonnenstand · Wolken (stilisiert, bewegt) · Atmosphäre mit Dämmerungsfarben
   Sterne aus dem HYG-Katalog · Mond mit echter Phase · Sonne */
import { THREE } from './engine.js';
import { ecef, starDir, moonPosition, R } from './geo.js';

const DATA = 'data/world/';
const NOISE = `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/* Kugel direkt in ECEF (z = Norden), UV = Länge/Breite für Equirektangular-Bilder */
function sphere(radius, seg = 192) {
  const rows = seg / 2, pos = [], uv = [], idx = [];
  for (let j = 0; j <= rows; j++) { const lat = 90 - 180 * j / rows;
    for (let i = 0; i <= seg; i++) { const lon = -180 + 360 * i / seg, p = ecef(lat, lon, radius - R); pos.push(...p); uv.push(i / seg, 1 - j / rows); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

export async function createGlobe(ctx) {
  const { earthGroup, sky, texture, trackGeometry } = ctx;
  const hi = ctx.tier === 'hoch';
  const fallbackTex = color => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(c); t.userData.shared = true; return t; };
  const [day, night, water, moonTex] = await Promise.all([
    texture(DATA + (hi ? 'earth-day-4096.jpg' : 'earth-day-2048.jpg')), texture(DATA + 'earth-night-2048.jpg', { srgb: false }),
    texture(DATA + 'earth-water-2048.png', { srgb: false }), texture(DATA + 'moon-1024.jpg'),
  ]);
  const status = { tag: !!day, nacht: !!night, wasser: !!water, mond: !!moonTex };

  const U = {
    dayMap: { value: day || fallbackTex('#26476b') }, nightMap: { value: night || fallbackTex('#000') }, waterMap: { value: water || fallbackTex('#fff') },
    sunDir: { value: new THREE.Vector3(1, 0, 0) }, camPos: { value: new THREE.Vector3() }, time: { value: 0 }, clouds: { value: .55 }, analysis: { value: 0 }, nightBoost: { value: 1 },
  };
  /* ---------- Oberfläche ---------- */
  const earthMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `
    varying vec3 vP; varying vec2 vUv;
    void main(){ vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `
    uniform sampler2D dayMap, nightMap, waterMap; uniform vec3 sunDir, camPos; uniform float time, clouds, analysis, nightBoost;
    varying vec3 vP; varying vec2 vUv;` + NOISE + `
    float cloudField(vec3 n){                                     /* gleiche Formel wie die Wolkenschicht – für Schatten */
      float lat = n.z;
      vec3 q = n * 3.2 + vec3(time * .006, 0., 0.);
      float w = fbm(q + fbm(q * 1.7) * 1.4);
      float band = .55 + .25 * cos(lat * 6.2) + .2 * smoothstep(.3, .8, abs(lat));
      return smoothstep(.56 - clouds * .18, .78, w * band + .12); }
    void main(){
      vec3 N = normalize(vP), V = normalize(camPos - vP), L = normalize(sunDir);
      float ndl = dot(N, L), day = smoothstep(-.08, .14, ndl);
      vec3 dc = texture2D(dayMap, vUv).rgb;
      float water = smoothstep(.35, .65, texture2D(waterMap, vUv).r);   /* Maske: hell = Wasser (Natural Earth) */
      float cs = cloudField(normalize(N + L * .006)) * .55;   /* Wolkenschatten */
      vec3 col = dc * (.012 + 1.15 * max(ndl, 0.) * (1. - cs));
      /* Dämmerung: warmes Licht an der Tag-/Nachtgrenze */
      float dusk = exp(-pow(ndl * 7., 2.));
      col += dc * vec3(1., .45, .2) * dusk * .35;
      /* Ozean: Sonnenglanz mit Fresnel */
      vec3 H = normalize(L + V); float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
      col += vec3(1., .93, .8) * pow(max(dot(N, H), 0.), 600.) * .55 * water * day * (1. - cs);
      col += vec3(.06, .12, .2) * fr * water * day;
      /* Nachtlichter: echte Stadtbeleuchtung, nur auf der Nachtseite, gedämpft durch Wolken */
      float snow = smoothstep(.5, .75, dot(dc, vec3(.33))) * (1. - smoothstep(.05, .15, max(dc.r, max(dc.g, dc.b)) - min(dc.r, min(dc.g, dc.b))));
      float lights = smoothstep(.3, .95, texture2D(nightMap, vUv).r) * (1. - snow) * (1. - water);   /* Mondlicht auf Schnee/Eis ist kein Stadtlicht */   /* Black Marble enthält Mondlicht-Grundhelligkeit – nur echte Lichter */
      col += dc * vec3(.35, .45, .7) * .02 * (1. - day);                 /* schwaches Mondlicht */
      col += vec3(1., .68, .36) * pow(lights, 1.3) * 1.9 * nightBoost * (1. - smoothstep(-.18, .04, ndl)) * (1. - cs * 1.4);
      /* Atmosphärischer Dunst zum Rand hin */
      float mu = max(dot(N, V), 0.), haze = pow(1. - mu, 3.2);
      vec3 hazeCol = mix(vec3(.35, .6, 1.), vec3(1., .55, .3), dusk);
      col = mix(col, hazeCol * max(day, .04), haze * .55);
      /* Analyse: holografische Tönung */
      vec3 holo = vec3(.3, .85, 1.) * (.12 + .5 * pow(1. - mu, 2.)) + vec3(.2, .7, 1.) * step(.985, fract(vUv.x * 36.)) * .25 + vec3(.2, .7, 1.) * step(.985, fract(vUv.y * 18.)) * .25;
      col = mix(col, holo + col * .25, analysis);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const earth = new THREE.Mesh(trackGeometry(sphere(R, 256)), earthMat); earth.name = 'erde'; earth.renderOrder = 0;
  earthGroup.add(earth);

  /* ---------- Wolkenschicht (eigene Kugel 9 km höher: Tiefe und Parallaxe) ---------- */
  const cloudMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `
    varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 sunDir, camPos; uniform float time, clouds, analysis; varying vec3 vP;` + NOISE + `
    void main(){
      vec3 N = normalize(vP), L = normalize(sunDir), V = normalize(camPos - vP);
      float lat = N.z; vec3 q = N * 3.2 + vec3(time * .006, 0., 0.);
      float w = fbm(q + fbm(q * 1.7) * 1.4), band = .55 + .25 * cos(lat * 6.2) + .2 * smoothstep(.3, .8, abs(lat));
      float a = smoothstep(.56 - clouds * .18, .78, w * band + .12);
      float ndl = dot(N, L), lit = smoothstep(-.12, .3, ndl);
      vec3 c = mix(vec3(.08, .1, .14), vec3(1.), lit) * (.85 + .15 * fbm(q * 6.));
      c = mix(c, vec3(1., .6, .4), exp(-pow(ndl * 6., 2.)) * .5);
      float edge = pow(max(dot(N, V), 0.), .35);
      gl_FragColor = vec4(c, a * .92 * edge * (1. - analysis * .7));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const cloudMesh = new THREE.Mesh(trackGeometry(sphere(R + 9000, 192)), cloudMat); cloudMesh.renderOrder = 2; earthGroup.add(cloudMesh);

  /* ---------- Atmosphäre (Rand): Rayleigh-Blau, Dämmerung orange ---------- */
  const atmMat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: `
    varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 sunDir, camPos; varying vec3 vP;
    void main(){
      vec3 N = normalize(vP), V = normalize(vP - camPos), L = normalize(sunDir);
      float rim = pow(1. - abs(dot(N, -V)), 2.6);
      float sunSide = smoothstep(-.35, .4, dot(N, L));
      float dusk = exp(-pow(dot(N, L) * 4., 2.));
      vec3 c = mix(vec3(.25, .5, 1.), vec3(1., .5, .25), dusk * .8) * rim * (sunSide * 1.6 + .05);
      c += vec3(1., .8, .6) * pow(max(dot(V, L), 0.), 12.) * rim * .6;    /* Vorwärtsstreuung gegen die Sonne */
      gl_FragColor = vec4(c, 1.);
    }` });
  const atm = new THREE.Mesh(trackGeometry(sphere(R * 1.028, 128)), atmMat); atm.renderOrder = 3; earthGroup.add(atm);

  /* ---------- Himmel: Sterne, Mond, Sonne (nur Drehung) ---------- */
  const skyGroup = new THREE.Group(); skyGroup.matrixAutoUpdate = false; sky.add(skyGroup);
  let stars = null, starData = null;
  try { starData = await (await fetch(DATA + 'stars.json')).json(); } catch (e) {}
  status.sterne = !!starData;
  const starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { fade: { value: 1 }, px: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float mag; attribute vec3 tint; uniform float px; varying vec3 vC; varying float vA;
      void main(){ vC = tint; vA = clamp(1.25 - mag * .2, .12, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = max(1., (4.2 - mag * .55)) * px; }`,
    fragmentShader: `uniform float fade; varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * vA * fade * exp(-r * 2.5), 1.); }` });
  function buildStars(date) {
    if (!starData) return;
    const pos = new Float32Array(starData.length * 3), mag = new Float32Array(starData.length), tint = new Float32Array(starData.length * 3);
    starData.forEach(([ra, dec, m, ci], i) => { const d = starDir(ra, dec, date); pos.set([d[0] * 1e8, d[1] * 1e8, d[2] * 1e8], i * 3); mag[i] = m;
      const t = Math.max(-.4, Math.min(2, ci)); tint.set([t > .6 ? 1 : .75 + t * .4, .85 + Math.min(.15, (1 - Math.abs(t - .6)) * .15), t < .3 ? 1 : 1.1 - t * .45], i * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('mag', new THREE.BufferAttribute(mag, 1)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    if (stars) { stars.geometry.dispose(); stars.geometry = g; } else { stars = new THREE.Points(g, starMat); skyGroup.add(stars); }
  }
  buildStars(ctx.time);
  /* Mond: Richtung aus der Ephemeride, richtige Winkelgrösse, von der echten Sonne beleuchtet */
  const moonMat = new THREE.ShaderMaterial({ uniforms: { map: { value: moonTex || fallbackTex('#999') }, sunDir: U.sunDir }, vertexShader: `
    varying vec3 vN; varying vec2 vUv; void main(){ vN = normalize(position); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 sunDir; varying vec3 vN; varying vec2 vUv;
      void main(){ float l = smoothstep(-.02, .2, dot(normalize(vN), normalize(sunDir))); vec3 c = texture2D(map, vUv).rgb * (l * 1.25 + .012); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }` });
  const moonDist = 5e7, moon = new THREE.Mesh(sphere(R, 64), moonMat);
  moon.scale.setScalar(moonDist * 1737 / 384400 / R); skyGroup.add(moon);
  /* Sonne: helles Zentrum mit weichem Schein */
  const sunMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff2dc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const sun = new THREE.Sprite(sunMat); sun.scale.setScalar(9e6); skyGroup.add(sun);

  let lastStars = 0;
  const v3 = new THREE.Vector3();
  return {
    name: 'globus', status, uniforms: U, earth, clouds: cloudMesh,
    update(c) {
      const sp = ecef(c.sun.lat, c.sun.lon); U.sunDir.value.set(sp[0], sp[1], sp[2]).normalize();
      /* Kamera in ECEF für die Shader */
      const inv = new THREE.Matrix4().copy(c.earthGroup.matrix).invert(); v3.copy(c.camera.position).applyMatrix4(inv); U.camPos.value.copy(v3);
      U.time.value = performance.now() / 1000;
      /* Himmel dreht wie die Erde (ohne Verschiebung) */
      skyGroup.matrix.extractRotation(c.earthGroup.matrix); skyGroup.matrixWorldNeedsUpdate = true;
      if (performance.now() - lastStars > 60000) { buildStars(c.time); lastStars = performance.now(); }
      const m = moonPosition(c.time), md = ecef(m.lat, m.lon); const mdn = Math.hypot(...md);
      moon.position.set(md[0] / mdn * moonDist, md[1] / mdn * moonDist, md[2] / mdn * moonDist);
      sun.position.copy(U.sunDir.value).multiplyScalar(9e7);
      /* Sterne verblassen am Taghimmel (nur in Bodennähe) */
      const dayHere = Math.max(0, Math.min(1, (U.sunDir.value.dot(v3.clone().normalize()) + .1) * 4));
      starMat.uniforms.fade.value = c.alt > 80000 ? 1 : 1 - dayHere;
      cloudMesh.visible = c.alt > 2500;
    },
    dispose(c) { c.freeObject(skyGroup); [earth, cloudMesh, atm].forEach(o => c.freeObject(o)); },
  };
}

function glowTexture() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.08, 'rgba(255,250,235,.95)'); gr.addColorStop(.25, 'rgba(255,220,170,.25)'); gr.addColorStop(1, 'rgba(255,200,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s); const t = new THREE.CanvasTexture(c); return t;
}
