/* WORLD ENGINE · Ebene CITY (und Grundlage für STREET)
   Geometrie aus echten OpenStreetMap-Daten (Grundrisse, Höhen, Dachformen, Strassen, Gleise, Gewässer, Bäume, Laternen, Ampeln),
   Sockelhöhen aus dem Geländemodell. Fassaden, Fenster, Lauben und Dächer werden prozedural gezeichnet und sind als
   «stilisierte Rekonstruktion» gekennzeichnet – die Lage und Form der Gebäude ist echt, die Fassadendetails nicht.
   Wenige grosse Geometrien statt tausender Objekte: wenige Zeichenaufrufe, wenig Speicher. */
import { THREE } from './engine.js';
import { ecef, enuBasis } from './geo.js';

const DATA = 'data/world/stadt/';
const ROAD_W = { motorway: 11, trunk: 10, primary: 9, secondary: 8, tertiary: 7, unclassified: 6, residential: 6, living_street: 5, service: 3.6, pedestrian: 6, footway: 2.4, cycleway: 2.2, path: 1.8, steps: 2.4, track: 3, primary_link: 6, secondary_link: 6, motorway_link: 6, trunk_link: 6, tertiary_link: 5, busway: 6 };
const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'primary_link', 'secondary_link', 'tertiary_link', 'motorway_link', 'trunk_link', 'busway']);
const FOOT = new Set(['footway', 'pedestrian', 'path', 'steps', 'living_street', 'cycleway']);
/* Berner Altstadt: Lauben im Erdgeschoss, Sandstein, steile Ziegeldächer (Gebiet um Zytglogge, Halbinsel) */
const ALTSTADT = { lat: 46.9479, lon: 7.4510, r: 620 };

export async function loadCity(name) { const [r, d] = await Promise.all([fetch(DATA + name + '.json'), DACH.has(name) ? fetch(DATA + name + '-dach.json').catch(() => null) : null]); if (!r.ok) throw new Error('Stadtdaten fehlen: ' + name); const data = await r.json(); try { data.dach = d && d.ok ? await d.json() : null; } catch (e) { data.dach = null; } return data; }
/* echte Dachfarben aus dem swisstopo-Luftbild (tools/dachfarben.py) */
const DACH = new Set(['bern', 'koeniz']);
const PARLAMENT = 254958900, ZYTGLOGGE = 39374439, KUPFER = [.17, .33, .27];

