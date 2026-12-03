/* JARVIS · BLACK INTELLIGENCE — die Bühne
   Ein dunkler Raum, ein Lichtkegel, der lebendige Kern. Ringsum die Räume.
   Der Kern zeigt echte Zustände (hört zu · denkt · spricht · Warnung · Freigabe · erledigt), die langsame Eigenbewegung ist rein dekorativ. */
(() => {
  const B = document.body, $ = (s, r = document) => r.querySelector(s);
  const mobile = matchMedia('(max-width:700px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const API = 'https://jarvis-iota-weld.vercel.app/api/';
  window.BLACK_HOLD = true;                       // Erde rechnet erst, wenn die Welt betreten wird
  B.classList.add('black');

  const hour = +new Date().toLocaleString('de-CH', { hour: 'numeric', hour12: false, timeZone: 'Europe/Zurich' });
  const greet = hour < 5 ? 'Gute Nacht' : hour < 11 ? 'Guten Morgen' : hour < 17 ? 'Guten Tag' : hour < 22 ? 'Guten Abend' : 'Gute Nacht';

  /* ---------- Räume ---------- */
  const I = {
    welt: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>',
    kommando: '<circle cx="12" cy="12" r="2.2"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="5" cy="18" r="1.6"/><circle cx="19" cy="18" r="1.6"/><path d="M6.3 7l4 3.6M17.7 7l-4 3.6M6.3 17l4-3.6M17.7 17l-4-3.6"/>',
    money: '<path d="M12 3v18M16.5 7.2c-.9-1.3-2.6-2-4.5-2-2.6 0-4.3 1.3-4.3 3.2 0 4.6 9 2.4 9 7 0 2-1.9 3.4-4.7 3.4-2.1 0-3.8-.8-4.8-2.2"/>',
    finanzen: '<path d="M4 19V9M9.5 19V5M15 19v-7M20.5 19V11"/><path d="M3 20.5h18"/>',
    onlyhair: '<circle cx="6.5" cy="17" r="2.6"/><circle cx="17.5" cy="17" r="2.6"/><path d="M8.4 15.2L19 4.5M15.6 15.2L5 4.5"/>',
    musik: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    kurdistan: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    fahrzeuge: '<path d="M4 16.5V13l2-4.5c.4-.9 1.2-1.5 2.2-1.5h7.6c1 0 1.8.6 2.2 1.5l2 4.5v3.5"/><path d="M3 16.5h18M6.5 16.5v2M17.5 16.5v2"/><circle cx="7.5" cy="13.3" r="1"/><circle cx="16.5" cy="13.3" r="1"/>',
    staedte: '<path d="M3 21V10l5-3v14M8 21V4l7 3v14M15 21v-9l6 2.5V21"/><path d="M2 21h20"/>',
    gedaechtnis: '<path d="M12 21c-4.4 0-8-3.1-8-7.5C4 8 7.6 3 12 3s8 5 8 10.5c0 4.4-3.6 7.5-8 7.5z"/><path d="M12 7v10M8.5 10.5c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>',
    briefing: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
    wetter: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 11.2 3.5 3.5 0 0 0 7 18z"/>',
    maerkte: '<path d="M3 17l5.5-5.5 4 3L21 6"/><path d="M15.5 6H21v5.5"/>',
    system: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    siri: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  };
  const ROOMS = [
    { k: 'welt', t: 'Welt', s: 'Echtzeit-Erde', go: () => world() },
    { k: 'kommando', t: 'Kommando', s: 'Agenten & Missionen', go: () => window.MC ? MC.open() : toast('Mission Control lädt …') },
    { k: 'money', t: 'Money', s: 'Chancen-Radar', go: () => window.MC && MC.open('rad') },
    { k: 'finanzen', t: 'Finanzen', s: 'Privat · CHF', go: () => window.HUB && HUB.open('finanzen') },
    { k: 'onlyhair', t: 'Onlyhair', s: '4 Filialen', go: () => window.HUB && HUB.open('onlyhair') },
    { k: 'musik', t: 'AZZYNO', s: 'Musik · APOLLO', go: () => window.MC && MC.open('agt', 'APOLLO') },
    { k: 'kurdistan', t: 'Kurdistan', s: 'Lage & Quellen', go: () => window.HUB && HUB.open('kurdistan') },
    { k: 'staedte', t: '3D-Städte', s: 'fotorealistisch', go: () => window.CITY3D && CITY3D.open({ ort: 'Bundeshaus Bern' }).catch(() => {}) },
    { k: 'fahrzeuge', t: 'Garage', s: 'Audi · BMW', go: () => window.HUB && HUB.open('fahrzeuge') },
    { k: 'gedaechtnis', t: 'Gedächtnis', s: 'Tresor', go: () => window.VAULT && VAULT.open() },
    { k: 'briefing', t: 'Briefing', s: 'Morgen & Abend', go: () => window.VAULT && VAULT.open('brief') },
    { k: 'wetter', t: 'Wetter', s: 'Bern live', go: () => world(() => $('[data-a=wx]') && $('[data-a=wx]').click()) },
    { k: 'maerkte', t: 'Märkte', s: 'SMI · live', go: () => world(() => $('[data-a=mk]') && $('[data-a=mk]').click()) },
    { k: 'siri', t: 'Siri', s: '„Hey Siri, Jarvis“', go: () => openSiri() },
    { k: 'system', t: 'System', s: 'Einstellungen · Aktivität', go: () => { const b = $('[data-a=classic]'); b && b.click(); } },
  ];

  /* ---------- Gerüst ---------- */
  const el = document.createElement('section'); el.id = 'black';
  el.innerHTML = `
    <div class="bk-room"><i class="bk-cone"></i><i class="bk-cone b2"></i><i class="bk-floor"></i><canvas id="bkDust"></canvas></div>
    <canvas id="bkCore"></canvas>
    <header class="bk-top"><div class="bk-mark"><b>JARVIS</b><span>Black Intelligence</span></div></header>
    <div class="bk-hero">
      <div class="bk-kick" id="bkKick">–</div>
      <h1 class="bk-h"><span class="bk-l1">${greet},</span><span class="bk-sel"><i class="h1"></i><em>Boss.</em><i class="h2"></i></span></h1>
      <p class="bk-sub" id="bkSub">Systeme werden geladen …</p>
    </div>
    <div class="bk-state" id="bkState"><i></i><span>Bereit</span></div>
    <div class="bk-wheel" id="bkWheel"></div>
    <div class="bk-room-name" id="bkName"><em>Welt</em><small>Echtzeit-Erde</small></div>
    <div class="bk-intro" id="bkIntro"><canvas id="bkSpark"></canvas><div class="bk-boot" id="bkBoot"></div></div>`;
  B.appendChild(el);
  // Sprachleiste und Untertitel aus dem alten HUD herauslösen – überall sichtbar, gleiche Funktionen
  const talk = $('#talk'), cap = $('#cap');
  if (talk) { talk.classList.remove('rv'); B.appendChild(talk); }
  if (cap) { cap.classList.remove('rv'); B.appendChild(cap); }
  const q = $('#q'); if (q) q.placeholder = 'Sprechen oder schreiben Sie, Boss …';
  const back = document.createElement('button'); back.id = 'bkBack'; back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span>Bühne</span>'; back.onclick = () => stage(); B.appendChild(back);

  const toast = t => window.APP && APP.toast ? APP.toast(t) : 0;
  function openSiri() { const r = document.querySelector('[data-m=con]'); if (r) return r.click(); $('[data-a=classic]') && $('[data-a=classic]').click(); setTimeout(() => { const x = document.querySelector('[data-m=con]'); x && x.click(); }, 150); }

  /* ---------- Welt ↔ Bühne ---------- */
  let entered = false;
  function world(after) {
    window.BLACK_HOLD = false; B.classList.add('inworld'); B.classList.remove('onstage'); coreRun(false);
    if (!entered) { entered = true; if (window.COSMOS) COSMOS.enter(); setTimeout(() => after && after(), 4600); }
    else { window.APP && APP.open(); after && setTimeout(after, 200); }
  }
  function stage() {
    B.classList.remove('inworld'); B.classList.add('onstage'); window.BLACK_HOLD = true; coreRun(true);
    ['#vault', '#hub', '#mc', '#city3d', '#sheet'].forEach(s => { const x = $(s); x && x.classList.remove('on', 'open'); });
  }
  window.BLACK = { world, stage, setCore: s => setMood(s) };
  // Adaptive Oberfläche: geografische Werkzeuge öffnen automatisch die Welt
  setTimeout(() => {
    if (!window.APP || !APP.tools) return;
    ['jarvis_weather', 'jarvis_world_briefing', 'jarvis_news_search', 'jarvis_cameras', 'jarvis_flights', 'jarvis_route', 'jarvis_satellites'].forEach(n => {
      const f = APP.tools[n]; if (!f || f.__bk) return;
      APP.tools[n] = Object.assign(async a => { if (!B.classList.contains('inworld')) { world(); await new Promise(r => setTimeout(r, entered ? 300 : 4700)); } return f(a); }, { __bk: 1 });
    });
  }, 0);

  /* ---------- Raum-Rad ---------- */
  const wheel = $('#bkWheel'); let rot = 0, vel = 0, target = 0, drag = null, lastFront = -1;
  const N = ROOMS.length, STEP = Math.PI * 2 / N;
  wheel.innerHTML = ROOMS.map((r, i) => `<button class="bk-ic" data-i="${i}" aria-label="${r.t}"><span class="gl"></span><svg viewBox="0 0 24 24">${I[r.k]}</svg></button>`).join('');
  const ics = [...wheel.children]; wheel.dataset.idle = 1;
  function layoutWheel() {
    const W = wheel.clientWidth, RX = Math.min(W * .44, 430), RY = mobile ? 26 : 46;
    ics.forEach((b, i) => {
      const a = i * STEP + rot, c = Math.cos(a), s = Math.sin(a);
      const depth = (c + 1) / 2;                          // 1 = vorne
      const sc = .46 + .6 * Math.pow(depth, 1.6);
      b.style.transform = `translate(-50%,-50%) translate(${(s * RX).toFixed(1)}px, ${(c * RY).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      b.style.zIndex = Math.round(depth * 100);
      b.style.opacity = (depth < .3 ? 0 : (.08 + .92 * Math.pow(depth, 1.6))).toFixed(3); b.style.pointerEvents = depth < .3 ? 'none' : '';
      b.style.filter = depth < .55 ? `blur(${((.55 - depth) * 3).toFixed(2)}px)` : 'none';
    });
    const f = ((Math.round(-rot / STEP) % N) + N) % N;
    if (f !== lastFront) { lastFront = f; ics.forEach((b, i) => b.classList.toggle('front', i === f)); $('#bkName').innerHTML = `<em>${ROOMS[f].t}</em><small>${ROOMS[f].s}</small>`; $('#bkName').classList.remove('pop'); void $('#bkName').offsetWidth; $('#bkName').classList.add('pop'); if (navigator.vibrate && drag) navigator.vibrate(4); }
  }
  function wheelLoop() {
    if (!drag) { if (Math.abs(vel) > .0004) { rot += vel; vel *= .92; target = Math.round(rot / STEP) * STEP; } else { vel = 0; rot += (target - rot) * .16; } }
    layoutWheel();
    if (drag || Math.abs(target - rot) > .0005 || Math.abs(vel) > .0004) requestAnimationFrame(wheelLoop); else wheel.dataset.idle = 1;
  }
  const kick = () => { if (wheel.dataset.idle) { delete wheel.dataset.idle; requestAnimationFrame(wheelLoop); } };
  wheel.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: rot, t: performance.now(), moved: 0, lx: e.clientX }; vel = 0; kick(); wheel.setPointerCapture(e.pointerId); });
  wheel.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx)); const W = Math.min(wheel.clientWidth * .46, 520); rot = drag.r + dx / W * 1.15; vel = (e.clientX - drag.lx) / W * 1.15; drag.lx = e.clientX; });
  wheel.addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d) return;
    if (d.moved < 6) { const b = e.target.closest('.bk-ic'); if (b) { const i = +b.dataset.i; const f = ((Math.round(-rot / STEP) % N) + N) % N; if (i === f) openRoom(i); else { let diff = ((f - i) % N + N) % N; if (diff > N / 2) diff -= N; target = Math.round(rot / STEP) * STEP + diff * STEP; kick(); } } }
    else target = Math.round((rot + vel * 8) / STEP) * STEP;
    kick();
  });
  wheel.addEventListener('wheel', e => { e.preventDefault(); target = Math.round(rot / STEP) * STEP + Math.sign(e.deltaY || e.deltaX) * -STEP; kick(); }, { passive: false });
  addEventListener('keydown', e => { if (!B.classList.contains('onstage') || document.activeElement === q) return; if (e.key === 'ArrowRight') { target -= STEP; kick(); } if (e.key === 'ArrowLeft') { target += STEP; kick(); } if (e.key === 'Enter') openRoom(lastFront); });
  function openRoom(i) { const r = ROOMS[i]; setMood('ok'); setTimeout(() => setMood(null), 700); r.go(); }
  addEventListener('resize', () => { layoutWheel(); sizeCore(); });

  /* ---------- Der Kern (Three.js) ---------- */
  const cv = $('#bkCore'); let R, scene, cam, comp, bloom, core = {}, running = false, mood = null, moodT = 0;
  const COL = { idle: [0.93, 0.84, 0.66], listening: [0.55, 0.78, 1.0], thinking: [1.0, 0.86, 0.55], speaking: [0.98, 0.93, 0.82], alert: [1.0, 0.45, 0.28], approve: [0.45, 0.62, 1.0], ok: [0.55, 0.95, 0.7] };
  function sizeCore() { if (!R) return; const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); comp && comp.setSize(w, h); cam.position.set(0, 0, 10.5); cam.setViewOffset(w, h, 0, h * (w < 900 ? .07 : .06), w, h); if (core.g) core.g.scale.setScalar(Math.min(1, (w / h) * (w < 900 ? 1.55 : 1.05)) * (w < 900 ? 1 : .92)); }
  function buildCore() {
    const T = window.THREE; if (!T) return false;
    try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    R.setPixelRatio(Math.min(devicePixelRatio, mobile ? 2 : 2)); R.setClearColor(0x000000, 0);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(36, innerWidth / innerHeight, .1, 100);
    const g = new T.Group(); scene.add(g); core.g = g;
    // Kern: Fresnel-Licht
    core.nuc = new T.Mesh(new T.SphereGeometry(1, 64, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(...COL.idle) }, t: { value: 0 }, e: { value: 1 } },
      vertexShader: 'varying vec3 n; varying vec3 v; uniform float t; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position*(1.0+0.018*sin(t*2.0+position.y*6.0)),1.0); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 c; uniform float e; void main(){ float f=1.0-max(dot(n,v),0.0); float core=pow(max(dot(n,v),0.0),3.0); vec3 col=mix(c*0.22,vec3(1.0),core*0.6)*e*0.8 + c*pow(f,2.4)*1.25; gl_FragColor=vec4(col, 0.9); }' }));
    core.nuc.scale.setScalar(.5); g.add(core.nuc);
    // Datenhülle: Partikel auf einer Kugel
    const n = mobile ? 1400 : 2600, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; pos.set([Math.cos(th) * r, y, Math.sin(th) * r], i * 3); seed[i] = Math.random(); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('s', new T.BufferAttribute(seed, 1));
    core.shell = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new T.Color(...COL.idle) }, amp: { value: .12 }, px: { value: R.getPixelRatio() } },
      vertexShader: 'attribute float s; uniform float t; uniform float amp; uniform float px; varying float a; void main(){ vec3 p=position; float w=sin(t*1.3+s*40.0+p.y*5.0)*0.5+0.5; p*=1.15+amp*w; a=0.25+0.75*w; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=(1.2+2.2*w)*px*(9.0/-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 c; varying float a; void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard; gl_FragColor=vec4(c, a*(1.0-r*2.0)*0.9); }' }));
    g.add(core.shell);
    // Metallische Ringe
    core.rings = [[1.75, .006, 1.15, .35, .17], [2.1, .004, -.5, 1.2, -.11], [2.4, .003, .25, -.6, .07], [1.45, .01, 1.57, 0, .3]].map(([r, w, x, z, sp]) => {
      const m = new T.Mesh(new T.TorusGeometry(r, w * (mobile ? 1.6 : 1), 8, 220), new T.MeshBasicMaterial({ color: 0xe9dcc0, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false }));
      m.rotation.set(x, 0, z); m.userData.sp = sp; g.add(m);
      // Markierungen auf dem Ring
      const ticks = new T.Group(); for (let k = 0; k < 3; k++) { const d = new T.Mesh(new T.SphereGeometry(.035, 12, 12), new T.MeshBasicMaterial({ color: 0xffffff })); const a = k * 2.1 + r; d.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); ticks.add(d); } m.add(ticks);
      return m;
    });
    // Umlaufende Daten-Teilchen
    const on = 90, op = new Float32Array(on * 3); core.orb = []; for (let i = 0; i < on; i++) core.orb.push({ r: 1.4 + Math.random() * 1.8, a: Math.random() * 7, s: (.15 + Math.random() * .5) * (Math.random() < .5 ? -1 : 1), y: (Math.random() - .5) * 1.6 });
    const og = new T.BufferGeometry(); og.setAttribute('position', new T.BufferAttribute(op, 3));
    core.orbP = new T.Points(og, new T.PointsMaterial({ color: 0xf3e6c8, size: mobile ? .05 : .04, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })); g.add(core.orbP);
    if (T.EffectComposer && T.UnrealBloomPass) { comp = new T.EffectComposer(R); comp.addPass(new T.RenderPass(scene, cam)); bloom = new T.UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .62, .55, .28); comp.addPass(bloom); }
    sizeCore(); return true;
  }
  const clock = { last: performance.now(), t: 0 };
  let fpsGate = 0;
  function coreLoop(now) {
    if (!running) return; requestAnimationFrame(coreLoop);
    if (document.hidden) return;
    const st = mood || B.dataset.v || 'idle', busy = st !== 'idle';
    if (!busy && mobile && (fpsGate ^= 1)) return;         // ruhig = halbe Bildrate, schont den Akku
    const dt = Math.min((now - clock.last) / 1000, .05); clock.last = now; clock.t += dt; const t = clock.t;
    const tgt = COL[st] || COL.idle, c = core.nuc.material.uniforms.c.value; c.r += (tgt[0] - c.r) * .06; c.g += (tgt[1] - c.g) * .06; c.b += (tgt[2] - c.b) * .06;
    core.shell.material.uniforms.c.value.copy(c);
    const speed = st === 'thinking' ? 3.2 : st === 'listening' ? 1.6 : st === 'speaking' ? 1.4 : st === 'alert' ? 2 : 1;
    const pulse = st === 'speaking' ? .06 * (Math.sin(t * 11) * .5 + .5) + .04 * Math.sin(t * 5.3) : st === 'listening' ? .05 * Math.sin(t * 3) : .02 * Math.sin(t * 1.2);
    core.nuc.scale.setScalar(.5 * (1 + pulse)); core.nuc.material.uniforms.t.value = t;
    core.shell.material.uniforms.t.value = t * speed; core.shell.material.uniforms.amp.value += ((st === 'listening' ? .28 : st === 'thinking' ? .2 : st === 'speaking' ? .16 : .1) - core.shell.material.uniforms.amp.value) * .08;
    if (!reduce) { core.shell.rotation.y += dt * .08 * speed; core.rings.forEach(r => { r.rotation.z += dt * r.userData.sp * speed; r.material.color.setRGB(.6 + c.r * .4, .6 + c.g * .4, .6 + c.b * .4); r.material.opacity = st === 'approve' ? .4 + .45 * (Math.sin(t * 6) * .5 + .5) : .5; }); core.g.rotation.y = Math.sin(t * .1) * .25; core.g.rotation.x = Math.sin(t * .07) * .08; }
    const p = core.orbP.geometry.attributes.position; core.orb.forEach((o, i) => { o.a += dt * o.s * speed; p.setXYZ(i, Math.cos(o.a) * o.r, o.y + Math.sin(o.a * 2) * .12, Math.sin(o.a) * o.r); }); p.needsUpdate = true;
    if (bloom) bloom.strength = .62 + (st === 'ok' ? .6 : st === 'alert' ? .4 : st === 'speaking' ? .15 : 0);
    comp ? comp.render() : R.render(scene, cam);
  }
  function coreRun(on) { if (on && !R && !buildCore()) { B.classList.add('nocore'); return; } running = !!on && !!R; if (running) { clock.last = performance.now(); requestAnimationFrame(coreLoop); } }
  function setMood(s) { mood = s; clearTimeout(moodT); if (s === 'ok' || s === 'alert') moodT = setTimeout(() => (mood = null), 2200); const lab = { listening: 'Hört zu', thinking: 'Analysiert', speaking: 'Spricht', alert: 'Warnung', approve: 'Freigabe nötig', ok: 'Erledigt' }; const S = $('#bkState'); S.dataset.s = s || B.dataset.v || 'idle'; S.querySelector('span').textContent = lab[s || B.dataset.v] || 'Bereit'; }
  new MutationObserver(() => { if (!mood) setMood(null); }).observe(B, { attributes: true, attributeFilter: ['data-v'] });

  /* ---------- Staub im Lichtkegel (dekorativ) ---------- */
  const dc = $('#bkDust'), dx = dc.getContext('2d'); let dust = [];
  function dustInit() { const w = dc.width = innerWidth * Math.min(devicePixelRatio, 2), h = dc.height = innerHeight * Math.min(devicePixelRatio, 2); dust = Array.from({ length: mobile ? 50 : 90 }, () => ({ x: w / 2 + (Math.random() - .5) * w * .5, y: Math.random() * h, r: Math.random() * 1.4 + .3, v: Math.random() * .15 + .03, o: Math.random() })); }
  function dustLoop() { if (B.classList.contains('onstage') && !document.hidden && !reduce) { const w = dc.width, h = dc.height; dx.clearRect(0, 0, w, h); dust.forEach(p => { p.y -= p.v; p.x += Math.sin(p.y * .01 + p.o * 6) * .08; if (p.y < 0) p.y = h; const inCone = 1 - Math.min(1, Math.abs(p.x - w / 2) / (w * (.08 + .3 * p.y / h))); if (inCone > 0) { dx.fillStyle = `rgba(255,240,215,${(inCone * .55 * (0.4 + 0.6 * Math.sin(p.o * 9 + p.y * .02) ** 2)).toFixed(3)})`; dx.beginPath(); dx.arc(p.x, p.y, p.r, 0, 7); dx.fill(); } }); } setTimeout(() => requestAnimationFrame(dustLoop), 33); }
  dustInit(); addEventListener('resize', dustInit); dustLoop();

  /* ---------- Echte Lagezeile ---------- */
  function clockLine() { const d = new Date(); $('#bkKick').textContent = d.toLocaleDateString('de-CH', { weekday: 'long', timeZone: 'Europe/Zurich' }).toUpperCase() + ' · ' + d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }) + (wx ? ' · BERN ' + wx : ''); }
  let wx = '';
  async function status() {
    const parts = [];
    try { const w = await (await fetch(API + 'weather?lat=46.948&lon=7.4474')).json(); const j = w.jetzt || w.current || {}; if (j.temp != null) { wx = Math.round(j.temp) + '°'; parts.push(`Bern ${Math.round(j.temp)}°${j.wetter ? ', ' + j.wetter : ''}`); } } catch (e) {}
    if (window.VAULT && VAULT.tok) {
      try { const d = await VAULT.call('mc'); const act = d.missions.filter(m => m.status === 'aktiv').length; parts.push(d.notaus ? 'NOT-AUS aktiv' : `${act} Mission${act === 1 ? '' : 'en'} aktiv`); const neu = d.opps.filter(o => o.status === 'neu').length; if (neu) parts.push(`${neu} neue Chance${neu === 1 ? '' : 'n'} im Radar`); if (d.runs.some(r => r.wichtig && Date.now() - new Date(r.start) < 864e5)) { parts.push('wichtige Meldung'); setMood('alert'); } }
      catch (e) {}
    } else parts.push('Privates nach Face ID');
    $('#bkSub').textContent = parts.join(' · ') || 'Bereit.'; clockLine();
  }
  setInterval(clockLine, 30000);

  /* ---------- Startsequenz ---------- */
  const last = +localStorage.getItem('jv-bk-seen') || 0, short = Date.now() - last < 6 * 3600e3;
  try { localStorage.setItem('jv-bk-seen', Date.now()); } catch (e) {}
  const intro = $('#bkIntro');
  function finish() { intro.classList.add('gone'); B.classList.add('onstage', 'bk-ready'); setTimeout(() => intro.remove(), 1200); }
  B.classList.add('onstage'); coreRun(true); layoutWheel(); status(); clockLine();
  if (short || reduce) { B.classList.add('bk-short'); finish(); }
  else {
    // Lichtpartikel sammeln sich zum Kern; echte Initialisierung wird mitgeschrieben
    const sc = $('#bkSpark'), sx = sc.getContext('2d'), w = sc.width = innerWidth * 2, h = sc.height = innerHeight * 2; const cx0 = w / 2, cy0 = h * .45;
    const P = Array.from({ length: mobile ? 220 : 420 }, () => { const a = Math.random() * 7, d = Math.max(w, h) * (.35 + Math.random() * .6); return { x: cx0 + Math.cos(a) * d, y: cy0 + Math.sin(a) * d, sp: .012 + Math.random() * .02, r: Math.random() * 1.6 + .4 }; });
    const t0 = performance.now(); let done = false;
    (function spark(now) { const k = (now - t0) / 1000; sx.fillStyle = 'rgba(0,0,0,.22)'; sx.fillRect(0, 0, w, h); P.forEach(p => { p.x += (cx0 - p.x) * p.sp * (1 + k); p.y += (cy0 - p.y) * p.sp * (1 + k); sx.fillStyle = `rgba(255,236,200,${Math.min(1, .3 + k * .4)})`; sx.beginPath(); sx.arc(p.x, p.y, p.r * 2, 0, 7); sx.fill(); }); if (k < 1.9 && !done) requestAnimationFrame(spark); else if (!done) { done = true; intro.classList.add('flash'); setTimeout(finish, 380); } })(t0);
    const boot = $('#bkBoot'); const lines = ['Kern · bereit', 'Gedächtnis · ' + (window.VAULT && VAULT.tok ? 'verbunden' : 'gesperrt bis Face ID'), 'Gehirn · Gemini', 'Datenquellen · Wetter · Nachrichten · Märkte · Erdbeben', 'Agenten · ' + (window.MC ? '11 registriert' : 'nicht geladen')];
    lines.forEach((l, i) => setTimeout(() => { const d = document.createElement('div'); d.textContent = l; boot.appendChild(d); }, 180 + i * 260));
    intro.onclick = () => { done = true; finish(); };
  }

  // Erste Berührung: Audio freischalten und begrüssen (iOS verlangt eine Geste)
  let greeted = false;
  const firstTouch = () => {
    if (greeted) return; greeted = true; removeEventListener('pointerdown', firstTouch, true);
    if (!window.VOICE) return; VOICE.unlock();
    if (sessionStorage.getItem('jv-greet')) return; sessionStorage.setItem('jv-greet', 1);
    setTimeout(() => VOICE.say(`${greet}, Boss. Black Intelligence ist einsatzbereit. Was kann ich heute für Sie tun?`), 250);
  };
  addEventListener('pointerdown', firstTouch, true);

  // Face-ID-Knopf in die Kopfzeile
  const vb = $('#vaultBtn'); if (vb) $('.bk-top').appendChild(vb);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) status(); });
  setTimeout(status, 3500);
})();
