/* JARVIS OMEGA 2080 · PULSE
   Ein System, das sich täglich verändert und selbst Relevantes entdeckt – nur aus echten, abrufbaren Quellen.
   • Stimmung: Farben und Licht des ganzen Systems folgen dem echten Wetter, der Tageszeit und der Jahreszeit in Bern.
   • Entdeckungen: Glätte/Schnee/Föhn/Nebel für deinen Arbeitsweg, Sonnenuntergang mit klarer Sicht, Aare, Feiertage (Kanton Bern),
     Mondphase und Himmel, neue Meldungen zu deinen Interessen, starke Marktbewegungen, starke Erdbeben.
   • Jede Entdeckung nennt Quelle und Status (LIVE · VERZÖGERT · GESCHÄTZT) und bietet eine konkrete Handlung an.
   • Bereits Gesehenes wird nicht wiederholt – jeden Tag entsteht eine neue Auswahl. */
(() => {
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const T = (u, ms = 10000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const zh = (d, o) => new Date(d).toLocaleString('de-CH', { timeZone: 'Europe/Zurich', ...o });
  const hhmm = d => zh(d, { hour: '2-digit', minute: '2-digit' });
  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
  const home = () => ((window.DRIVE && DRIVE.places) || {}).home || { name: 'Bern', lat: 46.948, lon: 7.4474 };
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;

  /* ---------- Mondphase (astronomische Näherung, Fehler < 1 Tag) ---------- */
  function moon(d = new Date()) { const syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14) / 864e5, age = (((d.getTime() / 864e5 - ref) % syn) + syn) % syn, f = age / syn;
    const name = f < .03 || f > .97 ? 'Neumond' : f < .22 ? 'zunehmende Sichel' : f < .28 ? 'erstes Viertel' : f < .47 ? 'zunehmender Mond' : f < .53 ? 'Vollmond' : f < .72 ? 'abnehmender Mond' : f < .78 ? 'letztes Viertel' : 'abnehmende Sichel';
    return { age, f, name, illum: Math.round((1 - Math.cos(f * 2 * Math.PI)) / 2 * 100) }; }

  /* ---------- Stimmung: Systemfarben aus echtem Wetter + Tageszeit ---------- */
  const MOODS = {
    klar: ['#8fd3ff', '#3a7bd5', 'Klarer Himmel'], gold: ['#ffbf6b', '#e0603a', 'Goldene Stunde'], nacht: ['#8f7bff', '#2b2a6b', 'Nacht'],
    regen: ['#6fc2c9', '#2d5966', 'Regen'], schnee: ['#e8f6ff', '#8fb7d9', 'Schnee'], nebel: ['#c9cfd6', '#5d6671', 'Nebel'], wolken: ['#a9bccd', '#4a5d70', 'Bewölkt'],
  };
  function moodOf(cur, sun) { const loc = s => { const [d, t] = s.split('T'), z = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).replace(' ', 'T'); return Date.now() + (new Date(d + 'T' + t) - new Date(z)); }; const now = Date.now(), c = cur.weather_code, sr = loc(sun.rise), ss = loc(sun.set);
    if (now < sr - 30 * 6e4 || now > ss + 40 * 6e4) return 'nacht';
    if (Math.abs(now - ss) < 50 * 6e4 || Math.abs(now - sr) < 40 * 6e4) return c <= 2 ? 'gold' : 'wolken';
    if ([71, 73, 75, 77, 85, 86].includes(c)) return 'schnee'; if ([45, 48].includes(c)) return 'nebel'; if (c >= 51) return 'regen'; return c <= 1 ? 'klar' : 'wolken'; }
  function applyMood(k) { const m = MOODS[k] || MOODS.klar, B = document.body, seed = +today().replace(/-/g, '') % 23 - 11; // jeder Tag leicht anders
    B.dataset.mood = k; B.style.setProperty('--mood1', m[0]); B.style.setProperty('--mood2', m[1]); B.style.setProperty('--moodHue', seed + 'deg'); }

  /* ---------- Entdeckungs-Generatoren (jeder liefert 0..n Funde aus echten Daten) ---------- */
  async function wx() {
    const h = home(); const d = await T(`https://api.open-meteo.com/v1/forecast?latitude=${h.lat}&longitude=${h.lon}&current=temperature_2m,weather_code,cloud_cover&hourly=temperature_2m,dew_point_2m,precipitation,snowfall,weather_code,wind_gusts_10m,cloud_cover,visibility&daily=sunrise,sunset,snowfall_sum,temperature_2m_min&timezone=Europe%2FZurich&forecast_days=3`, 12000);
    const H = d.hourly, out = [], sun = { rise: d.daily.sunrise[0] + ':00', set: d.daily.sunset[0] + ':00' };
    // Open-Meteo liefert Ortszeit Zürich; aktuelle Stunde in Zürich bestimmen
    const nowZ = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).slice(0, 13).replace(' ', 'T'), nowI = Math.max(0, H.time.findIndex(t => t.slice(0, 13) === nowZ));
    const tomorrow = d.daily.sunrise[1].slice(0, 10), mornIdx = H.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(tomorrow) && +t.slice(11, 13) >= 5 && +t.slice(11, 13) <= 9).map(([, i]) => i);
    if (mornIdx.length) { const tmin = Math.min(...mornIdx.map(i => H.temperature_2m[i])), wetBefore = H.precipitation.slice(Math.max(0, mornIdx[0] - 12), mornIdx[0]).reduce((a, b) => a + b, 0), spread = Math.min(...mornIdx.map(i => H.temperature_2m[i] - H.dew_point_2m[i])), snow = mornIdx.reduce((a, i) => a + H.snowfall[i], 0);
      if (tmin <= 1 && (wetBefore > .2 || spread < 1.5)) out.push({ id: 'glatt' + tomorrow, prio: 95, ico: 'ice', titel: 'Glättegefahr morgen früh', text: `Zwischen 05 und 09 Uhr bis ${tmin.toFixed(0)}°, ${wetBefore > .2 ? 'nach Niederschlag in der Nacht' : 'mit hoher Luftfeuchtigkeit'}. Rechne Zeit fürs Enteisen ein.`, quelle: 'Open-Meteo', status: 'GESCHÄTZT', aktion: ['enteisen', 'Erinnerung: Scheiben enteisen'] });
      else if (tmin <= 0) out.push({ id: 'frost' + tomorrow, prio: 70, ico: 'ice', titel: 'Frost am Morgen', text: `Morgen früh bis ${tmin.toFixed(0)}° – Scheiben vermutlich gefroren.`, quelle: 'Open-Meteo', status: 'LIVE', aktion: ['enteisen', 'Erinnerung: Scheiben enteisen'] });
      if (snow >= .5) out.push({ id: 'schnee' + tomorrow, prio: 90, ico: 'snow', titel: 'Schnee auf dem Arbeitsweg', text: `Morgen früh ${snow.toFixed(1)} cm Neuschnee erwartet. Längere Fahrzeit einplanen.`, quelle: 'Open-Meteo', status: 'LIVE', aktion: ['route', 'Arbeitsweg prüfen'] }); }
    const next24 = H.time.map((t, i) => i).filter(i => i > nowI && i <= nowI + 24);
    const gust = Math.max(...next24.map(i => H.wind_gusts_10m[i])); if (gust >= 60) { const i = next24.find(i => H.wind_gusts_10m[i] === gust); out.push({ id: 'sturm' + H.time[i].slice(0, 13), prio: 80, ico: 'wind', titel: 'Starke Böen', text: `Bis ${Math.round(gust)} km/h um ${H.time[i].slice(11, 16)} Uhr.`, quelle: 'Open-Meteo', status: 'LIVE' }); }
    const fog = next24.filter(i => [45, 48].includes(H.weather_code[i]) || H.visibility[i] < 1000); if (fog.length) out.push({ id: 'nebel' + H.time[fog[0]].slice(0, 10), prio: 55, ico: 'fog', titel: 'Nebel erwartet', text: `Ab ${H.time[fog[0]].slice(11, 16)} Uhr Sichtweite unter einem Kilometer.`, quelle: 'Open-Meteo', status: 'LIVE' });
    // Sonnenuntergang mit klarer Sicht (heute, falls noch bevorstehend)
    const ssI = H.time.findIndex(t => t === d.daily.sunset[0].slice(0, 13) + ':00'); const ssT = d.daily.sunset[0].slice(11, 16);
    if (ssI > nowI && ssI >= 0 && H.cloud_cover[ssI] < 35) out.push({ id: 'sunset' + today(), prio: 60, ico: 'sun', titel: `Klarer Sonnenuntergang um ${ssT}`, text: `Nur ${H.cloud_cover[ssI]} % Bewölkung. Guter Blick vom Gurten oder vom Rosengarten.`, quelle: 'Open-Meteo', status: 'LIVE', aktion: ['fly:Gurten Kulm', 'In 3D zeigen'] });
    // Mond & Himmel heute Nacht
    const m = moon(), nightI = H.time.findIndex(t => t.startsWith(today()) && t.slice(11, 13) === '22'); const nightCloud = nightI >= 0 ? H.cloud_cover[nightI] : 100;
    if ((m.name === 'Vollmond' || m.illum > 96) && nightCloud < 40) out.push({ id: 'mond' + today(), prio: 50, ico: 'moon', titel: 'Vollmond bei klarem Himmel', text: `${m.illum} % beleuchtet, um 22 Uhr ${nightCloud} % Bewölkung.`, quelle: 'Berechnung + Open-Meteo', status: 'GESCHÄTZT' });
    else if (m.name === 'Neumond' && nightCloud < 25) out.push({ id: 'sterne' + today(), prio: 45, ico: 'moon', titel: 'Dunkler Sternenhimmel', text: `Neumond und kaum Wolken (${nightCloud} %) – beste Sicht auf die Milchstrasse ausserhalb der Stadt.`, quelle: 'Berechnung + Open-Meteo', status: 'GESCHÄTZT' });
    return { items: out, cur: d.current, sun, moon: m };
  }
  async function aare() { const d = await T('https://aareguru.existenz.ch/v2018/current?city=bern&app=jarvis.azzyno.private&version=1.0', 9000); const a = d.aare; if (!a || a.temperature == null) return [];
    const warm = a.temperature >= 18; return [{ id: 'aare' + today() + (warm ? 'w' : ''), prio: warm ? 65 : 20, ico: 'water', titel: `Aare ${a.temperature.toFixed(1)}°`, text: `${a.temperature_text || ''}${a.flow ? ` · Abfluss ${Math.round(a.flow)} m³/s` : ''}${warm ? ' – Aareschwumm-Wetter.' : ''}`.trim(), quelle: 'Aare.guru (BAFU-Messdaten)', status: 'LIVE' }]; }
  async function holidays() { const y = new Date().getFullYear(); const l = [...await T(`https://date.nager.at/api/v3/PublicHolidays/${y}/CH`, 9000), ...(new Date().getMonth() === 11 ? await T(`https://date.nager.at/api/v3/PublicHolidays/${y + 1}/CH`, 9000).catch(() => []) : [])];
    const now = new Date(today()), out = []; for (const h of l) { if (h.counties && !h.counties.includes('CH-BE')) continue; const dd = (new Date(h.date) - now) / 864e5; if (dd >= 0 && dd <= 7) out.push({ id: 'fei' + h.date, prio: 75 - dd * 3, ico: 'cal', titel: `${dd === 0 ? 'Heute' : dd === 1 ? 'Morgen' : zh(h.date, { weekday: 'long' })}: ${h.localName}`, text: 'Feiertag im Kanton Bern – Öffnungszeiten der Filialen und Termine prüfen.', quelle: 'Nager.Date (öffentliche Feiertage)', status: 'LIVE', aktion: ['hub:onlyhair', 'Onlyhair öffnen'] }); }
    return out; }
  async function interests() { const P = LS.get('ox_profile', {}), raw = (P.consent && P.interessen) || ''; const list = [...new Set([...raw.split(/[,;·]+/).map(s => s.trim()).filter(s => s.length > 2), 'Kurdistan', 'Künstliche Intelligenz', 'Audi S3'])].slice(0, 5);
    const seen = LS.get('px_seen', {}), out = [];
    await Promise.all(list.map(async q => { try { const d = await T(API + 'search?q=' + encodeURIComponent(q), 12000); const a = (d.artikel || []).find(a => a.t && !seen['n' + a.t.slice(0, 80)]); if (a) out.push({ id: 'n' + a.t.slice(0, 80), prio: 40, ico: 'news', titel: q, text: a.t, quelle: a.s || 'Nachrichtensuche', status: 'LIVE', link: a.u || a.url }); } catch (e) {} }));
    return out; }
  async function markets() { const d = await T(API + 'quotes', 12000); return (d.kurse || []).filter(k => Number.isFinite(k.pct) && Math.abs(k.pct) >= 3).slice(0, 2).map(k => ({ id: 'mk' + (k.s || k.n) + today(), prio: 35 + Math.min(20, Math.abs(k.pct) * 2), ico: 'chart', titel: `${k.n || k.s} ${k.pct > 0 ? '+' : ''}${k.pct.toFixed(1)} %`, text: 'Starke Bewegung seit Handelsbeginn.', quelle: 'Yahoo Finance', status: 'VERZÖGERT', aktion: ['live:markets', 'Märkte'] })); }
  async function quakes() { const d = await T('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_day.geojson', 9000); return (d.features || []).filter(f => f.properties.mag >= 6).slice(0, 1).map(f => ({ id: 'eq' + f.id, prio: 50, ico: 'quake', titel: `Erdbeben M${f.properties.mag.toFixed(1)}`, text: f.properties.place, quelle: 'USGS', status: 'LIVE', aktion: ['fly:' + f.geometry.coordinates[1] + ',' + f.geometry.coordinates[0], 'Auf der Erde zeigen'] })); }

  let last = LS.get('px_last', null), running = null;
  async function run(force) {
    if (running) return running;
    if (!force && last && Date.now() - new Date(last.at) < 60 * 60e3 && last.day === today()) { applyMood(last.mood); return last; }
    running = (async () => {
      const res = await Promise.allSettled([wx(), aare(), holidays(), interests(), markets(), quakes()]);
      const ok = res.map(r => r.status === 'fulfilled'), W = ok[0] ? res[0].value : null;
      let items = [...(W ? W.items : []), ...res.slice(1).flatMap(r => r.status === 'fulfilled' ? r.value : [])];
      const dismissed = LS.get('px_dismissed', {}); items = items.filter(i => !dismissed[i.id]).sort((a, b) => b.prio - a.prio);
      const mood = W ? moodOf(W.cur, W.sun) : 'wolken'; applyMood(mood);
      const src = ['Wetter', 'Aare', 'Feiertage', 'Interessen', 'Märkte', 'Erdbeben'].map((n, i) => ({ n, ok: ok[i], err: ok[i] ? '' : String(res[i].reason && res[i].reason.message || res[i].reason).slice(0, 60) }));
      last = { at: new Date().toISOString(), day: today(), mood, items: items.slice(0, 8), quellen: src, mond: W ? W.moon : moon(), sonne: W ? W.sun : null, temp: W ? W.cur.temperature_2m : null };
      LS.set('px_last', last); document.dispatchEvent(new CustomEvent('pulse', { detail: last })); return last;
    })().finally(() => { running = null; });
    return running;
  }
  function act(a) { if (!a) return;
    if (a === 'enteisen') { const P = LS.get('ox_profile', {}), b = (P.arbeitsbeginn || '08:00').split(':'), d = new Date(); d.setDate(d.getDate() + 1); const at = new Date(d.toLocaleDateString('sv-SE') + 'T' + String(+b[0] - 1).padStart(2, '0') + ':' + b[1] + ':00'); if (window.OXI) OXI.addReminder('Scheiben enteisen (Glätte/Frost)', at, 'JARVIS Pulse: Frost am Morgen'); return 'Erinnerung gesetzt: ' + hhmm(at) + ' Uhr.'; }
    if (a === 'route') { const b = document.querySelector('[data-act="commute"]'); if (b) b.click(); else if (window.RXUI) RXUI.openWorld('life'); return null; }
    if (a.startsWith('fly:')) { const q = a.slice(4); if (window.RXUI) { RXUI.openWorld('earth'); const m = /^(-?[\d.]+),(-?[\d.]+)$/.exec(q); if (m && window.RX) RX.look(+m[2], +m[1], 600000, 0, -60, 4); else RXUI.flyTo(q, 1400); } return null; }
    const [mod, arg] = a.split(':'); if (mod === 'hub' && window.HUB) HUB.open(arg); if (mod === 'live' && window.LIVE_CENTER) LIVE_CENTER.open(arg); return null; }
  function dismiss(id) { const d = LS.get('px_dismissed', {}); d[id] = Date.now(); LS.set('px_dismissed', d); const s = LS.get('px_seen', {}); s[id] = 1; LS.set('px_seen', s); if (last) { last.items = last.items.filter(i => i.id !== id); LS.set('px_last', last); } }
  const ICO = { ice: 'M12 2v20M3 7l18 10M21 7L3 17', snow: 'M12 2v20M4 6l16 12M20 6L4 18M9 3l3 3 3-3M9 21l3-3 3 3', wind: 'M3 8h12a3 3 0 1 0-3-3M3 12h17a3 3 0 1 1-3 3M3 16h9', fog: 'M4 8h16M2 12h20M4 16h16M7 20h10', sun: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2', moon: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z', water: 'M2 15c3-3 5 3 8 0s5 3 8 0 4 2 4 2M2 19c3-3 5 3 8 0s5 3 8 0 4 2 4 2M12 3l4 6a4 4 0 1 1-8 0z', cal: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4', news: 'M4 4h14v16H6a2 2 0 0 1-2-2zM18 8h2v10a2 2 0 0 1-2 2M8 8h6M8 12h6M8 16h4', chart: 'M3 20h18M5 16l4-5 4 3 6-8', quake: 'M2 12h4l2-6 3 12 3-9 2 3h6' };
  const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${ICO[k] || ICO.news}"/></svg>`;
  function cardsHtml(L = last) {
    if (!L) return '<p class="ox-dim">JARVIS sucht nach Neuem …</p>';
    const m = MOODS[L.mood] || MOODS.klar;
    return `<div class="px-head"><div><small>PULSE · ${esc(zh(L.at, { weekday: 'long', day: 'numeric', month: 'long' }))}</small><b>Heute entdeckt</b><span>Stimmung: ${esc(m[2])}${L.temp != null ? ' · ' + Math.round(L.temp) + '°' : ''} · Mond: ${esc(L.mond.name)} (${L.mond.illum} %)${L.sonne ? ' · Sonnenuntergang ' + esc(L.sonne.set.slice(11, 16)) : ''}</span></div><button class="ox-mini" data-px="refresh">Neu suchen</button></div>
      <div class="px-rail">${L.items.length ? L.items.map((i, n) => `<article class="px-card" style="--n:${n}" data-id="${esc(i.id)}"><i class="px-ico">${icon(i.ico)}</i><b>${esc(i.titel)}</b><p>${esc(i.text)}</p><footer>${tag(i.status)}<small>${esc(i.quelle)}</small></footer><div class="px-btns">${i.aktion ? `<button class="ox-btn" data-px="act" data-a="${esc(i.aktion[0])}">${esc(i.aktion[1])}</button>` : ''}${i.link ? `<a class="ox-btn" href="${esc(i.link)}" target="_blank" rel="noopener">Lesen</a>` : ''}<button class="ox-mini" data-px="dismiss" data-id="${esc(i.id)}">Erledigt</button></div></article>`).join('') : '<p class="ox-dim">Heute nichts Aussergewöhnliches – alle Quellen geprüft.</p>'}</div>
      <p class="px-src">Geprüft: ${L.quellen.map(q => `${esc(q.n)} ${q.ok ? '✓' : '✕'}`).join(' · ')} · ${esc(hhmm(L.at))} Uhr</p>`;
  }
  function speech(L = last) { if (!L || !L.items.length) return 'Heute ist nichts Aussergewöhnliches dabei, Boss. Ich habe alle Quellen geprüft.'; return 'Das habe ich heute entdeckt, Boss. ' + L.items.slice(0, 3).map(i => i.titel + '. ' + i.text).join(' '); }
  // Bedienung
  document.addEventListener('click', async e => { const b = e.target.closest('[data-px]'); if (!b) return; const k = b.dataset.px, box = b.closest('.px-wrap');
    if (k === 'refresh') { b.disabled = true; await run(true); if (box) box.innerHTML = cardsHtml(); return; }
    if (k === 'act') { const r = act(b.dataset.a); if (r && window.APP && APP.toast) APP.toast(r); return; }
    if (k === 'dismiss') { dismiss(b.dataset.id); const c = b.closest('.px-card'); if (c) { c.classList.add('gone'); setTimeout(() => { if (box) box.innerHTML = cardsHtml(); }, 380); } } });
  // 3D-Neigung der Karten
  document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.px-card'); if (!c || e.pointerType === 'touch') return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg) translateZ(10px)`; });
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.px-card'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
  // Sprachbefehl
  const prev = window.AE_LOCAL; window.AE_LOCAL = async text => { const t = text.toLowerCase(); if (/(was gibt'?s|was gibt es) neues|was hast du (heute )?entdeckt|pulse|neuigkeiten für mich/.test(t)) { await run(); return speech(); } return prev ? prev(text) : null; };
  /* ---------- Wetter im Glas: Regen, Schnee, Nebel oder Sternfunkeln über der Oberfläche (nur in den Räumen, nicht auf der Erde) ---------- */
  (() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.id = 'pxAmb'; document.body.append(cv); const g = cv.getContext('2d'); let P = [], mode = '';
    const size = () => { const q = Math.min(2, devicePixelRatio); cv.width = innerWidth * q; cv.height = innerHeight * q; g.setTransform(q, 0, 0, q, 0, 0); }; size(); addEventListener('resize', size);
    const seed = m => { mode = m; const W = innerWidth, H = innerHeight, n = { regen: 90, schnee: 70, nebel: 7, nacht: 40, klar: 0, gold: 18, wolken: 0 }[m] || 0;
      P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, v: m === 'regen' ? 9 + Math.random() * 7 : m === 'schnee' ? .5 + Math.random() * 1.1 : .15 + Math.random() * .3, r: m === 'nebel' ? 120 + Math.random() * 180 : m === 'schnee' ? 1 + Math.random() * 2.4 : 1 + Math.random() * 1.5, p: Math.random() * 6.3 })); };
    const loop = t => { requestAnimationFrame(loop); const B = document.body, on = B.dataset.world && B.dataset.world !== 'earth' && B.dataset.world !== 'garage' && !document.hidden; cv.style.opacity = on ? 1 : 0; if (!on) return;
      const m = B.dataset.mood || ''; if (m !== mode) seed(m); const W = innerWidth, H = innerHeight; g.clearRect(0, 0, W, H);
      for (const q of P) {
        if (mode === 'regen') { q.y += q.v; q.x -= q.v * .18; if (q.y > H) { q.y = -20; q.x = Math.random() * W * 1.2; } g.strokeStyle = 'rgba(190,220,255,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + q.v * .18 * 1.6, q.y - q.v * 1.6); g.stroke(); }
        else if (mode === 'schnee') { q.y += q.v; q.x += Math.sin(t / 1400 + q.p) * .4; if (q.y > H) { q.y = -5; q.x = Math.random() * W; } g.fillStyle = 'rgba(245,250,255,.75)'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.fill(); }
        else if (mode === 'nebel') { q.x += q.v; if (q.x - q.r > W) q.x = -q.r; const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); gr.addColorStop(0, 'rgba(220,226,234,.07)'); gr.addColorStop(1, 'rgba(220,226,234,0)'); g.fillStyle = gr; g.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
        else { const a = .25 + .35 * Math.sin(t / 900 + q.p * 3); g.fillStyle = mode === 'gold' ? `rgba(255,200,130,${a * .6})` : `rgba(210,220,255,${a})`; g.beginPath(); g.arc(q.x, q.y * .55, q.r * .7, 0, 7); g.fill(); } } };
    requestAnimationFrame(loop); })();
  if (last && last.mood) applyMood(last.mood);
  setTimeout(() => run(), 2500); setInterval(() => run(), 30 * 60e3);
  window.PULSE = { run, cardsHtml, speech, get last() { return last; }, moon, act };
})();
