/* Schnittstellenverwaltung.
   Alle externen Aufrufe laufen hier durch: Zeitlimit, ein Wiederholungsversuch, Schutzschalter gegen Dauerfehler
   und ehrliche Statusangaben (LIVE / VERZÖGERT / OFFLINE / NICHT EINGERICHTET / ANMELDUNG / PRÜFE).
   Das Backend läuft seit dem 24.12.2026 auf Supabase (Zürich). */

export const BACKEND = 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/';
/* Der Server rechnet immer in Frankfurt, neben der Datenbank in Zürich, auch wenn der Boss auf Reisen ist */
const REGION = 'forceFunctionRegion=eu-central-1', nah = p => p + (BACKEND.includes('supabase') ? (p.includes('?') ? '&' : '?') + REGION : '');

/** Grund, warum ein Dienst nur eingeschränkt geht, sonst null. L: [{ok, ms}] der letzten Abfragen. Rein, geprüft. */
export function guete(L) { if (L.length < 4) return null; const nein = L.filter(x => !x.ok).length, T = L.filter(x => x.ok).map(x => x.ms).sort((a, b) => a - b), m = T[T.length >> 1] || 0; return nein >= 2 && nein < L.length ? `${nein} von ${L.length} Abfragen misslangen` : m > 6000 ? `antwortet langsam, meist ${Math.round(m / 1000)} Sekunden` : null; }
export function createApi({ bus, log, store, base = BACKEND, fetchImpl = (...a) => fetch(...a) }) {
  const ifaces = new Map();
  const define = (id, label, endpoint, note) => ifaces.set(id, { id, label, endpoint, note, status: 'PRÜFE', detail: 'noch nicht geprüft', checked: null, fails: 0, openUntil: 0 });
  define('chat', 'Sprachmodell', 'chat', 'Groq → Gemini, Werkzeugaufrufe');
  define('weather', 'Wetter', 'weather', 'Open-Meteo über das Backend');
  define('os', 'JARVIS-Backend', 'os?a=health', 'Datenbank, Tresor, Sicherung');
  define('auth', 'Anmeldung', 'os?a=me', 'Passkey-Sitzung des bisherigen JARVIS');
  define('tts', 'Stimme', 'tts', 'Tiefe Stimme «Charon» über Gemini');
  define('flights', 'Flugdaten', 'flights', 'ADS-B über das Backend · Welt');
  define('sats', 'Satelliten', 'sats', 'CelesTrak-Bahnelemente über das Backend · Welt');
  define('news', 'Nachrichten', 'news', 'Brennpunkte über das Backend · Welt');
  define('quotes', 'Kurse', 'quotes', 'Yahoo Finance über das Backend · verzögert');
  define('search', 'Recherche', 'search', 'GDELT, Google News, Bing News über das Backend');
  define('route', 'Routen', 'route', 'OSRM und transport.opendata.ch über das Backend');
  define('karten', 'Karten der Welt', '', 'swisstopo, Sentinel-2 (EOX), Geländehöhen, OpenStreetMap');
  define('memory', 'Gedächtnis', '', 'auf diesem Gerät, nur mit Zustimmung');

  /* Eingeschränkt: Es geht, aber nicht gut. Aus den letzten zehn Abfragen gerechnet, nicht geschätzt */
  const lauf = new Map(), notiere = (id, ok, ms) => { if (!ifaces.has(id)) return; const L = lauf.get(id) || []; L.push({ ok, ms }); lauf.set(id, L.slice(-10)); const f = ifaces.get(id); if (['LIVE', 'EINGESCHRÄNKT'].includes(f.status)) mark(id, 'LIVE', f.klar || f.detail); };
  function mark(id, status, detail) {
    const f = ifaces.get(id); if (!f) return; f.klar = detail; if (status === 'LIVE') { const g = guete(lauf.get(id) || []); if (g) { status = 'EINGESCHRÄNKT'; detail = [detail, g].filter(Boolean).join(', '); } }
    Object.assign(f, { status, detail, checked: Date.now() });
    if (status === 'LIVE' || status === 'EINGESCHRÄNKT') { f.fails = 0; f.openUntil = 0; }
    bus.emit('api:status', { ...f });
  }

  /* Not-Aus: sperrt neue Aufrufe und bricht laufende ab */
  let stopped = false, seq = 0; const live = new Set();
  bus.on('not-aus', on => { stopped = on; if (on) live.forEach(ac => ac.abort()); });
  async function call(id, path, opt) {
    if (stopped) throw Object.assign(new Error('Not-Aus ist aktiv'), { code: 'STOP' });
    const act = { id: 'n' + ++seq, kind: 'api', name: id, label: (ifaces.get(id) || {}).label || id }; bus.emit('act:start', act);
    const t0 = Date.now(); try { const d = await request(id, path, opt); notiere(id, true, Date.now() - t0); bus.emit('act:end', { ...act, ok: true }); return d; } catch (e) { if (!['STOP', 'AUTH', 'CIRCUIT', 400, 401, 403, 404, 423].includes(e.code)) notiere(id, false, Date.now() - t0); bus.emit('act:end', { ...act, ok: false, error: e.message }); throw e; }
  }
  async function request(id, path, { method = 'GET', body, timeout = 12000, auth = false, retry = method === 'GET', raw = false } = {}) {
    const f = ifaces.get(id);
    if (f && f.openUntil > Date.now()) throw Object.assign(new Error(`${f.label} vorübergehend pausiert nach wiederholten Fehlern`), { code: 'CIRCUIT' });
    const headers = {};
    /* text/plain: So braucht der Browser keine Voranfrage (CORS). chat und tts beantworten sie nicht mit den nötigen Kopfzeilen, die KI wäre sonst in jedem Browser blockiert. Das Backend liest den Text als JSON. */
    if (body) headers['Content-Type'] = auth ? 'application/json' : 'text/plain;charset=UTF-8';
    if (auth) { const t = store.legacySession(); if (!t) throw Object.assign(new Error('Nicht angemeldet'), { code: 'AUTH' }); headers.Authorization = 'Bearer ' + t; }
    for (let attempt = 0; ; attempt++) {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout); live.add(ac);
      try {
        const r = await fetchImpl(base + nah(path), { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal, credentials: 'omit', cache: 'no-store' });
        if (raw && r.ok) return await r.arrayBuffer();
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(d.error || `HTTP ${r.status}`), { code: r.status, data: d });
        return d;
      } catch (e) {
        if (stopped) throw Object.assign(new Error('Durch Not-Aus abgebrochen'), { code: 'STOP' });
        const transient = e.name === 'AbortError' || e.code === undefined || e.code >= 500;
        if (retry && transient && attempt === 0) { await new Promise(r => setTimeout(r, 600)); continue; }
        /* Ein klares Nein des Servers (falscher Code, gesperrter Tresor, fehlendes Postfach) ist kein Ausfall und pausiert nichts */
        if (f && (transient || e.code === 429)) { f.fails++; if (f.fails >= 3) { f.openUntil = Date.now() + 60e3; log.warn('api', f.label + ': Schutzschalter 60 s'); } }
        throw e.name === 'AbortError' ? Object.assign(new Error('Zeitüberschreitung'), { code: 'TIMEOUT' }) : e;
      } finally { clearTimeout(to); live.delete(ac); }
    }
  }

  /** Antwort in Stücken (eine JSON-Zeile je Ereignis). was(e) wird sofort aufgerufen; zurück kommt das letzte Ereignis. */
  async function strom(id, path, { body, auth = false, timeout = 60000, was, signal } = {}) {
    if (stopped) throw Object.assign(new Error('Not-Aus ist aktiv'), { code: 'STOP' }); const act = { id: 'n' + ++seq, kind: 'api', name: id, label: (ifaces.get(id) || {}).label || id }, headers = { 'Content-Type': auth ? 'application/json' : 'text/plain;charset=UTF-8' }; if (auth) headers.Authorization = 'Bearer ' + store.legacySession(); const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout); live.add(ac); if (signal) signal.addEventListener('abort', () => ac.abort(), { once: true }); bus.emit('act:start', act);
    try { const r = await fetchImpl(base + nah(path), { method: 'POST', headers, body: JSON.stringify(body), signal: ac.signal, credentials: 'omit', cache: 'no-store' }); if (!r.ok || !/ndjson/.test(r.headers.get('content-type') || '')) { const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || `HTTP ${r.status}`), { code: r.status, data: d }); bus.emit('act:end', { ...act, ok: true }); return d; }
      const L = r.body.getReader(), D = new TextDecoder(); let rest = '', ende = null; for (;;) { const { done, value } = await L.read(); if (value) rest += D.decode(value, { stream: true }); const Z = rest.split('\n'); rest = Z.pop(); for (const z of Z) if (z.trim()) { const e = JSON.parse(z); if (e.t === 'fehler') throw Object.assign(new Error(e.error), { code: 502 }); if (e.t === 'ende') ende = e; else was && was(e); } if (done) break; } if (!ende) throw new Error('Verbindung abgerissen'); bus.emit('act:end', { ...act, ok: true }); return ende; }
    catch (e) { const f = stopped ? Object.assign(new Error('Durch Not-Aus abgebrochen'), { code: 'STOP' }) : signal && signal.aborted ? Object.assign(new Error('abgelöst'), { code: 'ABGELOEST' }) : e.name === 'AbortError' ? Object.assign(new Error('Zeitüberschreitung'), { code: 'TIMEOUT' }) : e; bus.emit('act:end', { ...act, ok: false, error: f.message }); throw f; } finally { clearTimeout(to); live.delete(ac); }
  }

  /* Prüfungen laufen nur auf Wunsch (Systemansicht), nicht bei jedem Start – spart Kontingente */
  const probes = {
    async chat() { const d = await call('chat', 'chat', { timeout: 8000 }); return d.groq || d.gemini ? ['LIVE', `eingerichtet: ${[d.groq && 'Groq', d.gemini && 'Gemini'].filter(Boolean).join(', ')}`] : ['NICHT EINGERICHTET', 'kein Schlüssel im Backend']; },
    async os() { const d = await call('os', 'os?a=health', { timeout: 8000 }); return d.datenbank ? ['LIVE', `Version ${d.version || '?'} · Datenbank ${d.tabellen ? 'bereit' : 'ohne Tabellen'} · Tresor ${d.vault ? 'bereit' : 'aus'}`] : ['NICHT EINGERICHTET', 'keine Datenbank konfiguriert']; },
    async auth() { if (!store.legacySession()) return ['ANMELDUNG', 'auf diesem Gerät nicht angemeldet']; const d = await call('auth', 'os?a=me', { auth: true, timeout: 8000 }); return ['LIVE', `angemeldet · ${(d.geraete || []).length} Gerät(e)`]; },
    async tts() { const f = ifaces.get('tts'); return f.checked && f.status !== 'PRÜFE' ? [f.status, f.detail] : ['PRÜFE', 'wird beim ersten Satz geprüft, das schont das Kontingent']; },
    async karten() { const U = [['Satellitenbild', 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/6/22/33.jpg'], ['swisstopo', 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/12/2132/1439.jpeg'], ['Höhen', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/33/22.png']], r = await Promise.all(U.map(([n, u]) => fetchImpl(u, { mode: 'cors', credentials: 'omit', signal: AbortSignal.timeout(9000) }).then(x => (x.ok ? null : `${n}: HTTP ${x.status}`), () => `${n}: nicht erreichbar`))), f = r.filter(Boolean); return f.length ? [f.length === U.length ? 'OFFLINE' : 'VERZÖGERT', f.join(', ')] : ['LIVE', 'alle drei Kartenquellen antworten']; },
    async memory() { return store.settings().memoryConsent ? ['LIVE', 'aktiv, nur auf diesem Gerät'] : ['NICHT EINGERICHTET', 'ohne Zustimmung nicht aktiv']; },
  };
  async function probe(id) {
    const p = probes[id]; if (!p) return;
    try { const [s, d] = await p(); mark(id, s, d); }
    catch (e) { mark(id, e.code === 401 || e.code === 403 || e.code === 'AUTH' ? 'ANMELDUNG' : 'OFFLINE', e.message); }
  }

  return { call, strom, mark, halt: () => { stopped = true; }, probe, probeAll: () => Promise.all(Object.keys(probes).map(probe)), list: () => [...ifaces.values()].map(f => ({ ...f })) };
}
