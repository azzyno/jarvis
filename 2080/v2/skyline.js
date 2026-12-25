/* JARVIS · BLACK INTELLIGENCE — SKYLINE
   Startseite = echte, fotorealistische 3D-Welt (Google-3D über Cesium). Anflug aus dem All auf Bern,
   danach kreist die Kamera ununterbrochen über der Stadt. Tag & Nacht nach echtem Sonnenstand,
   echte Flugzeuge (ADS-B) fliegen live durchs Bild. Die Bereiche schweben als Glas-Tafeln über der Stadt;
   antippen = Kamerafahrt dorthin, dann öffnet sich der Bereich.
   Fällt 3D aus (kein WebGL / kein Token), startet automatisch die realistische Erde. */
(() => {
  const B = document.body, $ = (s, r = document) => r.querySelector(s);
  const mobile = matchMedia('(max-width:700px)').matches || /iPhone|iPad|Android/.test(navigator.userAgent);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const API = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href);
  window.BLACK_HOLD = true;
  B.classList.add('black', 'sky');

  const hour = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Zurich' }).formatToParts(new Date()).find(p => p.type === 'hour').value;   // de-CH liefert teils „08 Uhr“ → NaN → fälschlich „Gute Nacht“
  const greet = hour < 5 ? 'Noch wach' : hour < 11 ? 'Guten Morgen' : hour < 17 ? 'Guten Tag' : hour < 22 ? 'Guten Abend' : 'Gute Nacht';
  const HOME = { lon: 7.44410, lat: 46.94660, name: 'Bern' };        // Bundesplatz

  const I = {
    welt: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>',
    kommando: '<circle cx="12" cy="12" r="2.2"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="5" cy="18" r="1.6"/><circle cx="19" cy="18" r="1.6"/><path d="M6.3 7l4 3.6M17.7 7l-4 3.6M6.3 17l4-3.6M17.7 17l-4-3.6"/>',
    money: '<path d="M12 3v18M16.5 7.2c-.9-1.3-2.6-2-4.5-2-2.6 0-4.3 1.3-4.3 3.2 0 4.6 9 2.4 9 7 0 2-1.9 3.4-4.7 3.4-2.1 0-3.8-.8-4.8-2.2"/>',
    finanzen: '<path d="M4 19V9M9.5 19V5M15 19v-7M20.5 19V11"/><path d="M3 20.5h18"/>',
    onlyhair: '<circle cx="6.5" cy="17" r="2.6"/><circle cx="17.5" cy="17" r="2.6"/><path d="M8.4 15.2L19 4.5M15.6 15.2L5 4.5"/>',
    musik: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    kurdistan: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    fahrzeuge: '<path d="M4 16.5V13l2-4.5c.4-.9 1.2-1.5 2.2-1.5h7.6c1 0 1.8.6 2.2 1.5l2 4.5v3.5"/><path d="M3 16.5h18M6.5 16.5v2M17.5 16.5v2"/>',
    gedaechtnis: '<path d="M12 21c-4.4 0-8-3.1-8-7.5C4 8 7.6 3 12 3s8 5 8 10.5c0 4.4-3.6 7.5-8 7.5z"/><path d="M12 7v10M8.5 10.5c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>',
    briefing: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
    wetter: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 11.2 3.5 3.5 0 0 0 7 18z"/>',
    maerkte: '<path d="M3 17l5.5-5.5 4 3L21 6"/><path d="M15.5 6H21v5.5"/>',
    fliegen: '<path d="M10.5 3.5c.8-.8 2.2-.8 3 0v6l7 4v2l-7-2v4l2 1.5V21l-3.5-1L8.5 21v-2l2-1.5v-4l-7 2v-2l7-4z"/>',
    system: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  };
  const ROOMS = [
    { k: 'kommando', t: 'Kommando', s: 'Agenten & Missionen', go: () => window.MC && MC.open() },
    { k: 'money', t: 'Money', s: 'Chancen-Radar', go: () => window.MC && MC.open('rad') },
    { k: 'finanzen', t: 'Finanzen', s: 'Privat · CHF', go: () => window.HUB && HUB.open('finanzen') },
    { k: 'onlyhair', t: 'Onlyhair', s: '4 Filialen', go: () => window.HUB && HUB.open('onlyhair') },
    { k: 'wetter', t: 'Wetter', s: 'Bern live', go: () => world(() => $('[data-a=wx]') && $('[data-a=wx]').click()) },
    { k: 'musik', t: 'AZZYNO', s: 'Musik · APOLLO', go: () => window.MC && MC.open('agt', 'APOLLO') },
    { k: 'kurdistan', t: 'Kurdistan', s: 'Flug nach Erbil', fly: { lon: 44.0092, lat: 36.1912, name: 'Zitadelle von Erbil' }, go: () => window.HUB && HUB.open('kurdistan') },
    { k: 'maerkte', t: 'Märkte', s: 'SMI · Kursdaten', go: () => world(() => $('[data-a=mk]') && $('[data-a=mk]').click()) },
    { k: 'gedaechtnis', t: 'Gedächtnis', s: 'Privater Tresor', go: () => window.VAULT && VAULT.open() },
    { k: 'welt', t: 'Welt', s: 'Erde · Weltlage · Flüge', go: () => world() },
    { k: 'briefing', t: 'Briefing', s: 'Morgen & Abend', go: () => window.VAULT && VAULT.open('brief') },
    { k: 'fahrzeuge', t: 'Garage', s: 'Audi S3 · BMW M235i', go: () => window.HUB && HUB.open('fahrzeuge') },
    { k: 'fliegen', t: 'Fliegen', s: 'Jeder Ort in 3D', go: () => window.CITY3D && CITY3D.open({ ort: 'Zytglogge Bern' }).catch(() => {}) },
    { k: 'system', t: 'System', s: 'Siri · Einstellungen', go: () => { const b = $('[data-a=classic]'); b && b.click(); } },
  ];

  /* ---------- Oberfläche ---------- */
  const bg = document.createElement('div'); bg.id = 'skBg'; document.body.appendChild(bg);
  const aerial = () => { if (window.AERIAL && !AERIAL.map) AERIAL.start(bg); };
  const ui = document.createElement('section'); ui.id = 'skyUI';
  ui.innerHTML = `
    <header class="sk-top"><div class="sk-mark"><b>AETHRON</b><span>Autonomous Intelligence</span></div><div class="sk-live" id="skLive"><i></i><span>3D WELT</span></div></header>
    <div class="sk-hero" id="skHero"><div class="sk-kick" id="skKick">–</div><h1><span>${greet},</span> <em>Boss.</em></h1><p id="skSub">Anflug auf Bern …</p></div>
    <div class="sk-panels" id="skPanels"></div>
    <div class="sk-room" id="skRoom"><button id="skHome" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><small id="skRk">–</small><b id="skRt">–</b></div></div>
    <div class="sk-intro" id="skIntro"><div class="sk-word">${'AETHRON'.split('').map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</div><div class="sk-load"><i id="skBar"></i></div><div class="sk-step" id="skStep">Verbinde mit der 3D-Welt …</div></div>`;
  B.appendChild(ui);
  const talk = $('#talk'), cap = $('#cap');
  if (talk) { talk.classList.remove('rv'); B.appendChild(talk); }
  if (cap) { cap.classList.remove('rv'); B.appendChild(cap); }
  const q = $('#q'); if (q) q.placeholder = 'Sprechen oder schreiben Sie, Boss …';
  const vb = $('#vaultBtn'); if (vb) $('.sk-top').appendChild(vb);
  /* Alles wegräumen: freie Sicht und freie Steuerung der 3D-Welt (ziehen, zoomen, drehen) */
  const freeBtn = document.createElement('button'); freeBtn.className = 'sk-freebtn'; freeBtn.type = 'button'; freeBtn.setAttribute('aria-label', 'Oberfläche wegräumen');
  freeBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  $('.sk-top').insertBefore(freeBtn, $('#skLive').nextSibling);
  function setFree(on) {
    B.classList.toggle('sk-free', on); freeBtn.classList.toggle('on', on);
    freeBtn.innerHTML = on ? '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    if (window.AENAV && AENAV.hide && !setFree.inner) { setFree.inner = 1; AENAV.hide(on, true); setFree.inner = 0; }
    if (on) { stopOrbit(); clearTimeout(idleT); mode = 'free'; window.APP && APP.toast && APP.toast('Freie Sicht – ziehen, zoomen, mit zwei Fingern drehen. Alles zurück: Griff am linken Rand.'); }
    else if (ok3d) { mode = 'home'; home(); }
  }
  freeBtn.addEventListener('click', e => { e.stopPropagation(); setFree(!B.classList.contains('sk-free')); });
  const back = document.createElement('button'); back.id = 'bkBack'; back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span>Bern 3D</span>'; back.onclick = () => stage(); B.appendChild(back);
  const step = (t, p) => { $('#skStep').textContent = t; if (p != null) $('#skBar').style.transform = `scaleX(${p})`; };

  /* ---------- Welt (Erde/Karte) ↔ Skyline ---------- */
  let entered = false, C = null, V = null, ok3d = false;
  function world(after) {
    if (ok3d) { stopOrbit(); V.useDefaultRenderLoop = false; $('#city3d').classList.remove('on'); }
    window.BLACK_HOLD = false; B.classList.add('inworld'); B.classList.remove('onstage'); window.AERIAL && AERIAL.pause(true);
    if (!entered) { entered = true; if(window.COSMOS&&!mobile){COSMOS.enter();after&&setTimeout(after,4600);}else{window.APP?.open();after&&setTimeout(after,200);} }
    else { window.APP && APP.open(); after && setTimeout(after, 250); }
  }
  function stage() {
    window.AERIAL && AERIAL.pause(false);
    if (!ok3d) { if(mobile||window.AERIAL?.map){B.classList.remove('inworld','sky-off','open','cosmos');B.classList.add('onstage','sky','sk-ready',mobile?'mobile-fast':'sk-loading');window.BLACK_HOLD=true;}return; }
    B.classList.remove('inworld'); B.classList.add('onstage'); window.BLACK_HOLD = true;
    $('#city3d').classList.add('on'); V.useDefaultRenderLoop = true; home();
  }
  setTimeout(() => {        // adaptive Oberfläche: geografische Werkzeuge öffnen die Erde
    if (!window.APP || !APP.tools) return;
    ['jarvis_weather', 'jarvis_world_briefing', 'jarvis_news_search', 'jarvis_cameras', 'jarvis_flights', 'jarvis_route', 'jarvis_satellites'].forEach(n => {
      const f = APP.tools[n]; if (!f || f.__bk) return;
      APP.tools[n] = Object.assign(async a => { if (!B.classList.contains('inworld')) { world(); await new Promise(r => setTimeout(r, entered ? 300 : 4700)); } return f(a); }, { __bk: 1 });
    });
  }, 0);

  /* ---------- Kamera ---------- */
  let center = null, homeCenter = null, ground = 540, orbitOn = false, heading = 0.6, idleT = 0, mode = 'intro', room = null;
  const RANGE = mobile ? 980 : 1150, PITCH = -21;   // nah genug, dass man Trams, Autos und Lichter sieht
  function startOrbit() { if (!ok3d || reduce) return; orbitOn = true; }
  function stopOrbit() { orbitOn = false; try { V && V.camera.lookAtTransform(C.Matrix4.IDENTITY); } catch (e) {} }
  function orbitFrame(dt) {
    if (!orbitOn) return;
    heading += dt * (mobile ? .045 : .035);
    V.camera.lookAt(center, new C.HeadingPitchRange(heading, C.Math.toRadians(PITCH + Math.sin(heading * .7) * 3), RANGE + Math.sin(heading * .5) * 160));
  }
  function home() {
    mode = 'home'; room = null; center = homeCenter; B.classList.remove('sk-inroom');
    CITY3D.setHome(true); CITY3D.setHere(HOME.lon, HOME.lat, ground); stopOrbit();
    V.camera.flyToBoundingSphere(new C.BoundingSphere(center, 120), { offset: new C.HeadingPitchRange(heading, C.Math.toRadians(PITCH), RANGE), duration: 2.4, complete: () => { if (mode === 'home') startOrbit(); } });
    CITY3D.live();
  }
  window.SKY = { get active() { return ok3d && !B.classList.contains('inworld'); }, home, world, stage, room: k => { const i = ROOMS.findIndex(r => r.k === k); if (i < 0) return; if (ok3d && panels.length) openRoom(i); else ROOMS[i].go(); }, free: on => setFree(on), get ok3d() { return ok3d; }, pause: () => {stopOrbit();clearTimeout(idleT);} };
  window.BLACK = { world, stage };
  const userTouch = () => { if (mode !== 'home') return; stopOrbit(); clearTimeout(idleT); idleT = setTimeout(() => mode === 'home' && startOrbitFromHere(), 9000); };
  function startOrbitFromHere() { try { const c = V.camera; heading = c.heading; } catch (e) {} home(); }

  /* ---------- Schwebende Bereiche ---------- */
  const pane = $('#skPanels'); let panels = [];
  pane.addEventListener('click', e => { const b = e.target.closest('.sk-p'); if (!b) return; const i = +b.dataset.i; if (ok3d && panels.length) openRoom(i); else ROOMS[i]?.go(); });
  /* Raster-Ansicht der Räume: sofort bedienbar, solange (oder falls) die 3D-Welt nicht da ist */
  function gridPanels() {
    if (panels.length) return;
    pane.innerHTML = ROOMS.map((r, i) => `<button class="sk-p" data-i="${i}"><span class="ic"><svg viewBox="0 0 24 24">${I[r.k]}</svg></span><span class="tx"><b>${r.t}</b><small data-s="${r.k}">${r.s}</small></span></button>`).join('');
  }
  function buildPanels() {
    const enu = C.Transforms.eastNorthUpToFixedFrame(homeCenter), N = ROOMS.length;
    pane.innerHTML = ROOMS.map((r, i) => `<button class="sk-p" data-i="${i}"><i class="ln"></i><span class="ic"><svg viewBox="0 0 24 24">${I[r.k]}</svg></span><span class="tx"><b>${r.t}</b><small data-s="${r.k}">${r.s}</small></span></button>`).join('');
    panels = ROOMS.map((r, i) => {
      const a = i / N * Math.PI * 2, R = (mobile ? 620 : 700) + (i % 2) * 180, up = 220 + (i % 3) * 80;
      const base = C.Matrix4.multiplyByPoint(enu, new C.Cartesian3(Math.cos(a) * R, Math.sin(a) * R, 0), new C.Cartesian3());
      return { r, el: pane.children[i], a, R, up, base, enu, ph: i * 1.7, pos: new C.Cartesian3() };
    });
  }
  const s2w = (p, out) => (C.SceneTransforms.worldToWindowCoordinates || C.SceneTransforms.wgs84ToWindowCoordinates)(V.scene, p, out);
  const wa = {}, tv = {};
  function panelFrame(t) {
    if (!panels.length || B.classList.contains('sk-dock')) return;
    const cam = V.camera, cp = cam.positionWC, dir = cam.directionWC, H = innerHeight, far = mode === 'room' && room && room.r.fly;
    const MAXV = window.GFX ? GFX.p.panels : (mobile ? 6 : 8); const heroB = (panelFrame.hb && t - panelFrame.ht < 1) ? panelFrame.hb : (panelFrame.ht = t, panelFrame.hb = ($('#skHero').getBoundingClientRect().bottom || 0) + 6);
    panels.forEach(P => { P.dd = C.Cartesian3.distance(P.base, cp); });
    const near = new Set(panels.filter(P => C.Cartesian3.dot(C.Cartesian3.subtract(P.base, cp, tv.e || (tv.e = new C.Cartesian3())), dir) > 0).sort((a, b) => a.dd - b.dd).slice(0, MAXV));
    panels.forEach(P => {
      if (mode !== 'room' && !near.has(P)) { P.el.style.opacity = 0; P.el.style.pointerEvents = 'none'; return; }
      if (far || (mode === 'room' && room !== P)) { P.el.style.opacity = 0; P.el.style.pointerEvents = 'none'; return; }
      C.Matrix4.multiplyByPoint(P.enu, new C.Cartesian3(Math.cos(P.a) * P.R, Math.sin(P.a) * P.R, P.up + Math.sin(t * .8 + P.ph) * 10), P.pos);
      const d = C.Cartesian3.subtract(P.pos, cp, tv.d || (tv.d = new C.Cartesian3())), dist = C.Cartesian3.magnitude(d);
      const front = C.Cartesian3.dot(d, dir) > 0;
      const sp = front && s2w(P.pos, wa.a || (wa.a = new C.Cartesian2()));
      const sx = sp && sp.x, sy = sp && sp.y;
      const sg = front && s2w(P.base, wa.b || (wa.b = new C.Cartesian2()));
      if (!sp) { P.el.style.opacity = 0; P.el.style.pointerEvents = 'none'; return; }
      const sc = Math.max(.6, Math.min(1.05, (mobile ? 1500 : 1300) / dist));
      const fade = Math.max(0, Math.min(1, (4800 - dist) / 1400));
      P.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%) scale(${sc.toFixed(3)})`;
      const hide = mode !== 'room' && sy - 70 * sc < heroB; const op = hide ? 0 : fade; P.el.style.opacity = op.toFixed(3); P.el.style.pointerEvents = op > .3 ? 'auto' : 'none';
      P.el.style.zIndex = Math.round(10000 - dist);
      if (sg) P.el.style.setProperty('--ln', Math.max(0, Math.min(H, (sg.y - sy) / sc)).toFixed(0) + 'px');
    });
  }
  async function openRoom(i) {
    const r = ROOMS[i], P = panels[i]; if (!P || mode === 'intro') return;
    stopOrbit(); clearTimeout(idleT); mode = 'room'; room = P; B.classList.add('sk-inroom');
    $('#skRk').textContent = r.s; $('#skRt').textContent = r.t;
    if (r.fly) {                    // echte Reise, z. B. nach Erbil
      $('#skRk').textContent = 'Anflug · ' + r.fly.name;
      const h = await elev(r.fly.lat, r.fly.lon);
      CITY3D.setHere(r.fly.lon, r.fly.lat, h);
      const c = C.Cartesian3.fromDegrees(r.fly.lon, r.fly.lat, h + 30);
      await new Promise(res => V.camera.flyToBoundingSphere(new C.BoundingSphere(c, 150), { offset: new C.HeadingPitchRange(.4, C.Math.toRadians(-28), 1300), duration: 7, maximumHeight: 900000, complete: res, cancel: res }));
      if (mode !== 'room') return;
      CITY3D.live(); center = c; startOrbit();
    } else {
      const hd = Math.atan2(Math.cos(P.a), Math.sin(P.a)) + Math.PI;
      await new Promise(res => V.camera.flyToBoundingSphere(new C.BoundingSphere(P.pos, 40), { offset: new C.HeadingPitchRange(hd, C.Math.toRadians(-12), 420), duration: 1.6, complete: res, cancel: res }));
      if (mode !== 'room') return;
    }
    r.go(); watchClose();
  }
  function watchClose() {
    clearInterval(watchClose.t);
    setTimeout(() => { watchClose.t = setInterval(() => {
      const open = ['#hub.on', '#vault.on', '#mc.on', '#sheet.on', '#city3d.on:not(.home)'].some(s => $(s)) || B.classList.contains('inworld');
      if (!open && mode === 'room') { clearInterval(watchClose.t); home(); }
    }, 400); }, 1200);
  }
  $('#skHome').onclick = () => { ['#hub', '#vault', '#mc'].forEach(s => { const x = $(s); x && x.classList.remove('on'); }); clearInterval(watchClose.t); home(); };

  /* ---------- Echte Flugzeuge (ADS-B) ---------- */
  const planes = new Map();let flightStand=0;const flightCredit=document.createElement('a');flightCredit.id='skFlightCredit';flightCredit.target='_blank';flightCredit.rel='noopener noreferrer';flightCredit.style.cssText='position:fixed;left:14px;bottom:150px;z-index:51;color:#e5d3ae;background:#10151cb8;padding:4px 8px;border-radius:6px;font:11px sans-serif';flightCredit.hidden=true;document.body.appendChild(flightCredit);
  async function flights() {
    try {
      const r=await fetch(API+`flights?lat=${HOME.lat.toFixed(2)}&lon=${HOME.lon.toFixed(2)}&nm=${mobile?35:50}`,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Flugquelle');const d=await r.json();flightStand=Date.parse(d.stand)||Date.now();flightCredit.href=d.quellenlink==='https://adsb.fi/'?d.quellenlink:'https://adsb.lol/';flightCredit.textContent=(d.quelle||'ADS-B')+' · Positionen zwischen Abrufen geschätzt';flightCredit.hidden=false;
      const now = Date.now(), seen = new Set();
      (d.ac || []).filter(a => !a.g && a.al != null && a.gs).slice(0, window.GFX ? GFX.p.planes : (mobile ? 25 : 45)).forEach(a => {
        seen.add(a.h); let p = planes.get(a.h);
        const st = { la: a.la, lo: a.lo, alt: a.al * .3048, v: a.gs * .5144, tr: a.tr * Math.PI / 180, vr: (a.vr || 0) * .00508, t0: now };
        if (!p) {
          p = { st, trail: [] };
          p.e = V.entities.add({ position: new C.CallbackProperty(() => planePos(p), false),
            point: { pixelSize: mobile ? 5 : 6, color: C.Color.fromCssColorString('#ffe9bf'), outlineColor: C.Color.fromCssColorString('#ffcf7a').withAlpha(.35), outlineWidth: 6, disableDepthTestDistance: Number.POSITIVE_INFINITY },
            label: { text: (a.c || a.r || a.h).trim(), font: '500 11px Inter, sans-serif', fillColor: C.Color.fromCssColorString('#f3ead6'), outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(10, -10), horizontalOrigin: C.HorizontalOrigin.LEFT, scale: .9, disableDepthTestDistance: Number.POSITIVE_INFINITY, distanceDisplayCondition: new C.DistanceDisplayCondition(0, 60000) },
            polyline: { positions: new C.CallbackProperty(() => p.trail, false), width: 1.4, material: new C.PolylineGlowMaterialProperty({ glowPower: .25, color: C.Color.fromCssColorString('#ffd994').withAlpha(.55) }) } });
          planes.set(a.h, p);
        } else p.st = st;
      });
      [...planes.keys()].forEach(h => { if (!seen.has(h)) { V.entities.remove(planes.get(h).e); planes.delete(h); } });
      clock();
    } catch (e) {for(const p of planes.values())V?.entities.remove(p.e);planes.clear();flightStand=0;flightCredit.hidden=true;clock();}
  }
  function planePos(p) {
    const s = p.st, dt = Math.min(60, (Date.now() - s.t0) / 1000), dist = s.v * dt, R = 6371000;
    const la = s.la + (Math.cos(s.tr) * dist / R) * 180 / Math.PI, lo = s.lo + (Math.sin(s.tr) * dist / (R * Math.cos(s.la * Math.PI / 180))) * 180 / Math.PI;
    const pos = C.Cartesian3.fromDegrees(lo, la, Math.max(200, s.alt + s.vr * dt));
    const last = p.trail[p.trail.length - 1];
    if (!last || C.Cartesian3.distance(last, pos) > 120) { p.trail.push(pos); if (p.trail.length > 40) p.trail.shift(); }
    return pos;
  }

  /* ---------- Bildschleife ---------- */
  let lastT = performance.now(); const T0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ok3d || document.hidden || B.classList.contains('inworld') || document.querySelector('#hub.on,#vault.on,#mc.on,#sheet.on')) { lastT = now; return; }
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    try { orbitFrame(dt); panelFrame((now - T0) / 1000); } catch (e) {}
    V.scene.requestRender();
  }

  /* ---------- Echte Daten auf den Tafeln ---------- */
  async function data() {
    const put = (k, t) => { const e = pane.querySelector(`[data-s=${k}]`); if (e && t) e.textContent = t; };
    try { const w = await (await fetch(API + 'weather?lat=46.948&lon=7.4474')).json(); const j = w.jetzt || w.current || {}; if (j.temp != null) { put('wetter', `${Math.round(j.temp)}°${j.wetter ? ' · ' + j.wetter : ''}`); $('#skKick').dataset.wx = Math.round(j.temp) + '°'; } } catch (e) {}
    try { const m = await (await fetch(API + 'quotes')).json(); const smi = (m.kurse || []).find(x => /SMI/i.test(x.n || x.name || '')); if (smi && smi.pct != null) put('maerkte', `SMI ${smi.pct > 0 ? '+' : ''}${(+smi.pct).toFixed(2)} %`); } catch (e) {}
    if (window.VAULT && VAULT.tok) try { const d = await VAULT.call('mc'); const a = d.missions.filter(x => x.status === 'aktiv').length; put('kommando', d.notaus ? 'NOT-AUS aktiv' : `${a} Mission${a === 1 ? '' : 'en'} aktiv`); const n = d.opps.filter(o => o.status === 'neu').length; put('money', n ? `${n} neue Chance${n === 1 ? '' : 'n'}` : 'Radar ruhig'); } catch (e) {}
    clock();
  }
  function clock() {
    const d = new Date(), wx = $('#skKick').dataset.wx;
    const alt = window.SUNALT ? SUNALT(HOME.lat, HOME.lon) : 20, n = window.NIGHTNESS ? NIGHTNESS(alt) : 0;
    const licht = n < .15 ? 'Tag' : n < 1 ? (alt > 0 ? (hour < 12 ? 'Morgenlicht' : 'Abendlicht') : 'Dämmerung') : n < 1.6 ? 'Blaue Stunde' : 'Nacht';
    $('#skKick').textContent = `${d.toLocaleDateString('de-CH', { weekday: 'long', timeZone: 'Europe/Zurich' }).toUpperCase()} · ${d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' })}${wx ? ' · BERN ' + wx : ''}`;
    $('#skLive span').textContent = `${mobile&&!ok3d?'MOBIL':!ok3d&&B.classList.contains('sk-loading')?'3D lädt …':window.CITY3D?.source || '3D'} · ${licht}${window.CITY3D?.wx ? ' · ' + CITY3D.wx.label : ''}${planes.size && Date.now()-flightStand<90000 ? ` · ${planes.size} Flugpositionen` : ''}${window.ORBITS && ORBITS.count ? ` · ${ORBITS.count} Satelliten (berechnet)` : ''}${window.TRAFFIC && TRAFFIC.status ? (TRAFFIC.status==='aktiv' ? ' · Verkehr simuliert' : TRAFFIC.status==='lädt' ? ' · Verkehr lädt' : ' · Verkehr: keine OSM-Daten') : ''}`;
  }
  setInterval(clock, 20000);
  async function elev(lat, lon) { try { const d = await (await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`)).json(); return (d.elevation && d.elevation[0]) || 0; } catch (e) { return 0; } }

  /* Persönliche Begrüssung nach der Landung – nur Text + (falls die Stimme schon freigegeben ist) gesprochen */
  function hello() {
    const alt = window.SUNALT ? SUNALT(HOME.lat, HOME.lon) : 20;
    const line = `${greet}, Boss. Bern liegt unter uns${alt < -6 ? ', die Stadt ist bereits beleuchtet' : alt < 6 ? ', die Sonne steht tief' : ''}.`;
    $('#skSub').textContent = line + ' · ' + (CITY3D.source || 'Kartenansicht');
    try { if (window.VOICE && VOICE.unlocked && VOICE.say) VOICE.say(line); } catch (e) {}
  }
  /* ---------- Start ---------- */
  async function start() {
    B.classList.add('onstage'); clock();
    const qs=new URLSearchParams(location.search);
    if(mobile && qs.get('full3d')!=='1' && (qs.get('lite')==='1' || location.hostname!=='azzyno.github.io')){
      B.classList.add('mobile-fast','sk-ready','sk-calm');aerial();B.classList.remove('cosmos');$('#skIntro').classList.add('gone');$('#skSub').textContent='System bereit · 3D-Welt auf Abruf';
      $('#skLive span').textContent='MOBIL · PERFORMANCE';
      const hero=$('#skHero');const fit=()=>pane.style.setProperty('--jv-grid-top',Math.ceil(hero.getBoundingClientRect().bottom+12)+'px');fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(hero);window.addEventListener('resize',fit);pane.innerHTML=ROOMS.map((r,i)=>`<button class="sk-p" data-i="${i}"><span class="ic"><svg viewBox="0 0 24 24">${I[r.k]}</svg></span><span class="tx"><b>${r.t}</b><small data-s="${r.k}">${r.s}</small></span></button>`).join('');
      pane.addEventListener('click',e=>{const b=e.target.closest('.sk-p');if(b)ROOMS[+b.dataset.i]?.go();});data();setInterval(()=>{if(!document.hidden)data()},120000);return;
    }
    step('Verbinde mit der 3D-Welt …', .15);
    /* Keine blockierende Startanimation: nach 1.4 s sind Sprache und Räume bedienbar, 3D lädt im Hintergrund weiter */
    const softT = setTimeout(() => { if (ok3d) return; gridPanels(); aerial(); B.classList.add('sk-ready', 'sk-loading'); $('#skIntro').classList.add('gone'); $('#skSub').textContent = 'System bereit · 3D-Welt lädt im Hintergrund …'; clock(); data(); }, 1400);
    try {
      if (!window.CITY3D) throw new Error('3D-Modul fehlt');
      const t = setTimeout(() => step('Lade geografische 3D-Daten …', .45), 1500);
      await Promise.race([CITY3D.boot(), new Promise((_, no) => setTimeout(() => no(new Error('Zeitüberschreitung')), 45000))]);
      clearTimeout(t);
      C = window.Cesium; V = CITY3D.viewer; if (!V) throw new Error('kein Viewer');
      ok3d = true; clearTimeout(softT); step('Anflug auf Bern …', .85);
      ground = await elev(HOME.lat, HOME.lon); homeCenter = center = C.Cartesian3.fromDegrees(HOME.lon, HOME.lat, ground + 40);
      CITY3D.setHome(true); CITY3D.setHere(HOME.lon, HOME.lat, ground); CITY3D.live();
      ['pointerdown', 'wheel', 'touchstart'].forEach(e => V.canvas.addEventListener(e, userTouch, { passive: true }));
      B.classList.remove('sk-loading'); if (mobile) B.classList.add('sk-dock'); window.AERIAL && AERIAL.stop(); buildPanels(); requestAnimationFrame(frame); window.ORBITS && ORBITS.start(V); setTimeout(() => window.TRAFFIC && TRAFFIC.start(V, HOME.lon, HOME.lat), 2500);
      V.camera.setView({ destination: C.Cartesian3.fromDegrees(HOME.lon - 2, HOME.lat - 9, 9.5e6), orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 } });
      setTimeout(() => { $('#skIntro').classList.add('gone'); B.classList.add('sk-ready'); }, 700);
      /* Anflug: Erde aus dem All (echter Sonnenstand) → Schweiz → über die Alpen (Jungfrau) → Bern */
      const P = window.GFX ? GFX.p : { intro: 8.5 }, toBern = () => {
        $('#skSub').textContent = 'Anflug auf Bern …';
        V.camera.flyToBoundingSphere(new C.BoundingSphere(center, 120), { offset: new C.HeadingPitchRange(heading, C.Math.toRadians(PITCH), RANGE), duration: reduce ? 1 : P.intro * .45,
          easingFunction: C.EasingFunction.QUADRATIC_IN_OUT, complete: () => { mode = 'home'; startOrbit(); $('#skSub').textContent = 'Bern · ' + (CITY3D.source || 'Kartenansicht'); hello(); } });
      };
      if (reduce || P.intro < 5) toBern();
      else { $('#skSub').textContent = 'Schweiz · Anflug über die Alpen …';
        V.camera.flyTo({ destination: C.Cartesian3.fromDegrees(7.96, 46.33, 52000), orientation: { heading: C.Math.toRadians(-8), pitch: C.Math.toRadians(-28), roll: 0 },
          duration: P.intro * .55, maximumHeight: 9.5e6, easingFunction: C.EasingFunction.QUINTIC_IN_OUT, complete: toBern }); }
      flights(); setInterval(() => !document.hidden && !B.classList.contains('inworld') && flights(), 60000);
      data(); setInterval(data, 120000);
    } catch (e) {
      console.warn('JARVIS 3D aus:', e && e.message); ok3d = false; B.classList.remove('sky'); B.classList.add('sky-off');
      step('3D nicht verfügbar – starte die Erde …', 1);
      try { $('#city3d').classList.remove('on'); } catch (er) {}
      setTimeout(() => { $('#skIntro').classList.add('gone'); B.classList.add('sk-ready'); if (window.AERIAL && window.maplibregl) { gridPanels(); aerial(); B.classList.add('sk-loading'); B.classList.remove('sky-off'); B.classList.add('sky'); $('#skSub').textContent = 'Luftbild Bern · ' + AERIAL.quelle; } else world(); }, 700);
    }
  }
  start();

  let greeted = false;
  addEventListener('click', function first(event) {
    if (greeted) return; greeted = true; removeEventListener('click', first, true);
    if (!window.VOICE) return; VOICE.unlock();
    if (sessionStorage.getItem('jv-greet')) return; sessionStorage.setItem('jv-greet', 1);
    if(!event.target.closest('#mic,#jvReplay,#ask,button,input,a')) VOICE.say(`${greet}, Boss. Ich bin bereit.`);
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ok3d) { data(); CITY3D.live(); } });
  setTimeout(() => B.classList.add('sk-calm'), 10000);
})();
