/* JARVIS REALITY ENGINE · Modellbau
   Erzeugt detaillierte 3D-Modelle (glTF 2.0 / GLB, PBR-Materialien) direkt im Browser – ohne fremde Downloads.
   Massstab 1:1 in Metern (keine künstliche Vergrösserung). Achsen: X vorne, Y links, Z oben.
   Fahrzeuge: Personenwagen (Limousine, Kombi, SUV), Lieferwagen, Lastwagen, Bus, Tram (3 Glieder), Zug (Lok + Wagen),
   Fahrrad mit Fahrer, Fussgänger mit Körperform und Gelenken, Flugzeug, Schiff, Ampel, Strassenlaterne. */
(() => {
  /* ---------- Geometrie-Sammler ---------- */
  const G = () => ({ p: [], n: [], c: [], i: [] });
  const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(v => Math.pow(v, 2.2));   // sRGB → linear
  function tri(g, a, b, c, col) {   // flaches Dreieck mit eigener Normale
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = g.p.length / 3; for (const v of [a, b, c]) { g.p.push(v[0], v[1], v[2]); g.n.push(nx, ny, nz); g.c.push(col[0], col[1], col[2]); } g.i.push(o, o + 1, o + 2);
  }
  const quad = (g, a, b, c, d, col) => { tri(g, a, b, c, col); tri(g, a, c, d, col); };
  function box(g, x0, y0, z0, x1, y1, z1, col) {
    const P = (x, y, z) => [x, y, z];
    quad(g, P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), col);   // vorne
    quad(g, P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), col);   // hinten
    quad(g, P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), col);   // links
    quad(g, P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col);   // rechts
    quad(g, P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col);   // oben
    quad(g, P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), col);   // unten
  }
  /* Seitenprofil (x,z, konvex, Gegenuhrzeigersinn) seitlich extrudiert; Breite darf mit der Höhe abnehmen (Karosserie-Einzug) */
  function prism(g, prof, hw0, hw1, col, colTop) {
    { let ar = 0; for (let k = 0; k < prof.length; k++) { const [x1, z1] = prof[k], [x2, z2] = prof[(k + 1) % prof.length]; ar += x1 * z2 - x2 * z1; } if (ar < 0) prof = prof.slice().reverse(); }   // immer Gegenuhrzeigersinn
    const zs = prof.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const hw = z => hw0 + (hw1 - hw0) * ((z - z0) / ((z1 - z0) || 1));
    const L = prof.map(([x, z]) => [x, hw(z), z]), R = prof.map(([x, z]) => [x, -hw(z), z]);
    const cx = prof.reduce((a, p) => a + p[0], 0) / prof.length, cz = prof.reduce((a, p) => a + p[1], 0) / prof.length;
    const cL = [cx, hw(cz), cz], cR = [cx, -hw(cz), cz];
    for (let k = 0; k < prof.length; k++) { const m = (k + 1) % prof.length;
      tri(g, cL, L[m], L[k], col); tri(g, cR, R[k], R[m], col);
      const up = (L[k][2] + L[m][2]) / 2 > z0 + (z1 - z0) * .55 && Math.abs(L[k][2] - L[m][2]) < Math.abs(L[k][0] - L[m][0]) * .6;
      quad(g, R[k], L[k], L[m], R[m], up && colTop ? colTop : col); }
  }
  /* Zylinder entlang einer Achse (Räder, Masten, Rumpf) */
  function cyl(g, cx, cy, cz, r, len, axis, col, seg = 14, r2 = r) {
    const pt = (a, t, rr) => { const u = Math.cos(a) * rr, v = Math.sin(a) * rr; return axis === 'y' ? [cx + u, cy + t, cz + v] : axis === 'x' ? [cx + t, cy + u, cz + v] : [cx + u, cy + v, cz + t]; };
    const h = len / 2;
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2;
      const A = pt(a, -h, r), B = pt(b, -h, r), C = pt(b, h, r2), D = pt(a, h, r2);
      if (axis === 'y') quad(g, A, D, C, B, col); else quad(g, A, B, C, D, col);
      const c0 = pt(0, -h, 0), c1 = pt(0, h, 0);
      if (axis === 'y') { tri(g, c0, A, B, col); tri(g, c1, C, D, col); } else { tri(g, c0, B, A, col); tri(g, c1, D, C, col); } }
  }
  function sphere(g, cx, cy, cz, rx, ry, rz, col, seg = 10) {
    const P = (i, j) => { const th = i / seg * Math.PI, ph = j / seg * Math.PI * 2; return [cx + rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.sin(th) * Math.sin(ph), cz + rz * Math.cos(th)]; };
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) quad(g, P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col);
  }

  /* Glatte Karosserie: Querschnitte (Superellipse) entlang X, weiche Normalen – statt Klötzen
     st: [{x, w, b, t, n}] – Breite, Unterkante, Oberkante, Rundung (2 = Ellipse, 6 = fast eckig) */
  function loft(g, st, col, seg = 20, colTopFrom = null, colTop = null) {
    const R = st.map(s => { const ring = []; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), e = 2 / (s.n || 4);
      ring.push([s.x, (s.w / 2) * Math.sign(ca) * Math.pow(Math.abs(ca), e), (s.b + s.t) / 2 + ((s.t - s.b) / 2) * Math.sign(sa) * Math.pow(Math.abs(sa), e)]); } return ring; });
    const N = R.map((ring, i) => ring.map((p, j) => { const a = R[Math.max(0, i - 1)][j], b = R[Math.min(R.length - 1, i + 1)][j], c = ring[(j + seg - 1) % seg], d = ring[(j + 1) % seg];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const cz = (st[i].b + st[i].t) / 2, out = [0, p[1], p[2] - cz]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(x => -x); const l = Math.hypot(...n) || 1; return n.map(x => x / l); }));
    const o0 = g.p.length / 3;
    R.forEach((ring, i) => ring.forEach((p, j) => { g.p.push(...p); g.n.push(...N[i][j]); const cc = colTopFrom != null && p[2] >= colTopFrom ? colTop : col; g.c.push(cc[0], cc[1], cc[2]); }));
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = o0 + i * seg + j, b = o0 + i * seg + (j + 1) % seg, c = a + seg, d = b + seg; g.i.push(a, c, b, b, c, d); }
    // Deckel vorne/hinten
    for (const [i, dir] of [[0, -1], [R.length - 1, 1]]) { const ring = R[i], cx = ring[0][0], cz = (st[i].b + st[i].t) / 2; const oc = g.p.length / 3; g.p.push(cx, 0, cz); g.n.push(dir, 0, 0); g.c.push(...col);
      const ob = g.p.length / 3; ring.forEach(p => { g.p.push(...p); g.n.push(dir, 0, 0); g.c.push(...col); }); for (let j = 0; j < seg; j++) { const a = ob + j, b = ob + (j + 1) % seg; if (dir > 0) g.i.push(oc, a, b); else g.i.push(oc, b, a); } }
  }
  function loftZ(g, st, col, seg = 12) {   // senkrechter Loft (Körperteile): st [{z, w (Breite y), d (Tiefe x), cx}]
    const t = G(); loft(t, st.map(q => ({ x: q.z, w: q.w, b: (q.cx || 0) - q.d / 2, t: (q.cx || 0) + q.d / 2, n: q.n || 2.4 })), col, seg);
    const o = g.p.length / 3;
    for (let k = 0; k < t.p.length; k += 3) { g.p.push(t.p[k + 2], t.p[k + 1], t.p[k]); g.n.push(t.n[k + 2], t.n[k + 1], t.n[k]); g.c.push(t.c[k], t.c[k + 1], t.c[k + 2]); }
    for (let k = 0; k < t.i.length; k += 3) g.i.push(o + t.i[k], o + t.i[k + 2], o + t.i[k + 1]);
  }
  const smoothCar = (o) => {   // gemeinsame, glatte Karosserie für alle Personenwagen
    const { paint, glass, head, tail, metal, matte, c, L, W, H, wb, r, belt, hood, kind, rimCol, caliper } = o; const hl = L / 2;
    const deck = kind === 'sedan' ? belt + .04 : belt - .02, nose = hood - .18;
    loft(paint, [ { x: hl, w: W - .26, b: .30, t: nose, n: 3 }, { x: hl - .08, w: W - .08, b: .24, t: hood - .06, n: 4 }, { x: hl - .45, w: W, b: .22, t: hood, n: 5 },
      { x: hl - 1.15, w: W, b: .22, t: belt, n: 6 }, { x: 0, w: W, b: .22, t: belt + .01, n: 6 }, { x: -hl + .75, w: W - .02, b: .22, t: deck, n: 6 }, { x: -hl + .12, w: W - .12, b: .26, t: deck - .06, n: 4 }, { x: -hl, w: W - .3, b: .34, t: deck - .2, n: 3 } ], c, 24);
    const ws = hl - 1.12, rf = kind === 'sedan' ? -hl + 1.05 : -hl + .38, rt = kind === 'sedan' ? -hl + .3 : -hl + .2;
    loft(glass, [ { x: ws, w: W - .2, b: belt - .02, t: belt + .02, n: 4 }, { x: ws - .5, w: W - .26, b: belt - .02, t: H - .14, n: 5 }, { x: ws - .9, w: W - .3, b: belt - .02, t: H - .02, n: 6 },
      { x: rf + .4, w: W - .3, b: belt - .02, t: H - .03, n: 6 }, { x: rf, w: W - .34, b: belt - .02, t: kind === 'sedan' ? H - .25 : H - .1, n: 5 }, { x: rt, w: W - .4, b: belt - .02, t: belt + .06, n: 4 } ], GLASS, 20, H - .1, c);
    // Felgen, Reifen, Bremssättel
    for (const x of [wb / 2 - .02, -wb / 2 - .02]) for (const s of [1, -1]) { cyl(matte, x, s * (W / 2 - .13), r, r, .24, 'y', TYRE, 24); cyl(metal, x, s * (W / 2 - .005), r, r * .66, .025, 'y', rimCol || RIM, 18);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; box(metal, x + Math.cos(a) * r * .3 - .03, s * (W / 2 - .01) - .012, r + Math.sin(a) * r * .3 - .03, x + Math.cos(a) * r * .3 + .03, s * (W / 2 - .01) + .012, r + Math.sin(a) * r * .3 + .03, rimCol || RIM); }
      if (caliper) box(paint, x + .12, s * (W / 2 - .08) - .03, r + .02, x + .26, s * (W / 2 - .08) + .03, r + .18, caliper); }
    // Lichter: schmale LED-Leisten, Rückleuchten über die Breite (Sportback-Stil)
    for (const s of [1, -1]) { box(head, hl - .1, s * (W / 2 - .42) - .2, hood - .16, hl - .02, s * (W / 2 - .42) + .2, hood - .1, [1, 1, 1]);
      box(tail, -hl - .01, s * (W / 2 - .38) - .24, deck - .16, -hl + .06, s * (W / 2 - .38) + .24, deck - .1, [1, 1, 1]);
      box(paint, ws - .05, s * (W / 2 + .06) - .07, belt + .02, ws + .1, s * (W / 2 + .06) + .07, belt + .13, c); }
    box(matte, hl - .06, -.45, .3, hl + .01, .45, nose - .04, BLACK); box(matte, hl - .04, -.26, .27, hl + .02, .26, .38, PLATE); box(matte, -hl - .02, -.26, .46, -hl + .03, .26, .58, PLATE);
    box(matte, -hl - .03, -W / 2 + .15, .24, -hl + .25, W / 2 - .15, .4, BLACK);
  };
  /* ---------- GLB schreiben ---------- */
  const MAT = {
    paint: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: .62, roughnessFactor: .28 } },
    matte: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: .82 } },
    metal: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: .9, roughnessFactor: .25 } },
    glass: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: .2, roughnessFactor: .07 } },
    head: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: .3 }, emissiveFactor: [1, .93, .8] },
    tail: { pbrMetallicRoughness: { baseColorFactor: [1, .1, .08, 1], metallicFactor: 0, roughnessFactor: .3 }, emissiveFactor: [.85, .04, .03] },
    amber: { pbrMetallicRoughness: { baseColorFactor: [1, .6, .1, 1], metallicFactor: 0, roughnessFactor: .3 }, emissiveFactor: [1, .55, .08] },
    green: { pbrMetallicRoughness: { baseColorFactor: [.2, 1, .5, 1], metallicFactor: 0, roughnessFactor: .3 }, emissiveFactor: [.15, 1, .45] },
    lamp: { pbrMetallicRoughness: { baseColorFactor: [1, .9, .7, 1], metallicFactor: 0, roughnessFactor: .3 }, emissiveFactor: [1, .82, .55] },
  };
  /* nodes: [{ name, t:[x,y,z], prims: { matName: G } }] */
  function write(nodes) {
    const json = { asset: { version: '2.0', generator: 'JARVIS Reality Engine' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
    const matIdx = {}; const chunks = []; let off = 0;
    const view = (arr, target) => { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (b.byteLength % 4)) % 4; chunks.push(b); if (pad) chunks.push(new Uint8Array(pad)); json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.byteLength, target }); off += b.byteLength + pad; return json.bufferViews.length - 1; };
    for (const nd of nodes) {
      const prims = [];
      for (const [m, g] of Object.entries(nd.prims)) { if (!g.i.length) continue;
        if (matIdx[m] == null) { json.materials.push(Object.assign({ name: m, doubleSided: false }, JSON.parse(JSON.stringify(MAT[m])))); matIdx[m] = json.materials.length - 1; }
        const P = new Float32Array(g.p), N = new Float32Array(g.n), C = new Float32Array(g.c), big = g.p.length / 3 > 65535, I = big ? new Uint32Array(g.i) : new Uint16Array(g.i);
        const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let k = 0; k < P.length; k += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[k + a]); mx[a] = Math.max(mx[a], P[k + a]); }
        const acc = (bv, type, ct, count, extra) => { json.accessors.push(Object.assign({ bufferView: bv, componentType: ct, count, type }, extra || {})); return json.accessors.length - 1; };
        const cnt = P.length / 3;
        const aP = acc(view(P, 34962), 'VEC3', 5126, cnt, { min: mn, max: mx }), aN = acc(view(N, 34962), 'VEC3', 5126, cnt), aC = acc(view(C, 34962), 'VEC3', 5126, cnt);
        const aI = acc(view(I, 34963), 'SCALAR', big ? 5125 : 5123, I.length);
        prims.push({ attributes: { POSITION: aP, NORMAL: aN, COLOR_0: aC }, indices: aI, material: matIdx[m] });
      }
      if (!prims.length) continue;
      json.meshes.push({ primitives: prims }); json.nodes.push({ name: nd.name, mesh: json.meshes.length - 1, translation: nd.t || [0, 0, 0] });
      json.scenes[0].nodes.push(json.nodes.length - 1);
    }
    json.buffers[0].byteLength = off;
    let js = new TextEncoder().encode(JSON.stringify(json)); const jp = (4 - js.length % 4) % 4; if (jp) { const t = new Uint8Array(js.length + jp); t.set(js); t.fill(32, js.length); js = t; }
    const total = 12 + 8 + js.length + 8 + off, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
    let o = 20 + js.length; dv.setUint32(o, off, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
    for (const c of chunks) { out.set(c, o); o += c.byteLength; }
    return out;
  }
  const one = (name, prims) => [{ name, t: [0, 0, 0], prims }];

  /* ---------- Fahrzeuge (realistische Proportionen in Metern) ---------- */
  const BLACK = hex(0x121417), TYRE = hex(0x1a1a1c), RIM = hex(0xb9bec4), GLASS = hex(0x1d2a36), CHROME = hex(0xd8dde2), PLATE = hex(0xf2f2ee), DARK = hex(0x2a2d31);
  function wheels(G0, Gm, xs, hy, r, w) { for (const x of xs) for (const s of [1, -1]) { cyl(G0, x, s * hy, r, r, w, 'y', TYRE, 16); cyl(Gm, x, s * (hy + w * .5 + .005), r, r * .62, .02, 'y', RIM, 12); } }
  function car(kind, color) {
    const paint = G(), glass = G(), head = G(), tail = G(), metal = G(), matte = G(); const c = hex(color);
    const S = { sedan: { L: 4.65, W: 1.82, H: 1.44, wb: 2.78, r: .33, belt: .95, hood: .86 }, kombi: { L: 4.7, W: 1.83, H: 1.47, wb: 2.8, r: .33, belt: .96, hood: .86 }, hatch: { L: 4.28, W: 1.8, H: 1.44, wb: 2.63, r: .32, belt: .95, hood: .85 }, suv: { L: 4.6, W: 1.9, H: 1.68, wb: 2.75, r: .38, belt: 1.1, hood: 1.0 } }[kind];
    smoothCar(Object.assign({ paint, glass, head, tail, metal, matte, c, kind }, S));
    return write(one('car', { paint, glass, head, tail, metal, matte }));
  }
  function van(color) {
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color); const hl = 2.95, hw = 1.0, H = 2.55;
    box(paint, -hl, -hw, .42, 1.25, hw, H, c);
    prism(paint, [[1.25, .42], [hl, .42], [hl + .02, 1.05], [2.45, 1.25], [1.25, 1.25]], hw, hw - .03, c);
    prism(glass, [[1.25, 1.25], [2.45, 1.25], [1.62, 2.38], [1.25, 2.42]], hw - .02, hw - .1, GLASS);
    box(paint, 1.2, -hw + .05, 2.38, 1.3, hw - .05, H, c);
    wheels(matte, metal, [1.95, -1.65], hw - .14, .36, .24);
    box(matte, hl - .05, -hw, .3, hl + .05, hw, .6, BLACK); box(matte, -hl - .05, -hw, .3, -hl + .05, hw, .55, BLACK);
    for (const s of [1, -1]) { box(head, hl - .02, s * .72 - .15, .85, hl + .04, s * .72 + .15, 1, [1, 1, 1]); box(tail, -hl - .04, s * .9 - .08, .7, -hl + .01, s * .9 + .08, 1.3, [1, 1, 1]); }
    box(matte, -hl - .03, -.02, .45, -hl + .01, .02, H - .1, DARK);   // Hecktürfuge
    return write(one('van', { paint, glass, head, tail, matte, metal }));
  }
  function truck(color, boxCol) {
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color), b = hex(boxCol); const hw = 1.25;
    box(paint, 2.6, -hw, .55, 4.4, hw, 3.1, c);                       // Führerhaus
    box(glass, 4.36, -hw + .1, 1.75, 4.44, hw - .1, 2.85, GLASS); for (const s of [1, -1]) box(glass, 3.4, s * hw - .03, 1.8, 4.3, s * hw + .03, 2.7, GLASS);
    box(matte, 2.55, -hw, .45, 4.45, hw, .9, DARK);
    box(paint, -4.6, -hw, 1.05, 2.45, hw, 3.7, b);                     // Kofferaufbau
    box(matte, -4.6, -hw + .1, .55, 2.5, hw - .1, 1.05, BLACK);          // Rahmen
    wheels(matte, metal, [3.6, -2.4, -3.75], hw - .2, .5, .36);
    for (const s of [1, -1]) { box(head, 4.42, s * .9 - .18, .95, 4.47, s * .9 + .18, 1.12, [1, 1, 1]); box(tail, -4.64, s * 1.05 - .1, .9, -4.58, s * 1.05 + .1, 1.1, [1, 1, 1]); }
    return write(one('truck', { paint, glass, head, tail, matte, metal }));
  }
  function bus(color) {   // Schweizer Stadtbus, 12 m, Niederflur
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color), hw = 1.275, hl = 6;
    box(paint, -hl, -hw, .32, hl, hw, 1.05, c); box(paint, -hl, -hw, 2.62, hl, hw, 3.0, c);
    for (const s of [1, -1]) { box(glass, -hl + .3, s * hw - .02, 1.05, hl - .35, s * hw + .02, 2.62, GLASS); for (let x = -hl + 1.4; x < hl - .4; x += 1.45) box(paint, x - .05, s * hw - .03, 1.05, x + .05, s * hw + .03, 2.62, c); }
    box(glass, hl - .04, -hw + .08, .95, hl + .03, hw - .08, 2.75, GLASS); box(glass, -hl - .03, -hw + .25, 1.4, -hl + .02, hw - .25, 2.55, GLASS);
    box(paint, -hl, -hw, 1.05, -hl + .3, hw, 2.62, c); box(paint, hl - .35, -hw, 1.05, hl, hw, .95, c);
    box(matte, -2.5, -1.0, 3.0, 1.5, 1.0, 3.32, hex(0xd9dbdc));   // Klimaanlage
    wheels(matte, metal, [hl - 2.65, -hl + 3.0], hw - .22, .5, .32);
    for (const s of [1, -1]) { box(head, hl - .02, s * .9 - .18, .55, hl + .05, s * .9 + .18, .72, [1, 1, 1]); box(tail, -hl - .05, s * 1.05 - .1, .55, -hl + .01, s * 1.05 + .1, 1.0, [1, 1, 1]); }
    box(head, hl - .01, -.8, 2.7, hl + .04, .8, 2.92, [1, .7, .2]);   // Zielanzeige
    return write(one('bus', { paint, glass, head, tail, matte, metal }));
  }
  /* Tram-Glied (Kopf vorne, Mitte, Kopf hinten) – Niederflur, 2.3 m breit */
  function tram(color, part) {
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color), hw = 1.15, hl = part === 'mid' ? 4.6 : 5.2;
    box(paint, -hl, -hw, .3, hl, hw, .95, c); box(paint, -hl, -hw, 2.55, hl, hw, 3.05, c);
    for (const s of [1, -1]) { box(glass, -hl + .2, s * hw - .02, .95, hl - .2, s * hw + .02, 2.55, GLASS); for (let x = -hl + 1.3; x < hl - .2; x += 1.3) box(paint, x - .06, s * hw - .03, .95, x + .06, s * hw + .03, 2.55, c); }
    box(matte, -hl + .3, -hw + .1, .05, hl - .3, hw - .1, .3, BLACK);
    if (part !== 'mid') { const nose = part === 'head' ? 1 : -1;
      prism(glass, nose > 0 ? [[hl, .95], [hl + .55, .95], [hl + .25, 2.6], [hl, 2.6]] : [[-hl - .55, .95], [-hl, .95], [-hl, 2.6], [-hl - .25, 2.6]], hw - .05, hw - .25, GLASS);
      prism(paint, nose > 0 ? [[hl, .3], [hl + .6, .3], [hl + .55, .95], [hl, .95]] : [[-hl - .6, .3], [-hl, .3], [-hl, .95], [-hl - .55, .95]], hw - .05, hw - .1, c);
      for (const s of [1, -1]) box(nose > 0 ? head : tail, nose * (hl + .52) - .03, s * .72 - .14, .62, nose * (hl + .52) + .03, s * .72 + .14, .76, [1, 1, 1]);
      if (part === 'head') { box(metal, -.6, -.03, 3.05, .6, .03, 3.5, DARK); box(metal, -.7, -.5, 3.48, .7, .5, 3.52, DARK); } }
    else box(matte, -.9, -.7, 3.05, .9, .7, 3.35, hex(0xd0d2d4));
    return write(one('tram', { paint, glass, head, tail, matte, metal }));
  }
  function trainCar(kind) {   // SBB: Lok rot, Doppelstockwagen weiss/rot/grau
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const hw = 1.45;
    if (kind === 'loco') { const c = hex(0xc8102e), hl = 9.3;
      box(paint, -hl, -hw, 1.1, hl - 1.1, hw, 4.1, c); prism(paint, [[hl - 1.1, 1.1], [hl, 1.1], [hl, 2.4], [hl - 1.1, 4.1]], hw, hw - .1, c);
      box(glass, hl - 1.05, -hw + .15, 2.5, hl - .55, hw - .15, 3.6, GLASS); for (const s of [1, -1]) box(head, hl - .02, s * .8 - .12, 1.7, hl + .04, s * .8 + .12, 1.86, [1, 1, 1]);
      box(matte, -hl, -hw, .5, hl, hw, 1.1, DARK); box(metal, -2, -.6, 4.1, 2, .6, 4.5, DARK);
      for (const x of [-6, -4.2, 4.2, 6]) cyl(matte, x, 0, .55, .55, 2.4, 'y', TYRE, 12);
    } else { const hl = 13.2, w = hex(0xf2f2ef), r = hex(0xc8102e), g = hex(0x4b5157);
      box(paint, -hl, -hw, 1.0, hl, hw, 1.45, g); box(paint, -hl, -hw, 1.45, hl, hw, 4.35, w); box(paint, -hl, -hw, 4.35, hl, hw, 4.62, hex(0xd9dbdc));
      for (const s of [1, -1]) { box(glass, -hl + .8, s * hw - .02, 1.75, hl - .8, s * hw + .02, 2.4, GLASS); box(glass, -hl + 1.2, s * hw - .02, 3.0, hl - 1.2, s * hw + .02, 3.75, GLASS);
        box(paint, -hl + .1, s * hw - .03, 2.55, hl - .1, s * hw + .03, 2.75, r); }
      box(matte, -hl + .2, -hw + .1, .55, hl - .2, hw - .1, 1.0, DARK);
      for (const x of [-10.5, -9, 9, 10.5]) cyl(matte, x, 0, .5, .48, 2.3, 'y', TYRE, 12);
    }
    return write(one('train', { paint, glass, head, tail, matte, metal }));
  }
  /* Mensch: Körper + Kopf + zwei Gelenkgruppen (linkes Bein + rechter Arm / rechtes Bein + linker Arm) */
  function person(top, bottom, skin, hair, h = 1.76, bag) {   // Körperform mit weichen Konturen, Gelenkgruppen schwingen beim Gehen
    const tc = hex(top), b = hex(bottom), sk = hex(skin), hr = hex(hair), sh = hex(0x1d1d1f);
    const k = h / 1.76, body = G(), A = G(), B = G(); const hip = .93 * k, sho = 1.44 * k;
    loftZ(body, [{ z: hip - .08, w: .32, d: .2 }, { z: hip + .05, w: .34, d: .21 }, { z: hip + .22, w: .3, d: .19 }, { z: sho - .18, w: .36, d: .22 }, { z: sho - .03, w: .42, d: .2 }, { z: sho + .02, w: .3, d: .16 }], tc, 14);
    loftZ(body, [{ z: hip - .1, w: .33, d: .21 }, { z: hip + .02, w: .34, d: .22 }], b, 12);
    loftZ(body, [{ z: sho, w: .1, d: .1 }, { z: sho + .07, w: .1, d: .1 }], sk, 8);
    sphere(body, .015, 0, sho + .19 * k, .095 * k, .085 * k, .115 * k, sk, 12); sphere(body, -.012, 0, sho + .235 * k, .1 * k, .09 * k, .085 * k, hr, 10);
    if (bag) loftZ(body, [{ z: hip + .05, w: .26, d: .1, cx: -.18 }, { z: hip + .45, w: .26, d: .1, cx: -.18 }], hex(0x3a2c22), 8);
    const leg = (g, y) => { loftZ(g, [{ z: -hip + .07, w: .1, d: .11 }, { z: -hip + .45, w: .12, d: .13 }, { z: -hip + .55, w: .13, d: .14 }, { z: -.04, w: .16, d: .17 }], b, 10); for (let i = 0; i < g.p.length; i += 3) if (g._o == null) {} ;
      box(g, -.07, y - .055, -hip, .17, y + .055, -hip + .08, sh); };
    const arm = (g, y) => { loftZ(g, [{ z: -.36 + (sho - hip), w: .07, d: .08 }, { z: -.1 + (sho - hip), w: .085, d: .09 }, { z: (sho - hip) - .02, w: .1, d: .1 }], tc, 8); sphere(g, 0, 0, (sho - hip) - .4, .04, .035, .06, sk, 6); };
    const shift = (g, from, dy) => { for (let i = from; i < g.p.length; i += 3) g.p[i + 1] += dy; };
    let m = A.p.length; leg(A, 0); shift(A, m, .1); m = A.p.length; arm(A, 0); shift(A, m, -.235);
    m = B.p.length; leg(B, 0); shift(B, m, -.1); m = B.p.length; arm(B, 0); shift(B, m, .235);
    return write([{ name: 'body', t: [0, 0, 0], prims: { matte: body } }, { name: 'ga', t: [0, 0, hip], prims: { matte: A } }, { name: 'gb', t: [0, 0, hip], prims: { matte: B } }]);
  }
  function bike(top) {
    const m = G(), body = G(), metal = G(); const fr = hex(0x2c3e50);
    cyl(m, .52, 0, .34, .34, .04, 'y', TYRE, 18); cyl(m, -.52, 0, .34, .34, .04, 'y', TYRE, 18);
    cyl(metal, .52, 0, .34, .29, .045, 'y', RIM, 10); cyl(metal, -.52, 0, .34, .29, .045, 'y', RIM, 10);
    box(m, -.5, -.02, .5, .4, .02, .54, fr); box(m, -.12, -.02, .34, -.08, .02, .85, fr); box(m, .36, -.02, .34, .4, .02, .95, fr); box(m, .3, -.28, .93, .4, .28, .97, DARK);
    const t = hex(top), sk = hex(0xd9b08c);
    box(body, -.18, -.16, .86, .02, .16, 1.42, t); sphere(body, .02, 0, 1.6, .1, .09, .12, sk, 8); sphere(body, 0, 0, 1.66, .12, .11, .07, hex(0xe8e8e8), 8);
    box(body, -.1, -.08, .5, .05, .08, .9, hex(0x2b2f36)); box(body, .0, -.2, 1.2, .35, -.14, 1.28, t); box(body, .0, .14, 1.2, .35, .2, 1.28, t);
    return write(one('bike', { matte: m, metal, paint: body }));
  }
  function plane() {   // Verkehrsflugzeug (A320-Klasse, 37.6 m)
    const p = G(), glass = G(), tail = G(), m = G(); const w = hex(0xf4f5f6), g = hex(0xc0c5cb), red = hex(0xd81e05);
    cyl(p, 0, 0, 0, 1.98, 30, 'x', w, 18); cyl(p, 17.5, 0, 0, 1.98, 5, 'x', w, 18, .4); cyl(p, -17.5, 0, .5, 1.98, 5, 'x', w, 18, .35);
    prism(p, [[3, 0], [-3.5, 0], [-6.5, 0], [-1, 0]], .1, .1, g);
    for (const s of [1, -1]) { const L = G(); quad(p, [4.2, s * 1.8, -.6], [-1.2, s * 1.8, -.6], [-5.5, s * 17, .6], [-3.2, s * 17, .6], g); quad(p, [-1.2, s * 1.8, -.4], [4.2, s * 1.8, -.4], [-3.2, s * 17, .8], [-5.5, s * 17, .8], g);
      quad(p, [-14.5, s * .8, 1.2], [-17.8, s * .8, 1.4], [-19.2, s * 6.2, 1.7], [-17.8, s * 6.2, 1.6], g); quad(p, [-17.8, s * .8, 1.6], [-14.5, s * .8, 1.4], [-17.8, s * 6.2, 1.8], [-19.2, s * 6.2, 1.9], g);
      cyl(m, 1.2, s * 5.8, -1.3, .95, 3.8, 'x', g, 14); void L; }
    quad(tail, [-15.5, 0, 1.6], [-19.6, 0, 1.9], [-21.2, 0, 7.6], [-19.1, 0, 7.6], red); quad(tail, [-19.6, 0, 1.9], [-15.5, 0, 1.6], [-19.1, 0, 7.6], [-21.2, 0, 7.6], red);
    box(glass, 18.2, -1.0, .55, 19.6, 1.0, 1.15, GLASS);
    return write(one('plane', { paint: p, matte: tail, metal: m, glass }));
  }
  function boat() {   // Kursschiff (Thuner-/Bielersee-Klasse, 45 m)
    const p = G(), glass = G(), m = G(); const w = hex(0xf6f6f3), b = hex(0x1c3c6e);
    prism(p, [[-22, -.5], [20, -.5], [23.5, 1.6], [-22.5, 1.6]], 4.2, 4.6, b); box(p, -21, -4.4, 1.6, 20, 4.4, 4.2, w);
    for (const s of [1, -1]) box(glass, -17, s * 4.4 - .02, 2.2, 16, s * 4.4 + .02, 3.6, GLASS);
    box(p, -14, -3.8, 4.2, 12, 3.8, 6.6, w); for (const s of [1, -1]) box(glass, -12, s * 3.8 - .02, 4.8, 10, s * 3.8 + .02, 6.1, GLASS);
    box(m, 6, -1.2, 6.6, 9, 1.2, 9.5, hex(0x9aa3ad)); box(p, -21.5, -4.6, 4.2, 21, 4.6, 4.4, w);
    return write(one('boat', { paint: p, glass, metal: m }));
  }
  /* Statische Sammelmodelle (alle Laternen/Ampeln eines Gebiets in einem Modell → wenige Zeichenaufrufe) */
  function lamps(list) {   // list: [[x,y,z,heading]]
    const pole = G(), lamp = G(); const grey = hex(0x4a5058);
    for (const [x, y, z, a] of list) { const cx = Math.cos(a), sy = Math.sin(a);
      cyl(pole, x, y, z + 3.5, .07, 7, 'z', grey, 8, .05);
      const ax = x + cx * .9, ay = y + sy * .9; box(pole, Math.min(x, ax) - .04, Math.min(y, ay) - .04, z + 6.9, Math.max(x, ax) + .04, Math.max(y, ay) + .04, z + 7.0, grey);
      box(lamp, ax - .28, ay - .16, z + 6.78, ax + .28, ay + .16, z + 6.9, [1, 1, 1]); }
    return write([{ name: 'pole', prims: { metal: pole } }, { name: 'bulb', prims: { lamp } }]);
  }
  function signals(list) {   // list: [[x,y,z,heading,phase]] – Phase A/B schalten gegengleich
    const pole = G(); const nodes = { RA: G(), YA: G(), GA: G(), RB: G(), YB: G(), GB: G() }; const housing = hex(0x22262a), grey = hex(0x5b6168);
    for (const [x, y, z, a, ph] of list) { const cx = Math.cos(a), sy = Math.sin(a), nx = -sy, ny = cx;
      cyl(pole, x, y, z + 1.8, .06, 3.6, 'z', grey, 8);
      box(pole, x - .16, y - .16, z + 2.4, x + .16, y + .16, z + 3.45, housing);
      [['R', 3.25], ['Y', 2.93], ['G', 2.61]].forEach(([k, hz]) => { const px = x + cx * .17, py = y + sy * .17; box(nodes[k + ph], px - .03 + nx * 0, py - .1 * 0, z + hz - .11, px + .03, py + .0001, z + hz + .11, [1, 1, 1]);
        box(nodes[k + ph], px - .11 * Math.abs(nx) - .03, py - .11 * Math.abs(ny) - .03, z + hz - .11, px + .11 * Math.abs(nx) + .03, py + .11 * Math.abs(ny) + .03, z + hz + .11, [1, 1, 1]); }); }
    return write([{ name: 'pole', prims: { matte: pole } }, { name: 'RA', prims: { tail: nodes.RA } }, { name: 'YA', prims: { amber: nodes.YA } }, { name: 'GA', prims: { green: nodes.GA } }, { name: 'RB', prims: { tail: nodes.RB } }, { name: 'YB', prims: { amber: nodes.YB } }, { name: 'GB', prims: { green: nodes.GB } }]);
  }
  function audi() {   // Ihr Audi S3 Sportback 8Y: Gletscherweiss, schwarze Felgen, rote Bremssättel, kein Panoramadach, Singleframe-Grill, 4 Endrohre
    const paint = G(), glass = G(), head = G(), tail = G(), metal = G(), matte = G(); const c = hex(0xf4f4f2);
    smoothCar({ paint, glass, head, tail, metal, matte, c, kind: 'hatch', L: 4.35, W: 1.82, H: 1.43, wb: 2.63, r: .34, belt: .94, hood: .84, rimCol: hex(0x1b1c1e), caliper: hex(0xc4161c) });
    loft(matte, [{ x: 2.16, w: .95, b: .3, t: .66, n: 5 }, { x: 2.2, w: .9, b: .32, t: .64, n: 5 }], BLACK, 16);   // Singleframe
    for (const s of [1, -1]) for (const dy of [-.06, .06]) cyl(metal, -2.19, s * .5 + dy, .33, .045, .12, 'x', CHROME, 12);
    box(matte, -2.2, -.7, .26, -2.1, .7, .3, hex(0x2a2d31));   // Diffusor
    return write(one('audi', { paint, glass, head, tail, metal, matte }));
  }
  const cache = new Map(); const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  window.RXGLB = {
    car: (kind, col) => memo('c' + kind + col, () => car(kind, col)), van: col => memo('v' + col, () => van(col)), truck: (c, b) => memo('t' + c + b, () => truck(c, b)),
    bus: col => memo('b' + col, () => bus(col)), tram: (col, part) => memo('tr' + col + part, () => tram(col, part)), train: k => memo('z' + k, () => trainCar(k)),
    person: (a, b, c, d, h, bag) => memo('p' + [a, b, c, d, h, bag].join(), () => person(a, b, c, d, h, bag)), bike: c => memo('k' + c, () => bike(c)),
    plane: () => memo('pl', plane), boat: () => memo('bo', boat), audi: () => memo('audi', audi), lamps, signals,
  };
})();
