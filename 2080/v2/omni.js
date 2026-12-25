/* JARVIS OMEGA 2080 · TRANSCENDENCE · OMNI
   OMNISCIENCE      ein Wissenspaket aus allen autorisierten Quellen (Plan, Wetter, Lagebild, Erinnerungen, Gedächtnis, Projekte, Vorlieben)
   ZERO REPETITION  JARVIS merkt sich, was du schon gesehen, gehört oder bestätigt hast – Bekanntes tritt zurück, Neues und Geändertes nach vorne
   HUMAN INTERFACE  Persönlichkeit, gelernte Vorlieben, Gesprächsgedächtnis über Sitzungen hinweg, natürlichere Antworten
   COMMAND PROTOCOL ein Sprachbefehl → JARVIS zerlegt ihn in Schritte, holt echte Daten, fasst zusammen; sensible Schritte nur nach deinem OK */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const API = location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href;
  const J = (u, ms = 12000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const zh = (d, o) => new Date(d).toLocaleString('de-CH', { timeZone: 'Europe/Zurich', ...o });
  const iso = (d = new Date()) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
  const chat = async (messages, ms = 30000) => { const r = await J(API + 'chat', ms, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages }) }); const t = r.message && r.message.content; if (!t) throw new Error(r.error || 'keine Antwort'); return t.trim(); };

  /* ================= ZERO REPETITION ================= */
  const KNOW = (() => { let K = LS.get('know', {}); const save = () => { const keys = Object.keys(K); if (keys.length > 600) keys.sort((a, b) => K[a].t - K[b].t).slice(0, keys.length - 500).forEach(k => delete K[k]); LS.set('know', K); };
    const fp = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
    function status(key, text) { const k = K[key]; if (!k) return 'neu'; if (k.fp !== fp(text)) return 'geändert'; return k.ack || k.n >= 3 ? 'bekannt' : 'gesehen'; }
    function mark(key, text, how = 'gezeigt') { const f = fp(text), k = K[key]; if (!k || k.fp !== f) K[key] = { fp: f, n: 0, t: Date.now(), ack: 0 }; const x = K[key]; if (how === 'gezeigt') x.n++; else { x.ack = 1; x.n = Math.max(x.n, 3); } x.t = Date.now(); save(); }
    const rank = { neu: 0, 'geändert': 1, gesehen: 2, bekannt: 3 };
    function sort(items, key, text) { return items.map(i => ({ i, s: status(key(i), text(i)) })).sort((a, b) => rank[a.s] - rank[b.s]).map(x => Object.assign(x.i, { _k: x.s })); }
    return { status, mark, sort, reset() { K = {}; save(); }, get size() { return Object.keys(K).length; } }; })();

  /* ================= HUMAN INTERFACE: Persönlichkeit, Vorlieben, Gesprächsgedächtnis ================= */
  const PERS = 'Du bist JARVIS, das persönliche Betriebssystem des Boss. Persönlichkeit: ruhig, souverän, warm, mit trockenem Humor in kleinen Dosen, loyal und vorausschauend – wie ein exzellenter persönlicher Assistent, nicht wie ein Callcenter. ' +
    'Sprich natürlich und abwechslungsreich, keine Floskeln («Gerne!», «Natürlich!», «Als KI …»). Standard: 1–3 Sätze, ausser er will mehr. Beziehe dich auf frühere Gesprächsteile und seine Vorlieben. Nenne ihn gelegentlich «Boss», nicht in jedem Satz. ' +
    'Erwähne Dinge, die er bereits kennt, nur wenn er fragt – lieber Neues oder Geändertes. Sag ehrlich, wenn du etwas nicht weisst oder eine Verbindung fehlt.';
  const prefsGet = () => LS.get('hi_prefs', []);
  function learnPref(text) { const t = text.trim(); if (!/(ich (mag|liebe|hasse|bevorzuge|will nicht|möchte nicht|möchte lieber|trinke|esse|höre gern)|lieber |antworte (kürzer|länger|ausführlicher|knapper)|sprich (langsamer|schneller)|nenn mich )/i.test(t) || t.length > 160) return null;
    const P = prefsGet().filter(p => p.t.toLowerCase() !== t.toLowerCase()); P.push({ t, at: Date.now() }); LS.set('hi_prefs', P.slice(-30)); return t; }
  function rememberTurns() { if (!window.VOICE || !VOICE.history) return; const h = VOICE.history().filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()); if (!h.length) return;
    const T = LS.get('hi_turns', []), seen = new Set(T.map(x => x.r + x.c)); for (const m of h.slice(-12)) { const c = m.content.slice(0, 260); if (!seen.has(m.role + c)) T.push({ r: m.role, c, at: Date.now() }); } LS.set('hi_turns', T.slice(-40)); }
  /* ================= OMNISCIENCE: Wissenspaket ================= */
  async function knowledge(full) { const parts = [], M = window.MIND && MIND.state, D = window.UNIVERSE ? await UNIVERSE.gather().catch(() => null) : null;
    if (M) { const nu = M.top.filter(x => KNOW.status(x.key || x.t, x.t) !== 'bekannt').slice(0, 4), known = M.top.filter(x => KNOW.status(x.key || x.t, x.t) === 'bekannt').slice(0, 4);
      if (nu.length) parts.push('Neu für den Boss (darf erwähnt werden): ' + nu.map(x => x.k + ': ' + x.t).join(' | ') + '.'); if (known.length) parts.push('Dem Boss bereits bekannt (nicht wiederholen, ausser er fragt): ' + known.map(x => x.t.slice(0, 80)).join(' | ') + '.');
      if (full && M.pred.length) parts.push('Prognosen: ' + M.pred.slice(0, 5).map(p => p.title + ' – ' + p.text + ' [Grundlage: ' + p.basis + ']').join(' | ') + '.'); }
    if (D) { const wds = UNIVERSE.workdays(D, 7); if (wds.length) parts.push('Arbeitstage: ' + wds.map(w => `${zh(w.iso + 'T12:00', { weekday: 'short', day: 'numeric', month: 'numeric' })} ${w.k} ab ${w.beginn}`).join(', ') + '.');
      const free = UNIVERSE.bestFreeDay(D); if (free) parts.push('Bester freier Tag: ' + free.txt + '.');
      if (D.fin && full) { const open = (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && !x.data.bezahlt); if (open.length) parts.push('Offene Rechnungen: ' + open.slice(0, 5).map(x => `${x.data.name || 'Rechnung'} CHF ${x.data.betrag || '?'} fällig ${x.data.faellig || '?'}`).join('; ') + '.'); }
      if (D.veh && full) (D.veh.eintraege || []).slice(0, 2).forEach(v => parts.push('Fahrzeug: ' + JSON.stringify(v.data).slice(0, 160))); }
    const P = prefsGet(); if (P.length) parts.push('Gelernte Vorlieben des Boss: ' + P.slice(-8).map(p => p.t).join(' | ') + '.');
    const T = LS.get('hi_turns', []).filter(x => Date.now() - x.at > 10 * 6e4).slice(-6); if (T.length) parts.push('Frühere Gespräche (Auszug): ' + T.map(x => (x.r === 'user' ? 'Boss: ' : 'JARVIS: ') + x.c.slice(0, 110)).join(' | ') + '.');
    return parts.join(' '); }
  // Kontext für jede KI-Antwort erweitern
  const baseCtx = window.JV_CONTEXT;
  window.JV_CONTEXT = async () => { rememberTurns(); const a = baseCtx ? await baseCtx().catch(() => '') : ''; const k = await Promise.race([knowledge(false), new Promise(r => setTimeout(() => r(''), 1200))]); return (PERS + ' ' + a + ' ' + k).slice(0, 4600); };

  /* ================= COMMAND PROTOCOL ================= */
  const TOOLS = {
    async wetter({ ort, tag }) { const g = await geocode(ort || 'Bern'); const u = `https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_sum,snowfall_sum,sunshine_duration,wind_gusts_10m_max&timezone=auto&forecast_days=16`; const d = await J(u, 15000).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => J(u, 15000)));
      const day = resolveDay(tag), i = Math.max(0, d.daily.time.indexOf(day)); const W = d.daily; return { ort: g.name, tag: W.time[i], min: W.temperature_2m_min[i], max: W.temperature_2m_max[i], regen_mm: W.precipitation_sum[i], schnee_cm: W.snowfall_sum[i], sonne_h: Math.round(W.sunshine_duration[i] / 360) / 10, boeen: W.wind_gusts_10m_max[i], quelle: 'Open-Meteo', status: i >= 7 ? 'PROGNOSE (unsicher)' : 'LIVE' }; },
    async route({ von, nach }) { const a = von ? await geocode(von) : (((window.DRIVE && DRIVE.places) || {}).home || await geocode('Bern')), b = await geocode(nach); const r = await J(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`); const x = r.routes[0]; return { von: a.name, nach: b.name, minuten: Math.round(x.duration / 60), km: Math.round(x.distance / 100) / 10, quelle: 'OSRM (ohne Live-Verkehr)' }; },
    async nachrichten({ thema }) { const d = await J(API + 'search?q=' + encodeURIComponent(thema || 'Schweiz'), 15000); return { thema, artikel: (d.artikel || []).slice(0, 6).map(a => ({ titel: a.t, quelle: a.s || a.via, zeit: a.zeit })), quelle: 'Nachrichtensuche' }; },
    async wikipedia({ thema }) { const s = await J(`https://de.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(thema)}&srlimit=1&format=json&origin=*`); const t = s.query.search[0]; if (!t) return { thema, fehler: 'nicht gefunden' }; const sm = await J('https://de.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.title.replace(/ /g, '_'))); return { titel: sm.title, text: (sm.extract || '').slice(0, 700), quelle: 'Wikipedia' }; },
    async feiertage() { const y = new Date().getFullYear(); const l = await J(`https://date.nager.at/api/v3/PublicHolidays/${y}/CH`); return { naechste: l.filter(h => (!h.counties || h.counties.includes('CH-BE')) && h.date >= iso()).slice(0, 4).map(h => h.date + ' ' + h.localName), quelle: 'Nager.Date' }; },
    async kurse() { const d = await J(API + 'quotes', 15000); return { kurse: (d.kurse || []).filter(k => k.kurs != null).slice(0, 10).map(k => `${k.n || k.s}: ${k.kurs} ${k.w} (${k.pct > 0 ? '+' : ''}${k.pct ?? '?'} %)`), quelle: 'Yahoo Finance (verzögert)' }; },
    async gedaechtnis({ suche }) { if (!(window.VAULT && VAULT.tok)) return { fehler: 'Anmeldung mit Face ID nötig' }; const d = await VAULT.call('list', null, '&q=' + encodeURIComponent(suche || '')); const q = String(suche || '').toLowerCase(); return { treffer: (d.eintraege || []).filter(m => !q || (m.thema + ' ' + m.inhalt).toLowerCase().includes(q)).slice(0, 6).map(m => m.thema + ': ' + m.inhalt.slice(0, 160)), quelle: 'dein Gedächtnis' }; },
    async lagebild() { const S = window.MIND ? await MIND.think() : null; return { wichtig: S ? S.top.slice(0, 5).map(x => x.k + ': ' + x.t) : [], vorhersagen: S ? S.pred.slice(0, 4).map(p => p.title) : [], quelle: 'JARVIS Lagebild' }; },
    async ausflug() { if (!window.OXI || !OXI.ausflug) return { fehler: 'nicht verfügbar' }; const a = await OXI.ausflug(); return Object.assign({}, a, { quelle: 'Open-Meteo, 8 Ziele' }); },
    async simulation({ art }) { return { hinweis: `Für «${art || 'Szenario'}» öffne ich das Simulationslabor – dort rechnest du mit deinen eigenen Annahmen.`, oeffnen: 'sim' }; },
    async erinnerung({ titel, zeit }) { return { vorbereitet: { titel, zeit }, braucht_bestaetigung: true }; },
  };
  function resolveDay(t) { const s = String(t || '').toLowerCase(), now = new Date(); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; if (!s || s === 'heute') return iso(); if (s === 'morgen') return iso(Date.now() + 864e5); if (s === 'übermorgen') return iso(Date.now() + 2 * 864e5);
    const wd = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'].findIndex(w => s.includes(w)); if (wd >= 0) { const d = new Date(now); do d.setDate(d.getDate() + 1); while (d.getDay() !== wd); return iso(d); } return iso(); }
  async function geocode(q) { const c = LS.get('omni_geo', {}); if (c[q]) return c[q]; let g = null;
    const ch = await J('https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&limit=1&sr=4326&searchText=' + encodeURIComponent(q), 8000).catch(() => null); const a = ch && ch.results && ch.results[0] && ch.results[0].attrs;
    if (a && !/[a-z]{3,},/i.test(q)) g = { lat: a.lat, lon: a.lon, name: String(a.label).replace(/<[^>]+>/g, '') };
    if (!g) { const n = await J(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=de&q=${encodeURIComponent(q)}`, 9000); if (!n[0]) throw new Error('Ort nicht gefunden: ' + q); g = { lat: +n[0].lat, lon: +n[0].lon, name: n[0].display_name.split(',').slice(0, 2).join(',') }; }
    c[q] = g; LS.set('omni_geo', c); return g; }
  const RUNS = LS.get('proto_runs', []);
  async function protocol(cmd, onStep) {
    const run = { id: Date.now(), cmd, at: Date.now(), steps: [], status: 'plant' }; RUNS.unshift(run); const up = () => { LS.set('proto_runs', RUNS.slice(0, 20)); onStep && onStep(run); }; up();
    const ctx = await knowledge(true);
    const planOnce = () => chat([{ role: 'system', content: 'Du zerlegst Aufträge des Boss in 2 bis 7 Schritte. Erlaubte Werkzeuge mit Argumenten: wetter{ort,tag}, route{von,nach}, nachrichten{thema}, wikipedia{thema}, feiertage{}, kurse{}, gedaechtnis{suche}, lagebild{}, ausflug{}, simulation{art}, erinnerung{titel,zeit(ISO, Zeitzone Europe/Zurich)}. «tag» als heute/morgen/Wochentag/ISO-Datum. ' +
      'Antworte NUR mit JSON: {"ziel":"…","schritte":[{"tool":"…","args":{…},"warum":"…"}]}. Kein anderer Text. Kontext: ' + ctx + ' Jetzt: ' + zh(Date.now(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }, { role: 'user', content: cmd }], 25000);
    const parse = t => { try { const p = JSON.parse(t.replace(/^```(json)?|```$/g, '').trim().replace(/^[^{]*/, '').replace(/[^}]*$/, '')); return (p.schritte || []).some(x => TOOLS[x.tool]) ? p : null; } catch (e) { return null; } };
    let plan = await planOnce().then(parse).catch(() => null); if (!plan) { await new Promise(r => setTimeout(r, 2000)); plan = await planOnce().then(parse).catch(() => null); }   // zweiter Versuch, falls das Sprachmodell überlastet war
    if (!plan) { run.status = 'fertig'; run.antwort = 'Ich konnte den Auftrag gerade nicht planen – das Sprachmodell antwortet nicht. Versuch es gleich nochmals, Boss.'; up(); return run; }
    run.ziel = plan.ziel; run.steps = (plan.schritte || []).filter(s => TOOLS[s.tool]).slice(0, 7).map(s => ({ ...s, st: 'wartet' })); run.status = 'arbeitet'; up();
    const facts = []; for (const s of run.steps) { s.st = 'läuft'; up(); try { s.res = await TOOLS[s.tool](s.args || {}); s.st = s.res && s.res.fehler ? 'fehlt' : 'ok'; } catch (e) { s.res = { fehler: e.message }; s.st = 'fehlt'; } facts.push({ schritt: s.tool, args: s.args, ergebnis: s.res }); up(); }
    run.antwort = await chat([{ role: 'system', content: PERS + ' Fasse das Ergebnis des Auftrags für den Boss zusammen: gesprochen, 3–6 Sätze, duzen, ohne Markdown. Nur Fakten aus den Ergebnissen verwenden; fehlende Daten offen sagen; Prognosen als Prognosen bezeichnen. Vorbereitete Erinnerungen als «wartet auf dein OK» erwähnen.' },
      { role: 'user', content: 'Auftrag: ' + cmd + '\nErgebnisse: ' + JSON.stringify(facts).slice(0, 7000) }], 30000).catch(e => 'Die Zusammenfassung ist fehlgeschlagen: ' + e.message);
    run.status = 'fertig'; up(); return run; }
  const isComplex = t => t.split(/\s+/).length >= 7 && /\b(plane|planen|vergleiche?|stell\b.*\bzusammen|recherchier\w*|organisier\w*|finde heraus|prüfe|bereite\b.*\bvor|lohnt sich)\b/i.test(t) && /( und |, | dann | danach | sowie )/i.test(t);

  /* ================= Ansicht: Befehlsprotokoll ================= */
  const V = window.UNIVERSE ? UNIVERSE.VIEWS : {};
  const ST = { wartet: '·', 'läuft': '◌', ok: '✓', fehlt: '✕' };
  function runHtml(r) { return `<div class="cp-run"><p class="cp-cmd">«${esc(r.cmd)}»</p>${r.ziel ? `<small>Ziel: ${esc(r.ziel)}</small>` : '<small>JARVIS plant …</small>'}
    <ol class="cp-steps">${r.steps.map(s => `<li class="st-${s.st === 'läuft' ? 'run' : s.st}"><i>${ST[s.st] || '·'}</i><div><b>${esc(s.tool)}</b> <span>${esc(Object.values(s.args || {}).join(' · '))}</span><small>${esc(s.warum || '')}</small>${s.res ? `<code>${esc(JSON.stringify(s.res).slice(0, 220))}</code>` : ''}
      ${s.tool === 'erinnerung' && s.st === 'ok' && !s.done ? `<button class="ox-mini" data-cp-rem='${esc(JSON.stringify(s.res.vorbereitet))}'>Erinnerung anlegen – dein OK</button>` : ''}${s.res && s.res.oeffnen ? `<button class="ox-mini" data-uv="${esc(s.res.oeffnen)}">Öffnen</button>` : ''}</div></li>`).join('')}</ol>
    ${r.antwort ? `<div class="cp-ans"><p>${esc(r.antwort)}</p><button class="ox-mini" data-cp-say>Vorlesen</button></div>` : ''}</div>`; }
  V.proto = { kicker: 'BEFEHLSPROTOKOLL', title: 'Ein Satz – ganze Aufträge', async mount(el) { const last = LS.get('proto_runs', []);
    el.innerHTML = `<p class="uv-lead">Sag oder schreib einen ganzen Auftrag. JARVIS zerlegt ihn in Schritte, holt echte Daten und fasst zusammen. Erinnerungen legt er erst nach deinem OK an.</p>
      <form class="cp-form"><input name="q" placeholder="z. B. Plane meinen Samstag: Wetter, Ausflugsziel und Fahrzeit, und erinnere mich am Freitag um 18 Uhr" autocomplete="off"><button class="ox-btn">Ausführen</button></form>
      <div class="cp-ex">${['Vergleiche das Wetter morgen in Thun und Köniz und sag mir, wo ich früher losfahren muss', 'Was ist in Kurdistan los und wie entwickeln sich die Märkte heute', 'Plane meinen nächsten freien Tag mit Ausflug, Wetter und Fahrzeit'].map(x => `<button data-cp-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div class="cp-out">${last.slice(0, 3).map(runHtml).join('')}</div>`;
    const out = el.querySelector('.cp-out'); let cur = null;
    const go = async q => { const box = document.createElement('div'); out.prepend(box); try { cur = await protocol(q, r => { box.innerHTML = runHtml(r); }); if (window.VOICE && cur.antwort) VOICE.say(cur.antwort); } catch (e) { box.innerHTML = `<div class="cp-run"><p class="cp-cmd">«${esc(q)}»</p><p class="md-warn">${esc(e.message)}</p></div>`; } };
    el.querySelector('.cp-form').onsubmit = e => { e.preventDefault(); const q = e.target.q.value.trim(); if (q) { e.target.q.value = ''; go(q); } };
    el.addEventListener('click', e => { const x = e.target.closest('[data-cp-ex]'); if (x) go(x.dataset.cpEx); const r = e.target.closest('[data-cp-rem]'); if (r && window.OXI) { const v = JSON.parse(r.dataset.cpRem); const at = new Date(v.zeit); if (isNaN(at)) return; OXI.addReminder(v.titel, at, 'Befehlsprotokoll'); r.outerHTML = '<em>✓ angelegt</em>'; } const s = e.target.closest('[data-cp-say]'); if (s && window.VOICE) VOICE.say(s.previousElementSibling.textContent); });
    if (el.dataset.q) go(el.dataset.q); return {}; } };

  /* ================= Sprache ================= */
  const prev = window.AE_LOCAL; window.AE_LOCAL = async text => { const t = text.trim(); const p = learnPref(t);
    if (/^(was weisst du über meine vorlieben|meine vorlieben)/i.test(t)) { const P = prefsGet(); return P.length ? 'Ich habe mir gemerkt: ' + P.slice(-6).map(x => x.t).join('. ') + '.' : 'Ich habe noch keine Vorlieben von dir gelernt.'; }
    if (/^vergiss meine vorlieben/i.test(t)) { LS.set('hi_prefs', []); return 'Erledigt. Vorlieben gelöscht.'; }
    if (isComplex(t)) { window.UNIVERSE && UNIVERSE.open('proto'); setTimeout(() => { const f = document.querySelector('.cp-form'); if (f) { f.q.value = t; f.requestSubmit(); } }, 900); return 'Verstanden, Boss. Ich zerlege den Auftrag und melde mich mit dem Ergebnis.'; }
    const r = prev ? await prev(text) : null; if (r == null && p) return null; return r; };

  /* ================= Werkzeuge für die KI: Sprache wählt das System ================= */
  async function dayTool({ tag } = {}) { const morgen = tag === 'morgen', d = new Date(Date.now() + (morgen ? 864e5 : 0)), P = (window.DRIVE && DRIVE.places) || {}, home = P.home || { name: 'Bern', lat: 46.948, lon: 7.4474 };
    const out = { tag: d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }) };
    try { const w = await J(`https://api.open-meteo.com/v1/forecast?latitude=${home.lat}&longitude=${home.lon}&hourly=temperature_2m,precipitation,snowfall,weather_code,precipitation_probability&timezone=Europe%2FZurich&forecast_days=3`, 9000), H = w.hourly, day = iso(d);
      out.wetter = [['Morgen', 6, 10], ['Mittag', 11, 14], ['Nachmittag', 15, 17], ['Abend', 18, 22]].map(([n, a, b]) => { const js = H.time.map((t, j) => j).filter(j => H.time[j].startsWith(day) && +H.time[j].slice(11, 13) >= a && +H.time[j].slice(11, 13) <= b);
        return { abschnitt: n, min: Math.round(Math.min(...js.map(j => H.temperature_2m[j]))), max: Math.round(Math.max(...js.map(j => H.temperature_2m[j]))), regen_mm: +js.reduce((x, j) => x + H.precipitation[j], 0).toFixed(1), schnee_cm: +js.reduce((x, j) => x + H.snowfall[j], 0).toFixed(1), regenrisiko: Math.max(...js.map(j => H.precipitation_probability[j] || 0)) }; });
      out.quelle_wetter = 'Open-Meteo'; } catch (e) { out.wetter = 'nicht erreichbar'; }
    const prof = (window.OXI && OXI.profile) || {}, k = prof.plan && prof.plan[String(d.getDay())], f = k && ((window.HUB && HUB.FILIALEN) || []).find(x => x.k === k);
    if (f && window.DRIVE) { try { const r = await DRIVE.route(f.a, { fromHome: true }); const wx = DRIVE.dayFacts(await DRIVE.forecast(home.lat, home.lon)); const dp = DRIVE.departure(r, morgen ? null : wx);
      Object.assign(out, { arbeit: k, arbeitsbeginn: prof.arbeitsbeginn || '08:00', fahrzeit_min: r.min, live_verkehr: r.live, stau_min: r.stau, abfahrt: dp.ab, ankunft: dp.an, reserve_min: dp.extra, reserve_grund: dp.grund || null }); } catch (e) { out.arbeit = k; out.route = 'nicht berechenbar: ' + e.message; } }
    else out.arbeit = k || 'laut Plan frei';
    const rem = ((window.OXI && OXI.reminders) || []).filter(x => !x.erledigt && x.at.slice(0, 10) === iso(d)); if (rem.length) out.erinnerungen = rem.map(x => x.titel + ' ' + zh(x.at, { hour: '2-digit', minute: '2-digit' }));
    return JSON.stringify(out); }
  const VIEWMAP = { lagebild: 'mind', zeitmaschine: 'zeit', replay: 'replay', netz: 'netz', lebende_welt: 'welt', autopilot: 'auto', vision: 'vision', kameraflug: 'cinema' }, WORLDMAP = { erde: 'earth', intelligenz: 'intel', alltag: 'life', projekte: 'ops', finanzen: 'fin', garage: 'garage', universum: 'uni' };
  const T2 = {
    jarvis_day: dayTool,
    jarvis_task: async ({ auftrag }) => { const r = await protocol(auftrag); return JSON.stringify({ ergebnis: r.antwort, schritte: r.steps.map(s => ({ werkzeug: s.tool, status: s.st, daten: s.res })) }).slice(0, 5000); },
    jarvis_simulation: async ({ art }) => { window.UNIVERSE && UNIVERSE.open('sim'); setTimeout(() => { const b = document.querySelector(`[data-sl="${art}"]`); b && b.click(); }, 700); return 'Simulationslabor geöffnet – der Boss gibt seine Zahlen ein, ich rechne nachvollziehbar.'; },
    jarvis_explore: async ({ ort }) => { window.UNIVERSE && UNIVERSE.open('explore'); setTimeout(() => { const f = document.querySelector('.ex-form'); if (f) { f.q.value = ort; f.requestSubmit(); } }, 700); const R = window.EXPLORE ? await EXPLORE.explore(ort).catch(() => null) : null;
      return R ? JSON.stringify({ ort: R.g.name, wikipedia: R.W.main && R.W.main.x.slice(0, 700), in_der_naehe: R.W.near.slice(0, 6).map(n => n.t), wetter: R.wx && Math.round(R.wx.current.temperature_2m) + '°', ortszeit: R.local, nachrichten: R.news && R.news.slice(0, 3).map(a => a.t) }) : 'Ort nicht gefunden.'; },
    jarvis_reminder: async ({ titel, zeit }) => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(zeit || '')); if (!m || !window.OXI) return 'Zeitpunkt unklar – frag nach.'; const u = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]), off = new Date(new Date(u).toLocaleString('en-US', { timeZone: 'Europe/Zurich' })) - new Date(new Date(u).toLocaleString('en-US', { timeZone: 'UTC' })), at = new Date(u - off);
      const r = OXI.addReminder(titel, at, 'Gespräch'); return `Erinnerung angelegt: ${r.titel}, ${zh(r.at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.`; },
    jarvis_open: async ({ bereich }) => { if (WORLDMAP[bereich] && window.RXUI) { window.UNIVERSE && UNIVERSE.close(); RXUI.openWorld(WORLDMAP[bereich]); return 'Geöffnet.'; } if (VIEWMAP[bereich] && window.UNIVERSE) { UNIVERSE.open(VIEWMAP[bereich]); return 'Geöffnet.'; }
      if (bereich === 'morgenfilm' && window.EXPLORE) { EXPLORE.morgenfilm(); return 'Morgenfilm läuft.'; } if ((bereich === 'kontrollraum' || bereich === 'einrichten') && window.OXI) { OXI.openPanel(bereich === 'einrichten' ? 'setup' : 'control'); return 'Geöffnet.'; } return 'Unbekannter Bereich.'; },
  };
  const hook = () => { if (window.APP && APP.tools) Object.assign(APP.tools, T2); else setTimeout(hook, 300); }; hook();

  window.OMNI = { KNOW, knowledge, protocol, learnPref, geocode, TOOLS, chat, PERS, dayTool, T2 };
})();
