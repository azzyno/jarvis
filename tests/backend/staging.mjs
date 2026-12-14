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
const st = await call('setup-status', { headers: A }); check('Einrichtungs-Status (ohne Geheimnisse)', st.status === 200 && 'takt' in st.body && !/"(secret|token|refresh|key)":/i.test(JSON.stringify(st.body)), st.body);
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
const wp = await call('setup-save', { headers: A, body: { kind: 'work-plan', beginn: '08:30', puffer: 10, home: { name: 'Bern, Bundesplatz', lat: 46.9466, lon: 7.4441 }, plan: { [wd]: { name: 'Thun', adresse: 'Talackerstrasse 62, 3604 Thun', lat: 46.7558, lon: 7.6218 }, [(wd + 1) % 7]: { name: 'Thun', adresse: 'Talackerstrasse 62, 3604 Thun', lat: 46.7558, lon: 7.6218 } } } });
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
const nwA = await call('nightwatch-run', { headers: A, body: { art: 'abend' } }); const nwM = await call('nightwatch-run', { headers: A, body: { art: 'morgen' } });
check('Nachtwache: Abend merkt Prognose, Morgen vergleicht und prüft Agenten', nwA.status === 200 && nwM.status === 200 && nwM.body.geprueft.length >= 2 && nwM.body.geprueft.every(g => g.ok), { abend: nwA.body.geprueft, morgen: nwM.body });
const ctl = await call('control', { headers: A });
check('Control Room: echtes Protokoll der Agenten + Nachtwache-Bericht', ctl.status === 200 && ctl.body.protokoll.length >= 2 && ctl.body.takt && ctl.body.nachtwache && ctl.body.nachtwache.art === 'morgen', (ctl.body.protokoll || []).map(x => `${x.agent}: ${x.aktion} (${x.ergebnis})`));
await call('usage-count', { headers: A, body: { dienst: 'google3d', n: 3 } }); const us = await call('usage', { headers: A });
check('Verbrauchszähler', us.status === 200 && us.body.monat.google3d && us.body.monat.google3d.monat === 3 && us.body.quoten.google3d.limit === 1000, us.body.monat);
// ---------- Oberfläche gegen dieselbe Testumgebung (echter Browser, iPhone-Viewports) ----------
if (!process.env.SKIP_UI) {
  const http = await import('node:http'), path = await import('node:path');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
  const srv = http.createServer(async (rq, rs) => {
    const u = new URL(rq.url, 'http://localhost');
    if (u.pathname === '/api/os') { let raw = ''; for await (const c of rq) raw += c;
      const res = { code: 200, setHeader: (k, v) => rs.setHeader(k, v), status(c) { this.code = c; return this; }, json(d) { rs.writeHead(this.code, { 'content-type': 'application/json' }); rs.end(JSON.stringify(d)); }, send(d) { rs.writeHead(this.code); rs.end(typeof d === 'string' ? d : JSON.stringify(d)); }, end() { rs.writeHead(this.code); rs.end(); } };
      return handler({ method: rq.method, query: Object.fromEntries(u.searchParams), headers: { ...rq.headers, origin: 'https://azzyno.github.io' }, body: raw || undefined }, res); }
    if (u.pathname.startsWith('/api/')) { rs.writeHead(503, { 'content-type': 'application/json' }); return rs.end('{"error":"in der Testumgebung nicht verfügbar"}'); }
    const f = path.join(process.cwd(), decodeURIComponent(u.pathname === '/' ? '/2080.html' : u.pathname));
    fs.readFile(f, (e, d) => { if (e) { rs.writeHead(404); return rs.end(); } rs.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); rs.end(d); });
  }).listen(8099);
  const { chromium, webkit } = await import('playwright');
  fs.mkdirSync('world-test/ui', { recursive: true });
  for (const [eng, vw] of [[chromium, 390], [webkit, 375], [chromium, 1440]]) {
    if (vw !== 390) await new Promise(r => setTimeout(r, 61000));   // Server-Schutz: max. 60 Anfragen pro Minute und Adresse
    const br = await eng.launch(); const ctx = await br.newContext({ viewport: { width: vw, height: vw > 800 ? 900 : 844 }, deviceScaleFactor: vw > 800 ? 1 : 2, locale: 'de-CH', timezoneId: 'Europe/Zurich' });
    await ctx.addInitScript(t => { try { localStorage.setItem('jv-tok', t); localStorage.setItem('ox_profile', JSON.stringify({ consent: true })); } catch (e) {} }, tok);
    const pg2 = await ctx.newPage(); const errs = []; pg2.on('pageerror', e => errs.push(e.message));
    const tagn = eng.name() + '-' + vw;
    await pg2.goto('http://localhost:8099/2080.html?no3d=1&world=intel', { waitUntil: 'domcontentloaded' }); await pg2.waitForTimeout(4000);
    for (const [panel, must] of [['setup', /Hintergrund-Takt[\s\S]*Mit Google verbinden[\s\S]*GitHub[\s\S]*TomTom[\s\S]*Arbeitsplan/], ['control', /Agenten[\s\S]*Guardian[\s\S]*Finance: |Finance[\s\S]*Rechnungen geprüft/], ['usage', /Google 3D[\s\S]*3 \/ 1000/]]) {
      await pg2.evaluate(pn => { const b = document.querySelector(`[data-open-panel="${pn}"]`); const c = b && b.closest('.ox-orbit > .ox-card'); if (c && !c.classList.contains('open')) c.querySelector('h3').click(); }, panel); await pg2.waitForTimeout(600);
      const btn = pg2.locator(`[data-open-panel="${panel}"]`).first();
      let txt = ''; try { await btn.scrollIntoViewIfNeeded({ timeout: 5000 }); await btn.click({ timeout: 5000 }); await pg2.waitForTimeout(2500); txt = await pg2.locator('.ox-panel, #oxPanel').first().innerText({ timeout: 5000 }); } catch (e) { txt = 'FEHLER ' + e.message; }
      const ow = await pg2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`UI ${tagn}: ${panel} zeigt echte Server-Daten`, must.test(txt), txt.slice(0, 160).replace(/\n/g, ' · '));
      check(`UI ${tagn}: ${panel} ohne seitlichen Überlauf`, ow <= 1, ow + ' px');
      await pg2.screenshot({ path: `world-test/ui/${tagn}-${panel}.png` });
      await pg2.evaluate(() => window.OXI && OXI.closePanel());
    }
    check(`UI ${tagn}: keine Skriptfehler`, !errs.length, errs.join(' | ') || 'keine');
    await br.close();
  }
  srv.close();
}
fs.mkdirSync('world-test', { recursive: true }); fs.writeFileSync('world-test/backend.json', JSON.stringify(R, null, 2));
const fails = R.checks.filter(c => !c.ok).length; console.log('\nBACKEND:', R.checks.length - fails, 'von', R.checks.length, 'bestanden');
await db.end(); process.exit(fails ? 1 : 0);
