/* JARVIS OMEGA 2080 · SINGULARITY · MIND
   Eine einzige Intelligenz statt vieler Werkzeuge. Alle Systeme speisen ein gemeinsames Lagebild:
   OBSERVER   erkennt Veränderungen seit deinem letzten Besuch (Wetter am Arbeitsmorgen, Abfahrt, Pläne, Rechnungen, Server-Agenten, Verbindungen).
   PREDICTOR  rechnet nachvollziehbar voraus: Risiko-Arbeitstage, Geldabflüsse, dichte Tage, Licht, freie Tage – mit Grundlage und Handlung.
   DISCOVERY  findet täglich Neues: Orte mit Geschichte nahe deiner Wege (Wikipedia), Möglichkeiten für freie Tage, Erinnerungen aus deinem Gedächtnis.
   NIGHT WATCH zeigt, was der Server nachts geprüft und verändert hat.
   REPLAY     spielt vergangene Tage nach und zeigt deine Entwicklung.
   SPATIAL OS Gedankenkapsel auf allen Ebenen, Wischgesten zwischen Welten, Tiefe und Neigung, lebendiger Hintergrund.
   Nur echte Daten; jede Aussage nennt Quelle bzw. Rechenweg. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), B = document.body;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tag = s => `<b class="ox-tag ox-${s.toLowerCase().replace(/[^a-z]/g, '')}">${esc(s)}</b>`;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const J = (u, ms = 12000, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const zh = (d, o) => new Date(d).toLocaleString('de-CH', { timeZone: 'Europe/Zurich', ...o });
  const hm = d => zh(d, { hour: '2-digit', minute: '2-digit' });
  const U = () => window.UNIVERSE, WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const r1 = v => v == null ? null : Math.round(v * 10) / 10, d0 = v => { const r = Math.round(v); return r === 0 ? 0 : r; };
  const iso = (d = new Date()) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
  const dayName = s => s === iso() ? 'heute' : s === iso(Date.now() + 864e5) ? 'morgen' : WD[new Date(s + 'T12:00').getDay()];
  const atZ = (day, t) => { const g = new Date(day + 'T' + t + ':00'), z = new Date(g.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })), l = new Date(g.toLocaleString('en-US')); return new Date(g.getTime() - (z - l)); };
  const toast = m => window.APP && APP.toast ? APP.toast(m) : null;

  /* ================= Momentaufnahme des Lebens (alle Quellen) ================= */
  async function departure(D, w) { const h = ((window.DRIVE && DRIVE.places) || {}).home; if (!h || !w.fil) return null; const g = await U().geo(w.fil.a).catch(() => null); if (!g) return null; const min = await U().osrm(h, g).catch(() => null); if (!min) return null;
    const puf = +D.prof.puffer || 10, t = new Date(atZ(w.iso, w.beginn).getTime() - (min + puf) * 6e4); return { zeit: hm(t), at: t.getTime(), min, puf }; }
  async function snapshot() { const D = await U().gather(true), S = { at: Date.now(), work: {}, rem: {}, inv: {}, srv: [], conn: {}, pulse: {} };
    for (const w of U().workdays(D, 5).slice(0, 4)) { const m = U().morningCold(D, w.iso); S.work[w.iso] = { k: w.k, beginn: w.beginn, tmin: m && r1(m.tmin), snow: m && r1(m.snow), dep: await departure(D, w) }; }
    (D.rem || []).filter(r => !r.erledigt).forEach(r => S.rem[r.id] = { t: r.titel, at: r.at }); (D.rem || []).filter(r => r.erledigt).forEach(r => S.rem[r.id] = { t: r.titel, at: r.at, done: 1 });
    if (D.fin) (D.fin.eintraege || []).filter(x => x.typ === 'rechnung').forEach(x => S.inv[x.id] = { n: x.data.name, b: x.data.betrag, f: x.data.faellig, p: !!x.data.bezahlt });
    if (D.ctl && D.ctl.protokoll) S.srv = D.ctl.protokoll.slice(0, 40).map(l => [l.zeit, l.agent, l.aktion, l.ergebnis]);
    if (D.setup) for (const k of ['takt', 'push', 'gmail', 'kalender', 'github', 'tomtom']) S.conn[k] = !!(D.setup[k] && D.setup[k].ok);
    if (D.pulse) D.pulse.items.forEach(i => S.pulse[i.id] = i.titel);
    S.authed = !!(window.VAULT && VAULT.tok); return { S, D }; }

  /* ================= OBSERVER ================= */
  function diff(a, b) { const C = [], add = (cat, text, sev = 1) => C.push({ t: b.at, cat, text, sev });
    for (const [d, w] of Object.entries(b.work)) { const o = a.work[d]; if (!o) { if (d >= iso()) add('plan', `Neu im Plan: ${dayName(d)} arbeitest du in ${w.k}.`); continue; }
      if (o.k !== w.k) add('plan', `${dayName(d)}: Arbeitsort jetzt ${w.k} statt ${o.k}.`, 2);
      if (w.snow != null && o.snow != null && w.snow - o.snow >= .5) add('wetter', `${dayName(d)} früh jetzt ${w.snow} cm Schnee gemeldet (vorher ${o.snow} cm).`, 3);
      if (w.tmin != null && o.tmin != null && (w.tmin <= 0) !== (o.tmin <= 0)) add('wetter', `${dayName(d)} früh jetzt ${d0(w.tmin)}° statt ${d0(o.tmin)}° – ${w.tmin <= 0 ? 'Frost möglich' : 'kein Frost mehr'}.`, w.tmin <= 0 ? 2 : 1);
      if (w.dep && o.dep && Math.abs(w.dep.at - o.dep.at) >= 3 * 6e4) add('weg', `Abfahrt ${dayName(d)} nach ${w.k} jetzt ${w.dep.zeit} statt ${o.dep.zeit}.`, 2); }
    for (const d of Object.keys(a.work)) if (!b.work[d] && d >= iso()) add('plan', `${dayName(d)} ist laut Plan kein Arbeitstag mehr.`);
    for (const [id, r] of Object.entries(b.rem)) { const o = a.rem[id]; if (!o) add('termin', `Neue Erinnerung: «${r.t}» (${zh(r.at, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}).`); else if (r.done && !o.done) add('termin', `Erledigt: «${r.t}».`); }
    if (a.authed && b.authed) { for (const [id, x] of Object.entries(b.inv)) { const o = a.inv[id]; if (!o) add('finanzen', `Neue Rechnung erfasst: ${x.n || 'Rechnung'}${x.b ? ' · CHF ' + x.b : ''}.`, 2); else if (x.p && !o.p) add('finanzen', `Bezahlt markiert: ${x.n || 'Rechnung'}.`); else if (o.f !== x.f) add('finanzen', `${x.n || 'Rechnung'}: Fälligkeit jetzt ${x.f}.`); }
      const known = new Set(a.srv.map(s => s.join('|'))), neu = b.srv.filter(s => !known.has(s.join('|'))); if (neu.length && a.srv.length) add('server', `${neu.length} neue Server-Prüfungen: ${[...new Set(neu.map(s => s[1]))].join(', ')} – ${neu.filter(s => s[3] !== 'ok').length ? neu.filter(s => s[3] !== 'ok').length + ' mit Befund' : 'alles in Ordnung'}.`, neu.some(s => s[3] === 'fehler') ? 2 : 1);
      for (const [k, v] of Object.entries(b.conn)) if (v && a.conn[k] === false) add('verbindung', `${{ takt: 'Hintergrund-Takt', push: 'Push', gmail: 'Gmail', kalender: 'Kalender', github: 'GitHub', tomtom: 'TomTom' }[k]} ist jetzt verbunden.`, 2); }
    const np = Object.entries(b.pulse).filter(([id]) => !a.pulse[id]); if (np.length) add('pulse', `Neu entdeckt: ${np.slice(0, 3).map(x => x[1]).join(' · ')}.`);
    return C; }
  let LAST = null;
  async function observe() { const { S, D } = await snapshot(); const snaps = LS.get('mind_snaps', []), session = LS.get('mind_session', 0);
    // Vergleichsbasis: letzte Aufnahme vor diesem Besuch (älter als 20 Minuten)
    const base = [...snaps].reverse().find(x => x.at < Math.max(session, Date.now() - 20 * 6e4));
    const ch = base ? diff(base, S) : []; const log = LS.get('mind_changes', []); const known = new Set(log.map(c => c.text));
    ch.filter(c => !known.has(c.text)).forEach(c => log.unshift(c)); LS.set('mind_changes', log.slice(0, 300));
    if (!snaps.length || S.at - snaps[snaps.length - 1].at > 25 * 6e4) { snaps.push(S); LS.set('mind_snaps', snaps.slice(-48)); }
    return { S, D, changes: ch, since: base ? base.at : null }; }

  /* ================= PREDICTOR ================= */
  function predict(S, D) { const P = [], now = Date.now();
    for (const [d, w] of Object.entries(S.work)) { const W = U().wxDay(D, d); let score = 0, why = [];
      if (w.snow >= .5) { score += 3; why.push(`${w.snow} cm Schnee am Morgen`); } if (w.tmin != null && w.tmin <= 0) { score += 2; why.push(`${d0(w.tmin)}° (Frost)`); } else if (w.tmin != null && w.tmin <= 2) { score += 1; why.push(`${d0(w.tmin)}° (Glättegefahr bei Nässe)`); }
      if (W && W.regen >= 8) { score += 1; why.push(`${Math.round(W.regen)} mm Niederschlag am Tag`); }
      if (score >= 2) { const early = score >= 4 ? 20 : 10; P.push({ id: 'risk' + d, sev: score >= 4 ? 3 : 2, title: `${dayName(d)[0].toUpperCase() + dayName(d).slice(1)}: schwieriger Arbeitsweg nach ${w.k}`, text: `${why.join(', ')}.${w.dep ? ` Normale Abfahrt ${w.dep.zeit} – plane ${early} Minuten früher.` : ''}`, basis: 'Open-Meteo stündlich, OSRM-Fahrzeit, Regel: Schnee +3, Frost +2, Glätte +1, Starkregen +1', horizon: d,
        act: w.dep ? { label: `Erinnerung ${hm(w.dep.at - early * 6e4 - 10 * 6e4)}`, a: { rem: [`Früher losfahren nach ${w.k} (${why[0]})`, w.dep.at - early * 6e4 - 10 * 6e4] } } : null }); } }
    if (D.fin) { const inv = (D.fin.eintraege || []).filter(x => x.typ === 'rechnung' && !x.data.bezahlt && x.data.faellig), fix = (D.fin.eintraege || []).filter(x => x.typ === 'fix' && (!x.data.intervall || x.data.intervall === 'monatlich'));
      const in30 = inv.filter(x => { const t = (new Date(x.data.faellig) - now) / 864e5; return t >= -1 && t <= 30; }), sum = in30.reduce((a, x) => a + (+x.data.betrag || 0), 0) + fix.reduce((a, x) => a + (+x.data.betrag || 0), 0);
      if (sum > 0) { const late = inv.filter(x => new Date(x.data.faellig) < new Date(iso())); P.push({ id: 'cash' + iso().slice(0, 7), sev: late.length ? 3 : 1, title: `Abflüsse nächste 30 Tage: CHF ${sum.toFixed(0)}`, text: `${in30.length} Rechnung${in30.length === 1 ? '' : 'en'} + ${fix.length} monatliche Fixkosten.${late.length ? ` ${late.length} bereits überfällig.` : ''}`, basis: 'Summe deiner erfassten Rechnungen (fällig ≤ 30 Tage) und monatlichen Fixkosten', horizon: '30 Tage' }); } }
    const remByDay = {}; for (const r of Object.values(S.rem)) if (!r.done && new Date(r.at) > now) { const d = iso(r.at); remByDay[d] = (remByDay[d] || 0) + 1; }
    for (const [d, n] of Object.entries(remByDay)) if (n >= 3 && S.work[d]) P.push({ id: 'dicht' + d, sev: 1, title: `${dayName(d)[0].toUpperCase() + dayName(d).slice(1)} wird dicht`, text: `${n} Erinnerungen an einem Arbeitstag in ${S.work[d].k}. Verschiebe, was warten kann.`, basis: 'deine Erinnerungen + Arbeitsplan', horizon: d });
    if (D.wx && D.wx.daily) { const ss = D.wx.daily.sunset, a = ss[0].slice(11), z = ss[ss.length - 1].slice(11), dm = (+z.slice(0, 2) * 60 + +z.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3));
      if (Math.abs(dm) >= 3) P.push({ id: 'licht' + iso(), sev: 0, title: `Sonnenuntergang in 16 Tagen ${dm > 0 ? dm + ' Minuten später' : -dm + ' Minuten früher'}`, text: `Heute ${a}, am ${zh(ss[ss.length - 1], { day: 'numeric', month: 'long' })} ${z}.`, basis: 'Open-Meteo Sonnenzeiten Bern', horizon: '16 Tage' }); }
    const free = U().bestFreeDay(D); if (free && free.w.sonne >= 3) P.push({ id: 'frei' + free.iso, sev: 1, title: `Bester freier Tag: ${free.txt}`, text: 'Gute Gelegenheit für einen Ausflug, den Audi-Service oder Zeit für AZZYNO.', basis: 'Open-Meteo Sonnenstunden an Tagen ohne Arbeit laut Plan', horizon: free.iso, act: { label: 'Ausflugsziele', a: { w: 'life' } } });
    const evo = U().EVO.S, h = 7; const morning = Object.values(evo.f).filter(f => f.l && f.n >= 3).sort((x, y) => y.h.slice(6, 10).reduce((a, b) => a + b, 0) - x.h.slice(6, 10).reduce((a, b) => a + b, 0))[0];
    if (morning && morning.h.slice(6, 10).reduce((a, b) => a + b, 0) >= 2) P.push({ id: 'evo' + iso(), sev: 0, title: `Morgen früh öffnest du vermutlich «${morning.l}»`, text: 'Ich halte es bereit und lege es dir in «Für dich» nach vorne.', basis: `deine Nutzung zwischen 6 und 10 Uhr (${morning.h.slice(6, 10).reduce((a, b) => a + b, 0)}×)`, horizon: 'morgen' });
    void h; return P.sort((a, b) => b.sev - a.sev); }

  /* ================= DISCOVERY ================= */
  async function discover(S, D) { const out = [], seen = LS.get('mind_seen', {}), day = iso(); const cache = LS.get('mind_disc', null); if (cache && cache.day === day && cache.items.length && Date.now() - (cache.at || 0) < 6 * 3600e3) return cache.items;
    const P = (window.DRIVE && DRIVE.places) || {}, spots = []; if (P.home) spots.push(['bei dir zuhause', P.home]);
    const nw = Object.entries(S.work)[0]; if (nw) { const f = U().workdays(D, 5).find(w => w.iso === nw[0]); const g = f && f.fil ? await U().geo(f.fil.a).catch(() => null) : null; if (g) spots.push([`nahe der Filiale ${nw[1].k}`, g]); }
    if (!spots.length) spots.push(['in Bern', { lat: 46.948, lon: 7.4474 }]);
    for (const [where, p] of spots.slice(0, 2)) { try { const wu = `https://de.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.lat}|${p.lon}&gsradius=10000&gslimit=40&format=json&origin=*`; const r = await J(wu, 9000).catch(() => new Promise(res => setTimeout(res, 1200)).then(() => J(wu, 12000)));
        const cand = (r.query.geosearch || []).filter(x => !seen['w' + x.pageid] && !/^(Liste|Bahnhof|Haltestelle)/.test(x.title)); if (!cand.length) continue; const pick = cand[(+day.replace(/-/g, '') + where.length) % cand.length];
        const sm = await J('https://de.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(pick.title.replace(/ /g, '_')), 9000).catch(() => null);
        out.push({ id: 'w' + pick.pageid, kind: 'ort', title: pick.title, text: `${(pick.dist / 1000).toFixed(1)} km ${where}. ${sm && sm.extract ? sm.extract.split('. ').slice(0, 2).join('. ').slice(0, 260) + (sm.extract.length > 260 ? '…' : '') : ''}`, img: sm && sm.thumbnail ? sm.thumbnail.source : null, link: sm && sm.content_urls ? sm.content_urls.mobile.page : null, quelle: 'Wikipedia', lat: pick.lat, lon: pick.lon }); } catch (e) {} }
    if (D.mem) { const m = (D.mem.eintraege || []).filter(e => { const t = new Date(e.erstellt), n = new Date(); return t.getDate() === n.getDate() && t.getMonth() !== n.getMonth() || (t.getDate() === n.getDate() && t.getMonth() === n.getMonth() && t.getFullYear() < n.getFullYear()); })[0];
      if (m) out.push({ id: 'mem' + m.id + day, kind: 'erinnerung', title: `Heute vor ${Math.max(1, Math.round((Date.now() - new Date(m.erstellt)) / (30.4 * 864e5)))} Monat(en)`, text: `Du hast dir «${m.thema}» gemerkt: ${m.inhalt.slice(0, 140)}`, quelle: 'dein Gedächtnis' }); }
    const free = U().bestFreeDay(D); if (free && window.OXI && OXI.ausflug) { try { const a = await OXI.ausflug(); if (a && a.n) out.push({ id: 'aus' + free.iso + a.n, kind: 'moeglichkeit', title: `${free.txt.split(',')[0]}: ${a.n}`, text: `Am freien Tag ${a.sonne ?? free.w.sonne} h Sonne, bis ${Math.round(a.max ?? free.w.max)}°. Ausflugsziel nach Wetter ausgewählt.`, quelle: 'Open-Meteo, 8 Ziele', lat: a.lat, lon: a.lon }); } catch (e) {} }
    if (out.length) LS.set('mind_disc', { day, at: Date.now(), items: out }); return out; }

  /* ================= Lagebild: alles zu einer Stimme verschmolzen ================= */
  let STATE = LS.get('mind_state', null), RUN = null;
  async function think(force) { if (RUN) return RUN; if (!force && STATE && Date.now() - STATE.at < 10 * 6e4 && STATE.v === 2) return STATE;
    RUN = (async () => { const O = await observe(), P = predict(O.S, O.D), Dc = await discover(O.S, O.D).catch(() => []); const pulse = window.PULSE && PULSE.last ? PULSE.last.items : [];
      const nw = O.D.ctl && O.D.ctl.nachtwache;
      const top = [...O.changes.filter(c => c.sev >= 2).map(c => ({ key: 'c:' + c.text, k: 'Veränderung', t: c.text, sev: c.sev + .5 })), ...P.filter(p => p.sev >= 1).map(p => ({ key: p.id, k: 'Vorhersage', t: p.title + ' – ' + p.text, sev: p.sev, act: p.act })),
        ...(nw && nw.aenderungen ? nw.aenderungen.map(a => ({ key: 'nw:' + a, k: 'Nachtwache', t: a, sev: 2.5 })) : []), ...pulse.filter(i => i.prio >= 60).map(i => ({ key: 'p:' + i.id, k: 'Pulse', t: i.titel + ' – ' + i.text, sev: i.prio / 40 })), ...Dc.slice(0, 1).map(d => ({ key: 'd:' + d.id, k: 'Entdeckung', t: d.title + ' – ' + d.text, sev: .8 }))].sort((a, b) => b.sev - a.sev);
      const src = O.D.src || {}; if (src.wx !== 'ok') top.unshift({ key: 'src:wx', k: 'Hinweis', t: 'Wetterdaten gerade nicht erreichbar – Vorhersagen für deine Arbeitstage sind eingeschränkt.', sev: 1.5 });
      STATE = { v: 2, src, at: Date.now(), since: O.since, changes: O.changes, pred: P, disc: Dc, top, nw, authed: O.S.authed }; LS.set('mind_state', STATE); LS.set('mind_pred', P); document.dispatchEvent(new CustomEvent('mind', { detail: STATE })); return STATE; })().finally(() => { RUN = null; });
    return RUN; }
  function doAct(a) { if (!a) return; if (a.rem && window.OXI) { OXI.addReminder(a.rem[0], new Date(a.rem[1]), 'JARVIS Predictor'); toast('Erinnerung gesetzt: ' + hm(a.rem[1]) + ' Uhr.'); return; }
    if (a.w && window.RXUI) RXUI.openWorld(a.w); if (a.uv) U().open(a.uv); if (a.fly && window.RXUI) { U().close(); RXUI.openWorld('earth'); setTimeout(() => window.RX && RX.look(a.fly[1], a.fly[0], 450, 0, -32, 4), 400); } }
  const KN = () => window.OMNI && OMNI.KNOW;
  const fresh = (S = STATE) => S ? (KN() ? KN().sort(S.top.slice(), x => x.key || x.t, x => x.t).filter(x => x._k !== 'bekannt') : S.top) : [];
  const known = (S = STATE) => S && KN() ? S.top.filter(x => KN().status(x.key || x.t, x.t) === 'bekannt') : [];
  function speech0(S = STATE) { if (!S) return 'Ich denke noch nach, Boss.'; const t = S.top.slice(0, 3); if (!t.length) return 'Alles ruhig, Boss. Ich habe Wetter, Arbeitsplan und Erinnerungen geprüft: keine wichtigen Veränderungen, keine Risiken in den nächsten Tagen.'; return 'Boss, das ist mir wichtig: ' + t.map(x => x.t.replace(/ – /g, '. ')).join(' '); }

  function speech(S = STATE) { if (!S) return speech0(S); const f = fresh(S).slice(0, 3), k = known(S).length;
    if (!f.length) return k ? `Nichts Neues seit dem letzten Mal, Boss. ${k === 1 ? 'Ein bekannter Punkt ist' : k + ' bekannte Punkte sind'} unverändert.` : speech0(S);
    f.forEach(x => KN() && KN().mark(x.key || x.t, x.t, 'gesprochen')); return (f.some(x => x._k === 'geändert') ? 'Es gibt Änderungen, Boss: ' : 'Neu für dich, Boss: ') + f.map(x => x.t.replace(/ – /g, '. ')).join(' ') + (k ? ` Dazu ${k === 1 ? 'ein bekannter Punkt' : k + ' bekannte Punkte'}, unverändert.` : ''); }
  /* ================= Ansichten ================= */
  const SEV = s => s >= 3 ? 'hoch' : s >= 2 ? 'mittel' : s >= 1 ? 'normal' : 'info';
  const V = U() ? U().VIEWS : {};
  V.mind = { kicker: 'JARVIS DENKT', title: 'Dein Lagebild', async mount(el) { const S = await think();
    el.innerHTML = `<div class="md"><div class="md-core"><canvas></canvas><div><small>${S.since ? 'seit ' + esc(zh(S.since, { weekday: 'short', hour: '2-digit', minute: '2-digit' })) : 'erste Analyse'}</small><b>${S.top.length ? esc(S.top[0].t) : 'Alles ruhig, Boss.'}</b><button class="ox-btn" data-md="say">Vorlesen</button> <button class="ox-mini" data-tilt>Räumliche Bewegung</button></div></div>
      <section class="md-sec"><h3>Veränderungen <small>OBSERVER</small></h3>${S.changes.length ? S.changes.map(c => `<div class="md-i sev-${SEV(c.sev)}"><i></i><p>${esc(c.text)}</p></div>`).join('') : `<p class="ox-dim">Seit deinem letzten Besuch hat sich nichts Wichtiges verändert.${S.authed ? '' : ' Mit Face ID sehe ich zusätzlich Finanzen, Server-Agenten und Verbindungen.'}</p>`}</section>
      <section class="md-sec"><h3>Vorhersagen <small>PREDICTOR</small></h3>${S.src && S.src.wx !== 'ok' ? '<p class="md-warn">Wetterdaten gerade nicht erreichbar – Risiken für deine Arbeitstage kann ich im Moment nicht berechnen.</p>' : ''}${S.pred.length ? S.pred.map(p => `<div class="md-i sev-${SEV(p.sev)}"><i></i><div><b>${esc(p.title)}</b><p>${esc(p.text)}</p><small>Grundlage: ${esc(p.basis)}</small>${p.act ? `<button class="ox-mini" data-md-act='${esc(JSON.stringify(p.act.a))}'>${esc(p.act.label)}</button>` : ''}</div></div>`).join('') : S.src && S.src.wx !== 'ok' ? '' : '<p class="ox-dim">Keine Risiken in den nächsten Tagen (Wetter, Arbeitsplan, Erinnerungen geprüft).</p>'}</section>
      <p class="md-src">Quellen: ${Object.entries(S.src || {}).map(([k, v]) => `${{ wx: 'Wetter', hol: 'Feiertage', mem: 'Gedächtnis', fin: 'Finanzen', veh: 'Fahrzeuge', ctl: 'Server', setup: 'Verbindungen' }[k] || k} ${v === 'ok' ? '✓' : v === 'ANMELDUNG' ? '(Face ID)' : '✕'}`).join(' · ')}</p>
      <section class="md-sec"><h3>Entdeckungen <small>DISCOVERY</small></h3><div class="md-disc">${S.disc.length ? S.disc.map(d => `<article>${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy">` : '<div class="md-noimg"></div>'}<div><small>${esc(d.kind === 'ort' ? 'Ort des Tages' : d.kind === 'erinnerung' ? 'Erinnerung' : 'Möglichkeit')}</small><b>${esc(d.title)}</b><p>${esc(d.text)}</p><footer>${tag('LIVE')} ${esc(d.quelle)}${d.lat ? ` <button class="ox-mini" data-md-act='${esc(JSON.stringify({ fly: [d.lat, d.lon] }))}'>In 3D</button>` : ''}${d.link ? ` <a class="ox-mini" href="${esc(d.link)}" target="_blank" rel="noopener">Lesen</a>` : ''}</footer></div></article>`).join('') : '<p class="ox-dim">Heute keine neuen Entdeckungen.</p>'}</div></section>
      <section class="md-sec"><h3>Nachtwache <small>NIGHT WATCH</small></h3>${nightHtml(S)}</section></div>`;
    const cv = el.querySelector('.md-core canvas');
    el.addEventListener('click', e => { const a = e.target.closest('[data-md-act]'); if (a) doAct(JSON.parse(a.dataset.mdAct)); if (e.target.closest('[data-md="say"]') && window.VOICE) VOICE.say(speech(S)); });
    return orb(cv); } };
  function nightHtml(S) { const n = S.nw; if (!S.authed) return '<p class="ox-dim">Mit Face ID anmelden, um den Nachtbericht des Servers zu sehen.</p>';
    if (!n) return '<p class="ox-dim">Noch kein Nachtbericht. Der Server prüft täglich um 20 Uhr (Prognose merken) und 6 Uhr (vergleichen, alle Agenten, Briefing) – nach der Freigabe der Nachtwache.</p>';
    return `<div class="md-nw"><p><b>${esc(n.art === 'morgen' ? 'Heute früh' : 'Gestern Abend')} · ${esc(zh(n.at, { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</b></p>${n.abfahrt ? `<p>Abfahrt nach ${esc(n.abfahrt.ziel)} spätestens <b>${esc(n.abfahrt.zeit)}</b> · ${esc(n.abfahrt.route)} (${esc(n.abfahrt.quelle)})</p>` : ''}
      ${(n.aenderungen || []).map(a => `<div class="md-i sev-mittel"><i></i><p>${esc(a)}</p></div>`).join('') || '<p class="ox-dim">Über Nacht keine Änderungen an der Prognose.</p>'}
      <ul>${(n.geprueft || []).map(g => `<li>${g.ok ? '✓' : '✕'} ${esc(g.n)}${g.f ? ' – ' + esc(g.f) : ''}</li>`).join('')}</ul>${(n.protokoll || []).length ? `<small>${esc(n.protokoll.slice(0, 6).join(' · '))}</small>` : ''}</div>`; }
  function orb(cv) { const g = cv.getContext('2d'); let alive = true; const loop = t => { if (!alive) return; requestAnimationFrame(loop); const q = Math.min(2, devicePixelRatio), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w * q) { cv.width = w * q; cv.height = h * q; } g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .32; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(180,166,255,${.25 - i * .06})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx, cy, R * (1.25 + i * .25), R * (.42 + i * .1), t / (3000 + i * 900) + i, 0, 7); g.stroke(); }
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, 'rgba(200,190,255,.9)'); gr.addColorStop(.7, 'rgba(110,90,230,.35)'); gr.addColorStop(1, 'rgba(80,60,200,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * (1 + .04 * Math.sin(t / 600)), 0, 7); g.fill(); };
    requestAnimationFrame(loop); return { stop() { alive = false; } }; }

  /* ---------- REPLAY ---------- */
  const RPC = { veraenderung: '#ff9fc8', agent: '#7fe3c4', pulse: '#8fd3ff', termin: '#ffbf6b' };
  function dayEvents() { const E = [], add = (t, cat, title, sub) => E.push({ t: new Date(t).getTime(), cat, title, sub });
    LS.get('mind_changes', []).forEach(c => add(c.t, 'veraenderung', c.text, 'Observer'));
    (U().AP.S.log || []).forEach(l => add(l.t, 'agent', l.rule, l.text)); LS.get('px_hist', []).forEach(h => add(h.day + 'T07:00', 'pulse', 'Pulse: ' + (h.top || h.mood), (h.items || []).slice(1, 3).join(' · ')));
    (window.OXI ? OXI.reminders : LS.get('ox_rem', [])).forEach(r => add(r.at, 'termin', r.titel, r.erledigt ? 'erledigt' : new Date(r.at) < new Date() ? 'verpasst' : 'geplant'));
    const days = {}; for (const e of E) { const d = iso(e.t); if (d > iso()) continue; (days[d] = days[d] || []).push(e); } return days; }
  V.replay = { kicker: 'REPLAY', title: 'Deine Tage, nochmal erlebt', async mount(el) { const days = dayEvents(), keys = Object.keys(days).sort().reverse(); const use = LS.get('mind_days', {});
    const weeks = []; for (let i = 7; i >= 0; i--) { const end = new Date(Date.now() - i * 7 * 864e5); let n = 0, a = 0, u = 0; for (let k = 0; k < 7; k++) { const d = iso(end.getTime() - k * 864e5); n += (days[d] || []).filter(e => e.cat === 'veraenderung' || e.cat === 'pulse').length; a += (days[d] || []).filter(e => e.cat === 'agent').length; u += use[d] || 0; } weeks.push({ w: zh(end, { day: 'numeric', month: 'short' }), n, a, u }); }
    const mx = Math.max(1, ...weeks.map(w => Math.max(w.n, w.a, w.u)));
    el.innerHTML = `<div class="rp-days">${keys.length ? keys.slice(0, 30).map((d, i) => `<button data-rp="${d}" class="${i ? '' : 'on'}"><b>${esc(zh(d + 'T12:00', { weekday: 'short' }))}</b><span>${esc(zh(d + 'T12:00', { day: 'numeric', month: 'short' }))}</span><i>${days[d].length}</i></button>`).join('') : '<p class="ox-dim">Noch keine Tage aufgezeichnet. JARVIS sammelt ab heute: Veränderungen, Agenten, Entdeckungen, Erinnerungen.</p>'}</div>
      <div class="rp-stage"><div class="rp-wx"></div><div class="rp-track"></div><div class="rp-ctl"><button class="ox-btn" data-rp-play>▶ Abspielen</button><button class="ox-mini" data-rp-say>Erzählen</button></div></div>
      <h3 class="uv-h">Deine Entwicklung · 8 Wochen</h3><div class="rp-chart">${weeks.map(w => `<div><span style="--h:${w.u / mx * 100}%" class="u"></span><span style="--h:${w.n / mx * 100}%" class="n"></span><span style="--h:${w.a / mx * 100}%" class="a"></span><small>${esc(w.w)}</small></div>`).join('')}</div>
      <p class="rp-leg"><i class="u"></i>Nutzung <i class="n"></i>Entdeckungen & Veränderungen <i class="a"></i>Agenten-Aktionen</p>`;
    const tr = el.querySelector('.rp-track'), wx = el.querySelector('.rp-wx'); let cur = keys[0], timer = null;
    async function show(d, play) { cur = d; clearInterval(timer); const ev = (days[d] || []).sort((a, b) => a.t - b.t); tr.innerHTML = ev.map((e, i) => `<article class="rp-e" style="--c:${RPC[e.cat] || '#b4a6ff'};--i:${i}" ${play ? 'hidden' : ''}><small>${esc(hm(e.t))}</small><b>${esc(e.title)}</b>${e.sub ? `<span>${esc(e.sub)}</span>` : ''}</article>`).join('');
      el.querySelectorAll('[data-rp]').forEach(b => b.classList.toggle('on', b.dataset.rp === d));
      wx.textContent = 'Wetter wird geladen …'; try { const h = ((window.DRIVE && DRIVE.places) || {}).home || { lat: 46.948, lon: 7.4474 }; const r = await J(`https://api.open-meteo.com/v1/forecast?latitude=${h.lat}&longitude=${h.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration&timezone=Europe%2FZurich&past_days=31&forecast_days=1`); const i = r.daily.time.indexOf(d);
        wx.innerHTML = i >= 0 ? `${esc(zh(d + 'T12:00', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${Math.round(r.daily.temperature_2m_min[i])}° bis ${Math.round(r.daily.temperature_2m_max[i])}° · ${Math.round(r.daily.sunshine_duration[i] / 3600)} h Sonne · ${r.daily.precipitation_sum[i].toFixed(0)} mm ${tag('LIVE')}` : esc(d); } catch (e) { wx.textContent = d; }
      if (play) { const items = [...tr.children]; let k = 0; timer = setInterval(() => { if (k >= items.length) return clearInterval(timer); items[k].hidden = false; items[k].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); k++; }, 1100); } }
    el.addEventListener('click', e => { const b = e.target.closest('[data-rp]'); if (b) show(b.dataset.rp); if (e.target.closest('[data-rp-play]')) show(cur, true);
      if (e.target.closest('[data-rp-say]') && window.VOICE) { const ev = (days[cur] || []).sort((a, b) => a.t - b.t); VOICE.say(ev.length ? `${zh(cur + 'T12:00', { weekday: 'long', day: 'numeric', month: 'long' })}. ` + ev.slice(0, 6).map(x => `Um ${hm(x.t)}: ${x.title}.`).join(' ') : 'An diesem Tag ist nichts aufgezeichnet.'); } });
    if (cur) show(cur); return { stop() { clearInterval(timer); } }; } };

  /* ================= SPATIAL OS ================= */
  // Gedankenkapsel: die eine Stimme von JARVIS, auf allen Ebenen sichtbar
  const cap = document.createElement('button'); cap.id = 'mindCap'; cap.innerHTML = '<i></i><span>JARVIS denkt …</span>'; document.body.append(cap);
  let capI = 0, capCur = null; const capShow = () => { const L = fresh(); if (STATE && STATE.top.length && !L.length) { cap.querySelector('span').textContent = `Nichts Neues, Boss · ${known().length === 1 ? '1 bekannter Punkt' : known().length + ' bekannte Punkte'}`; cap.dataset.sev = 'info'; capCur = null; return; }
    if (!STATE || !STATE.top.length) { cap.querySelector('span').textContent = STATE ? 'Alles ruhig, Boss – alle Quellen geprüft.' : 'JARVIS denkt …'; cap.dataset.sev = 'info'; return; } const x = L[capI % L.length]; capI++; capCur = x; if (KN()) KN().mark(x.key || x.t, x.t, 'gezeigt');
    const s = cap.querySelector('span'); s.classList.remove('in'); void s.offsetWidth; s.textContent = x.t; s.classList.add('in'); cap.dataset.sev = SEV(x.sev); cap.dataset.k = x.k; };
  setInterval(capShow, 9000); document.addEventListener('mind', () => { capI = 0; capShow(); }); cap.onclick = () => { if (capCur && KN()) KN().mark(capCur.key || capCur.t, capCur.t, 'bestätigt'); U().open('mind', cap); };
  // Wischgesten: links/rechts = nächste Welt (räumlich gedreht), nach unten ziehen = zurück zur Erde
  const ORDER = ['earth', 'intel', 'life', 'ops', 'fin', 'garage', 'uni'];
  let sw = null; document.addEventListener('pointerdown', e => { const r = e.target.closest('#oxRoom'); if (!r || e.target.closest('canvas,input,textarea,.px-rail,.gx-stage,.uv-foryou>div,.vi,.lw,.nn,.tm-stage,.u360,[data-no-swipe]')) { sw = null; return; } sw = { x: e.clientX, y: e.clientY, t: Date.now(), top: r.scrollTop }; }, { passive: true });
  document.addEventListener('pointerup', e => { if (!sw || B.classList.contains('uv-open')) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = Date.now() - sw.t; const s = sw; sw = null; if (dt > 700) return;
    const w = B.dataset.world, i = ORDER.indexOf(w); if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy) * 2 && i >= 0) { const n = ORDER[(i + (dx < 0 ? 1 : -1) + ORDER.length) % ORDER.length]; B.dataset.swipe = dx < 0 ? 'l' : 'r'; window.RXUI && RXUI.openWorld(n); setTimeout(() => delete B.dataset.swipe, 700); }
    else if (dy > 140 && Math.abs(dy) > Math.abs(dx) * 2 && s.top <= 0 && w !== 'earth') window.RXUI && RXUI.openWorld('earth'); }, { passive: true });
  // Tiefe & Neigung: Ebenen reagieren auf Zeiger bzw. iPhone-Neigung (nach Freigabe)
  let tx = 0, ty = 0, gx = 0, gy = 0; const tilt = () => { gx += (tx - gx) * .08; gy += (ty - gy) * .08; B.style.setProperty('--tx', gx.toFixed(3)); B.style.setProperty('--ty', gy.toFixed(3)); requestAnimationFrame(tilt); }; tilt();
  const noTilt = navigator.webdriver || /[?&](test|clean)=/.test(location.search);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || noTilt) return; tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  const onOri = e => { if (e.gamma == null) return; tx = Math.max(-.5, Math.min(.5, e.gamma / 40)); ty = Math.max(-.5, Math.min(.5, (e.beta - 45) / 50)); };
  async function enableTilt() { try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false; } addEventListener('deviceorientation', onOri); LS.set('mind_tilt', true); return true; } catch (e) { return false; } }
  if (LS.get('mind_tilt', false) && !(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)) addEventListener('deviceorientation', onOri);
  document.addEventListener('click', async e => { if (e.target.closest('[data-tilt]')) { const ok = await enableTilt(); toast(ok ? 'Räumliche Bewegung aktiv.' : 'Bewegungssensor nicht freigegeben.'); } }, true);
  // Lebendiger Hintergrund in den Welten
  const bg = document.createElement('div'); bg.id = 'spBg'; bg.innerHTML = '<i></i><i></i><i></i>'; document.body.append(bg);
  // Nutzung pro Tag (für Replay-Entwicklung)
  document.addEventListener('click', () => { const u = LS.get('mind_days', {}), d = iso(); u[d] = (u[d] || 0) + 1; LS.set('mind_days', u); }, true);
  if (!sessionStorage.getItem('mind_s')) { sessionStorage.setItem('mind_s', 1); LS.set('mind_session', Date.now()); }

  // Sprache: «Was denkst du?», «Was hat sich verändert?», «Was erwartet mich?», «Überrasch mich», «Nachtwache», «Rückblick»
  const prev = window.AE_LOCAL; window.AE_LOCAL = async text => { const t = text.toLowerCase();
    if (/was denkst du|lagebild|was ist wichtig/.test(t)) { await think(true); return speech(); }
    if (/was hat sich (ver)?ändert|veränderungen|was ist neu seit/.test(t)) { const S = await think(true); return S.changes.length ? 'Seit deinem letzten Besuch: ' + S.changes.slice(0, 4).map(c => c.text).join(' ') : 'Seit deinem letzten Besuch hat sich nichts Wichtiges verändert, Boss.'; }
    if (/was erwartet mich|vorhersage|prognose/.test(t)) { const S = await think(true); return S.pred.length ? S.pred.slice(0, 3).map(p => p.title + '. ' + p.text).join(' ') : 'In den nächsten Tagen sehe ich keine Risiken.'; }
    if (/überrasch mich|entdeckung|was gibt es zu entdecken/.test(t)) { const S = await think(); const d = S.disc[0]; return d ? `${d.title}. ${d.text}` : 'Heute habe ich nichts Neues gefunden.'; }
    if (/nachtwache|night watch|was war in der nacht/.test(t)) { U().open('mind'); const S = await think(); return S.nw && S.nw.aenderungen ? (S.nw.aenderungen.length ? 'Die Nachtwache meldet: ' + S.nw.aenderungen.join(' ') : 'Die Nachtwache meldet keine Änderungen.') : 'Noch kein Nachtbericht verfügbar.'; }
    if (/replay|rückblick|was war gestern/.test(t)) { U().open('replay'); return 'Dein Rückblick.'; }
    return prev ? prev(text) : null; };
  setTimeout(() => think().then(capShow).catch(() => {}), 4000); setInterval(() => think(true).catch(() => {}), 15 * 60e3); document.addEventListener('pulse', () => setTimeout(() => think(true).catch(() => {}), 1500));
  function streamHtml() { const S = STATE; if (!S) return '<div class="md-st-h"><small>JARVIS DENKT</small><span>Ich verbinde gerade alle Quellen …</span></div>';
    const all = KN() ? KN().sort(S.top.slice(), x => x.key || x.t, x => x.t) : S.top, items = all.filter(x => x._k !== 'bekannt').slice(0, 4), kn = all.filter(x => x._k === 'bekannt').length; items.forEach(x => KN() && KN().mark(x.key || x.t, x.t, 'gezeigt')); return `<div class="md-st-h"><small>JARVIS DENKT · ${esc(hm(S.at))}</small><button class="ox-mini" data-uv="mind">Ganzes Lagebild</button></div>${items.length ? items.map((x, i) => `<div class="md-st sev-${SEV(x.sev)}" style="--i:${i}"><em>${esc(x.k)}${x._k === 'neu' ? ' · <b class="kn-new">NEU</b>' : x._k === 'geändert' ? ' · <b class="kn-chg">GEÄNDERT</b>' : ''}</em><p>${esc(x.t)}</p>${x.act ? `<button class="ox-mini" data-md-act='${esc(JSON.stringify(x.act.a))}'>${esc(x.act.label)}</button>` : ''}</div>`).join('') : '<div class="md-st sev-info"><em>Status</em><p>Nichts Neues seit deinem letzten Blick, Boss.</p></div>'}${kn ? `<p class="md-known">${kn === 1 ? '1 bekannter Punkt' : kn + ' bekannte Punkte'} ausgeblendet – im <button class="ox-mini" data-uv="mind">Lagebild</button></p>` : ''}`; }
  document.addEventListener('click', e => { const a = e.target.closest('.md-stream [data-md-act]'); if (a) doAct(JSON.parse(a.dataset.mdAct)); });
  window.MIND = { streamHtml, think, observe, predict, speech, enableTilt, get state() { return STATE; } };
})();
