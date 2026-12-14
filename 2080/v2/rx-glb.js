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
    for (const [i, i2] of [[0, 1], [R.length - 1, R.length - 2]]) { const dir = R.length > 1 && R[i][0][0] < R[i2][0][0] ? -1 : 1; /* Deckel zeigt immer nach aussen */ const ring = R[i], cx = ring[0][0], cz = (st[i].b + st[i].t) / 2; const oc = g.p.length / 3; g.p.push(cx, 0, cz); g.n.push(dir, 0, 0); g.c.push(...col);
      const ob = g.p.length / 3; ring.forEach(p => { g.p.push(...p); g.n.push(dir, 0, 0); g.c.push(...col); }); const P = k => g.p.slice(k * 3, k * 3 + 3), O = P(oc), A = P(ob), B = P(ob + 1), nx = (A[1] - O[1]) * (B[2] - O[2]) - (A[2] - O[2]) * (B[1] - O[1]), keep = Math.sign(nx) === dir;   /* Wicklung an der Flächennormale ausrichten */
      for (let j = 0; j < seg; j++) { const a = ob + j, b = ob + (j + 1) % seg; if (keep) g.i.push(oc, a, b); else g.i.push(oc, b, a); } }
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
    { // Karosserie aus feinen Querschnitten mit Radausschnitten über beiden Achsen
      const base = [ { x: hl, w: W - .26, b: .30, t: nose, n: 3 }, { x: hl - .08, w: W - .08, b: .24, t: hood - .06, n: 4 }, { x: hl - .45, w: W, b: .22, t: hood, n: 5 },
        { x: hl - 1.15, w: W, b: .22, t: belt, n: 6 }, { x: 0, w: W, b: .22, t: belt + .01, n: 6 }, { x: -hl + .75, w: W - .02, b: .22, t: deck, n: 6 }, { x: -hl + .12, w: W - .12, b: .26, t: deck - .06, n: 4 }, { x: -hl, w: W - .3, b: .34, t: deck - .2, n: 3 } ];
      const at = (x, k) => { for (let i = 0; i < base.length - 1; i++) { const A = base[i], B = base[i + 1]; if (x <= A.x && x >= B.x) { const f = (A.x - x) / (A.x - B.x || 1); return A[k] + (B[k] - A[k]) * f; } } return base[x > 0 ? 0 : base.length - 1][k]; };
      const ax = [wb / 2 - .02, -wb / 2 - .02], R0 = r + .06, arch = x => { let z = 0; for (const a of ax) { const d = Math.abs(x - a); if (d < R0) z = Math.max(z, r + Math.sqrt(R0 * R0 - d * d) * .98); } return z; };
      const xs = new Set(base.map(q => q.x)); for (const a of ax) for (let i = -8; i <= 8; i++) xs.add(+(a + i / 8 * (R0 + .01)).toFixed(4));
      const st = [...xs].filter(x => x <= hl && x >= -hl).sort((p, q) => q - p).map(x => ({ x, w: at(x, 'w'), t: at(x, 't'), n: at(x, 'n'), b: Math.max(at(x, 'b'), Math.min(at(x, 't') - .12, arch(x))) }));
      loft(paint, st, c, 24);
      for (const a of ax) for (const sg of [1, -1]) cyl(matte, a, sg * (W / 2 - .2), r, R0 - .02, .34, 'y', hex(0x0c0d0e), 18);   // dunkle Radhausschale
    }
    const ws = hl - 1.12, rf = kind === 'sedan' ? -hl + 1.05 : -hl + .38, rt = kind === 'sedan' ? -hl + .3 : -hl + .2;
    loft(glass, [ { x: ws, w: W - .2, b: belt - .02, t: belt + .02, n: 4 }, { x: ws - .5, w: W - .26, b: belt - .02, t: H - .14, n: 5 }, { x: ws - .9, w: W - .3, b: belt - .02, t: H - .02, n: 6 },
      { x: rf + .4, w: W - .3, b: belt - .02, t: H - .03, n: 6 }, { x: rf, w: W - .34, b: belt - .02, t: kind === 'sedan' ? H - .25 : H - .1, n: 5 }, { x: rt, w: W - .4, b: belt - .02, t: belt + .06, n: 4 } ], GLASS, 20, H - .1, c);
    // Felgen, Reifen, Bremssättel
    for (const x of [wb / 2 - .02, -wb / 2 - .02]) for (const s of [1, -1]) { cyl(matte, x, s * (W / 2 - .13), r, r, .24, 'y', TYRE, 24); cyl(metal, x, s * (W / 2 - .005), r, r * .66, .025, 'y', rimCol ? rimCol : hex(0x50555b), 18); cyl(metal, x, s * (W / 2 - .002), r * .66, r * .64, .012, 'y', rimCol || RIM, 18);   // dunkler Felgenstern-Grund, heller Felgenring
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; box(metal, x + Math.cos(a) * r * .3 - .03, s * (W / 2 - .01) - .012, r + Math.sin(a) * r * .3 - .03, x + Math.cos(a) * r * .3 + .03, s * (W / 2 - .01) + .012, r + Math.sin(a) * r * .3 + .03, rimCol || RIM); }
      if (caliper) box(paint, x + .12, s * (W / 2 - .08) - .03, r + .02, x + .26, s * (W / 2 - .08) + .03, r + .18, caliper); }
    // Lichter: schmale LED-Leisten, Rückleuchten über die Breite (Sportback-Stil)
    for (const s of [1, -1]) { box(glass, hl - .13, s * (W / 2 - .34) - .21, nose - .13, hl - .015, s * (W / 2 - .34) + .21, nose + .02, hex(0x3a4450));   // Scheinwerfergehäuse
      box(head, hl - .1, s * (W / 2 - .34) - .19, nose - .03, hl - .005, s * (W / 2 - .34) + .19, nose + .005, [1, 1, 1]); box(metal, hl - .1, s * (W / 2 - .3) - .06, nose - .11, hl - .005, s * (W / 2 - .3) + .06, nose - .04, CHROME);
      box(tail, -hl + .035, s * (W / 2 - .3) - .2, deck - .19, -hl + .085, s * (W / 2 - .3) + .2, deck - .13, [1, 1, 1]);
      box(paint, ws - .05, s * (W / 2 + .06) - .07, belt + .02, ws + .1, s * (W / 2 + .06) + .07, belt + .13, c); }
    box(matte, hl - .06, -.45, .3, hl + .01, .45, nose - .04, BLACK); box(matte, hl - .04, -.26, .27, hl + .02, .26, .38, PLATE); box(matte, -hl - .02, -.26, .46, -hl + .03, .26, .58, PLATE);
    box(matte, -hl + .1, -W / 2 + .3, .24, -hl + .22, W / 2 - .3, .32, BLACK);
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
    cabin: { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: .15, roughnessFactor: .08 }, emissiveFactor: [.075, .062, .042] },   /* Fensterband mit Innenraumlicht (Bus, Tram) */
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
      const me = json.nodes.length - 1, par = nd.parent != null ? json.nodes.findIndex(x => x.name === nd.parent) : -1;
      if (par >= 0) (json.nodes[par].children = json.nodes[par].children || []).push(me); else json.scenes[0].nodes.push(me);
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
  function bus(color) {   // Schweizer Stadtbus 12 m, Niederflur: gerundete Karosserie, geneigte Frontscheibe, Fensterband, Türen, Dachaufbau
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color), W = 2.55, hl = 6;
    const sec = (x, w, b, t) => ({ x, w, b, t, n: 7 });
    loft(paint, [sec(-hl, W - .06, .32, 3.0), sec(-hl + .12, W, .3, 3.08), sec(hl - .55, W, .3, 3.08), sec(hl - .1, W - .04, .3, 3.0), sec(hl, W - .16, .34, 2.85)].reverse(), c, 28, 2.98, hex(0xd9dbdc));
    loft(glass, [sec(-hl + .02, W - .05, 1.12, 2.62), sec(-hl + .2, W + .03, 1.05, 2.66), sec(hl - .55, W + .03, 1.0, 2.7), sec(hl - .1, W - .01, .95, 2.65), sec(hl + .03, W - .12, .98, 2.55)].reverse(), GLASS, 28);
    for (const sd of [1, -1]) { for (let x = -hl + 1.5; x < hl - .9; x += 1.45) box(paint, x - .045, sd * (W / 2 + .02) - .02, 1.06, x + .045, sd * (W / 2 + .02) + .02, 2.6, c);
      for (const dx of [hl - 1.4, .2, -hl + 2.2]) { box(glass, dx - .62, sd * (W / 2 + .028) - .01, .38, dx + .62, sd * (W / 2 + .028) + .01, 2.55, hex(0x26333f)); box(metal, dx - .01, sd * (W / 2 + .035) - .01, .38, dx + .01, sd * (W / 2 + .035) + .01, 2.55, DARK); } }
    box(matte, -2.6, -1.0, 3.05, 1.6, 1.0, 3.36, hex(0xd9dbdc)); box(matte, -hl + .4, -.9, 3.0, -hl + 1.8, .9, 3.25, hex(0xcfd1d3));   // Klimaanlage, Batterie
    box(matte, hl - .04, -W / 2 + .1, .32, hl + .06, W / 2 - .1, .55, BLACK); box(matte, -hl - .06, -W / 2 + .1, .32, -hl + .04, W / 2 - .1, .55, BLACK);
    wheels(matte, metal, [hl - 2.65, -hl + 3.0], W / 2 - .22, .5, .32);
    for (const sd of [1, -1]) { box(head, hl + .02, sd * .95 - .16, .6, hl + .07, sd * .95 + .16, .74, [1, 1, 1]); box(tail, -hl - .07, sd * 1.05 - .09, .6, -hl - .02, sd * 1.05 + .09, 1.05, [1, 1, 1]); }
    box(head, hl - .02, -.78, 2.62, hl + .05, .78, 2.82, [1, .7, .2]);   // Zielanzeige
    return write(one('bus', { paint, cabin: glass, head, tail, matte, metal }));
  }
  /* Tram-Glied (Kopf vorne, Mitte, Kopf hinten) – Niederflur, 2.3 m breit */
  function tram(color, part) {   // Combino-Glied (Bernmobil): 2.3 m breit, Fensterband rundum, Doppeltüren, Dachmodule, Kopf mit geneigter Panoramascheibe
    const paint = G(), glass = G(), head = G(), tail = G(), matte = G(), metal = G(); const c = hex(color), W = 2.3, hl = part === 'mid' ? 4.6 : 5.2, nose = part === 'head' ? 1 : part === 'tail' ? -1 : 0;
    const sec = (x, w, b, t) => ({ x, w, b, t, n: 8 }), roof = hex(0xb9bcc0);
    const xs = [-hl, hl]; const body = [sec(-hl, W, .3, 3.3), sec(hl, W, .3, 3.3)], band = [sec(-hl, W + .03, .98, 2.52), sec(hl, W + .03, .98, 2.52)];
    if (nose) { const e = nose * hl; const nb = [sec(e + nose * .35, W - .06, .3, 3.24), sec(e + nose * .62, W - .3, .34, 3.0), sec(e + nose * .78, W - .7, .4, 2.6)], ng = [sec(e + nose * .35, W - .03, .96, 2.55), sec(e + nose * .64, W - .27, .94, 2.62), sec(e + nose * .8, W - .68, .96, 2.4)];
      if (nose > 0) { body.push(...nb); band.push(...ng); } else { body.unshift(...nb.reverse()); band.unshift(...ng.reverse()); } }
    loft(paint, body.reverse(), c, 30, 3.22, roof); loft(glass, band.reverse(), GLASS, 30);   // Querschnitte von vorne (+x) nach hinten
    for (const sd of [1, -1]) { for (let x = -hl + 1.1; x < hl - .3; x += 1.25) box(paint, x - .05, sd * (W / 2 + .025) - .02, 1.0, x + .05, sd * (W / 2 + .025) + .02, 2.5, c);
      for (const dx of part === 'mid' ? [0] : [nose * (hl - 1.6) * -1 + nose * .2]) { box(glass, dx - .68, sd * (W / 2 + .032) - .01, .34, dx + .68, sd * (W / 2 + .032) + .01, 2.48, hex(0x2a3744)); box(metal, dx - .012, sd * (W / 2 + .04) - .01, .34, dx + .012, sd * (W / 2 + .04) + .01, 2.48, DARK); box(head, dx + .72, sd * (W / 2 + .035) - .01, 1.9, dx + .78, sd * (W / 2 + .035) + .01, 2.0, [.4, 1, .5]); } }
    box(matte, -hl + .35, -W / 2 + .12, .04, hl - .35, W / 2 - .12, .32, BLACK);   // Fahrwerksschürze
    box(metal, -1.2, -.85, 3.3, 1.2, .85, 3.62, roof);   // Dachmodul (Klima/Stromrichter)
    if (nose) { const f = nose * (hl + .78);
      for (const sd of [1, -1]) box(nose > 0 ? head : tail, f - .03, sd * .62 - .13, .6, f + .03, sd * .62 + .13, .74, [1, 1, 1]);
      box(nose > 0 ? head : matte, f - .03 - nose * .05, -.55, 2.42, f + .03 - nose * .05, .55, 2.58, nose > 0 ? [1, .72, .2] : DARK);   // Zielanzeige
      box(matte, f - .04, -.75, .4, f + .04, .75, .55, BLACK); }
    if (part === 'mid') { box(metal, -.55, -.03, 3.62, .55, .03, 4.05, DARK); box(metal, -.7, -.48, 4.02, .7, .48, 4.06, DARK); }   // Stromabnehmer
    return write(one('tram', { paint, cabin: glass, head, tail, matte, metal }));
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
  function person(top, bottom, skin, hair, h = 1.76, bag) {   // anatomisch: Becken, Taille, Brust, Schultern, Hals, Kopf mit Frisur; Beine (Knie, Schuhe) schwingen an der Hüfte, Arme (Ellbogen, Hände) an der Schulter
    const tc = hex(top), b = hex(bottom), sk = hex(skin), hr = hex(hair), sh = hex(0x1b1b1d), sole = hex(0x3a3a3c);
    const k = h / 1.76, seed = (top * 7 + hair * 3 + Math.round(h * 100)) % 97, slim = .9 + (seed % 5) * .045, longHair = seed % 3 === 0, winter = [10, 11, 0, 1, 2].includes(new Date().getMonth()), jacket = winter ? seed % 4 !== 3 : seed % 4 === 1, coatC = hex([0x23272d, 0x1d2433, 0x8a6a4a, 0x4a4d52, 0x2e3a2e][seed % 5]);   // im Winter tragen die meisten einen Mantel
    const body = G(), LA = G(), LB = G(), AA = G(), AB = G(); const hip = .92 * k, sho = 1.45 * k, w = slim;
    // Rumpf (Kleidung oben), Becken (Hose)
    loftZ(body, [{ z: hip - .06, w: .33 * w, d: .21, n: 2.2 }, { z: hip + .06, w: .335 * w, d: .21, n: 2.2 }], b, 16);
    loftZ(body, [{ z: hip + .04, w: .325 * w, d: .205, n: 2.3 }, { z: hip + .2, w: .29 * w, d: .19, n: 2.3 }, { z: hip + .36, w: .32 * w, d: .21, n: 2.3 }, { z: sho - .12, w: .37 * w, d: .22, n: 2.4 }, { z: sho - .04, w: .4 * w, d: .2, n: 2.6 }, { z: sho + .02, w: .3 * w, d: .15, n: 2.2 }, { z: sho + .045, w: .13, d: .12, n: 2 }], tc, 18);
    if (jacket) loftZ(body, [...(winter ? [{ z: hip - .17, w: .37 * w, d: .25, n: 2.3 }] : []), { z: hip - .02, w: .345 * w, d: .225, n: 2.3 }, { z: hip + .2, w: .31 * w, d: .21, n: 2.3 }, { z: sho - .14, w: .385 * w, d: .235, n: 2.4 }, { z: sho - .02, w: .3 * w, d: .2, n: 2.4 }], coatC, 16);
    // Hals, Kopf (Ei-Form), Nase, Ohren, Frisur
    loftZ(body, [{ z: sho + .03, w: .1, d: .105, n: 2 }, { z: sho + .1 * k, w: .095, d: .1, n: 2 }], sk, 10);
    const hz = sho + .2 * k; sphere(body, .012, 0, hz, .098 * k, .078 * k, .118 * k, sk, 16);
    sphere(body, .1 * k, 0, hz - .005, .02, .014, .026, sk, 6); for (const sgn of [1, -1]) sphere(body, -.005, sgn * .078 * k, hz, .014, .01, .026, sk, 6);
    sphere(body, -.012, 0, hz + .03 * k, .104 * k, .084 * k, .1 * k, hr, 14);
    if (longHair) loftZ(body, [{ z: hz - .2 * k, w: .15 * k, d: .06, cx: -.06 * k, n: 2 }, { z: hz - .02, w: .17 * k, d: .1, cx: -.045 * k, n: 2 }], hr, 10);
    if (bag) { loftZ(body, [{ z: hip + .08, w: .27, d: .11, cx: -.17, n: 3 }, { z: hip + .44, w: .26, d: .1, cx: -.16, n: 3 }], hex(0x3a2c22), 10); }
    // Beine (Ursprung Hüftgelenk): Oberschenkel, Knie, Wade, Knöchel, Schuh
    const KZ = .45 * k, EZ = .285 * k;   // Knie unter der Hüfte, Ellbogen unter der Schulter
    const leg = (g, s, y) => { const o = g.p.length, o2 = s.p.length;   // g: Oberschenkel (Ursprung Hüfte), s: Unterschenkel + Schuh (Ursprung Knie)
      loftZ(g, [{ z: -.02, w: .15 * w, d: .16, n: 2 }, { z: -.24 * k, w: .13 * w, d: .14, n: 2 }, { z: -KZ - .02, w: .108, d: .118, cx: .008, n: 2 }], b, 12);
      const kz = z => z + KZ;
      loftZ(s, [{ z: kz(-KZ + .02), w: .108, d: .118, cx: .008, n: 2 }, { z: kz(-.6 * k), w: .1, d: .115, cx: -.004, n: 2 }, { z: kz(-hip + .1), w: .075, d: .08, n: 2 }], b, 12);
      loftZ(s, [{ z: kz(-hip + .005), w: .095, d: .27, cx: .05, n: 2.6 }, { z: kz(-hip + .06), w: .09, d: .23, cx: .045, n: 2.4 }, { z: kz(-hip + .1), w: .08, d: .1, cx: .005, n: 2 }], sh, 12);
      loftZ(s, [{ z: kz(-hip), w: .1, d: .28, cx: .05, n: 3 }, { z: kz(-hip + .012), w: .1, d: .28, cx: .05, n: 3 }], sole, 10);
      for (let i = o; i < g.p.length; i += 3) g.p[i + 1] += y; for (let i = o2; i < s.p.length; i += 3) s.p[i + 1] += y; };
    // Arme (Ursprung Schultergelenk): Oberarm, Ellbogen leicht gebeugt, Unterarm, Hand
    const arm = (g, f, y) => { const o = g.p.length, o2 = f.p.length, sleeve = jacket ? coatC : tc;
      loftZ(g, [{ z: .02, w: .1 * w, d: .11, n: 2 }, { z: -.14 * k, w: .085 * w, d: .095, n: 2 }, { z: -EZ - .01, w: .075, d: .08, n: 2 }], sleeve, 10);
      const ez = z => z + EZ;
      loftZ(f, [{ z: ez(-EZ + .005), w: .074, d: .078, n: 2 }, { z: ez(-.43 * k), w: .062, d: .064, cx: .006, n: 2 }, { z: ez(-.52 * k), w: .055, d: .058, cx: .008, n: 2 }], jacket ? sleeve : seed % 2 ? tc : sk, 10);
      sphere(f, .01, 0, ez(-.565 * k), .04, .026, .06, sk, 8); for (let i = o; i < g.p.length; i += 3) g.p[i + 1] += y; for (let i = o2; i < f.p.length; i += 3) f.p[i + 1] += y; };
    const KA = G(), KB = G(), FA = G(), FB = G();
    leg(LA, KA, .095 * w); leg(LB, KB, -.095 * w); arm(AA, FA, .215 * w); arm(AB, FB, -.215 * w);
    return write([{ name: 'body', t: [0, 0, 0], prims: { matte: body } }, { name: 'ga', t: [0, 0, hip], prims: { matte: LA } }, { name: 'gb', t: [0, 0, hip], prims: { matte: LB } },
      { name: 'ka', parent: 'ga', t: [0, 0, -KZ], prims: { matte: KA } }, { name: 'kb', parent: 'gb', t: [0, 0, -KZ], prims: { matte: KB } },
      { name: 'aa', t: [0, 0, sho - .03], prims: { matte: AA } }, { name: 'ab', t: [0, 0, sho - .03], prims: { matte: AB } },
      { name: 'fa', parent: 'aa', t: [0, 0, -EZ], prims: { matte: FA } }, { name: 'fb', parent: 'ab', t: [0, 0, -EZ], prims: { matte: FB } }]);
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
  function audi() {   // Ihr Audi S3 Sportback 8Y: Gletscherweiss, Rotorfelgen anthrazit glanzgedreht, rote Bremssättel, kein Panoramadach, Singleframe-Grill, 4 Endrohre
    const paint = G(), glass = G(), head = G(), tail = G(), metal = G(), matte = G(); const c = hex(0xf4f4f2);
    smoothCar({ paint, glass, head, tail, metal, matte, c, kind: 'hatch', L: 4.35, W: 1.82, H: 1.43, wb: 2.63, r: .34, belt: .94, hood: .84, rimCol: hex(0x1b1c1e), caliper: hex(0xc4161c) });
    loft(matte, [{ x: 2.16, w: .95, b: .3, t: .66, n: 5 }, { x: 2.2, w: .9, b: .32, t: .64, n: 5 }], BLACK, 16);   // Singleframe
    for (const s of [1, -1]) for (const dy of [-.06, .06]) cyl(metal, -2.19, s * .5 + dy, .33, .045, .12, 'x', CHROME, 12);
    box(matte, -2.2, -.7, .26, -2.1, .7, .3, hex(0x2a2d31));   // Diffusor
    return write(one('audi', { paint, glass, head, tail, metal, matte }));
  }
  // Natürlicher Gang (Winkel in rad, Phase φ): Hüfte, Knie (Schwung- und Standbeinbeugung), Arme gegengleich mit Ellbogen, Körper hebt und senkt sich zweimal pro Doppelschritt
  function gait(ph, amp = 1) { const s = Math.sin(ph), c = Math.cos(ph), kn = x => .07 + .95 * Math.pow(Math.max(0, Math.cos(x + .35)), 3) + .16 * Math.pow(Math.max(0, Math.cos(x - 1.9)), 6);
    return { ga: -.4 * s * amp, gb: .4 * s * amp, ka: kn(ph) * amp, kb: kn(ph + Math.PI) * amp, aa: .34 * s * amp, ab: -.34 * s * amp, fa: -(.22 + .2 * Math.max(0, s)) * amp, fb: -(.22 + .2 * Math.max(0, -s)) * amp, dz: -.028 * s * s * amp }; }
  const cache = new Map(); const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  window.RXGLB = { gait,
    car: (kind, col) => memo('c' + kind + col, () => car(kind, col)), van: col => memo('v' + col, () => van(col)), truck: (c, b) => memo('t' + c + b, () => truck(c, b)),
    bus: col => memo('b' + col, () => bus(col)), tram: (col, part) => memo('tr' + col + part, () => tram(col, part)), train: k => memo('z' + k, () => trainCar(k)),
    person: (a, b, c, d, h, bag) => memo('p' + [a, b, c, d, h, bag].join(), () => person(a, b, c, d, h, bag)), bike: c => memo('k' + c, () => bike(c)),
    plane: () => memo('pl', plane), boat: () => memo('bo', boat), audi: () => memo('audi', audi), lamps, signals,
  };
})();
