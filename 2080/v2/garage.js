/* JARVIS OMEGA 2080 · GARAGE
   Dein Audi S3 Sportback 8Y (2021) als detailliertes Echtzeit-Modell in einem eigenen Showroom.
   Eigene Geometrie (keine fremden Modelle, keine Markenlogos): Karosserie aus Querschnitten mit Radhäusern,
   Singleframe-Grill, LED-Scheinwerfer mit animierter Lichtsignatur, vier Endrohre, 19-Zoll-Rotorfelgen anthrazit glanzgedreht (5 geteilte Speichen), rote S3-Bremssättel,
   Glasdach NICHT vorhanden (Blechdach). Spiegelnder Boden, Lichtdecke, Schatten, Bloom.
   Bedienung: ziehen = drehen, zwei Finger / Mausrad = Zoom, Doppeltipp = Ausgangsansicht. */
(() => {
  const T = () => window.THREE;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  // glatte Interpolation durch Stützstellen (Catmull-Rom)
  function curve(xs, ys) {
    return x => {
      if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / (xs[i + 1] - xs[i]), p0 = ys[Math.max(0, i - 1)], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(ys.length - 1, i + 2)];
      return .5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    };
  }
  // ---------- Masse (Werksangaben S3 Sportback 8Y, gerundet): Länge 4.35 m, Breite 1.80 m, Höhe 1.43 m, Radstand 2.63 m ----------
  const XS = [-2.19, -2.16, -2.05, -1.8, -1.36, -0.8, 0, .6, 1.27, 1.7, 1.98, 2.12, 2.19];
  const ZB = curve(XS, [.34, .26, .21, .17, .155, .145, .14, .145, .155, .165, .18, .2, .23]);
  const ZL = curve(XS, [.9, .965, 1.0, 1.02, 1.015, .99, .962, .93, .87, .81, .76, .728, .69]);   /* Gürtellinie nach Fotos höher, steigt nach hinten */
  const WW = curve(XS, [.7, .79, .855, .89, .9, .905, .905, .9, .895, .87, .82, .74, .58]);
  const RX = [-1.93, -1.86, -1.62, -1.2, -.6, -.08, .32, .62, .82];   /* Windschutzscheibe 16 cm weiter vorne → kürzere Haube wie auf den Fotos */
  const ZR = curve(RX, [1.02, 1.15, 1.33, 1.405, 1.43, 1.42, 1.27, 1.08, .945]);
  const WR = curve(RX, [.58, .62, .65, .675, .685, .685, .665, .625, .585]);   /* Greenhouse breiter, weniger «Blase» */
  const AX = [1.27, -1.36], WC = .33, TRACK = .775, RT = .33;
  const arch = x => { let z = -1; for (const a of AX) { const d = x - a; if (Math.abs(d) < .395) z = Math.max(z, WC + Math.sqrt(.395 * .395 - d * d) * .97); } return z; };

  const bodyW = x => WW(x) + .018 * AX.reduce((s, a) => s + Math.exp(-(((x - a) / .42) ** 2)), 0);
  // Seitlicher Abstand der Karosserieoberfläche bei Länge x und Höhe z (Umkehrung des Querschnitts)
  function surfLat(x, z) { const zb = ZB(x), zl = ZL(x), zc = (zb + zl) / 2, h = (zl - zb) / 2, up = clamp((z - zc) / h, -.999, .999), sn = sp(up, 2.5), cs = Math.sqrt(Math.max(0, 1 - sn * sn)); return bodyW(x) * Math.pow(cs, 2 / 6.5) * (up > 0 ? 1 - .075 * up * up : 1 - .07 * up * up) * (1 + .011 * Math.exp(-(((z - (zl - .12)) / .022) ** 2))); }
  // Band, das der Karosserie folgt (für Leuchten): Pfad in (x, z), Höhe hgt
  function ribbon(T3, path, hgt, mat, off = .004) { const pos = [], idx = []; path.forEach(([x, z], i) => { for (const dz of [-hgt / 2, hgt / 2]) pos.push(x, z + dz, surfLat(x, z + dz) + off); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T3.Mesh(g, mat); m.material.side = T3.DoubleSide; return m; }
  // Fläche, die der Karosserie folgt: zwischen Unterkante zb(x) und Oberkante zt(x)
  function patch(T3, x0, x1, zt, zb, mat, off = .004, nx = 18, nz = 4) { const pos = [], idx = []; for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx); for (let j = 0; j <= nz; j++) { const z = lerp(zb(x), zt(x), j / nz); pos.push(x, z, surfLat(x, z) + off); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T3.Mesh(g, mat); mat.side = T3.DoubleSide; return m; }
  const flat = (T3, pts, mat) => { const sh = new T3.Shape(); pts.forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b)); sh.closePath(); const m = new T3.Mesh(new T3.ShapeGeometry(sh), mat); mat.side = T3.DoubleSide; return m; };
  function loft(T3, stations, ring, classify, mats, caps) {
    const n = ring(stations[0]).length, pos = [], groups = mats.map(() => []);
    for (const x of stations) for (const [lat, z] of ring(x)) pos.push(x, z, lat);
    for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1, m = classify((stations[i] + stations[i + 1]) / 2, j, n - 1, pos[a * 3 + 1]);
      if (m < 0) continue; groups[m].push(a, c, b, b, c, d);
    }
    if (caps) for (const [si, flip] of [[0, true], [stations.length - 1, false]]) { const base = si * n; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < n; j++) { cx += pos[(base + j) * 3]; cy += pos[(base + j) * 3 + 1]; cz += pos[(base + j) * 3 + 2]; } const c = pos.length / 3; pos.push(cx / n + (flip ? -.012 : .012), cy / n, cz / n);
      for (let j = 0; j < n - 1; j++) groups[0].push(...(flip ? [c, base + j, base + j + 1] : [c, base + j + 1, base + j])); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    const idx = []; let off = 0; groups.forEach((gr, k) => { g.addGroup(off, gr.length, k); idx.push(...gr); off += gr.length; });
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new T3.Mesh(g, mats); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
  }
  const stationsOf = (a, b, n, ends) => { const s = []; for (let i = 0; i <= n; i++) { let t = i / n; if (ends) t = .5 - .5 * Math.cos(t * Math.PI); s.push(lerp(a, b, t)); } return s; };

  function canvasTex(T3, w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return t; }

  function buildCar(T3) {
    const car = new T3.Group(); car.name = 'audi';
    const M = {
      paint: new T3.MeshPhysicalMaterial({ color: 0xe9ecee, metalness: .12, roughness: .42, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1 }),
      glass: new T3.MeshPhysicalMaterial({ color: 0x010203, metalness: .1, roughness: .02, clearcoat: .7, clearcoatRoughness: 0, envMapIntensity: .32 }),   /* dunkel getönt wie auf den Fotos, Spiegelung gedämpft */
      trim: new T3.MeshStandardMaterial({ color: 0x0b0c0e, metalness: .55, roughness: .28, envMapIntensity: 1.2 }),
      plastic: new T3.MeshStandardMaterial({ color: 0x0d0e10, metalness: 0, roughness: .62 }),
      rim: new T3.MeshPhysicalMaterial({ color: 0x1f2226, metalness: .6, roughness: .32, clearcoat: .8, clearcoatRoughness: .1 }),   /* Anthrazit */
      rimFace: new T3.MeshPhysicalMaterial({ color: 0xd9dcdf, metalness: 1, roughness: .16, clearcoat: 1, clearcoatRoughness: .05, side: T3.DoubleSide }),   /* glanzgedrehte Speichenfront */
      tyre: new T3.MeshStandardMaterial({ color: 0x08090a, metalness: 0, roughness: .92 }),
      disc: new T3.MeshStandardMaterial({ color: 0x7d8186, metalness: .9, roughness: .42 }),
      caliper: new T3.MeshPhysicalMaterial({ color: 0xc8101c, metalness: .2, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }),
      chrome: new T3.MeshStandardMaterial({ color: 0x2b2d31, metalness: 1, roughness: .18 }),
      under: new T3.MeshStandardMaterial({ color: 0x060708, roughness: 1 }),
      mirror: new T3.MeshPhysicalMaterial({ color: 0xe9ecee, metalness: .12, roughness: .42, clearcoat: 1, clearcoatRoughness: .03 }),
      lens: new T3.MeshPhysicalMaterial({ color: 0x151a21, metalness: .55, roughness: .16, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .8 }),
    };
    // --- Karosserie (unterer Teil, geschlossener Querschnitt, Radhäuser) ---
    const bodyRing = x => {
      const zb = ZB(x), zl = ZL(x), w = bodyW(x), zc = (zb + zl) / 2, h = (zl - zb) / 2, pts = [], N = 44, ar = arch(x);
      for (let k = 0; k <= N; k++) {
        const f = -Math.PI / 2 + k / N * 2 * Math.PI; let lat = w * sp(Math.cos(f), 2 / 6.5), z = zc + h * sp(Math.sin(f), 2 / 5);
        const up = (z - zc) / h; lat *= (up > 0 ? 1 - .075 * up * up : 1 - .07 * up * up) * (1 + .011 * Math.exp(-(((z - (zl - .12)) / .022) ** 2)));       // Schulter, Schweller, Tornadolinie
        if (Math.abs(lat) > w * .56 && z < ar) z = ar;                                          // Radhaus
        pts.push([lat, z]);
      }
      return pts;
    };
    const body = loft(T3, stationsOf(-2.19, 2.19, 150, true), bodyRing, (x, j, n, z) => (x < -2.02 && z < .36) || (x > 2.06 && z < .27) ? 1 : 0, [M.paint, M.plastic], true);
    car.add(body);
    // --- Dachaufbau: Seitenscheiben, Säulen, Front-/Heckscheibe, Blechdach (kein Panoramadach) ---
    const cabRing = x => {
      const zl = Math.min(ZL(x), ZR(x)) - .004, zr = ZR(x), wb = WW(x) - .085, wr = WR(x), pts = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6, e = Math.sin(t * Math.PI / 2); pts.push([lerp(wb, wr + .045, e), lerp(zl, zr - .045, t)]); }
      for (let k = 1; k < 12; k++) { const a = k / 12 * Math.PI; pts.push([(wr + .045) * sp(Math.cos(a), .35), zr - .045 + .045 * Math.pow(Math.sin(a), .5)]); }
      for (let k = 6; k >= 0; k--) { const t = k / 6, e = Math.sin(t * Math.PI / 2); pts.push([-lerp(wb, wr + .045, e), lerp(zl, zr - .045, t)]); }
      return pts;
    };
    const cab = loft(T3, stationsOf(-1.93, .82, 94, true), cabRing, (x, j, n, z) => {
      const side = j < 6 || j >= n - 6, roofEdge = j === 6 || j === 5 || j === n - 7 || j === n - 6;
      if (side) { if (x > -1.33 && x < .66) {   /* breitere C-Säule wie beim Sportback */ if (x > -.4 && x < -.31) return 2; if (j === 5 || j === n - 6) return 2; return 1; } return 0; }
      if (roofEdge && x > -1.5 && x < .6) return 2;
      return x > -.15 || x < -1.53 ? 1 : 0;
    }, [M.paint, M.glass, M.trim]);
    car.add(cab);
    // Unterboden
    const ub = new T3.Mesh(new T3.PlaneGeometry(4.1, 1.6), M.under); ub.rotation.x = Math.PI / 2; ub.position.y = .15; car.add(ub);
    // Radhaus-Innenschalen
    const linerMat = new T3.MeshStandardMaterial({ color: 0x050506, roughness: 1, side: T3.BackSide }); for (const a of AX) for (const s of [-1, 1]) { const h = new T3.Mesh(new T3.CylinderGeometry(.385, .385, .3, 28, 1, true, Math.PI / 2, Math.PI), linerMat); h.rotation.x = Math.PI / 2; h.position.set(a, WC, s * .74); car.add(h); }
    // --- Singleframe-Grill mit Wabenmuster ---
    const hex = canvasTex(T3, 256, 256, (g, w, h) => { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2d31'; g.lineWidth = 5; const r = 18;
      for (let y = 0; y < h + r; y += r * 1.5) for (let x = 0; x < w + r; x += r * Math.sqrt(3)) { const ox = x + ((y / (r * 1.5)) % 2 ? r * Math.sqrt(3) / 2 : 0); g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(ox + r * .8 * Math.cos(a), y + r * .8 * Math.sin(a)); } g.closePath(); g.stroke(); } });
    hex.wrapS = hex.wrapT = T3.RepeatWrapping; hex.repeat.set(5, 5);
    const gs = new T3.Shape(); [[-.42, .66], [.42, .66], [.5, .55], [.4, .255], [.36, .235], [-.36, .235], [-.4, .255], [-.5, .55]].forEach(([a, b], i) => i ? gs.lineTo(a, b) : gs.moveTo(a, b)); gs.closePath();
    const grill = new T3.Mesh(new T3.ExtrudeGeometry(gs, { depth: .07, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), [new T3.MeshStandardMaterial({ map: hex, metalness: .4, roughness: .35 }), M.trim]);
    grill.rotation.y = Math.PI / 2; grill.scale.set(1, 1, .55); grill.position.set(2.165, 0, 0);   /* breiter Singleframe nach Frontfoto: oben bündig mit der Haubenkante, Ecken unter den Scheinwerfern */ car.add(grill);
    // --- Scheinwerfer mit segmentierter LED-Tagfahrlicht-Signatur ---
    const lights = { drl: [], tail: [], head: [], on: false };
    const drlMat = () => new T3.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 0, roughness: .3 });
    const glowTex = canvasTex(T3, 64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const glow = (col, sz) => { const sp1 = new T3.Sprite(new T3.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false })); sp1.scale.set(sz, sz, sz); return sp1; };
    for (const s of [-1, 1]) {
      const side = new T3.Group(); side.scale.z = s; car.add(side);
      // Scheinwerfer (8Y): flache, kantige Einheit über der Frontecke bis zur oberen Grill-Ecke; Unterkante mit LED-Tagfahrlicht-Segmenten
      const hlTop = x => ZL(x) - .03 - .02 * clamp((x - 1.86) / .3, 0, 1), hlBot = x => hlTop(x) - lerp(.035, .07, clamp((x - 1.86) / .3, 0, 1));
      const hl = patch(T3, 1.86, 2.185, hlTop, hlBot, M.lens.clone(), .004); side.add(hl);
      const hlF = flat(T3, [[.585, hlBot(2.185) - .004], [.585, hlTop(2.185)], [.43, hlTop(2.185) - .012], [.4, hlBot(2.185) + .012]], M.lens.clone()); hlF.rotation.y = Math.PI / 2; hlF.position.x = 2.205; hlF.scale.x = -1; side.add(hlF);
      // Tagfahrlicht-«Haken» nach Foto: Block unter dem äusseren Scheinwerferende mit waagrechten LED-Lamellen
      const hkTop = x => hlBot(x) + .004, hkBot = x => hlBot(x) - .075 * clamp((1.99 - x) / .09, 0, 1);
      side.add(patch(T3, 1.88, 1.99, hkTop, hkBot, M.lens.clone(), .004, 8, 3));
      for (let k = 0; k < 4; k++) { const z0 = hlBot(1.925) - .015 - k * .016, seg = new T3.Mesh(new T3.BoxGeometry(.075, .006, .006), drlMat()); seg.position.set(1.925, z0, surfLat(1.925, z0) + .006); seg.rotation.y = -Math.atan2(surfLat(1.935, z0) - surfLat(1.915, z0), .02); side.add(seg); const gl = glow(0xffffff, .05); gl.position.copy(seg.position); side.add(gl); lights.drl.push({ m: seg, g: gl, k: 11 + k, s }); }
      // innerer Reflektor / Projektoren
      for (const [x, z] of [[2.12, hlTop(2.12) - .025], [2.05, hlTop(2.05) - .022]]) { const pj = new T3.Mesh(new T3.SphereGeometry(.018, 14, 10), new T3.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 1, roughness: .15, emissive: 0xe8f1ff, emissiveIntensity: 0 })); pj.position.set(x, z, surfLat(x, z) - .004); side.add(pj); const pg = glow(0xe8f1ff, .22); pg.position.set(x + .02, z, surfLat(x, z) + .03); side.add(pg); lights.head.push({ m: pj, g: pg }); }
      // DRL-Segmente entlang der Unterkante (Seite → Front)
      const drlPts = []; for (let k = 0; k < 7; k++) { const x = lerp(1.9, 2.17, k / 6); drlPts.push([x, hlBot(x) + .009, surfLat(x, hlBot(x) + .009) + .007, 'side']); }
      for (let k = 0; k < 4; k++) { const l = lerp(.56, .43, k / 3); drlPts.push([2.208, lerp(hlBot(2.185) + .006, hlBot(2.185) + .016, k / 3), l, 'front']); }
      drlPts.forEach(([x, z, l, where], k) => { const seg = new T3.Mesh(new T3.BoxGeometry(where === 'front' ? .006 : .03, .009, where === 'front' ? .03 : .008), drlMat()); seg.position.set(x, z, l); if (where === 'side') seg.rotation.y = -Math.atan2(surfLat(x + .01, z) - surfLat(x - .01, z), .02); side.add(seg); const gl = glow(0xffffff, .08); gl.position.set(x + (where === 'front' ? .03 : .01), z, l + (where === 'side' ? .03 : 0)); side.add(gl); lights.drl.push({ m: seg, g: gl, k, s }); });
      // Rückleuchten (8Y Sportback): zwei getrennte, keilförmige Leuchten – äusserer Teil auf dem Seitenteil, innerer Teil auf der Heckklappe. Keine durchgehende Leiste.
      const tlTop = x => ZL(x) - .045, tlBot = x => tlTop(x) - lerp(.012, .07, clamp((-1.93 - x) / .24, 0, 1));
      side.add(patch(T3, -1.93, -2.185, tlTop, tlBot, M.lens.clone(), .004));
      const tIn = flat(T3, [[.7, tlBot(-2.185)], [.7, tlTop(-2.185)], [.47, tlTop(-2.185) - .006], [.44, tlTop(-2.185) - .03]], M.lens.clone()); tIn.rotation.y = -Math.PI / 2; tIn.position.x = -2.205; side.add(tIn);
      const tailPts = []; for (let k = 0; k < 5; k++) { const x = lerp(-1.98, -2.17, k / 4), z = (tlTop(x) + tlBot(x)) / 2; tailPts.push([x, z, surfLat(x, z) + .007, 'side']); }
      for (let k = 0; k < 5; k++) tailPts.push([-2.209, tlTop(-2.185) - .022 - k * .003, lerp(.68, .5, k / 4), 'rear']);
      tailPts.forEach(([x, z, l, where], k) => { const seg = new T3.Mesh(new T3.BoxGeometry(where === 'rear' ? .006 : .026, .02, where === 'rear' ? .03 : .008), new T3.MeshStandardMaterial({ color: 0x2a0306, emissive: 0xff1a1a, emissiveIntensity: .15 })); seg.position.set(x, z, l); if (where === 'side') seg.rotation.y = -Math.atan2(surfLat(x + .01, z) - surfLat(x - .01, z), .02); side.add(seg); const gl = glow(0xff2020, .1); gl.position.set(x - (where === 'rear' ? .03 : .01), z, l + (where === 'side' ? .03 : 0)); side.add(gl); lights.tail.push({ m: seg, g: gl, k, s }); });
      // Reflektoren unten im Stossfänger, seitliche Lufteinlässe vorne (gross, mit Querstrebe)
      const refl = flat(T3, [[.56, .52], [.8, .52], [.78, .545], [.6, .545]], new T3.MeshStandardMaterial({ color: 0x3a0508, roughness: .3, metalness: .2 })); refl.rotation.y = -Math.PI / 2; refl.position.x = -2.2; side.add(refl);
      const vent = flat(T3, [[.6, .5], [.8, .5], [.81, .33], [.72, .31]], new T3.MeshStandardMaterial({ map: hex, metalness: .4, roughness: .45 })); vent.rotation.y = -Math.PI / 2; vent.position.x = -2.19; side.add(vent);   /* Waben-Einlass in der Heckecke (Foto Heck) */
      const intake = flat(T3, [[.56, .25], [.76, .27], [.78, .44], [.62, .47]], new T3.MeshStandardMaterial({ map: hex, metalness: .4, roughness: .45 })); intake.rotation.y = Math.PI / 2; intake.position.x = 2.16; intake.scale.x = -1; side.add(intake);
      const strut = new T3.Mesh(new T3.BoxGeometry(.012, .012, .15), M.trim); strut.position.set(2.165, .35, .67); strut.rotation.x = -.35; side.add(strut);
      // Aussenspiegel (Wagenfarbe) mit schwarzem Fuss
      const mir = new T3.Mesh(new T3.SphereGeometry(.1, 24, 16), M.mirror); mir.scale.set(.8, .55, 1.1); mir.position.set(.56, 1.04, .985); side.add(mir);
      const ft = new T3.Mesh(new T3.BoxGeometry(.1, .035, .09), M.trim); ft.position.set(.6, .995, .905); side.add(ft);
      // Türgriffe
      for (const dx of [.22, -.82]) { const dh = new T3.Mesh(new T3.BoxGeometry(.15, .022, .016), M.paint); dh.position.set(dx, .875, surfLat(dx, .875) + .004); side.add(dh); }
    }
    // Türfugen (dezente dunkle Linien auf der Seite)
    const seamMat = new T3.LineBasicMaterial({ color: 0x8d9298, transparent: true, opacity: .55 });
    for (const s of [-1, 1]) for (const xx of [.8, -.36, -1.2]) { const p = []; for (let z = .22; z <= ZL(xx) - .01; z += .03) { const w = WW(xx); const zc = (ZB(xx) + ZL(xx)) / 2, h = (ZL(xx) - ZB(xx)) / 2, up = (z - zc) / h; const sn = clamp(sp(clamp(up, -1, 1), 2.5), -1, 1), cs = Math.sqrt(1 - sn * sn); p.push(new T3.Vector3(xx, z, s * (w * Math.pow(cs, 2 / 6.5) * (up > 0 ? 1 - .075 * up * up : 1 - .07 * up * up) + .003))); } car.add(new T3.Line(new T3.BufferGeometry().setFromPoints(p), seamMat)); }
    // Heck: Diffusor + vier Endrohre (S-typisch)
    for (const s of [-1, 1]) for (const l of [.53, .65]) {   /* zwei Rohrpaare aussen, wie auf dem Heckfoto */ const ex = new T3.Mesh(new T3.CylinderGeometry(.047, .047, .12, 24, 1, true), M.chrome); ex.material = M.chrome; ex.rotation.z = Math.PI / 2; ex.position.set(-2.17, .28, s * l); car.add(ex);
      const inner = new T3.Mesh(new T3.CircleGeometry(.04, 20), M.under); inner.rotation.y = -Math.PI / 2; inner.position.set(-2.225, .28, s * l); car.add(inner); }
    // Heck: Dachkantenspoiler, schwarzer Diffusor mit Lamellen; Front: drei Schlitze über dem Grill (8Y-typisch)
    { const dif = new T3.Mesh(new T3.BoxGeometry(.05, .09, 1.2), M.plastic); dif.position.set(-2.15, .2, 0); car.add(dif);
      const band = flat(T3, [[-.78, .33], [.78, .33], [.74, .39], [-.74, .39]], new T3.MeshStandardMaterial({ map: hex, metalness: .3, roughness: .5 })); band.rotation.y = -Math.PI / 2; band.position.x = -2.2; car.add(band);   /* Wabenband über dem Diffusor */
      const brake3 = new T3.Mesh(new T3.BoxGeometry(.012, .012, .5), new T3.MeshStandardMaterial({ color: 0x3a0508, emissive: 0xff1a1a, emissiveIntensity: .25 })); brake3.position.set(-1.83, ZR(-1.83) - .03, 0); car.add(brake3);   /* drittes Bremslicht unter dem Dachspoiler */
      const spo = new T3.Mesh(new T3.BoxGeometry(.2, .025, 1.16), M.paint); spo.position.set(-1.9, ZR(-1.9) + .01, 0); spo.rotation.z = .12; car.add(spo);
      for (const l of [-.17, 0, .17]) { const sl = new T3.Mesh(new T3.BoxGeometry(.01, .018, .12), M.plastic); sl.position.set(2.208, .655, l); car.add(sl); } }
    // Keine Kontrollschilder (Wunsch des Boss)
    // --- Räder: Rotorfelgen anthrazit glanzgedreht (Foto des Boss), Reifen, Bremsscheiben, rote S3-Sättel ---
    const wheels = [];
    const tyreProfile = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI; tyreProfile.push(new T3.Vector2(.245 + (RT - .245) * Math.pow(Math.sin(a), .35), -.117 * Math.cos(a))); }
    const tyreGeo = new T3.LatheGeometry(tyreProfile, 48);
    const s3tex = canvasTex(T3, 128, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f4f4'; g.font = 'bold italic 44px Arial'; g.textAlign = 'center'; g.fillText('S3', w / 2, 48); });
    for (const a of AX) for (const s of [-1, 1]) {
      const wg = new T3.Group(); wg.position.set(a, WC, s * TRACK); const spin = new T3.Group(); wg.add(spin);
      spin.name = 'spin'; const tyre = new T3.Mesh(tyreGeo, M.tyre); tyre.rotation.x = Math.PI / 2; tyre.castShadow = true; spin.add(tyre);
      const barrel = new T3.Mesh(new T3.CylinderGeometry(.24, .24, .2, 40, 1, true), M.under || M.rim); barrel.rotation.x = Math.PI / 2; spin.add(barrel);
      const lip = new T3.Mesh(new T3.TorusGeometry(.24, .009, 8, 48), M.rim); lip.position.z = s * .1; spin.add(lip);
      const hub = new T3.Mesh(new T3.CylinderGeometry(.058, .065, .05, 24), M.rim); hub.rotation.x = Math.PI / 2; hub.position.z = s * .085; spin.add(hub);
      // 5 geteilte Rotor-Speichen: je ein gerades und ein geschwungenes Blatt, Front glanzgedreht, Flanken anthrazit
      const blade = (a0, sweep, w0, w1, mats = [M.rimFace, M.rim], dz = 0) => { const sh = new T3.Shape(), L = [], R = []; for (let k = 0; k <= 14; k++) { const t = k / 14, r = .068 + (.236 - .068) * t, th = a0 + sweep * t, w = (w0 + (w1 - w0) * t) / r; L.push([Math.cos(th + w) * r, Math.sin(th + w) * r]); R.push([Math.cos(th - w) * r, Math.sin(th - w) * r]); }
        [...L, ...R.reverse()].forEach(([x, y], k) => k ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
        const m = new T3.Mesh(new T3.ExtrudeGeometry(sh, { depth: .026, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1, curveSegments: 4 }), mats); m.position.z = s * (.062 + dz); m.scale.z = s; return m; };
      for (let k = 0; k < 5; k++) { const ang = k / 5 * Math.PI * 2; for (const [o, sw, w0, w1] of [[0, .12, .013, .027], [.17, .3, .012, .03]]) { spin.add(blade(ang + o, sw, w0, w1, [M.rim, M.rim])); spin.add(blade(ang + o + .004, sw, w0 * .5, w1 * .45, [M.rimFace, M.rimFace], .006)); }   /* kantige Doppelspeiche wie auf dem Foto: zwei gerade Blätter, die sich zum Felgenhorn V-förmig öffnen */ }
      const cap = new T3.Mesh(new T3.CylinderGeometry(.04, .042, .012, 32), new T3.MeshPhysicalMaterial({ color: 0x08090a, metalness: .3, roughness: .2, clearcoat: 1 })); cap.rotation.x = Math.PI / 2; cap.position.z = s * .113; spin.add(cap);   /* schwarzer Nabendeckel */
      for (let q = 0; q < 4; q++) { const ring = new T3.Mesh(new T3.TorusGeometry(.0105, .0018, 6, 24), M.chrome); ring.position.set((q - 1.5) * .0145, 0, s * .12); spin.add(ring); }   /* silberne Ringe */
      for (let k = 0; k < 5; k++) { const ln = new T3.Mesh(new T3.CylinderGeometry(.01, .01, .02, 8), M.chrome); const ang = k / 5 * Math.PI * 2 + Math.PI / 5; ln.rotation.x = Math.PI / 2; ln.position.set(Math.cos(ang) * .04, Math.sin(ang) * .04, s * .108); spin.add(ln); }
      const disc = new T3.Mesh(new T3.CylinderGeometry(.17, .17, .028, 40), M.disc); disc.rotation.x = Math.PI / 2; disc.position.z = s * -.01; wg.add(disc);
      const cal = new T3.Mesh(new T3.TorusGeometry(.15, .04, 10, 20, a > 0 ? 1.15 : .9), M.caliper); cal.scale.z = .9; cal.position.z = s * .035; cal.rotation.z = 1.85; wg.add(cal);
      const lab = new T3.Mesh(new T3.PlaneGeometry(.07, .035), new T3.MeshBasicMaterial({ map: s3tex, transparent: true })); const la = 1.85 + (a > 0 ? 1.15 : .9) / 2; lab.position.set(Math.cos(la) * .15, Math.sin(la) * .15, s * (.035 + .036)); lab.rotation.z = la - Math.PI / 2; if (s < 0) lab.rotation.y = Math.PI; wg.add(lab);   /* weisser S3-Schriftzug auf dem Sattel */
      car.add(wg); wheels.push(spin);
    }
    car.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { car, M, lights, wheels };
  }

  function buildStudio(T3, R) {
    const sc = new T3.Scene(); sc.background = new T3.Color(0x05070a); sc.fog = new T3.Fog(0x05070a, 14, 34);
    // Umgebung für Lackspiegelungen: Lichtdecke, Seitenpaneele, dunkle Halle
    const env = new T3.Scene(); env.background = new T3.Color(0x07090c);
    const pan = (x, y, z, sx, sy, c, rx = 0, ry = 0) => { const m = new T3.Mesh(new T3.PlaneGeometry(sx, sy), new T3.MeshBasicMaterial({ color: c, side: T3.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
    const envStrips = []; for (const z of [-1.6, 0, 1.6]) { pan(0, 5, z, 9, .45, 0xffffff, Math.PI / 2); envStrips.push(env.children[env.children.length - 1]); }
    for (const y of [1.2, 2.6]) { pan(0, y, -7, 16, .18, 0xbfd3ef); pan(0, y, 7, 16, .18, 0xffe6cc); } pan(9, 2, 0, 1.2, 3.2, 0xffffff, 0, Math.PI / 2); pan(-9, 2, 0, 1.2, 3.2, 0x8fa6c8, 0, Math.PI / 2);
    pan(0, -.2, 0, 40, 40, 0x0b0d10, -Math.PI / 2);
    const pm = new T3.PMREMGenerator(R); let envRT = pm.fromScene(env, .035); sc.environment = envRT.texture;
    const relight = () => { const old = envRT; envRT = pm.fromScene(env, .035); sc.environment = envRT.texture; old.dispose(); };   /* Lichtdecke bewegt sich → Spiegelungen wandern über den Lack */
    // Halle: Boden (poliert, spiegelnd), Rückwand mit Lichtlamellen, Lichtdecke
    const floorTex = canvasTex(T3, 512, 512, (g, w, h) => { g.fillStyle = '#16181c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 18 + Math.random() * 18 | 0; g.fillStyle = `rgba(${v},${v + 2},${v + 5},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); } });
    floorTex.wrapS = floorTex.wrapT = T3.RepeatWrapping; floorTex.repeat.set(10, 10);
    const brushed = canvasTex(T3, 512, 512, (g, w, h) => { g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const y = Math.random() * h, v = 8 + Math.random() * 16 | 0; g.fillStyle = `rgba(${v + 30},${v + 32},${v + 36},.22)`; g.fillRect(Math.random() * w, y, 40 + Math.random() * 200, 1); } g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); }); brushed.wrapS = brushed.wrapT = T3.RepeatWrapping; brushed.repeat.set(12, 12);
    const floor = new T3.Mesh(new T3.PlaneGeometry(60, 60), new T3.MeshPhysicalMaterial({ map: brushed, color: 0x15171a, metalness: .85, roughness: .34, clearcoat: .35, clearcoatRoughness: .4, envMapIntensity: .9, transparent: true, opacity: .93 }));   /* schwarzer Titanboden, gebürstet */ floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
    const shadow = new T3.Mesh(new T3.PlaneGeometry(60, 60), new T3.ShadowMaterial({ opacity: .55 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002; shadow.receiveShadow = true; sc.add(shadow);
    const blob = canvasTex(T3, 256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const bm = new T3.Mesh(new T3.PlaneGeometry(5.6, 2.6), new T3.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })); bm.rotation.x = -Math.PI / 2; bm.position.y = .004; sc.add(bm);
    const strips = new T3.Group(); const stripMat = new T3.MeshBasicMaterial({ color: 0xffffff }); for (const z of [-1.6, 0, 1.6]) { const s = new T3.Mesh(new T3.BoxGeometry(9, .04, .32), stripMat); s.position.set(0, 5, z); strips.add(s); } sc.add(strips);
    const wall = new T3.Group(); const wm = new T3.MeshStandardMaterial({ color: 0x0c0e12, roughness: .8 }); const w0 = new T3.Mesh(new T3.PlaneGeometry(30, 9), wm); w0.position.set(0, 4.5, -7.5); wall.add(w0);
    const slat = new T3.MeshBasicMaterial({ color: 0x9fc4ff }); for (let i = -6; i <= 6; i++) { const s = new T3.Mesh(new T3.BoxGeometry(.03, 3.4, .03), slat); s.position.set(i * 1.1, 2.3, -7.45); s.userData.base = .5 + .5 * Math.cos(i * .5); wall.add(s); }
    const sign = canvasTex(T3, 1024, 128, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(220,230,245,.85)'; g.font = '300 64px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('J A R V I S   ·   G A R A G E', w / 2, 86); });
    const sg = new T3.Mesh(new T3.PlaneGeometry(6, .75), new T3.MeshBasicMaterial({ map: sign, transparent: true })); sg.position.set(0, 4.6, -7.44); wall.add(sg); sc.add(wall);
    // Staub im Licht
    const N = 400, pp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pp[i * 3] = (Math.random() - .5) * 12; pp[i * 3 + 1] = Math.random() * 4.5; pp[i * 3 + 2] = (Math.random() - .5) * 9; }
    const dust = new T3.Points(new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(pp, 3)), new T3.PointsMaterial({ color: 0xbfd6ff, size: .018, transparent: true, opacity: .45, depthWrite: false })); sc.add(dust);
    // Licht
    const hemi = new T3.HemisphereLight(0xdfe9ff, 0x0a0b0d, .32); sc.add(hemi);
    const key = new T3.SpotLight(0xffffff, 1.3, 30, .62, .55, 1.2); key.position.set(2.5, 8.5, 3.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.radius = 4; sc.add(key); sc.add(key.target);
    const rim = new T3.DirectionalLight(0x9fc4ff, .55); rim.position.set(-6, 3, -5); sc.add(rim);
    const sweep = new T3.PointLight(0xffffff, 0, 6, 2); sweep.position.set(0, 2.2, 2.4); sc.add(sweep);
    const freeEnv = () => { try { envRT.dispose(); pm.dispose(); } catch (e) {} };
    return { sc, floor, strips, wall, dust, hemi, key, rim, sweep, stripMat, slat, envStrips, relight, env, freeEnv };
  }

  let G = null;
  async function loadFx() {
    const need = ['CopyShader', 'LuminosityHighPassShader', 'EffectComposer', 'RenderPass', 'ShaderPass', 'UnrealBloomPass'].filter(n => !THREE[n]);
    const base = (document.querySelector('script[src*="three.min.js"]') || {}).src.replace(/three\.min\.js.*/, '');
    for (const n of need) await new Promise(r => { const s = document.createElement('script'); s.src = base + n + '.js'; s.onload = s.onerror = r; document.head.append(s); });
  }
  const VIEWS = {
    hero: { az: .82, el: .19, d: 7.8, t: [0, .62, 0] }, front: { az: Math.PI / 2, el: .1, d: 6.6, t: [0, .6, 0] }, side: { az: 0, el: .05, d: 7.4, t: [0, .62, 0] },
    rear: { az: -Math.PI / 2 - .5, el: .14, d: 6.8, t: [0, .7, 0] }, wheel: { az: .32, el: .05, d: 2.4, t: [1.27, .36, .78] }, top: { az: .5, el: 1.2, d: 8.6, t: [0, .5, 0] },
    light: { az: 1.05, el: .06, d: 3.4, t: [1.9, .6, .5] },
  };
  async function mount(stage) {
    const T3 = T(); if (!T3 || !stage) return null; unmount();
    const cv = document.createElement('canvas'); cv.className = 'gx-cv'; stage.prepend(cv);
    const low = /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
    const R = new T3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]test/.test(location.search) });
    R.setPixelRatio(Math.min(low ? 1.6 : 2, devicePixelRatio)); R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = .95;
    R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap;
    const S = buildStudio(T3, R); const C = buildCar(T3); S.sc.add(C.car);
    S.key.target.position.set(0, .4, 0);
    // Spiegelung im polierten Boden: gespiegelte Kopie unter dem halbtransparenten Boden
    const mirror = C.car.clone(); mirror.scale.y = -1; mirror.traverse(o => { if (o.isMesh) o.castShadow = false; }); S.sc.add(mirror); const spins = []; C.car.traverse(o => { if (o.name === 'spin') spins.push(o); }); mirror.traverse(o => { if (o.name === 'spin') spins.push(o); });
    // Scheinwerferkegel auf den Boden
    const beams = [-1, 1].map(s => { const L = new T3.SpotLight(0xe8f1ff, 0, 14, .42, .6, 1.5); L.position.set(2.1, .62, s * .62); L.target.position.set(7, 0, s * 1.3); S.sc.add(L, L.target); return L; });
    const cam = new T3.PerspectiveCamera(32, 1, .05, 80);
    const comp = null;
    const st = { az: VIEWS.hero.az, el: VIEWS.hero.el, d: VIEWS.hero.d, t: new T3.Vector3(...VIEWS.hero.t), goal: null, auto: true, idle: 0, night: false, lights: 0, lightT: 0, sweep: -1, drive: 0 };
    const size = () => { const w = stage.clientWidth || 360, h = stage.clientHeight || 420; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 40 : 32; cam.updateProjectionMatrix(); };
    size(); const ro = new ResizeObserver(size); ro.observe(stage);
    // Bedienung
    const ptr = new Map(); let pinch0 = 0, lastTap = 0;
    cv.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); st.auto = false; st.tour = null; st.goal = null; st.idle = 0; 
      if (Date.now() - lastTap < 280) view('hero'); lastTap = Date.now(); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return;
      if (ptr.size === 1) { st.az -= (e.clientX - p[0]) * .008; st.el = clamp(st.el + (e.clientY - p[1]) * .005, -.02, 1.35); }
      else if (ptr.size === 2) { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) st.d = clamp(st.d * pinch0 / d, 2, 12); pinch0 = d; return; }
      ptr.set(e.pointerId, [e.clientX, e.clientY]); });
    const up = e => { ptr.delete(e.pointerId); pinch0 = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); st.d = clamp(st.d * (1 + e.deltaY * .001), 2, 12); }, { passive: false });
    function view(k, instant) { const v = VIEWS[k]; if (!v) return; st.auto = k === 'hero'; st.idle = 0; let az = v.az; while (az - st.az > Math.PI) az -= 2 * Math.PI; while (st.az - az > Math.PI) az += 2 * Math.PI;
      if (instant) { st.az = az; st.el = v.el; st.d = v.d; st.t.set(...v.t); st.goal = null; st.auto = false; return; }
      st.goal = { az, el: v.el, d: v.d, t: new T3.Vector3(...v.t), from: { az: st.az, el: st.el, d: st.d, t: st.t.clone() }, t0: performance.now() }; }
    function setLights(on) { st.lights = on ? 1 : 0; st.lightT = performance.now(); }
    // Entriegeln: Original-Lichtsignatur läuft an, Lichtbalken über den Lack
    function unlock() { setLights(false); setTimeout(() => { setLights(true); st.sweep = 0; }, 120); }
    // Lichtdecke: Lichtbänder wandern, Spiegelungen folgen (Umgebungslicht wird 4× pro Sekunde neu berechnet)
    function ceiling(on) { st.ceil = on == null ? !st.ceil : on; return st.ceil; }
    // Präsentation: automatische Kamerafahrt durch alle Ansichten
    const TOUR = [['hero', 5.5], ['front', 4.5], ['light', 4], ['side', 5], ['wheel', 4.5], ['rear', 5], ['top', 4.5]];
    function tour(on) { st.tour = (on == null ? !st.tour : on) ? { i: -1, next: 0 } : null; if (st.tour) unlock(); return !!st.tour; }
    // Fotofunktion: Hintergrund und Lichtstimmung wählen, Bild als PNG
    const MOODS = { studio: { bg: 0x07090c, exp: .95, night: false }, weiss: { bg: 0xe9ecef, exp: 1.05, night: false }, abend: { bg: 0x2a1610, exp: .9, night: false, warm: true }, nacht: { bg: 0x020306, exp: .85, night: true } };
    function photo(mood = 'studio') { const m = MOODS[mood] || MOODS.studio, prevBg = S.sc.background, prevNight = st.night; S.sc.background = new T3.Color(m.bg); S.key.color.setHex(m.warm ? 0xffc89a : 0xffffff); if (m.night !== st.night) setNight(m.night);
      R.toneMappingExposure = m.exp; if (comp) comp.render(); else R.render(S.sc, cam); const url = R.domElement.toDataURL('image/png'); S.sc.background = prevBg; S.key.color.setHex(0xffffff); if (prevNight !== st.night) setNight(prevNight); return url; }
    function setNight(on) { st.night = on; if (on && !st.lights) setLights(true); }
    function paint() { st.sweep = 0; }
    function drive() { st.drive = performance.now(); }
    // Hotspots (echte Fakten deines Fahrzeugs)
    const HS = [['Rote Bremssättel', [1.27, .5, .9], 'wheel', [0, 0, 1]], ['Rotorfelgen anthrazit, glanzgedreht', [-1.36, .33, .92], 'wheel', [0, 0, 1]], ['Blechdach · kein Panoramadach', [-.6, 1.47, 0], 'top', [0, 1, 0]], ['LED-Lichtsignatur', [2.02, .66, .62], 'light', [.8, 0, .6]], ['Vier Endrohre', [-2.22, .3, .5], 'rear', [-1, 0, 0]]];
    const hsEl = HS.map(([t, p, v, nrm]) => { const b = document.createElement('button'); b.className = 'gx-hs'; b.innerHTML = `<i></i><span>${t}</span>`; b.onclick = () => { stage.querySelectorAll('.gx-hs.pick').forEach(x => x !== b && x.classList.remove('pick')); b.classList.toggle('pick'); view(v); if (v === 'light') setLights(true); }; stage.append(b); return { b, p: new T3.Vector3(...p), n: new T3.Vector3(...nrm).normalize() }; });
    let alive = true, last = performance.now(), frames = 0, fpsT = last, fps = 0;
    const loop = now => {
      if (!alive) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; frames++; if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
      if (st.goal) { const g = st.goal, k = Math.min(1, (now - g.t0) / 1600), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; st.az = lerp(g.from.az, g.az, e); st.el = lerp(g.from.el, g.el, e); st.d = lerp(g.from.d, g.d, e); st.t.lerpVectors(g.from.t, g.t, e); if (k >= 1) st.goal = null; }
      else { st.idle += dt; if (st.auto || st.idle > 8) { st.auto = true; st.az += dt * .09; } }
      const fd = st.d * (cam.aspect < 1.2 ? clamp(1.02 / cam.aspect, 1, 1.6) * (st.d < 3 ? .8 : 1) : 1);
      cam.position.set(st.t.x + fd * Math.cos(st.el) * Math.sin(st.az), Math.max(.12, st.t.y + fd * Math.sin(st.el)), st.t.z + fd * Math.cos(st.el) * Math.cos(st.az)); cam.lookAt(st.t);
      if (st.tour && now > st.tour.next) { st.tour.i = (st.tour.i + 1) % TOUR.length; const [vk, dur] = TOUR[st.tour.i]; view(vk); st.auto = false; st.tour.next = now + dur * 1000; }
      if (st.tour && st.tour.i >= 0 && !st.goal) st.az += dt * .05;   /* langsame Kamerafahrt zwischen den Einstellungen */
      if (st.ceil) { const k = now / 1000; S.envStrips.forEach((m, i) => { m.position.z = [-1.6, 0, 1.6][i] + Math.sin(k * .5 + i * 2.1) * 1.4; m.position.x = Math.sin(k * .3 + i) * 2.2; }); S.strips.children.forEach((m, i) => { m.position.z = S.envStrips[i].position.z; m.position.x = S.envStrips[i].position.x; }); if (now - (st.relT || 0) > 250) { st.relT = now; S.relight(); } }
      // Lichtsignatur: Segmente laufen nacheinander an (Coming-Home), danach Abblendlicht
      const lt = (now - st.lightT) / 1000;
      for (const d of C.lights.drl) { const v = st.lights ? clamp((lt * 10 - d.k) / 1.2, 0, 1) : Math.max(0, d.m.material.emissiveIntensity / 3.2 - dt * 3); d.m.material.emissiveIntensity = v * 3.2; d.g.material.opacity = v * .9; }
      for (const d of C.lights.tail) { const v = st.lights ? clamp((lt * 10 - d.k) / 1.2, 0, 1) : 0; d.m.material.emissiveIntensity = .15 + v * 2.4; d.g.material.opacity = v * .8; }
      const hb = st.lights ? clamp((lt - 1) * 2, 0, 1) : 0; C.lights.head.forEach(h => { h.m.material.emissiveIntensity = hb * 4; h.g.material.opacity = hb; }); beams.forEach(b => b.intensity = hb * 2.2);
      // Studio Tag/Nacht
      const nightK = st.night ? 1 : 0; S.hemi.intensity = lerp(S.hemi.intensity, st.night ? .08 : .32, dt * 2); S.key.intensity = lerp(S.key.intensity, st.night ? .3 : 1.3, dt * 2);
      S.stripMat.color.setScalar(lerp(S.stripMat.color.r, st.night ? .15 : 1, dt * 2)); R.toneMappingExposure = lerp(R.toneMappingExposure, st.night ? .85 : .95, dt * 2);
      S.wall.children.forEach(c => { if (c.userData.base != null) c.material.color.setHSL(.6, .7, .3 + .25 * (.5 + .5 * Math.sin(now / 900 + c.position.x))); });
      // Lack-Inspektion: Lichtbalken fährt über das Fahrzeug
      if (st.sweep >= 0) { st.sweep += dt * .35; S.sweep.intensity = 3 * Math.sin(Math.min(1, st.sweep) * Math.PI); S.sweep.position.set(lerp(2.6, -2.6, st.sweep), 1.9, 2); if (st.sweep > 1) { st.sweep = -1; S.sweep.intensity = 0; } }
      // Räder drehen bei «Anlassen»
      if (st.drive) { const k = (now - st.drive) / 1000; const v = k < 3 ? Math.sin(k / 3 * Math.PI) * 8 : 0; spins.forEach(w => w.rotation.z -= v * dt); if (k > 3) st.drive = 0; }
      const pa = S.dust.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { let y = pa.getY(i) + dt * .03; if (y > 4.5) y = 0; pa.setY(i, y); } pa.needsUpdate = true;
      // Hotspots projizieren
      const w = stage.clientWidth, h = stage.clientHeight; for (const s of hsEl) { const v = s.p.clone().project(cam), toCam = cam.position.clone().sub(s.p).normalize(), vis = v.z < 1 && Math.abs(v.x) < .9 && Math.abs(v.y) < .85 && !st.goal && toCam.dot(s.n) > .3; s.b.style.transform = `translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px)`; s.b.classList.toggle('on', vis && st.d > 3.4); }
      if (comp) comp.render(); else R.render(S.sc, cam);
    };
    requestAnimationFrame(loop);
    // Konfiguration an das echte Fahrzeug anpassen (Details, die nur du kennst)
    const CFG = (() => { try { return JSON.parse(localStorage.getItem('gx_cfg') || '{}'); } catch (e) { return {}; } })();
    function applyCfg() { const m = { body: [0xe9ecee, .12, .42], alu: [0xb8bdc3, 1, .22], black: [0x0d0e10, .3, .25] }[CFG.mirror || 'body']; C.M.mirror.color.setHex(m[0]); C.M.mirror.metalness = m[1]; C.M.mirror.roughness = m[2];
      const r = { gloss: [.65, .3], matt: [.2, .7] }[CFG.rim || 'gloss']; C.M.rim.metalness = r[0]; C.M.rim.roughness = r[1]; C.M.glass.color.setHex(CFG.tint ? 0x010101 : 0x020304); }
    applyCfg();
    function config(k, v) { CFG[k] = v; try { localStorage.setItem('gx_cfg', JSON.stringify(CFG)); } catch (e) {} applyCfg(); }
    G = { config, get cfg() { return Object.assign({ mirror: 'body', rim: 'gloss', tint: false }, CFG); }, stop() { alive = false; ro.disconnect(); hsEl.forEach(s => s.b.remove());   /* alles freigeben: Geometrien, Materialien, Texturen, Umgebungslicht und Grafikkontext */
      const tx = new Set(); [S.sc, S.env].forEach(scn => scn && scn.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) tx.add(m[k]); m.dispose(); }); })); tx.forEach(t => t.dispose()); S.freeEnv(); S.sc.environment = null; R.renderLists && R.renderLists.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) {} cv.remove(); }, view, setLights, setNight, paint, drive, unlock, ceiling, tour, photo, get touring() { return !!st.tour; }, get ceil() { return !!st.ceil; }, get state() { return { fps, view: st.goal ? 'wechselt' : 'frei', lights: st.lights, night: st.night }; }, get lights() { return st.lights; }, get night() { return st.night; } };
    return G;
  }
  function unmount() { if (G) { G.stop(); G = null; } }
  window.GARAGE = { mount, unmount, get api() { return G; } };
})();
