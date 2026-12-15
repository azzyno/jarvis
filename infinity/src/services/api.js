/* Schnittstellenverwaltung.
   Alle externen Aufrufe laufen hier durch: Zeitlimit, ein Wiederholungsversuch, Schutzschalter gegen Dauerfehler
   und ehrliche Statusangaben (LIVE / VERZÖGERT / OFFLINE / NICHT EINGERICHTET / ANMELDUNG / PRÜFE).
   Das Backend ist das bestehende, geprüfte JARVIS-Backend – unverändert. */

export const BACKEND = 'https://jarvis-iota-weld.vercel.app/api/';

export function createApi({ bus, log, store, base = BACKEND, fetchImpl = (...a) => fetch(...a) }) {
  const ifaces = new Map();
  const define = (id, label, endpoint, note) => ifaces.set(id, { id, label, endpoint, note, status: 'PRÜFE', detail: 'noch nicht geprüft', checked: null, fails: 0, openUntil: 0 });
  define('chat', 'Sprachmodell', 'chat', 'Groq → Gemini, Werkzeugaufrufe');
  define('weather', 'Wetter', 'weather', 'Open-Meteo über das Backend');
  define('os', 'JARVIS-Backend', 'os?a=health', 'Datenbank, Tresor, Sicherung');
  define('auth', 'Anmeldung', 'os?a=me', 'Passkey-Sitzung des bisherigen JARVIS');
  define('tts', 'Stimme', 'tts', 'Gemini-Stimme · Phase 3');
  define('flights', 'Flugdaten', 'flights', 'ADS-B über das Backend · Welt');
  define('sats', 'Satelliten', 'sats', 'CelesTrak-Bahnelemente über das Backend · Welt');
  define('news', 'Nachrichten', 'news', 'Brennpunkte über das Backend · Welt');
  define('memory', 'Gedächtnis', 'os?a=list', 'verschlüsselt · Phase 2, nur mit Zustimmung');

  function mark(id, status, detail) {
    const f = ifaces.get(id); if (!f) return;
    Object.assign(f, { status, detail, checked: Date.now() });
    if (status === 'LIVE') { f.fails = 0; f.openUntil = 0; }
    bus.emit('api:status', { ...f });
  }

  async function call(id, path, { method = 'GET', body, timeout = 12000, auth = false, retry = method === 'GET' } = {}) {
    const f = ifaces.get(id);
    if (f && f.openUntil > Date.now()) throw Object.assign(new Error(`${f.label} vorübergehend pausiert nach wiederholten Fehlern`), { code: 'CIRCUIT' });
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (auth) { const t = store.legacySession(); if (!t) throw Object.assign(new Error('Nicht angemeldet'), { code: 'AUTH' }); headers.Authorization = 'Bearer ' + t; }
    for (let attempt = 0; ; attempt++) {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout);
      try {
        const r = await fetchImpl(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ac.signal, credentials: 'omit', cache: 'no-store' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(d.error || `HTTP ${r.status}`), { code: r.status, data: d });
        return d;
      } catch (e) {
        const transient = e.name === 'AbortError' || e.code === undefined || e.code >= 500;
        if (retry && transient && attempt === 0) { await new Promise(r => setTimeout(r, 600)); continue; }
        if (f) { f.fails++; if (f.fails >= 3) { f.openUntil = Date.now() + 60e3; log.warn('api', f.label + ': Schutzschalter 60 s'); } }
        throw e.name === 'AbortError' ? Object.assign(new Error('Zeitüberschreitung'), { code: 'TIMEOUT' }) : e;
      } finally { clearTimeout(to); }
    }
  }

  /* Prüfungen laufen nur auf Wunsch (Systemansicht), nicht bei jedem Start – spart Kontingente */
  const probes = {
    async chat() { const d = await call('chat', 'chat', { timeout: 8000 }); return d.groq || d.gemini ? ['LIVE', `eingerichtet: ${[d.groq && 'Groq', d.gemini && 'Gemini'].filter(Boolean).join(', ')}`] : ['NICHT EINGERICHTET', 'kein Schlüssel im Backend']; },
    async os() { const d = await call('os', 'os?a=health', { timeout: 8000 }); return d.datenbank ? ['LIVE', `Version ${d.version || '?'} · Datenbank ${d.tabellen ? 'bereit' : 'ohne Tabellen'} · Tresor ${d.vault ? 'bereit' : 'aus'}`] : ['NICHT EINGERICHTET', 'keine Datenbank konfiguriert']; },
    async auth() { if (!store.legacySession()) return ['ANMELDUNG', 'auf diesem Gerät nicht angemeldet']; const d = await call('auth', 'os?a=me', { auth: true, timeout: 8000 }); return ['LIVE', `angemeldet · ${(d.geraete || []).length} Gerät(e)`]; },
    async tts() { return ['NICHT EINGERICHTET', 'in INFINITY noch nicht angebunden (Phase 3)']; },
    async memory() { return store.settings().memoryConsent ? ['NICHT EINGERICHTET', 'Zustimmung erteilt · Anbindung folgt in Phase 2'] : ['NICHT EINGERICHTET', 'ohne Zustimmung nicht aktiv']; },
  };
  async function probe(id) {
    const p = probes[id]; if (!p) return;
    try { const [s, d] = await p(); mark(id, s, d); }
    catch (e) { mark(id, e.code === 401 || e.code === 403 || e.code === 'AUTH' ? 'ANMELDUNG' : 'OFFLINE', e.message); }
  }

  return { call, mark, probe, probeAll: () => Promise.all(Object.keys(probes).map(probe)), list: () => [...ifaces.values()].map(f => ({ ...f })) };
}
