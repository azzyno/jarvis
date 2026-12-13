// Übergangstest: Datenbank im Zustand der aktuellen PRODUKTIONS-Version (main) mit Beispieldaten anlegen,
// dann die neue Version starten und prüfen: Sicherung erstellt, alle Altdaten lesbar, alte Funktionen unverändert.
import crypto from 'node:crypto'; import fs from 'node:fs'; import pg from 'pg';
process.env.POSTGRES_URL = process.env.MIGR_URL || 'postgres://postgres:jarvis@localhost:5432/migr';
process.env.VAULT_KEY ||= crypto.randomBytes(32).toString('base64');
const R = []; const check = (n, ok, d) => { R.push({ n, ok: !!ok }); console.log(ok ? 'OK  ' : 'FAIL', n, '·', JSON.stringify(d).slice(0, 300)); };
const mk = handler => (a, { body, headers = {}, query = {} } = {}) => new Promise(resolve => {
  const res = { code: 200, setHeader() {}, status(c) { this.code = c; return this; }, json(d) { resolve({ status: this.code, body: d }); }, send(d) { resolve({ status: this.code, body: d }); }, end() { resolve({ status: this.code }); } };
  handler({ method: body ? 'POST' : 'GET', query: { a, ...query }, headers: { origin: 'https://azzyno.github.io', ...headers }, body: body ? JSON.stringify(body) : undefined }, res); });
const db = new pg.Pool({ connectionString: process.env.POSTGRES_URL });
// 1) Produktionsversion
const OLD = mk((await import('/tmp/oldapi/os.js')).default);
await OLD('me');
const tok = crypto.randomBytes(32).toString('base64url'); const A = { authorization: 'Bearer ' + tok };
await db.query("insert into jv_keys (id, jwk, alg) values ('k', '{}'::jsonb, -7)"); await db.query("insert into jv_sessions (hash, ablauf) values ($1, now() + interval '1 hour')", [crypto.createHash('sha256').update(tok).digest('hex')]);
const s1 = await OLD('save', { headers: A, body: { kategorie: 'Fahrzeuge', thema: 'Audi S3', inhalt: 'Weiss, schwarze Felgen, rote Bremssättel' } });
const s2 = await OLD('rec-save', { headers: A, body: { modul: 'finanzen', typ: 'rechnung', data: { name: 'Testrechnung', betrag: 120, faellig: new Date(Date.now() + 864e5).toISOString().slice(0, 10), bezahlt: false } } });
const s3 = await OLD('rec-save', { headers: A, body: { modul: 'onlyhair', typ: 'kennzahl', data: { filiale: 'Thun', wert: 42 } } });
check('Altversion: Beispieldaten angelegt', s1.status === 200 && s2.status === 200 && s3.status === 200, [s1.body, s2.body, s3.body]);
const before = {}; for (const t of ['jv_memories', 'jv_records', 'jv_business', 'jv_audit', 'jv_keys', 'jv_settings']) before[t] = (await db.query(`select count(*)::int n from ${t}`)).rows[0].n;
// 2) Neue Version
const NEW = mk((await import('../../api/os.js')).default);
const st = await NEW('backup-status', { headers: A });
const bt = Object.fromEntries((st.body.tabellen || []).map(x => [x.tabelle, x.zeilen]));
check('Sicherung aller bestehenden Tabellen vor der Erweiterung', st.status === 200 && Object.keys(before).every(t => bt[t] === before[t]), { vorher: before, sicherung: bt });
const l = await NEW('list', { headers: A }); check('Altes Gedächtnis unverändert lesbar', l.body.eintraege && l.body.eintraege.some(m => m.thema === 'Audi S3' && /rote Bremssättel/.test(m.inhalt)), l.body.anzahl);
const f = await NEW('rec-list', { headers: A, query: { modul: 'finanzen' } }); check('Finanzdaten unverändert', f.body.eintraege && f.body.eintraege[0].data.name === 'Testrechnung', f.body);
const o = await NEW('rec-list', { headers: A, query: { modul: 'onlyhair' } }); check('Onlyhair-Daten unverändert', o.body.eintraege && o.body.eintraege[0].data.wert === 42, o.body);
for (const a of ['me', 'connectors', 'audit', 'mc', 'budget']) { const r = await NEW(a, { headers: A }); check('Bestehende Funktion «' + a + '» antwortet', r.status === 200, Object.keys(r.body || {})); }
const ex = await NEW('backup-export', { headers: A }); check('Sicherungs-Export enthält alle Tabellen (verschlüsselt)', ex.status === 200 && ex.body.tabellen.jv_memories.length === before.jv_memories && !/rote Bremssättel/.test(JSON.stringify(ex.body)), Object.keys(ex.body.tabellen || {}));
await NEW('me'); const st2 = await NEW('backup-status', { headers: A }); check('Sicherung wird bei weiteren Starts nicht überschrieben', JSON.stringify(st2.body) === JSON.stringify(st.body), '');
fs.mkdirSync('world-test', { recursive: true }); fs.writeFileSync('world-test/migration.json', JSON.stringify(R, null, 2));
const fails = R.filter(x => !x.ok).length; console.log('\nUEBERGANG:', R.length - fails, 'von', R.length, 'bestanden'); await db.end(); process.exit(fails ? 1 : 0);
