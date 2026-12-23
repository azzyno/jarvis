/* WORLD ENGINE · Gelände und Ebene REGION
   – Höhen aus Terrain Tiles (Terrarium-PNG), Luftbild aus swisstopo SWISSIMAGE, beides vorab aufbereitet (data/world)
   – Höhenabfrage height(lat, lon) für Kamera-Sicherheit, Fahrzeuge, Gebäudesockel
   – Kachel-Quadtree auf der Kugel: Detail nach Bildschirmfehler, Speicher über LRU begrenzt */
import { THREE } from './engine.js';
import { ecef, tileBounds, tileOf, R } from './geo.js';

const DATA = 'data/world/';

export async function loadTileIndex() {
  try { return await (await fetch(DATA + 'tiles.json')).json(); } catch (e) { return null; }
}
/* Fern: Höhen und Luftbild für jeden Ort. Offline oder gesperrt → nach vier Fehlern in Folge zurück zu den eingebauten Kacheln. */
export const FERN = { an: true, fehler: 0, hoehe: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, bild: (z, x, y) => (schweiz(z, x, y) ? `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` : `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`), melde(ok) { FERN.fehler = ok ? 0 : FERN.fehler + 1; if (FERN.fehler >= 4) FERN.an = false; } };
const HZ = [6, 7, 8, 9, 10, 11, 12, 13], BZ = 14;
/* Umriss der Schweiz grob, bewusst etwas enger: ausserhalb liefert swisstopo leere Bilder */
const CH = [[6.15, 46.18], [6.9, 46.08], [7.1, 45.92], [7.9, 45.98], [8.15, 46.4], [8.5, 46.42], [8.75, 46.1], [9.02, 45.9], [9.2, 46.25], [9.75, 46.38], [10.1, 46.3], [10.42, 46.62], [10.3, 46.88], [9.65, 47.03], [9.55, 47.42], [8.9, 47.62], [8.35, 47.55], [7.65, 47.52], [7.05, 47.4], [6.85, 47.1], [6.45, 46.8]];
const inCH = (lat, lon) => { let r = false; for (let i = 0, j = CH.length - 1; i < CH.length; j = i++) { const [a, b] = CH[i], [c, d] = CH[j]; if (b > lat !== d > lat && lon < (c - a) * (lat - b) / (d - b) + a) r = !r; } return r; };
export function schweiz(z, x, y) { if (z < 11) return false; const b = tileBounds(x, y, z); return inCH(b.n, b.w) && inCH(b.s, b.e) && inCH(b.n, b.e) && inCH(b.s, b.w); }
const inBox = (b, lat, lon) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];

