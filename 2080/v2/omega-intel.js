/* JARVIS OMEGA 2080 · INTELLIGENCE EVOLUTION
   1) Gesprächskontext: JARVIS kennt Tag, Arbeitsort, Wetter, Wege, Erinnerungen → versteht Folgefragen (echte KI, kein fester Dialog).
   2) Gedächtnis-Zentrale: Profil (Arbeitsplan, Projekte, Interessen, Gewohnheiten, Ziele) – einsehen, korrigieren, löschen; nur mit Zustimmung.
   3) Wächter: prüft echte Daten (Wetter morgen, Arbeitsweg, Rechnungen, Erinnerungen, Erdbeben) und meldet Veränderungen.
   4) Erinnerungen: aus dem Gespräch per KI erkannt, in JARVIS gespeichert, als Kalender-Erinnerung (.ics) aufs iPhone übernehmbar.
   5) Universal Connection Center: jeder Dienst mit echter Prüfung und dem einzigen nötigen Schritt.
   6) Daily Experience: Morgen · Arbeit · Fahrt · Abend · Freizeit, plus «Ausflug des Tages» nach echtem Wetter.
   iOS-Grenzen ehrlich: Web-Apps dürfen keine Hintergrund-Prüfungen und keine selbst geplanten Mitteilungen ausführen.
   Ohne geschlossene App meldet nur der Server-Takt (Push) – dieser braucht den Takt-Schlüssel. */
