/* WORLD ENGINE · Atmosphäre: Sonnenlicht und Schatten, Himmel am Boden, Dunst/Nebel, Regen und Schnee, Tag/Nacht für Stadt und Fahrzeuge.
   Wetter des betrachteten Ortes (nicht des eigenen Standorts) steuert Regen, Schnee, Nebel und Nässe. */
import { THREE } from './engine.js';
import { ecef, sunElevation } from './geo.js';

export function createAtmosphere(ctx, { tier }) {
  const { scene, sky, earthGroup } = ctx;
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = tier !== 'sparsam';
  const sz = tier === 'hoch' ? 2048 : 1024; sun.shadow.mapSize.set(sz, sz); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a5040, .9);
  scene.add(sun, sun.target, hemi);

  /* Himmelskuppel: sichtbar in der Atmosphäre, verschwindet im All */
  const domeU = { sunDir: { value: new THREE.Vector3(0, 1, 0) }, alt: { value: 0 }, day: { value: 1 }, haze: { value: 0 }, overcast: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5e8, 32, 16), new THREE.ShaderMaterial({ uniforms: domeU, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 sunDir; uniform float alt, day, haze, overcast; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float e = d.y, s = max(0., dot(d, normalize(sunDir)));
        float sunEl = normalize(sunDir).y;
        vec3 zen = mix(vec3(.018, .026, .06), vec3(.16, .36, .72), day), hor = mix(vec3(.09, .085, .11), vec3(.66, .78, .92), day);
        float dusk = smoothstep(.3, .0, abs(sunEl)) * smoothstep(-.25, .0, sunEl);
        hor = mix(hor, vec3(1., .55, .3), dusk * pow(max(0., dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sunDir.x, 0., sunDir.z)))), 2.) * .9);
        vec3 c = mix(hor, zen, pow(clamp(e, 0., 1.), .45));
        c += vec3(1., .85, .6) * (pow(s, 600.) * 8. + pow(s, 12.) * .35 * (1. - overcast)) * step(-.05, sunEl);
        vec3 grey = mix(vec3(.04, .045, .05), vec3(.62, .65, .68), day);
        c = mix(c, grey * (.85 + .15 * e), overcast * .85);
        c = mix(c, mix(vec3(.06), vec3(.78, .8, .82), day), haze);
        float a = clamp(1. - alt / 70000., 0., 1.) * (.12 + .88 * max(day, overcast * .3 + haze * .5));
        a *= smoothstep(-.35, .02, e);
        gl_FragColor = vec4(c, a);
      }` }));
  dome.renderOrder = 10; dome.frustumCulled = false; sky.add(dome);

  /* Niederschlag: Partikel um die Kamera, nur in Bodennähe */
  const N = tier === 'hoch' ? 9000 : tier === 'ausgewogen' ? 5000 : 2200, BOX = 70;
  const pos = new Float32Array(N * 6), seed = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const x = (Math.random() - .5) * BOX, y = Math.random() * BOX, z = (Math.random() - .5) * BOX; pos.set([x, y, z, x, y, z], i * 6); seed.set([0, 1], i * 2); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(N * 2).map((_, i) => i % 2), 1));
  const precipU = { time: { value: 0 }, origin: { value: new THREE.Vector3() }, kind: { value: 0 }, amount: { value: 0 }, light: { value: 1 } };
  const precip = new THREE.LineSegments(pg, new THREE.ShaderMaterial({ uniforms: precipU, transparent: true, depthWrite: false,
    vertexShader: `uniform float time, kind, amount; uniform vec3 origin; attribute float aEnd; varying float vA;
      void main(){
        vec3 p = position; float sp = kind > .5 ? 1.2 : 9.;
        p.y = mod(p.y - time * sp - origin.y, ${BOX}.) ;
        if (kind > .5) { p.x += sin(time * .8 + position.z) * .6; p.z += cos(time * .6 + position.x) * .6; }
        p.x = mod(p.x - origin.x + ${BOX / 2}., ${BOX}.) - ${BOX / 2}.; p.z = mod(p.z - origin.z + ${BOX / 2}., ${BOX}.) - ${BOX / 2}.;
        p += origin - vec3(0., ${BOX / 2}., 0.);
        if (aEnd > .5) p.y += kind > .5 ? .05 : .45;
        if (kind > .5 && aEnd > .5) p.x += .05;
        vA = step(fract(position.x * 13.7 + position.z * 7.3), amount);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: 'uniform float kind, light; varying float vA; void main(){ if (vA < .5) discard; gl_FragColor = vec4(vec3(.8, .85, .9) * light, kind > .5 ? .9 : .32); }' }));
  precip.frustumCulled = false; precip.visible = false; scene.add(precip);

  let weather = { art: 'klar', menge: 0, quelle: null, stand: null, sim: false };
  let night = 0, envT = 0, lastEnvKey = '';
  const pmrem = new THREE.PMREMGenerator(ctx.renderer);
  const envScene = new THREE.Scene(); const envDome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), dome.material.clone()); envDome.material.uniforms = { sunDir: domeU.sunDir, alt: { value: 0 }, day: domeU.day, haze: domeU.haze, overcast: domeU.overcast }; envDome.material.depthTest = true; envScene.add(envDome);
  const groundEnv = new THREE.Mesh(new THREE.CircleGeometry(10, 24).rotateX(-Math.PI / 2).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0x2a2a28 })); envScene.add(groundEnv);
  let envRT = null;
  const S = new THREE.Vector3(), M3 = new THREE.Matrix3();

  const api = {
    name: 'atmosphaere', sun, hemi, uniforms: domeU,
    setWeather(w) { weather = { ...weather, ...w }; envT = 0; },
    get weather() { return weather; },
    get night() { return night; },
    update(c) {
      /* Sonnenrichtung im lokalen Bezugssystem */
      const sp = ecef(c.sun.lat, c.sun.lon); M3.setFromMatrix4(earthGroup.matrix); S.set(sp[0], sp[1], sp[2]).applyMatrix3(M3).normalize();
      domeU.sunDir.value.copy(S); domeU.alt.value = Math.max(0, c.alt);
      const el = sunElevation(c.time, c.view.lat, c.view.lon);
      const day = THREE.MathUtils.smoothstep(el, -7, 6); domeU.day.value = day; night = 1 - THREE.MathUtils.smoothstep(el, -4, 3);
      const art = weather.art, m = weather.menge || 0;
      const overcast = art === 'regen' || art === 'schnee' || art === 'bedeckt' ? .9 : art === 'bewoelkt' ? .5 : art === 'nebel' ? .7 : 0;
      const kk = Math.min(1, (c.dt || .016) * 1.5); domeU.overcast.value += (overcast - domeU.overcast.value) * kk;
      domeU.haze.value += ((art === 'nebel' ? .85 : 0) - domeU.haze.value) * kk;
      /* Licht: Farbe und Stärke folgen der Sonnenhöhe, bei Bewölkung weich */
      const warm = THREE.MathUtils.smoothstep(el, 0, 25);
      sun.color.setRGB(1, .62 + .36 * warm, .38 + .58 * warm);
      sun.intensity = Math.max(0, THREE.MathUtils.smoothstep(el, -2, 10)) * 3.2 * (1 - domeU.overcast.value * .8);
      hemi.intensity = .2 + day * (1.0 + domeU.overcast.value * .4);
      hemi.color.setRGB(.42 + .33 * day, .5 + .32 * day, .78 + .12 * day);
      const target = new THREE.Vector3(0, 0, 0);    /* Kameraziel liegt am Ursprung des Bezugssystems (± Rebasing) */
      const tl = ctx.frame.toLocal(...ecef(c.view.lat, c.view.lon, c.view.h)); target.set(tl[0], tl[2], -tl[1]);
      const box = THREE.MathUtils.clamp(c.view.range * 1.1, 60, 700);
      sun.target.position.copy(target); sun.position.copy(target).addScaledVector(S.y > .05 ? S : S.clone().setY(.05).normalize(), 1500);
      sun.shadow.camera.left = sun.shadow.camera.bottom = -box; sun.shadow.camera.right = sun.shadow.camera.top = box; sun.shadow.camera.near = 500; sun.shadow.camera.far = 2800; sun.shadow.camera.updateProjectionMatrix();
      sun.castShadow = tier !== 'sparsam' && c.alt < 3000 && el > 1;
      /* Dunst/Nebel in Bodennähe */
      const fogCol = new THREE.Color().setRGB(.55 * day + .03, .62 * day + .035, .72 * day + .05).lerp(new THREE.Color(.62 * day + .05, .64 * day + .05, .66 * day + .06), domeU.overcast.value);
      if (c.alt < 30000) { const dens = art === 'nebel' ? 1 / 380 : (art === 'regen' || art === 'schnee') ? 1 / 2600 : 1 / 26000; scene.fog = scene.fog || new THREE.FogExp2(0, 0); scene.fog.color.copy(fogCol); scene.fog.density = dens * (1 - Math.min(1, c.alt / 30000)); }
      else scene.fog = null;
      /* Niederschlag */
      const precipOn = (art === 'regen' || art === 'schnee') && c.alt < 1500;
      precip.visible = precipOn;
      if (precipOn) { precipU.time.value = performance.now() / 1000; precipU.kind.value = art === 'schnee' ? 1 : 0; precipU.amount.value = Math.max(.25, Math.min(1, m));
        precipU.origin.value.copy(c.camera.position); precipU.light.value = .35 + day * .65; }
      /* Stadt, Gelände, Fahrzeuge: Nacht, Nässe, Schnee */
      const wet = art === 'regen' ? 1 : art === 'schnee' ? .4 : 0, snow = art === 'schnee' ? Math.min(1, .5 + m) : 0;
      (c.cityUniforms || []).forEach(U => { U.night.value = night; U.wet.value += (wet - U.wet.value) * kk; U.snow.value += (snow - U.snow.value) * kk * .6; U.lampsOn.value = THREE.MathUtils.smoothstep(-el, -3, 2); });
      /* Umgebungsspiegelung (für nasse Strassen, Lack, Glas): selten neu berechnen */
      const envKey = Math.round(day * 5) + ':' + Math.round(domeU.overcast.value * 4) + ':' + Math.round(domeU.haze.value * 4);
      if (c.alt < 5000 && (envKey !== lastEnvKey || performance.now() - envT > 60000)) { lastEnvKey = envKey; envT = performance.now(); envRT && envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; }
      scene.environmentIntensity = .12 + day * .7;
      if (c.alt >= 5000 && envRT) { envRT.dispose(); envRT = null; scene.environment = null; }
      return { tag: day > .5, nacht: night, sonne: el };
    },
    dispose() { envRT && envRT.dispose(); pmrem.dispose(); scene.remove(sun, sun.target, hemi, precip); pg.dispose(); precip.material.dispose(); dome.geometry.dispose(); dome.material.dispose(); sky.remove(dome); envDome.geometry.dispose(); envDome.material.dispose(); groundEnv.geometry.dispose(); groundEnv.material.dispose(); sun.shadow.map && sun.shadow.map.dispose(); scene.fog = null; scene.environment = null; },
  };
  return api;
}