/* ---------- Höhen ---------- */
export function createHeights(index) {
  const cache = new Map(), pending = new Map();
  const regions = (index && index.hoehe) || [];
  function zoomsAt(lat, lon) { const z = new Set(); regions.forEach(r => inBox(r.box, lat, lon) && r.zoom.forEach(x => z.add(x))); if (FERN.an) HZ.forEach(x => z.add(x)); return [...z].sort((a, b) => b - a); }
  const lokal = (z, x, y) => { const b = tileBounds(x, y, z); return regions.some(r => r.zoom.includes(z) && b.e > r.box[0] && b.w < r.box[2] && b.n > r.box[1] && b.s < r.box[3]); };
  const exists = (z, x, y) => lokal(z, x, y) || FERN.an && z <= 13 && y >= 0 && y < 2 ** z;
  function load(z, x, y) {
    const k = `${z}/${x}/${y}`;
    if (!exists(z, x, y)) return Promise.resolve(null);
    if (cache.has(k)) return Promise.resolve(cache.get(k));
    if (pending.has(k)) return pending.get(k);
    const p = new Promise(res => {
      const img = new Image(), nah = lokal(z, x, y); img.decoding = 'async'; if (!nah) img.crossOrigin = 'anonymous';
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
        for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
        if (!nah) FERN.melde(true); cache.set(k, h); used.set(k, tick); pending.delete(k); trimHeights(); res(h); c.width = c.height = 0; };
      img.onerror = () => { if (!nah) FERN.melde(false); cache.set(k, null); pending.delete(k); res(null); };
      img.src = nah ? `${DATA}hoehe/${z}/${x}/${y}.png` : FERN.hoehe(z, (x % 2 ** z + 2 ** z) % 2 ** z, y);
    });
    pending.set(k, p); return p;
  }
  function sample(h, z, lat, lon) {
    const n = 2 ** z, fx = (lon + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
    const px = (fx - Math.floor(fx)) * 255, py = (fy - Math.floor(fy)) * 255, x0 = Math.floor(px), y0 = Math.floor(py), x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1), ax = px - x0, ay = py - y0;
    return (h[y0 * 256 + x0] * (1 - ax) + h[y0 * 256 + x1] * ax) * (1 - ay) + (h[y1 * 256 + x0] * (1 - ax) + h[y1 * 256 + x1] * ax) * ay;
  }
  /** synchron, nur aus bereits geladenen Kacheln; null wenn nichts geladen */
  function height(lat, lon) {
    for (const z of zoomsAt(lat, lon)) { const [x, y] = tileOf(lat, lon, z), k = `${z}/${x}/${y}`, h = cache.get(k); if (h) { used.set(k, tick); return sample(h, z, lat, lon); } }
    return null;
  }
  /* Speicher: höchstens MAXH Höhenkacheln (je 256 KB); am längsten unbenutzte zuerst verwerfen */
  const used = new Map(); let tick = 0;
  const MAXH = 72;
  function trimHeights() { tick++; if (cache.size <= MAXH) return; const old = [...cache.keys()].filter(k => cache.get(k)).sort((a, b) => (used.get(a) || 0) - (used.get(b) || 0)); for (const k of old.slice(0, cache.size - MAXH)) { cache.delete(k); used.delete(k); } }
  /** lädt die feinste verfügbare Kachel für einen Ort */
  async function ensure(lat, lon) { for (const z of zoomsAt(lat, lon)) { const [x, y] = tileOf(lat, lon, z); const h = await load(z, x, y); if (h) return true; } return false; }
  /** lädt alle feinsten Kacheln in einem Gebiet (für eine Stadt) */
  async function ensureArea(lat, lon, radius) {
    const zs = zoomsAt(lat, lon).slice(0, 3); if (!zs.length) return 0;
    const dLat = radius / 111320, dLon = radius / (111320 * Math.cos(lat * Math.PI / 180));
    const jobs = [];
    for (const z of zs) { const [x0, y0] = tileOf(lat + dLat, lon - dLon, z), [x1, y1] = tileOf(lat - dLat, lon + dLon, z);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push(load(z, x, y)); }
    return (await Promise.all(jobs)).filter(Boolean).length;
  }
  /** Höhenkachel(n) für eine Luftbildkachel laden: feinste Höhenstufe ≤ Bildstufe */
  async function ensureTile(z, x, y) {
    const b = tileBounds(x, y, z), lat = (b.n + b.s) / 2, lon = (b.w + b.e) / 2;
    const hz = zoomsAt(lat, lon).filter(q => q <= z)[0] ?? zoomsAt(lat, lon).slice(-1)[0]; if (hz == null) return false;
    if (hz <= z) { const f = 2 ** (z - hz); return !!(await load(hz, Math.floor(x / f), Math.floor(y / f))); }
    return ensure(lat, lon);
  }
  /* Rand des Höhengebiets: Höhe sanft auf Meereshöhe auslaufen lassen, damit keine Kante zum Globus entsteht */
  const outer = regions.length ? regions.reduce((a, r) => [Math.min(a[0], r.box[0]), Math.min(a[1], r.box[1]), Math.max(a[2], r.box[2]), Math.max(a[3], r.box[3])], [180, 90, -180, -90]) : null;
  function edgeFactor(lat, lon) { if (FERN.an) return 1; if (!outer) return 0; const d = Math.min(lon - outer[0], outer[2] - lon, (lat - outer[1]) * 1.4, (outer[3] - lat) * 1.4); return Math.max(0, Math.min(1, d / .1)); }
  return { height, ensure, ensureArea, ensureTile, edgeFactor, load, sample, zoomsAt, covered: (lat, lon) => zoomsAt(lat, lon).length > 0, cacheSize: () => cache.size };
}

