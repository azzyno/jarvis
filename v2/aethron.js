/* AETHRON OS · Autonomous Intelligence — Kern (Zeit, Datenstatus) + Glas-Navigation
   LIVE WORLD = echte Zeit + echte Daten · TIME EXPLORER = frei gewählte Zeit und simuliertes Wetter (klar gekennzeichnet). */
(() => {
  /* ---------- Gemeinsame Zeit für alle Engines ---------- */
  let offset = 0, mode = 'live', simWx = null;
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(); } catch (e) {} });
  const WX = {
    klar:   { word: 'Klar (simuliert)', fog: 0, visM: 30000, over: 0, rain: 0, snow: 0, cover: 0, wind: .1 },
    wolken: { word: 'Bedeckt (simuliert)', fog: .15, visM: 15000, over: 1, rain: 0, snow: 0, cover: 0, wind: .3 },
    regen:  { word: 'Regen (simuliert)', fog: .25, visM: 6000, over: 1, rain: .8, snow: 0, cover: 0, wind: .5 },
    schnee: { word: 'Schneefall (simuliert)', fog: .3, visM: 3000, over: 1, rain: 0, snow: .8, cover: .9, wind: .3 },
    nebel:  { word: 'Nebel (simuliert)', fog: .85, visM: 150, over: .8, rain: 0, snow: 0, cover: 0, wind: 0 },
    gewitter: { word: 'Gewitter (simuliert)', fog: .3, visM: 5000, over: 1, rain: 1, snow: 0, cover: 0, wind: .9 },
  };
  window.AE = {
    now: () => new Date(Date.now() + offset),
    get mode() { return mode; }, get wx() { return simWx; },
    explore(atDate, wxKey) {
      mode = 'explore'; offset = atDate ? atDate - Date.now() : offset;
      simWx = wxKey && WX[wxKey] ? Object.assign({ sim: true, code: -1, temp: null, label: WX[wxKey].word }, WX[wxKey]) : simWx;
      emit();
    },
    setWx(k) { simWx = k && WX[k] ? Object.assign({ sim: true, code: -1, temp: null, label: WX[k].word }, WX[k]) : null; if (simWx) mode = 'explore'; emit(); },
    live() { mode = 'live'; offset = 0; simWx = null; emit(); },
    on: f => subs.add(f), WX,
  };
  AE.on(() => { document.body.classList.toggle('ae-explore', mode === 'explore'); try { window.CITY3D && CITY3D.live(); } catch (e) {} });

  /* ---------- Datenstatus: LIVE · DELAYED · ESTIMATED · SIMULATION · OFFLINE · NOT CONFIGURED ---------- */
  const ST = { LIVE: 'live', DELAYED: 'delayed', ESTIMATED: 'est', SIMULATION: 'sim', OFFLINE: 'off', 'NOT CONFIGURED': 'nc' };
  const badge = s => `<span class="ae-st ae-${ST[s] || 'off'}">${s}</span>`;
  function sources() {
    const c3 = window.CITY3D, ex = mode === 'explore';
    const tr = window.TRAFFIC && TRAFFIC.status;
    const live = (document.querySelector('#skLive span') || {}).textContent || '';
    const fl = /Flug/.test(live);
    return [
      ['3D-Welt', c3 && c3.viewer ? 'LIVE' : 'OFFLINE', c3 && c3.viewer ? (c3.source || 'geladen') + ' · Aufnahmen nicht tagesaktuell' : 'nicht geladen'],
      ['Sonne · Tag/Nacht', ex ? 'SIMULATION' : 'ESTIMATED', ex ? 'Time Explorer: ' + AE.now().toLocaleString('de-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'astronomisch berechnet für jetzt'],
      ['Wetter', simWx ? 'SIMULATION' : 'LIVE', simWx ? simWx.word : 'Open-Meteo, aktuelle Werte'],
      ['Flugzeuge', fl ? 'LIVE' : 'OFFLINE', fl ? 'adsb.lol (ADS-B) · zwischen Abrufen geschätzt' : 'keine Positionen empfangen'],
      ['Satelliten', window.ORBITS && ORBITS.count ? 'ESTIMATED' : 'OFFLINE', window.ORBITS && ORBITS.count ? ORBITS.count + ' Bahnen aus CelesTrak, SGP4 berechnet' : 'nicht geladen'],
      ['Verkehr · Menschen', tr === 'aktiv' ? 'SIMULATION' : tr === 'lädt' ? 'OFFLINE' : 'OFFLINE', tr === 'aktiv' ? 'simuliert auf echten OSM-Strassen' : tr === 'lädt' ? 'Strassendaten laden …' : 'Strassendaten nicht erreichbar'],
      (() => { const v = window.AE_VOICE; if (!v) return ['Stimme', 'OFFLINE', 'noch keine Antwort gesprochen']; const t = new Date(v.at).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
        return v.spoken ? ['Stimme', 'LIVE', (v.device ? 'iPhone-Stimme (Notfall)' : 'Gemini ' + (v.model || 'TTS')) + ' · zuletzt ' + t] : ['Stimme', 'OFFLINE', (v.reason || 'Ton blockiert') + ' · ' + t]; })(),
      ['Märkte', 'DELAYED', 'Yahoo Finance, verzögert'],
      ['Kalender · E-Mail', 'NOT CONFIGURED', 'Google-Verbindung noch nicht eingerichtet'],
      ['NEXORA · HEVRA', 'NOT CONFIGURED', 'eigene Verbindungen noch nicht eingerichtet'],
    ];
  }

  /* ---------- Navigation ---------- */
  const IC = {
    logo: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="3.2"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>',
    home: '<path d="M4 11l8-6.5 8 6.5V20h-5.5v-5h-5v5H4z"/>',
    world: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3.3 3 13.7 0 17M12 3.5c-3 3.3-3 13.7 0 17"/>',
    intel: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
    missions: '<circle cx="12" cy="12" r="2.4"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="6" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="18" r="1.8"/><path d="M6.4 7.2l3.8 3.4M17.6 7.2l-3.8 3.4M6.4 16.8l3.8-3.4M17.6 16.8l-3.8-3.4"/>',
    finance: '<path d="M5 19V11M10 19V6M15 19v-9M20 19V4"/>',
    business: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V5.5h6v2M3.5 12.5h17"/>',
    mobility: '<path d="M5 16l1.6-5.2A2 2 0 018.5 9.4h7a2 2 0 011.9 1.4L19 16"/><rect x="3.5" y="15.5" width="17" height="3.5" rx="1.2"/><circle cx="7.5" cy="19.5" r="1.2"/><circle cx="16.5" cy="19.5" r="1.2"/>',
    vault: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7.5a4 4 0 018 0V10"/><circle cx="12" cy="15" r="1.4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', hide: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9 4.5v15M15.5 10l-2 2 2 2"/>', show: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9 4.5v15M13.5 10l2 2-2 2"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', free: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  };
  const svg = k => `<svg viewBox="0 0 24 24">${IC[k]}</svg>`;
  const room = k => () => { close(); window.SKY && SKY.room(k); };
  const notConfigured = (name, what) => () => { close(); window.APP && APP.toast && APP.toast(`${name}: NOT CONFIGURED – ${what}`); };
  const NAV = [
    { sec: 'Main' },
    { k: 'home', t: 'Home', ic: 'home', go: () => { close(); window.SKY && (SKY.free(false), SKY.ok3d && SKY.home()); } },
    { k: 'world', t: 'World', ic: 'world', go: room('welt'), sub: [['Weltlage · Flüge', room('welt')], ['Wetter', room('wetter')], ['Kurdistan', room('kurdistan')], ['Ort anfliegen', room('fliegen')]] },
    { k: 'intel', t: 'Intelligence', ic: 'intel', go: () => { close(); const b = document.getElementById('liveLaunch'); b ? b.click() : window.SKY && SKY.room('welt'); }, sub: [['Live Intelligence', () => { close(); document.getElementById('liveLaunch')?.click(); }], ['Kurdistan · Quellenvergleich', room('kurdistan')], ['Briefing', room('briefing')]] },
    { k: 'missions', t: 'Missions', ic: 'missions', go: room('kommando'), sub: [['Mission Control', room('kommando')], ['Chancen-Radar', room('money')]] },
    { sec: 'Workspace' },
    { k: 'finance', t: 'Finance', ic: 'finance', go: room('finanzen'), sub: [['Privat · CHF', room('finanzen')], ['Märkte', room('maerkte')]] },
    { k: 'business', t: 'Business', ic: 'business', go: room('onlyhair'), sub: [['Onlyhair · 4 Filialen', room('onlyhair')], ['NEXORA', notConfigured('NEXORA', 'Kunden-Pipeline und E-Mail sind noch nicht verbunden')], ['HEVRA', notConfigured('HEVRA', 'Plattform-Zugang ist noch nicht verbunden')], ['AZZYNO · Musik', room('musik')]] },
    { k: 'mobility', t: 'Mobility', ic: 'mobility', go: room('fahrzeuge'), sub: [['Garage · Audi S3 · BMW M235i', room('fahrzeuge')], ['Ort in 3D anfliegen', room('fliegen')]] },
    { k: 'vault', t: 'Vault', ic: 'vault', go: room('gedaechtnis'), sub: [['Gedächtnis', room('gedaechtnis')], ['Briefing', room('briefing')]] },
    { sec: 'System' },
    { k: 'settings', t: 'Settings', ic: 'settings', go: () => { close(); window.APP && APP.gfx ? APP.gfx() : window.SKY && SKY.room('system'); }, sub: [['Grafik & Akku', () => { close(); window.APP && APP.gfx && APP.gfx(); }], ['Siri · Verbindungen', room('system')]] },
  ];

  const el = document.createElement('nav'); el.id = 'aeNav'; el.setAttribute('aria-label', 'AETHRON Navigation');
  function rail() {
    return `<div class="ae-rail">
      <button class="ae-ri ae-logo" data-open="1" aria-label="Navigation öffnen">${svg('logo')}</button>
      <button class="ae-ri" data-open="search" aria-label="Suchen">${svg('search')}</button>
      <button class="ae-ri ae-hidebtn" data-hide aria-label="Alles wegräumen">${svg('hide')}<em>Alles wegräumen</em></button>
      <i class="ae-sep"></i>
      ${NAV.filter(n => n.k).map(n => `<button class="ae-ri" data-k="${n.k}" aria-label="${n.t}">${svg(n.ic)}<em>${n.t}</em></button>`).join('')}
      <i class="ae-grow"></i>
      <button class="ae-ri ae-time" data-open="time" aria-label="Time Explorer">${svg('clock')}</button>
      <button class="ae-ri ae-boss" data-open="1" aria-label="Boss">B</button>
    </div>
    <button class="ae-handle" data-unhide aria-label="Alles zurückholen">${svg('show')}</button>`;
  }
  function panel() {
    const t = AE.now(), ex = mode === 'explore';
    const hrs = t.getHours() + t.getMinutes() / 60;
    return `<div class="ae-panel" role="dialog" aria-label="AETHRON">
      <div class="ae-ph"><span class="ae-lg">${svg('logo')}</span><div><b>AETHRON</b><small>Autonomous Intelligence</small></div><button class="ae-x" data-close aria-label="Schliessen">${svg('close')}</button></div>
      <label class="ae-search">${svg('search')}<input id="aeQ" placeholder="Suchen oder befehlen, Boss …" autocomplete="off"><kbd>↵</kbd></label>
      <div class="ae-list" id="aeList">${NAV.map(n => n.sec ? `<div class="ae-sec">${n.sec}</div>` : `
        <div class="ae-item" data-k="${n.k}"><button class="ae-row" data-go="${n.k}">${svg(n.ic)}<span>${n.t}</span>${n.sub ? `<i class="ae-chev" data-tog="${n.k}">${svg('chev')}</i>` : ''}</button>
        ${n.sub ? `<div class="ae-sub">${n.sub.map((s, i) => `<button data-sub="${n.k}:${i}"><i></i>${s[0]}</button>`).join('')}</div>` : ''}</div>`).join('')}
      </div>
      <div class="ae-sec">Welt-Synchronisation</div>
      <div class="ae-time-box ${ex ? 'ex' : ''}">
        <div class="ae-mode"><button data-live class="${ex ? '' : 'on'}">LIVE WORLD</button><button data-explore class="${ex ? 'on' : ''}">TIME EXPLORER</button></div>
        <div class="ae-tx"><span id="aeTime">${t.toLocaleString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>${ex ? badge('SIMULATION') : badge('LIVE')}</div>
        <input type="range" id="aeSlider" min="0" max="24" step="0.25" value="${hrs.toFixed(2)}" aria-label="Uhrzeit">
        <div class="ae-days">${[-1, 0, 1, 2].map(d => `<button data-day="${d}">${d === 0 ? 'Heute' : d === -1 ? 'Gestern' : d === 1 ? 'Morgen' : '+2 Tage'}</button>`).join('')}</div>
        <div class="ae-wx">${['klar', 'wolken', 'regen', 'schnee', 'nebel', 'gewitter'].map(k => `<button data-wx="${k}" class="${simWx && simWx.word === WX[k].word ? 'on' : ''}">${{ klar: 'Klar', wolken: 'Bedeckt', regen: 'Regen', schnee: 'Schnee', nebel: 'Nebel', gewitter: 'Gewitter' }[k]}</button>`).join('')}</div>
      </div>
      <div class="ae-sec">Datenquellen</div>
      <div class="ae-src">${sources().map(s => `<div><span>${s[0]}<small>${s[2]}</small></span>${badge(s[1])}</div>`).join('')}</div>
      <div class="ae-foot"><span class="ae-av">B</span><div><b>Boss</b><small>${window.GFX ? 'Grafik: ' + GFX.p.name : ''}</small></div><button data-free>${svg('free')}<span>Sicht frei</span></button></div>
    </div>`;
  }
  let openState = false, hidden = false; try { hidden = localStorage.getItem('ae_nav_hidden') === '1'; } catch (e) {}
  function setHidden(v, quiet) { hidden = v; try { localStorage.setItem('ae_nav_hidden', v ? '1' : '0'); } catch (e) {} close(); el.classList.toggle('hid', v); document.body.classList.toggle('ae-navhid', v); if (!quiet && window.SKY && SKY.free) SKY.free(v); }
  function render() { el.innerHTML = rail() + (openState ? panel() : ''); el.classList.toggle('open', openState); }
  function open(focus) { openState = true; render(); if (focus === 'search') setTimeout(() => el.querySelector('#aeQ')?.focus(), 60); if (focus === 'time') el.querySelector('.ae-time-box')?.scrollIntoView({ block: 'center' }); }
  function close() { if (!openState) return; openState = false; render(); }
  function find(k) { return NAV.find(n => n.k === k); }

  el.addEventListener('click', e => {
    const t = e.target.closest('button,[data-tog]'); if (!t) { if (e.target === el) close(); return; }
    e.stopPropagation();
    if (t.dataset.open) return openState && t.dataset.open === '1' ? close() : open(t.dataset.open);
    if (t.dataset.close !== undefined) return close();
    if (t.dataset.hide !== undefined) { setHidden(true); return; }
    if (t.dataset.unhide !== undefined) { setHidden(false); return; }
    if (t.dataset.k && !openState) { const n = find(t.dataset.k); n.sub ? (open(), el.querySelector(`.ae-item[data-k="${n.k}"]`)?.classList.add('x')) : n.go(); return; }
    const tog = e.target.closest('[data-tog]'); if (tog) { el.querySelector(`.ae-item[data-k="${tog.dataset.tog}"]`)?.classList.toggle('x'); return; }
    if (t.dataset.go) return find(t.dataset.go).go();
    if (t.dataset.sub) { const [k, i] = t.dataset.sub.split(':'); return find(k).sub[+i][1](); }
    if (t.dataset.live !== undefined) { AE.live(); return render(); }
    if (t.dataset.explore !== undefined) { AE.explore(); return render(); }
    if (t.dataset.day !== undefined) { const d = AE.now(); const base = new Date(); base.setHours(d.getHours(), d.getMinutes(), 0, 0); base.setDate(base.getDate() + +t.dataset.day); AE.explore(base); return render(); }
    if (t.dataset.wx) { AE.setWx(t.dataset.wx); return render(); }
    if (t.dataset.free !== undefined) { close(); window.SKY && SKY.free(true); }
  });
  el.addEventListener('input', e => {
    if (e.target.id === 'aeSlider') {
      const h = +e.target.value, d = AE.now(); d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); AE.explore(d);
      const tt = el.querySelector('#aeTime'); if (tt) tt.textContent = AE.now().toLocaleString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      el.querySelector('.ae-time-box')?.classList.add('ex'); el.querySelectorAll('.ae-mode button').forEach((b, i) => b.classList.toggle('on', i === 1));
    }
    if (e.target.id === 'aeQ') {
      const q = e.target.value.toLowerCase().trim();
      el.querySelectorAll('.ae-item').forEach(it => { const txt = it.textContent.toLowerCase(); it.style.display = !q || txt.includes(q) ? '' : 'none'; if (q && txt.includes(q)) it.classList.add('x'); });
    }
  });
  el.addEventListener('keydown', e => {
    if (e.target.id === 'aeQ' && e.key === 'Enter') { // kein Treffer → als Befehl an AETHRON
      const q = e.target.value.trim(); if (!q) return;
      const hit = [...el.querySelectorAll('.ae-item')].find(it => it.style.display !== 'none');
      if (hit && hit.textContent.toLowerCase().includes(q.toLowerCase())) { find(hit.dataset.k).go(); return; }
      close(); const inp = document.querySelector('#q'); if (inp) { inp.value = q; inp.form ? inp.form.requestSubmit() : inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
    }
    if (e.key === 'Escape') close();
  });
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openState ? close() : open('search'); } });
  setInterval(() => { if (openState && !el.matches(':focus-within')) { const tb = el.querySelector('.ae-src'); if (tb) tb.innerHTML = sources().map(s => `<div><span>${s[0]}<small>${s[2]}</small></span>${badge(s[1])}</div>`).join(''); } }, 5000);

  const mount = () => { document.body.appendChild(el); document.body.classList.add('ae'); render(); setHidden(hidden, true); document.title = 'AETHRON OS · Autonomous Intelligence'; };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mount) : mount();
  window.AENAV = { open, close, hide: setHidden };

  /* ---------- Erde aus dem All: leuchtender Atmosphärenrand (blau) + Sonnenseite (warm), kräftigere Farben ---------- */
  const halo = document.createElement('div'); halo.id = 'aeHalo'; halo.innerHTML = '<i class="h1"></i><i class="h2"></i>';
  let grade = null, hooked = false;
  function sunDir(d) { // Richtung zur Sonne im erdfesten System (berechnet)
    const r = Math.PI / 180, n = d / 864e5 + 2440587.5 - 2451545;
    const L = (280.46 + .9856474 * n) % 360, g = ((357.528 + .9856003 * n) % 360) * r;
    const lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, eps = (23.439 - 4e-7 * n) * r;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const gmst = ((280.46061837 + 360.98564736629 * n) % 360) * r, lon = ra - gmst;
    return [Math.cos(dec) * Math.cos(lon), Math.cos(dec) * Math.sin(lon), Math.sin(dec)];
  }
  function hook() {
    const V = window.CITY3D && CITY3D.viewer, C = window.Cesium; if (!V || !C || hooked) return; hooked = true;
    document.body.appendChild(halo);
    grade = V.scene.postProcessStages.add(new C.PostProcessStage({ fragmentShader: `
      uniform sampler2D colorTexture; uniform float u_far; in vec2 v_textureCoordinates;
      void main(){ vec4 c = texture(colorTexture, v_textureCoordinates); float l = dot(c.rgb, vec3(.299,.587,.114));
        vec3 s = mix(vec3(l), c.rgb, 1. + .75 * u_far); s = (s - .5) * (1. + .22 * u_far) + .5; s += vec3(-.01, .01, .05) * u_far;
        out_FragColor = vec4(clamp(s, 0., 1.), c.a); }`, uniforms: { u_far: () => farK } }));
    const R = 6371000, S = C.SceneTransforms;
    V.scene.postRender.addEventListener(() => {
      const d = C.Cartesian3.magnitude(V.camera.positionWC);
      farK = Math.max(0, Math.min(1, (d - R - 900000) / 2600000));
      if (farK <= 0 || document.body.classList.contains('inworld')) { halo.style.opacity = 0; return; }
      const cv = V.scene.canvas, H = cv.clientHeight, fov = V.camera.frustum.fovy || 1;
      const c = S.worldToWindowCoordinates(V.scene, C.Cartesian3.ZERO); if (!c) { halo.style.opacity = 0; return; }
      const rad = Math.tan(Math.asin(R / d)) / Math.tan(fov / 2) * (H / 2);
      const sd = sunDir(window.AE ? AE.now() : new Date()), sp = S.worldToWindowCoordinates(V.scene, new C.Cartesian3(sd[0] * R, sd[1] * R, sd[2] * R));
      let dx = 0, dy = 0; if (sp) { dx = sp.x - c.x; dy = sp.y - c.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; }
      halo.style.cssText = `opacity:${farK};width:${2 * rad}px;height:${2 * rad}px;left:${c.x - rad}px;top:${c.y - rad}px;--sx:${(dx * rad * .07).toFixed(1)}px;--sy:${(dy * rad * .07).toFixed(1)}px;--g:${Math.max(10, rad * .09).toFixed(0)}px`;
    });
  }
  let farK = 0; setInterval(hook, 1500);
})();