(() => {
  const $ = s => document.querySelector(s), B = document.body;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const T = (u, ms = 10000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) });
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const now = () => (window.RX && RX.now ? RX.now() : new Date());
  const zh = (d, o) => d.toLocaleString('de-CH', Object.assign({ timeZone: 'Europe/Zurich' }, o));
  const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const toast = m => window.APP && APP.toast ? APP.toast(m) : console.log(m);

  /* ================= Profil (Gerät) – nichts davon liegt im öffentlichen Repository ================= */
  const PROF = Object.assign({ consent: false, plan: {}, projekte: '', interessen: '', gewohnheiten: '', ziele: '', arbeitsbeginn: '08:00', puffer: 10 }, LS.get('ox_profile', {}));
  const saveProf = () => LS.set('ox_profile', PROF);
  const FIL = () => (window.HUB && HUB.FILIALEN) || [];
  async function geo(q) {
    const cache = LS.get('ox_geo', {}); if (cache[q]) return cache[q];
    const r = await T('https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&sr=4326&searchText=' + encodeURIComponent(q), 9000).then(r => r.json()).catch(() => null);
    const a = r && r.results && r.results[0] && r.results[0].attrs; if (!a) return null;
    cache[q] = { lat: a.lat, lon: a.lon, name: q }; LS.set('ox_geo', cache); return cache[q];
  }
  const dayKey = d => String(d.getDay());
  function workOn(d) {   // Arbeitsort an einem Tag: Tages-Ansage («Heute arbeite ich in …») > Wochenplan
    const P = (window.DRIVE && DRIVE.places) || {}; const iso = d.toISOString().slice(0, 10);
    if (P.work && P.work.day === iso) return P.work.k;
    return PROF.plan[dayKey(d)] || null;
  }
  const home = () => ((window.DRIVE && DRIVE.places) || {}).home || null;

  /* ================= Daten (echt) ================= */
  const cache = {};
  const memo = async (k, ms, f) => { const c = cache[k]; if (c && Date.now() - c.at < ms) return c.v; const v = await f(); cache[k] = { at: Date.now(), v }; return v; };
  async function forecast(lat, lon) {
    return memo('fc' + lat.toFixed(2) + lon.toFixed(2), 15 * 60e3, async () => {
      const d = await T(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&hourly=temperature_2m,precipitation,snowfall,weather_code,wind_gusts_10m,visibility&daily=temperature_2m_min,temperature_2m_max,precipitation_sum,snowfall_sum,wind_gusts_10m_max,sunrise,sunset,weather_code&timezone=Europe%2FZurich&forecast_days=3`, 10000).then(r => r.json());
      if (!d.daily) throw new Error('Open-Meteo ohne Daten'); return d; });
  }
  async function drive(from, to) {   // Fahrzeit (OSRM, ohne Live-Verkehr) – TomTom-Verkehr nur wenn im Server eingerichtet
    return memo('rt' + [from.lat, from.lon, to.lat, to.lon].map(x => x.toFixed(3)).join(), 10 * 60e3, async () => {
      const r = await T(`https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`, 10000).then(r => r.json());
      const rt = r.routes && r.routes[0]; if (!rt) throw new Error('Route nicht gefunden'); return { min: Math.round(rt.duration / 60), km: +(rt.distance / 1000).toFixed(1), quelle: 'OSRM (ohne Live-Verkehr)' }; });
  }
  async function srvTraffic(to, from) {   // falls TomTom im Server eingerichtet: Live-Verzögerung
    try { const d = await T(`${API}route?to=${encodeURIComponent(to)}&lat=${from.lat}&lon=${from.lon}`, 14000).then(r => r.ok ? r.json() : null); const r = d && (d.routen || d.routes || [])[0]; if (r && (r.verkehr_min != null || r.delay_min != null)) return { delay: r.verkehr_min ?? r.delay_min, quelle: d.quelle || 'TomTom' }; } catch (e) {}
    return null;
  }
  const WMO = c => ({ 0: 'klar', 1: 'heiter', 2: 'teils bewölkt', 3: 'bedeckt', 45: 'Nebel', 48: 'Raureifnebel', 51: 'Niesel', 53: 'Niesel', 55: 'Niesel', 56: 'gefrierender Niesel', 61: 'Regen', 63: 'Regen', 65: 'starker Regen', 66: 'gefrierender Regen', 71: 'Schnee', 73: 'Schnee', 75: 'starker Schnee', 80: 'Schauer', 81: 'Schauer', 82: 'heftige Schauer', 85: 'Schneeschauer', 86: 'Schneeschauer', 95: 'Gewitter' }[c] || '');
  function dayOf(fc, i) { const D = fc.daily; return { datum: D.time[i], min: Math.round(D.temperature_2m_min[i]), max: Math.round(D.temperature_2m_max[i]), regen: D.precipitation_sum[i], schnee: D.snowfall_sum[i], boeen: Math.round(D.wind_gusts_10m_max[i]), wetter: WMO(D.weather_code[i]), auf: (D.sunrise[i] || '').slice(11), unter: (D.sunset[i] || '').slice(11) }; }

  /* ================= Erinnerungen ================= */
  let REM = LS.get('ox_rem', []); const saveRem = () => LS.set('ox_rem', REM);
  function addReminder(titel, at, notiz = '') { const r = { id: Date.now().toString(36), titel, at: new Date(at).toISOString(), notiz, erledigt: false, erstellt: new Date().toISOString() }; REM.push(r); saveRem(); schedule(); return r; }
  function ics(r) {   // echte Kalender-Erinnerung fürs iPhone (Kalender öffnet sich mit «Hinzufügen»)
    const f = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'), s = new Date(r.at), e = new Date(s.getTime() + 15 * 60e3);
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JARVIS OMEGA//DE', 'BEGIN:VEVENT', 'UID:' + r.id + '@jarvis', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(s), 'DTEND:' + f(e), 'SUMMARY:' + r.titel.replace(/[,;\n]/g, ' '), 'DESCRIPTION:' + (r.notiz || 'Von JARVIS').replace(/[,;\n]/g, ' '), 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + r.titel.replace(/[,;\n]/g, ' '), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = 'JARVIS-Erinnerung.ics'; document.body.appendChild(a); a.click(); a.remove();
  }
  let remTimers = [];
  function schedule() { remTimers.forEach(clearTimeout); remTimers = []; const t = Date.now();
    for (const r of REM) { if (r.erledigt) continue; const d = new Date(r.at).getTime() - t; if (d > 0 && d < 864e5) remTimers.push(setTimeout(() => fire(r), d)); else if (d <= 0 && d > -3600e3 && !r.gemeldet) fire(r); } }
  function fire(r) { r.gemeldet = true; saveRem(); notify('Erinnerung', r.titel, 'rem'); speak('Erinnerung, Boss: ' + r.titel); }
  /* KI erkennt Erinnerung aus dem laufenden Gespräch (keine feste Formel) */
  async function reminderFromConversation(text) {
    const hist = (window.VOICE && VOICE.history ? VOICE.history() : []).filter(m => m.role === 'user' || (m.role === 'assistant' && m.content)).slice(-8).map(m => (m.role === 'user' ? 'Boss: ' : 'JARVIS: ') + String(m.content || '').slice(0, 400)).join('\n');
    const ask = `[AUFGABE, nicht vorlesen] Jetzt ist ${zh(now(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} (Europe/Zurich).\nGespräch:\n${hist}\nBoss: ${text}\n\nErstelle daraus genau EINE Erinnerung. Antworte NUR mit JSON: {"titel":"kurz, was zu tun ist","zeit":"YYYY-MM-DDTHH:MM (Zürcher Ortszeit)","begruendung":"woher die Zeit stammt"}. Wenn keine Zeit erkennbar ist: {"frage":"kurze Rückfrage nach der Zeit"}. Keine Werkzeuge verwenden.`;
    const r = await T(API + 'chat', 20000, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages: [{ role: 'user', content: ask }] }) }).then(r => r.json());
    const m = String((r.message && r.message.content) || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('Die KI hat keine Erinnerung erkannt.');
    const j = JSON.parse(m[0]); if (j.frage) return { frage: j.frage };
    // Relative Tage rechnet JARVIS selbst (die KI verrechnet sich nach Mitternacht): heute / morgen / übermorgen nach Zürcher Datum
    const rel = /\bübermorgen\b/i.test(text) ? 2 : (/\bmorgen\b/i.test(text) && !/\b(heute|gestern) morgen\b/i.test(text)) ? 1 : /\bheute\b/i.test(text) ? 0 : null;
    if (rel != null && /T\d{2}:\d{2}/.test(String(j.zeit))) j.zeit = new Date(Date.now() + rel * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' }) + String(j.zeit).slice(String(j.zeit).indexOf('T'));
    const at = zurichToDate(j.zeit); if (!at || isNaN(at)) throw new Error('Zeitpunkt unklar: ' + j.zeit);
    return { r: addReminder(j.titel, at, j.begruendung || ''), quelle: r.quelle };
  }
  function zurichToDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(s || '')); if (!m) return null;
    const guess = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); const off = new Date(guess.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })) - new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' })); return new Date(guess.getTime() - off); }

  /* ================= Hinweise (Wächter) ================= */
  let HINTS = LS.get('ox_hints', []); const saveHints = () => LS.set('ox_hints', HINTS.slice(-60));
  function hint(key, titel, text, prio = 1, quelle = '', aktion = null) {
    const old = HINTS.find(h => h.key === key); if (old && old.text === text) { old.seen = old.seen || false; return; }
    HINTS = HINTS.filter(h => h.key !== key); HINTS.push({ key, titel, text, prio, quelle, aktion, at: new Date().toISOString(), seen: false }); saveHints();
    if (prio >= 2) notify(titel, text, key); paintBadge();
  }
  function notify(titel, text, tagk) {   // Mitteilung nur, solange JARVIS offen ist und du es erlaubt hast (iOS-Grenze)
    toast(titel + ': ' + text);
    try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(reg => reg ? reg.showNotification('JARVIS · ' + titel, { body: text, tag: tagk }) : new Notification('JARVIS · ' + titel, { body: text, tag: tagk })) : new Notification('JARVIS · ' + titel, { body: text, tag: tagk }); } catch (e) {}
  }
  function speak(t) { try { if (window.VOICE && VOICE.say) VOICE.say(t); } catch (e) {} }
  const W = { last: LS.get('ox_watch', {}), running: false };
  function watch() { if (W.running) return W.running; W.running = watchRun().finally(() => { W.running = false; }); return W.running; }
  async function watchRun() {
    const out = [];
    const job = async (name, f) => { try { await f(); out.push([name, 'ok']); } catch (e) { out.push([name, e.message]); } };
    const h = home() || { name: 'Bern', lat: 46.948, lon: 7.4474 };
    await job('Wetter morgen', async () => { const fc = await forecast(h.lat, h.lon); const m = dayOf(fc, 1);
      if (m.schnee >= .5) hint('wx-snow-' + m.datum, 'Schnee morgen', `Morgen ${m.schnee} cm Neuschnee erwartet (${m.min} bis ${m.max}°). Früher losfahren, Winterreifen.`, 2, 'Open-Meteo');
      else if (m.min <= 0 && m.regen > .2) hint('wx-ice-' + m.datum, 'Glätte morgen', `Morgen Niederschlag bei ${m.min}° – Glättegefahr.`, 2, 'Open-Meteo');
      if (m.boeen >= 60) hint('wx-wind-' + m.datum, 'Sturm morgen', `Böen bis ${m.boeen} km/h erwartet.`, 2, 'Open-Meteo');
      if (m.regen >= 8) hint('wx-rain-' + m.datum, 'Viel Regen morgen', `${m.regen} mm Regen erwartet.`, 1, 'Open-Meteo'); });
    await job('Arbeitsweg', async () => { const [bh, bm] = String(PROF.arbeitsbeginn || '08:00').split(':').map(Number), n = now(), beforeWork = n.getHours() * 60 + n.getMinutes() < bh * 60 + bm;   // nächster Arbeitstag: heute, solange die Arbeit noch nicht begonnen hat, sonst morgen
      const t = beforeWork && workOn(n) ? n : new Date(n.getTime() + 864e5), k = workOn(t); if (!k || !home()) return;
      const f = FIL().find(x => x.k === k); const z = f && await geo(f.a); if (!z) return; const d = await drive(home(), z); const live = await srvTraffic(f.a, home());
      const base = LS.get('ox_base_' + k, null); if (!base) LS.set('ox_base_' + k, d.min);
      const delay = live ? live.delay : base ? d.min - base : 0;
      let rs = 0, grund = ''; try { const m = dayOf(await forecast(h.lat, h.lon), t.getDate() === now().getDate() ? 0 : 1); if (m.schnee >= 1) { rs = 15; grund = 'Schnee'; } else if (m.min <= 0) { rs = 10; grund = 'Frost'; } } catch (e) {}
      const day = t.toLocaleDateString('en-CA', { timeZone: 'Europe/Zurich' }), go = new Date(zurichToDate(day + 'T' + PROF.arbeitsbeginn).getTime() - (d.min + (delay > 0 ? delay : 0) + PROF.puffer + rs) * 60e3);   // immer Zürcher Zeit, egal welche Zeitzone das Gerät hat
      W.commute = { k, min: d.min, km: d.km, delay: live ? live.delay : null, quelle: live ? live.quelle : d.quelle, losfahren: go, tag: WD[t.getDay()], reserve: rs, grund };
      if (live && live.delay >= 8) hint('traffic-' + k, 'Stau auf dem Arbeitsweg', `Nach ${k}: ${live.delay} min Verzögerung (${live.quelle}). Losfahren spätestens ${zh(go, { hour: '2-digit', minute: '2-digit' })}.`, 2, live.quelle); });
    await job('Rechnungen', async () => { if (!window.VAULT || !VAULT.tok) return; const d = await VAULT.call('rec-list', null, '&modul=finanzen');
      for (const e of (d.eintraege || []).filter(x => x.typ === 'rechnung')) { const r = e.data || {}; const due = new Date(r.faellig); if (isNaN(due) || r.bezahlt) continue; const days = Math.round((due - now()) / 864e5);
        if (days >= 0 && days <= 3) hint('bill-' + e.id, 'Rechnung fällig', `${r.name || 'Rechnung'} ${r.betrag ? '(' + r.betrag + ' CHF) ' : ''}fällig ${days === 0 ? 'heute' : 'in ' + days + ' Tag' + (days > 1 ? 'en' : '')}.`, 2, 'Deine Finanzdaten'); } });
    await job('Erdbeben', async () => { const d = await T('https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=' + new Date(Date.now() - 864e5).toISOString() + '&minmagnitude=4&latitude=46.8&longitude=8.2&maxradiuskm=600', 10000).then(r => r.json());
      for (const f of (d.features || []).slice(0, 2)) hint('eq-' + f.id, 'Erdbeben in der Region', `M${f.properties.mag.toFixed(1)} · ${f.properties.place}`, 1, 'USGS'); });
    await job('Erinnerungen', async () => { const t = Date.now(); for (const r of REM) if (!r.erledigt && new Date(r.at) - t < 3600e3 && new Date(r.at) - t > 0) hint('rem-' + r.id, 'Bald fällig', r.titel + ' um ' + zh(new Date(r.at), { hour: '2-digit', minute: '2-digit' }), 1, 'Deine Erinnerungen'); });
    W.last = { at: new Date().toISOString(), jobs: out }; LS.set('ox_watch', W.last); paintBadge(); refreshOpenRoom();
  }
  function paintBadge() { const n = HINTS.filter(h => !h.seen).length; const b = document.querySelector('#oxWorlds [data-w="life"]'); if (b) b.dataset.badge = n ? String(n) : ''; }

  /* ================= Kontext für das Gespräch (macht Folgefragen möglich) ================= */
  async function context() {
    const d = now(), morgen = new Date(d.getTime() + 864e5), parts = [];
    parts.push('Regeln: Den Boss immer duzen (du/dein/dir, nie Sie/Ihr/Ihnen) – diese Anrede-Regel hat Vorrang vor allen anderen Anweisungen. Gesprochene Sprache, kein Markdown, keine Sternchen, keine Listen. Nur Fakten aus diesem Kontext oder aus Werkzeugen verwenden.');
    parts.push(`Kontext von JARVIS (nicht vorlesen): Jetzt ${zh(d, { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.`);
    const h = home(); parts.push(h ? `Zuhause: ${h.name}.` : 'Zuhause: nicht festgelegt (Bern als Annahme).');
    const wh = workOn(d), wm = workOn(morgen); if (wh || wm) parts.push(`Arbeitsort heute: ${wh || 'frei/unbekannt'}; morgen (${WD[morgen.getDay()]}): ${wm || 'frei/unbekannt'}. Arbeitsbeginn ${PROF.arbeitsbeginn}.`);
    try { const pos = h || { lat: 46.948, lon: 7.4474 }; const fc = await forecast(pos.lat, pos.lon); const a = dayOf(fc, 0), b = dayOf(fc, 1);
      parts.push(`Wetter heute: ${a.wetter}, ${a.min} bis ${a.max}°, Regen ${a.regen} mm, Schnee ${a.schnee} cm. Morgen: ${b.wetter}, ${b.min} bis ${b.max}°, Regen ${b.regen} mm, Schnee ${b.schnee} cm, Böen ${b.boeen} km/h (Open-Meteo).`); } catch (e) {}
    if (W.commute) parts.push(`Arbeitsweg ${W.commute.tag} nach ${W.commute.k}: ${W.commute.min} min, ${W.commute.km} km (${W.commute.quelle})${W.commute.delay != null ? ', Verzögerung ' + W.commute.delay + ' min' : ''}. EMPFOHLENE ABFAHRT (bereits korrekt berechnet = Arbeitsbeginn minus Fahrzeit minus ${PROF.puffer} min Puffer${W.commute.reserve ? ` minus ${W.commute.reserve} min Reserve wegen ${W.commute.grund}` : ''}; genau diese Zeit nennen, nichts dazurechnen): ${zh(W.commute.losfahren, { hour: '2-digit', minute: '2-digit' })} Uhr – genau diese Zeit nennen, nicht neu rechnen.`);
    const fl = FIL(); if (fl.length) parts.push('Onlyhair-Filialen: ' + fl.map(f => f.k + ' (' + f.a + ')').join('; ') + '.');
    const open = REM.filter(r => !r.erledigt).slice(-5); if (open.length) parts.push('Offene Erinnerungen: ' + open.map(r => r.titel + ' (' + zh(new Date(r.at), { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ')').join('; ') + '.');
    const fresh = HINTS.filter(x => Date.now() - new Date(x.at) < 864e5).slice(-4); if (fresh.length) parts.push('Aktuelle Hinweise: ' + fresh.map(x => x.titel + ': ' + x.text).join(' | '));
    if (PROF.consent) { for (const [k, n] of [['projekte', 'Projekte'], ['interessen', 'Interessen'], ['gewohnheiten', 'Gewohnheiten'], ['ziele', 'Ziele']]) if (PROF[k]) parts.push(n + ': ' + PROF[k].slice(0, 220) + '.'); }
    parts.push('Kalender und Gmail: ' + (LS.get('ox_google', null) ? 'verbunden' : 'nicht verbunden – sag das ehrlich, statt Termine zu erfinden') + '. Für «erinnere mich» legt JARVIS selbst eine Erinnerung an.');
    return parts.join(' ').slice(0, 2800);
  }
  window.JV_CONTEXT = context;

  /* ================= Sprachbefehle (vor Navigation/KI) ================= */
  const prev = window.AE_LOCAL;
  window.AE_LOCAL = async text => {
    const t = text.toLowerCase().trim();
    // Abfahrt: feste, berechnete Zeit – nicht der KI überlassen
    if (/\b(wann|um wie viel uhr)\b.*\b(los ?fahren|abfahren|losgehen|aufbrechen)\b/.test(t) && W.commute && W.commute.losfahren) { const c = W.commute;
      return `${c.tag === WD[now().getDay()] ? 'Heute' : 'Am ' + c.tag} um ${zh(c.losfahren, { hour: '2-digit', minute: '2-digit' })}, Boss. ${c.min} Minuten nach ${c.k}${c.delay ? `, ${c.delay} Minuten Verzögerung eingerechnet` : ''}, ${PROF.puffer} Minuten Puffer${c.reserve ? ` und ${c.reserve} Minuten Reserve wegen ${c.grund}` : ''}.`; }
    if (/^(erinnere? mich|erinner mich|bitte erinnere|merk ?dir.*(erinner|termin))/.test(t)) {
      try { const r = await reminderFromConversation(text); if (r.frage) return r.frage;
        refreshOpenRoom(); return `Erledigt, Boss: «${r.r.titel}» am ${zh(new Date(r.r.at), { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Im Alltag kannst du die Erinnerung auch in deinen iPhone-Kalender übernehmen.`; }
      catch (e) { return 'Die Erinnerung konnte ich nicht anlegen: ' + e.message; } }
    if (/^(was gibt'?s neues|hinweise|was ist los|lage)$/.test(t)) { await watch(); const h = HINTS.filter(x => !x.seen).slice(-4); return h.length ? h.map(x => x.titel + ': ' + x.text).join(' ') : 'Keine neuen Hinweise, Boss.'; }
    if (/(verbindungen|connection center|schnittstellen)/.test(t)) { window.RXUI && RXUI.openWorld('intel'); setTimeout(() => openPanel('connect'), 300); return 'Hier sind alle Verbindungen und was jeweils noch fehlt.'; }
    if (/gedächtnis|was weisst du über mich/.test(t) && t.split(' ').length <= 6) { window.RXUI && RXUI.openWorld('intel'); setTimeout(() => openPanel('memory'), 300); return 'Dein Gedächtnis, Boss. Du kannst jeden Eintrag einsehen, korrigieren oder löschen.'; }
    return prev ? prev(text) : null;
  };
  // Zustimmung respektieren: ohne Zustimmung speichert die KI nichts dauerhaft
  const guardTools = () => { if (!window.APP || !APP.tools || APP.tools.__oxGuard) return; const s = APP.tools.jarvis_memory_save; if (s) APP.tools.jarvis_memory_save = async a => PROF.consent ? s(a) : JSON.stringify({ gespeichert: false, grund: 'Der Boss hat das dauerhafte Gedächtnis (noch) nicht freigegeben. Biete an, es in LIFE → Gedächtnis zu aktivieren.' }); APP.tools.__oxGuard = 1; };
  setTimeout(guardTools, 1500);

  /* ================= Universal Connection Center ================= */
  const SERVICES = [
    ['gmail', 'Gmail', 'Kommunikation', 'Einrichtungszentrum Schritt 3: eigener Google-Zugang, dann «Mit Google verbinden» (nur Kopfzeilen lesen)', 'panel:setup'],
    ['cal', 'Google Calendar', 'Termine', 'Einrichtungszentrum Schritt 3 (Kalender nur lesen) – danach Termine im Morgenbriefing und Guardian-Warnungen', 'panel:setup'],
    ['drive', 'Google Drive', 'Dokumente', 'Einrichtungszentrum Schritt 3 (nur Dateiliste) – zuletzt geänderte Dokumente im Control Room', 'panel:setup'],
    ['github', 'GitHub', 'Projekte', 'Einrichtungszentrum Schritt 4: Nur-Lese-Token einfügen – JARVIS prüft ihn sofort beim Anbieter', 'panel:setup'],
    ['nexora', 'NEXORA', 'Webdesign-Agentur', 'Neue Kundenanfragen an nexora.swiss@gmail.com erkennt der Guardian, sobald Gmail verbunden ist', 'panel:setup'],
    ['hevra', 'HEVRA', 'App (Expo/Supabase)', 'Fehlgeschlagene Tests meldet der Engineer-Agent, sobald GitHub verbunden ist', 'panel:setup'],
    ['azzyno', 'AZZYNO', 'Musik', 'YouTube-Statistik über Schritt 3; Spotify for Artists bietet keine Schnittstelle → CSV-Export importieren', 'hub:onlyhair'],
    ['onlyhair', 'Onlyhair', '4 Filialen', 'Deine Daten in JARVIS (Face ID); Salonkee nur per Export', 'hub:onlyhair'],
    ['spotify', 'Spotify', 'Musik', 'Vorbereitet: eigene App im Spotify-Developer-Dashboard (kostenlos). Der Server-Teil braucht noch deine Freigabe für die Veröffentlichung', null],
    ['youtube', 'YouTube', 'Kanal-Statistik', 'Einrichtungszentrum Schritt 3 (YouTube, nur lesen)', 'panel:setup'],
    ['audi', 'Audi connect', 'Fahrzeug', 'Keine offizielle API für Privatpersonen – bewusst keine inoffiziellen Zugänge', 'hub:fahrzeuge'],
    ['fin', 'Finanzdienste', 'Kurse & Depot', 'Kurse live (verzögert). Depot: Saxo-OAuth in der klassischen Ansicht; Handel nur Simulation', 'classic'],
    ['wx', 'Wetterdienste', 'Open-Meteo', 'Kostenlos, ohne Konto', null],
    ['traffic', 'Verkehrsdienste', 'OSRM, ÖV, TomTom', 'Live-Stau: Einrichtungszentrum Schritt 5 (TomTom, kostenloses Kontingent)', 'panel:setup'],
    ['push', 'Mitteilungen & Hintergrund-Takt', 'Proaktive Hinweise', 'Einrichtungszentrum Schritte 1 und 2', 'panel:setup'],
  ];

  async function checkServices() {
    const st = {}; const set = (k, s, d) => { st[k] = { s, d }; };
    let srv = null; if (window.VAULT && VAULT.tok) { try { srv = (await VAULT.call('connectors')).verbindungen; } catch (e) {} }
    const fs = n => srv && srv.find(x => x.name === n);
    const g = fs('Gmail'), c = fs('Google Kalender'), tt = fs('TomTom');
    set('gmail', g ? (g.status === 'verbunden' ? 'LIVE' : 'NICHT EINGERICHTET') : 'ANMELDUNG', g ? g.hinweis : 'Mit Face ID anmelden, dann prüfe ich den Server-Status.');
    set('cal', c ? (c.status === 'verbunden' ? 'LIVE' : 'NICHT EINGERICHTET') : 'ANMELDUNG', c ? c.hinweis : '');
    LS.set('ox_google', g && g.status === 'verbunden' ? 1 : null);
    set('drive', 'NICHT EINGERICHTET', ''); set('youtube', 'NICHT EINGERICHTET', ''); set('spotify', 'NICHT EINGERICHTET', ''); set('audi', 'NICHT MÖGLICH', '');
    try { const r = await T('https://api.github.com/users/azzyno/repos?per_page=30', 9000); const d = await r.json(); set('github', 'LIVE', Array.isArray(d) ? d.length + ' öffentliche Repositories sichtbar · privat: Token nötig' : 'Antwort unklar'); } catch (e) { set('github', 'OFFLINE', e.message); }
    set('nexora', st.gmail.s === 'LIVE' ? 'LIVE' : 'NICHT EINGERICHTET', 'Statische Website (index.html) im privaten Repository; Formular erzeugt E-Mail-Entwurf');
    set('hevra', 'NICHT EINGERICHTET', 'Expo SDK 58 · Supabase · CI-Workflow vorhanden');
    set('azzyno', 'NICHT EINGERICHTET', ''); set('onlyhair', window.VAULT && VAULT.tok ? 'LIVE' : 'ANMELDUNG', 'Deine eingetragenen Daten');
    for (let k = 0; k < 2 && (!st.fin || st.fin.s !== 'VERZÖGERT'); k++) { try { const r = await T(API + 'quotes?s=^SSMI', 15000); set('fin', r.ok ? 'VERZÖGERT' : 'OFFLINE', r.ok ? 'Yahoo Finance' : 'HTTP ' + r.status); } catch (e) { set('fin', 'OFFLINE', e.message); } }
    try { const r = await T('https://api.open-meteo.com/v1/forecast?latitude=46.95&longitude=7.45&current=temperature_2m', 8000); set('wx', r.ok ? 'LIVE' : 'OFFLINE', 'Open-Meteo'); } catch (e) { set('wx', 'OFFLINE', e.message); }
    set('traffic', tt ? (tt.status === 'verbunden' ? 'LIVE' : 'TEILWEISE') : 'TEILWEISE', tt && tt.status === 'verbunden' ? 'TomTom aktiv' : 'Strecken live, Stau-Daten fehlen (TomTom-Schlüssel)');
    const push = 'Notification' in window ? Notification.permission : 'nicht unterstützt';
    set('push', push === 'granted' ? 'TEILWEISE' : 'NICHT EINGERICHTET', `Mitteilungen auf diesem Gerät: ${push === 'granted' ? 'erlaubt' : push}. Hintergrund-Takt: Schlüssel fehlt (zuletzt geprüft im GitHub-Workflow).`);
    return st;
  }

  /* ================= Daily Experience ================= */
  function phase() { const d = now(), h = d.getHours() + d.getMinutes() / 60, wd = d.getDay(), work = workOn(d);
    if (B.dataset.rxmode === 'vehicle' || (window.DRIVE && document.querySelector('#aeDrive:not([hidden])'))) return 'fahrt';
    if (h < 10.5) return 'morgen'; if (work && h < 18.5 && wd !== 0) return 'arbeit'; if (h >= 18.5) return 'abend'; return 'freizeit'; }
  const SPOTS = [['Oeschinensee', 46.4986, 7.7271], ['Niesen', 46.6466, 7.6510], ['Thunersee Spiez', 46.6886, 7.6800], ['Gantrisch', 46.7090, 7.4430], ['Murten', 46.9283, 7.1170], ['Emmental Lüderenalp', 46.9714, 7.7811], ['Gurten', 46.9196, 7.4396], ['Aareschlucht', 46.7240, 8.2200]];
  async function ausflug() { return memo('ausflug', 30 * 60e3, async () => {
    const d = await T('https://api.open-meteo.com/v1/forecast?latitude=' + SPOTS.map(s => s[1]).join(',') + '&longitude=' + SPOTS.map(s => s[2]).join(',') + '&daily=weather_code,temperature_2m_max,precipitation_sum,sunshine_duration&timezone=Europe%2FZurich&forecast_days=2', 12000).then(r => r.json());
    const arr = Array.isArray(d) ? d : [d]; const i = now().getHours() >= 15 ? 1 : 0;
    const sc = arr.map((x, k) => ({ n: SPOTS[k][0], lat: SPOTS[k][1], lon: SPOTS[k][2], sonne: Math.round((x.daily.sunshine_duration[i] || 0) / 3600 * 10) / 10, max: Math.round(x.daily.temperature_2m_max[i]), regen: x.daily.precipitation_sum[i], w: WMO(x.daily.weather_code[i]) })).sort((a, b) => (b.sonne - b.regen * 2) - (a.sonne - a.regen * 2));
    return { tag: i ? 'morgen' : 'heute', top: sc[0], alle: sc }; }); }

  /* ================= Oberfläche: Panels in den Welten ================= */
  function panelShell(title, kicker, html) { return `<div class="ox-panel"><header><small>${esc(kicker)}</small><h2>${esc(title)}</h2><button class="ox-pclose" data-pclose>✕</button></header><div class="ox-pbody">${html}</div></div>`; }
  let openKey = null;
  async function openPanel(key) {
    openKey = key; document.body.classList.add('ox-pop'); let host = $('#oxPanel'); if (!host) { host = document.createElement('section'); host.id = 'oxPanel'; document.querySelector('#ox').append(host); host.addEventListener('click', onPanelClick); host.addEventListener('submit', onPanelSubmit); }
    host.hidden = false; host.innerHTML = panelShell(...PANELS[key].head, '<p class="ox-dim">Lade …</p>');
    try { host.querySelector('.ox-pbody').innerHTML = await PANELS[key].body(); } catch (e) { host.querySelector('.ox-pbody').innerHTML = `<p>${tag('OFFLINE')} ${esc(e.message)}</p>`; }
  }
  function closePanel() { const h = $('#oxPanel'); if (h) h.hidden = true; openKey = null; document.body.classList.remove('ox-pop'); }
  function refreshOpenRoom() { if (openKey && $('#oxPanel') && !$('#oxPanel').hidden) openPanel(openKey); const n = document.querySelector('#oxNow'); if (n) nowCard().then(h => { n.innerHTML = h; }); }
  const PANELS = {
    memory: { head: ['Gedächtnis', 'INTELLIGENZ'], body: async () => {
      const P = (window.DRIVE && DRIVE.places) || {}; const wd = [1, 2, 3, 4, 5, 6, 0];
      let srv = ''; if (window.VAULT && VAULT.tok) { try { const d = await VAULT.call('list'); srv = `<h3>Server-Gedächtnis (verschlüsselt) · ${d.anzahl ?? d.eintraege.length} Einträge</h3><div class="ox-mem">${d.eintraege.slice(0, 40).map(m => `<div class="ox-mi"><span>${esc(m.kategorie)} · ${esc(m.quelle)}</span><b>${esc(m.thema)}</b><p contenteditable="true" data-memedit="${esc(m.id)}" data-kat="${esc(m.kategorie)}" data-thema="${esc(m.thema)}">${esc(m.inhalt)}</p><div><button class="ox-mini" data-memsave="${esc(m.id)}">Korrektur speichern</button><button class="ox-mini" data-memdel="${esc(m.id)}">Löschen</button></div></div>`).join('')}</div>`; } catch (e) { srv = `<p>${tag('OFFLINE')} ${esc(e.message)}</p>`; } }
      else srv = `<p>Das dauerhafte Server-Gedächtnis ist mit Face ID geschützt. <button class="ox-btn" data-act2="login">Mit Face ID anmelden</button></p>`;
      return `<label class="ox-consent"><input type="checkbox" data-consent ${PROF.consent ? 'checked' : ''}> <span><b>JARVIS darf sich dauerhaft erinnern.</b> Ohne Haken speichert die KI nichts; dein Profil bleibt dann nur auf diesem Gerät und wird nicht ins Gespräch gegeben.</span></label>
        <form data-form="profile" class="ox-prof">
          <h3>Arbeitsplan (für Arbeitsweg und Abfahrtszeit)</h3>
          <div class="ox-plan">${wd.map(i => `<label><span>${WD[i].slice(0, 2)}</span><select name="d${i}"><option value="">–</option>${FIL().map(f => `<option ${PROF.plan[i] === f.k ? 'selected' : ''}>${esc(f.k)}</option>`).join('')}</select></label>`).join('')}</div>
          <div class="ox-row"><label>Arbeitsbeginn <input name="arbeitsbeginn" type="time" value="${esc(PROF.arbeitsbeginn)}"></label><label>Puffer (min) <input name="puffer" type="number" min="0" max="60" value="${PROF.puffer}"></label></div>
          <p class="ox-dim">Zuhause: ${P.home ? esc(P.home.name) : 'nicht festgelegt – sag «Meine Adresse ist …»'} (nur auf diesem Gerät)</p>
          ${[['projekte', 'Projekte', 'NEXORA (Webdesign-Agentur), HEVRA (App), AZZYNO (Musik), Onlyhair …'], ['interessen', 'Interessen', 'z. B. Autos, Kurdistan, Musik, Börse'], ['gewohnheiten', 'Gewohnheiten', 'z. B. Training Di/Do 19 Uhr'], ['ziele', 'Ziele', 'z. B. 5. Filiale bis 2028']].map(([k, n, ph]) => `<label class="ox-field"><span>${n}</span><textarea name="${k}" rows="2" placeholder="${ph}">${esc(PROF[k])}</textarea></label>`).join('')}
          <div class="ox-row"><button class="ox-btn">Profil speichern</button>${window.VAULT && VAULT.tok ? '<button type="button" class="ox-btn" data-act2="sync">Auch im Server-Gedächtnis sichern</button>' : ''}<button type="button" class="ox-btn" data-act2="wipe">Profil auf diesem Gerät löschen</button></div>
        </form>${srv}`; } },
    hints: { head: ['Hinweise', 'ALLTAG · WÄCHTER'], body: async () => {
      HINTS.forEach(h => { h.seen = true; }); saveHints(); paintBadge();
      const list = HINTS.slice().reverse().slice(0, 30);
      return `<p class="ox-dim">Letzte Prüfung: ${W.last.at ? zh(new Date(W.last.at), { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'noch keine'} · ${(W.last.jobs || []).map(j => esc(j[0]) + ': ' + (j[1] === 'ok' ? '✓' : /fetch|network|load failed|timed? ?out|abort/i.test(j[1]) ? 'nicht erreichbar' : esc(j[1]))).join(' · ')}</p>
        <div class="ox-row"><button class="ox-btn" data-act2="watch">Jetzt prüfen</button><button class="ox-btn" data-act2="notif">Mitteilungen erlauben</button></div>
        ${list.length ? list.map(h => `<div class="ox-hint p${h.prio}"><b>${esc(h.titel)}</b><p>${esc(h.text)}</p><span>${zh(new Date(h.at), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(h.quelle)}</span></div>`).join('') : '<p>Keine Hinweise. JARVIS prüft alle 10 Minuten, solange er geöffnet ist.</p>'}
        <p class="ox-dim">iOS erlaubt Web-Apps keine Prüfungen im Hintergrund. Bei geschlossener App meldet nur der Server-Takt per Push – dafür fehlt noch der Takt-Schlüssel (Verbindungen → Hintergrund-Takt).</p>`; } },
    rem: { head: ['Erinnerungen', 'ALLTAG'], body: async () => {
      const open = REM.filter(r => !r.erledigt).sort((a, b) => new Date(a.at) - new Date(b.at));
      return `<form data-form="rem" class="ox-inline"><input name="txt" placeholder="z. B. «Reifenwechsel Audi morgen 17 Uhr» – die KI erkennt die Zeit"><button>Anlegen</button></form>
        ${open.length ? open.map(r => `<div class="ox-hint"><b>${esc(r.titel)}</b><p>${zh(new Date(r.at), { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${r.notiz ? ' · ' + esc(r.notiz) : ''}</p><div><button class="ox-mini" data-ics="${r.id}">In iPhone-Kalender</button><button class="ox-mini" data-remdone="${r.id}">Erledigt</button><button class="ox-mini" data-remdel="${r.id}">Löschen</button></div></div>`).join('') : '<p class="ox-dim">Keine offenen Erinnerungen. Sag z. B. «Erinnere mich daran» nach einer Antwort von JARVIS.</p>'}`; } },
    connect: { head: ['Verbindungen', 'INTELLIGENZ · DIENSTE'], body: async () => { const st = await checkServices();
      return `<p class="ox-dim">Jeder Status ist eine echte Prüfung von eben. Wo «deine Freigabe» steht, braucht es eine persönliche Autorisierung – alles andere ist vorbereitet. Keine Kosten ohne deine Zustimmung.</p>
        <div class="ox-svc">${SERVICES.map(([k, n, b, need, act]) => { const s = st[k] || { s: '–', d: '' }; return `<div class="ox-si"><div><b>${esc(n)}</b><small>${esc(b)}</small></div>${tag(s.s)}<p>${esc(s.d || '')}</p><p class="ox-dim">${esc(need)}</p>${act ? `<button class="ox-mini" data-act3="${act}">Öffnen</button>` : ''}</div>`; }).join('')}</div>`; } },
    voice: { head: ['Stimme', 'INTELLIGENZ'], body: async () => { const cur = LS.get('jv_voice', 'Charon');
      return `<p>Tiefe, ruhige Stimmen von Google (Gemini-TTS, kostenlose Stufe über deinen bestehenden Schlüssel). Standard: Charon.</p><div class="ox-avsel">${[['Charon', 'tief, ruhig, souverän'], ['Orus', 'fest, klar'], ['Iapetus', 'warm, gelassen'], ['Algenib', 'rau, tief'], ['Fenrir', 'energisch'], ['Alnilam', 'bestimmt']].map(([v, d]) => `<button data-voice="${v}" class="${cur === v ? 'on' : ''}"><b>${v}</b><small>${d}</small></button>`).join('')}</div><p class="ox-dim">Antippen = auswählen und Probe hören.</p>`; } },
  };
  /* ================= FULL AUTONOMY: Einrichtungszentrum, Control Room, Verbrauch ================= */
  const authed = () => !!(window.VAULT && VAULT.tok);
  const loginBox = what => `<p>${esc(what)} ist mit Face ID geschützt.</p><button class="ox-btn" data-act2="login">Mit Face ID anmelden</button>`;
  const row = (ok, title, sub, body) => `<div class="ox-step ${ok ? 'ok' : ''}"><i>${ok ? '✓' : ''}</i><div><b>${esc(title)}</b><small>${esc(sub || '')}</small>${body || ''}</div></div>`;
  const copy = (v, label) => `<div class="ox-copy"><code>${esc(v)}</code><button class="ox-mini" data-copy="${esc(v)}">${esc(label || 'Kopieren')}</button></div>`;
  PANELS.setup = { head: ['Einrichtungszentrum', 'JARVIS · FREIGABEN'], body: async () => {
    if (!authed()) return loginBox('Das Einrichtungszentrum');
    let st; try { st = await VAULT.call('setup-status'); } catch (e) { if (/unbekannte Aktion/.test(e.message)) return `<p>${tag('NICHT EINGERICHTET')} Der Server-Teil des Einrichtungszentrums ist in der isolierten Testumgebung geprüft, aber noch nicht produktiv veröffentlicht. Er wird erst nach deiner Freigabe aktiviert.</p>`; throw e; }
    const P = (window.DRIVE && DRIVE.places) || {}; const planOk = Object.keys(PROF.plan || {}).length > 0;
    const pushState = 'Notification' in window ? ({ default: 'noch nicht gefragt', granted: 'erlaubt', denied: 'abgelehnt – in den iPhone-Einstellungen freigeben' })[Notification.permission] : 'nicht verfügbar';
    const steps = [['Hintergrund-Takt', st.takt.ok], ['Push', st.push.ok], ['Google', st.gmail.ok && st.kalender.ok], ['GitHub', st.github.ok], ['TomTom', st.tomtom.ok], ['Arbeitsplan', st.arbeitsplan.ok && st.arbeitsplan.zuhause]], done = steps.filter(x => x[1]).length, nxt = steps.find(x => !x[1]);
    const prog = `<div class="ox-prog"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="4"/><circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(done / steps.length * 119.4).toFixed(1)} 200" transform="rotate(-90 22 22)"/></svg><div><b>${done} von ${steps.length} eingerichtet</b><small>${nxt ? 'Nächster Schritt: ' + esc(nxt[0]) : 'Alles verbunden. JARVIS arbeitet vollständig.'}</small></div></div>`;
    return prog + `<p class="ox-dim">Alles Technische ist vorbereitet. Jeder Schritt braucht nur noch deine persönliche Autorisierung. Zugangsdaten werden ausschliesslich verschlüsselt auf dem Server gespeichert – nie in der App, nie im Repository.</p>
      ${row(st.takt.ok, '1 · Hintergrund-Takt', st.takt.ok ? 'läuft · letzter Takt ' + zh(new Date(st.takt.letzter), { hour: '2-digit', minute: '2-digit' }) : st.takt.hinweis,
        `<div class="ox-row"><button class="ox-btn" data-act2="tickkey">Schlüssel erzeugen</button><a class="ox-btn" target="_blank" rel="noopener" href="https://github.com/azzyno/jarvis/settings/secrets/actions/new">In GitHub eintragen ↗</a></div><div id="oxTick"></div><p class="ox-dim">Name des Secrets: <b>JARVIS_TICK</b>. Danach arbeitet JARVIS alle 15 Minuten, auch wenn die App geschlossen ist (GitHub führt Zeitpläne nicht immer pünktlich aus).</p>`)}
      ${row(st.push.ok, '2 · Push-Mitteilungen', st.push.ok ? st.push.geraete + ' Gerät(e) verbunden' : 'iPhone: JARVIS zuerst über «Teilen → Zum Home-Bildschirm» installieren, dann hier aktivieren · dieses Gerät: ' + pushState,
        `<button class="ox-btn" data-act2="push">Mitteilungen aktivieren</button>`)}
      ${row(st.gmail.ok && st.kalender.ok, '3 · Google: Gmail, Kalender, Drive, YouTube', st.googleClient.ok ? 'Google-Zugang vorbereitet (' + st.googleClient.quelle + ')' : 'Einmalig: eigenen Google-Zugang anlegen (kostenlos, 3 Minuten)',
        (st.googleClient.ok ? '' : `<ol class="ox-ol"><li><a target="_blank" rel="noopener" href="https://console.cloud.google.com/projectcreate">Google-Cloud-Projekt anlegen ↗</a> (kostenlos)</li>
          <li>APIs aktivieren: <a target="_blank" rel="noopener" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com">Gmail</a> · <a target="_blank" rel="noopener" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com">Kalender</a> · <a target="_blank" rel="noopener" href="https://console.cloud.google.com/apis/library/drive.googleapis.com">Drive</a> · <a target="_blank" rel="noopener" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com">YouTube</a></li>
          <li><a target="_blank" rel="noopener" href="https://console.cloud.google.com/auth/clients/create">OAuth-Client «Webanwendung» erstellen ↗</a> mit dieser Weiterleitungs-URI:${copy(st.googleClient.redirect)}</li>
          <li>Unter «Zielgruppe» deine Google-Adresse als Testnutzer eintragen und die App auf «In Produktion» stellen (sonst verfällt der Zugang nach 7 Tagen).</li></ol>
          <form class="ox-inline ox-col" data-form="gclient"><input name="id" placeholder="Client-ID (…apps.googleusercontent.com)" autocomplete="off"><input name="secret" placeholder="Clientschlüssel" autocomplete="off" type="password"><button>Sicher speichern</button></form>`)
        + `<div class="ox-chk">${[['mail', 'Gmail (nur Kopfzeilen)', st.gmail.ok], ['kalender', 'Kalender (lesen)', st.kalender.ok], ['drive', 'Drive (Dateiliste)', st.drive.ok], ['youtube', 'YouTube (Statistik)', st.youtube.ok]].map(([k, n, ok]) => `<label><input type="checkbox" data-gs="${k}" ${ok || k === 'mail' || k === 'kalender' ? 'checked' : ''}> ${esc(n)} ${ok ? tag('LIVE') : ''}</label>`).join('')}</div>
        <button class="ox-btn" data-act2="google" ${st.googleClient.ok ? '' : 'disabled'}>Mit Google verbinden</button>`)}
      ${row(st.github.ok, '4 · GitHub (HEVRA, NEXORA, JARVIS)', st.github.ok ? 'verbunden als ' + st.github.login : 'Nur-Lese-Token: Repositories nexora, hevra, jarvis · Rechte: Actions, Issues, Metadata (lesen)',
        st.github.ok ? '' : `<a class="ox-btn" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new">Token erstellen ↗</a><form class="ox-inline" data-form="gh"><input name="token" placeholder="github_pat_…" type="password" autocomplete="off"><button>Prüfen &amp; speichern</button></form>`)}
      ${row(st.tomtom.ok, '5 · TomTom Live-Verkehr', st.tomtom.ok ? 'aktiv (' + st.tomtom.quelle + ')' : 'Kostenloses Konto, 2500 Routen pro Tag gratis – keine Zahlungsdaten nötig',
        st.tomtom.ok ? '' : `<a class="ox-btn" target="_blank" rel="noopener" href="https://developer.tomtom.com/user/register">Gratis-Schlüssel holen ↗</a><form class="ox-inline" data-form="tt"><input name="key" placeholder="TomTom API-Schlüssel" type="password" autocomplete="off"><button>Prüfen &amp; speichern</button></form>`)}
      ${row(st.arbeitsplan.ok && st.arbeitsplan.zuhause, '6 · Arbeitsplan fürs Morgenbriefing', st.arbeitsplan.ok ? st.arbeitsplan.tage + ' Arbeitstage hinterlegt' : 'Arbeitsplan und Zuhause an den Server geben, damit das Briefing um 6 Uhr den richtigen Weg berechnet',
        `<button class="ox-btn" data-act2="plan" ${planOk && P.home ? '' : 'disabled'}>Übernehmen</button>${planOk && P.home ? '' : '<p class="ox-dim">Zuerst im Gedächtnis den Arbeitsplan setzen und «Meine Adresse ist …» sagen.</p>'}`)}
      ${row(st.nexora.ok, 'NEXORA', st.nexora.hinweis, '')}${row(st.hevra.ok, 'HEVRA', st.hevra.hinweis, '')}
      ${row(st.youtube.ok, 'AZZYNO', st.youtube.ok ? 'YouTube-Statistik verbunden' : 'über YouTube (Schritt 3) · Spotify for Artists nur per CSV-Import', '')}
      ${row(true, 'Onlyhair', 'Deine Daten in der Business Intelligence (Face ID)', '<button class="ox-mini" data-act3="hub:onlyhair">Öffnen</button>')}`; } };
  const AGENTS = [['Guardian', 'Termine, Verpflichtungen, Warnungen'], ['Mobility', 'Verkehr, Wetter, Arbeitsweg, Abfahrt'], ['Finance', 'Rechnungen, Ausgaben, Verpflichtungen'], ['Business', 'Onlyhair, NEXORA, HEVRA'], ['Studio', 'AZZYNO, Veröffentlichungen'], ['World', 'Weltlage, Kurdistan, Technologie'], ['Engineer', 'GitHub-Tests, Fehler']];
  PANELS.control = { head: ['Control Room', 'WAS JARVIS WIRKLICH TUT'], body: async () => {
    const local = (W.last.jobs || []).map(j => ({ zeit: W.last.at, agent: { 'Wetter morgen': 'Mobility', 'Arbeitsweg': 'Mobility', 'Rechnungen': 'Finance', 'Erdbeben': 'World', 'Erinnerungen': 'Guardian' }[j[0]] || 'Guardian', aktion: j[0] + ' (dieses Gerät)', ergebnis: j[1] === 'ok' ? 'ok' : 'fehler', detail: j[1] === 'ok' ? '' : j[1] }));
    let srv = null; if (authed()) { try { srv = await VAULT.call('control'); } catch (e) { srv = { fehler: e.message }; } }
    const log = [...((srv && srv.protokoll) || []), ...local].sort((a, b) => new Date(b.zeit) - new Date(a.zeit));
    const hb = srv && srv.takt ? (Date.now() - new Date(srv.takt.at)) / 60e3 : null;
    const ag = AGENTS.map(([n, d]) => { const last = log.find(x => x.agent === n); const fresh = last && Date.now() - new Date(last.zeit) < 3 * 3600e3;
      return `<div class="ox-agent ${fresh ? 'on' : ''}"><b>${n}</b><small>${esc(d)}</small><span>${last ? esc(last.aktion) + ' · ' + zh(new Date(last.zeit), { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + esc(last.ergebnis) : 'noch keine Prüfung protokolliert'}</span></div>`; }).join('');
    return `<div class="ox-row">${tag(hb != null && hb < 90 ? 'LIVE' : 'OFFLINE')} <span>Hintergrund-Takt: ${hb == null ? (authed() ? 'nie gelaufen' : 'Anmeldung nötig') : 'vor ' + Math.round(hb) + ' min'}</span>${srv && srv.notaus ? tag('NOT-AUS') : ''}</div>
      ${authed() ? '' : loginBox('Das Server-Protokoll')}
      <h3>Agenten</h3><div class="ox-agents">${ag}</div>
      <h3>Freigaben, die deine Entscheidung brauchen</h3>${srv && srv.freigaben && srv.freigaben.length ? srv.freigaben.map(f => `<div class="ox-hint p2"><b>${esc(f.titel)}</b><p>${esc(f.agent)}</p><button class="ox-mini" data-act3="mc">In Mission Control entscheiden</button></div>`).join('') : '<p class="ox-dim">Keine offenen Freigaben.</p>'}
      <h3>Protokoll (nur tatsächlich ausgeführte Prüfungen)</h3>${log.length ? log.slice(0, 40).map(x => `<div class="ox-log ${x.ergebnis}"><span>${zh(new Date(x.zeit), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span><b>${esc(x.agent)}</b><p>${esc(x.aktion)}${x.detail ? ' – ' + esc(x.detail) : ''}</p><i>${esc(x.ergebnis)}</i></div>`).join('') : '<p class="ox-dim">Noch keine Prüfungen.</p>'}
      ${srv && srv.briefings ? `<h3>Briefings</h3>${srv.briefings.map(b => `<p>${esc(b.art)} · ${esc(String(b.datum).slice(0, 10))} · erstellt ${zh(new Date(b.erstellt), { hour: '2-digit', minute: '2-digit' })}</p>`).join('') || '<p class="ox-dim">Noch keines.</p>'}` : ''}
      <p class="ox-dim">Studio und World haben noch keine eigenen Server-Prüfungen; sie erscheinen hier erst, wenn sie tatsächlich etwas getan haben.</p>`; } };
  PANELS.usage = { head: ['Verbrauch & Kosten', 'KONTROLLE'], body: async () => {
    const m = new Date().toISOString().slice(0, 7), loc = LS.get('ox_g3d', {}), g3l = loc[m] || 0;
    let srv = null; if (authed()) { try { srv = await VAULT.call('usage'); } catch (e) {} }
    const Q = (srv && srv.quoten) || { google3d: { name: 'Google 3D über Cesium ion (Community)', limit: 1000, per: 'Monat', hinweis: 'nur persönlich/nicht-kommerziell' } };
    const used = { google3d: Math.max(g3l, srv && srv.monat.google3d ? srv.monat.google3d.monat : 0), tomtom: srv && srv.monat.tomtom ? srv.monat.tomtom.heute : 0, github: srv && srv.monat.github ? srv.monat.github.heute : 0 };
    const bar = (k, v) => { const q = Q[k]; if (!q || !q.limit) return ''; const p = Math.min(100, Math.round(v / q.limit * 100)); return `<div class="ox-quota ${p >= 80 ? 'warn' : ''}"><div><b>${esc(q.name)}</b><span>${v} / ${q.limit} pro ${esc(q.per)}</span></div><i style="--p:${p}%"></i><small>${esc(q.hinweis)}${p >= 80 ? ' · Warnung: Kontingent fast erreicht' : ''}</small></div>`; };
    const biz = LS.get('rx_business', 0);
    return `${bar('google3d', used.google3d)}${bar('tomtom', used.tomtom)}${bar('github', used.github)}
      <div class="ox-quota"><div><b>Gemini (KI und Stimme)</b><span>Gratis-Stufe mit Tageslimit</span></div><small>Bei Erreichen antwortet die Reserve (Groq) – keine Kosten.</small></div>
      <div class="ox-quota"><div><b>Vercel Hobby, GitHub Actions, Open-Meteo, OSRM, swisstopo, OpenStreetMap</b><span>kostenlos</span></div><small>Vercel Hobby und Cesium Community sind nur für private, nicht-kommerzielle Nutzung gedacht.</small></div>
      <label class="ox-consent"><input type="checkbox" data-biz ${biz ? 'checked' : ''}> <span><b>Geschäftlicher Modus</b> – für Onlyhair-, NEXORA- oder Kundenzwecke: 3D-Welt aus swisstopo (offene Behördendaten, kommerziell nutzbar mit Quellenangabe) statt Google 3D. Wirkt beim nächsten Start.</span></label>
      <p class="ox-dim">Es entstehen keine Kosten ohne deine ausdrückliche Zustimmung. Kostenpflichtige Pläne (z. B. Cesium Commercial, ab ca. 149 USD/Monat) werden nur auf deinen Wunsch angefragt.</p>`; } };
  async function onPanelClick(e) {
    const t = e.target;
    if (t.closest('[data-pclose]')) return closePanel();
    const a2 = t.closest('[data-act2]'), a3 = t.closest('[data-act3]');
    if (a3) { const k = a3.dataset.act3; const btn = document.querySelector(`#oxRb [data-act="${k}"]`); closePanel(); if (btn) btn.click(); else { const [m, arg] = k.split(':'); if (m === 'panel') return openPanel(arg); if (m === 'live') LIVE_CENTER.open(arg); else if (m === 'hub') HUB.open(arg); else if (m === 'mc') MC.open(); } return; }
    const cp = t.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); toast('Kopiert.'); } catch (er) { toast('Bitte lange drücken und kopieren.'); } return; }
    const bz = t.closest('[data-biz]'); if (bz) { LS.set('rx_business', bz.checked ? 1 : 0); toast(bz.checked ? 'Geschäftlicher Modus: swisstopo ab dem nächsten Start.' : 'Privater Modus: Google 3D ab dem nächsten Start.'); return; }
    if (a2) { const k = a2.dataset.act2;
      if (k === 'tickkey') { if (!confirm('Neuen Takt-Schlüssel erzeugen? Ein vorhandener Schlüssel wird damit ungültig.')) return; try { const d = await VAULT.call('tick-key', {}); $('#oxTick').innerHTML = copy(d.schluessel, 'Schlüssel kopieren') + '<p class="ox-dim">Jetzt «In GitHub eintragen» öffnen, Name JARVIS_TICK, Wert einfügen, speichern. Der Schlüssel wird hier nur einmal angezeigt.</p>'; } catch (er) { toast(er.message); } return; }
      if (k === 'push') { closePanel(); VAULT.open('con'); return; }
      if (k === 'google') { const d = [...document.querySelectorAll('[data-gs]:checked')].map(x => x.dataset.gs); try { const r = await VAULT.call('google-start', { dienste: d }); location.href = r.url; } catch (er) { toast(er.message); } return; }
      if (k === 'plan') { const P = (window.DRIVE && DRIVE.places) || {}; const plan = {}; for (const [d, n] of Object.entries(PROF.plan || {})) { const f = FIL().find(x => x.k === n); const g = f && await geo(f.a); if (g) plan[d] = { name: n, adresse: f.a, lat: g.lat, lon: g.lon }; }
        try { await VAULT.call('setup-save', { kind: 'work-plan', plan, beginn: PROF.arbeitsbeginn, puffer: PROF.puffer, home: P.home }); toast('Arbeitsplan fürs Morgenbriefing übernommen.'); openPanel('setup'); } catch (er) { toast(er.message); } return; }
      if (k === 'login') { try { await VAULT.login(); openPanel(openKey); } catch (er) { toast(er.message); } }
      if (k === 'watch') { await watch(); openPanel('hints'); }
      if (k === 'notif') { try { const p = await Notification.requestPermission(); toast('Mitteilungen: ' + p); } catch (er) { toast('Auf diesem Gerät nicht möglich – JARVIS zuerst zum Home-Bildschirm hinzufügen.'); } }
      if (k === 'wipe') { if (confirm('Profil (Arbeitsplan, Projekte, Interessen, Gewohnheiten, Ziele) auf diesem Gerät löschen?')) { localStorage.removeItem('ox_profile'); Object.assign(PROF, { consent: false, plan: {}, projekte: '', interessen: '', gewohnheiten: '', ziele: '' }); openPanel('memory'); } }
      if (k === 'sync') { if (!PROF.consent) return toast('Bitte zuerst das dauerhafte Gedächtnis erlauben.'); const plan = [1, 2, 3, 4, 5, 6, 0].map(i => WD[i] + ': ' + (PROF.plan[i] || 'frei')).join(', ');
        const items = [['Beruf', 'Arbeitsplan Onlyhair', plan + '. Arbeitsbeginn ' + PROF.arbeitsbeginn], ['Projekte', 'Meine Projekte', PROF.projekte], ['Sonstiges', 'Interessen', PROF.interessen], ['Sonstiges', 'Gewohnheiten', PROF.gewohnheiten], ['Ziele', 'Ziele', PROF.ziele]].filter(x => x[2]);
        let n = 0; for (const [kategorie, thema, inhalt] of items) { try { const d = await VAULT.call('save', { kategorie, thema, inhalt, quelle: 'Profil (OMEGA 2080)', ersetzen: true }); if (d) n++; } catch (er) {} } toast(n + ' Einträge im Server-Gedächtnis gesichert.'); openPanel('memory'); }
      return; }
    const cons = t.closest('[data-consent]'); if (cons) { PROF.consent = cons.checked; saveProf(); toast(PROF.consent ? 'Dauerhaftes Gedächtnis erlaubt.' : 'Dauerhaftes Gedächtnis ausgeschaltet.'); return; }
    const ms = t.closest('[data-memsave]'), md = t.closest('[data-memdel]');
    if (ms) { const p = document.querySelector(`[data-memedit="${ms.dataset.memsave}"]`); try { await VAULT.call('save', { kategorie: p.dataset.kat, thema: p.dataset.thema, inhalt: p.textContent.trim(), quelle: 'Korrektur', ersetzen: true }); toast('Korrigiert.'); openPanel('memory'); } catch (er) { toast(er.message); } return; }
    if (md) { if (!confirm('Diesen Eintrag endgültig löschen?')) return; try { await VAULT.call('delete', { id: md.dataset.memdel, bestaetigt: true }); toast('Gelöscht.'); openPanel('memory'); } catch (er) { toast(er.message); } return; }
    const ic = t.closest('[data-ics]'); if (ic) { const r = REM.find(x => x.id === ic.dataset.ics); if (r) ics(r); return; }
    const rd = t.closest('[data-remdone]'), rx = t.closest('[data-remdel]');
    if (rd) { const r = REM.find(x => x.id === rd.dataset.remdone); if (r) { r.erledigt = true; saveRem(); openPanel('rem'); } return; }
    if (rx) { REM = REM.filter(x => x.id !== rx.dataset.remdel); saveRem(); schedule(); openPanel('rem'); return; }
    const vb = t.closest('[data-voice]'); if (vb) { LS.set('jv_voice', vb.dataset.voice); speak('Guten Tag, Boss. So klinge ich als ' + vb.dataset.voice + '.'); openPanel('voice'); }
  }
  async function onPanelSubmit(e) {
    e.preventDefault(); const f = e.target;
    if (f.dataset.form === 'profile') { const fd = new FormData(f); PROF.plan = {}; for (const i of [0, 1, 2, 3, 4, 5, 6]) { const v = fd.get('d' + i); if (v) PROF.plan[i] = v; }
      for (const k of ['projekte', 'interessen', 'gewohnheiten', 'ziele', 'arbeitsbeginn']) PROF[k] = String(fd.get(k) || '').trim(); PROF.puffer = +fd.get('puffer') || 10; saveProf(); toast('Profil gespeichert (dieses Gerät).'); watch(); }
    const sv = async (kind, body, ok) => { const btn = f.querySelector('button'); btn.disabled = true; try { const r = await VAULT.call('setup-save', Object.assign({ kind }, body)); toast(ok(r)); f.reset(); openPanel('setup'); } catch (er) { toast(er.message); btn.disabled = false; } };
    if (f.dataset.form === 'gclient') return sv('google-client', { id: f.elements.id.value, secret: f.elements.secret.value }, () => 'Google-Zugang sicher gespeichert. Jetzt «Mit Google verbinden».');
    if (f.dataset.form === 'gh') return sv('github', { token: f.elements.token.value }, r => 'GitHub verbunden als ' + r.login + ' · Zugriff: ' + r.repos.filter(x => x.zugriff).map(x => x.repo.split('/')[1]).join(', '));
    if (f.dataset.form === 'tt') return sv('tomtom', { key: f.elements.key.value }, () => 'TomTom Live-Verkehr aktiv.');
    if (f.dataset.form === 'rem') { const v = f.elements.txt.value.trim(); if (!v) return; f.querySelector('button').disabled = true;
      try { const r = await reminderFromConversation(v); if (r.frage) toast(r.frage); else toast('Erinnerung angelegt: ' + r.r.titel); } catch (er) { toast(er.message); } openPanel('rem'); }
  }

  /* «Jetzt»-Karte: das Erlebnis passt sich Tageszeit und Situation an */
  async function nowCard() {
    const ph = phase(), d = now(), h = home() || { name: 'Bern', lat: 46.948, lon: 7.4474 }; let fc = null; try { fc = await forecast(h.lat, h.lon); } catch (e) {}
    const td = fc && dayOf(fc, 0), tm = fc && dayOf(fc, 1), c = W.commute, unseen = HINTS.filter(x => !x.seen).length, nextRem = REM.filter(r => !r.erledigt && new Date(r.at) > d).sort((a, b) => new Date(a.at) - new Date(b.at))[0];
    const t = { morgen: 'Guten Morgen, Boss.', arbeit: 'Konzentriert arbeiten.', fahrt: 'Gute Fahrt.', abend: 'Guten Abend, Boss.', freizeit: 'Zeit für dich.' }[ph];
    const lines = [];
    if (ph === 'morgen' || ph === 'arbeit') { if (td) lines.push(`Heute ${td.wetter}, ${td.min}–${td.max}°${td.regen > .3 ? ', ' + td.regen + ' mm Regen' : ''}${td.schnee > 0 ? ', ' + td.schnee + ' cm Schnee' : ''}.`); if (c) lines.push(`${c.tag}: ${c.k} · ${c.min} min Fahrt · losfahren ${zh(c.losfahren, { hour: '2-digit', minute: '2-digit' })}${c.delay != null ? ' (Verkehr ' + c.delay + ' min)' : ' (ohne Live-Stau)'}.`); else if (!workOn(d)) lines.push('Arbeitsort heute unbekannt – im Gedächtnis den Arbeitsplan setzen.'); }
    if (ph === 'abend') { if (tm) lines.push(`Morgen ${tm.wetter}, ${tm.min}–${tm.max}°${tm.schnee > 0 ? ', ' + tm.schnee + ' cm Schnee' : ''}.`); const wm = workOn(new Date(d.getTime() + 864e5)); lines.push(wm ? `Morgen arbeitest du in ${wm}.` : 'Morgen ist laut Plan frei.'); }
    if (ph === 'freizeit') { try { const a = await ausflug(); lines.push(a.top.sonne >= 1 && a.top.regen < 2 ? `Ausflug ${a.tag}: ${a.top.n} – ${a.top.sonne} h Sonne, ${a.top.max}°.` : `Kein gutes Ausflugswetter ${a.tag} (bestes Ziel ${a.top.n}: ${a.top.w}, ${a.top.sonne} h Sonne). Vielleicht ein Abend mit Musik oder ein Projekt?`); } catch (e) {} }
    if (ph === 'fahrt') lines.push('Sag «Ich fahre nach …» – Route, Verkehr und Ankunft.');
    if (nextRem) lines.push(`Nächste Erinnerung: ${nextRem.titel} (${zh(new Date(nextRem.at), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}).`);
    if (unseen) lines.push(`${unseen} neue Hinweise.`);
    const acts = { morgen: [['brief', 'Briefing sprechen'], ['p:hints', 'Hinweise']], arbeit: [['hub:onlyhair', 'Onlyhair'], ['p:rem', 'Erinnerungen']], fahrt: [['say:Ich fahre zur Arbeit', 'Zur Arbeit'], ['live:traffic', 'Verkehr']], abend: [['say:Wie sieht mein Tag morgen aus?', 'Mein Tag morgen'], ['p:hints', 'Hinweise']], freizeit: [['ausflug', 'Ausflug zeigen'], ['say:Erzähl mir etwas Interessantes über Bern', 'Überrasch mich']] }[ph];
    return `<div class="ox-now ph-${ph}"><small>${esc({ morgen: 'MORGEN', arbeit: 'ARBEIT', fahrt: 'FAHRT', abend: 'ABEND', freizeit: 'FREIZEIT' }[ph])} · ${zh(d, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</small><h3>${t}</h3>${lines.map(l => `<p>${esc(l)}</p>`).join('')}<footer>${acts.map(([k, n]) => `<button class="ox-btn" data-now="${esc(k)}">${esc(n)}</button>`).join('')}</footer></div>`;
  }
  document.addEventListener('click', async e => { const b = e.target.closest('[data-now],[data-open-panel]'); if (!b) return;
    if (b.dataset.openPanel) return openPanel(b.dataset.openPanel);
    const k = b.dataset.now;
    if (k.startsWith('p:')) return openPanel(k.slice(2));
    if (k.startsWith('say:')) { const q = $('#q'), f = $('#ask'); if (q && f) { q.value = k.slice(4); f.requestSubmit(); } return; }
    if (k === 'ausflug') { try { const a = await ausflug(); RXUI.openWorld('earth'); RX.look(a.top.lon, a.top.lat, 1800, 30, -22, 5); RXUI.caption(a.top.n, `${a.tag}: ${a.top.w}, ${a.top.sonne} h Sonne, ${a.top.max}° (Open-Meteo)`); } catch (er) { toast(er.message); } return; }
    if (k === 'brief') return window.DRIVE && DRIVE.briefing();
    const btn = document.querySelector(`#oxRb [data-act="${k}"]`); if (btn) btn.click(); else { const [m, arg] = k.split(':'); if (m === 'live') LIVE_CENTER.open(arg); if (m === 'hub') HUB.open(arg); }
  });

  (() => { const qs = new URLSearchParams(location.search), st = qs.get('setup'); if (!st) return;
    setTimeout(() => { if (st === 'google-ok') toast('Google verbunden: ' + (qs.get('d') || '')); else toast('Google-Verbindung fehlgeschlagen: ' + (qs.get('m') || '')); window.RXUI && RXUI.openWorld('intel'); openPanel('setup'); history.replaceState(null, '', location.pathname); }, 1500); })();
  window.OX_G3D = () => { const m = new Date().toISOString().slice(0, 7), c = LS.get('ox_g3d', {}); c[m] = (c[m] || 0) + 1; LS.set('ox_g3d', c); if (authed()) VAULT.call('usage-count', { dienst: 'google3d' }).catch(() => {}); if (c[m] === 800) toast('Google 3D: 80 % des Monatskontingents (Cesium Community) erreicht.'); };
  window.OXI = { watch, context, openPanel, closePanel, nowCard, addReminder, reminderFromConversation, checkServices, ausflug, get hints() { return HINTS; }, get reminders() { return REM; }, get profile() { return PROF; }, phase };
  // Start: erste Prüfung kurz nach dem Laden, dann alle 10 Minuten und beim Zurückkehren in die App
  setTimeout(() => { schedule(); watch(); }, 6000); setInterval(watch, 10 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - new Date(W.last.at || 0) > 5 * 60e3) watch(); });
})();