/* ---------- Ebene REGION: Gelände mit Luftbild als Kachelbaum ---------- */
export function createRegion(ctx, index, heights) {
  const { earthGroup, texture, freeTexture, trackGeometry, untrack } = ctx;
  const img = (index && index.luftbild) || [];
  const group = new THREE.Group(); earthGroup.add(group);
  const live = new Map();                     /* key → { mesh, tex, used } */
  const MAX = ctx.tier === 'hoch' ? 160 : ctx.tier === 'ausgewogen' ? 110 : 70;   /* Kachelbudget: ~0,35 MB je Kachel */
  const imgZooms = (lat, lon) => { const z = new Set(); img.forEach(r => inBox(r.box, lat, lon) && r.zoom.forEach(x => z.add(x))); return [...z].sort((a, b) => a - b); };
  const U = { sunDir: null, night: { value: 0 }, haze: { value: 1 }, wet: { value: 0 }, snow: { value: 0 }, analysis: { value: 0 }, fadeAlt: { value: 1 } };
  const SEG = 32;

  function build(z, x, y, tex) {
    const b = tileBounds(x, y, z), cLat = (b.n + b.s) / 2, cLon = (b.w + b.e) / 2, c = ecef(cLat, cLon, 0);
    const pos = new Float32Array((SEG + 1) * (SEG + 1) * 3 + (SEG + 1) * 4 * 3), uv = new Float32Array(pos.length / 3 * 2), fade = new Float32Array(pos.length / 3), idx = [];
    let k = 0;
    const hz = heights.zoomsAt(cLat, cLon);
    const put = (lat, lon, h, u, v) => { const p = ecef(lat, lon, h); fade[k] = heights.edgeFactor(lat, lon); pos[k * 3] = p[0] - c[0]; pos[k * 3 + 1] = p[1] - c[1]; pos[k * 3 + 2] = p[2] - c[2]; uv[k * 2] = u; uv[k * 2 + 1] = v; return k++; };
    const merc = t => Math.atan(Math.sinh(Math.PI * (1 - 2 * t))) * 180 / Math.PI, n = 2 ** z;
    for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) {
      const lon = b.w + (b.e - b.w) * i / SEG, lat = merc((y + j / SEG) / n);
      const ef = heights.edgeFactor(lat, lon); put(lat, lon, Math.max(0, heights.height(lat, lon) ?? 0) * ef * ef * (3 - 2 * ef), i / SEG, 1 - j / SEG);
    }
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, bb = a + SEG + 1; idx.push(a, bb, a + 1, bb, bb + 1, a + 1); }
    /* Schürzen gegen Spalten zwischen Kacheln unterschiedlicher Detailstufe */
    const edge = [], drop = 40 + (20 - z) * 30;
    for (let i = 0; i <= SEG; i++) edge.push([0, i], [SEG, i], [i, 0], [i, SEG]);
    for (const [jj, ii] of edge) { const top = jj * (SEG + 1) + ii; const lon = b.w + (b.e - b.w) * ii / SEG, lat = merc((y + jj / SEG) / n);
      const ef = heights.edgeFactor(lat, lon); const bot = put(lat, lon, Math.max(0, (heights.height(lat, lon) ?? 0) * ef * ef * (3 - 2 * ef) - drop), uv[top * 2], uv[top * 2 + 1]);
      const nb = jj === 0 || jj === SEG ? (ii < SEG ? top + 1 : null) : (jj < SEG ? top + SEG + 1 : null);
      if (nb != null) { idx.push(top, bot, nb); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, k * 2), 2)); g.setAttribute('aFade', new THREE.BufferAttribute(fade.subarray(0, k), 1)); g.setIndex(idx); g.computeVertexNormals();
    trackGeometry(g);
    /* Rand des Luftbildgebiets: weich ausblenden (gestreute Transparenz, ohne Sortierprobleme) statt harter Kante */
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .95, metalness: 0, alphaHash: true });
    mat.onBeforeCompile = sh => { sh.uniforms.uSnow = U.snow; sh.uniforms.uAnalysis = U.analysis; sh.uniforms.uFadeAlt = U.fadeAlt;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow, uAnalysis, uFadeAlt; varying float vFade;').replace('#include <alphahash_fragment>', 'diffuseColor.a *= smoothstep(0., .9, vFade) * uFadeAlt;\n#include <alphahash_fragment>')
        .replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .94, .97), uSnow * .5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .45, .6) * (.5 + diffuseColor.g), uAnalysis * .7);`); };
    const m = new THREE.Mesh(g, mat); m.position.set(c[0], c[1], c[2]); m.receiveShadow = false; m.userData.tile = `${z}/${x}/${y}`;
    return m;
  }
  /* Kachelauswahl als Quadtree: verfeinern, solange eine Kachel auf dem Bildschirm grösser als ~300 Bildpunkte wäre.
     Kinder ersetzen den Elternteil erst, wenn alle vier geladen sind – keine Löcher, keine Überlagerung verschiedener Stufen. */
  const missing = new Set();
  function has(z, x, y) { if (missing.has(`${z}/${x}/${y}`)) return false; return nahe(z, x, y) || FERN.an && y >= 0 && y < 2 ** z && (z <= BZ || z <= 18 && schweiz(z, x, y)); }
  function nahe(z, x, y) {
    const b = tileBounds(x, y, z);
    return img.some(r => r.zoom.includes(z) && b.e > r.box[0] && b.w < r.box[2] && b.n > r.box[1] && b.s < r.box[3]);
  }
  const back = new Set();
  const LOKALZ = Math.min(...img.flatMap(r => r.zoom), 99); let ROOTZ = FERN.an ? 6 : LOKALZ;
  let busy = 0;
  const camE = new THREE.Vector3(), inv = new THREE.Matrix4(), C = new THREE.Vector3();
  let queue = [];
  function request(z, x, y, now, pri = 0) {
    const key = `${z}/${x}/${y}`, cur = live.get(key);
    if (cur) { cur.used = now; return; }
    queue.push([pri, z, x, y]);
  }
  function launch(z, x, y, now) {
    const key = `${z}/${x}/${y}`; if (live.has(key)) return;
    busy++; live.set(key, { used: now, loading: true });
    heights.ensureTile(z, x, y).then(() => texture(nahe(z, x, y) ? `data/world/luftbild/${z}/${x}/${y}.jpg` : FERN.bild(z, x, y), { key: 'tile:' + key })).then(tex => {
      busy--; const e = live.get(key); if (!e) { tex && freeTexture(tex); return; }
      const fern = !nahe(z, x, y); if (fern) FERN.melde(!!tex); if (!tex) { live.delete(key); missing.add(key); return; }
      const m = build(z, x, y, tex); m.visible = false; group.add(m); e.mesh = m; e.tex = tex; e.loading = false;
    });
  }
  function drop(k, e) { if (e.mesh) { group.remove(e.mesh); untrack('geo:' + e.mesh.geometry.uuid); e.mesh.geometry.dispose(); e.mesh.material.dispose(); } e.tex && freeTexture(e.tex); live.delete(k); }
  const loaded = (z, x, y) => { const e = live.get(`${z}/${x}/${y}`); return !!(e && e.mesh); };
  function select(c) {
    const show = new Set(), now = performance.now(); back.clear(); const wurzel = FERN.an ? 6 : LOKALZ; if (wurzel !== ROOTZ) { ROOTZ = wurzel; missing.clear(); }
    if (c.alt > 620000 || !FERN.an && !img.length || ROOTZ === 99) return show;
    inv.copy(c.earthGroup.matrix).invert(); camE.copy(c.camera.position).applyMatrix4(inv);
    const H = c.renderer.domElement.clientHeight || 800, pxPerRad = H / 2 / Math.tan(c.camera.fov * Math.PI / 360);
    const [cx, cy] = tileOf(c.view.lat, c.view.lon, ROOTZ);
    const visit = (z, x, y, depth) => {
      if (!has(z, x, y)) return;
      const b = tileBounds(x, y, z), lat = (b.n + b.s) / 2, lon = (b.w + b.e) / 2, size = (b.e - b.w) * 111320 * Math.cos(lat * Math.PI / 180);
      const p = ecef(lat, lon, heights.height(lat, lon) ?? 500); C.set(p[0], p[1], p[2]);
      const dist = Math.max(1, camE.distanceTo(C) - size * .75);
      /* hinter dem Horizont? */
      if (C.dot(camE.clone().sub(C)) / C.length() < -size * 1.5 && dist > size * 3) return;
      const pri = dist / size; request(z, x, y, now, pri - 100 * (z === ROOTZ));
      const kids = [[z + 1, 2 * x, 2 * y], [z + 1, 2 * x + 1, 2 * y], [z + 1, 2 * x, 2 * y + 1], [z + 1, 2 * x + 1, 2 * y + 1]].filter(k => has(...k));
      const refine = kids.length > 0 && size / dist * pxPerRad > 300 && depth < 12;
      if (refine) { kids.forEach(k => request(...k, now, pri * 2));
        if (kids.every(k => loaded(...k))) { kids.forEach(k => visit(...k, depth + 1));
          /* Rand eines feineren Gebiets: fehlende Kinder → Elternkachel bleibt darunter sichtbar (nach hinten versetzt) */
          if (kids.length < 4 && loaded(z, x, y)) { show.add(`${z}/${x}/${y}`); back.add(`${z}/${x}/${y}`); }
          return; } }
      if (loaded(z, x, y)) show.add(`${z}/${x}/${y}`);
    };
    queue = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) visit(ROOTZ, cx + dx, cy + dy, 0);
    /* Laden nach Wichtigkeit: nah und gross zuerst; bei vollem Budget die am längsten unbenutzten Kacheln freigeben */
    queue.sort((a, b) => a[0] - b[0]);
    for (const [, z, x, y] of queue) {
      if (busy >= 4) break;
      if (live.size >= MAX) { const victim = [...live.entries()].filter(([k, e]) => !e.loading && !show.has(k)).sort((a, b) => a[1].used - b[1].used)[0]; if (!victim) break; drop(victim[0], victim[1]); }
      launch(z, x, y, now);
    }
    return show;
  }
  return {
    name: 'region', group, uniforms: U,
    update(c) {
      const now = performance.now(), show = select(c);
      U.fadeAlt.value = 1 - THREE.MathUtils.smoothstep(c.alt, 330000, 600000);   /* Übergang All ↔ Region: weich, keine schwebende Platte */
      group.visible = show.size > 0;
      live.forEach((e, k) => { if (e.mesh) { const v = show.has(k); e.mesh.visible = v; if (v) e.used = now;
        const m = e.mesh.material, bk = back.has(k); if (m.polygonOffset !== bk) { m.polygonOffset = bk; m.polygonOffsetFactor = 4; m.polygonOffsetUnits = 16; m.needsUpdate = true; } } });
      /* Speicher: unbenutzte Kacheln nach 10 s freigeben, bei Budget-Überschreitung die ältesten */
      const old = [...live.entries()].filter(([k, e]) => !e.loading && !show.has(k) && now - e.used > 10000).sort((a, b) => a[1].used - b[1].used);
      old.forEach(([k, e]) => { if (e.mesh) { group.remove(e.mesh); untrack('geo:' + e.mesh.geometry.uuid); e.mesh.geometry.dispose(); e.mesh.material.dispose(); } e.tex && freeTexture(e.tex); live.delete(k); });
    },
    trim() { const now = performance.now(); [...live.entries()].filter(([, e]) => e.mesh && !e.mesh.visible).forEach(([k, e]) => { group.remove(e.mesh); untrack('geo:' + e.mesh.geometry.uuid); e.mesh.geometry.dispose(); e.mesh.material.dispose(); e.tex && freeTexture(e.tex); live.delete(k); }); },
    count: () => live.size,
    dispose(c) { live.forEach(e => { if (e.mesh) { e.mesh.geometry.dispose(); e.mesh.material.dispose(); } e.tex && freeTexture(e.tex); }); live.clear(); c.freeObject(group); },
  };
}
