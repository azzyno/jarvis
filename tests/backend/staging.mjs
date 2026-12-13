// JARVIS OMEGA · Backend-Prüfung in einer ISOLIERTEN Testumgebung:
// eigene, leere Postgres-Datenbank (GitHub-Actions-Service), eigener Tresor-Schlüssel – keine Produktionsdaten, keine Produktions-Schlüssel.
// Ruft den echten Server-Code (api/os.js) auf, inkl. Morgenbriefing mit echten Wetter-/Routendaten und Agenten-Zyklus.
import crypto from 'node:crypto';
import fs from 'node:fs';
import pg from 'pg';
process.env.POSTGRES_URL ||= 'postgres://postgres:jarvis@localhost:5432/jarvis';
process.env.VAULT_KEY ||= crypto.randomBytes(32).toString('base64');
process.env.CRON_SECRET ||= 'test-cron';
process.env.JARVIS_API_BASE ||= 'https://jarvis-iota-weld.vercel.app/api/';   // nur lesende öffentliche Endpunkte (Wetter, Nachrichten)
const { default: handler } = await import('../../api/os.js');
const R = { when: new Date().toISOString(), checks: [] };
const check = (name, ok, detail) => { R.checks.push({ name, ok: !!ok, detail }); console.log(ok ? 'OK  ' : 'FAIL', name, '·', String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400)); };
async function call(a, { body, method, headers = {}, query = {} } = {}) {
  return new Promise(resolve => {
    const res = { code: 200, h: {}, setHeader(k, v) { this.h[k.toLowerCase()] = v; }, status(c) { this.code = c; return this; }, json(d) { resolve({ status: this.code, body: d, headers: this.h }); }, send(d) { resolve({ status: this.code, body: d, headers: this.h }); }, end() { resolve({ status: this.code, headers: this.h }); } };
    handler({ method: method || (body ? 'POST' : 'GET'), query: { a, ...query }, headers: { origin: 'https://azzyno.github.io', ...headers }, body: body ? JSON.stringify(body) : undefined }, res);
  });
}
const db = new pg.Pool({ connectionString: process.env.POSTGRES_URL });
// Gesundheit + Schema
const h = await call('health'); check('Server startet mit leerer Test-Datenbank', h.status === 200 && h.body.datenbank, h.body);
await call('me');   // legt Schema an
// Test-Sitzung (anstelle von Face ID, nur in dieser Wegwerf-Datenbank)
const tok = crypto.randomBytes(32).toString('base64url');
await db.query("insert into jv_keys (id, jwk, alg) values ('test', '{}'::jsonb, -7) on conflict do nothing");
await db.query("insert into jv_sessions (hash, ablauf) values ($1, now() + interval '1 hour')", [crypto.createHash('sha256').update(tok).digest('hex')]);
const A = { authorization: 'Bearer ' + tok };
const un = await call('setup-status'); check('Ohne Anmeldung kein Zugriff', un.status === 401, un.status);
const st = await call('setup-status', { headers: A }); check('Einrichtungs-Status (ohne Geheimnisse)', st.status === 200 && 'takt' in st.body && !JSON.stringify(st.body).match(/secret|token":/i), st.body);
const badGh = await call('setup-save', { headers: A, body: { kind: 'github', token: 'falsch' } }); check('GitHub: ungültiger Token wird abgelehnt, nichts gespeichert', badGh.status === 400, badGh.body);
const badTt = await call('setup-save', { headers: A, body: { kind: 'tomtom', key: 'x'.repeat(32) } }); check('TomTom: ungültiger Schlüssel wird beim Anbieter geprüft und abgelehnt', badTt.status === 400, badTt.body);
const gs0 = await call('google-start', { headers: A, body: { dienste: ['mail'] } }); check('Google ohne Client: klare Anweisung statt Fehler', gs0.status === 400 && /Client/.test(gs0.body.error), gs0.body);
const gc = await call('setup-save', { headers: A, body: { kind: 'google-client', id: '123-test.apps.googleusercontent.com', secret: 'GOCSPX-test-secret-123' } }); check('Google-Client wird verschlüsselt im Tresor gespeichert', gc.status === 200, gc.body);
const raw = await db.query("select v from jv_settings where k = 'google_client'"); check('… und liegt nicht im Klartext in der Datenbank', raw.rows.length && !/GOCSPX/.test(raw.rows[0].v), raw.rows[0] && raw.rows[0].v.slice(0, 40));
const gs = await call('google-start', { headers: A, body: { dienste: ['mail', 'kalender', 'drive', 'youtube'] } });
check('Google «Verbinden»: Anmelde-Link mit nur lesenden Rechten', gs.status === 200 && /accounts\.google\.com/.test(gs.body.url) && gs.body.rechte.every(r => /readonly|metadata/.test(r)), gs.body.rechte);
const cbBad = await call('google-callback', { query: { state: 'falsch', code: 'x' } }); check('Google-Rückkehr mit falschem State wird abgewiesen', cbBad.status === 302 && /google-fehler/.test(cbBad.headers.location), cbBad.headers.location);
// Arbeitsplan: heute Thun, Arbeitsbeginn in 1 h
const wd = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Zurich' })).getDay();
const wp = await call('setup-save', { headers: A, body: { kind: 'work-plan', beginn: '08:30', puffer: 10, home: { name: 'Bern, Bundesplatz', lat: 46.9466, lon: 7.4441 }, plan: { [wd]: { name: 'Thun', adresse: 'Talackerstrasse 62, 3604 Thun', lat: 46.7558, lon: 7.6218 } } } });
check('Arbeitsplan serverseitig gespeichert', wp.status === 200, wp.body);
// Morgenbriefing (echte Daten: Open-Meteo, OSRM bzw. TomTom, Nachrichten)
const br = await call('briefing', { headers: A, body: { art: 'morgen' } });
const txt = br.body && br.body.text || '';
check('Morgenbriefing erstellt', br.status === 200 && txt.length > 80, txt.slice(0, 300));
check('Briefing enthält Wetterverlauf und späteste Abfahrt', /\d{2}:\d{2}/.test(txt) && (br.body.quellen || []).some(q => q.n === 'Arbeitsweg') && (br.body.quellen || []).some(q => q.n === 'Wetterverlauf'), (br.body.quellen || []).map(q => q.n + ':' + q.q));
// Takt + Agenten-Zyklus mit echtem Schlüssel
const tk = await call('tick-key', { headers: A, body: {} }); const key = tk.body && (tk.body.schluessel || tk.body.key || tk.body.token);
check('Takt-Schlüssel erzeugt', !!key, Object.keys(tk.body || {}));
const tick = await call('tick', { method: 'POST', headers: { 'x-jarvis-tick': key || 'none' } }); check('Takt läuft (Agenten-Zyklus)', tick.status === 200, tick.body);
const ctl = await call('control', { headers: A });
check('Control Room: echtes Protokoll der Agenten', ctl.status === 200 && ctl.body.protokoll.length >= 2 && ctl.body.takt, (ctl.body.protokoll || []).map(x => `${x.agent}: ${x.aktion} (${x.ergebnis})`));
await call('usage-count', { headers: A, body: { dienst: 'google3d', n: 3 } }); const us = await call('usage', { headers: A });
check('Verbrauchszähler', us.status === 200 && us.body.monat.google3d && us.body.monat.google3d.monat === 3 && us.body.quoten.google3d.limit === 1000, us.body.monat);
fs.mkdirSync('world-test', { recursive: true }); fs.writeFileSync('world-test/backend.json', JSON.stringify(R, null, 2));
const fails = R.checks.filter(c => !c.ok).length; console.log('\nBACKEND:', R.checks.length - fails, 'von', R.checks.length, 'bestanden');
await db.end(); process.exit(fails ? 1 : 0);
