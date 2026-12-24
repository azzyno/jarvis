// JARVIS OMEGA · Einrichtungszentrum, Integrationen und Agenten-Protokoll (serverseitig)
// Zugangsdaten werden NUR hier auf dem Server verschlüsselt (AES-256-GCM, Tresor-Schlüssel) in jv_settings gespeichert –
// nie im Frontend, nie im Repository. Minimale Rechte: Google nur lesend, GitHub nur lesend (Actions, Issues, Inhalte-Metadaten).
import { makeIcloud } from './_icloud.js';
import crypto from 'node:crypto';

export const SETUP_SCHEMA = `
  create table if not exists jv_agentlog (id bigserial primary key, zeit timestamptz not null default now(), agent text not null, aktion text not null, ergebnis text not null default 'ok', detail text);
  create index if not exists jv_agentlog_zeit on jv_agentlog (zeit desc);
  create table if not exists jv_usage (tag date not null, dienst text not null, anzahl integer not null default 0, primary key (tag, dienst));`;

export const GOOGLE_SCOPES = {   // minimal, nur lesend
  mail: 'https://www.googleapis.com/auth/gmail.metadata',
  kalender: 'https://www.googleapis.com/auth/calendar.readonly',
  drive: 'https://www.googleapis.com/auth/drive.metadata.readonly',
  youtube: 'https://www.googleapis.com/auth/youtube.readonly',
};
// Kontingente kostenloser Stufen (Stand Dez. 2026, aus den Anbieterseiten; Warnung ab 80 %)
export const QUOTAS = {
  google3d: { name: 'Google 3D über Cesium ion (Community)', limit: 1000, per: 'Monat', hinweis: 'nur persönlich/nicht-kommerziell; weiche Grenze' },
  tomtom: { name: 'TomTom Routing (Free)', limit: 2500, per: 'Tag', hinweis: 'kostenlose Stufe' },
  gemini: { name: 'Gemini (Gratis-Stufe)', limit: null, per: 'Tag', hinweis: 'Tageslimit je Modell; bei Erreichen antwortet die Reserve (Groq)' },
  github: { name: 'GitHub REST', limit: 5000, per: 'Stunde', hinweis: 'mit Token' },
  vercel: { name: 'Vercel Hobby', limit: 100000, per: 'Monat (Funktionsaufrufe, Richtwert)', hinweis: 'nur nicht-kommerziell' },
};