export async function createCity(ctx, { data, heights }) {
  const { earthGroup, trackGeometry } = ctx;
  const [lat0, lon0] = data.mitte;
  await heights.ensureArea(lat0, lon0, data.radius * 1.25);
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 111320;
  const geo = (x, y) => [lat0 + y / ky, lon0 + x / kx];
  const base0 = heights.height(lat0, lon0) ?? 540;
  const ground = (x, y) => { const [la, lo] = geo(x, y); const h = heights.height(la, lo); return h == null ? base0 : h; };
  const alt = (() => { const ax = (ALTSTADT.lon - lon0) * kx, ay = (ALTSTADT.lat - lat0) * ky; return (x, y) => Math.hypot(x - ax, y - ay) < ALTSTADT.r; })();

  /* Gruppe: lokale three-Achsen (x = Ost, y = Oben, z = −Nord) → ECEF */
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  const b = enuBasis(lat0, lon0), o = ecef(lat0, lon0, 0);
  group.matrix.set(b.e[0], b.u[0], -b.n[0], o[0], b.e[1], b.u[1], -b.n[1], o[1], b.e[2], b.u[2], -b.n[2], o[2], 0, 0, 0, 1);
  earthGroup.add(group);
  const U = { night: { value: 0 }, wet: { value: 0 }, snow: { value: 0 }, time: { value: 0 }, analysis: { value: 0 }, lampsOn: { value: 0 } };

  /* ---------- Gebäude ---------- */
  const W = { pos: [], nrm: [], col: [], fac: [], sty: [] }, RF = { pos: [], nrm: [], col: [] };
  const ways = data.ways, parts = ways.filter(w => w.t['building:part']);
  const partGrid = new Map(); parts.forEach(p => { const c = centroid(p.g); const k = Math.round(c[0] / 50) + ',' + Math.round(c[1] / 50); (partGrid.get(k) || partGrid.set(k, []).get(k)).push(c); });
  const hasParts = g => { const bb = bbox(g); for (let x = Math.floor(bb[0] / 50); x <= Math.ceil(bb[2] / 50); x++) for (let y = Math.floor(bb[1] / 50); y <= Math.ceil(bb[3] / 50); y++) for (const c of partGrid.get(x + ',' + y) || []) if (inside(c, g)) return true; return false; };
  let nB = 0, uhr = null; const bRings = [];
  for (const w of ways) {
    const t = w.t; if (!t.building && !t['building:part']) continue;
    if (t.building && !t['building:part'] && parts.length && hasParts(w.g)) continue;
    if (t.building === 'roof' || t.building === 'construction') continue;
    let ring = w.g.slice(); if (ring.length > 3 && same(ring[0], ring[ring.length - 1])) ring.pop(); if (ring.length < 3) continue;
    if (area(ring) < 0) ring.reverse(); const A = area(ring); if (A < 9) continue;
    const c = centroid(ring), old = alt(c[0], c[1]);
    const lv = +t['building:levels'] || 0, num = v => parseFloat(String(v || '').replace(',', '.')) || 0;
    let H = num(t.height) || (lv ? lv * (old ? 3.4 : 3.1) + 1.5 : 0);
    if (!H) H = old ? 17 : t.building === 'house' || t.building === 'detached' ? 8.5 : t.building === 'garage' || t.building === 'shed' ? 3 : t.building === 'church' ? 22 : t.building === 'industrial' || t.building === 'warehouse' ? 9 : 13;
    const minH = num(t.min_height) || (+t['building:min_level'] || 0) * 3.2;
    const hex = data.dach && data.dach[w.id], dach = hex ? new THREE.Color('#' + hex) : null, rot = dach ? parseInt(hex.slice(0, 2), 16) / Math.max(1, parseInt(hex.slice(4), 16)) : 0, obb0 = orientedBox(ring), eckig = A / (obb0.w * obb0.l);
    /* Fehlt die Dachform in OSM, verrät die Farbe im Luftbild das Ziegeldach */
    let shape = t['roof:shape'] || (!old && rot > 1.13 && A < 800 && eckig > .72 && H < 24 ? 'hipped' : null) || (old && A < 900 ? 'gabled' : (t.building === 'house' || t.building === 'detached' || t.building === 'farm') ? 'hipped' : 'flat');
    let roofH = num(t['roof:height']) || (shape === 'flat' ? 0 : Math.min(8, Math.max(2.5, Math.sqrt(A) * .32)));
    const spitz = shape === 'pyramidal' && H >= 38 && A < 400; if (spitz && !num(t['roof:height'])) roofH = H * (H > 80 ? .40 : .46); else if (roofH > H * .6) roofH = H * .35;
    if (w.id === PARLAMENT) { H = 27; shape = 'flat'; roofH = 0; }
    const gs = ring.map(p => ground(p[0], p[1])), gMin = Math.min(...gs), gMax = Math.max(...gs);
    const bottom = (minH ? gMin + minH : gMin - 1.2), eave = gMin + H - roofH + Math.max(0, gMax - gMin) * .5;
    const style = spitz || w.id === ZYTGLOGGE ? 4 : old ? 0 : t.building === 'industrial' || t.building === 'warehouse' || t.building === 'garage' ? 3 : (H > 22 || t.building === 'commercial' || t.building === 'office') ? 2 : 1;
    const seed = (w.id % 997) / 997;
    const wallCol = colorFor(style === 4 ? 0 : style, seed, t['building:colour']);
    const floorH = old ? 3.4 : style === 2 ? 3.6 : 3.1;
    /* Wände */
    let u = 0;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < .05) continue;
      const nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len;
      const gp = ground(p[0], p[1]), gq = ground(q[0], q[1]);
      const quad = [[p, bottom, u, bottom - gp], [q, bottom, u + len, bottom - gq], [q, eave, u + len, eave - gq], [p, eave, u, eave - gp]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [pt, h, uu, vv] = quad[k];
        W.pos.push(pt[0], h, -pt[1]); W.nrm.push(nx, 0, -ny); W.col.push(...wallCol);
        W.fac.push(uu, vv, floorH, eave - gMin); W.sty.push(style, seed); }
      u += len;
    }
    /* Dach */
    roof(ring, eave, roofH, shape, old, seed, A, wallCol, dach);
    if (w.id === PARLAMENT) bundeshaus(obb0, eave, gMin); if (w.id === ZYTGLOGGE) uhr = { obb: obb0, h: gMin + 21 };
    if (!minH) bRings.push(ring);
    nB++;
  }
  function roof(ring, eave, rh, shape, old, seed, A, wallCol, dach) {
    const col = dach ? satt(dach) : old ? [.36, .19, .13] : shape === 'flat' ? [.36, .36, .35] : [.38, .22, .17];
    const jitter = dach ? 1 : .9 + seed * .2, c3 = col.map(v => v * jitter);
    const obb = orientedBox(ring), rect = A / (obb.w * obb.l);
    if (shape === 'dome' && rh > 0 && A < 700) { const q = Math.min(obb.w, obb.l) / 2; kuppel(obb.c[0], obb.c[1], q, eave, Math.max(rh, q), dach ? satt(dach) : KUPFER); return; }
    if (shape === 'pyramidal' && rh > 30) { const q = Math.min(obb.w, obb.l) / 2, st = wallCol.map(v => v * .9), [x, y] = obb.c; dreh(x, y, [[q * 1.08, eave - .8], [q * 1.08, eave], [q * .86, eave + .2], [q * .86, eave + rh * .34], [q * .92, eave + rh * .36], [q * .62, eave + rh * .40], [.35, eave + rh * .97], [.05, eave + rh]], st, 8); for (const [a, e] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = x + (obb.ax[0] * a + obb.ay[0] * e) * q * .86, py = y + (obb.ax[1] * a + obb.ay[1] * e) * q * .86; dreh(px, py, [[q * .17, eave], [q * .17, eave + rh * .17], [q * .21, eave + rh * .18], [.03, eave + rh * .34]], st, 6); } return; }   /* Münster: Achteck, Helm und vier Fialen */
    if (shape !== 'flat' && rect > .72 && rh > 0) {
      /* Satteldach / Walmdach über dem ausgerichteten Rechteck */
      const { c, ax, ay, l, w } = obb; const vor = shape === 'pyramidal' ? .35 : old ? .95 : .6; /* Vordach */ eave -= vor * rh / (w / 2 + vor) * .9; const hl = l / 2 + vor * .7, hw = w / 2 + vor, hip = shape === 'pyramidal' ? hl - .02 : shape === 'hipped' ? Math.min(hw, hl * .72) : 0;
      const P = (s, t2, h) => [c[0] + ax[0] * s + ay[0] * t2, c[1] + ax[1] * s + ay[1] * t2, h];
      const c1 = P(-hl, -hw, eave), c2 = P(hl, -hw, eave), c3p = P(hl, hw, eave), c4 = P(-hl, hw, eave), r1 = P(-hl + hip, 0, eave + rh), r2 = P(hl - hip, 0, eave + rh);
      tri(c1, c2, r2, c3); tri(c1, r2, r1, c3); tri(c3p, c4, r1, c3); tri(c3p, r1, r2, c3);   /* Dachflächen */
      if (hip > 0) { tri(c4, c1, r1, c3); tri(c2, c3p, r2, c3); }
      else { const g = (s, e) => gable(P(s, w / 2, e), P(s, -w / 2, e), P(s, 0, eave + rh - .15), wallCol); g(-l / 2, eave + vor * rh / hw); gable(P(l / 2, -w / 2, eave + vor * rh / hw), P(l / 2, w / 2, eave + vor * rh / hw), P(l / 2, 0, eave + rh - .15), wallCol); }
      /* Kamine, in der Altstadt zahlreich */
      if (shape !== 'pyramidal' && A > 60 && A < 1200) { const k = old ? 1 + Math.floor(seed * 7.9) % 3 : seed > .35 ? 1 : 0; for (let i = 0; i < k; i++) { const f = ((seed * 13.7 + i * .37) % 1 - .5) * 1.3, q = ((seed * 29.3 + i * .53) % 1 - .5) * .7, z = eave + rh * (1 - Math.abs(q) * 2 * .5); kamin(P(f * (hl - hip) * .8, q * hw, 0), z - .9, z + (old ? 1.7 : 1.1), .42, ax, ay); } }
    } else {
      const contour = ring.map(p => new THREE.Vector2(p[0], p[1])); let tris = [];
      try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) {}
      const h = eave + (shape === 'flat' ? 0 : Math.min(rh, 1.5));
      tris.forEach(([a, b2, cc]) => tri([...ring[a], h], [...ring[b2], h], [...ring[cc], h], c3));
    }
  }
  function tri(a, b2, c, col) {
    const ax = b2[0] - a[0], ay = b2[1] - a[1], az = b2[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nz < 0) { [b2, c] = [c, b2]; nx = -nx; ny = -ny; nz = -nz; }
    for (const p of [a, b2, c]) { RF.pos.push(p[0], p[2], -p[1]); RF.nrm.push(nx, nz, -ny); RF.col.push(...col); }
  }
  function satt(c) { const l = (c.r + c.g + c.b) / 3; return [c.r, c.g, c.b].map(v => Math.max(.02, l + (v - l) * 1.35) * .92); }
  function kamin(p, z0, z1, q, ax, ay) { const e = [[-q, -q * .7], [q, -q * .7], [q, q * .7], [-q, q * .7]].map(([a, b2]) => [p[0] + ax[0] * a + ay[0] * b2, p[1] + ax[1] * a + ay[1] * b2]), col = [.33, .24, .19]; for (let i = 0; i < 4; i++) { const a = e[i], b2 = e[(i + 1) % 4], L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), nx = (b2[1] - a[1]) / L, ny = -(b2[0] - a[0]) / L; for (const [v, h] of [[a, z0], [b2, z0], [b2, z1], [a, z0], [b2, z1], [a, z1]]) { RF.pos.push(v[0], h, -v[1]); RF.nrm.push(nx, 0, -ny); RF.col.push(...col); } } tri([...e[0], z1], [...e[1], z1], [...e[2], z1], [.12, .11, .11]); tri([...e[0], z1], [...e[2], z1], [...e[3], z1], [.12, .11, .11]); }
  /** Kuppel, Trommel oder Turm als Drehkörper; prof: [Radius, Höhe] von unten nach oben */
  function dreh(cx, cy, prof, col, n = 24) { for (let j = 0; j < prof.length - 1; j++) { const [r0, z0] = prof[j], [r1, z1] = prof[j + 1], L = Math.hypot(z1 - z0, r1 - r0) || 1, nr = (z1 - z0) / L, nz = (r0 - r1) / L; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b2 = (i + 1) / n * 6.28319, q = [[r0, z0, a], [r0, z0, b2], [r1, z1, b2], [r0, z0, a], [r1, z1, b2], [r1, z1, a]]; for (const [rr, z, w2] of q) { RF.pos.push(cx + Math.cos(w2) * rr, z, -(cy + Math.sin(w2) * rr)); RF.nrm.push(Math.cos(w2) * nr, nz, -Math.sin(w2) * nr); const rippe = .86 + .14 * Math.abs(Math.cos(w2 * n / 4)); RF.col.push(col[0] * rippe, col[1] * rippe, col[2] * rippe); } } } }
  function bogen(q, z, h) { return Array.from({ length: 8 }, (_, i) => [q * Math.cos(i / 7 * 1.5), z + h * Math.sin(i / 7 * 1.5708)]); }
  function kuppel(x, y, q, z, h, col) { dreh(x, y, bogen(q, z, h), col, 20); }
  /* Parlamentsgebäude: Hauptkuppel mit Tambour und Laterne bis 64 m, zwei Nebenkuppeln zur Aare. Masse gerundet, Schmuck weggelassen. */
  function bundeshaus(o2, z, g) { const [x, y] = o2.c, S = [.56, .55, .46]; dreh(x, y, [[15.5, z], [15.5, z + 7], [14.2, z + 7.6], [14.2, z + 9]], S, 8); dreh(x, y, bogen(13.4, z + 9, 14), KUPFER, 24); const k = z + 22.6; dreh(x, y, [[3.2, k], [3.0, k + 5], [3.6, k + 5.3]], [.62, .50, .24], 12); dreh(x, y, bogen(3.1, k + 5.3, 3.6), KUPFER, 12); dreh(x, y, [[.35, k + 8.8], [.05, g + 64]], [.62, .50, .24], 6); const s2 = o2.ax[0] > 0 ? 1 : -1, A2 = Math.abs(o2.ax[0]) > Math.abs(o2.ay[0]) ? [o2.ax, o2.ay, o2.l, o2.w] : [o2.ay, o2.ax, o2.w, o2.l], sued = A2[1][1] < 0 ? 1 : -1; for (const e of [-1, 1]) { const px = x + A2[0][0] * e * A2[2] * .36 + A2[1][0] * sued * A2[3] * .36, py = y + A2[0][1] * e * A2[2] * .36 + A2[1][1] * sued * A2[3] * .36; dreh(px, py, [[5.6, z], [5.6, z + 6], [6, z + 6.4]], S, 8); dreh(px, py, bogen(5.4, z + 6.4, 6), KUPFER, 16); dreh(px, py, [[.9, z + 12], [.7, z + 14.5], [.05, z + 17]], [.62, .50, .24], 8); } }
  /* Giebelwand: gehört zur Fassade (gleiches Material), damit Fenster bis unters Dach reichen */
  function gable(a, b2, top, col = [.55, .53, .44]) {
    const len = Math.hypot(b2[0] - a[0], b2[1] - a[1]) || 1, nx = (b2[1] - a[1]) / len, ny = -(b2[0] - a[0]) / len;
    for (const p of [a, b2, top]) { W.pos.push(p[0], p[2], -p[1]); W.nrm.push(nx, 0, -ny); W.col.push(...col); W.fac.push(0, 99, 3.4, 99); W.sty.push(4, 0); }
  }
  const mkGeo = (S, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.col, 3)); extra && extra(g); g.computeBoundingSphere(); return trackGeometry(g); };
  const wallGeo = mkGeo(W, g => { g.setAttribute('aFac', new THREE.Float32BufferAttribute(W.fac, 4)); g.setAttribute('aSty', new THREE.Float32BufferAttribute(W.sty, 2)); });
  const roofGeo = mkGeo(RF);
  const walls = new THREE.Mesh(wallGeo, facadeMaterial(U)); walls.castShadow = walls.receiveShadow = true;
  const roofs = new THREE.Mesh(roofGeo, roofMaterial(U)); roofs.castShadow = roofs.receiveShadow = true;
  group.add(walls, roofs);
  /* Zytglogge: Zifferblätter nach Osten und Westen, zeigen die echte Uhrzeit */
  let zeiger = null;
  if (uhr) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: .6, transparent: true, alphaTest: .4, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .06 }), geo2 = trackGeometry(new THREE.PlaneGeometry(6.6, 6.6)); let alt2 = -1;
    zeiger = d => { const m = d.getHours() * 60 + d.getMinutes(); mat.emissiveIntensity = .05 + U.night.value * .5; if (m === alt2) return; alt2 = m; g.clearRect(0, 0, 256, 256); g.save(); g.translate(128, 128); const ring = (q, f) => { g.beginPath(); g.arc(0, 0, q, 0, 6.2832); g.fillStyle = f; g.fill(); }; ring(127, '#6b1f1a'); ring(120, '#c9a24a'); ring(114, '#14171c'); ring(80, '#c9a24a'); ring(76, '#22384f'); g.fillStyle = '#e8c463'; g.font = '600 23px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((z, i) => { g.save(); g.rotate(i / 12 * 6.2832); g.fillText(z, 0, -97); g.restore(); }); const hand = (w2, l, b2) => { g.save(); g.rotate(w2); g.fillStyle = '#f0cf6d'; g.beginPath(); g.moveTo(-b2, 14); g.lineTo(-b2 * .6, -l); g.lineTo(0, -l - 9); g.lineTo(b2 * .6, -l); g.lineTo(b2, 14); g.fill(); g.restore(); }; hand(m / 720 * 6.2832, 52, 6); hand(m % 60 / 60 * 6.2832, 84, 4); ring(7, '#f0cf6d'); g.restore(); tx.needsUpdate = true; };
    const o3 = uhr.obb, [ax, l] = Math.abs(o3.ax[0]) > Math.abs(o3.ay[0]) ? [o3.ax, o3.l] : [o3.ay, o3.w]; for (const e of [-1, 1]) { const q = new THREE.Mesh(geo2, mat); q.position.set(o3.c[0] + ax[0] * e * (l / 2 + .25), uhr.h, -(o3.c[1] + ax[1] * e * (l / 2 + .25))); q.lookAt(q.position.x + ax[0] * e, uhr.h, q.position.z - ax[1] * e); group.add(q); } zeiger(new Date()); }

  /* ---------- Strassen, Wege, Plätze, Gleise, Gewässer, Grün ---------- */
  const RD = { pos: [], uv: [], cls: [] }, SW = { pos: [], uv: [] }, PV = { pos: [], uv: [] }, WA = { pos: [] }, GR = { pos: [] }, RL = { pos: [] };
  const roadGraph = [], footGraph = [], tramGraph = [], railGraph = [], corridors = [];
  for (const w of ways) {
    const t = w.t, g = w.g; if (g.length < 2) continue;
    if (t.highway && t.tunnel !== 'yes' && t.tunnel !== 'building_passage') {
      const closed = same(g[0], g[g.length - 1]) && g.length > 3;
      if (closed && (t.highway === 'pedestrian' || t.highway === 'footway' || t.highway === 'service') && area(g) > 30 * 0 && Math.abs(area(g)) > 60) { fill(g, PV, .06); continue; }
      const wd = +t.width || ROAD_W[t.highway] || 0; if (!wd) continue;
      const bridge = t.bridge && t.bridge !== 'no';
      const hf = heightFn(g, bridge);
      if (CAR.has(t.highway) && t.highway !== 'pedestrian') {
        ribbon(g, wd, hf, .05, RD, t.highway === 'service' ? 3 : t.highway === 'residential' || t.highway === 'living_street' ? 2 : 1);
        if (t.highway !== 'service' && t.highway !== 'motorway' && t.highway !== 'trunk' && !bridge) corridors.push({ g, hf, w: wd, side: t.sidewalk !== 'no' });
        roadGraph.push({ g, hf, w: wd, name: t.name || '', oneway: t.oneway === 'yes', speed: +(t.maxspeed || 0) || (alt(g[0][0], g[0][1]) ? 20 : t.highway === 'primary' || t.highway === 'secondary' ? 50 : 30), cls: t.highway, bus: t.bus === 'yes' || t.highway === 'primary' || t.highway === 'secondary' || t.highway === 'tertiary', restricted: (alt(g[0][0], g[0][1]) && t.bus === 'yes') || t.motor_vehicle === 'no' || t.access === 'no' || t.motor_vehicle === 'delivery' });
      } else if (FOOT.has(t.highway) || t.highway === 'pedestrian') {
        ribbon(g, wd, hf, .08, t.highway === 'pedestrian' ? PV : SW, 0);
        if (t.highway === 'pedestrian' && !bridge) corridors.push({ g, hf, w: wd, side: true });
        footGraph.push({ g, hf, w: wd });
      }
      if (FOOT.has(t.highway) || CAR.has(t.highway)) { /* auch Trottoirs neben Fahrbahnen sind Fusswege */
        if (CAR.has(t.highway) && t.highway !== 'motorway' && t.highway !== 'trunk' && t.highway !== 'service') footGraph.push({ g, hf, w: wd, side: wd / 2 + 1.15 });
      }
    }
    if (t.railway === 'tram' || t.railway === 'rail' || t.railway === 'light_rail') {
      const hf = heightFn(g, t.bridge && t.bridge !== 'no'); const gauge = t.railway === 'tram' ? 1.0 : 1.435;
      rails(g, hf, gauge);
      (t.railway === 'tram' ? tramGraph : railGraph).push({ g, hf, tunnel: t.tunnel === 'yes' });
    }
    if (t.waterway === 'river' || t.waterway === 'canal') { const hf = (x, y) => ground(x, y) + .3; ribbonFlat(g, +t.width || (t.waterway === 'river' ? 46 : 8), hf, WA); }
    if ((t.natural === 'water') && same(g[0], g[g.length - 1])) fill(g, WA, .25);
    if ((t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'recreation_ground' || t.leisure === 'pitch' || t.landuse === 'cemetery') && same(g[0], g[g.length - 1])) fill(g, GR, .04);
  }
  function heightFn(g, bridge) {
    if (!bridge) return (x, y) => ground(x, y);
    /* Brücke: Fahrbahn geradlinig zwischen den Widerlagern (Anfang/Ende), nicht dem Tal folgend */
    const a = ground(g[0][0], g[0][1]), z = ground(g[g.length - 1][0], g[g.length - 1][1]); let L = 0; const acc = [0];
    for (let i = 1; i < g.length; i++) { L += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); acc.push(L); }
    return (x, y) => { let best = 0, bd = 1e9; for (let i = 0; i < g.length; i++) { const d = Math.hypot(g[i][0] - x, g[i][1] - y); if (d < bd) { bd = d; best = i; } } const k = acc[best] / (L || 1); return Math.max(a + (z - a) * k, ground(x, y)); };
  }
  function ribbon(g, wd, hf, lift, S, cls, offset = 0) {
    let v = 0;
    for (let i = 0; i < g.length - 1; i++) {
      const p = g[i], q = g[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < .01) continue;
      const nx = -(q[1] - p[1]) / len, ny = (q[0] - p[0]) / len, o1 = offset - wd / 2, o2 = offset + wd / 2;
      const pts = [[p[0] + nx * o1, p[1] + ny * o1, 0, v], [p[0] + nx * o2, p[1] + ny * o2, 1, v], [q[0] + nx * o2, q[1] + ny * o2, 1, v + len], [q[0] + nx * o1, q[1] + ny * o1, 0, v + len]];
      for (const k of [0, 2, 1, 0, 3, 2]) { const [x, y, uu, vv] = pts[k]; S.pos.push(x, hf(x, y) + lift, -y); S.uv.push(uu, vv); S.cls && S.cls.push(cls, wd); }
      v += len;
    }
  }
  function ribbonFlat(g, wd, hf, S) { const tmp = { pos: [], uv: [] }; ribbon(g, wd, hf, 0, tmp, 0); S.pos.push(...tmp.pos); }
  function fill(g, S, lift) {
    let ring = g.slice(); if (same(ring[0], ring[ring.length - 1])) ring.pop(); if (ring.length < 3) return;
    let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) { return; }
    const flat = S === WA ? Math.min(...ring.map(p => ground(p[0], p[1]))) : null;
    tris.forEach(tr => [tr[0], tr[2], tr[1]].forEach(k => { const [x, y] = ring[k]; S.pos.push(x, (flat ?? ground(x, y)) + lift, -y); S.uv && S.uv.push(x * .25, y * .25); }));
  }
  function rails(g, hf, gauge) {
    for (const off of [-gauge / 2, gauge / 2]) { const tmp = { pos: [], uv: [] }; ribbon(g, .065, hf, .07, tmp, 0, off); RL.pos.push(...tmp.pos); }
  }
  /* Strassenraum bis zu den Fassaden: von der Achse aus seitlich bis zur nächsten Gebäudewand (max. 22 m) – so liegt zwischen
     den Häuserzeilen echtes Pflaster/Trottoir statt des unscharfen Luftbilds. Ohne Gebäude: normales Trottoir. */
  const CO = { pos: [], uv: [] };
  {
    const cell = 16, eg = new Map();
    bRings.forEach(r => { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length];
      const x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell), y0 = Math.floor(Math.min(a[1], b[1]) / cell), y1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ',' + y; (eg.get(k) || eg.set(k, []).get(k)).push([a, b]); } } });
    const ray = (ox, oy, dx, dy, max) => {
      let best = max; const seen = new Set();
      for (let t = 0; t <= max; t += cell / 2) { const k = Math.floor((ox + dx * t) / cell) + ',' + Math.floor((oy + dy * t) / cell); if (seen.has(k)) continue; seen.add(k);
        for (const [a, b] of eg.get(k) || []) { const ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
          const ax = a[0] - ox, ay = a[1] - oy, tt = (ax * ey - ay * ex) / den, u = (ax * dy - ay * dx) / den; if (tt > .2 && tt < best && u >= 0 && u <= 1) best = tt; } }
      return best;
    };
    corridors.forEach(r => {
      const pts = []; let acc = 0;
      for (let i = 0; i < r.g.length - 1; i++) { const p = r.g[i], q = r.g[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) continue; const dx = (q[0] - p[0]) / L, dy = (q[1] - p[1]) / L;
        for (let t = 0; t < L; t += 4) pts.push([p[0] + dx * t, p[1] + dy * t, dx, dy]); if (i === r.g.length - 2) pts.push([q[0], q[1], dx, dy]); }
      const side = r.w / 2 + (r.side ? 2.6 : .6);
      const edge = pts.map(([x, y, dx, dy]) => { let l = ray(x, y, -dy, dx, 22), rr = ray(x, y, dy, -dx, 22); l = l >= 22 ? side : Math.max(r.w / 2, l + .05); rr = rr >= 22 ? side : Math.max(r.w / 2, rr + .05);
        return [[x - dy * l, y + dx * l], [x + dy * rr, y - dx * rr]]; });
      for (let i = 0; i < edge.length - 1; i++) { const [a, b] = edge[i], [c, d] = edge[i + 1];
        for (const [x, y] of [a, c, b, b, c, d]) { CO.pos.push(x, r.hf(x, y) + .025, -y); CO.uv.push(x * .25, y * .25); } }
    });
  }
  const plain = (S, uv) => { const geo2 = new THREE.BufferGeometry(); geo2.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3)); if (uv && S.uv) geo2.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2)); if (S.cls) geo2.setAttribute('aCls', new THREE.Float32BufferAttribute(S.cls, 2)); geo2.computeVertexNormals(); geo2.computeBoundingSphere(); return trackGeometry(geo2); };
  const roadMesh = new THREE.Mesh(plain(RD, true), asphaltMaterial(U)); roadMesh.receiveShadow = true;
  const walkMesh = new THREE.Mesh(plain(SW, true), pavingMaterial(U, .42)); walkMesh.receiveShadow = true;
  const corrMesh = new THREE.Mesh(plain(CO, true), pavingMaterial(U, .36, true)); corrMesh.receiveShadow = true;
  const plazaMesh = new THREE.Mesh(plain(PV, true), pavingMaterial(U, .38, true)); plazaMesh.receiveShadow = true;
  const waterMesh = new THREE.Mesh(plain(WA), waterMaterial(U));
  const greenMesh = new THREE.Mesh(plain(GR), new THREE.MeshStandardMaterial({ color: 0x4d5f3a, roughness: 1 })); greenMesh.receiveShadow = true;
  const railMesh = new THREE.Mesh(plain(RL), new THREE.MeshStandardMaterial({ color: 0x5a5e63, roughness: .45, metalness: .6 }));
  [greenMesh, waterMesh, corrMesh, plazaMesh, walkMesh, roadMesh, railMesh].forEach((m, i) => { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; m.material.polygonOffsetUnits = -2 - i * 2; group.add(m); });

  /* ---------- Bäume, Laternen, Ampeln (instanziert) ---------- */
  const nodes = data.nodes || [];
  const trees = nodes.filter(n => n.t.natural === 'tree').map(n => ({ p: n.p, conifer: n.t.leaf_type === 'needleleaved' }));
  const month = new Date().getMonth(); const winter = month >= 10 || month <= 2;
  const treeMesh = instTrees(trees, winter);
  /* Laternen: echte OSM-Laternen; Lücken (> 24 m ohne Laterne) werden ergänzt – in der Altstadt als typische
     Berner Seilleuchten über der Gassenmitte, sonst als Mastleuchten am Strassenrand (Ergänzung = stilisiert) */
  const realLamps = nodes.filter(n => n.t.highway === 'street_lamp').map(n => ({ p: n.p, hang: false }));
  const lamps = realLamps.concat(autoLamps(roadGraph.concat(footGraph.filter(f => !f.side && f.w >= 4)), realLamps));
  const lampMesh = instLamps(lamps);
  const signals = nodes.filter(n => n.t.highway === 'traffic_signals').map(n => n.p);
  const sig = instSignals(signals);
  [treeMesh, lampMesh.poles, lampMesh.heads, lampMesh.hangs, lampMesh.cables, sig.poles, sig.lights].forEach(m => m && group.add(m));

  /* Bäume: Laubbäume im Winter kahl mit verzweigter Krone, im Sommer mit Laub; Nadelbäume als Kegelkrone.
     Nur die nächsten Bäume werden gezeichnet (Detailstufe nach Abstand), weiter weg zeigt das Luftbild die Bäume. */
  function branchTree(leaves) {
    const parts = [], cols = [], bark = [.27, .22, .18];
    const seg = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const c = new THREE.CylinderGeometry(r1, r0, L, 5, 1, true); c.translate(0, L / 2, 0);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); c.translate(a.x, a.y, a.z); parts.push(c); cols.push(bark); };
    let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    const grow = (p, dir, len, r, depth) => {
      const e = p.clone().addScaledVector(dir, len); seg(p, e, r, r * .68);
      if (depth === 0) { if (leaves) { const b = new THREE.IcosahedronGeometry(len * .9, 0); b.translate(e.x, e.y, e.z); parts.push(b); cols.push([.2, .32, .16]); } return; }
      const n = depth > 2 ? 3 : 2;
      for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, tilt = .45 + R() * .5; const nd = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).lerp(dir, .35).normalize();
        grow(e, nd, len * (.62 + R() * .15), r * .62, depth - 1); }
    };
    grow(new THREE.Vector3(0, -.3, 0), new THREE.Vector3(0, 1, 0), 3.4, .2, 4);
    return mergeGeos(parts, cols);
  }
  function conifer() { const t = new THREE.CylinderGeometry(.12, .2, 2, 5); t.translate(0, 1, 0); const c1 = new THREE.ConeGeometry(2.2, 5.5, 8); c1.translate(0, 4.2, 0); const c2 = new THREE.ConeGeometry(1.6, 4, 8); c2.translate(0, 7, 0); return mergeGeos([t, c1, c2], [[.27, .22, .18], [.12, .2, .13], [.13, .22, .14]]); }
  function instTrees(list, bare) {
    if (!list.length) return null;
    const N = ctx.tier === 'hoch' ? 700 : ctx.tier === 'ausgewogen' ? 360 : 140;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const decid = new THREE.InstancedMesh(trackGeometry(branchTree(!bare)), mat, N), con = new THREE.InstancedMesh(trackGeometry(conifer()), mat, Math.ceil(N / 3));
    decid.castShadow = con.castShadow = true; decid.count = con.count = 0;
    const g = new THREE.Group(); g.add(decid, con);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
    let last = null;
    g.userData.update = (fx, fy) => {
      if (last && Math.hypot(fx - last[0], fy - last[1]) < 40) return; last = [fx, fy];
      const near = list.map((t, i) => [(t.p[0] - fx) ** 2 + (t.p[1] - fy) ** 2, i]).sort((a, b) => a[0] - b[0]);
      decid.count = con.count = 0;
      for (const [, i] of near) { const t = list[i], m = t.conifer ? con : decid; if (m.count >= m.instanceMatrix.count) { if (decid.count >= decid.instanceMatrix.count) break; continue; }
        const sc = .75 + ((i * 7919) % 100) / 180; M.compose(P.set(t.p[0], ground(t.p[0], t.p[1]), -t.p[1]), q.setFromAxisAngle(Y, i * 2.3), S.set(sc, sc * (.9 + (i % 7) * .03), sc)); m.setMatrixAt(m.count++, M); }
      decid.instanceMatrix.needsUpdate = con.instanceMatrix.needsUpdate = true;
    };
    return g;
  }
  function autoLamps(graph, have) {
    const out = [], cell = 24, grid = new Set(), key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
    const near = (x, y) => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (grid.has((Math.floor(x / cell) + dx) + ',' + (Math.floor(y / cell) + dy))) return true; return false; };
    have.forEach(l => grid.add(key(l.p[0], l.p[1])));
    graph.forEach(r => { if (r.cls === 'service' || r.cls === 'motorway') return; let acc = 12;
      for (let i = 0; i < r.g.length - 1; i++) { const p = r.g[i], q = r.g[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .1) continue;
        while (acc < L) { const k = acc / L, x = p[0] + (q[0] - p[0]) * k, y = p[1] + (q[1] - p[1]) * k, hang = alt(x, y);
          const nx = -(q[1] - p[1]) / L, ny = (q[0] - p[0]) / L, sd = hang ? 0 : (out.length % 2 ? 1 : -1) * (r.w / 2 + .7);
          const px = x + nx * sd, py = y + ny * sd;
          if (!near(px, py)) { out.push({ p: [px, py], hang, d: [(q[0] - p[0]) / L, (q[1] - p[1]) / L], w: 16 }); grid.add(key(px, py)); }
          acc += hang ? 20 : 30; }
        acc -= L; } });
    return out.slice(0, 2500);
  }
  function instLamps(list) {
    const poleL = list.filter(l => !l.hang), hangL = list.filter(l => l.hang);
    const pole = new THREE.CylinderGeometry(.06, .09, 5.2, 6); pole.translate(0, 2.6, 0);
    const arm = new THREE.BoxGeometry(.06, .06, .9); arm.translate(0, 5.15, .4);
    const poles = new THREE.InstancedMesh(trackGeometry(mergeGeos([pole, arm], [[.17, .18, .19], [.17, .18, .19]])), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .7 }), Math.max(1, poleL.length));
    const head = new THREE.CylinderGeometry(.12, .3, .16, 10); head.translate(0, 5.05, .8);
    const lantern = new THREE.CylinderGeometry(.22, .14, .42, 8); lantern.translate(0, 6.6, 0);
    const cap = new THREE.ConeGeometry(.3, .14, 8); cap.translate(0, 6.88, 0);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, emissive: 0xffd2a0, emissiveIntensity: 0, roughness: .4 });
    const heads = new THREE.InstancedMesh(trackGeometry(head), headMat, Math.max(1, poleL.length));
    const hangs = new THREE.InstancedMesh(trackGeometry(mergeGeos([lantern, cap], [[1, 1, 1], [.15, .15, .15]])), headMat, Math.max(1, hangL.length));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
    poleL.forEach((l, i) => { M.compose(P.set(l.p[0], ground(l.p[0], l.p[1]), -l.p[1]), Q.setFromAxisAngle(Y, (i * 2.399) % 6.28), S); poles.setMatrixAt(i, M); heads.setMatrixAt(i, M); });
    hangL.forEach((l, i) => { M.makeTranslation(l.p[0], ground(l.p[0], l.p[1]), -l.p[1]); hangs.setMatrixAt(i, M); });
    /* Spannseile der Berner Seilleuchten quer über die Gasse */
    const cableG = new THREE.BoxGeometry(.025, .025, 1); cableG.translate(0, 6.95, 0);
    const cables = new THREE.InstancedMesh(trackGeometry(cableG), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .6 }), Math.max(1, hangL.length)); cables.count = hangL.length;
    hangL.forEach((l, i) => { const w = l.w || 14; M.compose(P.set(l.p[0], ground(l.p[0], l.p[1]), -l.p[1]), Q.setFromAxisAngle(Y, Math.atan2(l.d ? l.d[1] : 0, l.d ? l.d[0] : 1)), S.set(1, 1, w)); cables.setMatrixAt(i, M); });
    S.set(1, 1, 1);
    poles.count = heads.count = poleL.length; hangs.count = hangL.length; poles.castShadow = true;
    return { poles, heads, hangs, cables, headMat };
  }
  function instSignals(list) {
    if (!list.length) return { poles: null, lights: null, set() {} };
    const pole = new THREE.CylinderGeometry(.07, .07, 3.2, 6); pole.translate(0, 1.6, 0);
    const box = new THREE.BoxGeometry(.32, .9, .28); box.translate(0, 3.1, 0);
    const poles = new THREE.InstancedMesh(trackGeometry(mergeGeos([pole, box], [[.15, .16, .17], [.1, .1, .1]])), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .3 }), list.length);
    const lamp = new THREE.SphereGeometry(.11, 8, 6); lamp.translate(0, 3.1, .15);
    const lights = new THREE.InstancedMesh(trackGeometry(lamp), new THREE.MeshBasicMaterial({ toneMapped: false }), list.length);
    const M = new THREE.Matrix4();
    list.forEach((p, i) => { M.makeTranslation(p[0], ground(p[0], p[1]), -p[1]); poles.setMatrixAt(i, M); lights.setMatrixAt(i, M); lights.setColorAt(i, new THREE.Color(0, 1.4, .5)); });
    return { poles, lights, list };
  }

  /* Lichtkegel der Strassenlaternen: wenige echte Lichtquellen an den nächsten Laternen (nur nachts, nur in Bodennähe) */
  const nLights = ctx.tier === 'hoch' ? 8 : ctx.tier === 'ausgewogen' ? 4 : 0, lampLights = [];
  for (let i = 0; i < nLights; i++) { const L = new THREE.PointLight(0xffc98a, 0, 32, 2); L.visible = false; group.add(L); lampLights.push(L); }
  ctx.log.info('welt', `Stadt ${data.name}: ${nB} Gebäude, ${roadGraph.length} Strassen, ${trees.length} Bäume, ${lamps.length} Laternen`);
  const api = {
    name: 'stadt:' + data.name, group, uniforms: U, center: [lat0, lon0], ground, geo, alt, local: (la, lo) => [(lo - lon0) * kx, (la - lat0) * ky], radius: data.radius,
    graphs: { road: roadGraph, foot: footGraph, tram: tramGraph, rail: railGraph, signals },
    stats: { gebaeude: nB, strassen: roadGraph.length, baeume: trees.length, laternen: lamps.length, ampeln: signals.length, quelle: 'OpenStreetMap (ODbL)', stand: data.stand },
    /** Ampelphase je Ampel: 0 grün, 1 gelb, 2 rot – nach Position versetzt, 34 s Zyklus */
    signalState(i, t) { const ph = ((t / 1000 + i * 7.3) % 34); return ph < 15 ? 0 : ph < 18 ? 1 : 2; },
    update(c) {
      U.time.value = performance.now() / 1000;
      if (zeiger) zeiger(c.time || new Date());
      if (sig.lights) { const col = new THREE.Color(); sig.list.forEach((_, i) => { const s = api.signalState(i, performance.now()); sig.lights.setColorAt(i, col.setRGB(s === 2 ? 2 : s === 1 ? 2 : 0, s === 2 ? .1 : s === 1 ? 1.2 : 1.6, s === 0 ? .6 : 0)); }); sig.lights.instanceColor.needsUpdate = true; }
      if (treeMesh) { const [tx, ty] = api.local(c.view.lat, c.view.lon); treeMesh.userData.update(tx, ty); treeMesh.visible = c.view.range < 4000; }
      lampMesh.headMat.emissiveIntensity = U.lampsOn.value * 2.4;
      const lightsOn = U.lampsOn.value > .3 && c.view.range < 700 && lampLights.length;
      if (lightsOn) {
        const [fx, fy] = api.local(c.view.lat, c.view.lon);
        const near = lamps.map((l, i) => [Math.hypot(l.p[0] - fx, l.p[1] - fy), i]).sort((a, b) => a[0] - b[0]).slice(0, lampLights.length);
        lampLights.forEach((L, k) => { const n = near[k]; if (!n) { L.visible = false; return; } const l = lamps[n[1]], p = l.p; L.position.set(p[0], ground(p[0], p[1]) + (l.hang ? 6.4 : 4.9), -p[1]); L.intensity = 240 * U.lampsOn.value; L.visible = true; });
      } else lampLights.forEach(L => { if (L.visible) L.visible = false; });
      group.visible = c.alt < 60000;
    },
    /** Höhe von Gebäuden an einem Punkt (für Kamera-Sicherheit): einfache Rasterabfrage */
    dispose(c) { c.freeObject(group); },
  };
  /* Raster der Gebäudehöhen für Kamera und Sichtlinien */
  api.obstacles = obstacleGrid(ways, ground);
  /* benannte Sehenswürdigkeiten aus OSM */
  api.pois = (data.nodes || []).filter(n => n.t.name && (n.t.tourism || n.t.historic)).map(n => { const [lat, lon] = geo(n.p[0], n.p[1]); return { name: n.t.name, lat, lon, art: n.t.tourism || n.t.historic }; });
  /* Rohdaten und Bauhilfen freigeben: Geometrie liegt jetzt auf der Grafikkarte, die JS-Listen würden sonst im Speicher bleiben */
  for (const S of [W, RF, RD, SW, PV, WA, GR, RL, CO]) for (const k in S) S[k] = null;
  ways.length = 0; if (data.nodes) data.nodes.length = 0; bRings.length = 0; corridors.length = 0;
  return api;
}

