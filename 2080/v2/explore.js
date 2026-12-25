/* JARVIS OMEGA 2080 · TRANSCENDENCE · WELTENTDECKER + CINEMA ENGINE + MORGENFILM
   WELTENTDECKER  jeder Ort der Erde: Anflug in 3D, Wikipedia (Geschichte, Gebäude, Landschaft), Sehenswertes in der Nähe als Markierungen,
                  Wetter, Ortszeit und aktuelle Nachrichten – JARVIS erzählt nur aus diesen Quellen.
   CINEMA ENGINE  automatische Kameraflüge mit Cinemascope-Balken und Titeln; täglich wechselnde Startsequenz nach Datum, Tageszeit und Wetter.
   MORGENFILM     Kameraflug zu deinem heutigen Arbeitsort, dazu das gesprochene Tagesbriefing. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const J = (u, ms = 10000) => fetch(u, { signal: AbortSignal.timeout(ms), headers: /wikipedia\.org/.test(u) ? { 'Api-User-Agent': 'JARVIS-OMEGA-2080/1.0 (https://github.com/azzyno/jarvis)' } : undefined }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const JW = (u, ms) => J(u, ms).catch(() => new Promise(r => setTimeout(r, 1200)).then(() => J(u, ms)));   // Wikipedia: ein zweiter Versuch
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const WMO = c => c == null ? '' : c === 0 ? 'klar' : c <= 2 ? 'leicht bewölkt' : c === 3 ? 'bedeckt' : c <= 48 ? 'Nebel' : c <= 57 ? 'Niesel' : c <= 67 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Schauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ================= WELTENTDECKER ================= */
  async function wiki(lat, lon, name) { const lang = 'de'; let main = null, near = [];
    try { const g = await JW(`https://${lang}.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=10000&gslimit=12&format=json&origin=*`); near = (g.query.geosearch || []).map(x => ({ t: x.title, lat: x.lat, lon: x.lon, d: Math.round(x.dist) })); } catch (e) {}
    const tryS = async t => { try { const s = await JW(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`); return s.type === 'disambiguation' ? null : s; } catch (e) { return null; } };
    main = await tryS(name.split(',')[0]) || (near[0] && await tryS(near[0].t));
    return { main: main && { t: main.title, x: main.extract, u: main.content_urls && main.content_urls.desktop.page, img: main.thumbnail && main.thumbnail.source }, near }; }
  async function explore(q) { const g = await OMNI.geocode(q);
    const [W, wx, news] = await Promise.all([wiki(g.lat, g.lon, q), J(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1`).catch(() => null), J(API + 'search?q=' + encodeURIComponent(q.split(',')[0]), 15000).catch(() => null)]);
    const tz = wx && wx.timezone, local = tz ? new Date().toLocaleTimeString('de-CH', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : null;
    return { g, W, wx, tz, local, news: news ? (news.artikel || []).slice(0, 5) : null }; }
  let marks = [];
  function markers(list) { const v = window.RX && RX.viewer, C = window.Cesium; if (!v || !C) return; marks.forEach(e => v.entities.remove(e)); marks = list.slice(0, 10).map(p => v.entities.add({ position: C.Cartesian3.fromDegrees(p.lon, p.lat, 60), point: { pixelSize: 9, color: C.Color.fromCssColorString('#8fd3ff'), outlineColor: C.Color.WHITE, outlineWidth: 1.5, disableDepthTestDistance: Number.POSITIVE_INFINITY }, label: { text: p.t, font: '600 13px system-ui', fillColor: C.Color.WHITE, outlineColor: C.Color.BLACK, outlineWidth: 3, style: C.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new C.Cartesian2(0, -16), disableDepthTestDistance: Number.POSITIVE_INFINITY, distanceDisplayCondition: new C.DistanceDisplayCondition(0, 25000) } })); }
  function fly(g, range = 1600) { if (!window.RXUI) return; window.UNIVERSE && UNIVERSE.close(); RXUI.openWorld('earth'); setTimeout(() => window.RX && RX.look(g.lon, g.lat, range, (Date.now() / 1e3) % 360, -30, 5), 500); }
  async function narrate(R) { const facts = { ort: R.g.name, wikipedia: R.W.main ? R.W.main.x.slice(0, 900) : null, in_der_naehe: R.W.near.slice(0, 6).map(n => n.t), wetter: R.wx ? `${Math.round(R.wx.current.temperature_2m)}°, ${WMO(R.wx.current.weather_code)}` : null, ortszeit: R.local, nachrichten: R.news ? R.news.slice(0, 4).map(a => a.t) : null };
    return OMNI.chat([{ role: 'system', content: OMNI.PERS + ' Du bist Reiseführer. Erzähle in 4–6 gesprochenen Sätzen über diesen Ort: Geschichte, Gebäude oder Landschaft, eine Besonderheit, das Wetter jetzt und – falls vorhanden – was dort gerade in den Nachrichten ist. NUR die gelieferten Fakten verwenden, nichts erfinden. Kein Markdown.' }, { role: 'user', content: JSON.stringify(facts) }], 30000); }
  const V = window.UNIVERSE ? UNIVERSE.VIEWS : {};
  V.explore = { kicker: 'WELTENTDECKER', title: 'Jeder Ort der Erde', async mount(el) { const hist = LS.get('ex_hist', []);
    el.innerHTML = `<form class="cp-form ex-form"><input name="q" placeholder="Ort, Gebäude, Landschaft – z. B. Zytglogge Bern, Erbil Zitadelle, Matterhorn" autocomplete="off"><button class="ox-btn">Entdecken</button></form>
      <div class="cp-ex">${['Zytglogge Bern', 'Zitadelle Erbil', 'Matterhorn', 'Chillon', 'Tokio Shibuya', 'Petra Jordanien'].map(x => `<button data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      ${hist.length ? `<p class="md-known">Zuletzt: ${hist.slice(0, 6).map(h => `<button class="ox-mini" data-ex="${esc(h)}">${esc(h)}</button>`).join(' ')}</p>` : ''}<div class="ex-out"></div>`;
    const out = el.querySelector('.ex-out');
    const go = async q => { out.innerHTML = '<div class="uv-load"><i></i><span>JARVIS recherchiert …</span></div>'; try { const R = await explore(q); const H = LS.get('ex_hist', []).filter(x => x !== q); H.unshift(q); LS.set('ex_hist', H.slice(0, 12));
        out.innerHTML = `<article class="ex-card">${R.W.main && R.W.main.img ? `<img src="${esc(R.W.main.img)}" alt="" loading="lazy">` : ''}<header><small>${esc(R.g.name)} · ${R.g.lat.toFixed(3)}°, ${R.g.lon.toFixed(3)}°</small><h3>${esc(R.W.main ? R.W.main.t : q)}</h3></header>
          <div class="sl-kpi">${R.local ? `<div><small>Ortszeit</small><b>${R.local}</b></div>` : ''}${R.wx ? `<div><small>Wetter jetzt <b class="ox-tag ox-live">LIVE</b></small><b>${Math.round(R.wx.current.temperature_2m)}° · ${WMO(R.wx.current.weather_code)}</b></div><div><small>Sonne</small><b>${R.wx.daily.sunrise[0].slice(11)} – ${R.wx.daily.sunset[0].slice(11)}</b></div>` : '<div><small>Wetter</small><b>nicht erreichbar</b></div>'}</div>
          ${R.W.main ? `<p>${esc(R.W.main.x)}</p>` : '<p class="md-warn">Kein Wikipedia-Artikel zu diesem Ort gefunden.</p>'}
          ${R.W.near.length ? `<h4>In der Nähe</h4><div class="ex-near">${R.W.near.slice(0, 8).map(n => `<button data-exn="${esc(n.t)}" data-lat="${n.lat}" data-lon="${n.lon}">${esc(n.t)}<small>${n.d < 1000 ? n.d + ' m' : (n.d / 1000).toFixed(1) + ' km'}</small></button>`).join('')}</div>` : ''}
          <h4>Aktuell</h4>${R.news && R.news.length ? `<ul class="ex-news">${R.news.map(a => `<li><a href="${esc(a.u)}" target="_blank" rel="noopener">${esc(a.t)}</a><small>${esc(a.s || a.via)}</small></li>`).join('')}</ul>` : '<p class="md-src">Keine aktuellen Nachrichten gefunden.</p>'}
          <p class="md-src">Quellen: Wikipedia (CC BY-SA), Open-Meteo, Nachrichtensuche, Geokodierung swisstopo/OpenStreetMap</p>
          <div class="sl-act"><button class="ox-btn" data-exfly>3D-Anflug</button><button class="ox-mini" data-exsay>JARVIS erzählt</button></div><p class="ex-narr"></p></article>`;
        out.querySelector('[data-exfly]').onclick = () => { fly(R.g); setTimeout(() => markers(R.W.near), 1500); window.RXUI && setTimeout(() => RXUI.caption(R.W.main ? R.W.main.t : R.g.name, R.local ? `Ortszeit ${R.local}` : ''), 5500); };
        out.querySelector('[data-exsay]').onclick = async e => { const b = e.target, p = out.querySelector('.ex-narr'); b.disabled = true; p.textContent = 'JARVIS denkt …'; try { const t = await narrate(R); p.textContent = t; window.VOICE && VOICE.say(t); } catch (er) { p.textContent = 'Erzählung fehlgeschlagen: ' + er.message; } b.disabled = false; };
      } catch (e) { out.innerHTML = `<p class="md-warn">${esc(e.message)}</p>`; } };
    el.querySelector('.ex-form').onsubmit = e => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) go(q); };
    el.addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) go(b.dataset.ex); const n = e.target.closest('[data-exn]'); if (n) fly({ lat: +n.dataset.lat, lon: +n.dataset.lon }, 500); });
    if (el.dataset.q) go(el.dataset.q); return {}; } };

  /* ================= CINEMA ENGINE ================= */
  // Jede Einstellung: [lon, lat, Distanz m, Richtung °, Neigung °, Dauer s, Titel, Untertitel]
  const SEQ = {
    weltall: { n: 'Aus dem All nach Bern', t: 'all', shots: [[7.45, 46.95, 1.6e7, 0, -90, 0, 'Erde', ''], [7.45, 46.95, 9e5, 0, -80, 6, 'Europa', ''], [7.45, 46.95, 6e4, 10, -55, 6, 'Bern', 'Die Bundesstadt'], [7.4474, 46.9480, 900, 210, -28, 6, 'Altstadt', 'UNESCO-Welterbe seit 1983']] },
    alpen: { n: 'Alpen im ersten Licht', t: 'morgen', shots: [[7.96, 46.55, 4.5e4, 160, -25, 0, 'Berner Oberland', ''], [7.9617, 46.5375, 9000, 140, -18, 8, 'Eiger · Mönch · Jungfrau', ''], [8.005, 46.5475, 6000, 250, -15, 8, 'Jungfraujoch', 'Top of Europe, 3454 m']] },
    aare: { n: 'Aareschlaufe', t: 'tag', shots: [[7.4560, 46.9480, 3500, 300, -35, 0, 'Aare', ''], [7.4590, 46.9470, 1200, 250, -30, 7, 'Aareschlaufe', 'Die Altstadt auf dem Sandsteinsporn'], [7.4430, 46.9468, 700, 180, -25, 7, 'Bundeshaus', '']] },
    thunersee: { n: 'Thunersee', t: 'tag', shots: [[7.70, 46.70, 2.5e4, 120, -22, 0, 'Thunersee', ''], [7.6297, 46.7590, 2000, 30, -25, 8, 'Thun', 'Schloss und Altstadt'], [7.7220, 46.6810, 4000, 110, -20, 8, 'Spiez', '']] },
    nacht: { n: 'Lichter der Stadt', t: 'nacht', shots: [[7.4474, 46.9480, 6000, 0, -45, 0, 'Bern bei Nacht', ''], [7.4474, 46.9480, 1500, 90, -30, 8, 'Altstadt', ''], [7.4474, 46.9480, 1500, 200, -30, 8, '', '']] },
    heimat: { n: 'Von Erbil nach Bern', t: 'all', shots: [[44.0092, 36.1911, 2500, 30, -35, 0, 'Hewlêr · Erbil', 'Die Zitadelle, eine der ältesten durchgehend bewohnten Siedlungen'], [44.0092, 36.1911, 2.5e6, 300, -80, 7, '', ''], [7.45, 46.95, 2.5e6, 300, -80, 6, '', ''], [7.4474, 46.9480, 1000, 180, -30, 7, 'Bern', 'Zuhause']] },
  };
  async function todaysSeq() { const h = new Date().getHours(), day = Math.floor(Date.now() / 864e5); let pool = Object.entries(SEQ).filter(([, s]) => s.t === 'all' || (h < 10 && s.t === 'morgen') || (h >= 10 && h < 17 && s.t === 'tag') || ((h >= 17 || h < 6) && s.t === 'nacht'));
    try { const w = await J('https://api.open-meteo.com/v1/forecast?latitude=46.95&longitude=7.45&current=weather_code,cloud_cover&timezone=auto', 6000); if (w.current.cloud_cover > 80) pool = pool.filter(([k]) => k !== 'alpen'); } catch (e) {}
    const seen = LS.get('cin_seen', []); const fresh = pool.filter(([k]) => !seen.includes(k)); const pick = (fresh.length ? fresh : pool)[day % (fresh.length || pool.length)]; LS.set('cin_seen', [pick[0], ...seen.filter(k => k !== pick[0])].slice(0, Object.keys(SEQ).length - 1)); return pick[0]; }
  let cinStop = false;
  async function cinema(key, onEnd) { const S = SEQ[key]; if (!S || !window.RX) return; cinStop = false; window.UNIVERSE && UNIVERSE.close(); window.RXUI && RXUI.openWorld('earth');
    let bar = document.getElementById('cinBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'cinBar'; bar.innerHTML = '<i class="cb-t"></i><i class="cb-b"></i><div class="cb-title"><b></b><span></span></div><button class="cb-skip">Überspringen ›</button>'; document.body.appendChild(bar); bar.querySelector('.cb-skip').onclick = () => { cinStop = true; }; }
    bar.classList.add('on'); const T = bar.querySelector('.cb-title');
    await sleep(600); for (const [lon, lat, r, hd, p, d, t, s] of S.shots) { if (cinStop) break; RX.look(lon, lat, r, hd, p, d); if (t) { T.querySelector('b').textContent = t; T.querySelector('span').textContent = s; T.classList.remove('show'); void T.offsetWidth; T.classList.add('show'); } await sleep(Math.max(1.2, d + 1.2) * 1000); }
    bar.classList.remove('on'); T.classList.remove('show'); onEnd && onEnd(); }
  async function morgenfilm() { const P = (window.DRIVE && DRIVE.places) || {}, k = window.OXI && OXI.profile && OXI.profile.plan[String(new Date().getDay())], f = k && ((window.HUB && HUB.FILIALEN) || []).find(x => x.k === k);
    const text = window.OXI ? await OXI.nowCard().then(h => { const d = document.createElement('div'); d.innerHTML = h; return [...d.querySelectorAll('h3,p')].map(x => x.textContent).join(' '); }).catch(() => '') : '';
    const g = f ? await OMNI.geocode(f.a).catch(() => null) : null; const home = P.home || { lon: 7.45, lat: 46.95 };
    SEQ._morgen = { n: 'Morgenfilm', shots: [[home.lon, home.lat, 9e5, 0, -85, 0, 'Guten Morgen, Boss', new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })], [home.lon, home.lat, 2500, 200, -35, 6, 'Zuhause', ''], ...(g ? [[g.lon, g.lat, 900, 120, -30, 7, k, 'Heute dein Arbeitsort']] : [])] };
    if (window.VOICE && text) setTimeout(() => VOICE.say(text), 2500); return cinema('_morgen'); }
  V.cinema = { kicker: 'CINEMA ENGINE', title: 'Kameraflüge', async mount(el) { const today = await todaysSeq().catch(() => 'weltall');
    el.innerHTML = `<p class="uv-lead">Automatische Kameraflüge mit Titeln. Heute ausgewählt nach Tageszeit, Wetter und dem, was du zuletzt gesehen hast: <b>${esc(SEQ[today].n)}</b>.</p>
      <div class="sl-pick">${[['_m', 'Morgenfilm', 'Flug zu deinem heutigen Arbeitsort, dazu dein Briefing gesprochen.', '☀'], ...Object.entries(SEQ).filter(([k]) => k[0] !== '_').map(([k, s]) => [k, s.n, s.shots.filter(x => x[6]).map(x => x[6]).join(' · '), k === today ? '★' : '▶'])].map(([k, n, d, i]) => `<button data-cin="${k}" class="${k === today ? 'on' : ''}"><i>${i}</i><b>${esc(n)}</b><span>${esc(d)}</span></button>`).join('')}</div>
      <label class="ex-auto"><input type="checkbox" ${LS.get('cin_auto', false) ? 'checked' : ''}> Beim Öffnen der Erde automatisch eine Tagessequenz zeigen</label>
      <p class="md-src">Fotorealistische Darstellung: Google 3D über Cesium ion (persönliche Nutzung) bzw. swisstopo. Ohne 3D-Grafik zeigt der Browser die einfachere Ansicht.</p>`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-cin]'); if (b) b.dataset.cin === '_m' ? morgenfilm() : cinema(b.dataset.cin); });
    el.querySelector('.ex-auto input').onchange = e => LS.set('cin_auto', e.target.checked); return {}; } };
  // Tagessequenz automatisch (nur wenn eingeschaltet, einmal pro Tag)
  document.addEventListener('ox-world', e => { if (e.detail !== 'earth' || !LS.get('cin_auto', false) || LS.get('cin_day', '') === new Date().toDateString() || navigator.webdriver) return; LS.set('cin_day', new Date().toDateString()); setTimeout(async () => cinema(await todaysSeq()), 2500); });

  const prev = window.AE_LOCAL; window.AE_LOCAL = async text => { const t = text.trim(); let m;
    if (/^morgenfilm|^zeig (mir )?meinen tag/i.test(t)) { morgenfilm(); return 'Film ab, Boss.'; }
    if (/^(kameraflug|kinomodus|cinema)/i.test(t)) { cinema(await todaysSeq()); return 'Lehn dich zurück.'; }
    const r = prev ? await prev(text) : null; if (r != null) return r;
    if ((m = t.match(/^(?:entdecke|erkunde|zeig mir|bring mich nach|flieg (?:mich )?nach|was ist besonders an)\s+(.{2,60}?)[?.!]?$/i)) && !/^(meinen|meine|mein|die finanzen|den plan)/i.test(m[1])) { window.UNIVERSE && UNIVERSE.open('explore'); setTimeout(() => { const f = document.querySelector('.ex-form'); if (f) { f.q.value = m[1]; f.requestSubmit(); } }, 800); return `Ich bringe dich nach ${m[1]}.`; }
    return null; };
  window.EXPLORE = { explore, cinema, morgenfilm, todaysSeq, SEQ, markers };
})();
