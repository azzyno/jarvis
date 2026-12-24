/* JARVIS OMEGA 2080 · BEYOND REALITY · Universum (Teil 2)
   VISION – Kamera + Frage → Bildanalyse über deinen JARVIS-Server (Gemini). Keine Gesichtserkennung von Personen.
   NEURONALES NETZ – dein Gedächtnis, Projekte, Orte, Interessen und Erinnerungen als 3D-Netz mit echten Verbindungen.
   LEBENDE WELT – Globus mit Flügen (ADS-B), Regenradar (RainViewer), Erdbeben (USGS), Nachrichten-Brennpunkten, Zügen ab Bern (Fahrplan live);
   Schiffe und Verkehrsereignisse ehrlich als NICHT EINGERICHTET. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const J = (u, ms = 12000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const zh = (d, o) => new Date(d).toLocaleString('de-CH', { timeZone: 'Europe/Zurich', ...o });
  const V = {};

  /* ================= VISION ================= */
  async function ask(img, q, ctx, hist) {
    const sys = 'Du bist JARVIS Vision, die Kamera-Intelligenz deines Eigentümers (Boss) in der Schweiz. Duze ihn. Antworte auf Deutsch, gesprochen-natürlich, 2–5 Sätze, ohne Markdown. ' +
      'Beschreibe nur, was im Bild tatsächlich sichtbar ist; sag ehrlich, wenn etwas unsicher oder nicht erkennbar ist. Identifiziere keine Personen anhand von Gesichtern. ' +
      'Bei Texten: zitiere sie. Bei Orten: nutze sichtbare Hinweise und den mitgelieferten Standort, kennzeichne Vermutungen. Bei Produkten, Pflanzen, Gebäuden, Fahrzeugen: nenne Art und nützliche Fakten.';
    const msgs = [{ role: 'system', content: sys }, ...hist.slice(-4).map(h => ({ role: h.r, content: h.t })), { role: 'user', content: [{ type: 'text', text: q + (ctx ? `\n(Kontext: ${ctx})` : '') }, { type: 'image_url', image_url: { url: img } }] }];
    const call = () => J(API + 'chat', 45000, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages: msgs }) }); let r; try { r = await call(); } catch (e) { await new Promise(x => setTimeout(x, 1500)); r = await call(); }   // ein zweiter Versuch, wenn das Bildmodell gerade überlastet ist
    const t = r.message && r.message.content; if (!t) throw new Error(r.error || 'Keine Antwort'); return { t: t.trim(), q: r.quelle };
  }
  async function placeCtx() { if (!LS.get('vi_geo', false) || !navigator.geolocation) return '';
    const p = await new Promise(res => navigator.geolocation.getCurrentPosition(x => res(x.coords), () => res(null), { timeout: 6000, maximumAge: 60000 })); if (!p) return '';
    const r = await J(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.latitude}&lon=${p.longitude}&accept-language=de&zoom=17`, 8000).catch(() => null);
    return `Standort ${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)}${r && r.display_name ? ' – ' + r.display_name.split(',').slice(0, 4).join(',') : ''} (GPS ±${Math.round(p.accuracy)} m)`; }
  V.vision = { kicker: 'VISION', title: 'Was siehst du, JARVIS?', async mount(el) {
    const ok = LS.get('vi_ok', false);
    el.innerHTML = `<div class="vi"><video playsinline muted autoplay></video><img class="vi-still" hidden alt=""><canvas class="vi-hud"></canvas>
      <div class="vi-top"><span class="vi-st">Kamera wird gestartet …</span><label class="vi-geo"><input type="checkbox" ${LS.get('vi_geo', false) ? 'checked' : ''}> Standort mitsenden</label></div>
      <div class="vi-ans" hidden></div>
      <div class="vi-bar"><div class="vi-q">${['Was siehst du?', 'Was ist das für ein Ort?', 'Lies den Text vor', 'Wie viel ist das wert?'].map(q => `<button data-q="${q}">${q}</button>`).join('')}</div>
        <form class="vi-form"><input name="q" placeholder="Frag mich etwas zu dem, was du siehst …" autocomplete="off"><button class="vi-shot" aria-label="Analysieren">◉</button></form>
        <label class="vi-file">Foto wählen<input type="file" accept="image/*" capture="environment" hidden></label></div>
      ${ok ? '' : `<div class="vi-consent"><b>Bevor es losgeht</b><p>Für die Analyse sende ich das Kamerabild und deine Frage über deinen JARVIS-Server an Google Gemini (kostenlose Stufe). Nichts wird gespeichert. Gesichter von Personen identifiziere ich nicht.</p><button class="ox-btn" data-vok>Verstanden</button></div>`}</div>`;
    const vid = el.querySelector('video'), still = el.querySelector('.vi-still'), hud = el.querySelector('.vi-hud'), st = el.querySelector('.vi-st'), ans = el.querySelector('.vi-ans'); let stream = null, alive = true, busy = false, lastImg = null; const hist = [];
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); vid.srcObject = stream; await vid.play().catch(() => {}); st.textContent = 'Bereit · richte die Kamera aus'; }
    catch (e) { st.textContent = 'Kamera nicht verfügbar – wähle ein Foto'; }
    el.querySelector('.vi-geo input').onchange = e => LS.set('vi_geo', e.target.checked);
    const consent = el.querySelector('[data-vok]'); if (consent) consent.onclick = () => { LS.set('vi_ok', true); el.querySelector('.vi-consent').remove(); };
    const frame = src => { const c = document.createElement('canvas'), w0 = src.videoWidth || src.naturalWidth, h0 = src.videoHeight || src.naturalHeight, k = Math.min(1, 1024 / Math.max(w0, h0)); c.width = w0 * k | 0; c.height = h0 * k | 0; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82); };
    async function go(q, img) { if (busy) return; if (!LS.get('vi_ok', false)) return st.textContent = 'Bitte zuerst bestätigen.'; busy = true; el.classList.add('scan');
      try { img = img || (stream && vid.videoWidth ? frame(vid) : lastImg); if (!img) throw new Error('Kein Bild'); lastImg = img; still.src = img; still.hidden = false; st.textContent = 'Analysiere …';
        const ctx = await placeCtx(); const r = await ask(img, q, ctx, hist); hist.push({ r: 'user', t: q }, { r: 'assistant', t: r.t });
        ans.hidden = false; ans.innerHTML = `<small>${esc(q)}</small><p>${esc(r.t)}</p><footer>${tag('LIVE')} Bildanalyse ${esc((r.q || '').split(':')[0] || 'KI')} · ${esc(zh(Date.now(), { hour: '2-digit', minute: '2-digit' }))}<button class="ox-mini" data-vi="live">Kamera</button><button class="ox-mini" data-vi="say">Vorlesen</button></footer>`;
        st.textContent = 'Fertig · frag weiter zum selben Bild oder tippe «Kamera»'; if (window.VOICE) VOICE.say(r.t); }
      catch (e) { st.textContent = /timed out|abort/i.test(e.message) ? 'Die Bildanalyse ist gerade überlastet – bitte nochmals fragen.' : 'Bildanalyse nicht möglich: ' + e.message; } finally { busy = false; el.classList.remove('scan'); } }
    el.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) go(q.dataset.q, still.hidden ? null : lastImg); const b = e.target.closest('[data-vi]'); if (b && b.dataset.vi === 'live') { still.hidden = true; ans.hidden = true; lastImg = null; hist.length = 0; st.textContent = 'Bereit'; } if (b && b.dataset.vi === 'say' && window.VOICE) VOICE.say(ans.querySelector('p').textContent); });
    el.querySelector('.vi-form').onsubmit = e => { e.preventDefault(); const q = e.target.q.value.trim() || 'Was siehst du?'; e.target.q.value = ''; go(q, still.hidden ? null : lastImg); };
    el.querySelector('.vi-file input').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => go('Was siehst du?', frame(im)); im.src = URL.createObjectURL(f); };
    // HUD: Rahmen, Raster, Scanlinie
    const g = hud.getContext('2d'); const loop = t => { if (!alive) return; requestAnimationFrame(loop); const q = Math.min(2, devicePixelRatio), w = hud.clientWidth, h = hud.clientHeight; if (hud.width !== w * q) { hud.width = w * q; hud.height = h * q; } g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
      const s = Math.min(w, h) * .36, cx = w / 2, cy = h * .45, scan = el.classList.contains('scan'); g.strokeStyle = scan ? 'rgba(255,200,110,.9)' : 'rgba(127,227,196,.85)'; g.lineWidth = 2;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + dx * s, cy + dy * s - dy * 22); g.lineTo(cx + dx * s, cy + dy * s); g.lineTo(cx + dx * s - dx * 22, cy + dy * s); g.stroke(); }
      g.globalAlpha = .12; g.lineWidth = 1; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx + i * s / 3, cy - s); g.lineTo(cx + i * s / 3, cy + s); g.stroke(); g.beginPath(); g.moveTo(cx - s, cy + i * s / 3); g.lineTo(cx + s, cy + i * s / 3); g.stroke(); } g.globalAlpha = 1;
      const y = cy - s + ((t / (scan ? 600 : 2200)) % 1) * 2 * s, gr = g.createLinearGradient(0, y - 30, 0, y); gr.addColorStop(0, 'rgba(127,227,196,0)'); gr.addColorStop(1, scan ? 'rgba(255,200,110,.45)' : 'rgba(127,227,196,.35)'); g.fillStyle = gr; g.fillRect(cx - s, y - 30, 2 * s, 30); };
    requestAnimationFrame(loop);
    return { stop() { alive = false; if (stream) stream.getTracks().forEach(t => t.stop()); } }; } };

  /* ================= NEURONALES NETZ ================= */
  const STOP = new Set('der die das und oder mit von für bei auf aus ist im in am an zu den dem des ein eine einer einem einen nicht auch nur noch sehr wie was wer wo als bis über unter nach vor durch dass sich sie er es ich du wir ihr mein dein sein ihre seine diese dieser dieses jetzt heute morgen immer'.split(' '));
  const words = s => new Set(String(s || '').toLowerCase().replace(/[^a-zäöüß0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)));
  const COL = { Projekt: '#e6c47a', Ort: '#7fe3c4', Interesse: '#ff9fc8', Erinnerung: '#ffbf6b', Gedächtnis: '#b4a6ff', Kategorie: '#ffffff', Fahrzeug: '#ff7b7b', Pulse: '#8fd3ff' };
  async function graph() { const D = await UNIVERSE.gather(), N = [], add = (id, label, type, text = '', hub) => { if (N.some(n => n.id === id)) return; N.push({ id, label, type, text, hub, w: words(label + ' ' + text) }); };
    add('boss', 'Boss', 'Kategorie', 'Bern');
    [['nexora', 'NEXORA', 'Webdesign-Agentur Schweiz Kundenanfragen Website'], ['hevra', 'HEVRA', 'App Kurdish Connection Community Expo Supabase kurdisch'], ['azzyno', 'AZZYNO', 'Musik Artist Spotify YouTube'], ['onlyhair', 'Onlyhair', 'Coiffeur Salon Filialen Köniz Shoppyland Thun Münsingen'], ['jarvis', 'JARVIS', 'Betriebssystem Assistent KI']].forEach(([id, l, t]) => add(id, l, 'Projekt', t, 'boss'));
    ((window.HUB && HUB.FILIALEN) || []).forEach(f => add('f-' + f.k, f.k, 'Ort', 'Filiale Onlyhair ' + f.n, 'onlyhair'));
    const P = (window.DRIVE && DRIVE.places) || {}; if (P.home) add('home', 'Zuhause', 'Ort', P.home.name || '', 'boss');
    add('audi', 'Audi S3', 'Fahrzeug', 'Sportback 8Y weiss Rotorfelgen anthrazit glanzgedreht rote Bremssättel Garage', 'boss');
    String((D.prof.consent && D.prof.interessen) || 'Kurdistan, Autos, Musik').split(/[,;·]+/).map(s => s.trim()).filter(Boolean).slice(0, 8).forEach(s => add('i-' + s, s, 'Interesse', s, 'boss'));
    (D.rem || []).filter(r => !r.erledigt).slice(0, 12).forEach(r => add('r-' + r.id, r.titel, 'Erinnerung', r.notiz || '', null));
    if (D.mem) (D.mem.eintraege || []).filter(m => m.status === 'gueltig').slice(0, 140).forEach(m => { add('k-' + m.kategorie, m.kategorie, 'Kategorie', '', 'boss'); add('m-' + m.id, m.thema, 'Gedächtnis', m.inhalt, 'k-' + m.kategorie); });
    if (D.pulse) D.pulse.items.slice(0, 6).forEach(i => add('p-' + i.id, i.titel, 'Pulse', i.text, null));
    const E = [], key = new Set(); const link = (a, b, w, why) => { const k = a < b ? a + '|' + b : b + '|' + a; if (a === b || key.has(k)) return; key.add(k); E.push({ a, b, w, why }); };
    N.forEach(n => { if (n.hub) link(n.id, n.hub, 1, 'gehört zu'); });
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { let c = 0, s = []; for (const w of N[i].w) if (N[j].w.has(w)) { c++; s.push(w); } if (c >= 1 && N[i].type !== 'Kategorie' && N[j].type !== 'Kategorie') link(N[i].id, N[j].id, Math.min(3, c), 'gemeinsam: ' + s.slice(0, 3).join(', ')); }
    return { N, E, D }; }
  V.netz = { kicker: 'NEURONALES NETZ', title: 'Dein Gedächtnis in 3D', async mount(el) {
    const T = window.THREE; if (!T) throw new Error('3D nicht verfügbar'); const { N, E, D } = await graph();
    el.innerHTML = `<div class="nn"><canvas></canvas><div class="nn-info"><b>${N.length} Knoten · ${E.length} Verbindungen</b><span>${D.mem ? 'inklusive deines verschlüsselten Gedächtnisses' : 'Gedächtnis: mit Face ID anmelden, um es einzublenden'}</span></div>
      <form class="nn-find"><input placeholder="Im Netz suchen …" autocomplete="off"></form><div class="nn-legend">${Object.entries(COL).map(([k, c]) => `<span style="--c:${c}">${k}</span>`).join('')}</div><div class="nn-card" hidden></div></div>`;
    const cv = el.querySelector('canvas'), card = el.querySelector('.nn-card');
    // Kräfte-Layout in 3D (deterministisch)
    const idx = Object.fromEntries(N.map((n, i) => [n.id, i])); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    N.forEach(n => { n.p = new T.Vector3((rnd() - .5) * 40, (rnd() - .5) * 40, (rnd() - .5) * 40); n.v = new T.Vector3(); n.deg = 0; }); E.forEach(e => { N[idx[e.a]].deg++; N[idx[e.b]].deg++; });
    for (let it = 0; it < 220; it++) { for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const d = N[i].p.clone().sub(N[j].p), l = Math.max(.5, d.length()), f = 60 / (l * l); d.multiplyScalar(f / l); N[i].v.add(d); N[j].v.sub(d); }
      E.forEach(e => { const a = N[idx[e.a]], b = N[idx[e.b]], d = b.p.clone().sub(a.p), l = d.length(), f = (l - (e.why === 'gehört zu' ? 7 : 11)) * .02 * e.w; d.multiplyScalar(f / Math.max(l, .01)); a.v.add(d); b.v.sub(d); });
      N.forEach(n => { n.v.add(n.p.clone().multiplyScalar(-.004)); if (n.id === 'boss') n.p.set(0, 0, 0); else n.p.add(n.v.multiplyScalar(.55)); n.v.multiplyScalar(.5); }); }
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: /[?&]test/.test(location.search) }); R.setPixelRatio(Math.min(2, devicePixelRatio));
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 1000); sc.fog = new T.FogExp2(0x03050a, .007);
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const sprites = N.map(n => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: new T.Color(COL[n.type] || '#fff'), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); const k = n.id === 'boss' ? 8 : 2.6 + Math.min(4, n.deg * .45); s.scale.setScalar(k); s.position.copy(n.p); s.userData.n = n; s.userData.k = k; sc.add(s); return s; });
    const pos = new Float32Array(E.length * 6), cols = new Float32Array(E.length * 6); E.forEach((e, i) => { const a = N[idx[e.a]], b = N[idx[e.b]], ca = new T.Color(COL[a.type]), cb = new T.Color(COL[b.type]); pos.set([a.p.x, a.p.y, a.p.z, b.p.x, b.p.y, b.p.z], i * 6); cols.set([ca.r, ca.g, ca.b, cb.r, cb.g, cb.b], i * 6); });
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(pos, 3)); lg.setAttribute('color', new T.BufferAttribute(cols, 3)); const lines = new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false })); sc.add(lines);
    // Impulse, die entlang der Verbindungen wandern
    const NP = Math.min(160, E.length * 2), pp = new Float32Array(NP * 3), pulses = Array.from({ length: NP }, (_, i) => ({ e: E[i % E.length], k: Math.random(), s: .2 + Math.random() * .5 })); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    sc.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffffff, size: .5, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, map: glowTex })));
    // Labels für grosse Knoten
    const labels = N.filter(n => n.type === 'Projekt' || n.type === 'Kategorie' || n.id === 'boss' || n.deg >= 4).slice(0, 26).map(n => { const d = document.createElement('div'); d.className = 'nn-lab'; d.textContent = n.label; el.querySelector('.nn').append(d); return { d, n }; });
    let az = .6, el0 = .25, dist = 70, drag = null, pinch = 0, alive = true, auto = true, focus = new T.Vector3(), hl = null; const pts = new Map();
    const size = () => { const w = cv.clientWidth, h = cv.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }; size(); const ro = new ResizeObserver(size); ro.observe(cv);
    cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY, 0]; auto = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 2) { pts.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.max(15, Math.min(160, dist * pinch / d)); pinch = d; return; }
      az -= (e.clientX - p[0]) * .006; el0 = Math.max(-1.3, Math.min(1.3, el0 + (e.clientY - p[1]) * .005)); if (drag) drag[2] += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]); pts.set(e.pointerId, [e.clientX, e.clientY]); });
    cv.addEventListener('pointerup', e => { pts.delete(e.pointerId); pinch = 0; if (drag && drag[2] < 8) pick(e); drag = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(15, Math.min(160, dist * (1 + e.deltaY * .001))); }, { passive: false });
    function pick(e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 28; sprites.forEach(s => { const v = s.position.clone().project(cam); if (v.z > 1) return; const sx = (v.x + 1) / 2 * r.width, sy = (1 - v.y) / 2 * r.height, d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = s; } });
      if (!best) { card.hidden = true; hl = null; return; } const n = best.userData.n; hl = n.id; focus.copy(n.p); const nb = E.filter(x => x.a === n.id || x.b === n.id).map(x => { const o = N[idx[x.a === n.id ? x.b : x.a]]; return `<li><i style="background:${COL[o.type]}"></i>${esc(o.label)} <small>${esc(x.why)}</small></li>`; });
      card.hidden = false; card.innerHTML = `<small style="color:${COL[n.type]}">${esc(n.type)}</small><b>${esc(n.label)}</b>${n.text ? `<p>${esc(n.text.slice(0, 220))}</p>` : ''}<ul>${nb.slice(0, 8).join('')}</ul><button class="ox-mini" data-nn="close">Schliessen</button>`; }
    card.addEventListener('click', e => { if (e.target.closest('[data-nn="close"]')) { card.hidden = true; hl = null; focus.set(0, 0, 0); } });
    el.querySelector('.nn-find').onsubmit = e => { e.preventDefault(); const q = e.target.querySelector('input').value.toLowerCase().trim(); const n = N.find(x => x.label.toLowerCase().includes(q) || x.text.toLowerCase().includes(q)); if (n) { const s = sprites[idx[n.id]], v = s.position.clone().project(cam), r = cv.getBoundingClientRect(); pick({ clientX: r.left + (v.x + 1) / 2 * r.width, clientY: r.top + (1 - v.y) / 2 * r.height }); } };
    const loop = t => { if (!alive) return; requestAnimationFrame(loop); if (auto) az += .0016; const tf = focus.clone(); cam.position.set(tf.x + dist * Math.cos(el0) * Math.sin(az), tf.y + dist * Math.sin(el0), tf.z + dist * Math.cos(el0) * Math.cos(az)); cam.lookAt(tf);
      pulses.forEach((p, i) => { p.k = (p.k + p.s * .01) % 1; const a = N[idx[p.e.a]].p, b = N[idx[p.e.b]].p; pp[i * 3] = a.x + (b.x - a.x) * p.k; pp[i * 3 + 1] = a.y + (b.y - a.y) * p.k; pp[i * 3 + 2] = a.z + (b.z - a.z) * p.k; }); pg.attributes.position.needsUpdate = true;
      sprites.forEach(s => { const n = s.userData.n, on = !hl || hl === n.id || E.some(x => (x.a === hl && x.b === n.id) || (x.b === hl && x.a === n.id)); s.material.opacity = on ? .95 : .12; s.scale.setScalar(s.userData.k * (1 + .08 * Math.sin(t / 700 + s.userData.k * 3))); });
      lines.material.opacity = hl ? .14 : .4; R.render(sc, cam);
      const r = cv.getBoundingClientRect(); labels.forEach(({ d, n }) => { const v = n.p.clone().project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; d.style.opacity = vis ? (hl && hl !== n.id ? .2 : .9) : 0; d.style.transform = `translate(${(v.x + 1) / 2 * r.width}px,${(1 - v.y) / 2 * r.height}px) translate(-50%,-160%)`; }); };
    requestAnimationFrame(loop); return { stop() { alive = false; ro.disconnect(); R.dispose(); try { R.forceContextLoss(); } catch (e) {} } }; } };

  /* ================= LEBENDE WELT ================= */
  V.welt = { kicker: 'LEBENDE WELT', title: 'Die Erde – jetzt', async mount(el) {
    if (!window.maplibregl) throw new Error('Kartenmodul nicht geladen');
    el.innerHTML = `<div class="lw"><div class="lw-map"></div><div class="lw-layers"></div><div class="lw-side"><h3>Züge ab Bern</h3><div class="lw-trains"><p class="ox-dim">lädt …</p></div></div><div class="lw-pop" hidden></div></div>`;
    const L = { radar: ['Regenradar', 'RainViewer', 1], flights: ['Flüge', 'ADS-B (adsb.lol/adsb.fi)', 1], quakes: ['Erdbeben', 'USGS', 1], news: ['Nachrichten', 'GDELT-Brennpunkte', 1], trains: ['Züge', 'transport.opendata.ch', 1], ships: ['Schiffe', 'AIS', 0], traffic: ['Verkehrsereignisse', 'TomTom', 0] };
    const status = {}; const lay = el.querySelector('.lw-layers'), pop = el.querySelector('.lw-pop');
    const paintL = () => { lay.innerHTML = Object.entries(L).map(([k, [n, q, av]]) => `<button data-lw="${k}" class="${status[k] && status[k].on !== false && av ? 'on' : ''}" ${av ? '' : 'disabled'}><b>${n}</b><small>${status[k] ? tag(status[k].s) : av ? tag('LÄDT') : tag('NICHT EINGERICHTET')} ${esc(status[k] && status[k].d || (av ? q : k === 'ships' ? 'AIS braucht einen kostenlosen Schlüssel (aisstream.io) + Server-Teil – vorbereitet, Freigabe nötig' : 'Ereignis-Abfrage braucht TomTom (Einrichtungszentrum) + Server-Erweiterung'))}</small></button>`).join(''); };
    paintL();
    const night = (() => { const h = +zh(Date.now(), { hour: '2-digit', hour12: false }); return h < 7 || h >= 17; })();
    const map = new maplibregl.Map({ container: el.querySelector('.lw-map'), attributionControl: { compact: true }, center: [7.45, 46.95], zoom: innerWidth < 600 ? 1.6 : 2.2, maxZoom: 12, pitch: 0, renderWorldCopies: false,
      style: { version: 8, projection: { type: 'globe' }, sources: {
        sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar' },
        nl: { type: 'raster', tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png'], tileSize: 256, maxzoom: 8, attribution: 'NASA Black Marble' } },
        layers: [{ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -.2, 'raster-brightness-max': night ? .35 : .9 } }, { id: 'nl', type: 'raster', source: 'nl', paint: { 'raster-opacity': night ? .85 : 0 } }],
        sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 6, .4, 9, 0] } } });
    const ready = new Promise(r => map.on('load', r)); let alive = true, timers = [];
    const icon = (name, draw) => { const c = document.createElement('canvas'); c.width = c.height = 48; draw(c.getContext('2d')); map.addImage(name, c.getContext('2d').getImageData(0, 0, 48, 48), { pixelRatio: 2 }); };
    const fc = f => ({ type: 'FeatureCollection', features: f });
    await ready;
    icon('plane', g => { g.fillStyle = '#ffd27f'; g.translate(24, 24); g.beginPath(); g.moveTo(0, -20); g.lineTo(4, -4); g.lineTo(18, 4); g.lineTo(18, 8); g.lineTo(4, 4); g.lineTo(3, 15); g.lineTo(8, 19); g.lineTo(-8, 19); g.lineTo(-3, 15); g.lineTo(-4, 4); g.lineTo(-18, 8); g.lineTo(-18, 4); g.lineTo(-4, -4); g.closePath(); g.fill(); });
    map.addSource('fl', { type: 'geojson', data: fc([]) }); map.addLayer({ id: 'fl', type: 'symbol', source: 'fl', layout: { 'icon-image': 'plane', 'icon-size': ['interpolate', ['linear'], ['zoom'], 3, .35, 8, .8], 'icon-rotate': ['get', 'tr'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true } });
    map.addSource('eq', { type: 'geojson', data: fc([]) }); map.addLayer({ id: 'eq', type: 'circle', source: 'eq', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 2.5, 3, 7, 16], 'circle-color': '#ff6b5a', 'circle-opacity': .55, 'circle-stroke-color': '#ffb3a8', 'circle-stroke-width': 1 } });
    map.addSource('nw', { type: 'geojson', data: fc([]) }); map.addLayer({ id: 'nw', type: 'circle', source: 'nw', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 5, 40, 18], 'circle-color': '#8fd3ff', 'circle-opacity': .35, 'circle-stroke-color': '#cfeeff', 'circle-stroke-width': 1.5 } });
    const set = (k, s, d) => { status[k] = Object.assign(status[k] || {}, { s, d }); paintL(); };
    // Regenradar
    J('https://api.rainviewer.com/public/weather-maps.json').then(d => { const f = d.radar && d.radar.past && d.radar.past[d.radar.past.length - 1]; if (!f) throw new Error('keine Daten');
      map.addSource('rv', { type: 'raster', tiles: [`${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`], tileSize: 256, maxzoom: 7, attribution: 'RainViewer' }); map.addLayer({ id: 'rv', type: 'raster', source: 'rv', paint: { 'raster-opacity': .7 } }, 'eq');
      set('radar', 'LIVE', 'Stand ' + zh(f.time * 1000, { hour: '2-digit', minute: '2-digit' })); }).catch(e => set('radar', 'OFFLINE', e.message));
    // Flüge (um die Kartenmitte, alle 20 s)
    const flights = async () => { if (!alive) return; const c = map.getCenter(), z = map.getZoom(); if (z < 3.5) { map.getSource('fl').setData(fc([])); set('flights', 'LIVE', 'näher heranzoomen (ab Europa-Ansicht)'); return; }
      try { const d = await J(`${API}flights?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&nm=${z > 7 ? 60 : 250}`, 15000); map.getSource('fl').setData(fc(d.ac.map(a => ({ type: 'Feature', properties: { tr: a.tr || 0, c: a.c, al: a.al, gs: a.gs, t: a.t }, geometry: { type: 'Point', coordinates: [a.lo, a.la] } }))));
        set('flights', 'LIVE', `${d.total} Flugzeuge · ${String(d.quelle || 'ADS-B').split(' ')[0]}`); } catch (e) { set('flights', 'OFFLINE', e.message); } };
    flights(); timers.push(setInterval(flights, 20000)); map.on('moveend', () => { clearTimeout(flights.t); flights.t = setTimeout(flights, 600); });
    // Erdbeben 24 h
    J('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson').then(d => { map.getSource('eq').setData(fc(d.features.map(f => ({ type: 'Feature', properties: { mag: f.properties.mag, place: f.properties.place, time: f.properties.time }, geometry: { type: 'Point', coordinates: f.geometry.coordinates.slice(0, 2) } })))); set('quakes', 'LIVE', d.features.length + ' Beben ab M2.5 in 24 h'); }).catch(e => set('quakes', 'OFFLINE', e.message));
    // Nachrichten-Brennpunkte
    J(API + 'news', 25000).catch(() => new Promise(r => setTimeout(r, 2000)).then(() => J(API + 'news', 25000))).then(d => { const hs = (d.hotspots || []).filter(h => h.lat != null); map.getSource('nw').setData(fc(hs.map(h => ({ type: 'Feature', properties: { n: h.n, count: h.count, headline: h.headline }, geometry: { type: 'Point', coordinates: [h.lon, h.lat] } })))); set('news', 'LIVE', hs.length + ' Brennpunkte'); }).catch(e => set('news', 'OFFLINE', e.message));
    // Züge ab Bern (Fahrplan mit Verspätungen – keine Live-Positionen verfügbar)
    const trains = async () => { try { const d = await J('https://transport.opendata.ch/v1/stationboard?station=Bern&limit=12', 12000); const tb = el.querySelector('.lw-trains');
        tb.innerHTML = d.stationboard.map(s => { const dep = s.stop.departure, del = s.stop.delay; return `<div><b>${esc(zh(dep, { hour: '2-digit', minute: '2-digit' }))}</b><span>${esc(s.category + (s.number || ''))} → ${esc(s.to)}</span><small>${s.stop.platform ? 'Gl. ' + esc(s.stop.platform) : ''}${del ? ` <em>+${del}′</em>` : ''}</small></div>`; }).join('');
        set('trains', 'LIVE', 'Abfahrten Bern mit Verspätung (keine Live-Positionen öffentlich)'); } catch (e) { set('trains', 'OFFLINE', e.message); } };
    trains(); timers.push(setInterval(trains, 60000));
    // Antippen
    map.on('click', e => { const f = map.queryRenderedFeatures(e.point, { layers: ['fl', 'eq', 'nw'] })[0]; if (!f) { pop.hidden = true; return; } const p = f.properties; pop.hidden = false;
      pop.innerHTML = f.layer.id === 'fl' ? `<b>${esc(p.c || 'Flug')}</b><span>${esc(p.t || '')} · ${p.al != null ? Math.round(p.al * .3048) + ' m' : ''} · ${p.gs ? Math.round(p.gs * 1.852) + ' km/h' : ''}</span>${tag('LIVE')}` : f.layer.id === 'eq' ? `<b>Erdbeben M${(+p.mag).toFixed(1)}</b><span>${esc(p.place)} · ${esc(zh(+p.time, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span>${tag('LIVE')}` : `<b>${esc(p.n)}</b><span>${esc(p.headline)}</span>${tag('LIVE')}`; });
    lay.addEventListener('click', e => { const b = e.target.closest('[data-lw]'); if (!b || b.disabled) return; const k = b.dataset.lw, id = { radar: 'rv', flights: 'fl', quakes: 'eq', news: 'nw' }[k]; const st = status[k] || (status[k] = {}); st.on = st.on === false; if (id && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', st.on ? 'visible' : 'none'); if (k === 'trains') el.querySelector('.lw-side').hidden = !st.on; paintL(); });
    // langsamer Anflug auf die Schweiz
    setTimeout(() => alive && map.flyTo({ center: [8.2, 46.8], zoom: innerWidth < 600 ? 4.2 : 4.8, speed: .35, curve: 1.6, essential: true }), 1200);
    return { stop() { alive = false; timers.forEach(clearInterval); map.remove(); } }; } };

  window.UNIVERSE3D = { views: V };
})();
