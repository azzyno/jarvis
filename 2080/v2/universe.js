/* JARVIS OMEGA 2080 · BEYOND REALITY · Universum (Teil 1)
   Gemeinsame Datenbasis, Vollbild-Räume mit räumlichen Übergängen, EVOLUTION (Nutzung lernen), AUTOPILOT (Agenten mit Berechtigungen),
   JARVIS 360 (Lebensübersicht mit Zusammenhängen) und ZEITMASCHINE (persönliche Zeitachse mit nachvollziehbaren Prognosen).
   Grundsatz: nur echte Daten. Fehlt eine Quelle, steht dort ehrlich ANMELDUNG / NICHT EINGERICHTET. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), B = document.body;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const J = (u, ms = 12000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const zh = (d, o) => new Date(d).toLocaleString('de-CH', { timeZone: 'Europe/Zurich', ...o });
  const dayISO = (d = new Date()) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
  const toast = m => window.APP && APP.toast ? APP.toast(m) : console.log(m);
  const authed = () => !!(window.VAULT && VAULT.tok);
  const home = () => ((window.DRIVE && DRIVE.places) || {}).home || null;
  const FIL = () => (window.HUB && HUB.FILIALEN) || [];
  const deg0 = v => { const r = Math.round(v); return String(r === 0 ? 0 : r); };
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  /* ================= Gemeinsame Datenbasis (2 Minuten zwischengespeichert) ================= */
  let DATA = null, DATA_AT = 0, DATA_P = null;
  async function gather(force) {
    if (!force && DATA && Date.now() - DATA_AT < 120e3) return DATA; if (DATA_P) return DATA_P;
    DATA_P = (async () => {
      const prof = LS.get('ox_profile', {}), h = home() || { name: 'Bern', lat: 46.948, lon: 7.4474 };
      const tasks = {
        wx: J(`https://api.open-meteo.com/v1/forecast?latitude=${h.lat}&longitude=${h.lon}&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_sum,snowfall_sum,sunshine_duration,sunrise,sunset&hourly=temperature_2m,precipitation,snowfall,weather_code&timezone=Europe%2FZurich&forecast_days=16`),
        hol: J(`https://date.nager.at/api/v3/PublicHolidays/${new Date().getFullYear()}/CH`).then(async l => new Date().getMonth() >= 10 ? [...l, ...await J(`https://date.nager.at/api/v3/PublicHolidays/${new Date().getFullYear() + 1}/CH`).catch(() => [])] : l),
        mem: authed() ? VAULT.call('list', null, '&alle=1') : Promise.reject(new Error('ANMELDUNG')),
        fin: authed() ? VAULT.call('rec-list', null, '&modul=finanzen') : Promise.reject(new Error('ANMELDUNG')),
        veh: authed() ? VAULT.call('rec-list', null, '&modul=fahrzeuge') : Promise.reject(new Error('ANMELDUNG')),
        ctl: authed() ? VAULT.call('control') : Promise.reject(new Error('ANMELDUNG')),
        setup: authed() ? VAULT.call('setup-status') : Promise.reject(new Error('ANMELDUNG')),
      };
      const keys = Object.keys(tasks), res = await Promise.allSettled(Object.values(tasks)), D = { prof, home: h, src: {} };
      keys.forEach((k, i) => { D[k] = res[i].status === 'fulfilled' ? res[i].value : null; D.src[k] = res[i].status === 'fulfilled' ? 'ok' : String((res[i].reason && res[i].reason.message) || 'Fehler'); });
      D.rem = window.OXI ? OXI.reminders : LS.get('ox_rem', []); D.hints = window.OXI ? OXI.hints : []; D.pulse = window.PULSE ? PULSE.last : null;
      D.hol = (D.hol || []).filter(x => !x.counties || x.counties.includes('CH-BE'));
      DATA = D; DATA_AT = Date.now(); return D;
    })().finally(() => { DATA_P = null; });
    return DATA_P;
  }
  // nächste Arbeitstage laut Plan (Wochentag → Filiale) inkl. Tages-Ansage
  function workdays(D, n = 7) { const out = [], P = (window.DRIVE && DRIVE.places) || {}; for (let i = 0; i < n; i++) { const d = new Date(Date.now() + i * 864e5), iso = dayISO(d), wd = new Date(iso + 'T12:00').getDay();
    const k = P.work && P.work.day === iso ? P.work.k : (D.prof.plan || {})[String(wd)]; if (k) out.push({ iso, wd, k, beginn: D.prof.arbeitsbeginn || '08:00', fil: FIL().find(f => f.k === k) }); } return out; }
  const wxDay = (D, iso) => { const W = D.wx && D.wx.daily; if (!W) return null; const i = W.time.indexOf(iso); if (i < 0) return null; return { min: W.temperature_2m_min[i], max: W.temperature_2m_max[i], regen: W.precipitation_sum[i], schnee: W.snowfall_sum[i], sonne: Math.round(W.sunshine_duration[i] / 3600 * 10) / 10, code: W.weather_code[i], auf: W.sunrise[i], unter: W.sunset[i] }; };
  const morningCold = (D, iso) => { const H = D.wx && D.wx.hourly; if (!H) return null; const v = H.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(iso) && +t.slice(11, 13) >= 5 && +t.slice(11, 13) <= 9).map(([, i]) => i); if (!v.length) return null;
    return { tmin: Math.min(...v.map(i => H.temperature_2m[i])), snow: v.reduce((a, i) => a + H.snowfall[i], 0), wet: H.precipitation.slice(Math.max(0, v[0] - 10), v[0]).reduce((a, b) => a + b, 0) }; };
  async function osrm(a, b) { const k = 'u_rt' + [a.lat, a.lon, b.lat, b.lon].map(x => (+x).toFixed(3)).join(); const c = LS.get(k, null); if (c && Date.now() - c.at < 6 * 3600e3) return c.v;
    const r = await J(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, 10000); const v = r.routes && r.routes[0] ? Math.round(r.routes[0].duration / 60) : null; LS.set(k, { at: Date.now(), v }); return v; }
  async function geo(q) { const c = LS.get('ox_geo', {}); if (c[q]) return c[q]; const r = await J('https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&sr=4326&searchText=' + encodeURIComponent(q), 9000).catch(() => null); const a = r && r.results && r.results[0] && r.results[0].attrs; if (!a) return null; c[q] = { lat: a.lat, lon: a.lon, name: q }; LS.set('ox_geo', c); return c[q]; }

  /* ================= EVOLUTION: lernt, was du wirklich nutzt ================= */
  const EVO = (() => {
    let S = LS.get('evo', { on: true, f: {}, since: Date.now() });
    const save = () => LS.set('evo', S);
    const label = el => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    function rec(key, lbl, act) { if (!key) return; const h = new Date().getHours(), f = S.f[key] || (S.f[key] = { n: 0, l: lbl, a: act, h: Array(24).fill(0), last: 0 }); f.n++; f.h[h]++; f.last = Date.now(); if (lbl) f.l = lbl; if (act) f.a = act; save(); }
    document.addEventListener('click', e => { const el = e.target.closest('[data-act],[data-open-panel],[data-uv],[data-w],[data-gx],[data-gxa]'); if (!el) return;
      const [k, a] = el.dataset.act ? ['act:' + el.dataset.act, { act: el.dataset.act }] : el.dataset.openPanel ? ['panel:' + el.dataset.openPanel, { panel: el.dataset.openPanel }] : el.dataset.uv ? ['uv:' + el.dataset.uv, { uv: el.dataset.uv }] : el.dataset.w ? ['welt:' + el.dataset.w, { w: el.dataset.w }] : ['garage:' + (el.dataset.gx || el.dataset.gxa), { w: 'garage' }];
      rec(k, label(el), a); }, true);
    const score = (f, h) => f.n + 3 * (f.h[h] + .5 * (f.h[(h + 23) % 24] + f.h[(h + 1) % 24])) + (Date.now() - f.last < 864e5 ? 2 : 0);
    function top(n = 4, exclude = []) { const h = new Date().getHours(); return Object.entries(S.f).filter(([k, f]) => !exclude.includes(k) && !k.startsWith('welt:') && f.l && f.n >= 2).sort((a, b) => score(b[1], h) - score(a[1], h)).slice(0, n).map(([k, f]) => ({ k, ...f })); }
    const ALL = [['uv:u360', 'JARVIS 360', { uv: 'u360' }], ['uv:vision', 'Vision', { uv: 'vision' }], ['uv:zeit', 'Zeitmaschine', { uv: 'zeit' }], ['uv:netz', 'Neuronales Netz', { uv: 'netz' }], ['uv:welt', 'Lebende Welt', { uv: 'welt' }], ['uv:auto', 'Autopilot', { uv: 'auto' }], ['welt:garage', 'Garage', { w: 'garage' }], ['panel:setup', 'Einrichtungszentrum', { panel: 'setup' }], ['act:brief', 'Morgenbriefing', { act: 'brief' }], ['panel:memory', 'Gedächtnis', { panel: 'memory' }]];
    function discover() { const unused = ALL.filter(([k]) => !S.f[k]); if (!unused.length) return null; return unused[(+dayISO().replace(/-/g, '')) % unused.length]; }
    function order(root) { if (!S.on || !root) return; const cards = [...root.querySelectorAll(':scope > .ox-card')]; if (cards.length < 3) return;
      const w = c => { const b = c.querySelector('[data-act],[data-open-panel]'); if (!b) return 0; const f = S.f[b.dataset.act ? 'act:' + b.dataset.act : 'panel:' + b.dataset.openPanel]; return f ? f.n : 0; };
      const sorted = cards.map((c, i) => [c, w(c), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]); if (sorted.every(([c], i) => c === cards[i])) return; sorted.forEach(([c]) => root.insertBefore(c, null)); }
    function patterns() { const fs = Object.values(S.f); if (!fs.length) return []; const tot = Array(24).fill(0); fs.forEach(f => f.h.forEach((v, i) => tot[i] += v));
      const seg = [['morgens', 5, 11], ['mittags', 11, 14], ['nachmittags', 14, 18], ['abends', 18, 23], ['nachts', 23, 29]].map(([n, a, b]) => { let s = 0; for (let i = a; i < b; i++) s += tot[i % 24]; return [n, s]; }).sort((a, b) => b[1] - a[1]);
      const out = []; if (seg[0][1]) out.push(`Du nutzt JARVIS vor allem ${seg[0][0]}.`);
      for (const [n, a, b] of [['morgens', 5, 11], ['abends', 18, 23]]) { const f = fs.map(f => [f, f.h.slice(a, b).reduce((x, y) => x + y, 0)]).sort((x, y) => y[1] - x[1])[0]; if (f && f[1] >= 2) out.push(`${n[0].toUpperCase() + n.slice(1)} öffnest du am häufigsten «${f[0].l}».`); }
      return out; }
    return { rec, top, discover, order, patterns, get S() { return S; }, set(on) { S.on = on; save(); }, reset() { S = { on: S.on, f: {}, since: Date.now() }; save(); } };
  })();
  function runShortcut(a) { if (!a) return; if (a.uv) return open(a.uv); if (a.panel && window.OXI) return OXI.openPanel(a.panel); if (a.w && window.RXUI) return RXUI.openWorld(a.w);
    if (a.act) { const b = document.querySelector(`#oxRb [data-act="${CSS.escape(a.act)}"]`); if (b) return b.click(); const [m, arg] = a.act.split(':'); if (m === 'hub' && window.HUB) return HUB.open(arg); if (m === 'live' && window.LIVE_CENTER) return LIVE_CENTER.open(arg); if (m === 'mc' && window.MC) return MC.open(); if (window.RXUI) RXUI.openWorld('life'); } }
  document.addEventListener('click', e => { const b = e.target.closest('[data-evo]'); if (!b) return; try { runShortcut(JSON.parse(b.dataset.evo)); } catch (er) {} });
  function forYouHtml() { const t = EVO.top(4, []), d = EVO.discover(); if (!t.length && !d) return '';
    return `<div class="uv-foryou"><small>FÜR DICH · ${esc(zh(Date.now(), { hour: '2-digit', minute: '2-digit' }))}</small><div>${t.map(f => `<button data-evo='${esc(JSON.stringify(f.a || {}))}'>${esc(f.l)}</button>`).join('')}${d ? `<button class="uv-new" data-evo='${esc(JSON.stringify(d[2]))}'>Neu für dich: ${esc(d[1])}</button>` : ''}</div></div>`; }

  /* ================= Vollbild-Räume: räumlicher Übergang, eigener Hintergrund ================= */
  let cur = null;
  const VIEWS = {};
  function shell() { let L = $('#uv'); if (L) return L; L = document.createElement('section'); L.id = 'uv'; L.hidden = true;
    L.innerHTML = `<div class="uv-bg"></div><header><div><small id="uvK"></small><h2 id="uvT"></h2></div><button id="uvX" aria-label="Schliessen">✕</button></header><div id="uvB"></div>`; document.body.append(L);
    $('#uvX').onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape' && cur) close(); }); return L; }
  async function open(k, from) {
    const V = VIEWS[k] || (window.UNIVERSE3D && UNIVERSE3D.views[k]); if (!V) return toast('Noch nicht verfügbar: ' + k);
    const L = shell(); if (cur && cur.stop) try { cur.stop(); } catch (e) {}
    L.dataset.k = k; $('#uvK').textContent = V.kicker; $('#uvT').textContent = V.title; const body = $('#uvB'); body.innerHTML = '<div class="uv-load"><i></i><span>JARVIS verbindet Daten …</span></div>';
    const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null; L.style.setProperty('--ox', r ? (r.left + r.width / 2) + 'px' : '50%'); L.style.setProperty('--oy', r ? (r.top + r.height / 2) + 'px' : '60%');
    L.hidden = false; L.classList.remove('out'); void L.offsetWidth; L.classList.add('in'); B.classList.add('uv-open'); EVO.rec('uv:' + k, V.title, { uv: k });
    try { cur = (await V.mount(body)) || {}; } catch (e) { body.innerHTML = `<div class="uv-err"><b>Konnte nicht laden</b><p>${esc(e.message)}</p></div>`; cur = {}; }
  }
  function close() { const L = $('#uv'); if (!L || L.hidden) return; if (cur && cur.stop) try { cur.stop(); } catch (e) {} cur = null; L.classList.remove('in'); L.classList.add('out'); B.classList.remove('uv-open'); setTimeout(() => { L.hidden = true; L.classList.remove('out'); $('#uvB').innerHTML = ''; }, 420); }

  /* ================= AUTOPILOT: Agenten mit klaren Berechtigungen ================= */
  const AP = (() => {
    let S = LS.get('ap', { on: {}, log: [], done: {} }); const save = () => LS.set('ap', S);
    const LEVEL = { auto: ['Erledigt selbst', 'nur auf diesem Gerät: Erinnerungen setzen'], melden: ['Meldet nur', 'prüft und informiert, handelt nicht'], frei: ['Braucht deine Freigabe', 'bereitet vor, führt erst nach deinem OK aus'] };
    const RULES = [
      { id: 'glatt', n: 'Glätte-Wächter', d: 'Bei Frost, Glätte oder Schnee am Morgen eines Arbeitstags setzt er eine Erinnerung zum Enteisen – eine Stunde vor Arbeitsbeginn.', lvl: 'auto', need: [] },
      { id: 'abfahrt', n: 'Abfahrts-Coach', d: 'Berechnet für den nächsten Arbeitstag die Abfahrt (Fahrzeit OSRM + Puffer) und erinnert dich zehn Minuten vorher.', lvl: 'auto', need: ['plan', 'home'] },
      { id: 'rechnung', n: 'Rechnungs-Wächter', d: 'Offene Rechnungen, die in drei Tagen fällig sind, bekommen eine Erinnerung. Zahlen tut er nie.', lvl: 'auto', need: ['login'] },
      { id: 'service', n: 'Service-Wächter', d: 'Steht beim Audi ein Service in weniger als 30 Tagen an, schlägt er einen freien Tag mit gutem Wetter vor.', lvl: 'melden', need: ['login'] },
      { id: 'projekte', n: 'Projekt-Wächter', d: 'Fehlgeschlagene Tests bei NEXORA, HEVRA und JARVIS meldet der Engineer-Agent auf dem Server per Push.', lvl: 'melden', need: ['login', 'github'] },
      { id: 'anfragen', n: 'Kundenanfragen NEXORA', d: 'Erkennt neue Anfragen an nexora.swiss@gmail.com. Antworten bereitet er nur als Entwurf vor – senden erst mit deiner Freigabe.', lvl: 'frei', need: ['login', 'gmail'] },
      { id: 'vorlesen', n: 'Morgen-Vorleser', d: 'Beim ersten Öffnen zwischen 5 und 10 Uhr bietet er dir die Entdeckungen des Tages zum Vorlesen an.', lvl: 'auto', need: [] },
    ];
    RULES.forEach(r => { if (S.on[r.id] == null) S.on[r.id] = !['anfragen'].includes(r.id); });
    const log = (rule, text, art = 'ok') => { S.log.unshift({ t: Date.now(), rule, text, art }); S.log = S.log.slice(0, 60); save(); };
    const once = (key, f) => { if (S.done[key]) return false; S.done[key] = Date.now(); const cut = Date.now() - 40 * 864e5; for (const k in S.done) if (S.done[k] < cut) delete S.done[k]; save(); f(); return true; };
    function missing(r, D) { const m = []; for (const n of r.need) { if (n === 'login' && !authed()) m.push('Face ID'); if (n === 'plan' && !Object.keys(D.prof.plan || {}).length) m.push('Arbeitsplan'); if (n === 'home' && !home()) m.push('Zuhause');
      if (n === 'github' && !(D.setup && D.setup.github && D.setup.github.ok)) m.push('GitHub'); if (n === 'gmail' && !(D.setup && D.setup.gmail && D.setup.gmail.ok)) m.push('Gmail'); } return m; }
    const remind = (t, at, why) => { if (!window.OXI) return false; if (new Date(at) < new Date()) return false; OXI.addReminder(t, at, 'Autopilot: ' + why); return true; };
    const atLocal = (iso, hhmm) => { const g = new Date(iso + 'T' + hhmm + ':00'), z = new Date(g.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })), l = new Date(g.toLocaleString('en-US')); return new Date(g.getTime() - (z - l)); };
    async function tick() { const D = await gather(); const wds = workdays(D, 3);
      if (S.on.glatt) for (const w of wds.slice(0, 2)) { const m = morningCold(D, w.iso); if (m && (m.tmin <= .5 || m.snow >= .3)) { const [h, mi] = w.beginn.split(':').map(Number), at = atLocal(w.iso, String(h - 1).padStart(2, '0') + ':' + String(mi).padStart(2, '0'));
        once('glatt' + w.iso, () => { if (remind(m.snow >= .3 ? 'Schnee: früher los und Scheiben räumen' : 'Scheiben enteisen (Frost)', at, `${deg0(m.tmin)}° am Morgen, ${w.k}`)) log('Glätte-Wächter', `Erinnerung für ${WD[w.wd]} ${zh(at, { hour: '2-digit', minute: '2-digit' })} gesetzt (${deg0(m.tmin)}°${m.snow >= .3 ? ', ' + m.snow.toFixed(1) + ' cm Schnee' : ''}).`); }); } }
      if (S.on.abfahrt && home()) { const w = wds.find(x => x.iso !== dayISO() || atLocal(x.iso, x.beginn) > new Date()); if (w && w.fil) { const g = await geo(w.fil.a); const min = g ? await osrm(home(), g).catch(() => null) : null;
        if (min) { const puf = +D.prof.puffer || 10, [h, mi] = w.beginn.split(':').map(Number), start = new Date(atLocal(w.iso, String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0')).getTime() - (min + puf) * 6e4);
          once('abf' + w.iso, () => { if (remind(`Losfahren nach ${w.k}`, new Date(start.getTime() - 10 * 6e4), `${min} min Fahrt + ${puf} min Puffer`)) log('Abfahrts-Coach', `${WD[w.wd]}: Abfahrt ${zh(start, { hour: '2-digit', minute: '2-digit' })} nach ${w.k} (${min} min, OSRM ohne Live-Verkehr). Erinnerung 10 min vorher.`); }); } } }
      if (S.on.rechnung && D.fin) for (const r of (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && !x.data.bezahlt && x.data.faellig)) { const days = (new Date(r.data.faellig) - new Date(dayISO())) / 864e5;
        if (days >= 0 && days <= 3) once('rg' + r.id + r.data.faellig, () => { if (remind(`Rechnung fällig: ${r.data.name || 'Rechnung'}${r.data.betrag ? ' (CHF ' + r.data.betrag + ')' : ''}`, atLocal(dayISO(), '18:00') > new Date() ? atLocal(dayISO(), '18:00') : new Date(Date.now() + 36e5), 'fällig am ' + r.data.faellig)) log('Rechnungs-Wächter', `${r.data.name || 'Rechnung'} fällig am ${zh(r.data.faellig, { day: 'numeric', month: 'long' })} – Erinnerung gesetzt.`); }); }
      if (S.on.service && D.veh) for (const v of (D.veh.eintraege || [])) { const d = v.data || {}, t = d.service_in_tagen; if (t != null && t <= 30) once('sv' + v.id + dayISO().slice(0, 7), () => { const free = bestFreeDay(D); log('Service-Wächter', `${d.fahrzeug || 'Fahrzeug'}: Service in ${t} Tagen.${free ? ' Vorschlag: ' + free.txt + '.' : ''}`, 'info'); }); }
      if (S.on.vorlesen) { const h = +zh(Date.now(), { hour: '2-digit', hour12: false }); if (h >= 5 && h < 10 && window.PULSE && PULSE.last && PULSE.last.items.length) once('vl' + dayISO(), () => { S.offer = dayISO(); save(); log('Morgen-Vorleser', 'Entdeckungen des Tages zum Vorlesen bereitgestellt.', 'info'); }); }
      return S; }
    return { RULES, LEVEL, tick, missing, get S() { return S; }, set(id, on) { S.on[id] = on; save(); }, log };
  })();
  function bestFreeDay(D) { const work = new Set(workdays(D, 8).map(w => w.iso)); let best = null; for (let i = 1; i < 8; i++) { const iso = dayISO(new Date(Date.now() + i * 864e5)); if (work.has(iso)) continue; const w = wxDay(D, iso); if (!w) continue; const s = w.sonne - w.regen * .8 - w.schnee; if (!best || s > best.s) best = { iso, s, w, txt: `${WD[new Date(iso + 'T12:00').getDay()]}, ${w.sonne} h Sonne, ${Math.round(w.max)}°` }; } return best; }
  setTimeout(() => AP.tick().catch(() => {}), 8000); setInterval(() => AP.tick().catch(() => {}), 10 * 60e3); document.addEventListener('pulse', () => AP.tick().catch(() => {}));

  VIEWS.auto = { kicker: 'AUTOPILOT', title: 'Deine Agenten', async mount(el) {
    const draw = async () => { const D = await gather(); const S = AP.S;
      el.innerHTML = `<p class="uv-lead">Jeder Agent hat genau eine Berechtigung. Was er tatsächlich getan hat, steht im Protokoll – nichts wird simuliert.</p>
        ${S.offer === dayISO() && window.PULSE ? `<div class="uv-offer"><b>Guten Morgen, Boss.</b><span>${PULSE.last.items.length} Entdeckungen heute.</span><button class="ox-btn" data-apx="speak">Vorlesen</button></div>` : ''}
        <div class="uv-agents">${AP.RULES.map(r => { const m = AP.missing(r, D), on = S.on[r.id] && !m.length, L = AP.LEVEL[r.lvl];
          return `<article class="uv-ag ${on ? 'on' : ''} lvl-${r.lvl}"><header><i></i><b>${esc(r.n)}</b><label class="uv-sw"><input type="checkbox" data-ap="${r.id}" ${S.on[r.id] ? 'checked' : ''}><span></span></label></header><p>${esc(r.d)}</p>
            <footer><span class="uv-lvl">${esc(L[0])}</span><small>${esc(L[1])}</small>${m.length ? `<em>wartet auf: ${esc(m.join(', '))}</em>` : ''}</footer></article>`; }).join('')}</div>
        <h3 class="uv-h">Protokoll</h3><div class="uv-log">${S.log.length ? S.log.slice(0, 30).map(l => `<div><span>${esc(zh(l.t, { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</span><b>${esc(l.rule)}</b><p>${esc(l.text)}</p></div>`).join('') : '<p class="ox-dim">Noch keine Aktionen. Die Agenten prüfen alle 10 Minuten.</p>'}</div>
        ${D.ctl && D.ctl.protokoll ? `<h3 class="uv-h">Server-Agenten (Hintergrund)</h3><div class="uv-log">${D.ctl.protokoll.slice(0, 12).map(l => `<div><span>${esc(zh(l.zeit, { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</span><b>${esc(l.agent)}</b><p>${esc(l.aktion)} · ${esc(l.ergebnis)}</p></div>`).join('')}</div>` : `<p class="ox-dim">Server-Agenten: ${authed() ? 'Protokoll nicht verfügbar' : 'mit Face ID anmelden, um das Protokoll zu sehen'}.</p>`}
        <button class="ox-btn" data-apx="run">Jetzt prüfen</button>`; };
    const h = async e => { const c = e.target.closest('[data-ap]'), x = e.target.closest('[data-apx]'); if (c) { AP.set(c.dataset.ap, c.checked); draw(); } if (x && x.dataset.apx === 'run') { x.disabled = true; await AP.tick(); draw(); } if (x && x.dataset.apx === 'speak' && window.VOICE) VOICE.say(PULSE.speech()); };
    el.addEventListener('click', h); el.addEventListener('change', h); await draw(); return { stop() {} }; } };

  VIEWS.evo = { kicker: 'EVOLUTION', title: 'JARVIS lernt dich kennen', async mount(el) {
    const draw = () => { const S = EVO.S, fs = Object.entries(S.f).sort((a, b) => b[1].n - a[1].n), max = fs.length ? fs[0][1].n : 1, d = EVO.discover();
      el.innerHTML = `<p class="uv-lead">Nur auf diesem Gerät: welche Bereiche du wann öffnest. Daraus ordnet JARVIS Karten, zeigt «Für dich» und schlägt täglich etwas Neues vor.</p>
        <label class="ox-consent"><input type="checkbox" data-evo-on ${S.on ? 'checked' : ''}> <span><b>Anpassung aktiv</b> – Reihenfolge und Vorschläge folgen deiner Nutzung.</span></label>
        <div class="uv-pat">${EVO.patterns().map(p => `<p>${esc(p)}</p>`).join('') || '<p class="ox-dim">Noch zu wenig Nutzung für Muster.</p>'}</div>
        <div class="uv-bars">${fs.slice(0, 12).map(([k, f]) => `<div><span>${esc(f.l || k)}</span><i style="--w:${(f.n / max * 100).toFixed(0)}%"></i><b>${f.n}</b><svg viewBox="0 0 48 12">${f.h.map((v, i) => `<rect x="${i * 2}" y="${12 - Math.min(12, v * 3)}" width="1.6" height="${Math.min(12, v * 3)}"/>`).join('')}</svg></div>`).join('') || '<p class="ox-dim">Noch keine Daten.</p>'}</div>
        ${d ? `<div class="uv-offer"><b>Neu für dich</b><span>${esc(d[1])} hast du noch nie geöffnet.</span><button class="ox-btn" data-evo='${esc(JSON.stringify(d[2]))}'>Ausprobieren</button></div>` : ''}
        <p class="ox-dim">Seit ${esc(zh(S.since, { day: 'numeric', month: 'long' }))}. <button class="ox-mini" data-evo-reset>Zurücksetzen</button></p>`; };
    el.addEventListener('click', e => { if (e.target.closest('[data-evo-reset]') && confirm('Gelernte Nutzung löschen?')) { EVO.reset(); draw(); } });
    el.addEventListener('change', e => { if (e.target.matches('[data-evo-on]')) { EVO.set(e.target.checked); draw(); } }); draw(); return {}; } };

  /* ================= JARVIS 360: Lebensübersicht mit Zusammenhängen ================= */
  const SECT = [['arbeit', 'Arbeit', '#8fd3ff'], ['termine', 'Termine', '#b4a6ff'], ['finanzen', 'Finanzen', '#7fe3c4'], ['freizeit', 'Freizeit', '#ffbf6b'], ['projekte', 'Projekte', '#e6c47a'], ['mobil', 'Mobilität', '#ff7b7b']];
  async function life360() { const D = await gather(), S = {}, L = []; SECT.forEach(([k]) => S[k] = []);
    const wds = workdays(D, 7), now = new Date();
    if (wds.length) wds.slice(0, 3).forEach(w => S.arbeit.push({ t: `${w.iso === dayISO() ? 'Heute' : WD[w.wd]}: ${w.k}`, s: 'Beginn ' + w.beginn, st: 'DEIN PLAN' })); else S.arbeit.push({ t: 'Kein Arbeitsplan hinterlegt', s: 'Im Gedächtnis eintragen', st: 'NICHT EINGERICHTET', a: { panel: 'memory' } });
    const rem = (D.rem || []).filter(r => !r.erledigt && new Date(r.at) > now).sort((a, b) => new Date(a.at) - new Date(b.at)); rem.slice(0, 4).forEach(r => S.termine.push({ t: r.titel, s: zh(r.at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), st: 'ERINNERUNG' }));
    D.hol.filter(h => { const d = (new Date(h.date) - new Date(dayISO())) / 864e5; return d >= 0 && d <= 21; }).slice(0, 2).forEach(h => S.termine.push({ t: h.localName, s: zh(h.date, { weekday: 'long', day: 'numeric', month: 'long' }), st: 'LIVE' }));
    if (D.setup && D.setup.kalender && D.setup.kalender.ok) S.termine.push({ t: 'Google Kalender verbunden', s: 'Termine im Morgenbriefing', st: 'LIVE' }); else S.termine.push({ t: 'Google Kalender', s: 'Einrichtungszentrum, Schritt 3', st: authed() ? 'NICHT EINGERICHTET' : 'ANMELDUNG', a: { panel: 'setup' } });
    if (D.fin) { const open = (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && !x.data.bezahlt), fix = (D.fin.eintraege || []).filter(x => x.typ === 'fix'); const sum = open.reduce((a, x) => a + (+x.data.betrag || 0), 0);
      S.finanzen.push({ t: `${open.length} offene Rechnung${open.length === 1 ? '' : 'en'}`, s: sum ? 'CHF ' + sum.toFixed(2) : '–', st: 'DEINE DATEN' }); if (fix.length) S.finanzen.push({ t: `${fix.length} Fixkosten`, s: 'CHF ' + fix.reduce((a, x) => a + (+x.data.betrag || 0), 0).toFixed(0) + ' (Summe der Einträge)', st: 'DEINE DATEN' });
      open.filter(x => x.data.faellig).sort((a, b) => a.data.faellig.localeCompare(b.data.faellig)).slice(0, 2).forEach(x => S.finanzen.push({ t: x.data.name || 'Rechnung', s: 'fällig ' + zh(x.data.faellig, { day: 'numeric', month: 'short' }), st: 'DEINE DATEN' })); }
    else S.finanzen.push({ t: 'Finanzen', s: 'Mit Face ID anmelden', st: 'ANMELDUNG', a: { act: 'hub:finanzen' } });
    const free = bestFreeDay(D); if (free) S.freizeit.push({ t: 'Bester freier Tag', s: free.txt, st: 'PROGNOSE' });
    if (D.pulse) D.pulse.items.filter(i => ['sun', 'moon', 'water'].includes(i.ico)).slice(0, 2).forEach(i => S.freizeit.push({ t: i.titel, s: i.text.slice(0, 70), st: i.status }));
    const gh = D.setup && D.setup.github; S.projekte.push({ t: 'NEXORA · HEVRA · JARVIS', s: gh && gh.ok ? 'GitHub verbunden – Engineer-Agent aktiv' : 'Tests und Status mit GitHub-Verbindung', st: gh && gh.ok ? 'LIVE' : authed() ? 'NICHT EINGERICHTET' : 'ANMELDUNG', a: gh && gh.ok ? null : { panel: 'setup' } });
    if (D.ctl && D.ctl.protokoll) { const f = D.ctl.protokoll.find(p => p.agent === 'Engineer'); if (f) S.projekte.push({ t: 'Engineer', s: f.aktion + ' · ' + f.ergebnis, st: 'LIVE' }); }
    S.projekte.push({ t: 'Onlyhair · 4 Filialen', s: 'Business Intelligence', st: authed() ? 'DEINE DATEN' : 'ANMELDUNG', a: { act: 'hub:onlyhair' } });
    if (wds[0]) { const m = morningCold(D, wds[0].iso); if (m) S.mobil.push({ t: `Morgen früh ${deg0(m.tmin)}°`, s: m.snow >= .3 ? m.snow.toFixed(1) + ' cm Schnee' : m.tmin <= .5 ? 'Frost/Glätte möglich' : 'trocken & frostfrei', st: 'LIVE' }); }
    if (D.veh) (D.veh.eintraege || []).slice(0, 2).forEach(v => { const d = v.data || {}; S.mobil.push({ t: d.fahrzeug || 'Fahrzeug', s: [d.km ? d.km + ' km' : '', d.service_in_tagen != null ? 'Service in ' + d.service_in_tagen + ' Tagen' : ''].filter(Boolean).join(' · ') || 'keine Werte erfasst', st: 'DEINE DATEN' }); });
    else S.mobil.push({ t: 'Audi S3 Sportback', s: 'Fahrzeugdaten mit Face ID', st: 'ANMELDUNG', a: { act: 'hub:fahrzeuge' } });
    // Zusammenhänge: konkrete, begründete Verknüpfungen
    for (const w of wds.slice(0, 2)) { const m = morningCold(D, w.iso); if (m && (m.tmin <= .5 || m.snow >= .3)) L.push({ a: 'arbeit', b: 'mobil', t: `${w.iso === dayISO() ? 'Heute' : WD[w.wd]} arbeitest du in ${w.k} – am Morgen ${deg0(m.tmin)}°${m.snow >= .3 ? ' und Schnee' : ''}. Plane 10–15 Minuten mehr ein.`, w: 3 }); }
    if (D.fin) (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && !x.data.bezahlt && x.data.faellig).forEach(x => { const d = (new Date(x.data.faellig) - new Date(dayISO())) / 864e5; if (d >= 0 && d <= 7) L.push({ a: 'finanzen', b: 'termine', t: `${x.data.name || 'Rechnung'} ist in ${Math.round(d)} Tag${Math.round(d) === 1 ? '' : 'en'} fällig${x.data.betrag ? ' (CHF ' + x.data.betrag + ')' : ''}.`, w: 2 }); });
    if (free) L.push({ a: 'freizeit', b: 'arbeit', t: `Dein bester freier Tag diese Woche: ${free.txt}.`, w: 2 });
    if (D.veh) (D.veh.eintraege || []).forEach(v => { const t = v.data && v.data.service_in_tagen; if (t != null && t <= 45 && free) L.push({ a: 'mobil', b: 'freizeit', t: `Service in ${t} Tagen – ${free.txt.split(',')[0]} wäre frei.`, w: 2 }); });
    const hol = D.hol.find(h => { const d = (new Date(h.date) - new Date(dayISO())) / 864e5; return d >= 0 && d <= 10; }); if (hol) L.push({ a: 'termine', b: 'projekte', t: `${hol.localName} (${zh(hol.date, { weekday: 'long', day: 'numeric', month: 'long' })}) – Öffnungszeiten der Filialen prüfen.`, w: 2 });
    if (rem[0] && wds[0] && rem[0].at.slice(0, 10) === wds[0].iso) L.push({ a: 'termine', b: 'arbeit', t: `«${rem[0].titel}» fällt auf deinen Arbeitstag in ${wds[0].k}.`, w: 1 });
    if (D.pulse) D.pulse.items.filter(i => i.ico === 'chart').forEach(i => L.push({ a: 'finanzen', b: 'freizeit', t: i.titel + ' (verzögert)', w: 1 }));
    return { S, L, D }; }
  VIEWS.u360 = { kicker: 'JARVIS 360', title: 'Dein Leben im Überblick', async mount(el) {
    const { S, L, D } = await life360();
    el.innerHTML = `<div class="u360"><canvas class="u360-cv"></canvas><div class="u360-tip"></div></div><div class="u360-links">${L.length ? L.sort((a, b) => b.w - a.w).map(l => { const A = SECT.find(s => s[0] === l.a), Bb = SECT.find(s => s[0] === l.b); return `<div class="u360-l"><span style="--c1:${A[2]};--c2:${Bb[2]}">${esc(A[1])} ↔ ${esc(Bb[1])}</span><p>${esc(l.t)}</p></div>`; }).join('') : '<p class="ox-dim">Heute keine besonderen Zusammenhänge.</p>'}</div>
      <div class="u360-sects">${SECT.map(([k, n, c]) => `<section style="--c:${c}" data-sec="${k}"><h3>${n}</h3>${S[k].map(i => `<div class="u360-i" ${i.a ? `data-evo='${esc(JSON.stringify(i.a))}'` : ''}><b>${esc(i.t)}</b><span>${esc(i.s)}</span>${tag(i.st)}</div>`).join('')}</section>`).join('')}</div>
      <p class="ox-dim">Quellen: Open-Meteo, Nager.Date, OSRM, deine Einträge${authed() ? '' : ' (für Finanzen, Fahrzeuge und Projekte mit Face ID anmelden)'}.</p>`;
    // Räumliche Ansicht: sechs Lebensbereiche auf einer geneigten, rotierenden Bahn; Zusammenhänge als leuchtende Bögen
    const cv = el.querySelector('.u360-cv'), g = cv.getContext('2d'), tip = el.querySelector('.u360-tip'); let rot = 0, drag = null, alive = true, sel = null, vx = 0;
    const size = () => { const q = Math.min(2, devicePixelRatio), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * q; cv.height = h * q; g.setTransform(q, 0, 0, q, 0, 0); }; size(); const ro = new ResizeObserver(size); ro.observe(cv);
    const P = [];
    cv.onpointerdown = e => { drag = e.clientX; vx = 0; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag != null) { vx = (e.clientX - drag) * .008; rot += vx; drag = e.clientX; } };
    cv.onpointerup = e => { const moved = Math.abs(vx) > .01; drag = null; if (moved) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const hit = P.find(p => Math.hypot(p.x - x, p.y - y) < p.r + 10);
      sel = hit ? hit.k : null; if (hit) { const sec = el.querySelector(`[data-sec="${hit.k}"]`); sec && sec.scrollIntoView({ behavior: 'smooth', block: 'center' }); sec && sec.classList.add('flash'); setTimeout(() => sec && sec.classList.remove('flash'), 1200); } };
    const draw = t => { if (!alive) return; requestAnimationFrame(draw); const w = cv.clientWidth, h = cv.clientHeight; g.clearRect(0, 0, w, h); if (drag == null) rot += .0018 + vx * .95, vx *= .95;
      const cx = w / 2, cy = h * .5, R = Math.min(w * .4, h * .62), tilt = .38;
      // Kern
      const cg = g.createRadialGradient(cx, cy, 0, cx, cy, R * .42); cg.addColorStop(0, 'rgba(220,240,255,.95)'); cg.addColorStop(.18, 'rgba(143,211,255,.55)'); cg.addColorStop(1, 'rgba(143,211,255,0)'); g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, R * .42, 0, 7); g.fill();
      g.strokeStyle = 'rgba(143,211,255,.14)'; g.lineWidth = 1; for (const k of [1, .72]) { g.beginPath(); g.ellipse(cx, cy, R * k, R * k * tilt, 0, 0, 7); g.stroke(); }
      P.length = 0; SECT.forEach(([k, n, c], i) => { const a = rot + i / SECT.length * Math.PI * 2, z = Math.sin(a), x = cx + Math.cos(a) * R, y = cy + z * R * tilt, sc = .72 + .28 * (z + 1) / 2; P.push({ k, n, c, x, y, z, r: 16 * sc + Math.min(10, S[k].length * 2) * sc, sc }); });
      // Zusammenhänge
      for (const l of L) { const a = P.find(p => p.k === l.a), b = P.find(p => p.k === l.b); if (!a || !b) continue; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 40 - l.w * 12, gr = g.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, a.c); gr.addColorStop(1, b.c);
        g.strokeStyle = gr; g.globalAlpha = .35 + .25 * Math.sin(t / 500 + l.w); g.lineWidth = 1 + l.w; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); g.stroke();
        const k = (t / 1800 + l.w * .3) % 1, px = (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * mx + k * k * b.x, py = (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * my + k * k * b.y; g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 2.2, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      [...P].sort((a, b) => a.z - b.z).forEach(p => { const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.4); gl.addColorStop(0, p.c + 'cc'); gl.addColorStop(1, p.c + '00'); g.fillStyle = gl; g.beginPath(); g.arc(p.x, p.y, p.r * 2.4, 0, 7); g.fill();
        g.fillStyle = 'rgba(8,12,18,.85)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.strokeStyle = p.c; g.lineWidth = sel === p.k ? 3 : 1.5; g.stroke();
        g.fillStyle = '#fff'; g.font = `600 ${Math.round(12 * p.sc + 1)}px -apple-system,system-ui,sans-serif`; g.textAlign = 'center'; g.fillText(p.n, p.x, p.y + p.r + 16 * p.sc); g.fillStyle = p.c; g.font = `700 ${Math.round(11 * p.sc)}px -apple-system,system-ui,sans-serif`; g.fillText(String(S[p.k].length), p.x, p.y + 4); });
      g.fillStyle = 'rgba(8,12,18,.9)'; g.font = '700 11px -apple-system,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('BOSS', cx, cy + 4); };
    requestAnimationFrame(draw); return { stop() { alive = false; ro.disconnect(); } }; } };

  /* ================= ZEITMASCHINE: Vergangenheit · Jetzt · nachvollziehbare Zukunft ================= */
  function dayLen(d, lat = 46.95) { const n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), decl = 23.44 * Math.sin((2 * Math.PI / 365) * (n - 81)) * Math.PI / 180, ha = Math.acos(Math.max(-1, Math.min(1, (Math.sin(-.833 * Math.PI / 180) - Math.sin(lat * Math.PI / 180) * Math.sin(decl)) / (Math.cos(lat * Math.PI / 180) * Math.cos(decl))))); return 2 * ha * 180 / Math.PI / 15; }
  async function timeline() { const D = await gather(), E = [], now = Date.now(), add = (t, cat, title, sub, st, basis) => E.push({ t: new Date(t).getTime(), cat, title, sub, st, basis });
    // Vergangenheit
    if (D.mem) (D.mem.eintraege || []).forEach(m => add(m.erstellt, 'gedaechtnis', m.thema, m.inhalt.slice(0, 90), m.status === 'gueltig' ? 'GEDÄCHTNIS' : 'ERSETZT'));
    (LS.get('px_hist', [])).forEach(h => add(h.day + 'T12:00', 'pulse', 'Pulse: ' + (h.top || h.mood), (h.items || []).slice(0, 2).join(' · '), 'ARCHIV'));
    (D.rem || []).forEach(r => add(r.at, 'termin', r.titel, r.notiz || '', r.erledigt ? 'ERLEDIGT' : new Date(r.at) < now ? 'VERPASST' : 'GEPLANT'));
    AP.S.log.slice(0, 20).forEach(l => add(l.t, 'agent', l.rule, l.text, 'AUTOPILOT'));
    if (D.ctl && D.ctl.briefings) D.ctl.briefings.forEach(b => add(b.erstellt, 'briefing', (b.art === 'abend' ? 'Abend' : 'Morgen') + '-Briefing', 'vom Server erstellt', 'SERVER'));
    LS.get('mind_changes', []).forEach(c => add(c.t, 'veraenderung', c.text, 'erkannt vom Observer', 'VERÄNDERUNG'));
    LS.get('mind_pred', []).forEach(p => { const d = /^\d{4}-\d{2}-\d{2}$/.test(p.horizon) ? p.horizon + 'T06:00' : null; if (d) add(d, 'prognose', p.title, p.text, 'PROGNOSE', p.basis); });
    // Zukunft
    workdays(D, 14).forEach(w => add(w.iso + 'T' + w.beginn, 'arbeit', 'Arbeit in ' + w.k, 'Beginn ' + w.beginn, 'DEIN PLAN'));
    D.hol.forEach(h => { const t = new Date(h.date + 'T09:00').getTime(); if (t > now - 30 * 864e5 && t < now + 120 * 864e5) add(t, 'termin', h.localName, 'Feiertag Kanton Bern', 'LIVE'); });
    if (D.wx && D.wx.daily) D.wx.daily.time.forEach((iso, i) => { const W = D.wx.daily; const far = i >= 7; add(iso + 'T07:00', 'wetter', `${Math.round(W.temperature_2m_min[i])}° / ${Math.round(W.temperature_2m_max[i])}°`, [W.snowfall_sum[i] >= .5 ? W.snowfall_sum[i].toFixed(1) + ' cm Schnee' : '', W.precipitation_sum[i] >= 1 ? W.precipitation_sum[i].toFixed(0) + ' mm Niederschlag' : '', Math.round(W.sunshine_duration[i] / 3600) + ' h Sonne'].filter(Boolean).join(' · '), far ? 'PROGNOSE' : 'LIVE', far ? 'Open-Meteo, ab Tag 8 deutlich unsicher' : 'Open-Meteo'); });
    if (D.fin) { (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && x.data.faellig && !x.data.bezahlt).forEach(x => add(x.data.faellig + 'T09:00', 'finanzen', x.data.name || 'Rechnung', x.data.betrag ? 'CHF ' + x.data.betrag : '', 'DEINE DATEN'));
      const fix = (D.fin.eintraege || []).filter(x => x.typ === 'fix' && (!x.data.intervall || x.data.intervall === 'monatlich')); if (fix.length) { const n = new Date(); const t = new Date(n.getFullYear(), n.getMonth() + 1, 1, 9); add(t, 'finanzen', `Fixkosten ${t.toLocaleString('de-CH', { month: 'long' })}: CHF ${fix.reduce((a, x) => a + (+x.data.betrag || 0), 0).toFixed(0)}`, `${fix.length} monatliche Posten`, 'PROGNOSE', 'Summe deiner monatlichen Fixkosten-Einträge'); } }
    // Astronomie: Tageslänge, Wende, Mond
    const today = new Date(), dl0 = dayLen(today); let turn = null; for (let i = 1; i < 200; i++) { const d = new Date(Date.now() + i * 864e5), a = dayLen(d), b = dayLen(new Date(d.getTime() + 864e5)); if ((dl0 < dayLen(new Date(Date.now() + 864e5))) !== (a < b)) { turn = d; break; } }
    if (turn) add(turn.getTime(), 'himmel', dl0 < dayLen(new Date(Date.now() + 864e5)) ? 'Sommersonnenwende' : 'Wintersonnenwende', `Ab hier werden die Tage ${dayLen(new Date(turn.getTime() + 864e5)) > dayLen(turn) ? 'wieder länger' : 'kürzer'}.`, 'BERECHNUNG', 'Sonnenstand für Bern (Näherung ±2 Min)');
    for (const k of [30, 60, 90]) { const d = new Date(Date.now() + k * 864e5), dl = dayLen(d); add(d.getTime(), 'himmel', `Tageslänge ${Math.floor(dl)} h ${Math.round(dl % 1 * 60)} min`, `${dl > dl0 ? '+' : ''}${Math.round((dl - dl0) * 60)} min gegenüber heute`, 'BERECHNUNG', 'Sonnenstand für Bern'); }
    if (window.PULSE) { const syn = 29.530588853; for (let i = 0; i < 90; i++) { const d = new Date(Date.now() + i * 864e5), m = PULSE.moon(d), n = PULSE.moon(new Date(d.getTime() + 864e5)); if (m.f < .5 && n.f >= .5) add(d.getTime(), 'himmel', 'Vollmond', '', 'BERECHNUNG', 'Mondphase (±1 Tag)'); if (m.f > .9 && n.f < .1) add(d.getTime(), 'himmel', 'Neumond', 'dunkelster Sternenhimmel', 'BERECHNUNG', 'Mondphase (±1 Tag)'); } }
    return E.sort((a, b) => a.t - b.t); }
  const CAT = { veraenderung: ['Veränderung', '#ff9fc8'], prognose: ['Prognose', '#ff7b7b'], gedaechtnis: ['Gedächtnis', '#b4a6ff'], pulse: ['Pulse', '#8fd3ff'], termin: ['Termine', '#ffbf6b'], agent: ['Autopilot', '#7fe3c4'], briefing: ['Briefing', '#8fd3ff'], arbeit: ['Arbeit', '#e6c47a'], wetter: ['Wetter', '#9fc4ff'], finanzen: ['Finanzen', '#7fe3c4'], himmel: ['Himmel', '#d9a8ff'] };
  VIEWS.zeit = { kicker: 'ZEITMASCHINE', title: 'Deine Zeitachse', async mount(el) {
    const E = await timeline(); let scale = 'woche';
    const SC = { tag: 1.3 * 864e5, woche: 5 * 864e5, monat: 24 * 864e5, jahr: 220 * 864e5 };
    el.innerHTML = `<div class="tm-ctl">${Object.keys(SC).map(k => `<button data-tm="${k}" class="${k === scale ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}<button data-tm="jetzt">Jetzt</button></div>
      <div class="tm-legend">${Object.entries(CAT).map(([k, [n, c]]) => `<span style="--c:${c}">${n}</span>`).join('')}</div>
      <div class="tm-stage"><div class="tm-track"></div><div class="tm-now"><span>JETZT</span></div></div>
      <div class="tm-detail"><p class="ox-dim">Ziehen zum Reisen · Tippen für Details. Vergangenheit aus deinen Daten, Zukunft aus Plan, Prognosen und Berechnungen – jede Prognose nennt ihre Grundlage.</p></div>`;
    const st = el.querySelector('.tm-stage'), tr = el.querySelector('.tm-track'), det = el.querySelector('.tm-detail'); let off = 0, drag = null, vel = 0, alive = true;
    const lanes = Object.keys(CAT);
    tr.innerHTML = E.map((e, i) => `<article class="tm-e" data-i="${i}" style="--c:${CAT[e.cat][1]}"><small>${esc(zh(e.t, { weekday: 'short', day: 'numeric', month: 'short' }))}${new Date(e.t).getHours() ? ' · ' + esc(zh(e.t, { hour: '2-digit', minute: '2-digit' })) : ''}</small><b>${esc(e.title)}</b>${e.sub ? `<span>${esc(e.sub)}</span>` : ''}<em>${esc(e.st)}</em></article>`).join('');
    const els = [...tr.children];
    const layout = () => { const W = st.clientWidth, H = st.clientHeight, span = SC[scale], ppx = W * .9 / span, now = Date.now(), rows = [], RH = 96, CW = W < 600 ? 88 : 112, maxRows = Math.max(2, Math.floor((H - 40) / RH));
      els.forEach((n, i) => { const e = E[i], x = W / 2 + (e.t - now) * ppx + off, d = (x - W / 2) / W; const vis = x > -260 && x < W + 260; n.style.display = vis ? '' : 'none'; if (!vis) return;
        let r = rows.findIndex(end => end < x - CW); if (r < 0) { r = rows.length < maxRows ? rows.length : rows.indexOf(Math.min(...rows)); } rows[r] = x + CW; const y = 30 + r * RH;
        const z = -Math.abs(d) * 260, ry = -d * 28, fut = e.t > now; n.style.transform = `translate3d(${x - CW}px,${y}px,${z}px) rotateY(${ry}deg)`; n.style.width = CW * 2 - 8 + 'px'; n.style.opacity = Math.max(.15, 1 - Math.abs(d) * 1.1); n.classList.toggle('fut', fut); }); };
    const loop = () => { if (!alive) return; requestAnimationFrame(loop); if (drag == null && Math.abs(vel) > .1) { off += vel; vel *= .93; } layout(); };
    st.onpointerdown = e => { drag = e.clientX; vel = 0; st.setPointerCapture(e.pointerId); }; st.onpointermove = e => { if (drag == null) return; vel = e.clientX - drag; off += vel; drag = e.clientX; }; st.onpointerup = () => { drag = null; };
    st.addEventListener('wheel', e => { e.preventDefault(); off -= (e.deltaX || e.deltaY); }, { passive: false });
    tr.addEventListener('click', e => { const a = e.target.closest('.tm-e'); if (!a) return; const x = E[+a.dataset.i]; det.innerHTML = `<div class="tm-card" style="--c:${CAT[x.cat][1]}"><small>${esc(CAT[x.cat][0])} · ${esc(zh(x.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</small><b>${esc(x.title)}</b><p>${esc(x.sub || '')}</p>${tag(x.st)}${x.basis ? `<p class="ox-dim">Grundlage: ${esc(x.basis)}</p>` : ''}</div>`; });
    el.querySelector('.tm-ctl').addEventListener('click', e => { const b = e.target.closest('[data-tm]'); if (!b) return; if (b.dataset.tm === 'jetzt') { off = 0; vel = 0; return; } scale = b.dataset.tm; off = 0; el.querySelectorAll('[data-tm]').forEach(x => x.classList.toggle('on', x === b)); });
    loop(); return { stop() { alive = false; } }; } };

  /* ================= Hub: Welt «Universum» ================= */
  const TILES = [['mind', 'JARVIS denkt', 'Das Lagebild: was sich verändert hat, was kommt, was ich entdeckt habe und was die Nachtwache geprüft hat.'], ['proto', 'Befehlsprotokoll', 'Ein Satz, ein ganzer Auftrag: JARVIS plant die Schritte, holt echte Daten und fasst zusammen.'], ['sim', 'Simulationslabor', 'Umzug, Anschaffung, Sparen, Geschäftsprojekt, Alltag – nachvollziehbar gerechnet, als Prognose.'], ['cinema', 'Cinema Engine', 'Kameraflüge mit Titeln – täglich eine andere Sequenz, dazu dein Morgenfilm.'], ['explore', 'Weltentdecker', 'Jeder Ort der Erde: Anflug in 3D, Geschichte, Wetter, Ortszeit und aktuelle Nachrichten.'], ['u360', 'JARVIS 360', 'Dein Leben im Überblick – Arbeit, Termine, Finanzen, Freizeit, Projekte und ihre Zusammenhänge.'], ['vision', 'Vision', 'Kamera auf etwas richten und fragen. JARVIS erkennt Objekte, Texte und Orte.'],
    ['zeit', 'Zeitmaschine', 'Vergangenes, Jetzt und nachvollziehbare Prognosen auf einer räumlichen Zeitachse.'], ['netz', 'Neuronales Netz', 'Dein Gedächtnis, deine Projekte und ihre Verbindungen in 3D.'],
    ['welt', 'Lebende Welt', 'Flüge, Regenradar, Erdbeben, Nachrichten und Züge – live auf dem Globus.'], ['auto', 'Autopilot', 'Agenten mit klaren Berechtigungen – überwachen, vorbereiten, erledigen.'], ['evo', 'Evolution', 'JARVIS lernt, was du nutzt, und passt sich an.'], ['replay', 'Replay', 'Vergangene Tage nochmal erleben – mit Wetter, Ereignissen und deiner Entwicklung.']];
  function hubHtml() { const a = AP.S, done = a.log.filter(l => Date.now() - l.t < 864e5).length;
    return `<section class="uv-hub">${forYouHtml()}<div class="uv-tiles">${TILES.map(([k, n, d], i) => `<button class="uv-tile" data-uv="${k}" style="--i:${i}"><canvas data-art="uv-${k}"></canvas><b>${n}</b><span>${d}</span>${k === 'auto' ? `<em>${done} Aktion${done === 1 ? '' : 'en'} heute</em>` : ''}</button>`).join('')}</div></section>`; }
  document.addEventListener('click', e => { const t = e.target.closest('[data-uv]'); if (t) open(t.dataset.uv, t); });
  // Vorschau-Animationen der Kacheln (Canvas, nur sichtbar)
  const ART = {
    'uv-u360': (g, w, h, t) => { const cx = w / 2, cy = h / 2; for (let i = 0; i < 6; i++) { const a = t * .4 + i / 6 * 6.283, x = cx + Math.cos(a) * w * .32, y = cy + Math.sin(a) * h * .22; g.strokeStyle = 'rgba(143,211,255,.25)'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); g.fillStyle = ['#8fd3ff', '#b4a6ff', '#7fe3c4', '#ffbf6b', '#e6c47a', '#ff7b7b'][i]; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); },
    'uv-vision': (g, w, h, t) => { const s = Math.min(w, h) * .32, cx = w / 2, cy = h / 2; g.strokeStyle = 'rgba(127,227,196,.8)'; g.lineWidth = 2; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + dx * s, cy + dy * s * .6 - dy * 10); g.lineTo(cx + dx * s, cy + dy * s * .6); g.lineTo(cx + dx * s - dx * 14, cy + dy * s * .6); g.stroke(); } const y = cy - s * .6 + ((t * .5) % 1) * s * 1.2; g.strokeStyle = 'rgba(127,227,196,.5)'; g.beginPath(); g.moveTo(cx - s, y); g.lineTo(cx + s, y); g.stroke(); },
    'uv-zeit': (g, w, h, t) => { g.strokeStyle = 'rgba(255,191,107,.5)'; g.beginPath(); g.moveTo(0, h * .6); g.lineTo(w, h * .6); g.stroke(); for (let i = 0; i < 9; i++) { const x = ((i * 50 - t * 30) % (w + 50) + w + 50) % (w + 50) - 25; g.fillStyle = `rgba(255,191,107,${.3 + .7 * (1 - Math.abs(x - w / 2) / (w / 2))})`; g.fillRect(x - 10, h * .6 - 18 - (i % 3) * 8, 20, 12); } g.fillStyle = '#fff'; g.fillRect(w / 2 - 1, h * .2, 2, h * .6); },
    'uv-netz': (g, w, h, t) => { const n = 14; const P = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + t * .2, r = (i % 4 + 1) / 4 * Math.min(w, h) * .38; P.push([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * .6]); } g.strokeStyle = 'rgba(180,166,255,.25)'; P.forEach((p, i) => P.forEach((q, j) => { if (j > i && (i + j) % 3 === 0) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } })); P.forEach(p => { g.fillStyle = '#d9cfff'; g.beginPath(); g.arc(p[0], p[1], 2.5, 0, 7); g.fill(); }); },
    'uv-welt': (g, w, h, t) => { const r = Math.min(w, h) * .36, cx = w / 2, cy = h / 2; const gr = g.createRadialGradient(cx - r * .3, cy - r * .3, 0, cx, cy, r); gr.addColorStop(0, '#2f6fa8'); gr.addColorStop(1, '#071a2c'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { const a = t * (.3 + i * .07) + i; g.fillStyle = '#ffd27f'; g.beginPath(); g.arc(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * .5, 2, 0, 7); g.fill(); } },
    'uv-auto': (g, w, h, t) => { for (let i = 0; i < 7; i++) { const x = w * .15 + i * w * .7 / 6, on = (Math.floor(t * 1.5) + i) % 4 === 0; g.fillStyle = on ? '#7fe3c4' : 'rgba(127,227,196,.25)'; g.beginPath(); g.arc(x, h / 2, on ? 6 : 4, 0, 7); g.fill(); } g.strokeStyle = 'rgba(127,227,196,.3)'; g.beginPath(); g.moveTo(w * .15, h / 2); g.lineTo(w * .85, h / 2); g.stroke(); },
    'uv-proto': (g, w, h, t) => { const n = 5, x0 = w * .14, x1 = w * .86; g.strokeStyle = 'rgba(143,211,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, h * .5); g.lineTo(x1, h * .5); g.stroke(); const k = (t * .35) % 1;
      for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1), done = i / (n - 1) <= k; g.fillStyle = done ? 'rgba(220,240,255,.95)' : 'rgba(143,211,255,.25)'; g.beginPath(); g.arc(x, h * .5, done ? 4 : 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(220,240,255,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, h * .5); g.lineTo(x0 + (x1 - x0) * k, h * .5); g.stroke(); },
    'uv-sim': (g, w, h, t) => { const pts = 40; for (const [k, a] of [[.18, .25], [0, .55], [-.14, .25]]) { g.strokeStyle = `rgba(255,191,107,${a})`; g.lineWidth = k ? 1 : 2; g.beginPath();
        for (let i = 0; i <= pts; i++) { const x = w * .1 + w * .8 * i / pts, p = i / pts, y = h * .72 - h * .42 * p * (1 + k * p * 2) + Math.sin(p * 9 + t) * 2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(w * .1, h * .72); g.lineTo(w * .9, h * .72); g.stroke(); },
    'uv-cinema': (g, w, h, t) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2740'); gr.addColorStop(.6, '#c77a4a'); gr.addColorStop(1, '#2a1a1a'); g.globalAlpha = .55; g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
      g.fillStyle = 'rgba(10,12,18,.9)'; g.beginPath(); g.moveTo(0, h * .78); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * .62 - Math.abs(Math.sin(x * .02 + 1)) * h * .18 - Math.sin(x * .07) * 4); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h * .12); g.fillRect(0, h * .88, w, h * .12); },
    'uv-explore': (g, w, h, t) => { const r = Math.min(w, h) * .34, cx = w / 2, cy = h / 2; g.strokeStyle = 'rgba(127,227,196,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(cx, cy, r * Math.abs(Math.cos(t * .3 + i * .6)), r, 0, 0, 7); g.globalAlpha = .35; g.stroke(); g.globalAlpha = 1; }
      const a = t * .5; g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(cx + Math.cos(a) * r * .55, cy - r * .25, 3.5, 0, 7); g.fill(); },
    'uv-mind': (g, w, h, t) => { const cx = w / 2, cy = h * .45, R = Math.min(w, h) * .2; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(200,190,255,${.4 - i * .1})`; g.beginPath(); g.ellipse(cx, cy, R * (1.6 + i * .35), R * (.5 + i * .12), t * .3 + i, 0, 7); g.stroke(); } const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(150,130,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * (1 + .06 * Math.sin(t * 2)), 0, 7); g.fill(); },
    'uv-replay': (g, w, h, t) => { for (let i = 0; i < 12; i++) { const x = w * .1 + i * w * .07, hh = h * (.15 + .35 * Math.abs(Math.sin(i * 1.3 + t * .8))); g.fillStyle = `rgba(255,159,200,${.3 + .5 * (i / 12)})`; g.fillRect(x, h * .7 - hh, w * .04, hh); } g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(w * .1 + ((t * .15) % 1) * w * .8, h * .2); g.lineTo(w * .1 + ((t * .15) % 1) * w * .8, h * .75); g.stroke(); },
    'uv-evo': (g, w, h, t) => { g.strokeStyle = 'rgba(255,123,180,.7)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 4) { const y = h * .75 - (x / w) * h * .45 + Math.sin(x * .05 + t * 2) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); },
  };
  const arts = new Set(); const io = new IntersectionObserver(es => es.forEach(e => { e.target._v = e.isIntersecting; }));
  let lastP = 0, lastScan = 0; (function paint(now) { requestAnimationFrame(paint); if (document.hidden || now - lastP < 33) return; lastP = now; if (now - lastScan > 500) { lastScan = now; document.querySelectorAll('canvas[data-art^="uv-"]').forEach(c => { if (!arts.has(c)) { arts.add(c); io.observe(c); } }); } for (const c of arts) { if (!c.isConnected) { arts.delete(c); continue; } if (!c._v) continue; const w = c.clientWidth, h = c.clientHeight, q = Math.min(2, devicePixelRatio); if (c.width !== (w * q | 0)) { c.width = w * q | 0; c.height = h * q | 0; } const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h); ART[c.dataset.art] && ART[c.dataset.art](g, w, h, now / 1000); } })(0);
  // Pulse-Archiv für die Zeitmaschine (ein Eintrag pro Tag)
  document.addEventListener('pulse', e => { const L = e.detail; if (!L) return; const H = LS.get('px_hist', []); if (H.some(h => h.day === L.day)) return; H.push({ day: L.day, mood: L.mood, top: L.items[0] && L.items[0].titel, items: L.items.slice(0, 4).map(i => i.titel) }); LS.set('px_hist', H.slice(-400)); });

  // Sprachbefehle: «öffne Vision», «Zeitmaschine», «zeig mein Netz», «Autopilot» …
  const prevL = window.AE_LOCAL; window.AE_LOCAL = async text => { const t = text.toLowerCase();
    const M = [[/vision|kamera|was siehst du/, 'vision', 'Vision aktiv. Richte die Kamera aus, Boss.'], [/zeitmaschine|zeitachse|zeitreise/, 'zeit', 'Deine Zeitachse.'], [/neuronal|mein netz|gedächtnis.*3d/, 'netz', 'Dein Netz.'], [/lebende welt|live.?welt|flugbewegungen|regenradar/, 'welt', 'Die Erde, jetzt.'], [/autopilot|agenten/, 'auto', 'Deine Agenten.'], [/evolution|was hast du gelernt/, 'evo', 'Das habe ich über deine Nutzung gelernt.'], [/360|überblick|mein leben/, 'u360', 'Dein Leben im Überblick.']];
    for (const [re, k, say] of M) if (re.test(t) && t.split(' ').length <= 6) { open(k); return say; } return prevL ? prevL(text) : null; };
  // Welt neu zeichnen, falls sie schon vor dem Laden dieses Moduls geöffnet war
  setTimeout(() => { const w = B.dataset.world; if (['uni', 'intel'].includes(w) && window.RXUI) RXUI.openWorld(w); }, 0);
  window.UNIVERSE = { open, close, hubHtml, forYouHtml, gather, EVO, AP, VIEWS, life360, timeline, workdays, wxDay, morningCold, bestFreeDay, osrm, geo, dayISO, CAT };
})();
