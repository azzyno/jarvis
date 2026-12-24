/* JARVIS OMEGA 2080 · Command Center
   Sechs Welten: EARTH · INTELLIGENCE · LIFE · OPERATIONS · FINANCE · GARAGE. Alle bisherigen Module bleiben erhalten und werden
   hier zusammengeführt (Live Intelligence, Finanzen, Onlyhair, Mission Control, Tresor, Briefing, Navigation, Kurdistan, Märkte,
   Immobilien, Verbindungen, Zeitachse, klassische Ansicht). Status-Etiketten: LIVE · VERZÖGERT · GESCHÄTZT · SIMULATION · OFFLINE · NICHT EINGERICHTET. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), B = document.body;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const QS = new URLSearchParams(location.search), TEST = QS.has('test');
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const toast = m => window.APP && APP.toast ? APP.toast(m) : console.log(m);
  const safe = f => (...a) => { try { const r = f(...a); if (r && r.catch) r.catch(e => toast(e.message)); } catch (e) { toast(e.message); } };

  /* ---------- Grundgerüst ---------- */
  const shell = document.createElement('div'); shell.id = 'ox';
  shell.innerHTML = `
    <div id="rxWorld"></div><div id="oxShade"></div>
    <header id="oxTop"><div class="ox-brand">JARVIS<i>OMEGA 2080</i></div><div id="oxStat"></div><button id="oxDiagBtn" aria-label="Diagnose">◎</button></header>
    <div id="oxCap" hidden><b></b><span></span></div>
    <section id="oxEarth">
      <div class="ox-modes" role="toolbar" aria-label="Kamera">
        ${[['orbit', 'Freiflug'], ['drone', 'Drohne'], ['walk', 'Fussgänger'], ['vehicle', 'Fahrzeug'], ['chase', 'Verfolgen'], ['tour', 'Stadtrundfahrt'], ['cine', 'Kinofahrt']].map(([k, n]) => `<button data-cam="${k}">${n}</button>`).join('')}
      </div>
      <div id="oxJoy" hidden><i></i><button id="oxRun">Schnell</button></div>
    </section>
    <section id="oxRoom" hidden><div class="ox-room-in"><header><small id="oxRk"></small><h1 id="oxRt"></h1><button id="oxRx" aria-label="Zurück zur Erde">✕</button></header><div id="oxRb"></div></div></section>
    <nav id="oxWorlds">${[['earth', 'Erde'], ['intel', 'Intelligenz'], ['life', 'Alltag'], ['ops', 'Projekte'], ['fin', 'Finanzen'], ['garage', 'Garage'], ['uni', 'Universum']].map(([k, n]) => `<button data-w="${k}"><i class="ox-ico ox-${k}"></i><span>${n}</span></button>`).join('')}</nav>
    <div id="oxBar"><canvas id="oxAv" width="112" height="112" aria-label="JARVIS"></canvas><div id="oxAsk"></div></div>
    <pre id="oxDiag" hidden></pre>
    <iframe id="oxFrame" hidden title="Klassische Ansicht"></iframe>`;
  B.prepend(shell);
  if (QS.has('clean')) B.classList.add('ox-test');
  // Eingabe und Mikrofon des bestehenden Sprachsystems übernehmen (voice.js bleibt unverändert)
  const ask = $('#ask'), mic = $('#mic'), cap = $('#cap'); if (ask) $('#oxAsk').append(ask); if (mic) $('#oxAsk').append(mic); if (cap) $('#oxBar').append(cap);
  if ($('#q')) $('#q').placeholder = 'Sag oder schreib, Boss …';

  /* ---------- Statuszeile ---------- */
  function stat() {
    const S = window.RX && RX.S, w = S && S.wx, d = RX && RX.now ? RX.now() : new Date();
    const t = d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
    const wx = w && w.temp != null ? `${esc(w.place)} · ${Math.round(w.temp)}° ${esc(WXT[w.code] || '')} ${tag(w.status)}` : w ? `Wetter ${tag(w.status)}` : 'Wetter …';
    $('#oxStat').innerHTML = `<span>${t}</span><span>${wx}</span><span class="ox-src">${S && S.source ? esc(S.source.split(' ')[0] === 'Google' ? 'Google 3D' : 'swisstopo 3D') : '3D lädt …'}</span>`;
  }
  const WXT = { 0: 'klar', 1: 'heiter', 2: 'teils bewölkt', 3: 'bedeckt', 45: 'Nebel', 48: 'Raureifnebel', 51: 'Niesel', 53: 'Niesel', 55: 'Niesel', 61: 'Regen', 63: 'Regen', 65: 'starker Regen', 71: 'Schnee', 73: 'Schnee', 75: 'starker Schnee', 80: 'Schauer', 81: 'Schauer', 82: 'Gewitterschauer', 85: 'Schneeschauer', 86: 'Schneeschauer', 95: 'Gewitter' };
  setInterval(stat, 5000);

  /* ---------- Welten ---------- */
  let world = 'earth';
  const card = (k, title, body, actions = '', cls = '') => `<article class="ox-card ${cls}" data-k="${k}"><h3>${title}</h3><div class="ox-cb">${body}</div>${actions ? `<footer>${actions}</footer>` : ''}</article>`;
  const btn = (act, label, extra = '') => `<button class="ox-btn" data-act="${act}" ${extra}>${label}</button>`;
  const WORLDS = {
    intel: { k: 'INTELLIGENZ', t: 'JARVIS denkt mit.', html: () => `
      <section class="px-stage" id="pxStage"><div class="px-txt"><small>JARVIS · OMEGA 2080</small><b>${greet()}</b><span id="pxSub">${presenceSub()}</span></div>
        <div class="px-acts"><button class="ox-btn" data-act="talk">Sprechen</button><button class="ox-btn" data-open-panel="control">Kontrollraum</button><button class="ox-btn" data-open-panel="setup">Einrichten</button></div></section>
      <section class="md-stream" id="mdStream">${window.MIND ? MIND.streamHtml() : ''}</section>
      ${window.UNIVERSE ? `<div class="ox-wide-row">${UNIVERSE.forYouHtml()}</div>` : ''}
      <section class="ox-orbit"><small class="ox-orbit-k">SYSTEME · antippen zum Öffnen</small>
      ${card('conv', 'Gespräch', `<div id="oxConv">${convHtml()}</div>`, btn('talk', 'Sprechen') + btn('replay', 'Letzte Antwort wiederholen'))}
      ${card('avatar', 'Erscheinungsform', `<div class="ox-avsel">${[['core', 'OMEGA CORE', 'Dreidimensionaler Energiekern'], ['sentinel', 'SENTINEL', 'Holografische humanoide Intelligenz'], ['neural', 'NEURAL FORM', 'Neuronale Struktur aus Licht'], ['minimal', 'MINIMAL', 'Dezent für den Alltag']].map(([k, n, d]) => `<button data-av="${k}" class="${AV.form === k ? 'on' : ''}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>`)}
      ${card('mem', 'Gedächtnis', 'Was JARVIS über dich weiss: Arbeitsplan, Projekte, Interessen, Gewohnheiten, Ziele. Einsehen, korrigieren, löschen – nur mit deiner Zustimmung.', '<button class="ox-btn" data-open-panel="memory">Gedächtnis öffnen</button>')}
      ${card('setup', 'Einrichtungszentrum', 'Alle persönlichen Freigaben Schritt für Schritt: Takt, Push, Google, GitHub, TomTom, Arbeitsplan. Du tippst nur noch auf «Verbinden».', '<button class="ox-btn" data-open-panel="setup">Einrichten</button>')}
      ${card('ctl', 'JARVIS Kontrollraum', 'Aktive Agenten, was tatsächlich geprüft und erledigt wurde, Probleme und offene Freigaben.', '<button class="ox-btn" data-open-panel="control">Kontrollraum öffnen</button>')}
      ${card('use', 'Verbrauch & Kosten', 'Kontingente, Lizenzen und Warnungen, bevor Gratis-Grenzen erreicht sind. Geschäftlicher Modus ohne Google 3D.', '<button class="ox-btn" data-open-panel="usage">Verbrauch ansehen</button>')}
      ${card('conn', 'Verbindungszentrale', 'Alle Dienste mit echter Statusprüfung und dem einen Schritt, der jeweils noch fehlt.', '<button class="ox-btn" data-open-panel="connect">Verbindungen prüfen</button>')}
      ${card('voice', 'Stimme', 'Tiefe, ruhige männliche Stimme – wählen und probehören.', '<button class="ox-btn" data-open-panel="voice">Stimme wählen</button>')}
      ${card('live', 'Lagezentrum', 'Weltlage, Nachrichten, Systemstatus, Agenten.', btn('live:overview', 'Öffnen') + btn('live:command', 'Agenten & Command'))}
      ${card('kurd', 'Kurdistan & internationale Ereignisse', 'Lagebild Kurdistan (Irak, Türkei, Syrien, Iran) und Diaspora, aus öffentlichen Nachrichtenquellen.', btn('hub:kurdistan', 'Öffnen') + btn('lage', 'Weltlage'))}
      ${card('search', 'Recherche', `<form class="ox-inline" data-form="news"><input name="q" placeholder="Thema, z. B. Erbil, Bern, KI"><button>Suchen</button></form>`)}</section>
    ` },
    life: { k: 'ALLTAG', t: 'Dein Tag, Boss.', html: () => `
      <section class="px-wrap">${window.PULSE ? PULSE.cardsHtml() : ''}</section>
      ${card('now', '', '<div id="oxNow"><p class="ox-dim">Lade …</p></div>', '', 'ox-wide ox-nowcard')}
      ${card('hints', 'Hinweise', 'JARVIS prüft Wetter, Arbeitsweg, Rechnungen, Erinnerungen und Erdbeben – und meldet Veränderungen.', '<button class="ox-btn" data-open-panel="hints">Hinweise</button>')}
      ${card('rem', 'Erinnerungen', 'Aus dem Gespräch («Erinnere mich daran») oder per Text – übernehmbar in den iPhone-Kalender.', '<button class="ox-btn" data-open-panel="rem">Erinnerungen</button>')}
      ${card('brief', 'Morgenbriefing', `<div id="oxBrief">${briefHtml()}</div>`, btn('brief', 'Briefing sprechen') + btn('commute', 'Beste Abfahrtszeit'))}
      ${card('wx', 'Wetter & Radar', wxHtml(), btn('wx', 'Prognose & Radar') + btn('wxhere', 'Wetter an Kameraposition'))}
      ${card('cal', 'Kalender & Gmail', `<p>Lesezugriff über Google (OAuth). ${tag('NICHT EINGERICHTET')} bis du die Freigabe im Einrichtungszentrum erteilst.</p>`, btn('live:connect', 'Verbindungen'))}
      ${card('tasks', 'Aufgaben & Missionen', 'Persönliche Aufgaben, wiederkehrende Missionen, Agenten-Takt.', btn('mc', 'Missionszentrale'))}
      ${card('vault', 'Tresor & Dokumente', 'Mit Face ID geschützt: Gedächtnis, Dokumente, Mitteilungen.', btn('vault', 'Tresor öffnen'))}
      ${card('time', 'Zeitachse', 'Vergangenheit und Zukunft: Tageslicht, Wetter und Ereignisse zu jeder Uhrzeit.', btn('time', 'Zeitachse öffnen'))}
      ${card('places', 'Meine Orte', placesHtml(), btn('places', 'Orte festlegen'))}` },
    ops: { k: 'PROJEKTE', t: 'Unternehmen & Projekte.', html: () => `
      ${window.HOLO ? `<div class="hs-wrap">${HOLO.opsHtml()}</div>` : ''}
      ${card('oh', 'Onlyhair · 4 Filialen', `<canvas class="pj-art" data-art="onlyhair"></canvas><ul class="ox-list">${(window.HUB && HUB.FILIALEN || []).map(f => `<li><b>${esc(f.k)}</b><span>${esc(f.n)}</span><button class="ox-mini" data-fly="${esc(f.a)}">In 3D</button></li>`).join('')}</ul>`, btn('hub:onlyhair', 'Geschäftszahlen'))}
      ${card('mc', 'Missionszentrale', 'Missionen, Chancen-Radar, Budget, Agenten-Team.', btn('mc', 'Öffnen'))}
      ${card('nexora', 'NEXORA · Webdesign-Agentur', `<canvas class="pj-art" data-art="nexora"></canvas><p>Website V3 (eine Datei, Demos, Rechtstexte) im privaten Repository. Kundenanfragen kommen als E-Mail an nexora.swiss@gmail.com – mit Gmail-Freigabe erkennt JARVIS neue Anfragen automatisch. ${tag('NICHT EINGERICHTET')}</p><p class="ox-dim">Offen laut Repository: Geschäftsadresse, Unternehmensform, Hosting vor Livegang.</p>`, '<button class="ox-btn" data-open-panel="connect">Verbindung</button>')}
      ${card('hevra', 'HEVRA · The Kurdish Connection', `<canvas class="pj-art" data-art="hevra"></canvas><p>App für Liebe, Freundschaft und Community (Expo SDK 58, React Native, Supabase) mit automatischen Tests (GitHub Actions). Fehlschläge meldet der Engineer-Agent, sobald GitHub im Einrichtungszentrum verbunden ist. ${tag('NICHT EINGERICHTET')}</p>`, '<button class="ox-btn" data-open-panel="connect">Verbindung</button>')}
      ${card('azzyno', 'AZZYNO · Musik', `<canvas class="pj-art" data-art="azzyno"></canvas><p>Spotify for Artists bietet keine öffentliche Schnittstelle → CSV-Export möglich. YouTube/Instagram per OAuth. ${tag('NICHT EINGERICHTET')}</p>`, btn('hub:onlyhair', 'Import-Bereich'))}` },
    fin: { k: 'FINANZEN', t: 'Vermögen & Märkte.', html: () => `
      ${window.HOLO ? HOLO.stage('fin') : ''}
      ${window.UNIVERSE ? `<button class="hs-cta" data-uv="sim"><b>Simulationslabor</b><span>Anschaffung, Sparen, Umzug durchrechnen – als Prognose</span></button>` : ''}
      ${card('tick', 'Märkte', `<div id="oxTick" class="ox-tick">lädt …</div>`, btn('live:markets', 'Alle Märkte') + btn('refreshTick', 'Aktualisieren'))}
      ${card('wealth', 'Vermögensübersicht', 'Konten, Fixkosten, Budget in CHF – mit Face ID geschützt.', btn('hub:finanzen', 'Finance Omega'))}
      ${card('crypto', 'Kryptowährungen', 'BTC, ETH und weitere – Kurse verzögert über Yahoo Finance.', btn('live:markets', 'Kurse'))}
      ${card('estate', 'Immobilien', 'Schweizer Immobilienportale, Beteiligungen, Rechner (Tragbarkeit, Rendite).', btn('live:estate', 'Öffnen'))}
      ${card('port', 'Portfolio · Simulator · Order-Ticket', `<p>Aus der klassischen Ansicht. Handel ist ausschliesslich SIMULATION; echte Aufträge nur nach deiner ausdrücklichen Freigabe mit Betrag, Gebühren und Risiko.</p>`, btn('classic', 'Klassische Ansicht öffnen'))}` },
    uni: { k: 'UNIVERSUM', t: 'Dein digitales Universum.', html: () => (window.UNIVERSE ? UNIVERSE.hubHtml() : '') },
    garage: { k: 'GARAGE', t: 'Deine Garage.', html: () => `
      <section class="gx-stage" id="gxStage"><div class="gx-head"><small>IHR FAHRZEUG</small><b>Audi S3 Sportback</b><span>8Y · 2021 · Weiss · Rotorfelgen anthrazit glanzgedreht · rote Bremssättel</span></div>
        <div class="gx-views">${[['hero', 'Ausstellung'], ['front', 'Front'], ['side', 'Seite'], ['rear', 'Heck'], ['wheel', 'Felge'], ['top', 'Dach']].map(([k, n]) => `<button data-gx="${k}">${n}</button>`).join('')}</div>
        <div class="gx-acts"><button data-gxa="tour">Präsentation</button><button data-gxa="unlock">Entriegeln</button><button data-gxa="ceil">Lichtdecke</button><button data-gxa="photo">Foto</button><button data-gxa="lights">Licht</button><button data-gxa="night">Nacht</button><button data-gxa="paint">Lack</button><button data-gxa="drive">Räder</button><button data-gxa="cfg">Anpassen</button></div>
        <div class="gx-photo" hidden><b>Virtuelles Foto</b><small>Hintergrund und Lichtstimmung wählen – das Bild bleibt auf deinem Gerät.</small><div class="gx-row">${[["studio", "Studio schwarz"], ["weiss", "Studio weiss"], ["abend", "Abendlicht"], ["nacht", "Nacht"]].map(([v, l]) => `<button data-gxp="${v}">${l}</button>`).join("")}</div><div class="gx-shot"></div></div>
        <div class="gx-cfg" hidden><b>An dein Fahrzeug anpassen</b><small>Details, die nur du kennst – gespeichert auf diesem Gerät.</small>${[["mirror", "Spiegelkappen", [["alu", "Aluminiumoptik (S3 Serie)"], ["body", "Wagenfarbe"], ["black", "Schwarz"]]], ["rim", "Felgen anthrazit", [["gloss", "glanzgedreht"], ["matt", "matt"]]], ["tint", "Scheiben hinten", [["", "Serie"], ["1", "abgedunkelt"]]]].map(([k, n, o]) => `<div class="gx-row"><span>${n}</span>${o.map(([v, l]) => `<button data-gxc="${k}" data-v="${v}">${l}</button>`).join("")}</div>`).join("")}<p>Ein Foto deines Audi hilft mir, Felgendesign und Details noch genauer nachzubilden.</p></div>
        <div class="gx-spec"><span><b>310</b>PS</span><span><b>400</b>Nm</span><span><b>4.8</b>s 0–100</span><span><b>quattro</b>Allrad</span><small>Werksangaben</small></div>
        <div class="gx-hint">Ziehen zum Drehen · zwei Finger zum Zoomen · Doppeltipp zurück</div></section>
      ${card('car', 'Fahrzeugzentrale', 'Service, Versicherung, Kosten, Dokumente.', btn('hub:fahrzeuge', 'Öffnen'))}
      ${card('nav', 'Navigation', `<form class="ox-inline" data-form="nav"><input name="ziel" placeholder="Wohin? z. B. Thun, Shoppyland"><button>Route</button></form><p class="ox-dim">Standort, Ziel, Verkehr (TomTom nur falls eingerichtet), ÖV, Apple-Karten-Link.</p>`)}
      ${card('traffic', 'Live-Verkehr', 'Strecken beobachten, Fahrzeit zu den Filialen.', btn('live:traffic', 'Öffnen'))}
      ${card('connect', 'Fahrzeugdaten (Audi connect)', `<p>${tag('NICHT EINGERICHTET')} Tankstand, Kilometer, Standort des Fahrzeugs gibt es nur mit offizieller Audi-Schnittstelle. Nichts wird simuliert.</p>`)}` },
  };
  function greet() { const h = +new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Zurich' }); return (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht') + ', Boss.'; }
  function presenceSub() { const K = window.OMNI && OMNI.KNOW, f = window.MIND && MIND.state ? MIND.state.top.filter(x => !K || K.status(x.key || x.t, x.t) !== 'bekannt') : []; if (f.length) return esc(f[0].t);
    return presenceSub0(); }
  function presenceSub0() { const n = window.OXI ? (OXI.hints || []).length : 0, v = localStorage.getItem('jv_voice') || 'Charon'; return `Bereit · Stimme ${esc(v)} · ${n ? n + (n === 1 ? ' neuer Hinweis' : ' Hinweise') : 'keine offenen Hinweise'}`; }
  function openWorld(w) {
    world = w; B.dataset.world = w; setTimeout(() => document.dispatchEvent(new CustomEvent('ox-world', { detail: w })), 0); if (window.RX && RX.pause) RX.pause(w !== 'earth' && !TEST); shell.querySelectorAll('#oxWorlds button').forEach(b => b.classList.toggle('on', b.dataset.w === w));
    const room = $('#oxRoom'); if (w !== 'garage') carStop();
    if (w === 'earth') { room.hidden = true; carStop(); if (window.PRESENCE) PRESENCE.unmount(); return; }
    const W = WORLDS[w]; $('#oxRk').textContent = W.k; $('#oxRt').textContent = W.t; $('#oxRb').innerHTML = W.html(); room.hidden = false; room.scrollTop = 0;
    if (window.UNIVERSE && !['garage', 'uni'].includes(w)) UNIVERSE.EVO.order($('#oxRb'));
    room.querySelectorAll('.ox-card').forEach((c, i) => c.style.setProperty('--i', i));
    if (window.PRESENCE) { PRESENCE.scanArt($('#oxRb')); if (w === 'intel') PRESENCE.mount($('#pxStage')); else PRESENCE.unmount(); }
    if (w === 'fin') ticker(); if (w === 'garage') carStart(); if (w === 'life') { lifeLive(); if (window.OXI) OXI.nowCard().then(h => { const n = $('#oxNow'); if (n) n.innerHTML = h; }); }
    if (window.OXI) OXI.closePanel();
  }
  shell.querySelector('#oxWorlds').addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (b) openWorld(b.dataset.w); });
  $('#oxRx').onclick = () => openWorld('earth');
  $('#oxRb').addEventListener('click', e => {
    const a = e.target.closest('[data-act]'), av = e.target.closest('button[data-av]'), fly = e.target.closest('[data-fly]');
    if (av) { AV.set(av.dataset.av); openWorld(world); return; }
    if (fly) { openWorld('earth'); flyTo(fly.dataset.fly); return; }
    if (a) act(a.dataset.act);
  });
  $('#oxRb').addEventListener('submit', e => { e.preventDefault(); const f = e.target, v = (f.elements.q || f.elements.ziel).value.trim(); if (!v) return;
    if (f.dataset.form === 'news') say('Suche nach ' + v); else say('Ich fahre nach ' + v); });
  const act = safe(a => {
    const [k, arg] = a.split(':');
    if (k === 'live') return window.LIVE_CENTER && LIVE_CENTER.open(arg);
    if (k === 'hub') return window.HUB && HUB.open(arg);
    if (k === 'mc') return window.MC && MC.open();
    if (k === 'vault') return window.VAULT && VAULT.open();
    if (k === 'time') return window.AENAV && AENAV.open('time');
    if (k === 'brief') return window.DRIVE && DRIVE.briefing();
    if (k === 'commute') return say('Wann soll ich losfahren?');
    if (k === 'wx') return window.APP && APP.tools && APP.tools.jarvis_weather({ ort: (RX.S.wx && RX.S.wx.place) || 'Bern' });
    if (k === 'wxhere') return say('Wetter hier');
    if (k === 'lage') return window.APP && APP.tools && APP.tools.jarvis_world_briefing();
    if (k === 'places') return say('Meine Adresse ist');
    if (k === 'talk') return mic && mic.click();
    if (k === 'replay') return $('#jvReplay') && $('#jvReplay').click();
    if (k === 'refreshTick') return ticker(true);
    if (k === 'classic') { const f = $('#oxFrame'); f.src = 'classic.html'; f.hidden = false; B.classList.add('ox-frame'); return; }
  });
  function say(text) { const q = $('#q'); if (!q || !ask) return; q.value = text; ask.requestSubmit ? ask.requestSubmit() : ask.dispatchEvent(new Event('submit', { cancelable: true })); }
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#oxFrame').hidden) { $('#oxFrame').hidden = true; B.classList.remove('ox-frame'); } else openWorld('earth'); } });
  addEventListener('message', e => { if (e.data === 'ox-close') { $('#oxFrame').hidden = true; B.classList.remove('ox-frame'); } });

  /* ---------- Inhalte ---------- */
  function convHtml() { const t = ($('#capT') || {}).textContent || ''; return t ? `<p>${esc(t)}</p>` : '<p class="ox-dim">Noch kein Gespräch in dieser Sitzung.</p>'; }
  function wxHtml() { const w = window.RX && RX.S.wx; if (!w || w.temp == null) return `<p>${tag(w ? w.status : 'OFFLINE')} Wetterdaten werden geladen.</p>`;
    return `<div class="ox-wx"><b>${Math.round(w.temp)}°</b><span>${esc(WXT[w.code] || '')} · ${esc(w.place)}</span><span>Sicht ${w.vis >= 1000 ? (w.vis / 1000).toFixed(1) + ' km' : Math.round(w.vis) + ' m'} · Wind ${Math.round(w.wind || 0)} km/h${w.depth ? ' · Schnee ' + Math.round(w.depth * 100) + ' cm' : ''}</span>${tag(w.status)}</div>`; }
  function briefHtml() { return `<p class="ox-dim">Wetter jetzt und bis zum Abend, Verkehr zur Arbeit und beste Abfahrtszeit. Quelle: Open-Meteo, deine Route ${tag('LIVE')}</p>`; }
  function placesHtml() { const P = window.DRIVE && DRIVE.places || {}; const ks = Object.keys(P); return ks.length ? `<ul class="ox-list">${ks.map(k => `<li><b>${esc(k)}</b><span>${esc(P[k].name || '')}</span></li>`).join('')}</ul><p class="ox-dim">Nur auf diesem Gerät gespeichert.</p>` : '<p class="ox-dim">Noch keine Orte. Sag z. B. «Meine Adresse ist …» oder «Heute arbeite ich in Thun». Gespeichert nur auf diesem Gerät.</p>'; }
  async function lifeLive() { try { if (!window.DRIVE || !DRIVE.forecast) return; const P = DRIVE.places || {}, h = P.home || { name: 'Bern', lat: 46.948, lon: 7.4474 };
      const f = await DRIVE.forecast(h.lat, h.lon), d = DRIVE.dayFacts(f), el = $('#oxBrief'); if (!el || !d) return;
      el.innerHTML = `<div class="ox-wx"><b>${d.now}°</b><span>${esc(d.word || '')} · gefühlt ${d.feels}° · ${esc(h.name || 'Bern')}</span></div>
        <div class="ox-day">${[['07', d.t7], ['12', d.t12], ['18', d.t18]].map(([t, v]) => `<span><small>${t}:00</small><b>${v ?? '–'}°</b></span>`).join('')}</div>
        <p>${d.nowWet ? 'Es ist nass' + (d.rainEnd ? ', trocken ab ' + d.rainEnd : '') : d.rainStart ? 'Niederschlag ab ' + d.rainStart : 'Kein Niederschlag in den nächsten 24 Stunden'}.${d.ice ? ' Glättegefahr.' : ''}${d.fog ? ' Nebel.' : ''}${d.snow ? ' Neuschnee ' + d.snow + ' cm.' : ''} Böen bis ${d.gust} km/h.</p>
        <p class="ox-dim">Quelle: Open-Meteo-Prognose ${tag('LIVE')} · Verkehr: «Beste Abfahrtszeit»</p>`; } catch (e) { const el = $('#oxBrief'); if (el) el.innerHTML = `<p>${tag('OFFLINE')} ${esc(e.message)}</p>`; } }
  async function ticker(force) {
    const el = $('#oxTick'); if (!el) return;
    try { const d = await fetch(API + 'quotes?s=^SSMI,^GSPC,NVDA,UBSG.SW,BTC-USD,ETH-USD,CHF=X,GC=F', { cache: force ? 'no-store' : 'default', signal: AbortSignal.timeout(15000) }).then(r => r.json());
      el.innerHTML = (d.kurse || []).map(k => `<div><span>${esc(k.n || k.s)}</span><b>${k.kurs != null ? Number(k.kurs).toLocaleString('de-CH', { maximumFractionDigits: 2 }) + ' ' + esc(k.w || '') : '–'}</b><i class="${(k.pct || 0) >= 0 ? 'up' : 'dn'}">${k.pct != null ? (k.pct >= 0 ? '+' : '') + Number(k.pct).toFixed(2) + ' %' : esc(k.fehler ? 'nicht verfügbar' : '')}</i></div>`).join('') + `<p class="ox-dim">${esc(d.quelle || '')} ${tag('VERZÖGERT')}</p>`;
    } catch (e) { el.innerHTML = `<p>${tag('OFFLINE')} Kurse gerade nicht erreichbar – ich versuche es beim nächsten Öffnen erneut.</p>`; }
  }
  async function geocode(q) {
    const r = await fetch('https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&sr=4326&searchText=' + encodeURIComponent(q), { signal: AbortSignal.timeout(9000) }).then(r => r.json()).catch(() => null);
    const a = r && r.results && r.results[0] && r.results[0].attrs; if (a) return { lon: a.lon, lat: a.lat, name: String(a.label || q).replace(/<[^>]+>/g, '') };
    const p = await fetch('https://photon.komoot.io/api/?limit=1&q=' + encodeURIComponent(q)).then(r => r.json()).catch(() => null); const f = p && p.features && p.features[0];
    return f ? { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], name: f.properties.name || q } : null;
  }
  async function flyTo(q, range = 650) { const g = await geocode(q); if (!g) return toast('Ort nicht gefunden: ' + q); RX.mode('orbit'); RX.look(g.lon, g.lat, range, 20, -30, 4); caption(g.name, ''); return g; }
  function caption(title, text) { const c = $('#oxCap'); c.querySelector('b').textContent = title || ''; c.querySelector('span').textContent = text || ''; c.hidden = !title; clearTimeout(caption.t); caption.t = setTimeout(() => { c.hidden = true; }, text ? 9000 : 4000); }
  window.RXUI = { caption, openWorld, flyTo };

  /* ---------- EARTH: Kamera-Modi + Joystick ---------- */
  $('#oxEarth .ox-modes').addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (!b || !window.RX) return; const m = b.dataset.cam; const r = RX.mode(m);
    shell.querySelectorAll('[data-cam]').forEach(x => x.classList.toggle('on', x === b)); $('#oxJoy').hidden = !(m === 'walk' || m === 'drone'); if (r) toast(r);
    caption({ orbit: 'Freiflug', drone: 'Drohne', walk: 'Fussgänger · Augenhöhe 1.7 m', vehicle: 'Fahrzeugperspektive · SIMULATION', chase: 'Fahrzeugverfolgung · SIMULATION', tour: 'Stadtrundfahrt Bern', cine: 'Kinofahrt' }[m], m === 'walk' ? 'Joystick: gehen · Ziehen: umschauen' : ''); });
  (() => { const j = $('#oxJoy'), k = j.querySelector('i'); let id = null, c0 = null;
    const set = (x, y) => { const r = 46, l = Math.hypot(x, y), s = l > r ? r / l : 1; x *= s; y *= s; k.style.transform = `translate(${x}px,${y}px)`; RX.joy.x = x / r; RX.joy.y = y / r; };
    j.addEventListener('pointerdown', e => { if (e.target.id === 'oxRun') return; id = e.pointerId; j.setPointerCapture(id); const b = j.getBoundingClientRect(); c0 = [b.left + b.width / 2, b.top + b.height / 2]; set(e.clientX - c0[0], e.clientY - c0[1]); });
    j.addEventListener('pointermove', e => { if (e.pointerId === id) set(e.clientX - c0[0], e.clientY - c0[1]); });
    const end = e => { if (e.pointerId !== id) return; id = null; set(0, 0); }; j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
    $('#oxRun').onclick = () => { RX.joy.boost = !RX.joy.boost; $('#oxRun').classList.toggle('on', RX.joy.boost); };
    addEventListener('keydown', e => { if (!window.RX || !/walk|drone/.test(RX.S.mode) || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowUp' || e.key === 'w') RX.joy.y = -1; if (e.key === 'ArrowDown' || e.key === 's') RX.joy.y = 1; if (e.key === 'ArrowLeft' || e.key === 'a') RX.joy.x = -1; if (e.key === 'ArrowRight' || e.key === 'd') RX.joy.x = 1; });
    addEventListener('keyup', e => { if (/Arrow|^[wasd]$/.test(e.key)) { RX.joy.x = 0; RX.joy.y = 0; } }); })();

  /* ---------- Diagnose ---------- */
  const diagOn = () => localStorage.getItem('ox_diag') === '1' || QS.has('diag') || TEST;
  $('#oxDiagBtn').onclick = () => { localStorage.setItem('ox_diag', diagOn() ? '0' : '1'); $('#oxDiag').hidden = !diagOn(); };
  $('#oxDiag').onclick = () => { localStorage.setItem('ox_diag', '0'); $('#oxDiag').hidden = true; };
  setInterval(() => { const el = $('#oxDiag'); el.hidden = !diagOn(); if (el.hidden || !window.RX) return; const d = RX.diag(), l = d.life || {};
    el.textContent = [`BUILD ${d.build} · ${d.engine} · ${d.gl || ''}`, `Quelle 3D: ${d.source || '–'} · Kacheln ok ${d.tiles ? d.tiles.ok : '–'} / Fehler ${d.tiles ? d.tiles.fail : '–'} · geladen ${d.tilesLoaded}`,
      `Modus ${d.mode} · ${d.lat}°N ${d.lon}°E · Kurs ${d.heading}° · Neigung ${d.pitch}°`, `Sicht ${d.sight ? JSON.stringify(d.sight) : '–'} · Prüfungen ${d.clearRuns ?? 0} · Versuche ${d.viewTries ?? 0} · über Kacheln ${d.under ?? '–'} m`, `Höhe ü. M. ${d.heightASL} m · Gelände ü. M. ${d.groundASL ?? '–'} m · Über Gelände ${d.heightAGL ?? '–'} m`,
      `Grafik ${d.gfx} · Auflösung ${d.resolution} · SSE ${d.sse} · ${d.fps} FPS ${d.gfxAdapt && d.gfxAdapt.note ? '· ' + d.gfxAdapt.note : ''}`,
      `Leben: ${l.status || '–'} · ${l.fahrzeuge || 0} Fz · ${l.menschen || 0} Ps · im Bild ${l.imBild ? Object.entries(l.imBild).filter(x => x[1]).map(x => x[0] + ' ' + x[1]).join(', ') : '–'} · SIMULATION`,
      `OSM echt: Ampeln ${l.ampelnEcht ?? '–'} · Laternen ${l.laternenEcht ?? '–'} (+${l.laternenErgaenzt ?? 0} ergänzt) · Netz ${l.netzKm ? Object.entries(l.netzKm).map(x => x[0] + ' ' + x[1] + ' km').join(', ') : '–'}`,
      `Flugzeuge LIVE ${l.flugzeugeLive ?? 0} · Höhenversatz ${l.hoehenVersatz ?? '–'} m · Wetter ${d.weather ? d.weather.status + ' ' + (d.weather.place || '') + ' ' + (d.weather.temp ?? '') + '°' : '–'} · Sonne ${d.sunAlt}°`,
      d.errors && d.errors.length ? 'Fehler: ' + d.errors.join(' | ') : 'Fehler: keine'].join('\n'); }, 1000);

  /* ---------- JARVIS-Avatar (4 Formen, reagiert auf Sprachzustand) ---------- */
  const AV = (() => {
    const cv = $('#oxAv'), T = window.THREE; let form = localStorage.getItem('ox_av') || 'core', R = null, scene, cam, grp, t0 = performance.now();
    if (!T) return { form, set() {} };
    try { R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(56, 56, false); } catch (e) { return { form, set() {} }; }
    scene = new T.Scene(); cam = new T.PerspectiveCamera(36, 1, .1, 50); cam.position.set(0, 0, 6.2);
    const add = o => { grp.add(o); return o; };
    const glow = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false });
    function build() {
      if (grp) scene.remove(grp); grp = new T.Group(); scene.add(grp);
      if (form === 'core') {
        add(new T.Mesh(new T.IcosahedronGeometry(.62, 1), new T.MeshBasicMaterial({ color: 0xbfe8ff, wireframe: true, transparent: true, opacity: .75 })));
        add(new T.Mesh(new T.SphereGeometry(.38, 24, 16), glow(0x7fd4ff)));
        for (let i = 0; i < 3; i++) { const r = add(new T.Mesh(new T.TorusGeometry(1.05 + i * .28, .018, 6, 96), glow([0xe8f6ff, 0x8fd0ff, 0x5c8dff][i]))); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); r.userData.spin = .4 + i * .25; }
        const g = new T.BufferGeometry(), n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = 1.2 + Math.random() * 1.1, a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1); p.set([r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b)], i * 3); }
        g.setAttribute('position', new T.BufferAttribute(p, 3)); add(new T.Points(g, new T.PointsMaterial({ color: 0xcfeeff, size: .045, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })));
      } else if (form === 'sentinel') {   // abstrakte humanoide Holografie aus Lichtpunkten
        const pts = []; const P = (x, y, z) => pts.push(x, y, z);
        for (let i = 0; i < 520; i++) { const a = Math.random() * 6.28, u = Math.random();
          if (i < 140) { const b = Math.acos(2 * u - 1); P(.32 * Math.sin(b) * Math.cos(a), 1.05 + .4 * Math.cos(b), .32 * Math.sin(b) * Math.sin(a)); }
          else if (i < 420) { const y = -1.2 + u * 1.95, w = .28 + .5 * Math.sin(Math.min(1, (y + 1.2) / 1.6) * 2.4); P(w * Math.cos(a), y, w * .55 * Math.sin(a)); }
          else { const y = .45 + u * .2; P((u - .5) * 2.2, y, .1 * Math.sin(a)); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
        add(new T.Points(g, new T.PointsMaterial({ color: 0x9fe0ff, size: .05, transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false })));
        for (let i = 0; i < 6; i++) { const r = add(new T.Mesh(new T.TorusGeometry(.55 + i * .02, .006, 4, 64), glow(0x6fd0ff))); r.rotation.x = Math.PI / 2; r.position.y = -1.2 + i * .45; r.userData.scan = i; }
      } else if (form === 'neural') {
        const n = 46, ps = []; for (let i = 0; i < n; i++) { const b = Math.acos(2 * Math.random() - 1), a = Math.random() * 6.28, r = .7 + Math.random() * .9; ps.push(new T.Vector3(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a))); }
        const lg = []; ps.forEach((p, i) => ps.forEach((q, j) => { if (j > i && p.distanceTo(q) < .72) lg.push(p.x, p.y, p.z, q.x, q.y, q.z); }));
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lg, 3)); add(new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x7fc8ff, transparent: true, opacity: .55, blending: T.AdditiveBlending })));
        ps.forEach(p => { const m = add(new T.Mesh(new T.SphereGeometry(.05, 8, 6), glow(0xdff4ff))); m.position.copy(p); m.userData.node = Math.random() * 6; });
      } else { const r = add(new T.Mesh(new T.TorusGeometry(1.1, .045, 8, 96), glow(0xdff2ff))); r.userData.breathe = 1; add(new T.Mesh(new T.SphereGeometry(.16, 16, 12), glow(0xffffff))); }
    }
    build();
    const tick = () => { requestAnimationFrame(tick); if (document.hidden) return; const t = (performance.now() - t0) / 1000, st = B.dataset.v || 'idle';
      const k = st === 'speaking' ? 2.2 : st === 'listening' ? 1.6 : st === 'thinking' ? 3.2 : 1, pulse = 1 + (st === 'speaking' ? .08 * Math.sin(t * 18) : st === 'listening' ? .05 * Math.sin(t * 7) : .025 * Math.sin(t * 1.6));
      grp.rotation.y = t * .35 * k; grp.scale.setScalar(pulse);
      grp.children.forEach(o => { if (o.userData.spin) o.rotation.z += .01 * o.userData.spin * k; if (o.userData.scan != null) o.material.opacity = .15 + .8 * Math.max(0, Math.sin(t * 2.4 * k - o.userData.scan)); if (o.userData.node != null) o.scale.setScalar(.6 + .9 * Math.max(0, Math.sin(t * 3 * k + o.userData.node))); if (o.userData.breathe) o.scale.setScalar(1 + .06 * Math.sin(t * 2 * k)); });
      R.render(scene, cam); };
    tick();
    return { get form() { return form; }, set(f) { form = f; localStorage.setItem('ox_av', f); build(); B.dataset.av = f; toast('Erscheinungsform: ' + f.toUpperCase()); } };
  })();
  B.dataset.av = AV.form;

  /* ---------- GARAGE: Showroom mit deinem Audi (echtzeit 3D, PBR, Spiegelungen) ---------- */
  function carStart() { const st = $('#gxStage'); if (!st || !window.GARAGE) return; GARAGE.mount(st); }
  function carStop() { if (window.GARAGE) GARAGE.unmount(); }
  document.addEventListener('click', async e => { const ph = e.target.closest('[data-gxp]'); if (ph && window.GARAGE && GARAGE.api) { const url = GARAGE.api.photo(ph.dataset.gxp), box = document.querySelector('.gx-shot'); box.innerHTML = `<img src="${url}" alt="Foto deines Audi S3"><a class="ox-mini" download="Audi-S3-${ph.dataset.gxp}.png" href="${url}">Sichern</a>`;
      if (navigator.canShare) try { const f = new File([await (await fetch(url)).blob()], 'Audi-S3.png', { type: 'image/png' }); if (navigator.canShare({ files: [f] })) { const sb = document.createElement('button'); sb.className = 'ox-mini'; sb.textContent = 'Teilen'; sb.onclick = () => navigator.share({ files: [f] }).catch(() => {}); box.append(sb); } } catch (er) {}
      return; }
    const cb = e.target.closest('[data-gxc]'); if (cb && window.GARAGE && GARAGE.api) { GARAGE.api.config(cb.dataset.gxc, cb.dataset.gxc === 'tint' ? !!cb.dataset.v : cb.dataset.v); cb.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === cb)); return; }
    const v = e.target.closest('[data-gx]'), a = e.target.closest('[data-gxa]'); const G = window.GARAGE && GARAGE.api; if (!G || (!v && !a)) return;
    if (v) { G.view(v.dataset.gx); document.querySelectorAll('[data-gx]').forEach(b => b.classList.toggle('on', b === v)); return; }
    const k = a.dataset.gxa; if (k === 'cfg') { const c = document.querySelector('.gx-cfg'); c.hidden = !c.hidden; a.classList.toggle('on', !c.hidden); const cf = G.cfg; c.querySelectorAll('[data-gxc]').forEach(b => b.classList.toggle('on', String(cf[b.dataset.gxc] || '') === b.dataset.v || (b.dataset.gxc === 'tint' && !!cf.tint === !!b.dataset.v))); return; }
    if (k === 'tour') { a.classList.toggle('on', G.tour()); return; } if (k === 'unlock') { G.unlock(); document.querySelector('[data-gxa="lights"]').classList.add('on'); return; } if (k === 'ceil') { a.classList.toggle('on', G.ceiling()); return; }
    if (k === 'photo') { const c = document.querySelector('.gx-photo'); c.hidden = !c.hidden; a.classList.toggle('on', !c.hidden); return; }
    if (k === 'lights') G.setLights(!G.lights); if (k === 'night') G.setNight(!G.night); if (k === 'paint') G.paint(); if (k === 'drive') G.drive();
    if (k === 'lights' || k === 'night') a.classList.toggle('on'); if (k === 'night' && G.night) document.querySelector('[data-gxa="lights"]').classList.add('on'); });
  function parseGLB(u8, T, clearcoat) {
    const dv = new DataView(u8.buffer, u8.byteOffset); const jl = dv.getUint32(12, true); const j = JSON.parse(new TextDecoder().decode(u8.slice(20, 20 + jl))); const bin = u8.buffer.slice(u8.byteOffset + 28 + jl);
    const acc = i => { const a = j.accessors[i], bv = j.bufferViews[a.bufferView], Ct = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array; return new Ct(bin, bv.byteOffset, a.count * (a.type === 'SCALAR' ? 1 : 3)); };
    const grp = new T.Group();
    for (const nd of j.nodes) for (const p of j.meshes[nd.mesh].primitives) { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(acc(p.attributes.POSITION), 3)); geo.setAttribute('normal', new T.BufferAttribute(acc(p.attributes.NORMAL), 3)); geo.setAttribute('color', new T.BufferAttribute(acc(p.attributes.COLOR_0), 3)); geo.setIndex(new T.BufferAttribute(acc(p.indices), 1));
      const M = j.materials[p.material], pb = M.pbrMetallicRoughness; const P = { vertexColors: true, metalness: pb.metallicFactor, roughness: pb.roughnessFactor };
      const mat = clearcoat && M.name === 'paint' && T.MeshPhysicalMaterial ? new T.MeshPhysicalMaterial(Object.assign(P, { clearcoat: 1, clearcoatRoughness: .06, metalness: .35, roughness: .32 })) : new T.MeshStandardMaterial(P);
      if (M.emissiveFactor) { mat.emissive = new T.Color(...M.emissiveFactor); mat.emissiveIntensity = 1.2; }
      const mesh = new T.Mesh(geo, mat); mesh.position.set(...(nd.translation || [0, 0, 0])); grp.add(mesh); }
    return grp;
  }

  /* ---------- Sprachbefehle (vor Navigation & Server) ---------- */
  const prev = window.AE_LOCAL;
  window.AE_LOCAL = async text => {
    const t = text.toLowerCase().trim();
    const W = [[/^(erde|earth|welt|karte)\b/, 'earth'], [/intelligence|lage|nachrichten|kurdistan/, 'intel'], [/^(life|alltag|mein tag|termine|aufgaben|kalender)/, 'life'], [/operations|onlyhair|filiale|nexora|hevra|azzyno|mission/, 'ops'], [/universum|360|zeitmaschine|neuronal|autopilot|evolution/, 'uni'], [/financ|finanz|vermögen|börse|märkte|aktien|krypto|bitcoin|immobil/, 'fin'], [/garage|audi|mein auto|fahrzeug(zentrale)?$/, 'garage']];
    for (const [re, w] of W) if (re.test(t) && t.split(' ').length <= 4) { openWorld(w); return { earth: 'Die Erde, Boss.', intel: 'Intelligenz geöffnet.', life: 'Dein Tag.', ops: 'Deine Projekte.', fin: 'Finanzen geöffnet. Kurse sind verzögert.', garage: 'Dein Audi, Boss.', uni: 'Dein Universum.' }[w]; }
    const CAMS = [[/fussgänger|zu fuss|strasse.*(ebene|perspektive)|augenhöhe|laufen/, 'walk'], [/drohne/, 'drone'], [/freiflug|frei fliegen/, 'orbit'], [/fahrzeugperspektive|im auto mitfahren|mitfahren/, 'vehicle'], [/verfolg/, 'chase'], [/stadtrundfahrt|stadtbesichtigung|tour/, 'tour'], [/kino|cinematic|kamerafahrt/, 'cine']];
    for (const [re, m] of CAMS) if (re.test(t)) { openWorld('earth'); $(`[data-cam="${m}"]`).click(); return { walk: 'Du stehst jetzt auf Augenhöhe auf der Strasse.', drone: 'Drohnenflug aktiv.', orbit: 'Freiflug.', vehicle: 'Ich setze dich in ein simuliertes Fahrzeug.', chase: 'Ich folge einem simulierten Fahrzeug.', tour: 'Stadtrundfahrt durch Bern startet.', cine: 'Kinofahrt startet.' }[m]; }
    const g = /^(?:zeig(?:e)?(?: mir)?|flieg(?:e)? (?:nach|zu)|gehe? (?:nach|zu))\s+(.+)$/.exec(t); if (g && !/route|weg|wetter/.test(g[1])) { openWorld('earth'); const r = await flyTo(g[1]); return r ? r.name + '.' : 'Ort nicht gefunden.'; }
    const gm = /^(eco|balanced|ultra|omega)(?:[- ]?modus)?$/.exec(t) || /grafik(?:modus)? (eco|balanced|ultra|omega)/.exec(t); if (gm) { RX.setGfx(gm[1]); return 'Grafikmodus ' + gm[1].toUpperCase() + '.'; }
    if (/^diagnose/.test(t)) { localStorage.setItem('ox_diag', '1'); return 'Diagnose eingeblendet.'; }
    if (/erscheinungsform|avatar/.test(t)) { const f = /sentinel/.test(t) ? 'sentinel' : /neural/.test(t) ? 'neural' : /minimal/.test(t) ? 'minimal' : /core|kern/.test(t) ? 'core' : null; if (f) { AV.set(f); return 'Erscheinungsform ' + f.toUpperCase() + '.'; } }
    return prev ? prev(text) : null;
  };
  /* Route aus drive.js in der echten 3D-Welt zeichnen */
  window.GEN = { route(lines, start, ziel) { try { const c = window.Cesium, v = RX.viewer; if (!c || !v) return; (window.__oxRoute || []).forEach(p => v.scene.groundPrimitives.remove(p)); window.__oxRoute = [];
    lines.forEach((ln, i) => { if (!ln || ln.length < 2) return; const p = v.scene.groundPrimitives.add(new c.GroundPolylinePrimitive({ classificationType: c.ClassificationType.BOTH, geometryInstances: new c.GeometryInstance({ geometry: new c.GroundPolylineGeometry({ positions: c.Cartesian3.fromDegreesArray(ln.flat()), width: i ? 6 : 10 }), attributes: { color: c.ColorGeometryInstanceAttribute.fromColor(c.Color.fromCssColorString(i ? '#8fa6c8' : '#46b4ff').withAlpha(i ? .6 : .92)) } }), appearance: new c.PolylineColorAppearance() }));
      window.__oxRoute.push(p); });
    const all = lines.flat(); if (all.length) { const lo = all.map(p => p[0]), la = all.map(p => p[1]); v.camera.flyTo({ destination: c.Rectangle.fromDegrees(Math.min(...lo) - .01, Math.min(...la) - .01, Math.max(...lo) + .01, Math.max(...la) + .01), duration: 3 }); openWorld('earth'); }
  } catch (e) { RX.err('Route', e); } } };

  document.addEventListener('pulse', () => { const w = document.querySelector('.px-wrap'); if (w && window.PULSE) w.innerHTML = PULSE.cardsHtml(); });
  document.addEventListener('mind', () => { const s = document.getElementById('pxSub'); if (s) s.innerHTML = presenceSub(); const m = document.getElementById('mdStream'); if (m && window.MIND) m.innerHTML = MIND.streamHtml(); });
  document.addEventListener('click', e => { const h = e.target.closest('.ox-orbit > .ox-card > h3'); if (!h) return; const c = h.parentNode, was = c.classList.contains('open'); c.parentNode.querySelectorAll(':scope > .ox-card.open').forEach(x => x.classList.remove('open')); if (!was) { c.classList.add('open'); setTimeout(() => c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60); } });
  /* ---------- Start ---------- */
  openWorld(QS.get('world') || 'earth');
  stat();
  const boot = () => RX.boot($('#rxWorld')).then(() => { stat(); B.classList.add('rx-on'); }).catch(e => { B.classList.add('rx-fail'); $('#rxWorld').innerHTML = `<div class="ox-fail"><b>3D-Welt nicht verfügbar</b><span>${esc(e.message)}</span><a href="${/\/2080\/(index.html)?$/.test(location.pathname) ? "test.html" : "2080-test.html"}">Kartenansicht (Testszene) öffnen</a></div>`; });
  // Absturzschutz: nach zwei Abstürzen startet die 3D-Erde nicht automatisch; alle anderen Bereiche laufen normal
  const G3 = window.RX && RX.GUARD;
  if (window.RX && !QS.has('no3d')) {
    if (G3 && G3.hold) { B.classList.add('rx-fail'); $('#rxWorld').innerHTML = `<div class="ox-fail"><b>3D-Erde pausiert</b><span>Die 3D-Ansicht wurde zuletzt ${G3.crashes}× vom iPhone beendet. Alles andere läuft normal. Du kannst sie im sicheren Modus starten – mit reduzierter Detailstufe.</span><button class="ox-btn" id="rxSafe">3D im sicheren Modus starten</button></div>`;
      $('#rxSafe').onclick = () => { G3.reset(); location.search = (location.search ? location.search + '&' : '?') + 'safe=1'; }; }
    else { boot(); if (G3 && G3.safe) setTimeout(() => caption('Sicherer Modus', 'Nach einem Absturz mit reduzierter Detailstufe gestartet'), 4000); }
  }
  document.addEventListener('rx-lost', () => { B.classList.add('rx-fail'); const w = $('#rxWorld'); const d = document.createElement('div'); d.className = 'ox-fail'; d.innerHTML = '<b>3D-Grafik vom System beendet</b><span>iOS hat den Grafikspeicher zurückgefordert. Alle anderen Bereiche funktionieren weiter.</span><button class="ox-btn">3D neu laden</button>'; d.querySelector('button').onclick = () => location.reload(); w.append(d); });
})();