/* ---------- Materialien ---------- */
function facadeMaterial(U) {
  /* Fassade: Stein/Verputz, Gesimse, Fenster mit Rahmen, Leibung und echter Raumtiefe (Interior Mapping),
     Lauben in der Berner Altstadt (begehbarer Bogengang mit beleuchteten Läden), Schaufenster und Türen. Alles prozedural. */
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNight: U.night, uWet: U.wet, uSnow: U.snow, uAnalysis: U.analysis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFac; attribute vec2 aSty; varying vec4 vFac; varying vec2 vSty; varying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFac = aFac; vSty = aSty; vWPos = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight, uWet, uSnow, uAnalysis; varying vec4 vFac; varying vec2 vSty; varying vec3 vWPos; varying vec3 vWN;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      /* Raum hinter dem Fenster: Strahl aus der Fassade in einen Quader (Breite w, Höhe h, Tiefe d) */
      vec3 room(vec2 p, vec3 r, float w, float h, float d, float id, float lit, float shop) {
        float tx = r.x > 0. ? (w - p.x) / r.x : -p.x / min(r.x, -1e-4);
        float ty = r.y > 0. ? (h - p.y) / r.y : -p.y / min(r.y, -1e-4);
        float tz = d / max(r.z, 1e-4), t = min(tx, min(ty, tz));
        vec3 q = vec3(p, 0.) + r * t; vec3 c;
        float tone = hh(vec2(id, 3.1));
        if (t == tz) { c = mix(vec3(.55, .5, .44), vec3(.42, .45, .5), tone); c *= .8 + .2 * step(.5, fract(q.x / w * 2. + tone)); if (shop > .5) c = mix(c, vec3(.75, .7, .6) * (.6 + .4 * step(.4, fract(q.y * 1.4))), .8); }
        else if (t == ty) { c = r.y > 0. ? vec3(.78, .76, .72) : mix(vec3(.28, .2, .14), vec3(.36, .34, .32), tone) * (.85 + .15 * step(.5, fract(q.z * 2.))); }
        else { c = mix(vec3(.6, .56, .5), vec3(.5, .52, .56), tone) * .85; }
        c *= .55 + .45 * smoothstep(0., d, q.z);                                    /* tiefer = dunkler */
        float curtain = step(.55, hh(vec2(id, 7.7))) * smoothstep(.0, .06, abs(p.x / w - .5) - .32);
        c = mix(c, vec3(.85, .82, .74), curtain * .8);
        return c * mix(.35, 1.6, lit);
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float st = vSty.x, seed = vSty.y, fh = vFac.z, top = vFac.w;
      float lvl = floor(vFac.y / fh), fy = fract(vFac.y / fh);
      bool old = st < .5, gable = st > 3.5;
      float colW = st > 1.5 && st < 2.5 ? 1.8 : old ? 2.6 : 2.7;
      float ci = floor(vFac.x / colW), cx = fract(vFac.x / colW);
      float groundF = step(vFac.y, fh * (old ? 1.25 : 1.08)), belowTop = step(vFac.y, top - 1.1);
      /* Stein und Putz */
      float stone = vn(vec2(vFac.x * 1.3, vFac.y * 2.6)) * .5 + vn(vec2(vFac.x * 6., vFac.y * 8.)) * .25;
      float courses = old ? (1. - smoothstep(.0, .03, abs(fract(vFac.y / .52) - .5) - .47)) * .12 + (1. - smoothstep(.0, .03, abs(fract(vFac.x / 1.1 + step(.5, fract(vFac.y / 1.04)) * .5) - .5) - .475)) * .08 : 0.;
      diffuseColor.rgb *= (.82 + stone * .26) * (1. - courses);
      /* Gesimse: Sockel, Stockwerkband, Traufgesims */
      float band = (1. - smoothstep(.0, .05, abs(fy - .02))) * step(fh * 1.2, vFac.y) * belowTop * (old ? .25 : .12);
      float cornice = smoothstep(top - 1.1, top - .6, vFac.y) * (1. - step(top - .2, vFac.y)) * .3;
      diffuseColor.rgb *= 1. - band; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.15 + .03, cornice);
      diffuseColor.rgb *= .78 + .22 * smoothstep(0., 1.2, vFac.y);                 /* Sockelschmutz */
      /* Blickstrahl im Fassadensystem */
      vec3 N = normalize(vWN), Up = vec3(0., 1., 0.), T = normalize(cross(Up, N)), V = normalize(vWPos - cameraPosition);
      vec3 rr = vec3(dot(V, T), dot(V, Up), -dot(V, N));
      float ww = old ? .3 : st > 1.5 && st < 2.5 ? .1 : .28, wy0 = .24, wy1 = old ? .82 : .8;
      float inWin = step(ww, cx) * step(cx, 1. - ww) * step(wy0, fy) * step(fy, wy1) * (1. - groundF) * belowTop * (gable ? step(.5, step(vFac.y, 98.)) : 1.) * step(st, 3.5);
      float fw = .06;
      float frame = inWin * (1. - step(ww + fw, cx) * step(cx, 1. - ww - fw) * step(wy0 + fw * 1.4, fy) * step(fy, wy1 - fw));
      float mull = inWin * (1. - frame) * (1. - smoothstep(.0, .012, abs(cx - .5) - .012)) * (old ? 1. : step(.5, fract(seed * 7.)));
      float sill = step(ww - .03, cx) * step(cx, 1. - ww + .03) * step(wy0 - .05, fy) * step(fy, wy0) * (1. - groundF) * belowTop;
      float lit = step(hh(vec2(ci + seed * 91., lvl + seed * 37.)), mix(.06, .55, uNight));
      vec3 glow = vec3(0.); float glass = 0.;
      if (inWin > .5 && frame < .5) {
        /* Leibung: Fenster sitzt 18 cm tief – Schattenkante oben und seitlich */
        vec2 p = vec2((cx - ww - fw) / (1. - 2. * (ww + fw)) * colW * (1. - 2. * ww), (fy - wy0) * fh);
        vec3 c = room(vec2(p.x + colW * ww, p.y + fh * wy0), rr, colW, fh, 4.2, ci * 13. + lvl * 7. + seed * 101., lit, 0.);
        float rv = smoothstep(.0, .05, (wy1 - fw - fy)) * smoothstep(.0, .04, cx - ww - fw) * smoothstep(.0, .04, 1. - ww - fw - cx);
        diffuseColor.rgb = c * (.55 + .45 * rv) * (1. - mull * .8);
        glow = c * lit * (1. - mull) * .9; glass = 1. - mull;
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, old ? vec3(.7, .68, .6) : vec3(.86, .86, .84), frame);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.2 + .05, sill);
      roughnessFactor = mix(roughnessFactor, .05, glass);
      /* Erdgeschoss: Lauben (Altstadt), Schaufenster und Türen */
      float arch = 0.;
      if (groundF > .5 && old) {
        float aw = 4.4, ax = fract(vFac.x / aw), ay = vFac.y / (fh * 1.25), ai = floor(vFac.x / aw);
        float shape = .58 + .34 * sqrt(max(0., 1. - pow((ax - .5) / .36, 2.)));
        float opening = step(.14, ax) * step(ax, .86) * step(ay, shape);
        float rim = opening * (1. - step(.17, ax) * step(ax, .83) * step(ay, shape - .04));
        if (opening > .5) {
          /* Bogengang 4 m tief, hinten Ladenfront mit Licht */
          vec3 c = room(vec2(ax * aw, vFac.y), rr, aw, fh * 1.25 * shape, 4., ai * 5. + seed * 77., 1., 1.);
          c *= mix(.55, 1., step(.5, hh(vec2(ai, seed))));
          diffuseColor.rgb = mix(c, diffuseColor.rgb * .85, rim);
          c *= step(.3, hh(vec2(ai, seed * 7.))); glow = c * (.12 + uNight * .32) * (1. - rim); arch = 1.;
        }
      } else if (groundF > .5 && st < 3.5) {
        float sw = 4.2, sx = fract(vFac.x / sw), si = floor(vFac.x / sw), door = step(.72, hh(vec2(si, seed * 3.)));
        float shop = step(.07, sx) * step(sx, .93) * step(.06, fy) * step(fy, .86) * (1. - door) * step(.5, step(st, 2.5));
        float dr = door * step(.38, sx) * step(sx, .62) * step(fy, .78);
        if (shop > .5) { vec3 c = room(vec2(sx * sw, vFac.y), rr, sw, fh, 5., si * 11. + seed * 33., 1., 1.); diffuseColor.rgb = c * .8; glow = c * (.15 + uNight * .55); glass = 1.; arch = 1.; roughnessFactor = .05; }
        if (dr > .5) diffuseColor.rgb = vec3(.18, .13, .1) * (.8 + .2 * step(.5, fract(sx * 12.)));
      }
      diffuseColor.rgb *= 1. - uWet * .22 * (1. - glass); roughnessFactor *= 1. - uWet * .3;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .8, 1.) * (.3 + inWin), uAnalysis * .75);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += glow * (uNight * 1.4 + (arch > .5 ? .25 : 0.));
      totalEmissiveRadiance += vec3(.2, .7, 1.) * uAnalysis * (frame + step(.97, fract(vFac.y / fh))) * .8;`);
  };
  return m;
}
function roofMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSnow: U.snow, uWet: U.wet, uAnalysis: U.analysis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow, uWet, uAnalysis; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float rows = smoothstep(.0, .12, abs(fract(vW.y * 3.3) - .5));
      float tiles = .85 + .15 * fract(sin(dot(floor(vec2(vW.x + vW.z, vW.y * 3.3) * vec2(3.3, 1.)), vec2(12.9, 78.2))) * 43758.5);
      if (vWN.y < .95) diffuseColor.rgb *= tiles * (.82 + .18 * rows);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .98), uSnow * smoothstep(.3, .7, vWN.y));
      roughnessFactor *= 1. - uWet * .45;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .6, .8), uAnalysis * .6);`);
  };
  return m;
}
function asphaltMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: .9, metalness: 0, envMapIntensity: .5 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uWet: U.wet, uSnow: U.snow, uAnalysis: U.analysis, uTime: U.time });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCls; varying vec2 vUv2; varying vec2 vCls; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUv2 = uv; vCls = aCls; vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWet, uSnow, uAnalysis, uTime; varying vec2 vUv2; varying vec2 vCls; varying vec3 vW;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float grain = vn(vW.xz * 2.5) * .5 + vn(vW.xz * 13.) * .3 + vn(vW.xz * .25) * .4;
      diffuseColor.rgb *= .78 + grain * .3;
      float across = vUv2.x, along = vUv2.y, w = vCls.y;
      /* Markierungen: Mittellinie gestrichelt, Randlinien – nur auf Hauptstrassen */
      float main = step(vCls.x, 1.5);
      float centre = (1. - smoothstep(.0, .06 / max(w, 1.) * 2., abs(across - .5) - .5 / max(w, 1.) * .12)) * step(.5, fract(along / 6.)) * main;
      float edgeL = (1. - smoothstep(.0, .02, abs(across - .04))) * main * step(7., w);
      float edgeR = (1. - smoothstep(.0, .02, abs(across - .96))) * main * step(7., w);
      float mark = max(centre, max(edgeL, edgeR));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .82, .8), mark * .85);
      /* Nässe: dunkler, glatter (spiegelt Himmel und Lichter), Pfützen */
      float puddle = smoothstep(.55, .75, vn(vW.xz * .18 + 3.));
      float wet = uWet * (.6 + .4 * puddle);
      diffuseColor.rgb *= 1. - wet * .45; roughnessFactor = mix(roughnessFactor, .06, wet);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .92, .95), uSnow * .55 * (1. - main * .5));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .25, .35), uAnalysis * .7);`);
  };
  return m;
}
function pavingMaterial(U, tone, cobble = false) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(tone, tone * .97, tone * .92), roughness: .95, envMapIntensity: .35 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uWet: U.wet, uSnow: U.snow, uAnalysis: U.analysis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uWet, uSnow, uAnalysis; varying vec3 vW;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec2 g = vW.xz * ${cobble ? '3.4' : '2.4'}; vec2 id = floor(g + vec2(step(1., mod(floor(g.y), 2.)) * .5, 0.)), f = fract(g + vec2(step(1., mod(floor(g.y), 2.)) * .5, 0.));
      float joint = smoothstep(.0, .08, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
      diffuseColor.rgb *= (.82 + hh(id) * .22) * (.72 + .28 * joint);
      roughnessFactor = mix(roughnessFactor, .12, uWet * joint);
      diffuseColor.rgb *= 1. - uWet * .3 * joint;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .94, .97), uSnow * .7);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .3, .4), uAnalysis * .7);`);
  };
  return m;
}
function waterMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0x1d4a46, roughness: .08, metalness: .2 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.time });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vW;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec2 q = vW.xz * .35; float t = uTime;
      normal = normalize(normal + vec3(sin(q.x * 2.1 + t * 1.3) * .05 + sin(q.y * 3.7 - t * 2.) * .04, 0., cos(q.y * 2.6 + t * 1.6) * .05));`);
  };
  return m;
}

/* ---------- Geometrie-Helfer ---------- */
function mergeGeos(list, colors) {
  const pos = [], nrm = [], col = [];
  list.forEach((g, i) => { const n = g.index ? g.toNonIndexed() : g; const p = n.attributes.position, q = n.getAttribute('normal');
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nrm.push(q.getX(k), q.getY(k), q.getZ(k)); col.push(...colors[i]); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function colorFor(style, seed, tag) {
  if (tag) { try { const c = new THREE.Color(tag); return [c.r, c.g, c.b]; } catch (e) {} }
  const P = [/* Berner Sandstein: graugrün bis gelblich */ [[.43, .45, .36], [.40, .42, .34], [.48, .48, .38], [.38, .41, .34], [.52, .49, .39], [.46, .45, .35], [.42, .44, .38]], [[.64, .59, .49], [.60, .54, .43], [.55, .56, .53], [.68, .64, .55], [.58, .51, .41], [.52, .50, .42], [.66, .56, .43], [.61, .60, .56]], [[.62, .66, .7], [.72, .73, .74], [.55, .58, .6]], [[.6, .6, .58], [.5, .52, .54]]][Math.min(3, style)];
  return P[Math.floor(seed * P.length) % P.length];
}
const same = (a, b) => Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01;
function area(r) { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }
function centroid(r) { let x = 0, y = 0; r.forEach(p => { x += p[0]; y += p[1]; }); return [x / r.length, y / r.length]; }
function bbox(r) { let a = [1e9, 1e9, -1e9, -1e9]; r.forEach(p => { a = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])]; }); return a; }
function inside(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if (((r[i][1] > p[1]) !== (r[j][1] > p[1])) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; }
/* kleinstes ausgerichtetes Rechteck (Kantenrichtungen prüfen) – für Satteldächer */
function orientedBox(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .5) continue;
    const ax = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], ay = [-ax[1], ax[0]];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; r.forEach(s => { const u = s[0] * ax[0] + s[1] * ax[1], v = s[0] * ay[0] + s[1] * ay[1]; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); });
    const A = (a1 - a0) * (b1 - b0);
    if (!best || A < best.A) best = { A, ax, ay, a0, a1, b0, b1 };
  }
  if (!best) { const c0 = centroid(r); return { c: c0, ax: [1, 0], ay: [0, 1], l: 1, w: 1 }; }
  let { ax, ay, a0, a1, b0, b1 } = best; let l = a1 - a0, w = b1 - b0;
  const cu = (a0 + a1) / 2, cv = (b0 + b1) / 2, c = [ax[0] * cu + ay[0] * cv, ax[1] * cu + ay[1] * cv];
  if (w > l) { [ax, ay] = [ay, [-ax[0], -ax[1]]]; [l, w] = [w, l]; }   /* First entlang der langen Seite */
  return { c, ax, ay, l, w };
}
/* Hindernisraster: höchste Gebäudeoberkante je 8-m-Zelle */
function obstacleGrid(ways, ground) {
  const cell = 8, grid = new Map();
  for (const w of ways) { const t = w.t; if (!t.building && !t['building:part']) continue;
    const H = parseFloat(t.height) || (+t['building:levels'] || 4) * 3.3 + 3; const bb = bbox(w.g);
    const top = ground(w.g[0][0], w.g[0][1]) + H;
    for (let x = Math.floor(bb[0] / cell); x <= Math.floor(bb[2] / cell); x++) for (let y = Math.floor(bb[1] / cell); y <= Math.floor(bb[3] / cell); y++) {
      if (!inside([(x + .5) * cell, (y + .5) * cell], w.g) && (bb[2] - bb[0] > cell * 1.5)) continue;
      const k = x + ',' + y; grid.set(k, Math.max(grid.get(k) || 0, top)); } }
  return { top: (x, y) => grid.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) || null, cell };
}