export function makeSetup({ q, enc, dec, E, SELF, ORIGIN_PAGE }) {
  const getSec = async k => { const r = await q('select v from jv_settings where k = $1', [k]); if (!r.length) return null; try { return JSON.parse(dec(JSON.parse(r[0].v))); } catch (e) { return null; } };
  const setSec = (k, v) => q('insert into jv_settings (k, v) values ($1, $2) on conflict (k) do update set v = excluded.v', [k, JSON.stringify(enc(JSON.stringify(v)))]);
  const delSec = k => q('delete from jv_settings where k = $1', [k]);
  const log = (agent, aktion, ergebnis = 'ok', detail = '') => q('insert into jv_agentlog (agent, aktion, ergebnis, detail) values ($1, $2, $3, $4)', [agent, aktion, ergebnis, String(detail).slice(0, 500)]).catch(() => {});
  const count = (dienst, n = 1) => q("insert into jv_usage (tag, dienst, anzahl) values ((now() at time zone 'Europe/Zurich')::date, $1, $2) on conflict (tag, dienst) do update set anzahl = jv_usage.anzahl + $2", [dienst, n]).catch(() => {});
  const J = async (url, o = {}, ms = 12000) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(ms) }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch (e) { d = { raw: t.slice(0, 200) }; } if (!r.ok) throw Object.assign(new Error((d.error_description || d.message || d.error || ('HTTP ' + r.status)).toString().slice(0, 160)), { status: r.status }); return d; };

  const IC = makeIcloud();
  /* ---------- Google (OAuth, Speicherung serverseitig) ---------- */
  async function googleClient() { const s = await getSec('google_client'); if (s && s.id && s.secret) return s; if (E.GOOGLE_CLIENT_ID && E.GOOGLE_CLIENT_SECRET) return { id: E.GOOGLE_CLIENT_ID, secret: E.GOOGLE_CLIENT_SECRET, env: true }; return null; }
  const REDIRECT = SELF + 'os?a=google-callback';
  async function googleStart(dienste, app = '') {
    const c = await googleClient(); if (!c) throw new Error('Google-Client fehlt – zuerst Client-ID und -Secret im Einrichtungszentrum hinterlegen.');
    const wanted = (dienste || ['mail', 'kalender']).filter(k => GOOGLE_SCOPES[k]); if (!wanted.length) throw new Error('Kein Dienst gewählt.');
    const state = crypto.randomBytes(24).toString('base64url'); await setSec('google_state', { app, state, dienste: wanted, ablauf: Date.now() + 10 * 60e3 });
    const p = new URLSearchParams({ client_id: c.id, redirect_uri: REDIRECT, response_type: 'code', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state, scope: ['openid', 'email', ...wanted.map(k => GOOGLE_SCOPES[k])].join(' ') });
    return { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + p, redirect: REDIRECT, rechte: wanted.map(k => GOOGLE_SCOPES[k]) };
  }
  async function googleCallback(query) {
    const st = await getSec('google_state'); await delSec('google_state');
    if (!st || st.state !== query.state || Date.now() > st.ablauf) throw new Error('Anfrage abgelaufen oder ungültig – bitte erneut «Verbinden» antippen.');
    if (query.error) throw Object.assign(new Error(query.error === 'access_denied' ? 'Du hast den Zugriff bei Google nicht erlaubt.' : 'Google: ' + String(query.error).slice(0, 60)), { app: st.app });
    const c = await googleClient(); const tok = await J('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code: query.code, client_id: c.id, client_secret: c.secret, redirect_uri: REDIRECT, grant_type: 'authorization_code' }) });
    const prev = (await getSec('google_tokens')) || {};
    const scopes = String(tok.scope || '').split(' ');
    const merged = { refresh: tok.refresh_token || prev.refresh, scopes: [...new Set([...(prev.scopes || []), ...scopes])], seit: new Date().toISOString() };
    if (!merged.refresh) throw new Error('Google hat keinen dauerhaften Zugang geliefert – bitte bei Google den Zugriff für JARVIS entfernen und erneut verbinden.');
    await setSec('google_tokens', merged); await log('Guardian', 'Google verbunden', 'ok', st.dienste.join(', '));
    return Object.assign(st.dienste, { app: st.app });
  }
  async function googleAccess() { const c = await googleClient(), t = await getSec('google_tokens'); if (!c || !t || !t.refresh) return null;
    const d = await J('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: t.refresh, grant_type: 'refresh_token' }) }); return { h: { Authorization: 'Bearer ' + d.access_token }, scopes: t.scopes || [] }; }
  const has = (g, k) => g && g.scopes.includes(GOOGLE_SCOPES[k]);
  /* Für _live.js googleOverview: env-ähnliches Objekt mit gespeicherten Daten */
  async function googleEnv() { const c = await googleClient(), t = await getSec('google_tokens'); if (!c || !t) return E;
    return Object.assign({}, E, { GOOGLE_CLIENT_ID: c.id, GOOGLE_CLIENT_SECRET: c.secret, ...(t.scopes.includes(GOOGLE_SCOPES.mail) ? { GMAIL_REFRESH_TOKEN: t.refresh } : {}), ...(t.scopes.includes(GOOGLE_SCOPES.kalender) ? { CALENDAR_REFRESH_TOKEN: t.refresh } : {}) }); }
  async function nexoraMails(g) {   // Kundenanfragen: ungelesene Mails an die Geschäftsadresse (nur Metadaten)
    if (!has(g, 'mail')) return null;
    const d = await J('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&q=' + encodeURIComponent('to:nexora.swiss@gmail.com is:unread newer_than:7d'), { headers: g.h });
    return { ungelesen: (d.messages || []).length };
  }
  async function youtube(g) { if (!has(g, 'youtube')) return null; const d = await J('https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&mine=true', { headers: g.h }); const c = (d.items || [])[0]; return c ? { kanal: c.snippet.title, abos: +c.statistics.subscriberCount, aufrufe: +c.statistics.viewCount, videos: +c.statistics.videoCount } : { kanal: null }; }
  async function driveRecent(g) { if (!has(g, 'drive')) return null; const d = await J('https://www.googleapis.com/drive/v3/files?pageSize=8&orderBy=modifiedTime desc&fields=files(name,modifiedTime,mimeType)', { headers: g.h }); return (d.files || []).map(f => ({ name: f.name, geaendert: f.modifiedTime })); }

  /* ---------- GitHub (nur lesend) ---------- */
  const GH_REPOS = ['azzyno/nexora', 'azzyno/hevra', 'azzyno/jarvis'];
  async function githubStatus(token) {
    token = token || (await getSec('github'))?.token; if (!token) return null;
    const H = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'JARVIS-OMEGA' };
    const out = []; count('github', GH_REPOS.length * 2);
    for (const r of GH_REPOS) {
      try { const [runs, issues] = await Promise.all([J(`https://api.github.com/repos/${r}/actions/runs?per_page=5`, { headers: H }).catch(e => ({ fehler: e.message })), J(`https://api.github.com/repos/${r}/issues?state=open&per_page=20`, { headers: H }).catch(e => ({ fehler: e.message }))]);
        const last = (runs.workflow_runs || [])[0];
        out.push({ repo: r, zugriff: !runs.fehler, ci: last ? { name: last.name, status: last.status, ergebnis: last.conclusion, zeit: last.updated_at, commit: (last.head_commit && last.head_commit.message || '').split('\n')[0].slice(0, 80), url: last.html_url } : null,
          offen: Array.isArray(issues) ? { issues: issues.filter(i => !i.pull_request).length, prs: issues.filter(i => i.pull_request).length } : null, fehler: runs.fehler || null });
      } catch (e) { out.push({ repo: r, zugriff: false, fehler: e.message }); } }
    return out;
  }

  /* ---------- TomTom (Live-Verkehr) ---------- */
  async function tomtomKey() { return (await getSec('tomtom'))?.key || E.TOMTOM_KEY || null; }
  async function tomtomRoute(from, to, departAt) {
    const key = await tomtomKey(); if (!key) return null; const heute = await q("select anzahl::int n from jv_usage where dienst = 'tomtom' and tag = (now() at time zone 'Europe/Zurich')::date").catch(() => []); if (heute.length && heute[0].n >= 400) return null;   /* weit unter dem Gratis-Kontingent bleiben */ count('tomtom');
    const p = new URLSearchParams({ key, traffic: 'true', travelMode: 'car', maxAlternatives: '2', computeTravelTimeFor: 'all', routeRepresentation: 'summaryOnly', ...(departAt ? { departAt: departAt.toISOString() } : {}) });
    const d = await J(`https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lon}:${to.lat},${to.lon}/json?${p}`, {}, 15000);
    return (d.routes || []).map((r, i) => ({ nr: i + 1, min: Math.round(r.summary.travelTimeInSeconds / 60), stauMin: Math.round((r.summary.trafficDelayInSeconds || 0) / 60), km: +(r.summary.lengthInMeters / 1000).toFixed(1), ohneVerkehrMin: r.summary.noTrafficTravelTimeInSeconds ? Math.round(r.summary.noTrafficTravelTimeInSeconds / 60) : null }));
  }

  /* ---------- Speichern (mit Prüfung, bevor etwas gespeichert wird) ---------- */
  async function save(kind, b) {
    if (kind === 'google-client') { const id = String(b.id || '').trim(), secret = String(b.secret || '').trim(); if (!/\.apps\.googleusercontent\.com$/.test(id) || secret.length < 10) throw new Error('Client-ID oder Secret ungültig.'); await setSec('google_client', { id, secret }); return { ok: true }; }
    if (kind === 'icloud') { const z = { id: String(b.id || '').trim().slice(0, 120), pass: String(b.pass || '').trim() }; if (!/^\S+@\S+\.\S+$/.test(z.id)) throw new Error('Bitte die E-Mail-Adresse deiner Apple-ID.'); if (!/^[a-z]{4}(-?[a-z]{4}){3}$/i.test(z.pass)) throw new Error('Ein app-spezifisches Passwort sieht so aus: abcd-efgh-ijkl-mnop. Dein normales Apple-Passwort gehört nicht hierher.'); z.kalender = await IC.finde(z); if (!z.kalender.length) throw new Error('In diesem Konto ist kein Kalender.'); await setSec('icloud', z); await log('Guardian', 'iCloud-Kalender verbunden', 'ok', z.kalender.length + ' Kalender'); return { ok: true, kalender: z.kalender.map(k => k.name) }; }
    if (kind === 'github') { const token = String(b.token || '').trim(); if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) throw new Error('Das sieht nicht nach einem GitHub-Token aus.');
      const me = await J('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'JARVIS-OMEGA' } }); const st = await githubStatus(token);
      await setSec('github', { token, login: me.login }); await log('Engineer', 'GitHub verbunden', 'ok', me.login + ' · ' + st.filter(x => x.zugriff).map(x => x.repo).join(', '));
      return { ok: true, login: me.login, repos: st.map(x => ({ repo: x.repo, zugriff: x.zugriff })) }; }
    if (kind === 'tomtom') { const key = String(b.key || '').trim(); if (key.length < 20) throw new Error('Schlüssel zu kurz.');
      await J(`https://api.tomtom.com/routing/1/calculateRoute/46.948,7.4474:46.7580,7.6280/json?key=${encodeURIComponent(key)}&traffic=true&routeRepresentation=summaryOnly`, {}, 12000);
      await setSec('tomtom', { key }); await log('Mobility', 'TomTom verbunden', 'ok'); return { ok: true }; }
    if (kind === 'work-plan') { const plan = {}; for (const [k, v] of Object.entries(b.plan || {})) if (/^[0-6]$/.test(k) && v) plan[k] = { name: String(v.name || '').slice(0, 60), adresse: String(v.adresse || '').slice(0, 120), lat: +v.lat, lon: +v.lon };
      await setSec('work_plan', { plan, beginn: /^\d{2}:\d{2}$/.test(b.beginn) ? b.beginn : '08:00', puffer: Math.max(0, Math.min(60, +b.puffer || 10)), home: b.home && Number.isFinite(+b.home.lat) ? { name: String(b.home.name || 'Zuhause').slice(0, 80), lat: +b.home.lat, lon: +b.home.lon } : null }); return { ok: true }; }
    if (kind === 'remove') { if (!['google_client', 'google_tokens', 'github', 'tomtom', 'work_plan', 'icloud'].includes(b.key)) throw new Error('Unbekannt.'); await delSec(b.key); await log('Guardian', 'Verbindung entfernt', 'ok', b.key); return { ok: true }; }
    throw new Error('Unbekannte Einrichtung.');
  }

  /* ---------- Status aller Integrationen (ohne Geheimnisse) ---------- */
  async function status({ tickHeartbeat, pushCount }) {
    const [gc, gt, gh, tt, wp] = await Promise.all([googleClient(), getSec('google_tokens'), getSec('github'), getSec('tomtom'), getSec('work_plan')]);
    const sc = (gt && gt.scopes) || []; const g = k => sc.includes(GOOGLE_SCOPES[k]);
    const hbAge = tickHeartbeat ? (Date.now() - new Date(tickHeartbeat.at)) / 60e3 : null;
    return {
      takt: { ok: hbAge != null && hbAge < 90, letzter: tickHeartbeat ? tickHeartbeat.at : null, hinweis: hbAge == null ? 'Noch nie gelaufen – Schlüssel erzeugen und als GitHub-Secret JARVIS_TICK eintragen.' : hbAge < 90 ? 'läuft' : 'Letzter Takt vor ' + Math.round(hbAge) + ' min (GitHub-Zeitpläne sind unzuverlässig)' },
      push: { ok: pushCount > 0, geraete: pushCount },
      googleClient: { ok: !!gc, quelle: gc ? (gc.env ? 'Vercel-Umgebung' : 'Tresor') : null, redirect: REDIRECT },
      gmail: { ok: g('mail') }, kalender: { ok: g('kalender') }, drive: { ok: g('drive') }, youtube: { ok: g('youtube') },
      github: { ok: !!gh, login: gh ? gh.login : null }, tomtom: { ok: !!(tt || E.TOMTOM_KEY), quelle: tt ? 'Tresor' : E.TOMTOM_KEY ? 'Vercel-Umgebung' : null },
      arbeitsplan: { ok: !!(wp && Object.keys(wp.plan || {}).length), tage: wp ? Object.keys(wp.plan || {}).length : 0, zuhause: !!(wp && wp.home) },
      nexora: { ok: g('mail'), hinweis: 'Kundenanfragen über Gmail (nexora.swiss@gmail.com)' }, hevra: { ok: !!gh, hinweis: 'CI-Tests über GitHub' },
    };
  }
  async function usage() { const rows = await q("select dienst, sum(anzahl)::int as n, sum(case when tag = (now() at time zone 'Europe/Zurich')::date then anzahl else 0 end)::int as heute from jv_usage where tag >= date_trunc('month', now() at time zone 'Europe/Zurich')::date group by dienst"); return { quoten: QUOTAS, monat: Object.fromEntries(rows.map(r => [r.dienst, { monat: r.n, heute: r.heute }])) }; }
  async function agentLog(limit = 60) { return (await q('select zeit, agent, aktion, ergebnis, detail from jv_agentlog order by zeit desc limit $1', [limit])); }

  return { icloud: async (von, bis) => { const z = await getSec('icloud'); return z ? IC.lese(z, von, bis) : null; }, getSec, setSec, log, count, googleStart, googleCallback, googleAccess, googleEnv, nexoraMails, youtube, driveRecent, githubStatus, tomtomRoute, tomtomKey, save, status, usage, agentLog, REDIRECT };
}

/* ---------- Morgenbriefing: Wetterverlauf, Regen/Schnee-Beginn, Arbeitsweg, späteste Abfahrt ---------- */
export async function dayPlanFacts({ plan, now = new Date(), tomtomRoute, J }) {
  // Nach 18 Uhr bezieht sich ein Morgen-Briefing auf den nächsten Tag
  { const h = +now.toLocaleString('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', hour12: false }); if (h >= 18) now = new Date(now.getTime() + (24 - h) * 3600e3 + 5 * 6e4); }
  const zDate = d => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Zurich' });
  const zhTime = d => d.toLocaleTimeString('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit' });
  const wd = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })).getDay();
  const home = plan && plan.home, work = plan && plan.plan && plan.plan[wd];
  const pos = home || { lat: 46.948, lon: 7.4474, name: 'Bern' };
  const F = {};
  let wx = null, wxErr = null; for (let k = 0; k < 2 && !wx; k++) { try { wx = await J(`https://api.open-meteo.com/v1/forecast?latitude=${(+(pos.lat)).toFixed(2)}&longitude=${(+(pos.lon)).toFixed(2)}&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m,precipitation,snowfall,weather_code&timezone=Europe%2FZurich&forecast_days=2`); } catch (e) { wxErr = String(e.message || e).slice(0, 80); if (!k) await new Promise(r => setTimeout(r, 1500)); } }
  if (wx && wx.hourly) { const H = wx.hourly, today = zDate(now); const idx = H.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(today) && +t.slice(11, 13) >= new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })).getHours()).map(x => x[1]);
    const at = h => { const i = H.time.indexOf(today + 'T' + String(h).padStart(2, '0') + ':00'); return i >= 0 ? Math.round(H.temperature_2m[i]) : null; };
    const firstRain = idx.find(i => H.precipitation[i] >= .2 && !(H.snowfall[i] > 0)), firstSnow = idx.find(i => H.snowfall[i] > 0);
    F.wetter = { jetzt: `${Math.round(wx.current.temperature_2m)}° (gefühlt ${Math.round(wx.current.apparent_temperature)}°)`, verlauf: `07 Uhr ${at(7)}°, 12 Uhr ${at(12)}°, 17 Uhr ${at(17)}°, 21 Uhr ${at(21)}°`,
      regen_ab: firstRain != null ? H.time[firstRain].slice(11, 16) : 'kein Regen erwartet', schnee_ab: firstSnow != null ? H.time[firstSnow].slice(11, 16) : 'kein Schnee erwartet', schnee_cm: +idx.reduce((a, i) => a + (H.snowfall[i] || 0), 0).toFixed(1) }; }
  if (!F.wetter) F.wetter_fehler = 'Open-Meteo: ' + (wxErr || 'keine Daten');
  if (home && work && Number.isFinite(work.lat)) {
    const start = (plan.beginn || '08:00').split(':').map(Number), puffer = plan.puffer ?? 10;
    let routes = null, quelle = 'TomTom (Live-Verkehr)'; try { routes = await tomtomRoute(home, work); } catch (e) { routes = null; }
    if (!routes || !routes.length) { const o = await J(`https://router.project-osrm.org/route/v1/driving/${home.lon},${home.lat};${work.lon},${work.lat}?overview=false&alternatives=true`).catch(() => null); routes = o && o.routes ? o.routes.map((r, i) => ({ nr: i + 1, min: Math.round(r.duration / 60), km: +(r.distance / 1000).toFixed(1), stauMin: null })) : []; quelle = 'OSRM (ohne Live-Verkehr)'; }
    if (routes.length) { const best = routes.slice().sort((a, b) => a.min - b.min)[0]; const beginn = new Date(`${zDate(now)}T${plan.beginn || '08:00'}:00Z`);   // als UTC lesen, dann Zürcher Versatz abziehen (unabhängig von der Server-Zeitzone)
      const offset = new Date(beginn.toLocaleString('en-US', { timeZone: 'Europe/Zurich' })) - new Date(beginn.toLocaleString('en-US', { timeZone: 'UTC' })); const beginnUtc = new Date(beginn.getTime() - offset);
      const los = new Date(beginnUtc.getTime() - (best.min + puffer) * 60e3);
      F.arbeitsweg = { ziel: work.name, quelle, beste_route: `Route ${best.nr}: ${best.min} min, ${best.km} km${best.stauMin != null ? ', davon ' + best.stauMin + ' min Stau' : ''}`, alternativen: routes.filter(r => r !== best).map(r => `Route ${r.nr}: ${r.min} min`), spaeteste_abfahrt: zhTime(los), arbeitsbeginn: plan.beginn, puffer_min: puffer }; void start; }
  } else F.arbeitsweg = home ? 'Heute laut Arbeitsplan frei oder Arbeitsort nicht hinterlegt.' : 'Zuhause und Arbeitsplan sind nicht hinterlegt.';
  return F;
}
