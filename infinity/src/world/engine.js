/* WORLD ENGINE · Kern
   EIN WebGLRenderer (= ein Grafikkontext) für alle Ebenen: Weltraum, Region, Stadt, Strasse, Analyse.
   – Zuteilung beim Ressourcenmanager (Budget), sonst kein 3D
   – Speicherbuchhaltung: Texturen, Geometrien, Renderpuffer (eigene Zählung + renderer.info)
   – Pause, wenn unsichtbar oder eine Glasebene darüber liegt; Kontextverlust → kontrollierte Wiederherstellung
   – vollständige Freigabe beim Verlassen */
import * as THREE from '../../vendor/three.module.min.js';
import { makeFrame, ecef, geodetic, sunPosition, R } from './geo.js';

export { THREE };

export function createEngine({ canvas, resources, bus, log, tier, shared = null }) {
  const P = resources.params();
  /* shared: Der Raum leiht seinen Grafikkontext. canvas ist dann nur die Fläche für Grösse und Gesten. */
  const renderer = shared || new THREE.WebGLRenderer({ canvas, antialias: P.tier !== 'sparsam', alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(P.dpr * 1.25, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = P.tier !== 'sparsam'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (!shared) resources.contextCreated();

  const scene = new THREE.Scene();          /* lokale Welt in Metern (ENU um den Fokuspunkt) */
  const sky = new THREE.Scene();            /* Sterne, Mond, Sonne – nur Drehung, keine Verschiebung */
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 1e8);
  const skyCam = new THREE.PerspectiveCamera(45, 1, 1, 1e9);
  const earthGroup = new THREE.Group(); earthGroup.matrixAutoUpdate = false; scene.add(earthGroup);   /* alles in ECEF hängt hier */
  let frame = makeFrame(46.948, 7.4474);
  /* ECEF → ENU (Bezugssystem) → three-Achsen (x = Ost, y = Oben, z = −Nord) */
  const applyFrame = () => { const m = frame.matrix; earthGroup.matrix.set(m[0], m[1], m[2], m[3], m[8], m[9], m[10], m[11], -m[4], -m[5], -m[6], -m[7], 0, 0, 0, 1); earthGroup.matrixWorldNeedsUpdate = true; };
  /** lokale ENU-Koordinaten (Meter) → three-Position */
  const toThree = (e, n, u) => new THREE.Vector3(e, u, -n);
  applyFrame();

  /* Speicher: eigene Buchhaltung, weil WebGL keine Zahlen liefert */
  const mem = { tex: 0, geo: 0, items: new Map() };
  function track(key, kind, bytes) { const old = mem.items.get(key); if (old) mem[old.kind] -= old.bytes; mem.items.set(key, { kind, bytes }); mem[kind] += bytes; }
  function untrack(key) { const o = mem.items.get(key); if (o) { mem[o.kind] -= o.bytes; mem.items.delete(key); } }
  const texBytes = (w, h, mips = true, bpp = 4) => Math.round(w * h * bpp * (mips ? 1.34 : 1));
  const loader = new THREE.TextureLoader();
  let inflight = 0; const queue = [];
  /** Textur laden – höchstens 4 gleichzeitig, gezählt im Budget */
  function texture(url, { key = url, srgb = true, mips = true, onFail } = {}) {
    return new Promise(res => {
      const go = () => { inflight++;
        loader.load(url, t => { inflight--; next(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
          track(key, 'tex', texBytes(t.image.width, t.image.height, mips)); t.userData.key = key; res(t); },
          undefined, () => { inflight--; next(); onFail && onFail(); res(null); }); };
      inflight < 4 ? go() : queue.push(go);
    });
  }
  const next = () => { if (queue.length && inflight < 4) queue.shift()(); };
  function freeTexture(t) { if (!t) return; untrack(t.userData.key); t.dispose(); }
  function freeObject(o) {
    o.traverse(n => { if (n.geometry) { untrack('geo:' + n.geometry.uuid); n.geometry.dispose(); }
      [].concat(n.material || []).forEach(m => { for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData.shared) freeTexture(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture && !v.userData.shared) freeTexture(v); } m.dispose(); }); });
    o.parent && o.parent.remove(o);
  }
  function trackGeometry(g) { let b = 0; for (const k in g.attributes) b += g.attributes[k].array.byteLength; if (g.index) b += g.index.array.byteLength; track('geo:' + g.uuid, 'geo', b); return g; }

  /* Kamera: Ziel (lat, lon, Höhe), Entfernung, Richtung, Neigung – alles weich nachgeführt */
  const cam = { lat: 46.8, lon: 8.2, h: 0, range: 2.2e7, heading: 0, pitch: -90, fov: 45 };
  const view = { ...cam };
  let anim = null;
  function camPose(c) {
    /* Kameraposition in ECEF aus Ziel und Blickparametern */
    const tgt = ecef(c.lat, c.lon, c.h), f = makeFrame(c.lat, c.lon), b = f.basis, D = Math.PI / 180;
    const hp = c.heading * D, pp = c.pitch * D;
    const dirLocal = [Math.sin(hp) * Math.cos(pp), Math.cos(hp) * Math.cos(pp), Math.sin(pp)];   /* Blickrichtung in ENU */
    const dir = [0, 1, 2].map(i => dirLocal[0] * b.e[i] + dirLocal[1] * b.n[i] + dirLocal[2] * b.u[i]);
    const pos = [0, 1, 2].map(i => tgt[i] - dir[i] * c.range);
    /* Kamera-Oben senkrecht zur Blickrichtung (auch beim Senkrechtblick eindeutig: Blickrichtung oben = Norden bei Richtung 0) */
    const upLocal = [-Math.sin(hp) * Math.sin(pp), -Math.cos(hp) * Math.sin(pp), Math.cos(pp)];
    const up = [0, 1, 2].map(i => upLocal[0] * b.e[i] + upLocal[1] * b.n[i] + upLocal[2] * b.u[i]);
    return { pos, tgt, up };
  }
  function place() {
    const pose = camPose(view);
    const g = geodetic(...pose.tgt);
    /* Bezugssystem nachführen, wenn das Ziel weit vom Ursprung wandert (Gleitkommagenauigkeit) */
    const fr = frame; const off = fr.toLocal(...pose.tgt);
    if (Math.hypot(off[0], off[1]) > 20000 || (view.range < 50000 && Math.hypot(off[0], off[1]) > 2000)) { frame = makeFrame(g.lat, g.lon); applyFrame(); bus.emit('world:frame', frame); }
    const p = frame.toLocal(...pose.pos), t = frame.toLocal(...pose.tgt);
    const up = frame.toLocal(pose.pos[0] + pose.up[0] * 1000, pose.pos[1] + pose.up[1] * 1000, pose.pos[2] + pose.up[2] * 1000).map((v, i) => v - p[i]);
    camera.position.set(p[0], p[2], -p[1]);                           /* ENU → three (y oben): x=Ost, y=Oben, z=−Nord */
    camera.up.set(up[0], up[2], -up[1]).normalize();
    camera.lookAt(t[0], t[2], -t[1]);
    const alt = geodetic(...pose.pos).h;
    camera.near = Math.max(.3, Math.min(alt * .25, view.range * .02, 50000));
    camera.far = Math.max(alt * 3 + Math.sqrt(Math.max(0, alt) * 2 * R) * 1.6, view.range * 3, 8000);
    camera.fov = camera.aspect < 1 ? Math.min(75, 2 * Math.atan(Math.tan(view.fov * Math.PI / 360) / Math.max(.45, camera.aspect) * .82) * 180 / Math.PI) : view.fov; camera.updateProjectionMatrix();
    skyCam.quaternion.copy(camera.quaternion); skyCam.fov = camera.fov; skyCam.aspect = camera.aspect; skyCam.updateProjectionMatrix();
    return { alt, pose };
  }
  /** weicher Flug: Höhe folgt einem Bogen (nicht durchs Gelände), Dauer abhängig von der Strecke */
  function flyTo(t, { duration, arc = true } = {}) {
    const from = { ...view }, to = { ...view, ...t };
    const dist = Math.hypot((to.lat - from.lat) * 111, (to.lon - from.lon) * 76) * 1000;
    const dur = duration ?? Math.min(5200, Math.max(1400, 900 + Math.log10(1 + dist + Math.abs(to.range - from.range)) * 650));
    const peak = arc ? Math.max(from.range, to.range, Math.min(dist * 1.3, 1.4e7)) : 0;
    anim = { from, to, t0: performance.now(), dur, peak };
    return new Promise(r => { anim.done = r; });
  }
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function step(now) {
    if (!anim) return;
    const k = Math.min(1, (now - anim.t0) / anim.dur), e = ease(k), a = anim.from, b = anim.to;
    let dl = b.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    view.lat = a.lat + (b.lat - a.lat) * e; view.lon = a.lon + dl * e; view.h = a.h + (b.h - a.h) * e;
    let dh = b.heading - a.heading; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; view.heading = a.heading + dh * e;
    view.pitch = a.pitch + (b.pitch - a.pitch) * e; view.fov = a.fov + (b.fov - a.fov) * e;
    const lr = Math.log(a.range) + (Math.log(b.range) - Math.log(a.range)) * e;
    const bump = anim.peak ? Math.sin(Math.PI * k) * Math.max(0, Math.log(anim.peak) - Math.max(Math.log(a.range), Math.log(b.range))) : 0;
    view.range = Math.exp(lr + bump);
    Object.assign(cam, view);
    if (k >= 1) { const d = anim.done; anim = null; d && d(); }
  }

  /* Ebenen registrieren sich hier; jede hat update(ctx) und dispose() */
  const layers = new Map();
  const ctx = { THREE, toThree, renderer, scene, sky, camera, earthGroup, get frame() { return frame; }, view, cam, texture, freeTexture, freeObject, trackGeometry, track, untrack, mem, tier, bus, log, time: new Date(), timeOffset: 0, sun: null, alt: 0 };

  let running = false, raf = 0, last = 0, acc = 0, n = 0, paused = false, lost = false, frameCap = P.fps;
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  /* automatische Qualitätsregelung: Auflösung und Bildrate folgen der gemessenen Leistung */
  const offTier = bus.on('gpu:tier', () => { const Q = resources.params(); renderer.setPixelRatio(Math.min(Q.dpr * 1.25, 2)); frameCap = Q.fps; resize(); log.info('welt', `Qualität ${Q.tier}: Pixeldichte ${renderer.getPixelRatio().toFixed(2)}, ${Q.fps} B/s`); });
  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (paused || document.hidden) { last = now; return; }
    const dt = last ? now - last : 1000; if (dt < 1000 / frameCap - 2) return; last = now;
    drawFrame(now, dt);
  }
  /** ein Bild berechnen und zeichnen (auch einzeln aufrufbar: Bild-für-Bild-Aufnahmen bei angehaltener Schleife) */
  function drawFrame(now, dt) {
    ctx.dt = Math.min(dt, 100) / 1000;
    ctx.time = new Date(Date.now() + ctx.timeOffset);
    ctx.sun = sunPosition(ctx.time);
    step(now);
    if (ctx.constrain) { try { ctx.constrain(view, camPose); } catch (e) { log.warn('welt', 'Kamerasicherung: ' + e); } }
    const { alt } = place(); ctx.alt = alt;
    for (const L of layers.values()) { try { L.update && L.update(ctx); } catch (e) { log.error('welt:' + L.name, e && e.stack || e); layers.delete(L.name); bus.emit('world:layer-fault', L.name); } }
    renderer.autoClear = false; renderer.clear();
    renderer.render(sky, skyCam);
    renderer.clearDepth();
    renderer.render(scene, camera);
    acc += dt; n++;
    if (acc > 2000) { resources.report(acc / n); bus.emit('world:stats', stats()); acc = 0; n = 0; }
  }
  function stats() {
    const i = renderer.info;
    const buf = renderer.domElement.width * renderer.domElement.height * 4 * 3 + (renderer.shadowMap.enabled ? 2048 * 2048 * 4 : 0);
    return { texMB: +(mem.tex / 1048576).toFixed(1), geoMB: +(mem.geo / 1048576).toFixed(1), bufMB: +(buf / 1048576).toFixed(1), totalMB: +((mem.tex + mem.geo + buf) / 1048576).toFixed(1),
      textures: i.memory.textures, geometries: i.memory.geometries, calls: i.render.calls, triangles: i.render.triangles, alt: Math.round(ctx.alt), fps: n ? Math.round(1000 / (acc / n)) : null };
  }
  let destroyed = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (destroyed) return; lost = true; running = false; log.warn('welt', 'Grafikkontext verloren'); bus.emit('world:lost'); });

  return {
    ctx, THREE, renderer, scene, camera,
    get frame() { return frame; }, view, cam, flyTo, place, stats, camPose,
    add(layer) { layers.set(layer.name, layer); return layer; },
    layer: name => layers.get(name),
    remove(name) { const L = layers.get(name); if (L) { try { L.dispose && L.dispose(ctx); } catch (e) {} layers.delete(name); } },
    start() { if (running || lost) return; running = true; last = 0; raf = requestAnimationFrame(loop); },
    pause(on) { paused = on; },
    renderFrame(dtMs = 66) { if (!lost) drawFrame(performance.now(), dtMs); },
    cap(f) { frameCap = f; },
    stopAnim() { if (anim) { anim.to = { ...view }; anim = null; } },
    animating: () => !!anim,
    destroy() {
      destroyed = true; running = false; cancelAnimationFrame(raf); ro.disconnect(); offTier && offTier();
      for (const L of layers.values()) { try { L.dispose && L.dispose(ctx); } catch (e) {} }
      layers.clear();
      [scene, sky].forEach(s => [...s.children].forEach(c => freeObject(c)));
      renderer.renderLists.dispose(); if (shared) return;
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      resources.contextDestroyed();
    },
  };
}
