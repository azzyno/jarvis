/* JARVIS OMEGA 2080 · TRANSCENDENCE · HOLOSPACE / PERSONAL UNIVERSE
   Räumliche Hologramm-Bühnen für Finanzen und die Projektwelten (Onlyhair, NEXORA, HEVRA, AZZYNO).
   Fresnel-Glas, Scanlinien, Lichtreflexe, fliessende Übergänge, drehbar per Finger. Zahlen nur aus echten Quellen
   (Kurse: Yahoo Finance, verzögert; Filialen: Adressen + Öffnungszeiten) – alles andere ist ausdrücklich Gestaltung, keine Daten. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const TEST = navigator.webdriver || /[?&]test=/.test(location.search);
  const COL = { fin: 0x8fd3ff, onlyhair: 0xe6c47a, nexora: 0xd8b46a, hevra: 0xff7a8a, azzyno: 0xb08cff };
  const INFO = { fin: ['FINANZEN', 'Märkte als Lichtring – Höhe = Tagesveränderung.'], onlyhair: ['ONLYHAIR', 'Vier Filialen auf der Holo-Karte – leuchtend = jetzt geöffnet.'], nexora: ['NEXORA', 'Drei Branchen-Konzepte als schwebende Bildschirme.'], hevra: ['HEVRA', 'Community als Lichtnetz – Gestaltung, keine Nutzerdaten.'], azzyno: ['AZZYNO', 'Klangskulptur – Gestaltung, keine Streamingzahlen.'] };
  function holoMat(color, op = .55) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, o: { value: op } },
    vertexShader: 'varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec3 c;uniform float t;uniform float o;varying vec3 vN;varying vec3 vV;varying vec3 vW;void main(){float f=pow(1.-abs(dot(vN,vV)),2.2);float s=.55+.45*sin(vW.y*60.-t*3.);float g=.25+f*1.6;gl_FragColor=vec4(c*(g*s+.08),(f*.9+.12)*o*(.75+.25*s));}' }); }
  const lineMat = (c, o = .7) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending });
  function label(text, color = '#fff', size = 46) { const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `600 ${size}px system-ui`; c.width = Math.ceil(x.measureText(text).width) + 20; c.height = size + 16; x.font = `600 ${size}px system-ui`; x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 12; x.fillText(text, 10, size);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(c.width / c.height * .22, .22, 1); return s; }
  function base(g, color) { const ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.8, 128), holoMat(color, .9)); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.75, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false })); disc.rotation.x = -Math.PI / 2; g.add(disc);
    const grid = new THREE.PolarGridHelper(1.7, 12, 6, 96, color, color); grid.material.transparent = true; grid.material.opacity = .14; g.add(grid);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.78, 2.6, 96, 1, true), holoMat(color, .12)); beam.position.y = 1.3; g.add(beam); }

  const BUILD = {
    async fin(g, col, ui) { const q1 = () => fetch(API + 'quotes', { signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => null); let d = await q1(); if (!d || !(d.kurse || []).some(k => k.kurs != null)) { await new Promise(r => setTimeout(r, 2500)); d = await q1(); } const K = d ? (d.kurse || []).filter(k => k.kurs != null && k.pct != null) : [];
      if (!K.length) { ui('Kurse gerade nicht erreichbar', 'OFFLINE'); return; } ui(`${K.length} Märkte · Yahoo Finance`, 'VERZÖGERT');
      K.forEach((k, i) => { const a = i / K.length * Math.PI * 2, r = 1.25, h = Math.min(1.6, .08 + Math.abs(k.pct) * .35), c = k.pct >= 0 ? 0x7fe3c4 : 0xff8a8a;
        const m = new THREE.Mesh(new THREE.BoxGeometry(.13, h, .13), holoMat(c, .9)); m.position.set(Math.cos(a) * r, h / 2 + .02, Math.sin(a) * r); g.add(m);
        const pts = (k.serie || []).slice(-40); if (pts.length > 3) { const mn = Math.min(...pts.map(p => p[1])), mx = Math.max(...pts.map(p => p[1])) || mn + 1; const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p, j) => new THREE.Vector3(Math.cos(a) * (r + .2 + j * .012), h + .15 + (p[1] - mn) / (mx - mn || 1) * .3, Math.sin(a) * (r + .2 + j * .012)))); g.add(new THREE.Line(geo, lineMat(c, .8))); }
        const l = label(`${k.n.replace(/ .*/, '')} ${k.pct > 0 ? '+' : ''}${k.pct}%`, k.pct >= 0 ? '#9ff0d6' : '#ffb0b0', 40); l.position.set(Math.cos(a) * (r + .1), h + .55, Math.sin(a) * (r + .1)); g.add(l); });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 3), holoMat(col, .8)); core.position.y = .7; g.add(core); g.userData.spin = core; },
    async onlyhair(g, col, ui) { const F = (window.HUB && HUB.FILIALEN) || []; if (!F.length) { ui('Filialdaten nicht geladen', 'OFFLINE'); return; }
      const pts = []; for (const f of F) { try { pts.push({ f, ...(await OMNI.geocode(f.a)) }); } catch (e) {} } if (!pts.length) { ui('Geokodierung nicht erreichbar', 'OFFLINE'); return; }
      const cx = pts.reduce((s, p) => s + p.lon, 0) / pts.length, cy = pts.reduce((s, p) => s + p.lat, 0) / pts.length, ext = Math.max(...pts.map(p => Math.hypot((p.lon - cx) * Math.cos(cy * Math.PI / 180), p.lat - cy))), sc = 1.35 / (ext || .1);
      const home = window.DRIVE && DRIVE.places && DRIVE.places.home; const all = home ? [...pts, { f: { k: 'Zuhause' }, lon: home.lon, lat: home.lat, home: 1 }] : pts; let open = 0;
      all.forEach(p => { const x = (p.lon - cx) * sc * Math.cos(cy * Math.PI / 180), z = -(p.lat - cy) * sc; const isOpen = !p.home && window.HUB && HUB.offen ? HUB.offen(p.f).ja : null; if (isOpen) open++;
        const c = p.home ? 0x8fd3ff : isOpen ? 0x7fe3c4 : col; const pin = new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 24), holoMat(c, 1)); pin.rotation.x = Math.PI; pin.position.set(x, .22, z); g.add(pin);
        const halo = new THREE.Mesh(new THREE.RingGeometry(.1, .14, 48), holoMat(c, 1)); halo.rotation.x = -Math.PI / 2; halo.position.set(x, .01, z); halo.userData.pulse = 1; g.add(halo);
        const l = label(p.f.k, p.home ? '#bfe6ff' : '#f3dca6', 40); l.scale.multiplyScalar(.62); l.position.set(x, .5, z); g.add(l);
        if (!p.home && home) { const hx = (home.lon - cx) * sc * Math.cos(cy * Math.PI / 180), hz = -(home.lat - cy) * sc; const cur = new THREE.QuadraticBezierCurve3(new THREE.Vector3(hx, .02, hz), new THREE.Vector3((x + hx) / 2, .5, (z + hz) / 2), new THREE.Vector3(x, .02, z)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cur.getPoints(40)), lineMat(col, .45))); } });
      ui(`${pts.length} Filialen${HUB.offen ? ` · ${open} jetzt geöffnet` : ''} · Lage massstabgetreu`, 'LIVE'); },
    async nexora(g, col, ui) { ui('Konzepte · Gestaltung', ''); [['Coiffeur', -1], ['Restaurant', 0], ['Handwerk', 1]].forEach(([n, i]) => { const s = new THREE.Group(); const fr = new THREE.Mesh(new THREE.PlaneGeometry(.95, .62), holoMat(col, .55)); s.add(fr);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(.95, .62)), lineMat(col, 1)); s.add(e); for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(j ? .6 - j * .1 : .8, j ? .035 : .16), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: j ? .5 : .3, blending: THREE.AdditiveBlending, depthWrite: false })); b.position.set(j ? -.12 : 0, .15 - j * .1, .01); s.add(b); }
        const l = label(n, '#f3dca6', 40); l.position.set(0, .45, 0); s.add(l); s.position.set(i * 1.05, .9 + Math.abs(i) * -.08, -Math.abs(i) * .35); s.rotation.y = -i * .38; s.userData.bob = i + 2; g.add(s); }); },
    async hevra(g, col, ui) { ui('Lichtnetz · Gestaltung, keine Nutzerdaten', ''); const N = 46, P = []; for (let i = 0; i < N; i++) { const p = new THREE.Vector3().randomDirection().multiplyScalar(.6 + Math.random() * .6); p.y = Math.abs(p.y) + .3; P.push(p); const m = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 12), holoMat(i % 7 ? col : 0xffd27a, 1)); m.position.copy(p); g.add(m); }
      const seg = []; P.forEach((a, i) => P.forEach((b, j) => { if (j > i && a.distanceTo(b) < .48) seg.push(a, b); })); g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), lineMat(col, .35))); const heart = new THREE.Mesh(new THREE.TorusKnotGeometry(.18, .05, 120, 12), holoMat(col, .9)); heart.position.y = .9; g.add(heart); g.userData.spin = heart; },
    async azzyno(g, col, ui) { ui('Klangskulptur · Gestaltung', ''); const bars = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(.05, 1, .05), holoMat(col, .9)); m.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); m.userData.i = i; bars.push(m); g.add(m); } g.userData.bars = bars;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(.35, 48, 48), holoMat(col, .8)); orb.position.y = .8; g.add(orb); g.userData.spin = orb; },
  };

  const live = new Map();
  async function mount(host, kind) { if (live.has(host)) return; if (!window.THREE) { host.innerHTML = '<p class="ox-dim">3D-Bibliothek nicht geladen.</p>'; return; }
    const cv = document.createElement('canvas'); host.prepend(cv); let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: TEST }); } catch (e) { cv.remove(); host.classList.add('hs-flat'); return; }
    R.setPixelRatio(Math.min(2, devicePixelRatio)); const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(38, 1, .05, 50); const g = new THREE.Group(); S.add(g); const col = COL[kind]; base(g, col);
    const info = host.querySelector('.hs-info'); const ui = (t, st) => { if (info) info.querySelector('span').innerHTML = esc(t) + (st ? ` <b class="ox-tag ox-${st.toLowerCase().replace(/[^a-z]/g, '')}">${st}</b>` : ''); };
    const rect = () => { const w = host.clientWidth, h = host.clientHeight; R.setSize(w, h, false); C.aspect = w / h; const d = w / h < .8 ? 6.4 : 5; C.position.set(0, 2.1, d); C.lookAt(0, .7, 0); }; rect();
    let rot = 0, vel = .0025, drag = null; cv.addEventListener('pointerdown', e => { drag = e.clientX; vel = 0; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (drag == null) return; vel = (e.clientX - drag) * .0009; rot += (e.clientX - drag) * .008; drag = e.clientX; }); cv.addEventListener('pointerup', () => { drag = null; if (Math.abs(vel) < .001) vel = .0025; });
    const st = { R, S, C, g, raf: 0, vis: true }; live.set(host, st); const io = new IntersectionObserver(([en]) => { st.vis = en.isIntersecting; }); io.observe(host); window.addEventListener('resize', rect);
    try { await BUILD[kind](g, col, ui); } catch (e) { ui('Fehler: ' + e.message, 'OFFLINE'); }
    const t0 = performance.now(); const loop = () => { if (!host.isConnected) { cancelAnimationFrame(st.raf); R.dispose(); try { R.forceContextLoss(); } catch (e) {} live.delete(host); io.disconnect(); window.removeEventListener('resize', rect); return; } st.raf = requestAnimationFrame(loop); if (!st.vis) return;
      const t = (performance.now() - t0) / 1000; if (drag == null) rot += vel; g.rotation.y = rot; S.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.t) o.material.uniforms.t.value = t; if (o.userData.pulse) o.scale.setScalar(1 + .35 * Math.sin(t * 2.4)); if (o.userData.bob) o.position.y = .9 + Math.sin(t * 1.3 + o.userData.bob) * .05; });
      if (g.userData.spin) { g.userData.spin.rotation.y = t * .6; g.userData.spin.rotation.x = t * .25; } if (g.userData.bars) g.userData.bars.forEach(b => { const h = .15 + .55 * (.5 + .5 * Math.sin(t * 2.2 + b.userData.i * .45)) * (.6 + .4 * Math.sin(t * .7 + b.userData.i * .11)); b.scale.y = h; b.position.y = h / 2; });
      R.render(S, C); }; loop(); }
  function stage(kind) { const [k, d] = INFO[kind]; return `<section class="hs-stage" data-holo="${kind}"><div class="hs-info"><small>${k}</small><b>${esc(d)}</b><span>lädt …</span></div></section>`; }
  function opsHtml() { const cur = localStorage.getItem('hs_proj') || 'onlyhair'; return `<div class="hs-tabs">${['onlyhair', 'nexora', 'hevra', 'azzyno'].map(k => `<button data-hs="${k}" class="${k === cur ? 'on' : ''}">${INFO[k][0]}</button>`).join('')}</div>${stage(cur)}`; }
  const scan = () => document.querySelectorAll('[data-holo]').forEach(h => mount(h, h.dataset.holo));
  document.addEventListener('ox-world', e => { if (e.detail === 'fin' || e.detail === 'ops') setTimeout(scan, 60); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-hs]'); if (!b) return; localStorage.setItem('hs_proj', b.dataset.hs); const box = b.closest('.hs-wrap'); box.innerHTML = opsHtml(); scan(); });
  window.HOLO = { stage, opsHtml, mount, scan };
})();
