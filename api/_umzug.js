/* UMZUG · überträgt Datenbank und Server-Schlüssel auf einen anderen Server, ohne dass etwas im Klartext übers Netz, in ein Protokoll oder in den Chat gelangt.
   Empfänger: erzeugt ein Schlüsselpaar (P-256). Der private Teil liegt nur im Geheimnisspeicher seiner Datenbank.
   Sender: schickt nur an ZIEL und nur, wenn der Fingerabdruck stimmt. Beides steht fest im Code und ist leer, solange der Boss den Umzug nicht freigegeben hat.
   Alles geht in Teilen in eine Zwischenablage. Erst wenn Zahl und Prüfsumme jeder Tabelle stimmen, schreibt der Empfänger alles in einer einzigen Transaktion. Die alte Datenbank bleibt unverändert stehen. */
import crypto from 'node:crypto';
export const ZIEL = { adresse: '', finger: '' };
export const GEHEIM = ['GEMINI_KEY', 'TOMTOM_KEY', 'WINDY_KEY', 'CESIUM_TOKEN', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'OWNER_SETUP_SECRET', 'VAULT_KEY', 'CRON_SECRET', 'EXTRA_ORIGIN'];
const NICHT = ['jv_umzug', 'jv_zwischen', 'jv_challenges', 'jv_leases'], id = s => '"' + String(s).replace(/"/g, '""') + '"', sha = t => crypto.createHash('sha256').update(t).digest('hex');
export const finger = pub => sha(Buffer.from(pub, 'base64')).slice(0, 40);
export function versiegle(pub, klar) { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const k = crypto.hkdfSync('sha256', e.computeSecret(Buffer.from(pub, 'base64')), 'jarvis-umzug', 'teil', 32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', Buffer.from(k), iv), x = Buffer.concat([c.update(klar, 'utf8'), c.final()]); return { e: e.getPublicKey('base64'), d: Buffer.concat([iv, c.getAuthTag(), x]).toString('base64') }; }
export function oeffneSiegel(priv, s) { const e = crypto.createECDH('prime256v1'); e.setPrivateKey(Buffer.from(priv, 'base64')); const k = crypto.hkdfSync('sha256', e.computeSecret(Buffer.from(s.e, 'base64')), 'jarvis-umzug', 'teil', 32), b = Buffer.from(s.d, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(k), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); }

export function makeUmzug({ q, pool, E, geheimnis, ziel = ZIEL, fetcher = (...a) => fetch(...a), teil = 600000 }) {
  const tabellen = async (c = { query: async (s, a) => ({ rows: await q(s, a) }) }) => (await c.query("select tablename t from pg_tables where schemaname = current_schema() and tablename like 'jv\\_%' and tablename not like 'jv\\_bak%' order by 1")).rows.map(r => r.t).filter(t => !NICHT.includes(t));
  const spalten = async (t, c = { query: async (s, a) => ({ rows: await q(s, a) }) }) => (await c.query("select column_name n from information_schema.columns where table_schema = current_schema() and table_name = $1 and is_generated = 'NEVER' order by 1", [t])).rows.map(r => r.n);
  /* Prüfsumme unabhängig von der Zeilenreihenfolge und vom Server */
  const summe = async (t, S, c) => (await c.query(`select count(*)::int n, coalesce(md5(string_agg(h, '' order by h)), '') m from (select md5(to_jsonb(x)::text) h from (select ${S.map(id).join(', ')} from ${id(t)}) x) y`)).rows[0];

  /* ---------- Empfänger ---------- */
  async function bereit() { await q('create table if not exists jv_umzug (nr serial primary key, lauf text not null, teil text not null, am timestamptz not null default now()); alter table jv_umzug enable row level security'); let k = await geheimnis.lies('jarvis_umzug'); if (!k) { const e = crypto.createECDH('prime256v1'); e.generateKeys(); k = JSON.stringify({ p: e.getPrivateKey('base64'), o: e.getPublicKey('base64') }); await geheimnis.schreib('jarvis_umzug', k); } const o = JSON.parse(k).o, leer = (await q('select count(*)::int n from jv_keys'))[0].n === 0; return { schluessel: o, finger: finger(o), leer }; }
  async function empfange({ lauf, siegel, fertig }) {
    if (!/^[a-f0-9]{32}$/.test(String(lauf)) || !siegel) throw new Error('Ungültiger Teil'); const { p } = JSON.parse(await geheimnis.lies('jarvis_umzug') || '{}'); if (!p) throw new Error('Kein Umzug vorbereitet'); if ((await q('select count(*)::int n from jv_keys'))[0].n) throw new Error('Hier sind schon Daten. Nichts geändert.');
    const klar = oeffneSiegel(p, siegel), kopf = JSON.parse(klar); if (kopf.lauf !== lauf) throw new Error('Teil gehört zu einem anderen Umzug');
    if (!fertig) { await q('insert into jv_umzug (lauf, teil) values ($1, $2)', [lauf, JSON.stringify(siegel)]); return { ok: true }; }
    const c = await pool().connect(); try { await c.query('begin'); await c.query('select pg_advisory_xact_lock(20261225)'); const T = await tabellen(c); for (const t of T) await c.query(`truncate ${id(t)} cascade`);
      const nrs = (await c.query('select nr from jv_umzug where lauf = $1 order by nr', [lauf])).rows; if (nrs.length !== kopf.teile) throw new Error(`${nrs.length} von ${kopf.teile} Teilen angekommen`);
      for (const { nr } of nrs) { const w = JSON.parse(oeffneSiegel(p, JSON.parse((await c.query('select teil from jv_umzug where nr = $1', [nr])).rows[0].teil))); if (w.lauf !== lauf || !T.includes(w.t)) throw new Error('Unbekannte Tabelle ' + String(w.t).slice(0, 40)); const S = await spalten(w.t, c), fehlt = w.s.filter(x => !S.includes(x)); if (fehlt.length) throw new Error(`Spalte fehlt: ${w.t}.${fehlt[0]}`); await c.query(`insert into ${id(w.t)} (${w.s.map(id).join(', ')}) select ${w.s.map(id).join(', ')} from jsonb_populate_recordset(null::${id(w.t)}, $1::jsonb)`, [w.z]); }
      for (const [t, soll] of Object.entries(kopf.summen)) { const ist = await summe(t, soll.s, c); if (ist.n !== soll.n || ist.m !== soll.m) throw new Error(`Prüfsumme stimmt nicht: ${t}`); }
      for (const t of T) for (const r of (await c.query("select column_name n, pg_get_serial_sequence(quote_ident(table_name), column_name) s from information_schema.columns where table_schema = current_schema() and table_name = $1 and column_default like 'nextval%'", [t])).rows) if (r.s) await c.query(`select setval($1, greatest(1, coalesce((select max(${id(r.n)}) from ${id(t)}), 0)))`, [r.s]);
      await c.query('delete from jv_umzug'); await c.query('commit'); } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    for (const [n, v] of Object.entries(kopf.geheim || {})) if (GEHEIM.includes(n) && v) await geheimnis.schreib('jarvis_env_' + n, String(v)); return { ok: true, tabellen: Object.keys(kopf.summen).length, zeilen: Object.values(kopf.summen).reduce((a, s) => a + s.n, 0), geheimnisse: Object.keys(kopf.geheim || {}).length };
  }

  /* ---------- Sender ---------- */
  async function sende() {
    if (!ziel.adresse || !ziel.finger) return { ok: false, grund: 'Kein Umzug freigegeben' }; const post = async b => { const r = await fetcher(ziel.adresse, { method: b ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: b && JSON.stringify(b), signal: AbortSignal.timeout(55000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Neuer Server: ' + String(j.error || r.status).slice(0, 160)); return j; };
    const z = await post(); if (finger(z.schluessel) !== ziel.finger) return { ok: false, grund: 'Der neue Server weist sich falsch aus. Nichts gesendet.' }; if (!z.leer) return { ok: false, grund: 'Auf dem neuen Server sind schon Daten.' };
    const lauf = crypto.randomBytes(16).toString('hex'), c = await pool().connect(), summen = {}; let teile = 0; try { await c.query('begin transaction isolation level repeatable read read only');
      for (const t of await tabellen(c)) { const S = await spalten(t, c); summen[t] = { s: S, ...(await summe(t, S, c)) }; let P = [], g = 0; const raus = async () => { if (!P.length) return; await post({ lauf, siegel: versiegle(z.schluessel, JSON.stringify({ lauf, t, s: S, z: '[' + P.join(',') + ']' })) }); teile++; P = []; g = 0; };
        await c.query(`declare u cursor for select to_jsonb(x)::text j from (select ${S.map(id).join(', ')} from ${id(t)}) x`); for (;;) { const R = (await c.query('fetch 200 from u')).rows; if (!R.length) break; for (const r of R) { if (g && g + r.j.length > teil) await raus(); P.push(r.j); g += r.j.length; } } await c.query('close u'); await raus(); }
      await c.query('commit'); } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    return post({ lauf, fertig: true, siegel: versiegle(z.schluessel, JSON.stringify({ lauf, teile, summen, geheim: Object.fromEntries(GEHEIM.filter(n => E[n]).map(n => [n, E[n]])) })) });
  }
  return { bereit, empfange, sende };
}
/** Geheimnisspeicher von Supabase (Vault). Der Grundschlüssel liegt ausserhalb der Datenbank. */
export const speicher = q => ({ async lies(n) { const r = await q('select decrypted_secret s from vault.decrypted_secrets where name = $1', [n]); return r.length ? r[0].s : null; }, async schreib(n, v) { const r = await q('select id from vault.decrypted_secrets where name = $1', [n]); if (r.length) await q('select vault.update_secret($1, $2)', [r[0].id, v]); else await q('select vault.create_secret($1, $2, $3)', [v, n, 'JARVIS']); } });
