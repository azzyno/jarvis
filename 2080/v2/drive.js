/* JARVIS · Tagesassistent: Sprachnavigation, Fahrmodus, Morgen-Briefing, Wetter-Prognose
   Echte Quellen: Open-Meteo (Wetter/Prognose), geo.admin.ch + Photon (Orte), OSRM (Strecke), JARVIS-Server /api/route
   (TomTom-Live-Verkehr nur falls dort eingerichtet, ÖV live, Apple-Karten-Link). Nichts wird erfunden – fehlt etwas, sagt JARVIS es. */
(() => {
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const $ = s => document.querySelector(s);
  const T = (u, ms = 9000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) });
  const hhmm = d => d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
  const toast = m => window.APP && APP.toast && APP.toast(m);

  /* ---------- Persönliche Orte (nur auf diesem Gerät gespeichert) ---------- */
  const P = (() => { try { return JSON.parse(localStorage.getItem('ae_places') || '{}'); } catch (e) { return {}; } })();
  const saveP = () => { try { localStorage.setItem('ae_places', JSON.stringify(P)); } catch (e) {} };
  const filialen = () => (window.HUB && HUB.FILIALEN) || [];
  function todayWork() { const d = new Date().toISOString().slice(0, 10); if (P.work && P.work.day === d) return P.work.k; const pl = window.OXI && OXI.profile && OXI.profile.plan; return (pl && pl[String(new Date().getDay())]) || null; }

  /* ---------- Orte finden ---------- */
  async function geocode(q) {
    q = q.trim().replace(/[.!?]+$/, '');
    const low = q.toLowerCase();
    if (/^(nach )?hause|zuhause|heim$/.test(low)) { if (P.home) return P.home; throw new Error('NOHOME'); }
    if (/^(der |die |zur )?arbeit|filiale|geschäft|salon$/.test(low)) { const k = todayWork(); if (!k) throw new Error('NOWORK'); q = filialen().find(f => f.k === k).a; }
    const fil = filialen().find(f => low.includes(f.k.toLowerCase()) && /filiale|onlyhair|salon|arbeit|geschäft/.test(low)); if (fil) q = fil.a;
    try {
      const r = await T('https://api3.geo.admin.ch/rest/services/ech/SearchServer?type=locations&limit=1&origins=address,gg25,zipcode,gazetteer&searchText=' + encodeURIComponent(q), 6000);
      const a = (await r.json()).results?.[0]?.attrs;
      if (a && isFinite(a.lat)) return { name: String(a.label || q).replace(/<[^>]*>/g, ''), lat: +a.lat, lon: +a.lon, quelle: 'swisstopo' };
    } catch (e) {}
    const r = await T('https://photon.komoot.io/api/?limit=1&lang=de&q=' + encodeURIComponent(q), 7000);
    const f = (await r.json()).features?.[0]; if (!f) throw new Error('Ort nicht gefunden: ' + q);
    const p = f.properties; return { name: [p.name, p.city || p.state, p.country].filter(Boolean).join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], quelle: 'OpenStreetMap' };
  }
  const here = () => new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ name: 'Dein Standort', lat: p.coords.latitude, lon: p.coords.longitude, gps: true }), () => res(null), { enableHighAccuracy: false, timeout: 7000, maximumAge: 120000 });
  });

  /* ---------- Wetter + Prognose (Open-Meteo) ---------- */
  const WMO = c => c >= 95 ? 'Gewitter' : c >= 85 ? 'Schneeschauer' : c >= 80 ? 'Regenschauer' : c >= 71 ? 'Schneefall' : c >= 66 ? 'gefrierender Regen' : c >= 61 ? 'Regen' : c >= 56 ? 'gefrierender Niesel' : c >= 51 ? 'Nieselregen' : c >= 45 ? 'Nebel' : c >= 3 ? 'bedeckt' : c >= 1 ? 'teils bewölkt' : 'klar';
  const fcCache = {};
  async function forecast(lat, lon) {
    const k = lat.toFixed(2) + lon.toFixed(2); if (fcCache[k] && Date.now() - fcCache[k].at < 15 * 60e3) return fcCache[k].d;
    const r = await T(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,visibility,wind_speed_10m&hourly=temperature_2m,apparent_temperature,precipitation,precipitation_probability,snowfall,weather_code,visibility,dew_point_2m,wind_gusts_10m,cloud_cover&timezone=Europe%2FZurich&forecast_days=2`, 9000);
    if (!r.ok) throw new Error('Open-Meteo ' + r.status);
    const d = await r.json(); d.at = Date.now(); fcCache[k] = { at: Date.now(), d }; return d;
  }
  function hourIdx(d, date) { const s = date.toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).slice(0, 13).replace(' ', 'T'); return d.hourly.time.findIndex(t => t.startsWith(s)); }
  function dayFacts(d) {
    const now = new Date(), i0 = Math.max(0, hourIdx(d, now)), H = d.hourly, at = h => { const t = new Date(now); t.setHours(h, 0, 0, 0); const i = hourIdx(d, t); return i >= 0 ? Math.round(H.temperature_2m[i]) : null; };
    const wet = j => H.precipitation[j] >= .2 || H.snowfall[j] > 0;
    let rainStart = null, rainEnd = null;
    for (let j = i0; j < Math.min(H.time.length, i0 + 24); j++) { if (wet(j) && rainStart == null) rainStart = j; if (rainStart != null && !wet(j)) { rainEnd = j; break; } }
    const nowWet = wet(i0);
    const ice = H.time.slice(i0, i0 + 12).some((_, k) => { const j = i0 + k; return H.temperature_2m[j] <= 1 && (wet(j) || H.dew_point_2m[j] >= H.temperature_2m[j] - .5); });
    const snow = H.snowfall.slice(i0, i0 + 24).reduce((a, b) => a + b, 0);
    const fog = d.current.visibility != null && d.current.visibility < 1000;
    const gust = Math.max(...H.wind_gusts_10m.slice(i0, i0 + 24));
    // Tagesverlauf in vier Abschnitten (heute, ab der aktuellen Stunde): Temperaturspanne, Niederschlag, Wetter
    const today = H.time[i0].slice(0, 10), blocks = [['Morgen', 6, 10], ['Mittag', 11, 14], ['Nachmittag', 15, 17], ['Abend', 18, 22]].map(([n, a, b]) => {
      const js = H.time.map((t, j) => j).filter(j => H.time[j].slice(0, 10) === today && +H.time[j].slice(11, 13) >= a && +H.time[j].slice(11, 13) <= b && j >= i0 - 1); if (!js.length) return null;
      const T = js.map(j => H.temperature_2m[j]), pr = js.reduce((x, j) => x + H.precipitation[j], 0), sn = js.reduce((x, j) => x + H.snowfall[j], 0), pp = Math.max(...js.map(j => H.precipitation_probability[j] || 0));
      const codes = js.map(j => H.weather_code[j]).sort((x, y) => y - x); return { n, min: Math.round(Math.min(...T)), max: Math.round(Math.max(...T)), mm: Math.round(pr * 10) / 10, cm: Math.round(sn * 10) / 10, pp, w: WMO(codes[Math.floor(codes.length / 3)]) }; }).filter(Boolean);
    return { blocks, now: Math.round(d.current.temperature_2m), feels: Math.round(d.current.apparent_temperature), word: WMO(d.current.weather_code), t7: at(7), t12: at(12), t18: at(18),
      rainStart: rainStart != null ? H.time[rainStart].slice(11, 16) : null, rainEnd: rainEnd != null ? H.time[rainEnd].slice(11, 16) : null, nowWet, ice, snow: Math.round(snow * 10) / 10, fog, gust: Math.round(gust), vis: d.current.visibility };
  }

  /* ---------- Route ---------- */
  async function route(dest, opts = {}) {
    const ziel = await geocode(dest);
    const start = (opts.fromHome && P.home) || (await here()) || P.home || { name: 'Bern (Standard)', lat: 46.948, lon: 7.4474 };
    const [osrm, srv, fc] = await Promise.all([
      T(`https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${ziel.lon},${ziel.lat}?overview=full&geometries=geojson&alternatives=true`, 10000).then(r => r.json()).catch(() => null),
      T(`${API}route?to=${encodeURIComponent(ziel.name)}&lat=${start.lat}&lon=${start.lon}`, 12000).then(r => r.ok ? r.json() : null).catch(() => null),
      forecast(ziel.lat, ziel.lon).catch(() => null),
    ]);
    const rs = (osrm && osrm.routes) || []; if (!rs.length && !srv) throw new Error('Keine Route gefunden');
    const main = rs[0], live = srv && srv.verkehr;
    const min = live ? live.minuten_mit_verkehr : main ? Math.round(main.duration / 60) : srv.auto && srv.auto.minuten_ohne_verkehr;
    const km = main ? Math.round(main.distance / 100) / 10 : srv.auto && srv.auto.km;
    const pdt = x => new Date(String(x).replace(/([+-]\d{2})(\d{2})$/, '$1:$2')).getTime();
    let oev = await oevDirect(start, ziel).catch(() => []); if (!oev.some(c => c.ab && pdt(c.ab) > Date.now() - 6e4)) oev = (srv && srv.oev) || [];   /* eigene Abfrage bevorzugt Bahnhöfe; Serverdaten als Rückfall */   // keine kommende Verbindung (leer oder veraltet) → direkt und frisch abfragen   // Server lieferte keine ÖV-Daten → direkt bei transport.opendata.ch fragen
    const s = `${start.lat},${start.lon}`, z = `${ziel.lat},${ziel.lon}`;
    return { start, ziel, min, km, live: !!live, stau: live ? live.stau_minuten : null, arrive: new Date(Date.now() + min * 60e3),
      lines: rs.map(r => r.geometry.coordinates), alt: rs.slice(1).map(r => Math.round(r.duration / 60)),
      wx: fc ? dayFacts(fc) : null, oev,
      apple: `https://maps.apple.com/?saddr=${s}&daddr=${z}&dirflg=d`, google: `https://www.google.com/maps/dir/?api=1&origin=${s}&destination=${z}&travelmode=driving`, at: new Date() };
  }

  /* ---------- Fahrmodus-Karte ---------- */
  const card = document.createElement('section'); card.id = 'aeDrive'; card.setAttribute('aria-live', 'polite');
  let last = null, watchT = 0;
  function show(r) {
    last = r; document.body.classList.add('ae-driving');
    const w = r.wx;
    card.innerHTML = `<div class="dv-h"><span class="ae-st ${r.live ? 'ae-live' : 'ae-est'}">${r.live ? 'LIVE-VERKEHR' : 'OHNE LIVE-VERKEHR'}</span><button class="dv-x" aria-label="Fahrmodus beenden">✕</button></div>
      <div class="dv-to">${r.ziel.name}</div>
      <div class="dv-big"><b>${r.min}<small> min</small></b><span>Ankunft <b>${hhmm(r.arrive)}</b><br>${r.km} km${r.stau ? ` · <i>+${r.stau} min Stau</i>` : ''}</span></div>
      ${r.alt.length ? `<div class="dv-row">Alternative: ${r.alt.map(m => m + ' min').join(' · ')} (ohne Live-Verkehr)</div>` : ''}
      ${w ? `<div class="dv-row">Am Ziel: ${w.word}, ${w.now}° ${w.ice ? '· <i>Glättegefahr</i>' : ''}${w.rainStart && !w.nowWet ? ' · Niederschlag ab ' + w.rainStart : ''}</div>` : ''}
      ${r.oev[0] ? `<div class="dv-row">ÖV: ab ${hhmm(new Date(String(r.oev[0].ab).replace(/([+-]\d{2})(\d{2})$/, "$1:$2")))} · ${r.oev[0].dauer} h · ${r.oev[0].produkte || ''}${r.oev[0].verspaetung_min ? ' · +' + r.oev[0].verspaetung_min + ' min' : ''}</div>` : ''}
      <div class="dv-btns"><a class="dv-go" href="${r.apple}" target="_blank" rel="noopener">In Apple Karten starten</a><a href="${r.google}" target="_blank" rel="noopener">Google Maps</a></div>
      <div class="dv-src">Start: ${r.start.name}${r.start.gps ? ' (GPS)' : ''} · Strecke OSRM${r.live ? ' · Verkehr TomTom' : ''} · Wetter Open-Meteo · Stand ${hhmm(r.at)}</div>`;
    card.querySelector('.dv-x').onclick = stopDrive;
    if (!card.isConnected) document.body.appendChild(card);
    if (window.GEN && GEN.route) { try { GEN.route(r.lines, r.start, r.ziel); } catch (e) {} } else try { window.CITY3D && CITY3D.openRoute({ start: r.start, ziel: r.ziel, routes: r.lines, label: 'Strecke OSRM' + (r.live ? ' · Fahrzeit mit TomTom-Live-Verkehr' : ' · ohne Live-Verkehr') }).catch(() => {}); } catch (e) {}
    clearInterval(watchT); watchT = setInterval(recheck, 5 * 60e3);   // während der Fahrt alle 5 min neu prüfen
  }
  async function recheck() {
    if (!last || document.hidden) return;
    try { const n = await route(last.ziel.name); const gain = last.min - n.min;
      if (n.live && n.stau > (last.stau || 0) + 4) say(`Boss, auf deiner Strecke hat sich ein Stau gebildet: plus ${n.stau} Minuten. Neue Ankunft ${hhmm(n.arrive)}.`);
      else if (gain >= 5) say(`Boss, die Fahrzeit nach ${n.ziel.name.split(',')[0]} ist um ${gain} Minuten gesunken.`);
      show(n);
    } catch (e) {}
  }
  function stopDrive() { clearInterval(watchT); last = null; card.remove(); document.body.classList.remove('ae-driving'); }
  const say = t => { try { window.VOICE && VOICE.say(t); } catch (e) { toast(t); } };

  /* ---------- Morgen-Briefing ---------- */
  async function briefing() {
    const pos = (await here()) || P.home || { name: 'Bern', lat: 46.948, lon: 7.4474 };
    const parts = [], h = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Zurich' }).format(new Date());
    parts.push(h < 5 ? 'Boss, dein Lagebild.' : h < 11 ? 'Guten Morgen, Boss.' : h < 17 ? 'Guten Tag, Boss.' : 'Guten Abend, Boss.');
    try {
      const w = dayFacts(await forecast(pos.lat, pos.lon));
      parts.push(`${pos.gps ? 'Bei dir' : pos.name.split(',')[0]}: ${w.word}, ${w.now} Grad, gefühlt ${w.feels}.`);
      if (w.blocks.length) parts.push('Dein Tag: ' + w.blocks.map(b => `${b.n} ${b.w}, ${b.min === b.max ? b.min : b.min + ' bis ' + b.max} Grad${b.cm >= .3 ? `, ${b.cm} cm Schnee` : b.mm >= .3 ? `, ${b.mm} mm Regen` : b.pp >= 50 ? `, Regenrisiko ${b.pp} %` : ''}`).join('; ') + '.');
      BRIEF.wx = w;
      if (w.nowWet && w.rainEnd) parts.push(`Der Niederschlag hört laut Prognose gegen ${w.rainEnd} Uhr auf.`);
      else if (!w.nowWet && w.rainStart) parts.push(`Ab etwa ${w.rainStart} Uhr ist Niederschlag zu erwarten.`);
      if (w.snow >= .5) parts.push(`Bis morgen sind etwa ${w.snow} Zentimeter Neuschnee prognostiziert.`);
      if (w.ice) parts.push('Achtung: Glättegefahr in den nächsten Stunden.');
      if (w.fog) parts.push(`Aktuell Nebel, Sicht etwa ${Math.round(w.vis)} Meter.`);
      if (w.gust >= 60) parts.push(`Windböen bis ${w.gust} Kilometer pro Stunde möglich.`);
    } catch (e) { parts.push('Das Wetter konnte ich gerade nicht abrufen.'); }
    const k = todayWork();
    if (k) { try { const r = await route(filialen().find(f => f.k === k).a, { fromHome: true }); show(r); const dp = departure(r, BRIEF.wx);
      parts.push(`Heute arbeitest du in ${k}. ${r.min} Minuten Fahrt${r.live ? (r.stau ? `, davon ${r.stau} Minuten Stau` : ', Verkehr fliessend') : ''}.`);
      if (dp) parts.push(dp.late ? `Arbeitsbeginn ${dp.beginn}: du solltest bereits unterwegs sein.` : `Fahr um ${dp.ab} los, dann bist du um ${dp.an} da – ${dp.puffer} Minuten vor Arbeitsbeginn${dp.extra ? `, inklusive ${dp.extra} Minuten Reserve wegen ${dp.grund}` : ''}.`);
      const tag = 'drive:nolive:' + new Date().toDateString(); if (!r.live && !(window.OMNI && OMNI.KNOW.status(tag, '1') !== 'neu')) { parts.push('Live-Verkehr ist noch nicht verbunden – die Fahrzeit gilt ohne Stau.'); window.OMNI && OMNI.KNOW.mark(tag, '1', 'gesprochen'); }
    } catch (e) { parts.push(`Die Route nach ${k} konnte ich nicht berechnen.`); } }
    else parts.push('In welcher Filiale arbeitest du heute? Sag zum Beispiel: Heute arbeite ich in Köniz.');
    const kc = document.querySelector('[data-s=kommando]'); if (kc && /\d/.test(kc.textContent)) parts.push('Mission Control: ' + kc.textContent + '.');
    return parts.join(' ');
  }
  // Fahrassistent: Empfehlung statt Rohdaten – schnellste Variante, Alternative, ÖV-Vergleich, Wetter bei Ankunft
  function advise(r) { const out = [`${r.ziel.name.split(',')[0]}: ${r.min} Minuten für ${r.km} Kilometer, Ankunft ${hhmm(r.arrive)}.`];
    if (r.live) out.push(r.stau ? `Auf der Strecke ${r.stau} Minuten Stau.` : 'Verkehr fliessend.');
    const alt = (r.alt || []).filter(m => m - r.min <= 6); if (alt.length) out.push(`Eine Alternative dauert ${alt[0]} Minuten${alt[0] <= r.min ? ' – gleich schnell, du kannst wählen' : ''}.`);
    const pd = x => new Date(String(x).replace(/([+-]\d{2})(\d{2})$/, '$1:$2')), t = (r.oev || []).find(c => c.ab && pd(c.ab) > Date.now() - 6e4);   /* Zeitzone «+0100» auch für Safari lesbar */ if (t && t.dauer) { const [hh, mm] = t.dauer.split(':').map(Number), om = hh * 60 + mm; out.push(`Mit dem Zug ${om} Minuten, nächste Abfahrt ${hhmm(pd(t.ab))}${t.verspaetung_min ? ` (+${t.verspaetung_min} Min.)` : ''}${om + 10 < r.min ? ' – schneller als mit dem Auto' : ''}.`); }
    const w = r.wx; if (w) { if (w.snow >= .5) out.push(`Am Ziel ${w.snow} cm Neuschnee prognostiziert – plane Reserve ein.`); else if (w.ice) out.push('Am Ziel Glättegefahr.'); else if (w.nowWet) out.push(`Am Ziel regnet es${w.rainEnd ? ` bis etwa ${w.rainEnd} Uhr` : ''}.`); else if (w.rainStart) out.push(`Am Ziel Regen ab etwa ${w.rainStart} Uhr.`); }
    if (!r.live) out.push('Ohne Live-Verkehr – Apple Karten im Fahrmodus zeigt aktuelle Staus.');
    return out.join(' '); }
  async function oevDirect(a, b) { const T = 'https://transport.opendata.ch/v1/', get = u => fetch(u, { signal: AbortSignal.timeout(9000) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const km = (a, b) => { const R = 6371, dLa = (b.x - a.lat) * Math.PI / 180, dLo = (b.y - a.lon) * Math.PI / 180; return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.x * Math.PI / 180) * Math.sin(dLo / 2) ** 2)); };
    // Bahnhof bevorzugen: nächster Bahnhof in der Umgebung, sonst der Hauptbahnhof des Ortes (bis 2.5 km), sonst die nächste Haltestelle
    const st = async p => { const j = await get(`${T}locations?x=${p.lat}&y=${p.lon}&type=station`); const L = (j.stations || []).filter(x => x.id); const tr = L.find(x => x.icon === 'train'); if (tr) return tr.name;
      const ort = String(p.name || '').split(/[,(]/)[0].trim(); if (ort) try { const q = await get(`${T}locations?query=${encodeURIComponent(ort)}&type=station`); const m = (q.stations || []).find(x => x.icon === 'train' && x.coordinate && km(p, x.coordinate) < 2.5); if (m) return m.name; } catch (e) {}
      return (L[0] || {}).name; };
    const [x, y] = await Promise.all([st(a), st(b)]); if (!x || !y || x === y) return [];
    const j = await get(`${T}connections?from=${encodeURIComponent(x)}&to=${encodeURIComponent(y)}&limit=4`);
    return (j.connections || []).map(c => ({ ab: c.from && c.from.departure, an: c.to && c.to.arrival, dauer: (c.duration || '').replace(/^00d/, '').slice(0, 5), umstiege: c.transfers, verspaetung_min: c.from ? c.from.delay : null, gleis: (c.from && c.from.platform) || '', produkte: (c.products || []).join(' · '), von: c.from && c.from.station && c.from.station.name })); }
  const BRIEF = {};
  // Beste Abfahrt: Arbeitsbeginn − Fahrzeit − Puffer − Reserve bei Glätte/Schnee/Nebel
  function departure(r, w) { const prof = (window.OXI && OXI.profile) || {}, [bh, bm] = String(prof.arbeitsbeginn || '08:00').split(':').map(Number), puffer = +prof.puffer || 10;
    const frost = w && (w.ice || (w.t7 != null && w.t7 <= 0)), extra = w ? (w.snow >= 1 ? 15 : frost ? 10 : w.fog ? 5 : 0) : 0, grund = w ? (w.snow >= 1 ? 'Schnee' : frost ? 'Frost' : w.fog ? 'Nebel' : '') : '';
    const start = new Date(); start.setHours(bh, bm, 0, 0); const ab = new Date(start - (r.min + puffer + extra) * 60e3), an = new Date(ab.getTime() + r.min * 60e3);
    return { ab: hhmm(ab), an: hhmm(an), beginn: hhmm(start), puffer: puffer + extra, extra, grund, late: Date.now() > ab.getTime() && Date.now() < start.getTime() + 36e5 }; }
  async function rainWhen() {
    const pos = (await here()) || P.home || { name: 'Bern', lat: 46.948, lon: 7.4474 };
    const w = dayFacts(await forecast(pos.lat, pos.lon));
    if (w.nowWet) return w.rainEnd ? `Laut Prognose hört es gegen ${w.rainEnd} Uhr auf, Boss.` : 'Laut Prognose regnet es die nächsten 24 Stunden immer wieder, Boss.';
    return w.rainStart ? `Im Moment ist es trocken. Niederschlag ist ab etwa ${w.rainStart} Uhr prognostiziert.` : 'In den nächsten 24 Stunden ist kein Niederschlag prognostiziert, Boss.';
  }

  /* ---------- Sprache/Text verstehen (vor dem Chat-Server) ---------- */
  window.AE_LOCAL = async text => {
    const t = text.toLowerCase().replace(/^(jarvis|aethron)[,:]?\s*/, '').trim();
    let m;
    if ((m = t.match(/(?:heute )?arbeite ich (?:heute )?(?:in|im) (?:der filiale )?([a-zäöü]+)/))) {
      const f = filialen().find(x => x.k.toLowerCase().startsWith(m[1].slice(0, 4))); if (!f) return 'Diese Filiale kenne ich nicht. Ich kenne Köniz, Shoppyland, Thun und Münsingen.';
      P.work = { k: f.k, day: new Date().toISOString().slice(0, 10) }; saveP(); return `Notiert, Boss: Heute arbeitest du in ${f.k}. Sag „Ich fahre zur Arbeit“, dann berechne ich die Route.`;
    }
    if ((m = t.match(/(?:mein zuhause|meine adresse|ich wohne)(?: ist| in| an der)?\s+(.{4,})/))) {
      try { const g = await geocode(m[1]); P.home = g; saveP(); return `Gespeichert, Boss: Zuhause ist ${g.name}. Nur auf diesem Gerät.`; } catch (e) { return 'Diese Adresse habe ich nicht gefunden.'; }
    }
    if (/fahrmodus (aus|beenden)|navigation (beenden|stopp)/.test(t)) { stopDrive(); return 'Fahrmodus beendet.'; }
    if ((m = t.match(/(?:ich fahre|fahr(?:e)? mich|bring mich|navigier\w*(?: mich)?|route|wie lange (?:brauche ich|dauert es))(?: jetzt)?\s+(?:nach|zu|zum|zur|in die|ins|bis)\s+(.+)/)) || (m = t.match(/^(?:ich fahre |fahr )?(nach hause|heim)$/))) {
      try { const r = await route(m[1]); show(r);
        return advise(r);
      } catch (e) {
        if (e.message === 'NOHOME') return 'Ich kenne dein Zuhause noch nicht, Boss. Sag: Meine Adresse ist … – ich speichere sie nur auf diesem Gerät.';
        if (e.message === 'NOWORK') return 'In welcher Filiale arbeitest du heute, Boss? Köniz, Shoppyland, Thun oder Münsingen?';
        return 'Die Route konnte ich nicht berechnen: ' + e.message;
      }
    }
    if (/(morgen|tages)?briefing|wie wird (mein|der) tag|was steht heute an/.test(t)) return briefing();
    if (/wann (hört|hoert) (es|der regen) auf|wann regnet es|regnet es heute|kommt regen/.test(t)) { try { return await rainWhen(); } catch (e) { return 'Die Wetterprognose ist gerade nicht erreichbar.'; } }
    return null;
  };

  /* ---------- Time Explorer: Prognose statt Fantasie-Wetter ---------- */
  if (window.AE) AE.on(async () => {
    if (AE.mode !== 'explore' || AE.wx && !AE.wx.fc) return;
    const ts = AE.now(), diff = ts - Date.now(); if (diff < -36e5 || diff > 47 * 36e5) return;
    const hk = ts.toISOString().slice(0, 13); if (AE.wx && AE.wx.hk === hk) return;
    try { const d = await forecast(46.948, 7.4474), i = hourIdx(d, ts); if (i < 0) return; const H = d.hourly, c = H.weather_code[i];
      const k = c >= 95 ? 'gewitter' : c >= 71 && c < 80 || c >= 85 ? 'schnee' : c >= 51 ? 'regen' : c >= 45 ? 'nebel' : H.cloud_cover[i] > 70 ? 'wolken' : 'klar';
      const base = AE.WX[k]; const w = Object.assign({}, base, { sim: true, fc: true, hk, temp: H.temperature_2m[i], label: `Prognose ${H.time[i].slice(11, 16)}: ${WMO(c)}, ${Math.round(H.temperature_2m[i])}°`, word: 'Prognose' });
      AE.setWxObj && AE.setWxObj(w);
    } catch (e) {}
  });

  window.DRIVE = { route, show, stop: stopDrive, briefing, forecast, dayFacts, departure, advise, places: P };
})();
